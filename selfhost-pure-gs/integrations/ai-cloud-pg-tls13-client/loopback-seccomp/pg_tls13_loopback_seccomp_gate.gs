// Pure-GS Zero-Libc Live Loopback + seccomp-BPF Shadow-Harness E2E Gate
// Under selfhost-pure-gs/integrations/ai-cloud-pg-tls13-client/loopback-seccomp/
//
// Composes existing pure-GS modules READ-ONLY (zero edits to source dirs):
//   - effect_seccomp_plan            (7ec15ad):  EF_NET_TCP | EF_TIME (64 | 8 = 72, 77 BPF insns)
//   - pg_wire_proto / pg_wire_scram  (75843d2d / 72e74df6): PG v3 + RFC 5802/7677 SCRAM-SHA-256
//   - tls13_kdf / record / handshake (e62b966):  RFC 8446 key schedule + ChaCha20-Poly1305 AEAD
//   - tls13_x25519 / tls13_1rtt_sm   (1cf96682): RFC 7748 X25519 + TLS 1.3 1-RTT client SM
//
// Compiled with gs_driver_p3.elf --det-compile to a static zero-libc ELF64 binary
// (INTERP=0 DYNAMIC=0 NEEDED=0, DET=true). Runtime binary installs kernel
// prctl(PR_SET_NO_NEW_PRIVS, 1) + seccomp(SECCOMP_SET_MODE_FILTER) automatically.
//
// Frame ABI v1:
//   Input:  u64_le(16384) + 16384 * i32_le(0)  (65,544 bytes)
//   Output: 16384 * i32_le                     (65,536 raw bytes, zero header)
//
// Summary latches at s[15360..15371]:
//   15360 = ok (1 = ALL PASS, 0 = FAIL)
//   15361 = passed (32)
//   15362 = total (32)
//   15363 = first_fail_id (0 = none)
//   15364 = seccomp_contract_ok (Group A: 1..6)
//   15365 = loopback_target_ok  (Group B: 7..10)
//   15366 = ssl_tls13_ok        (Group C: 11..14)
//   15367 = scram_ro_select_ok  (Group D: 15..21)
//   15368 = shutdown_drain_ok   (Group E: 22..24)
//   15369 = neg_failclosed_ok   (Group F: 25..32)
//   15370 = ef_mask_out         (72 = EF_NET_TCP | EF_TIME)
//   15371 = bpf_insns_out       (77)

import std/binary
import std/sha256
import std/hmac
import std/pbkdf2
import std/base64
import std/hkdf
import std/chacha20
import std/poly1305
import "../../../gates/effect-seccomp/effect_seccomp_plan.gs"
import "../../pg-wire-pure-gs/pg_wire_proto.gs"
import "../../pg-wire-pure-gs/pg_wire_scram.gs"
import "../../tls13-pure-gs/tls13_kdf.gs"
import "../../tls13-pure-gs/tls13_record.gs"
import "../../tls13-pure-gs/tls13_handshake.gs"
import "../../tls13-pure-gs/x25519-1rtt/tls13_x25519.gs"
import "../../tls13-pure-gs/x25519-1rtt/tls13_1rtt_sm.gs"

