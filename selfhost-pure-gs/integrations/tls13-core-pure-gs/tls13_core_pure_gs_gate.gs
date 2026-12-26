// Standalone Pure-GS Zero-Libc TLS 1.3 Core Record Layer, Handshake Framing,
// Key Schedule (RFC 8446 / RFC 8448), Transcript Binding & Anti-Downgrade Gate.
// Subsystem: selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Reuses std/tls13, std/hkdf, std/hmac, and std/sha256 read-only (zero edits to std/).
//
// Memory Map (8192 i32 words):
//   0..2047     : std/sha256 + std/hmac workspace (digest 96..127, ok=192, err=193, out_len=194)
//   2048..2079  : zeros / salt (32B)
//   2080..2111  : dhe / ikm (32B)
//   2112..2143  : prk scratch (32B)
//   2144..2175  : early_secret (32B)
//   2176..2207  : derived_early (32B)
//   2208..2239  : handshake_secret (32B)
//   2240..2271  : empty_hash = SHA-256("") (32B)
//   2272..2303  : transcript_hash (32B)
//   2304..2335  : c_hs_traffic (32B)
//   2336..2367  : s_hs_traffic (32B)
//   2368..2399  : c_key (16B)
//   2400..2431  : c_iv (12B)
//   2432..2463  : fin_key (32B)
//   2464..2495  : verify_data (32B)
//   2500..2899  : hkdf_label_buf
//   2900..3099  : expected_vec scratch
//   3100..3199  : transcript_msg_buf (inside >=2048 for std_hmac_sha256_run)
//   3488..4063  : std/hkdf internal Expand scratch (do not touch)
//   4200..4499  : record_buf
//   4500..4999  : hs_buf
//   6000..6031  : ctrl registers
//   7936..7943  : Region Summary ABI (MAGIC = 1412510531 = 0x54313343 "T13C")
//   7944..7983  : per-check pass flags (1..40)

import std/tls13
import std/hkdf

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// Control registers
fn R_ERR() -> int = 6000;
fn R_LEN() -> int = 6001;
fn R_CT() -> int = 6002;
fn R_VER() -> int = 6003;
fn R_STATE() -> int = 6004;
fn R_SUITE() -> int = 6005;
fn R_SRC() -> int = 6006;
fn R_DST() -> int = 6007;
fn R_VAL() -> int = 6008;
fn R_ACC() -> int = 6009;
fn R_A_OFF() -> int = 6010;
fn R_B_OFF() -> int = 6011;
fn R_OK() -> int = 6012;

// Error codes
// 0  = OK
// 1  = ERR_REC_TRUNC
// 2  = ERR_REC_CT
// 3  = ERR_REC_VER
// 4  = ERR_REC_LEN
// 5  = ERR_REC_CT_MIN
// 10 = ERR_HS_TRUNC
// 11 = ERR_HS_TYPE
// 12 = ERR_HS_VER
// 13 = ERR_HS_EXT_TRUNC
// 14 = ERR_HS_NO_SUP_VER
// 15 = ERR_HS_BAD_SUITE
// 16 = ERR_HS_DOWNGRADE_TLS12
// 17 = ERR_HS_DOWNGRADE_TLS11
// 18 = ERR_HS_STATE
// 20 = ERR_KDF_FAIL

fn rec_chk(s:ints, id:int, ok:int) -> ints =
  wr(s, 7943 + id, ok != 0 ? 1 : 0);

// Flat 3-arg copy/zero/fill helpers
fn copy_step(s:ints, i:int) -> ints =
  let so = rd(s, R_SRC()) in
  let d = rd(s, R_DST()) in
  let v = rd(s, so + i) in
  wr(s, d + i, v);

fn copy_range(s:ints, src_off:int, dst_off:int, n:int) -> ints =
  let s1 = wr(s, R_SRC(), src_off) in
  let s2 = wr(s1, R_DST(), dst_off) in
  iterate(copy_step, n, s2);

fn zero_step(s:ints, i:int) -> ints =
  let d = rd(s, R_DST()) in
  wr(s, d + i, 0);

fn zero_range(s:ints, dst_off:int, n:int) -> ints =
  let s1 = wr(s, R_DST(), dst_off) in
  iterate(zero_step, n, s1);

fn seq_step(s:ints, i:int) -> ints =
  let d = rd(s, R_DST()) in
  let v = rd(s, R_VAL()) in
  wr(s, d + i, u32_and(v + i, 255));

fn fill_seq(s:ints, dst:int, n:int, start_v:int) -> ints =
  let s1 = wr(s, R_DST(), dst) in
  let s2 = wr(s1, R_VAL(), start_v) in
  iterate(seq_step, n, s2);

fn ct_eq_step(s:ints, i:int) -> ints =
  let a = rd(s, R_A_OFF()) in
  let b = rd(s, R_B_OFF()) in
  let va = rd(s, a + i) in
  let vb = rd(s, b + i) in
  let acc = rd(s, R_ACC()) in
  wr(s, R_ACC(), u32_or(acc, u32_xor(va, vb)));

fn ct_eq_n_run(s:ints, a_off:int, b_off:int, n:int) -> ints =
  let s1 = wr(s, R_A_OFF(), a_off) in
  let s2 = wr(s1, R_B_OFF(), b_off) in
  let s3 = wr(s2, R_ACC(), 0) in
  iterate(ct_eq_step, n, s3);

