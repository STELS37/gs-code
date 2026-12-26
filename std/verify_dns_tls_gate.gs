// std/verify_dns_tls_gate.gs — Deterministic pure-GS zero-libc gate for std/dns & std/tls_record.
// Verifies 52 checks across RFC 1035 DNS validation and RFC 8446 TLS 1.3 record framing.

import std/dns;
import std/tls_record;

fn main() -> int effect(exit_group) {
  let ok: int = 0;

  // --- std/dns preserved facade & bounds (1..8) ---
  let ok = ok + (std_dns_header_words() == 48 ? 1 : 0);
  let ok = ok + (std_dns_scratch_words(100) == 248 ? 1 : 0);
  let ok = ok + (std_dns_scratch_words(0 - 5) == 48 ? 1 : 0);
  let ok = ok + (std_dns_max_udp_bytes() == 512 ? 1 : 0);
  let ok = ok + (std_dns_max_edns_bytes() == 4096 ? 1 : 0);
  let ok = ok + (std_dns_qtype_valid(1) == 1 && std_dns_qtype_valid(28) == 1 ? 1 : 0);
  let ok = ok + (std_dns_qtype_valid(15) == 1 && std_dns_qtype_valid(16) == 1 ? 1 : 0);
  let ok = ok + (std_dns_qtype_valid(99) == 0 ? 1 : 0);

  // --- std/dns header & question validation (9..18) ---
  let ok = ok + (std_dns_header_valid(33152, 1, 1, 0, 0, 64) == 0 ? 1 : 0);
  let ok = ok + (std_dns_header_valid(33152, 1, 1, 0, 0, 11) != 0 ? 1 : 0);
  let ok = ok + (std_dns_header_valid(16, 1, 0, 0, 0, 64) != 0 ? 1 : 0);
  let ok = ok + (std_dns_header_valid(33152, 0, 0, 0, 0, 64) != 0 ? 1 : 0);
  let ok = ok + (std_dns_header_valid(33152, 257, 0, 0, 0, 64) != 0 ? 1 : 0);
  let ok = ok + (std_dns_header_valid(33152, 1, 257, 0, 0, 64) != 0 ? 1 : 0);
  let ok = ok + (std_dns_question_valid(1, 1, 16, 20) == 0 ? 1 : 0);
  let ok = ok + (std_dns_question_valid(1, 1, 256, 300) != 0 ? 1 : 0);
  let ok = ok + (std_dns_question_valid(1, 9, 16, 20) != 0 ? 1 : 0);
  let ok = ok + (std_dns_question_valid(1, 1, 16, 19) != 0 ? 1 : 0);

  // --- std/dns compression pointer loop guard & RDATA bounds (19..28) ---
  let ok = ok + (std_dns_ptr_step_valid(40, 12, 1, 128) == 1 ? 1 : 0);
  let ok = ok + (std_dns_ptr_step_valid(40, 40, 1, 128) == 0 ? 1 : 0);
  let ok = ok + (std_dns_ptr_step_valid(40, 50, 1, 128) == 0 ? 1 : 0);
  let ok = ok + (std_dns_ptr_step_valid(40, 12, 17, 128) == 0 ? 1 : 0);
  let ok = ok + (std_dns_rdata_bounds_ok(1, 1, 300, 4, 14) == 0 ? 1 : 0);
  let ok = ok + (std_dns_rdata_bounds_ok(1, 1, 300, 5, 15) != 0 ? 1 : 0);
  let ok = ok + (std_dns_rdata_bounds_ok(28, 1, 300, 16, 26) == 0 ? 1 : 0);
  let ok = ok + (std_dns_rdata_bounds_ok(28, 1, 300, 4, 14) != 0 ? 1 : 0);
  let ok = ok + (std_dns_rdata_bounds_ok(16, 1, 300, 12, 22) == 0 && std_dns_rdata_bounds_ok(16, 1, 300, 0, 10) != 0 ? 1 : 0);
  let ok = ok + (std_dns_rdata_bounds_ok(15, 1, 300, 8, 18) == 0 && std_dns_rdata_bounds_ok(15, 1, 300, 2, 12) != 0 ? 1 : 0);

  // --- std/tls_record framing & epoch/sequence guards (29..42) ---
  let ok = ok + (std_tls_rec_hdr_bytes() == 5 ? 1 : 0);
  let ok = ok + (tls13rf_legacy_ver() == 771 ? 1 : 0);
  let ok = ok + (tls13rf_max_ciphertext() == 16640 ? 1 : 0);
  let ok = ok + (std_tls_epoch_valid(0) == 1 && std_tls_epoch_valid(3) == 1 ? 1 : 0);
  let ok = ok + (std_tls_epoch_valid(4) == 0 && std_tls_epoch_valid(0 - 1) == 0 ? 1 : 0);
  let ok = ok + (std_tls_epoch_transition_ok(0, 1) == 1 ? 1 : 0);
  let ok = ok + (std_tls_epoch_transition_ok(0, 2) == 1 ? 1 : 0);
  let ok = ok + (std_tls_epoch_transition_ok(1, 2) == 1 ? 1 : 0);
  let ok = ok + (std_tls_epoch_transition_ok(2, 3) == 1 ? 1 : 0);
  let ok = ok + (std_tls_epoch_transition_ok(3, 2) == 0 ? 1 : 0);
  let ok = ok + (std_tls_seq_can_advance(0) == 1 ? 1 : 0);
  let ok = ok + (std_tls_seq_next(41) == 42 ? 1 : 0);
  let ok = ok + (std_tls_seq_can_advance(std_tls_rec_max_seq()) == 0 ? 1 : 0);
  let ok = ok + (std_tls_seq_next(std_tls_rec_max_seq()) == (0 - 1) ? 1 : 0);

  // --- std/tls_record alert mapping & frame_check (43..52) ---
  let ok = ok + (std_tls_alert_class(1, 0) == 0 ? 1 : 0);
  let ok = ok + (std_tls_alert_class(2, 20) == 2 ? 1 : 0);
  let ok = ok + (std_tls_alert_class(2, 22) == 3 ? 1 : 0);
  let ok = ok + (std_tls_alert_class(2, 45) == 4 ? 1 : 0);
  let ok = ok + (std_tls_alert_class(2, 40) == 5 ? 1 : 0);
  let ok = ok + (std_tls_alert_class(2, 50) == 6 ? 1 : 0);
  let ok = ok + (std_tls_frame_check(23, 771, 64, 69, 3, 10) == 0 ? 1 : 0);
  let ok = ok + (std_tls_frame_check(23, 771, 16641, 16646, 3, 10) != 0 ? 1 : 0);
  let ok = ok + (std_tls_frame_check(23, 770, 64, 69, 3, 10) != 0 ? 1 : 0);
  let ok = ok + (std_tls_frame_check(23, 771, 64, 69, 3, std_tls_rec_max_seq()) != 0 ? 1 : 0);

  sys_exit(ok == 52 ? 0 : (52 - ok));
}