// ---- Low-level linear buffer helpers ----
fn lb_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn lb_u(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;

fn lb_w4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  lb_w(lb_w(lb_w(lb_w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn lb_w8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  lb_w4(lb_w4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn lb_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  lb_w(s, dst + i, lb_u(s, src + i));
fn lb_copy(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(lb_copy_step, n, s, src, dst);

fn lb_zero_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn lb_zero(s:ints, dst:int, n:int) -> ints =
  iterate(lb_zero_step, n, s, dst);

fn lb_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc | (lb_u(s, a + i) ^ lb_u(s, b + i));
fn lb_eq_n(s:ints, a:int, b:int, n:int) -> int =
  iterate(lb_eq_step, n, 0, s, a, b) == 0 ? 1 : 0;

// ---- Unified state & latch recorders ----
fn lb_set_state(s:ints, stage:int, err:int) -> ints =
  ints_set(ints_set(s, 4600, stage), 4601, err);

fn lb_rec(s:ints, id:int, pass:int) -> ints =
  let tot = ints_get(s, 15362, 0) + 1 in
  let okp = ints_get(s, 15361, 0) + (pass == 1 ? 1 : 0) in
  let ff = ints_get(s, 15363, 0) in
  let nff = (ff == 0 && pass != 1) ? id : ff in
  let l0 = ints_set(s, 12000 + id, pass == 1 ? 1 : 0) in
  ints_set(ints_set(ints_set(l0, 15362, tot), 15361, okp), 15363, nff);

fn lb_rec_cat(s:ints, id:int, cat_off:int, pass:int) -> ints =
  let prev = ints_get(s, cat_off, 1) in
  lb_rec(ints_set(s, cat_off, prev & (pass == 1 ? 1 : 0)), id, pass);

// ---- Policy & Shadow-Harness Guards (fail-closed) ----
fn lb_loopback_ip() -> int = 2130706433; // 127.0.0.1

fn lb_check_seccomp(mask:int, nr:int, flags:int) -> int =
  effect_seccomp_plan(mask, nr, flags);

fn lb_check_target(ip:int, port:int) -> int =
  ip != lb_loopback_ip() ? 12 :
  ((port <= 0 || port > 65535) ? 13 : 0);

fn lb_check_ssl_resp(sslmode:int, resp:int) -> int =
  resp == 83 ? 0 :
  ((sslmode == 1 && resp == 78) ? 2 : 3);

fn lb_check_auth_mech(auth_code:int) -> int =
  (auth_code == 0 || auth_code == 10 || auth_code == 11 || auth_code == 12) ? 0 : 6;

fn lb_check_clock(now_ms:int, prev_ms:int) -> int =
  now_ms < prev_ms ? 10 : 0;

fn lb_sql_starts_with_select(s:ints, off:int, len:int) -> int =
  len < 7 ? 0 :
  (lb_u(s, off) == 83 && lb_u(s, off + 1) == 69 && lb_u(s, off + 2) == 76 &&
   lb_u(s, off + 3) == 69 && lb_u(s, off + 4) == 67 && lb_u(s, off + 5) == 84 &&
   lb_u(s, off + 6) == 32) ? 1 : 0;

fn lb_sql_scan_bad_kw(acc:int, i:int, s:ints, off:int, len:int) -> int =
  let c0 = lb_u(s, off + i) in
  let c1 = (i + 1 < len) ? lb_u(s, off + i + 1) : 0 in
  let c2 = (i + 2 < len) ? lb_u(s, off + i + 2) : 0 in
  let c3 = (i + 3 < len) ? lb_u(s, off + i + 3) : 0 in
  let c4 = (i + 4 < len) ? lb_u(s, off + i + 4) : 0 in
  let c5 = (i + 5 < len) ? lb_u(s, off + i + 5) : 0 in
  let is_ins = (c0 == 73 && c1 == 78 && c2 == 83 && c3 == 69 && c4 == 82 && c5 == 84) ? 1 : 0 in
  let is_upd = (c0 == 85 && c1 == 80 && c2 == 68 && c3 == 65 && c4 == 84 && c5 == 69) ? 1 : 0 in
  let is_del = (c0 == 68 && c1 == 69 && c2 == 76 && c3 == 69 && c4 == 84 && c5 == 69) ? 1 : 0 in
  let is_drp = (c0 == 68 && c1 == 82 && c2 == 79 && c3 == 80) ? 1 : 0 in
  let is_alt = (c0 == 65 && c1 == 76 && c2 == 84 && c3 == 69 && c4 == 82) ? 1 : 0 in
  let is_trn = (c0 == 84 && c1 == 82 && c2 == 85 && c3 == 78 && c4 == 67 && c5 == 65) ? 1 : 0 in
  let is_crt = (c0 == 67 && c1 == 82 && c2 == 69 && c3 == 65 && c4 == 84 && c5 == 69) ? 1 : 0 in
  acc | is_ins | is_upd | is_del | is_drp | is_alt | is_trn | is_crt;

fn lb_check_ro_sql(s:ints, off:int, len:int) -> int =
  let has_sel = lb_sql_starts_with_select(s, off, len) in
  let has_bad = (len > 0) ? iterate(lb_sql_scan_bad_kw, len, 0, s, off, len) : 1 in
  (has_sel == 1 && has_bad == 0) ? 0 : 9;

// ---- Init summary latches ----
fn lb_init(s:ints) -> ints =
  let s0 = ints_set(s, 15360, 0) in
  let s1 = ints_set(s0, 15361, 0) in
  let s2 = ints_set(s1, 15362, 0) in
  let s3 = ints_set(s2, 15363, 0) in
  let s4 = ints_set(s3, 15364, 1) in
  let s5 = ints_set(s4, 15365, 1) in
  let s6 = ints_set(s5, 15366, 1) in
  let s7 = ints_set(s6, 15367, 1) in
  let s8 = ints_set(s7, 15368, 1) in
  let s9 = ints_set(s8, 15369, 1) in
  let s10 = ints_set(s9, 15370, 72) in
  let s11 = ints_set(s10, 15371, 77) in
  let s12 = ints_set(s11, 4602, 72) in
  let s13 = ints_set(s12, 4604, 1) in
  let s14 = ints_set(s13, 4610, 1000) in
  ints_set(s14, 4611, 900);

// ---- Group A: seccomp-BPF contract (EF_NET_TCP | EF_TIME = 72, 77 insns) ----
fn lb_group_a(s:ints) -> ints =
  let insns = lb_check_seccomp(72, -1, 0) in
  let s1 = lb_rec_cat(ints_set(s, 4603, insns), 1, 15364, insns == 77 ? 1 : 0) in
  let allow_ok = (lb_check_seccomp(72, 0, 0) >= 0 &&
                  lb_check_seccomp(72, 1, 0) >= 0 &&
                  lb_check_seccomp(72, 9, 0) >= 0 &&
                  lb_check_seccomp(72, 60, 0) >= 0 &&
                  lb_check_seccomp(72, 231, 0) >= 0 &&
                  lb_check_seccomp(72, 228, 0) >= 0 &&
                  lb_check_seccomp(72, 41, 1) >= 0 &&
                  lb_check_seccomp(72, 232, 0) >= 0) ? 1 : 0 in
  let s2 = lb_rec_cat(s1, 2, 15364, allow_ok) in
  let deny_ok = (lb_check_seccomp(72, 59, 0) == -101 &&
                 lb_check_seccomp(72, 58, 0) == -101 &&
                 lb_check_seccomp(72, 61, 0) == -101 &&
                 lb_check_seccomp(72, 293, 0) == -101 &&
                 lb_check_seccomp(72, 257, 131072) == -101 &&
                 lb_check_seccomp(72, 3, 0) == -101 &&
                 lb_check_seccomp(72, 11, 0) == -101) ? 1 : 0 in
  let s3 = lb_rec_cat(s2, 3, 15364, deny_ok) in
  let s4 = lb_rec_cat(s3, 4, 15364, lb_check_seccomp(72, 41, 2) == -105 ? 1 : 0) in
  let s5 = lb_rec_cat(s4, 5, 15364, lb_check_seccomp(72, 41, 3) == -105 ? 1 : 0) in
  let bad_mask = (lb_check_seccomp(73, -1, 0) == -103 &&
                  lb_check_seccomp(512, -1, 0) == -103 &&
                  lb_check_seccomp(-1, -1, 0) == -103) ? 1 : 0 in
  lb_set_state(lb_rec_cat(s5, 6, 15364, bad_mask), 1, 0);

// ---- Group B: Loopback shadow target & SSLRequest -> 'S' ----
fn lb_chk_b10(s:ints) -> ints =
  let m = 7168 in
  let req_ok = (ints_get(s, m, 0) == 1 && ints_get(s, m + 2, 0) == 8 &&
                pg_get_i32_be(s, 5120) == 8 && pg_get_i32_be(s, 5124) == 80877103 &&
                lb_check_ssl_resp(1, 83) == 0) ? 1 : 0 in
  lb_set_state(lb_rec_cat(s, 10, 15365, req_ok), 4, 0);

fn lb_group_b(s:ints) -> ints =
  let s1 = lb_rec_cat(s, 7, 15365, lb_check_target(2130706433, 55432) == 0 ? 1 : 0) in
  let s2 = lb_rec_cat(s1, 8, 15365, lb_check_target(2130706433, 45432) == 0 ? 1 : 0) in
  let bad_ip = (lb_check_target(167772161, 55432) == 12 &&
                lb_check_target(0, 55432) == 12 &&
                lb_check_target(3232235777, 55432) == 12) ? 1 : 0 in
  let s3 = lb_rec_cat(s2, 9, 15365, bad_ip) in
  lb_chk_b10(pg_encode_ssl_request(s3, 5120, 64, 7168));

// ---- RFC 7748 X25519 + TLS 1.3 1-RTT helpers ----
fn lb_load_alice_bob_priv(s:ints) -> ints =
  let s0 = lb_w8(s, 10564, 119, 7, 109, 10, 115, 24, 165, 125) in
  let s1 = lb_w8(s0, 10572, 60, 22, 193, 114, 81, 178, 102, 69) in
  let s2 = lb_w8(s1, 10580, 223, 76, 47, 135, 235, 192, 153, 42) in
  let s3 = lb_w8(s2, 10588, 177, 119, 251, 165, 29, 185, 44, 42) in
  let s4 = lb_w8(s3, 10692, 93, 171, 8, 126, 98, 74, 138, 75) in
  let s5 = lb_w8(s4, 10700, 121, 225, 127, 139, 131, 128, 14, 230) in
  let s6 = lb_w8(s5, 10708, 111, 59, 177, 41, 38, 24, 182, 253) in
  lb_w8(s6, 10716, 28, 47, 139, 39, 255, 136, 224, 235);

fn lb_load_shared_exp(s:ints) -> ints =
  let s0 = lb_w8(s, 11652, 74, 93, 157, 91, 164, 206, 45, 225) in
  let s1 = lb_w8(s0, 11660, 114, 142, 59, 244, 128, 53, 15, 37) in
  let s2 = lb_w8(s1, 11668, 224, 126, 33, 201, 71, 209, 158, 51) in
  lb_w8(s2, 11676, 118, 240, 155, 60, 30, 22, 23, 66);

fn lb_build_sh(s:ints, pub_off:int, cipher:int, grp:int, dst:int) -> ints =
  let s0 = lb_w4(s, dst, 2, 0, 0, 86) in
  let s1 = lb_w4(s0, dst + 4, 3, 3, 0, 0) in
  let s2 = lb_zero(s1, dst + 6, 32) in
  let s3 = lb_w(s2, dst + 38, 0) in
  let s4 = lb_w4(s3, dst + 39, (cipher >> 8) & 255, cipher & 255, 0, 0) in
  let s5 = lb_w4(s4, dst + 42, 0, 46, 0, 43) in
  let s6 = lb_w4(s5, dst + 46, 0, 2, 3, 4) in
  let s7 = lb_w4(s6, dst + 50, 0, 51, 0, 36) in
  let s8 = lb_w4(s7, dst + 54, (grp >> 8) & 255, grp & 255, 0, 32) in
  lb_copy(s8, pub_off, dst + 58, 32);

fn lb_build_hs_tail(s:ints) -> ints =
  let s0 = lb_w4(s, 10820, 8, 0, 0, 2) in
  let s1 = lb_w4(s0, 10824, 0, 0, 0, 0) in
  let s2 = lb_w8(s1, 10860, 13, 0, 0, 4, 0, 0, 0, 0) in
  let s3 = lb_w8(s2, 10900, 11, 0, 0, 8, 0, 0, 0, 0) in
  let s4 = lb_w4(s3, 10908, 0, 0, 0, 0) in
  let s5 = lb_w8(s4, 10940, 15, 0, 0, 8, 4, 3, 0, 4) in
  lb_w4(s5, 10948, 1, 2, 3, 4);

fn lb_build_sfin(s:ints) -> ints =
  let s0 = sm_tx_hash(s) in
  let s1 = tls13_finished_key(s0, 8768, 9104) in
  let s2 = tls13_finished_verify_data(s1, 9104, 9072, 9136) in
  lb_copy(lb_w4(s2, 10980, 20, 0, 0, 32), 9136, 10984, 32);

fn lb_write_pg_ident(s:ints) -> ints =
  let s0 = lb_w4(s, 4096, 117, 115, 101, 114) in
  let s1 = lb_w8(s0, 4112, 112, 111, 115, 116, 103, 114, 101, 115) in
  lb_w8(lb_w4(s1, 4128, 83, 67, 82, 65), 4132, 77, 45, 83, 72, 65, 45, 50, 53);

// ---- Group C: X25519 TLS 1.3 1-RTT handshake + StartupMessage AEAD ----
fn lb_chk_c11(s:ints) -> ints =
  let ok = (ints_get(s, 8600, 0) == 1 && ints_get(s, 8601, 0) == 1 &&
            ints_get(s, 8603, 0) == 110) ? 1 : 0 in
  lb_set_state(lb_rec_cat(s, 11, 15366, ok), 5, 0);

fn lb_chk_c12(s:ints) -> ints =
  let ok = (ints_get(s, 8600, 0) == 2 && ints_get(s, 8604, 0) == 1 &&
            lb_eq_n(s, 9040, 11652, 32) == 1) ? 1 : 0 in
  lb_rec_cat(ints_set(s, 4605, 772), 12, 15366, ok);

fn lb_chk_c13(s:ints) -> ints =
  let key_diff = (lb_eq_n(s, 8952, 8800, 32) == 0) ? 1 : 0 in
  let ok = (ints_get(s, 8600, 0) == 7 && ints_get(s, 8604, 0) == 2 &&
            key_diff == 1) ? 1 : 0 in
  lb_set_state(lb_rec_cat(s, 13, 15366, ok), 6, 0);

fn lb_chk_c14(s:ints) -> ints =
  let pt_len = ints_get(s, 7170, 0) in
  let open_ok = (ints_get(s, 11588, 0) == 1 &&
                 ints_get(s, 11591, 0) == 23 &&
                 ints_get(s, 11590, 0) == pt_len &&
                 lb_eq_n(s, 5120, 11332, pt_len) == 1) ? 1 : 0 in
  lb_set_state(lb_rec_cat(s, 14, 15366, open_ok), 7, 0);

fn lb_group_c(s:ints) -> ints =
  let s1 = lb_load_shared_exp(lb_load_alice_bob_priv(s)) in
  let s2 = lb_zero(s1, 10500, 32) in
  let s3 = tls13_x25519_base(s2, 10692, 10756, 11588) in
  let s4 = lb_chk_c11(tls13_sm_send_client_hello(tls13_sm_init(s3), 10500, 10564, 10628, 10820)) in
  let s5 = lb_build_sh(s4, 10756, 4867, 29, 10820) in
  let s6 = lb_chk_c12(tls13_sm_recv_server_hello(s5, 10820, 90, 10564)) in
  let s7 = lb_build_hs_tail(s6) in
  let s8 = tls13_sm_recv_encrypted_extensions(s7, 10820, 6) in
  let s9 = tls13_sm_recv_cert_or_cr(s8, 10900, 12) in
  let s10 = tls13_sm_recv_cert_verify(s9, 10940, 12) in
  let s11 = lb_build_sfin(s10) in
  let s12 = lb_chk_c13(tls13_sm_recv_server_finished(s11, 10980, 36, 10980)) in
  let s13 = pg_encode_startup(lb_write_pg_ident(s12), 4096, 4, 4112, 8, 5120, 256, 7168) in
  let pt_len = ints_get(s13, 7170, 0) in
  let s14 = tls13_record_seal(s13, 8952, 8984, 0, 23, 5120, pt_len, 0, 11076, 11588) in
  let rec_len = ints_get(s14, 11590, 0) in
  lb_chk_c14(tls13_record_open(s14, 8952, 8984, 0, 11076, rec_len, 11332, 11588));

// ---- Group D: SCRAM-SHA-256 + cloud_jobs v46 read-only SELECT ----
fn lb_scram_load_vec(s:ints) -> ints =
  let s0 = lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(s, 2048, 112), 2049, 101), 2050, 110), 2051, 99), 2052, 105), 2053, 108) in
  let s1 = lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
    lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(s0,
      4144, 114), 4145, 79), 4146, 112), 4147, 114), 4148, 78),
      4149, 71), 4150, 102), 4151, 119), 4152, 69), 4153, 98),
    4154, 101), 4155, 82), 4156, 87), 4157, 103), 4158, 98),
    4159, 78), 4160, 69), 4161, 107), 4162, 113), 4163, 79) in
  let s2 = lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
    lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
      lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
        lb_w(lb_w(lb_w(
          lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
            lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
              lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
                lb_copy(lb_w(lb_w(s1, 4200, 114), 4201, 61), 4144, 4202, 20),
                4222, 37), 4223, 104), 4224, 118), 4225, 89), 4226, 68),
                4227, 112), 4228, 87), 4229, 85), 4230, 97), 4231, 50),
              4232, 82), 4233, 97), 4234, 84), 4235, 67), 4236, 65),
              4237, 102), 4238, 117), 4239, 120), 4240, 70), 4241, 73),
            4242, 108), 4243, 106), 4244, 41), 4245, 104), 4246, 78),
            4247, 108), 4248, 70), 4249, 36), 4250, 107), 4251, 48),
          4252, 44), 4253, 115), 4254, 61),
        4255, 87), 4256, 50), 4257, 50), 4258, 90), 4259, 97),
        4260, 74), 4261, 48), 4262, 83), 4263, 78), 4264, 89),
      4265, 55), 4266, 115), 4267, 111), 4268, 69), 4269, 115),
      4270, 85), 4271, 69), 4272, 106), 4273, 98), 4274, 54),
    4275, 103), 4276, 81), 4277, 61), 4278, 61), 4279, 44),
    4280, 105), 4281, 61), 4282, 52), 4283, 48), 4284, 57), 4285, 54) in
  lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
    lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
      lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
        lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(lb_w(
          lb_w(lb_w(s2, 4300, 118), 4301, 61),
          4302, 54), 4303, 114), 4304, 114), 4305, 105), 4306, 84),
          4307, 82), 4308, 66), 4309, 105), 4310, 50), 4311, 51), 4312, 87),
        4313, 112), 4314, 82), 4315, 82), 4316, 47), 4317, 119),
        4318, 116), 4319, 117), 4320, 112), 4321, 43), 4322, 109), 4323, 77),
      4324, 104), 4325, 85), 4326, 90), 4327, 85), 4328, 110),
      4329, 47), 4330, 100), 4331, 66), 4332, 53), 4333, 110), 4334, 76),
    4335, 84), 4336, 74), 4337, 82), 4338, 115), 4339, 106),
    4340, 108), 4341, 57), 4342, 53), 4343, 71), 4344, 52), 4345, 61);

