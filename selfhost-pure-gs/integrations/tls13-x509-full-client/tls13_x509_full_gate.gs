// Unified Pure-GS Zero-Libc TLS 1.3 1-RTT + X.509 v3 Full-Chain Client Gate
// Subsystem: selfhost-pure-gs/integrations/tls13-x509-full-client/
//
// Combines (read-only reuse):
//   - x509_der_verifier_gate (432c3112): RFC 5280 DER/ASN.1 cert & 3-chain verifier
//   - tls13_x25519_1rtt_gate (1cf96682): RFC 7748 X25519 + RFC 8446 1-RTT SM + AEAD
//   - effect_seccomp_plan.gs (7ec15ad):  EF_NET_TCP | EF_TIME (72) seccomp-BPF contract
//
// Compiler flags:
//   gs_driver_p3.elf --det-compile \
//     tls13_x509_full_gate.gs tls13_x509_full_gate.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 12288,0,0 --bool-mask 0 --region-result
//
// Strict single-use linear `ints` discipline: every `let` binding of `s:ints`
// is used exactly once; multi-field checks live inside helper functions taking `s:ints`.

import std/binary
import std/sha256
import std/hmac
import std/hkdf
import std/chacha20
import std/poly1305
import "../tls13-pure-gs/tls13_kdf.gs"
import "../tls13-pure-gs/tls13_record.gs"
import "../tls13-pure-gs/tls13_handshake.gs"
import "../tls13-pure-gs/x25519-1rtt/tls13_x25519.gs"
import "../tls13-pure-gs/x25519-1rtt/tls13_1rtt_sm.gs"
import "../../gates/effect-seccomp/effect_seccomp_plan.gs"
import "./x509_der_verifier_lib.gs"

