fn run_g22b(s:ints) -> ints =
  // 416: valid unsolicited server cert (ctx_len=0, depth=3, size=2048)
  let b0 = wr(s, 8359, (p25w_cert_chain_alert(1, 0, 3, 2048)==0) ? 1 : 0) in
  // 417: exact max boundaries (depth=10, size=16384)
  let b1 = wr(b0, 8360, (p25w_cert_chain_alert(1, 0, 10, 16384)==0) ? 1 : 0) in
  // 418: non-empty certificate_request_context on unsolicited server cert -> alert 47
  let b2 = wr(b1, 8361, (p25w_cert_chain_alert(1, 1, 2, 1024)==47 && p25w_cert_chain_alert(1, 32, 2, 1024)==47) ? 1 : 0) in
  // 419: solicited cert (unsolicited=0) allows non-empty context
  let b3 = wr(b2, 8362, (p25w_cert_chain_alert(0, 16, 2, 1024)==0) ? 1 : 0) in
  // 420: empty certificate_list (chain_len<=0) -> decode_error alert 50
  let b4 = wr(b3, 8363, (p25w_cert_chain_alert(1, 0, 0, 1024)==50 && p25w_cert_chain_alert(1, 0, 0 - 1, 1024)==50) ? 1 : 0) in
  // 421: chain depth > 10 -> decode_error alert 50
  let b5 = wr(b4, 8364, (p25w_cert_chain_alert(1, 0, 11, 1024)==50) ? 1 : 0) in
  // 422: per-cert size <= 0 or > 16384 -> decode_error alert 50
  wr(b5, 8365, (p25w_cert_chain_alert(1, 0, 1, 0)==50 && p25w_cert_chain_alert(1, 0, 1, 16385)==50) ? 1 : 0);

// 423..428: 0-RTT anti-replay ticket-age window (RFC 8446 §4.2.11.1 / §8)
fn run_g22c(s:ints) -> ints =
  // 423: fresh ticket within 10,000 ms drift accepted
  let c0 = wr(s, 8366, (p25w_zrtt_age_reject(1500, 1200, 0, 1)==0) ? 1 : 0) in
  // 424: exact +/-10,000 ms drift boundaries accepted
  let c1 = wr(c0, 8367, (p25w_zrtt_age_reject(11000, 1000, 0, 2)==0 && p25w_zrtt_age_reject(1000, 11000, 0, 4)==0) ? 1 : 0) in
  // 425: stale/skewed drift (>10,000 ms) rejected
  let c2 = wr(c1, 8368, (p25w_zrtt_age_reject(11001, 1000, 0, 1)==1 && p25w_zrtt_age_reject(1000, 11001, 0, 1)==1) ? 1 : 0) in
  // 426: replayed ticket nonce rejected
  let m1 = p25w_zrtt_age_next(1500, 1200, 0, 8) in
  let c3 = wr(c2, 8369, (m1==8 && p25w_zrtt_age_reject(1500, 1200, m1, 8)==1) ? 1 : 0) in
  // 427: distinct nonce still accepted after prior ticket registered
  let m2 = p25w_zrtt_age_next(2000, 2100, m1, 16) in
  let c4 = wr(c3, 8370, (m2==24 && p25w_zrtt_age_reject(2000, 2100, m2, 16)==1) ? 1 : 0) in
  // 428: negative ticket age or invalid nonce_bit fail-closed
  wr(c4, 8371, (p25w_zrtt_age_reject(0 - 1, 100, 0, 1)==1 && p25w_zrtt_age_reject(100, 0 - 1, 0, 1)==1 && p25w_zrtt_age_reject(100, 100, 0, 0)==1) ? 1 : 0);


// ---- Phase 2.5x (g23): KeyUpdate, NewSessionTicket & record_size_limit (checks 429..448) ----

// g23a: KeyUpdate (RFC 8446 s4.6.3)
fn p25x_ku_epoch_alert(req:int, cur_epoch:int, next_epoch:int) -> int =
  (req != 0 && req != 1) ? 47 :
  ((cur_epoch < 0 || next_epoch < 0) ? 47 :
  ((next_epoch != cur_epoch + 1) ? 10 : 0));

fn run_g23a(s:ints) -> ints =
  // 429: update_not_requested (0) with epoch 0->1 accepted
  let c0 = wr(s, 8372, (p25x_ku_epoch_alert(0, 0, 1)==0) ? 1 : 0) in
  // 430: update_requested (1) with epoch 5->6 accepted
  let c1 = wr(c0, 8373, (p25x_ku_epoch_alert(1, 5, 6)==0) ? 1 : 0) in
  // 431: unknown update_request values (2, 255, -1) rejected with alert 47
  let c2 = wr(c1, 8374, (p25x_ku_epoch_alert(2, 0, 1)==47 && p25x_ku_epoch_alert(255, 0, 1)==47 && p25x_ku_epoch_alert(0 - 1, 0, 1)==47) ? 1 : 0) in
  // 432: epoch replay (cur==next) rejected with alert 10
  let c3 = wr(c2, 8375, (p25x_ku_epoch_alert(0, 3, 3)==10 && p25x_ku_epoch_alert(1, 0, 0)==10) ? 1 : 0) in
  // 433: epoch regression (next < cur) rejected with alert 10
  let c4 = wr(c3, 8376, (p25x_ku_epoch_alert(0, 4, 2)==10 && p25x_ku_epoch_alert(1, 10, 9)==10) ? 1 : 0) in
  // 434: epoch skip (next > cur + 1) rejected with alert 10
  let c5 = wr(c4, 8377, (p25x_ku_epoch_alert(0, 1, 3)==10 && p25x_ku_epoch_alert(1, 2, 10)==10) ? 1 : 0) in
  // 435: negative cur_epoch or next_epoch fail-closed with alert 47
  wr(c5, 8378, (p25x_ku_epoch_alert(0, 0 - 1, 0)==47 && p25x_ku_epoch_alert(0, 0, 0 - 1)==47 && p25x_ku_epoch_alert(1, 0 - 5, 0 - 4)==47) ? 1 : 0);

// g23b: NewSessionTicket (RFC 8446 s4.6.1)
fn p25x_nst_full_alert(post_finished:int, lifetime:int, ticket_len:int, nonce_len:int) -> int =
  (post_finished != 1) ? 10 :
  ((lifetime < 1 || lifetime > 604800) ? 47 :
  ((ticket_len <= 0 || nonce_len <= 0) ? 50 : 0));

fn run_g23b(s:ints) -> ints =
  // 436: valid post-Finished NST with boundary lifetime=1 accepted
  let c0 = wr(s, 8379, (p25x_nst_full_alert(1, 1, 16, 8)==0) ? 1 : 0) in
  // 437: valid post-Finished NST with max lifetime=604800 accepted
  let c1 = wr(c0, 8380, (p25x_nst_full_alert(1, 604800, 64, 1)==0) ? 1 : 0) in
  // 438: NST before Finished rejected with alert 10
  let c2 = wr(c1, 8381, (p25x_nst_full_alert(0, 3600, 32, 8)==10 && p25x_nst_full_alert(0 - 1, 3600, 32, 8)==10) ? 1 : 0) in
  // 439: lifetime=0 or negative rejected with alert 47
  let c3 = wr(c2, 8382, (p25x_nst_full_alert(1, 0, 32, 8)==47 && p25x_nst_full_alert(1, 0 - 1, 32, 8)==47) ? 1 : 0) in
  // 440: lifetime > 604800 rejected with alert 47
  let c4 = wr(c3, 8383, (p25x_nst_full_alert(1, 604801, 32, 8)==47 && p25x_nst_full_alert(1, 1000000, 32, 8)==47) ? 1 : 0) in
  // 441: empty or negative ticket_len rejected with alert 50
  let c5 = wr(c4, 8384, (p25x_nst_full_alert(1, 3600, 0, 8)==50 && p25x_nst_full_alert(1, 3600, 0 - 1, 8)==50) ? 1 : 0) in
  // 442: empty or negative nonce_len rejected with alert 50
  wr(c5, 8385, (p25x_nst_full_alert(1, 3600, 32, 0)==50 && p25x_nst_full_alert(1, 3600, 32, 0 - 4)==50) ? 1 : 0);

// g23c: record_size_limit (RFC 8449) & AEAD ciphertext cap
fn p25x_rsl_ct_alert(limit:int, ct_len:int) -> int =
  (limit < 64 || limit > 16385) ? 47 :
  ((ct_len < 0) ? 47 :
  ((ct_len > limit + 16) ? 22 : 0));

fn run_g23c(s:ints) -> ints =
  // 443: exact min limit=64 with ct_len=80 (64+16) accepted
  let c0 = wr(s, 8386, (p25x_rsl_ct_alert(64, 80)==0 && p25x_rsl_ct_alert(64, 16)==0) ? 1 : 0) in
  // 444: exact max limit=16385 with ct_len=16401 (16385+16) accepted
  let c1 = wr(c0, 8387, (p25x_rsl_ct_alert(16385, 16401)==0 && p25x_rsl_ct_alert(16385, 16385)==0) ? 1 : 0) in
  // 445: limit below 64 or above 16385 rejected with alert 47
  let c2 = wr(c1, 8388, (p25x_rsl_ct_alert(63, 64)==47 && p25x_rsl_ct_alert(0, 0)==47 && p25x_rsl_ct_alert(16386, 100)==47) ? 1 : 0) in
  // 446: ct_len = limit + 17 rejected with record_overflow alert 22
  let c3 = wr(c2, 8389, (p25x_rsl_ct_alert(64, 81)==22 && p25x_rsl_ct_alert(16385, 16402)==22 && p25x_rsl_ct_alert(4096, 4113)==22) ? 1 : 0) in
  // 447: negative ct_len rejected with alert 47
  let c4 = wr(c3, 8390, (p25x_rsl_ct_alert(1024, 0 - 1)==47 && p25x_rsl_ct_alert(64, 0 - 10)==47) ? 1 : 0) in
  // 448: empty ciphertext (0 B) accepted for valid limit
  wr(c4, 8391, (p25x_rsl_ct_alert(64, 0)==0 && p25x_rsl_ct_alert(16385, 0)==0) ? 1 : 0);