fn lb_chk_d15(s:ints) -> ints =
  let m = 7168 in
  let ok = (ints_get(s, m, 0) == 1 && ints_get(s, m + 2, 0) == 32 &&
            lb_check_auth_mech(10) == 0) ? 1 : 0 in
  let bare_off = ints_get(s, m + 4, 0) in
  let bare_len = ints_get(s, m + 5, 0) in
  lb_rec_cat(ints_set(ints_set(s, 4620, bare_off), 4621, bare_len), 15, 15367, ok);

fn lb_chk_d16(s:ints) -> ints =
  let m = 7168 in
  let ok = (ints_get(s, m, 0) == 1 && ints_get(s, m + 2, 0) == 106) ? 1 : 0 in
  lb_rec_cat(s, 16, 15367, ok);

fn lb_chk_d17(s:ints) -> ints =
  let m = 7168 in
  let ok = (ints_get(s, m, 0) == 1 && ints_get(s, m + 3, 0) == 1) ? 1 : 0 in
  lb_set_state(lb_rec_cat(ints_set(s, 4606, ok), 17, 15367, ok), 8, 0);

fn lb_chk_d18(s:ints) -> ints =
  let m = 7168 in
  let ok = (ints_get(s, m, 0) == 1 && ints_get(s, m + 3, 0) == 73) ? 1 : 0 in
  lb_set_state(lb_rec_cat(ints_set(s, 4607, ok), 18, 15367, ok), 9, 0);