// --- Helpers (strict single-use linear ints) ---
fn f_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn f_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn f_i(s:ints, o:int) -> int = ints_get(s, o, 0);
fn f_si(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn f_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  f_w(f_w(f_w(f_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn f_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  f_w4(f_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn f_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  f_w(s, dst + i, f_u(s, src + i));
fn f_copy(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(f_copy_step, n, s, src, dst);

fn f_zero_step(s:ints, i:int, dst:int) -> ints = f_w(s, dst + i, 0);
fn f_zero(s:ints, dst:int, n:int) -> ints =
  iterate(f_zero_step, n, s, dst);

fn f_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (f_u(s, a + i) ^ f_u(s, b + i));
fn f_eq_n(s:ints, a:int, b:int, n:int) -> int =
  iterate(f_eq_step, n, 0, s, a, b) == 0 ? 1 : 0;

fn f_rec(s:ints, id:int, pass:int) -> ints =
  f_si(s, 10300 + id, pass == 1 ? 1 : 0);

fn f_flip_byte(s:ints, off:int) -> ints =
  f_w(s, off, f_u(s, off) ^ 1);

// --- RFC 7748 §6.1 keys & TLS 1.3 message builders ---
fn f_load_alice_bob(s:ints) -> ints =
  let s0 = f_w8(s, 4800, 119, 7, 109, 10, 115, 24, 165, 125) in
  let s1 = f_w8(s0, 4808, 60, 22, 193, 114, 81, 178, 102, 69) in
  let s2 = f_w8(s1, 4816, 223, 76, 47, 135, 235, 192, 153, 42) in
  let s3 = f_w8(s2, 4824, 177, 119, 251, 165, 29, 185, 44, 42) in
  let s4 = f_w8(s3, 4832, 93, 171, 8, 126, 98, 74, 138, 75) in
  let s5 = f_w8(s4, 4840, 121, 225, 127, 139, 131, 128, 14, 230) in
  let s6 = f_w8(s5, 4848, 111, 59, 177, 41, 38, 24, 182, 253) in
  f_w8(s6, 4856, 28, 47, 139, 39, 255, 136, 224, 235);

fn f_build_sh_exact(s:ints, pub_off:int, cipher:int, grp:int) -> ints =
  let s0 = f_w4(s, 5160, 2, 0, 0, 86) in
  let s1 = f_w4(s0, 5164, 3, 3, 0, 0) in
  let s2 = f_zero(s1, 5166, 32) in
  let s3 = f_w(s2, 5198, 0) in
  let s4 = f_w4(s3, 5199, (cipher >> 8) & 255, cipher & 255, 0, 0) in
  let s5 = f_w4(s4, 5202, 0, 46, 0, 43) in
  let s6 = f_w4(s5, 5206, 0, 2, 3, 4) in
  let s7 = f_w4(s6, 5210, 0, 51, 0, 36) in
  let s8 = f_w4(s7, 5214, (grp >> 8) & 255, grp & 255, 0, 32) in
  f_copy(s8, pub_off, 5218, 32);

fn f_build_hs_msgs(s:ints) -> ints =
  let s0 = f_w4(s, 5264, 8, 0, 0, 2) in
  let s1 = f_w4(s0, 5268, 0, 0, 0, 0) in
  let s2 = f_w8(s1, 5304, 13, 0, 0, 4, 0, 0, 0, 0) in
  let s3 = f_w8(s2, 5344, 11, 0, 0, 8, 0, 0, 0, 0) in
  let s4 = f_w4(s3, 5352, 0, 0, 0, 0) in
  let s5 = f_w8(s4, 5384, 15, 0, 0, 8, 4, 3, 0, 4) in
  f_w4(s5, 5392, 1, 2, 3, 4);

fn f_build_valid_sfin(s:ints) -> ints =
  let s0 = sm_tx_hash(s) in
  let s1 = tls13_finished_key(s0, 8768, 9104) in
  let s2 = tls13_finished_verify_data(s1, 9104, 9072, 9136) in
  f_copy(f_w4(s2, 5424, 20, 0, 0, 32), 9136, 5428, 32);

// --- Single-use check helpers (s is a function param, never re-evaluated) ---
fn f_chk_x_ok_gate(s:ints, ve:int, vok:int) -> ints =
  let sv = f_si(f_si(s, 10290, ve), 10291, vok) in
  (ve == 0 && vok == 1) ? sv : sm_fail(sv, 7);

fn f_save_x_and_gate(s:ints) -> ints =
  f_chk_x_ok_gate(s, x_i(s, 16), x_i(s, 75));

fn f_after_x509_continue(s:ints) -> ints =
  (f_i(s, 10291) == 1 && f_i(s, 10290) == 0 && f_i(s, 8600) == 5) ?
    tls13_sm_recv_server_finished(f_build_valid_sfin(tls13_sm_recv_cert_verify(s, 5384, 12)), 5424, 36, 5472) :
    s;

fn f_build_chain_and_verify(s:ints, now_ymd:int, now_hms:int, san_mode:int, bc_inter:int, tamper_leaf:int, max_depth:int) -> ints =
  let s0 = x_si(x_si(x_si(x_si(s, 52, now_ymd), 53, now_hms), 54, 4096), 55, 15) in
  let bl = x_build_cert(s0, 1024, 73, 76, 0, 128, 1, san_mode) in
  let ll = x_i(bl, 80) in
  let bi = x_build_cert(bl, 2048, 82, 73, bc_inter, 6, 0, 0) in
  let li = x_i(bi, 80) in
  let br = x_build_cert(bi, 3072, 82, 82, 3, 6, 0, 0) in
  let lr = x_i(br, 80) in
  let bs = x_si(x_si(x_si(br, 82, ll), 83, li), 84, lr) in
  let bt = tamper_leaf == 1 ? f_w(bs, 1024, 0) : bs in
  f_save_x_and_gate(x_verify_3chain(bt, ll, li, lr, max_depth));

fn f_hs_with_x509(s:ints, now_ymd:int, now_hms:int, san_mode:int, bc_inter:int, tamper_leaf:int, max_depth:int) -> ints =
  let s0 = tls13_sm_send_client_hello(tls13_sm_init(s), 5008, 4800, 4864, 5040) in
  let s1 = tls13_sm_recv_server_hello(s0, 5160, 90, 4800) in
  let s2 = tls13_sm_recv_encrypted_extensions(s1, 5264, 6) in
  let s3 = tls13_sm_recv_cert_or_cr(s2, 5344, 12) in
  f_after_x509_continue(f_build_chain_and_verify(s3, now_ymd, now_hms, san_mode, bc_inter, tamper_leaf, max_depth));

// Fast X.509 fail-closed check reusing the already-initialized WAIT_CERT state
// (still executes full f_build_chain_and_verify -> sm_fail(7) -> blocks CV/CONNECTED!)
fn f_hs_x509_fail_path(s:ints, now_ymd:int, now_hms:int, san_mode:int, bc_inter:int, tamper_leaf:int, max_depth:int) -> ints =
  let s0 = f_si(s, 8600, 5) in
  let s1 = f_si(s0, 8601, 1) in
  let s2 = f_si(s1, 8602, 0) in
  f_after_x509_continue(f_build_chain_and_verify(s2, now_ymd, now_hms, san_mode, bc_inter, tamper_leaf, max_depth));

fn f_chk_pos_pair(s:ints, id_x:int, id_tls:int) -> ints =
  let sx = (f_i(s, 10290) == 0 && f_i(s, 10291) == 1) ? 1 : 0 in
  let st = (f_i(s, 8600) == 7 && f_i(s, 8601) == 1 && f_i(s, 8604) == 2) ? 1 : 0 in
  f_rec(f_rec(s, id_x, sx), id_tls, st);

fn f_chk_close(s:ints, id:int) -> ints =
  f_rec(s, id, f_i(s, 8600) == 8 ? 1 : 0);

fn f_chk_x509_fail(s:ints, id:int, want_xerr:int) -> ints =
  let p = (f_i(s, 10290) == want_xerr && f_i(s, 8600) == 8 && f_i(s, 8601) == 0 && f_i(s, 8602) == 7) ? 1 : 0 in
  f_rec(s, id, p);

fn f_chk_sm_err(s:ints, id:int, want_err:int) -> ints =
  f_rec(s, id, (f_i(s, 8600) == 8 && f_i(s, 8602) == want_err) ? 1 : 0);

fn f_app_open_call(s:ints) -> ints =
  tls13_record_open(s, 8952, 8984, 0, 5640, f_i(s, 4994), 5712, 4992);

fn f_app_check_ok(s:ints, id:int) -> ints =
  let p = (f_i(s, 10292) == 1 && f_i(s, 4992) == 1 && f_i(s, 4994) == 16 && f_i(s, 4995) == 23 && f_eq_n(s, 5600, 5712, 16) == 1) ? 1 : 0 in
  f_rec(s, id, p);

fn f_app_save_can_send(s:ints) -> ints =
  f_si(s, 10292, (f_i(s, 8600) == 7 && f_i(s, 8601) == 1 && f_i(s, 8604) == 2) ? 1 : 0);

fn f_app_roundtrip_check(s:ints, id:int) -> ints =
  let s0 = f_app_save_can_send(s) in
  let s1 = f_w8(f_w8(s0, 5600, 71, 69, 84, 32, 47, 32, 72, 84), 5608, 84, 80, 47, 49, 46, 49, 13, 10) in
  f_app_check_ok(f_app_open_call(tls13_record_seal(s1, 8952, 8984, 0, 23, 5600, 16, 0, 5640, 4992)), id);

fn f_app_bad_tag_open(s:ints) -> ints =
  let rlen = f_i(s, 4994) in
  tls13_record_open(f_flip_byte(s, 5640 + rlen - 1), 8952, 8984, 0, 5640, rlen, 5712, 4992);

fn f_app_bad_tag_check(s:ints, id:int) -> ints =
  f_rec(s, id, f_i(s, 4992) == 0 ? 1 : 0);

// --- Group 1: Effect / Seccomp-BPF contract (checks 1..6) ---
fn f_tests_seccomp(s:ints) -> ints =
  let r1 = effect_seccomp_plan(72, 41, 1) in
  let r2 = effect_seccomp_plan(72, 228, 0) in
  let r3 = effect_seccomp_plan(72, 59, 0) in
  let r4 = effect_seccomp_plan(72, 257, 131072) in
  let r5 = effect_seccomp_plan(72, 41, 2) in
  let r6 = effect_seccomp_plan(512, 60, 0) in
  let s1 = f_rec(s, 1, r1 == 77 ? 1 : 0) in
  let s2 = f_rec(s1, 2, r2 == 77 ? 1 : 0) in
  let s3 = f_rec(s2, 3, r3 == -101 ? 1 : 0) in
  let s4 = f_rec(s3, 4, r4 == -101 ? 1 : 0) in
  let s5 = f_rec(s4, 5, r5 == -105 ? 1 : 0) in
  let s6 = f_rec(s5, 6, r6 == -103 ? 1 : 0) in
  f_si(f_si(s6, 10248, 72), 10251, r1);

// --- Group 2: Positive full-chain X.509 + TLS 1.3 1-RTT (checks 7..13) ---
fn f_tests_pos(s:ints) -> ints =
  let s0 = tls13_x25519_base(f_build_hs_msgs(f_load_alice_bob(f_zero(s, 5008, 32))), 4832, 4928, 4992) in
  let s1 = f_build_sh_exact(s0, 4928, 4867, 29) in
  // Exact SAN: api.example.com (full TLS 1.3 1-RTT + X.509 chain)
  let s2 = f_chk_pos_pair(f_hs_with_x509(x_write_str_api(s1, 4096), 20261225, 120000, 1, 2, 0, 4), 7, 8) in
  let s3 = f_app_roundtrip_check(s2, 9) in
  // Wildcard SAN: *.example.com matching api.example.com (full TLS 1.3 1-RTT + X.509 chain)
  let s4 = f_chk_pos_pair(f_hs_with_x509(s3, 20261225, 120000, 2, 2, 0, 4), 10, 11) in
  let s5 = f_app_roundtrip_check(s4, 12) in
  f_chk_close(tls13_sm_close(s5), 13);

// --- Group 3: Negative fail-closed X.509 inside TLS 1.3 handshake (checks 14..20) ---
fn f_tests_neg_x509(s:ints) -> ints =
  // 14: Expired cert (20290101 12:00:00) -> x_err=8, sm aborted err=7
  let s1 = f_chk_x509_fail(f_hs_x509_fail_path(x_write_str_api(s, 4096), 20290101, 120000, 1, 2, 0, 4), 14, 8) in
  // 15: Not-yet-valid cert (20241231 23:59:59) -> x_err=9, sm aborted err=7
  let s2 = f_chk_x509_fail(f_hs_x509_fail_path(s1, 20241231, 235959, 1, 2, 0, 4), 15, 9) in
  // 16: SAN mismatch (sub.api.example.com vs *.example.com) -> x_err=15, sm aborted err=7
  let s3 = f_chk_x509_fail(f_hs_x509_fail_path(x_write_str_sub(s2, 4096), 20261225, 120000, 2, 2, 0, 4), 16, 15) in
  // 17: Non-CA intermediate (bc_mode=0) -> x_err=11, sm aborted err=7
  let s4 = f_chk_x509_fail(f_hs_x509_fail_path(x_write_str_api(s3, 4096), 20261225, 120000, 1, 0, 0, 4), 17, 11) in
  // 18: Non-canonical DER BOOLEAN in intermediate (bc_mode=4) -> x_err=10, sm aborted err=7
  let s5 = f_chk_x509_fail(f_hs_x509_fail_path(s4, 20261225, 120000, 1, 4, 0, 4), 18, 10) in
  // 19: Tampered leaf cert byte (s[1024] = 0) -> x_err=4, sm aborted err=7
  let s6 = f_chk_x509_fail(f_hs_x509_fail_path(s5, 20261225, 120000, 1, 2, 1, 4), 19, 4) in
  // 20: Chain depth limit exceeded (max_depth=2) -> x_err=17, sm aborted err=7
  f_chk_x509_fail(f_hs_x509_fail_path(s6, 20261225, 120000, 1, 2, 0, 2), 20, 17);

// --- Group 4: Negative fail-closed TLS 1.3 handshake & AEAD (checks 21..24) ---
fn f_tests_neg_tls(s:ints) -> ints =
  // 21: Downgrade sentinel DOWNGRD\x01 -> state=8, err=4
  let s0 = f_w8(f_build_sh_exact(tls13_sm_send_client_hello(tls13_sm_init(s), 5008, 4800, 4864, 5040), 4928, 4867, 29), 5166 + 24, 68, 79, 87, 78, 71, 82, 68, 1) in
  let s1 = f_chk_sm_err(tls13_sm_recv_server_hello(s0, 5160, 90, 4800), 21, 4) in
  // 22: Wrong cipher suite 0x1301 -> state=8, err=4
  let s2 = f_chk_sm_err(tls13_sm_recv_server_hello(f_build_sh_exact(tls13_sm_send_client_hello(tls13_sm_init(s1), 5008, 4800, 4864, 5040), 4928, 4865, 29), 5160, 90, 4800), 22, 4) in
  // 23: Bad Server Finished verify_data (1-bit flip) -> state=8, err=6
  let s3 = tls13_sm_recv_cert_verify(tls13_sm_recv_cert_or_cr(tls13_sm_recv_encrypted_extensions(tls13_sm_recv_server_hello(tls13_sm_send_client_hello(tls13_sm_init(f_build_sh_exact(s2, 4928, 4867, 29)), 5008, 4800, 4864, 5040), 5160, 90, 4800), 5264, 6), 5344, 12), 5384, 12) in
  let s4 = f_chk_sm_err(tls13_sm_recv_server_finished(f_flip_byte(f_build_valid_sfin(s3), 5428), 5424, 36, 5472), 23, 6) in
  // 24: Bad AEAD tag (1-bit flip on sealed record) -> tls13_record_open ok=0
  let s5 = f_w8(f_w8(s4, 5600, 71, 69, 84, 32, 47, 32, 72, 84), 5608, 84, 80, 47, 49, 46, 49, 13, 10) in
  f_app_bad_tag_check(f_app_bad_tag_open(tls13_record_seal(s5, 8952, 8984, 0, 23, 5600, 16, 0, 5640, 4992)), 24);

// --- Finalize summary (pure int iterate accumulators) ---
fn f_sum_step(acc:int, i:int, s:ints) -> int =
  acc + (f_i(s, 10301 + i) == 1 ? 1 : 0);

fn f_cat_step(acc:int, i:int, s:ints, base:int) -> int =
  acc & (f_i(s, base + i) == 1 ? 1 : 0);

fn f_ff_step(acc:int, i:int, s:ints) -> int =
  (acc == 0 && f_i(s, 10301 + i) != 1) ? (i + 1) : acc;

fn f_finalize(s:ints) -> ints =
  let passed = iterate(f_sum_step, 24, 0, s) in
  let ff = iterate(f_ff_step, 24, 0, s) in
  let c1 = iterate(f_cat_step, 6, 1, s, 10301) in
  let c2 = iterate(f_cat_step, 7, 1, s, 10307) in
  let c3 = iterate(f_cat_step, 7, 1, s, 10314) in
  let c4 = iterate(f_cat_step, 4, 1, s, 10321) in
  let ok = (passed == 24 && ff == 0) ? 1 : 0 in
  f_si(f_si(f_si(f_si(f_si(f_si(f_si(f_si(f_si(f_si(s,
    10240, ok), 10241, passed), 10242, 24), 10243, ff),
    10244, c1), 10245, c2), 10246, c3), 10247, c4),
    10248, 72), 10251, 77);

fn main(s:ints) -> ints =
  let s0 = f_si(f_si(f_si(f_si(s, 10249, 1415071033), 10250, 1), 10240, 0), 10243, 0) in
  f_finalize(f_tests_neg_tls(f_tests_neg_x509(f_tests_pos(f_tests_seccomp(s0)))));
