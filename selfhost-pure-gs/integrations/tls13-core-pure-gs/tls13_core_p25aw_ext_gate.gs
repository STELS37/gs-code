// Module: selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25aw_ext_gate.gs
// Role: Phase 2.5aw..bk TLS 1.3 Extension Gate (g48..g61: 280/280 fail-closed checks).
// Returns: Region result (--regions 1 --scalars 0); s[0]=all_ok(1), s[1]=passed(280), s[3]=fail(0).
// Effects: Pure in-memory extension verification over caller-supplied region geometry; zero libc.
// Safety: Split out to respect S1/S2/S3 single-file inventory caps; fail-closed across g48..g61.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
// Phase 2.5aw/ax/ay/az/ba/bb/bc/bd/be/bf/bg/bh/bi/bj/bk TLS 1.3 Extension Gate (g48..g61: 280/280 fail-closed checks; combined with tls13_core_p25al_gate.gs = 1208/1208 PASS).
// Split out because S1/S2/S3 hard memory windows cap single-file inventory:
//   - src/selfhost/source-inventory-builder.gs:841  tr <= 28200, pl <= 131072, oc+pl <= 340000 (340000 = expr stack, 380000 = fn table)
//   - src/selfhost/source-inventory-resolver.gs:150 n <= 28500, pl <= 131072, f <= 1024
//   - src/selfhost/record-projector.gs:785          n <= 28500, f <= 1024
// Pure-GS, zero-libc, deterministic ELF64 (--regions 1 --scalars 0 --geo 128,0,0,0,0,0,0,0 --region-result).
// Output layout:
//   s[0] = all_ok (1), s[1] = passed (280), s[2] = total (280), s[3] = fail (0),
//   s[4] = g48_ok (1), s[5] = magic (0x54313368 "T13h"), s[6..15] = g49..g58_ok (1), s[116..118] = g59..g61_ok (1)
//   s[16..35] = g48, s[36..55] = g49, s[56..75] = g50, s[76..95] = g51, s[96..115] = g52; g53+ accumulate via acc()

/// Implements wr (3 args) -> ints.
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
/// Implements rd (2 args) -> int.
fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);

// ECH outer/inner bounds (draft-ietf-tls-esni)
/// Implements p25aw ech alert (7 args) -> int.
fn p25aw_ech_alert(outer_ok:int, inner_ok:int, enc_len:int, payload_len:int, offered:int, packed56:int) -> int = let accepted = packed56 % 1048576, config_match = packed56 / 1048576 in
  (accepted == 1 && offered == 0) ? 110 :
  (outer_ok == 0 || inner_ok == 0) ? 50 :
  (enc_len != 32 || payload_len < 16 || payload_len > 16384) ? 47 :
  (config_match == 0) ? 121 : 0;

// signature_algorithms_cert (RFC 8446 §4.2.3)
/// Implements p25aw sac alert (6 args) -> int.
fn p25aw_sac_alert(offered:int, list_len:int, scheme_ok:int, cert_sig_ok:int, dup_ok:int, fallback_ok:int) -> int =
  (offered == 0 && list_len > 0) ? 110 :
  (list_len < 2 || list_len > 64 || (list_len % 2) != 0) ? 50 :
  (dup_ok == 0) ? 47 :
  (scheme_ok == 0) ? 71 :
  (cert_sig_ok == 0) ? 51 :
  (fallback_ok == 0) ? 40 : 0;

// connection_id (RFC 9146) & DTLS 1.3 (RFC 9147) epoch/replay guard
/// Implements p25aw cid dtls alert (6 args) -> int.
fn p25aw_cid_dtls_alert(offered:int, cid_len:int, epoch_ok:int, seq_ok:int, replay_ok:int, version_ok:int) -> int =
  (offered == 0 && cid_len > 0) ? 110 :
  (cid_len < 0 || cid_len > 20) ? 47 :
  (version_ok == 0) ? 70 :
  (epoch_ok == 0 || seq_ok == 0 || replay_ok == 0) ? 10 : 0;

// KeyUpdate post-handshake guard (RFC 8446 §4.6.3)
/// Implements p25ay ku alert (6 args) -> int.
fn p25ay_ku_alert(handshake_done:int, req_val:int, in_flight:int, frag_len:int, seq_wrap:int, rate_ok:int) -> int =
  (handshake_done == 0) ? 10 :
  (frag_len != 1) ? 50 :
  (req_val != 0 && req_val != 1) ? 47 :
  (in_flight == 1 && req_val == 1) ? 10 :
  (seq_wrap == 1 || rate_ok == 0) ? 80 : 0;

// NewSessionTicket replay/age guard (RFC 8446 §4.6.1)
/// Implements p25ay nst alert (7 args) -> int.
fn p25ay_nst_alert(handshake_done:int, lifetime:int, nonce_len:int, ticket_len:int, skew_ms:int, packed56:int) -> int = let replay_seen = packed56 % 1048576, early_ok = packed56 / 1048576 in
  (handshake_done == 0) ? 10 :
  (lifetime < 0 || lifetime > 604800) ? 47 :
  (nonce_len < 0 || nonce_len > 255 || ticket_len < 1 || ticket_len > 65535) ? 50 :
  (replay_seen == 1 || skew_ms < -10000 || skew_ms > 10000) ? 47 :
  (early_ok == 0) ? 47 : 0;

// HelloRetryRequest cookie/group guard (RFC 8446 §4.1.4)
/// Implements p25ay hrr alert (7 args) -> int.
fn p25ay_hrr_alert(hrr_count:int, cipher_changed:int, group_offered:int, group_same:int, cookie_len:int, packed56:int) -> int = let version_ok = packed56 % 1048576, ch2_match = packed56 / 1048576 in
  (hrr_count > 1) ? 10 :
  (version_ok == 0) ? 70 :
  (cipher_changed == 1 || group_offered == 0 || group_same == 1 || ch2_match == 0) ? 47 :
  (cookie_len < 0 || cookie_len > 65535) ? 50 : 0;

// DTLS 1.3 epoch/seq replay window (RFC 9147 §4.5)
/// Implements p25az dtls win (6 args) -> int.
fn p25az_dtls_win(epoch:int, expected_epoch:int, seq:int, hi_seq:int, win_size:int, dup_bit:int) -> int =
  (epoch != expected_epoch) ? 10 :
  (seq < 0 || seq > 281474976710655) ? 47 :
  (seq + win_size <= hi_seq) ? 10 :
  (dup_bit == 1) ? 10 : 0;

// 0-RTT early-data anti-replay (RFC 8446 §8)
/// Implements p25az early alert (7 args) -> int.
fn p25az_early_alert(offered:int, accepted:int, size:int, max_size:int, binder_ok:int, packed56:int) -> int = let seen_in_ring = packed56 % 1048576, eoed_ok = packed56 / 1048576 in
  (accepted == 1 && offered == 0) ? 110 :
  (size < 0 || size > max_size) ? 10 :
  (binder_ok == 0) ? 51 :
  (seen_in_ring == 1 || eoed_ok == 0) ? 47 : 0;

// Exporter & resumption secret bounds (RFC 8446 §7.5)
/// Implements p25az exp alert (6 args) -> int.
fn p25az_exp_alert(secret_len:int, label_len:int, out_len:int, ctx_ok:int, early_forbidden:int, zeroed_ok:int) -> int =
  (secret_len != 32 && secret_len != 48) ? 47 :
  (label_len < 1 || label_len > 249) ? 50 :
  (out_len < 1 || out_len > 65535) ? 47 :
  (ctx_ok == 0 || early_forbidden == 1 || zeroed_ok == 0) ? 80 : 0;