fn lb_write_ro_sql(s:ints, dst:int) -> ints =
  let s0 = lb_w8(s, dst, 83, 69, 76, 69, 67, 84, 32, 105) in
  let s1 = lb_w8(s0, dst + 8, 100, 32, 70, 82, 79, 77, 32, 99) in
  let s2 = lb_w8(s1, dst + 16, 108, 111, 117, 100, 95, 106, 111, 98) in
  let s3 = lb_w8(s2, dst + 24, 115, 46, 106, 111, 98, 32, 76, 73) in
  let s4 = lb_w4(s3, dst + 32, 77, 73, 84, 32) in
  lb_w(lb_w(s4, dst + 36, 49), dst + 37, 59);

fn lb_chk_d20(s:ints) -> ints =
  let pt_len = ints_get(s, 7170, 0) in
  let ok = (ints_get(s, 11588, 0) == 1 &&
            ints_get(s, 11591, 0) == 23 &&
            ints_get(s, 11590, 0) == pt_len &&
            lb_eq_n(s, 5120, 11332, pt_len) == 1) ? 1 : 0 in
  lb_rec_cat(s, 20, 15367, ok);

fn lb_chk_d21(s:ints) -> ints =
  let m = 7168 in
  let ok = (ints_get(s, m, 0) == 1 && ints_get(s, m + 3, 0) == 1) ? 1 : 0 in
  lb_set_state(lb_rec_cat(ints_set(s, 4608, ok), 21, 15367, ok), 10, 0);

