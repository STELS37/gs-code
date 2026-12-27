import "std/net_dns.gs"
import "std/crypto_asn1_x509.gs"

// std/verify_dns_tls_gate.gs — Deterministic pure-GS zero-libc gate for
// std/dns, std/tls_record & std/x509_tbs (222 checks, let-in pure-GS canon).
// Contract: exits 0 iff all 94 checks pass; returns (94 - ok) otherwise.

effect(exit_group, mem)

/// Run DNS header and scratch-size unit assertions (batch A).
fn chk_dns_a() -> int =
  let c1 = (std_dns_header_words() == 48 ? 1 : 0) +
           (std_dns_scratch_words(100) == 248 ? 1 : 0) +
           (std_dns_scratch_words(0 - 5) == 48 ? 1 : 0) +
           (std_dns_max_udp_bytes() == 512 ? 1 : 0) in
  let c2 = (std_dns_qtype_valid(1) == 1 && std_dns_qtype_valid(28) == 1 ? 1 : 0) +
           (std_dns_qtype_valid(15) == 1 && std_dns_qtype_valid(16) == 1 ? 1 : 0) +
           (std_dns_qtype_valid(99) == 0 ? 1 : 0) in
  let c3 = (std_dns_header_valid(33152, 1, 1, 0, 0, 64) == 0 ? 1 : 0) +
           (std_dns_header_valid(33152, 1, 1, 0, 0, 11) != 0 ? 1 : 0) +
           (std_dns_header_valid(16, 1, 0, 0, 0, 64) != 0 ? 1 : 0) +
           (std_dns_header_valid(33152, 0, 0, 0, 0, 64) != 0 ? 1 : 0) +
           (std_dns_header_valid(33152, 257, 0, 0, 0, 64) != 0 ? 1 : 0) in
  c1 + c2 + c3;

/// Run DNS question validation unit assertions (batch B).
fn chk_dns_b() -> int =
  let c1 = (std_dns_question_valid(1, 1, 16, 20) == 0 ? 1 : 0) +
           (std_dns_question_valid(1, 1, 16, 19) != 0 ? 1 : 0) +
           (std_dns_question_valid(99, 1, 16, 64) != 0 ? 1 : 0) +
           (std_dns_question_valid(1, 2, 16, 64) != 0 ? 1 : 0) in
  let c2 = (std_dns_ptr_step_valid(40, 12, 0, 64) == 1 ? 1 : 0) +
           (std_dns_ptr_step_valid(40, 40, 0, 64) == 0 ? 1 : 0) +
           (std_dns_ptr_step_valid(40, 50, 0, 64) == 0 ? 1 : 0) +
           (std_dns_ptr_step_valid(40, 12, 17, 64) == 0 ? 1 : 0) in
  let c3 = (std_dns_rdata_bounds_ok(1, 1, 60, 4, 14) == 0 ? 1 : 0) +
           (std_dns_rdata_bounds_ok(28, 1, 60, 16, 26) == 0 ? 1 : 0) +
           (std_dns_rdata_bounds_ok(15, 1, 60, 2, 64) != 0 ? 1 : 0) +
           (std_dns_rdata_bounds_ok(16, 1, 60, 0, 64) != 0 ? 1 : 0) in
  c1 + c2 + c3;

/// Run DNS name-skipping and compression-pointer assertions (batch C).
fn chk_dns_c() -> int =
  let c1 = (std_dns_skip_name_step(0, 12, 64) == 13 ? 1 : 0) +
           (std_dns_skip_name_step(192, 20, 64) == 22 ? 1 : 0) +
           (std_dns_skip_name_step(7, 12, 64) == 20 ? 1 : 0) +
           (std_dns_skip_name_step(64, 12, 64) == (0 - 1) ? 1 : 0) in
  let c2 = (std_dns_a_rr_match(1, 1, 60, 4, 14) == 1 ? 1 : 0) +
           (std_dns_a_rr_match(28, 1, 60, 16, 26) == 0 ? 1 : 0) +
           (std_dns_a_resp_hdr_ok(32, 4660, 4660, 33152, 1) == 1 ? 1 : 0) +
           (std_dns_a_resp_hdr_ok(32, 4660, 4661, 33152, 1) == 0 ? 1 : 0) +
           (std_dns_a_resp_hdr_ok(32, 4660, 4660, 256, 1) == 0 ? 1 : 0) +
           (std_dns_label_kind(192) == 2 && std_dns_label_kind(64) == (0 - 1) ? 1 : 0) in
  c1 + c2;

