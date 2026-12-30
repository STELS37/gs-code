// Module: std/net_dns.gs
// Role: Consolidated pure-GS DNS domain module (dns, dns_hdr_flags, dns_rr_parse, dns_wire; ABI v1).
// Returns: Integer RFC 1035 validation/parse status codes (0 on valid packet; non-zero on reject).
// Effects: Pure in-memory DNS header/question/label/pointer/RDATA checks via std/slice, std/hdr_status.
// Safety: Bounded RFC 1035 label and compression-pointer validation reusing submodules (zero duplication).
// Invariants: DET=2/2 pure-GS zero-libc, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/slice.gs"
// Consolidated pure-GS domain module: std/net_dns.gs
// Members: std/dns.gs, std/dns_hdr_flags.gs, std/dns_rr_parse.gs, std/dns_wire.gs

// === begin std/dns.gs ===
// Canonical GS Standard Library: std/dns (ABI v1)
// Bounded RFC 1035 DNS header/question/label/pointer/RDATA validator reusing
// std/dns_hdr_flags, std/dns_wire, and std/dns_rr_parse (zero duplication).

import "std/hdr_status.gs"
import "std/binary.gs"

// Preserved ABI v1 scalar facade
/// DNS wire-format / resolver: std dns header words. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_header_words() -> int = 48;
/// DNS wire-format / resolver: std dns scratch words. params: (packet_bytes:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_scratch_words(packet_bytes:int) -> int =
  std_dns_header_words() + 2 * std_max(0, packet_bytes);

// Packet size bounds
/// DNS wire-format / resolver: std dns max udp bytes. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_max_udp_bytes() -> int = 512;
/// DNS wire-format / resolver: std dns qtype valid. params: (qtype:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_qtype_valid(qtype:int) -> int =
  (qtype == 1 || qtype == 2 || qtype == 5 || qtype == 6 ||
   qtype == 12 || qtype == 15 || qtype == 16 || qtype == 28 ||
   qtype == 33 || qtype == 255) ? 1 : 0;

// Bounded DNS 12-byte header & section counts validator.
// Reuses dns_flags_validate() and requires qdcount in [1..256], other counts in [0..256].
/// DNS wire-format / resolver: std dns header valid. params: (flags:int, qdcount:int, ancount:int, nscount:int, arcount:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [net dns] std dns header valid. Params: (flags, qdcount, ancount, nscount, arcount, avail). Returns: int (negative/non-zero signals contract error).
effect(mem)
fn std_dns_header_valid(flags:int, qdcount:int, ancount:int, nscount:int, arcount:int, avail:int) -> int =
  dns_flags_validate(flags, avail) != gs_hdr_ok() ? gs_hdr_err1() :
  (qdcount < 1 || qdcount > 256) ? gs_hdr_err2() :
  (ancount < 0 || ancount > 256 || nscount < 0 || nscount > 256 || arcount < 0 || arcount > 256) ? gs_hdr_err3() :
  gs_hdr_ok();

// Bounded DNS question validator (name_len + qtype(2B) + qclass(2B) <= avail).
/// DNS wire-format / resolver: std dns question valid. params: (qtype:int, qclass:int, name_len:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_question_valid(qtype:int, qclass:int, name_len:int, avail:int) -> int =
  dns_name_len_ok(name_len) == 0 ? gs_hdr_err1() :
  std_dns_qtype_valid(qtype) == 0 ? gs_hdr_err2() :
  (qclass != 1 && qclass != 3 && qclass != 255) ? gs_hdr_err3() :
  avail < (name_len + 4) ? gs_hdr_err4() : gs_hdr_ok();

// Compression pointer hop validator & loop guard reusing dns_ptr_is_backward & dns_jump_count_ok.
/// DNS wire-format / resolver: std dns ptr step valid. params: (cur_off:int, target_off:int, jumps:int, pkt_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ptr_step_valid(cur_off:int, target_off:int, jumps:int, pkt_len:int) -> int =
  (pkt_len < 12 || cur_off < 12 || cur_off >= pkt_len) ? 0 :
  dns_jump_count_ok(jumps) == 0 ? 0 :
  (dns_ptr_is_backward(cur_off, target_off) == 1 && target_off < pkt_len) ? 1 : 0;

// Extended RDATA bounds validator for A(1), AAAA(28), MX(15), TXT(16) reusing dnsrr_validate().
/// DNS wire-format / resolver: std dns rdata bounds ok. params: (rtype:int, rclass:int, ttl:int, rdlen:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_rdata_bounds_ok(rtype:int, rclass:int, ttl:int, rdlen:int, avail:int) -> int =
  let base_rc = dnsrr_validate(rtype, rclass, ttl, rdlen, avail) in
  base_rc != gs_hdr_ok() ? base_rc :
  rtype == 16 ? ((rdlen >= 1 && rdlen <= 65535) ? gs_hdr_ok() : gs_hdr_err3()) :
  rtype == 15 ? (rdlen >= 3 ? gs_hdr_ok() : gs_hdr_err3()) :
  gs_hdr_ok();

// Single-step RFC 1035 wire name skipper (mirrors gs_dns_x509.c dns_skip_name).
// Returns next offset, 0 (done sentinel = cur_off + 1), or -1 on invalid/truncated label.
/// DNS wire-format / resolver: std dns skip name step. params: (label_byte:int, cur_off:int, pkt_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_skip_name_step(label_byte:int, cur_off:int, pkt_len:int) -> int =
  (cur_off < 12 || cur_off >= pkt_len) ? (0 - 1) :
  label_byte == 0 ? (cur_off + 1) :
  label_byte >= 192 ? ((cur_off + 2 <= pkt_len) ? (cur_off + 2) : (0 - 1)) :
  (label_byte >= 1 && label_byte <= dns_max_label() && cur_off + 1 + label_byte <= pkt_len) ?
    (cur_off + 1 + label_byte) : (0 - 1);

// Bounded A-record answer match contract (mirrors gs_dns_x509.c dns_parse_a_response).
// Reuses dnsrr_validate(); returns 1 iff valid IN/A record with rdlen==4 and 10B tail fitting avail.
/// DNS wire-format / resolver: std dns a rr match. params: (rtype:int, rclass:int, ttl:int, rdlen:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_a_rr_match(rtype:int, rclass:int, ttl:int, rdlen:int, avail:int) -> int =
  (rtype == 1 && rclass == 1 && rdlen == 4 && dnsrr_validate(rtype, rclass, ttl, rdlen, avail) == gs_hdr_ok()) ? 1 : 0;

// RFC 1035 dns_parse_a_response header validator (mirrors gs_dns_x509.c lines 202-209).
// Checks len>=12, txid==expect_txid, QR=1 (0x8000), RCODE=0 (0x000F==0), and ancount>=1.
/// DNS wire-format / resolver: std dns a resp hdr ok. params: (pkt_len:int, txid:int, expect_txid:int, flags:int, ancount:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_a_resp_hdr_ok(pkt_len:int, txid:int, expect_txid:int, flags:int, ancount:int) -> int =
  (pkt_len < 12) ? 0 :
  (txid != expect_txid) ? 0 :
  ((flags & 32768) == 0) ? 0 :
  ((flags & 15) != 0) ? 0 :
  (ancount < 1) ? 0 : 1;

// RFC 1035 label-prefix byte classifier (mirrors gs_dns_x509.c dns_skip_name lines 180-196).
// Returns: 0=root terminator, 1=label(1..63), 2=compression pointer(0xC0..0xFF), -1=reserved(0x40..0xBF)/invalid.
/// DNS wire-format / resolver: std dns label kind. params: (b:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_label_kind(b:int) -> int =
  b == 0 ? 0 :
  ((b & 192) == 192) ? 2 :
  ((b & 192) != 0) ? (0 - 1) :
  (b >= 1 && b <= dns_max_label()) ? 1 : (0 - 1);