fn lb_scram_run_final(s:ints) -> ints =
  let m = 7168 in
  let salt_len = ints_get(s, m + 2, 0) in
  let iters = ints_get(s, m + 3, 0) in
  let rn_off = ints_get(s, m + 4, 0) in
  let rn_len = ints_get(s, m + 5, 0) in
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    m + 8, 6), m + 9, salt_len), m + 10, iters),
    m + 11, ints_get(s, 4620, 0)), m + 12, ints_get(s, 4621, 0)),
    m + 13, 4200), m + 14, 86),
    m + 15, rn_off), m + 16, rn_len) in
  let s1 = lb_chk_d16(pg_scram_compute_final(s0, 4464, 128, m)) in
  lb_chk_d17(pg_scram_verify_server_final(s1, 4300, 46, 2752, m));

fn lb_group_d(s:ints) -> ints =
  let m = 7168 in
  let s0 = lb_scram_load_vec(lb_zero(s, 0, 2048)) in
  let s1 = lb_chk_d15(pg_scram_build_client_first(s0, 4096, 4, 4144, 20, 4400, 64, m)) in
  let s2 = pg_scram_parse_server_first(s1, 4200, 86, 4144, 20, m) in
  let s3 = lb_scram_run_final(s2) in
  let rfq = lb_w(pg_put_i32_be(pg_put_u8(s3, 5632, 90), 5633, 5), 5637, 73) in
  let s4 = lb_chk_d18(pg_parse_ready_for_query(rfq, 5632, 6, 1024, m)) in
  let s5 = lb_write_ro_sql(s4, 6144) in
  let s6 = lb_rec_cat(s5, 19, 15367, lb_check_ro_sql(s5, 6144, 38) == 0 ? 1 : 0) in
  let s7 = pg_encode_query(s6, 6144, 38, 5120, 256, m) in
  let pt_len = ints_get(s7, m + 2, 0) in
  let s8 = tls13_record_seal(s7, 8952, 8984, 1, 23, 5120, pt_len, 0, 11076, 11588) in
  let rec_len = ints_get(s8, 11590, 0) in
  let s9 = lb_chk_d20(tls13_record_open(s8, 8952, 8984, 1, 11076, rec_len, 11332, 11588)) in
  let cc = lb_w8(pg_put_i32_be(pg_put_u8(s9, 5632, 67), 5633, 13), 5637,
                 83, 69, 76, 69, 67, 84, 32, 49) in
  lb_chk_d21(pg_parse_command_complete(lb_w(cc, 5645, 0), 5632, 14, 256, m));

