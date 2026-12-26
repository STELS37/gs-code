fn run_g32b(s:ints) -> ints =
  // 616: valid SHA-256 (32 B) transcript hash accepted
  let c0 = wr(s, 8559, (p25ag_transcript_alert(32, 32, 0, 1, 1)==0) ? 1 : 0) in
  // 617: valid SHA-384 (48 B) transcript hash accepted
  let c1 = wr(c0, 8560, (p25ag_transcript_alert(48, 48, 0, 1, 1)==0) ? 1 : 0) in
  // 618: mismatched hash length (32 vs 48, 16 vs 32) rejected with decrypt_error alert 51
  let c2 = wr(c1, 8561, (p25ag_transcript_alert(32, 48, 0, 1, 1)==51 && p25ag_transcript_alert(16, 32, 0, 1, 1)==51) ? 1 : 0) in
  // 619: all-zero transcript hash rejected with alert 51
  let c3 = wr(c2, 8562, (p25ag_transcript_alert(32, 32, 1, 1, 1)==51) ? 1 : 0) in
  // 620: altered handshake message order rejected with unexpected_message alert 10
  let c4 = wr(c3, 8563, (p25ag_transcript_alert(32, 32, 0, 0, 1)==10 && p25ag_transcript_alert(32, 32, 0, 2, 1)==10) ? 1 : 0) in
  // 621: transcript hash mismatch rejected with alert 51
  let c5 = wr(c4, 8564, (p25ag_transcript_alert(32, 32, 0, 1, 0)==51) ? 1 : 0) in
  // 622: unsupported expected_len (e.g. 20=SHA-1, 0, -1) fail-closed with alert 51
  wr(c5, 8565, (p25ag_transcript_alert(20, 20, 0, 1, 1)==51 && p25ag_transcript_alert(0, 0, 0, 1, 1)==51 && p25ag_transcript_alert(32, 0 - 1, 0, 1, 1)==51) ? 1 : 0);

// g32c: max_fragment_length (RFC 6066) vs record_size_limit (RFC 8449) mutual exclusion
// mfl_present: 0/1, mfl_enum: 1..4 (512, 1024, 2048, 4096).
// rsl_present: 0/1, rsl_val: 64..16385.
// Returns 0 if valid, 47 (illegal_parameter) for simultaneous conflicting negotiation,
// invalid enum values (!= 1..4), or out-of-range record_size_limit.
fn p25ag_mfl_rsl_alert(mfl_present:int, mfl_enum:int, rsl_present:int, rsl_val:int) -> int =
  ((mfl_present != 0 && mfl_present != 1) || (rsl_present != 0 && rsl_present != 1)) ? 47 :
  ((mfl_present == 1 && rsl_present == 1) ? 47 :
  ((mfl_present == 1 && (mfl_enum < 1 || mfl_enum > 4)) ? 47 :
  ((rsl_present == 1 && (rsl_val < 64 || rsl_val > 16385)) ? 47 : 0)));

fn run_g32c(s:ints) -> ints =
  // 623: neither extension present accepted
  let c0 = wr(s, 8566, (p25ag_mfl_rsl_alert(0, 0, 0, 0)==0) ? 1 : 0) in
  // 624: valid max_fragment_length alone (enums 1..4) accepted
  let c1 = wr(c0, 8567, (p25ag_mfl_rsl_alert(1, 1, 0, 0)==0 && p25ag_mfl_rsl_alert(1, 4, 0, 0)==0) ? 1 : 0) in
  // 625: valid record_size_limit alone (64..16385) accepted
  let c2 = wr(c1, 8568, (p25ag_mfl_rsl_alert(0, 0, 1, 64)==0 && p25ag_mfl_rsl_alert(0, 0, 1, 16385)==0) ? 1 : 0) in
  // 626: simultaneous max_fragment_length + record_size_limit rejected with alert 47
  let c3 = wr(c2, 8569, (p25ag_mfl_rsl_alert(1, 2, 1, 1024)==47 && p25ag_mfl_rsl_alert(1, 4, 1, 4096)==47) ? 1 : 0) in
  // 627: invalid max_fragment_length enum (0, 5, -1) rejected with alert 47
  let c4 = wr(c3, 8570, (p25ag_mfl_rsl_alert(1, 0, 0, 0)==47 && p25ag_mfl_rsl_alert(1, 5, 0, 0)==47 && p25ag_mfl_rsl_alert(1, 0 - 1, 0, 0)==47) ? 1 : 0) in
  // 628: invalid record_size_limit range or invalid presence flags rejected with alert 47
  wr(c4, 8571, (p25ag_mfl_rsl_alert(0, 0, 1, 63)==47 && p25ag_mfl_rsl_alert(0, 0, 1, 16386)==47 && p25ag_mfl_rsl_alert(2, 1, 0, 0)==47) ? 1 : 0);


// Phase 2.5ah: signature_algorithms_cert (RFC 8446 s4.2.3),
// ALPN protocol selection (RFC 7301), and NewSessionTicket nonce /
// max_ticket_age replay hardening (RFC 8446 s4.6.1).

fn p25ah_is_legacy_cert_sigalg(alg:int) -> int =
  // Legacy MD5 / SHA-1 cert sig algs forbidden in TLS 1.3
  (alg == 257 || alg == 513 || alg == 514 || alg == 515) ? 1 : 0;

fn p25ah_is_valid_cert_sigalg(alg:int) -> int =
  (alg == 1027 || alg == 1283 || alg == 1539 || alg == 2052 || alg == 2053 || alg == 2054 || alg == 2055 || alg == 2056 || alg == 1025 || alg == 1281 || alg == 1537) ? 1 : 0;

fn p25ah_sigalg_cert_alert(list_len:int, alg0:int, alg1:int, has_legacy:int, has_dup:int) -> int =
  (list_len <= 0 || list_len > 64 || (list_len % 2) != 0) ? 47 :
  (has_legacy != 0 || p25ah_is_legacy_cert_sigalg(alg0) == 1 || (list_len >= 4 && p25ah_is_legacy_cert_sigalg(alg1) == 1)) ? 43 :
  (has_dup != 0 || alg0 <= 0 || p25ah_is_valid_cert_sigalg(alg0) == 0) ? 47 :
  (list_len >= 4 && (alg1 <= 0 || p25ah_is_valid_cert_sigalg(alg1) == 0)) ? 47 :
  0;

fn p25ah_alpn_alert(client_count:int, c0:int, c1:int, c2:int, srv_count:int, srv_id:int, srv_len:int) -> int =
  (client_count <= 0 || client_count > 16) ? 47 :
  (srv_count == 0) ? 120 :
  (srv_count != 1) ? 47 :
  (srv_len <= 0 || srv_len > 255) ? 120 :
  (srv_id == c0 || (client_count >= 2 && srv_id == c1) || (client_count >= 3 && srv_id == c2)) ? 0 :
  120;

fn p25ah_nst_replay_alert(lifetime:int, nonce_len:int, nonce_val:int, prev_nonce:int, age_add:int, obf_age:int) -> int =
  (lifetime <= 0 || lifetime > 604800) ? 47 :
  (nonce_len <= 0 || nonce_len > 255) ? 47 :
  (nonce_val == prev_nonce) ? 47 :
  (age_add < 0 || obf_age < 0 || age_add > 4294967295 || obf_age > 4294967295) ? 47 :
  let delta = (obf_age >= age_add) ? (obf_age - age_add) : (4294967296 + obf_age - age_add) in
  (delta > lifetime * 1000) ? 47 : 0;

// g33a: checks 629..635 -> s[8572..8578] (signature_algorithms_cert, RFC 8446 s4.2.3)
fn run_g33a(s:ints) -> ints =
  // 629: valid modern pair (ecdsa_secp256r1_sha256=0x0403, rsa_pss_rsae_sha256=0x0804)
  let c0 = wr(s, 8572, (p25ah_sigalg_cert_alert(4, 1027, 2052, 0, 0)==0) ? 1 : 0) in
  // 630: valid single Ed25519 (0x0807=2055) and ECDSA-P384-SHA384 (0x0503=1283)
  let c1 = wr(c0, 8573, (p25ah_sigalg_cert_alert(2, 2055, 0, 0, 0)==0 && p25ah_sigalg_cert_alert(2, 1283, 0, 0, 0)==0) ? 1 : 0) in
  // 631: empty, negative, or odd list length rejected with alert 47
  let c2 = wr(c1, 8574, (p25ah_sigalg_cert_alert(0, 1027, 0, 0, 0)==47 && p25ah_sigalg_cert_alert(0 - 2, 1027, 0, 0, 0)==47 && p25ah_sigalg_cert_alert(3, 1027, 2052, 0, 0)==47) ? 1 : 0) in
  // 632: oversized list (> 64 bytes) rejected with alert 47
  let c3 = wr(c2, 8575, (p25ah_sigalg_cert_alert(66, 1027, 2052, 0, 0)==47 && p25ah_sigalg_cert_alert(128, 1027, 2052, 0, 0)==47) ? 1 : 0) in
  // 633: legacy SHA-1 algorithms (0x0201=513, 0x0202=514, 0x0203=515) rejected with alert 43
  let c4 = wr(c3, 8576, (p25ah_sigalg_cert_alert(2, 513, 0, 0, 0)==43 && p25ah_sigalg_cert_alert(4, 1027, 514, 0, 0)==43 && p25ah_sigalg_cert_alert(2, 515, 0, 0, 0)==43) ? 1 : 0) in
  // 634: legacy MD5 (0x0101=257) or has_legacy flag rejected with alert 43
  let c5 = wr(c4, 8577, (p25ah_sigalg_cert_alert(2, 257, 0, 0, 0)==43 && p25ah_sigalg_cert_alert(4, 1027, 2052, 1, 0)==43) ? 1 : 0) in
  // 635: duplicate entry or zero/unknown alg ID rejected with alert 47
  wr(c5, 8578, (p25ah_sigalg_cert_alert(4, 1027, 2052, 0, 1)==47 && p25ah_sigalg_cert_alert(2, 0, 0, 0, 0)==47 && p25ah_sigalg_cert_alert(4, 1027, 9999, 0, 0)==47) ? 1 : 0);