effect(mem) fn chk_tls() -> int =
  let c1 = (w31_verify_dns_0_std_tls_epoch_transition_ok(0, 2) == 1 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_epoch_transition_ok(1, 2) == 1 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_epoch_transition_ok(2, 3) == 1 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_epoch_transition_ok(3, 2) == 0 ? 1 : 0) in
  let c2 = (w31_verify_dns_0_std_tls_seq_can_advance(0) == 1 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_seq_next(41) == 42 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_seq_can_advance(w31_verify_dns_0_std_tls_rec_max_seq()) == 0 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_seq_next(w31_verify_dns_0_std_tls_rec_max_seq()) == (0 - 1) ? 1 : 0) in
  let c3 = (w31_verify_dns_0_std_tls_alert_class(1, 0) == 0 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_alert_class(2, 20) == 2 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_alert_class(2, 22) == 3 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_alert_class(2, 45) == 4 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_alert_class(2, 40) == 5 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_alert_class(2, 50) == 6 ? 1 : 0) in
  let c4 = (w31_verify_dns_0_std_tls_frame_check(23, 771, 64, 69, 3, 10) == 0 ? 1 : 0) +
           (w31_verify_dns_0_std_tls_frame_check(23, 771, 16641, 16646, 3, 10) != 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run core X.509 calendar and leap-year validation assertions.
fn chk_x509() -> int =
  let c1 = (x509_is_leap_year(2000) == 1 ? 1 : 0) +
           (x509_is_leap_year(1900) == 0 ? 1 : 0) +
           (x509_is_leap_year(2024) == 1 ? 1 : 0) +
           (x509_days_in_month(2024, 2) == 29 ? 1 : 0) in
  let c2 = (x509_time_fields_ok(2026, 12, 26, 8, 0, 0) == 0 ? 1 : 0) +
           (x509_time_fields_ok(2025, 2, 29, 0, 0, 0) != 0 ? 1 : 0) +
           (x509_der_tlv_ok(48, 4, 256, 260) == 0 ? 1 : 0) +
           (x509_der_tlv_ok(48, 4, 256, 259) != 0 ? 1 : 0) in
  let c3 = (x509_san_wildcard_ok(1, 1, 2, 11) == 1 ? 1 : 0) +
           (x509_san_wildcard_ok(1, 1, 1, 11) == 0 ? 1 : 0) +
           (x509_tbs_check(2, 16, 1700000000, 1800000000, 294, 1, 48, 4, 298) == 0 ? 1 : 0) +
           (x509_tbs_check(1, 16, 1700000000, 1800000000, 294, 1, 48, 4, 298) != 0 ? 1 : 0) in
  c1 + c2 + c3;

/// Run X.509 DER header length C-parity assertions.
fn chk_x509_c_parity() -> int =
  let c1 = (x509_der_hdr_len(12, 14) == 2 ? 1 : 0) +
           (x509_der_hdr_len(130, 4) == 4 ? 1 : 0) +
           (x509_der_hdr_len(128, 10) == (0 - 1) ? 1 : 0) +
           (x509_der_hdr_len(133, 10) == (0 - 1) ? 1 : 0) in
  let c2 = (x509_der_time_tag_ok(23, 13, 90) == 1 ? 1 : 0) +
           (x509_der_time_tag_ok(24, 15, 90) == 1 ? 1 : 0) +
           (x509_der_time_tag_ok(23, 13, 88) == 0 ? 1 : 0) +
           (x509_utctime_expand_year(26) == 2026 && x509_utctime_expand_year(99) == 1999 ? 1 : 0) in
  let c3 = (x509_ymdhms_to_unix(1970, 1, 1, 0, 0, 0) == 0 ? 1 : 0) +
           (x509_ymdhms_to_unix(2000, 1, 1, 0, 0, 0) == 946684800 ? 1 : 0) +
           (x509_ymdhms_to_unix(2024, 2, 29, 12, 30, 45) == 1709209845 ? 1 : 0) +
           (x509_ymdhms_to_unix(2026, 12, 26, 8, 0, 0) == 1798272000 ? 1 : 0) in
  let c4 = (x509_san_host_match_ok(1, 0, 0, 1, 1) == 1 ? 1 : 0) +
           (x509_san_host_match_ok(0, 1, 1, 2, 2) == 1 ? 1 : 0) +
           (x509_san_host_match_ok(0, 1, 1, 3, 2) == 0 ? 1 : 0) +
           (x509_ymdhms_to_unix(2025, 2, 29, 0, 0, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS query packet length and RDATA validation assertions.
fn chk_dns_query_rdata() -> int =
  let c1 = (std_dns_query_pkt_len(13) == 29 ? 1 : 0) +
           (std_dns_query_pkt_len(1) == 17 ? 1 : 0) +
           (std_dns_query_pkt_len(0) == (0 - 1) ? 1 : 0) +
           (std_dns_query_pkt_len(256) == (0 - 1) ? 1 : 0) in
  let c2 = (std_dns_a_or_aaaa_match(1, 1, 300, 4, 14) == 4 ? 1 : 0) +
           (std_dns_a_or_aaaa_match(28, 1, 300, 16, 26) == 16 ? 1 : 0) +
           (std_dns_a_or_aaaa_match(1, 1, 300, 4, 13) == 0 ? 1 : 0) +
           (std_dns_a_or_aaaa_match(28, 1, 300, 16, 25) == 0 ? 1 : 0) in
  let c3 = (std_dns_cname_step_ok(5, 1, 12, 22, 0) == 1 ? 1 : 0) +
           (std_dns_cname_step_ok(5, 1, 12, 22, 8) == 0 ? 1 : 0) +
           (std_dns_cname_step_ok(5, 1, 12, 21, 0) == 0 ? 1 : 0) +
           (std_dns_cname_step_ok(1, 1, 4, 14, 0) == 0 ? 1 : 0) in
  let c4 = (std_dns_ptr_decode_backward(192, 12, 40, 64) == 12 ? 1 : 0) +
           (std_dns_ptr_decode_backward(192, 40, 40, 64) == (0 - 1) ? 1 : 0) +
           (std_dns_ptr_decode_backward(192, 50, 40, 64) == (0 - 1) ? 1 : 0) +
           (std_dns_ptr_decode_backward(64, 12, 40, 64) == (0 - 1) ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS wire response status classification assertions.
fn chk_dns_wire_status() -> int =
  let c1 = (std_dns_resp_status_classify(64, 4660, 4660, 33152, 1) == 0 ? 1 : 0) +
           (std_dns_resp_status_classify(64, 4660, 4660, 33155, 0) == 3 ? 1 : 0) +
           (std_dns_resp_status_classify(64, 4660, 4660, 33154, 0) == 2 ? 1 : 0) +
           (std_dns_resp_status_classify(64, 4660, 4660, 33664, 1) == 1 ? 1 : 0) in
  let c2 = (std_dns_resp_status_classify(64, 4661, 4660, 33152, 1) == 4 ? 1 : 0) +
           (std_dns_resp_status_classify(11, 4660, 4660, 33152, 1) == 5 ? 1 : 0) +
           (std_dns_resp_status_classify(64, 4660, 4660, 256, 1) == 5 ? 1 : 0) +
           (std_dns_resp_status_classify(64, 4660, 4660, 33152, 0) == 6 ? 1 : 0) in
  let c3 = (std_dns_resp_hdr_strict_ok(64, 4660, 4660, 33152, 1) == 1 ? 1 : 0) +
           (std_dns_resp_hdr_strict_ok(64, 4660, 4660, 33664, 1) == 0 ? 1 : 0) +
           (std_dns_ptr_loop_guard(40, 12, 0, 32, 64) == 1 ? 1 : 0) +
           (std_dns_ptr_loop_guard(40, 40, 0, 32, 64) == 0 ? 1 : 0) in
  let c4 = (std_dns_ptr_loop_guard(40, 12, 32, 32, 64) == 0 ? 1 : 0) +
           (std_dns_aaaa_rdata_ok(28, 1, 300, 16, 26) == 1 ? 1 : 0) +
           (std_dns_aaaa_rdata_ok(28, 1, 300, 16, 25) == 0 ? 1 : 0) +
           (std_dns_aaaa_rdata_ok(28, 1, 300, 15, 26) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS TCP framing, EDNS, and CNAME validation assertions.
fn chk_dns_tcp_edns_cname() -> int =
  let c1 = (std_dns_tcp_frame_ok(12, 14) == 1 ? 1 : 0) +
           (std_dns_tcp_frame_ok(512, 514) == 1 ? 1 : 0) +
           (std_dns_tcp_frame_ok(11, 14) == 0 ? 1 : 0) +
           (std_dns_tcp_frame_ok(512, 513) == 0 ? 1 : 0) in
  let c2 = (std_dns_tcp_frame_ok(65536, 70000) == 0 ? 1 : 0) +
           (std_dns_cname_chain_ok(0, 8, 0) == 1 ? 1 : 0) +
           (std_dns_cname_chain_ok(7, 8, 0) == 1 ? 1 : 0) +
           (std_dns_cname_chain_ok(8, 8, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_cname_chain_ok(2, 8, 1) == 0 ? 1 : 0) +
           (std_dns_cname_chain_ok(0, 9, 0) == 0 ? 1 : 0) +
           (std_dns_edns0_opt_ok(41, 4096, 0, 0, 10) == 1 ? 1 : 0) +
           (std_dns_edns0_opt_ok(41, 511, 0, 0, 10) == 0 ? 1 : 0) in
  let c4 = (std_dns_edns0_opt_ok(41, 4096, 65536, 0, 10) == 0 ? 1 : 0) +
           (std_dns_edns0_opt_ok(1, 4096, 0, 0, 10) == 0 ? 1 : 0) +
           (std_dns_edns0_opt_ok(41, 4096, 0, 8, 17) == 0 ? 1 : 0) +
           (std_dns_tcp_fallback_needed(33280) == 1 && std_dns_tcp_fallback_needed(33152) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run advanced DNS TCP fallback, EDNS, and SAN assertions.
fn chk_dns_adv_tcp_edns_san() -> int =
  let c1 = (std_dns_tcp_fallback_pair_ok(33280, 64, 66, 33152, 1) == 1 ? 1 : 0) +
           (std_dns_tcp_fallback_pair_ok(33152, 64, 66, 33152, 1) == 0 ? 1 : 0) +
           (std_dns_tcp_fallback_pair_ok(33280, 11, 66, 33152, 1) == 0 ? 1 : 0) +
           (std_dns_tcp_fallback_pair_ok(33280, 64, 65, 33152, 1) == 0 ? 1 : 0) in
  let c2 = (std_dns_tcp_fallback_pair_ok(33280, 64, 66, 33664, 1) == 0 ? 1 : 0) +
           (std_dns_tcp_fallback_pair_ok(33280, 64, 66, 33154, 1) == 0 ? 1 : 0) +
           (std_dns_edns0_strict_ok(41, 4096, 32768, 0, 10, 1, 0) == 1 ? 1 : 0) +
           (std_dns_edns0_strict_ok(41, 4096, 0, 0, 10, 2, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_edns0_strict_ok(41, 4096, 0, 0, 10, 1, 3) == 0 ? 1 : 0) +
           (std_dns_edns0_strict_ok(41, 4096, 65536, 0, 10, 1, 0) == 0 ? 1 : 0) +
           (std_dns_edns0_do_bit(32768) == 1 && std_dns_edns0_do_bit(0) == 0 ? 1 : 0) +
           (std_dns_cname_chain_ok(7, 8, 0) == 1 && std_dns_cname_chain_ok(8, 8, 0) == 0 ? 1 : 0) in
  let c4 = (std_dns_cname_chain_ok(0, 9, 0) == 0 ? 1 : 0) +
           (std_dns_cname_chain_ok(1, 8, 1) == 0 ? 1 : 0) +
           (x509_san_host_match_ok(0, 1, 1, 1, 2) == 0 ? 1 : 0) +
           (x509_san_host_match_ok(0, 1, 1, 2, 2) == 1 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run X.509 validity window, chain, SAN, and DNS TXID assertions.
fn chk_x509_chain_san_dns_txid() -> int =
  let c1 = (x509_validity_window_ok(1700000000, 1800000000, 1700000000) == 1 ? 1 : 0) +
           (x509_validity_window_ok(1700000000, 1800000000, 1800000000) == 1 ? 1 : 0) +
           (x509_validity_window_ok(1700000000, 1800000000, 1800000001) == 0 ? 1 : 0) +
           (x509_validity_window_ok(1700000000, 1800000000, 1699999999) == 0 ? 1 : 0) in
  let c2 = (x509_pathlen_ok(1, 2, 2) == 1 ? 1 : 0) +
           (x509_pathlen_ok(1, 3, 2) == 0 ? 1 : 0) +
           (x509_pathlen_ok(0, 0, 0) == 1 ? 1 : 0) +
           (x509_san_ip_match_ok(4, 4, 4, 1) == 1 && x509_san_ip_match_ok(4, 4, 4, 0) == 0 ? 1 : 0) in
  let c3 = (x509_san_ip_match_ok(6, 16, 16, 1) == 1 && x509_san_ip_match_ok(6, 16, 16, 0) == 0 ? 1 : 0) +
           (x509_san_wildcard_strict_ok(1, 0, 0, 1, 3) == 1 ? 1 : 0) +
           (x509_san_wildcard_strict_ok(1, 1, 0, 1, 3) == 0 ? 1 : 0) +
           (x509_san_wildcard_strict_ok(1, 0, 1, 1, 3) == 0 ? 1 : 0) in
  let c4 = (x509_ascii_lower_byte(65) == 97 && x509_ascii_lower_byte(97) == 97 ? 1 : 0) +
           (std_dns_tcp_fallback_txid_pair_ok(4660, 4660, 33280, 64, 66, 33152, 1) == 1 ? 1 : 0) +
           (std_dns_tcp_fallback_txid_pair_ok(4660, 4661, 33280, 64, 66, 33152, 1) == 0 ? 1 : 0) +
           (std_dns_ptr_loop_guard(40, 65, 0, 32, 64) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run X.509 KeyUsage/EKU, NameConstraints, and DNS fuzz-boundary assertions.
fn chk_x509_ku_nc_dns_fuzz() -> int =
  let c1 = (x509_ku_eku_ok(1, 1, 1, 0) == 1 ? 1 : 0) +
           (x509_ku_eku_ok(4, 2, 0, 1) == 1 ? 1 : 0) +
           (x509_ku_eku_ok(1, 2, 1, 0) == 0 ? 1 : 0) +
           (x509_ku_eku_ok(1, 0, 1, 0) == 0 ? 1 : 0) in
  let c2 = (x509_ku_eku_ok(0, 3, 1, 1) == 0 ? 1 : 0) +
           (x509_name_constraints_ok(1, 0, 1) == 1 ? 1 : 0) +
           (x509_name_constraints_ok(1, 1, 1) == 0 ? 1 : 0) +
           (x509_name_constraints_ok(0, 0, 1) == 0 ? 1 : 0) in
  let c3 = (x509_name_constraints_ok(0, 0, 0) == 1 ? 1 : 0) +
           (std_dns_ptr_cycle2_guard(40, 20, 12, 0, 32, 64) == 1 ? 1 : 0) +
           (std_dns_ptr_cycle2_guard(40, 40, 12, 0, 32, 64) == 0 ? 1 : 0) +
           (std_dns_ptr_cycle2_guard(40, 12, 12, 1, 32, 64) == 0 ? 1 : 0) in
  let c4 = (std_dns_ptr_cycle2_guard(40, 48, 12, 0, 32, 64) == 0 ? 1 : 0) +
           (std_dns_ptr_cycle2_guard(40, 70, 12, 0, 32, 64) == 0 ? 1 : 0) +
           (std_dns_ptr_cycle2_guard(40, 20, 12, 32, 32, 64) == 0 ? 1 : 0) +
           (std_dns_label_case_eq(65, 97) == 1 && std_dns_label_case_eq(65, 66) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run X.509 OCSP revocation status and DNSSEC validation assertions.
fn chk_x509_rev_dnssec() -> int =
  let c1 = (x509_ocsp_status_ok(0, 1700000000, 1700086400, 1700043200, 1, 1) == 1 ? 1 : 0) +
           (x509_ocsp_status_ok(1, 1700000000, 1700086400, 1700043200, 1, 1) == 0 ? 1 : 0) +
           (x509_ocsp_status_ok(2, 1700000000, 1700086400, 1700043200, 1, 1) == 0 ? 1 : 0) +
           (x509_ocsp_status_ok(0, 1700000000, 1700086400, 1700086401, 1, 1) == 0 ? 1 : 0) in
  let c2 = (x509_ocsp_status_ok(0, 1700000000, 1700086400, 1700043200, 0, 1) == 0 ? 1 : 0) +
           (x509_ocsp_status_ok(0, 1700000000, 1700086400, 1700043200, 1, 0) == 0 ? 1 : 0) +
           (x509_crl_fresh_ok(1700000000, 1700086400, 1700043200, 0) == 1 ? 1 : 0) +
           (x509_crl_fresh_ok(1700050000, 1700086400, 1700043200, 0) == 0 ? 1 : 0) in
  let c3 = (x509_crl_fresh_ok(1700000000, 1700086400, 1700043200, 1) == 0 ? 1 : 0) +
           (std_dns_dnssec_flags_ok(33184, 1) == 1 ? 1 : 0) +
           (std_dns_dnssec_flags_ok(33200, 1) == 0 ? 1 : 0) +
           (std_dns_dnssec_flags_ok(33152, 1) == 0 ? 1 : 0) in
  let c4 = (std_dns_rrsig_window_ok(1700000000, 1702592000, 1701000000) == 1 ? 1 : 0) +
           (std_dns_rrsig_window_ok(1700000000, 1702592000, 1702592001) == 0 ? 1 : 0) +
           (std_dns_rr_rdlen_no_overflow(30, 16, 56) == 1 ? 1 : 0) +
           (std_dns_rr_rdlen_no_overflow(30, 17, 56) == 0 && std_dns_rr_rdlen_no_overflow(30, 65536, 100000) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run X.509 critical extension/policy and DNS RR type assertions.
fn chk_x509_pol_dns_rrtypes() -> int =
  let c1 = (x509_crit_ext_ok(1, 1) == 1 ? 1 : 0) +
           (x509_crit_ext_ok(1, 0) == 0 ? 1 : 0) +
           (x509_crit_ext_ok(0, 0) == 1 ? 1 : 0) +
           (x509_chain_rev_policy_ok(2, 4, 1, 1) == 1 ? 1 : 0) in
  let c2 = (x509_chain_rev_policy_ok(5, 4, 1, 1) == 0 ? 1 : 0) +
           (x509_chain_rev_policy_ok(2, 4, 0, 1) == 0 ? 1 : 0) +
           (x509_chain_rev_policy_ok(2, 4, 1, 0) == 0 ? 1 : 0) +
           (std_dns_caa_rdata_ok(257, 128, 5, 18) == 1 ? 1 : 0) in
  let c3 = (std_dns_caa_rdata_ok(257, 0, 5, 6) == 0 ? 1 : 0) +
           (std_dns_srv_rdata_ok(33, 10, 20, 443, 12) == 1 ? 1 : 0) +
           (std_dns_srv_rdata_ok(33, 10, 20, 70000, 12) == 0 ? 1 : 0) +
           (std_dns_svcb_rdata_ok(65, 1, 8) == 1 && std_dns_svcb_rdata_ok(64, 0, 2) == 0 ? 1 : 0) in
  let c4 = (std_dns_rrsig_alg_ok(13, 12345) == 1 ? 1 : 0) +
           (std_dns_rrsig_alg_ok(15, 65535) == 1 ? 1 : 0) +
           (std_dns_rrsig_alg_ok(5, 12345) == 0 ? 1 : 0) +
           (std_dns_tcp_frame_ok(512, 100) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run X.509 AIA/CDP URI and DNS MX/TXT/SOA/DS assertions.
fn chk_x509_aia_dns_mx_txt_soa_ds() -> int =
  let c1 = (x509_aia_cdp_uri_ok(2, 32, 0) == 1 ? 1 : 0) +
           (x509_aia_cdp_uri_ok(1, 513, 0) == 0 ? 1 : 0) +
           (x509_aia_cdp_uri_ok(2, 32, 1) == 0 ? 1 : 0) +
           (x509_aia_cdp_uri_ok(4, 32, 0) == 0 ? 1 : 0) in
  let c2 = (x509_policy_map_ok(0, 8, 0) == 1 ? 1 : 0) +
           (x509_policy_map_ok(8, 8, 0) == 0 ? 1 : 0) +
           (x509_policy_map_ok(1, 8, 1) == 0 ? 1 : 0) +
           (std_dns_mx_rdata_ok(15, 10, 12) == 1 && std_dns_mx_rdata_ok(15, 10, 2) == 0 ? 1 : 0) in
  let c3 = (std_dns_txt_chunk_ok(16, 255, 256) == 1 ? 1 : 0) +
           (std_dns_txt_chunk_ok(16, 256, 257) == 0 ? 1 : 0) +
           (std_dns_txt_chunk_ok(16, 10, 10) == 0 ? 1 : 0) +
           (std_dns_soa_timers_ok(6, 3600, 600, 86400, 300) == 1 ? 1 : 0) in
  let c4 = (std_dns_soa_timers_ok(6, 600, 3600, 86400, 300) == 0 ? 1 : 0) +
           (std_dns_ds_digest_ok(2, 32) == 1 && std_dns_ds_digest_ok(4, 48) == 1 ? 1 : 0) +
           (std_dns_ds_digest_ok(1, 20) == 0 ? 1 : 0) +
           (std_dns_ds_digest_ok(3, 32) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run X.509 SCT quorum, BasicConstraints, and DNS TLSA/NSEC3 assertions.
fn chk_x509_sct_bc_dns_tlsa_nsec3() -> int =
  let c1 = (x509_sct_quorum_ok(1700010000, 1700000000, 1700086400, 2, 2) == 1 ? 1 : 0) +
           (x509_sct_quorum_ok(1700010000, 1700000000, 1700086400, 1, 2) == 0 ? 1 : 0) +
           (x509_sct_quorum_ok(1700010000, 1700000000, 1700086400, 2, 1) == 0 ? 1 : 0) +
           (x509_sct_quorum_ok(1700090000, 1700000000, 1700086400, 3, 2) == 0 ? 1 : 0) in
  let c2 = (x509_basic_constraints_ok(0, 0, 1, 0) == 1 ? 1 : 0) +
           (x509_basic_constraints_ok(0, 1, 1, 0) == 0 ? 1 : 0) +
           (x509_basic_constraints_ok(1, 1, 0, 1) == 1 ? 1 : 0) +
           (x509_basic_constraints_ok(1, 1, 0, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_tlsa_rdata_ok(52, 3, 1, 1, 35) == 1 ? 1 : 0) +
           (std_dns_tlsa_rdata_ok(52, 2, 0, 2, 51) == 1 ? 1 : 0) +
           (std_dns_tlsa_rdata_ok(52, 4, 1, 1, 35) == 0 && std_dns_tlsa_rdata_ok(52, 3, 1, 0, 35) == 0 ? 1 : 0) +
           (std_dns_tlsa_rdata_ok(52, 3, 1, 1, 34) == 0 ? 1 : 0) in
  let c4 = (std_dns_nsec3_iter_ok(50, 1, 0, 0, 20) == 1 ? 1 : 0) +
           (std_dns_nsec3_iter_ok(50, 1, 150, 8, 20) == 1 ? 1 : 0) +
           (std_dns_nsec3_iter_ok(50, 1, 151, 8, 20) == 0 ? 1 : 0) +
           (std_dns_nsec3_iter_ok(50, 2, 0, 0, 20) == 0 && std_dns_nsec3_iter_ok(50, 1, 0, 0, 32) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run X.509 NameConstraints/EKU and DNS CAA/SVCB assertions.
fn chk_x509_nc_eku_dns_caa_svcb() -> int =
  let c1 = (x509_nc_subtree_ok(1, 0, 1) == 1 ? 1 : 0) +
           (x509_nc_subtree_ok(0, 0, 1) == 0 ? 1 : 0) +
           (x509_nc_subtree_ok(1, 1, 1) == 0 ? 1 : 0) +
           (x509_nc_subtree_ok(0, 0, 0) == 1 ? 1 : 0) in
  let c2 = (x509_eku_role_sep_ok(1, 0, 1, 0) == 1 ? 1 : 0) +
           (x509_eku_role_sep_ok(0, 1, 1, 0) == 0 ? 1 : 0) +
           (x509_eku_role_sep_ok(1, 0, 0, 1) == 0 ? 1 : 0) +
           (x509_eku_role_sep_ok(1, 1, 1, 1) == 1 && x509_eku_role_sep_ok(1, 1, 0, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_caa_policy_ok(257, 0, 1, 16) == 1 ? 1 : 0) +
           (std_dns_caa_policy_ok(257, 128, 3, 24) == 1 ? 1 : 0) +
           (std_dns_caa_policy_ok(257, 1, 1, 16) == 0 ? 1 : 0) +
           (std_dns_caa_policy_ok(257, 0, 4, 16) == 0 && std_dns_caa_policy_ok(257, 0, 1, 0) == 0 ? 1 : 0) in
  let c4 = (std_dns_svcb_param_ok(65, 0, 0, 0) == 1 ? 1 : 0) +
           (std_dns_svcb_param_ok(65, 0, 1, 4) == 0 ? 1 : 0) +
           (std_dns_svcb_param_ok(64, 1, 1, 16) == 1 ? 1 : 0) +
           (std_dns_svcb_param_ok(64, 1, 1, 1025) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS UDP wrapper/RRSIG and X.509 CRL/KU assertions.
fn chk_dns_udp_wrap_rrsig_x509_crl_ku() -> int =
  let c1 = (std_dns_udp_sock_req_ok(41, 2, 2, 0) == 1 ? 1 : 0) +
           (std_dns_udp_sock_req_ok(41, 10, 2, 17) == 1 ? 1 : 0) +
           (std_dns_udp_sock_req_ok(41, 2, 1, 0) == 0 ? 1 : 0) +
           (std_dns_udp_sock_req_ok(41, 2, 2, 6) == 0 ? 1 : 0) in
  let c2 = (std_dns_udp_io_req_ok(44, 3, 64) == 1 ? 1 : 0) +
           (std_dns_udp_io_req_ok(45, 3, 512) == 1 ? 1 : 0) +
           (std_dns_udp_io_req_ok(3, 3, 0) == 1 ? 1 : 0) +
           (std_dns_udp_io_req_ok(44, 3, 4097) == 0 && std_dns_udp_io_req_ok(44, -1, 64) == 0 ? 1 : 0) in
  let c3 = (std_dns_wire_txid_edns_ok(16962, 16962, 1, 1232) == 1 ? 1 : 0) +
           (std_dns_wire_txid_edns_ok(16962, 16963, 1, 1232) == 0 ? 1 : 0) +
           (std_dns_wire_txid_edns_ok(16962, 16962, 2, 1232) == 0 && std_dns_wire_txid_edns_ok(16962, 16962, 1, 256) == 0 ? 1 : 0) +
           (std_dns_rrsig_skew_window_ok(1700000000, 1700086400, 1700086500, 120) == 1 ? 1 : 0) in
  let c4 = (std_dns_rrsig_skew_window_ok(1700000000, 1700086400, 1700086800, 120) == 0 ? 1 : 0) +
           (x509_crl_delta_seq_ok(10, 11, 1700000000, 1700003600) == 1 && x509_crl_delta_seq_ok(10, 10, 1700000000, 1700003600) == 0 ? 1 : 0) +
           (x509_ku_tls_leaf_ok(160, 0) == 1 && x509_ku_tls_leaf_ok(160, 1) == 0 ? 1 : 0) +
           (x509_ku_tls_leaf_ok(128, 1) == 1 && x509_ku_tls_leaf_ok(32, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS pointer backref/EDNS and X.509 wildcard/AIA assertions.
fn chk_dns_ptr_edns_x509_wc_aia() -> int =
  let c1 = (std_dns_ptr_backref_ok(40, 12, 0, 8) == 1 ? 1 : 0) +
           (std_dns_ptr_backref_ok(40, 40, 0, 8) == 0 ? 1 : 0) +
           (std_dns_ptr_backref_ok(40, 48, 0, 8) == 0 ? 1 : 0) +
           (std_dns_ptr_backref_ok(40, 12, 8, 8) == 0 ? 1 : 0) in
  let c2 = (std_dns_edns0_opt_ver_ok(41, 0, 1232, 0) == 1 ? 1 : 0) +
           (std_dns_edns0_opt_ver_ok(41, 1, 1232, 0) == 0 ? 1 : 0) +
           (std_dns_edns0_opt_ver_ok(41, 0, 511, 0) == 0 && std_dns_edns0_opt_ver_ok(41, 0, 4097, 0) == 0 ? 1 : 0) +
           (std_dns_edns0_opt_ver_ok(41, 0, 1232, 256) == 0 ? 1 : 0) in
  let c3 = (x509_san_wc_depth_ok(1, 3, 0) == 1 ? 1 : 0) +
           (x509_san_wc_depth_ok(1, 2, 0) == 0 ? 1 : 0) +
           (x509_san_wc_depth_ok(1, 3, 1) == 0 ? 1 : 0) +
           (x509_san_wc_depth_ok(0, 2, 0) == 1 && x509_san_wc_depth_ok(0, 0, 0) == 0 ? 1 : 0) in
  let c4 = (x509_aia_ocsp_uri_ok(1, 32, 0) == 1 ? 1 : 0) +
           (x509_aia_ocsp_uri_ok(2, 64, 0) == 1 ? 1 : 0) +
           (x509_aia_ocsp_uri_ok(3, 32, 0) == 0 && x509_aia_ocsp_uri_ok(1, 32, 1) == 0 ? 1 : 0) +
           (x509_aia_ocsp_uri_ok(1, 7, 0) == 0 && x509_aia_ocsp_uri_ok(2, 513, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS TSIG window/algorithm and X.509 pathLen/policy assertions.
fn chk_dns_tsig_alg_x509_pathlen_pol() -> int =
  let c1 = (std_dns_tsig_time_ok(1700000000, 300, 1700000250, 32) == 1 ? 1 : 0) +
           (std_dns_tsig_time_ok(1700000000, 300, 1700000301, 32) == 0 ? 1 : 0) +
           (std_dns_tsig_time_ok(1700000000, 301, 1700000000, 32) == 0 ? 1 : 0) +
           (std_dns_tsig_time_ok(1700000000, 60, 1700000010, 48) == 1 && std_dns_tsig_time_ok(1700000000, 60, 1700000010, 20) == 0 ? 1 : 0) in
  let c2 = (std_dns_alg_policy_ok(13, 257, 3) == 1 ? 1 : 0) +
           (std_dns_alg_policy_ok(15, 256, 3) == 1 ? 1 : 0) +
           (std_dns_alg_policy_ok(5, 257, 3) == 0 && std_dns_alg_policy_ok(12, 257, 3) == 0 ? 1 : 0) +
           (std_dns_alg_policy_ok(13, 0, 3) == 0 && std_dns_alg_policy_ok(13, 257, 2) == 0 ? 1 : 0) in
  let c3 = (x509_pathlen_depth_ok(1, 2, 2) == 1 ? 1 : 0) +
           (x509_pathlen_depth_ok(1, 1, 2) == 0 ? 1 : 0) +
           (x509_pathlen_depth_ok(1, 0, 0) == 1 ? 1 : 0) +
           (x509_pathlen_depth_ok(0, 0, 5) == 1 && x509_pathlen_depth_ok(1, 2, -1) == 0 ? 1 : 0) in
  let c4 = (x509_policy_crit_ok(1, 1, 1, 1) == 1 ? 1 : 0) +
           (x509_policy_crit_ok(1, 0, 1, 0) == 0 ? 1 : 0) +
           (x509_policy_crit_ok(0, 0, 0, 1) == 0 ? 1 : 0) +
           (x509_policy_crit_ok(0, 0, 0, 0) == 1 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS DoT/DoH padding/qtype and X.509 OCSP/SKI assertions.
fn chk_dns_pad_qtype_x509_ocsp_ski() -> int =
  let c1 = (std_dns_dot_doh_pad_ok(1, 128, 128) == 1 ? 1 : 0) +
           (std_dns_dot_doh_pad_ok(2, 936, 468) == 1 ? 1 : 0) +
           (std_dns_dot_doh_pad_ok(1, 130, 128) == 0 ? 1 : 0) +
           (std_dns_dot_doh_pad_ok(3, 128, 128) == 0 && std_dns_dot_doh_pad_ok(1, 64, 64) == 0 ? 1 : 0) in
  let c2 = (std_dns_qtype_policy_ok(1, 0) == 1 && std_dns_qtype_policy_ok(28, 0) == 1 ? 1 : 0) +
           (std_dns_qtype_policy_ok(255, 0) == 0 ? 1 : 0) +
           (std_dns_qtype_policy_ok(252, 0) == 0 && std_dns_qtype_policy_ok(251, 0) == 0 ? 1 : 0) +
           (std_dns_qtype_policy_ok(1, 1) == 0 ? 1 : 0) in
  let c3 = (x509_ocsp_window_ok(1700000000, 1700086400, 1700043200, 604800) == 1 ? 1 : 0) +
           (x509_ocsp_window_ok(1700000000, 1700086400, 1700086401, 604800) == 0 ? 1 : 0) +
           (x509_ocsp_window_ok(1700000000, 1700086400, 1699999999, 604800) == 0 ? 1 : 0) +
           (x509_ocsp_window_ok(1700000000, 1700700000, 1700043200, 604800) == 0 ? 1 : 0) in
  let c4 = (x509_ski_aki_match_ok(1, 1, 1, 0) == 1 ? 1 : 0) +
           (x509_ski_aki_match_ok(1, 1, 0, 0) == 0 ? 1 : 0) +
           (x509_ski_aki_match_ok(1, 0, 0, 0) == 0 ? 1 : 0) +
           (x509_ski_aki_match_ok(1, 0, 0, 1) == 1 && x509_ski_aki_match_ok(1, 1, 0, 1) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS EDNS0 DO/version/ALPN and X.509 CRL/NameConstraints assertions.
fn chk_dns_edns_alpn_x509_crl_ncd() -> int =
  let c1 = (std_dns_edns0_do_ver_ok(1232, 32768, 0) == 1 ? 1 : 0) +
           (std_dns_edns0_do_ver_ok(1232, 0, 0) == 1 ? 1 : 0) +
           (std_dns_edns0_do_ver_ok(1232, 32769, 0) == 0 ? 1 : 0) +
           (std_dns_edns0_do_ver_ok(511, 0, 0) == 0 && std_dns_edns0_do_ver_ok(1232, 0, 1) == 0 ? 1 : 0) in
  let c2 = (std_dns_svcb_alpn_ok(65, 1, 2, 6) == 1 ? 1 : 0) +
           (std_dns_svcb_alpn_ok(64, 0, 1, 3) == 0 ? 1 : 0) +
           (std_dns_svcb_alpn_ok(65, 1, 9, 18) == 0 ? 1 : 0) +
           (std_dns_svcb_alpn_ok(65, 1, 1, 256) == 0 ? 1 : 0) in
  let c3 = (x509_crl_revoked_order_ok(1700000000, 1700086400, 100, 101) == 1 ? 1 : 0) +
           (x509_crl_revoked_order_ok(1700000000, 1700086400, 100, 100) == 0 ? 1 : 0) +
           (x509_crl_revoked_order_ok(1700086400, 1700000000, 100, 101) == 0 ? 1 : 0) +
           (x509_crl_revoked_order_ok(1700000000, 1700086400, -1, 1) == 0 ? 1 : 0) in
  let c4 = (x509_nc_depth_ok(2, 3, 8, 3) == 1 ? 1 : 0) +
           (x509_nc_depth_ok(4, 3, 8, 3) == 0 ? 1 : 0) +
           (x509_nc_depth_ok(2, 9, 8, 3) == 0 ? 1 : 0) +
           (x509_nc_depth_ok(2, 0, 17, 3) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS CAA critical/issue, TLSA, and X.509 EKU/BC assertions.
fn chk_dns_caa_tlsa_x509_eku_bc() -> int =
  let c1 = (std_dns_caa_crit_issue_ok(0, 1, 0, 1) == 1 ? 1 : 0) +
           (std_dns_caa_crit_issue_ok(128, 1, 0, 0) == 0 ? 1 : 0) +
           (std_dns_caa_crit_issue_ok(0, 2, 1, 1) == 1 ? 1 : 0) +
           (std_dns_caa_crit_issue_ok(0, 1, 1, 1) == 0 && std_dns_caa_crit_issue_ok(1, 1, 0, 1) == 0 ? 1 : 0) in
  let c2 = (std_dns_tlsa_dane_matrix_ok(3, 1, 1, 32) == 1 ? 1 : 0) +
           (std_dns_tlsa_dane_matrix_ok(0, 0, 2, 48) == 1 ? 1 : 0) +
           (std_dns_tlsa_dane_matrix_ok(3, 1, 1, 48) == 0 ? 1 : 0) +
           (std_dns_tlsa_dane_matrix_ok(4, 1, 1, 32) == 0 && std_dns_tlsa_dane_matrix_ok(3, 2, 1, 32) == 0 ? 1 : 0) in
  let c3 = (x509_eku_purpose_ok(1, 1) == 1 ? 1 : 0) +
           (x509_eku_purpose_ok(3, 2) == 1 ? 1 : 0) +
           (x509_eku_purpose_ok(4, 4) == 1 && x509_eku_purpose_ok(1, 4) == 0 ? 1 : 0) +
           (x509_eku_purpose_ok(7, 3) == 0 ? 1 : 0) in
  let c4 = (x509_bc_ca_pathlen_ok(0, 0, 0) == 1 ? 1 : 0) +
           (x509_bc_ca_pathlen_ok(0, 1, 0) == 0 ? 1 : 0) +
           (x509_bc_ca_pathlen_ok(1, 1, 2) == 1 ? 1 : 0) +
           (x509_bc_ca_pathlen_ok(1, 1, 17) == 0 && x509_bc_ca_pathlen_ok(1, 1, -1) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS DS/DNSKEY pairing, SVCB, and X.509 NC/signature assertions.
fn chk_dns_dsdk_svcb_x509_nc_sign() -> int =
  let c1 = (std_dns_ds_dnskey_pair_ok(13, 13, 2, 257) == 1 ? 1 : 0) +
           (std_dns_ds_dnskey_pair_ok(13, 14, 2, 257) == 0 ? 1 : 0) +
           (std_dns_ds_dnskey_pair_ok(13, 13, 1, 257) == 0 ? 1 : 0) +
           (std_dns_ds_dnskey_pair_ok(5, 5, 2, 257) == 0 && std_dns_ds_dnskey_pair_ok(13, 13, 4, 0) == 0 ? 1 : 0) in
  let c2 = (std_dns_svcb_prio_alpn_ok(0, 0, 0, 0) == 1 ? 1 : 0) +
           (std_dns_svcb_prio_alpn_ok(0, 2, 0, 0) == 0 ? 1 : 0) +
           (std_dns_svcb_prio_alpn_ok(1, 6, 1, 1) == 1 ? 1 : 0) +
           (std_dns_svcb_prio_alpn_ok(0, 0, 1, 0) == 0 && std_dns_svcb_prio_alpn_ok(1, 256, 0, 0) == 0 ? 1 : 0) in
  let c3 = (x509_nc_perm_excl_match_ok(2, 0, 3, 0) == 1 ? 1 : 0) +
           (x509_nc_perm_excl_match_ok(2, 2, 3, 1) == 0 ? 1 : 0) +
           (x509_nc_perm_excl_match_ok(4, 0, 3, 0) == 0 ? 1 : 0) +
           (x509_nc_perm_excl_match_ok(0, 0, 1, 0) == 1 ? 1 : 0) in
  let c4 = (x509_ku_bc_sign_ok(0, 128) == 1 ? 1 : 0) +
           (x509_ku_bc_sign_ok(0, 4) == 0 ? 1 : 0) +
           (x509_ku_bc_sign_ok(1, 6) == 1 ? 1 : 0) +
           (x509_ku_bc_sign_ok(1, 4) == 0 && x509_ku_bc_sign_ok(1, 2) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run X.509 OCSP freshness/SCT and DNS NAPTR/EDNS assertions.
fn chk_dns_ocsp_sct_naptr_edns() -> int =
  let c1 = (x509_ocsp_status_fresh_ok(0, 1000, 2000, 1500) == 1 ? 1 : 0) +
           (x509_ocsp_status_fresh_ok(1, 1000, 2000, 1500) == 0 ? 1 : 0) +
           (x509_ocsp_status_fresh_ok(0, 2000, 2000, 2000) == 0 ? 1 : 0) +
           (x509_ocsp_status_fresh_ok(0, 1000, 2000, 2001) == 0 && x509_ocsp_status_fresh_ok(2, 1000, 2000, 1500) == 0 ? 1 : 0) in
  let c2 = (x509_ct_sct_v1_bounds_ok(0, 32, 1700000000000, 1700000005000) == 1 ? 1 : 0) +
           (x509_ct_sct_v1_bounds_ok(1, 32, 1700000000000, 1700000005000) == 0 ? 1 : 0) +
           (x509_ct_sct_v1_bounds_ok(0, 31, 1700000000000, 1700000005000) == 0 ? 1 : 0) +
           (x509_ct_sct_v1_bounds_ok(0, 32, 1700000006000, 1700000005000) == 0 && x509_ct_sct_v1_bounds_ok(0, 32, 0, 100) == 0 ? 1 : 0) in
  let c3 = (std_dns_naptr_srv_bounds_ok(33, 10, 5, 443) == 1 ? 1 : 0) +
           (std_dns_naptr_srv_bounds_ok(33, 10, 5, 0) == 0 ? 1 : 0) +
           (std_dns_naptr_srv_bounds_ok(35, 100, 10, 0) == 1 ? 1 : 0) +
           (std_dns_naptr_srv_bounds_ok(35, 100, 10, 443) == 0 && std_dns_naptr_srv_bounds_ok(33, 65536, 5, 443) == 0 ? 1 : 0) in
  let c4 = (std_dns_edns0_udp_size_ok(41, 1232, 0, 0) == 1 ? 1 : 0) +
           (std_dns_edns0_udp_size_ok(41, 512, 0, 0) == 1 && std_dns_edns0_udp_size_ok(41, 4096, 0, 0) == 1 ? 1 : 0) +
           (std_dns_edns0_udp_size_ok(41, 511, 0, 0) == 0 && std_dns_edns0_udp_size_ok(41, 4097, 0, 0) == 0 ? 1 : 0) +
           (std_dns_edns0_udp_size_ok(41, 1232, 1, 0) == 0 && std_dns_edns0_udp_size_ok(41, 1232, 0, 1) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS RRSIG/NSEC3 and X.509 SKI/AKI/CDP assertions.
fn chk_dns_rrsig_nsec3_x509_ski_cdp() -> int =
  let c1 = (x509_ski_aki_len_match_ok(20, 20, 1) == 1 ? 1 : 0) +
           (x509_ski_aki_len_match_ok(32, 32, 1) == 1 ? 1 : 0) +
           (x509_ski_aki_len_match_ok(20, 32, 1) == 0 && x509_ski_aki_len_match_ok(20, 20, 0) == 0 ? 1 : 0) +
           (x509_ski_aki_len_match_ok(16, 16, 1) == 0 ? 1 : 0) in
  let c2 = (x509_cdp_aia_uri_bounds_ok(48, 40, 1, 0) == 1 ? 1 : 0) +
           (x509_cdp_aia_uri_bounds_ok(48, 40, 1, 1) == 0 ? 1 : 0) +
           (x509_cdp_aia_uri_bounds_ok(0, 40, 1, 0) == 0 && x509_cdp_aia_uri_bounds_ok(48, 1025, 1, 0) == 0 ? 1 : 0) +
           (x509_cdp_aia_uri_bounds_ok(48, 40, 0, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_rrsig_window_labels_ok(1000, 2000, 1500, 3) == 1 ? 1 : 0) +
           (std_dns_rrsig_window_labels_ok(2000, 2000, 2000, 3) == 0 ? 1 : 0) +
           (std_dns_rrsig_window_labels_ok(1000, 2000, 2001, 3) == 0 && std_dns_rrsig_window_labels_ok(1000, 2000, 999, 3) == 0 ? 1 : 0) +
           (std_dns_rrsig_window_labels_ok(1000, 2000, 1500, 0) == 0 && std_dns_rrsig_window_labels_ok(1000, 2000, 1500, 128) == 0 ? 1 : 0) in
  let c4 = (std_dns_nsec3_iter_cap9276_ok(1, 0, 0, 0) == 1 ? 1 : 0) +
           (std_dns_nsec3_iter_cap9276_ok(1, 100, 8, 1) == 1 ? 1 : 0) +
           (std_dns_nsec3_iter_cap9276_ok(1, 101, 0, 0) == 0 && std_dns_nsec3_iter_cap9276_ok(2, 0, 0, 0) == 0 ? 1 : 0) +
           (std_dns_nsec3_iter_cap9276_ok(1, 0, 256, 0) == 0 && std_dns_nsec3_iter_cap9276_ok(1, 0, 0, 2) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS pointer/OPT and X.509 SAN wildcard/policy assertions.
fn chk_dns_ptr_opt_x509_san_pol() -> int =
  let c1 = (x509_san_dns_ip_wc_ok(1, 3, 0, 0) == 1 ? 1 : 0) +
           (x509_san_dns_ip_wc_ok(2, 3, 1, 0) == 1 && x509_san_dns_ip_wc_ok(2, 2, 1, 0) == 0 ? 1 : 0) +
           (x509_san_dns_ip_wc_ok(3, 0, 0, 4) == 1 && x509_san_dns_ip_wc_ok(3, 0, 0, 16) == 1 ? 1 : 0) +
           (x509_san_dns_ip_wc_ok(3, 0, 0, 8) == 0 && x509_san_dns_ip_wc_ok(2, 3, 2, 0) == 0 ? 1 : 0) in
  let c2 = (x509_pol_constraints_depth_ok(0, 0, 3, 8) == 1 ? 1 : 0) +
           (x509_pol_constraints_depth_ok(16, 16, 16, 64) == 1 ? 1 : 0) +
           (x509_pol_constraints_depth_ok(17, 0, 3, 8) == 0 && x509_pol_constraints_depth_ok(0, -1, 3, 8) == 0 ? 1 : 0) +
           (x509_pol_constraints_depth_ok(0, 0, 0, 8) == 0 && x509_pol_constraints_depth_ok(0, 0, 3, 65) == 0 ? 1 : 0) in
  let c3 = (std_dns_qname_ptr_loop_ok(255, 63, 4, 8) == 1 ? 1 : 0) +
           (std_dns_qname_ptr_loop_ok(256, 10, 1, 8) == 0 && std_dns_qname_ptr_loop_ok(20, 64, 1, 8) == 0 ? 1 : 0) +
           (std_dns_qname_ptr_loop_ok(20, 10, 9, 8) == 0 ? 1 : 0) +
           (std_dns_qname_ptr_loop_ok(20, 10, 0, 9) == 0 && std_dns_qname_ptr_loop_ok(0, 10, 0, 4) == 0 ? 1 : 0) in
  let c4 = (std_dns_opt_root_owner_ok(41, 0, 12, 1232) == 1 ? 1 : 0) +
           (std_dns_opt_root_owner_ok(41, 1, 12, 1232) == 0 ? 1 : 0) +
           (std_dns_opt_root_owner_ok(41, 0, 1233, 1232) == 0 && std_dns_opt_root_owner_ok(16, 0, 12, 1232) == 0 ? 1 : 0) +
           (std_dns_opt_root_owner_ok(41, 0, 0, 4096) == 1 && std_dns_opt_root_owner_ok(41, 0, 0, 4097) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS CNAME/SOA and X.509 v3 serial/validity assertions.
fn chk_dns_cname_soa_x509_ver_val() -> int =
  let c1 = (x509_v3_serial_pos_ok(2, 16, 0) == 1 ? 1 : 0) +
           (x509_v3_serial_pos_ok(1, 16, 0) == 0 && x509_v3_serial_pos_ok(0, 16, 0) == 0 ? 1 : 0) +
           (x509_v3_serial_pos_ok(2, 0, 0) == 0 && x509_v3_serial_pos_ok(2, 21, 0) == 0 ? 1 : 0) +
           (x509_v3_serial_pos_ok(2, 16, 1) == 0 && x509_v3_serial_pos_ok(2, 20, 0) == 1 ? 1 : 0) in
  let c2 = (x509_validity_strict_ok(1000, 2000, 1500) == 1 ? 1 : 0) +
           (x509_validity_strict_ok(1000, 2000, 1000) == 1 && x509_validity_strict_ok(1000, 2000, 2000) == 1 ? 1 : 0) +
           (x509_validity_strict_ok(2000, 2000, 2000) == 0 && x509_validity_strict_ok(2000, 1000, 1500) == 0 ? 1 : 0) +
           (x509_validity_strict_ok(1000, 2000, 999) == 0 && x509_validity_strict_ok(1000, 2000, 2001) == 0 ? 1 : 0) in
  let c3 = (std_dns_cname_depth_ok(3, 8, 0) == 1 ? 1 : 0) +
           (std_dns_cname_depth_ok(8, 8, 0) == 1 && std_dns_cname_depth_ok(9, 8, 0) == 0 ? 1 : 0) +
           (std_dns_cname_depth_ok(1, 8, 1) == 0 ? 1 : 0) +
           (std_dns_cname_depth_ok(0, 9, 0) == 0 && std_dns_cname_depth_ok(-1, 8, 0) == 0 ? 1 : 0) in
  let c4 = (std_dns_soa_ncache_ttl_ok(300, 600, 3600) == 1 ? 1 : 0) +
           (std_dns_soa_ncache_ttl_ok(7200, 1800, 3600) == 1 ? 1 : 0) +
           (std_dns_soa_ncache_ttl_ok(7200, 7200, 3600) == 0 ? 1 : 0) +
           (std_dns_soa_ncache_ttl_ok(-1, 300, 3600) == 0 && std_dns_soa_ncache_ttl_ok(300, 300, 86401) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS SRV/CAA and X.509 BasicConstraints/EKU assertions.
fn chk_dns_srv_caa_x509_bc_eku() -> int =
  let c1 = (x509_bc_pathlen_depth_ok(0, 0, 0, 0) == 1 ? 1 : 0) +
           (x509_bc_pathlen_depth_ok(0, 1, 0, 0) == 0 && x509_bc_pathlen_depth_ok(0, 0, 0, 1) == 0 ? 1 : 0) +
           (x509_bc_pathlen_depth_ok(1, 1, 2, 2) == 1 && x509_bc_pathlen_depth_ok(1, 1, 2, 3) == 0 ? 1 : 0) +
           (x509_bc_pathlen_depth_ok(1, 0, 0, 4) == 1 && x509_bc_pathlen_depth_ok(1, 1, 17, 1) == 0 ? 1 : 0) in
  let c2 = (x509_ku_eku_server_auth_ok(128, 1, 0) == 1 ? 1 : 0) +
           (x509_ku_eku_server_auth_ok(32, 1, 1) == 1 && x509_ku_eku_server_auth_ok(32, 1, 0) == 0 ? 1 : 0) +
           (x509_ku_eku_server_auth_ok(128, 2, 0) == 0 ? 1 : 0) +
           (x509_ku_eku_server_auth_ok(0, 1, 1) == 0 ? 1 : 0) in
  let c3 = (std_dns_srv_weight_port_ok(10, 20, 443, 16) == 1 ? 1 : 0) +
           (std_dns_srv_weight_port_ok(10, 65536, 443, 16) == 0 && std_dns_srv_weight_port_ok(-1, 20, 443, 16) == 0 ? 1 : 0) +
           (std_dns_srv_weight_port_ok(10, 20, 0, 16) == 0 && std_dns_srv_weight_port_ok(10, 20, 65536, 16) == 0 ? 1 : 0) +
           (std_dns_srv_weight_port_ok(10, 20, 443, 0) == 0 && std_dns_srv_weight_port_ok(10, 20, 443, 256) == 0 ? 1 : 0) in
  let c4 = (std_dns_caa_flag_tag_ok(0, 5, 16, 0) == 1 ? 1 : 0) +
           (std_dns_caa_flag_tag_ok(128, 5, 16, 1) == 1 && std_dns_caa_flag_tag_ok(128, 5, 16, 0) == 0 ? 1 : 0) +
           (std_dns_caa_flag_tag_ok(1, 5, 16, 1) == 0 && std_dns_caa_flag_tag_ok(0, 0, 16, 0) == 0 ? 1 : 0) +
           (std_dns_caa_flag_tag_ok(0, 16, 16, 0) == 0 && std_dns_caa_flag_tag_ok(0, 5, 256, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS TLSA/DNAME and X.509 NameConstraints/OCSP assertions.
fn chk_dns_tlsa_dname_x509_nc_ocsp() -> int =
  let c1 = (x509_nc_subtree_bounds_ok(2, 1, 0, 0) == 1 ? 1 : 0) +
           (x509_nc_subtree_bounds_ok(32, 32, 0, 0) == 1 ? 1 : 0) +
           (x509_nc_subtree_bounds_ok(33, 0, 0, 0) == 0 && x509_nc_subtree_bounds_ok(0, 33, 0, 0) == 0 ? 1 : 0) +
           (x509_nc_subtree_bounds_ok(1, 1, 1, 0) == 0 && x509_nc_subtree_bounds_ok(1, 1, 0, 1) == 0 ? 1 : 0) in
  let c2 = (x509_ocsp_staple_resp_ok(1, 1, 2, 20) == 1 ? 1 : 0) +
           (x509_ocsp_staple_resp_ok(1, 0, 2, 20) == 0 ? 1 : 0) +
           (x509_ocsp_staple_resp_ok(0, 0, 1, 64) == 1 && x509_ocsp_staple_resp_ok(0, 0, 1, 257) == 0 ? 1 : 0) +
           (x509_ocsp_staple_resp_ok(0, 0, 2, 32) == 1 && x509_ocsp_staple_resp_ok(0, 0, 2, 16) == 0 ? 1 : 0) in
  let c3 = (std_dns_tlsa_dane_bounds_ok(3, 1, 1, 32) == 1 ? 1 : 0) +
           (std_dns_tlsa_dane_bounds_ok(2, 0, 2, 48) == 1 && std_dns_tlsa_dane_bounds_ok(1, 1, 0, 64) == 1 ? 1 : 0) +
           (std_dns_tlsa_dane_bounds_ok(4, 1, 1, 32) == 0 && std_dns_tlsa_dane_bounds_ok(3, 2, 1, 32) == 0 ? 1 : 0) +
           (std_dns_tlsa_dane_bounds_ok(3, 1, 1, 48) == 0 && std_dns_tlsa_dane_bounds_ok(3, 1, 3, 32) == 0 ? 1 : 0) in
  let c4 = (std_dns_dname_synth_ok(24, 32, 2, 0) == 1 ? 1 : 0) +
           (std_dns_dname_synth_ok(255, 255, 8, 0) == 1 ? 1 : 0) +
           (std_dns_dname_synth_ok(24, 32, 9, 0) == 0 && std_dns_dname_synth_ok(24, 32, 1, 1) == 0 ? 1 : 0) +
           (std_dns_dname_synth_ok(256, 32, 0, 0) == 0 && std_dns_dname_synth_ok(24, 0, 0, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS CAA/NAPTR and X.509 policies/inhibit/AIA assertions.
fn chk_dns_caa_naptr_x509_pol_aia() -> int =
  let c1 = (x509_cert_policies_inhibit_ok(2, 0, 10, 0) == 1 ? 1 : 0) +
           (x509_cert_policies_inhibit_ok(32, 16, 64, 1) == 1 ? 1 : 0) +
           (x509_cert_policies_inhibit_ok(0, 0, 10, 0) == 0 && x509_cert_policies_inhibit_ok(33, 0, 10, 0) == 0 ? 1 : 0) +
           (x509_cert_policies_inhibit_ok(1, 17, 10, 0) == 0 && x509_cert_policies_inhibit_ok(1, 0, 2, 0) == 0 ? 1 : 0) in
  let c2 = (x509_aia_ocsp_caiss_ok(32, 0, 1, 1) == 1 ? 1 : 0) +
           (x509_aia_ocsp_caiss_ok(0, 48, 1, 1) == 1 && x509_aia_ocsp_caiss_ok(512, 512, 1, 1) == 1 ? 1 : 0) +
           (x509_aia_ocsp_caiss_ok(0, 0, 1, 1) == 0 && x509_aia_ocsp_caiss_ok(32, 0, 0, 1) == 0 ? 1 : 0) +
           (x509_aia_ocsp_caiss_ok(513, 0, 1, 1) == 0 && x509_aia_ocsp_caiss_ok(32, 0, 1, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_caa_ftv_bounds_ok(0, 1, 16, 0) == 1 ? 1 : 0) +
           (std_dns_caa_ftv_bounds_ok(128, 2, 16, 1) == 1 && std_dns_caa_ftv_bounds_ok(128, 2, 16, 0) == 0 ? 1 : 0) +
           (std_dns_caa_ftv_bounds_ok(64, 1, 16, 1) == 0 && std_dns_caa_ftv_bounds_ok(0, 4, 16, 0) == 0 ? 1 : 0) +
           (std_dns_caa_ftv_bounds_ok(0, 3, 0, 0) == 1 && std_dns_caa_ftv_bounds_ok(0, 3, 256, 0) == 0 ? 1 : 0) in
  let c4 = (std_dns_naptr_opf_bounds_ok(100, 10, 1, 1) == 1 ? 1 : 0) +
           (std_dns_naptr_opf_bounds_ok(0, 65535, 0, 1) == 1 && std_dns_naptr_opf_bounds_ok(65535, 0, 4, 1) == 1 ? 1 : 0) +
           (std_dns_naptr_opf_bounds_ok(-1, 10, 1, 1) == 0 && std_dns_naptr_opf_bounds_ok(100, 65536, 1, 1) == 0 ? 1 : 0) +
           (std_dns_naptr_opf_bounds_ok(100, 10, 5, 1) == 0 && std_dns_naptr_opf_bounds_ok(100, 10, 1, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS SVCB/DS and X.509 CRLDP/EKU assertions.
fn chk_dns_svcb_ds_x509_crldp_eku() -> int =
  let c1 = (x509_crldp_uri_reasons_ok(64, 0, 1, 0) == 1 ? 1 : 0) +
           (x509_crldp_uri_reasons_ok(1024, 255, 1, 0) == 1 ? 1 : 0) +
           (x509_crldp_uri_reasons_ok(0, 0, 1, 0) == 0 && x509_crldp_uri_reasons_ok(1025, 0, 1, 0) == 0 ? 1 : 0) +
           (x509_crldp_uri_reasons_ok(64, 256, 1, 0) == 0 && x509_crldp_uri_reasons_ok(64, 0, 1, 1) == 0 ? 1 : 0) in
  let c2 = (x509_eku_crit_sc_auth_ok(1, 0, 0, 1) == 1 ? 1 : 0) +
           (x509_eku_crit_sc_auth_ok(3, 1, 0, 1) == 1 ? 1 : 0) +
           (x509_eku_crit_sc_auth_ok(2, 0, 0, 1) == 0 && x509_eku_crit_sc_auth_ok(1, 0, 1, 1) == 0 ? 1 : 0) +
           (x509_eku_crit_sc_auth_ok(2, 0, 0, 0) == 1 && x509_eku_crit_sc_auth_ok(4, 0, 0, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_svcb_https_bounds_ok(65, 0, 16, 0) == 1 ? 1 : 0) +
           (std_dns_svcb_https_bounds_ok(64, 1, 0, 8) == 1 ? 1 : 0) +
           (std_dns_svcb_https_bounds_ok(65, 0, 16, 2) == 0 && std_dns_svcb_https_bounds_ok(1, 1, 0, 0) == 0 ? 1 : 0) +
           (std_dns_svcb_https_bounds_ok(65, 65536, 0, 0) == 0 && std_dns_svcb_https_bounds_ok(65, 1, 256, 0) == 0 ? 1 : 0) in
  let c4 = (std_dns_ds_digest_len_ok(13, 2, 32, 12345) == 1 ? 1 : 0) +
           (std_dns_ds_digest_len_ok(14, 4, 48, 65535) == 1 ? 1 : 0) +
           (std_dns_ds_digest_len_ok(13, 2, 48, 12345) == 0 && std_dns_ds_digest_len_ok(5, 2, 32, 12345) == 0 ? 1 : 0) +
           (std_dns_ds_digest_len_ok(13, 1, 20, 12345) == 0 && std_dns_ds_digest_len_ok(13, 2, 32, 65536) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS DNSKEY/RRSIG and X.509 CA depth/KeyUsage assertions.
fn chk_dns_dnskey_rrsig_x509_bc_ku() -> int =
  let c1 = (x509_bc_ca_depth_enforce_ok(0, 0, 0, 0) == 1 ? 1 : 0) +
           (x509_bc_ca_depth_enforce_ok(0, 1, 0, 0) == 0 && x509_bc_ca_depth_enforce_ok(0, 0, 0, 1) == 0 ? 1 : 0) +
           (x509_bc_ca_depth_enforce_ok(1, 1, 3, 2) == 1 && x509_bc_ca_depth_enforce_ok(1, 1, 3, 4) == 0 ? 1 : 0) +
           (x509_bc_ca_depth_enforce_ok(1, 0, 0, 5) == 1 && x509_bc_ca_depth_enforce_ok(1, 1, 17, 1) == 0 ? 1 : 0) in
  let c2 = (x509_ku_sign_leaf_ok(0, 128, 0) == 1 ? 1 : 0) +
           (x509_ku_sign_leaf_ok(0, 4, 0) == 0 ? 1 : 0) +
           (x509_ku_sign_leaf_ok(1, 6, 1) == 1 && x509_ku_sign_leaf_ok(1, 4, 1) == 0 ? 1 : 0) +
           (x509_ku_sign_leaf_ok(1, 4, 0) == 1 && x509_ku_sign_leaf_ok(1, 2, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_dnskey_fpa_bounds_ok(257, 3, 13, 64) == 1 ? 1 : 0) +
           (std_dns_dnskey_fpa_bounds_ok(256, 3, 8, 256) == 1 ? 1 : 0) +
           (std_dns_dnskey_fpa_bounds_ok(257, 2, 13, 64) == 0 && std_dns_dnskey_fpa_bounds_ok(0, 3, 13, 64) == 0 ? 1 : 0) +
           (std_dns_dnskey_fpa_bounds_ok(257, 3, 5, 64) == 0 && std_dns_dnskey_fpa_bounds_ok(257, 3, 13, 31) == 0 ? 1 : 0) in
  let c4 = (std_dns_rrsig_4035_window_ok(100, 500, 300, 3) == 1 ? 1 : 0) +
           (std_dns_rrsig_4035_window_ok(100, 500, 100, 1) == 1 && std_dns_rrsig_4035_window_ok(100, 500, 500, 127) == 1 ? 1 : 0) +
           (std_dns_rrsig_4035_window_ok(500, 500, 500, 3) == 0 && std_dns_rrsig_4035_window_ok(100, 500, 501, 3) == 0 ? 1 : 0) +
           (std_dns_rrsig_4035_window_ok(100, 500, 300, 0) == 0 && std_dns_rrsig_4035_window_ok(100, 500, 300, 128) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS NSEC3/PTR and X.509 RFC 6125 SAN wildcard/SKI assertions.
fn chk_dns_nsec3_ptr_x509_san_ski() -> int =
  let c1 = (x509_san_6125_wc_label_ok(0, 2, 0, 0) == 1 ? 1 : 0) +
           (x509_san_6125_wc_label_ok(1, 3, 1, 0) == 1 && x509_san_6125_wc_label_ok(1, 2, 1, 0) == 0 ? 1 : 0) +
           (x509_san_6125_wc_label_ok(1, 3, 0, 0) == 0 && x509_san_6125_wc_label_ok(0, 128, 0, 0) == 0 ? 1 : 0) +
           (x509_san_6125_wc_label_ok(0, 0, 0, 4) == 1 && x509_san_6125_wc_label_ok(0, 0, 0, 6) == 1 ? 1 : 0) in
  let c2 = (x509_ski_aki_5280_keyid_ok(20, 20, 1, 0) == 1 ? 1 : 0) +
           (x509_ski_aki_5280_keyid_ok(32, 0, 0, 1) == 1 ? 1 : 0) +
           (x509_ski_aki_5280_keyid_ok(20, 0, 0, 0) == 0 && x509_ski_aki_5280_keyid_ok(20, 20, 0, 0) == 0 ? 1 : 0) +
           (x509_ski_aki_5280_keyid_ok(16, 16, 1, 0) == 0 && x509_ski_aki_5280_keyid_ok(20, 32, 1, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_nsec3_5155_bounds_ok(1, 0, 0, 0) == 1 ? 1 : 0) +
           (std_dns_nsec3_5155_bounds_ok(1, 1, 150, 255) == 1 ? 1 : 0) +
           (std_dns_nsec3_5155_bounds_ok(2, 0, 0, 0) == 0 && std_dns_nsec3_5155_bounds_ok(1, 2, 0, 0) == 0 ? 1 : 0) +
           (std_dns_nsec3_5155_bounds_ok(1, 0, 151, 0) == 0 && std_dns_nsec3_5155_bounds_ok(1, 0, 0, 256) == 0 ? 1 : 0) in
  let c4 = (std_dns_ptr_arpa_depth_ok(4, 6, 18) == 1 ? 1 : 0) +
           (std_dns_ptr_arpa_depth_ok(6, 34, 24) == 1 ? 1 : 0) +
           (std_dns_ptr_arpa_depth_ok(4, 5, 18) == 0 && std_dns_ptr_arpa_depth_ok(6, 33, 24) == 0 ? 1 : 0) +
           (std_dns_ptr_arpa_depth_ok(4, 6, 0) == 0 && std_dns_ptr_arpa_depth_ok(4, 6, 256) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS TXT/MX and X.509 lifetime/serial assertions.
fn chk_dns_txt_mx_x509_val_ser() -> int =
  let c1 = (x509_validity_lifetime_ok(1000, 2000, 1500, 3600) == 1 ? 1 : 0) +
           (x509_validity_lifetime_ok(1000, 5000, 1500, 3600) == 0 ? 1 : 0) +
           (x509_validity_lifetime_ok(2000, 2000, 2000, 3600) == 0 && x509_validity_lifetime_ok(1000, 2000, 999, 3600) == 0 ? 1 : 0) +
           (x509_validity_lifetime_ok(1000, 2000, 2001, 3600) == 0 && x509_validity_lifetime_ok(1000, 2000, 1500, 0) == 0 ? 1 : 0) in
  let c2 = (x509_serial_octets_5280_ok(1, 0, 0) == 1 ? 1 : 0) +
           (x509_serial_octets_5280_ok(20, 0, 0) == 1 ? 1 : 0) +
           (x509_serial_octets_5280_ok(0, 0, 0) == 0 && x509_serial_octets_5280_ok(21, 0, 0) == 0 ? 1 : 0) +
           (x509_serial_octets_5280_ok(8, 1, 0) == 0 && x509_serial_octets_5280_ok(8, 0, 1) == 0 ? 1 : 0) in
  let c3 = (std_dns_txt_chunk_1035_ok(1, 255, 255) == 1 ? 1 : 0) +
           (std_dns_txt_chunk_1035_ok(3, 128, 300) == 1 ? 1 : 0) +
           (std_dns_txt_chunk_1035_ok(1, 256, 256) == 0 && std_dns_txt_chunk_1035_ok(0, 10, 10) == 0 ? 1 : 0) +
           (std_dns_txt_chunk_1035_ok(256, 10, 100) == 0 && std_dns_txt_chunk_1035_ok(2, 10, 65536) == 0 ? 1 : 0) in
  let c4 = (std_dns_mx_rfc7505_ok(0, 0, 1) == 1 ? 1 : 0) +
           (std_dns_mx_rfc7505_ok(10, 16, 0) == 1 ? 1 : 0) +
           (std_dns_mx_rfc7505_ok(10, 0, 1) == 0 && std_dns_mx_rfc7505_ok(0, 5, 1) == 0 ? 1 : 0) +
           (std_dns_mx_rfc7505_ok(65536, 16, 0) == 0 && std_dns_mx_rfc7505_ok(10, 256, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS CAA/SRV and X.509 NC permitted/excluded depth assertions.
fn chk_dns_caa_srv_x509_nc_eku() -> int =
  let c1 = (x509_nc_perm_excl_depth_ok(2, 0, 3, 8) == 1 ? 1 : 0) +
           (x509_nc_perm_excl_depth_ok(2, 4, 3, 8) == 1 && x509_nc_perm_excl_depth_ok(2, 3, 3, 8) == 0 ? 1 : 0) +
           (x509_nc_perm_excl_depth_ok(4, 0, 3, 8) == 0 && x509_nc_perm_excl_depth_ok(0, 0, 0, 8) == 0 ? 1 : 0) +
           (x509_nc_perm_excl_depth_ok(1, 0, 2, 17) == 0 && x509_nc_perm_excl_depth_ok(1, 0, 2, 0) == 0 ? 1 : 0) in
  let c2 = (x509_eku_sc_pair_ok(3, 1, 1, 0) == 1 ? 1 : 0) +
           (x509_eku_sc_pair_ok(1, 1, 0, 0) == 1 && x509_eku_sc_pair_ok(2, 0, 1, 0) == 1 ? 1 : 0) +
           (x509_eku_sc_pair_ok(1, 1, 1, 0) == 0 && x509_eku_sc_pair_ok(3, 1, 0, 1) == 0 ? 1 : 0) +
           (x509_eku_sc_pair_ok(0, 0, 0, 1) == 1 && x509_eku_sc_pair_ok(3, 2, 0, 0) == 0 ? 1 : 0) in
  let c3 = (std_dns_caa_8659_taglen_ok(0, 5, 16) == 1 ? 1 : 0) +
           (std_dns_caa_8659_taglen_ok(128, 15, 255) == 1 ? 1 : 0) +
           (std_dns_caa_8659_taglen_ok(64, 5, 16) == 0 && std_dns_caa_8659_taglen_ok(0, 0, 16) == 0 ? 1 : 0) +
           (std_dns_caa_8659_taglen_ok(0, 16, 16) == 0 && std_dns_caa_8659_taglen_ok(0, 5, 256) == 0 ? 1 : 0) in
  let c4 = (std_dns_srv_2782_pwp_ok(10, 5, 443, 20) == 1 ? 1 : 0) +
           (std_dns_srv_2782_pwp_ok(0, 65535, 1, 255) == 1 ? 1 : 0) +
           (std_dns_srv_2782_pwp_ok(65536, 5, 443, 20) == 0 && std_dns_srv_2782_pwp_ok(10, -1, 443, 20) == 0 ? 1 : 0) +
           (std_dns_srv_2782_pwp_ok(10, 5, 0, 20) == 0 && std_dns_srv_2782_pwp_ok(10, 5, 443, 256) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS DS/TLSA and X.509 RFC 5280 AIA/CRLDP assertions.
fn chk_dns_ds_tlsa_x509_aia_crldp() -> int =
  let c1 = (x509_aia_method_uri_5280_ok(1, 32, 1, 0) == 1 ? 1 : 0) +
           (x509_aia_method_uri_5280_ok(2, 512, 1, 0) == 1 ? 1 : 0) +
           (x509_aia_method_uri_5280_ok(3, 32, 1, 0) == 0 && x509_aia_method_uri_5280_ok(1, 32, 1, 1) == 0 ? 1 : 0) +
           (x509_aia_method_uri_5280_ok(1, 0, 1, 0) == 0 && x509_aia_method_uri_5280_ok(1, 513, 1, 0) == 0 ? 1 : 0) in
  let c2 = (x509_crldp_reasons_5280_ok(0, 64, 1, 0) == 1 ? 1 : 0) +
           (x509_crldp_reasons_5280_ok(255, 1024, 1, 0) == 1 ? 1 : 0) +
           (x509_crldp_reasons_5280_ok(256, 64, 1, 0) == 0 && x509_crldp_reasons_5280_ok(0, 64, 0, 0) == 0 ? 1 : 0) +
           (x509_crldp_reasons_5280_ok(0, 1025, 1, 0) == 0 && x509_crldp_reasons_5280_ok(0, 64, 1, 1) == 0 ? 1 : 0) in
  let c3 = (std_dns_ds_4034_kt_alg_ok(1234, 13, 2, 32) == 1 ? 1 : 0) +
           (std_dns_ds_4034_kt_alg_ok(65535, 14, 4, 48) == 1 ? 1 : 0) +
           (std_dns_ds_4034_kt_alg_ok(65536, 13, 2, 32) == 0 && std_dns_ds_4034_kt_alg_ok(1, 5, 2, 32) == 0 ? 1 : 0) +
           (std_dns_ds_4034_kt_alg_ok(1, 13, 1, 20) == 0 && std_dns_ds_4034_kt_alg_ok(1, 13, 2, 48) == 0 ? 1 : 0) in
  let c4 = (std_dns_tlsa_6698_usm_ok(3, 1, 1, 32) == 1 ? 1 : 0) +
           (std_dns_tlsa_6698_usm_ok(0, 0, 2, 48) == 1 && std_dns_tlsa_6698_usm_ok(1, 1, 0, 128) == 1 ? 1 : 0) +
           (std_dns_tlsa_6698_usm_ok(4, 1, 1, 32) == 0 && std_dns_tlsa_6698_usm_ok(3, 2, 1, 32) == 0 ? 1 : 0) +
           (std_dns_tlsa_6698_usm_ok(3, 1, 3, 32) == 0 && std_dns_tlsa_6698_usm_ok(3, 1, 1, 31) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS SVCB/HTTPS and X.509 RFC 5280 policies/policyConstraints assertions.
fn chk_dns_svcb_https_x509_pol_pc() -> int =
  let c1 = (x509_cert_policies_5280_oid_ok(1, 8, 0, 0) == 1 ? 1 : 0) +
           (x509_cert_policies_5280_oid_ok(16, 64, 1, 1) == 1 ? 1 : 0) +
           (x509_cert_policies_5280_oid_ok(0, 8, 0, 0) == 0 && x509_cert_policies_5280_oid_ok(17, 8, 0, 0) == 0 ? 1 : 0) +
           (x509_cert_policies_5280_oid_ok(1, 1, 0, 0) == 0 && x509_cert_policies_5280_oid_ok(1, 65, 0, 2) == 0 ? 1 : 0) in
  let c2 = (x509_policy_constraints_5280_ok(0, 0, 1, 0) == 1 ? 1 : 0) +
           (x509_policy_constraints_5280_ok(4, 16, 1, 1) == 1 ? 1 : 0) +
           (x509_policy_constraints_5280_ok(0, 0, 0, 0) == 0 && x509_policy_constraints_5280_ok(17, 0, 1, 0) == 0 ? 1 : 0) +
           (x509_policy_constraints_5280_ok(0, 17, 0, 1) == 0 && x509_policy_constraints_5280_ok(-1, 0, 1, 1) == 0 ? 1 : 0) in
  let c3 = (std_dns_svcb_9460_prio_ok(0, 16, 0, 1) == 1 ? 1 : 0) +
           (std_dns_svcb_9460_prio_ok(1, 0, 1, 1) == 1 && std_dns_svcb_9460_prio_ok(65535, 255, 1, 0) == 1 ? 1 : 0) +
           (std_dns_svcb_9460_prio_ok(0, 16, 1, 1) == 0 && std_dns_svcb_9460_prio_ok(0, 0, 0, 1) == 0 ? 1 : 0) +
           (std_dns_svcb_9460_prio_ok(65536, 16, 0, 1) == 0 && std_dns_svcb_9460_prio_ok(1, 256, 0, 2) == 0 ? 1 : 0) in
  let c4 = (std_dns_svcb_9460_keyorder_ok(-1, 1, 16, 3) == 1 ? 1 : 0) +
           (std_dns_svcb_9460_keyorder_ok(1, 6, 1024, 32) == 1 ? 1 : 0) +
           (std_dns_svcb_9460_keyorder_ok(5, 5, 16, 2) == 0 && std_dns_svcb_9460_keyorder_ok(6, 5, 16, 2) == 0 ? 1 : 0) +
           (std_dns_svcb_9460_keyorder_ok(-1, 1, 1025, 2) == 0 && std_dns_svcb_9460_keyorder_ok(-1, 1, 16, 0) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;

/// Run DNS NAPTR/SSHFP and X.509 RFC 5280 inhibitAnyPolicy/SDA assertions.
fn chk_dns_naptr_sshfp_x509_iap_sda() -> int =
  let c1 = (x509_inhibit_any_policy_5280_ok(0, 1, 1) == 1 ? 1 : 0) +
           (x509_inhibit_any_policy_5280_ok(16, 1, 1) == 1 && x509_inhibit_any_policy_5280_ok(0, 0, 0) == 1 ? 1 : 0) +
           (x509_inhibit_any_policy_5280_ok(2, 1, 0) == 0 && x509_inhibit_any_policy_5280_ok(17, 1, 1) == 0 ? 1 : 0) +
           (x509_inhibit_any_policy_5280_ok(-1, 1, 1) == 0 && x509_inhibit_any_policy_5280_ok(1, 0, 0) == 0 ? 1 : 0) in
  let c2 = (x509_subj_dir_attr_5280_ok(1, 16, 0) == 1 ? 1 : 0) +
           (x509_subj_dir_attr_5280_ok(16, 1024, 0) == 1 ? 1 : 0) +
           (x509_subj_dir_attr_5280_ok(0, 16, 0) == 0 && x509_subj_dir_attr_5280_ok(17, 16, 0) == 0 ? 1 : 0) +
           (x509_subj_dir_attr_5280_ok(1, 1025, 0) == 0 && x509_subj_dir_attr_5280_ok(1, 16, 1) == 0 ? 1 : 0) in
  let c3 = (std_dns_naptr_3403_opf_ok(10, 100, 3, 24) == 1 ? 1 : 0) +
           (std_dns_naptr_3403_opf_ok(0, 65535, 0, 255) == 1 ? 1 : 0) +
           (std_dns_naptr_3403_opf_ok(65536, 10, 1, 8) == 0 && std_dns_naptr_3403_opf_ok(10, -1, 1, 8) == 0 ? 1 : 0) +
           (std_dns_naptr_3403_opf_ok(10, 10, 5, 8) == 0 && std_dns_naptr_3403_opf_ok(10, 10, 2, 256) == 0 ? 1 : 0) in
  let c4 = (std_dns_sshfp_4255_afp_ok(4, 2, 32) == 1 ? 1 : 0) +
           (std_dns_sshfp_4255_afp_ok(1, 1, 20) == 1 && std_dns_sshfp_4255_afp_ok(3, 2, 32) == 1 ? 1 : 0) +
           (std_dns_sshfp_4255_afp_ok(0, 2, 32) == 0 && std_dns_sshfp_4255_afp_ok(5, 2, 32) == 0 ? 1 : 0) +
           (std_dns_sshfp_4255_afp_ok(4, 1, 32) == 0 && std_dns_sshfp_4255_afp_ok(4, 3, 32) == 0 ? 1 : 0) in
  c1 + c2 + c3 + c4;


// Inlined pure-leaf helpers from std/net_tls.gs (decoupled from transitive ints_* bloat)
/// Return true if TLS record content type `ct` is valid (20..23).
fn w31_verify_dns_0_tls13rf_valid_type(ct: int) -> bool =
  ct == 20 || ct == 21 || ct == 22 || ct == 23;
/// Validate a TLS 1.3 record header content type, legacy version, and encrypted length.
fn w31_verify_dns_0_tls13rf_validate_record(ct: int, legacy_ver: int, enc_len: int) -> int =
  !w31_verify_dns_0_tls13rf_valid_type(ct) ? gs_hdr_err1() :
  (legacy_ver != 771 ? gs_hdr_err2() :
  (enc_len < 0 || enc_len > 16640 ? gs_hdr_err3() :
  (ct == 23 && enc_len < gs_c_16() + 1 ? gs_hdr_err3() : gs_hdr_ok())));
/// Return the maximum 48-bit TLS record sequence number (`2^48 - 1`).
fn w31_verify_dns_0_std_tls_rec_max_seq() -> int = 281474976710655;
/// Return 1 if TLS epoch index is in `0..3`, else 0.
fn w31_verify_dns_0_std_tls_epoch_valid(epoch:int) -> int =
  (epoch >= 0 && epoch <= 3) ? 1 : 0;
/// Return 1 if transitioning TLS epoch from `from_ep` to `to_ep` is valid.
fn w31_verify_dns_0_std_tls_epoch_transition_ok(from_ep:int, to_ep:int) -> int =
  (w31_verify_dns_0_std_tls_epoch_valid(from_ep) == 0 || w31_verify_dns_0_std_tls_epoch_valid(to_ep) == 0) ? 0 :
  from_ep == 0 ? ((to_ep == 1 || to_ep == 2) ? 1 : 0) :
  from_ep == 1 ? (to_ep == 2 ? 1 : 0) :
  from_ep == 2 ? (to_ep == 3 ? 1 : 0) : 0;
/// Return 1 if TLS sequence number `seq` can increment without overflow.
fn w31_verify_dns_0_std_tls_seq_can_advance(seq:int) -> int =
  (seq >= 0 && seq < w31_verify_dns_0_std_tls_rec_max_seq()) ? 1 : 0;
/// Return `seq + 1` if advancing is valid, otherwise -1.
fn w31_verify_dns_0_std_tls_seq_next(seq:int) -> int =
  w31_verify_dns_0_std_tls_seq_can_advance(seq) == 1 ? (seq + 1) : (0 - 1);
/// Classify a TLS alert `(level, desc)` into close-notify, warning, fatal, or invalid.
fn w31_verify_dns_0_std_tls_alert_class(level:int, desc:int) -> int =
  desc == 0 ? 0 :
  (level != 1 && level != 2) ? (0 - 1) :
  desc == 20 ? 2 :
  desc == 22 ? 3 :
  (desc == 42 || desc == 45) ? 4 :
  (desc == 40 || desc == 70 || desc == 109 || desc == 120) ? 5 :
  (desc == 10 || desc == 47 || desc == 50) ? 6 :
  level == 1 ? 1 : (0 - 1);
/// Validate TLS record header framing, epoch, and sequence bounds.
fn w31_verify_dns_0_std_tls_frame_check(ctype:int, legacy_ver:int, rec_len:int, avail:int, epoch:int, seq:int) -> int =
  w31_verify_dns_0_std_tls_epoch_valid(epoch) == 0 ? gs_hdr_err4() :
  w31_verify_dns_0_std_tls_seq_can_advance(seq) == 0 ? gs_hdr_err4() :
  let r1 = w31_verify_dns_0_tls13rf_validate_record(ctype, legacy_ver, rec_len) in
  r1 != gs_hdr_ok() ? r1 :
  w31_verify_dns_0_tls_record_validate(ctype, legacy_ver, rec_len, avail);
/// Validate TLS record content type, legacy version, length, and available bytes.
fn w31_verify_dns_0_tls_record_validate(ctype: int, legacy_ver: int, rec_len: int, avail: int) -> int =
  (ctype < 20 || ctype > 23) ? gs_hdr_err1() :
  ((legacy_ver < 769 || legacy_ver > 771) ? gs_hdr_err2() :
  ((rec_len < 0 || rec_len > 16640 || avail < 5 + rec_len) ? gs_hdr_err3() : gs_hdr_ok()));

/// Entrypoint summing all DNS, TLS, and X.509 gate checks and returning 0 when all pass.
fn main_dns_tls_gate(x:int) -> int =
  let total = chk_dns_a() + chk_dns_b() + chk_dns_c() + chk_dns_query_rdata() + chk_dns_wire_status() + chk_dns_tcp_edns_cname() + chk_dns_adv_tcp_edns_san() + chk_x509_chain_san_dns_txid() + chk_x509_ku_nc_dns_fuzz() + chk_x509_rev_dnssec() + chk_x509_pol_dns_rrtypes() + chk_x509_aia_dns_mx_txt_soa_ds() + chk_x509_sct_bc_dns_tlsa_nsec3() + chk_x509_nc_eku_dns_caa_svcb() + chk_dns_udp_wrap_rrsig_x509_crl_ku() + chk_dns_ptr_edns_x509_wc_aia() + chk_dns_tsig_alg_x509_pathlen_pol() + chk_dns_pad_qtype_x509_ocsp_ski() + chk_dns_edns_alpn_x509_crl_ncd() + chk_dns_caa_tlsa_x509_eku_bc() + chk_dns_dsdk_svcb_x509_nc_sign() + chk_dns_ocsp_sct_naptr_edns() + chk_dns_rrsig_nsec3_x509_ski_cdp() + chk_dns_ptr_opt_x509_san_pol() + chk_dns_cname_soa_x509_ver_val() + chk_dns_srv_caa_x509_bc_eku() + chk_dns_tlsa_dname_x509_nc_ocsp() + chk_dns_caa_naptr_x509_pol_aia() + chk_dns_svcb_ds_x509_crldp_eku() + chk_dns_dnskey_rrsig_x509_bc_ku() + chk_dns_nsec3_ptr_x509_san_ski() + chk_dns_txt_mx_x509_val_ser() + chk_dns_caa_srv_x509_nc_eku() + chk_dns_ds_tlsa_x509_aia_crldp() + chk_dns_svcb_https_x509_pol_pc() + chk_dns_naptr_sshfp_x509_iap_sda() + chk_tls() + chk_x509() + chk_x509_c_parity() in
  let expected = 606 in
  sys_exit(total == expected ? 0 : (expected - total));