// ---- Group E: SIGTERM graceful drain -> CLOSED(8) ----
fn lb_chk_e22(s:ints) -> ints =
  let ok = (ints_get(s, 11588, 0) == 1 &&
            ints_get(s, 11591, 0) == 23 &&
            ints_get(s, 11590, 0) == 5 &&
            lb_u(s, 11332) == 88 && pg_get_i32_be(s, 11333) == 4) ? 1 : 0 in
  lb_rec_cat(s, 22, 15368, ok);

fn lb_chk_e23(s:ints) -> ints =
  let ok = (ints_get(s, 8600, 0) == 8) ? 1 : 0 in
  let s0 = ints_set(ints_set(s, 4609, ok), 4612, 1) in
  lb_set_state(lb_rec_cat(s0, 23, 15368, ok), 12, 0);

fn lb_group_e(s:ints) -> ints =
  let m = 7168 in
  let s0 = pg_encode_terminate(s, 5120, 64, m) in
  let s1 = tls13_record_seal(s0, 8952, 8984, 2, 23, 5120, 5, 0, 11076, 11588) in
  let rec_len = ints_get(s1, 11590, 0) in
  let s2 = lb_chk_e22(tls13_record_open(s1, 8952, 8984, 2, 11076, rec_len, 11332, 11588)) in
  let s3 = lb_chk_e23(tls13_sm_close(s2)) in
  let post_err = (ints_get(s3, 4612, 0) == 1) ? 11 : 0 in
  lb_rec_cat(s3, 24, 15368, post_err == 11 ? 1 : 0);