/// Executes run g48a (1 arg) -> ints.
fn run_g48a(s:ints) -> ints =
  let s = wr(s, 16, (p25aw_ech_alert(1, 1, 32, 64, 1, ((1) * 1048576 + (1)))==0) ? 1 : 0) in
  let s = wr(s, 17, (p25aw_ech_alert(1, 1, 32, 64, 0, ((1) * 1048576 + (1)))==110) ? 1 : 0) in
  let s = wr(s, 18, (p25aw_ech_alert(0, 1, 32, 64, 1, ((1) * 1048576 + (1)))==50) ? 1 : 0) in
  let s = wr(s, 19, (p25aw_ech_alert(1, 0, 32, 64, 1, ((1) * 1048576 + (1)))==50) ? 1 : 0) in
  let s = wr(s, 20, (p25aw_ech_alert(1, 1, 31, 64, 1, ((1) * 1048576 + (1)))==47 && p25aw_ech_alert(1, 1, 33, 64, 1, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  let s = wr(s, 21, (p25aw_ech_alert(1, 1, 32, 15, 1, ((1) * 1048576 + (1)))==47 && p25aw_ech_alert(1, 1, 32, 16385, 1, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  wr(s, 22, (p25aw_ech_alert(1, 1, 32, 64, 1, ((0) * 1048576 + (1)))==121) ? 1 : 0);

/// Executes run g48b (1 arg) -> ints.
fn run_g48b(s:ints) -> ints =
  let s = wr(s, 23, (p25aw_sac_alert(1, 2, 1, 1, 1, 1)==0 && p25aw_sac_alert(1, 64, 1, 1, 1, 1)==0) ? 1 : 0) in
  let s = wr(s, 24, (p25aw_sac_alert(0, 4, 1, 1, 1, 1)==110) ? 1 : 0) in
  let s = wr(s, 25, (p25aw_sac_alert(1, 0, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 1, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 3, 1, 1, 1, 1)==50 && p25aw_sac_alert(1, 66, 1, 1, 1, 1)==50) ? 1 : 0) in
  let s = wr(s, 26, (p25aw_sac_alert(1, 4, 1, 1, 0, 1)==47) ? 1 : 0) in
  let s = wr(s, 27, (p25aw_sac_alert(1, 4, 0, 1, 1, 1)==71) ? 1 : 0) in
  let s = wr(s, 28, (p25aw_sac_alert(1, 4, 1, 0, 1, 1)==51) ? 1 : 0) in
  wr(s, 29, (p25aw_sac_alert(1, 4, 1, 1, 1, 0)==40) ? 1 : 0);

/// Executes run g48c (1 arg) -> ints.
fn run_g48c(s:ints) -> ints =
  let s = wr(s, 30, (p25aw_cid_dtls_alert(1, 0, 1, 1, 1, 1)==0 && p25aw_cid_dtls_alert(1, 20, 1, 1, 1, 1)==0) ? 1 : 0) in
  let s = wr(s, 31, (p25aw_cid_dtls_alert(0, 8, 1, 1, 1, 1)==110) ? 1 : 0) in
  let s = wr(s, 32, (p25aw_cid_dtls_alert(1, -1, 1, 1, 1, 1)==47 && p25aw_cid_dtls_alert(1, 21, 1, 1, 1, 1)==47) ? 1 : 0) in
  let s = wr(s, 33, (p25aw_cid_dtls_alert(1, 8, 1, 1, 1, 0)==70) ? 1 : 0) in
  let s = wr(s, 34, (p25aw_cid_dtls_alert(1, 8, 0, 1, 1, 1)==10 && p25aw_cid_dtls_alert(1, 8, 1, 0, 1, 1)==10) ? 1 : 0) in
  wr(s, 35, (p25aw_cid_dtls_alert(1, 8, 1, 1, 0, 1)==10) ? 1 : 0);

/// Executes run g49a (1 arg) -> ints.
fn run_g49a(s:ints) -> ints =
  let s = wr(s, 36, (p25ay_ku_alert(1, 0, 0, 1, 0, 1)==0 && p25ay_ku_alert(1, 1, 0, 1, 0, 1)==0) ? 1 : 0) in
  let s = wr(s, 37, (p25ay_ku_alert(0, 0, 0, 1, 0, 1)==10) ? 1 : 0) in
  let s = wr(s, 38, (p25ay_ku_alert(1, 0, 0, 0, 0, 1)==50 && p25ay_ku_alert(1, 0, 0, 2, 0, 1)==50) ? 1 : 0) in
  let s = wr(s, 39, (p25ay_ku_alert(1, -1, 0, 1, 0, 1)==47 && p25ay_ku_alert(1, 2, 0, 1, 0, 1)==47) ? 1 : 0) in
  let s = wr(s, 40, (p25ay_ku_alert(1, 1, 1, 1, 0, 1)==10) ? 1 : 0) in
  wr(s, 41, (p25ay_ku_alert(1, 0, 0, 1, 1, 1)==80 && p25ay_ku_alert(1, 0, 0, 1, 0, 0)==80) ? 1 : 0);

/// Executes run g49b (1 arg) -> ints.
fn run_g49b(s:ints) -> ints =
  let s = wr(s, 42, (p25ay_nst_alert(1, 0, 0, 32, 0, ((1) * 1048576 + (0)))==0 && p25ay_nst_alert(1, 604800, 255, 65535, 10000, ((1) * 1048576 + (0)))==0 && p25ay_nst_alert(1, 3600, 8, 64, -10000, ((1) * 1048576 + (0)))==0) ? 1 : 0) in
  let s = wr(s, 43, (p25ay_nst_alert(0, 3600, 8, 64, 0, ((1) * 1048576 + (0)))==10) ? 1 : 0) in
  let s = wr(s, 44, (p25ay_nst_alert(1, -1, 8, 64, 0, ((1) * 1048576 + (0)))==47 && p25ay_nst_alert(1, 604801, 8, 64, 0, ((1) * 1048576 + (0)))==47) ? 1 : 0) in
  let s = wr(s, 45, (p25ay_nst_alert(1, 3600, -1, 64, 0, ((1) * 1048576 + (0)))==50 && p25ay_nst_alert(1, 3600, 256, 64, 0, ((1) * 1048576 + (0)))==50) ? 1 : 0) in
  let s = wr(s, 46, (p25ay_nst_alert(1, 3600, 8, 0, 0, ((1) * 1048576 + (0)))==50 && p25ay_nst_alert(1, 3600, 8, 65536, 0, ((1) * 1048576 + (0)))==50) ? 1 : 0) in
  let s = wr(s, 47, (p25ay_nst_alert(1, 3600, 8, 64, 0, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  wr(s, 48, (p25ay_nst_alert(1, 3600, 8, 64, -10001, ((1) * 1048576 + (0)))==47 && p25ay_nst_alert(1, 3600, 8, 64, 10001, ((1) * 1048576 + (0)))==47 && p25ay_nst_alert(1, 3600, 8, 64, 0, ((0) * 1048576 + (0)))==47) ? 1 : 0);

/// Executes run g49c (1 arg) -> ints.
fn run_g49c(s:ints) -> ints =
  let s = wr(s, 49, (p25ay_hrr_alert(1, 0, 1, 0, 0, ((1) * 1048576 + (1)))==0 && p25ay_hrr_alert(1, 0, 1, 0, 65535, ((1) * 1048576 + (1)))==0) ? 1 : 0) in
  let s = wr(s, 50, (p25ay_hrr_alert(2, 0, 1, 0, 32, ((1) * 1048576 + (1)))==10) ? 1 : 0) in
  let s = wr(s, 51, (p25ay_hrr_alert(1, 0, 1, 0, 32, ((1) * 1048576 + (0)))==70) ? 1 : 0) in
  let s = wr(s, 52, (p25ay_hrr_alert(1, 1, 1, 0, 32, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  let s = wr(s, 53, (p25ay_hrr_alert(1, 0, 0, 0, 32, ((1) * 1048576 + (1)))==47 && p25ay_hrr_alert(1, 0, 1, 1, 32, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  let s = wr(s, 54, (p25ay_hrr_alert(1, 0, 1, 0, 32, ((0) * 1048576 + (1)))==47) ? 1 : 0) in
  wr(s, 55, (p25ay_hrr_alert(1, 0, 1, 0, -1, ((1) * 1048576 + (1)))==50 && p25ay_hrr_alert(1, 0, 1, 0, 65536, ((1) * 1048576 + (1)))==50) ? 1 : 0);

/// Executes run g50a (1 arg) -> ints.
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

/// Executes run g50b (1 arg) -> ints.
fn run_g50b(s:ints) -> ints =
  // 975: valid 0-RTT early data (size=0 and size=max_size)
  let s = wr(s, 62, (p25az_early_alert(1, 1, 0, 16384, 1, ((1) * 1048576 + (0)))==0 && p25az_early_alert(1, 1, 16384, 16384, 1, ((1) * 1048576 + (0)))==0) ? 1 : 0) in
  // 976: unoffered 0-RTT accepted -> unsupported_extension (110)
  let s = wr(s, 63, (p25az_early_alert(0, 1, 64, 16384, 1, ((1) * 1048576 + (0)))==110) ? 1 : 0) in
  // 977: 0-RTT exceeds max_early_data_size or negative -> unexpected_message (10)
  let s = wr(s, 64, (p25az_early_alert(1, 1, 16385, 16384, 1, ((1) * 1048576 + (0)))==10 && p25az_early_alert(1, 1, -1, 16384, 1, ((1) * 1048576 + (0)))==10) ? 1 : 0) in
  // 978: 0-RTT bad PSK binder -> decrypt_error (51)
  let s = wr(s, 65, (p25az_early_alert(1, 1, 64, 16384, 0, ((1) * 1048576 + (0)))==51) ? 1 : 0) in
  // 979: 0-RTT replay ring hit -> illegal_parameter (47)
  let s = wr(s, 66, (p25az_early_alert(1, 1, 64, 16384, 1, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  // 980: missing EndOfEarlyData -> illegal_parameter (47)
  let s = wr(s, 67, (p25az_early_alert(1, 1, 64, 16384, 1, ((0) * 1048576 + (0)))==47) ? 1 : 0) in
  // 981: rejected 0-RTT (offered=1, accepted=0) with size=0 -> 0
  wr(s, 68, (p25az_early_alert(1, 0, 0, 16384, 1, ((1) * 1048576 + (0)))==0) ? 1 : 0);

/// Executes run g50c (1 arg) -> ints.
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

// Post-quantum hybrid key share X25519MLKEM768 (group 0x11ec = 4588; draft-ietf-tls-ecdhe-mlkem)
// side: 0=client key_share (1184+32=1216 B), 1=server key_share (1088+32=1120 B)
/// Implements p25ba mlkem alert (7 args) -> int.
fn p25ba_mlkem_alert(group_id:int, side:int, share_len:int, offered:int, accepted:int, packed56:int) -> int = let c_ok = packed56 % 1048576, decaps_ok = packed56 / 1048576 in
  (accepted == 1 && offered == 0) ? 110 :
  (group_id != 4588 || (side != 0 && side != 1)) ? 47 :
  (side == 0 && share_len != 1216) ? 50 :
  (side == 1 && share_len != 1120) ? 50 :
  (c_ok == 0) ? 47 :
  (decaps_ok == 0) ? 51 : 0;

// TLS 1.3 record padding & inner content-type smuggling guards (RFC 8446 §5.4)
/// Implements p25ba pad alert (6 args) -> int.
fn p25ba_pad_alert(inner_type:int, pad_len:int, pad_nonzero:int, pt_len:int, ct_len:int, has_inner:int) -> int =
  (has_inner == 0 || pad_nonzero != 0) ? 10 :
  (inner_type != 21 && inner_type != 22 && inner_type != 23) ? 10 :
  (pad_len < 0 || pad_len > 16384 || pt_len < 0 || pt_len > 16384) ? 22 :
  (pt_len + 1 + pad_len > 16640 || ct_len < 16 || ct_len > 16640) ? 22 : 0;

/// Executes run g51a (1 arg) -> ints.
fn run_g51a(s:ints) -> ints =
  // 989: valid X25519MLKEM768 client key_share (1216 B)
  let s = wr(s, 76, (p25ba_mlkem_alert(4588, 0, 1216, 1, 1, ((1) * 1048576 + (1)))==0) ? 1 : 0) in
  // 990: valid X25519MLKEM768 server key_share (1120 B)
  let s = wr(s, 77, (p25ba_mlkem_alert(4588, 1, 1120, 1, 1, ((1) * 1048576 + (1)))==0) ? 1 : 0) in
  // 991: unoffered hybrid key_share accepted -> unsupported_extension (110)
  let s = wr(s, 78, (p25ba_mlkem_alert(4588, 1, 1120, 0, 1, ((1) * 1048576 + (1)))==110) ? 1 : 0) in
  // 992: wrong named group id (X25519=29, Kyber draft=0x6399) -> illegal_parameter (47)
  let s = wr(s, 79, (p25ba_mlkem_alert(29, 0, 1216, 1, 1, ((1) * 1048576 + (1)))==47 && p25ba_mlkem_alert(25497, 0, 1216, 1, 1, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  // 993: invalid role/side encoding -> illegal_parameter (47)
  let s = wr(s, 80, (p25ba_mlkem_alert(4588, 2, 1216, 1, 1, ((1) * 1048576 + (1)))==47 && p25ba_mlkem_alert(4588, -1, 1216, 1, 1, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  // 994: truncated/oversized client key_share (1215, 1217, 1184) -> decode_error (50)
  let s = wr(s, 81, (p25ba_mlkem_alert(4588, 0, 1215, 1, 1, ((1) * 1048576 + (1)))==50 && p25ba_mlkem_alert(4588, 0, 1217, 1, 1, ((1) * 1048576 + (1)))==50 && p25ba_mlkem_alert(4588, 0, 1184, 1, 1, ((1) * 1048576 + (1)))==50) ? 1 : 0) in
  // 995: truncated/oversized server key_share (1119, 1121, 1088) -> decode_error (50)
  let s = wr(s, 82, (p25ba_mlkem_alert(4588, 1, 1119, 1, 1, ((1) * 1048576 + (1)))==50 && p25ba_mlkem_alert(4588, 1, 1121, 1, 1, ((1) * 1048576 + (1)))==50 && p25ba_mlkem_alert(4588, 1, 1088, 1, 1, ((1) * 1048576 + (1)))==50) ? 1 : 0) in
  // 996: swapped client/server share lengths -> decode_error (50)
  let s = wr(s, 83, (p25ba_mlkem_alert(4588, 0, 1120, 1, 1, ((1) * 1048576 + (1)))==50 && p25ba_mlkem_alert(4588, 1, 1216, 1, 1, ((1) * 1048576 + (1)))==50) ? 1 : 0) in
  // 997: non-canonical ML-KEM modulus / low-order X25519 share -> illegal_parameter (47)
  let s = wr(s, 84, (p25ba_mlkem_alert(4588, 0, 1216, 1, 1, ((1) * 1048576 + (0)))==47 && p25ba_mlkem_alert(4588, 1, 1120, 1, 1, ((1) * 1048576 + (0)))==47) ? 1 : 0) in
  // 998: ML-KEM decapsulation implicit-rejection mismatch -> decrypt_error (51)
  wr(s, 85, (p25ba_mlkem_alert(4588, 1, 1120, 1, 1, ((0) * 1048576 + (1)))==51) ? 1 : 0);

/// Executes run g51b (1 arg) -> ints.
fn run_g51b(s:ints) -> ints =
  // 999: valid TLS 1.3 inner types (alert=21, handshake=22, application_data=23) with zero padding
  let s = wr(s, 86, (p25ba_pad_alert(21, 0, 0, 2, 19, 1)==0 && p25ba_pad_alert(22, 16, 0, 64, 97, 1)==0 && p25ba_pad_alert(23, 255, 0, 16384, 16640, 1)==0) ? 1 : 0) in
  // 1000: all-zero TLSInnerPlaintext (missing content type) -> unexpected_message (10)
  let s = wr(s, 87, (p25ba_pad_alert(23, 0, 0, 16, 33, 0)==10) ? 1 : 0) in
  // 1001: non-zero padding byte smuggling -> unexpected_message (10)
  let s = wr(s, 88, (p25ba_pad_alert(23, 8, 1, 16, 41, 1)==10) ? 1 : 0) in
  // 1002: forbidden inner ChangeCipherSpec (20) -> unexpected_message (10)
  let s = wr(s, 89, (p25ba_pad_alert(20, 0, 0, 1, 18, 1)==10) ? 1 : 0) in
  // 1003: unknown inner content types (0, 19, 24, 255) -> unexpected_message (10)
  let s = wr(s, 90, (p25ba_pad_alert(0, 0, 0, 1, 18, 1)==10 && p25ba_pad_alert(19, 0, 0, 1, 18, 1)==10 && p25ba_pad_alert(24, 0, 0, 1, 18, 1)==10 && p25ba_pad_alert(255, 0, 0, 1, 18, 1)==10) ? 1 : 0) in
  // 1004: negative or oversized padding -> record_overflow (22)
  let s = wr(s, 91, (p25ba_pad_alert(23, -1, 0, 16, 33, 1)==22 && p25ba_pad_alert(23, 16385, 0, 0, 16640, 1)==22) ? 1 : 0) in
  // 1005: negative or oversized inner plaintext (>16384 B) -> record_overflow (22)
  let s = wr(s, 92, (p25ba_pad_alert(23, 0, 0, -1, 16, 1)==22 && p25ba_pad_alert(23, 0, 0, 16385, 16640, 1)==22) ? 1 : 0) in
  // 1006: pt_len + 1 + pad_len > 16640 -> record_overflow (22)
  let s = wr(s, 93, (p25ba_pad_alert(23, 256, 0, 16384, 16640, 1)==22 && p25ba_pad_alert(23, 255, 0, 16384, 16640, 1)==0) ? 1 : 0) in
  // 1007: ciphertext shorter than AEAD tag (15 B) -> record_overflow (22)
  let s = wr(s, 94, (p25ba_pad_alert(23, 0, 0, 0, 15, 1)==22 && p25ba_pad_alert(23, 0, 0, 0, 16, 1)==0) ? 1 : 0) in
  // 1008: ciphertext exceeds TLS 1.3 limit (16641 B) -> record_overflow (22)
  wr(s, 95, (p25ba_pad_alert(23, 0, 0, 16384, 16641, 1)==22) ? 1 : 0);

// KeyUpdate boundary & epoch/sequence wraparound guard (RFC 8446 §4.6.3 & §5.3)
/// Implements p25bb ku epoch alert (6 args) -> int.
fn p25bb_ku_epoch_alert(gen:int, max_gen:int, req_type:int, post_hs:int, seq_near_max:int, wrap_ok:int) -> int =
  (post_hs == 0) ? 10 :
  (req_type != 0 && req_type != 1) ? 47 :
  (gen < 0 || max_gen < 1 || gen >= max_gen) ? 80 :
  (seq_near_max != 0 && wrap_ok == 0) ? 80 : 0;

// NewSessionTicket lifetime clamping (<=604800s) & 0-RTT ticket-age freshness/replay guard (RFC 8446 §4.6.1, §8.3)
/// Implements p25bb ticket age alert (6 args) -> int.
fn p25bb_ticket_age_alert(lifetime:int, age_add_ok:int, obf_age:int, server_age:int, skew_limit:int, replay_hit:int) -> int =
  (lifetime <= 0 || lifetime > 604800) ? 47 :
  (age_add_ok == 0 || replay_hit != 0) ? 47 :
  (obf_age < 0 || server_age < 0 || skew_limit < 0 || skew_limit > 10000) ? 47 :
  ((obf_age - server_age) > skew_limit || (server_age - obf_age) > skew_limit) ? 47 : 0;

/// Executes run g52a (1 arg) -> ints.
fn run_g52a(s:ints) -> ints =
  // 1009: valid KeyUpdate update_not_requested (0) at generation 0
  let s = wr(s, 96, (p25bb_ku_epoch_alert(0, 64, 0, 1, 0, 0)==0) ? 1 : 0) in
  // 1010: valid KeyUpdate update_requested (1) at max_gen - 1
  let s = wr(s, 97, (p25bb_ku_epoch_alert(63, 64, 1, 1, 0, 0)==0) ? 1 : 0) in
  // 1011: KeyUpdate before handshake Finished -> unexpected_message (10)
  let s = wr(s, 98, (p25bb_ku_epoch_alert(0, 64, 0, 0, 0, 0)==10) ? 1 : 0) in
  // 1012: KeyUpdate invalid update_requested (2, -1) -> illegal_parameter (47)
  let s = wr(s, 99, (p25bb_ku_epoch_alert(0, 64, 2, 1, 0, 0)==47 && p25bb_ku_epoch_alert(0, 64, -1, 1, 0, 0)==47) ? 1 : 0) in
  // 1013: KeyUpdate negative generation -> internal_error (80)
  let s = wr(s, 100, (p25bb_ku_epoch_alert(-1, 64, 0, 1, 0, 0)==80) ? 1 : 0) in
  // 1014: KeyUpdate invalid max_gen (0) -> internal_error (80)
  let s = wr(s, 101, (p25bb_ku_epoch_alert(0, 0, 0, 1, 0, 0)==80) ? 1 : 0) in
  // 1015: KeyUpdate generation exhaustion (gen == max_gen and gen > max_gen) -> internal_error (80)
  let s = wr(s, 102, (p25bb_ku_epoch_alert(64, 64, 0, 1, 0, 0)==80 && p25bb_ku_epoch_alert(65, 64, 0, 1, 0, 0)==80) ? 1 : 0) in
  // 1016: record sequence near wrap without rekey -> internal_error (80)
  let s = wr(s, 103, (p25bb_ku_epoch_alert(1, 64, 1, 1, 1, 0)==80) ? 1 : 0) in
  // 1017: record sequence near wrap with rekey -> 0
  let s = wr(s, 104, (p25bb_ku_epoch_alert(1, 64, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 1018: max_gen=1 allows only gen=0, rejects gen=1
  wr(s, 105, (p25bb_ku_epoch_alert(0, 1, 0, 1, 0, 0)==0 && p25bb_ku_epoch_alert(1, 1, 0, 1, 0, 0)==80) ? 1 : 0);

/// Executes run g52b (1 arg) -> ints.
fn run_g52b(s:ints) -> ints =
  // 1019: valid 1-hour ticket (3600s) with exact matching age
  let s = wr(s, 106, (p25bb_ticket_age_alert(3600, 1, 5000, 5000, 10000, 0)==0) ? 1 : 0) in
  // 1020: valid max 7-day ticket (604800s) at exact skew boundary (+10000 / -10000)
  let s = wr(s, 107, (p25bb_ticket_age_alert(604800, 1, 20000, 10000, 10000, 0)==0 && p25bb_ticket_age_alert(604800, 1, 10000, 20000, 10000, 0)==0) ? 1 : 0) in
  // 1021: zero/negative ticket lifetime -> illegal_parameter (47)
  let s = wr(s, 108, (p25bb_ticket_age_alert(0, 1, 100, 100, 5000, 0)==47 && p25bb_ticket_age_alert(-1, 1, 100, 100, 5000, 0)==47) ? 1 : 0) in
  // 1022: ticket lifetime exceeds RFC 8446 7-day cap (604801s) -> illegal_parameter (47)
  let s = wr(s, 109, (p25bb_ticket_age_alert(604801, 1, 100, 100, 5000, 0)==47) ? 1 : 0) in
  // 1023: missing/zero ticket_age_add -> illegal_parameter (47)
  let s = wr(s, 110, (p25bb_ticket_age_alert(3600, 0, 100, 100, 5000, 0)==47) ? 1 : 0) in
  // 1024: 0-RTT ticket replay ring hit -> illegal_parameter (47)
  let s = wr(s, 111, (p25bb_ticket_age_alert(3600, 1, 100, 100, 5000, 1)==47) ? 1 : 0) in
  // 1025: negative obf_age or server_age -> illegal_parameter (47)
  let s = wr(s, 112, (p25bb_ticket_age_alert(3600, 1, -1, 100, 5000, 0)==47 && p25bb_ticket_age_alert(3600, 1, 100, -1, 5000, 0)==47) ? 1 : 0) in
  // 1026: invalid skew_limit (-1 or 10001) -> illegal_parameter (47)
  let s = wr(s, 113, (p25bb_ticket_age_alert(3600, 1, 100, 100, -1, 0)==47 && p25bb_ticket_age_alert(3600, 1, 100, 100, 10001, 0)==47) ? 1 : 0) in
  // 1027: client ticket age ahead of server beyond skew -> illegal_parameter (47)
  let s = wr(s, 114, (p25bb_ticket_age_alert(3600, 1, 20001, 10000, 10000, 0)==47) ? 1 : 0) in
  // 1028: client ticket age behind server beyond skew -> illegal_parameter (47)
  wr(s, 115, (p25bb_ticket_age_alert(3600, 1, 10000, 20001, 10000, 0)==47) ? 1 : 0);

/// Executes sum step (2 args) -> ints.
fn sum_step(s:ints, i:int) -> ints =
  let ok = rd(s, 16 + i) in
  let p = rd(s, 1) + (ok == 1 ? 1 : 0) in
  let f = rd(s, 3) + (ok == 1 ? 0 : 1) in
  let g48 = (i < 20 && ok != 1) ? 0 : rd(s, 4) in
  let g49 = (i >= 20 && i < 40 && ok != 1) ? 0 : rd(s, 6) in
  let g50 = (i >= 40 && i < 60 && ok != 1) ? 0 : rd(s, 7) in
  let g51 = (i >= 60 && i < 80 && ok != 1) ? 0 : rd(s, 8) in
  let g52 = (i >= 80 && ok != 1) ? 0 : rd(s, 9) in
  wr(wr(wr(wr(wr(wr(wr(s, 1, p), 3, f), 4, g48), 6, g49), 7, g50), 8, g51), 9, g52);

/// Implements acc (3 args) -> ints.
fn acc(s:ints, gslot:int, ok:int) -> ints =
  let p = rd(s, 1) + (ok == 1 ? 1 : 0) in
  let f = rd(s, 3) + (ok == 1 ? 0 : 1) in
  let g = (ok == 1) ? rd(s, gslot) : 0 in
  wr(wr(wr(s, 1, p), 3, f), gslot, g);

// ALPN (RFC 7301) & SNI (RFC 6066) canonicalization guard
/// Implements p25bc alpn sni alert (6 args) -> int.
fn p25bc_alpn_sni_alert(sni_ok:int, sni_len:int, sni_canon:int, alpn_offered:int, alpn_len:int, alpn_match:int) -> int =
  (sni_len < 0 || sni_len > 255 || alpn_len < 0 || alpn_len > 255) ? 50 :
  (sni_len > 0 && (sni_ok == 0 || sni_canon == 0)) ? 112 :
  (alpn_offered == 0 && alpn_len > 0) ? 110 :
  (alpn_offered == 1 && alpn_len > 0 && alpn_match == 0) ? 120 : 0;

// signature_algorithms downgrade & CertificateVerify transcript/scheme guard (RFC 8446 §4.4.3)
// schemes: 1027=ecdsa_secp256r1_sha256, 2055=ed25519, 513=rsa_pkcs1_sha1, 1025=rsa_pkcs1_sha256
// cert_key_kind: 1=ECDSA_P256, 2=Ed25519, 3=RSA
/// Implements p25bc sig cv alert (6 args) -> int.
fn p25bc_sig_cv_alert(scheme:int, min_tier:int, cert_key_kind:int, transcript_ok:int, sig_ok:int, is_tls13:int) -> int =
  (is_tls13 == 1 && (scheme == 513 || scheme == 1025)) ? 47 :
  (scheme != 1027 && scheme != 2055) ? 47 :
  (min_tier == 2 && scheme != 2055) ? 71 :
  (scheme == 1027 && cert_key_kind != 1) ? 47 :
  (scheme == 2055 && cert_key_kind != 2) ? 47 :
  (transcript_ok == 0 || sig_ok == 0) ? 51 : 0;

/// Executes run g53a (1 arg) -> ints.
fn run_g53a(s:ints) -> ints =
  // 1029: valid canonical SNI + matching ALPN (h2)
  let s = acc(s, 10, (p25bc_alpn_sni_alert(1, 11, 1, 1, 2, 1)==0) ? 1 : 0) in
  // 1030: valid no-SNI + no-ALPN
  let s = acc(s, 10, (p25bc_alpn_sni_alert(1, 0, 1, 0, 0, 0)==0) ? 1 : 0) in
  // 1031: max valid SNI (255) & ALPN (255)
  let s = acc(s, 10, (p25bc_alpn_sni_alert(1, 255, 1, 1, 255, 1)==0) ? 1 : 0) in
  // 1032: oversized/negative SNI length -> decode_error (50)
  let s = acc(s, 10, (p25bc_alpn_sni_alert(1, -1, 1, 0, 0, 0)==50 && p25bc_alpn_sni_alert(1, 256, 1, 0, 0, 0)==50) ? 1 : 0) in
  // 1033: oversized/negative ALPN length -> decode_error (50)
  let s = acc(s, 10, (p25bc_alpn_sni_alert(1, 11, 1, 1, -1, 1)==50 && p25bc_alpn_sni_alert(1, 11, 1, 1, 256, 1)==50) ? 1 : 0) in
  // 1034: non-canonical SNI (uppercase / trailing dot / IP literal) -> unrecognized_name (112)
  let s = acc(s, 10, (p25bc_alpn_sni_alert(1, 11, 0, 1, 2, 1)==112) ? 1 : 0) in
  // 1035: unrecognized SNI host -> unrecognized_name (112)
  let s = acc(s, 10, (p25bc_alpn_sni_alert(0, 11, 1, 1, 2, 1)==112) ? 1 : 0) in
  // 1036: unoffered ALPN sent by server -> unsupported_extension (110)
  let s = acc(s, 10, (p25bc_alpn_sni_alert(1, 11, 1, 0, 2, 1)==110) ? 1 : 0) in
  // 1037: ALPN protocol mismatch -> no_application_protocol (120)
  let s = acc(s, 10, (p25bc_alpn_sni_alert(1, 11, 1, 1, 2, 0)==120) ? 1 : 0) in
  // 1038: empty ALPN offered with valid SNI -> 0
  acc(s, 10, (p25bc_alpn_sni_alert(1, 11, 1, 1, 0, 0)==0) ? 1 : 0);

/// Executes run g53b (1 arg) -> ints.
fn run_g53b(s:ints) -> ints =
  // 1039: valid TLS 1.3 Ed25519 CertificateVerify
  let s = acc(s, 10, (p25bc_sig_cv_alert(2055, 2, 2, 1, 1, 1)==0) ? 1 : 0) in
  // 1040: valid TLS 1.3 ECDSA P-256 SHA-256 CertificateVerify (min_tier=1)
  let s = acc(s, 10, (p25bc_sig_cv_alert(1027, 1, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 1041: legacy rsa_pkcs1_sha1 (0x0201) forbidden in TLS 1.3 -> illegal_parameter (47)
  let s = acc(s, 10, (p25bc_sig_cv_alert(513, 1, 3, 1, 1, 1)==47) ? 1 : 0) in
  // 1042: legacy rsa_pkcs1_sha256 (0x0401) forbidden in TLS 1.3 CV -> illegal_parameter (47)
  let s = acc(s, 10, (p25bc_sig_cv_alert(1025, 1, 3, 1, 1, 1)==47) ? 1 : 0) in
  // 1043: unknown signature scheme -> illegal_parameter (47)
  let s = acc(s, 10, (p25bc_sig_cv_alert(9999, 1, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 1044: downgrade ECDSA P-256 when policy requires Ed25519 -> insufficient_security (71)
  let s = acc(s, 10, (p25bc_sig_cv_alert(1027, 2, 1, 1, 1, 1)==71) ? 1 : 0) in
  // 1045: ECDSA P-256 scheme paired with Ed25519/RSA cert key -> illegal_parameter (47)
  let s = acc(s, 10, (p25bc_sig_cv_alert(1027, 1, 2, 1, 1, 1)==47 && p25bc_sig_cv_alert(1027, 1, 3, 1, 1, 1)==47) ? 1 : 0) in
  // 1046: Ed25519 scheme paired with ECDSA/RSA cert key -> illegal_parameter (47)
  let s = acc(s, 10, (p25bc_sig_cv_alert(2055, 2, 1, 1, 1, 1)==47 && p25bc_sig_cv_alert(2055, 2, 3, 1, 1, 1)==47) ? 1 : 0) in
  // 1047: CertificateVerify transcript hash binding mismatch -> decrypt_error (51)
  let s = acc(s, 10, (p25bc_sig_cv_alert(2055, 2, 2, 0, 1, 1)==51) ? 1 : 0) in
  // 1048: CertificateVerify invalid signature -> decrypt_error (51)
  acc(s, 10, (p25bc_sig_cv_alert(2055, 2, 2, 1, 0, 1)==51) ? 1 : 0);

// Post-Handshake Auth (RFC 8446 §4.6.2), OCSP stapling (RFC 6066/6961) & SCT bounds (RFC 9162)
/// Implements p25bd pha ocsp alert (6 args) -> int.
fn p25bd_pha_ocsp_alert(pha_offered:int, ctx_len:int, ctx_uniq:int, ocsp_len:int, ocsp_valid:int, sct_skew_ok:int) -> int =
  (pha_offered == 0 && ctx_len > 0) ? 110 :
  (ctx_len < 0 || ctx_len > 255 || ocsp_len < 0 || ocsp_len > 16384) ? 50 :
  (pha_offered == 1 && (ctx_len == 0 || ctx_uniq == 0)) ? 47 :
  (ocsp_len > 0 && ocsp_valid == 0) ? 114 :
  (sct_skew_ok == 0) ? 45 : 0;

// CloseNotify / truncation attack detection (RFC 8446 §6.1)
/// Implements p25bd close alert (6 args) -> int.
fn p25bd_close_alert(eof_seen:int, close_notify:int, alert_level:int, alert_desc:int, partial_rec:int, post_close_data:int) -> int =
  (partial_rec != 0) ? 50 :
  (eof_seen == 1 && close_notify == 0) ? 10 :
  (close_notify == 1 && post_close_data != 0) ? 10 :
  (close_notify == 1 && (alert_desc != 0 || (alert_level != 1 && alert_level != 2))) ? 47 : 0;

/// Executes run g54a (1 arg) -> ints.
fn run_g54a(s:ints) -> ints =
  // 1049: valid PHA with unique ctx_len=32, valid OCSP (256B), valid SCT
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(1, 32, 1, 256, 1, 1)==0) ? 1 : 0) in
  // 1050: valid no-PHA, no-OCSP, valid SCT
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(0, 0, 1, 0, 1, 1)==0) ? 1 : 0) in
  // 1051: unoffered PHA CertificateRequest -> unsupported_extension (110)
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(0, 16, 1, 0, 1, 1)==110) ? 1 : 0) in
  // 1052: ctx_len bounds (-1, 256) -> decode_error (50)
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(1, -1, 1, 0, 1, 1)==50 && p25bd_pha_ocsp_alert(1, 256, 1, 0, 1, 1)==50) ? 1 : 0) in
  // 1053: empty PHA certificate_request_context -> illegal_parameter (47)
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(1, 0, 1, 0, 1, 1)==47) ? 1 : 0) in
  // 1054: reused PHA certificate_request_context -> illegal_parameter (47)
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(1, 32, 0, 0, 1, 1)==47) ? 1 : 0) in
  // 1055: OCSP length bounds (-1, 16385) -> decode_error (50)
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(1, 16, 1, -1, 1, 1)==50 && p25bd_pha_ocsp_alert(1, 16, 1, 16385, 1, 1)==50) ? 1 : 0) in
  // 1056: invalid/revoked OCSP response -> bad_certificate_status_response (114)
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(1, 16, 1, 512, 0, 1)==114) ? 1 : 0) in
  // 1057: SCT timestamp/log_id outside validity window -> certificate_expired (45)
  let s = acc(s, 11, (p25bd_pha_ocsp_alert(1, 16, 1, 256, 1, 0)==45) ? 1 : 0) in
  // 1058: max valid ctx_len=255 and ocsp_len=16384 -> 0
  acc(s, 11, (p25bd_pha_ocsp_alert(1, 255, 1, 16384, 1, 1)==0) ? 1 : 0);

/// Executes run g54b (1 arg) -> ints.
fn run_g54b(s:ints) -> ints =
  // 1059: clean CloseNotify (warning=1, desc=0) before EOF
  let s = acc(s, 11, (p25bd_close_alert(1, 1, 1, 0, 0, 0)==0) ? 1 : 0) in
  // 1060: clean CloseNotify (fatal=2, desc=0) with active connection
  let s = acc(s, 11, (p25bd_close_alert(0, 1, 2, 0, 0, 0)==0) ? 1 : 0) in
  // 1061: active stream with no EOF and no close_notify -> 0
  let s = acc(s, 11, (p25bd_close_alert(0, 0, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 1062: truncated TLS record mid-frame -> decode_error (50)
  let s = acc(s, 11, (p25bd_close_alert(1, 1, 1, 0, 1, 0)==50) ? 1 : 0) in
  // 1063: partial record without EOF -> decode_error (50)
  let s = acc(s, 11, (p25bd_close_alert(0, 0, 0, 0, 1, 0)==50) ? 1 : 0) in
  // 1064: TCP EOF truncation attack without close_notify -> unexpected_message (10)
  let s = acc(s, 11, (p25bd_close_alert(1, 0, 0, 0, 0, 0)==10) ? 1 : 0) in
  // 1065: trailing data smuggling after close_notify -> unexpected_message (10)
  let s = acc(s, 11, (p25bd_close_alert(1, 1, 1, 0, 0, 1)==10) ? 1 : 0) in
  // 1066: close_notify with non-zero alert_desc -> illegal_parameter (47)
  let s = acc(s, 11, (p25bd_close_alert(1, 1, 1, 80, 0, 0)==47) ? 1 : 0) in
  // 1067: close_notify with invalid alert_level (0 or 3) -> illegal_parameter (47)
  let s = acc(s, 11, (p25bd_close_alert(1, 1, 0, 0, 0, 0)==47 && p25bd_close_alert(1, 1, 3, 0, 0, 0)==47) ? 1 : 0) in
  // 1068: non-EOF post-close data smuggling -> unexpected_message (10)
  acc(s, 11, (p25bd_close_alert(0, 1, 1, 0, 0, 1)==10) ? 1 : 0);

// QUIC transport_parameters validation (RFC 9001 §8.2 & RFC 9000 §18.2)
/// Implements p25be quic tp alert (7 args) -> int.
fn p25be_quic_tp_alert(present:int, is_tls13:int, legacy_ver_ok:int, max_udp:int, ack_exp:int, packed56:int) -> int = let dup_id = packed56 % 1048576, orig_dcid_ok = packed56 / 1048576 in
  (present == 0) ? 109 :
  (is_tls13 == 0 || legacy_ver_ok == 0) ? 70 :
  (dup_id != 0 || orig_dcid_ok == 0) ? 47 :
  (max_udp < 1200 || max_udp > 65527) ? 47 :
  (ack_exp < 0 || ack_exp > 20) ? 47 : 0;

// ECH Outer/Inner ClientHello consistency + GREASE/anti-downgrade sentinel (RFC 8446 §4.1.3, RFC 8701)
/// Implements p25be ech grease alert (6 args) -> int.
fn p25be_ech_grease_alert(outer_inner_match:int, version_ok:int, inner_tls13:int, grease_ok:int, grease_accepted:int, downgrade_sentinel:int) -> int =
  (downgrade_sentinel != 0 || grease_accepted != 0 || grease_ok == 0) ? 47 :
  (version_ok == 0 || inner_tls13 == 0) ? 70 :
  (outer_inner_match == 0) ? 47 : 0;

/// Executes run g55a (1 arg) -> ints.
fn run_g55a(s:ints) -> ints =
  // 1069: valid QUIC transport_parameters (max_udp=1200, ack_exp=3)
  let s = acc(s, 12, (p25be_quic_tp_alert(1, 1, 1, 1200, 3, ((1) * 1048576 + (0)))==0) ? 1 : 0) in
  // 1070: valid upper boundaries (max_udp=65527, ack_exp=20)
  let s = acc(s, 12, (p25be_quic_tp_alert(1, 1, 1, 65527, 20, ((1) * 1048576 + (0)))==0) ? 1 : 0) in
  // 1071: missing quic_transport_parameters extension -> missing_extension (109)
  let s = acc(s, 12, (p25be_quic_tp_alert(0, 1, 1, 1200, 3, ((1) * 1048576 + (0)))==109) ? 1 : 0) in
  // 1072: non-TLS 1.3 QUIC handshake -> protocol_version (70)
  let s = acc(s, 12, (p25be_quic_tp_alert(1, 0, 1, 1200, 3, ((1) * 1048576 + (0)))==70) ? 1 : 0) in
  // 1073: legacy version downgrade in QUIC -> protocol_version (70)
  let s = acc(s, 12, (p25be_quic_tp_alert(1, 1, 0, 1200, 3, ((1) * 1048576 + (0)))==70) ? 1 : 0) in
  // 1074: duplicate transport parameter ID -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_quic_tp_alert(1, 1, 1, 1200, 3, ((1) * 1048576 + (1)))==47) ? 1 : 0) in
  // 1075: missing/mismatched original_destination_connection_id -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_quic_tp_alert(1, 1, 1, 1200, 3, ((0) * 1048576 + (0)))==47) ? 1 : 0) in
  // 1076: max_udp_payload_size below 1200 -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_quic_tp_alert(1, 1, 1, 1199, 3, ((1) * 1048576 + (0)))==47) ? 1 : 0) in
  // 1077: max_udp_payload_size above 65527 -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_quic_tp_alert(1, 1, 1, 65528, 3, ((1) * 1048576 + (0)))==47) ? 1 : 0) in
  // 1078: ack_delay_exponent outside 0..20 (-1, 21) -> illegal_parameter (47)
  acc(s, 12, (p25be_quic_tp_alert(1, 1, 1, 1200, -1, ((1) * 1048576 + (0)))==47 && p25be_quic_tp_alert(1, 1, 1, 1200, 21, ((1) * 1048576 + (0)))==47) ? 1 : 0);

/// Executes run g55b (1 arg) -> ints.
fn run_g55b(s:ints) -> ints =
  // 1079: valid ECH outer/inner consistency, TLS 1.3, GREASE ignored, no downgrade sentinel
  let s = acc(s, 12, (p25be_ech_grease_alert(1, 1, 1, 1, 0, 0)==0) ? 1 : 0) in
  // 1080: RFC 8446 §4.1.3 DOWNGRD\x01 sentinel detected -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_ech_grease_alert(1, 1, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 1081: RFC 8446 §4.1.3 DOWNGRD\x00 sentinel detected -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_ech_grease_alert(1, 1, 1, 1, 0, 2)==47) ? 1 : 0) in
  // 1082: server accepted GREASE cipher/group -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_ech_grease_alert(1, 1, 1, 1, 1, 0)==47) ? 1 : 0) in
  // 1083: malformed GREASE encoding -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_ech_grease_alert(1, 1, 1, 0, 0, 0)==47) ? 1 : 0) in
  // 1084: outer supported_versions mismatch -> protocol_version (70)
  let s = acc(s, 12, (p25be_ech_grease_alert(1, 0, 1, 1, 0, 0)==70) ? 1 : 0) in
  // 1085: ECH inner ClientHello not TLS 1.3 -> protocol_version (70)
  let s = acc(s, 12, (p25be_ech_grease_alert(1, 1, 0, 1, 0, 0)==70) ? 1 : 0) in
  // 1086: ECH outer/inner ClientHello consistency mismatch -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_ech_grease_alert(0, 1, 1, 1, 0, 0)==47) ? 1 : 0) in
  // 1087: combined downgrade sentinel + outer/inner mismatch -> illegal_parameter (47)
  let s = acc(s, 12, (p25be_ech_grease_alert(0, 0, 0, 1, 0, 1)==47) ? 1 : 0) in
  // 1088: valid QUIC ack_exp=0 edge case -> 0
  acc(s, 12, (p25be_quic_tp_alert(1, 1, 1, 1452, 0, ((1) * 1048576 + (0)))==0) ? 1 : 0);

// HelloRetryRequest cookie bounds/binding & stateless retry 3x anti-amplification (RFC 8446 §4.2.2, RFC 9000 §8.1)
/// Implements p25bf hrr cookie alert (6 args) -> int.
fn p25bf_hrr_cookie_alert(cookie_len:int, mac_ok:int, ch2_bind_ok:int, resp_bytes:int, recv_bytes:int, hrr_count:int) -> int =
  (hrr_count > 1) ? 10 :
  (cookie_len < 1 || cookie_len > 65535) ? 50 :
  (mac_ok == 0 || ch2_bind_ok == 0) ? 47 :
  (recv_bytes < 1 || resp_bytes < 0 || resp_bytes > recv_bytes * 3) ? 47 : 0;

// Exported Authenticators (RFC 9261) & Keying Material Exporter label checks (RFC 5705, RFC 8446 §7.5)
/// Implements p25bf ea kme alert (7 args) -> int.
fn p25bf_ea_kme_alert(ea_offered:int, ctx_uniq:int, hs_ctx_len:int, label_len:int, is_exporter:int, packed56:int) -> int = let prefix_ok = packed56 % 1048576, out_len = packed56 / 1048576 in
  (ea_offered == 0 && hs_ctx_len > 0) ? 110 :
  (ctx_uniq == 0 || hs_ctx_len < 0 || hs_ctx_len > 255) ? 47 :
  (label_len < 1 || label_len > 249) ? 50 :
  (is_exporter == 1 && prefix_ok == 0) ? 47 :
  (out_len < 1 || out_len > 65535) ? 47 : 0;

/// Executes run g56a (1 arg) -> ints.
fn run_g56a(s:ints) -> ints =
  // 1089: valid HRR cookie (64B) within 3x anti-amplification budget
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(64, 1, 1, 300, 120, 1)==0) ? 1 : 0) in
  // 1090: valid HRR cookie at exact 3x limit and min/max cookie_len (1, 65535)
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(1, 1, 1, 360, 120, 1)==0 && p25bf_hrr_cookie_alert(65535, 1, 1, 360, 120, 1)==0) ? 1 : 0) in
  // 1091: second HelloRetryRequest forbidden -> unexpected_message (10)
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(64, 1, 1, 200, 120, 2)==10) ? 1 : 0) in
  // 1092: empty HRR cookie (0B) -> decode_error (50)
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(0, 1, 1, 200, 120, 1)==50) ? 1 : 0) in
  // 1093: oversized HRR cookie (65536B) -> decode_error (50)
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(65536, 1, 1, 200, 120, 1)==50) ? 1 : 0) in
  // 1094: forged HRR cookie MAC -> illegal_parameter (47)
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(64, 0, 1, 200, 120, 1)==47) ? 1 : 0) in
  // 1095: ClientHello2 transcript/params binding mismatch -> illegal_parameter (47)
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(64, 1, 0, 200, 120, 1)==47) ? 1 : 0) in
  // 1096: stateless retry exceeds 3x anti-amplification budget (361 > 120*3) -> illegal_parameter (47)
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(64, 1, 1, 361, 120, 1)==47) ? 1 : 0) in
  // 1097: zero received bytes for retry budget -> illegal_parameter (47)
  let s = acc(s, 13, (p25bf_hrr_cookie_alert(64, 1, 1, 100, 0, 1)==47) ? 1 : 0) in
  // 1098: negative response bytes -> illegal_parameter (47)
  acc(s, 13, (p25bf_hrr_cookie_alert(64, 1, 1, -1, 120, 1)==47) ? 1 : 0);

/// Executes run g56b (1 arg) -> ints.
fn run_g56b(s:ints) -> ints =
  // 1099: valid Exported Authenticator + Keying Material Exporter
  let s = acc(s, 13, (p25bf_ea_kme_alert(1, 1, 32, 24, 1, ((32) * 1048576 + (1)))==0) ? 1 : 0) in
  // 1100: valid max label_len=249, hs_ctx_len=255, out_len=65535
  let s = acc(s, 13, (p25bf_ea_kme_alert(1, 1, 255, 249, 1, ((65535) * 1048576 + (1)))==0) ? 1 : 0) in
  // 1101: unoffered Exported Authenticator -> unsupported_extension (110)
  let s = acc(s, 13, (p25bf_ea_kme_alert(0, 1, 16, 24, 1, ((32) * 1048576 + (1)))==110) ? 1 : 0) in
  // 1102: reused EA handshake context -> illegal_parameter (47)
  let s = acc(s, 13, (p25bf_ea_kme_alert(1, 0, 16, 24, 1, ((32) * 1048576 + (1)))==47) ? 1 : 0) in
  // 1103: negative/oversized EA context length (-1, 256) -> illegal_parameter (47)
  let s = acc(s, 13, (p25bf_ea_kme_alert(1, 1, -1, 24, 1, ((32) * 1048576 + (1)))==47 && p25bf_ea_kme_alert(1, 1, 256, 24, 1, ((32) * 1048576 + (1)))==47) ? 1 : 0) in
  // 1104: empty exporter label (0B) -> decode_error (50)
  let s = acc(s, 13, (p25bf_ea_kme_alert(1, 1, 16, 0, 1, ((32) * 1048576 + (1)))==50) ? 1 : 0) in
  // 1105: oversized exporter label (250B > 249) -> decode_error (50)
  let s = acc(s, 13, (p25bf_ea_kme_alert(1, 1, 16, 250, 1, ((32) * 1048576 + (1)))==50) ? 1 : 0) in
  // 1106: disallowed/reserved exporter label prefix -> illegal_parameter (47)
  let s = acc(s, 13, (p25bf_ea_kme_alert(1, 1, 16, 24, 1, ((32) * 1048576 + (0)))==47) ? 1 : 0) in
  // 1107: exporter output length bounds (0, 65536) -> illegal_parameter (47)
  let s = acc(s, 13, (p25bf_ea_kme_alert(1, 1, 16, 24, 1, ((0) * 1048576 + (1)))==47 && p25bf_ea_kme_alert(1, 1, 16, 24, 1, ((65536) * 1048576 + (1)))==47) ? 1 : 0) in
  // 1108: non-exporter label skips prefix check -> 0
  acc(s, 13, (p25bf_ea_kme_alert(0, 1, 0, 12, 0, ((64) * 1048576 + (0)))==0) ? 1 : 0);

// record_size_limit (RFC 8449) & max_fragment_length (RFC 6066 §4) negotiation
/// Implements p25bg rsl mfl alert (5 args) -> int.
fn p25bg_rsl_mfl_alert(rsl_offered:int, rsl_val:int, mfl_offered:int, mfl_code:int, rec_len:int) -> int =
  (rsl_offered == 1 && (rsl_val < 64 || rsl_val > 16385)) ? 47 :
  (mfl_offered == 1 && (mfl_code < 1 || mfl_code > 4)) ? 47 :
  (rsl_offered == 1 && mfl_offered == 1) ? 47 :
  (rsl_offered == 1 && rec_len > rsl_val) ? 22 :
  (rec_len < 0 || rec_len > 16385) ? 22 : 0;

// compress_certificate decompression-bomb bounds (RFC 8879) & PSK binder truncation (RFC 8446 §4.2.11.2)
/// Implements p25bg comp binder alert (7 args) -> int.
fn p25bg_comp_binder_alert(comp_offered:int, comp_len:int, uncomp_len:int, ratio_max:int, binder_len:int, packed56:int) -> int = let hash_len = packed56 % 1048576, psk_offered = packed56 / 1048576 in
  (comp_offered == 0 && comp_len > 0) ? 110 :
  (comp_len > 0 && (uncomp_len <= 0 || uncomp_len > 65536 || uncomp_len > comp_len * ratio_max)) ? 42 :
  (psk_offered == 1 && (hash_len != 32 && hash_len != 48)) ? 47 :
  (psk_offered == 1 && binder_len != hash_len) ? 47 : 0;

/// Executes run g57a (1 arg) -> ints.
fn run_g57a(s:ints) -> ints =
  // 1109: valid RSL=16385 (TLS 1.3 max) with rec_len=16385
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(1, 16385, 0, 0, 16385)==0) ? 1 : 0) in
  // 1110: valid RSL=64 (RFC 8449 min) with rec_len=64
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(1, 64, 0, 0, 64)==0) ? 1 : 0) in
  // 1111: valid MFL codes 1..4 without RSL
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(0, 0, 1, 1, 512)==0 && p25bg_rsl_mfl_alert(0, 0, 1, 4, 4096)==0) ? 1 : 0) in
  // 1112: RSL below 64 -> illegal_parameter (47)
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(1, 63, 0, 0, 32)==47) ? 1 : 0) in
  // 1113: RSL above 16385 -> illegal_parameter (47)
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(1, 16386, 0, 0, 1024)==47) ? 1 : 0) in
  // 1114: invalid MFL code (0, 5) -> illegal_parameter (47)
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(0, 0, 1, 0, 512)==47 && p25bg_rsl_mfl_alert(0, 0, 1, 5, 512)==47) ? 1 : 0) in
  // 1115: simultaneous RSL + MFL conflict -> illegal_parameter (47)
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(1, 1024, 1, 2, 512)==47) ? 1 : 0) in
  // 1116: record exceeds negotiated RSL -> record_overflow (22)
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(1, 1024, 0, 0, 1025)==22) ? 1 : 0) in
  // 1117: negative record length -> record_overflow (22)
  let s = acc(s, 14, (p25bg_rsl_mfl_alert(0, 0, 0, 0, -1)==22) ? 1 : 0) in
  // 1118: record exceeds TLS 1.3 absolute max (16386) -> record_overflow (22)
  acc(s, 14, (p25bg_rsl_mfl_alert(0, 0, 0, 0, 16386)==22) ? 1 : 0);

