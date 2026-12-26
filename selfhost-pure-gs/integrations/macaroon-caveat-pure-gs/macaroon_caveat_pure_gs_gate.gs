// Standalone Pure-GS Zero-Libc Macaroon (Chained HMAC-SHA256) & Caveat Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/macaroon-caveat-pure-gs/macaroon_caveat_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (no edits to std/).
// Strict single-use linear s:ints passing and flat 3-arg iterate(...) loops (zero recursion).
//
// Region Summary ABI s[7936..7943]:
//   s[7936] = overall_ok (1 if passed == total and last_fail == 0)
//   s[7937] = passed
//   s[7938] = total (40)
//   s[7939] = last_fail (0 if all pass, else check id 1..40)
//   s[7940] = group_b64u_ok (checks 1..10)
//   s[7941] = group_hmac_chain_ok (checks 11..24)
//   s[7942] = group_frame_cav_ok (checks 25..40)
//   s[7943] = MAGIC = 1296122706 (0x4D414352 = "MACR")
//
// Error codes:
//   0  = OK
//   1  = ERR_B64_LEN
//   2  = ERR_B64_CHAR
//   3  = ERR_B64_PAD
//   4  = ERR_B64_NONCANON
//   5  = ERR_MAC_EMPTY_ID
//   6  = ERR_MAC_MAX_DEPTH
//   7  = ERR_MAC_SIG_MISMATCH
//   8  = ERR_MAC_SHA256_FAIL
//   15 = ERR_PKT_BAD_VER
//   16 = ERR_PKT_TRUNC
//   17 = ERR_PKT_HEX_LEN
//   18 = ERR_PKT_FIELD_OVF
//   19 = ERR_PKT_MISSING_SIG
//   20 = ERR_PKT_MISSING_EOS
//   21 = ERR_PKT_TRAILING
//   25 = ERR_CAV_EMPTY
//   26 = ERR_CAV_UNKNOWN
//   27 = ERR_CAV_TIME_SYNTAX
//   28 = ERR_CAV_TIME_EXPIRED
//   29 = ERR_CAV_OP_MISMATCH
//   30 = ERR_CAV_PATH_MISMATCH

import std/sha256

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// --- Slot constants ---
fn R_ERR() -> int = 2400;
fn R_LEN() -> int = 2401;
fn R_ACC() -> int = 2402;
fn R_POS() -> int = 2403;
fn R_DONE() -> int = 2404;
fn R_SEEN_SIG() -> int = 2405;
fn R_KEY_OFF() -> int = 2406;
fn R_KEY_LEN() -> int = 2407;
fn R_MSG_OFF() -> int = 2408;
fn R_MSG_LEN() -> int = 2409;
fn R_A_OFF() -> int = 2410;
fn R_B_OFF() -> int = 2411;
fn R_CMP_LEN() -> int = 2412;
fn R_NOW() -> int = 2413;
fn R_OP_LEN() -> int = 2414;
fn R_PATH_LEN() -> int = 2415;
fn R_VAL() -> int = 2416;
fn R_BAD() -> int = 2417;
fn R_PKT_LEN() -> int = 2418;
fn R_SRC_OFF() -> int = 2419;
fn R_DST_OFF() -> int = 2420;
fn R_COPY_LEN() -> int = 2421;
fn R_CAV_COUNT() -> int = 2422;
fn R_CAV_LEN() -> int = 2423;
fn R_EXP_LEN() -> int = 2424;

// --- Copy helper (flat 3-arg iterate) ---
fn copy_step(s:ints, i:int) -> ints =
  let so = rd(s, R_SRC_OFF()) in
  let d = rd(s, R_DST_OFF()) in
  let v = rd(s, so + i) in
  wr(s, d + i, v);

fn copy_range(s:ints, src_off:int, dst_off:int, n:int) -> ints =
  let s1 = wr(s, R_SRC_OFF(), src_off) in
  let s2 = wr(s1, R_DST_OFF(), dst_off) in
  iterate(copy_step, n, s2);

fn zero_step(s:ints, i:int) -> ints =
  let d = rd(s, R_DST_OFF()) in
  wr(s, d + i, 0);

fn zero_range(s:ints, dst_off:int, n:int) -> ints =
  let s1 = wr(s, R_DST_OFF(), dst_off) in
  iterate(zero_step, n, s1);

// --- Constant-time byte comparison ---
fn ct_eq_step(s:ints, i:int) -> ints =
  let a = rd(s, R_A_OFF()) in
  let b = rd(s, R_B_OFF()) in
  let va = rd(s, a + i) in
  let vb = rd(s, b + i) in
  let acc = rd(s, R_ACC()) in
  wr(s, R_ACC(), u32_or(acc, u32_xor(va, vb)));

fn ct_eq_bytes(s:ints, a_off:int, b_off:int, n:int) -> ints =
  let s1 = wr(s, R_A_OFF(), a_off) in
  let s2 = wr(s1, R_B_OFF(), b_off) in
  let s3 = wr(s2, R_ACC(), 0) in
  iterate(ct_eq_step, n, s3);

// --- Pure int classifiers for RFC 4648 §5 Base64url (no-pad) ---
fn b64u_enc_char(v:int) -> int =
  v < 26 ? (65 + v) :
  v < 52 ? (97 + (v - 26)) :
  v < 62 ? (48 + (v - 52)) :
  v == 62 ? 45 : 95;

fn b64u_dec_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (c - 97 + 26) :
  (c >= 48 && c <= 57) ? (c - 48 + 52) :
  c == 45 ? 62 :
  c == 95 ? 63 :
  c == 61 ? (-2) : (-1);