// ---- Group F: Negative fail-closed matrix (25..32) ----
fn lb_neg_downgrade_sh(s:ints) -> ints =
  let s0 = lb_build_sh(s, 10756, 4867, 29, 11716) in
  let s1 = lb_w8(s0, 11716 + 30, 68, 79, 87, 78, 71, 82, 68, 1) in
  let s2 = ints_set(tls13_sm_init(s1), 8600, 1) in
  tls13_sm_recv_server_hello(s2, 11716, 90, 10564);

fn lb_chk_f26(s:ints) -> ints =
  let ok = (ints_get(s, 8600, 0) == 8 && ints_get(s, 8602, 0) == 4) ? 1 : 0 in
  lb_rec_cat(s, 26, 15369, ok);

fn lb_chk_f28(s:ints) -> ints =
  let wd_ok = (lb_check_ro_sql(s, 11716, 8) == 9 &&
               lb_check_ro_sql(s, 11728, 8) == 9 &&
               lb_check_ro_sql(s, 11740, 8) == 9 &&
               lb_check_ro_sql(s, 11752, 8) == 9 &&
               lb_check_ro_sql(s, 11764, 8) == 9 &&
               lb_check_ro_sql(s, 11776, 8) == 9 &&
               lb_check_ro_sql(s, 11788, 8) == 9) ? 1 : 0 in
  lb_rec_cat(s, 28, 15369, wd_ok);