// g33b: checks 636..642 -> s[8579..8585] (ALPN protocol selection, RFC 7301)
fn run_g33b(s:ints) -> ints =
  // 636: valid single h2 (id=2, len=2) selected from [h2, http/1.1]
  let c0 = wr(s, 8579, (p25ah_alpn_alert(2, 2, 1, 0, 1, 2, 2)==0) ? 1 : 0) in
  // 637: valid selection of 3rd offered protocol (http/1.1=1, h2=2, h3=3)
  let c1 = wr(c0, 8580, (p25ah_alpn_alert(3, 1, 2, 3, 1, 3, 2)==0 && p25ah_alpn_alert(3, 1, 2, 3, 1, 1, 8)==0) ? 1 : 0) in
  // 638: unselected mismatch rejected with no_application_protocol (120)
  let c2 = wr(c1, 8581, (p25ah_alpn_alert(2, 1, 2, 0, 1, 3, 2)==120 && p25ah_alpn_alert(1, 2, 1, 0, 1, 1, 8)==120) ? 1 : 0) in
  // 639: zero-length or oversized protocol name rejected with alert 120
  let c3 = wr(c2, 8582, (p25ah_alpn_alert(2, 2, 1, 0, 1, 2, 0)==120 && p25ah_alpn_alert(2, 2, 1, 0, 1, 2, 256)==120 && p25ah_alpn_alert(2, 2, 1, 0, 1, 2, 0 - 1)==120) ? 1 : 0) in
  // 640: empty server selection (srv_count==0) rejected with alert 120
  let c4 = wr(c3, 8583, (p25ah_alpn_alert(2, 2, 1, 0, 0, 0, 0)==120) ? 1 : 0) in
  // 641: multiple server selections (srv_count>=2) rejected with alert 47
  let c5 = wr(c4, 8584, (p25ah_alpn_alert(2, 2, 1, 0, 2, 2, 2)==47 && p25ah_alpn_alert(2, 2, 1, 0, 0 - 1, 2, 2)==47) ? 1 : 0) in
  // 642: invalid client_count (0, -1, 17) rejected with alert 47
  wr(c5, 8585, (p25ah_alpn_alert(0, 2, 1, 0, 1, 2, 2)==47 && p25ah_alpn_alert(0 - 1, 2, 1, 0, 1, 2, 2)==47 && p25ah_alpn_alert(17, 2, 1, 0, 1, 2, 2)==47) ? 1 : 0);

// g33c: checks 643..648 -> s[8586..8591] (NewSessionTicket nonce & max_ticket_age, RFC 8446 s4.6.1)
fn run_g33c(s:ints) -> ints =
  // 643: valid ticket within 7-day lifetime (3600s), fresh nonce, age=500ms
  let c0 = wr(s, 8586, (p25ah_nst_replay_alert(3600, 8, 101, 100, 1000, 1500)==0) ? 1 : 0) in
  // 644: valid ticket at exact 7-day boundary (604800s) and mod-2^32 wrapped obf_age (age=1000ms)
  let c1 = wr(c0, 8587, (p25ah_nst_replay_alert(604800, 8, 202, 201, 4294967000, 704)==0) ? 1 : 0) in
  // 645: ticket_lifetime > 604800 or <= 0 rejected with alert 47
  let c2 = wr(c1, 8588, (p25ah_nst_replay_alert(604801, 8, 101, 100, 1000, 1500)==47 && p25ah_nst_replay_alert(0, 8, 101, 100, 1000, 1000)==47 && p25ah_nst_replay_alert(0 - 1, 8, 101, 100, 1000, 1000)==47) ? 1 : 0) in
  // 646: duplicate ticket nonce rejected with alert 47
  let c3 = wr(c2, 8589, (p25ah_nst_replay_alert(3600, 8, 100, 100, 1000, 1500)==47 && p25ah_nst_replay_alert(3600, 16, 42, 42, 0, 100)==47) ? 1 : 0) in
  // 647: invalid nonce_len (0, 256, -1) rejected with alert 47
  let c4 = wr(c3, 8590, (p25ah_nst_replay_alert(3600, 0, 101, 100, 1000, 1500)==47 && p25ah_nst_replay_alert(3600, 256, 101, 100, 1000, 1500)==47 && p25ah_nst_replay_alert(3600, 0 - 1, 101, 100, 1000, 1500)==47) ? 1 : 0) in
  // 648: obfuscated ticket age overflow/negative or age > lifetime*1000 rejected with alert 47
  wr(c4, 8591, (p25ah_nst_replay_alert(3600, 8, 101, 100, 1000, 4294967296)==47 && p25ah_nst_replay_alert(3600, 8, 101, 100, 0 - 1, 1000)==47 && p25ah_nst_replay_alert(10, 8, 101, 100, 1000, 11001)==47) ? 1 : 0);


// Phase 2.5ai: heartbeat (RFC 6520) prohibition, renegotiation_info /
// TLS 1.3 legacy downgrade prohibition, and malformed header/extension guard.

fn p25ai_hb_alert(ext_type:int, hb_mode:int, rec_ctype:int, hb_payload_len:int, rec_len:int) -> int =
  // Heartbeat record content_type 24 (0x18) strictly forbidden in TLS 1.3
  (rec_ctype == 24) ? 10 :
  // Heartbeat extension 15 (0x000f) strictly forbidden in TLS 1.3
  (ext_type == 15) ? ((hb_mode != 1 && hb_mode != 2) ? 47 : (hb_payload_len < 0 || hb_payload_len + 16 > rec_len) ? 47 : 110) :
  (hb_mode != 0) ? 47 : 0;

fn p25ai_legacy_alert(ext_type:int, reneg_len:int, cipher_suite:int, comp_method:int, legacy_ver:int) -> int =
  // renegotiation_info (0xff01=65281) with non-empty data forbidden in TLS 1.3
  (ext_type == 65281 && reneg_len > 0) ? 40 :
  (ext_type == 65281 && reneg_len < 0) ? 47 :
  // legacy_version in ServerHello must be 0x0303 (771)
  (legacy_ver != 771) ? 70 :
  // legacy_compression_method must be 0 (null)
  (comp_method != 0) ? 47 :
  // Only TLS 1.3 cipher suites 0x1301..0x1305 (4865..4869) allowed
  (cipher_suite < 4865 || cipher_suite > 4869) ? 47 : 0;

fn p25ai_hdr_alert(dup_ext:int, opaque_type:int, rec_len:int, msg_len:int) -> int =
  (dup_ext != 0) ? 47 :
  (opaque_type < 20 || opaque_type > 23) ? 10 :
  (rec_len <= 0) ? 50 :
  (rec_len > 16640) ? 22 :
  (msg_len < 0 || msg_len + 4 > rec_len) ? 50 : 0;

// g34a: checks 649..655 -> s[8592..8598] (heartbeat RFC 6520 strict prohibition)
fn run_g34a(s:ints) -> ints =
  // 649: normal non-heartbeat extension & ApplicationData record accepted
  let c0 = wr(s, 8592, (p25ai_hb_alert(0, 0, 23, 0, 128)==0 && p25ai_hb_alert(16, 0, 22, 0, 64)==0) ? 1 : 0) in
  // 650: heartbeat extension (15) peer_allowed_to_send (1) rejected with unsupported_extension (110)
  let c1 = wr(c0, 8593, (p25ai_hb_alert(15, 1, 22, 16, 64)==110) ? 1 : 0) in
  // 651: heartbeat extension (15) peer_not_allowed_to_send (2) rejected with unsupported_extension (110)
  let c2 = wr(c1, 8594, (p25ai_hb_alert(15, 2, 22, 0, 32)==110) ? 1 : 0) in
  // 652: heartbeat record content_type 24 (0x18) rejected with unexpected_message (10)
  let c3 = wr(c2, 8595, (p25ai_hb_alert(0, 0, 24, 0, 64)==10 && p25ai_hb_alert(15, 1, 24, 0, 64)==10) ? 1 : 0) in
  // 653: heartbeat extension with invalid mode (0, 3, -1) rejected with illegal_parameter (47)
  let c4 = wr(c3, 8596, (p25ai_hb_alert(15, 0, 22, 0, 64)==47 && p25ai_hb_alert(15, 3, 22, 0, 64)==47 && p25ai_hb_alert(15, 0 - 1, 22, 0, 64)==47) ? 1 : 0) in
  // 654: heartbleed-style over-read payload (payload_len + 16 > rec_len) rejected with alert 47
  let c5 = wr(c4, 8597, (p25ai_hb_alert(15, 1, 22, 100, 64)==47 && p25ai_hb_alert(15, 1, 22, 0 - 1, 64)==47) ? 1 : 0) in
  // 655: stray non-zero hb_mode without heartbeat ext rejected with alert 47
  wr(c5, 8598, (p25ai_hb_alert(16, 1, 22, 0, 64)==47 && p25ai_hb_alert(0, 2, 23, 0, 64)==47) ? 1 : 0);

// g34b: checks 656..662 -> s[8599..8605] (renegotiation_info & legacy downgrade prohibition)
fn run_g34b(s:ints) -> ints =
  // 656: valid TLS 1.3 ServerHello parameters (0x1301..0x1303, comp=0, legacy_ver=0x0303)
  let c0 = wr(s, 8599, (p25ai_legacy_alert(0, 0, 4865, 0, 771)==0 && p25ai_legacy_alert(0, 0, 4866, 0, 771)==0 && p25ai_legacy_alert(0, 0, 4867, 0, 771)==0) ? 1 : 0) in
  // 657: valid TLS 1.3 CCM suites (0x1304, 0x1305) & empty renegotiation_info (len=0)
  let c1 = wr(c0, 8600, (p25ai_legacy_alert(65281, 0, 4868, 0, 771)==0 && p25ai_legacy_alert(65281, 0, 4869, 0, 771)==0) ? 1 : 0) in
  // 658: non-empty renegotiation_info (RFC 5746) rejected with handshake_failure (40)
  let c2 = wr(c1, 8601, (p25ai_legacy_alert(65281, 1, 4865, 0, 771)==40 && p25ai_legacy_alert(65281, 12, 4866, 0, 771)==40) ? 1 : 0) in
  // 659: negative renegotiation_info len rejected with illegal_parameter (47)
  let c3 = wr(c2, 8602, (p25ai_legacy_alert(65281, 0 - 1, 4865, 0, 771)==47) ? 1 : 0) in
  // 660: legacy_version != 0x0303 (e.g. 0x0302, 0x0304, 0) rejected with protocol_version (70)
  let c4 = wr(c3, 8603, (p25ai_legacy_alert(0, 0, 4865, 0, 770)==70 && p25ai_legacy_alert(0, 0, 4865, 0, 772)==70 && p25ai_legacy_alert(0, 0, 4865, 0, 0)==70) ? 1 : 0) in
  // 661: non-zero legacy_compression_method (DEFLATE=1, custom=2) rejected with alert 47
  let c5 = wr(c4, 8604, (p25ai_legacy_alert(0, 0, 4865, 1, 771)==47 && p25ai_legacy_alert(0, 0, 4865, 0 - 1, 771)==47) ? 1 : 0) in
  // 662: non-TLS-1.3 cipher suite (0x002f, 0xc02f, 0x1300, 0x1306) rejected with alert 47
  wr(c5, 8605, (p25ai_legacy_alert(0, 0, 47, 0, 771)==47 && p25ai_legacy_alert(0, 0, 49199, 0, 771)==47 && p25ai_legacy_alert(0, 0, 4864, 0, 771)==47 && p25ai_legacy_alert(0, 0, 4870, 0, 771)==47) ? 1 : 0);

