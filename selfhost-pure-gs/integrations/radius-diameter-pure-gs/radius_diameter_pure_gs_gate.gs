// Standalone Pure-GS Zero-Libc RADIUS (RFC 2865/3579 + BlastRADIUS CVE-2024-3596)
// & Diameter Base (RFC 6733) Parser and Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/radius-diameter-pure-gs/radius_diameter_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (zero edits to std/).
// Strict single-use linear s:ints parameter threading (zero recursion, zero nested iterate,
// zero multi-use `let` bindings on `ints`) per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Memory map (geo = 8192):
//   s[0..255]     : reserved for std/sha256 workspace (digest output s[96..127], ok s[192], err s[193])
//   s[256..1023]  : sha256_slice input copy buffer (up to 768 B)
//   s[1024..1087] : HMAC K_ipad (64 B)
//   s[1088..1151] : HMAC K_opad (64 B)
//   s[1152..1183] : HMAC inner digest (32 B)
//   s[1184..1215] : HMAC outer digest (32 B)
//   s[1216..1279] : RADIUS shared secret (up to 64 B)
//   s[1500..5595] : primary packet buffer (RADIUS up to 4096 B / Diameter)
//   s[6000..6031] : parser registers
//     6000: ok, 6001: err, 6002: pos, 6003: pkt_len
//     6004: code/cmd_code, 6005: ident/app_id
//     6006: ma_count, 6007: ma_val_off, 6008: ma_first
//     6009: proxy_state_count, 6010: avp_count, 6011: strict_mode
//     6012: hbh_id, 6013: e2e_id, 6014: cmd_flags
//     6015: avp_vendor_seen, 6016: ct_diff, 6017: secret_len
//     6018: sha_ok, 6019: diam_version, 6020: diam_msg_len
//   s[6100..6107] : sub-check pass bits
//   s[6200..6215] : expected 16-byte Message-Authenticator copy
//   s[6300..6555] : HMAC input buffer (K_ipad || msg_with_MA_zeroed / K_opad || inner_digest)
//   s[6600..6855] : temp copy of RADIUS packet with Message-Authenticator value zeroed
//   s[7936..7983] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (40), 7939: first_fail
//     7940: radius_ok (checks 1..20), 7941: diameter_ok (checks 21..40), 7942: hmac_ok (17..20)
//     7943: magic (0x52414444 = 1380009028 "RADD")
//     7944..7983: per-check flags (1..40)
//
// Error codes:
//   0  = OK
//   1  = ERR_RAD_LEN_BOUNDS (not in 20..4096)
//   2  = ERR_RAD_LEN_MISMATCH
//   3  = ERR_RAD_BAD_CODE
//   4  = ERR_RAD_AVP_LEN (len < 2 or overflow)
//   5  = ERR_RAD_MA_LEN (type 80 with len != 18)
//   6  = ERR_RAD_MA_DUP (duplicate Message-Authenticator)
//   7  = ERR_RAD_BLASTRADIUS_PROXY (Proxy-State without Message-Authenticator)
//   8  = ERR_RAD_MA_MISSING (strict mode requires Message-Authenticator)
//   9  = ERR_RAD_MA_NOT_FIRST (strict mode requires Message-Authenticator first)
//   10 = ERR_RAD_MA_HMAC_FAIL (constant-time HMAC-SHA-256 verify failed)
//   11 = ERR_DIAM_VERSION (version != 1)
//   12 = ERR_DIAM_LEN_BOUNDS (len < 20 or mismatch)
//   13 = ERR_DIAM_LEN_ALIGN (len % 4 != 0)
//   14 = ERR_DIAM_CMD_FLAGS (reserved flag bits set)
//   15 = ERR_DIAM_AVP_FLAGS (reserved AVP flag bits set)
//   16 = ERR_DIAM_AVP_LEN (len < hdr_len or padded overflow)
//   17 = ERR_DIAM_AVP_PADDING (non-zero padding byte)
//   18 = ERR_DIAM_UNKNOWN_MANDATORY (unknown AVP with M=1)