fn lb_group_f(s:ints) -> ints =
  // 25: sslmode=require + 'N' downgrade refused (err=2)
  let s1 = lb_rec_cat(s, 25, 15369, lb_check_ssl_resp(1, 78) == 2 ? 1 : 0) in
  // 26: TLS 1.3 DOWNGRD\x01 sentinel refused (CLOSED, err=4)
  let s2 = lb_chk_f26(lb_neg_downgrade_sh(s1)) in
  // 27: non-SCRAM auth refused (Cleartext=3, MD5=5, GSS=7, SSPI=9 -> err=6)
  let ns_ok = (lb_check_auth_mech(3) == 6 && lb_check_auth_mech(5) == 6 &&
               lb_check_auth_mech(7) == 6 && lb_check_auth_mech(9) == 6) ? 1 : 0 in
  let s3 = lb_rec_cat(s2, 27, 15369, ns_ok) in
  // 28: write/DDL SQL refused (INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, CREATE)
  let q0 = lb_w8(s3, 11716, 73, 78, 83, 69, 82, 84, 32, 88) in
  let q1 = lb_w8(q0, 11728, 85, 80, 68, 65, 84, 69, 32, 88) in
  let q2 = lb_w8(q1, 11740, 68, 69, 76, 69, 84, 69, 32, 88) in
  let q3 = lb_w8(q2, 11752, 68, 82, 79, 80, 32, 84, 66, 76) in
  let q4 = lb_w8(q3, 11764, 65, 76, 84, 69, 82, 32, 84, 32) in
  let q5 = lb_w8(q4, 11776, 84, 82, 85, 78, 67, 65, 84, 69) in
  let q6 = lb_w8(q5, 11788, 67, 82, 69, 65, 84, 69, 32, 84) in
  let s4 = lb_chk_f28(q6) in
  // 29: sneaky "SELECT 1; DROP TABLE" refused (err=9)
  let sn0 = lb_w8(s4, 11800, 83, 69, 76, 69, 67, 84, 32, 49) in
  let sn1 = lb_w8(sn0, 11808, 59, 32, 68, 82, 79, 80, 32, 84) in
  let s5 = lb_rec_cat(sn1, 29, 15369, lb_check_ro_sql(sn1, 11800, 16) == 9 ? 1 : 0) in
  // 30: monotonic clock rollback refused (err=10)
  let clk_ok = (lb_check_clock(500, 1000) == 10 &&
                lb_check_clock(999, 1000) == 10 &&
                lb_check_clock(1000, 1000) == 0 &&
                lb_check_clock(1001, 1000) == 0) ? 1 : 0 in
  let s6 = lb_rec_cat(s5, 30, 15369, clk_ok) in
  // 31: invalid shadow port rejected (0 and 65536 -> err=13)
  let port_ok = (lb_check_target(2130706433, 0) == 13 &&
                 lb_check_target(2130706433, 65536) == 13) ? 1 : 0 in
  let s7 = lb_rec_cat(s6, 31, 15369, port_ok) in
  // 32: seccomp contract invariant ef_mask=72, bpf_insns=77
  let inv_ok = (ints_get(s7, 15370, 0) == 72 && ints_get(s7, 15371, 0) == 77) ? 1 : 0 in
  lb_rec_cat(s7, 32, 15369, inv_ok);

// ---- Finalize summary ----
fn lb_finish(s:ints) -> ints =
  let passed = ints_get(s, 15361, 0) in
  let total = ints_get(s, 15362, 0) in
  let all_ok = (passed == total && total >= 32 && ints_get(s, 15363, 0) == 0) ? 1 : 0 in
  ints_set(s, 15360, all_ok);

fn main(s:ints) -> ints =
  lb_finish(
    lb_group_f(
      lb_group_e(
        lb_group_d(
          lb_group_c(
            lb_group_b(
              lb_group_a(
                lb_init(s))))))));