// Exact RFC 1035 UDP query packet length (12B header + wire QNAME + 4B QTYPE/QCLASS).
// Returns packet length in [17..271] (<= 512 UDP cap), or -1 on invalid qname_wire_len.
/// DNS wire-format / resolver: std dns query pkt len. params: (qname_wire_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_query_pkt_len(qname_wire_len:int) -> int =
  (qname_wire_len < 1 || qname_wire_len > dns_max_name()) ? (0 - 1) :
  let total = 12 + qname_wire_len + 4 in
  total <= std_dns_max_udp_bytes() ? total : (0 - 1);

// Bounded IN/A (rtype=1, 4B) or IN/AAAA (rtype=28, 16B) RDATA matcher reusing dnsrr_validate().
// Returns addr byte length (4 or 16) on valid match, 0 otherwise.
/// DNS wire-format / resolver: std dns a or aaaa match. params: (rtype:int, rclass:int, ttl:int, rdlen:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_a_or_aaaa_match(rtype:int, rclass:int, ttl:int, rdlen:int, avail:int) -> int =
  (rclass != 1 || dnsrr_validate(rtype, rclass, ttl, rdlen, avail) != gs_hdr_ok()) ? 0 :
  (rtype == 1 && rdlen == 4) ? 4 :
  (rtype == 28 && rdlen == 16) ? 16 : 0;

// Bounded CNAME (rtype=5) chain-step validator (max chain depth = 8, fail-closed on loops/truncation).
/// DNS wire-format / resolver: std dns cname step ok. params: (rtype:int, rclass:int, rdlen:int, avail:int, chain_depth:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_cname_step_ok(rtype:int, rclass:int, rdlen:int, avail:int, chain_depth:int) -> int =
  (rtype != 5 || rclass != 1) ? 0 :
  (chain_depth < 0 || chain_depth >= 8) ? 0 :
  (rdlen < 1 || rdlen > dns_max_name()) ? 0 :
  (avail < (10 + rdlen)) ? 0 : 1;

// Strict 2-byte RFC 1035 compression pointer decoder & backward-only guard (mirrors dns_skip_name).
// Returns decoded backward offset [0..cur_off-1], or -1 on malformed/forward/self/truncated pointer.
/// DNS wire-format / resolver: std dns ptr decode backward. params: (b0:int, b1:int, cur_off:int, pkt_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ptr_decode_backward(b0:int, b1:int, cur_off:int, pkt_len:int) -> int =
  (b0 < 0 || b0 > 255 || b1 < 0 || b1 > 255) ? (0 - 1) :
  ((b0 & 192) != 192) ? (0 - 1) :
  (cur_off < 12 || cur_off + 2 > pkt_len) ? (0 - 1) :
  let target = ((b0 & 63) << 8) | b1 in
  (target < cur_off && target < pkt_len) ? target : (0 - 1);

// Strict RFC 1035 response status classifier (pure-GS superset of legacy dns_parse_a_response).
// Returns:
//   0 = valid NOERROR response (QR=1, TC=0, RCODE=0, txid match, ancount>=1)
//   1 = TC=1 truncated response (flag 0x0200 = 512)
//   2 = SERVFAIL (RCODE=2)
//   3 = NXDOMAIN (RCODE=3)
//   4 = TXID mismatch
//   5 = QR=0 (not a response) or header < 12 bytes
//   6 = other non-zero RCODE or ancount < 1
/// DNS wire-format / resolver: std dns resp status classify. params: (pkt_len:int, txid:int, expect_txid:int, flags:int, ancount:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_resp_status_classify(pkt_len:int, txid:int, expect_txid:int, flags:int, ancount:int) -> int =
  (pkt_len < 12) ? 5 :
  ((flags & 32768) == 0) ? 5 :
  (txid != expect_txid) ? 4 :
  ((flags & 512) != 0) ? 1 :
  ((flags & 15) == 2) ? 2 :
  ((flags & 15) == 3) ? 3 :
  ((flags & 15) != 0) ? 6 :
  (ancount < 1) ? 6 : 0;

// Fail-closed wrapper around std_dns_resp_status_classify (rejects TC=1, NXDOMAIN, SERVFAIL, TXID mismatch).
/// DNS wire-format / resolver: std dns resp hdr strict ok. params: (pkt_len:int, txid:int, expect_txid:int, flags:int, ancount:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_resp_hdr_strict_ok(pkt_len:int, txid:int, expect_txid:int, flags:int, ancount:int) -> int =
  (std_dns_resp_status_classify(pkt_len, txid, expect_txid, flags, ancount) == 0) ? 1 : 0;

// Explicit RFC 1035 compression-pointer loop guard (hops<=32 + backward-only).
// Returns 1 iff hop budget remains, pointer fits packet, and target is strictly backward and in-bounds.
/// DNS wire-format / resolver: std dns ptr loop guard. params: (cur_off:int, target_off:int, hops:int, max_hops:int, pkt_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ptr_loop_guard(cur_off:int, target_off:int, hops:int, max_hops:int, pkt_len:int) -> int =
  (hops < 0 || hops >= max_hops || max_hops <= 0) ? 0 :
  (cur_off < 12 || cur_off + 2 > pkt_len) ? 0 :
  (target_off >= 0 && target_off < cur_off && target_off < pkt_len) ? 1 : 0;

// Exact IN/AAAA IPv6 RDATA validator (rtype=28, rclass=1, rdlen==16, 10B tail + 16B = 26B avail).
/// DNS wire-format / resolver: std dns aaaa rdata ok. params: (rtype:int, rclass:int, ttl:int, rdlen:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_aaaa_rdata_ok(rtype:int, rclass:int, ttl:int, rdlen:int, avail:int) -> int =
  (rtype == 28 && rclass == 1 && rdlen == 16 && dnsrr_validate(rtype, rclass, ttl, rdlen, avail) == gs_hdr_ok()) ? 1 : 0;

// RFC 1035 §4.2.2 TCP 2-byte length-prefix framing guard.
// Returns 1 iff declared message length is in [12..65535] and fits pkt_avail (including 2B prefix).
/// DNS wire-format / resolver: std dns tcp frame ok. params: (prefix_len:int, pkt_avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tcp_frame_ok(prefix_len:int, pkt_avail:int) -> int =
  (prefix_len < 12 || prefix_len > 65535) ? 0 :
  (pkt_avail >= (2 + prefix_len)) ? 1 : 0;

// RFC 1035 TCP fallback trigger predicate: returns 1 iff TC=1 (0x0200).
/// DNS wire-format / resolver: std dns tcp fallback needed. params: (flags:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tcp_fallback_needed(flags:int) -> int =
  ((flags & 512) != 0) ? 1 : 0;

// Bounded multi-hop CNAME chain guard (max_hops in 1..8, fail-closed on cycle or hop exhaustion).
/// DNS wire-format / resolver: std dns cname chain ok. params: (hops:int, max_hops:int, seen_cycle:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_cname_chain_ok(hops:int, max_hops:int, seen_cycle:int) -> int =
  (max_hops <= 0 || max_hops > 8) ? 0 :
  (seen_cycle != 0) ? 0 :
  (hops >= 0 && hops < max_hops) ? 1 : 0;

// RFC 6891 EDNS0 OPT pseudo-RR (rtype=41) size/version/bounds validator.
// ext_rcode_ver_flags carries TTL-field bits: version is byte 1 ((x >> 16) & 0xFF) and must be 0.
/// DNS wire-format / resolver: std dns edns0 opt ok. params: (rtype:int, udp_payload_size:int, ext_rcode_ver_flags:int, rdlen:int, avail:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_edns0_opt_ok(rtype:int, udp_payload_size:int, ext_rcode_ver_flags:int, rdlen:int, avail:int) -> int =
  (rtype != 41) ? 0 :
  (udp_payload_size < 512 || udp_payload_size > 65535) ? 0 :
  (((ext_rcode_ver_flags >> 16) & 255) != 0) ? 0 :
  (rdlen < 0 || avail < (10 + rdlen)) ? 0 : 1;