/// Executes run g57b (1 arg) -> ints.
fn run_g57b(s:ints) -> ints =
  // 1119: valid compressed cert (1000B->4000B, ratio 8) + SHA-256 PSK binder (32B)
  let s = acc(s, 14, (p25bg_comp_binder_alert(1, 1000, 4000, 8, 32, ((1) * 1048576 + (32)))==0) ? 1 : 0) in
  // 1120: valid SHA-384 PSK binder (48B) without cert compression
  let s = acc(s, 14, (p25bg_comp_binder_alert(0, 0, 0, 8, 48, ((1) * 1048576 + (48)))==0) ? 1 : 0) in
  // 1121: unsolicited compress_certificate -> unsupported_extension (110)
  let s = acc(s, 14, (p25bg_comp_binder_alert(0, 500, 2000, 8, 32, ((1) * 1048576 + (32)))==110) ? 1 : 0) in
  // 1122: zero/negative uncompressed cert size -> bad_certificate (42)
  let s = acc(s, 14, (p25bg_comp_binder_alert(1, 500, 0, 8, 32, ((1) * 1048576 + (32)))==42 && p25bg_comp_binder_alert(1, 500, -1, 8, 32, ((1) * 1048576 + (32)))==42) ? 1 : 0) in
  // 1123: uncompressed cert exceeds 65536B cap -> bad_certificate (42)
  let s = acc(s, 14, (p25bg_comp_binder_alert(1, 10000, 65537, 8, 32, ((1) * 1048576 + (32)))==42) ? 1 : 0) in
  // 1124: decompression bomb ratio exceeded (8001 > 1000*8) -> bad_certificate (42)
  let s = acc(s, 14, (p25bg_comp_binder_alert(1, 1000, 8001, 8, 32, ((1) * 1048576 + (32)))==42) ? 1 : 0) in
  // 1125: exact decompression ratio limit (8000 == 1000*8) -> 0
  let s = acc(s, 14, (p25bg_comp_binder_alert(1, 1000, 8000, 8, 32, ((1) * 1048576 + (32)))==0) ? 1 : 0) in
  // 1126: unsupported PSK hash length (16B or 64B) -> illegal_parameter (47)
  let s = acc(s, 14, (p25bg_comp_binder_alert(0, 0, 0, 8, 16, ((1) * 1048576 + (16)))==47 && p25bg_comp_binder_alert(0, 0, 0, 8, 64, ((1) * 1048576 + (64)))==47) ? 1 : 0) in
  // 1127: truncated PSK binder (31B vs 32B) -> illegal_parameter (47)
  let s = acc(s, 14, (p25bg_comp_binder_alert(0, 0, 0, 8, 31, ((1) * 1048576 + (32)))==47) ? 1 : 0) in
  // 1128: padded/oversized PSK binder (49B vs 48B) -> illegal_parameter (47)
  acc(s, 14, (p25bg_comp_binder_alert(0, 0, 0, 8, 49, ((1) * 1048576 + (48)))==47) ? 1 : 0);