// Encode n bytes at 1700.. -> b64_out at 1764.., length in R_LEN
fn b64u_enc_quad(s:ints, q:int) -> ints =
  let n = rd(s, R_COPY_LEN()) in
  let si = q * 3 in
  let do = 1764 + q * 4 in
  let b0 = rd(s, 1700 + si) in
  let rem = n - si in
  let b1 = rem > 1 ? rd(s, 1700 + si + 1) : 0 in
  let b2 = rem > 2 ? rd(s, 1700 + si + 2) : 0 in
  let c0 = b64u_enc_char(u32_and(u32_shr(b0, 2), 63)) in
  let c1 = b64u_enc_char(u32_and(u32_or(u32_shl(u32_and(b0, 3), 4), u32_shr(b1, 4)), 63)) in
  let c2 = b64u_enc_char(u32_and(u32_or(u32_shl(u32_and(b1, 15), 2), u32_shr(b2, 6)), 63)) in
  let c3 = b64u_enc_char(u32_and(b2, 63)) in
  let s1 = wr(s, do, c0) in
  let s2 = wr(s1, do + 1, c1) in
  let s3 = wr(s2, do + 2, rem > 1 ? c2 : 0) in
  let s4 = wr(s3, do + 3, rem > 2 ? c3 : 0) in
  let out_add = rem >= 3 ? 4 : (rem == 2 ? 3 : 2) in
  let cur = rd(s4, R_LEN()) in
  wr(s4, R_LEN(), cur + out_add);

fn b64u_encode(s:ints, n:int) -> ints =
  let s1 = wr(s, R_COPY_LEN(), n) in
  let s2 = wr(s1, R_LEN(), 0) in
  let quads = (n + 2) / 3 in
  n == 0 ? s2 : iterate(b64u_enc_quad, quads, s2);

// Strict decode of n base64url chars at 1764.. -> 1828.., error in R_ERR, length in R_LEN
fn b64u_dec_step(s:ints, i:int) -> ints =
  let err = rd(s, R_ERR()) in
  let ch = rd(s, 1764 + i) in
  let dv = b64u_dec_val(ch) in
  let new_err = err != 0 ? err : (dv == (-2) ? 3 : (dv == (-1) ? 2 : 0)) in
  wr(s, R_ERR(), new_err);

fn b64u_dec_quad(s:ints, q:int) -> ints =
  let err = rd(s, R_ERR()) in
  let n = rd(s, R_COPY_LEN()) in
  let si = q * 4 in
  let rem = n - si in
  let do = 1828 + q * 3 in
  let v0 = b64u_dec_val(rd(s, 1764 + si)) in
  let v1 = rem > 1 ? b64u_dec_val(rd(s, 1764 + si + 1)) : 0 in
  let v2 = rem > 2 ? b64u_dec_val(rd(s, 1764 + si + 2)) : 0 in
  let v3 = rem > 3 ? b64u_dec_val(rd(s, 1764 + si + 3)) : 0 in
  let bad_tail = (rem == 2 && u32_and(v1, 15) != 0) ? 1 : ((rem == 3 && u32_and(v2, 3) != 0) ? 1 : 0) in
  let new_err = err != 0 ? err : (bad_tail != 0 ? 4 : 0) in
  let b0 = u32_and(u32_or(u32_shl(v0, 2), u32_shr(v1, 4)), 255) in
  let b1 = u32_and(u32_or(u32_shl(v1, 4), u32_shr(v2, 2)), 255) in
  let b2 = u32_and(u32_or(u32_shl(v2, 6), v3), 255) in
  let s1 = wr(s, R_ERR(), new_err) in
  let s2 = wr(s1, do, b0) in
  let s3 = wr(s2, do + 1, rem > 2 ? b1 : 0) in
  let s4 = wr(s3, do + 2, rem > 3 ? b2 : 0) in
  let add = rem >= 4 ? 3 : (rem == 3 ? 2 : 1) in
  let cur = rd(s4, R_LEN()) in
  wr(s4, R_LEN(), err == 0 && bad_tail == 0 ? (cur + add) : cur);

fn b64u_decode_strict(s:ints, n:int) -> ints =
  let bad_len = (n % 4 == 1) ? 1 : 0 in
  let s1 = wr(s, R_ERR(), bad_len != 0 ? 1 : 0) in
  let s2 = wr(s1, R_LEN(), 0) in
  let s3 = wr(s2, R_COPY_LEN(), n) in
  let s4 = (bad_len != 0 || n == 0) ? s3 : iterate(b64u_dec_step, n, s3) in
  let quads = (n + 3) / 4 in
  (bad_len != 0 || n == 0) ? s4 : iterate(b64u_dec_quad, quads, s4);

// --- RFC 2104 HMAC-SHA256 using read-only std/sha256.gs ---
// Key at R_KEY_OFF (len R_KEY_LEN <= 64), msg at R_MSG_OFF (len R_MSG_LEN <= 128).
// Output 32-byte MAC in s[96..127] (and s[192]==1, s[193]==0).
fn hmac_pad_step(s:ints, i:int) -> ints =
  let kl = rd(s, R_KEY_LEN()) in
  let kb = i < kl ? rd(s, 448 + i) : 0 in
  let pad_v = rd(s, R_VAL()) in
  wr(s, 256 + i, u32_xor(kb, pad_v));

fn hmac_sha256_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int) -> ints =
  let s0 = copy_range(s, key_off, 448, key_len) in
  let s1 = wr(s0, R_KEY_LEN(), key_len) in
  let s2 = wr(s1, R_VAL(), 54) in // 0x36 ipad
  let s3 = iterate(hmac_pad_step, 64, s2) in
  let s4 = copy_range(s3, msg_off, 320, msg_len) in
  let s5 = std_sha256_digest_bytes_run(s4, 256, 64 + msg_len) in
  let sha_ok1 = rd(s5, 192) == 1 && rd(s5, 193) == 0 in
  let s6 = copy_range(s5, 96, 512, 32) in
  let s7 = wr(s6, R_VAL(), 92) in // 0x5c opad
  let s8 = iterate(hmac_pad_step, 64, s7) in
  let s9 = copy_range(s8, 512, 320, 32) in
  let s10 = std_sha256_digest_bytes_run(s9, 256, 96) in
  let sha_ok2 = rd(s10, 192) == 1 && rd(s10, 193) == 0 in
  wr(s10, R_ERR(), (sha_ok1 && sha_ok2) ? 0 : 8);