// Adversarial TCP fallback pair validator (RFC 1035 §4.2.2):
// Requires UDP TC=1 (0x0200), valid TCP 2B length prefix (12..65535 fitting tcp_avail),
// and clean TCP response (QR=1, TC=0, RCODE=0, ancount>=1).
/// DNS wire-format / resolver: std dns tcp fallback pair ok. params: (udp_flags:int, tcp_prefix_len:int, tcp_avail:int, tcp_flags:int, tcp_ancount:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tcp_fallback_pair_ok(udp_flags:int, tcp_prefix_len:int, tcp_avail:int, tcp_flags:int, tcp_ancount:int) -> int =
  (std_dns_tcp_fallback_needed(udp_flags) != 1) ? 0 :
  (std_dns_tcp_frame_ok(tcp_prefix_len, tcp_avail) != 1) ? 0 :
  (((tcp_flags & 32768) == 0) || ((tcp_flags & 512) != 0) || ((tcp_flags & 15) != 0) || (tcp_ancount < 1)) ? 0 : 1;

// Extract RFC 6891 EDNS0 DO (DNSSEC OK) bit (0x8000 = 32768) from ext_rcode_ver_flags.
/// DNS wire-format / resolver: std dns edns0 do bit. params: (ext_rcode_ver_flags:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_edns0_do_bit(ext_rcode_ver_flags:int) -> int =
  ((ext_rcode_ver_flags & 32768) != 0) ? 1 : 0;

// Strict EDNS0 OPT pseudo-RR guard rejecting duplicate OPT (opt_count!=1) and trailing garbage.
/// DNS wire-format / resolver: std dns edns0 strict ok. params: (rtype:int, udp_payload_size:int, ext_rcode_ver_flags:int, rdlen:int, avail:int, opt_trailing_packed:int [lo16=opt_count, hi16=trailing_bytes]); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_edns0_strict_ok(rtype:int, udp_payload_size:int, ext_rcode_ver_flags:int, rdlen:int, avail:int, opt_trailing_packed:int) -> int =
  let opt_count = opt_trailing_packed & 65535 in
  let trailing_bytes = (opt_trailing_packed >> 16) & 65535 in
  (opt_count != 1 || trailing_bytes != 0) ? 0 :
  std_dns_edns0_opt_ok(rtype, udp_payload_size, ext_rcode_ver_flags, rdlen, avail);
// Strict TCP fallback pair validator enforcing matching TXID across UDP TC=1 and TCP response.
/// DNS wire-format / resolver: std dns tcp fallback txid pair ok. params: (txid_pair:int [lo16=udp_txid, hi16=tcp_txid], udp_flags:int, tcp_prefix_len:int, tcp_avail:int, tcp_flags:int, tcp_ancount:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tcp_fallback_txid_pair_ok(txid_pair:int, udp_flags:int, tcp_prefix_len:int, tcp_avail:int, tcp_flags:int, tcp_ancount:int) -> int =
  let udp_txid = txid_pair & 65535 in
  let tcp_txid = (txid_pair >> 16) & 65535 in
  (udp_txid != tcp_txid) ? 0 :
  std_dns_tcp_fallback_pair_ok(udp_flags, tcp_prefix_len, tcp_avail, tcp_flags, tcp_ancount);
// EF_NET_UDP=512 status (Phase 2.2w 1c398883 + Phase 2.2y):
//   Live in src/selfhost/record-elf-linker.gs (AF_INET|AF_INET6 SOCK_DGRAM, sendto/recvfrom/bind/getsockname/setsockopt).
//   Multi-type loopback parity verified 5/5 (A, AAAA, TXT, MX_NXD=3, TXID_MIS=4; TCP_DENY SIGSYS=-31).
//   Remaining blocker to retire gs_dns_x509.c: switch integration/native-https-client-zero-libc/run.sh:9,30,60
//   to a pure-GS runner covering both live UDP DNS A-record and DER/X.509 SAN/expiry --selftest.

// Adversarial RFC 1035 compression-pointer guard: rejects forward, self-loop, 2-node cycle,
// out-of-bounds target, truncated pointer bytes, and hop exhaustion.
/// DNS wire-format / resolver: std dns ptr cycle2 guard. params: (cur_off:int, next_off:int, prev_off:int, hops:int, max_hops:int, pkt_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ptr_cycle2_guard(cur_off:int, next_off:int, prev_off:int, hops:int, max_hops:int, pkt_len:int) -> int =
  (next_off == prev_off || next_off == cur_off) ? 0 :
  std_dns_ptr_loop_guard(cur_off, next_off, hops, max_hops, pkt_len);

// RFC 1035 §2.3.3 case-insensitive ASCII label byte comparison.
/// DNS wire-format / resolver: std dns label case eq. params: (b0:int, b1:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_label_case_eq(b0:int, b1:int) -> int =
  let l0 = (b0 >= 65 && b0 <= 90) ? (b0 + 32) : b0 in
  let l1 = (b1 >= 65 && b1 <= 90) ? (b1 + 32) : b1 in
  (l0 == l1) ? 1 : 0;
// RFC 4035 DNSSEC AD (0x0020=32) & CD (0x0010=16) header flags validator.
// When require_ad==1, requires AD=1 and rejects CD=1 (checking disabled).
/// DNS wire-format / resolver: std dns dnssec flags ok. params: (flags:int, require_ad:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_dnssec_flags_ok(flags:int, require_ad:int) -> int =
  (require_ad == 0) ? 1 :
  (((flags & 16) == 0) && ((flags & 32) != 0)) ? 1 : 0;

// RFC 4034 RRSIG signature validity window (inception <= now <= expiration).
/// DNS wire-format / resolver: std dns rrsig window ok. params: (inception:int, expiration:int, now:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_rrsig_window_ok(inception:int, expiration:int, now:int) -> int =
  (inception > expiration) ? 0 :
  (now >= inception && now <= expiration) ? 1 : 0;

// Overflow-safe RFC 1035 RR tail + rdlength bounds check (avoids cur_off + 10 + rdlen wrap).
/// DNS wire-format / resolver: std dns rr rdlen no overflow. params: (cur_off:int, rdlen:int, pkt_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_rr_rdlen_no_overflow(cur_off:int, rdlen:int, pkt_len:int) -> int =
  (cur_off < 12 || rdlen < 0 || rdlen > 65535 || pkt_len < 22) ? 0 :
  (cur_off > (pkt_len - 10)) ? 0 :
  (rdlen <= (pkt_len - (cur_off + 10))) ? 1 : 0;
// RFC 8659 CAA (rtype=257) minimal RDATA framing validator.
/// DNS wire-format / resolver: std dns caa rdata ok. params: (rtype:int, flags:int, tag_len:int, rdlen:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_caa_rdata_ok(rtype:int, flags:int, tag_len:int, rdlen:int) -> int =
  (rtype != 257 || flags < 0 || flags > 255) ? 0 :
  (tag_len < 1 || tag_len > 15 || rdlen < (2 + tag_len)) ? 0 : 1;

// RFC 2782 SRV (rtype=33) priority/weight/port & minimum target length validator.
/// DNS wire-format / resolver: std dns srv rdata ok. params: (rtype:int, priority:int, weight:int, port:int, rdlen:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_srv_rdata_ok(rtype:int, priority:int, weight:int, port:int, rdlen:int) -> int =
  (rtype != 33) ? 0 :
  (priority < 0 || priority > 65535 || weight < 0 || weight > 65535 || port < 0 || port > 65535) ? 0 :
  (rdlen >= 7) ? 1 : 0;

// RFC 9460 SVCB (rtype=64) / HTTPS (rtype=65) priority & minimum RDATA length validator.
/// DNS wire-format / resolver: std dns svcb rdata ok. params: (rtype:int, svc_priority:int, rdlen:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_svcb_rdata_ok(rtype:int, svc_priority:int, rdlen:int) -> int =
  ((rtype != 64 && rtype != 65) || svc_priority < 0 || svc_priority > 65535) ? 0 :
  (rdlen >= 3) ? 1 : 0;

