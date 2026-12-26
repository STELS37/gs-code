// Phase 2.5aw/ax/ay/az TLS 1.3 Extension Gate (g48+g49+g50: 60/60 fail-closed checks; combined with tls13_core_p25al_gate.gs = 988/988 PASS).
// Split out because S1/S2/S3 hard memory windows cap single-file inventory:
//   - src/selfhost/source-inventory-builder.gs:841  tr <= 28200, pl <= 131072, oc+pl <= 340000 (340000 = expr stack, 380000 = fn table)
//   - src/selfhost/source-inventory-resolver.gs:150 n <= 28500, pl <= 131072, f <= 1024
//   - src/selfhost/record-projector.gs:785          n <= 28500, f <= 1024
// Pure-GS, zero-libc, deterministic ELF64 (--regions 1 --scalars 0 --geo 128,0,0,0,0,0,0,0 --region-result).
// Output layout:
//   s[0] = all_ok (1), s[1] = passed (60), s[2] = total (60), s[3] = fail (0),
//   s[4] = g48_ok (1), s[5] = magic (0x54313368 "T13h"), s[6] = g49_ok (1), s[7] = g50_ok (1)
//   s[16..35] = g48 (929..948), s[36..55] = g49 (949..968), s[56..75] = g50 (969..988)

fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);

// ECH outer/inner bounds (draft-ietf-tls-esni)
fn p25aw_ech_alert(outer_ok:int, inner_ok:int, enc_len:int, payload_len:int, offered:int, accepted:int, config_match:int) -> int =
  (accepted == 1 && offered == 0) ? 110 :
  (outer_ok == 0 || inner_ok == 0) ? 50 :
  (enc_len != 32 || payload_len < 16 || payload_len > 16384) ? 47 :
  (config_match == 0) ? 121 : 0;

// signature_algorithms_cert (RFC 8446 §4.2.3)
fn p25aw_sac_alert(offered:int, list_len:int, scheme_ok:int, cert_sig_ok:int, dup_ok:int, fallback_ok:int) -> int =
  (offered == 0 && list_len > 0) ? 110 :
  (list_len < 2 || list_len > 64 || (list_len % 2) != 0) ? 50 :
  (dup_ok == 0) ? 47 :
  (scheme_ok == 0) ? 71 :
  (cert_sig_ok == 0) ? 51 :
  (fallback_ok == 0) ? 40 : 0;

// connection_id (RFC 9146) & DTLS 1.3 (RFC 9147) epoch/replay guard
fn p25aw_cid_dtls_alert(offered:int, cid_len:int, epoch_ok:int, seq_ok:int, replay_ok:int, version_ok:int) -> int =
  (offered == 0 && cid_len > 0) ? 110 :
  (cid_len < 0 || cid_len > 20) ? 47 :
  (version_ok == 0) ? 70 :
  (epoch_ok == 0 || seq_ok == 0 || replay_ok == 0) ? 10 : 0;

// KeyUpdate post-handshake guard (RFC 8446 §4.6.3)
fn p25ay_ku_alert(handshake_done:int, req_val:int, in_flight:int, frag_len:int, seq_wrap:int, rate_ok:int) -> int =
  (handshake_done == 0) ? 10 :
  (frag_len != 1) ? 50 :
  (req_val != 0 && req_val != 1) ? 47 :
  (in_flight == 1 && req_val == 1) ? 10 :
  (seq_wrap == 1 || rate_ok == 0) ? 80 : 0;

// NewSessionTicket replay/age guard (RFC 8446 §4.6.1)
fn p25ay_nst_alert(handshake_done:int, lifetime:int, nonce_len:int, ticket_len:int, skew_ms:int, replay_seen:int, early_ok:int) -> int =
  (handshake_done == 0) ? 10 :
  (lifetime < 0 || lifetime > 604800) ? 47 :
  (nonce_len < 0 || nonce_len > 255 || ticket_len < 1 || ticket_len > 65535) ? 50 :
  (replay_seen == 1 || skew_ms < -10000 || skew_ms > 10000) ? 47 :
  (early_ok == 0) ? 47 : 0;

