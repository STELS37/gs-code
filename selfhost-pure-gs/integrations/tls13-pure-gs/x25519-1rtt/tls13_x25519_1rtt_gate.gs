// Standalone Pure-GS Zero-Libc TLS 1.3 X25519 & 1-RTT Handshake Gate
// Verifies:
//   1. RFC 7748 §5.2 vector 1
//   2. RFC 7748 §5.2 vector 2
//   3. RFC 7748 §6.1 Alice/Bob pubkeys + Alice shared secret
//   4. RFC 7748 §6.1 Bob shared secret == Alice shared secret (parity)
//   5. Low-order u=0 returns all_zero=1
//   6. START -> WAIT_SH (ClientHello 110B, tx_len=110)
//   7. WAIT_SH -> WAIT_EE (keys_mode=1, ecdhe == RFC 7748 §6.1)
//   8. WAIT_EE -> WAIT_CERT_CR -> WAIT_CV -> WAIT_FINISHED (no CR)
//   9. WAIT_FINISHED -> CONNECTED (keys_mode=2, APP key != HS key, client Finished header)
//  10. CONNECTED -> CLOSED
//  11. 1-RTT Application Record ChaCha20-Poly1305 seal/open round-trip
//  12. Happy path with optional CertificateRequest (WAIT_CERT_CR->WAIT_CERT->WAIT_CV->WAIT_FINISHED->CONNECTED)
//  13. Neg: Out-of-order EE in WAIT_SH -> CLOSED, err=1
//  14. Neg: Out-of-order Finished in WAIT_CV -> CLOSED, err=2
//  15. Neg: Downgrade sentinel DOWNGRD\x01 -> CLOSED, err=4
//  16. Neg: Downgrade sentinel DOWNGRD\x00 -> CLOSED, err=4
//  17. Neg: Wrong cipher suite (0x1301) -> CLOSED, err=4
//  18. Neg: Wrong key_share group (0x0017) -> CLOSED, err=5
//  19. Neg: Low-order peer key_share (u=0^32) -> CLOSED, err=5
//  20. Neg: Bad Finished verify_data (1-bit flip) -> CLOSED, err=6
//
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 12288,0,0 --bool-mask 0 --region-result
// Output summary at s[10240..10247]:
//   s[10240] = ok (1 = ALL PASS, 0 = FAIL)
//   s[10241] = checks_passed
//   s[10242] = checks_total (20)
//   s[10243] = first_fail_id (0 = none)
//   s[10244] = x25519_ok
//   s[10245] = hs_happy_ok
//   s[10246] = app_record_ok
//   s[10247] = neg_ok

import std/binary
import std/sha256
import std/hmac
import std/hkdf
import std/chacha20
import std/poly1305
import "../tls13_kdf.gs"
import "../tls13_record.gs"
import "../tls13_handshake.gs"
import "./tls13_x25519.gs"
import "./tls13_1rtt_sm.gs"

fn g_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn g_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;