// --- 1. Record Layer (RFC 8446 §5.1 / §5.2) ---
fn tls13_emit_rec_hdr(s:ints, base:int, ct:int, legacy_ver:int, plen:int) -> ints =
  let s1 = wr(s, base, u32_and(ct, 255)) in
  let s2 = wr(s1, base + 1, u32_and(u32_shr(legacy_ver, 8), 255)) in
  let s3 = wr(s2, base + 2, u32_and(legacy_ver, 255)) in
  let s4 = wr(s3, base + 3, u32_and(u32_shr(plen, 8), 255)) in
  wr(s4, base + 4, u32_and(plen, 255));

fn tls13_parse_rec_hdr(s:ints, base:int, avail:int, is_cipher:int) -> ints =
  let ct = rd(s, base) in
  let ver = u32_or(u32_shl(rd(s, base + 1), 8), rd(s, base + 2)) in
  let plen = u32_or(u32_shl(rd(s, base + 3), 8), rd(s, base + 4)) in
  let max_len = is_cipher == 1 ? std_tls13_max_ciphertext() : std_tls13_max_plaintext() in
  let err = avail < 5 ? 1 :
            std_tls13_ct_valid(ct) == 0 ? 2 :
            ver != std_tls13_legacy_version() ? 3 :
            (plen < 0 || plen > max_len) ? 4 :
            (is_cipher == 1 && ct == 23 && plen < 17) ? 5 : 0 in
  let s1 = wr(s, R_ERR(), err) in
  let s2 = wr(s1, R_CT(), ct) in
  let s3 = wr(s2, R_VER(), ver) in
  wr(s3, R_LEN(), plen);

// --- 2. Handshake Framing & Anti-Downgrade (RFC 8446 §4.1.2 / §4.1.3) ---
// Sentinel check over 8 bytes at rand_base + 24: "DOWNGRD\x01" (TLS1.2) / "DOWNGRD\x00" (TLS1.1)
fn check_downgrade_sentinel(s:ints, rand_base:int) -> int =
  let b0 = rd(s, rand_base + 24) in
  let b1 = rd(s, rand_base + 25) in
  let b2 = rd(s, rand_base + 26) in
  let b3 = rd(s, rand_base + 27) in
  let b4 = rd(s, rand_base + 28) in
  let b5 = rd(s, rand_base + 29) in
  let b6 = rd(s, rand_base + 30) in
  let b7 = rd(s, rand_base + 31) in
  let is_dg = (b0 == 68 && b1 == 79 && b2 == 87 && b3 == 78 && b4 == 71 && b5 == 82 && b6 == 68) ? 1 : 0 in
  (is_dg == 1 && b7 == 1) ? 16 : ((is_dg == 1 && b7 == 0) ? 17 : 0);

// HRR magic prefix: cf 21 ad 74 e5 9a 61 11 (first 8 bytes of SHA-256("HelloRetryRequest"))
fn is_hrr_random(s:ints, rand_base:int) -> int =
  let ok4 = std_tls13_is_hrr_marker(rd(s, rand_base), rd(s, rand_base + 1), rd(s, rand_base + 2), rd(s, rand_base + 3)) in
  let ok8 = (rd(s, rand_base + 4) == 229 && rd(s, rand_base + 5) == 154 && rd(s, rand_base + 6) == 97 && rd(s, rand_base + 7) == 17) ? 1 : 0 in
  (ok4 == 1 && ok8 == 1) ? 1 : 0;

// Validate ServerHello framing at base (4-byte hs hdr + body):
//   hs_type=2, len3, legacy_ver=0x0303, random[32], sid_len(1), sid[sid_len], suite[2], comp(1), exts_len[2], exts...
fn tls13_parse_server_hello(s:ints, base:int, total:int) -> ints =
  let ht = rd(s, base) in
  let blen = u32_or(u32_shl(rd(s, base + 1), 16), u32_or(u32_shl(rd(s, base + 2), 8), rd(s, base + 3))) in
  let lver = u32_or(u32_shl(rd(s, base + 4), 8), rd(s, base + 5)) in
  let rbase = base + 6 in
  let dg = check_downgrade_sentinel(s, rbase) in
  let sid_len = rd(s, base + 38) in
  let suit_off = base + 39 + sid_len in
  let suite = u32_or(u32_shl(rd(s, suit_off), 8), rd(s, suit_off + 1)) in
  let ext_off = suit_off + 3 in
  let ext_len = u32_or(u32_shl(rd(s, ext_off), 8), rd(s, ext_off + 1)) in
  let e0 = ext_off + 2 in
  // Check first extension is supported_versions (0x002b, len 2, val 0x0304)
  let etype = u32_or(u32_shl(rd(s, e0), 8), rd(s, e0 + 1)) in
  let elen = u32_or(u32_shl(rd(s, e0 + 2), 8), rd(s, e0 + 3)) in
  let eval = u32_or(u32_shl(rd(s, e0 + 4), 8), rd(s, e0 + 5)) in
  let err = total < 44 ? 10 :
            ht != 2 ? 11 :
            (4 + blen > total) ? 10 :
            lver != std_tls13_legacy_version() ? 12 :
            dg != 0 ? dg :
            std_tls13_cipher_suite_valid(suite) == 0 ? 15 :
            (e0 + ext_len > 4 + base + blen) ? 13 :
            (ext_len < 6 || etype != 43 || elen != 2 || eval != 772) ? 14 : 0 in
  let s1 = wr(s, R_ERR(), err) in
  let s2 = wr(s1, R_SUITE(), suite) in
  wr(s2, R_VER(), eval);