// KeyUpdate / request_update flooding & DoS rate guard (RFC 8446 §4.6.3)
/// Implements p25bh ku flood alert (6 args) -> int.
fn p25bh_ku_flood_alert(ku_in_flight:int, max_ku_inflight:int, ku_bytes_since:int, ku_min_bytes:int, req_upd:int, peer_busy:int) -> int =
  (req_upd != 0 && req_upd != 1) ? 47 :
  (max_ku_inflight < 1 || ku_in_flight < 0 || ku_in_flight >= max_ku_inflight) ? 10 :
  (ku_bytes_since < 0 || ku_bytes_since < ku_min_bytes) ? 47 :
  (peer_busy != 0 && req_upd == 1) ? 10 : 0;

// 0-RTT EndOfEarlyData ordering, empty-body & replay guard (RFC 8446 §4.5)
/// Implements p25bh eoed order alert (7 args) -> int.
fn p25bh_eoed_order_alert(early_accepted:int, eoed_seen:int, eoed_len:int, eoed_epoch:int, hs_finished:int, packed56:int) -> int = let data_after_eoed = packed56 % 1048576, replay_seen = packed56 / 1048576 in
  (early_accepted == 0 && eoed_seen == 1) ? 10 :
  (eoed_seen == 1 && eoed_len != 0) ? 50 :
  (eoed_seen == 1 && eoed_epoch != 1) ? 10 :
  (eoed_seen == 1 && hs_finished == 1) ? 10 :
  (early_accepted == 1 && eoed_seen == 0 && hs_finished == 1) ? 10 :
  (data_after_eoed != 0 || replay_seen != 0) ? 10 : 0;

/// Executes run g58a (1 arg) -> ints.
fn run_g58a(s:ints) -> ints =
  // 1129: valid KeyUpdate update_not_requested (0) under flood cap
  let s = acc(s, 15, (p25bh_ku_flood_alert(0, 4, 4096, 1024, 0, 0)==0) ? 1 : 0) in
  // 1130: valid KeyUpdate update_requested (1) when peer idle
  let s = acc(s, 15, (p25bh_ku_flood_alert(3, 4, 1024, 1024, 1, 0)==0) ? 1 : 0) in
  // 1131: invalid request_update (2, -1) -> illegal_parameter (47)
  let s = acc(s, 15, (p25bh_ku_flood_alert(0, 4, 4096, 1024, 2, 0)==47 && p25bh_ku_flood_alert(0, 4, 4096, 1024, -1, 0)==47) ? 1 : 0) in
  // 1132: invalid max_ku_inflight (0) -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_ku_flood_alert(0, 0, 4096, 1024, 0, 0)==10) ? 1 : 0) in
  // 1133: negative ku_in_flight -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_ku_flood_alert(-1, 4, 4096, 1024, 0, 0)==10) ? 1 : 0) in
  // 1134: KeyUpdate flood (ku_in_flight == max_ku_inflight) -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_ku_flood_alert(4, 4, 4096, 1024, 0, 0)==10) ? 1 : 0) in
  // 1135: rapid KeyUpdate below min byte interval -> illegal_parameter (47)
  let s = acc(s, 15, (p25bh_ku_flood_alert(0, 4, 1023, 1024, 0, 0)==47) ? 1 : 0) in
  // 1136: negative ku_bytes_since -> illegal_parameter (47)
  let s = acc(s, 15, (p25bh_ku_flood_alert(0, 4, -1, 1024, 0, 0)==47) ? 1 : 0) in
  // 1137: nested update_requested while peer busy -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_ku_flood_alert(0, 4, 4096, 1024, 1, 1)==10) ? 1 : 0) in
  // 1138: update_not_requested allowed while peer busy -> 0
  acc(s, 15, (p25bh_ku_flood_alert(0, 4, 4096, 1024, 0, 1)==0) ? 1 : 0);

/// Executes run g58b (1 arg) -> ints.
fn run_g58b(s:ints) -> ints =
  // 1139: valid EndOfEarlyData (0-RTT accepted, 0B, epoch=1, before Finished)
  let s = acc(s, 15, (p25bh_eoed_order_alert(1, 1, 0, 1, 0, ((0) * 1048576 + (0)))==0) ? 1 : 0) in
  // 1140: valid no-0-RTT finished handshake
  let s = acc(s, 15, (p25bh_eoed_order_alert(0, 0, 0, 0, 1, ((0) * 1048576 + (0)))==0) ? 1 : 0) in
  // 1141: EndOfEarlyData when 0-RTT not accepted -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_eoed_order_alert(0, 1, 0, 1, 0, ((0) * 1048576 + (0)))==10) ? 1 : 0) in
  // 1142: non-empty EndOfEarlyData body (1B) -> decode_error (50)
  let s = acc(s, 15, (p25bh_eoed_order_alert(1, 1, 1, 1, 0, ((0) * 1048576 + (0)))==50) ? 1 : 0) in
  // 1143: negative EndOfEarlyData body length -> decode_error (50)
  let s = acc(s, 15, (p25bh_eoed_order_alert(1, 1, -1, 1, 0, ((0) * 1048576 + (0)))==50) ? 1 : 0) in
  // 1144: EndOfEarlyData on wrong epoch (0 or 2) -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_eoed_order_alert(1, 1, 0, 0, 0, ((0) * 1048576 + (0)))==10 && p25bh_eoed_order_alert(1, 1, 0, 2, 0, ((0) * 1048576 + (0)))==10) ? 1 : 0) in
  // 1145: EndOfEarlyData after Finished -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_eoed_order_alert(1, 1, 0, 1, 1, ((0) * 1048576 + (0)))==10) ? 1 : 0) in
  // 1146: missing EndOfEarlyData before Finished when 0-RTT accepted -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_eoed_order_alert(1, 0, 0, 1, 1, ((0) * 1048576 + (0)))==10) ? 1 : 0) in
  // 1147: 0-RTT data sent after EndOfEarlyData -> unexpected_message (10)
  let s = acc(s, 15, (p25bh_eoed_order_alert(1, 1, 0, 1, 0, ((0) * 1048576 + (1)))==10) ? 1 : 0) in
  // 1148: replayed EndOfEarlyData -> unexpected_message (10)
  acc(s, 15, (p25bh_eoed_order_alert(1, 1, 0, 1, 0, ((1) * 1048576 + (0)))==10) ? 1 : 0);

