// Phase 2.5b: Pure-GS Zero-Libc TLS 1.3 X25519 Key Schedule + Record AEAD
// (ChaCha20-Poly1305, RFC 7748 / RFC 8439 / RFC 8446 / RFC 8448) Core Gate.
//
// Reuses read-only: std/tls13, std/tls_record, std/hkdf, std/hmac, std/sha256,
// std/chacha20, std/poly1305, std/chacha20_poly1305, std/x25519, and
// selfhost-pure-gs/integrations/tls13-pure-gs/x25519-1rtt/tls13_x25519.
//
// Compile into .gs-cache/cas/ via bootstrap/gs-seed.x86_64.elf + bootstrap/stages/:
//   GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
//     --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25b_gate.gs \
//     .gs-cache/cas/tls13_core_p25b_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
//
// Memory Map (10240 i32 words):
//   0..2047     : std/sha256, std/hmac, std/chacha20, std/poly1305 workspaces
//   2048..2079  : zero32 / salt (32B)
//   2080..2111  : alice_priv / bob_priv (32B)
//   2112..2143  : alice_pub / scratch (32B)
//   2144..2175  : bob_pub (32B)
//   2176..2207  : x25519_shared_ab (32B)
//   2208..2239  : x25519_shared_ba (32B)
//   2240..2271  : empty_hash (32B)
//   2272..2303  : early_secret (32B)
//   2304..2335  : derived_early (32B)
//   2336..2367  : hs_secret (32B)
//   2368..2399  : tr_hash (32B)
//   2400..2431  : c_hs_traffic (32B)
//   2432..2463  : s_hs_traffic (32B)
//   2464..2495  : c_key (32B)
//   2496..2511  : c_iv (12B)
//   2512..2527  : rec_nonce (12B)
//   2528..2559  : otk (32B)
//   2560..2591  : inner_pt (14B)
//   2592..2623  : ct_buf (14B)
//   2624..2655  : pt_out (14B)
//   2656..2671  : aad_buf (5B)
//   2672..2687  : tag_buf (16B)
//   2688..2703  : tag_tamper (16B)
//   2704..2767  : tr_msg (8B) / tampered buffers
//   2768..3023  : hkdf_label_buf
//   3024..3151  : expected_vec scratch
//   3152..3263  : mac_data staging (48B used)
//   3488..4063  : std/hkdf internal Expand scratch (do not touch)
//   6000..6031  : ctrl registers
//   7936..7943  : Region Summary ABI (MAGIC = 1412510530 = 0x54313342 "T13B")
//   7944..7979  : per-check pass flags (1..36)
//   8000..8511  : X25519 Montgomery ladder workspace

import std/tls13
import std/tls_record
import std/hkdf
import std/chacha20
import std/poly1305
import std/chacha20_poly1305
import std/x25519

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn R_A_OFF() -> int = 6010;
fn R_B_OFF() -> int = 6011;
fn R_OK() -> int = 6012;
fn R_DST() -> int = 6013;