// g34c: checks 663..668 -> s[8606..8611] (malformed header & duplicate extension guard)
fn run_g34c(s:ints) -> ints =
  // 663: valid record headers (CCS=20, Alert=21, Handshake=22, AppData=23)
  let c0 = wr(s, 8606, (p25ai_hdr_alert(0, 20, 5, 1)==0 && p25ai_hdr_alert(0, 21, 6, 2)==0 && p25ai_hdr_alert(0, 22, 128, 124)==0 && p25ai_hdr_alert(0, 23, 16640, 16636)==0) ? 1 : 0) in
  // 664: duplicate extension flag rejected with illegal_parameter (47)
  let c1 = wr(c0, 8607, (p25ai_hdr_alert(1, 22, 64, 32)==47 && p25ai_hdr_alert(2, 22, 64, 32)==47) ? 1 : 0) in
  // 665: invalid outer opaque_type (0, 19, 24, 255) rejected with unexpected_message (10)
  let c2 = wr(c1, 8608, (p25ai_hdr_alert(0, 0, 64, 16)==10 && p25ai_hdr_alert(0, 19, 64, 16)==10 && p25ai_hdr_alert(0, 24, 64, 16)==10 && p25ai_hdr_alert(0, 255, 64, 16)==10) ? 1 : 0) in
  // 666: zero/negative record length rejected with decode_error (50)
  let c3 = wr(c2, 8609, (p25ai_hdr_alert(0, 23, 0, 0)==50 && p25ai_hdr_alert(0, 22, 0 - 1, 0)==50) ? 1 : 0) in
  // 667: oversized ciphertext record (> 16640 B) rejected with record_overflow (22)
  let c4 = wr(c3, 8610, (p25ai_hdr_alert(0, 23, 16641, 100)==22 && p25ai_hdr_alert(0, 23, 32768, 100)==22) ? 1 : 0) in
  // 668: handshake msg_len overflow or negative rejected with decode_error (50)
  wr(c4, 8611, (p25ai_hdr_alert(0, 22, 16, 13)==50 && p25ai_hdr_alert(0, 22, 3, 0)==50 && p25ai_hdr_alert(0, 22, 16, 0 - 1)==50) ? 1 : 0);


// Phase 2.5aj: Fixed-Tail Region Result ABI (g4..g35 -> s[9216..9247], checks -> s[7944..9215])
// + strict KeyUpdate bounds (RFC 8446 s4.6.3), early_data max size / anti-replay (s4.2.10),
// and post_handshake_auth / certificate_request_context bounds (s4.2.6, s4.6.2).

fn p25aj_ku_alert(msg_len:int, upd_req:int, cur_epoch:int, in_handshake:int, has_pending:int) -> int =
  (in_handshake != 0) ? 10 :
  (msg_len != 1) ? 50 :
  (upd_req != 0 && upd_req != 1) ? 47 :
  (cur_epoch < 0 || cur_epoch >= 4294967295) ? 80 :
  (has_pending < 0 || has_pending > 1) ? 10 : 0;

fn p25aj_early_alert(max_early:int, sent_bytes:int, has_psk:int, is_replay:int, eoed_seen:int) -> int =
  (has_psk == 0) ? 47 :
  (eoed_seen != 0) ? 10 :
  (is_replay != 0) ? 47 :
  (max_early <= 0 || max_early > 16384) ? 47 :
  (sent_bytes < 0 || sent_bytes > max_early) ? 22 : 0;

fn p25aj_pha_alert(pha_ext_offered:int, in_handshake:int, ctx_len:int, dup_ctx:int) -> int =
  (in_handshake == 0 && pha_ext_offered == 0) ? 10 :
  (ctx_len < 0 || ctx_len > 255) ? 50 :
  (in_handshake == 0 && ctx_len == 0) ? 47 :
  (dup_ctx != 0) ? 47 : 0;