import std/sha256

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn set_err(s:ints, code:int) -> ints =
  w(w(s, 6000, 0), 6001, code);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn copy_byte_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i));

fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(copy_byte_step, n, s, src, dst);

fn zero_byte_step(s:ints, i:int, dst:int) -> ints =
  w(s, dst + i, 0);

fn zero_bytes(s:ints, dst:int, n:int) -> ints =
  iterate(zero_byte_step, n, s, dst);

fn __l_rec(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int) -> ints =
  w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1), 7939,
    (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec(s, idx, ok, r(s, 7937), r(s, 7938), r(s, 7939));

// ---------------------------------------------------------------------------
// Real std/sha256.gs wrapper & RFC 2104 HMAC-SHA-256 (for RADIUS MA verify)
// ---------------------------------------------------------------------------
fn __l_sha_done(s:ints, out_off:int, ok:int) -> ints =
  ok == 1 ? w(copy_bytes(s, 96, out_off, 32), 6018, 1) : w(s, 6018, 0);

fn __l_sha_after(s:ints, out_off:int) -> ints =
  __l_sha_done(s, out_off, r(s, 192));

fn sha256_slice(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  __l_sha_after(std_sha256_digest_bytes_run(copy_bytes(s, msg_off, 256, msg_len), 256, msg_len), out_off);

fn hmac_pad_step(s:ints, i:int, key_off:int, key_len:int) -> ints =
  let kb = i < key_len ? (r(s, key_off + i) & 255) : 0 in
  w(w(s, 1024 + i, kb ^ 54), 1088 + i, kb ^ 92);

fn __l_hmac_outer(s:ints, sha_ok:int) -> ints =
  sha_ok == 0 ? s :
  sha256_slice(copy_bytes(copy_bytes(s, 1088, 6300, 64), 1152, 6364, 32), 6300, 96, 1184);

fn __l_hmac_after_inner(s:ints) -> ints =
  __l_hmac_outer(s, r(s, 6018));

fn hmac_sha256_msg(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int) -> ints =
  __l_hmac_after_inner(
    sha256_slice(
      copy_bytes(
        copy_bytes(iterate(hmac_pad_step, 64, s, key_off, key_len), 1024, 6300, 64),
        msg_off, 6364, msg_len),
      6300, 64 + msg_len, 1152));

// Constant-time 16-byte compare: accumulates XOR diff into s[6016]
fn ct_xor_step(s:ints, i:int, a_off:int, b_off:int) -> ints =
  w(s, 6016, r(s, 6016) | (r(s, a_off + i) ^ r(s, b_off + i)));

fn ct_eq16(s:ints, a_off:int, b_off:int) -> ints =
  iterate(ct_xor_step, 16, w(s, 6016, 0), a_off, b_off);

// ---------------------------------------------------------------------------
// RADIUS (RFC 2865 / 3579 + BlastRADIUS CVE-2024-3596) parser & verifier
// ---------------------------------------------------------------------------
fn reset_regs(s:ints, pkt_len:int, strict_mode:int, secret_len:int) -> ints =
  put8(
    put8(
      put8(s, 6000, 1, 0, 0, pkt_len, 0, 0, 0, 0),
      6008, 0, 0, 0, strict_mode, 0, 0, 0, 0),
    6016, 0, secret_len, 0, 0, 0, 0, 0, 0);

fn rad_code_ok(code:int) -> int =
  (code == 1 || code == 2 || code == 3 || code == 4 || code == 5 || code == 11) ? 1 : 0;

fn __l_rad_avp_ma(s:ints, pos:int, alen:int, ma_cnt:int, avp_cnt:int) -> ints =
  alen != 18 ? set_err(s, 5) :
  ma_cnt > 0 ? set_err(s, 6) :
  w(w(w(w(w(s, 6006, 1), 6007, pos + 2), 6008, avp_cnt == 0 ? 1 : 0),
      6010, avp_cnt + 1), 6002, pos + alen);

fn __l_rad_avp_type(s:ints, pos:int, pkt_len:int, atype:int, alen:int, ma_cnt:int, psc:int, avp_cnt:int) -> ints =
  (alen < 2 || pos + alen > pkt_len) ? set_err(s, 4) :
  atype == 80 ? __l_rad_avp_ma(s, pos, alen, ma_cnt, avp_cnt) :
  atype == 33 ? w(w(w(s, 6009, psc + 1), 6010, avp_cnt + 1), 6002, pos + alen) :
  w(w(s, 6010, avp_cnt + 1), 6002, pos + alen);

fn __l_rad_avp_body(s:ints, pos:int, pkt_len:int, ok:int) -> ints =
  (ok == 0 || pos >= pkt_len) ? s :
  pos + 2 > pkt_len ? set_err(s, 4) :
  __l_rad_avp_type(s, pos, pkt_len, r(s, 1500 + pos), r(s, 1500 + pos + 1),
    r(s, 6006), r(s, 6009), r(s, 6010));

fn rad_avp_step(s:ints, _i:int) -> ints =
  __l_rad_avp_body(s, r(s, 6002), r(s, 6003), r(s, 6000));

fn __l_rad_hmac_chk(s:ints, diff:int, sha_ok:int) -> ints =
  (sha_ok == 0 || diff != 0) ? set_err(s, 10) : s;

fn __l_rad_hmac_after_ct(s:ints) -> ints =
  __l_rad_hmac_chk(s, r(s, 6016), r(s, 6018));

fn __l_rad_hmac_run(s:ints, pkt_len:int, ma_val_off:int, secret_len:int) -> ints =
  __l_rad_hmac_after_ct(
    ct_eq16(
      hmac_sha256_msg(
        zero_bytes(
          copy_bytes(
            copy_bytes(s, 1500 + ma_val_off, 6200, 16),
            1500, 6600, pkt_len),
          6600 + ma_val_off, 16),
        1216, secret_len, 6600, pkt_len),
      1184, 6200));

fn __l_rad_post_check(s:ints, ok:int, pkt_len:int, ma_cnt:int, ma_val_off:int, ma_first:int, psc:int, strict_mode:int, secret_len:int) -> ints =
  ok == 0 ? s :
  (psc > 0 && ma_cnt == 0) ? set_err(s, 7) :
  (strict_mode == 1 && ma_cnt == 0) ? set_err(s, 8) :
  (strict_mode == 1 && ma_first == 0) ? set_err(s, 9) :
  (strict_mode == 1 && secret_len > 0) ? __l_rad_hmac_run(s, pkt_len, ma_val_off, secret_len) :
  s;

fn __l_rad_after_avps(s:ints) -> ints =
  __l_rad_post_check(s, r(s, 6000), r(s, 6003), r(s, 6006), r(s, 6007), r(s, 6008),
    r(s, 6009), r(s, 6011), r(s, 6017));

fn __l_rad_hdr_ok(s:ints, buf_len:int, code:int, ident:int, hdr_len:int) -> ints =
  (buf_len < 20 || buf_len > 4096) ? set_err(s, 1) :
  hdr_len != buf_len ? set_err(s, 2) :
  rad_code_ok(code) == 0 ? set_err(s, 3) :
  __l_rad_after_avps(
    iterate(rad_avp_step, 32, w(w(w(s, 6002, 20), 6004, code), 6005, ident)));

fn validate_radius(s:ints, buf_len:int, strict_mode:int, secret_len:int) -> ints =
  __l_rad_hdr_ok(
    reset_regs(s, buf_len, strict_mode, secret_len),
    buf_len,
    r(s, 1500),
    r(s, 1501),
    (r(s, 1502) * 256) + r(s, 1503));

// ---------------------------------------------------------------------------
// Diameter Base (RFC 6733) parser & verifier
// ---------------------------------------------------------------------------
fn diam_known_avp(code:int) -> int =
  (code == 257 || code == 258 || code == 260 || code == 263 || code == 264 ||
   code == 266 || code == 268 || code == 269 || code == 278 || code == 296) ? 1 : 0;

fn diam_be24(s:ints, off:int) -> int =
  (r(s, off) * 65536) + (r(s, off + 1) * 256) + r(s, off + 2);

fn diam_be32(s:ints, off:int) -> int =
  (r(s, off) * 16777216) + (r(s, off + 1) * 65536) + (r(s, off + 2) * 256) + r(s, off + 3);

fn diam_pad_step(s:ints, i:int, pad_start:int, pad_len:int) -> ints =
  i >= pad_len ? s :
  r(s, 1500 + pad_start + i) != 0 ? set_err(s, 17) : s;

fn __l_diam_after_pad(s:ints, next_pos:int, avp_cnt:int, vbit:int) -> ints =
  r(s, 6000) == 0 ? s :
  w(w(w(s, 6002, next_pos), 6010, avp_cnt + 1), 6015, vbit == 1 ? 1 : r(s, 6015));

fn __l_diam_avp_do(s:ints, pos:int, msg_len:int, acode:int, aflags:int, alen:int, avp_cnt:int) -> ints =
  let vbit = (aflags & 128) != 0 ? 1 : 0 in
  let mbit = (aflags & 64) != 0 ? 1 : 0 in
  let hdr_len = vbit == 1 ? 12 : 8 in
  let padded_len = ((alen + 3) / 4) * 4 in
  let pad_len = padded_len - alen in
  (aflags & 31) != 0 ? set_err(s, 15) :
  (alen < hdr_len || pos + padded_len > msg_len) ? set_err(s, 16) :
  (mbit == 1 && diam_known_avp(acode) == 0) ? set_err(s, 18) :
  __l_diam_after_pad(
    iterate(diam_pad_step, 3, s, pos + alen, pad_len),
    pos + padded_len, avp_cnt, vbit);

fn __l_diam_avp_body(s:ints, pos:int, msg_len:int, ok:int) -> ints =
  (ok == 0 || pos >= msg_len) ? s :
  pos + 8 > msg_len ? set_err(s, 16) :
  __l_diam_avp_do(s, pos, msg_len,
    diam_be32(s, 1500 + pos),
    r(s, 1500 + pos + 4),
    diam_be24(s, 1500 + pos + 5),
    r(s, 6010));

fn diam_avp_step(s:ints, _i:int) -> ints =
  __l_diam_avp_body(s, r(s, 6002), r(s, 6020), r(s, 6000));

fn __l_diam_hdr_ok(s:ints, buf_len:int, ver:int, mlen:int, cflags:int, ccode:int, app_id:int, hbh:int, e2e:int) -> ints =
  ver != 1 ? set_err(s, 11) :
  (mlen < 20 || mlen != buf_len) ? set_err(s, 12) :
  (mlen % 4) != 0 ? set_err(s, 13) :
  (cflags & 15) != 0 ? set_err(s, 14) :
  iterate(diam_avp_step, 24,
    w(w(w(w(w(w(w(w(s, 6002, 20), 6019, ver), 6020, mlen), 6014, cflags),
      6004, ccode), 6005, app_id), 6012, hbh), 6013, e2e));

fn validate_diameter(s:ints, buf_len:int) -> ints =
  buf_len < 20 ? set_err(reset_regs(s, buf_len, 0, 0), 12) :
  __l_diam_hdr_ok(
    reset_regs(s, buf_len, 0, 0),
    buf_len,
    r(s, 1500),
    diam_be24(s, 1501),
    r(s, 1504),
    diam_be24(s, 1505),
    diam_be32(s, 1508),
    diam_be32(s, 1512),
    diam_be32(s, 1516));

// ---------------------------------------------------------------------------
// Check helpers (strict single-use linear threading)
// ---------------------------------------------------------------------------
fn __l_cvr(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 6000) == 1 && r(s, 6001) == 0) ? 1 : 0);