// Validate minimal ClientHello framing at base:
//   hs_type=1, len3, legacy_ver=0x0303, random[32], sid_len=0, suites_len=2, suite[2], comp_len=1, comp=0, exts_len[2], ext(43, len=3, list_len=2, 0x0304)
fn tls13_parse_client_hello(s:ints, base:int, total:int) -> ints =
  let ht = rd(s, base) in
  let blen = u32_or(u32_shl(rd(s, base + 1), 16), u32_or(u32_shl(rd(s, base + 2), 8), rd(s, base + 3))) in
  let lver = u32_or(u32_shl(rd(s, base + 4), 8), rd(s, base + 5)) in
  let sid_len = rd(s, base + 38) in
  let sl_off = base + 39 + sid_len in
  let slen = u32_or(u32_shl(rd(s, sl_off), 8), rd(s, sl_off + 1)) in
  let comp_off = sl_off + 2 + slen in
  let clen = rd(s, comp_off) in
  let ext_off = comp_off + 1 + clen in
  let ext_len = u32_or(u32_shl(rd(s, ext_off), 8), rd(s, ext_off + 1)) in
  let e0 = ext_off + 2 in
  let etype = u32_or(u32_shl(rd(s, e0), 8), rd(s, e0 + 1)) in
  let elen = u32_or(u32_shl(rd(s, e0 + 2), 8), rd(s, e0 + 3)) in
  let ev_len = rd(s, e0 + 4) in
  let ev = u32_or(u32_shl(rd(s, e0 + 5), 8), rd(s, e0 + 6)) in
  let err = total < 46 ? 10 :
            ht != 1 ? 11 :
            (4 + blen > total) ? 10 :
            lver != std_tls13_legacy_version() ? 12 :
            (e0 + ext_len > 4 + base + blen) ? 13 :
            (ext_len < 7 || etype != 43 || elen != 3 || ev_len != 2 || ev != 772) ? 14 : 0 in
  let s1 = wr(s, R_ERR(), err) in
  wr(s1, R_VER(), ev);

// State machine transition guard:
//   0=INIT --(CH)--> 1=CH_SENT --(SH)--> 2=SH_RECV --(EE/CERT/CV)--> 3=HS_DONE --(FIN)--> 4=CONNECTED
fn tls13_sm_next(cur:int, msg_type:int) -> int =
  (cur == 0 && msg_type == 1) ? 1 :
  (cur == 1 && msg_type == 2) ? 2 :
  (cur == 2 && msg_type == 8) ? 2 :
  (cur == 2 && msg_type == 11) ? 2 :
  (cur == 2 && msg_type == 15) ? 3 :
  (cur == 3 && msg_type == 20) ? 4 :
  (-1);

// --- 3. RFC 8446 §7.1 HKDF-Expand-Label over std/hkdf ---
// Builds HkdfLabel into s[2500..]:
//   uint16 length; opaque label<7..255> = "tls13 " + Label; opaque context<0..255>;
fn write_tls13_prefix(s:ints, base:int) -> ints =
  // "tls13 " = 116,108,115,49,51,32
  let s1 = wr(s, base, 116) in
  let s2 = wr(s1, base + 1, 108) in
  let s3 = wr(s2, base + 2, 115) in
  let s4 = wr(s3, base + 3, 49) in
  let s5 = wr(s4, base + 4, 51) in
  wr(s5, base + 5, 32);

fn build_hkdf_label(s:ints, out_len:int, lbl_src:int, lbl_len:int, ctx_src:int, ctx_len:int) -> ints =
  let total = std_tls13_hkdf_label_len(lbl_len, ctx_len) in
  let s1 = wr(s, 2500, u32_and(u32_shr(out_len, 8), 255)) in
  let s2 = wr(s1, 2501, u32_and(out_len, 255)) in
  let s3 = wr(s2, 2502, 6 + lbl_len) in
  let s4 = write_tls13_prefix(s3, 2503) in
  let s5 = lbl_len > 0 ? copy_range(s4, lbl_src, 2509, lbl_len) : s4 in
  let s6 = wr(s5, 2509 + lbl_len, ctx_len) in
  let s7 = ctx_len > 0 ? copy_range(s6, ctx_src, 2510 + lbl_len, ctx_len) : s6 in
  wr(s7, R_LEN(), total);

fn hkdf_expand_label(s:ints, secret_off:int, lbl_src:int, lbl_len:int, ctx_src:int, ctx_len:int, okm_off:int, out_len:int) -> ints =
  let s1 = build_hkdf_label(s, out_len, lbl_src, lbl_len, ctx_src, ctx_len) in
  let info_len = rd(s1, R_LEN()) in
  std_hkdf_expand_run(s1, secret_off, 32, 2500, info_len, okm_off, out_len);

// Label writers (into s[2950..])
fn put_lbl_derived(s:ints) -> ints =
  let s1 = wr(s, 2950, 100) in let s2 = wr(s1, 2951, 101) in
  let s3 = wr(s2, 2952, 114) in let s4 = wr(s3, 2953, 105) in
  let s5 = wr(s4, 2954, 118) in let s6 = wr(s5, 2955, 101) in
  wr(s6, 2956, 100);

fn put_lbl_c_hs(s:ints) -> ints =
  // "c hs traffic" (12B)
  let s1 = wr(s, 2950, 99) in  let s2 = wr(s1, 2951, 32) in
  let s3 = wr(s2, 2952, 104) in let s4 = wr(s3, 2953, 115) in
  let s5 = wr(s4, 2954, 32) in  let s6 = wr(s5, 2955, 116) in
  let s7 = wr(s6, 2956, 114) in let s8 = wr(s7, 2957, 97) in
  let s9 = wr(s8, 2958, 102) in let s10 = wr(s9, 2959, 102) in
  let s11 = wr(s10, 2960, 105) in wr(s11, 2961, 99);

fn put_lbl_s_hs(s:ints) -> ints =
  let s1 = put_lbl_c_hs(s) in wr(s1, 2950, 115);