// Modern DNSSEC RRSIG algorithm allowlist (RSASHA256=8, ECDSAP256=13, ECDSAP384=14, ED25519=15, ED448=16).
/// DNS wire-format / resolver: std dns rrsig alg ok. params: (alg:int, key_tag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_rrsig_alg_ok(alg:int, key_tag:int) -> int =
  (key_tag < 0 || key_tag > 65535) ? 0 :
  (alg == 8 || alg == 13 || alg == 14 || alg == 15 || alg == 16) ? 1 : 0;
// RFC 1035 MX (rtype=15) preference & minimum exchange length validator.
/// DNS wire-format / resolver: std dns mx rdata ok. params: (rtype:int, pref:int, rdlen:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_mx_rdata_ok(rtype:int, pref:int, rdlen:int) -> int =
  (rtype != 15 || pref < 0 || pref > 65535) ? 0 :
  (rdlen >= 3) ? 1 : 0;

// RFC 1035 TXT (rtype=16) single character-string chunk length (<=255) validator.
/// DNS wire-format / resolver: std dns txt chunk ok. params: (rtype:int, chunk_len:int, rdlen:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_txt_chunk_ok(rtype:int, chunk_len:int, rdlen:int) -> int =
  (rtype != 16 || chunk_len < 0 || chunk_len > 255) ? 0 :
  (rdlen >= (1 + chunk_len)) ? 1 : 0;

// RFC 1035 SOA (rtype=6) timer monotonicity/bounds validator.
/// DNS wire-format / resolver: std dns soa timers ok. params: (rtype:int, refresh:int, retry:int, expire:int, min_ttl:int); returns `int` (negative/`-1` on error or invalid input).
fn std_dns_soa_timers_ok(rtype:int, refresh:int, retry:int, expire:int, min_ttl:int) -> int =
  (rtype != 6 || refresh <= 0 || retry <= 0 || min_ttl < 0) ? 0 :
  (retry < refresh && expire >= refresh) ? 1 : 0;

// RFC 4034/4509/6605 DS digest-type allowlist: SHA-256 (2, 32B) and SHA-384 (4, 48B) only.
// Rejects deprecated SHA-1 (1) and GOST (3) fail-closed.
/// DNS wire-format / resolver: std dns ds digest ok. params: (digest_type:int, digest_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ds_digest_ok(digest_type:int, digest_len:int) -> int =
  (digest_type == 2 && digest_len == 32) ? 1 :
  (digest_type == 4 && digest_len == 48) ? 1 : 0;

// RFC 6698 TLSA (DANE, rtype=52): usage 0..3, selector 0..1, matching 1 (SHA-256, 32B) or 2 (SHA-384, 48B).
/// DNS wire-format / resolver: std dns tlsa rdata ok. params: (rtype:int, usage:int, selector:int, matching:int, rdlen:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tlsa_rdata_ok(rtype:int, usage:int, selector:int, matching:int, rdlen:int) -> int =
  (rtype != 52 || usage < 0 || usage > 3 || selector < 0 || selector > 1) ? 0 :
  (matching == 1 && rdlen == 35) ? 1 :
  (matching == 2 && rdlen == 51) ? 1 : 0;

// RFC 5155 / RFC 9276 NSEC3 (rtype=50) hash-iteration cap (<=150) rejecting DoS iteration counts fail-closed.
/// DNS wire-format / resolver: std dns nsec3 iter ok. params: (rtype:int, alg:int, iterations:int, salt_len:int, hash_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_nsec3_iter_ok(rtype:int, alg:int, iterations:int, salt_len:int, hash_len:int) -> int =
  (rtype != 50 || alg != 1 || hash_len != 20) ? 0 :
  (iterations < 0 || iterations > 150 || salt_len < 0 || salt_len > 255) ? 0 : 1;

// RFC 8659 CAA (rtype=257) policy validator: flags 0 or 128 (critical), tag_kind 1=issue/2=issuewild/3=iodef, val_len 1..255.
/// DNS wire-format / resolver: std dns caa policy ok. params: (rtype:int, flags:int, tag_kind:int, val_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_caa_policy_ok(rtype:int, flags:int, tag_kind:int, val_len:int) -> int =
  (rtype != 257 || (flags != 0 && flags != 128)) ? 0 :
  (tag_kind < 1 || tag_kind > 3 || val_len < 1 || val_len > 255) ? 0 : 1;

// RFC 9460 SVCB (64) / HTTPS (65) SvcParams bounds: AliasMode (priority==0) forbids SvcParams; ServiceMode bounds key_id & param_len.
/// DNS wire-format / resolver: std dns svcb param ok. params: (rtype:int, svc_priority:int, key_id:int, param_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_svcb_param_ok(rtype:int, svc_priority:int, key_id:int, param_len:int) -> int =
  ((rtype != 64 && rtype != 65) || svc_priority < 0 || svc_priority > 65535) ? 0 :
  (svc_priority == 0) ? (param_len == 0 ? 1 : 0) :
  (key_id < 0 || key_id > 65535 || param_len < 0 || param_len > 1024) ? 0 : 1;

// Pure-GS UDP SOCK_DGRAM syscall wrapper contract for effect(net_udp) (EF_NET_UDP=512).
// Compatible with Linux x86_64 socket(41): AF_INET(2)|AF_INET6(10), SOCK_DGRAM(2), proto 0|IPPROTO_UDP(17).
/// DNS wire-format / resolver: std dns udp sock req ok. params: (nr:int, domain:int, sock_type:int, proto:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_udp_sock_req_ok(nr:int, domain:int, sock_type:int, proto:int) -> int =
  (nr != 41 || (domain != 2 && domain != 10)) ? 0 :
  ((sock_type & 15) != 2 || (proto != 0 && proto != 17)) ? 0 : 1;

// Pure-GS UDP I/O syscall wrapper contract for effect(net_udp): sendto(44), recvfrom(45), close(3).
/// DNS wire-format / resolver: std dns udp io req ok. params: (nr:int, fd:int, buf_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_udp_io_req_ok(nr:int, fd:int, buf_len:int) -> int =
  (fd < 0) ? 0 :
  (nr == 3) ? ((buf_len == 0) ? 1 : 0) :
  ((nr == 44 || nr == 45) && buf_len >= 12 && buf_len <= 4096) ? 1 : 0;

// RFC 1035/6891 DNS wire-format header/TXID/EDNS0 payload-size bounds check.
/// DNS wire-format / resolver: std dns wire txid edns ok. params: (req_txid:int, resp_txid:int, qdcount:int, udp_payload:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_wire_txid_edns_ok(req_txid:int, resp_txid:int, qdcount:int, udp_payload:int) -> int =
  (req_txid < 0 || req_txid > 65535 || req_txid != resp_txid) ? 0 :
  (qdcount == 1 && udp_payload >= 512 && udp_payload <= 4096) ? 1 : 0;

// RFC 4034 DNSSEC RRSIG inception/expiration window with bounded clock skew (<=300s).
/// DNS wire-format / resolver: std dns rrsig skew window ok. params: (inception:int, expiration:int, now_ts:int, max_skew:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_rrsig_skew_window_ok(inception:int, expiration:int, now_ts:int, max_skew:int) -> int =
  (inception >= expiration || max_skew < 0 || max_skew > 300) ? 0 :
  ((now_ts + max_skew) >= inception && now_ts <= (expiration + max_skew)) ? 1 : 0;

// RFC 1035 compression pointer backward-only & bounded hop guard (prevents forward/self/deep loops).
/// DNS wire-format / resolver: std dns ptr backref ok. params: (cur_off:int, target_off:int, depth:int, max_depth:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ptr_backref_ok(cur_off:int, target_off:int, depth:int, max_depth:int) -> int =
  (cur_off < 12 || target_off < 12 || target_off >= cur_off) ? 0 :
  (max_depth <= 0 || max_depth > 8 || depth < 0 || depth >= max_depth) ? 0 : 1;