fn __l_cer(s:ints, idx:int, exp_err:int) -> ints =
  rec(s, idx, (r(s, 6000) == 0 && r(s, 6001) == exp_err) ? 1 : 0);

fn __l_sverr(s:ints, slot:int, exp_err:int) -> ints =
  w(s, slot, (r(s, 6000) == 0 && r(s, 6001) == exp_err) ? 1 : 0);

fn rad_ok_rec(s:ints, idx:int, n:int, strict:int, slen:int) -> ints =
  __l_cvr(validate_radius(s, n, strict, slen), idx);

fn rad_err_rec(s:ints, idx:int, n:int, strict:int, slen:int, exp_err:int) -> ints =
  __l_cer(validate_radius(s, n, strict, slen), idx, exp_err);

fn rad_sverr(s:ints, slot:int, n:int, strict:int, slen:int, exp_err:int) -> ints =
  __l_sverr(validate_radius(s, n, strict, slen), slot, exp_err);

fn diam_ok_rec(s:ints, idx:int, n:int) -> ints =
  __l_cvr(validate_diameter(s, n), idx);

fn diam_err_rec(s:ints, idx:int, n:int, exp_err:int) -> ints =
  __l_cer(validate_diameter(s, n), idx, exp_err);

fn diam_sverr(s:ints, slot:int, n:int, exp_err:int) -> ints =
  __l_sverr(validate_diameter(s, n), slot, exp_err);