fn put_lbl_key(s:ints) -> ints =
  let s1 = wr(s, 2950, 107) in let s2 = wr(s1, 2951, 101) in wr(s2, 2952, 121);

fn put_lbl_iv(s:ints) -> ints =
  let s1 = wr(s, 2950, 105) in wr(s1, 2951, 118);

fn put_lbl_finished(s:ints) -> ints =
  let s1 = wr(s, 2950, 102) in let s2 = wr(s1, 2951, 105) in
  let s3 = wr(s2, 2952, 110) in let s4 = wr(s3, 2953, 105) in
  let s5 = wr(s4, 2954, 115) in let s6 = wr(s5, 2955, 104) in
  let s7 = wr(s6, 2956, 101) in wr(s7, 2957, 100);

// Handshake fixture builders
fn put_valid_ch(s:ints) -> ints =
  let s0 = zero_range(s, 4500, 64) in
  let s1 = w4(s0, 4500, 1, 0, 0, 50) in
  let s2 = w4(s1, 4504, 3, 3, 0, 0) in
  let s3 = w4(s2, 4540, 2, 19, 1, 1) in
  let s4 = w4(s3, 4544, 0, 0, 7, 0) in
  let s5 = w4(s4, 4548, 43, 0, 3, 2) in
  let s6 = wr(s5, 4552, 3) in
  wr(s6, 4553, 4);

fn put_valid_sh(s:ints) -> ints =
  let s0 = zero_range(s, 4600, 64) in
  let s1 = w4(s0, 4600, 2, 0, 0, 46) in
  let s2 = w4(s1, 4604, 3, 3, 0, 0) in
  let s3 = w4(s2, 4638, 0, 19, 1, 0) in
  let s4 = w4(s3, 4642, 0, 6, 0, 43) in
  let s5 = w4(s4, 4646, 0, 2, 3, 4) in
  s5;

fn put_downgrade(s:ints, rbase:int, last_byte:int) -> ints =
  // "DOWNGRD" + last_byte at rbase+24..31
  let s1 = wr(s, rbase + 24, 68) in let s2 = wr(s1, rbase + 25, 79) in
  let s3 = wr(s2, rbase + 26, 87) in let s4 = wr(s3, rbase + 27, 78) in
  let s5 = wr(s4, rbase + 28, 71) in let s6 = wr(s5, rbase + 29, 82) in
  let s7 = wr(s6, rbase + 30, 68) in wr(s7, rbase + 31, last_byte);

// --- Group A: Record Layer (checks 1..10) ---
fn run_group_a1(s:ints) -> ints =
  let a0 = tls13_emit_rec_hdr(s, 4200, 22, 771, 54) in
  let a1 = tls13_parse_rec_hdr(a0, 4200, 59, 0) in
  let ok1 = (rd(a1, R_ERR()) == 0 && rd(a1, R_CT()) == 22 && rd(a1, R_LEN()) == 54) ? 1 : 0 in
  let a2 = rec_chk(a1, 1, ok1) in
  let a3 = tls13_emit_rec_hdr(a2, 4200, 23, 771, 100) in
  let a4 = tls13_parse_rec_hdr(a3, 4200, 105, 1) in
  let ok2 = (rd(a4, R_ERR()) == 0 && rd(a4, R_CT()) == 23 && rd(a4, R_LEN()) == 100) ? 1 : 0 in
  let a5 = rec_chk(a4, 2, ok2) in
  let a6 = tls13_emit_rec_hdr(a5, 4200, 21, 771, 2) in
  let a7 = tls13_parse_rec_hdr(a6, 4200, 7, 0) in
  let ok3 = (rd(a7, R_ERR()) == 0 && rd(a7, R_CT()) == 21) ? 1 : 0 in
  let a8 = rec_chk(a7, 3, ok3) in
  let a9 = tls13_emit_rec_hdr(a8, 4200, 22, 769, 10) in // 0x0301 rejected
  let a10 = tls13_parse_rec_hdr(a9, 4200, 15, 0) in
  let ok4 = rd(a10, R_ERR()) == 3 ? 1 : 0 in
  let a11 = rec_chk(a10, 4, ok4) in
  let a12 = tls13_emit_rec_hdr(a11, 4200, 22, 772, 10) in // 0x0304 in record hdr rejected
  let a13 = tls13_parse_rec_hdr(a12, 4200, 15, 0) in
  let ok5 = rd(a13, R_ERR()) == 3 ? 1 : 0 in
  rec_chk(a13, 5, ok5);

fn run_group_a2(s:ints) -> ints =
  let a0 = tls13_emit_rec_hdr(s, 4200, 24, 771, 10) in // invalid ct
  let a1 = tls13_parse_rec_hdr(a0, 4200, 15, 0) in
  let ok6 = rd(a1, R_ERR()) == 2 ? 1 : 0 in
  let a2 = rec_chk(a1, 6, ok6) in
  let a3 = tls13_emit_rec_hdr(a2, 4200, 22, 771, 16385) in // > max plaintext
  let a4 = tls13_parse_rec_hdr(a3, 4200, 16390, 0) in
  let ok7 = rd(a4, R_ERR()) == 4 ? 1 : 0 in
  let a5 = rec_chk(a4, 7, ok7) in
  let a6 = tls13_emit_rec_hdr(a5, 4200, 23, 771, 16640) in // exact max ciphertext
  let a7 = tls13_parse_rec_hdr(a6, 4200, 16645, 1) in
  let ok8 = rd(a7, R_ERR()) == 0 ? 1 : 0 in
  let a8 = rec_chk(a7, 8, ok8) in
  let a9 = tls13_emit_rec_hdr(a8, 4200, 23, 771, 16641) in // > max ciphertext
  let a10 = tls13_parse_rec_hdr(a9, 4200, 16646, 1) in
  let ok9 = rd(a10, R_ERR()) == 4 ? 1 : 0 in
  let a11 = rec_chk(a10, 9, ok9) in
  let a12 = tls13_emit_rec_hdr(a11, 4200, 23, 771, 16) in // < 17B ciphertext min
  let a13 = tls13_parse_rec_hdr(a12, 4200, 21, 1) in
  let ok10 = rd(a13, R_ERR()) == 5 ? 1 : 0 in
  rec_chk(a13, 10, ok10);