// HelloRetryRequest cookie/group guard (RFC 8446 §4.1.4)
fn p25ay_hrr_alert(hrr_count:int, cipher_changed:int, group_offered:int, group_same:int, cookie_len:int, version_ok:int, ch2_match:int) -> int =
  (hrr_count > 1) ? 10 :
  (version_ok == 0) ? 70 :
  (cipher_changed == 1 || group_offered == 0 || group_same == 1 || ch2_match == 0) ? 47 :
  (cookie_len < 0 || cookie_len > 65535) ? 50 : 0;

// DTLS 1.3 epoch/seq replay window (RFC 9147 §4.5)
fn p25az_dtls_win(epoch:int, expected_epoch:int, seq:int, hi_seq:int, win_size:int, dup_bit:int) -> int =
  (epoch != expected_epoch) ? 10 :
  (seq < 0 || seq > 281474976710655) ? 47 :
  (seq + win_size <= hi_seq) ? 10 :
  (dup_bit == 1) ? 10 : 0;

// 0-RTT early-data anti-replay (RFC 8446 §8)
fn p25az_early_alert(offered:int, accepted:int, size:int, max_size:int, binder_ok:int, seen_in_ring:int, eoed_ok:int) -> int =
  (accepted == 1 && offered == 0) ? 110 :
  (size < 0 || size > max_size) ? 10 :
  (binder_ok == 0) ? 51 :
  (seen_in_ring == 1 || eoed_ok == 0) ? 47 : 0;

// Exporter & resumption secret bounds (RFC 8446 §7.5)
fn p25az_exp_alert(secret_len:int, label_len:int, out_len:int, ctx_ok:int, early_forbidden:int, zeroed_ok:int) -> int =
  (secret_len != 32 && secret_len != 48) ? 47 :
  (label_len < 1 || label_len > 249) ? 50 :
  (out_len < 1 || out_len > 65535) ? 47 :
  (ctx_ok == 0 || early_forbidden == 1 || zeroed_ok == 0) ? 80 : 0;

fn run_g48a(s:ints) -> ints =
  let s = wr(s, 16, (p25aw_ech_alert(1, 1, 32, 64, 1, 1, 1)==0) ? 1 : 0) in
  let s = wr(s, 17, (p25aw_ech_alert(1, 1, 32, 64, 0, 1, 1)==110) ? 1 : 0) in
  let s = wr(s, 18, (p25aw_ech_alert(0, 1, 32, 64, 1, 1, 1)==50) ? 1 : 0) in
  let s = wr(s, 19, (p25aw_ech_alert(1, 0, 32, 64, 1, 1, 1)==50) ? 1 : 0) in
  let s = wr(s, 20, (p25aw_ech_alert(1, 1, 31, 64, 1, 1, 1)==47 && p25aw_ech_alert(1, 1, 33, 64, 1, 1, 1)==47) ? 1 : 0) in
  let s = wr(s, 21, (p25aw_ech_alert(1, 1, 32, 15, 1, 1, 1)==47 && p25aw_ech_alert(1, 1, 32, 16385, 1, 1, 1)==47) ? 1 : 0) in
  wr(s, 22, (p25aw_ech_alert(1, 1, 32, 64, 1, 1, 0)==121) ? 1 : 0);

fn run_g48b(s:ints) -> ints =
  let s = wr(s, 23, (p25aw_sac_alert(1, 2, 1, 1, 1, 1)==0 && p25aw_sac_alert(1, 64, 1, 1, 1, 1)==0) ? 1 : 0) in
  let s = wr(s, 24, (p25aw_sac_alert(0, 4, 1, 1, 1, 1)==110) ? 1 : 0) in
  let s = wr(s, 25, (p25aw_sac_alert(1, 0, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 1, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 3, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 66, 1, 1, 1, 1)==50) ? 1 : 0) in
  let s = wr(s, 26, (p25aw_sac_alert(1, 4, 1, 1, 0, 1)==47) ? 1 : 0) in
  let s = wr(s, 27, (p25aw_sac_alert(1, 4, 0, 1, 1, 1)==71) ? 1 : 0) in
  let s = wr(s, 28, (p25aw_sac_alert(1, 4, 1, 0, 1, 1)==51) ? 1 : 0) in
  wr(s, 29, (p25aw_sac_alert(1, 4, 1, 1, 1, 0)==40) ? 1 : 0);