fn rec_and2(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 6100) == 1 && r(s, 6101) == 1) ? 1 : 0);

fn rec_and3(s:ints, idx:int) -> ints =
  rec(s, idx, (r(s, 6100) == 1 && r(s, 6101) == 1 && r(s, 6102) == 1) ? 1 : 0);

// Packet builders
fn load_rad_hdr(s:ints, code:int, ident:int, len:int) -> ints =
  zero_bytes(put4(s, 1500, code, ident, len / 256, len % 256), 1504, 16);

fn load_secret(s:ints) -> ints =
  put4(put4(put4(w(s, 1228, 116),
    1216, 114, 97, 100, 105),
    1220, 117, 115, 45, 115),
    1224, 101, 99, 114, 101);

fn load_rad_hmac_pkt_v2(s:ints) -> ints =
  w(put4(put4(
    put4(put4(put4(put4(
      put8(put8(put4(s, 1500, 1, 7, 0, 45),
        1504, 1, 2, 3, 4, 5, 6, 7, 8),
        1512, 9, 10, 11, 12, 13, 14, 15, 16),
      1520, 80, 18, 44, 186),
      1524, 118, 254, 46, 46),
      1528, 211, 144, 248, 210),
      1532, 27, 138, 51, 48),
    1536, 232, 101, 1, 7),
    1540, 97, 108, 105, 99),
  1544, 101);