// --- Group B: Handshake Framing & Anti-Downgrade (checks 11..24) ---
fn run_group_b1(s:ints) -> ints =
  let b0 = put_valid_ch(s) in
  let b1 = tls13_parse_client_hello(b0, 4500, 54) in
  let ok11 = (rd(b1, R_ERR()) == 0 && rd(b1, R_VER()) == 772) ? 1 : 0 in
  let b2 = rec_chk(b1, 11, ok11) in
  let b3 = wr(b2, 4548, 99) in // wrong ext type
  let b4 = tls13_parse_client_hello(b3, 4500, 54) in
  let ok12 = rd(b4, R_ERR()) == 14 ? 1 : 0 in
  let b5 = rec_chk(b4, 12, ok12) in
  let b6 = wr(b5, 4548, 43) in
  let b7 = wr(b6, 4553, 3) in // legacy 0x0303 only
  let b8 = tls13_parse_client_hello(b7, 4500, 54) in
  let ok13 = rd(b8, R_ERR()) == 14 ? 1 : 0 in
  let b9 = rec_chk(b8, 13, ok13) in
  let b10 = wr(b9, 4553, 4) in
  let b11 = wr(b10, 4505, 1) in // bad legacy_version 0x0301
  let b12 = tls13_parse_client_hello(b11, 4500, 54) in
  let ok14 = rd(b12, R_ERR()) == 12 ? 1 : 0 in
  let b13 = rec_chk(b12, 14, ok14) in
  let b14 = wr(b13, 4505, 3) in
  let b15 = tls13_parse_client_hello(b14, 4500, 40) in // truncated
  let ok15 = rd(b15, R_ERR()) == 10 ? 1 : 0 in
  rec_chk(b15, 15, ok15);

fn run_group_b2(s:ints) -> ints =
  let b0 = put_valid_sh(s) in
  let b1 = tls13_parse_server_hello(b0, 4600, 50) in
  let ok16 = (rd(b1, R_ERR()) == 0 && rd(b1, R_SUITE()) == 4865 && rd(b1, R_VER()) == 772) ? 1 : 0 in
  let b2 = rec_chk(b1, 16, ok16) in
  let b3 = wr(b2, 4640, 2) in // TLS_AES_256_GCM_SHA384 (0x1302)
  let b4 = tls13_parse_server_hello(b3, 4600, 50) in
  let ok17 = (rd(b4, R_ERR()) == 0 && rd(b4, R_SUITE()) == 4866) ? 1 : 0 in
  let b5 = rec_chk(b4, 17, ok17) in
  let b6 = wr(b5, 4640, 3) in // TLS_CHACHA20_POLY1305_SHA256 (0x1303)
  let b7 = tls13_parse_server_hello(b6, 4600, 50) in
  let ok18 = (rd(b7, R_ERR()) == 0 && rd(b7, R_SUITE()) == 4867) ? 1 : 0 in
  let b8 = rec_chk(b7, 18, ok18) in
  let b9 = wr(b8, 4640, 99) in // invalid cipher suite
  let b10 = tls13_parse_server_hello(b9, 4600, 50) in
  let ok19 = rd(b10, R_ERR()) == 15 ? 1 : 0 in
  let b11 = rec_chk(b10, 19, ok19) in
  let b12 = wr(b11, 4640, 1) in
  let b13 = wr(b12, 4649, 3) in // SH missing 0x0304
  let b14 = tls13_parse_server_hello(b13, 4600, 50) in
  let ok20 = rd(b14, R_ERR()) == 14 ? 1 : 0 in
  rec_chk(b14, 20, ok20);

fn run_group_b3(s:ints) -> ints =
  let b0 = put_valid_sh(s) in
  let b1 = put_downgrade(b0, 4606, 1) in // TLS 1.2 downgrade sentinel
  let b2 = tls13_parse_server_hello(b1, 4600, 50) in
  let ok21 = rd(b2, R_ERR()) == 16 ? 1 : 0 in
  let b3 = rec_chk(b2, 21, ok21) in
  let b4 = put_downgrade(b3, 4606, 0) in // TLS 1.1 downgrade sentinel
  let b5 = tls13_parse_server_hello(b4, 4600, 50) in
  let ok22 = rd(b5, R_ERR()) == 17 ? 1 : 0 in
  let b6 = rec_chk(b5, 22, ok22) in
  // HRR magic marker detection (first 8 bytes cf 21 ad 74 e5 9a 61 11)
  let b7 = wr(b6, 4700, 207) in let b8 = wr(b7, 4701, 33) in
  let b9 = wr(b8, 4702, 173) in let b10 = wr(b9, 4703, 116) in
  let b11 = wr(b10, 4704, 229) in let b12 = wr(b11, 4705, 154) in
  let b13 = wr(b12, 4706, 97) in let b14 = wr(b13, 4707, 17) in
  let ok23 = is_hrr_random(b14, 4700) == 1 ? 1 : 0 in
  let b15 = rec_chk(b14, 23, ok23) in
  // Truncated ClientHello extension rejected
  let b16 = put_valid_ch(b15) in
  let b17 = wr(b16, 4546, 20) in // ext_len exceeds body
  let b18 = tls13_parse_client_hello(b17, 4500, 54) in
  let ok24 = rd(b18, R_ERR()) == 13 ? 1 : 0 in
  rec_chk(b18, 24, ok24);