fn run_g48c(s:ints) -> ints =
  let s = wr(s, 30, (p25aw_cid_dtls_alert(1, 0, 1, 1, 1, 1)==0 && p25aw_cid_dtls_alert(1, 20, 1, 1, 1, 1)==0) ? 1 : 0) in
  let s = wr(s, 31, (p25aw_cid_dtls_alert(0, 8, 1, 1, 1, 1)==110) ? 1 : 0) in
  let s = wr(s, 32, (p25aw_cid_dtls_alert(1, -1, 1, 1, 1, 1)==47 && p25aw_cid_dtls_alert(1, 21, 1, 1, 1, 1)==47) ? 1 : 0) in
  let s = wr(s, 33, (p25aw_cid_dtls_alert(1, 8, 1, 1, 1, 0)==70) ? 1 : 0) in
  let s = wr(s, 34, (p25aw_cid_dtls_alert(1, 8, 0, 1, 1, 1)==10 && p25aw_cid_dtls_alert(1, 8, 1, 0, 1, 1)==10) ? 1 : 0) in
  wr(s, 35, (p25aw_cid_dtls_alert(1, 8, 1, 1, 0, 1)==10) ? 1 : 0);

fn run_g49a(s:ints) -> ints =
  let s = wr(s, 36, (p25ay_ku_alert(1, 0, 0, 1, 0, 1)==0 && p25ay_ku_alert(1, 1, 0, 1, 0, 1)==0) ? 1 : 0) in
  let s = wr(s, 37, (p25ay_ku_alert(0, 0, 0, 1, 0, 1)==10) ? 1 : 0) in
  let s = wr(s, 38, (p25ay_ku_alert(1, 0, 0, 0, 0, 1)==50 && p25ay_ku_alert(1, 0, 0, 2, 0, 1)==50) ? 1 : 0) in
  let s = wr(s, 39, (p25ay_ku_alert(1, -1, 0, 1, 0, 1)==47 && p25ay_ku_alert(1, 2, 0, 1, 0, 1)==47) ? 1 : 0) in
  let s = wr(s, 40, (p25ay_ku_alert(1, 1, 1, 1, 0, 1)==10) ? 1 : 0) in
  wr(s, 41, (p25ay_ku_alert(1, 0, 0, 1, 1, 1)==80 && p25ay_ku_alert(1, 0, 0, 1, 0, 0)==80) ? 1 : 0);

fn run_g49b(s:ints) -> ints =
  let s = wr(s, 42, (p25ay_nst_alert(1, 0, 0, 32, 0, 0, 1)==0 && p25ay_nst_alert(1, 604800, 255, 65535, 10000, 0, 1)==0 && p25ay_nst_alert(1, 3600, 8, 64, -10000, 0, 1)==0) ? 1 : 0) in
  let s = wr(s, 43, (p25ay_nst_alert(0, 3600, 8, 64, 0, 0, 1)==10) ? 1 : 0) in
  let s = wr(s, 44, (p25ay_nst_alert(1, -1, 8, 64, 0, 0, 1)==47 && p25ay_nst_alert(1, 604801, 8, 64, 0, 0, 1)==47) ? 1 : 0) in
  let s = wr(s, 45, (p25ay_nst_alert(1, 3600, -1, 64, 0, 0, 1)==50 && p25ay_nst_alert(1, 3600, 256, 64, 0, 0, 1)==50) ? 1 : 0) in
  let s = wr(s, 46, (p25ay_nst_alert(1, 3600, 8, 0, 0, 0, 1)==50 && p25ay_nst_alert(1, 3600, 8, 65536, 0, 0, 1)==50) ? 1 : 0) in
  let s = wr(s, 47, (p25ay_nst_alert(1, 3600, 8, 64, 0, 1, 1)==47) ? 1 : 0) in
  wr(s, 48, (p25ay_nst_alert(1, 3600, 8, 64, -10001, 0, 1)==47 && p25ay_nst_alert(1, 3600, 8, 64, 10001, 0, 1)==47 && p25ay_nst_alert(1, 3600, 8, 64, 0, 0, 0)==47) ? 1 : 0);