fn load_diam_hdr(s:ints, ver:int, mlen:int, cflags:int, ccode:int, app:int, hbh:int, e2e:int) -> ints =
  put4(
    put4(
      put4(
        put4(
          put4(s, 1500, ver, (mlen / 65536) % 256, (mlen / 256) % 256, mlen % 256),
          1504, cflags, (ccode / 65536) % 256, (ccode / 256) % 256, ccode % 256),
        1508, (app / 16777216) % 256, (app / 65536) % 256, (app / 256) % 256, app % 256),
      1512, (hbh / 16777216) % 256, (hbh / 65536) % 256, (hbh / 256) % 256, hbh % 256),
    1516, (e2e / 16777216) % 256, (e2e / 65536) % 256, (e2e / 256) % 256, e2e % 256);

fn put_diam_avp_hdr(s:ints, off:int, code:int, flags:int, len:int) -> ints =
  put4(put4(s, off, (code / 16777216) % 256, (code / 65536) % 256, (code / 256) % 256, code % 256),
    off + 4, flags, (len / 65536) % 256, (len / 256) % 256, len % 256);

// ---------------------------------------------------------------------------
// 40-check deterministic gate
// ---------------------------------------------------------------------------
fn run_rad_1(s:ints) -> ints =
  let c1 = rad_ok_rec(load_rad_hdr(s, 1, 1, 20), 1, 20, 0, 0) in
  let c2 = rad_ok_rec(put4(put4(put4(load_rad_hdr(c1, 1, 2, 31), 1520, 1, 5, 97, 98), 1524, 99, 4, 6, 10), 1528, 0, 0, 1, 0), 2, 31, 0, 0) in
  let c3 = rad_err_rec(load_rad_hdr(c2, 1, 1, 19), 3, 19, 0, 0, 1) in
  let c4 = rad_err_rec(load_rad_hdr(c3, 1, 1, 4097), 4, 4097, 0, 0, 1) in
  let s5a = rad_sverr(load_rad_hdr(c4, 1, 1, 24), 6100, 20, 0, 0, 2) in
  let s5b = rad_sverr(load_rad_hdr(s5a, 1, 1, 20), 6101, 24, 0, 0, 2) in
  let c5 = rec_and2(s5b, 5) in
  let s6a = rad_sverr(load_rad_hdr(c5, 0, 1, 20), 6100, 20, 0, 0, 3) in
  let s6b = rad_sverr(load_rad_hdr(s6a, 255, 1, 20), 6101, 20, 0, 0, 3) in
  let c6 = rec_and2(s6b, 6) in
  let s7a = rad_sverr(put4(load_rad_hdr(c6, 1, 1, 22), 1520, 1, 0, 0, 0), 6100, 22, 0, 0, 4) in
  let s7b = rad_sverr(put4(load_rad_hdr(s7a, 1, 1, 22), 1520, 1, 1, 0, 0), 6101, 22, 0, 0, 4) in
  let c7 = rec_and2(s7b, 7) in
  let c8 = rad_err_rec(put4(load_rad_hdr(c7, 1, 1, 24), 1520, 1, 8, 97, 98), 8, 24, 0, 0, 4) in
  let c9 = rad_ok_rec(zero_bytes(put4(load_rad_hdr(c8, 1, 3, 38), 1520, 80, 18, 0, 0), 1524, 14), 9, 38, 0, 0) in
  let s10a = rad_sverr(zero_bytes(put4(load_rad_hdr(c9, 1, 3, 37), 1520, 80, 17, 0, 0), 1524, 13), 6100, 37, 0, 0, 5) in
  let s10b = rad_sverr(zero_bytes(put4(load_rad_hdr(s10a, 1, 3, 39), 1520, 80, 19, 0, 0), 1524, 15), 6101, 39, 0, 0, 5) in
  rec_and2(s10b, 10);