// Post-Handshake Auth CertificateRequest guards (RFC 8446 §4.6.2)
/// Implements p25bi pha ctx alert (7 args) -> int.
fn p25bi_pha_ctx_alert(pha_neg:int, post_hs:int, ctx_len:int, ctx_uniq:int, in_flight_req:int, packed56:int) -> int = let max_req = packed56 % 1048576, sig_algs_ok = packed56 / 1048576 in
  (post_hs == 1 && pha_neg == 0) ? 10 :
  (ctx_len < 0 || ctx_len > 255) ? 50 :
  (post_hs == 1 && (ctx_len == 0 || ctx_uniq == 0)) ? 47 :
  (max_req < 1 || in_flight_req < 0 || in_flight_req >= max_req) ? 10 :
  (sig_algs_ok == 0) ? 109 : 0;

// server_name / ALPN / early_data cross-message consistency (RFC 6066 §3, RFC 7301, RFC 8446 §4.2.10)
/// Implements p25bi alpn sni ed alert (7 args) -> int.
fn p25bi_alpn_sni_ed_alert(sni_in_ch2:int, sni_match:int, alpn_in_ee:int, alpn_in_ch:int, ed_in_ee:int, packed56:int) -> int = let ed_in_ch = packed56 % 1048576, ed_len_ok = packed56 / 1048576 in
  (sni_in_ch2 == 1 && sni_match == 0) ? 47 :
  (alpn_in_ee == 1 && alpn_in_ch == 0) ? 110 :
  (ed_in_ee == 1 && ed_in_ch == 0) ? 110 :
  (ed_in_ee == 1 && ed_len_ok == 0) ? 50 : 0;

/// Executes run g59a (1 arg) -> ints.
fn run_g59a(s:ints) -> ints =
  // 1149: valid PHA CertReq (ctx_len=16, unique, under cap, sig_algs present)
  let s = acc(s, 116, (p25bi_pha_ctx_alert(1, 1, 16, 1, 0, ((1) * 1048576 + (4)))==0) ? 1 : 0) in
  // 1150: valid in-handshake CertReq (empty ctx allowed when post_hs=0)
  let s = acc(s, 116, (p25bi_pha_ctx_alert(0, 0, 0, 1, 0, ((1) * 1048576 + (4)))==0) ? 1 : 0) in
  // 1151: valid PHA max ctx_len=255 at in_flight=max_req-1
  let s = acc(s, 116, (p25bi_pha_ctx_alert(1, 1, 255, 1, 3, ((1) * 1048576 + (4)))==0) ? 1 : 0) in
  // 1152: unsolicited post-handshake CertReq (pha_neg=0) -> unexpected_message (10)
  let s = acc(s, 116, (p25bi_pha_ctx_alert(0, 1, 16, 1, 0, ((1) * 1048576 + (4)))==10) ? 1 : 0) in
  // 1153: ctx_len bounds (-1, 256) -> decode_error (50)
  let s = acc(s, 116, (p25bi_pha_ctx_alert(1, 1, -1, 1, 0, ((1) * 1048576 + (4)))==50 && p25bi_pha_ctx_alert(1, 1, 256, 1, 0, ((1) * 1048576 + (4)))==50) ? 1 : 0) in
  // 1154: empty post-handshake context -> illegal_parameter (47)
  let s = acc(s, 116, (p25bi_pha_ctx_alert(1, 1, 0, 1, 0, ((1) * 1048576 + (4)))==47) ? 1 : 0) in
  // 1155: reused post-handshake context -> illegal_parameter (47)
  let s = acc(s, 116, (p25bi_pha_ctx_alert(1, 1, 16, 0, 0, ((1) * 1048576 + (4)))==47) ? 1 : 0) in
  // 1156: CertReq flooding (in_flight == max_req) -> unexpected_message (10)
  let s = acc(s, 116, (p25bi_pha_ctx_alert(1, 1, 16, 1, 4, ((1) * 1048576 + (4)))==10) ? 1 : 0) in
  // 1157: invalid max_req (0) or negative in_flight -> unexpected_message (10)
  let s = acc(s, 116, (p25bi_pha_ctx_alert(1, 1, 16, 1, 0, ((1) * 1048576 + (0)))==10 && p25bi_pha_ctx_alert(1, 1, 16, 1, -1, ((1) * 1048576 + (4)))==10) ? 1 : 0) in
  // 1158: missing signature_algorithms in CertReq -> missing_extension (109)
  acc(s, 116, (p25bi_pha_ctx_alert(1, 1, 16, 1, 0, ((0) * 1048576 + (4)))==109) ? 1 : 0);

/// Executes run g59b (1 arg) -> ints.
fn run_g59b(s:ints) -> ints =
  // 1159: valid SNI match in CH2, offered ALPN & empty early_data in EE
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(1, 1, 1, 1, 1, ((1) * 1048576 + (1)))==0) ? 1 : 0) in
  // 1160: valid no-CH2, no-ALPN, no-early_data
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(0, 0, 0, 0, 0, ((0) * 1048576 + (0)))==0) ? 1 : 0) in
  // 1161: SNI changed between CH1 and CH2 after HRR -> illegal_parameter (47)
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(1, 0, 1, 1, 0, ((1) * 1048576 + (0)))==47) ? 1 : 0) in
  // 1162: unoffered ALPN in EncryptedExtensions -> unsupported_extension (110)
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(0, 1, 1, 0, 0, ((1) * 1048576 + (0)))==110) ? 1 : 0) in
  // 1163: unoffered early_data in EncryptedExtensions -> unsupported_extension (110)
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(0, 1, 1, 1, 1, ((1) * 1048576 + (0)))==110) ? 1 : 0) in
  // 1164: non-empty early_data extension in EE -> decode_error (50)
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(0, 1, 1, 1, 1, ((0) * 1048576 + (1)))==50) ? 1 : 0) in
  // 1165: offered ALPN/early_data omitted by server (graceful rejection) -> 0
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(0, 1, 0, 1, 0, ((0) * 1048576 + (1)))==0) ? 1 : 0) in
  // 1166: CH2 SNI mismatch takes precedence over unoffered ALPN -> illegal_parameter (47)
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(1, 0, 1, 0, 1, ((0) * 1048576 + (0)))==47) ? 1 : 0) in
  // 1167: unoffered ALPN takes precedence over non-empty early_data -> unsupported_extension (110)
  let s = acc(s, 116, (p25bi_alpn_sni_ed_alert(1, 1, 1, 0, 1, ((0) * 1048576 + (1)))==110) ? 1 : 0) in
  // 1168: valid CH2 SNI match with early_data declined -> 0
  acc(s, 116, (p25bi_alpn_sni_ed_alert(1, 1, 1, 1, 0, ((0) * 1048576 + (1)))==0) ? 1 : 0);

// supported_versions & downgrade sentinel validation (RFC 8446 §4.1.3, §4.2.1)
// 772 = 0x0304 (TLS 1.3), 771 = 0x0303 (legacy_version TLS 1.2)
/// Implements p25bj sv downgrade alert (5 args) -> int.
fn p25bj_sv_downgrade_alert(sv_present:int, sv_val:int, legacy_ver:int, sentinel:int, ch_ver_list_ok:int) -> int =
  (sv_present == 0) ? 109 :
  (ch_ver_list_ok == 0) ? 50 :
  (sv_val != 772) ? 70 :
  (legacy_ver != 771 || sentinel != 0) ? 47 : 0;

// psk_key_exchange_modes / key_share group mismatch & duplicate share guards (RFC 8446 §4.2.8, §4.2.9)
/// Implements p25bj psk ks alert (6 args) -> int.
fn p25bj_psk_ks_alert(psk_mode:int, psk_offered:int, ks_dup:int, ks_group:int, ks_offered_match:int, hrr_same_group:int) -> int =
  (psk_offered == 1 && (psk_mode != 1)) ? 47 :
  (ks_dup != 0 || ks_offered_match == 0 || hrr_same_group != 0) ? 47 :
  (ks_group != 29 && ks_group != 23 && ks_group != 4588) ? 47 : 0;

/// Executes run g60a (1 arg) -> ints.
fn run_g60a(s:ints) -> ints =
  // 1169: valid TLS 1.3 supported_versions=0x0304, legacy_version=0x0303, no sentinel
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(1, 772, 771, 0, 1)==0) ? 1 : 0) in
  // 1170: missing supported_versions -> missing_extension (109)
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(0, 772, 771, 0, 1)==109) ? 1 : 0) in
  // 1171: malformed supported_versions list -> decode_error (50)
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(1, 772, 771, 0, 0)==50) ? 1 : 0) in
  // 1172: downgrade to TLS 1.2 (0x0303=771) -> protocol_version (70)
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(1, 771, 771, 0, 1)==70) ? 1 : 0) in
  // 1173: downgrade to TLS 1.1 (0x0302=770) or 1.0 (0x0301=769) -> protocol_version (70)
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(1, 770, 771, 0, 1)==70 && p25bj_sv_downgrade_alert(1, 769, 771, 0, 1)==70) ? 1 : 0) in
  // 1174: invalid legacy_version (0x0304 or 0x0302) -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(1, 772, 772, 0, 1)==47 && p25bj_sv_downgrade_alert(1, 772, 770, 0, 1)==47) ? 1 : 0) in
  // 1175: RFC 8446 §4.1.3 DOWNGRD\x01 sentinel -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(1, 772, 771, 1, 1)==47) ? 1 : 0) in
  // 1176: RFC 8446 §4.1.3 DOWNGRD\x00 sentinel -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(1, 772, 771, 2, 1)==47) ? 1 : 0) in
  // 1177: missing supported_versions takes precedence over sentinel -> missing_extension (109)
  let s = acc(s, 117, (p25bj_sv_downgrade_alert(0, 771, 770, 1, 0)==109) ? 1 : 0) in
  // 1178: draft TLS 1.3 version (0x7f1c) rejected -> protocol_version (70)
  acc(s, 117, (p25bj_sv_downgrade_alert(1, 32540, 771, 0, 1)==70) ? 1 : 0);

/// Executes run g60b (1 arg) -> ints.
fn run_g60b(s:ints) -> ints =
  // 1179: valid psk_dhe_ke (1) with X25519 (29) key_share
  let s = acc(s, 117, (p25bj_psk_ks_alert(1, 1, 0, 29, 1, 0)==0) ? 1 : 0) in
  // 1180: valid no-PSK with secp256r1 (23) and X25519MLKEM768 (4588)
  let s = acc(s, 117, (p25bj_psk_ks_alert(0, 0, 0, 23, 1, 0)==0 && p25bj_psk_ks_alert(0, 0, 0, 4588, 1, 0)==0) ? 1 : 0) in
  // 1181: policy forbids psk_ke (0) without forward secrecy -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_psk_ks_alert(0, 1, 0, 29, 1, 0)==47) ? 1 : 0) in
  // 1182: unknown psk_key_exchange_modes value (2) -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_psk_ks_alert(2, 1, 0, 29, 1, 0)==47) ? 1 : 0) in
  // 1183: duplicate key_share entry -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_psk_ks_alert(1, 1, 1, 29, 1, 0)==47) ? 1 : 0) in
  // 1184: server selected unoffered key_share group -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_psk_ks_alert(1, 1, 0, 29, 0, 0)==47) ? 1 : 0) in
  // 1185: HRR requested group already sent in CH1 -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_psk_ks_alert(1, 1, 0, 29, 1, 1)==47) ? 1 : 0) in
  // 1186: unsupported/legacy named group (ffdhe2048=256) -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_psk_ks_alert(1, 1, 0, 256, 1, 0)==47) ? 1 : 0) in
  // 1187: deprecated/unknown group (0) -> illegal_parameter (47)
  let s = acc(s, 117, (p25bj_psk_ks_alert(0, 0, 0, 0, 1, 0)==47) ? 1 : 0) in
  // 1188: valid psk_dhe_ke with hybrid X25519MLKEM768 (4588) -> 0
  acc(s, 117, (p25bj_psk_ks_alert(1, 1, 0, 4588, 1, 0)==0) ? 1 : 0);

// certificate_authorities / oid_filters / signature_algorithms_cert bounds & downgrade (RFC 8446 §4.2.3-§4.2.5)
/// Implements p25bk ca oid sac alert (6 args) -> int.
fn p25bk_ca_oid_sac_alert(ca_len:int, oid_len:int, sac_len:int, sac_dup:int, sac_has_weak:int, in_cert_req:int) -> int =
  (ca_len < 0 || ca_len > 65535 || oid_len < 0 || oid_len > 65535) ? 50 :
  (oid_len > 0 && in_cert_req == 0) ? 110 :
  (sac_len < 2 || sac_len > 64 || (sac_len % 2) != 0) ? 50 :
  (sac_dup != 0) ? 47 :
  (sac_has_weak != 0) ? 71 : 0;

// status_request (OCSP) & signed_certificate_timestamp replay/truncation checks (RFC 6066 §8, RFC 6962/9162)
/// Implements p25bk ocsp sct alert (7 args) -> int.
fn p25bk_ocsp_sct_alert(sr_offered:int, sr_type:int, ocsp_len:int, sct_offered:int, sct_len:int, packed56:int) -> int = let sct_count = packed56 % 1048576, sct_dup = packed56 / 1048576 in
  (sr_offered == 0 && ocsp_len > 0) ? 110 :
  (sr_offered == 1 && sr_type != 1) ? 47 :
  (ocsp_len < 0 || ocsp_len > 16384) ? 50 :
  (sct_offered == 0 && sct_len > 0) ? 110 :
  (sct_len < 0 || sct_len > 8192 || sct_count < 0 || (sct_len > 0 && sct_count < 1)) ? 50 :
  (sct_dup != 0) ? 47 : 0;

/// Executes run g61a (1 arg) -> ints.
fn run_g61a(s:ints) -> ints =
  // 1189: valid ca_len=128, oid_len=32 (in CertReq), sac_len=8, no dup, no weak
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(128, 32, 8, 0, 0, 1)==0) ? 1 : 0) in
  // 1190: valid max bounds (ca_len=65535, oid_len=65535, sac_len=64)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(65535, 65535, 64, 0, 0, 1)==0) ? 1 : 0) in
  // 1191: ca_len out of bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(-1, 0, 4, 0, 0, 1)==50 && p25bk_ca_oid_sac_alert(65536, 0, 4, 0, 0, 1)==50) ? 1 : 0) in
  // 1192: oid_len out of bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, -1, 4, 0, 0, 1)==50 && p25bk_ca_oid_sac_alert(0, 65536, 4, 0, 0, 1)==50) ? 1 : 0) in
  // 1193: oid_filters outside CertificateRequest -> unsupported_extension (110)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(64, 16, 4, 0, 0, 0)==110) ? 1 : 0) in
  // 1194: sac_len below 2 or above 64 -> decode_error (50)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 0, 0, 0, 1)==50 && p25bk_ca_oid_sac_alert(0, 0, 66, 0, 0, 1)==50) ? 1 : 0) in
  // 1195: odd sac_len (3, 7) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 3, 0, 0, 1)==50 && p25bk_ca_oid_sac_alert(0, 0, 7, 0, 0, 1)==50) ? 1 : 0) in
  // 1196: duplicate signature_algorithms_cert entry -> illegal_parameter (47)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 4, 1, 0, 1)==47) ? 1 : 0) in
  // 1197: weak hash scheme (SHA-1/MD5) in signature_algorithms_cert -> insufficient_security (71)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 4, 0, 1, 1)==71) ? 1 : 0) in
  // 1198: valid min sac_len=2 outside CertReq with no oid_filters -> 0
  acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 2, 0, 0, 0)==0) ? 1 : 0);