// RFC 6891 EDNS0 OPT (rtype=41) version==0, UDP payload 512..4096, and ext_rcode 0..255 check.
/// DNS wire-format / resolver: std dns edns0 opt ver ok. params: (rtype:int, version:int, udp_payload:int, ext_rcode:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_edns0_opt_ver_ok(rtype:int, version:int, udp_payload:int, ext_rcode:int) -> int =
  (rtype != 41 || version != 0) ? 0 :
  (udp_payload >= 512 && udp_payload <= 4096 && ext_rcode >= 0 && ext_rcode <= 255) ? 1 : 0;

// RFC 8945 TSIG time-fudge & HMAC MAC length guard (SHA-256=32B, SHA-384=48B; fudge<=300s).
/// DNS wire-format / resolver: std dns tsig time ok. params: (time_signed:int, fudge:int, now_ts:int, mac_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tsig_time_ok(time_signed:int, fudge:int, now_ts:int, mac_len:int) -> int =
  (fudge < 0 || fudge > 300 || (mac_len != 32 && mac_len != 48)) ? 0 :
  (now_ts >= (time_signed - fudge) && now_ts <= (time_signed + fudge)) ? 1 : 0;

// RFC 8624 DNSKEY/DS algorithm policy: proto==3, zone-key flag (256), modern algs {8,13,14,15,16} only.
/// DNS wire-format / resolver: std dns alg policy ok. params: (alg:int, flags:int, proto:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_alg_policy_ok(alg:int, flags:int, proto:int) -> int =
  (proto != 3 || (flags & 256) == 0) ? 0 :
  (alg == 8 || alg == 13 || alg == 14 || alg == 15 || alg == 16) ? 1 : 0;

// RFC 8467 DoT (1) / DoH (2) ALPN + block-padding framing bounds (128B query, 468B response).
/// DNS wire-format / resolver: std dns dot doh pad ok. params: (alpn_kind:int, msg_len:int, pad_block:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_dot_doh_pad_ok(alpn_kind:int, msg_len:int, pad_block:int) -> int =
  ((alpn_kind != 1 && alpn_kind != 2) || (pad_block != 128 && pad_block != 468)) ? 0 :
  (msg_len >= 12 && msg_len <= 65535 && (msg_len % pad_block) == 0) ? 1 : 0;

// RFC 8482 QTYPE=ANY (255) / AXFR (252) / IXFR (251) policy denial guard.
/// DNS wire-format / resolver: std dns qtype policy ok. params: (qtype:int, is_zone_transfer:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_qtype_policy_ok(qtype:int, is_zone_transfer:int) -> int =
  (is_zone_transfer != 0 || qtype == 255 || qtype == 252 || qtype == 251) ? 0 :
  (qtype >= 1 && qtype <= 65535) ? 1 : 0;

// RFC 6891 EDNS0 UDP payload (512..4096), version==0 & DO-bit (32768) only in OPT flags.
/// DNS wire-format / resolver: std dns edns0 do ver ok. params: (udp_payload:int, opt_flags:int, version:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_edns0_do_ver_ok(udp_payload:int, opt_flags:int, version:int) -> int =
  (version != 0 || udp_payload < 512 || udp_payload > 4096) ? 0 :
  ((opt_flags & 32767) == 0 && opt_flags >= 0 && opt_flags <= 65535) ? 1 : 0;

// RFC 9460 SVCB (64) / HTTPS (65) ServiceMode ALPN parameter list bounds check.
/// DNS wire-format / resolver: std dns svcb alpn ok. params: (rtype:int, svc_priority:int, alpn_count:int, alpn_total_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_svcb_alpn_ok(rtype:int, svc_priority:int, alpn_count:int, alpn_total_len:int) -> int =
  ((rtype != 64 && rtype != 65) || svc_priority <= 0 || svc_priority > 65535) ? 0 :
  (alpn_count >= 1 && alpn_count <= 8 && alpn_total_len >= 2 && alpn_total_len <= 255) ? 1 : 0;

// RFC 8659 CAA critical/tag/issue policy: critical unknown tag fails closed; tag_kind 1=issue, 2=issuewild, 3=iodef.
/// DNS wire-format / resolver: std dns caa crit issue ok. params: (flags:int, tag_kind:int, is_wild:int, has_known_tag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_caa_crit_issue_ok(flags:int, tag_kind:int, is_wild:int, has_known_tag:int) -> int =
  (flags != 0 && flags != 128) ? 0 :
  (flags == 128 && has_known_tag == 0) ? 0 :
  (tag_kind < 1 || tag_kind > 3) ? 0 :
  (is_wild != 0 && tag_kind == 1) ? 0 : 1;

// RFC 6698 TLSA DANE usage/selector/matching digest-length matrix (SHA-256=32B, SHA-384=48B).
/// DNS wire-format / resolver: std dns tlsa dane matrix ok. params: (usage:int, selector:int, matching:int, digest_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tlsa_dane_matrix_ok(usage:int, selector:int, matching:int, digest_len:int) -> int =
  (usage < 0 || usage > 3 || selector < 0 || selector > 1) ? 0 :
  (matching == 1 && digest_len == 32) ? 1 :
  (matching == 2 && digest_len == 48) ? 1 : 0;

// RFC 4034/8624 DS/DNSKEY algorithm & digest policy pair check (SHA-256=2, SHA-384=4; modern algs).
/// DNS wire-format / resolver: std dns ds dnskey pair ok. params: (ds_alg:int, dk_alg:int, ds_digest:int, dk_flags:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ds_dnskey_pair_ok(ds_alg:int, dk_alg:int, ds_digest:int, dk_flags:int) -> int =
  (ds_alg != dk_alg || (dk_flags & 256) == 0) ? 0 :
  (ds_digest != 2 && ds_digest != 4) ? 0 :
  (ds_alg == 8 || ds_alg == 13 || ds_alg == 14 || ds_alg == 15 || ds_alg == 16) ? 1 : 0;

// RFC 9460 SVCB/HTTPS SvcPriority & ALPN/hint consistency check.
/// DNS wire-format / resolver: std dns svcb prio alpn ok. params: (svc_priority:int, alpn_len:int, has_ipv4hint:int, has_ipv6hint:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_svcb_prio_alpn_ok(svc_priority:int, alpn_len:int, has_ipv4hint:int, has_ipv6hint:int) -> int =
  (svc_priority < 0 || svc_priority > 65535 || alpn_len < 0 || alpn_len > 255) ? 0 :
  (svc_priority == 0) ? ((alpn_len == 0 && has_ipv4hint == 0 && has_ipv6hint == 0) ? 1 : 0) : 1;

// RFC 2782 SRV (33) / RFC 3403 NAPTR (35) priority-weight-port bounds check.
/// DNS wire-format / resolver: std dns naptr srv bounds ok. params: (rtype:int, prio_order:int, weight_pref:int, port:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_naptr_srv_bounds_ok(rtype:int, prio_order:int, weight_pref:int, port:int) -> int =
  (prio_order < 0 || prio_order > 65535 || weight_pref < 0 || weight_pref > 65535) ? 0 :
  (rtype == 33) ? ((port >= 1 && port <= 65535) ? 1 : 0) :
  (rtype == 35) ? ((port == 0) ? 1 : 0) : 0;

// RFC 6891 EDNS0 OPT (41) UDP payload size [512, 4096], ext_rcode=0, ver=0.
/// DNS wire-format / resolver: std dns edns0 udp size ok. params: (rtype:int, udp_payload:int, ext_rcode:int, ver:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_edns0_udp_size_ok(rtype:int, udp_payload:int, ext_rcode:int, ver:int) -> int =
  (rtype != 41 || ext_rcode != 0 || ver != 0) ? 0 :
  (udp_payload >= 512 && udp_payload <= 4096) ? 1 : 0;