fn run_g49c(s:ints) -> ints =
  let s = wr(s, 49, (p25ay_hrr_alert(1, 0, 1, 0, 0, 1, 1)==0 && p25ay_hrr_alert(1, 0, 1, 0, 65535, 1, 1)==0) ? 1 : 0) in
  let s = wr(s, 50, (p25ay_hrr_alert(2, 0, 1, 0, 32, 1, 1)==10) ? 1 : 0) in
  let s = wr(s, 51, (p25ay_hrr_alert(1, 0, 1, 0, 32, 0, 1)==70) ? 1 : 0) in
  let s = wr(s, 52, (p25ay_hrr_alert(1, 1, 1, 0, 32, 1, 1)==47) ? 1 : 0) in
  let s = wr(s, 53, (p25ay_hrr_alert(1, 0, 0, 0, 32, 1, 1)==47 && p25ay_hrr_alert(1, 0, 1, 1, 32, 1, 1)==47) ? 1 : 0) in
  let s = wr(s, 54, (p25ay_hrr_alert(1, 0, 1, 0, 32, 1, 0)==47) ? 1 : 0) in
  wr(s, 55, (p25ay_hrr_alert(1, 0, 1, 0, -1, 1, 1)==50 && p25ay_hrr_alert(1, 0, 1, 0, 65536, 1, 1)==50) ? 1 : 0);

fn run_g50a(s:ints) -> ints =
  // 969: DTLS 1.3 in-window fresh packet (seq==hi_seq+1 and seq at left edge)
  let s = wr(s, 56, (p25az_dtls_win(2, 2, 100, 99, 64, 0)==0 && p25az_dtls_win(2, 2, 37, 100, 64, 0)==0) ? 1 : 0) in
  // 970: DTLS 1.3 stale epoch (epoch!=expected) -> unexpected_message (10)
  let s = wr(s, 57, (p25az_dtls_win(1, 2, 100, 99, 64, 0)==10 && p25az_dtls_win(3, 2, 100, 99, 64, 0)==10) ? 1 : 0) in
  // 971: DTLS 1.3 seq negative -> illegal_parameter (47)
  let s = wr(s, 58, (p25az_dtls_win(2, 2, -1, 99, 64, 0)==47) ? 1 : 0) in
  // 972: DTLS 1.3 seq below replay window -> unexpected_message (10)
  let s = wr(s, 59, (p25az_dtls_win(2, 2, 36, 100, 64, 0)==10) ? 1 : 0) in
  // 973: DTLS 1.3 duplicate bit set -> unexpected_message (10)
  let s = wr(s, 60, (p25az_dtls_win(2, 2, 95, 100, 64, 1)==10) ? 1 : 0) in
  // 974: DTLS 1.3 epoch 0 max valid seq -> 0
  wr(s, 61, (p25az_dtls_win(0, 0, 0, 0, 64, 0)==0) ? 1 : 0);

fn run_g50b(s:ints) -> ints =
  // 975: valid 0-RTT early data (size=0 and size=max_size)
  let s = wr(s, 62, (p25az_early_alert(1, 1, 0, 16384, 1, 0, 1)==0 && p25az_early_alert(1, 1, 16384, 16384, 1, 0, 1)==0) ? 1 : 0) in
  // 976: unoffered 0-RTT accepted -> unsupported_extension (110)
  let s = wr(s, 63, (p25az_early_alert(0, 1, 64, 16384, 1, 0, 1)==110) ? 1 : 0) in
  // 977: 0-RTT exceeds max_early_data_size or negative -> unexpected_message (10)
  let s = wr(s, 64, (p25az_early_alert(1, 1, 16385, 16384, 1, 0, 1)==10 && p25az_early_alert(1, 1, -1, 16384, 1, 0, 1)==10) ? 1 : 0) in
  // 978: 0-RTT bad PSK binder -> decrypt_error (51)
  let s = wr(s, 65, (p25az_early_alert(1, 1, 64, 16384, 0, 0, 1)==51) ? 1 : 0) in
  // 979: 0-RTT replay ring hit -> illegal_parameter (47)
  let s = wr(s, 66, (p25az_early_alert(1, 1, 64, 16384, 1, 1, 1)==47) ? 1 : 0) in
  // 980: missing EndOfEarlyData -> illegal_parameter (47)
  let s = wr(s, 67, (p25az_early_alert(1, 1, 64, 16384, 1, 0, 0)==47) ? 1 : 0) in
  // 981: rejected 0-RTT (offered=1, accepted=0) with size=0 -> 0
  wr(s, 68, (p25az_early_alert(1, 0, 0, 16384, 1, 0, 1)==0) ? 1 : 0);