// --- Group C: RFC 8448 Key Schedule & Transcript Binding (checks 25..36) ---
fn w4(s:ints, off:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = wr(s, off, a) in
  let s2 = wr(s1, off + 1, b) in
  let s3 = wr(s2, off + 2, c) in
  wr(s3, off + 3, d);

fn put_vec_empty_hash(s:ints) -> ints =
  let v1 = w4(s, 2900, 227, 176, 196, 66) in
  let v2 = w4(v1, 2904, 152, 252, 28, 20) in
  let v3 = w4(v2, 2908, 154, 251, 244, 200) in
  let v4 = w4(v3, 2912, 153, 111, 185, 36) in
  let v5 = w4(v4, 2916, 39, 174, 65, 228) in
  let v6 = w4(v5, 2920, 100, 155, 147, 76) in
  let v7 = w4(v6, 2924, 164, 149, 153, 27) in
  w4(v7, 2928, 120, 82, 184, 85);
fn put_vec_early(s:ints) -> ints =
  let v1 = w4(s, 2900, 51, 173, 10, 28) in
  let v2 = w4(v1, 2904, 96, 126, 192, 59) in
  let v3 = w4(v2, 2908, 9, 230, 205, 152) in
  let v4 = w4(v3, 2912, 147, 104, 12, 226) in
  let v5 = w4(v4, 2916, 16, 173, 243, 0) in
  let v6 = w4(v5, 2920, 170, 31, 38, 96) in
  let v7 = w4(v6, 2924, 225, 178, 46, 16) in
  w4(v7, 2928, 241, 112, 249, 42);
fn put_vec_derived(s:ints) -> ints =
  let v1 = w4(s, 2900, 111, 38, 21, 161) in
  let v2 = w4(v1, 2904, 8, 199, 2, 197) in
  let v3 = w4(v2, 2908, 103, 143, 84, 252) in
  let v4 = w4(v3, 2912, 157, 186, 182, 151) in
  let v5 = w4(v4, 2916, 22, 192, 118, 24) in
  let v6 = w4(v5, 2920, 156, 72, 37, 12) in
  let v7 = w4(v6, 2924, 235, 234, 195, 87) in
  w4(v7, 2928, 108, 54, 17, 186);
fn put_vec_hs(s:ints) -> ints =
  let v1 = w4(s, 2900, 221, 190, 55, 97) in
  let v2 = w4(v1, 2904, 77, 1, 74, 140) in
  let v3 = w4(v2, 2908, 25, 219, 10, 71) in
  let v4 = w4(v3, 2912, 149, 94, 230, 147) in
  let v5 = w4(v4, 2916, 11, 62, 231, 39) in
  let v6 = w4(v5, 2920, 196, 8, 56, 107) in
  let v7 = w4(v6, 2924, 162, 116, 52, 73) in
  w4(v7, 2928, 98, 176, 224, 21);
fn put_vec_tr(s:ints) -> ints =
  let v1 = w4(s, 2900, 128, 218, 208, 151) in
  let v2 = w4(v1, 2904, 207, 250, 246, 167) in
  let v3 = w4(v2, 2908, 17, 71, 252, 246) in
  let v4 = w4(v3, 2912, 212, 21, 210, 242) in
  let v5 = w4(v4, 2916, 69, 89, 196, 43) in
  let v6 = w4(v5, 2920, 67, 6, 79, 193) in
  let v7 = w4(v6, 2924, 41, 8, 116, 108) in
  w4(v7, 2928, 110, 78, 238, 207);
fn put_vec_chs(s:ints) -> ints =
  let v1 = w4(s, 2900, 249, 176, 113, 185) in
  let v2 = w4(v1, 2904, 215, 190, 114, 184) in
  let v3 = w4(v2, 2908, 32, 239, 196, 76) in
  let v4 = w4(v3, 2912, 63, 254, 125, 158) in
  let v5 = w4(v4, 2916, 39, 173, 132, 192) in
  let v6 = w4(v5, 2920, 50, 168, 191, 190) in
  let v7 = w4(v6, 2924, 24, 51, 69, 67) in
  w4(v7, 2928, 185, 72, 243, 24);
fn put_vec_shs(s:ints) -> ints =
  let v1 = w4(s, 2900, 231, 203, 44, 193) in
  let v2 = w4(v1, 2904, 65, 154, 127, 160) in
  let v3 = w4(v2, 2908, 170, 79, 133, 172) in
  let v4 = w4(v3, 2912, 189, 57, 187, 12) in
  let v5 = w4(v4, 2916, 42, 38, 88, 114) in
  let v6 = w4(v5, 2920, 50, 125, 18, 59) in
  let v7 = w4(v6, 2924, 11, 143, 116, 15) in
  w4(v7, 2928, 3, 178, 172, 4);
fn put_vec_ckey(s:ints) -> ints =
  let v1 = w4(s, 2900, 102, 242, 76, 248) in
  let v2 = w4(v1, 2904, 184, 24, 110, 26) in
  let v3 = w4(v2, 2908, 201, 106, 253, 115) in
  w4(v3, 2912, 21, 185, 136, 82);
fn put_vec_civ(s:ints) -> ints =
  let v1 = w4(s, 2900, 156, 206, 197, 187) in
  let v2 = w4(v1, 2904, 74, 92, 128, 106) in
  w4(v2, 2908, 119, 203, 145, 237);
fn put_vec_finkey(s:ints) -> ints =
  let v1 = w4(s, 2900, 184, 92, 95, 24) in
  let v2 = w4(v1, 2904, 174, 201, 177, 156) in
  let v3 = w4(v2, 2908, 199, 14, 179, 97) in
  let v4 = w4(v3, 2912, 75, 250, 133, 119) in
  let v5 = w4(v4, 2916, 128, 126, 72, 154) in
  let v6 = w4(v5, 2920, 207, 33, 123, 92) in
  let v7 = w4(v6, 2924, 7, 43, 176, 189) in
  w4(v7, 2928, 84, 231, 239, 127);
fn put_vec_vdata(s:ints) -> ints =
  let v1 = w4(s, 2900, 192, 183, 73, 73) in
  let v2 = w4(v1, 2904, 144, 106, 124, 139) in
  let v3 = w4(v2, 2908, 224, 214, 91, 27) in
  let v4 = w4(v3, 2912, 50, 125, 248, 206) in
  let v5 = w4(v4, 2916, 95, 118, 14, 149) in
  let v6 = w4(v5, 2920, 211, 126, 66, 136) in
  let v7 = w4(v6, 2924, 134, 14, 198, 99) in
  w4(v7, 2928, 161, 89, 135, 26);
fn run_group_c1(s:ints) -> ints =
  // 25: EMPTY_HASH = SHA-256("")
  let c0 = std_sha256_digest_bytes_run(s, 2048, 0) in
  let c1 = copy_range(c0, 96, 2240, 32) in
  let c2 = put_vec_empty_hash(c1) in
  let ok25 = std_hmac_ct_eq_32(c2, 2240, 2900) in
  let c3 = rec_chk(c2, 25, ok25) in
  // 26: RFC 8448 early_secret = HKDF-Extract(0*32, 0*32)
  let c4 = zero_range(c3, 2048, 32) in
  let c5 = std_hkdf_extract_run(c4, 2048, 32, 2048, 32) in
  let c6 = copy_range(c5, 96, 2144, 32) in
  let c7 = put_vec_early(c6) in
  let ok26 = std_hmac_ct_eq_32(c7, 2144, 2900) in
  let c8 = rec_chk(c7, 26, ok26) in
  // 27: RFC 8448 derived_early = Derive-Secret(early_secret, "derived", "")
  let c9 = put_lbl_derived(c8) in
  let c10 = hkdf_expand_label(c9, 2144, 2950, 7, 2240, 32, 2176, 32) in
  let c11 = put_vec_derived(c10) in
  let ok27 = std_hmac_ct_eq_32(c11, 2176, 2900) in
  let c12 = rec_chk(c11, 27, ok27) in
  // 28: handshake_secret = HKDF-Extract(derived_early, dhe=0..31)
  let c13 = fill_seq(c12, 2080, 32, 0) in
  let c14 = std_hkdf_extract_run(c13, 2176, 32, 2080, 32) in
  let c15 = copy_range(c14, 96, 2208, 32) in
  let c16 = put_vec_hs(c15) in
  let ok28 = std_hmac_ct_eq_32(c16, 2208, 2900) in
  rec_chk(c16, 28, ok28);

fn run_group_c2(s:ints) -> ints =
  // 29: HkdfLabel wire layout check ("tls13 derived", ctx=32B, out=32B -> 2+1+6+7+1+32 = 49B)
  let ok29 = std_tls13_hkdf_label_len(7, 32) == 49 ? 1 : 0 in
  let c0 = rec_chk(s, 29, ok29) in
  // 30: transcript_hash = SHA-256(0x01 0x00 0x00 0x04 "test")
  let c1 = wr(c0, 3100, 1) in let c2 = wr(c1, 3101, 0) in let c3 = wr(c2, 3102, 0) in let c4 = wr(c3, 3103, 4) in
  let c5 = wr(c4, 3104, 116) in let c6 = wr(c5, 3105, 101) in let c7 = wr(c6, 3106, 115) in let c8 = wr(c7, 3107, 116) in
  let c9 = std_sha256_digest_bytes_run(c8, 3100, 8) in
  let c10 = copy_range(c9, 96, 2272, 32) in
  let c11 = put_vec_tr(c10) in
  let ok30 = std_hmac_ct_eq_32(c11, 2272, 2900) in
  let c12 = rec_chk(c11, 30, ok30) in
  // 31: c_hs_traffic = Derive-Secret(hs_secret, "c hs traffic", tr_msg)
  let c13 = put_lbl_c_hs(c12) in
  let c14 = hkdf_expand_label(c13, 2208, 2950, 12, 2272, 32, 2304, 32) in
  let c15 = put_vec_chs(c14) in
  let ok31 = std_hmac_ct_eq_32(c15, 2304, 2900) in
  let c16 = rec_chk(c15, 31, ok31) in
  // 32: s_hs_traffic = Derive-Secret(hs_secret, "s hs traffic", tr_msg)
  let c17 = put_lbl_s_hs(c16) in
  let c18 = hkdf_expand_label(c17, 2208, 2950, 12, 2272, 32, 2336, 32) in
  let c19 = put_vec_shs(c18) in
  let ok32 = std_hmac_ct_eq_32(c19, 2336, 2900) in
  rec_chk(c19, 32, ok32);

fn run_group_c3(s:ints) -> ints =
  // 33: c_key = HKDF-Expand-Label(c_hs_traffic, "key", "", 16)
  let c0 = put_lbl_key(s) in
  let c1 = hkdf_expand_label(c0, 2304, 2950, 3, 2240, 0, 2368, 16) in
  let c2 = put_vec_ckey(c1) in
  let c2b = ct_eq_n_run(c2, 2368, 2900, 16) in
  let ok33 = rd(c2b, R_ACC()) == 0 ? 1 : 0 in
  let c3 = rec_chk(c2b, 33, ok33) in
  // 34: c_iv = HKDF-Expand-Label(c_hs_traffic, "iv", "", 12)
  let c4 = put_lbl_iv(c3) in
  let c5 = hkdf_expand_label(c4, 2304, 2950, 2, 2240, 0, 2400, 12) in
  let c6 = put_vec_civ(c5) in
  let c6b = ct_eq_n_run(c6, 2400, 2900, 12) in
  let ok34 = rd(c6b, R_ACC()) == 0 ? 1 : 0 in
  let c7 = rec_chk(c6b, 34, ok34) in
  // 35: fin_key = HKDF-Expand-Label(s_hs_traffic, "finished", "", 32)
  let c8 = put_lbl_finished(c7) in
  let c9 = hkdf_expand_label(c8, 2336, 2950, 8, 2240, 0, 2432, 32) in
  let c10 = put_vec_finkey(c9) in
  let ok35 = std_hmac_ct_eq_32(c10, 2432, 2900) in
  let c11 = rec_chk(c10, 35, ok35) in
  // 36: verify_data = HMAC-SHA256(fin_key, tr_hash)
  let c12 = std_hmac_sha256_run(c11, 2432, 32, 2272, 32) in
  let c13 = copy_range(c12, 96, 2464, 32) in
  let c14 = put_vec_vdata(c13) in
  let ok36 = std_hmac_ct_eq_32(c14, 2464, 2900) in
  rec_chk(c14, 36, ok36);

// --- Group D: Negative Crypto & State-Machine Guards (checks 37..40) ---
fn run_group_d(s:ints) -> ints =
  // 37: tampered verify_data (1-bit flip) rejected
  let pv = rd(s, 2464) in
  let d0 = wr(s, 2464, u32_xor(pv, 1)) in
  let ok37 = std_hmac_ct_eq_32(d0, 2464, 2900) == 0 ? 1 : 0 in
  let d1 = rec_chk(d0, 37, ok37) in
  let d2 = wr(d1, 2464, pv) in
  // 38: tampered transcript hash yields different c_hs_traffic
  let tv = rd(d2, 2272) in
  let d3 = wr(d2, 2272, u32_xor(tv, 1)) in
  let d4 = put_lbl_c_hs(d3) in
  let d5 = hkdf_expand_label(d4, 2208, 2950, 12, 2272, 32, 2900, 32) in
  let ok38 = std_hmac_ct_eq_32(d5, 2304, 2900) == 0 ? 1 : 0 in
  let d6 = rec_chk(d5, 38, ok38) in
  let d7 = wr(d6, 2272, tv) in
  // 39: invalid state transition CH_SENT(1) -> FINISHED(20) rejected
  let ok39 = (tls13_sm_next(0, 1) == 1 && tls13_sm_next(1, 2) == 2 &&
              tls13_sm_next(2, 15) == 3 && tls13_sm_next(3, 20) == 4 &&
              tls13_sm_next(1, 20) == (-1)) ? 1 : 0 in
  let d8 = rec_chk(d7, 39, ok39) in
  // 40: HkdfLabel bounds check via std_tls13_hkdf_max_label_bytes & tls13 prefix len
  let ok40 = (std_tls13_hkdf_max_label_bytes() == 514 &&
              std_tls13_hkdf_label_len(249, 255) == 514 &&
              std_tls13_record_hdr_bytes() == 5 &&
              std_tls13_version() == 772) ? 1 : 0 in
  rec_chk(d8, 40, ok40);

// --- Summary Aggregator ---
fn sum_step(s:ints, i:int) -> ints =
  let id = i + 1 in
  let ok = rd(s, 7943 + id) in
  let p = rd(s, 7937) in
  let lf = rd(s, 7939) in
  let s1 = wr(s, 7937, p + (ok == 1 ? 1 : 0)) in
  wr(s1, 7939, ok == 1 ? lf : id);

fn group_ok_step(st:ints, idx:int) -> ints =
  let off = rd(st, R_A_OFF()) in
  let cur = rd(st, R_OK()) in
  wr(st, R_OK(), (cur == 1 && rd(st, off + idx) == 1) ? 1 : 0);

fn group_all_ok_run(s:ints, start_id:int, count:int, dst:int) -> ints =
  let s1 = wr(s, R_OK(), 1) in
  let s2 = wr(s1, R_A_OFF(), 7943 + start_id) in
  let s3 = iterate(group_ok_step, count, s2) in
  let v = rd(s3, R_OK()) in
  wr(s3, dst, v);

fn finalize_summary(s:ints) -> ints =
  let s1 = wr(s, 7937, 0) in
  let s2 = wr(s1, 7938, 40) in
  let s3 = wr(s2, 7939, 0) in
  let s4 = iterate(sum_step, 40, s3) in
  let passed = rd(s4, 7937) in
  let lf = rd(s4, 7939) in
  let s5 = wr(s4, 7936, (passed == 40 && lf == 0) ? 1 : 0) in
  let s6 = group_all_ok_run(s5, 1, 10, 7940) in
  let s7 = group_all_ok_run(s6, 11, 14, 7941) in
  let s8 = group_all_ok_run(s7, 25, 16, 7942) in
  wr(s8, 7943, 1412510531); // 0x54313343 "T13C"

fn main(s:ints) -> ints =
  let z = zero_range(s, 7936, 48) in
  let a = run_group_a2(run_group_a1(z)) in
  let b = run_group_b3(run_group_b2(run_group_b1(a))) in
  let c = run_group_c3(run_group_c2(run_group_c1(b))) in
  let d = run_group_d(c) in
  finalize_summary(d);