// RFC 4034 DNSSEC RRSIG inception/expiration window & label-count bounds [1, 127].
/// DNS wire-format / resolver: std dns rrsig window labels ok. params: (inception:int, expiration:int, now_ts:int, labels:int); returns `int` (negative/`-1` on error or invalid input).
fn std_dns_rrsig_window_labels_ok(inception:int, expiration:int, now_ts:int, labels:int) -> int =
  (inception < 0 || expiration <= inception || labels < 1 || labels > 127) ? 0 :
  (now_ts >= inception && now_ts <= expiration) ? 1 : 0;

// RFC 9276 NSEC3 hash_alg=1 (SHA-1), iteration cap <=100, salt [0, 255], flags 0|1.
/// DNS wire-format / resolver: std dns nsec3 iter cap9276 ok. params: (hash_alg:int, iterations:int, salt_len:int, flags:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_nsec3_iter_cap9276_ok(hash_alg:int, iterations:int, salt_len:int, flags:int) -> int =
  (hash_alg != 1 || iterations < 0 || iterations > 100) ? 0 :
  (salt_len >= 0 && salt_len <= 255 && (flags == 0 || flags == 1)) ? 1 : 0;

// RFC 1035 QNAME/label length & compression-pointer loop cap (max_hops <= 8).
/// DNS wire-format / resolver: std dns qname ptr loop ok. params: (qname_len:int, label_len:int, ptr_hops:int, max_hops:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_qname_ptr_loop_ok(qname_len:int, label_len:int, ptr_hops:int, max_hops:int) -> int =
  (qname_len < 1 || qname_len > 255 || label_len < 1 || label_len > 63) ? 0 :
  (max_hops >= 1 && max_hops <= 8 && ptr_hops >= 0 && ptr_hops <= max_hops) ? 1 : 0;

// RFC 6891 OPT (41) pseudo-RR root-owner enforcement (owner_len==0) & rdlen bounds.
/// DNS wire-format / resolver: std dns opt root owner ok. params: (rtype:int, owner_len:int, rdlen:int, max_rdlen:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_opt_root_owner_ok(rtype:int, owner_len:int, rdlen:int, max_rdlen:int) -> int =
  (rtype != 41 || owner_len != 0 || max_rdlen < 0 || max_rdlen > 4096) ? 0 :
  (rdlen >= 0 && rdlen <= max_rdlen) ? 1 : 0;

// DNS CNAME chain depth cap (<=8) & loop guard.
/// DNS wire-format / resolver: std dns cname depth ok. params: (cname_hops:int, max_hops:int, loop_detected:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_cname_depth_ok(cname_hops:int, max_hops:int, loop_detected:int) -> int =
  (loop_detected != 0 || max_hops < 1 || max_hops > 8) ? 0 :
  (cname_hops >= 0 && cname_hops <= max_hops) ? 1 : 0;

// RFC 2308 SOA negative-cache TTL bounds: min(soa_ttl, soa_minimum) in [0, max_ncache].
/// DNS wire-format / resolver: std dns soa ncache ttl ok. params: (soa_ttl:int, soa_minimum:int, max_ncache:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_soa_ncache_ttl_ok(soa_ttl:int, soa_minimum:int, max_ncache:int) -> int =
  (soa_ttl < 0 || soa_minimum < 0 || max_ncache < 1 || max_ncache > 86400) ? 0 :
  let eff = (soa_ttl < soa_minimum) ? soa_ttl : soa_minimum in
  (eff <= max_ncache) ? 1 : 0;

// RFC 2782 SRV priority/weight/port & target length bounds.
/// DNS wire-format / resolver: std dns srv weight port ok. params: (priority:int, weight:int, port:int, target_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_srv_weight_port_ok(priority:int, weight:int, port:int, target_len:int) -> int =
  (priority < 0 || priority > 65535 || weight < 0 || weight > 65535) ? 0 :
  (port >= 1 && port <= 65535 && target_len >= 1 && target_len <= 255) ? 1 : 0;

// RFC 8659 CAA flag/tag/value length & critical-known guard.
/// DNS wire-format / resolver: std dns caa flag tag ok. params: (flags:int, tag_len:int, val_len:int, is_crit_known:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_caa_flag_tag_ok(flags:int, tag_len:int, val_len:int, is_crit_known:int) -> int =
  (flags != 0 && flags != 128) ? 0 :
  (flags == 128 && is_crit_known != 1) ? 0 :
  (tag_len >= 1 && tag_len <= 15 && val_len >= 0 && val_len <= 255) ? 1 : 0;

// RFC 6698 TLSA DANE usage/selector/matching bounds (0=exact, 1=SHA-256 32B, 2=SHA-384 48B).
/// DNS wire-format / resolver: std dns tlsa dane bounds ok. params: (usage:int, selector:int, matching:int, data_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tlsa_dane_bounds_ok(usage:int, selector:int, matching:int, data_len:int) -> int =
  (usage < 0 || usage > 3 || selector < 0 || selector > 1) ? 0 :
  (matching == 0) ? ((data_len >= 1 && data_len <= 4096) ? 1 : 0) :
  (matching == 1) ? ((data_len == 32) ? 1 : 0) :
  (matching == 2) ? ((data_len == 48) ? 1 : 0) : 0;

// RFC 6672 DNAME synthesis length (<=255) & loop guard (<=8).
/// DNS wire-format / resolver: std dns dname synth ok. params: (orig_len:int, target_len:int, synth_hops:int, loop_flag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_dname_synth_ok(orig_len:int, target_len:int, synth_hops:int, loop_flag:int) -> int =
  (loop_flag != 0 || synth_hops < 0 || synth_hops > 8) ? 0 :
  (orig_len >= 1 && orig_len <= 255 && target_len >= 1 && target_len <= 255) ? 1 : 0;

// RFC 8659 CAA flags (0|128), tag_kind (1=issue, 2=issuewild, 3=iodef), value [0, 255].
/// DNS wire-format / resolver: std dns caa ftv bounds ok. params: (flags:int, tag_kind:int, val_len:int, crit_known:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_caa_ftv_bounds_ok(flags:int, tag_kind:int, val_len:int, crit_known:int) -> int =
  (flags != 0 && flags != 128) ? 0 :
  (flags == 128 && crit_known != 1) ? 0 :
  (tag_kind >= 1 && tag_kind <= 3 && val_len >= 0 && val_len <= 255) ? 1 : 0;

// RFC 3403 NAPTR order/preference [0, 65535] & flags length/validity bounds.
/// DNS wire-format / resolver: std dns naptr opf bounds ok. params: (order:int, pref:int, flags_len:int, flags_valid:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_naptr_opf_bounds_ok(order:int, pref:int, flags_len:int, flags_valid:int) -> int =
  (order < 0 || order > 65535 || pref < 0 || pref > 65535) ? 0 :
  (flags_valid == 1 && flags_len >= 0 && flags_len <= 4) ? 1 : 0;

// RFC 9460 SVCB (64) / HTTPS (65) priority/target/ALPN params bounds.
/// DNS wire-format / resolver: std dns svcb https bounds ok. params: (rtype:int, priority:int, target_len:int, alpn_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_svcb_https_bounds_ok(rtype:int, priority:int, target_len:int, alpn_len:int) -> int =
  ((rtype != 64 && rtype != 65) || priority < 0 || priority > 65535) ? 0 :
  (target_len < 0 || target_len > 255 || alpn_len < 0 || alpn_len > 255) ? 0 :
  (priority == 0) ? ((alpn_len == 0) ? 1 : 0) : 1;