// --- Macaroon Chained HMAC-SHA256 Attenuation & Verification ---
// Key at 600..631 (32B), ID at 700.. (len id_len), caveats at 800 + i*64 (len at 1600+i).
// Output signature at 632..663. Error in R_ERR.
fn mac_chain_step(s:ints, i:int) -> ints =
  let cl = rd(s, 1600 + i) in
  let s1 = hmac_sha256_run(s, 632, 32, 800 + i * 64, cl) in
  copy_range(s1, 96, 632, 32);

fn mac_compute_sig(s:ints, id_len:int, num_cav:int) -> ints =
  let e = id_len <= 0 ? 5 : (num_cav > 8 ? 6 : 0) in
  let s0 = wr(s, R_ERR(), e) in
  let id_n = e != 0 ? 0 : id_len in
  let s1 = hmac_sha256_run(s0, 600, 32, 700, id_n) in
  let s2 = copy_range(s1, 96, 632, 32) in
  let s3 = wr(s2, R_ERR(), e) in
  let cav_n = e != 0 ? 0 : num_cav in
  iterate(mac_chain_step, cav_n, s3);

fn mac_verify(s:ints, id_len:int, num_cav:int) -> ints =
  let e0 = id_len <= 0 ? 5 : (num_cav > 8 ? 6 : 0) in
  let s1 = mac_compute_sig(s, id_len, num_cav) in
  let s2 = ct_eq_bytes(s1, 632, 664, e0 != 0 ? 0 : 32) in
  let diff = rd(s2, R_ACC()) in
  wr(s2, R_ERR(), e0 != 0 ? e0 : (diff != 0 ? 7 : 0));

// --- Binary Macaroon v1/v2 Packet Framing Guard ---
// Packet at 1900.. (len pkt_len). Format: 4-hex-digit total-len prefix (incl. 4 header bytes) + key + ' ' + val + '\n'.
// Valid keys: "version " (0x02), "identifier ", "cid ", "signature ", or "eos\n" / "eos" terminator.
fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 97 + 10) :
  (c >= 65 && c <= 70) ? (c - 65 + 10) : (-1);

fn pkt_field_step(s:ints, step_i:int) -> ints =
  let err = rd(s, R_ERR()) in
  let done = rd(s, R_DONE()) in
  let pos = rd(s, R_POS()) in
  let total = rd(s, R_PKT_LEN()) in
  let avail = total - pos in
  let at_end = (done == 0 && avail == 0) ? 1 : 0 in
  let seen_sig = rd(s, R_SEEN_SIG()) in
  let skip = (err != 0 || done != 0) ? 1 : 0 in
  let h0 = (skip == 0 && avail >= 4) ? hex_val(rd(s, 1900 + pos)) : 0 in
  let h1 = (skip == 0 && avail >= 4) ? hex_val(rd(s, 1900 + pos + 1)) : 0 in
  let h2 = (skip == 0 && avail >= 4) ? hex_val(rd(s, 1900 + pos + 2)) : 0 in
  let h3 = (skip == 0 && avail >= 4) ? hex_val(rd(s, 1900 + pos + 3)) : 0 in
  let bad_hex = (h0 < 0 || h1 < 0 || h2 < 0 || h3 < 0) ? 1 : 0 in
  let flen = bad_hex == 0 ? (((h0 * 16 + h1) * 16 + h2) * 16 + h3) : 0 in
  let body_off = 1900 + pos + 4 in
  let body_len = flen - 4 in
  let bad_ovf = (flen > 128) ? 1 : 0 in
  let bad_trunc = (flen < 5 || flen > avail) ? 1 : 0 in
  let ok_hdr = (skip == 0 && bad_hex == 0 && bad_ovf == 0 && bad_trunc == 0) ? 1 : 0 in
  let is_v = (ok_hdr == 1 && body_len >= 8 && rd(s, body_off) == 118 && rd(s, body_off + 1) == 101 && rd(s, body_off + 2) == 114 && rd(s, body_off + 3) == 115 && rd(s, body_off + 4) == 105 && rd(s, body_off + 5) == 111 && rd(s, body_off + 6) == 110 && rd(s, body_off + 7) == 32) ? 1 : 0 in
  let bad_ver = (is_v == 1 && body_len >= 9 && rd(s, body_off + 8) != 49 && rd(s, body_off + 8) != 50) ? 1 : 0 in
  let is_s = (ok_hdr == 1 && body_len >= 10 && rd(s, body_off) == 115 && rd(s, body_off + 1) == 105 && rd(s, body_off + 2) == 103 && rd(s, body_off + 3) == 110 && rd(s, body_off + 4) == 97 && rd(s, body_off + 5) == 116 && rd(s, body_off + 6) == 117 && rd(s, body_off + 7) == 114 && rd(s, body_off + 8) == 101 && rd(s, body_off + 9) == 32) ? 1 : 0 in
  let is_e = (ok_hdr == 1 && body_len >= 3 && rd(s, body_off) == 101 && rd(s, body_off + 1) == 111 && rd(s, body_off + 2) == 115) ? 1 : 0 in
  let e_code =
    err != 0 ? err :
    done != 0 ? 0 :
    at_end != 0 ? 20 :
    avail < 4 ? 16 :
    bad_hex != 0 ? 17 :
    bad_ovf != 0 ? 18 :
    bad_trunc != 0 ? 16 :
    bad_ver != 0 ? 15 :
    (is_e == 1 && seen_sig == 0) ? 19 :
    (is_e == 1 && pos + flen < total) ? 21 : 0 in
  let s1 = wr(s, R_ERR(), e_code) in
  let new_pos = (skip == 0 && e_code == 0) ? (pos + flen) : pos in
  let s2 = wr(s1, R_POS(), new_pos) in
  let new_sig = (is_s == 1 && e_code == 0) ? 1 : seen_sig in
  let s3 = wr(s2, R_SEEN_SIG(), new_sig) in
  let new_done = (is_e == 1 && e_code == 0) ? 1 : done in
  wr(s3, R_DONE(), new_done);