fn w4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  wr(wr(wr(wr(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn zero_step(s:ints, i:int) -> ints =
  let dst = rd(s, R_DST()) in
  wr(s, dst + i, 0);

fn zero_range(s:ints, dst:int, n:int) -> ints =
  let s1 = wr(s, R_DST(), dst) in
  iterate(zero_step, n, s1);

fn copy_step(s:ints, i:int) -> ints =
  let src = rd(s, R_A_OFF()) in
  let dst = rd(s, R_B_OFF()) in
  wr(s, dst + i, rd(s, src + i));

fn copy_n(s:ints, src:int, dst:int, n:int) -> ints =
  let s1 = wr(s, R_A_OFF(), src) in
  let s2 = wr(s1, R_B_OFF(), dst) in
  iterate(copy_step, n, s2);

fn ct_eq_step(s:ints, i:int) -> ints =
  let a = rd(s, R_A_OFF()) in
  let b = rd(s, R_B_OFF()) in
  let cur = rd(s, R_OK()) in
  let eq = rd(s, a + i) == rd(s, b + i) ? 1 : 0 in
  wr(s, R_OK(), (cur == 1 && eq == 1) ? 1 : 0);

fn ct_eq_n_run(s:ints, a:int, b:int, n:int, dst:int) -> ints =
  let s1 = wr(s, R_A_OFF(), a) in
  let s2 = wr(s1, R_B_OFF(), b) in
  let s3 = wr(s2, R_OK(), 1) in
  let s4 = iterate(ct_eq_step, n, s3) in
  let ok = rd(s4, R_OK()) in
  wr(s4, dst, ok);

// Write HkdfLabel = length(2BE) || len("tls13 "+label)(1) || "tls13 " || label || len(ctx)(1) || ctx
fn set_tls13_prefix(s:ints, off:int) -> ints =
  wr(wr(wr(wr(wr(wr(s, off, 116), off + 1, 108), off + 2, 115), off + 3, 49), off + 4, 51), off + 5, 32);

fn hkdf_expand_label_run(s:ints, secret_off:int, out_len:int, lbl_tag:int, ctx_off:int, ctx_len:int, out_off:int) -> ints =
  let lbuf = 2768 in
  // lbl_tag: 1="derived"(7), 2="c hs traffic"(12), 3="s hs traffic"(12), 4="key"(3), 5="iv"(2)
  let lbl_len = lbl_tag == 1 ? 7 : (lbl_tag == 2 || lbl_tag == 3) ? 12 : lbl_tag == 4 ? 3 : 2 in
  let full_lbl_len = 6 + lbl_len in
  let s1 = wr(s, lbuf, (out_len >> 8) & 255) in
  let s2 = wr(s1, lbuf + 1, out_len & 255) in
  let s3 = wr(s2, lbuf + 2, full_lbl_len) in
  let s4 = set_tls13_prefix(s3, lbuf + 3) in
  let p = lbuf + 9 in
  let s5 =
    lbl_tag == 1 ? w4(wr(wr(wr(s4, p + 4, 118), p + 5, 101), p + 6, 100), p, 100, 101, 114, 105) :
    lbl_tag == 2 ? w4(w4(w4(s4, p + 8, 102, 102, 105, 99), p + 4, 32, 116, 114, 97), p, 99, 32, 104, 115) :
    lbl_tag == 3 ? w4(w4(w4(s4, p + 8, 102, 102, 105, 99), p + 4, 32, 116, 114, 97), p, 115, 32, 104, 115) :
    lbl_tag == 4 ? wr(wr(wr(s4, p, 107), p + 1, 101), p + 2, 121) :
    wr(wr(s4, p, 105), p + 1, 118) in
  let cpos = p + lbl_len in
  let s6 = wr(s5, cpos, ctx_len) in
  let s7 = ctx_len > 0 ? copy_n(s6, ctx_off, cpos + 1, ctx_len) : s6 in
  let info_len = 2 + 1 + full_lbl_len + 1 + ctx_len in
  std_hkdf_expand_run(s7, secret_off, 32, lbuf, info_len, out_off, out_len);

// Build AEAD mac_data at 3152: AAD(5) || pad16(11) || CT(14) || pad16(2) || le64(5) || le64(14) = 48B
fn build_mac_data(s:ints, aad_off:int, ct_off:int) -> ints =
  let m = 3152 in
  let z = zero_range(s, m, 48) in
  let s1 = copy_n(z, aad_off, m, 5) in
  let s2 = copy_n(s1, ct_off, m + 16, 14) in
  let s3 = wr(s2, m + 32, 5) in
  wr(s3, m + 40, 14);

// Derive per-record nonce = iv[0..11] XOR be64(seq) placed in bytes 4..11
fn derive_nonce(s:ints, iv_off:int, seq:int, out_off:int) -> ints =
  let s1 = copy_n(s, iv_off, out_off, 12) in
  wr(s1, out_off + 11, rd(s1, out_off + 11) ^ (seq & 255));

// ---- Test vectors (RFC 7748 §6.1, RFC 8448 §3, RFC 8439 §2.8) ----
fn put_alice_priv(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 119, 7, 109, 10) in
  let s2 = w4(s1, d + 4, 115, 24, 165, 125) in
  let s3 = w4(s2, d + 8, 60, 22, 193, 114) in
  let s4 = w4(s3, d + 12, 81, 178, 102, 69) in
  let s5 = w4(s4, d + 16, 223, 76, 47, 135) in
  let s6 = w4(s5, d + 20, 235, 192, 153, 42) in
  let s7 = w4(s6, d + 24, 177, 119, 251, 165) in
  w4(s7, d + 28, 29, 185, 44, 42);

fn put_bob_priv(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 93, 171, 8, 126) in
  let s2 = w4(s1, d + 4, 98, 74, 138, 75) in
  let s3 = w4(s2, d + 8, 121, 225, 127, 139) in
  let s4 = w4(s3, d + 12, 131, 128, 14, 230) in
  let s5 = w4(s4, d + 16, 111, 59, 177, 41) in
  let s6 = w4(s5, d + 20, 38, 24, 182, 253) in
  let s7 = w4(s6, d + 24, 28, 47, 139, 39) in
  w4(s7, d + 28, 255, 136, 224, 235);

fn put_exp_alice_pub(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 133, 32, 240, 9) in
  let s2 = w4(s1, d + 4, 137, 48, 167, 84) in
  let s3 = w4(s2, d + 8, 116, 139, 125, 220) in
  let s4 = w4(s3, d + 12, 180, 62, 247, 90) in
  let s5 = w4(s4, d + 16, 13, 191, 58, 13) in
  let s6 = w4(s5, d + 20, 38, 56, 26, 244) in
  let s7 = w4(s6, d + 24, 235, 164, 169, 142) in
  w4(s7, d + 28, 170, 155, 78, 106);

fn put_exp_bob_pub(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 222, 158, 219, 125) in
  let s2 = w4(s1, d + 4, 123, 125, 193, 180) in
  let s3 = w4(s2, d + 8, 211, 91, 97, 194) in
  let s4 = w4(s3, d + 12, 236, 228, 53, 55) in
  let s5 = w4(s4, d + 16, 63, 131, 67, 200) in
  let s6 = w4(s5, d + 20, 91, 120, 103, 77) in
  let s7 = w4(s6, d + 24, 173, 252, 126, 20) in
  w4(s7, d + 28, 111, 136, 43, 79);

fn put_exp_shared(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 74, 93, 157, 91) in
  let s2 = w4(s1, d + 4, 164, 206, 45, 225) in
  let s3 = w4(s2, d + 8, 114, 142, 59, 244) in
  let s4 = w4(s3, d + 12, 128, 53, 15, 37) in
  let s5 = w4(s4, d + 16, 224, 126, 33, 201) in
  let s6 = w4(s5, d + 20, 71, 209, 158, 51) in
  let s7 = w4(s6, d + 24, 118, 240, 155, 60) in
  w4(s7, d + 28, 30, 22, 23, 66);

fn put_exp_empty_hash(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 227, 176, 196, 66) in
  let s2 = w4(s1, d + 4, 152, 252, 28, 20) in
  let s3 = w4(s2, d + 8, 154, 251, 244, 200) in
  let s4 = w4(s3, d + 12, 153, 111, 185, 36) in
  let s5 = w4(s4, d + 16, 39, 174, 65, 228) in
  let s6 = w4(s5, d + 20, 100, 155, 147, 76) in
  let s7 = w4(s6, d + 24, 164, 149, 153, 27) in
  w4(s7, d + 28, 120, 82, 184, 85);

fn put_exp_early(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 51, 173, 10, 28) in
  let s2 = w4(s1, d + 4, 96, 126, 192, 59) in
  let s3 = w4(s2, d + 8, 9, 230, 205, 152) in
  let s4 = w4(s3, d + 12, 147, 104, 12, 226) in
  let s5 = w4(s4, d + 16, 16, 173, 243, 0) in
  let s6 = w4(s5, d + 20, 170, 31, 38, 96) in
  let s7 = w4(s6, d + 24, 225, 178, 46, 16) in
  w4(s7, d + 28, 241, 112, 249, 42);

fn put_exp_derived_early(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 111, 38, 21, 161) in
  let s2 = w4(s1, d + 4, 8, 199, 2, 197) in
  let s3 = w4(s2, d + 8, 103, 143, 84, 252) in
  let s4 = w4(s3, d + 12, 157, 186, 182, 151) in
  let s5 = w4(s4, d + 16, 22, 192, 118, 24) in
  let s6 = w4(s5, d + 20, 156, 72, 37, 12) in
  let s7 = w4(s6, d + 24, 235, 234, 195, 87) in
  w4(s7, d + 28, 108, 54, 17, 186);

fn put_exp_hs(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 228, 229, 32, 248) in
  let s2 = w4(s1, d + 4, 202, 99, 158, 101) in
  let s3 = w4(s2, d + 8, 98, 18, 26, 141) in
  let s4 = w4(s3, d + 12, 0, 107, 188, 227) in
  let s5 = w4(s4, d + 16, 224, 18, 240, 73) in
  let s6 = w4(s5, d + 20, 116, 72, 6, 242) in
  let s7 = w4(s6, d + 24, 131, 233, 156, 84) in
  w4(s7, d + 28, 202, 183, 19, 243);

fn put_exp_tr(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 128, 218, 208, 151) in
  let s2 = w4(s1, d + 4, 207, 250, 246, 167) in
  let s3 = w4(s2, d + 8, 17, 71, 252, 246) in
  let s4 = w4(s3, d + 12, 212, 21, 210, 242) in
  let s5 = w4(s4, d + 16, 69, 89, 196, 43) in
  let s6 = w4(s5, d + 20, 67, 6, 79, 193) in
  let s7 = w4(s6, d + 24, 41, 8, 116, 108) in
  w4(s7, d + 28, 110, 78, 238, 207);

fn put_exp_c_hs(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 21, 225, 23, 230) in
  let s2 = w4(s1, d + 4, 197, 172, 25, 200) in
  let s3 = w4(s2, d + 8, 69, 4, 75, 164) in
  let s4 = w4(s3, d + 12, 33, 246, 70, 86) in
  let s5 = w4(s4, d + 16, 245, 191, 83, 149) in
  let s6 = w4(s5, d + 20, 149, 190, 173, 148) in
  let s7 = w4(s6, d + 24, 189, 182, 38, 77) in
  w4(s7, d + 28, 125, 22, 75, 158);

fn put_exp_s_hs(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 140, 183, 23, 227) in
  let s2 = w4(s1, d + 4, 141, 86, 205, 108) in
  let s3 = w4(s2, d + 8, 88, 102, 14, 255) in
  let s4 = w4(s3, d + 12, 15, 21, 95, 110) in
  let s5 = w4(s4, d + 16, 144, 123, 70, 118) in
  let s6 = w4(s5, d + 20, 161, 156, 164, 244) in
  let s7 = w4(s6, d + 24, 225, 175, 60, 247) in
  w4(s7, d + 28, 54, 5, 102, 4);

fn put_exp_c_key(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 230, 6, 52, 247) in
  let s2 = w4(s1, d + 4, 238, 183, 135, 209) in
  let s3 = w4(s2, d + 8, 37, 71, 85, 90) in
  let s4 = w4(s3, d + 12, 112, 243, 33, 247) in
  let s5 = w4(s4, d + 16, 185, 135, 3, 21) in
  let s6 = w4(s5, d + 20, 80, 4, 244, 227) in
  let s7 = w4(s6, d + 24, 16, 187, 152, 178) in
  w4(s7, d + 28, 69, 67, 192, 198);

fn put_exp_c_iv(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 45, 89, 102, 66) in
  let s2 = w4(s1, d + 4, 115, 8, 66, 28) in
  w4(s2, d + 8, 214, 11, 17, 206);

fn put_exp_nonce1(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 45, 89, 102, 66) in
  let s2 = w4(s1, d + 4, 115, 8, 66, 28) in
  w4(s2, d + 8, 214, 11, 17, 207);

fn put_exp_otk(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 42, 87, 109, 137) in
  let s2 = w4(s1, d + 4, 38, 111, 154, 64) in
  let s3 = w4(s2, d + 8, 129, 202, 137, 205) in
  let s4 = w4(s3, d + 12, 209, 28, 148, 249) in
  let s5 = w4(s4, d + 16, 65, 113, 135, 172) in
  let s6 = w4(s5, d + 20, 28, 204, 95, 174) in
  let s7 = w4(s6, d + 24, 32, 201, 246, 61) in
  w4(s7, d + 28, 116, 254, 105, 240);

fn put_exp_ct(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 203, 96, 122, 111) in
  let s2 = w4(s1, d + 4, 48, 244, 151, 16) in
  let s3 = w4(s2, d + 8, 188, 209, 189, 197) in
  wr(wr(s3, d + 12, 32), d + 13, 159);

fn put_exp_tag(s:ints, d:int) -> ints =
  let s1 = w4(s, d, 46, 230, 60, 169) in
  let s2 = w4(s1, d + 4, 96, 43, 24, 47) in
  let s3 = w4(s2, d + 8, 156, 57, 154, 26) in
  w4(s3, d + 12, 3, 60, 99, 0);

fn put_inner_pt(s:ints, d:int) -> ints =
  // "Hello TLS1.3!\x17" (14 bytes)
  let s1 = w4(s, d, 72, 101, 108, 108) in
  let s2 = w4(s1, d + 4, 111, 32, 84, 76) in
  let s3 = w4(s2, d + 8, 83, 49, 46, 51) in
  wr(wr(s3, d + 12, 33), d + 13, 23);

// ---- Group 1: RFC 7748 X25519 (checks 1..8) ----
fn run_group1(s:ints) -> ints =
  let ok1 = (std_x25519_key_bytes() == 32 && std_x25519_valid_mode(0) == 1 &&
             std_x25519_valid_mode(1) == 1 && std_x25519_valid_mode(2) == 0) ? 1 : 0 in
  let s1 = wr(s, 7944, ok1) in
  // Alice pub
  let s2 = put_alice_priv(s1, 2080) in
  let s3 = tls13_x25519_base(s2, 2080, 2112, 8096) in
  let s4 = put_exp_alice_pub(s3, 3024) in
  let s5 = ct_eq_n_run(s4, 2112, 3024, 32, 7945) in
  // Bob pub
  let s6 = put_bob_priv(s5, 2080) in
  let s7 = tls13_x25519_base(s6, 2080, 2144, 8096) in
  let s8 = put_exp_bob_pub(s7, 3024) in
  let s9 = ct_eq_n_run(s8, 2144, 3024, 32, 7946) in
  // Shared AB = X25519(Alice_priv, Bob_pub)
  let s10 = put_alice_priv(s9, 2080) in
  let s11 = tls13_x25519_scalarmult(s10, 2080, 2144, 2176, 8096) in
  let st_ok = rd(s11, 8096) in
  let st_zero = rd(s11, 8097) in
  let s12 = put_exp_shared(s11, 3024) in
  let s13 = ct_eq_n_run(s12, 2176, 3024, 32, 7947) in
  // Shared BA = X25519(Bob_priv, Alice_pub)
  let s14 = put_bob_priv(s13, 2080) in
  let s15 = tls13_x25519_scalarmult(s14, 2080, 2112, 2208, 8096) in
  let s16 = ct_eq_n_run(s15, 2176, 2208, 32, 7948) in
  // All-zero low-order peer point must be rejected
  let s17 = zero_range(s16, 2704, 32) in
  let s18 = tls13_x25519_scalarmult(s17, 2080, 2704, 2208, 8096) in
  let ok6 = (rd(s18, 8096) == 1 && rd(s18, 8097) == 1) ? 1 : 0 in
  let s19 = wr(s18, 7949, ok6) in
  // Status check from valid AB exchange
  let s20 = wr(s19, 7950, (st_ok == 1 && st_zero == 0) ? 1 : 0) in
  // Constant-time mismatch check on flipped byte
  let s21 = copy_n(s20, 2176, 2704, 32) in
  let s22 = wr(s21, 2704, rd(s21, 2704) ^ 1) in
  let s23 = ct_eq_n_run(s22, 2176, 2704, 32, 6020) in
  wr(s23, 7951, rd(s23, 6020) == 0 ? 1 : 0);

// ---- Group 2: TLS 1.3 Key Schedule (checks 9..18) ----
fn run_group2(s:ints) -> ints =
  let z = zero_range(s, 2048, 32) in
  // 9: empty_hash
  let s1 = std_sha256_digest_bytes_run(z, 2048, 0) in
  let s2 = copy_n(s1, 96, 2240, 32) in
  let s3 = put_exp_empty_hash(s2, 3024) in
  let s4 = ct_eq_n_run(s3, 2240, 3024, 32, 7952) in
  // 10: early_secret
  let s5 = std_hkdf_extract_run(s4, 2048, 32, 2048, 32) in
  let s5b = copy_n(s5, 96, 2272, 32) in
  let s6 = put_exp_early(s5b, 3024) in
  let s7 = ct_eq_n_run(s6, 2272, 3024, 32, 7953) in
  // 11: derived_early
  let s8 = hkdf_expand_label_run(s7, 2272, 32, 1, 2240, 32, 2304) in
  let s9 = put_exp_derived_early(s8, 3024) in
  let s10 = ct_eq_n_run(s9, 2304, 3024, 32, 7954) in
  // 12: hs_secret = HKDF-Extract(derived_early, x25519_shared_ab)
  let s11 = std_hkdf_extract_run(s10, 2304, 32, 2176, 32) in
  let s11b = copy_n(s11, 96, 2336, 32) in
  let s12 = put_exp_hs(s11b, 3024) in
  let s13 = ct_eq_n_run(s12, 2336, 3024, 32, 7955) in
  // 13: tr_hash = SHA-256(0x01 0x00 0x00 0x04 "test")
  let s14 = w4(w4(s13, 2708, 116, 101, 115, 116), 2704, 1, 0, 0, 4) in
  let s15 = std_sha256_digest_bytes_run(s14, 2704, 8) in
  let s16 = copy_n(s15, 96, 2368, 32) in
  let s17 = put_exp_tr(s16, 3024) in
  let s18 = ct_eq_n_run(s17, 2368, 3024, 32, 7956) in
  // 14: c_hs_traffic
  let s19 = hkdf_expand_label_run(s18, 2336, 32, 2, 2368, 32, 2400) in
  let s20 = put_exp_c_hs(s19, 3024) in
  let s21 = ct_eq_n_run(s20, 2400, 3024, 32, 7957) in
  // 15: s_hs_traffic
  let s22 = hkdf_expand_label_run(s21, 2336, 32, 3, 2368, 32, 2432) in
  let s23 = put_exp_s_hs(s22, 3024) in
  let s24 = ct_eq_n_run(s23, 2432, 3024, 32, 7958) in
  // 16: c_key (32B for TLS_CHACHA20_POLY1305_SHA256)
  let s25 = hkdf_expand_label_run(s24, 2400, 32, 4, 2048, 0, 2464) in
  let s26 = put_exp_c_key(s25, 3024) in
  let s27 = ct_eq_n_run(s26, 2464, 3024, 32, 7959) in
  // 17: c_iv (12B)
  let s28 = hkdf_expand_label_run(s27, 2400, 12, 5, 2048, 0, 2496) in
  let s29 = put_exp_c_iv(s28, 3024) in
  let s30 = ct_eq_n_run(s29, 2496, 3024, 12, 7960) in
  // 18: cipher suite guard
  let ok18 = (std_tls13_cipher_suite_valid(4867) == 1 &&
              std_tls13_cipher_suite_valid(4865) == 1 &&
              std_tls13_cipher_suite_valid(47) == 0) ? 1 : 0 in
  wr(s30, 7961, ok18);

// ---- Group 3a: Record Framing & Epoch Guards (checks 19..26) ----
fn run_group3a(s:ints) -> ints =
  let ok19 = (std_aead_key_len() == 32 && std_aead_nonce_len() == 12 && std_aead_tag_len() == 16) ? 1 : 0 in
  let ok20 = (std_aead_pad16(5) == 11 && std_aead_pad16(14) == 2 && std_aead_mac_data_len(5, 14) == 48) ? 1 : 0 in
  let ok21 = (std_tls_rec_hdr_bytes() == 5 && std_tls_epoch_transition_ok(0, 2) == 1 && std_tls_epoch_transition_ok(2, 3) == 1) ? 1 : 0 in
  let ok22 = (std_tls_epoch_transition_ok(3, 2) == 0 && std_tls_epoch_transition_ok(2, 1) == 0 && std_tls_epoch_transition_ok(0, 3) == 0) ? 1 : 0 in
  let ok23 = (std_tls_seq_can_advance(0) == 1 && std_tls_seq_next(0) == 1 && std_tls_seq_can_advance(std_tls_rec_max_seq()) == 0) ? 1 : 0 in
  let ok24 = (std_tls_alert_class(2, 20) == 2 && std_tls_alert_class(2, 22) == 3 && std_tls_alert_class(2, 70) == 5) ? 1 : 0 in
  let ok25 = std_tls_frame_check(23, 771, 30, 35, 2, 1) == 0 ? 1 : 0 in
  let ok26 = std_tls_frame_check(23, 770, 30, 35, 2, 1) != 0 ? 1 : 0 in
  w4(w4(s, 7966, ok23, ok24, ok25, ok26), 7962, ok19, ok20, ok21, ok22);

// ---- Group 3b: ChaCha20-Poly1305 Record AEAD Seal/Open + Tampers (checks 27..36) ----
fn run_group3b1(s:ints) -> ints =
  // 27: derive nonce for seq=1
  let s1 = derive_nonce(s, 2496, 1, 2512) in
  let s2 = put_exp_nonce1(s1, 3024) in
  let s3 = ct_eq_n_run(s2, 2512, 3024, 12, 7970) in
  // 28: otk = ChaCha20(c_key, 0, nonce)[0..31]
  let s4 = std_chacha20_block_run(s3, 2464, 32, 0, 2512, 12) in
  let s5 = copy_n(s4, 32, 2528, 32) in
  let s6 = put_exp_otk(s5, 3024) in
  let s7 = ct_eq_n_run(s6, 2528, 3024, 32, 7971) in
  // 29: seal ct
  let s8 = put_inner_pt(s7, 2560) in
  let s9 = std_chacha20_xor_run(s8, 2464, 32, 1, 2512, 12, 2560, 14, 2592) in
  let s10 = put_exp_ct(s9, 3024) in
  let s11 = ct_eq_n_run(s10, 2592, 3024, 14, 7972) in
  // 30: seal tag over AAD=[0x17,0x03,0x03,0x00,0x1e] + CT(14B)
  let s12 = wr(w4(s11, 2656, 23, 3, 3, 0), 2660, 30) in
  let s13 = build_mac_data(s12, 2656, 2592) in
  let s14 = std_poly1305_mac_run(s13, 2528, 32, 3152, 48) in
  let s15 = copy_n(s14, 96, 2672, 16) in
  let s16 = put_exp_tag(s15, 3024) in
  let s17 = ct_eq_n_run(s16, 2672, 3024, 16, 7973) in
  // 31: open round-trip restores inner plaintext + type byte 0x17
  let s18 = std_chacha20_xor_run(s17, 2464, 32, 1, 2512, 12, 2592, 14, 2624) in
  let s19 = ct_eq_n_run(s18, 2624, 2560, 14, 6021) in
  wr(s19, 7974, (rd(s19, 6021) == 1 && rd(s19, 2637) == 23) ? 1 : 0);

fn run_group3b2(s20:ints) -> ints =
  // 32: tamper 1-bit flip in CT fails tag
  let s21 = copy_n(s20, 2592, 2704, 14) in
  let s22 = wr(s21, 2704, rd(s21, 2704) ^ 1) in
  let s23 = build_mac_data(s22, 2656, 2704) in
  let s24 = std_poly1305_mac_run(s23, 2528, 32, 3152, 48) in
  let s25 = ct_eq_n_run(s24, 96, 2672, 16, 6022) in
  let s26 = wr(s25, 7975, rd(s25, 6022) == 0 ? 1 : 0) in
  // 33: tamper 1-bit flip in tag fails ct_eq
  let s27 = copy_n(s26, 2672, 2688, 16) in
  let s28 = wr(s27, 2703, rd(s27, 2703) ^ 1) in
  let s29 = ct_eq_n_run(s28, 2672, 2688, 16, 6023) in
  let s30 = wr(s29, 7976, rd(s29, 6023) == 0 ? 1 : 0) in
  // 34: tamper AAD legacy_ver 0x0303 -> 0x0302 fails tag
  let s31 = wr(w4(s30, 2704, 23, 3, 2, 0), 2708, 30) in
  let s32 = build_mac_data(s31, 2704, 2592) in
  let s33 = std_poly1305_mac_run(s32, 2528, 32, 3152, 48) in
  let s34 = ct_eq_n_run(s33, 96, 2672, 16, 6024) in
  let s35 = wr(s34, 7977, rd(s34, 6024) == 0 ? 1 : 0) in
  // 35: wrong seq=2 fails tag verification
  let s36 = derive_nonce(s35, 2496, 2, 2704) in
  let s37 = std_chacha20_block_run(s36, 2464, 32, 0, 2704, 12) in
  let s38 = copy_n(s37, 32, 2720, 32) in
  let s39 = build_mac_data(s38, 2656, 2592) in
  let s40 = std_poly1305_mac_run(s39, 2720, 32, 3152, 48) in
  let s41 = ct_eq_n_run(s40, 96, 2672, 16, 6025) in
  let s42 = wr(s41, 7978, rd(s41, 6025) == 0 ? 1 : 0) in
  // 36: wrong key byte fails tag verification
  let s43 = copy_n(s42, 2464, 2704, 32) in
  let s44 = wr(s43, 2704, rd(s43, 2704) ^ 1) in
  let s45 = std_chacha20_block_run(s44, 2704, 32, 0, 2512, 12) in
  let s46 = copy_n(s45, 32, 2736, 32) in
  let s47 = build_mac_data(s46, 2656, 2592) in
  let s48 = std_poly1305_mac_run(s47, 2736, 32, 3152, 48) in
  let s49 = ct_eq_n_run(s48, 96, 2672, 16, 6026) in
  wr(s49, 7979, rd(s49, 6026) == 0 ? 1 : 0);

// ---- Summary ABI ----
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
  let s2 = wr(s1, 7938, 36) in
  let s3 = wr(s2, 7939, 0) in
  let s4 = iterate(sum_step, 36, s3) in
  let passed = rd(s4, 7937) in
  let lf = rd(s4, 7939) in
  let s5 = wr(s4, 7936, (passed == 36 && lf == 0) ? 1 : 0) in
  let s6 = group_all_ok_run(s5, 1, 8, 7940) in
  let s7 = group_all_ok_run(s6, 9, 10, 7941) in
  let s8 = group_all_ok_run(s7, 19, 18, 7942) in
  wr(s8, 7943, 1412510530); // 0x54313342 "T13B"

fn main(s:ints) -> ints =
  let z = zero_range(s, 7936, 48) in
  let g1 = run_group1(z) in
  let g2 = run_group2(g1) in
  let g3 = run_group3a(g2) in
  let g4a = run_group3b1(g3) in
  let g4 = run_group3b2(g4a) in
  finalize_summary(g4);