fn run_g50c(s:ints) -> ints =
  // 982: valid SHA-256 (32B) and SHA-384 (48B) exporter secrets
  let s = wr(s, 69, (p25az_exp_alert(32, 1, 1, 1, 0, 1)==0 && p25az_exp_alert(48, 249, 65535, 1, 0, 1)==0) ? 1 : 0) in
  // 983: invalid secret_len (16, 31, 64) -> illegal_parameter (47)
  let s = wr(s, 70, (p25az_exp_alert(16, 16, 32, 1, 0, 1)==47 && p25az_exp_alert(31, 16, 32, 1, 0, 1)==47 && p25az_exp_alert(64, 16, 32, 1, 0, 1)==47) ? 1 : 0) in
  // 984: invalid label_len (0, 250) -> decode_error (50)
  let s = wr(s, 71, (p25az_exp_alert(32, 0, 32, 1, 0, 1)==50 && p25az_exp_alert(32, 250, 32, 1, 0, 1)==50) ? 1 : 0) in
  // 985: invalid out_len (0, 65536) -> illegal_parameter (47)
  let s = wr(s, 72, (p25az_exp_alert(32, 16, 0, 1, 0, 1)==47 && p25az_exp_alert(32, 16, 65536, 1, 0, 1)==47) ? 1 : 0) in
  // 986: invalid context binding -> internal_error (80)
  let s = wr(s, 73, (p25az_exp_alert(32, 16, 32, 0, 0, 1)==80) ? 1 : 0) in
  // 987: early exporter forbidden -> internal_error (80)
  let s = wr(s, 74, (p25az_exp_alert(32, 16, 32, 1, 1, 1)==80) ? 1 : 0) in
  // 988: secret zeroization not confirmed -> internal_error (80)
  wr(s, 75, (p25az_exp_alert(32, 16, 32, 1, 0, 0)==80) ? 1 : 0);

fn sum_step(s:ints, i:int) -> ints =
  let ok = rd(s, 16 + i) in
  let p = rd(s, 1) + (ok == 1 ? 1 : 0) in
  let f = rd(s, 3) + (ok == 1 ? 0 : 1) in
  let g48 = (i < 20 && ok != 1) ? 0 : rd(s, 4) in
  let g49 = (i >= 20 && i < 40 && ok != 1) ? 0 : rd(s, 6) in
  let g50 = (i >= 40 && ok != 1) ? 0 : rd(s, 7) in
  wr(wr(wr(wr(wr(s, 1, p), 3, f), 4, g48), 6, g49), 7, g50);

fn main(s:ints) -> ints =
  let s = wr(wr(wr(wr(wr(wr(wr(s, 0, 0), 1, 0), 2, 60), 3, 0), 4, 1), 6, 1), 7, 1) in
  let s = run_g48c(run_g48b(run_g48a(s))) in
  let s = run_g49c(run_g49b(run_g49a(s))) in
  let s = run_g50c(run_g50b(run_g50a(s))) in
  let s = iterate(sum_step, 60, s) in
  let all_ok = (rd(s, 1) == 60 && rd(s, 3) == 0 && rd(s, 4) == 1 && rd(s, 6) == 1 && rd(s, 7) == 1) ? 1 : 0 in
  wr(wr(s, 0, all_ok), 5, 1412510568); // 0x54313368 "T13h"