// RFC 4034/8624 DS algorithm & digest-type/length bounds (SHA-256=32B, SHA-384=48B).
/// DNS wire-format / resolver: std dns ds digest len ok. params: (alg:int, digest_type:int, digest_len:int, key_tag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ds_digest_len_ok(alg:int, digest_type:int, digest_len:int, key_tag:int) -> int =
  (key_tag < 0 || key_tag > 65535) ? 0 :
  (alg != 8 && alg != 13 && alg != 14 && alg != 15 && alg != 16) ? 0 :
  (digest_type == 2 && digest_len == 32) ? 1 :
  (digest_type == 4 && digest_len == 48) ? 1 : 0;

// RFC 4034 DNSKEY flags(256|257), protocol(3), modern alg & key length [32, 512].
/// DNS wire-format / resolver: std dns dnskey fpa bounds ok. params: (flags:int, protocol:int, alg:int, key_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_dnskey_fpa_bounds_ok(flags:int, protocol:int, alg:int, key_len:int) -> int =
  (protocol != 3 || (flags != 256 && flags != 257)) ? 0 :
  (alg != 8 && alg != 13 && alg != 14 && alg != 15 && alg != 16) ? 0 :
  (key_len >= 32 && key_len <= 512) ? 1 : 0;

// RFC 4035 RRSIG inception/expiration window & label-count bounds [1, 127].
/// DNS wire-format / resolver: std dns rrsig 4035 window ok. params: (inc:int, exp:int, now_ts:int, labels:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_rrsig_4035_window_ok(inc:int, exp:int, now_ts:int, labels:int) -> int =
  (inc < 0 || exp <= inc || labels < 1 || labels > 127) ? 0 :
  (now_ts >= inc && now_ts <= exp) ? 1 : 0;

// RFC 5155 NSEC3 hash_alg(1), flags(0|1), iterations [0, 150], salt_len [0, 255].
/// DNS wire-format / resolver: std dns nsec3 5155 bounds ok. params: (hash_alg:int, flags:int, iterations:int, salt_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_nsec3_5155_bounds_ok(hash_alg:int, flags:int, iterations:int, salt_len:int) -> int =
  (hash_alg != 1 || (flags != 0 && flags != 1)) ? 0 :
  (iterations >= 0 && iterations <= 150 && salt_len >= 0 && salt_len <= 255) ? 1 : 0;

// Reverse arpanet PTR label-depth bounds (IPv4=6 labels, IPv6=34 labels, target [1, 255]).
/// DNS wire-format / resolver: std dns ptr arpa depth ok. params: (family:int, label_cnt:int, target_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ptr_arpa_depth_ok(family:int, label_cnt:int, target_len:int) -> int =
  (target_len < 1 || target_len > 255) ? 0 :
  (family == 4 && label_cnt == 6) ? 1 :
  (family == 6 && label_cnt == 34) ? 1 : 0;

// RFC 1035 TXT chunk-length <=255 bounds.
/// DNS wire-format / resolver: std dns txt chunk 1035 ok. params: (chunk_cnt:int, max_chunk:int, total_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_txt_chunk_1035_ok(chunk_cnt:int, max_chunk:int, total_len:int) -> int =
  (chunk_cnt < 1 || chunk_cnt > 255) ? 0 :
  (max_chunk >= 0 && max_chunk <= 255 && total_len >= 0 && total_len <= 65535) ? 1 : 0;

// RFC 7505 MX preference & null-MX (pref=0, exch_len=0) guard.
/// DNS wire-format / resolver: std dns mx rfc7505 ok. params: (pref:int, exch_len:int, is_null_mx:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_mx_rfc7505_ok(pref:int, exch_len:int, is_null_mx:int) -> int =
  (pref < 0 || pref > 65535) ? 0 :
  (is_null_mx == 1) ? ((pref == 0 && exch_len == 0) ? 1 : 0) :
  (exch_len >= 1 && exch_len <= 255) ? 1 : 0;

// RFC 8659 CAA flags(0|128), tag_len [1, 15], val_len [0, 255].
/// DNS wire-format / resolver: std dns caa 8659 taglen ok. params: (flags:int, tag_len:int, val_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_caa_8659_taglen_ok(flags:int, tag_len:int, val_len:int) -> int =
  (flags != 0 && flags != 128) ? 0 :
  (tag_len >= 1 && tag_len <= 15 && val_len >= 0 && val_len <= 255) ? 1 : 0;

// RFC 2782 SRV priority/weight [0, 65535], port [1, 65535], target [1, 255].
/// DNS wire-format / resolver: std dns srv 2782 pwp ok. params: (priority:int, weight:int, port:int, target_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_srv_2782_pwp_ok(priority:int, weight:int, port:int, target_len:int) -> int =
  (priority < 0 || priority > 65535 || weight < 0 || weight > 65535) ? 0 :
  (port >= 1 && port <= 65535 && target_len >= 1 && target_len <= 255) ? 1 : 0;

// RFC 4034 DS key_tag [0, 65535], alg allowlist & SHA-256/384 digest length.
/// DNS wire-format / resolver: std dns ds 4034 kt alg ok. params: (key_tag:int, alg:int, dig_type:int, dig_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_ds_4034_kt_alg_ok(key_tag:int, alg:int, dig_type:int, dig_len:int) -> int =
  (key_tag < 0 || key_tag > 65535) ? 0 :
  (alg != 8 && alg != 13 && alg != 14 && alg != 15 && alg != 16) ? 0 :
  (dig_type == 2 && dig_len == 32) ? 1 :
  (dig_type == 4 && dig_len == 48) ? 1 : 0;

// RFC 6698 TLSA usage [0, 3], selector [0, 1], matching type 0/1/2 & assoc length.
/// DNS wire-format / resolver: std dns tlsa 6698 usm ok. params: (usage:int, selector:int, mtype:int, assoc_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_tlsa_6698_usm_ok(usage:int, selector:int, mtype:int, assoc_len:int) -> int =
  (usage < 0 || usage > 3 || selector < 0 || selector > 1) ? 0 :
  (mtype == 0) ? ((assoc_len >= 1 && assoc_len <= 4096) ? 1 : 0) :
  (mtype == 1) ? ((assoc_len == 32) ? 1 : 0) :
  (mtype == 2) ? ((assoc_len == 48) ? 1 : 0) : 0;

// RFC 9460 SVCB/HTTPS SvcPriority [0, 65535], AliasMode forbids params, target bounds.
/// DNS wire-format / resolver: std dns svcb 9460 prio ok. params: (svc_prio:int, target_len:int, has_params:int, is_https:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_svcb_9460_prio_ok(svc_prio:int, target_len:int, has_params:int, is_https:int) -> int =
  (svc_prio < 0 || svc_prio > 65535 || (has_params != 0 && has_params != 1) || (is_https != 0 && is_https != 1)) ? 0 :
  (svc_prio == 0) ? ((has_params == 0 && target_len >= 1 && target_len <= 255) ? 1 : 0) :
  (target_len >= 0 && target_len <= 255) ? 1 : 0;

// RFC 9460 SVCB/HTTPS SvcParams strict ascending key order & value length [0, 1024].
/// DNS wire-format / resolver: std dns svcb 9460 keyorder ok. params: (prev_key:int, cur_key:int, val_len:int, param_cnt:int); returns `int` (negative/`-1` on error or invalid input).
fn std_dns_svcb_9460_keyorder_ok(prev_key:int, cur_key:int, val_len:int, param_cnt:int) -> int =
  (param_cnt < 1 || param_cnt > 32) ? 0 :
  (prev_key < -1 || prev_key > 65534 || cur_key < 0 || cur_key > 65535) ? 0 :
  (cur_key <= prev_key) ? 0 :
  (val_len >= 0 && val_len <= 1024) ? 1 : 0;

// RFC 3403 NAPTR order/pref [0, 65535], flag_code {0="",1=s,2=a,3=u,4=p}, svc_len [0, 255].
/// DNS wire-format / resolver: std dns naptr 3403 opf ok. params: (order:int, pref:int, flag_code:int, svc_len:int); returns `int` (negative/`-1` on error or invalid input).
fn std_dns_naptr_3403_opf_ok(order:int, pref:int, flag_code:int, svc_len:int) -> int =
  (order < 0 || order > 65535 || pref < 0 || pref > 65535) ? 0 :
  (flag_code < 0 || flag_code > 4) ? 0 :
  (svc_len >= 0 && svc_len <= 255) ? 1 : 0;