// ---- Phase 2.5y (g24): Post-Handshake Auth, Cookie HRR & signature_algorithms_cert (checks 449..468) ----

// g24a: Post-Handshake Auth (RFC 8446 s4.2.6 / s4.6.2)
// Returns 0 if valid, 10 (unexpected_message) if CertificateRequest received when
// post_handshake_auth extension was not offered, 47 (illegal_parameter) if context_len <= 0
// or > 255 or invalid offered flag.
fn p25y_pha_alert(pha_offered:int, post_finished:int, ctx_len:int) -> int =
  (pha_offered != 0 && pha_offered != 1) ? 47 :
  ((post_finished != 0 && post_finished != 1) ? 47 :
  ((post_finished == 1 && pha_offered == 0) ? 10 :
  ((ctx_len <= 0 || ctx_len > 255) ? 47 : 0)));

fn run_g24a(s:ints) -> ints =
  // 449: post-handshake CertificateRequest with pha_offered=1 and valid context_len=1 accepted
  let c0 = wr(s, 8392, (p25y_pha_alert(1, 1, 1)==0) ? 1 : 0) in
  // 450: post-handshake CertificateRequest with max context_len=255 accepted
  let c1 = wr(c0, 8393, (p25y_pha_alert(1, 1, 255)==0) ? 1 : 0) in
  // 451: unsolicited post-handshake CertificateRequest when pha_offered=0 rejected with alert 10
  let c2 = wr(c1, 8394, (p25y_pha_alert(0, 1, 16)==10 && p25y_pha_alert(0, 1, 1)==10) ? 1 : 0) in
  // 452: empty certificate_request_context (0) rejected with alert 47
  let c3 = wr(c2, 8395, (p25y_pha_alert(1, 1, 0)==47 && p25y_pha_alert(1, 0, 0)==47) ? 1 : 0) in
  // 453: negative or oversized context_len (>255) rejected with alert 47
  let c4 = wr(c3, 8396, (p25y_pha_alert(1, 1, 0 - 1)==47 && p25y_pha_alert(1, 1, 256)==47) ? 1 : 0) in
  // 454: pre-Finished CertificateRequest with valid non-empty context allowed regardless of pha_offered
  let c5 = wr(c4, 8397, (p25y_pha_alert(0, 0, 32)==0 && p25y_pha_alert(1, 0, 8)==0) ? 1 : 0) in
  // 455: invalid pha_offered or post_finished flag values fail-closed with alert 47
  wr(c5, 8398, (p25y_pha_alert(2, 1, 16)==47 && p25y_pha_alert(0 - 1, 0, 16)==47 && p25y_pha_alert(1, 2, 16)==47) ? 1 : 0);

// g24b: Cookie stateless HRR echo (RFC 8446 s4.2.2)
// Returns 0 if valid, 47 (illegal_parameter) if cookie_len out of [1, 65535],
// cookie dropped on retry, or hash echo mismatch.
fn p25y_cookie_hrr_alert(cookie_len:int, echoed_len:int, sent_hash:int, echo_hash:int) -> int =
  (cookie_len < 1 || cookie_len > 65535) ? 47 :
  ((echoed_len != cookie_len) ? 47 :
  ((sent_hash != echo_hash) ? 47 : 0));

fn run_g24b(s:ints) -> ints =
  // 456: exact min cookie_len=1 with matching echo hash accepted
  let c0 = wr(s, 8399, (p25y_cookie_hrr_alert(1, 1, 12345, 12345)==0) ? 1 : 0) in
  // 457: exact max cookie_len=65535 with matching echo hash accepted
  let c1 = wr(c0, 8400, (p25y_cookie_hrr_alert(65535, 65535, 99999, 99999)==0) ? 1 : 0) in
  // 458: empty cookie_len=0 or negative rejected with alert 47
  let c2 = wr(c1, 8401, (p25y_cookie_hrr_alert(0, 0, 10, 10)==47 && p25y_cookie_hrr_alert(0 - 1, 0 - 1, 10, 10)==47) ? 1 : 0) in
  // 459: oversized cookie_len=65536 rejected with alert 47
  let c3 = wr(c2, 8402, (p25y_cookie_hrr_alert(65536, 65536, 10, 10)==47) ? 1 : 0) in
  // 460: dropped cookie on retry (echoed_len=0) rejected with alert 47
  let c4 = wr(c3, 8403, (p25y_cookie_hrr_alert(32, 0, 777, 777)==47) ? 1 : 0) in
  // 461: truncated/extended echoed cookie length rejected with alert 47
  let c5 = wr(c4, 8404, (p25y_cookie_hrr_alert(32, 31, 777, 777)==47 && p25y_cookie_hrr_alert(32, 33, 777, 777)==47) ? 1 : 0) in
  // 462: tampered cookie hash echo mismatch rejected with alert 47
  wr(c5, 8405, (p25y_cookie_hrr_alert(32, 32, 777, 778)==47 && p25y_cookie_hrr_alert(64, 64, 1, 0)==47) ? 1 : 0);

// g24c: signature_algorithms_cert (RFC 8446 s4.2.3)
// Modern allowed schemes: ed25519 (0x0807=2055), ecdsa_secp256r1_sha256 (0x0403=1027),
// rsa_pss_rsae_sha256 (0x0804=2052), ecdsa_secp384r1_sha384 (0x0503=1283).
// Legacy SHA-1 / MD5 schemes rejected with handshake_failure alert 40:
// rsa_pkcs1_sha1 (0x0201=513), ecdsa_sha1 (0x0203=515), md5_rsa (0x0101=257), sha1_dsa (0x0202=514).
// Unknown / negative schemes rejected with illegal_parameter alert 47.
fn p25y_sig_cert_alert(scheme:int) -> int =
  (scheme == 2055 || scheme == 1027 || scheme == 2052 || scheme == 1283) ? 0 :
  ((scheme == 513 || scheme == 515 || scheme == 257 || scheme == 514) ? 40 : 47);

fn run_g24c(s:ints) -> ints =
  // 463: ed25519 (0x0807) accepted
  let c0 = wr(s, 8406, (p25y_sig_cert_alert(2055)==0) ? 1 : 0) in
  // 464: ecdsa_secp256r1_sha256 (0x0403) and ecdsa_secp384r1_sha384 (0x0503) accepted
  let c1 = wr(c0, 8407, (p25y_sig_cert_alert(1027)==0 && p25y_sig_cert_alert(1283)==0) ? 1 : 0) in
  // 465: rsa_pss_rsae_sha256 (0x0804) accepted
  let c2 = wr(c1, 8408, (p25y_sig_cert_alert(2052)==0) ? 1 : 0) in
  // 466: legacy SHA-1 schemes (rsa_pkcs1_sha1, ecdsa_sha1, sha1_dsa) rejected with alert 40
  let c3 = wr(c2, 8409, (p25y_sig_cert_alert(513)==40 && p25y_sig_cert_alert(515)==40 && p25y_sig_cert_alert(514)==40) ? 1 : 0) in
  // 467: legacy MD5 scheme (0x0101) rejected with alert 40
  let c4 = wr(c3, 8410, (p25y_sig_cert_alert(257)==40) ? 1 : 0) in
  // 468: unknown, zero, and negative schemes rejected with alert 47
  wr(c4, 8411, (p25y_sig_cert_alert(0)==47 && p25y_sig_cert_alert(65535)==47 && p25y_sig_cert_alert(0 - 1)==47 && p25y_sig_cert_alert(9999)==47) ? 1 : 0);


// ---- Phase 2.5z (g25): ALPN, SNI Strictness & status_request OCSP Stapling (checks 469..488) ----

// g25a: ALPN (RFC 7301)
// offered_mask: bit 0 = h2 (1), bit 1 = http/1.1 (2).
// selected: 1=h2, 2=http/1.1, 0=empty/missing, others=unknown.
// Returns 0 if valid, 47 (illegal_parameter) for empty/dup/invalid offer/selection flags,
// 120 (no_application_protocol) if selected protocol was not offered.
fn p25z_alpn_alert(offered_mask:int, selected:int, dup_count:int) -> int =
  (offered_mask <= 0 || offered_mask > 3 || dup_count != 0) ? 47 :
  ((selected <= 0 || selected > 2) ? 47 :
  (((offered_mask & selected) == 0) ? 120 : 0));

fn run_g25a(s:ints) -> ints =
  // 469: negotiate h2 (1) when client offers h2+http/1.1 (3)
  let c0 = wr(s, 8412, (p25z_alpn_alert(3, 1, 0)==0) ? 1 : 0) in
  // 470: negotiate http/1.1 (2) when client offers http/1.1 (2) or both (3)
  let c1 = wr(c0, 8413, (p25z_alpn_alert(2, 2, 0)==0 && p25z_alpn_alert(3, 2, 0)==0) ? 1 : 0) in
  // 471: unoffered protocol rejected with no_application_protocol alert 120
  let c2 = wr(c1, 8414, (p25z_alpn_alert(1, 2, 0)==120 && p25z_alpn_alert(2, 1, 0)==120) ? 1 : 0) in
  // 472: empty selection (0) or negative rejected with alert 47
  let c3 = wr(c2, 8415, (p25z_alpn_alert(3, 0, 0)==47 && p25z_alpn_alert(3, 0 - 1, 0)==47) ? 1 : 0) in
  // 473: unknown protocol selection (3, 99) rejected with alert 47
  let c4 = wr(c3, 8416, (p25z_alpn_alert(3, 3, 0)==47 && p25z_alpn_alert(3, 99, 0)==47) ? 1 : 0) in
  // 474: duplicate ALPN protocol selection (dup_count > 0) rejected with alert 47
  let c5 = wr(c4, 8417, (p25z_alpn_alert(3, 1, 1)==47 && p25z_alpn_alert(3, 2, 2)==47) ? 1 : 0) in
  // 475: empty or invalid client offer mask rejected with alert 47
  wr(c5, 8418, (p25z_alpn_alert(0, 1, 0)==47 && p25z_alpn_alert(4, 1, 0)==47 && p25z_alpn_alert(0 - 1, 1, 0)==47) ? 1 : 0);