fn run_rad_2(s:ints) -> ints =
  let c11 = rad_err_rec(zero_bytes(put4(zero_bytes(put4(load_rad_hdr(s, 1, 4, 56), 1520, 80, 18, 0, 0), 1524, 14), 1538, 80, 18, 0, 0), 1542, 14), 11, 56, 0, 0, 6) in
  let c12 = rad_err_rec(put4(load_rad_hdr(c11, 1, 5, 24), 1520, 33, 4, 1, 2), 12, 24, 0, 0, 7) in
  let c13 = rad_ok_rec(put4(zero_bytes(put4(load_rad_hdr(c12, 1, 5, 42), 1520, 80, 18, 0, 0), 1524, 14), 1538, 33, 4, 1, 2), 13, 42, 0, 0) in
  let c14 = rad_err_rec(put4(load_rad_hdr(c13, 1, 6, 24), 1520, 1, 4, 97, 98), 14, 24, 1, 0, 8) in
  let c15 = rad_err_rec(zero_bytes(put4(put4(load_rad_hdr(c14, 1, 6, 42), 1520, 1, 4, 97, 98), 1524, 80, 18, 0, 0), 1528, 14), 15, 42, 1, 0, 9) in
  let c16 = rad_ok_rec(put4(zero_bytes(put4(load_rad_hdr(c15, 2, 7, 42), 1520, 80, 18, 0, 0), 1524, 14), 1538, 33, 4, 9, 8), 16, 42, 0, 0) in
  let c17 = rad_ok_rec(load_rad_hmac_pkt_v2(load_secret(c16)), 17, 45, 1, 13) in
  let c18 = rad_err_rec(w(load_rad_hmac_pkt_v2(load_secret(c17)), 1522, 45), 18, 45, 1, 13, 10) in
  let c19 = rad_err_rec(w(load_rad_hmac_pkt_v2(load_secret(c18)), 1540, 98), 19, 45, 1, 13, 10) in
  rad_err_rec(w(load_rad_hmac_pkt_v2(load_secret(c19)), 1216, 120), 20, 45, 1, 13, 10);