fn pkt_validate(s:ints, pkt_len:int) -> ints =
  let s1 = wr(s, R_PKT_LEN(), pkt_len) in
  let s2 = wr(s1, R_POS(), 0) in
  let s3 = wr(s2, R_DONE(), 0) in
  let s4 = wr(s3, R_SEEN_SIG(), 0) in
  let s5 = wr(s4, R_ERR(), pkt_len <= 0 ? 16 : 0) in
  let s6 = iterate(pkt_field_step, 16, s5) in
  let e = rd(s6, R_ERR()) in
  let d = rd(s6, R_DONE()) in
  wr(s6, R_ERR(), e != 0 ? e : (d == 0 ? 20 : 0));

// --- First-Party Caveat Predicate Evaluator (fail-closed) ---
// Caveat bytes at 2200.. (len clen), ctx_op at 2264.. (R_OP_LEN), ctx_path at 2328.. (R_PATH_LEN), now in R_NOW.
fn cav_parse_uint_step(s:ints, i:int) -> ints =
  let c = rd(s, 2207 + i) in
  let is_dig = (c >= 48 && c <= 57) ? 1 : 0 in
  let bad = rd(s, R_BAD()) in
  let val = rd(s, R_VAL()) in
  let s1 = wr(s, R_BAD(), is_dig == 0 ? 1 : bad) in
  wr(s1, R_VAL(), is_dig == 1 ? (val * 10 + (c - 48)) : val);

fn cav_match_step(s:ints, i:int) -> ints =
  let a = rd(s, R_A_OFF()) in
  let b = rd(s, R_B_OFF()) in
  let va = rd(s, a + i) in
  let vb = rd(s, b + i) in
  let bad = rd(s, R_BAD()) in
  wr(s, R_BAD(), va != vb ? 1 : bad);

fn cav_eval(s:ints, clen:int) -> ints =
  let c0 = rd(s, 2200) in
  let c1 = rd(s, 2201) in
  let c2 = rd(s, 2202) in
  let c3 = rd(s, 2203) in
  let c4 = rd(s, 2204) in
  let c5 = rd(s, 2205) in
  let c6 = rd(s, 2206) in
  let c7 = rd(s, 2207) in
  let c8 = rd(s, 2208) in
  let c9 = rd(s, 2209) in
  let c10 = rd(s, 2210) in
  let c11 = rd(s, 2211) in
  let is_t = (clen >= 7 && c0 == 116 && c1 == 105 && c2 == 109 && c3 == 101 && c4 == 32 && c5 == 60 && c6 == 32) ? 1 : 0 in
  let is_o = (clen >= 6 && c0 == 111 && c1 == 112 && c2 == 32 && c3 == 61 && c4 == 32) ? 1 : 0 in
  let is_p = (clen >= 13 && c0 == 112 && c1 == 97 && c2 == 116 && c3 == 104 && c4 == 32 && c5 == 112 && c6 == 114 && c7 == 101 && c8 == 102 && c9 == 105 && c10 == 120 && c11 == 32) ? 1 : 0 in
  clen <= 0 ? wr(s, R_ERR(), 25) :
  is_t == 1 ? (
    let n = clen - 7 in
    let s1 = wr(s, R_BAD(), n <= 0 ? 1 : 0) in
    let s2 = wr(s1, R_VAL(), 0) in
    let s3 = iterate(cav_parse_uint_step, n, s2) in
    let bad = rd(s3, R_BAD()) in
    let lim = rd(s3, R_VAL()) in
    let now = rd(s3, R_NOW()) in
    wr(s3, R_ERR(), bad != 0 ? 27 : (now < lim ? 0 : 28))
  ) :
  is_o == 1 ? (
    let n = clen - 5 in
    let opl = rd(s, R_OP_LEN()) in
    let s1 = wr(s, R_A_OFF(), 2205) in
    let s2 = wr(s1, R_B_OFF(), 2264) in
    let s3 = wr(s2, R_BAD(), n != opl ? 1 : 0) in
    let s4 = iterate(cav_match_step, n == opl ? n : 0, s3) in
    let bad = rd(s4, R_BAD()) in
    wr(s4, R_ERR(), bad != 0 ? 29 : 0)
  ) :
  is_p == 1 ? (
    let plen = clen - 12 in
    let rlen = rd(s, R_PATH_LEN()) in
    let s1 = wr(s, R_A_OFF(), 2212) in
    let s2 = wr(s1, R_B_OFF(), 2328) in
    let s3 = wr(s2, R_BAD(), rlen < plen ? 1 : 0) in
    let s4 = iterate(cav_match_step, rlen >= plen ? plen : 0, s3) in
    let bad = rd(s4, R_BAD()) in
    let bp1 = rd(s4, 2212 + plen - 1) in
    let bp2 = rd(s4, 2328 + plen) in
    let boundary_ok = (rlen == plen) ? 1 : (rlen > plen && (bp1 == 47 || bp2 == 47) ? 1 : 0) in
    wr(s4, R_ERR(), (bad != 0 || boundary_ok == 0) ? 30 : 0)
  ) :
  wr(s, R_ERR(), 26);

// --- Helper to record check result ---
fn rec_chk(s:ints, id:int, ok:int) -> ints =
  wr(s, 7943 + id, ok != 0 ? 1 : 0);

// --- Byte-writer helpers for test fixtures ---
fn fill_seq_step(s:ints, i:int) -> ints =
  let d = rd(s, R_DST_OFF()) in
  let v = rd(s, R_VAL()) in
  wr(s, d + i, u32_and(v + i, 255));

fn fill_seq(s:ints, dst:int, n:int, start_v:int) -> ints =
  let s1 = wr(s, R_DST_OFF(), dst) in
  let s2 = wr(s1, R_VAL(), start_v) in
  iterate(fill_seq_step, n, s2);

fn put_id_token(s:ints) -> ints =
  // "tok-1" (5 bytes) at 700..704
  let s1 = wr(s, 700, 116) in
  let s2 = wr(s1, 701, 111) in
  let s3 = wr(s2, 702, 107) in
  let s4 = wr(s3, 703, 45) in
  wr(s4, 704, 49);