// g35a: checks 669..675 -> s[8612..8618] (strict KeyUpdate bounds, RFC 8446 s4.6.3)
fn run_g35a(s:ints) -> ints =
  // 669: valid KeyUpdate update_not_requested (0) and update_requested (1) post-handshake
  let c0 = wr(s, 8612, (p25aj_ku_alert(1, 0, 0, 0, 0)==0 && p25aj_ku_alert(1, 1, 7, 0, 1)==0) ? 1 : 0) in
  // 670: KeyUpdate during handshake forbidden -> unexpected_message (10)
  let c1 = wr(c0, 8613, (p25aj_ku_alert(1, 0, 0, 1, 0)==10 && p25aj_ku_alert(1, 1, 0, 1, 0)==10) ? 1 : 0) in
  // 671: malformed KeyUpdate msg_len != 1 -> decode_error (50)
  let c2 = wr(c1, 8614, (p25aj_ku_alert(0, 0, 0, 0, 0)==50 && p25aj_ku_alert(2, 1, 0, 0, 0)==50 && p25aj_ku_alert(0 - 1, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 672: invalid update_requested enum (2, -1) -> illegal_parameter (47)
  let c3 = wr(c2, 8615, (p25aj_ku_alert(1, 2, 0, 0, 0)==47 && p25aj_ku_alert(1, 0 - 1, 0, 0, 0)==47) ? 1 : 0) in
  // 673: epoch exhaustion (>= 2^32-1 or negative) -> internal_error (80)
  let c4 = wr(c3, 8616, (p25aj_ku_alert(1, 0, 4294967295, 0, 0)==80 && p25aj_ku_alert(1, 0, 0 - 1, 0, 0)==80) ? 1 : 0) in
  // 674: valid near-max epoch (2^32-2) accepted
  let c5 = wr(c4, 8617, (p25aj_ku_alert(1, 1, 4294967294, 0, 0)==0) ? 1 : 0) in
  // 675: pending KeyUpdate flood (>1 or <0) -> unexpected_message (10)
  wr(c5, 8618, (p25aj_ku_alert(1, 1, 1, 0, 2)==10 && p25aj_ku_alert(1, 0, 1, 0, 0 - 1)==10) ? 1 : 0);

// g35b: checks 676..682 -> s[8619..8625] (early_data max size & anti-replay, RFC 8446 s4.2.10)
fn run_g35b(s:ints) -> ints =
  // 676: valid 0-RTT early_data within max_early_data_size
  let c0 = wr(s, 8619, (p25aj_early_alert(16384, 4096, 1, 0, 0)==0 && p25aj_early_alert(16384, 16384, 1, 0, 0)==0) ? 1 : 0) in
  // 677: early_data without PSK rejected with illegal_parameter (47)
  let c1 = wr(c0, 8620, (p25aj_early_alert(4096, 100, 0, 0, 0)==47) ? 1 : 0) in
  // 678: early_data after EndOfEarlyData rejected with unexpected_message (10)
  let c2 = wr(c1, 8621, (p25aj_early_alert(4096, 100, 1, 0, 1)==10) ? 1 : 0) in
  // 679: replayed 0-RTT ticket rejected with illegal_parameter (47)
  let c3 = wr(c2, 8622, (p25aj_early_alert(4096, 100, 1, 1, 0)==47) ? 1 : 0) in
  // 680: invalid max_early_data_size (0, -1, 16385) rejected with alert 47
  let c4 = wr(c3, 8623, (p25aj_early_alert(0, 0, 1, 0, 0)==47 && p25aj_early_alert(0 - 1, 0, 1, 0, 0)==47 && p25aj_early_alert(16385, 100, 1, 0, 0)==47) ? 1 : 0) in
  // 681: early_data exceeding max_early_data_size rejected with record_overflow (22)
  let c5 = wr(c4, 8624, (p25aj_early_alert(4096, 4097, 1, 0, 0)==22 && p25aj_early_alert(16384, 16385, 1, 0, 0)==22) ? 1 : 0) in
  // 682: negative sent_bytes rejected with record_overflow (22)
  wr(c5, 8625, (p25aj_early_alert(4096, 0 - 1, 1, 0, 0)==22) ? 1 : 0);

// g35c: checks 683..688 -> s[8626..8631] (post_handshake_auth & cert_req_context, RFC 8446 s4.2.6/4.6.2)
fn run_g35c(s:ints) -> ints =
  // 683: valid in-handshake CertificateRequest with empty context (len=0)
  let c0 = wr(s, 8626, (p25aj_pha_alert(0, 1, 0, 0)==0) ? 1 : 0) in
  // 684: valid post-handshake CertificateRequest with offered PHA and non-empty context (1..255)
  let c1 = wr(c0, 8627, (p25aj_pha_alert(1, 0, 16, 0)==0 && p25aj_pha_alert(1, 0, 255, 0)==0) ? 1 : 0) in
  // 685: post-handshake CertificateRequest without PHA extension -> unexpected_message (10)
  let c2 = wr(c1, 8628, (p25aj_pha_alert(0, 0, 16, 0)==10) ? 1 : 0) in
  // 686: out-of-range context length (-1, 256) -> decode_error (50)
  let c3 = wr(c2, 8629, (p25aj_pha_alert(1, 0, 0 - 1, 0)==50 && p25aj_pha_alert(1, 0, 256, 0)==50 && p25aj_pha_alert(0, 1, 256, 0)==50) ? 1 : 0) in
  // 687: post-handshake CertificateRequest with empty context -> illegal_parameter (47)
  let c4 = wr(c3, 8630, (p25aj_pha_alert(1, 0, 0, 0)==47) ? 1 : 0) in
  // 688: duplicate certificate_request_context -> illegal_parameter (47)
  wr(c4, 8631, (p25aj_pha_alert(1, 0, 16, 1)==47 && p25aj_pha_alert(0, 1, 8, 1)==47) ? 1 : 0);


// Phase 2.5ak: O(1) extension on Fixed-Tail ABI (checks 689..708 -> s[8632..8651], g36 -> s[9248])
// SNI (RFC 6066), supported_versions (RFC 8446 s4.2.1), cookie & psk_key_exchange_modes (s4.2.2/4.2.9).

fn p25ak_sni_alert(name_type:int, host_len:int, has_dup:int, has_ctrl_or_nul:int, known_host:int) -> int =
  (name_type != 0) ? 47 :
  (host_len <= 0 || host_len > 255) ? 47 :
  (has_dup != 0 || has_ctrl_or_nul != 0) ? 47 :
  (known_host == 0) ? 112 : 0;

fn p25ak_sv_alert(is_server_hello:int, list_len:int, sel_ver:int, has_t13:int) -> int =
  (is_server_hello != 0) ? ((list_len != 0) ? 47 : (sel_ver != 772) ? 70 : 0) :
  (list_len <= 0 || list_len > 254 || (list_len % 2) != 0) ? 47 :
  (has_t13 == 0) ? 70 : 0;

fn p25ak_cookie_psk_alert(has_cookie:int, cookie_len:int, has_psk_modes:int, mode0:int, mode1:int, dup_mode:int) -> int =
  (has_cookie != 0 && (cookie_len <= 0 || cookie_len > 65535)) ? 47 :
  (has_psk_modes != 0 && (dup_mode != 0 || (mode0 != 0 && mode0 != 1) || (mode1 != (0 - 1) && mode1 != 0 && mode1 != 1))) ? 47 :
  0;

// g36a: checks 689..695 -> s[8632..8638] (server_name SNI strict bounds, RFC 6066)
fn run_g36a(s:ints) -> ints =
  // 689: valid SNI host_name (type=0, len=11, known=1)
  let c0 = wr(s, 8632, (p25ak_sni_alert(0, 11, 0, 0, 1)==0 && p25ak_sni_alert(0, 255, 0, 0, 1)==0) ? 1 : 0) in
  // 690: invalid name_type != 0 rejected with illegal_parameter (47)
  let c1 = wr(c0, 8633, (p25ak_sni_alert(1, 11, 0, 0, 1)==47 && p25ak_sni_alert(0 - 1, 11, 0, 0, 1)==47) ? 1 : 0) in
  // 691: empty or negative host_len rejected with alert 47
  let c2 = wr(c1, 8634, (p25ak_sni_alert(0, 0, 0, 0, 1)==47 && p25ak_sni_alert(0, 0 - 5, 0, 0, 1)==47) ? 1 : 0) in
  // 692: oversized host_len (> 255) rejected with alert 47
  let c3 = wr(c2, 8635, (p25ak_sni_alert(0, 256, 0, 0, 1)==47 && p25ak_sni_alert(0, 1024, 0, 0, 1)==47) ? 1 : 0) in
  // 693: duplicate host_name entry rejected with alert 47
  let c4 = wr(c3, 8636, (p25ak_sni_alert(0, 11, 1, 0, 1)==47) ? 1 : 0) in
  // 694: embedded NUL or control bytes rejected with alert 47
  let c5 = wr(c4, 8637, (p25ak_sni_alert(0, 11, 0, 1, 1)==47) ? 1 : 0) in
  // 695: unrecognized host_name rejected with unrecognized_name (112)
  wr(c5, 8638, (p25ak_sni_alert(0, 11, 0, 0, 0)==112) ? 1 : 0);

// g36b: checks 696..702 -> s[8639..8645] (supported_versions, RFC 8446 s4.2.1)
fn run_g36b(s:ints) -> ints =
  // 696: valid ServerHello selecting TLS 1.3 (0x0304=772) with no list
  let c0 = wr(s, 8639, (p25ak_sv_alert(1, 0, 772, 1)==0) ? 1 : 0) in
  // 697: valid ClientHello offering even list [0x0304, 0x0303] with TLS 1.3 present
  let c1 = wr(c0, 8640, (p25ak_sv_alert(0, 4, 0, 1)==0 && p25ak_sv_alert(0, 2, 0, 1)==0) ? 1 : 0) in
  // 698: ServerHello containing a version list forbidden -> illegal_parameter (47)
  let c2 = wr(c1, 8641, (p25ak_sv_alert(1, 2, 772, 1)==47 && p25ak_sv_alert(1, 4, 772, 1)==47) ? 1 : 0) in
  // 699: ServerHello selecting non-0x0304 version -> protocol_version (70)
  let c3 = wr(c2, 8642, (p25ak_sv_alert(1, 0, 771, 0)==70 && p25ak_sv_alert(1, 0, 773, 0)==70 && p25ak_sv_alert(1, 0, 0, 0)==70) ? 1 : 0) in
  // 700: ClientHello empty/negative/odd version list -> illegal_parameter (47)
  let c4 = wr(c3, 8643, (p25ak_sv_alert(0, 0, 0, 1)==47 && p25ak_sv_alert(0, 0 - 2, 0, 1)==47 && p25ak_sv_alert(0, 3, 0, 1)==47) ? 1 : 0) in
  // 701: ClientHello oversized version list (> 254) -> illegal_parameter (47)
  let c5 = wr(c4, 8644, (p25ak_sv_alert(0, 256, 0, 1)==47) ? 1 : 0) in
  // 702: ClientHello without TLS 1.3 offered -> protocol_version (70)
  wr(c5, 8645, (p25ak_sv_alert(0, 2, 0, 0)==70 && p25ak_sv_alert(0, 4, 0, 0)==70) ? 1 : 0);

// g36c: checks 703..708 -> s[8646..8651] (cookie & psk_key_exchange_modes, RFC 8446 s4.2.2/4.2.9)
fn run_g36c(s:ints) -> ints =
  // 703: valid non-empty cookie + psk_dhe_ke (mode=1)
  let c0 = wr(s, 8646, (p25ak_cookie_psk_alert(1, 32, 1, 1, 0 - 1, 0)==0 && p25ak_cookie_psk_alert(1, 65535, 1, 1, 0, 0)==0) ? 1 : 0) in
  // 704: valid no-cookie + psk_ke (mode=0) only
  let c1 = wr(c0, 8647, (p25ak_cookie_psk_alert(0, 0, 1, 0, 0 - 1, 0)==0 && p25ak_cookie_psk_alert(0, 0, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 705: empty or negative cookie when present -> illegal_parameter (47)
  let c2 = wr(c1, 8648, (p25ak_cookie_psk_alert(1, 0, 0, 0, 0 - 1, 0)==47 && p25ak_cookie_psk_alert(1, 0 - 1, 0, 0, 0 - 1, 0)==47) ? 1 : 0) in
  // 706: oversized cookie (> 65535) -> illegal_parameter (47)
  let c3 = wr(c2, 8649, (p25ak_cookie_psk_alert(1, 65536, 0, 0, 0 - 1, 0)==47) ? 1 : 0) in
  // 707: duplicate psk_key_exchange_mode -> illegal_parameter (47)
  let c4 = wr(c3, 8650, (p25ak_cookie_psk_alert(0, 0, 1, 1, 1, 1)==47 && p25ak_cookie_psk_alert(0, 0, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 708: unknown psk_key_exchange_mode (2, -2) -> illegal_parameter (47)
  wr(c4, 8651, (p25ak_cookie_psk_alert(0, 0, 1, 2, 0 - 1, 0)==47 && p25ak_cookie_psk_alert(0, 0, 1, 1, 2, 0)==47 && p25ak_cookie_psk_alert(0, 0, 1, 0 - 2, 0 - 1, 0)==47) ? 1 : 0);


// Phase 2.5al: O(1) extension on Fixed-Tail ABI (checks 709..728 -> s[8652..8671], g37 -> s[9249])
// signature_algorithms (RFC 8446 s4.2.3), key_share (s4.2.8), record_size_limit (RFC 8449) & padding (RFC 7685).

fn p25al_sigalg_ok(alg:int) -> int =
  (alg == 1027 || alg == 1283 || alg == 1539 || alg == 2052 || alg == 2053 || alg == 2054 || alg == 2055 || alg == 2056) ? 1 : 0;

fn p25al_sa_alert(ch_len:int, c0:int, c1:int, sh_alg:int, has_dup:int) -> int =
  (ch_len <= 0 || ch_len > 64 || (ch_len % 2) != 0) ? 47 :
  (has_dup != 0) ? 47 :
  (p25al_sigalg_ok(c0) == 0 || (ch_len >= 4 && p25al_sigalg_ok(c1) == 0)) ? 47 :
  (sh_alg != c0 && (ch_len < 4 || sh_alg != c1)) ? 47 : 0;

fn p25al_ks_alert(ch_g0:int, ch_g1:int, sh_g:int, dup_share:int, kex_len:int) -> int =
  (dup_share != 0) ? 47 :
  (kex_len <= 0 || kex_len > 2048) ? 47 :
  (ch_g0 < 23 || ch_g0 > 30 || (ch_g1 != 0 && (ch_g1 < 23 || ch_g1 > 30))) ? 47 :
  (sh_g != ch_g0 && (ch_g1 == 0 || sh_g != ch_g1)) ? 47 : 0;

fn p25al_rsl_pad_alert(has_rsl:int, rsl_val:int, has_mfl:int, pad_len:int, pad_nonzero:int) -> int =
  (has_rsl != 0 && has_mfl != 0) ? 47 :
  (has_rsl != 0 && (rsl_val < 64 || rsl_val > 16385)) ? 47 :
  (pad_len < 0 || pad_len > 16384) ? 50 :
  (pad_nonzero != 0) ? 47 : 0;

// g37a: checks 709..715 -> s[8652..8658] (signature_algorithms CH vs SH, RFC 8446 s4.2.3)
fn run_g37a(s:ints) -> ints =
  // 709: valid CH [ecdsa_secp256r1_sha256=1027, rsa_pss_rsae_sha256=2052], SH selects 1027
  let c0 = wr(s, 8652, (p25al_sa_alert(4, 1027, 2052, 1027, 0)==0 && p25al_sa_alert(4, 1027, 2052, 2052, 0)==0) ? 1 : 0) in
  // 710: valid single Ed25519 (2055)
  let c1 = wr(c0, 8653, (p25al_sa_alert(2, 2055, 0, 2055, 0)==0) ? 1 : 0) in
  // 711: empty/negative/odd CH list rejected with illegal_parameter (47)
  let c2 = wr(c1, 8654, (p25al_sa_alert(0, 1027, 0, 1027, 0)==47 && p25al_sa_alert(0 - 2, 1027, 0, 1027, 0)==47 && p25al_sa_alert(3, 1027, 2052, 1027, 0)==47) ? 1 : 0) in
  // 712: oversized CH list (> 64) rejected with alert 47
  let c3 = wr(c2, 8655, (p25al_sa_alert(66, 1027, 2052, 1027, 0)==47) ? 1 : 0) in
  // 713: duplicate signature algorithm rejected with alert 47
  let c4 = wr(c3, 8656, (p25al_sa_alert(4, 1027, 1027, 1027, 1)==47) ? 1 : 0) in
  // 714: legacy PKCS1/SHA1/MD5 (1025, 513, 257) rejected in TLS 1.3 handshake with alert 47
  let c5 = wr(c4, 8657, (p25al_sa_alert(2, 1025, 0, 1025, 0)==47 && p25al_sa_alert(2, 513, 0, 513, 0)==47 && p25al_sa_alert(4, 1027, 257, 1027, 0)==47) ? 1 : 0) in
  // 715: SH selects algorithm not offered in CH rejected with alert 47
  wr(c5, 8658, (p25al_sa_alert(4, 1027, 2052, 2055, 0)==47 && p25al_sa_alert(2, 1027, 2052, 2052, 0)==47) ? 1 : 0);

// g37b: checks 716..722 -> s[8659..8665] (key_share CH/SH, RFC 8446 s4.2.8)
fn run_g37b(s:ints) -> ints =
  // 716: valid x25519 (29) share, len=32
  let c0 = wr(s, 8659, (p25al_ks_alert(29, 0, 29, 0, 32)==0) ? 1 : 0) in
  // 717: valid [x25519=29, secp256r1=23], SH picks secp256r1
  let c1 = wr(c0, 8660, (p25al_ks_alert(29, 23, 23, 0, 65)==0) ? 1 : 0) in
  // 718: duplicate key_share entry in CH rejected with alert 47
  let c2 = wr(c1, 8661, (p25al_ks_alert(29, 29, 29, 1, 32)==47) ? 1 : 0) in
  // 719: zero/negative/oversized kex_len rejected with alert 47
  let c3 = wr(c2, 8662, (p25al_ks_alert(29, 0, 29, 0, 0)==47 && p25al_ks_alert(29, 0, 29, 0, 0 - 1)==47 && p25al_ks_alert(29, 0, 29, 0, 2049)==47) ? 1 : 0) in
  // 720: out-of-range named group (22, 31, 0) rejected with alert 47
  let c4 = wr(c3, 8663, (p25al_ks_alert(22, 0, 22, 0, 32)==47 && p25al_ks_alert(31, 0, 31, 0, 32)==47 && p25al_ks_alert(0, 0, 0, 0, 32)==47) ? 1 : 0) in
  // 721: invalid secondary CH group (31) rejected with alert 47
  let c5 = wr(c4, 8664, (p25al_ks_alert(29, 31, 29, 0, 32)==47) ? 1 : 0) in
  // 722: SH group not offered in CH rejected with alert 47
  wr(c5, 8665, (p25al_ks_alert(29, 0, 23, 0, 65)==47 && p25al_ks_alert(29, 23, 24, 0, 97)==47) ? 1 : 0);

// g37c: checks 723..728 -> s[8666..8671] (record_size_limit RFC 8449 & padding RFC 7685)
fn run_g37c(s:ints) -> ints =
  // 723: valid RSL boundaries (64, 16385) and zero padding
  let c0 = wr(s, 8666, (p25al_rsl_pad_alert(1, 64, 0, 0, 0)==0 && p25al_rsl_pad_alert(1, 16385, 0, 256, 0)==0) ? 1 : 0) in
  // 724: valid no-RSL + MFL + max valid padding (16384)
  let c1 = wr(c0, 8667, (p25al_rsl_pad_alert(0, 0, 1, 16384, 0)==0) ? 1 : 0) in
  // 725: RSL + MFL mutual exclusion violated -> illegal_parameter (47)
  let c2 = wr(c1, 8668, (p25al_rsl_pad_alert(1, 1024, 1, 0, 0)==47) ? 1 : 0) in
  // 726: invalid RSL (<64 or >16385) -> illegal_parameter (47)
  let c3 = wr(c2, 8669, (p25al_rsl_pad_alert(1, 63, 0, 0, 0)==47 && p25al_rsl_pad_alert(1, 16386, 0, 0, 0)==47) ? 1 : 0) in
  // 727: invalid padding length (<0 or >16384) -> decode_error (50)
  let c4 = wr(c3, 8670, (p25al_rsl_pad_alert(0, 0, 0, 0 - 1, 0)==50 && p25al_rsl_pad_alert(0, 0, 0, 16385, 0)==50) ? 1 : 0) in
  // 728: non-zero padding byte -> illegal_parameter (47)
  wr(c4, 8671, (p25al_rsl_pad_alert(0, 0, 0, 64, 1)==47 && p25al_rsl_pad_alert(1, 1024, 0, 16, 1)==47) ? 1 : 0);

// p25am_psk_alert: RFC 8446 s4.2.9/s4.2.11 psk_key_exchange_modes + pre_shared_key invariants
fn p25am_psk_alert(modes_len:int, mode0:int, id_cnt:int, binder_cnt:int, is_last_ext:int, binder_ok:int) -> int =
  (modes_len < 1 || modes_len > 255) ? 50 :
  (mode0 != 0 && mode0 != 1) ? 47 :
  (id_cnt < 1 || id_cnt > 16) ? 47 :
  (binder_cnt != id_cnt) ? 47 :
  (is_last_ext == 0) ? 47 :
  (binder_ok == 0) ? 51 : 0;

// p25am_ed_alert: RFC 8446 s4.2.10/s4.6.1 early_data + max_early_data_size + ticket_age skew
fn p25am_ed_alert(ed_present:int, psk_offered:int, max_ed:int, ed_len:int, age_skew_ms:int) -> int =
  (ed_present != 0 && psk_offered == 0) ? 47 :
  (ed_present != 0 && (max_ed < 0 || max_ed > 65536)) ? 47 :
  (ed_present != 0 && ed_len > max_ed) ? 10 :
  (age_skew_ms < 0 - 10000 || age_skew_ms > 10000) ? 47 : 0;

// p25am_ph_alert: RFC 8446 s4.6.1/s4.6.3 post-handshake NewSessionTicket / KeyUpdate bounds
fn p25am_ph_alert(hs_done:int, msg_type:int, lifetime:int, ku_req:int, has_early:int) -> int =
  (hs_done == 0) ? 10 :
  (msg_type == 4 && (lifetime < 0 || lifetime > 604800)) ? 47 :
  (msg_type == 24 && (ku_req != 0 && ku_req != 1)) ? 47 :
  (msg_type == 24 && has_early != 0) ? 10 :
  (msg_type != 4 && msg_type != 24) ? 10 : 0;

// g38a: checks 729..735 -> s[8672..8678] (PSK modes & pre_shared_key invariants)
fn run_g38a(s:ints) -> ints =
  // 729: valid psk_dhe_ke (mode=1) and psk_ke (mode=0)
  let c0 = wr(s, 8672, (p25am_psk_alert(1, 1, 1, 1, 1, 1)==0 && p25am_psk_alert(2, 0, 2, 2, 1, 1)==0) ? 1 : 0) in
  // 730: invalid modes_len (0, 256) -> decode_error (50)
  let c1 = wr(c0, 8673, (p25am_psk_alert(0, 1, 1, 1, 1, 1)==50 && p25am_psk_alert(256, 1, 1, 1, 1, 1)==50) ? 1 : 0) in
  // 731: unknown mode (2) -> illegal_parameter (47)
  let c2 = wr(c1, 8674, (p25am_psk_alert(1, 2, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 732: id_cnt out of bounds (0, 17) -> illegal_parameter (47)
  let c3 = wr(c2, 8675, (p25am_psk_alert(1, 1, 0, 0, 1, 1)==47 && p25am_psk_alert(1, 1, 17, 17, 1, 1)==47) ? 1 : 0) in
  // 733: binder_cnt != id_cnt -> illegal_parameter (47)
  let c4 = wr(c3, 8676, (p25am_psk_alert(1, 1, 2, 1, 1, 1)==47 && p25am_psk_alert(1, 1, 1, 2, 1, 1)==47) ? 1 : 0) in
  // 734: pre_shared_key not last extension -> illegal_parameter (47)
  let c5 = wr(c4, 8677, (p25am_psk_alert(1, 1, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 735: bad PSK binder MAC -> decrypt_error (51)
  wr(c5, 8678, (p25am_psk_alert(1, 1, 1, 1, 1, 0)==51) ? 1 : 0);

// g38b: checks 736..742 -> s[8679..8685] (early_data & anti-replay skew window)
fn run_g38b(s:ints) -> ints =
  // 736: valid no early_data
  let c0 = wr(s, 8679, (p25am_ed_alert(0, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 737: valid early_data within max_early_data_size & skew bounds
  let c1 = wr(c0, 8680, (p25am_ed_alert(1, 1, 16384, 16384, 10000)==0 && p25am_ed_alert(1, 1, 16384, 512, 0 - 10000)==0) ? 1 : 0) in
  // 738: early_data without PSK offered -> illegal_parameter (47)
  let c2 = wr(c1, 8681, (p25am_ed_alert(1, 0, 16384, 64, 0)==47) ? 1 : 0) in
  // 739: max_early_data_size out of range -> illegal_parameter (47)
  let c3 = wr(c2, 8682, (p25am_ed_alert(1, 1, 0 - 1, 0, 0)==47 && p25am_ed_alert(1, 1, 65537, 0, 0)==47) ? 1 : 0) in
  // 740: early_data length exceeds max_early_data_size -> unexpected_message (10)
  let c4 = wr(c3, 8683, (p25am_ed_alert(1, 1, 4096, 4097, 0)==10) ? 1 : 0) in
  // 741: ticket age skew > +10000ms rejected -> illegal_parameter (47)
  let c5 = wr(c4, 8684, (p25am_ed_alert(1, 1, 16384, 64, 10001)==47) ? 1 : 0) in
  // 742: ticket age skew < -10000ms rejected -> illegal_parameter (47)
  wr(c5, 8685, (p25am_ed_alert(1, 1, 16384, 64, 0 - 10001)==47) ? 1 : 0);

// g38c: checks 743..748 -> s[8686..8691] (post-handshake NST / KeyUpdate bounds)
fn run_g38c(s:ints) -> ints =
  // 743: valid NewSessionTicket (type=4) lifetime 0 and 604800
  let c0 = wr(s, 8686, (p25am_ph_alert(1, 4, 0, 0, 0)==0 && p25am_ph_alert(1, 4, 604800, 0, 0)==0) ? 1 : 0) in
  // 744: valid KeyUpdate (type=24) request_update=0/1
  let c1 = wr(c0, 8687, (p25am_ph_alert(1, 24, 0, 0, 0)==0 && p25am_ph_alert(1, 24, 0, 1, 0)==0) ? 1 : 0) in
  // 745: post-handshake message before handshake done -> unexpected_message (10)
  let c2 = wr(c1, 8688, (p25am_ph_alert(0, 4, 3600, 0, 0)==10 && p25am_ph_alert(0, 24, 0, 0, 0)==10) ? 1 : 0) in
  // 746: NST lifetime out of bounds (<0 or >604800) -> illegal_parameter (47)
  let c3 = wr(c2, 8689, (p25am_ph_alert(1, 4, 0 - 1, 0, 0)==47 && p25am_ph_alert(1, 4, 604801, 0, 0)==47) ? 1 : 0) in
  // 747: KeyUpdate invalid request_update (2) or during early_data -> alerts 47 / 10
  let c4 = wr(c3, 8690, (p25am_ph_alert(1, 24, 0, 2, 0)==47 && p25am_ph_alert(1, 24, 0, 0, 1)==10) ? 1 : 0) in
  // 748: unexpected post-handshake msg_type (15) -> unexpected_message (10)
  wr(c4, 8691, (p25am_ph_alert(1, 15, 0, 0, 0)==10) ? 1 : 0);

// p25an_ca_oid_alert: RFC 8446 s4.2.4/s4.2.5 certificate_authorities & oid_filters bounds
fn p25an_ca_oid_alert(in_ch:int, ca_len:int, dn_len:int, oid_filter_in_ch:int, oid_len:int, val_len:int) -> int =
  (in_ch != 0 && oid_filter_in_ch != 0) ? 110 :
  (ca_len < 0 || ca_len > 65535) ? 50 :
  (ca_len > 0 && (dn_len < 1 || dn_len > ca_len)) ? 50 :
  (oid_len < 0 || oid_len > 255) ? 50 :
  (val_len < 0 || val_len > 65535) ? 50 :
  (oid_len == 0 && val_len > 0) ? 50 : 0;

// p25an_sv_alert: RFC 8446 s4.2.1/s4.1.3 supported_versions negotiation & downgrade sentinel
fn p25an_sv_alert(ch_len:int, offers_13:int, sh_ver:int, legacy_downgrade_sig:int, is_hrr:int) -> int =
  (ch_len < 2 || ch_len > 254 || (ch_len & 1) != 0) ? 50 :
  (offers_13 == 0 && sh_ver == 772) ? 47 :
  (sh_ver != 772 && sh_ver != 0) ? 70 :
  (legacy_downgrade_sig != 0 && sh_ver != 772) ? 47 :
  (is_hrr != 0 && sh_ver != 772) ? 70 : 0;

// p25an_hrr_cookie_alert: RFC 8446 s4.1.4/s4.2.2/s4.4.1 HRR cookie & single-HRR guard
fn p25an_hrr_cookie_alert(hrr_count:int, cookie_len:int, cookie_echo_match:int, ch2_group_match:int, transcript_msg_hash_ok:int) -> int =
  (hrr_count > 1) ? 10 :
  (cookie_len < 0 || cookie_len > 65535) ? 50 :
  (hrr_count == 1 && cookie_len > 0 && cookie_echo_match == 0) ? 47 :
  (hrr_count == 1 && ch2_group_match == 0) ? 47 :
  (hrr_count == 1 && transcript_msg_hash_ok == 0) ? 51 : 0;

// g39a: checks 749..755 -> s[8692..8698] (certificate_authorities & oid_filters)
fn run_g39a(s:ints) -> ints =
  // 749: valid empty extensions in CH and valid cert_req with oid_filter
  let c0 = wr(s, 8692, (p25an_ca_oid_alert(1, 0, 0, 0, 0, 0)==0 && p25an_ca_oid_alert(0, 128, 32, 0, 8, 16)==0) ? 1 : 0) in
  // 750: oid_filters in ClientHello forbidden -> unsupported_extension (110)
  let c1 = wr(c0, 8693, (p25an_ca_oid_alert(1, 0, 0, 1, 8, 0)==110) ? 1 : 0) in
  // 751: ca_len out of range (<0 or >65535) -> decode_error (50)
  let c2 = wr(c1, 8694, (p25an_ca_oid_alert(0, 0 - 1, 0, 0, 0, 0)==50 && p25an_ca_oid_alert(0, 65536, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 752: dn_len invalid when ca_len > 0 (0 or >ca_len) -> decode_error (50)
  let c3 = wr(c2, 8695, (p25an_ca_oid_alert(0, 32, 0, 0, 0, 0)==50 && p25an_ca_oid_alert(0, 32, 33, 0, 0, 0)==50) ? 1 : 0) in
  // 753: oid_len out of bounds (<0 or >255) -> decode_error (50)
  let c4 = wr(c3, 8696, (p25an_ca_oid_alert(0, 0, 0, 0, 0 - 1, 0)==50 && p25an_ca_oid_alert(0, 0, 0, 0, 256, 0)==50) ? 1 : 0) in
  // 754: val_len out of bounds (<0 or >65535) -> decode_error (50)
  let c5 = wr(c4, 8697, (p25an_ca_oid_alert(0, 0, 0, 0, 4, 0 - 1)==50 && p25an_ca_oid_alert(0, 0, 0, 0, 4, 65536)==50) ? 1 : 0) in
  // 755: non-empty oid_filter value with empty OID -> decode_error (50)
  wr(c5, 8698, (p25an_ca_oid_alert(0, 0, 0, 0, 0, 1)==50) ? 1 : 0);

// g39b: checks 756..762 -> s[8699..8705] (supported_versions & downgrade sentinel)
fn run_g39b(s:ints) -> ints =
  // 756: valid CH offering TLS 1.3 (772=0x0304) and SH selecting 772
  let c0 = wr(s, 8699, (p25an_sv_alert(2, 1, 772, 0, 0)==0 && p25an_sv_alert(4, 1, 772, 0, 1)==0) ? 1 : 0) in
  // 757: valid CH max list len=254
  let c1 = wr(c0, 8700, (p25an_sv_alert(254, 1, 772, 0, 0)==0) ? 1 : 0) in
  // 758: invalid CH list length (0, 3, 256) -> decode_error (50)
  let c2 = wr(c1, 8701, (p25an_sv_alert(0, 1, 772, 0, 0)==50 && p25an_sv_alert(3, 1, 772, 0, 0)==50 && p25an_sv_alert(256, 1, 772, 0, 0)==50) ? 1 : 0) in
  // 759: SH selects TLS 1.3 when CH did not offer it -> illegal_parameter (47)
  let c3 = wr(c2, 8702, (p25an_sv_alert(2, 0, 772, 0, 0)==47) ? 1 : 0) in
  // 760: SH selects legacy version (771=TLS 1.2) -> protocol_version (70)
  let c4 = wr(c3, 8703, (p25an_sv_alert(4, 1, 771, 0, 0)==70) ? 1 : 0) in
  // 761: downgrade sentinel set on non-1.3 SH -> illegal_parameter (47)
  let c5 = wr(c4, 8704, (p25an_sv_alert(4, 1, 0, 1, 0)==47) ? 1 : 0) in
  // 762: HRR without TLS 1.3 selected -> protocol_version (70)
  wr(c5, 8705, (p25an_sv_alert(2, 1, 0, 0, 1)==70) ? 1 : 0);

// g39c: checks 763..768 -> s[8706..8711] (HRR cookie & single-HRR guard)
fn run_g39c(s:ints) -> ints =
  // 763: valid direct 1-RTT (hrr_count=0) and valid single HRR with echoed cookie
  let c0 = wr(s, 8706, (p25an_hrr_cookie_alert(0, 0, 0, 1, 1)==0 && p25an_hrr_cookie_alert(1, 32, 1, 1, 1)==0) ? 1 : 0) in
  // 764: second HRR in same handshake -> unexpected_message (10)
  let c1 = wr(c0, 8707, (p25an_hrr_cookie_alert(2, 32, 1, 1, 1)==10) ? 1 : 0) in
  // 765: cookie_len out of bounds (<0 or >65535) -> decode_error (50)
  let c2 = wr(c1, 8708, (p25an_hrr_cookie_alert(1, 0 - 1, 1, 1, 1)==50 && p25an_hrr_cookie_alert(1, 65536, 1, 1, 1)==50) ? 1 : 0) in
  // 766: CH2 cookie does not match HRR cookie -> illegal_parameter (47)
  let c3 = wr(c2, 8709, (p25an_hrr_cookie_alert(1, 16, 0, 1, 1)==47) ? 1 : 0) in
  // 767: CH2 key_share group does not match HRR selected_group -> illegal_parameter (47)
  let c4 = wr(c3, 8710, (p25an_hrr_cookie_alert(1, 16, 1, 0, 1)==47) ? 1 : 0) in
  // 768: HRR message_hash transcript replacement mismatch -> decrypt_error (51)
  wr(c4, 8711, (p25an_hrr_cookie_alert(1, 16, 1, 1, 0)==51) ? 1 : 0);

// p25ao_cv_alert: RFC 8446 s4.4.3 CertificateVerify scheme, context & signature bounds
fn p25ao_cv_alert(after_cert:int, scheme:int, offered:int, sig_len:int, sig_ok:int) -> int =
  (after_cert == 0) ? 10 :
  (scheme == 1025 || scheme == 513 || scheme == 257) ? 47 :
  (offered == 0) ? 47 :
  (sig_len < 1 || sig_len > 1024) ? 50 :
  (sig_ok == 0) ? 51 : 0;

// p25ao_fin_alert: RFC 8446 s4.4.4/s7.1 Finished verify_data length & MAC match
fn p25ao_fin_alert(state_ok:int, hash_len:int, vd_len:int, mac_match:int, extra_hs:int) -> int =
  (state_ok == 0) ? 10 :
  (hash_len != 32 && hash_len != 48) ? 80 :
  (vd_len != hash_len) ? 50 :
  (mac_match == 0) ? 51 :
  (extra_hs != 0) ? 10 : 0;

// p25ao_close_alert: RFC 8446 s6.1/s6.2 alert framing & close_notify EOF truncation guard
fn p25ao_close_alert(alert_len:int, level:int, desc:int, eof_seen:int, close_notify_seen:int) -> int =
  (alert_len != 2) ? 50 :
  (level != 1 && level != 2) ? 47 :
  (desc == 0 && level == 2) ? 47 :
  (eof_seen != 0 && close_notify_seen == 0) ? 47 : 0;

// g40a: checks 769..775 -> s[8712..8718] (CertificateVerify RFC 8446 s4.4.3)
fn run_g40a(s:ints) -> ints =
  // 769: valid ecdsa_secp256r1_sha256 (1027) and Ed25519 (2055) signatures
  let c0 = wr(s, 8712, (p25ao_cv_alert(1, 1027, 1, 72, 1)==0 && p25ao_cv_alert(1, 2055, 1, 64, 1)==0) ? 1 : 0) in
  // 770: CertificateVerify before Certificate -> unexpected_message (10)
  let c1 = wr(c0, 8713, (p25ao_cv_alert(0, 1027, 1, 72, 1)==10) ? 1 : 0) in
  // 771: legacy PKCS1/SHA1/MD5 schemes (1025, 513, 257) rejected -> illegal_parameter (47)
  let c2 = wr(c1, 8714, (p25ao_cv_alert(1, 1025, 1, 256, 1)==47 && p25ao_cv_alert(1, 513, 1, 256, 1)==47 && p25ao_cv_alert(1, 257, 1, 256, 1)==47) ? 1 : 0) in
  // 772: scheme not offered in signature_algorithms -> illegal_parameter (47)
  let c3 = wr(c2, 8715, (p25ao_cv_alert(1, 2052, 0, 256, 1)==47) ? 1 : 0) in
  // 773: empty or negative sig_len -> decode_error (50)
  let c4 = wr(c3, 8716, (p25ao_cv_alert(1, 2055, 1, 0, 1)==50 && p25ao_cv_alert(1, 2055, 1, 0 - 1, 1)==50) ? 1 : 0) in
  // 774: oversized sig_len (>1024) -> decode_error (50)
  let c5 = wr(c4, 8717, (p25ao_cv_alert(1, 2052, 1, 1025, 1)==50) ? 1 : 0) in
  // 775: invalid signature verification -> decrypt_error (51)
  wr(c5, 8718, (p25ao_cv_alert(1, 1027, 1, 72, 0)==51) ? 1 : 0);

// g40b: checks 776..782 -> s[8719..8725] (Finished verify_data & key-schedule ordering)
fn run_g40b(s:ints) -> ints =
  // 776: valid SHA-256 (32) Finished
  let c0 = wr(s, 8719, (p25ao_fin_alert(1, 32, 32, 1, 0)==0) ? 1 : 0) in
  // 777: valid SHA-384 (48) Finished
  let c1 = wr(c0, 8720, (p25ao_fin_alert(1, 48, 48, 1, 0)==0) ? 1 : 0) in
  // 778: Finished out of state order -> unexpected_message (10)
  let c2 = wr(c1, 8721, (p25ao_fin_alert(0, 32, 32, 1, 0)==10) ? 1 : 0) in
  // 779: unsupported transcript hash length (20, 64) -> internal_error (80)
  let c3 = wr(c2, 8722, (p25ao_fin_alert(1, 20, 20, 1, 0)==80 && p25ao_fin_alert(1, 64, 64, 1, 0)==80) ? 1 : 0) in
  // 780: verify_data length mismatch (31, 48 vs 32) -> decode_error (50)
  let c4 = wr(c3, 8723, (p25ao_fin_alert(1, 32, 31, 1, 0)==50 && p25ao_fin_alert(1, 32, 48, 1, 0)==50) ? 1 : 0) in
  // 781: verify_data MAC mismatch -> decrypt_error (51)
  let c5 = wr(c4, 8724, (p25ao_fin_alert(1, 32, 32, 0, 0)==51 && p25ao_fin_alert(1, 48, 48, 0, 0)==51) ? 1 : 0) in
  // 782: unexpected trailing handshake bytes -> unexpected_message (10)
  wr(c5, 8725, (p25ao_fin_alert(1, 32, 32, 1, 1)==10) ? 1 : 0);

// g40c: checks 783..788 -> s[8726..8731] (Alert framing & close_notify truncation guard)
fn run_g40c(s:ints) -> ints =
  // 783: valid warning close_notify (level=1, desc=0) and fatal alert (level=2, desc=47)
  let c0 = wr(s, 8726, (p25ao_close_alert(2, 1, 0, 1, 1)==0 && p25ao_close_alert(2, 2, 47, 0, 0)==0) ? 1 : 0) in
  // 784: truncated/oversized alert record (len=1, len=3) -> decode_error (50)
  let c1 = wr(c0, 8727, (p25ao_close_alert(1, 1, 0, 0, 0)==50 && p25ao_close_alert(3, 2, 47, 0, 0)==50) ? 1 : 0) in
  // 785: invalid alert level (0, 3) -> illegal_parameter (47)
  let c2 = wr(c1, 8728, (p25ao_close_alert(2, 0, 47, 0, 0)==47 && p25ao_close_alert(2, 3, 47, 0, 0)==47) ? 1 : 0) in
  // 786: close_notify marked fatal (level=2, desc=0) -> illegal_parameter (47)
  let c3 = wr(c2, 8729, (p25ao_close_alert(2, 2, 0, 1, 1)==47) ? 1 : 0) in
  // 787: TCP EOF without close_notify (truncation attack) -> illegal_parameter (47)
  let c4 = wr(c3, 8730, (p25ao_close_alert(2, 1, 0, 1, 0)==47) ? 1 : 0) in
  // 788: clean non-EOF warning alert (level=1, desc=90 user_canceled)
  wr(c4, 8731, (p25ao_close_alert(2, 1, 90, 0, 0)==0) ? 1 : 0);

// p25ap_alpn_alert: RFC 7301 ALPN protocol_name_list & EE selection invariants
fn p25ap_alpn_alert(list_len:int, proto_len:int, ee_proto_cnt:int, ee_offered:int, proto_zero_cnt:int) -> int =
  (list_len < 2 || list_len > 65535) ? 50 :
  (proto_len < 1 || proto_len > 255) ? 50 :
  (proto_zero_cnt != 0) ? 50 :
  (ee_proto_cnt != 1) ? 47 :
  (ee_offered == 0) ? 120 : 0;

// p25ap_sni_alert: RFC 6066 s3 SNI server_name host_name strictness
fn p25ap_sni_alert(name_type:int, host_len:int, dup_host_type:int, is_ip_lit:int, has_nul:int) -> int =
  (name_type != 0) ? 112 :
  (host_len < 1 || host_len > 255) ? 50 :
  (dup_host_type != 0) ? 47 :
  (is_ip_lit != 0) ? 112 :
  (has_nul != 0) ? 47 : 0;

// p25ap_rec_alert: RFC 8446 s5.1/s5.2/s5.3 record layer framing & seq_num overflow guard
fn p25ap_rec_alert(ctype:int, legacy_ver:int, ct_len:int, seq_near_max:int, inner_ctype:int) -> int =
  (ctype != 20 && ctype != 21 && ctype != 22 && ctype != 23) ? 10 :
  (legacy_ver != 771) ? 47 :
  (ct_len < 1 || ct_len > 16640) ? 22 :
  (seq_near_max != 0) ? 80 :
  (ctype == 23 && inner_ctype != 21 && inner_ctype != 22 && inner_ctype != 23) ? 10 : 0;

// g41a: checks 789..795 -> s[8732..8738] (ALPN RFC 7301)
fn run_g41a(s:ints) -> ints =
  // 789: valid ALPN h2 (len=2) and http/1.1 (len=8)
  let c0 = wr(s, 8732, (p25ap_alpn_alert(3, 2, 1, 1, 0)==0 && p25ap_alpn_alert(9, 8, 1, 1, 0)==0) ? 1 : 0) in
  // 790: empty/oversized list_len (1, 65536) -> decode_error (50)
  let c1 = wr(c0, 8733, (p25ap_alpn_alert(1, 2, 1, 1, 0)==50 && p25ap_alpn_alert(65536, 2, 1, 1, 0)==50) ? 1 : 0) in
  // 791: proto_len out of range (0, 256) -> decode_error (50)
  let c2 = wr(c1, 8734, (p25ap_alpn_alert(2, 0, 1, 1, 0)==50 && p25ap_alpn_alert(257, 256, 1, 1, 0)==50) ? 1 : 0) in
  // 792: empty protocol name entry present -> decode_error (50)
  let c3 = wr(c2, 8735, (p25ap_alpn_alert(4, 2, 1, 1, 1)==50) ? 1 : 0) in
  // 793: EE selects 0 or 2 protocols -> illegal_parameter (47)
  let c4 = wr(c3, 8736, (p25ap_alpn_alert(3, 2, 0, 1, 0)==47 && p25ap_alpn_alert(3, 2, 2, 1, 0)==47) ? 1 : 0) in
  // 794: EE selects unoffered protocol -> no_application_protocol (120)
  let c5 = wr(c4, 8737, (p25ap_alpn_alert(3, 2, 1, 0, 0)==120) ? 1 : 0) in
  // 795: valid max proto_len=255
  wr(c5, 8738, (p25ap_alpn_alert(256, 255, 1, 1, 0)==0) ? 1 : 0);

// g41b: checks 796..802 -> s[8739..8745] (SNI RFC 6066 s3)
fn run_g41b(s:ints) -> ints =
  // 796: valid host_name (name_type=0, len=11)
  let c0 = wr(s, 8739, (p25ap_sni_alert(0, 11, 0, 0, 0)==0) ? 1 : 0) in
  // 797: valid boundary host_name len=1 and len=255
  let c1 = wr(c0, 8740, (p25ap_sni_alert(0, 1, 0, 0, 0)==0 && p25ap_sni_alert(0, 255, 0, 0, 0)==0) ? 1 : 0) in
  // 798: unknown name_type (1) -> unrecognized_name (112)
  let c2 = wr(c1, 8741, (p25ap_sni_alert(1, 11, 0, 0, 0)==112) ? 1 : 0) in
  // 799: empty or >255 host_name -> decode_error (50)
  let c3 = wr(c2, 8742, (p25ap_sni_alert(0, 0, 0, 0, 0)==50 && p25ap_sni_alert(0, 256, 0, 0, 0)==50) ? 1 : 0) in
  // 800: duplicate host_name entry in SNI list -> illegal_parameter (47)
  let c4 = wr(c3, 8743, (p25ap_sni_alert(0, 11, 1, 0, 0)==47) ? 1 : 0) in
  // 801: IP literal in SNI host_name forbidden -> unrecognized_name (112)
  let c5 = wr(c4, 8744, (p25ap_sni_alert(0, 9, 0, 1, 0)==112) ? 1 : 0) in
  // 802: embedded NUL byte in SNI host_name -> illegal_parameter (47)
  wr(c5, 8745, (p25ap_sni_alert(0, 11, 0, 0, 1)==47) ? 1 : 0);

// g41c: checks 803..808 -> s[8746..8751] (Record layer framing & seq_num overflow)
fn run_g41c(s:ints) -> ints =
  // 803: valid TLSCiphertext (23, 0x0303=771, len=16640, inner=23)
  let c0 = wr(s, 8746, (p25ap_rec_alert(23, 771, 16640, 0, 23)==0 && p25ap_rec_alert(22, 771, 128, 0, 0)==0) ? 1 : 0) in
  // 804: unknown outer content_type (24) -> unexpected_message (10)
  let c1 = wr(c0, 8747, (p25ap_rec_alert(24, 771, 64, 0, 23)==10) ? 1 : 0) in
  // 805: invalid legacy_record_version (772, 769) -> illegal_parameter (47)
  let c2 = wr(c1, 8748, (p25ap_rec_alert(23, 772, 64, 0, 23)==47 && p25ap_rec_alert(23, 769, 64, 0, 23)==47) ? 1 : 0) in
  // 806: ciphertext length out of bounds (0, 16641) -> record_overflow (22)
  let c3 = wr(c2, 8749, (p25ap_rec_alert(23, 771, 0, 0, 23)==22 && p25ap_rec_alert(23, 771, 16641, 0, 23)==22) ? 1 : 0) in
  // 807: 64-bit seq_num wraparound/near-max -> internal_error (80)
  let c4 = wr(c3, 8750, (p25ap_rec_alert(23, 771, 64, 1, 23)==80) ? 1 : 0) in
  // 808: invalid inner_ctype (0, 20) inside TLSCiphertext -> unexpected_message (10)
  wr(c4, 8751, (p25ap_rec_alert(23, 771, 64, 0, 0)==10 && p25ap_rec_alert(23, 771, 64, 0, 20)==10) ? 1 : 0);

// p25aq_ocsp_alert: RFC 6066 s8 / RFC 8446 s4.4.2.1 status_request OCSP stapling bounds
fn p25aq_ocsp_alert(status_type:int, resp_len:int, in_sh:int, offered:int, status_code:int) -> int =
  (in_sh != 0) ? 110 :
  (offered == 0) ? 110 :
  (status_type != 1) ? 47 :
  (resp_len < 1 || resp_len > 65535) ? 50 :
  (status_code != 0) ? 115 : 0;

// p25aq_sct_alert: RFC 6962 s3.3.1 signed_certificate_timestamp list & entry framing
fn p25aq_sct_alert(list_len:int, entry_len:int, sct_ver:int, offered:int, in_ch_nonempty:int) -> int =
  (in_ch_nonempty != 0) ? 47 :
  (offered == 0) ? 110 :
  (list_len < 2 || list_len > 65535) ? 50 :
  (entry_len < 1 || entry_len > list_len) ? 50 :
  (sct_ver != 0) ? 47 : 0;

// p25aq_cc_alert: RFC 8879 compress_certificate algorithm & decompression bomb guard
fn p25aq_cc_alert(alg:int, offered:int, comp_len:int, uncomp_len:int, max_uncomp:int) -> int =
  (alg != 1 && alg != 2 && alg != 3) ? 47 :
  (offered == 0) ? 110 :
  (comp_len < 1 || comp_len > 65535) ? 50 :
  (uncomp_len < 1 || uncomp_len > max_uncomp) ? 47 :
  (uncomp_len > comp_len * 16 && comp_len < 256) ? 47 : 0;

// g42a: checks 809..815 -> s[8752..8758] (status_request OCSP stapling)
fn run_g42a(s:ints) -> ints =
  // 809: valid OCSP response (status_type=1, resp_len=512, status_code=0 good)
  let c0 = wr(s, 8752, (p25aq_ocsp_alert(1, 512, 0, 1, 0)==0) ? 1 : 0) in
  // 810: status_request in ServerHello (forbidden in TLS 1.3) -> unsupported_extension (110)
  let c1 = wr(c0, 8753, (p25aq_ocsp_alert(1, 512, 1, 1, 0)==110) ? 1 : 0) in
  // 811: unoffered status_request -> unsupported_extension (110)
  let c2 = wr(c1, 8754, (p25aq_ocsp_alert(1, 512, 0, 0, 0)==110) ? 1 : 0) in
  // 812: unknown status_type (2) -> illegal_parameter (47)
  let c3 = wr(c2, 8755, (p25aq_ocsp_alert(2, 512, 0, 1, 0)==47) ? 1 : 0) in
  // 813: empty or oversized OCSP resp_len (0, 65536) -> decode_error (50)
  let c4 = wr(c3, 8756, (p25aq_ocsp_alert(1, 0, 0, 1, 0)==50 && p25aq_ocsp_alert(1, 65536, 0, 1, 0)==50) ? 1 : 0) in
  // 814: non-zero OCSP response status (malformed/revoked/tryLater) -> bad_certificate_status_response (115)
  let c5 = wr(c4, 8757, (p25aq_ocsp_alert(1, 256, 0, 1, 2)==115) ? 1 : 0) in
  // 815: valid boundary resp_len=1 and resp_len=65535
  wr(c5, 8758, (p25aq_ocsp_alert(1, 1, 0, 1, 0)==0 && p25aq_ocsp_alert(1, 65535, 0, 1, 0)==0) ? 1 : 0);

// g42b: checks 816..822 -> s[8759..8765] (signed_certificate_timestamp RFC 6962)
fn run_g42b(s:ints) -> ints =
  // 816: valid SCT v1 list (list_len=120, entry_len=118, sct_ver=0)
  let c0 = wr(s, 8759, (p25aq_sct_alert(120, 118, 0, 1, 0)==0) ? 1 : 0) in
  // 817: non-empty SCT extension in ClientHello -> illegal_parameter (47)
  let c1 = wr(c0, 8760, (p25aq_sct_alert(120, 118, 0, 1, 1)==47) ? 1 : 0) in
  // 818: unoffered SCT extension -> unsupported_extension (110)
  let c2 = wr(c1, 8761, (p25aq_sct_alert(120, 118, 0, 0, 0)==110) ? 1 : 0) in
  // 819: invalid list_len (1, 65536) -> decode_error (50)
  let c3 = wr(c2, 8762, (p25aq_sct_alert(1, 1, 0, 1, 0)==50 && p25aq_sct_alert(65536, 128, 0, 1, 0)==50) ? 1 : 0) in
  // 820: invalid entry_len (0, >list_len) -> decode_error (50)
  let c4 = wr(c3, 8763, (p25aq_sct_alert(64, 0, 0, 1, 0)==50 && p25aq_sct_alert(64, 65, 0, 1, 0)==50) ? 1 : 0) in
  // 821: unsupported SCT version (1) -> illegal_parameter (47)
  let c5 = wr(c4, 8764, (p25aq_sct_alert(120, 118, 1, 1, 0)==47) ? 1 : 0) in
  // 822: valid max list_len=65535
  wr(c5, 8765, (p25aq_sct_alert(65535, 120, 0, 1, 0)==0) ? 1 : 0);

// g42c: checks 823..828 -> s[8766..8771] (compress_certificate RFC 8879)
fn run_g42c(s:ints) -> ints =
  // 823: valid zlib(1), brotli(2), zstd(3) compressed Certificate
  let c0 = wr(s, 8766, (p25aq_cc_alert(1, 1, 1024, 2048, 65536)==0 && p25aq_cc_alert(2, 1, 900, 2048, 65536)==0 && p25aq_cc_alert(3, 1, 800, 2048, 65536)==0) ? 1 : 0) in
  // 824: unknown compression algorithm (0, 4) -> illegal_parameter (47)
  let c1 = wr(c0, 8767, (p25aq_cc_alert(0, 1, 1024, 2048, 65536)==47 && p25aq_cc_alert(4, 1, 1024, 2048, 65536)==47) ? 1 : 0) in
  // 825: unoffered compression algorithm -> unsupported_extension (110)
  let c2 = wr(c1, 8768, (p25aq_cc_alert(2, 0, 1024, 2048, 65536)==110) ? 1 : 0) in
  // 826: invalid comp_len (0, 65536) -> decode_error (50)
  let c3 = wr(c2, 8769, (p25aq_cc_alert(2, 1, 0, 1024, 65536)==50 && p25aq_cc_alert(2, 1, 65536, 1024, 65536)==50) ? 1 : 0) in
  // 827: uncompressed length exceeds max_uncomp or is 0 -> illegal_parameter (47)
  let c4 = wr(c3, 8770, (p25aq_cc_alert(2, 1, 512, 0, 65536)==47 && p25aq_cc_alert(2, 1, 512, 65537, 65536)==47) ? 1 : 0) in
  // 828: extreme small-payload expansion ratio (>16x with comp_len<256) -> illegal_parameter (47)
  wr(c4, 8771, (p25aq_cc_alert(2, 1, 100, 2000, 65536)==47) ? 1 : 0);

// p25ar_ee_alert: RFC 8446 s4.3.1 EncryptedExtensions placement, duplicates & bounds
fn p25ar_ee_alert(ee_len:int, has_sh_only_ext:int, has_dup_ext:int, unoffered_ext:int, after_sh:int) -> int =
  (after_sh == 0) ? 10 :
  (ee_len < 0 || ee_len > 65535) ? 50 :
  (has_sh_only_ext != 0) ? 47 :
  (has_dup_ext != 0) ? 47 :
  (unoffered_ext != 0) ? 110 : 0;

// p25ar_pha_alert: RFC 8446 s4.2.6/s4.3.2/s4.6.2 CertificateRequest & post_handshake_auth
fn p25ar_pha_alert(is_pha:int, client_offered_pha:int, ctx_len:int, cert_list_len:int, is_in_flight_hs:int) -> int =
  (is_pha != 0 && client_offered_pha == 0) ? 47 :
  (is_pha != 0 && (ctx_len < 1 || ctx_len > 255)) ? 50 :
  (is_pha == 0 && ctx_len != 0) ? 47 :
  (is_pha != 0 && is_in_flight_hs != 0) ? 10 :
  (cert_list_len < 0 || cert_list_len > 65535) ? 50 : 0;

// p25ar_exp_alert: RFC 8446 s7.5 Exporter & RFC 9001 s8.2 QUIC transport_params bounds
fn p25ar_exp_alert(hs_done:int, label_len:int, out_len:int, hash_len:int, quic_tp_len:int) -> int =
  (hs_done == 0) ? 10 :
  (label_len < 1 || label_len > 255) ? 47 :
  (hash_len != 32 && hash_len != 48) ? 80 :
  (out_len < 1 || out_len > 255 * hash_len) ? 47 :
  (quic_tp_len < 0 || quic_tp_len > 65535) ? 50 : 0;

// g43a: checks 829..835 -> s[8772..8778] (EncryptedExtensions RFC 8446 s4.3.1)
fn run_g43a(s:ints) -> ints =
  // 829: valid empty EE and populated EE after SH
  let c0 = wr(s, 8772, (p25ar_ee_alert(0, 0, 0, 0, 1)==0 && p25ar_ee_alert(256, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 830: EE received before ServerHello -> unexpected_message (10)
  let c1 = wr(c0, 8773, (p25ar_ee_alert(0, 0, 0, 0, 0)==10) ? 1 : 0) in
  // 831: EE length out of range (<0 or >65535) -> decode_error (50)
  let c2 = wr(c1, 8774, (p25ar_ee_alert(0 - 1, 0, 0, 0, 1)==50 && p25ar_ee_alert(65536, 0, 0, 0, 1)==50) ? 1 : 0) in
  // 832: SH-only extension (e.g. key_share/supported_versions) in EE -> illegal_parameter (47)
  let c3 = wr(c2, 8775, (p25ar_ee_alert(32, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 833: duplicate extension in EE -> illegal_parameter (47)
  let c4 = wr(c3, 8776, (p25ar_ee_alert(32, 0, 1, 0, 1)==47) ? 1 : 0) in
  // 834: unoffered extension echoed in EE -> unsupported_extension (110)
  let c5 = wr(c4, 8777, (p25ar_ee_alert(32, 0, 0, 1, 1)==110) ? 1 : 0) in
  // 835: valid max EE len=65535
  wr(c5, 8778, (p25ar_ee_alert(65535, 0, 0, 0, 1)==0) ? 1 : 0);

// g43b: checks 836..842 -> s[8779..8785] (CertificateRequest & post_handshake_auth)