/// Executes run g61b (1 arg) -> ints.
fn run_g61b(s:ints) -> ints =
  // 1199: valid OCSP status_request (type=1, 512B) + 2 SCTs (256B)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 512, 1, 256, ((0) * 1048576 + (2)))==0) ? 1 : 0) in
  // 1200: valid no-OCSP, no-SCT
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(0, 0, 0, 0, 0, ((0) * 1048576 + (0)))==0) ? 1 : 0) in
  // 1201: unsolicited OCSP response -> unsupported_extension (110)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(0, 1, 256, 0, 0, ((0) * 1048576 + (0)))==110) ? 1 : 0) in
  // 1202: non-OCSP status_request type (0 or 2) -> illegal_parameter (47)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 0, 0, 0, 0, ((0) * 1048576 + (0)))==47 && p25bk_ocsp_sct_alert(1, 2, 0, 0, 0, ((0) * 1048576 + (0)))==47) ? 1 : 0) in
  // 1203: OCSP response bounds (-1, 16385) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, -1, 0, 0, ((0) * 1048576 + (0)))==50 && p25bk_ocsp_sct_alert(1, 1, 16385, 0, 0, ((0) * 1048576 + (0)))==50) ? 1 : 0) in
  // 1204: unsolicited SCT list -> unsupported_extension (110)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 0, 0, 128, ((0) * 1048576 + (1)))==110) ? 1 : 0) in
  // 1205: SCT list length bounds (-1, 8193) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 0, 1, -1, ((0) * 1048576 + (0)))==50 && p25bk_ocsp_sct_alert(1, 1, 0, 1, 8193, ((0) * 1048576 + (1)))==50) ? 1 : 0) in
  // 1206: non-empty SCT list with 0 entries (truncation) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 0, 1, 128, ((0) * 1048576 + (0)))==50) ? 1 : 0) in
  // 1207: duplicate SCT log_id replay -> illegal_parameter (47)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 0, 1, 256, ((1) * 1048576 + (2)))==47) ? 1 : 0) in
  // 1208: max valid OCSP (16384B) & SCT (8192B) -> 0
  acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 16384, 1, 8192, ((0) * 1048576 + (4)))==0) ? 1 : 0);


// NewSessionTicket lifetime/age_add/nonce bounds & replay guards (RFC 8446 §4.6.1)
/// Implements p25bl nst alert (6 args) -> int.
fn p25bl_nst_alert(lifetime:int, age_add:int, nonce_len:int, ticket_len:int, is_replay:int, is_post_hs:int) -> int =
  (is_post_hs == 0) ? 10 :
  (lifetime < 0 || lifetime > 604800) ? 47 :
  (age_add < 0 || age_add > 4294967295) ? 50 :
  (nonce_len < 0 || nonce_len > 255) ? 50 :
  (ticket_len < 1 || ticket_len > 65535) ? 50 :
  (is_replay != 0) ? 47 : 0;

// CertificateVerify signature scheme/transcript hash mismatch & ECDSA/Ed25519 bounds (RFC 8446 §4.4.3)
/// Implements p25bl cv alert (6 args) -> int.
fn p25bl_cv_alert(scheme_ok:int, scheme_id:int, hash_match:int, sig_len:int, is_canon:int, ctx_match:int) -> int =
  (scheme_ok == 0) ? 47 :
  (hash_match == 0 || ctx_match == 0) ? 51 :
  (scheme_id == 2055 && sig_len != 64) ? 51 :
  (scheme_id == 1027 && (sig_len < 68 || sig_len > 72)) ? 50 :
  (is_canon == 0) ? 51 : 0;

/// Executes run g62a (1 arg) -> ints.
fn run_g62a(s:ints) -> ints =
  // 1209: valid post-HS NewSessionTicket (lifetime=3600, age_add=123456, nonce=16B, ticket=256B)
  let s = acc(s, 119, (p25bl_nst_alert(3600, 123456, 16, 256, 0, 1)==0) ? 1 : 0) in
  // 1210: valid max bounds (lifetime=604800, age_add=4294967295, nonce=255B, ticket=65535B)
  let s = acc(s, 119, (p25bl_nst_alert(604800, 4294967295, 255, 65535, 0, 1)==0) ? 1 : 0) in
  // 1211: valid zero-lifetime immediate-purge ticket with empty nonce & min ticket_len=1
  let s = acc(s, 119, (p25bl_nst_alert(0, 0, 0, 1, 0, 1)==0) ? 1 : 0) in
  // 1212: NewSessionTicket before handshake completion -> unexpected_message (10)
  let s = acc(s, 119, (p25bl_nst_alert(3600, 123, 8, 128, 0, 0)==10) ? 1 : 0) in
  // 1213: lifetime negative or exceeds 7-day RFC cap (604801) -> illegal_parameter (47)
  let s = acc(s, 119, (p25bl_nst_alert(-1, 0, 8, 128, 0, 1)==47 && p25bl_nst_alert(604801, 0, 8, 128, 0, 1)==47) ? 1 : 0) in
  // 1214: ticket_age_add out of u32 bounds (-1, 4294967296) -> decode_error (50)
  let s = acc(s, 119, (p25bl_nst_alert(600, -1, 8, 128, 0, 1)==50 && p25bl_nst_alert(600, 4294967296, 8, 128, 0, 1)==50) ? 1 : 0) in
  // 1215: ticket_nonce length out of u8 bounds (-1, 256) -> decode_error (50)
  let s = acc(s, 119, (p25bl_nst_alert(600, 10, -1, 128, 0, 1)==50 && p25bl_nst_alert(600, 10, 256, 128, 0, 1)==50) ? 1 : 0) in
  // 1216: empty or oversized ticket (0, 65536) -> decode_error (50)
  let s = acc(s, 119, (p25bl_nst_alert(600, 10, 8, 0, 0, 1)==50 && p25bl_nst_alert(600, 10, 8, 65536, 0, 1)==50) ? 1 : 0) in
  // 1217: replayed ticket detected -> illegal_parameter (47)
  let s = acc(s, 119, (p25bl_nst_alert(600, 10, 8, 128, 1, 1)==47) ? 1 : 0) in
  // 1218: replay check precedes nothing when post-HS violated -> unexpected_message (10)
  acc(s, 119, (p25bl_nst_alert(600, 10, 8, 128, 1, 0)==10) ? 1 : 0);

/// Executes run g62b (1 arg) -> ints.
fn run_g62b(s:ints) -> ints =
  // 1219: valid Ed25519 (0x0807=2055) CertificateVerify (64B canonical)
  let s = acc(s, 119, (p25bl_cv_alert(1, 2055, 1, 64, 1, 1)==0) ? 1 : 0) in
  // 1220: valid ECDSA P-256 (0x0403=1027) CertificateVerify (68..72B canonical)
  let s = acc(s, 119, (p25bl_cv_alert(1, 1027, 1, 68, 1, 1)==0 && p25bl_cv_alert(1, 1027, 1, 72, 1, 1)==0) ? 1 : 0) in
  // 1221: unoffered/forbidden signature scheme -> illegal_parameter (47)
  let s = acc(s, 119, (p25bl_cv_alert(0, 2055, 1, 64, 1, 1)==47) ? 1 : 0) in
  // 1222: transcript hash mismatch -> decrypt_error (51)
  let s = acc(s, 119, (p25bl_cv_alert(1, 2055, 0, 64, 1, 1)==51) ? 1 : 0) in
  // 1223: context string mismatch (client vs server label) -> decrypt_error (51)
  let s = acc(s, 119, (p25bl_cv_alert(1, 2055, 1, 64, 1, 0)==51) ? 1 : 0) in
  // 1224: Ed25519 non-64B signature (63B, 65B) -> decrypt_error (51)
  let s = acc(s, 119, (p25bl_cv_alert(1, 2055, 1, 63, 1, 1)==51 && p25bl_cv_alert(1, 2055, 1, 65, 1, 1)==51) ? 1 : 0) in
  // 1225: ECDSA P-256 DER length out of bounds (67B, 73B) -> decode_error (50)
  let s = acc(s, 119, (p25bl_cv_alert(1, 1027, 1, 67, 1, 1)==50 && p25bl_cv_alert(1, 1027, 1, 73, 1, 1)==50) ? 1 : 0) in
  // 1226: non-canonical signature (high-S malleability / non-DER) -> decrypt_error (51)
  let s = acc(s, 119, (p25bl_cv_alert(1, 1027, 1, 70, 0, 1)==51 && p25bl_cv_alert(1, 2055, 1, 64, 0, 1)==51) ? 1 : 0) in
  // 1227: valid ECDSA P-256 mid-length (70B) -> 0
  let s = acc(s, 119, (p25bl_cv_alert(1, 1027, 1, 70, 1, 1)==0) ? 1 : 0) in
  // 1228: scheme_ok=0 takes precedence over hash/canon errors -> illegal_parameter (47)
  acc(s, 119, (p25bl_cv_alert(0, 1027, 0, 67, 0, 0)==47) ? 1 : 0);


// KeyUpdate framing, flood & epoch/sequence guards (RFC 8446 §4.6.3)
/// Implements p25bm ku alert (6 args) -> int.
fn p25bm_ku_alert(is_post_hs:int, msg_len:int, req_val:int, flood_cnt:int, seq_near_max:int, epoch_ok:int) -> int =
  (is_post_hs == 0) ? 10 :
  (msg_len != 1) ? 50 :
  (req_val != 0 && req_val != 1) ? 47 :
  (flood_cnt > 16) ? 10 :
  (epoch_ok == 0) ? 80 :
  (seq_near_max != 0 && req_val != 1) ? 47 : 0;

// Alert / close_notify & record-layer nonce/sequence overflow guards (RFC 8446 §5.3, §6)
/// Implements p25bm alert seq alert (6 args) -> int.
fn p25bm_alert_seq_alert(alert_len:int, level:int, desc:int, seq_hi:int, is_trunc:int, after_close:int) -> int =
  (after_close != 0) ? 10 :
  (alert_len != 2) ? 50 :
  (level != 1 && level != 2) ? 47 :
  (level == 1 && desc != 0 && desc != 90) ? 47 :
  (is_trunc != 0) ? 50 :
  (seq_hi != 0) ? 80 : 0;

/// Executes run g63a (1 arg) -> ints.
fn run_g63a(s:ints) -> ints =
  // 1229: valid post-HS KeyUpdate (update_not_requested=0, len=1, flood=1)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 0, 1, 0, 1)==0) ? 1 : 0) in
  // 1230: valid post-HS KeyUpdate (update_requested=1, len=1, flood=16, seq_near_max=1)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 1, 16, 1, 1)==0) ? 1 : 0) in
  // 1231: KeyUpdate before handshake completion -> unexpected_message (10)
  let s = acc(s, 120, (p25bm_ku_alert(0, 1, 0, 1, 0, 1)==10) ? 1 : 0) in
  // 1232: KeyUpdate length != 1 (0, 2) -> decode_error (50)
  let s = acc(s, 120, (p25bm_ku_alert(1, 0, 0, 1, 0, 1)==50 && p25bm_ku_alert(1, 2, 0, 1, 0, 1)==50) ? 1 : 0) in
  // 1233: unknown KeyUpdateRequest value (2, -1) -> illegal_parameter (47)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 2, 1, 0, 1)==47 && p25bm_ku_alert(1, 1, -1, 1, 0, 1)==47) ? 1 : 0) in
  // 1234: KeyUpdate flood (17 consecutive) -> unexpected_message (10)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 0, 17, 0, 1)==10) ? 1 : 0) in
  // 1235: epoch wraparound/desync -> internal_error (80)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 0, 1, 0, 0)==80) ? 1 : 0) in
  // 1236: sequence near max without update_requested -> illegal_parameter (47)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 0, 1, 1, 1)==47) ? 1 : 0) in
  // 1237: valid KeyUpdate at flood=0 -> 0
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 1, 0, 0, 1)==0) ? 1 : 0) in
  // 1238: pre-HS check precedes length/flood/epoch errors -> unexpected_message (10)
  acc(s, 120, (p25bm_ku_alert(0, 2, 9, 99, 1, 0)==10) ? 1 : 0);

/// Executes run g63b (1 arg) -> ints.
fn run_g63b(s:ints) -> ints =
  // 1239: valid close_notify (warning=1, desc=0) and user_canceled (warning=1, desc=90)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 1, 0, 0, 0, 0)==0 && p25bm_alert_seq_alert(2, 1, 90, 0, 0, 0)==0) ? 1 : 0) in
  // 1240: valid fatal alert (level=2, desc=47 illegal_parameter)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 2, 47, 0, 0, 0)==0) ? 1 : 0) in
  // 1241: record/data received after close_notify -> unexpected_message (10)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 1, 0, 0, 0, 1)==10) ? 1 : 0) in
  // 1242: malformed alert length (1, 3) -> decode_error (50)
  let s = acc(s, 120, (p25bm_alert_seq_alert(1, 2, 47, 0, 0, 0)==50 && p25bm_alert_seq_alert(3, 2, 47, 0, 0, 0)==50) ? 1 : 0) in
  // 1243: invalid alert level (0, 3) -> illegal_parameter (47)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 0, 0, 0, 0, 0)==47 && p25bm_alert_seq_alert(2, 3, 0, 0, 0, 0)==47) ? 1 : 0) in
  // 1244: non-closure warning alert (e.g. bad_record_mac=20 with level=1) -> illegal_parameter (47)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 1, 20, 0, 0, 0)==47) ? 1 : 0) in
  // 1245: truncation attack without close_notify -> decode_error (50)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 2, 47, 0, 1, 0)==50) ? 1 : 0) in
  // 1246: 64-bit record sequence/nonce overflow -> internal_error (80)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 2, 47, 1, 0, 0)==80) ? 1 : 0) in
  // 1247: valid fatal close_notify (level=2, desc=0) -> 0
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 2, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 1248: after_close takes precedence over length/seq/trunc errors -> unexpected_message (10)
  acc(s, 120, (p25bm_alert_seq_alert(1, 9, 99, 1, 1, 1)==10) ? 1 : 0);


// pre_shared_key last-ext, binder count/verification & cipher match (RFC 8446 §4.2.11)
/// Implements p25bn psk binder alert (6 args) -> int.
fn p25bn_psk_binder_alert(is_last_ext:int, id_cnt:int, binder_cnt:int, binder_ok:int, sel_idx:int, cipher_match:int) -> int =
  (is_last_ext == 0) ? 47 :
  (id_cnt < 1 || id_cnt > 16 || binder_cnt != id_cnt) ? 50 :
  (sel_idx < 0 || sel_idx >= id_cnt) ? 47 :
  (cipher_match == 0) ? 47 :
  (binder_ok == 0) ? 51 : 0;

// early_data (0-RTT) anti-replay, max_early_data_size & EndOfEarlyData (RFC 8446 §4.2.10, §8)
/// Implements p25bn ed replay alert (6 args) -> int.
fn p25bn_ed_replay_alert(offered:int, max_ed:int, sent_ed:int, age_skew_ms:int, in_window:int, eoed_ok:int) -> int =
  (offered == 0 && sent_ed > 0) ? 10 :
  (max_ed < 0 || max_ed > 16384 || sent_ed < 0) ? 50 :
  (sent_ed > max_ed) ? 10 :
  (age_skew_ms < -10000 || age_skew_ms > 10000) ? 47 :
  (in_window != 0) ? 47 :
  (eoed_ok == 0) ? 10 : 0;

/// Executes run g64a (1 arg) -> ints.
fn run_g64a(s:ints) -> ints =
  // 1249: valid pre_shared_key as last ext (2 ids, 2 binders, idx=0, cipher/binder ok)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 2, 2, 1, 0, 1)==0) ? 1 : 0) in
  // 1250: valid max id_cnt=16 with sel_idx=15
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 16, 16, 1, 15, 1)==0) ? 1 : 0) in
  // 1251: pre_shared_key NOT last extension in ClientHello -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_psk_binder_alert(0, 1, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 1252: empty or oversized identities list (0, 17) -> decode_error (50)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 0, 0, 1, 0, 1)==50 && p25bn_psk_binder_alert(1, 17, 17, 1, 0, 1)==50) ? 1 : 0) in
  // 1253: identities/binders count mismatch (2 vs 1) -> decode_error (50)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 2, 1, 1, 0, 1)==50) ? 1 : 0) in
  // 1254: selected_identity out of range (-1, 2 when id_cnt=2) -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 2, 2, 1, -1, 1)==47 && p25bn_psk_binder_alert(1, 2, 2, 1, 2, 1)==47) ? 1 : 0) in
  // 1255: PSK cipher suite / hash mismatch -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 1, 1, 1, 0, 0)==47) ? 1 : 0) in
  // 1256: invalid PSK binder HMAC -> decrypt_error (51)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 1, 1, 0, 0, 1)==51) ? 1 : 0) in
  // 1257: valid single PSK (id_cnt=1, idx=0) -> 0
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 1, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1258: last-ext check takes precedence over count/binder errors -> illegal_parameter (47)
  acc(s, 121, (p25bn_psk_binder_alert(0, 0, 5, 0, -1, 0)==47) ? 1 : 0);

/// Executes run g64b (1 arg) -> ints.
fn run_g64b(s:ints) -> ints =
  // 1259: valid 0-RTT early_data (max=16384, sent=4096, skew=0ms, not replayed, eoed ok)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 16384, 4096, 0, 0, 1)==0) ? 1 : 0) in
  // 1260: valid boundary skew (-10000ms, +10000ms) and exact max_ed=16384
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 16384, 16384, -10000, 0, 1)==0 && p25bn_ed_replay_alert(1, 16384, 16384, 10000, 0, 1)==0) ? 1 : 0) in
  // 1261: unoffered early_data received -> unexpected_message (10)
  let s = acc(s, 121, (p25bn_ed_replay_alert(0, 16384, 64, 0, 0, 1)==10) ? 1 : 0) in
  // 1262: max_early_data_size out of bounds (-1, 16385) -> decode_error (50)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, -1, 0, 0, 0, 1)==50 && p25bn_ed_replay_alert(1, 16385, 0, 0, 0, 1)==50) ? 1 : 0) in
  // 1263: negative sent_ed -> decode_error (50)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, -1, 0, 0, 1)==50) ? 1 : 0) in
  // 1264: sent_ed exceeds max_early_data_size (1025 > 1024) -> unexpected_message (10)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, 1025, 0, 0, 1)==10) ? 1 : 0) in
  // 1265: ticket age skew out of freshness window (-10001ms, +10001ms) -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, 512, -10001, 0, 1)==47 && p25bn_ed_replay_alert(1, 1024, 512, 10001, 0, 1)==47) ? 1 : 0) in
  // 1266: 0-RTT replay hit in strike window -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, 512, 100, 1, 1)==47) ? 1 : 0) in
  // 1267: missing/misordered EndOfEarlyData -> unexpected_message (10)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, 512, 100, 0, 0)==10) ? 1 : 0) in
  // 1268: valid no early_data offered with sent=0 -> 0
  acc(s, 121, (p25bn_ed_replay_alert(0, 0, 0, 0, 0, 1)==0) ? 1 : 0);