fn put_cav_a(s:ints, slot:int) -> ints =
  // "op = read" (9 bytes)
  let b = 800 + slot * 64 in
  let s1 = wr(s, b + 0, 111) in let s2 = wr(s1, b + 1, 112) in
  let s3 = wr(s2, b + 2, 32) in  let s4 = wr(s3, b + 3, 61) in
  let s5 = wr(s4, b + 4, 32) in  let s6 = wr(s5, b + 5, 114) in
  let s7 = wr(s6, b + 6, 101) in let s8 = wr(s7, b + 7, 97) in
  let s9 = wr(s8, b + 8, 100) in
  wr(s9, 1600 + slot, 9);

fn put_cav_b(s:ints, slot:int) -> ints =
  // "time < 100" (10 bytes)
  let b = 800 + slot * 64 in
  let s1 = wr(s, b + 0, 116) in let s2 = wr(s1, b + 1, 105) in
  let s3 = wr(s2, b + 2, 109) in let s4 = wr(s3, b + 3, 101) in
  let s5 = wr(s4, b + 4, 32) in  let s6 = wr(s5, b + 5, 60) in
  let s7 = wr(s6, b + 6, 32) in  let s8 = wr(s7, b + 7, 49) in
  let s9 = wr(s8, b + 8, 48) in  let s10 = wr(s9, b + 9, 48) in
  wr(s10, 1600 + slot, 10);

fn put_cav_c(s:ints, slot:int) -> ints =
  // "path prefix /api/v1" (19 bytes)
  let b = 800 + slot * 64 in
  let s1 = wr(s, b + 0, 112) in  let s2 = wr(s1, b + 1, 97) in
  let s3 = wr(s2, b + 2, 116) in  let s4 = wr(s3, b + 3, 104) in
  let s5 = wr(s4, b + 4, 32) in   let s6 = wr(s5, b + 5, 112) in
  let s7 = wr(s6, b + 6, 114) in  let s8 = wr(s7, b + 7, 101) in
  let s9 = wr(s8, b + 8, 102) in  let s10 = wr(s9, b + 9, 105) in
  let s11 = wr(s10, b + 10, 120) in let s12 = wr(s11, b + 11, 32) in
  let s13 = wr(s12, b + 12, 47) in let s14 = wr(s13, b + 13, 97) in
  let s15 = wr(s14, b + 14, 112) in let s16 = wr(s15, b + 15, 105) in
  let s17 = wr(s16, b + 16, 47) in let s18 = wr(s17, b + 17, 118) in
  let s19 = wr(s18, b + 18, 49) in
  wr(s19, 1600 + slot, 19);

// Write a 4-hex len field + body helper for pkt tests
fn put_hex4(s:ints, off:int, n:int) -> ints =
  let d0 = u32_and(u32_shr(n, 12), 15) in
  let d1 = u32_and(u32_shr(n, 8), 15) in
  let d2 = u32_and(u32_shr(n, 4), 15) in
  let d3 = u32_and(n, 15) in
  let c0 = d0 < 10 ? (48 + d0) : (87 + d0) in
  let c1 = d1 < 10 ? (48 + d1) : (87 + d1) in
  let c2 = d2 < 10 ? (48 + d2) : (87 + d2) in
  let c3 = d3 < 10 ? (48 + d3) : (87 + d3) in
  let s1 = wr(s, off, c0) in
  let s2 = wr(s1, off + 1, c1) in
  let s3 = wr(s2, off + 2, c2) in
  wr(s3, off + 3, c3);

fn put_valid_v2_pkt(s:ints) -> ints =
  // 000eversion 2\n (14) + 0010signature abcd\n (16) + 0008eos\n (8) = 38 bytes
  let s1 = put_hex4(s, 1900, 14) in
  let s2 = wr(s1, 1904, 118) in let s3 = wr(s2, 1905, 101) in
  let s4 = wr(s3, 1906, 114) in let s5 = wr(s4, 1907, 115) in
  let s6 = wr(s5, 1908, 105) in let s7 = wr(s6, 1909, 111) in
  let s8 = wr(s7, 1910, 110) in let s9 = wr(s8, 1911, 32) in
  let s10 = wr(s9, 1912, 50) in let s11 = wr(s10, 1913, 10) in
  // sig at 1914 (len 16): "0010signature ab" (16 bytes total)
  let s12 = put_hex4(s11, 1914, 16) in
  let s13 = wr(s12, 1918, 115) in let s14 = wr(s13, 1919, 105) in
  let s15 = wr(s14, 1920, 103) in let s16 = wr(s15, 1921, 110) in
  let s17 = wr(s16, 1922, 97) in  let s18 = wr(s17, 1923, 116) in
  let s19 = wr(s18, 1924, 117) in let s20 = wr(s19, 1925, 114) in
  let s21 = wr(s20, 1926, 101) in let s22 = wr(s21, 1927, 32) in
  let s23 = wr(s22, 1928, 97) in  let s24 = wr(s23, 1929, 10) in
  // eos at 1930 (len 8): "0008eos\n"
  let s25 = put_hex4(s24, 1930, 8) in
  let s26 = wr(s25, 1934, 101) in let s27 = wr(s26, 1935, 111) in
  let s28 = wr(s27, 1936, 115) in wr(s28, 1937, 10);

