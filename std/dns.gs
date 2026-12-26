// Canonical GS Standard Library: std/dns (ABI v1)
// Bounded RFC 1035 DNS header/question/label/pointer/RDATA validator reusing
// std/dns_hdr_flags, std/dns_wire, and std/dns_rr_parse (zero duplication).

import std/hdr_status;
import std/binary;
import std/dns_hdr_flags;
import std/dns_wire;
import std/dns_rr_parse;

// Preserved ABI v1 scalar facade
fn std_dns_header_words() -> int = 48;
fn std_dns_scratch_words(packet_bytes:int) -> int =
  std_dns_header_words() + 2 * std_max(0, packet_bytes);

// Packet size bounds
fn std_dns_max_udp_bytes() -> int = 512;
fn std_dns_max_edns_bytes() -> int = 4096;

// Allowlisted DNS RR/QTYPE codes
fn std_dns_qtype_valid(qtype:int) -> int =
  (qtype == 1 || qtype == 2 || qtype == 5 || qtype == 6 ||
   qtype == 12 || qtype == 15 || qtype == 16 || qtype == 28 ||
   qtype == 33 || qtype == 255) ? 1 : 0;

// Bounded DNS 12-byte header & section counts validator.
// Reuses dns_flags_validate() and requires qdcount in [1..256], other counts in [0..256].
fn std_dns_header_valid(flags:int, qdcount:int, ancount:int, nscount:int, arcount:int, avail:int) -> int =
  dns_flags_validate(flags, avail) != gs_hdr_ok() ? gs_hdr_err1() :
  (qdcount < 1 || qdcount > 256) ? gs_hdr_err2() :
  (ancount < 0 || ancount > 256 || nscount < 0 || nscount > 256 || arcount < 0 || arcount > 256) ? gs_hdr_err3() :
  gs_hdr_ok();

// Bounded DNS question validator (name_len + qtype(2B) + qclass(2B) <= avail).
fn std_dns_question_valid(qtype:int, qclass:int, name_len:int, avail:int) -> int =
  dns_name_len_ok(name_len) == 0 ? gs_hdr_err1() :
  std_dns_qtype_valid(qtype) == 0 ? gs_hdr_err2() :
  (qclass != 1 && qclass != 3 && qclass != 255) ? gs_hdr_err3() :
  avail < (name_len + 4) ? gs_hdr_err4() : gs_hdr_ok();

// Compression pointer hop validator & loop guard reusing dns_ptr_is_backward & dns_jump_count_ok.
fn std_dns_ptr_step_valid(cur_off:int, target_off:int, jumps:int, pkt_len:int) -> int =
  (pkt_len < dns_header_bytes() || cur_off < dns_header_bytes() || cur_off >= pkt_len) ? 0 :
  dns_jump_count_ok(jumps) == 0 ? 0 :
  (dns_ptr_is_backward(cur_off, target_off) == 1 && target_off < pkt_len) ? 1 : 0;

// Extended RDATA bounds validator for A(1), AAAA(28), MX(15), TXT(16) reusing dnsrr_validate().
fn std_dns_rdata_bounds_ok(rtype:int, rclass:int, ttl:int, rdlen:int, avail:int) -> int =
  let base_rc = dnsrr_validate(rtype, rclass, ttl, rdlen, avail) in
  base_rc != gs_hdr_ok() ? base_rc :
  rtype == 16 ? ((rdlen >= 1 && rdlen <= 65535) ? gs_hdr_ok() : gs_hdr_err3()) :
  rtype == 15 ? (rdlen >= 3 ? gs_hdr_ok() : gs_hdr_err3()) :
  gs_hdr_ok();