fn __l_diam27_chk(s:ints) -> ints =
  rec(s, 27,
    (r(s, 6000) == 1 && r(s, 6004) == 257 && r(s, 6014) == 240 &&
     r(s, 6005) == 4 && r(s, 6012) == 100 && r(s, 6013) == 200) ? 1 : 0);

fn run_diam_1(s:ints) -> ints =
  let c21 = diam_ok_rec(load_diam_hdr(s, 1, 20, 128, 257, 0, 1, 2), 21, 20) in
  let s22a = diam_sverr(load_diam_hdr(c21, 0, 20, 128, 257, 0, 1, 2), 6100, 20, 11) in
  let s22b = diam_sverr(load_diam_hdr(s22a, 2, 20, 128, 257, 0, 1, 2), 6101, 20, 11) in
  let c22 = rec_and2(s22b, 22) in
  let c23 = diam_err_rec(load_diam_hdr(c22, 1, 16, 128, 257, 0, 1, 2), 23, 16, 12) in
  let s24a = diam_sverr(load_diam_hdr(c23, 1, 21, 128, 257, 0, 1, 2), 6100, 21, 13) in
  let s24b = diam_sverr(load_diam_hdr(s24a, 1, 22, 128, 257, 0, 1, 2), 6101, 22, 13) in
  let s24c = diam_sverr(load_diam_hdr(s24b, 1, 23, 128, 257, 0, 1, 2), 6102, 23, 13) in
  let c24 = rec_and3(s24c, 24) in
  let c25 = diam_err_rec(load_diam_hdr(c24, 1, 24, 128, 257, 0, 1, 2), 25, 20, 12) in
  let s26a = diam_sverr(load_diam_hdr(c25, 1, 20, 15, 257, 0, 1, 2), 6100, 20, 14) in
  let s26b = diam_sverr(load_diam_hdr(s26a, 1, 20, 129, 257, 0, 1, 2), 6101, 20, 14) in
  let c26 = rec_and2(s26b, 26) in
  let c27 = __l_diam27_chk(validate_diameter(load_diam_hdr(c26, 1, 20, 240, 257, 4, 100, 200), 20)) in
  let c28 = diam_ok_rec(put4(put_diam_avp_hdr(load_diam_hdr(c27, 1, 32, 128, 257, 0, 1, 2), 1520, 264, 64, 12), 1528, 104, 111, 115, 116), 28, 32) in
  let c29 = diam_ok_rec(put4(put_diam_avp_hdr(load_diam_hdr(c28, 1, 32, 128, 257, 0, 1, 2), 1520, 264, 64, 9), 1528, 97, 0, 0, 0), 29, 32) in
  diam_ok_rec(put4(put_diam_avp_hdr(load_diam_hdr(c29, 1, 32, 128, 257, 0, 1, 2), 1520, 264, 64, 10), 1528, 97, 98, 0, 0), 30, 32);

fn __l_diam40_a(s:ints) -> ints =
  w(s, 6100, (r(s, 6000) == 1 && r(s, 6010) == 4) ? 1 : 0);

fn __l_diam40_load(s:ints) -> ints =
  let s0 = load_diam_hdr(s, 1, 68, 0, 257, 0, 10, 20) in
  let s1 = put4(put_diam_avp_hdr(s0, 1520, 264, 64, 12), 1528, 104, 111, 115, 116) in
  let s2 = put4(put_diam_avp_hdr(s1, 1532, 296, 64, 12), 1540, 114, 108, 109, 49) in
  let s3 = put4(put_diam_avp_hdr(s2, 1544, 268, 64, 12), 1552, 0, 0, 7, 209) in
  put4(put_diam_avp_hdr(s3, 1556, 9999, 0, 12), 1564, 1, 2, 3, 4);