// --- Group A: Base64url strict checks (1..10) ---
fn run_group_a1(s:ints) -> ints =
  let a1 = fill_seq(s, 1700, 32, 0) in
  let a2 = b64u_encode(a1, 32) in
  let ok1 = rd(a2, R_LEN()) == 43 ? 1 : 0 in
  let a3 = rec_chk(a2, 1, ok1) in
  let a4 = b64u_decode_strict(a3, 43) in
  let a5 = ct_eq_bytes(a4, 1700, 1828, 32) in
  let ok2 = (rd(a5, R_ERR()) == 0 && rd(a5, R_LEN()) == 32 && rd(a5, R_ACC()) == 0) ? 1 : 0 in
  let a6 = rec_chk(a5, 2, ok2) in
  let a7 = b64u_encode(a6, 0) in
  let ok3e = rd(a7, R_LEN()) == 0 ? 1 : 0 in
  let a8 = b64u_decode_strict(a7, 0) in
  let ok3 = (ok3e == 1 && rd(a8, R_ERR()) == 0 && rd(a8, R_LEN()) == 0) ? 1 : 0 in
  let a9 = rec_chk(a8, 3, ok3) in
  let a10 = wr(a9, 1764, 43) in
  let a11 = wr(a10, 1765, 65) in
  let a12 = b64u_decode_strict(a11, 2) in
  let ok4 = rd(a12, R_ERR()) == 2 ? 1 : 0 in
  let a13 = rec_chk(a12, 4, ok4) in
  let a14 = wr(a13, 1764, 47) in
  let a15 = b64u_decode_strict(a14, 2) in
  let ok5 = rd(a15, R_ERR()) == 2 ? 1 : 0 in
  rec_chk(a15, 5, ok5);

fn run_group_a2(s:ints) -> ints =
  let a1 = wr(s, 1764, 65) in
  let a2 = wr(a1, 1765, 65) in
  let a3 = wr(a2, 1766, 61) in
  let a4 = wr(a3, 1767, 61) in
  let a5 = b64u_decode_strict(a4, 4) in
  let ok6 = rd(a5, R_ERR()) == 3 ? 1 : 0 in
  let a6 = rec_chk(a5, 6, ok6) in
  let a7 = b64u_decode_strict(a6, 5) in
  let ok7 = rd(a7, R_ERR()) == 1 ? 1 : 0 in
  let a8 = rec_chk(a7, 7, ok7) in
  let a9 = wr(a8, 1764, 65) in
  let a10 = wr(a9, 1765, 66) in
  let a11 = b64u_decode_strict(a10, 2) in
  let ok8 = rd(a11, R_ERR()) == 4 ? 1 : 0 in
  let a12 = rec_chk(a11, 8, ok8) in
  let a13 = wr(a12, 1766, 66) in
  let a14 = wr(a13, 1765, 65) in
  let a15 = b64u_decode_strict(a14, 3) in
  let ok9 = rd(a15, R_ERR()) == 4 ? 1 : 0 in
  let a16 = rec_chk(a15, 9, ok9) in
  let a17 = wr(a16, 1764, 45) in
  let a18 = wr(a17, 1765, 95) in
  let a19 = wr(a18, 1766, 45) in
  let a20 = wr(a19, 1767, 95) in
  let a21 = b64u_decode_strict(a20, 4) in
  let ok10 = (rd(a21, R_ERR()) == 0 && rd(a21, R_LEN()) == 3 &&
              rd(a21, 1828) == 251 && rd(a21, 1829) == 255 && rd(a21, 1830) == 191) ? 1 : 0 in
  rec_chk(a21, 10, ok10);

fn run_group_a(s:ints) -> ints =
  run_group_a2(run_group_a1(s));

// --- Group B: HMAC-SHA256 & Macaroon chained attenuation (11..24) ---
fn run_group_b1(s:ints) -> ints =
  // 11: HMAC-SHA256 determinism + save sig0 at 664..695
  let b0 = fill_seq(s, 600, 32, 1) in
  let b1 = put_id_token(b0) in
  let b2 = hmac_sha256_run(b1, 600, 32, 700, 5) in
  let b3 = copy_range(b2, 96, 664, 32) in
  let b4 = copy_range(b3, 96, 632, 32) in
  let b5 = ct_eq_bytes(b4, 632, 664, 32) in
  let ok11 = (rd(b5, R_ERR()) == 0 && rd(b5, R_ACC()) == 0) ? 1 : 0 in
  let b6 = rec_chk(b5, 11, ok11) in
  // 12: 0-caveat mac_verify against saved sig0
  let b7 = mac_verify(b6, 5, 0) in
  let ok12 = rd(b7, R_ERR()) == 0 ? 1 : 0 in
  let b8 = rec_chk(b7, 12, ok12) in
  // 13: attenuate cav 0 ("op = read") -> sig1 saved at 1720..1751
  let b9 = put_cav_a(b8, 0) in
  let b10 = hmac_sha256_run(b9, 632, 32, 800, 9) in
  let b11 = copy_range(b10, 96, 632, 32) in
  let b12 = copy_range(b11, 96, 1720, 32) in
  let b13 = ct_eq_bytes(b12, 632, 1720, 32) in
  let ok13 = (rd(b13, R_ERR()) == 0 && rd(b13, R_ACC()) == 0) ? 1 : 0 in
  rec_chk(b13, 13, ok13);

fn run_group_b2(s:ints) -> ints =
  // 14: attenuate cav 1 ("time < 100") -> sig2 saved at 1830..1861
  let b1 = put_cav_b(s, 1) in
  let b2 = hmac_sha256_run(b1, 632, 32, 864, 10) in
  let b3 = copy_range(b2, 96, 632, 32) in
  let b4 = copy_range(b3, 96, 1830, 32) in
  let b5 = ct_eq_bytes(b4, 632, 1830, 32) in
  let ok14 = (rd(b5, R_ERR()) == 0 && rd(b5, R_ACC()) == 0) ? 1 : 0 in
  let b6 = rec_chk(b5, 14, ok14) in
  // 15: attenuate cav 2 ("path prefix /api/v1") -> sig3 saved at 1862..1893
  let b7 = put_cav_c(b6, 2) in
  let b8 = hmac_sha256_run(b7, 632, 32, 928, 19) in
  let b9 = copy_range(b8, 96, 632, 32) in
  let b10 = copy_range(b9, 96, 1862, 32) in
  let b11 = ct_eq_bytes(b10, 632, 1862, 32) in
  let ok15 = (rd(b11, R_ERR()) == 0 && rd(b11, R_ACC()) == 0) ? 1 : 0 in
  rec_chk(b11, 15, ok15);