// g25b: SNI server_name strictness (RFC 6066)
// Flags: len in [1,253], trailing_dot (0/1), is_ip (0/1), has_ctrl (0/1), dup_count (0), matched (0/1).
// Returns 0 if valid, 47 (illegal_parameter) for syntax/dup violations,
// 112 (unrecognized_name) if hostname not recognized.
fn p25z_sni_alert(len:int, trailing_dot:int, is_ip:int, has_ctrl:int, dup_count:int, matched:int) -> int =
  (len < 1 || len > 253) ? 47 :
  ((trailing_dot != 0 || is_ip != 0 || has_ctrl != 0 || dup_count != 0) ? 47 :
  ((matched != 1) ? 112 : 0));

fn run_g25b(s:ints) -> ints =
  // 476: valid min-len and max-len matched hostname accepted
  let c0 = wr(s, 8419, (p25z_sni_alert(1, 0, 0, 0, 0, 1)==0 && p25z_sni_alert(253, 0, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 477: empty (0), negative, or oversized (>253) hostname rejected with alert 47
  let c1 = wr(c0, 8420, (p25z_sni_alert(0, 0, 0, 0, 0, 1)==47 && p25z_sni_alert(0 - 1, 0, 0, 0, 0, 1)==47 && p25z_sni_alert(254, 0, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 478: trailing-dot hostname rejected with alert 47
  let c2 = wr(c1, 8421, (p25z_sni_alert(12, 1, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 479: IP-literal SNI rejected with alert 47
  let c3 = wr(c2, 8422, (p25z_sni_alert(9, 0, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 480: control-character hostname rejected with alert 47
  let c4 = wr(c3, 8423, (p25z_sni_alert(12, 0, 0, 1, 0, 1)==47) ? 1 : 0) in
  // 481: duplicate host_name entries rejected with alert 47
  let c5 = wr(c4, 8424, (p25z_sni_alert(12, 0, 0, 0, 1, 1)==47 && p25z_sni_alert(12, 0, 0, 0, 2, 1)==47) ? 1 : 0) in
  // 482: unrecognized hostname rejected with alert 112
  wr(c5, 8425, (p25z_sni_alert(15, 0, 0, 0, 0, 0)==112 && p25z_sni_alert(15, 0, 0, 0, 0, 2)==112) ? 1 : 0);

// g25c: status_request OCSP stapling (RFC 6066 / RFC 8446)
// status: 0=good, 1=revoked, 2=unknown.
// Returns 0 if valid, 110 (unsupported_extension) if unsolicited when not requested,
// 47 (illegal_parameter) for invalid flags/times or non-good status / stale window.
fn p25z_ocsp_alert(requested:int, status:int, this_upd:int, now:int, next_upd:int) -> int =
  (requested != 1) ? 110 :
  ((status != 0) ? 47 :
  ((this_upd < 0 || now < 0 || next_upd < 0) ? 47 :
  ((this_upd > now || now > next_upd || this_upd > next_upd) ? 47 : 0)));

fn run_g25c(s:ints) -> ints =
  // 483: requested OCSP staple with good status and exact interior freshness accepted
  let c0 = wr(s, 8426, (p25z_ocsp_alert(1, 0, 1000, 1500, 2000)==0) ? 1 : 0) in
  // 484: exact boundary timestamps thisUpdate==now and now==nextUpdate accepted
  let c1 = wr(c0, 8427, (p25z_ocsp_alert(1, 0, 1000, 1000, 2000)==0 && p25z_ocsp_alert(1, 0, 1000, 2000, 2000)==0) ? 1 : 0) in
  // 485: unsolicited OCSP staple when not requested rejected with unsupported_extension alert 110
  let c2 = wr(c1, 8428, (p25z_ocsp_alert(0, 0, 1000, 1500, 2000)==110 && p25z_ocsp_alert(0 - 1, 0, 1000, 1500, 2000)==110) ? 1 : 0) in
  // 486: revoked (1), unknown (2), or negative status rejected with alert 47
  let c3 = wr(c2, 8429, (p25z_ocsp_alert(1, 1, 1000, 1500, 2000)==47 && p25z_ocsp_alert(1, 2, 1000, 1500, 2000)==47 && p25z_ocsp_alert(1, 0 - 1, 1000, 1500, 2000)==47) ? 1 : 0) in
  // 487: not-yet-valid (now < thisUpdate) or expired (now > nextUpdate) rejected with alert 47
  let c4 = wr(c3, 8430, (p25z_ocsp_alert(1, 0, 1501, 1500, 2000)==47 && p25z_ocsp_alert(1, 0, 1000, 2001, 2000)==47) ? 1 : 0) in
  // 488: negative timestamps or inverted window rejected with alert 47
  wr(c4, 8431, (p25z_ocsp_alert(1, 0, 0 - 1, 100, 200)==47 && p25z_ocsp_alert(1, 0, 2000, 1500, 1000)==47) ? 1 : 0);


// ---- Phase 2.5aa (g26): early_data Replay, psk_key_exchange_modes & TLSInnerPlaintext Padding (checks 489..508) ----

// g26a: early_data (RFC 8446 s4.2.10)
// idempotent: 1=safe/idempotent (e.g. GET/HEAD), 0=non-idempotent (e.g. POST).
// Returns 0 if valid, 10 (unexpected_message) if replay or non-idempotent method,
// 47 (illegal_parameter) if data_len > max_size, negative sizes, or stale ticket age (>10000 ms).
fn p25aa_early_data_alert(data_len:int, max_size:int, replay:int, age_ms:int, idempotent:int) -> int =
  (data_len < 0 || max_size <= 0 || age_ms < 0) ? 47 :
  ((replay != 0 || idempotent != 1) ? 10 :
  ((data_len > max_size || age_ms > 10000) ? 47 : 0));

fn run_g26a(s:ints) -> ints =
  // 489: valid early_data at interior and exact max_size/age boundaries accepted
  let c0 = wr(s, 8432, (p25aa_early_data_alert(1024, 16384, 0, 500, 1)==0 && p25aa_early_data_alert(16384, 16384, 0, 10000, 1)==0) ? 1 : 0) in
  // 490: zero-byte early_data with valid max_size and age=0 accepted
  let c1 = wr(c0, 8433, (p25aa_early_data_alert(0, 4096, 0, 0, 1)==0) ? 1 : 0) in
  // 491: data_len exceeding max_early_data_size rejected with alert 47
  let c2 = wr(c1, 8434, (p25aa_early_data_alert(16385, 16384, 0, 100, 1)==47 && p25aa_early_data_alert(4097, 4096, 0, 100, 1)==47) ? 1 : 0) in
  // 492: replayed early_data ticket rejected with unexpected_message alert 10
  let c3 = wr(c2, 8435, (p25aa_early_data_alert(512, 4096, 1, 100, 1)==10 && p25aa_early_data_alert(512, 4096, 2, 100, 1)==10) ? 1 : 0) in
  // 493: stale ticket age (>10000 ms) rejected with alert 47
  let c4 = wr(c3, 8436, (p25aa_early_data_alert(512, 4096, 0, 10001, 1)==47) ? 1 : 0) in
  // 494: non-idempotent method in 0-RTT rejected with alert 10
  let c5 = wr(c4, 8437, (p25aa_early_data_alert(512, 4096, 0, 100, 0)==10 && p25aa_early_data_alert(512, 4096, 0, 100, 2)==10) ? 1 : 0) in
  // 495: negative data_len, non-positive max_size, or negative age_ms fail-closed with alert 47
  wr(c5, 8438, (p25aa_early_data_alert(0 - 1, 4096, 0, 100, 1)==47 && p25aa_early_data_alert(10, 0, 0, 100, 1)==47 && p25aa_early_data_alert(10, 4096, 0, 0 - 1, 1)==47) ? 1 : 0);

// g26b: psk_key_exchange_modes (RFC 8446 s4.2.9)
// offered_mask: bit 0 = psk_ke (0 -> value 1), bit 1 = psk_dhe_ke (1 -> value 2).
// selected_mode: 0=psk_ke, 1=psk_dhe_ke. Policy requires psk_dhe_ke (1).
// Returns 0 if valid, 47 (illegal_parameter) for empty/dup/invalid/mismatch/disallowed modes.
fn p25aa_psk_mode_alert(offered_mask:int, selected_mode:int, dup_count:int) -> int =
  (offered_mask <= 0 || offered_mask > 3 || dup_count != 0) ? 47 :
  ((selected_mode != 1) ? 47 :
  (((offered_mask & 2) == 0) ? 47 : 0));

fn run_g26b(s:ints) -> ints =
  // 496: psk_dhe_ke (1) offered alone (mask=2) and selected accepted
  let c0 = wr(s, 8439, (p25aa_psk_mode_alert(2, 1, 0)==0) ? 1 : 0) in
  // 497: psk_dhe_ke (1) selected from combined offer (mask=3) accepted
  let c1 = wr(c0, 8440, (p25aa_psk_mode_alert(3, 1, 0)==0) ? 1 : 0) in
  // 498: psk_ke (0) disallowed for forward secrecy rejected with alert 47
  let c2 = wr(c1, 8441, (p25aa_psk_mode_alert(1, 0, 0)==47 && p25aa_psk_mode_alert(3, 0, 0)==47) ? 1 : 0) in
  // 499: psk_dhe_ke selected when not offered (mask=1) rejected with alert 47
  let c3 = wr(c2, 8442, (p25aa_psk_mode_alert(1, 1, 0)==47) ? 1 : 0) in
  // 500: empty offer (mask=0) or invalid mask (4, -1) rejected with alert 47
  let c4 = wr(c3, 8443, (p25aa_psk_mode_alert(0, 1, 0)==47 && p25aa_psk_mode_alert(4, 1, 0)==47 && p25aa_psk_mode_alert(0 - 1, 1, 0)==47) ? 1 : 0) in
  // 501: duplicate mode entries rejected with alert 47
  let c5 = wr(c4, 8444, (p25aa_psk_mode_alert(2, 1, 1)==47 && p25aa_psk_mode_alert(3, 1, 2)==47) ? 1 : 0) in
  // 502: unknown/negative selected_mode rejected with alert 47
  wr(c5, 8445, (p25aa_psk_mode_alert(3, 2, 0)==47 && p25aa_psk_mode_alert(3, 255, 0)==47 && p25aa_psk_mode_alert(3, 0 - 1, 0)==47) ? 1 : 0);

// g26c: TLSInnerPlaintext padding & content-type guard (RFC 8446 s5.4)
// Allowed inner content types: 21 (alert), 22 (handshake), 23 (application_data).
// Returns 0 if valid, 10 (unexpected_message) if all-zero plaintext (inner_ct==0)
// or invalid inner content type, 22 (record_overflow) if pad_len > 16384 or content_len+pad_len+1 > 16385,
// 47 (illegal_parameter) if negative lengths.
fn p25aa_inner_pt_alert(content_len:int, pad_len:int, inner_ct:int) -> int =
  (content_len < 0 || pad_len < 0) ? 47 :
  ((inner_ct == 0) ? 10 :
  ((inner_ct != 21 && inner_ct != 22 && inner_ct != 23) ? 10 :
  ((pad_len > 16384 || (content_len + pad_len + 1) > 16385) ? 22 : 0)));

fn run_g26c(s:ints) -> ints =
  // 503: valid inner content types 21, 22, 23 with zero padding accepted
  let c0 = wr(s, 8446, (p25aa_inner_pt_alert(2, 0, 21)==0 && p25aa_inner_pt_alert(64, 0, 22)==0 && p25aa_inner_pt_alert(100, 0, 23)==0) ? 1 : 0) in
  // 504: exact max padding=16384 with 0 content bytes (total 16385) accepted
  let c1 = wr(c0, 8447, (p25aa_inner_pt_alert(0, 16384, 23)==0 && p25aa_inner_pt_alert(16384, 0, 23)==0) ? 1 : 0) in
  // 505: all-zero plaintext (inner_ct==0, missing content type) rejected with alert 10
  let c2 = wr(c1, 8448, (p25aa_inner_pt_alert(0, 16, 0)==10 && p25aa_inner_pt_alert(10, 0, 0)==10) ? 1 : 0) in
  // 506: invalid inner content types (20=CCS, 24=heartbeat, 255, -1) rejected with alert 10
  let c3 = wr(c2, 8449, (p25aa_inner_pt_alert(16, 0, 20)==10 && p25aa_inner_pt_alert(16, 0, 24)==10 && p25aa_inner_pt_alert(16, 0, 255)==10 && p25aa_inner_pt_alert(16, 0, 0 - 1)==10) ? 1 : 0) in
  // 507: oversized padding (>16384) or total inner plaintext (>16385) rejected with record_overflow alert 22
  let c4 = wr(c3, 8450, (p25aa_inner_pt_alert(0, 16385, 23)==22 && p25aa_inner_pt_alert(100, 16300, 23)==22) ? 1 : 0) in
  // 508: negative content_len or pad_len fail-closed with alert 47
  wr(c4, 8451, (p25aa_inner_pt_alert(0 - 1, 0, 23)==47 && p25aa_inner_pt_alert(10, 0 - 1, 23)==47) ? 1 : 0);


// ---- Phase 2.5ab (g27): supported_groups Order, CertificateVerify Binding & Extension Fence (checks 509..528) ----

// g27a: supported_groups (RFC 8446 s4.2.7)
// offered_mask: bit 0 = x25519 (29->1), bit 1 = secp256r1 (23->2), bit 2 = secp384r1 (24->4).
// selected_group: 29 (x25519), 23 (secp256r1), 24 (secp384r1); weak: 1..22 (ffdhe/old curves).
// Returns 0 if valid, 47 (illegal_parameter) for empty/dup/invalid offer or non-offered group,
// 40 (handshake_failure) for weak/unknown selected_group.
fn p25ab_group_alert(offered_mask:int, selected_group:int, dup_count:int) -> int =
  (offered_mask <= 0 || offered_mask > 7 || dup_count != 0) ? 47 :
  ((selected_group == 29) ? (((offered_mask & 1) == 0) ? 47 : 0) :
  ((selected_group == 23) ? (((offered_mask & 2) == 0) ? 47 : 0) :
  ((selected_group == 24) ? (((offered_mask & 4) == 0) ? 47 : 0) : 40)));

fn run_g27a(s:ints) -> ints =
  // 509: x25519 (29) offered and selected accepted
  let c0 = wr(s, 8452, (p25ab_group_alert(1, 29, 0)==0 && p25ab_group_alert(7, 29, 0)==0) ? 1 : 0) in
  // 510: secp256r1 (23) and secp384r1 (24) offered and selected accepted
  let c1 = wr(c0, 8453, (p25ab_group_alert(2, 23, 0)==0 && p25ab_group_alert(4, 24, 0)==0 && p25ab_group_alert(7, 24, 0)==0) ? 1 : 0) in
  // 511: selected group not in offered_mask rejected with alert 47
  let c2 = wr(c1, 8454, (p25ab_group_alert(1, 23, 0)==47 && p25ab_group_alert(2, 29, 0)==47 && p25ab_group_alert(3, 24, 0)==47) ? 1 : 0) in
  // 512: empty offer (mask=0) or invalid mask (8, -1) rejected with alert 47
  let c3 = wr(c2, 8455, (p25ab_group_alert(0, 29, 0)==47 && p25ab_group_alert(8, 29, 0)==47 && p25ab_group_alert(0 - 1, 29, 0)==47) ? 1 : 0) in
  // 513: duplicate groups in supported_groups rejected with alert 47
  let c4 = wr(c3, 8456, (p25ab_group_alert(7, 29, 1)==47 && p25ab_group_alert(3, 23, 2)==47) ? 1 : 0) in
  // 514: weak legacy curves (e.g. secp192r1=19, secp224r1=21) rejected with alert 40
  let c5 = wr(c4, 8457, (p25ab_group_alert(7, 19, 0)==40 && p25ab_group_alert(7, 21, 0)==40) ? 1 : 0) in
  // 515: unknown/zero/negative group IDs rejected with alert 40
  wr(c5, 8458, (p25ab_group_alert(7, 0, 0)==40 && p25ab_group_alert(7, 65535, 0)==40 && p25ab_group_alert(7, 0 - 1, 0)==40) ? 1 : 0);

// g27b: CertificateVerify transcript binding (RFC 8446 s4.4.3)
// role: 1=server, 2=client. ctx_role: must match role.
// key_type: 1=ed25519 (scheme 2055, sig_len 64), 2=ecdsa_p256 (scheme 1027, sig_len >= 64),
//           3=rsa_pss_256 (scheme 2052, sig_len >= 256).
// Returns 0 if valid, 51 (decrypt_error) for role/ctx mismatch, empty/truncated signature,
// or invalid sig_ok flag; 47 (illegal_parameter) for scheme/key_type mismatch or unknown role.
fn p25ab_cert_verify_alert(role:int, ctx_role:int, key_type:int, scheme:int, sig_len:int, sig_ok:int) -> int =
  (role != 1 && role != 2) ? 47 :
  ((ctx_role != role) ? 51 :
  ((sig_len <= 0 || sig_ok != 1) ? 51 :
  ((key_type == 1) ? ((scheme != 2055) ? 47 : ((sig_len != 64) ? 51 : 0)) :
  ((key_type == 2) ? ((scheme != 1027) ? 47 : ((sig_len < 64) ? 51 : 0)) :
  ((key_type == 3) ? ((scheme != 2052) ? 47 : ((sig_len < 256) ? 51 : 0)) : 47)))));

fn run_g27b(s:ints) -> ints =
  // 516: valid server Ed25519 CertificateVerify (64 B sig) accepted
  let c0 = wr(s, 8459, (p25ab_cert_verify_alert(1, 1, 1, 2055, 64, 1)==0) ? 1 : 0) in
  // 517: valid client ECDSA-P256 and server RSA-PSS-256 accepted
  let c1 = wr(c0, 8460, (p25ab_cert_verify_alert(2, 2, 2, 1027, 72, 1)==0 && p25ab_cert_verify_alert(1, 1, 3, 2052, 256, 1)==0) ? 1 : 0) in
  // 518: role context string mismatch (server vs client) rejected with decrypt_error alert 51
  let c2 = wr(c1, 8461, (p25ab_cert_verify_alert(1, 2, 1, 2055, 64, 1)==51 && p25ab_cert_verify_alert(2, 1, 1, 2055, 64, 1)==51) ? 1 : 0) in
  // 519: scheme vs certificate key_type mismatch rejected with alert 47
  let c3 = wr(c2, 8462, (p25ab_cert_verify_alert(1, 1, 1, 1027, 64, 1)==47 && p25ab_cert_verify_alert(1, 1, 2, 2055, 64, 1)==47 && p25ab_cert_verify_alert(1, 1, 3, 1027, 256, 1)==47) ? 1 : 0) in
  // 520: empty (0) or negative sig_len rejected with alert 51
  let c4 = wr(c3, 8463, (p25ab_cert_verify_alert(1, 1, 1, 2055, 0, 1)==51 && p25ab_cert_verify_alert(1, 1, 2, 1027, 0 - 1, 1)==51) ? 1 : 0) in
  // 521: truncated signature for Ed25519/ECDSA/RSA rejected with alert 51
  let c5 = wr(c4, 8464, (p25ab_cert_verify_alert(1, 1, 1, 2055, 63, 1)==51 && p25ab_cert_verify_alert(1, 1, 2, 1027, 63, 1)==51 && p25ab_cert_verify_alert(1, 1, 3, 2052, 255, 1)==51) ? 1 : 0) in
  // 522: failed signature verification (sig_ok=0) rejected with alert 51; unknown role/key_type -> alert 47
  wr(c5, 8465, (p25ab_cert_verify_alert(1, 1, 1, 2055, 64, 0)==51 && p25ab_cert_verify_alert(0, 0, 1, 2055, 64, 1)==47 && p25ab_cert_verify_alert(1, 1, 9, 2055, 64, 1)==47) ? 1 : 0);

// g27c: Extension duplicate & order fence (RFC 8446 s4.2)
// is_ch: 1=ClientHello, 0=ServerHello.
// psk_present: 0/1; psk_idx: 0-based index of pre_shared_key; ext_count: total extensions.
// Returns 0 if valid, 47 (illegal_parameter) for duplicate extensions, negative counts,
// or pre_shared_key not strictly the final extension in ClientHello (psk_idx != ext_count - 1).
fn p25ab_ext_order_alert(is_ch:int, ext_count:int, dup_count:int, psk_present:int, psk_idx:int) -> int =
  ((is_ch != 0 && is_ch != 1) || ext_count < 0 || dup_count != 0) ? 47 :
  ((psk_present != 0 && psk_present != 1) ? 47 :
  ((psk_present == 1 && is_ch == 1 && psk_idx != ext_count - 1) ? 47 :
  ((psk_present == 1 && (ext_count <= 0 || psk_idx < 0 || psk_idx >= ext_count)) ? 47 : 0)));

fn run_g27c(s:ints) -> ints =
  // 523: valid ClientHello without PSK and valid ServerHello accepted
  let c0 = wr(s, 8466, (p25ab_ext_order_alert(1, 5, 0, 0, 0)==0 && p25ab_ext_order_alert(0, 2, 0, 0, 0)==0) ? 1 : 0) in
  // 524: valid ClientHello with pre_shared_key strictly last (idx=4 of 5) accepted
  let c1 = wr(c0, 8467, (p25ab_ext_order_alert(1, 5, 0, 1, 4)==0 && p25ab_ext_order_alert(1, 1, 0, 1, 0)==0) ? 1 : 0) in
  // 525: duplicate extensions in ClientHello or ServerHello rejected with alert 47
  let c2 = wr(c1, 8468, (p25ab_ext_order_alert(1, 5, 1, 0, 0)==47 && p25ab_ext_order_alert(0, 3, 2, 0, 0)==47) ? 1 : 0) in
  // 526: pre_shared_key NOT last in ClientHello rejected with alert 47
  let c3 = wr(c2, 8469, (p25ab_ext_order_alert(1, 5, 0, 1, 3)==47 && p25ab_ext_order_alert(1, 5, 0, 1, 0)==47) ? 1 : 0) in
  // 527: negative ext_count or out-of-range psk_idx rejected with alert 47
  let c4 = wr(c3, 8470, (p25ab_ext_order_alert(1, 0 - 1, 0, 0, 0)==47 && p25ab_ext_order_alert(1, 0, 0, 1, 0)==47 && p25ab_ext_order_alert(0, 2, 0, 1, 2)==47) ? 1 : 0) in
  // 528: invalid is_ch or psk_present flags fail-closed with alert 47
  wr(c4, 8471, (p25ab_ext_order_alert(2, 3, 0, 0, 0)==47 && p25ab_ext_order_alert(1, 3, 0, 2, 0)==47) ? 1 : 0);


// ---- Phase 2.5ac (g28): signature_algorithms_cert, KeyUpdate Direction/Epoch & NST Bounds (checks 529..548) ----

// g28a: signature_algorithms_cert (RFC 8446 s4.2.3)
// list_len: number of offered schemes (>0).
// scheme: modern allowed = 2055 (ed25519), 1027 (ecdsa_p256_sha256), 2052 (rsa_pss_rsae_sha256), 1283 (ecdsa_p384_sha384).
// legacy/weak rejected with 40 (handshake_failure): 513 (rsa_pkcs1_sha1), 515 (ecdsa_sha1), 257 (md5_rsa), 1025 (rsa_pkcs1_sha256).
// chain_match: 1 if leaf/chain signature scheme matches offered policy, 0 otherwise.
// Returns 0 if valid, 47 (illegal_parameter) for empty list / unknown / negative scheme,
// 40 (handshake_failure) for legacy/weak scheme or chain mismatch.
fn p25ac_sigcert_chain_alert(list_len:int, scheme:int, chain_match:int) -> int =
  (list_len <= 0) ? 47 :
  ((scheme == 513 || scheme == 515 || scheme == 257 || scheme == 1025) ? 40 :
  ((scheme != 2055 && scheme != 1027 && scheme != 2052 && scheme != 1283) ? 47 :
  ((chain_match != 1) ? 40 : 0)));

fn run_g28a(s:ints) -> ints =
  // 529: modern ed25519 (2055) with non-empty list and matching chain accepted
  let c0 = wr(s, 8472, (p25ac_sigcert_chain_alert(1, 2055, 1)==0 && p25ac_sigcert_chain_alert(4, 1283, 1)==0) ? 1 : 0) in
  // 530: modern ecdsa_p256_sha256 (1027) and rsa_pss_rsae_sha256 (2052) accepted
  let c1 = wr(c0, 8473, (p25ac_sigcert_chain_alert(2, 1027, 1)==0 && p25ac_sigcert_chain_alert(3, 2052, 1)==0) ? 1 : 0) in
  // 531: empty or negative algorithm list rejected with alert 47
  let c2 = wr(c1, 8474, (p25ac_sigcert_chain_alert(0, 2055, 1)==47 && p25ac_sigcert_chain_alert(0 - 1, 2055, 1)==47) ? 1 : 0) in
  // 532: weak SHA-1 / MD5 schemes rejected with alert 40
  let c3 = wr(c2, 8475, (p25ac_sigcert_chain_alert(2, 513, 1)==40 && p25ac_sigcert_chain_alert(2, 515, 1)==40 && p25ac_sigcert_chain_alert(2, 257, 1)==40) ? 1 : 0) in
  // 533: legacy RSA-PKCS1-v1.5 (0x0401=1025) rejected with alert 40
  let c4 = wr(c3, 8476, (p25ac_sigcert_chain_alert(2, 1025, 1)==40) ? 1 : 0) in
  // 534: cert chain signature mismatch rejected with alert 40
  let c5 = wr(c4, 8477, (p25ac_sigcert_chain_alert(2, 2055, 0)==40 && p25ac_sigcert_chain_alert(2, 1027, 2)==40) ? 1 : 0) in
  // 535: unknown/zero/negative scheme rejected with alert 47
  wr(c5, 8478, (p25ac_sigcert_chain_alert(1, 0, 1)==47 && p25ac_sigcert_chain_alert(1, 65535, 1)==47 && p25ac_sigcert_chain_alert(1, 0 - 1, 1)==47) ? 1 : 0);

// g28b: KeyUpdate direction & epoch transition (RFC 8446 s4.6.3)
// dir: 0=update_not_requested, 1=update_requested.
// Returns 0 if valid, 47 (illegal_parameter) for invalid dir or negative epochs/keys,
// 10 (unexpected_message) if next_epoch != cur_epoch + 1 or key_hash reused (next_key_hash == cur_key_hash).
fn p25ac_ku_dir_alert(dir:int, cur_epoch:int, next_epoch:int, cur_key_hash:int, next_key_hash:int) -> int =
  (dir != 0 && dir != 1) ? 47 :
  ((cur_epoch < 0 || next_epoch < 0 || cur_key_hash < 0 || next_key_hash < 0) ? 47 :
  ((next_epoch != cur_epoch + 1) ? 10 :
  ((next_key_hash == cur_key_hash) ? 10 : 0)));

fn run_g28b(s:ints) -> ints =
  // 536: update_not_requested (0) with epoch 0->1 and fresh key hash accepted
  let c0 = wr(s, 8479, (p25ac_ku_dir_alert(0, 0, 1, 111, 222)==0) ? 1 : 0) in
  // 537: update_requested (1) with epoch 7->8 and fresh key hash accepted
  let c1 = wr(c0, 8480, (p25ac_ku_dir_alert(1, 7, 8, 333, 444)==0) ? 1 : 0) in
  // 538: unknown direction values (2, 255, -1) rejected with alert 47
  let c2 = wr(c1, 8481, (p25ac_ku_dir_alert(2, 0, 1, 10, 20)==47 && p25ac_ku_dir_alert(255, 0, 1, 10, 20)==47 && p25ac_ku_dir_alert(0 - 1, 0, 1, 10, 20)==47) ? 1 : 0) in
  // 539: epoch replay (next==cur) or regression (next<cur) rejected with alert 10
  let c3 = wr(c2, 8482, (p25ac_ku_dir_alert(0, 4, 4, 10, 20)==10 && p25ac_ku_dir_alert(1, 5, 4, 10, 20)==10) ? 1 : 0) in
  // 540: epoch skip (next > cur + 1) rejected with alert 10
  let c4 = wr(c3, 8483, (p25ac_ku_dir_alert(0, 1, 3, 10, 20)==10 && p25ac_ku_dir_alert(1, 2, 9, 10, 20)==10) ? 1 : 0) in
  // 541: key reuse across KeyUpdate (next_key_hash == cur_key_hash) rejected with alert 10
  let c5 = wr(c4, 8484, (p25ac_ku_dir_alert(0, 0, 1, 555, 555)==10 && p25ac_ku_dir_alert(1, 3, 4, 999, 999)==10) ? 1 : 0) in
  // 542: negative epochs or key hashes fail-closed with alert 47
  wr(c5, 8485, (p25ac_ku_dir_alert(0, 0 - 1, 0, 10, 20)==47 && p25ac_ku_dir_alert(0, 0, 1, 0 - 1, 20)==47 && p25ac_ku_dir_alert(1, 0, 1, 10, 0 - 1)==47) ? 1 : 0);

// g28c: NewSessionTicket age/lifetime & overflow bounds (RFC 8446 s4.6.1)
// Returns 0 if valid, 47 (illegal_parameter) for lifetime outside [1, 604800] or
// negative/overflowing age_add or ticket_age_ms (u32 max 4294967295 represented as bounded check),
// 50 (decode_error) for zero/negative ticket_len or nonce_len.
fn p25ac_nst_age_alert(lifetime:int, ticket_len:int, nonce_len:int, ticket_age_ms:int, age_add:int) -> int =
  (lifetime < 1 || lifetime > 604800) ? 47 :
  ((ticket_len <= 0 || nonce_len <= 0) ? 50 :
  ((ticket_age_ms < 0 || age_add < 0) ? 47 :
  ((ticket_age_ms > 604800000 || age_add > 2147483647) ? 47 : 0)));

fn run_g28c(s:ints) -> ints =
  // 543: valid NST at exact min lifetime=1 and max lifetime=604800 accepted
  let c0 = wr(s, 8486, (p25ac_nst_age_alert(1, 16, 8, 0, 100)==0 && p25ac_nst_age_alert(604800, 64, 1, 604800000, 2147483647)==0) ? 1 : 0) in
  // 544: lifetime=0, negative, or >604800 rejected with alert 47
  let c1 = wr(c0, 8487, (p25ac_nst_age_alert(0, 32, 8, 100, 100)==47 && p25ac_nst_age_alert(0 - 1, 32, 8, 100, 100)==47 && p25ac_nst_age_alert(604801, 32, 8, 100, 100)==47) ? 1 : 0) in
  // 545: zero-length or negative ticket_len rejected with decode_error alert 50
  let c2 = wr(c1, 8488, (p25ac_nst_age_alert(3600, 0, 8, 100, 100)==50 && p25ac_nst_age_alert(3600, 0 - 1, 8, 100, 100)==50) ? 1 : 0) in
  // 546: zero-length or negative nonce_len rejected with decode_error alert 50
  let c3 = wr(c2, 8489, (p25ac_nst_age_alert(3600, 32, 0, 100, 100)==50 && p25ac_nst_age_alert(3600, 32, 0 - 5, 100, 100)==50) ? 1 : 0) in
  // 547: ticket_age_ms > 604800000 (7d ms) or negative rejected with alert 47
  let c4 = wr(c3, 8490, (p25ac_nst_age_alert(3600, 32, 8, 604800001, 100)==47 && p25ac_nst_age_alert(3600, 32, 8, 0 - 1, 100)==47) ? 1 : 0) in
  // 548: negative or overflowing age_add (> 2147483647) rejected with alert 47
  wr(c4, 8491, (p25ac_nst_age_alert(3600, 32, 8, 100, 0 - 1)==47 && p25ac_nst_age_alert(3600, 32, 8, 100, 2147483648)==47) ? 1 : 0);


// ---- Phase 2.5ad (g29): HRR Anti-Loop, 0-RTT/NST Coupling & close_notify Closure (checks 549..568) ----

// g29a: HelloRetryRequest anti-loop & cookie echo (RFC 8446 s4.1.4 / s4.2.2)
// Returns 0 if valid, 10 (unexpected_message) if hrr_count > 1,
// 47 (illegal_parameter) for negative counts, cookie hash mismatch, or unchanged key_share group.
fn p25ad_hrr_loop_alert(hrr_count:int, sent_cookie_hash:int, echo_cookie_hash:int, orig_group:int, retry_group:int) -> int =
  (hrr_count < 0 || orig_group <= 0 || retry_group <= 0) ? 47 :
  ((hrr_count > 1) ? 10 :
  ((hrr_count == 1 && sent_cookie_hash != echo_cookie_hash) ? 47 :
  ((hrr_count == 1 && retry_group == orig_group) ? 47 : 0)));

fn run_g29a(s:ints) -> ints =
  // 549: normal 1-RTT without HRR (hrr_count=0) accepted
  let c0 = wr(s, 8492, (p25ad_hrr_loop_alert(0, 0, 0, 29, 29)==0) ? 1 : 0) in
  // 550: single HRR with matching cookie echo and changed key_share group (23->29) accepted
  let c1 = wr(c0, 8493, (p25ad_hrr_loop_alert(1, 7777, 7777, 23, 29)==0) ? 1 : 0) in
  // 551: second HRR (hrr_count=2) rejected with unexpected_message alert 10
  let c2 = wr(c1, 8494, (p25ad_hrr_loop_alert(2, 7777, 7777, 23, 29)==10 && p25ad_hrr_loop_alert(3, 1, 1, 23, 24)==10) ? 1 : 0) in
  // 552: tampered or dropped cookie echo on retry rejected with alert 47
  let c3 = wr(c2, 8495, (p25ad_hrr_loop_alert(1, 7777, 7778, 23, 29)==47 && p25ad_hrr_loop_alert(1, 7777, 0, 23, 29)==47) ? 1 : 0) in
  // 553: unchanged key_share group on retry rejected with alert 47
  let c4 = wr(c3, 8496, (p25ad_hrr_loop_alert(1, 555, 555, 29, 29)==47 && p25ad_hrr_loop_alert(1, 555, 555, 23, 23)==47) ? 1 : 0) in
  // 554: negative hrr_count fail-closed with alert 47
  let c5 = wr(c4, 8497, (p25ad_hrr_loop_alert(0 - 1, 0, 0, 29, 29)==47) ? 1 : 0) in
  // 555: zero or negative group IDs fail-closed with alert 47
  wr(c5, 8498, (p25ad_hrr_loop_alert(1, 10, 10, 0, 29)==47 && p25ad_hrr_loop_alert(1, 10, 10, 23, 0 - 1)==47) ? 1 : 0);

// g29b: 0-RTT + NewSessionTicket coupling (RFC 8446 s4.6.1)
// Returns 0 if valid, 10 (unexpected_message) if early_data attempted with max_early==0,
// 47 (illegal_parameter) if ticket expired, early_len > max_early, negative values,
// or cipher suite mismatch between PSK ticket and ClientHello.
fn p25ad_zrtt_nst_alert(early_len:int, max_early:int, age_s:int, lifetime_s:int, ticket_cs:int, ch_cs:int) -> int =
  (early_len < 0 || max_early < 0 || age_s < 0 || lifetime_s <= 0) ? 47 :
  ((early_len > 0 && max_early == 0) ? 10 :
  ((age_s > lifetime_s || early_len > max_early) ? 47 :
  ((ticket_cs != ch_cs) ? 47 : 0)));

fn run_g29b(s:ints) -> ints =
  // 556: valid 0-RTT within max_early, lifetime, and matching cipher suite (0x1301=4865) accepted
  let c0 = wr(s, 8499, (p25ad_zrtt_nst_alert(1024, 16384, 100, 3600, 4865, 4865)==0) ? 1 : 0) in
  // 557: exact boundary age_s==lifetime_s and early_len==max_early accepted
  let c1 = wr(c0, 8500, (p25ad_zrtt_nst_alert(4096, 4096, 604800, 604800, 4867, 4867)==0) ? 1 : 0) in
  // 558: early_data attempted when max_early_data_size==0 rejected with alert 10
  let c2 = wr(c1, 8501, (p25ad_zrtt_nst_alert(1, 0, 10, 3600, 4865, 4865)==10 && p25ad_zrtt_nst_alert(512, 0, 10, 3600, 4865, 4865)==10) ? 1 : 0) in
  // 559: zero early_data allowed even when max_early_data_size==0
  let c3 = wr(c2, 8502, (p25ad_zrtt_nst_alert(0, 0, 10, 3600, 4865, 4865)==0) ? 1 : 0) in
  // 560: expired ticket (age_s > lifetime_s) rejected with alert 47
  let c4 = wr(c3, 8503, (p25ad_zrtt_nst_alert(128, 4096, 3601, 3600, 4865, 4865)==47) ? 1 : 0) in
  // 561: PSK ticket cipher suite mismatch vs ClientHello rejected with alert 47
  let c5 = wr(c4, 8504, (p25ad_zrtt_nst_alert(128, 4096, 10, 3600, 4865, 4866)==47 && p25ad_zrtt_nst_alert(0, 0, 10, 3600, 4867, 4865)==47) ? 1 : 0) in
  // 562: negative values, non-positive lifetime, or early_len > max_early rejected with alert 47
  wr(c5, 8505, (p25ad_zrtt_nst_alert(0 - 1, 4096, 10, 3600, 4865, 4865)==47 && p25ad_zrtt_nst_alert(10, 4096, 10, 0, 4865, 4865)==47 && p25ad_zrtt_nst_alert(4097, 4096, 10, 3600, 4865, 4865)==47) ? 1 : 0);

// g29c: close_notify & half-close truncation guard (RFC 8446 s6.1)
// event: 0=app_data, 1=close_notify, 2=eof.
// Returns 0 if clean, 10 (unexpected_message) if record arrives after close_notify or fatal_seen,
// 20 (bad_record_mac / unexpected_eof) if EOF arrives without close_notify,
// 47 (illegal_parameter) for invalid flags/event.
fn p25ad_close_alert(close_seen:int, fatal_seen:int, event:int) -> int =
  ((close_seen != 0 && close_seen != 1) || (fatal_seen != 0 && fatal_seen != 1)) ? 47 :
  ((event < 0 || event > 2) ? 47 :
  ((fatal_seen == 1) ? 10 :
  ((close_seen == 1 && event == 0) ? 10 :
  ((close_seen == 0 && event == 2) ? 20 : 0))));

fn run_g29c(s:ints) -> ints =
  // 563: normal app_data while open and clean EOF after close_notify accepted
  let c0 = wr(s, 8506, (p25ad_close_alert(0, 0, 0)==0 && p25ad_close_alert(1, 0, 2)==0) ? 1 : 0) in
  // 564: initial close_notify on open connection accepted
  let c1 = wr(c0, 8507, (p25ad_close_alert(0, 0, 1)==0) ? 1 : 0) in
  // 565: application data after close_notify rejected with unexpected_message alert 10
  let c2 = wr(c1, 8508, (p25ad_close_alert(1, 0, 0)==10) ? 1 : 0) in
  // 566: EOF without close_notify rejected as truncation alert 20
  let c3 = wr(c2, 8509, (p25ad_close_alert(0, 0, 2)==20) ? 1 : 0) in
  // 567: any record or event after fatal alert rejected with alert 10
  let c4 = wr(c3, 8510, (p25ad_close_alert(0, 1, 0)==10 && p25ad_close_alert(0, 1, 1)==10 && p25ad_close_alert(1, 1, 2)==10) ? 1 : 0) in
  // 568: invalid state flags or unknown event fail-closed with alert 47
  wr(c4, 8511, (p25ad_close_alert(2, 0, 0)==47 && p25ad_close_alert(0, 2, 0)==47 && p25ad_close_alert(0, 0, 3)==47 && p25ad_close_alert(0, 0, 0 - 1)==47) ? 1 : 0);


// ---- Phase 2.5ae (g30): record_size_limit, post_handshake_auth & EndOfEarlyData (checks 569..588) ----

// g30a: record_size_limit (RFC 8449)
// Returns 0 if valid, 47 (illegal_parameter) if limit outside [64, 16385] or frag_len < 0,
// 22 (record_overflow) if frag_len > limit.
fn p25ae_rsl_frag_alert(limit:int, frag_len:int) -> int =
  (limit < 64 || limit > 16385 || frag_len < 0) ? 47 :
  ((frag_len > limit) ? 22 : 0);

fn run_g30a(s:ints) -> ints =
  // 569: exact min limit=64 with frag_len=64 accepted
  let c0 = wr(s, 8512, (p25ae_rsl_frag_alert(64, 64)==0 && p25ae_rsl_frag_alert(64, 1)==0) ? 1 : 0) in
  // 570: exact max limit=16385 with frag_len=16385 accepted
  let c1 = wr(c0, 8513, (p25ae_rsl_frag_alert(16385, 16385)==0 && p25ae_rsl_frag_alert(16385, 16384)==0) ? 1 : 0) in
  // 571: limit < 64 (63, 0, -1) rejected with alert 47
  let c2 = wr(c1, 8514, (p25ae_rsl_frag_alert(63, 32)==47 && p25ae_rsl_frag_alert(0, 0)==47 && p25ae_rsl_frag_alert(0 - 1, 10)==47) ? 1 : 0) in
  // 572: limit > 16385 (16386, 65535) rejected with alert 47
  let c3 = wr(c2, 8515, (p25ae_rsl_frag_alert(16386, 100)==47 && p25ae_rsl_frag_alert(65535, 100)==47) ? 1 : 0) in
  // 573: frag_len = limit + 1 rejected with record_overflow alert 22
  let c4 = wr(c3, 8516, (p25ae_rsl_frag_alert(64, 65)==22 && p25ae_rsl_frag_alert(1024, 1025)==22 && p25ae_rsl_frag_alert(16385, 16386)==22) ? 1 : 0) in
  // 574: negative frag_len fail-closed with alert 47
  let c5 = wr(c4, 8517, (p25ae_rsl_frag_alert(1024, 0 - 1)==47 && p25ae_rsl_frag_alert(64, 0 - 10)==47) ? 1 : 0) in
  // 575: empty 0-byte fragment accepted for valid limit
  wr(c5, 8518, (p25ae_rsl_frag_alert(64, 0)==0 && p25ae_rsl_frag_alert(4096, 0)==0) ? 1 : 0);

// g30b: post_handshake_auth (RFC 8446 s4.2.6 / s4.6.2)
// dir: 0=server->client (valid), 1=client->server (forbidden).
// Returns 0 if valid, 10 (unexpected_message) if client->server or pha_offered==0,
// 47 (illegal_parameter) for invalid flags, empty/oversized context, or context hash mismatch.
fn p25ae_pha_dir_alert(dir:int, pha_offered:int, ctx_len:int, sent_ctx_hash:int, echo_ctx_hash:int) -> int =
  ((dir != 0 && dir != 1) || (pha_offered != 0 && pha_offered != 1)) ? 47 :
  ((dir == 1 || pha_offered == 0) ? 10 :
  ((ctx_len <= 0 || ctx_len > 255) ? 47 :
  ((sent_ctx_hash != echo_ctx_hash) ? 47 : 0)));

fn run_g30b(s:ints) -> ints =
  // 576: server->client CertificateRequest with pha_offered=1 and matching ctx hash accepted
  let c0 = wr(s, 8519, (p25ae_pha_dir_alert(0, 1, 16, 4242, 4242)==0) ? 1 : 0) in
  // 577: boundary ctx_len=1 and ctx_len=255 accepted
  let c1 = wr(c0, 8520, (p25ae_pha_dir_alert(0, 1, 1, 1, 1)==0 && p25ae_pha_dir_alert(0, 1, 255, 999, 999)==0) ? 1 : 0) in
  // 578: unsolicited CertificateRequest when pha_offered=0 rejected with alert 10
  let c2 = wr(c1, 8521, (p25ae_pha_dir_alert(0, 0, 16, 4242, 4242)==10) ? 1 : 0) in
  // 579: client->server CertificateRequest (dir=1) rejected with alert 10
  let c3 = wr(c2, 8522, (p25ae_pha_dir_alert(1, 1, 16, 4242, 4242)==10 && p25ae_pha_dir_alert(1, 0, 16, 1, 1)==10) ? 1 : 0) in
  // 580: empty (0), negative, or oversized (>255) ctx_len rejected with alert 47
  let c4 = wr(c3, 8523, (p25ae_pha_dir_alert(0, 1, 0, 10, 10)==47 && p25ae_pha_dir_alert(0, 1, 0 - 1, 10, 10)==47 && p25ae_pha_dir_alert(0, 1, 256, 10, 10)==47) ? 1 : 0) in
  // 581: certificate_request_context mismatch rejected with alert 47
  let c5 = wr(c4, 8524, (p25ae_pha_dir_alert(0, 1, 16, 4242, 4243)==47) ? 1 : 0) in
  // 582: invalid dir or pha_offered flag values fail-closed with alert 47
  wr(c5, 8525, (p25ae_pha_dir_alert(2, 1, 16, 1, 1)==47 && p25ae_pha_dir_alert(0, 2, 16, 1, 1)==47) ? 1 : 0);

// g30c: EndOfEarlyData state transition (RFC 8446 s4.5)
// dir: 0=client->server (valid), 1=server->client (forbidden).
// Returns 0 if valid, 10 (unexpected_message) if server->client, unsolicited EOED when 0-RTT rejected,
// missing EOED before Finished when 0-RTT accepted, or duplicate EOED; 47 for invalid flags.
fn p25ae_eoed_alert(dir:int, zrtt_accepted:int, eoed_seen:int, is_finished:int) -> int =
  ((dir != 0 && dir != 1) || (zrtt_accepted != 0 && zrtt_accepted != 1) || (eoed_seen != 0 && eoed_seen != 1) || (is_finished != 0 && is_finished != 1)) ? 47 :
  ((dir == 1) ? 10 :
  ((is_finished == 0 && zrtt_accepted == 0) ? 10 :
  ((is_finished == 0 && eoed_seen == 1) ? 10 :
  ((is_finished == 1 && zrtt_accepted == 1 && eoed_seen == 0) ? 10 : 0))));

fn run_g30c(s:ints) -> ints =
  // 583: client->server EOED when 0-RTT accepted and not yet seen accepted
  let c0 = wr(s, 8526, (p25ae_eoed_alert(0, 1, 0, 0)==0) ? 1 : 0) in
  // 584: client Finished after EOED (when 0-RTT accepted) or without EOED (when 0-RTT rejected) accepted
  let c1 = wr(c0, 8527, (p25ae_eoed_alert(0, 1, 1, 1)==0 && p25ae_eoed_alert(0, 0, 0, 1)==0) ? 1 : 0) in
  // 585: client Finished WITHOUT EOED when 0-RTT accepted rejected with alert 10
  let c2 = wr(c1, 8528, (p25ae_eoed_alert(0, 1, 0, 1)==10) ? 1 : 0) in
  // 586: unsolicited EOED when 0-RTT rejected with alert 10
  let c3 = wr(c2, 8529, (p25ae_eoed_alert(0, 0, 0, 0)==10) ? 1 : 0) in
  // 587: server->client EOED (dir=1) or duplicate EOED rejected with alert 10
  let c4 = wr(c3, 8530, (p25ae_eoed_alert(1, 1, 0, 0)==10 && p25ae_eoed_alert(0, 1, 1, 0)==10) ? 1 : 0) in
  // 588: invalid flag values fail-closed with alert 47
  wr(c4, 8531, (p25ae_eoed_alert(2, 1, 0, 0)==47 && p25ae_eoed_alert(0, 2, 0, 0)==47 && p25ae_eoed_alert(0, 1, 2, 0)==47 && p25ae_eoed_alert(0, 1, 0, 2)==47) ? 1 : 0);


// ---- Phase 2.5af (g31): key_share Dup/Order, downgrade_sentinel & compress_certificate (checks 589..608) ----

// g31a: client_key_share duplicate/order & group membership (RFC 8446 s4.2.8)
// Returns 0 if valid, 47 (illegal_parameter) for duplicate groups, group absent from
// supported_groups mask, zero/negative key exchange payload length, or invalid mask.
// supported_mask: bit 0=x25519 (29), bit 1=secp256r1 (23), bit 2=secp384r1 (24).
fn p25af_ks_alert(supported_mask:int, group:int, dup_count:int, ke_len:int) -> int =
  (supported_mask <= 0 || supported_mask > 7 || dup_count != 0 || ke_len <= 0) ? 47 :
  ((group == 29) ? (((supported_mask & 1) == 0) ? 47 : 0) :
  ((group == 23) ? (((supported_mask & 2) == 0) ? 47 : 0) :
  ((group == 24) ? (((supported_mask & 4) == 0) ? 47 : 0) : 47)));

fn run_g31a(s:ints) -> ints =
  // 589: x25519 (29) in supported_groups with 32 B payload accepted
  let c0 = wr(s, 8532, (p25af_ks_alert(1, 29, 0, 32)==0 && p25af_ks_alert(7, 29, 0, 32)==0) ? 1 : 0) in
  // 590: secp256r1 (23, 65 B) and secp384r1 (24, 97 B) accepted
  let c1 = wr(c0, 8533, (p25af_ks_alert(2, 23, 0, 65)==0 && p25af_ks_alert(4, 24, 0, 97)==0) ? 1 : 0) in
  // 591: duplicate named group in ClientHello key_share rejected with alert 47
  let c2 = wr(c1, 8534, (p25af_ks_alert(7, 29, 1, 32)==47 && p25af_ks_alert(7, 23, 2, 65)==47) ? 1 : 0) in
  // 592: key_share group absent from supported_groups rejected with alert 47
  let c3 = wr(c2, 8535, (p25af_ks_alert(1, 23, 0, 65)==47 && p25af_ks_alert(2, 29, 0, 32)==47 && p25af_ks_alert(3, 24, 0, 97)==47) ? 1 : 0) in
  // 593: zero-length or negative key exchange payload rejected with alert 47
  let c4 = wr(c3, 8536, (p25af_ks_alert(7, 29, 0, 0)==47 && p25af_ks_alert(7, 23, 0, 0 - 1)==47) ? 1 : 0) in
  // 594: empty/invalid supported_groups mask rejected with alert 47
  let c5 = wr(c4, 8537, (p25af_ks_alert(0, 29, 0, 32)==47 && p25af_ks_alert(8, 29, 0, 32)==47) ? 1 : 0) in
  // 595: unknown/zero/negative key_share group ID rejected with alert 47
  wr(c5, 8538, (p25af_ks_alert(7, 0, 0, 32)==47 && p25af_ks_alert(7, 99, 0, 32)==47 && p25af_ks_alert(7, 0 - 1, 0, 32)==47) ? 1 : 0);

// g31b: downgrade_sentinel protection (RFC 8446 s4.1.3)
// last7 == 0x444F574E475244 -> encoded as sentinel_match:
//   0 = normal random, 1 = TLS 1.2 sentinel (...01), 2 = TLS 1.1 sentinel (...00).
// negotiated_tls13: 1 if client expects TLS 1.3.
// Returns 0 if clean, 47 (illegal_parameter) if downgrade sentinel detected or invalid flag.
fn p25af_downgrade_alert(negotiated_tls13:int, sentinel_kind:int) -> int =
  ((negotiated_tls13 != 0 && negotiated_tls13 != 1) || sentinel_kind < 0 || sentinel_kind > 2) ? 47 :
  ((negotiated_tls13 == 1 && (sentinel_kind == 1 || sentinel_kind == 2)) ? 47 : 0);

fn run_g31b(s:ints) -> ints =
  // 596: normal random (sentinel_kind=0) accepted in TLS 1.3
  let c0 = wr(s, 8539, (p25af_downgrade_alert(1, 0)==0) ? 1 : 0) in
  // 597: TLS 1.2 downgrade sentinel (44 4F 57 4E 47 52 44 01) rejected with alert 47
  let c1 = wr(c0, 8540, (p25af_downgrade_alert(1, 1)==47) ? 1 : 0) in
  // 598: TLS 1.1 downgrade sentinel (44 4F 57 4E 47 52 44 00) rejected with alert 47
  let c2 = wr(c1, 8541, (p25af_downgrade_alert(1, 2)==47) ? 1 : 0) in
  // 599: sentinel ignored when not negotiating TLS 1.3 (legacy test path)
  let c3 = wr(c2, 8542, (p25af_downgrade_alert(0, 0)==0 && p25af_downgrade_alert(0, 1)==0) ? 1 : 0) in
  // 600: invalid sentinel_kind (3, -1) fail-closed with alert 47
  let c4 = wr(c3, 8543, (p25af_downgrade_alert(1, 3)==47 && p25af_downgrade_alert(1, 0 - 1)==47) ? 1 : 0) in
  // 601: invalid negotiated_tls13 flag (2, -1) fail-closed with alert 47
  wr(c4, 8544, (p25af_downgrade_alert(2, 0)==47 && p25af_downgrade_alert(0 - 1, 0)==47) ? 1 : 0);

// g31c: compress_certificate bounds & zip-bomb cap (RFC 8879)
// offered_mask: bit 0=zlib (1->1), bit 1=brotli (2->2), bit 2=zstd (3->4).
// alg: 1=zlib, 2=brotli, 3=zstd.
// Max uncompressed_len: 1048576 (2^20). Max decompression ratio: 20x (uncomp_len <= comp_len * 20).
// Returns 0 if valid, 42 (bad_certificate) for unoffered/invalid alg, empty/oversized lengths,
// or decompression ratio exceeding 20x.
fn p25af_comp_cert_alert(offered_mask:int, alg:int, comp_len:int, uncomp_len:int) -> int =
  (offered_mask <= 0 || offered_mask > 7) ? 42 :
  ((alg < 1 || alg > 3) ? 42 :
  (((offered_mask & (1 << (alg - 1))) == 0) ? 42 :
  ((comp_len <= 0 || uncomp_len <= 0 || uncomp_len > 1048576) ? 42 :
  ((uncomp_len > comp_len * 20) ? 42 : 0))));

fn run_g31c(s:ints) -> ints =
  // 602: negotiated zlib (1) within ratio & size accepted
  let c0 = wr(s, 8545, (p25af_comp_cert_alert(1, 1, 512, 2048)==0) ? 1 : 0) in
  // 603: negotiated brotli (2) and zstd (3) accepted
  let c1 = wr(c0, 8546, (p25af_comp_cert_alert(6, 2, 400, 4000)==0 && p25af_comp_cert_alert(7, 3, 256, 5120)==0) ? 1 : 0) in
  // 604: exact max uncompressed_len=1048576 and exact 20x ratio accepted
  let c2 = wr(c1, 8547, (p25af_comp_cert_alert(7, 3, 52429, 1048576)==0 && p25af_comp_cert_alert(7, 1, 100, 2000)==0) ? 1 : 0) in
  // 605: unoffered algorithm rejected with bad_certificate alert 42
  let c3 = wr(c2, 8548, (p25af_comp_cert_alert(1, 2, 512, 1024)==42 && p25af_comp_cert_alert(3, 3, 512, 1024)==42) ? 1 : 0) in
  // 606: empty/negative comp_len or uncomp_len rejected with alert 42
  let c4 = wr(c3, 8549, (p25af_comp_cert_alert(7, 1, 0, 1024)==42 && p25af_comp_cert_alert(7, 1, 512, 0)==42 && p25af_comp_cert_alert(7, 1, 0 - 1, 100)==42) ? 1 : 0) in
  // 607: oversized uncompressed length (> 2^20) rejected with alert 42
  let c5 = wr(c4, 8550, (p25af_comp_cert_alert(7, 2, 100000, 1048577)==42) ? 1 : 0) in
  // 608: zip-bomb decompression ratio (>20x) and unknown alg rejected with alert 42
  wr(c5, 8551, (p25af_comp_cert_alert(7, 3, 100, 2001)==42 && p25af_comp_cert_alert(7, 0, 100, 500)==42 && p25af_comp_cert_alert(7, 4, 100, 500)==42) ? 1 : 0);


// ---- Phase 2.5ag (g32): cert_status OCSP Age, transcript_hash Binding & max_fragment_length (checks 609..628) ----

// g32a: cert_status OCSP freshness window (RFC 6960)
// status: 0=good, 1=revoked, 2=unknown.
// max_age_s: 604800 (7 days).
// Returns 0 if valid, 44 (certificate_revoked) if revoked,
// 113 (bad_certificate_status_response) if unknown status, negative timestamps,
// thisUpdate > now, now > nextUpdate, or (nextUpdate - thisUpdate) > max_age_s.
fn p25ag_ocsp_age_alert(status:int, this_upd:int, now:int, next_upd:int, max_age_s:int) -> int =
  (status == 1) ? 44 :
  ((status != 0) ? 113 :
  ((this_upd < 0 || now < 0 || next_upd < 0 || max_age_s <= 0) ? 113 :
  ((this_upd > now || now > next_upd || (next_upd - this_upd) > max_age_s) ? 113 : 0)));

fn run_g32a(s:ints) -> ints =
  // 609: valid good OCSP response within freshness window accepted
  let c0 = wr(s, 8552, (p25ag_ocsp_age_alert(0, 1000, 1500, 2000, 604800)==0) ? 1 : 0) in
  // 610: exact boundary thisUpdate==now and now==nextUpdate with window==max_age_s accepted
  let c1 = wr(c0, 8553, (p25ag_ocsp_age_alert(0, 1000, 1000, 605800, 604800)==0 && p25ag_ocsp_age_alert(0, 1000, 605800, 605800, 604800)==0) ? 1 : 0) in
  // 611: revoked status (1) rejected with certificate_revoked alert 44
  let c2 = wr(c1, 8554, (p25ag_ocsp_age_alert(1, 1000, 1500, 2000, 604800)==44) ? 1 : 0) in
  // 612: unknown (2) or negative status rejected with bad_certificate_status_response alert 113
  let c3 = wr(c2, 8555, (p25ag_ocsp_age_alert(2, 1000, 1500, 2000, 604800)==113 && p25ag_ocsp_age_alert(0 - 1, 1000, 1500, 2000, 604800)==113) ? 1 : 0) in
  // 613: not-yet-valid (thisUpdate > now) or expired (now > nextUpdate) rejected with alert 113
  let c4 = wr(c3, 8556, (p25ag_ocsp_age_alert(0, 1501, 1500, 2000, 604800)==113 && p25ag_ocsp_age_alert(0, 1000, 2001, 2000, 604800)==113) ? 1 : 0) in
  // 614: window exceeding max_age_s rejected with alert 113
  let c5 = wr(c4, 8557, (p25ag_ocsp_age_alert(0, 1000, 1500, 605801, 604800)==113) ? 1 : 0) in
  // 615: negative timestamps or non-positive max_age_s fail-closed with alert 113
  wr(c5, 8558, (p25ag_ocsp_age_alert(0, 0 - 1, 100, 200, 604800)==113 && p25ag_ocsp_age_alert(0, 100, 150, 200, 0)==113) ? 1 : 0);

// g32b: transcript_hash binding across ClientHello..Finished (RFC 8446 s4.4.1)
// expected_len: 32 (SHA-256) or 48 (SHA-384).
// Returns 0 if valid, 10 (unexpected_message) if msg_order_ok != 1,
// 51 (decrypt_error) if hash_len != expected_len, is_zero == 1, or hash_match != 1.
fn p25ag_transcript_alert(hash_len:int, expected_len:int, is_zero:int, msg_order_ok:int, hash_match:int) -> int =
  (msg_order_ok != 1) ? 10 :
  ((expected_len != 32 && expected_len != 48) ? 51 :
  ((hash_len != expected_len || is_zero != 0 || hash_match != 1) ? 51 : 0));