fn run_diam_2(s:ints) -> ints =
  let c31 = diam_ok_rec(put4(put_diam_avp_hdr(load_diam_hdr(s, 1, 32, 128, 257, 0, 1, 2), 1520, 264, 64, 11), 1528, 97, 98, 99, 0), 31, 32) in
  let c32 = diam_err_rec(put4(put_diam_avp_hdr(load_diam_hdr(c31, 1, 32, 128, 257, 0, 1, 2), 1520, 264, 64, 9), 1528, 97, 0, 0, 1), 32, 32, 17) in
  let c33 = diam_ok_rec(put4(put4(put_diam_avp_hdr(load_diam_hdr(c32, 1, 36, 128, 257, 0, 1, 2), 1520, 260, 192, 16), 1528, 0, 0, 40, 175), 1532, 1, 2, 3, 4), 33, 36) in
  let s34a = diam_sverr(put4(put_diam_avp_hdr(load_diam_hdr(c33, 1, 32, 128, 257, 0, 1, 2), 1520, 264, 31, 12), 1528, 1, 2, 3, 4), 6100, 32, 15) in
  let s34b = diam_sverr(put4(put_diam_avp_hdr(load_diam_hdr(s34a, 1, 32, 128, 257, 0, 1, 2), 1520, 264, 65, 12), 1528, 1, 2, 3, 4), 6101, 32, 15) in
  let c34 = rec_and2(s34b, 34) in
  let c35 = diam_err_rec(put_diam_avp_hdr(load_diam_hdr(c34, 1, 28, 128, 257, 0, 1, 2), 1520, 264, 64, 7), 35, 28, 16) in
  let c36 = diam_err_rec(put4(put_diam_avp_hdr(load_diam_hdr(c35, 1, 32, 128, 257, 0, 1, 2), 1520, 260, 192, 11), 1528, 0, 0, 40, 175), 36, 32, 16) in
  let c37 = diam_err_rec(put4(put_diam_avp_hdr(load_diam_hdr(c36, 1, 32, 128, 257, 0, 1, 2), 1520, 264, 64, 13), 1528, 1, 2, 3, 4), 37, 32, 16) in
  let c38 = diam_err_rec(put4(put_diam_avp_hdr(load_diam_hdr(c37, 1, 32, 128, 257, 0, 1, 2), 1520, 9999, 64, 12), 1528, 1, 2, 3, 4), 38, 32, 18) in
  let c39 = diam_ok_rec(put4(put_diam_avp_hdr(load_diam_hdr(c38, 1, 32, 128, 257, 0, 1, 2), 1520, 9999, 0, 12), 1528, 1, 2, 3, 4), 39, 32) in
  let s40a = __l_diam40_a(validate_diameter(__l_diam40_load(c39), 68)) in
  let s40b = diam_sverr(w(__l_diam40_load(s40a), 1560, 64), 6101, 68, 18) in
  rec_and2(s40b, 40);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int, h17:int, h18:int, h19:int, h20:int) -> ints =
  w(w(w(s, 7936, (passed == 40 && total == 40) ? 1 : 0),
      7942, (h17 == 1 && h18 == 1 && h19 == 1 && h20 == 1) ? 1 : 0),
    7943, 1380009028);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938), r(s, 7960), r(s, 7961), r(s, 7962), r(s, 7963));

fn main(s:ints) -> ints =
  __l_main_end(
    iterate(group_ok_step, 20,
      w(iterate(group_ok_step, 20,
        w(run_diam_2(run_diam_1(run_rad_2(run_rad_1(w(w(w(s, 7937, 0), 7938, 0), 7939, 0))))),
          7940, 1),
        7944, 7940),
        7941, 1),
      7964, 7941));