// RFC 4255/6594/7479 SSHFP alg {1=RSA,2=DSA,3=ECDSA,4=Ed25519}, fp_type 1(SHA-1=20B)/2(SHA-256=32B).
/// DNS wire-format / resolver: std dns sshfp 4255 afp ok. params: (alg:int, fp_type:int, fp_len:int); returns `int` (pure/deterministic contract; check caller bounds).
fn std_dns_sshfp_4255_afp_ok(alg:int, fp_type:int, fp_len:int) -> int =
  (alg < 1 || alg > 4) ? 0 :
  (fp_type == 1) ? ((fp_len == 20) ? 1 : 0) :
  (fp_type == 2) ? ((fp_len == 32) ? 1 : 0) : 0;

// --- Mission 4.2: zero-copy DNS packet truncation & QNAME bounds checks (std/slice) ---
// Validates 12-byte RFC 1035 DNS header presence and bounded section counts.
// Returns 0 on OK, -22 on invalid ptr/len, -70 on truncated packet (<12 B), -71 on insane counts.
/// DNS wire-format / resolver: std dns pkt hdr check. params: (ptr:int, len:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [net dns] std dns pkt hdr check. Params: (ptr, len). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_dns_pkt_hdr_check(ptr:int, len:int) -> int =
  ptr <= 0 || len < 0 ? (0 - 22) :
  len < 12 ? (0 - 70) :
  let qd = std_bin_get_u16_be(ptr, 4) in
  let an = std_bin_get_u16_be(ptr, 6) in
  let ns = std_bin_get_u16_be(ptr, 8) in
  let ar = std_bin_get_u16_be(ptr, 10) in
  (qd > 64 || an > 256 || ns > 256 || ar > 256) ? (0 - 71) :
  ((qd + an + ns + ar) * 5 > len) ? (0 - 70) : 0;

// Validates a DNS QNAME starting at `off` in [ptr, ptr+len) against RFC 1035 truncation,
// label length <= 63, total name length <= 255, and compression pointer bounds.
// State packed: (pos << 16) | (done << 8) | err
// Returns end offset (>0) on OK, or negative error (-22, -70 truncated, -72 bad label, -73 bad ptr).
/// DNS wire-format / resolver: std dns qname step. params: (st:int, i:int, ptr:int, len:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [net dns] std dns qname step. Params: (st, i, ptr, len). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_dns_qname_step(st:int, i:int, ptr:int, len:int) -> int =
  let err = st & 255 in
  let done = (st >> 8) & 1 in
  (err != 0 || done == 1) ? st :
  let pos = (st >> 16) & 65535 in
  pos >= len ? ((pos << 16) | 70) :
  let lab = bslice_read_u8(ptr, len, pos) in
  lab == 0 ? (((pos + 1) << 16) | 256) :
  (lab & 192) == 192 ? (
    pos + 1 >= len ? ((pos << 16) | 70) :
    let target = ((lab & 63) << 8) | bslice_read_u8(ptr, len, pos + 1) in
    (target >= pos || target < 12) ? ((pos << 16) | 73) : (((pos + 2) << 16) | 256)
  ) :
  (lab > 63 || pos + 1 + lab > len) ? ((pos << 16) | 72) :
  (((pos + 1 + lab) << 16));

/// DNS wire-format / resolver: std dns qname bounds check. params: (ptr:int, len:int, off:int); returns `int` (pure/deterministic contract; check caller bounds).
/// [net dns] std dns qname bounds check. Params: (ptr, len, off). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn std_dns_qname_bounds_check(ptr:int, len:int, off:int) -> int =
  (ptr <= 0 || len < 12 || off < 12 || off >= len) ? (0 - 22) :
  let st = iterate(std_dns_qname_step, 128, off << 16, ptr, len) in
  let err = st & 255 in
  let done = (st >> 8) & 1 in
  let endp = (st >> 16) & 65535 in
  err != 0 ? (0 - err) :
  done != 1 ? (0 - 70) :
  (endp - off > 255) ? (0 - 72) : endp;
// === end std/dns.gs ===

// === begin std/dns_hdr_flags.gs ===
// std/dns_hdr_flags.gs — RFC 1035/6891 DNS 12-Byte Header Flags Contract (Pure-GS)
// Validates avail >= 12, opcode in {0,1,2,4,5}, Z reserved bits (bits 6..4) == 0,
// and rcode in 0..15.

/// DNS wire-format / resolver: dns flags validate. params: (flags: int, avail: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_flags_validate(flags: int, avail: int) -> int =
  let opcode = (flags >> 11) & 15 in
  let z = (flags >> 4) & 7 in
  let rcode = flags & 15 in
  avail < gs_c_12() ? gs_hdr_err1() :
  ((opcode != 0 && opcode != 1 && opcode != 2 && opcode != 4 && opcode != 5) ? gs_hdr_err2() :
  (z != 0 ? gs_hdr_err3() :
  ((rcode < 0 || rcode > 15) ? gs_hdr_err4() : gs_hdr_ok())));
// === end std/dns_hdr_flags.gs ===

// === begin std/dns_rr_parse.gs ===
// std/dns_rr_parse.gs — RFC 1035 DNS Resource Record Fixed-Tail Contract (Pure-GS)
// Validates class IN(1)/CH(3)/ANY(255), TTL in [0..604800], A rdlen==4, AAAA rdlen==16, fits avail.

/// DNS wire-format / resolver: dnsrr validate. params: (rtype: int, rclass: int, ttl: int, rdlen: int, avail: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dnsrr_validate(rtype: int, rclass: int, ttl: int, rdlen: int, avail: int) -> int =
  rclass != 1 && rclass != 3 && rclass != 255 ? gs_hdr_err1() :
  (ttl < 0 || ttl > 604800 ? gs_hdr_err2() :
  (rdlen < 0 || avail < 10 + rdlen ? gs_hdr_err4() :
  (rtype == 1 && rdlen != 4 ? gs_hdr_err3() :
  (rtype == 28 && rdlen != 16 ? gs_hdr_err3() : gs_hdr_ok()))));
// === end std/dns_rr_parse.gs ===

// === begin std/dns_wire.gs ===
// std/dns_wire.gs — RFC 1035 DNS wire-format label/name & pointer loop guard (S1-native pure GS)
// zero heap, label<=63, name<=255, rejects forward/cyclic pointers, max_jumps=16.

/// DNS wire-format / resolver: dns max label. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_max_label() -> int = 63;
/// DNS wire-format / resolver: dns max name. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_max_name() -> int = 255;

/// DNS wire-format / resolver: dns label len ok. params: (n: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_label_len_ok(n: int) -> int =
  (n >= 1 && n <= dns_max_label()) ? 1 : 0;

/// DNS wire-format / resolver: dns name len ok. params: (n: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_name_len_ok(n: int) -> int =
  (n >= 0 && n <= dns_max_name()) ? 1 : 0;

/// DNS wire-format / resolver: dns ptr is backward. params: (cur_off: int, target_off: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_ptr_is_backward(cur_off: int, target_off: int) -> int =
  (target_off >= 0 && target_off < cur_off) ? 1 : 0;

/// DNS wire-format / resolver: dns jump count ok. params: (jumps: int); returns `int` (pure/deterministic contract; check caller bounds).
fn dns_jump_count_ok(jumps: int) -> int =
  (jumps >= 0 && jumps <= 16) ? 1 : 0;
// === end std/dns_wire.gs ===

/// Restored Wave 7 (dfaee1897): DNS capacity status code.
fn std_dns_status_capacity() -> int = 3;

/// Restored Wave 9 PQC-safe std helper `dns_header_bytes`.
fn dns_header_bytes() -> int = 12;