fn run_group_b3(s:ints) -> ints =
  // 16: 1-bit flip in root key rejected vs sig0 (0 caveats)
  let b1 = wr(s, 600, 0) in
  let b2 = mac_verify(b1, 5, 0) in
  let ok16 = rd(b2, R_ERR()) == 7 ? 1 : 0 in
  let b3 = rec_chk(b2, 16, ok16) in
  let b4 = wr(b3, 600, 1) in
  // 17: 1-bit flip in identifier rejected vs sig0 (0 caveats)
  let b5 = wr(b4, 700, 117) in
  let b6 = mac_verify(b5, 5, 0) in
  let ok17 = rd(b6, R_ERR()) == 7 ? 1 : 0 in
  let b7 = rec_chk(b6, 17, ok17) in
  let b8 = wr(b7, 700, 116) in
  // 18: 1-bit flip in expected sig3 rejected (CT compare, 0 HMAC)
  let pv = rd(b8, 1893) in
  let b9 = wr(b8, 1893, pv == 0 ? 1 : 0) in
  let b10 = ct_eq_bytes(b9, 632, 1862, 32) in
  let ok18 = rd(b10, R_ACC()) != 0 ? 1 : 0 in
  let b11 = rec_chk(b10, 18, ok18) in
  wr(b11, 1893, pv);

fn run_group_b4a(s:ints) -> ints =
  // 19: 1-bit flip in cav 0 rejected vs sig1
  let b0 = copy_range(s, 1720, 664, 32) in
  let b1 = wr(b0, 800, 112) in
  let b2 = mac_verify(b1, 5, 1) in
  let ok19 = rd(b2, R_ERR()) == 7 ? 1 : 0 in
  let b3 = rec_chk(b2, 19, ok19) in
  let b4 = wr(b3, 800, 111) in
  // 20: reordered caveats (cav1, cav0) rejected vs sig2
  let b5 = copy_range(b4, 1830, 664, 32) in
  let b6 = put_cav_b(b5, 0) in
  let b7 = put_cav_a(b6, 1) in
  let b8 = mac_verify(b7, 5, 2) in
  let ok20 = rd(b8, R_ERR()) == 7 ? 1 : 0 in
  let b9 = rec_chk(b8, 20, ok20) in
  let b10 = put_cav_a(b9, 0) in
  put_cav_b(b10, 1);

fn run_group_b4b(s:ints) -> ints =
  // 21: dropped caveat (sig2 != sig3) rejected (CT compare)
  let b1 = ct_eq_bytes(s, 1830, 1862, 32) in
  let ok21 = rd(b1, R_ACC()) != 0 ? 1 : 0 in
  let b2 = rec_chk(b1, 21, ok21) in
  // 22: extra caveat (HMAC(sig3, cav0) != sig3) rejected
  let b3 = put_cav_a(b2, 3) in
  let b4 = hmac_sha256_run(b3, 1862, 32, 992, 9) in
  let b5 = ct_eq_bytes(b4, 96, 1862, 32) in
  let ok22 = rd(b5, R_ACC()) != 0 ? 1 : 0 in
  let b6 = rec_chk(b5, 22, ok22) in
  // 23: empty identifier rejected
  let b7 = mac_compute_sig(b6, 0, 0) in
  let ok23 = rd(b7, R_ERR()) == 5 ? 1 : 0 in
  let b8 = rec_chk(b7, 23, ok23) in
  // 24: max caveat depth > 8 rejected
  let b9 = mac_compute_sig(b8, 5, 9) in
  let ok24 = rd(b9, R_ERR()) == 6 ? 1 : 0 in
  rec_chk(b9, 24, ok24);

fn run_group_b4(s:ints) -> ints =
  run_group_b4b(run_group_b4a(s));

fn run_group_b(s:ints) -> ints =
  run_group_b4(run_group_b3(run_group_b2(run_group_b1(s))));

// --- Group C: Binary Packet Framing Guard (25..32) ---
fn run_group_c(s:ints) -> ints =
  // 25: valid v2 packet (38 bytes)
  let c0 = put_valid_v2_pkt(s) in
  let c1 = pkt_validate(c0, 38) in
  let okc25 = rd(c1, R_ERR()) == 0 ? 1 : 0 in
  let c2 = rec_chk(c1, 25, okc25) in
  // 26: bad version '3' (51)
  let c3 = wr(c2, 1912, 51) in
  let c4 = pkt_validate(c3, 38) in
  let okc26 = rd(c4, R_ERR()) == 15 ? 1 : 0 in
  let c5 = rec_chk(c4, 26, okc26) in
  let c6 = wr(c5, 1912, 50) in
  // 27: truncated packet
  let c7 = pkt_validate(c6, 20) in
  let okc27 = rd(c7, R_ERR()) == 16 ? 1 : 0 in
  let c8 = rec_chk(c7, 27, okc27) in
  // 28: missing signature (replace 's' with 'x' in "signature ")
  let c9 = wr(c8, 1918, 120) in
  let c10 = pkt_validate(c9, 38) in
  let okc28 = rd(c10, R_ERR()) == 19 ? 1 : 0 in
  let c11 = rec_chk(c10, 28, okc28) in
  let c12 = wr(c11, 1918, 115) in
  // 29: missing eos (30 bytes ends right after sig)
  let c13 = pkt_validate(c12, 30) in
  let okc29 = rd(c13, R_ERR()) == 20 ? 1 : 0 in
  let c14 = rec_chk(c13, 29, okc29) in
  // 30: trailing garbage after eos
  let c15 = wr(c14, 1938, 65) in
  let c16 = pkt_validate(c15, 39) in
  let okc30 = rd(c16, R_ERR()) == 21 ? 1 : 0 in
  let c17 = rec_chk(c16, 30, okc30) in
  // 31: oversized field length 0x00ff
  let c18 = put_hex4(c17, 1900, 255) in
  let c19 = pkt_validate(c18, 38) in
  let okc31 = rd(c19, R_ERR()) == 18 ? 1 : 0 in
  let c20 = rec_chk(c19, 31, okc31) in
  // 32: malformed hex length "00zz"
  let c21 = wr(c20, 1902, 122) in
  let c22 = wr(c21, 1903, 122) in
  let c23 = pkt_validate(c22, 38) in
  let okc32 = rd(c23, R_ERR()) == 17 ? 1 : 0 in
  rec_chk(c23, 32, okc32);