fn g_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  g_w(g_w(g_w(g_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn g_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  g_w4(g_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn g_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  g_w(s, dst + i, g_u(s, src + i));
fn g_copy(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(g_copy_step, n, s, src, dst);

fn g_zero_step(s:ints, i:int, dst:int) -> ints = g_w(s, dst + i, 0);
fn g_zero(s:ints, dst:int, n:int) -> ints =
  iterate(g_zero_step, n, s, dst);

fn g_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (g_u(s, a + i) ^ g_u(s, b + i));
fn g_eq_n(s:ints, a:int, b:int, n:int) -> int =
  iterate(g_eq_step, n, 0, s, a, b) == 0 ? 1 : 0;

fn g_rec(s:ints, id:int, pass:int) -> ints =
  let tot = ints_get(s, 10242, 0) + 1 in
  let okp = ints_get(s, 10241, 0) + (pass == 1 ? 1 : 0) in
  let ff = ints_get(s, 10243, 0) in
  let nff = (ff == 0 && pass != 1) ? id : ff in
  ints_set(ints_set(ints_set(s, 10242, tot), 10241, okp), 10243, nff);

fn g_rec_cat(s:ints, cat_off:int, pass:int) -> ints =
  let prev = ints_get(s, cat_off, 1) in
  ints_set(s, cat_off, prev & pass);

fn g_rec_pair(s:ints, id:int, cat_off:int, pass:int) -> ints =
  g_rec_cat(g_rec(s, id, pass), cat_off, pass);

// Load RFC 7748 §5.2 Vector 1
fn g_load_v1(s:ints) -> ints =
  let s0 = g_w8(s, 4800, 165, 70, 227, 107, 240, 82, 124, 157) in
  let s1 = g_w8(s0, 4808, 59, 22, 21, 75, 130, 70, 94, 221) in
  let s2 = g_w8(s1, 4816, 98, 20, 76, 10, 193, 252, 90, 24) in
  let s3 = g_w8(s2, 4824, 80, 106, 34, 68, 186, 68, 154, 196) in
  let s4 = g_w8(s3, 4832, 230, 219, 104, 103, 88, 48, 48, 219) in
  let s5 = g_w8(s4, 4840, 53, 148, 193, 164, 36, 177, 95, 124) in
  let s6 = g_w8(s5, 4848, 114, 102, 36, 236, 38, 179, 53, 59) in
  let s7 = g_w8(s6, 4856, 16, 169, 3, 166, 208, 171, 28, 76) in
  let s8 = g_w8(s7, 4896, 195, 218, 85, 55, 157, 233, 198, 144) in
  let s9 = g_w8(s8, 4904, 142, 148, 234, 77, 242, 141, 8, 79) in
  let s10 = g_w8(s9, 4912, 50, 236, 207, 3, 73, 28, 113, 247) in
  g_w8(s10, 4920, 84, 180, 7, 85, 119, 162, 133, 82);

// Load RFC 7748 §5.2 Vector 2
fn g_load_v2(s:ints) -> ints =
  let s0 = g_w8(s, 4800, 75, 102, 233, 212, 209, 180, 103, 60) in
  let s1 = g_w8(s0, 4808, 90, 210, 38, 145, 149, 125, 106, 245) in
  let s2 = g_w8(s1, 4816, 193, 27, 100, 33, 224, 234, 1, 212) in
  let s3 = g_w8(s2, 4824, 44, 164, 22, 158, 121, 24, 186, 13) in
  let s4 = g_w8(s3, 4832, 229, 33, 15, 18, 120, 104, 17, 211) in
  let s5 = g_w8(s4, 4840, 244, 183, 149, 157, 5, 56, 174, 44) in
  let s6 = g_w8(s5, 4848, 49, 219, 231, 16, 111, 192, 60, 62) in
  let s7 = g_w8(s6, 4856, 252, 76, 213, 73, 199, 21, 164, 147) in
  let s8 = g_w8(s7, 4896, 149, 203, 222, 148, 118, 232, 144, 125) in
  let s9 = g_w8(s8, 4904, 122, 173, 228, 92, 180, 184, 115, 248) in
  let s10 = g_w8(s9, 4912, 139, 89, 90, 104, 121, 159, 161, 82) in
  g_w8(s10, 4920, 230, 248, 247, 100, 122, 172, 121, 87);

fn g_load_alice_bob(s:ints) -> ints =
  let s0 = g_w8(s, 4800, 119, 7, 109, 10, 115, 24, 165, 125) in
  let s1 = g_w8(s0, 4808, 60, 22, 193, 114, 81, 178, 102, 69) in
  let s2 = g_w8(s1, 4816, 223, 76, 47, 135, 235, 192, 153, 42) in
  let s3 = g_w8(s2, 4824, 177, 119, 251, 165, 29, 185, 44, 42) in
  let s4 = g_w8(s3, 4832, 93, 171, 8, 126, 98, 74, 138, 75) in
  let s5 = g_w8(s4, 4840, 121, 225, 127, 139, 131, 128, 14, 230) in
  let s6 = g_w8(s5, 4848, 111, 59, 177, 41, 38, 24, 182, 253) in
  g_w8(s6, 4856, 28, 47, 139, 39, 255, 136, 224, 235);

fn g_load_alice_pub_exp(s:ints) -> ints =
  let s0 = g_w8(s, 4896, 133, 32, 240, 9, 137, 48, 167, 84) in
  let s1 = g_w8(s0, 4904, 116, 139, 125, 220, 180, 62, 247, 90) in
  let s2 = g_w8(s1, 4912, 13, 191, 58, 13, 38, 56, 26, 244) in
  g_w8(s2, 4920, 235, 164, 169, 142, 170, 155, 78, 106);

fn g_load_bob_pub_exp(s:ints) -> ints =
  let s0 = g_w8(s, 4896, 222, 158, 219, 125, 123, 125, 193, 180) in
  let s1 = g_w8(s0, 4904, 211, 91, 97, 194, 236, 228, 53, 55) in
  let s2 = g_w8(s1, 4912, 63, 131, 67, 200, 91, 120, 103, 77) in
  g_w8(s2, 4920, 173, 252, 126, 20, 111, 136, 43, 79);

fn g_load_shared_exp(s:ints) -> ints =
  let s0 = g_w8(s, 4896, 74, 93, 157, 91, 164, 206, 45, 225) in
  let s1 = g_w8(s0, 4904, 114, 142, 59, 244, 128, 53, 15, 37) in
  let s2 = g_w8(s1, 4912, 224, 126, 33, 201, 71, 209, 158, 51) in
  g_w8(s2, 4920, 118, 240, 155, 60, 30, 22, 23, 66);

fn g_build_sh_exact(s:ints, pub_off:int, cipher:int, grp:int) -> ints =
  let s0 = g_w4(s, 5160, 2, 0, 0, 86) in
  let s1 = g_w4(s0, 5164, 3, 3, 0, 0) in
  let s2 = g_zero(s1, 5166, 32) in
  let s3 = g_w(s2, 5198, 0) in
  let s4 = g_w4(s3, 5199, (cipher >> 8) & 255, cipher & 255, 0, 0) in
  let s5 = g_w4(s4, 5202, 0, 46, 0, 43) in
  let s6 = g_w4(s5, 5206, 0, 2, 3, 4) in
  let s7 = g_w4(s6, 5210, 0, 51, 0, 36) in
  let s8 = g_w4(s7, 5214, (grp >> 8) & 255, grp & 255, 0, 32) in
  g_copy(s8, pub_off, 5218, 32);

fn g_build_hs_msgs(s:ints) -> ints =
  let s0 = g_w4(s, 5264, 8, 0, 0, 2) in
  let s1 = g_w4(s0, 5268, 0, 0, 0, 0) in
  let s2 = g_w8(s1, 5304, 13, 0, 0, 4, 0, 0, 0, 0) in
  let s3 = g_w8(s2, 5344, 11, 0, 0, 8, 0, 0, 0, 0) in
  let s4 = g_w4(s3, 5352, 0, 0, 0, 0) in
  let s5 = g_w8(s4, 5384, 15, 0, 0, 8, 4, 3, 0, 4) in
  g_w4(s5, 5392, 1, 2, 3, 4);

fn g_build_valid_sfin(s:ints) -> ints =
  let s0 = sm_tx_hash(s) in
  let s1 = tls13_finished_key(s0, 8768, 9104) in
  let s2 = tls13_finished_verify_data(s1, 9104, 9072, 9136) in
  g_copy(g_w4(s2, 5424, 20, 0, 0, 32), 9136, 5428, 32);

// --- Check helpers (strictly single-use linear s:ints) ---
fn g_chk_x25_ok(s:ints, id:int, want_az:int) -> ints =
  g_rec_pair(s, id, 10244,
    (ints_get(s, 4992, 0) == 1 && ints_get(s, 4993, 0) == want_az && (want_az == 1 || g_eq_n(s, 4864, 4896, 32) == 1)) ? 1 : 0);

fn g_chk_sm_err(s:ints, id:int, want_err:int) -> ints =
  g_rec_pair(s, id, 10247,
    (ints_get(s, 8600, 0) == 8 && ints_get(s, 8602, 0) == want_err) ? 1 : 0);

fn g_chk_ab_a(s:ints) -> ints =
  ints_set(s, 10248, g_eq_n(s, 4864, 4896, 32));

fn g_chk_ab_b(s:ints) -> ints =
  ints_set(s, 10249, g_eq_n(s, 4928, 4896, 32));

fn g_chk_ab_s(s:ints) -> ints =
  let p = (ints_get(s, 10248, 0) == 1 && ints_get(s, 10249, 0) == 1 && g_eq_n(s, 4960, 4896, 32) == 1) ? 1 : 0 in
  g_rec_pair(s, 3, 10244, p);

fn g_chk_ab_parity(s:ints) -> ints =
  g_rec_pair(s, 4, 10244, g_eq_n(s, 4864, 4960, 32));

fn g_test_x25519(s:ints) -> ints =
  let s0 = g_chk_x25_ok(tls13_x25519_scalarmult(g_load_v1(s), 4800, 4832, 4864, 4992), 1, 0) in
  let s1 = g_chk_x25_ok(tls13_x25519_scalarmult(g_load_v2(s0), 4800, 4832, 4864, 4992), 2, 0) in
  let s2 = g_chk_ab_a(g_load_alice_pub_exp(tls13_x25519_base(g_load_alice_bob(s1), 4800, 4864, 4992))) in
  let s3 = g_chk_ab_b(g_load_bob_pub_exp(tls13_x25519_base(s2, 4832, 4928, 4992))) in
  let s4 = g_chk_ab_s(g_load_shared_exp(tls13_x25519_scalarmult(s3, 4800, 4928, 4960, 4992))) in
  let s5 = g_chk_ab_parity(tls13_x25519_scalarmult(s4, 4832, 4864, 4864, 4992)) in
  g_chk_x25_ok(tls13_x25519_scalarmult(g_zero(s5, 4832, 32), 4800, 4832, 4864, 4992), 5, 1);

fn g_chk_ch(s:ints) -> ints =
  g_rec_pair(s, 6, 10245,
    (ints_get(s, 8600, 0) == 1 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8603, 0) == 110) ? 1 : 0);

fn g_chk_sh(s:ints) -> ints =
  g_rec_pair(s, 7, 10245,
    (ints_get(s, 8600, 0) == 2 && ints_get(s, 8604, 0) == 1 && g_eq_n(s, 9040, 4896, 32) == 1) ? 1 : 0);

fn g_chk_mid(s:ints) -> ints =
  g_rec_pair(s, 8, 10245,
    (ints_get(s, 10248, 0) == 3 && ints_get(s, 10249, 0) == 5 && ints_get(s, 8600, 0) == 6 && ints_get(s, 8605, 0) == 0) ? 1 : 0);

fn g_chk_sfin(s:ints) -> ints =
  let kdiff = g_eq_n(s, 8952, 5520, 32) == 0 ? 1 : 0 in
  g_rec_pair(s, 9, 10245,
    (ints_get(s, 8600, 0) == 7 && ints_get(s, 8601, 0) == 1 && ints_get(s, 8604, 0) == 2 && kdiff == 1 && g_u(s, 5472) == 20 && g_u(s, 5475) == 32) ? 1 : 0);

fn g_chk_close(s:ints) -> ints =
  g_rec_pair(s, 10, 10245, ints_get(s, 8600, 0) == 8 ? 1 : 0);

fn g_chk_app_open(s:ints) -> ints =
  let rlen = ints_get(s, 4994, 0) in
  tls13_record_open(s, 8952, 8984, 0, 5640, rlen, 5712, 4992);

fn g_chk_app_ok(s:ints) -> ints =
  g_rec_pair(s, 11, 10246,
    (ints_get(s, 4992, 0) == 1 && ints_get(s, 4994, 0) == 16 && ints_get(s, 4995, 0) == 23 && g_eq_n(s, 5600, 5712, 16) == 1) ? 1 : 0);

fn g_save_st(s:ints, slot:int) -> ints =
  ints_set(s, slot, ints_get(s, 8600, 0));

fn g_test_happy_no_cr(s:ints) -> ints =
  let s0 = tls13_x25519_base(g_build_hs_msgs(g_load_alice_bob(g_zero(s, 5008, 32))), 4832, 4928, 4992) in
  let s1 = g_chk_ch(tls13_sm_send_client_hello(tls13_sm_init(s0), 5008, 4800, 4864, 5040)) in
  let s2 = g_chk_sh(g_load_shared_exp(tls13_sm_recv_server_hello(g_build_sh_exact(s1, 4928, 4867, 29), 5160, 90, 4800))) in
  let s3 = g_copy(s2, 8800, 5520, 32) in
  let s4 = g_save_st(tls13_sm_recv_encrypted_extensions(s3, 5264, 6), 10248) in
  let s5 = g_save_st(tls13_sm_recv_cert_or_cr(s4, 5344, 12), 10249) in
  let s6 = g_chk_mid(tls13_sm_recv_cert_verify(s5, 5384, 12)) in
  let s7 = g_chk_sfin(tls13_sm_recv_server_finished(g_build_valid_sfin(s6), 5424, 36, 5472)) in
  let s8 = g_chk_close(tls13_sm_close(s7)) in
  let s9 = g_w8(g_w8(s8, 5600, 71, 69, 84, 32, 47, 32, 72, 84), 5608, 84, 80, 47, 49, 46, 49, 13, 10) in
  g_chk_app_ok(g_chk_app_open(tls13_record_seal(s9, 8952, 8984, 0, 23, 5600, 16, 0, 5640, 4992)));

fn g_chk_cr(s:ints) -> ints =
  g_rec_pair(s, 12, 10245,
    (ints_get(s, 10248, 0) == 4 && ints_get(s, 8605, 0) == 1 && ints_get(s, 8600, 0) == 7 && ints_get(s, 8604, 0) == 2) ? 1 : 0);

fn g_test_happy_with_cr(s:ints) -> ints =
  let s0 = tls13_sm_recv_encrypted_extensions(tls13_sm_recv_server_hello(tls13_sm_send_client_hello(tls13_sm_init(s), 5008, 4800, 4864, 5040), 5160, 90, 4800), 5264, 6) in
  let s1 = g_save_st(tls13_sm_recv_cert_or_cr(s0, 5304, 8), 10248) in
  let s2 = tls13_sm_recv_cert_verify(tls13_sm_recv_certificate(s1, 5344, 12), 5384, 12) in
  g_chk_cr(tls13_sm_recv_server_finished(g_build_valid_sfin(s2), 5424, 36, 5472));

fn g_neg_a(s:ints) -> ints =
  // #13: Out-of-order EE in WAIT_SH -> err=1
  let s0 = g_chk_sm_err(tls13_sm_recv_encrypted_extensions(tls13_sm_send_client_hello(tls13_sm_init(s), 5008, 4800, 4864, 5040), 5264, 6), 13, 1) in
  // #14: Out-of-order Finished in WAIT_CV -> err=2
  let s1 = tls13_sm_recv_cert_or_cr(tls13_sm_recv_encrypted_extensions(tls13_sm_recv_server_hello(tls13_sm_send_client_hello(tls13_sm_init(s0), 5008, 4800, 4864, 5040), 5160, 90, 4800), 5264, 6), 5344, 12) in
  let s2 = g_chk_sm_err(tls13_sm_recv_cert_verify(s1, 5424, 36), 14, 2) in
  // #15: Downgrade sentinel DOWNGRD\x01 -> err=4
  let s3 = g_w8(g_build_sh_exact(tls13_sm_send_client_hello(tls13_sm_init(s2), 5008, 4800, 4864, 5040), 4928, 4867, 29), 5166 + 24, 68, 79, 87, 78, 71, 82, 68, 1) in
  let s4 = g_chk_sm_err(tls13_sm_recv_server_hello(s3, 5160, 90, 4800), 15, 4) in
  // #16: Downgrade sentinel DOWNGRD\x00 -> err=4
  let s5 = g_w8(g_build_sh_exact(tls13_sm_send_client_hello(tls13_sm_init(s4), 5008, 4800, 4864, 5040), 4928, 4867, 29), 5166 + 24, 68, 79, 87, 78, 71, 82, 68, 0) in
  g_chk_sm_err(tls13_sm_recv_server_hello(s5, 5160, 90, 4800), 16, 4);

fn g_flip_byte(s:ints, off:int) -> ints =
  g_w(s, off, g_u(s, off) ^ 1);

fn g_neg_b(s:ints) -> ints =
  // #17: Wrong cipher suite (0x1301) -> err=4
  let s0 = g_chk_sm_err(tls13_sm_recv_server_hello(g_build_sh_exact(tls13_sm_send_client_hello(tls13_sm_init(s), 5008, 4800, 4864, 5040), 4928, 4865, 29), 5160, 90, 4800), 17, 4) in
  // #18: Wrong key_share group (0x0017) -> err=5
  let s1 = g_chk_sm_err(tls13_sm_recv_server_hello(g_build_sh_exact(tls13_sm_send_client_hello(tls13_sm_init(s0), 5008, 4800, 4864, 5040), 4928, 4867, 23), 5160, 90, 4800), 18, 5) in
  // #19: Low-order peer key_share (u=0^32) -> err=5
  let s2 = g_chk_sm_err(tls13_sm_recv_server_hello(g_build_sh_exact(g_zero(tls13_sm_send_client_hello(tls13_sm_init(s1), 5008, 4800, 4864, 5040), 4832, 32), 4832, 4867, 29), 5160, 90, 4800), 19, 5) in
  // #20: Bad Finished verify_data (1-bit flip) -> err=6
  let s3 = tls13_sm_recv_cert_verify(tls13_sm_recv_cert_or_cr(tls13_sm_recv_encrypted_extensions(tls13_sm_recv_server_hello(tls13_sm_send_client_hello(tls13_sm_init(g_build_sh_exact(s2, 4928, 4867, 29)), 5008, 4800, 4864, 5040), 5160, 90, 4800), 5264, 6), 5344, 12), 5384, 12) in
  g_chk_sm_err(tls13_sm_recv_server_finished(g_flip_byte(g_build_valid_sfin(s3), 5428), 5424, 36, 5472), 20, 6);

fn g_finalize(s:ints) -> ints =
  let ok = (ints_get(s, 10241, 0) == 20 && ints_get(s, 10242, 0) == 20 && ints_get(s, 10243, 0) == 0) ? 1 : 0 in
  ints_set(s, 10240, ok);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    10240, 0), 10241, 0), 10242, 0), 10243, 0),
    10244, 1), 10245, 1), 10246, 1), 10247, 1) in
  g_finalize(g_neg_b(g_neg_a(g_test_happy_with_cr(g_test_happy_no_cr(g_test_x25519(s0))))));
