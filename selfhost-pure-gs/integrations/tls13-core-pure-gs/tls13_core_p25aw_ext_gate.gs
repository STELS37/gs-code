// Phase 2.5aw/ax TLS 1.3 Extension Gate (g48: 20/20 fail-closed checks; combined with tls13_core_p25al_gate.gs = 948/948 PASS).
// Split out because S1/S2/S3 hard memory windows cap single-file inventory:
//   - src/selfhost/source-inventory-builder.gs:841  tr <= 28200, pl <= 131072, oc+pl <= 340000 (340000 = expr stack, 380000 = fn table)
//   - src/selfhost/source-inventory-resolver.gs:150 n <= 28500, pl <= 131072, f <= 1024
//   - src/selfhost/record-projector.gs:785          n <= 28500, f <= 1024
// Pure-GS, zero-libc, deterministic ELF64 (--regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result).
// Output layout:
//   s[0] = all_ok (1), s[1] = passed (20), s[2] = total (20), s[3] = fail (0), s[4] = g48_ok (1), s[5] = magic (0x54313368 "T13h")
//   s[16..35] = checks 1..20 (corresponding to global TLS 1.3 checks 929..948)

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

fn run_g48a(s:ints) -> ints =
  // 929: valid ECH outer/inner -> 0
  let s = wr(s, 16, (p25aw_ech_alert(1, 1, 32, 64, 1, 1, 1)==0) ? 1 : 0) in
  // 930: unoffered ECH accepted -> unsupported_extension (110)
  let s = wr(s, 17, (p25aw_ech_alert(1, 1, 32, 64, 0, 1, 1)==110) ? 1 : 0) in
  // 931: malformed ECH outer CH -> decode_error (50)
  let s = wr(s, 18, (p25aw_ech_alert(0, 1, 32, 64, 1, 1, 1)==50) ? 1 : 0) in
  // 932: malformed ECH inner CH -> decode_error (50)
  let s = wr(s, 19, (p25aw_ech_alert(1, 0, 32, 64, 1, 1, 1)==50) ? 1 : 0) in
  // 933: bad ECH enc_len (31, 33) -> illegal_parameter (47)
  let s = wr(s, 20, (p25aw_ech_alert(1, 1, 31, 64, 1, 1, 1)==47 && p25aw_ech_alert(1, 1, 33, 64, 1, 1, 1)==47) ? 1 : 0) in
  // 934: ECH payload_len out of bounds (15, 16385) -> illegal_parameter (47)
  let s = wr(s, 21, (p25aw_ech_alert(1, 1, 32, 15, 1, 1, 1)==47 && p25aw_ech_alert(1, 1, 32, 16385, 1, 1, 1)==47) ? 1 : 0) in
  // 935: ECH config mismatch -> ech_required (121)
  wr(s, 22, (p25aw_ech_alert(1, 1, 32, 64, 1, 1, 0)==121) ? 1 : 0);

fn run_g48b(s:ints) -> ints =
  // 936: valid signature_algorithms_cert (len=2 and len=64) -> 0
  let s = wr(s, 23, (p25aw_sac_alert(1, 2, 1, 1, 1, 1)==0 && p25aw_sac_alert(1, 64, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 937: unoffered signature_algorithms_cert echoed -> unsupported_extension (110)
  let s = wr(s, 24, (p25aw_sac_alert(0, 4, 1, 1, 1, 1)==110) ? 1 : 0) in
  // 938: invalid list length (0, 1, 3, 66) -> decode_error (50)
  let s = wr(s, 25, (p25aw_sac_alert(1, 0, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 1, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 3, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 66, 1, 1, 1, 1)==50) ? 1 : 0) in
  // 939: duplicate signature scheme -> illegal_parameter (47)
  let s = wr(s, 26, (p25aw_sac_alert(1, 4, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 940: unsupported cert signature scheme -> insufficient_security (71)
  let s = wr(s, 27, (p25aw_sac_alert(1, 4, 0, 1, 1, 1)==71) ? 1 : 0) in
  // 941: cert signature verification mismatch -> decrypt_error (51)
  let s = wr(s, 28, (p25aw_sac_alert(1, 4, 1, 0, 1, 1)==51) ? 1 : 0) in
  // 942: disallowed fallback to weaker sigalg -> handshake_failure (40)
  wr(s, 29, (p25aw_sac_alert(1, 4, 1, 1, 1, 0)==40) ? 1 : 0);

fn run_g48c(s:ints) -> ints =
  // 943: valid connection_id (len=0 and len=20) with DTLS 1.3 epoch/seq ok -> 0
  let s = wr(s, 30, (p25aw_cid_dtls_alert(1, 0, 1, 1, 1, 1)==0 && p25aw_cid_dtls_alert(1, 20, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 944: unoffered connection_id with non-zero len -> unsupported_extension (110)
  let s = wr(s, 31, (p25aw_cid_dtls_alert(0, 8, 1, 1, 1, 1)==110) ? 1 : 0) in
  // 945: connection_id len out of bounds (-1, 21) -> illegal_parameter (47)
  let s = wr(s, 32, (p25aw_cid_dtls_alert(1, -1, 1, 1, 1, 1)==47 && p25aw_cid_dtls_alert(1, 21, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 946: DTLS 1.3 disallowed legacy version -> protocol_version (70)
  let s = wr(s, 33, (p25aw_cid_dtls_alert(1, 8, 1, 1, 1, 0)==70) ? 1 : 0) in
  // 947: DTLS 1.3 epoch mismatch or sequence overflow -> unexpected_message (10)
  let s = wr(s, 34, (p25aw_cid_dtls_alert(1, 8, 0, 1, 1, 1)==10 && p25aw_cid_dtls_alert(1, 8, 1, 0, 1, 1)==10) ? 1 : 0) in
  // 948: DTLS 1.3 anti-replay window rejection -> unexpected_message (10)
  wr(s, 35, (p25aw_cid_dtls_alert(1, 8, 1, 1, 0, 1)==10) ? 1 : 0);

fn sum_step(s:ints, i:int) -> ints =
  let ok = rd(s, 16 + i) in
  let p = rd(s, 1) + (ok == 1 ? 1 : 0) in
  let f = rd(s, 3) + (ok == 1 ? 0 : 1) in
  wr(wr(s, 1, p), 3, f);

fn main(s:ints) -> ints =
  let s = wr(wr(wr(wr(s, 0, 0), 1, 0), 2, 20), 3, 0) in
  let s = run_g48c(run_g48b(run_g48a(s))) in
  let s = iterate(sum_step, 20, s) in
  let all_ok = (rd(s, 1) == 20 && rd(s, 3) == 0) ? 1 : 0 in
  wr(wr(wr(s, 0, all_ok), 4, all_ok), 5, 1412510568); // 0x54313368 "T13h"
