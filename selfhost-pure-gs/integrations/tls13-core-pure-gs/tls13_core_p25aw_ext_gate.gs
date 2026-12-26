// Phase 2.5aw/ax/ay TLS 1.3 Extension Gate (g48+g49: 40/40 fail-closed checks; combined with tls13_core_p25al_gate.gs = 968/968 PASS).
// Split out because S1/S2/S3 hard memory windows cap single-file inventory:
//   - src/selfhost/source-inventory-builder.gs:841  tr <= 28200, pl <= 131072, oc+pl <= 340000 (340000 = expr stack, 380000 = fn table)
//   - src/selfhost/source-inventory-resolver.gs:150 n <= 28500, pl <= 131072, f <= 1024
//   - src/selfhost/record-projector.gs:785          n <= 28500, f <= 1024
// Pure-GS, zero-libc, deterministic ELF64 (--regions 1 --scalars 0 --geo 128,0,0,0,0,0,0,0 --region-result).
// Output layout:
//   s[0] = all_ok (1), s[1] = passed (40), s[2] = total (40), s[3] = fail (0),
//   s[4] = g48_ok (1), s[5] = magic (0x54313368 "T13h"), s[6] = g49_ok (1)
//   s[16..35] = g48 checks 929..948, s[36..55] = g49 checks 949..968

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

fn sum_step(s:ints, i:int) -> ints =
  let ok = rd(s, 16 + i) in
  let p = rd(s, 1) + (ok == 1 ? 1 : 0) in
  let f = rd(s, 3) + (ok == 1 ? 0 : 1) in
  let g48 = (i < 20 && ok != 1) ? 0 : rd(s, 4) in
  let g49 = (i >= 20 && ok != 1) ? 0 : rd(s, 6) in
  wr(wr(wr(wr(s, 1, p), 3, f), 4, g48), 6, g49);

fn main(s:ints) -> ints =
  let s = wr(wr(wr(wr(wr(wr(s, 0, 0), 1, 0), 2, 40), 3, 0), 4, 1), 6, 1) in
  let s = run_g48c(run_g48b(run_g48a(s))) in
  let s = run_g49c(run_g49b(run_g49a(s))) in
  let s = iterate(sum_step, 40, s) in
  let all_ok = (rd(s, 1) == 40 && rd(s, 3) == 0 && rd(s, 4) == 1 && rd(s, 6) == 1) ? 1 : 0 in
  wr(wr(s, 0, all_ok), 5, 1412510568); // 0x54313368 "T13h"