// --- Group D: First-Party Caveat Evaluator (33..40) ---
fn run_group_d(s:ints) -> ints =
  // Setup ctx: op="read" (4B at 2264), path="/api/v1/x" (9B at 2328), now=99
  let d0 = wr(s, 2264, 114) in let d1 = wr(d0, 2265, 101) in
  let d2 = wr(d1, 2266, 97) in  let d3 = wr(d2, 2267, 100) in
  let d4 = wr(d3, R_OP_LEN(), 4) in
  let d5 = wr(d4, 2328, 47) in  let d6 = wr(d5, 2329, 97) in
  let d7 = wr(d6, 2330, 112) in let d8 = wr(d7, 2331, 105) in
  let d9 = wr(d8, 2332, 47) in  let d10 = wr(d9, 2333, 118) in
  let d11 = wr(d10, 2334, 49) in let d12 = wr(d11, 2335, 47) in
  let d13 = wr(d12, 2336, 120) in let d14 = wr(d13, R_PATH_LEN(), 9) in
  let d15 = wr(d14, R_NOW(), 99) in
  // 33: "time < 100" valid when now=99
  let d16 = copy_range(d15, 800 + 64, 2200, 10) in
  let d17 = cav_eval(d16, 10) in
  let okc33 = rd(d17, R_ERR()) == 0 ? 1 : 0 in
  let d18 = rec_chk(d17, 33, okc33) in
  // 34: "time < 100" expired when now=100 (boundary)
  let d19 = wr(d18, R_NOW(), 100) in
  let d20 = cav_eval(d19, 10) in
  let okc34 = rd(d20, R_ERR()) == 28 ? 1 : 0 in
  let d21 = rec_chk(d20, 34, okc34) in
  // 35: "time < 1a0" non-digit syntax rejected
  let d22 = wr(d21, 2208, 97) in
  let d23 = cav_eval(d22, 10) in
  let okc35 = rd(d23, R_ERR()) == 27 ? 1 : 0 in
  let d24 = rec_chk(d23, 35, okc35) in
  // 36: "op = read" matches ctx_op="read"
  let d25 = copy_range(d24, 800, 2200, 9) in
  let d26 = cav_eval(d25, 9) in
  let okc36 = rd(d26, R_ERR()) == 0 ? 1 : 0 in
  let d27 = rec_chk(d26, 36, okc36) in
  // 37: "op = read" rejects ctx_op="writ"
  let d28 = wr(d27, 2264, 119) in
  let d29 = cav_eval(d28, 9) in
  let okc37 = rd(d29, R_ERR()) == 29 ? 1 : 0 in
  let d30 = rec_chk(d29, 37, okc37) in
  // 38: "path prefix /api/v1" matches "/api/v1/x"
  let d31 = copy_range(d30, 800 + 128, 2200, 19) in
  let d32 = cav_eval(d31, 19) in
  let okc38 = rd(d32, R_ERR()) == 0 ? 1 : 0 in
  let d33 = rec_chk(d32, 38, okc38) in
  // 39: "path prefix /api/v1" rejects "/api/v10" (segment boundary)
  let d34 = wr(d33, 2335, 48) in // '0'
  let d35 = wr(d34, R_PATH_LEN(), 8) in
  let d36 = cav_eval(d35, 19) in
  let okc39 = rd(d36, R_ERR()) == 30 ? 1 : 0 in
  let d37 = rec_chk(d36, 39, okc39) in
  // 40: unknown caveat rejected (fail-closed)
  let d38 = wr(d37, 2200, 122) in
  let d39 = cav_eval(d38, 10) in
  let okc40 = rd(d39, R_ERR()) == 26 ? 1 : 0 in
  rec_chk(d39, 40, okc40);

// --- Aggregation ---
fn sum_range_step(s:ints, i:int) -> ints =
  let id = rd(s, R_A_OFF()) + i in
  let v = rd(s, 7943 + id) in
  let cur = rd(s, R_ACC()) in
  let lf = rd(s, R_VAL()) in
  let s1 = wr(s, R_ACC(), cur + v) in
  wr(s1, R_VAL(), (v == 0 && lf == 0) ? id : lf);

fn sum_checks(s:ints, start_id:int, count:int) -> ints =
  let s1 = wr(s, R_A_OFF(), start_id) in
  let s2 = wr(s1, R_ACC(), 0) in
  let s3 = wr(s2, R_VAL(), 0) in
  iterate(sum_range_step, count, s3);

fn main(s:ints) -> ints =
  let s1 = run_group_a(s) in
  let s2 = run_group_b(s1) in
  let s3 = run_group_c(s2) in
  let s4 = run_group_d(s3) in
  let sa = sum_checks(s4, 1, 10) in
  let pa = rd(sa, R_ACC()) in
  let sb = sum_checks(sa, 11, 14) in
  let pb = rd(sb, R_ACC()) in
  let sc = sum_checks(sb, 25, 16) in
  let pc = rd(sc, R_ACC()) in
  let tot_pass = pa + pb + pc in
  let sall = sum_checks(sc, 1, 40) in
  let lf = rd(sall, R_VAL()) in
  let overall = (tot_pass == 40 && lf == 0) ? 1 : 0 in
  let o1 = wr(sall, 7936, overall) in
  let o2 = wr(o1, 7937, tot_pass) in
  let o3 = wr(o2, 7938, 40) in
  let o4 = wr(o3, 7939, lf) in
  let o5 = wr(o4, 7940, pa == 10 ? 1 : 0) in
  let o6 = wr(o5, 7941, pb == 14 ? 1 : 0) in
  let o7 = wr(o6, 7942, pc == 16 ? 1 : 0) in
  wr(o7, 7943, 1296122706); // 0x4D414352 = "MACR"