// NewSessionTicket role, flood cap, nonce uniqueness & extension allowlist (RFC 8446 §4.6.1)
/// Implements p25bo nst ext alert (6 args) -> int.
fn p25bo_nst_ext_alert(is_client:int, lifetime:int, nonce_dup:int, ext_id:int, ticket_ext_len:int, max_tickets_ok:int) -> int =
  (is_client == 0 || max_tickets_ok == 0) ? 10 :
  (lifetime < 0 || lifetime > 604800 || nonce_dup != 0) ? 47 :
  (ext_id != 0 && ext_id != 42) ? 110 :
  (ticket_ext_len < 0 || ticket_ext_len > 65535) ? 50 : 0;

// Session resumption psk_key_exchange_modes, SNI/ALPN binding & expiry (RFC 8446 §4.2.9, §4.6.1)
/// Implements p25bo resume mode alert (6 args) -> int.
fn p25bo_resume_mode_alert(mode_offered:int, kex_mode_ok:int, sni_match:int, alpn_match:int, ticket_age_s:int, lifetime_s:int) -> int =
  (mode_offered == 0 || kex_mode_ok == 0 || sni_match == 0 || alpn_match == 0) ? 47 :
  (lifetime_s < 0 || lifetime_s > 604800 || ticket_age_s < 0) ? 50 :
  (ticket_age_s > lifetime_s) ? 47 : 0;

/// Executes run g65a (1 arg) -> ints.
fn run_g65a(s:ints) -> ints =
  // 1269: valid client NST without extensions (lifetime=3600, unique nonce, within cap)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 1270: valid client NST with early_data(42) extension & max lifetime=604800
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 604800, 0, 42, 4, 1)==0) ? 1 : 0) in
  // 1271: server receiving NST from client -> unexpected_message (10)
  let s = acc(s, 122, (p25bo_nst_ext_alert(0, 3600, 0, 0, 0, 1)==10) ? 1 : 0) in
  // 1272: NST flood cap exceeded -> unexpected_message (10)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 0, 0, 0, 0)==10) ? 1 : 0) in
  // 1273: lifetime out of 7-day cap (-1, 604801) -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, -1, 0, 0, 0, 1)==47 && p25bo_nst_ext_alert(1, 604801, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 1274: duplicate ticket_nonce within connection -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 1275: disallowed extension in NST (e.g. server_name=0 handled as none, ALPN=16, key_share=51) -> unsupported_extension (110)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 0, 16, 8, 1)==110 && p25bo_nst_ext_alert(1, 3600, 0, 51, 32, 1)==110) ? 1 : 0) in
  // 1276: ticket extensions length out of u16 bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 0, 42, -1, 1)==50 && p25bo_nst_ext_alert(1, 3600, 0, 42, 65536, 1)==50) ? 1 : 0) in
  // 1277: valid zero-lifetime purge NST with max ext_len=65535 -> 0
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 0, 0, 42, 65535, 1)==0) ? 1 : 0) in
  // 1278: role check takes precedence over lifetime/ext errors -> unexpected_message (10)
  acc(s, 122, (p25bo_nst_ext_alert(0, 999999, 1, 51, -1, 0)==10) ? 1 : 0);

/// Executes run g65b (1 arg) -> ints.
fn run_g65b(s:ints) -> ints =
  // 1279: valid psk_dhe_ke resumption with matching SNI/ALPN and fresh ticket (120 <= 3600)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 120, 3600)==0) ? 1 : 0) in
  // 1280: valid boundary age == lifetime (604800 == 604800)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 604800, 604800)==0) ? 1 : 0) in
  // 1281: missing psk_key_exchange_modes -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(0, 1, 1, 1, 10, 3600)==47) ? 1 : 0) in
  // 1282: psk_ke without DHE (no forward secrecy) -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 0, 1, 1, 10, 3600)==47) ? 1 : 0) in
  // 1283: SNI mismatch on session resumption -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 0, 1, 10, 3600)==47) ? 1 : 0) in
  // 1284: ALPN mismatch on session resumption -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 0, 10, 3600)==47) ? 1 : 0) in
  // 1285: lifetime out of bounds (-1, 604801) -> decode_error (50)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 0, -1)==50 && p25bo_resume_mode_alert(1, 1, 1, 1, 0, 604801)==50) ? 1 : 0) in
  // 1286: negative ticket age -> decode_error (50)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, -1, 3600)==50) ? 1 : 0) in
  // 1287: expired ticket (age 3601 > lifetime 3600) -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 3601, 3600)==47) ? 1 : 0) in
  // 1288: valid zero-age ticket with zero lifetime (0 <= 0) -> 0
  acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 0, 0)==0) ? 1 : 0);


// certificate_status / OCSP stapling validity & ordering (RFC 6961, RFC 8446 §4.4.2.1)
/// Implements p25bp ocsp staple alert (6 args) -> int.
fn p25bp_ocsp_staple_alert(cert_idx_ok:int, status:int, this_upd:int, next_upd:int, now_ts:int, sig_ok:int) -> int =
  (cert_idx_ok == 0) ? 47 :
  (status == 1) ? 44 :
  (status != 0) ? 113 :
  (this_upd > next_upd || now_ts < this_upd || now_ts > next_upd || sig_ok == 0) ? 113 : 0;

// signed_certificate_timestamp (CT) validity & ordering (RFC 6962)
/// Implements p25bp ct sct alert (6 args) -> int.
fn p25bp_ct_sct_alert(sct_ver:int, sct_ts:int, now_ts:int, cert_not_before:int, sig_ok:int, log_trusted:int) -> int =
  (sct_ver != 0) ? 110 :
  (log_trusted == 0) ? 48 :
  (sct_ts > now_ts || sct_ts < cert_not_before) ? 47 :
  (sig_ok == 0) ? 51 : 0;

/// Executes run g66a (1 arg) -> ints.
fn run_g66a(s:ints) -> ints =
  // 1289: valid OCSP good(0) within [1000, 2000] at now=1500
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 1500, 1)==0) ? 1 : 0) in
  // 1290: valid boundary now == this_upd and now == next_upd
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 1000, 1)==0 && p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 2000, 1)==0) ? 1 : 0) in
  // 1291: OCSP response for wrong cert in chain -> illegal_parameter (47)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(0, 0, 1000, 2000, 1500, 1)==47) ? 1 : 0) in
  // 1292: OCSP status=revoked(1) -> certificate_revoked (44)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 1, 1000, 2000, 1500, 1)==44) ? 1 : 0) in
  // 1293: OCSP status=unknown(2) or malformed(9) -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 2, 1000, 2000, 1500, 1)==113 && p25bp_ocsp_staple_alert(1, 9, 1000, 2000, 1500, 1)==113) ? 1 : 0) in
  // 1294: inverted validity interval (this_upd > next_upd) -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 2001, 2000, 2000, 1)==113) ? 1 : 0) in
  // 1295: not yet valid OCSP (now < this_upd) -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 999, 1)==113) ? 1 : 0) in
  // 1296: expired/stale OCSP (now > next_upd) -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 2001, 1)==113) ? 1 : 0) in
  // 1297: invalid OCSP responder signature -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 1500, 0)==113) ? 1 : 0) in
  // 1298: cert_idx_ok=0 takes precedence over revoked/expired -> illegal_parameter (47)
  acc(s, 123, (p25bp_ocsp_staple_alert(0, 1, 2000, 1000, 3000, 0)==47) ? 1 : 0);

/// Executes run g66b (1 arg) -> ints.
fn run_g66b(s:ints) -> ints =
  // 1299: valid CT v1(0) SCT with not_before=500 <= sct_ts=1000 <= now=1500
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 1000, 1500, 500, 1, 1)==0) ? 1 : 0) in
  // 1300: valid boundary sct_ts == cert_not_before and sct_ts == now
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 500, 1500, 500, 1, 1)==0 && p25bp_ct_sct_alert(0, 1500, 1500, 500, 1, 1)==0) ? 1 : 0) in
  // 1301: unsupported SCT version (1, 2) -> unsupported_extension (110)
  let s = acc(s, 123, (p25bp_ct_sct_alert(1, 1000, 1500, 500, 1, 1)==110 && p25bp_ct_sct_alert(2, 1000, 1500, 500, 1, 1)==110) ? 1 : 0) in
  // 1302: untrusted CT log -> unknown_ca (48)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 1000, 1500, 500, 1, 0)==48) ? 1 : 0) in
  // 1303: future SCT timestamp (1501 > 1500) -> illegal_parameter (47)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 1501, 1500, 500, 1, 1)==47) ? 1 : 0) in
  // 1304: SCT predates certificate notBefore (499 < 500) -> illegal_parameter (47)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 499, 1500, 500, 1, 1)==47) ? 1 : 0) in
  // 1305: invalid SCT log signature -> decrypt_error (51)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 1000, 1500, 500, 0, 1)==51) ? 1 : 0) in
  // 1306: version check precedes untrusted/future/sig errors -> unsupported_extension (110)
  let s = acc(s, 123, (p25bp_ct_sct_alert(1, 9999, 1500, 500, 0, 0)==110) ? 1 : 0) in
  // 1307: untrusted log precedes timestamp/sig errors -> unknown_ca (48)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 9999, 1500, 500, 0, 0)==48) ? 1 : 0) in
  // 1308: timestamp ordering precedes sig error -> illegal_parameter (47)
  acc(s, 123, (p25bp_ct_sct_alert(0, 499, 1500, 500, 0, 1)==47) ? 1 : 0);


// HelloRetryRequest count, cookie MAC/bounds & CH2 consistency (RFC 8446 §4.1.4)
/// Implements p25bq hrr cookie alert (6 args) -> int.
fn p25bq_hrr_cookie_alert(hrr_count:int, cookie_len:int, cookie_mac_ok:int, grp_changed:int, cs_changed:int, ch2_ok:int) -> int =
  (hrr_count > 1) ? 10 :
  (cookie_len < 0 || cookie_len > 65535) ? 50 :
  (cookie_len > 0 && cookie_mac_ok == 0) ? 51 :
  (grp_changed == 0 || cs_changed != 0 || ch2_ok == 0) ? 47 : 0;

// supported_groups, key_share & downgrade sentinel guards (RFC 8446 §4.1.3, §4.2.7, §4.2.8)
/// Implements p25bq grp ks dwn alert (6 args) -> int.
fn p25bq_grp_ks_dwn_alert(sg_len:int, sg_dup:int, ks_in_sg:int, ks_len_ok:int, dwn_sentinel:int, neg_ver:int) -> int =
  (dwn_sentinel != 0 && neg_ver < 772) ? 47 :
  (sg_len < 2 || sg_len > 64 || (sg_len % 2) != 0) ? 50 :
  (sg_dup != 0 || ks_in_sg == 0) ? 47 :
  (ks_len_ok == 0) ? 50 :
  (neg_ver != 772) ? 70 : 0;

/// Executes run g67a (1 arg) -> ints.
fn run_g67a(s:ints) -> ints =
  // 1309: valid single HRR with 64B authenticated cookie, changed group, stable CS, valid CH2
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 64, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1310: valid HRR with empty cookie (len=0) and hrr_count=0 (no HRR)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 0, 0, 1, 0, 1)==0 && p25bq_hrr_cookie_alert(0, 0, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1311: second HRR received -> unexpected_message (10)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(2, 64, 1, 1, 0, 1)==10) ? 1 : 0) in
  // 1312: HRR cookie length out of u16 bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, -1, 1, 1, 0, 1)==50 && p25bq_hrr_cookie_alert(1, 65536, 1, 1, 0, 1)==50) ? 1 : 0) in
  // 1313: tampered HRR cookie (bad MAC) -> decrypt_error (51)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 32, 0, 1, 0, 1)==51) ? 1 : 0) in
  // 1314: HRR did not change group -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 32, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 1315: cipher suite changed between HRR and ServerHello -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 32, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 1316: ClientHello2 violated consistency rules -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 32, 1, 1, 0, 0)==47) ? 1 : 0) in
  // 1317: valid max cookie length (65535B) -> 0
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 65535, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1318: double HRR check takes precedence over cookie/CH2 errors -> unexpected_message (10)
  acc(s, 124, (p25bq_hrr_cookie_alert(2, -1, 0, 0, 1, 0)==10) ? 1 : 0);

/// Executes run g67b (1 arg) -> ints.
fn run_g67b(s:ints) -> ints =
  // 1319: valid supported_groups (6B), no dup, ks in sg, valid len, TLS 1.3 (772)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 0, 772)==0) ? 1 : 0) in
  // 1320: valid min (2B) and max (64B) supported_groups with TLS 1.3
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(2, 0, 1, 1, 0, 772)==0 && p25bq_grp_ks_dwn_alert(64, 0, 1, 1, 0, 772)==0) ? 1 : 0) in
  // 1321: DOWNGRD sentinel detected with TLS 1.2 (771) -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 1, 771)==47) ? 1 : 0) in
  // 1322: supported_groups length out of bounds (0, 66) -> decode_error (50)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(0, 0, 1, 1, 0, 772)==50 && p25bq_grp_ks_dwn_alert(66, 0, 1, 1, 0, 772)==50) ? 1 : 0) in
  // 1323: odd supported_groups length (3, 7) -> decode_error (50)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(3, 0, 1, 1, 0, 772)==50 && p25bq_grp_ks_dwn_alert(7, 0, 1, 1, 0, 772)==50) ? 1 : 0) in
  // 1324: duplicate named group in supported_groups -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 1, 1, 1, 0, 772)==47) ? 1 : 0) in
  // 1325: key_share group absent from supported_groups -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 0, 1, 0, 772)==47) ? 1 : 0) in
  // 1326: malformed key_share exchange byte length -> decode_error (50)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 0, 0, 772)==50) ? 1 : 0) in
  // 1327: non-TLS-1.3 version (771, 770) without sentinel -> protocol_version (70)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 0, 771)==70 && p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 0, 770)==70) ? 1 : 0) in
  // 1328: sentinel flag ignored when negotiated version is TLS 1.3 (772) -> 0
  acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 1, 772)==0) ? 1 : 0);


// signature_algorithms / signature_algorithms_cert legacy ban & bounds (RFC 8446 §4.2.3)
/// Implements p25br sigalg list alert (6 args) -> int.
fn p25br_sigalg_list_alert(sa_len:int, sa_dup:int, has_sha1:int, has_pkcs1:int, sac_present:int, sac_weak:int) -> int =
  (sa_len < 2 || sa_len > 64 || (sa_len % 2) != 0) ? 50 :
  (sa_dup != 0 || has_sha1 != 0 || has_pkcs1 != 0) ? 47 :
  (sac_present != 0 && sac_weak != 0) ? 71 : 0;

// CertificateVerify signature bounds & ordering (RFC 8446 §4.4.3)
/// Implements p25br cv sig bounds alert (6 args) -> int.
fn p25br_cv_sig_bounds_alert(alg:int, sig_len:int, key_match:int, offered:int, is_server:int, after_cert:int) -> int =
  (after_cert == 0) ? 10 :
  (is_server != 0 && is_server != 1) ? 80 :
  (offered == 0 || key_match == 0) ? 47 :
  (alg == 2055 && sig_len != 64) ? 51 :
  (alg == 1027 && (sig_len < 68 || sig_len > 72)) ? 50 :
  (alg == 2052 && sig_len != 256 && sig_len != 384 && sig_len != 512) ? 51 :
  (alg != 2055 && alg != 1027 && alg != 2052) ? 47 : 0;

/// Executes run g68a (1 arg) -> ints.
fn run_g68a(s:ints) -> ints =
  // 1329: valid signature_algorithms (8B, no dup, no SHA-1/PKCS1, clean sac)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 0, 0, 0, 1, 0)==0) ? 1 : 0) in
  // 1330: valid min (2B) and max (64B) without signature_algorithms_cert
  let s = acc(s, 125, (p25br_sigalg_list_alert(2, 0, 0, 0, 0, 0)==0 && p25br_sigalg_list_alert(64, 0, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 1331: sa_len out of bounds (0, 66) -> decode_error (50)
  let s = acc(s, 125, (p25br_sigalg_list_alert(0, 0, 0, 0, 0, 0)==50 && p25br_sigalg_list_alert(66, 0, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 1332: odd sa_len (3, 9) -> decode_error (50)
  let s = acc(s, 125, (p25br_sigalg_list_alert(3, 0, 0, 0, 0, 0)==50 && p25br_sigalg_list_alert(9, 0, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 1333: duplicate entry in signature_algorithms -> illegal_parameter (47)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 1, 0, 0, 0, 0)==47) ? 1 : 0) in
  // 1334: legacy SHA-1 in signature_algorithms -> illegal_parameter (47)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 0, 1, 0, 0, 0)==47) ? 1 : 0) in
  // 1335: legacy RSA-PKCS1v15 in signature_algorithms -> illegal_parameter (47)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 0, 0, 1, 0, 0)==47) ? 1 : 0) in
  // 1336: weak hash present in signature_algorithms_cert -> insufficient_security (71)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 0, 0, 0, 1, 1)==71) ? 1 : 0) in
  // 1337: length error takes precedence over dup/SHA-1/PKCS1/weak -> decode_error (50)
  let s = acc(s, 125, (p25br_sigalg_list_alert(1, 1, 1, 1, 1, 1)==50) ? 1 : 0) in
  // 1338: legacy ban takes precedence over sac_weak -> illegal_parameter (47)
  acc(s, 125, (p25br_sigalg_list_alert(4, 0, 1, 0, 1, 1)==47) ? 1 : 0);

/// Executes run g68b (1 arg) -> ints.
fn run_g68b(s:ints) -> ints =
  // 1339: valid Ed25519 (2055) 64B server CertificateVerify after Certificate
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 64, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 1340: valid ECDSA P-256 (1027) 68B..72B client CertificateVerify
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(1027, 68, 1, 1, 0, 1)==0 && p25br_cv_sig_bounds_alert(1027, 72, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1341: valid RSA-PSS-RSAE-SHA256 (2052) 256/384/512B
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2052, 256, 1, 1, 1, 1)==0 && p25br_cv_sig_bounds_alert(2052, 384, 1, 1, 1, 1)==0 && p25br_cv_sig_bounds_alert(2052, 512, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 1342: CertificateVerify not immediately after Certificate -> unexpected_message (10)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 64, 1, 1, 1, 0)==10) ? 1 : 0) in
  // 1343: invalid role flag -> internal_error (80)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 64, 1, 1, 2, 1)==80) ? 1 : 0) in
  // 1344: unoffered algorithm or key type mismatch -> illegal_parameter (47)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 64, 1, 0, 1, 1)==47 && p25br_cv_sig_bounds_alert(2055, 64, 0, 1, 1, 1)==47) ? 1 : 0) in
  // 1345: Ed25519 bad sig length (63, 65) -> decrypt_error (51)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 63, 1, 1, 1, 1)==51 && p25br_cv_sig_bounds_alert(2055, 65, 1, 1, 1, 1)==51) ? 1 : 0) in
  // 1346: ECDSA P-256 DER sig length out of bounds (67, 73) -> decode_error (50)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(1027, 67, 1, 1, 1, 1)==50 && p25br_cv_sig_bounds_alert(1027, 73, 1, 1, 1, 1)==50) ? 1 : 0) in
  // 1347: RSA-PSS non-canonical length (128, 255) -> decrypt_error (51)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2052, 128, 1, 1, 1, 1)==51 && p25br_cv_sig_bounds_alert(2052, 255, 1, 1, 1, 1)==51) ? 1 : 0) in
  // 1348: legacy RSA-PKCS1-SHA256 (0x0401=1025) rejected -> illegal_parameter (47)
  acc(s, 125, (p25br_cv_sig_bounds_alert(1025, 256, 1, 1, 1, 1)==47) ? 1 : 0);


// record_size_limit (RFC 8449) & TLSInnerPlaintext padding bounds (RFC 8446 §5.4)
/// Implements p25bs rsl pad alert (6 args) -> int.
fn p25bs_rsl_pad_alert(rsl_val:int, mfl_present:int, pt_len:int, pad_len:int, rec_ct_ok:int, is_tls13:int) -> int =
  (mfl_present != 0 && rsl_val > 0) ? 47 :
  (rsl_val < 64 || rsl_val > ((is_tls13 != 0) ? 16385 : 16384)) ? 47 :
  (pt_len < 0 || pad_len < 0) ? 50 :
  (rec_ct_ok == 0) ? 10 :
  ((pt_len + pad_len) > rsl_val) ? 22 : 0;

// compress_certificate (RFC 8879) & post_handshake_auth bounds (RFC 8446 §4.6.2)
/// Implements p25bs cc pha alert (6 args) -> int.
fn p25bs_cc_pha_alert(cc_alg:int, comp_len:int, uncomp_len:int, pha_offered:int, pha_ctx_len:int, is_server:int) -> int =
  (cc_alg != 0 && cc_alg != 1 && cc_alg != 2 && cc_alg != 3) ? 47 :
  (uncomp_len < 0 || comp_len < 0 || uncomp_len > 65536) ? 42 :
  (cc_alg != 0 && comp_len > 0 && uncomp_len > (comp_len * 16)) ? 42 :
  (pha_offered == 0 && pha_ctx_len > 0) ? 10 :
  (is_server != 0 && pha_ctx_len > 0) ? 10 :
  (pha_ctx_len < 0 || pha_ctx_len > 255) ? 50 : 0;

/// Executes run g69a (1 arg) -> ints.
fn run_g69a(s:ints) -> ints =
  // 1349: valid TLS 1.3 RSL=16385 with pt=16300, pad=85
  let s = acc(s, 126, (p25bs_rsl_pad_alert(16385, 0, 16300, 85, 1, 1)==0) ? 1 : 0) in
  // 1350: valid min RSL=64 (pt=64, pad=0) and TLS 1.2 max RSL=16384
  let s = acc(s, 126, (p25bs_rsl_pad_alert(64, 0, 64, 0, 1, 1)==0 && p25bs_rsl_pad_alert(16384, 0, 16384, 0, 1, 0)==0) ? 1 : 0) in
  // 1351: RSL mutually exclusive with max_fragment_length -> illegal_parameter (47)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(4096, 1, 100, 0, 1, 1)==47) ? 1 : 0) in
  // 1352: RSL below 64 or above TLS 1.3 cap 16385 -> illegal_parameter (47)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(63, 0, 32, 0, 1, 1)==47 && p25bs_rsl_pad_alert(16386, 0, 32, 0, 1, 1)==47) ? 1 : 0) in
  // 1353: RSL=16385 rejected in TLS 1.2 (cap 16384) -> illegal_parameter (47)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(16385, 0, 32, 0, 1, 0)==47) ? 1 : 0) in
  // 1354: negative pt_len or pad_len -> decode_error (50)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(1024, 0, -1, 0, 1, 1)==50 && p25bs_rsl_pad_alert(1024, 0, 10, -1, 1, 1)==50) ? 1 : 0) in
  // 1355: invalid inner content type / smuggled padding -> unexpected_message (10)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(1024, 0, 100, 10, 0, 1)==10) ? 1 : 0) in
  // 1356: pt_len + pad_len exceeds RSL -> record_overflow (22)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(1024, 0, 1000, 25, 1, 1)==22) ? 1 : 0) in
  // 1357: valid zero-length record with padding == RSL -> 0
  let s = acc(s, 126, (p25bs_rsl_pad_alert(128, 0, 0, 128, 1, 1)==0) ? 1 : 0) in
  // 1358: MFL conflict precedes overflow/content-type -> illegal_parameter (47)
  acc(s, 126, (p25bs_rsl_pad_alert(64, 1, 9999, 9999, 0, 1)==47) ? 1 : 0);

/// Executes run g69b (1 arg) -> ints.
fn run_g69b(s:ints) -> ints =
  // 1359: valid brotli(2) compress_certificate (512B -> 2048B) + offered PHA (ctx=16B) on client
  let s = acc(s, 126, (p25bs_cc_pha_alert(2, 512, 2048, 1, 16, 0)==0) ? 1 : 0) in
  // 1360: valid uncompressed(0), zlib(1), zstd(3) with ratio <= 16x
  let s = acc(s, 126, (p25bs_cc_pha_alert(0, 0, 4096, 0, 0, 1)==0 && p25bs_cc_pha_alert(1, 256, 4096, 0, 0, 1)==0 && p25bs_cc_pha_alert(3, 100, 1600, 0, 0, 1)==0) ? 1 : 0) in
  // 1361: unknown compression algorithm (4, 99) -> illegal_parameter (47)
  let s = acc(s, 126, (p25bs_cc_pha_alert(4, 100, 200, 0, 0, 1)==47 && p25bs_cc_pha_alert(99, 100, 200, 0, 0, 1)==47) ? 1 : 0) in
  // 1362: uncompressed cert exceeds 65536B bomb cap -> bad_certificate (42)
  let s = acc(s, 126, (p25bs_cc_pha_alert(2, 8192, 65537, 0, 0, 1)==42) ? 1 : 0) in
  // 1363: negative compressed/uncompressed lengths -> bad_certificate (42)
  let s = acc(s, 126, (p25bs_cc_pha_alert(2, -1, 100, 0, 0, 1)==42 && p25bs_cc_pha_alert(2, 100, -1, 0, 0, 1)==42) ? 1 : 0) in
  // 1364: decompression ratio bomb (>16x) -> bad_certificate (42)
  let s = acc(s, 126, (p25bs_cc_pha_alert(2, 100, 1601, 0, 0, 1)==42) ? 1 : 0) in
  // 1365: unsolicited PHA CertReq when not offered -> unexpected_message (10)
  let s = acc(s, 126, (p25bs_cc_pha_alert(0, 0, 1000, 0, 8, 0)==10) ? 1 : 0) in
  // 1366: server receiving PHA CertReq -> unexpected_message (10)
  let s = acc(s, 126, (p25bs_cc_pha_alert(0, 0, 1000, 1, 8, 1)==10) ? 1 : 0) in
  // 1367: PHA context length out of u8 bounds (-1, 256) -> decode_error (50)
  let s = acc(s, 126, (p25bs_cc_pha_alert(0, 0, 1000, 1, -1, 0)==50 && p25bs_cc_pha_alert(0, 0, 1000, 1, 256, 0)==50) ? 1 : 0) in
  // 1368: valid max PHA context (255B) & max uncompressed cert (65536B) -> 0
  acc(s, 126, (p25bs_cc_pha_alert(2, 4096, 65536, 1, 255, 0)==0) ? 1 : 0);


// Keying Material Exporter (RFC 8446 §7.5) & Exported Authenticators (RFC 9261)
/// Implements p25bt exporter ea alert (6 args) -> int.
fn p25bt_exporter_ea_alert(exp_len:int, label_len:int, ctx_len:int, has_hs_secret:int, ea_role_ok:int, ea_ctx_dup:int) -> int =
  (has_hs_secret == 0) ? 10 :
  (label_len < 1 || label_len > 246 || ctx_len < 0 || ctx_len > 65535) ? 50 :
  (exp_len < 1 || exp_len > 8160 || ea_role_ok == 0 || ea_ctx_dup != 0) ? 47 : 0;

// Final Finished transition, middlebox CCS flood & key-epoch limit (RFC 8446 §4.4.4, App D.4)
/// Implements p25bt end state alert (6 args) -> int.
fn p25bt_end_state_alert(fin_ok:int, transcript_ok:int, ccs_cnt:int, eof_after_fin:int, key_epoch:int, max_epoch:int) -> int =
  (transcript_ok == 0 || fin_ok == 0) ? 51 :
  (ccs_cnt > 1 || eof_after_fin != 0) ? 10 :
  (key_epoch < 0 || key_epoch > max_epoch) ? 80 : 0;

/// Executes run g70a (1 arg) -> ints.
fn run_g70a(s:ints) -> ints =
  // 1369: valid exporter (32B, label=16B, ctx=32B, secret ready, valid EA role, unique ctx)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, 32, 1, 1, 0)==0) ? 1 : 0) in
  // 1370: valid boundary exp_len=1/8160, label=1/246, ctx=0/65535
  let s = acc(s, 127, (p25bt_exporter_ea_alert(1, 1, 0, 1, 1, 0)==0 && p25bt_exporter_ea_alert(8160, 246, 65535, 1, 1, 0)==0) ? 1 : 0) in
  // 1371: export before handshake secret established -> unexpected_message (10)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, 32, 0, 1, 0)==10) ? 1 : 0) in
  // 1372: label_len out of TLS 1.3 HKDF label bounds (0, 247) -> decode_error (50)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 0, 0, 1, 1, 0)==50 && p25bt_exporter_ea_alert(32, 247, 0, 1, 1, 0)==50) ? 1 : 0) in
  // 1373: context length out of u16 bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, -1, 1, 1, 0)==50 && p25bt_exporter_ea_alert(32, 16, 65536, 1, 1, 0)==50) ? 1 : 0) in
  // 1374: exp_len out of HKDF-Expand-SHA256 bounds (0, 8161) -> illegal_parameter (47)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(0, 16, 0, 1, 1, 0)==47 && p25bt_exporter_ea_alert(8161, 16, 0, 1, 1, 0)==47) ? 1 : 0) in
  // 1375: Exported Authenticator wrong role -> illegal_parameter (47)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, 16, 1, 0, 0)==47) ? 1 : 0) in
  // 1376: Exported Authenticator duplicate/replayed context -> illegal_parameter (47)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, 16, 1, 1, 1)==47) ? 1 : 0) in
  // 1377: missing secret takes precedence over label/exp/EA errors -> unexpected_message (10)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(0, 0, -1, 0, 0, 1)==10) ? 1 : 0) in
  // 1378: label bounds precede exp_len/EA errors -> decode_error (50)
  acc(s, 127, (p25bt_exporter_ea_alert(9999, 300, 0, 1, 0, 1)==50) ? 1 : 0);

/// Executes run g70b (1 arg) -> ints.
fn run_g70b(s:ints) -> ints =
  // 1379: valid Finished transition (mac ok, transcript ok, ccs=0, clean, epoch=0/64)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 0, 0, 0, 64)==0) ? 1 : 0) in
  // 1380: valid single compatibility CCS (ccs=1) and boundary epoch == max_epoch
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 1, 0, 64, 64)==0) ? 1 : 0) in
  // 1381: Finished MAC verification failed -> decrypt_error (51)
  let s = acc(s, 127, (p25bt_end_state_alert(0, 1, 0, 0, 0, 64)==51) ? 1 : 0) in
  // 1382: transcript binding mismatch at Finished -> decrypt_error (51)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 0, 0, 0, 0, 64)==51) ? 1 : 0) in
  // 1383: repeated middlebox CCS flood (ccs_cnt=2) -> unexpected_message (10)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 2, 0, 0, 64)==10) ? 1 : 0) in
  // 1384: unclean EOF/truncation immediately after Finished -> unexpected_message (10)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 0, 1, 0, 64)==10) ? 1 : 0) in
  // 1385: negative key epoch -> internal_error (80)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 0, 0, -1, 64)==80) ? 1 : 0) in
  // 1386: key epoch overflow past max_epoch (65 > 64) -> internal_error (80)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 0, 0, 65, 64)==80) ? 1 : 0) in
  // 1387: Finished/transcript failure takes precedence over CCS flood & epoch -> decrypt_error (51)
  let s = acc(s, 127, (p25bt_end_state_alert(0, 0, 5, 1, 99, 64)==51) ? 1 : 0) in
  // 1388: CCS flood takes precedence over epoch error -> unexpected_message (10)
  acc(s, 127, (p25bt_end_state_alert(1, 1, 3, 0, 99, 64)==10) ? 1 : 0);

/// Executes main (1 arg) -> ints.
effect(pure) fn main(s:ints) -> ints =
  let s = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 0), 1, 0), 2, 460), 3, 0), 4, 1), 6, 1), 7, 1), 8, 1), 9, 1), 10, 1), 11, 1), 12, 1), 13, 1), 14, 1), 15, 1), 116, 1), 117, 1), 118, 1), 119, 1), 120, 1), 121, 1), 122, 1), 123, 1), 124, 1), 125, 1), 126, 1), 127, 1) in
  let s = run_g48c(run_g48b(run_g48a(s))) in
  let s = run_g49c(run_g49b(run_g49a(s))) in
  let s = run_g50c(run_g50b(run_g50a(s))) in
  let s = run_g51b(run_g51a(s)) in
  let s = run_g52b(run_g52a(s)) in
  let s = iterate(sum_step, 100, s) in
  let s = run_g53b(run_g53a(s)) in
  let s = run_g54b(run_g54a(s)) in
  let s = run_g55b(run_g55a(s)) in
  let s = run_g56b(run_g56a(s)) in
  let s = run_g57b(run_g57a(s)) in
  let s = run_g58b(run_g58a(s)) in
  let s = run_g59b(run_g59a(s)) in
  let s = run_g60b(run_g60a(s)) in
  let s = run_g61b(run_g61a(s)) in
  let s = run_g62b(run_g62a(s)) in
  let s = run_g63b(run_g63a(s)) in
  let s = run_g64b(run_g64a(s)) in
  let s = run_g65b(run_g65a(s)) in
  let s = run_g66b(run_g66a(s)) in
  let s = run_g67b(run_g67a(s)) in
  let s = run_g68b(run_g68a(s)) in
  let s = run_g69b(run_g69a(s)) in
  let s = run_g70b(run_g70a(s)) in
  let all_ok = (rd(s, 1) == 460 && rd(s, 3) == 0 && rd(s, 4) == 1 && rd(s, 6) == 1 && rd(s, 7) == 1 && rd(s, 8) == 1 && rd(s, 9) == 1 && rd(s, 10) == 1 && rd(s, 11) == 1 && rd(s, 12) == 1 && rd(s, 13) == 1 && rd(s, 14) == 1 && rd(s, 15) == 1 && rd(s, 116) == 1 && rd(s, 117) == 1 && rd(s, 118) == 1 && rd(s, 119) == 1 && rd(s, 120) == 1 && rd(s, 121) == 1 && rd(s, 122) == 1 && rd(s, 123) == 1 && rd(s, 124) == 1 && rd(s, 125) == 1 && rd(s, 126) == 1 && rd(s, 127) == 1) ? 1 : 0 in
  wr(wr(s, 0, all_ok), 5, 1412510568); // 0x54313368 "T13h"
