// apps/pure-gs/edge-proxy/main.gs — Phase 2.6c Dogfooding #1
// Pure-GS zero-libc Edge-Proxy Daemon Core (mcp-webagents / myvpn bridge).
// Composes std/io_contract, std/net_contract, std/http_contract, std/http_service,
// std/kv_wal, std/schema, and fail-closed effect(...) self-sandboxing.
//
// Compile-time invariants:
//   - Zero libc, zero dynamic allocations, zero ambient FS/PROC effects in core policy engine
//   - Every external boundary validated fail-closed with explicit non-zero error codes
//   - Pure expression-form (Stage 1 compatible); DET=1, zero_libc=1
//   - Self-test returns 0 iff all 44 deterministic checks PASS

import "std/io_contract.gs";
import "std/net_contract.gs";
import "std/http_core.gs";
import "std/kv_wal_core.gs";
// std/schema removed in Phase 0.4f; scalar envelope checks aligned with std/schema_engine.gs limits below.
import "std/net_dns.gs";
import "std/net_tls.gs";
import "std/crypto_asn1_x509.gs";
import "std/crypto_aead_hash.gs";

// ---- Edge-proxy bounded limits & protocol constants ----
/// Return the 4-byte `EDGP` frame magic constant (`0x45444750`).
fn ep_magic() -> int = 1162102608;          // "EDGP" (0x45444750)
/// Return the supported edge-proxy protocol version (`1`).
fn ep_proto_ver() -> int = 1;
/// Return the maximum allowed EDGP frame size in bytes (64 KiB).
fn ep_max_frame_bytes() -> int = 65536;
/// Return the maximum allowed pending request queue depth (`256`).
fn ep_max_queue_depth() -> int = 256;
/// Return the maximum allowed upstream I/O timeout in milliseconds (`30000`).
fn ep_max_timeout_ms() -> int = 30000;
/// Return the maximum allowed HTTP request body size in bytes (1 MiB).
fn ep_max_body_bytes() -> int = 1048576;
/// Return the maximum allowed configuration key count (`64`).
fn ep_max_cfg_keys() -> int = 64;
/// Return the maximum allowed configuration nesting depth (`8`).
fn ep_max_cfg_depth() -> int = 8;
/// Return the dirty-byte threshold triggering a WAL checkpoint (1 MiB).
fn ep_wal_max_dirty_bytes() -> int = 1048576;
/// Return the record-count threshold triggering a WAL checkpoint (`4096`).
fn ep_wal_max_recs() -> int = 4096;

// ---- Route IDs ----
// 1 = GET /healthz
// 2 = POST /v1/frame        (mcp-webagents / myvpn framed envelope)
// 3 = POST /v1/config/check (std/schema config validation)
// 4 = POST /v1/proxy/bridge (bounded upstream bridge forwarding)
/// Return 1 if `route_id` is in the valid range `1..4`, else 0.
fn ep_route_valid(route_id: int) -> int =
  ((route_id >= 1) && (route_id <= 4)) ? 1 : 0;

// Returns HTTP status code (200=allow, 405=method mismatch, 404=unknown route)
/// Map `(route_id, method_id)` to an HTTP status code (`200`, `404`, or `405`).
fn ep_dispatch_route(route_id: int, method_id: int) -> int =
  (ep_route_valid(route_id) == 0) ? 404 :
  (route_id == 1) ? ((method_id == 1 || method_id == 2) ? 200 : 405) :
  (method_id == 3) ? 200 : 405;

// ---- Fail-closed effect policy gate ----
// Allowed effect mask for edge-proxy daemon:
//   EF_EXIT (1) | EF_NET_TCP (2) | EF_IO (4) | EF_TIME (8) = 15
// Forbidden: EF_FS_RW, EF_PROC (256), arbitrary exec/spawn
/// Return the bitmask of permitted runtime effects (`15`).
fn ep_allowed_effect_mask() -> int = 15;

/// Validate requested effect mask `req_mask` against `ep_allowed_effect_mask()`.
fn ep_check_effect_mask(req_mask: int) -> int =
  (req_mask < 0) ? 501 :
  ((req_mask & ep_allowed_effect_mask()) == req_mask) ? 0 : 501;

// ---- Frame envelope validator (magic, version, bounded length, flags) ----
// Error codes: 0=OK, 511=bad magic, 512=bad version, 513=bad len, 514=bad flags
/// Validate EDGP frame magic, version, length, availability, and flags.
fn ep_check_frame_envelope(magic: int, ver: int, frame_len: int, avail: int, flags: int) -> int =
  (magic != ep_magic()) ? 511 :
  (ver != ep_proto_ver()) ? 512 :
  ((frame_len <= 0) || (frame_len > avail) || (frame_len > ep_max_frame_bytes())) ? 513 :
  (flags != 0) ? 514 : 0;

// ---- Edge-proxy config validation aligned with std/schema_engine.gs limits ----
// fmt: 1=INI, 2=JSON, 3=YAML, 4=TOML, 5=ENV
/// Return the maximum schema payload bytes permitted for format `fmt`.
fn ep_schema_max_bytes(fmt: int) -> int =
  (fmt == 1) ? 65536 :
  (fmt == 2) ? 1048576 :
  (fmt == 3) ? 262144 :
  (fmt == 4) ? 262144 :
  (fmt == 5) ? 65536 : 0;

/// Return the maximum schema nesting depth permitted for format `fmt`.
fn ep_schema_max_depth(fmt: int) -> int =
  (fmt == 1) ? 2 :
  (fmt == 2) ? 32 :
  (fmt == 3) ? 16 :
  (fmt == 4) ? 8 :
  (fmt == 5) ? 1 : 0;

/// Return the maximum schema key count permitted for format `fmt`.
fn ep_schema_max_keys(fmt: int) -> int =
  (fmt == 1) ? 4096 :
  (fmt == 2) ? 16384 :
  (fmt == 3) ? 8192 :
  (fmt == 4) ? 4096 :
  (fmt == 5) ? 1024 : 0;

/// Check that integer `v` lies within `[lo, hi]`, returning 0 or error code `107`.
fn ep_schema_check_range(v: int, lo: int, hi: int) -> int =
  (v < lo || v > hi) ? 107 : 0;

/// Check that key count `keys` lies within `[lo, hi]`, returning 0 or error code `103`.
fn ep_schema_check_keys(keys: int, lo: int, hi: int) -> int =
  (keys < lo || keys > hi) ? 103 : 0;

/// Validate payload size, key count, nesting depth, and flags for schema format `fmt`.
fn ep_schema_validate(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags_and_err: int) -> int =
  let max_b = ep_schema_max_bytes(fmt) in
  (max_b == 0) ? 101 :
  (nbytes < 0 || avail < 0 || nbytes > avail || nbytes > max_b) ? 102 :
  (keys < 0 || keys > ep_schema_max_keys(fmt)) ? 103 :
  (depth < 0 || depth > ep_schema_max_depth(fmt)) ? 104 :
  (flags_and_err != 0) ? 105 : 0;

/// Validate edge-proxy configuration envelope against both schema and config bounds.
fn ep_validate_config(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags_and_err: int) -> int =
  let se = ep_schema_validate(fmt, nbytes, avail, keys, depth, flags_and_err) in
  (se != 0) ? se :
  let ke = ep_schema_check_keys(keys, 1, ep_max_cfg_keys()) in
  (ke != 0) ? ke :
  ep_schema_check_range(depth, 0, ep_max_cfg_depth());

// ---- Full HTTP ingress admission gate composing std/http_contract + std/net_contract ----
/// Validate HTTP ingress route, method, version, target length, and header limits.
fn ep_check_http_ingress(route_id: int, method_id: int, ver: int, target_len: int, hdr_count: int, hdr_bytes: int) -> int =
  let st = ep_dispatch_route(route_id, method_id) in
  (st != 200) ? st :
  let rl = httpc_check_request_line(method_id, ver, target_len, 0) in
  (rl != 0) ? rl :
  httpc_check_headers(hdr_count, hdr_bytes, 0);

// ---- Body + anti-smuggling + backpressure gate ----
/// Validate HTTP Content-Length / Transfer-Encoding framing and current queue depth.
fn ep_check_payload_and_load(method_id: int, has_cl: int, cl_count: int, cl_val: int, has_te: int, queue_depth: int) -> int =
  let fe = httpc_check_framing(has_cl, cl_count, cl_val, has_te, has_te) in
  (fe != 0) ? fe :
  let be = httpc_check_body(method_id, cl_val, ep_max_body_bytes(), 0) in
  (be != 0) ? be :
  netc_check_backpressure(queue_depth, ep_max_queue_depth(), ep_max_timeout_ms(), 0);

// ---- Upstream socket + I/O contract gate ----
/// Validate upstream socket fd, buffer length/capacity, timeout, and poll event flags.
fn ep_check_upstream_io(fd: int, rw_len: int, buf_cap: int, timeout_ms: int, events: int) -> int =
  (io_valid_buf_op(fd, rw_len, buf_cap) == 0) ? 521 :
  (io_valid_timeout_ms(timeout_ms) == 0) ? 522 :
  (io_valid_events_mask(events) == 0) ? 523 : 0;

// ---- HTTP/1.1 keep-alive lifecycle helpers (std/http_service) ----
/// Validate an HTTP connection state transition from `from_st` to `to_st`.
fn ep_http_step(from_st: int, to_st: int) -> int =
  std_http_svc_transition_ok(from_st, to_st);

/// Determine whether an HTTP connection remains keep-alive after a response.
fn ep_keepalive_next(ver: int, conn_close_hdr: int, resp_status: int, framing_ok: int, req_count: int) -> int =
  (std_http_svc_keepalive_allowed(ver, conn_close_hdr, resp_status, framing_ok, req_count, std_http_svc_max_keepalive_reqs()) == 1)
    ? 6
    : 7;

// ---- Bounded mmap-friendly WAL helpers (std/kv_wal) ----
/// Compute the aligned total WAL record size in bytes for `(op_type, key_len, val_len)`.
fn ep_wal_record_size(op_type: int, key_len: int, val_len: int) -> int =
  let raw = std_kv_wal_rec_total_bytes(op_type, key_len, val_len) in
  (raw < 0) ? (0 - 1) : std_kv_wal_rec_aligned_bytes(raw);

/// Check whether appending a WAL record at `offset` stays within `file_size`.
fn ep_wal_append_ok(offset: int, op_type: int, key_len: int, val_len: int, file_size: int) -> int =
  let aligned = ep_wal_record_size(op_type, key_len, val_len) in
  (aligned <= 0) ? 0 : std_kv_wal_mmap_offset_valid(offset, aligned, file_size);

/// Return 1 if dirty WAL bytes or record count warrants a checkpoint.
fn ep_wal_checkpoint_due(dirty_bytes: int, rec_count: int) -> int =
  std_kv_wal_should_checkpoint(dirty_bytes, ep_wal_max_dirty_bytes(), rec_count, ep_wal_max_recs());

// ---- Graceful drain/shutdown state transitions ----
/// Validate a graceful-drain state transition into draining or closed states.
fn ep_drain_step(cur_st: int, next_st: int) -> int =
  ((next_st == 6) || (next_st == 0))
    ? netc_check_transition(cur_st, next_st)
    : 302;

/// Compute remaining queue depth after draining `batch` items, or -1 if invalid.
fn ep_drain_queue_step(depth: int, batch: int) -> int =
  (depth < 0 || batch <= 0 || depth > ep_max_queue_depth()) ? (0 - 1) :
  (depth <= batch ? 0 : (depth - batch));

// ---- DNS upstream query & pointer-loop guard (std/dns, RFC 1035) ----
/// Validate DNS upstream header flags, section counts, query type/class, and name length.
fn ep_check_dns_upstream(flags: int, counts_p: int, qtype: int, qclass: int, name_len: int, avail: int) -> int =
  let qdcount = (counts_p >> 16) & 65535 in
  let ancount = counts_p & 65535 in
  let hr = std_dns_header_valid(flags, qdcount, ancount, 0, 0, avail) in
  (hr != 0) ? hr :
  std_dns_question_valid(qtype, qclass, name_len, avail);

/// Validate DNS compression pointer jumps and resource record RDATA bounds.
fn ep_check_dns_ptr_and_rdata(cur_off: int, target_off: int, jumps_pkt: int, rtype_cls: int, ttl: int, rdlen_avail: int) -> int =
  let jumps = (jumps_pkt >> 32) & 4294967295 in
  let pkt_len = jumps_pkt & 4294967295 in
  let rtype = (rtype_cls >> 16) & 65535 in
  let rclass = rtype_cls & 65535 in
  let rdlen = (rdlen_avail >> 32) & 4294967295 in
  let avail = rdlen_avail & 4294967295 in
  (std_dns_ptr_step_valid(cur_off, target_off, jumps, pkt_len) == 0) ? 611 :
  std_dns_rdata_bounds_ok(rtype, rclass, ttl, rdlen, avail);

// ---- TLS 1.3 record framing, epoch & nonce sequence guard (std/tls_record, RFC 8446) ----
/// Validate TLS record content type, legacy version, length, epoch transition, and sequence.
fn ep_check_tls_ingress(ctype: int, legacy_ver: int, rec_len: int, avail: int, epochs_p: int, seq: int) -> int =
  let from_epoch = (epochs_p >> 16) & 65535 in
  let to_epoch = epochs_p & 65535 in
  (std_tls_epoch_transition_ok(from_epoch, to_epoch) == 0) ? 621 :
  std_tls_frame_check(ctype, legacy_ver, rec_len, avail, to_epoch, seq);

// Map RFC 8446 alert to proxy action status (200=close_ok, 100=warn, 502=fatal_upstream, 400=unknown)
/// Map a TLS alert `(level, desc)` class to an edge-proxy handling status code.
fn ep_tls_alert_action(level: int, desc: int) -> int =
  let cls = std_tls_alert_class(level, desc) in
  (cls == 0) ? 200 :
  (cls == 1) ? 100 :
  (cls >= 2 && cls <= 6) ? 502 : 400;

// ---- X.509 TBSCertificate, validity window & SAN wildcard guard (std/x509_tbs, RFC 5280/6125) ----
// Error codes: 0=OK, 631=expired/not-yet-valid, 632=invalid SAN wildcard, else x509_tbs_check rc
/// Validate X.509 certificate version, serial length, validity window, and SPKI size.
fn ep_check_x509_cert(ver_ser: int, not_before: int, not_after: int, now_ts: int,
                      spki_ext_tlv: int, san_p: int) -> int =
  let ver = (ver_ser >> 32) & 4294967295 in
  let serial_len = ver_ser & 4294967295 in
  let spki_len = (spki_ext_tlv >> 40) & 8388607 in
  let has_ext = (spki_ext_tlv >> 39) & 1 in
  let tlv_tag = (spki_ext_tlv >> 31) & 255 in
  let tlv_hdr = (spki_ext_tlv >> 23) & 255 in
  let tlv_avail = spki_ext_tlv & 8388607 in
  let has_wc = (san_p >> 32) & 1 in
  let is_left = (san_p >> 31) & 1 in
  let dots = (san_p >> 16) & 255 in
  let label_len = san_p & 65535 in
  let rc = x509_tbs_check((ver << 1) | has_ext, serial_len, not_before, not_after, spki_len, (tlv_tag << 40) | (tlv_hdr << 32) | tlv_avail) in
  (rc != 0) ? rc :
  ((now_ts < not_before || now_ts > not_after) ? 631 :
   (x509_san_wildcard_ok(has_wc, is_left, dots, label_len) == 0 ? 632 : 0));

/// Validate calendar fields `(year, month, day, hour, min, sec)` of an X.509 timestamp.
fn ep_check_x509_validity_date(year: int, month: int, day: int, hour: int, min: int, sec: int) -> int =
  x509_time_fields_ok(year, month, day, hour, min, sec);

// ---- Unified ingress decision chain: DNS -> TLS -> X.509 -> HTTP -> KV WAL -> Schema ----
// Returns 0 on full allow, or stage-coded rejection (701..706) in strict fail-closed order.
/// Combine DNS, TLS, X.509, HTTP, WAL, and schema return codes into one ingress verdict.
fn ep_ingress_decide(dns_rc: int, tls_rc: int, x509_rc: int, http_rc: int, wal_rc: int, schema_rc: int) -> int =
  (dns_rc != 0) ? 701 :
  (tls_rc != 0) ? 702 :
  (x509_rc != 0) ? 703 :
  (http_rc != 0) ? 704 :
  (wal_rc != 0) ? 705 :
  (schema_rc != 0) ? 706 : 0;

// ---- TLS 1.3 handshake, key-schedule, anti-replay & constant-time AEAD tag gate ----
// Reuses std/tls13 (transitive), std/tls13_key_schedule & std/hmac_tag_cmp (zero external deps).
// Error codes: 0=OK, 641=bad hs_type, 642=bad suite, 643=bad ks_stage, 644=bad hkdf label,
//              645=replay/seq overflow, 646=nonce collision, 647=AEAD/Finished tag mismatch, 648=epoch bump required
/// Validate TLS 1.3 handshake message type, cipher suite, key schedule stage, and output size.
fn ep_tls13_handshake_check(hs_type: int, suite: int, ks_stage: int, label_len: int, ctx_len: int, out_len: int) -> int =
  (std_tls13_hs_type_valid(hs_type) == 0) ? 641 :
  (std_tls13_cipher_suite_valid(suite) == 0) ? 642 :
  (std_tls13_key_schedule_stage_valid(ks_stage) == 0) ? 643 :
  (tls13ks_label_wire_bytes(label_len, ctx_len, out_len) <= 0 ? 644 : 0);

/// Verify TLS 1.3 sequence monotonicity and nonce distinctness.
fn ep_tls13_replay_check(prev_seq: int, cur_seq: int, iv_word: int) -> int =
  (cur_seq <= prev_seq || std_tls_seq_can_advance(cur_seq) == 0) ? 645 :
  (std_tls13_nonce_word(iv_word, cur_seq) == std_tls13_nonce_word(iv_word, prev_seq) ? 646 : 0);

/// Checks TLS 1.3 replay status and verifies the 128-bit record tag.
fn ep_tls13_replay_and_tag_check(rc_replay: int, a0: int, a1: int, b0: int, b1: int, tag_len: int) -> int =
  (rc_replay != 0) ? rc_replay :
  (hmt_ct_eq_u64_pair(a0, a1, b0, b1, tag_len) != 0 ? 647 : 0);

/// Determine whether a TLS 1.3 KeyUpdate epoch transition is required at `cur_seq`.
fn ep_tls13_keyupdate_epoch(cur_epoch: int, next_epoch: int, cur_seq: int) -> int =
  (cur_seq < std_tls_rec_max_seq()) ? 0 :
  ((next_epoch == cur_epoch + 1 && std_tls_epoch_transition_ok(cur_epoch, next_epoch) == 1) ? 0 : 648);

// Full 7-stage fail-closed decision matrix: DNS(701) -> TLS(702) -> TLS1.3(707) -> X.509(703) -> HTTP(704) -> WAL(705) -> Schema(706)
/// Combine full ingress check results including TLS 1.3 status into one verdict.
fn ep_ingress_decide_full(dns_rc: int, tls_rc: int, tls13_rc: int, x509_rc: int,
                          http_wal_rc: int, schema_rc: int) -> int =
  let http_rc = (http_wal_rc >> 32) & 4294967295 in
  let wal_rc = http_wal_rc & 4294967295 in
  (dns_rc != 0) ? 701 :
  (tls_rc != 0) ? 702 :
  (tls13_rc != 0) ? 707 :
  (x509_rc != 0) ? 703 :
  (http_rc != 0) ? 704 :
  (wal_rc != 0) ? 705 :
  (schema_rc != 0) ? 706 : 0;

// ---- Deterministic self-test suite (100 checks; returns 0 on full PASS) ----
/// Execute part 1 of the edge-proxy self-test suite (routing, effects, frame, schema).
fn ep_selftest_part1() -> int =
  let t01 = (ep_dispatch_route(1, 1) == 200) ? 1 : 0 in
  let t02 = (ep_dispatch_route(1, 2) == 200) ? 1 : 0 in
  let t03 = (ep_dispatch_route(1, 3) == 405) ? 1 : 0 in
  let t04 = (ep_dispatch_route(2, 3) == 200) ? 1 : 0 in
  let t05 = (ep_dispatch_route(3, 3) == 200) ? 1 : 0 in
  let t06 = (ep_dispatch_route(9, 1) == 404) ? 1 : 0 in
  let t07 = (ep_check_frame_envelope(ep_magic(), 1, 512, 1024, 0) == 0) ? 1 : 0 in
  let t08 = (ep_check_frame_envelope(999, 1, 512, 1024, 0) == 511) ? 1 : 0 in
  let t09 = (ep_check_frame_envelope(ep_magic(), 2, 512, 1024, 0) == 512) ? 1 : 0 in
  let t10 = (ep_check_frame_envelope(ep_magic(), 1, 2048, 1024, 0) == 513) ? 1 : 0 in
  let t11 = (ep_check_frame_envelope(ep_magic(), 1, 512, 1024, 1) == 514) ? 1 : 0 in
  let t12 = (ep_validate_config(3, 512, 1024, 12, 2, 0) == 0) ? 1 : 0 in
  let t13 = (ep_validate_config(2, 1024, 4096, 16, 4, 0) == 0) ? 1 : 0 in
  let t14 = (ep_validate_config(9, 512, 1024, 12, 2, 0) == 101) ? 1 : 0 in
  let t15 = (ep_validate_config(3, 512, 1024, 0, 2, 0) == 103) ? 1 : 0 in
  let t16 = (ep_validate_config(3, 512, 1024, 12, 12, 0) == 107) ? 1 : 0 in
  let t17 = (ep_check_http_ingress(4, 3, 11, 16, 8, 512) == 0) ? 1 : 0 in
  let t18 = (ep_check_http_ingress(4, 3, 11, 9000, 8, 512) == 403) ? 1 : 0 in
  let t19 = (ep_check_payload_and_load(3, 1, 1, 1024, 1, 10) == 406) ? 1 : 0 in
  let t20 = (ep_check_payload_and_load(3, 1, 1, 2097152, 0, 10) == 407) ? 1 : 0 in
  let t21 = (ep_check_payload_and_load(3, 1, 1, 256, 0, 100) == 0) ? 1 : 0 in
  let t22 = (ep_check_payload_and_load(3, 1, 1, 256, 0, 205) == 1) ? 1 : 0 in
  t01 + t02 + t03 + t04 + t05 + t06 + t07 + t08 + t09 + t10 + t11 +
  t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t20 + t21 + t22;

/// Execute part 2 of the edge-proxy self-test suite (HTTP framing, keep-alive, WAL).
fn ep_selftest_part2() -> int =
  let c1 = std_kv_wal_checksum_step(0, 42) in
  let c2 = std_kv_wal_checksum_step(0, 42) in
  let c3 = std_kv_wal_checksum_step(0, 43) in
  let t23 = (ep_check_payload_and_load(3, 1, 1, 256, 0, 256) == 2) ? 1 : 0 in
  let t24 = (netc_check_transition(0, 1) == 0 && netc_check_transition(0, 5) == 302) ? 1 : 0 in
  let t25 = (ep_check_upstream_io(4, 1024, 4096, 5000, 1 | 4) == 0) ? 1 : 0 in
  let t26 = (io_classify_rw(0 - 11) == 1 && io_classify_rw(0) == 2 && io_classify_rw(0 - 110) == 3) ? 1 : 0 in
  let t27 = (ep_check_effect_mask(15) == 0) ? 1 : 0 in
  let t28 = (ep_check_effect_mask(15 | 256) == 501 && ep_check_effect_mask(0 - 1) == 501) ? 1 : 0 in
  let t29 = (ep_http_step(0, 1) == 1 && ep_http_step(5, 6) == 1 && ep_http_step(6, 1) == 1 && ep_http_step(0, 5) == 0) ? 1 : 0 in
  let t30 = (ep_keepalive_next(11, 0, 200, 1, 5) == 6) ? 1 : 0 in
  let t31 = (ep_keepalive_next(11, 1, 200, 1, 5) == 7 && ep_keepalive_next(10, 0, 200, 1, 5) == 7) ? 1 : 0 in
  let t32 = (ep_keepalive_next(11, 0, 413, 1, 5) == 7 && ep_keepalive_next(11, 0, 200, 1, 1000) == 7) ? 1 : 0 in
  let t33 = (std_http_svc_error_status(202) == 505 && std_http_svc_error_status(203) == 414 && std_http_svc_error_status(204) == 431 && std_http_svc_error_status(206) == 413) ? 1 : 0 in
  let t34 = (std_http_svc_check_request(12884901899, 68719476740, 1099511693313, 128, 0, ep_max_body_bytes()) == 0 && std_http_svc_next_after_body(128, 128, ep_max_body_bytes()) == 1 && std_http_svc_resp_ok(200, 64, 0) == 1) ? 1 : 0 in
  let t35 = (ep_wal_record_size(2, 5, 10) == 40 && ep_wal_record_size(99, 5, 10) == (0 - 1)) ? 1 : 0 in
  let t36 = (ep_wal_append_ok(0, 2, 5, 10, 4096) == 1 && ep_wal_append_ok(4080, 2, 5, 10, 4096) == 0) ? 1 : 0 in
  let t37 = (c1 == c2 && c1 != c3) ? 1 : 0 in
  let t38 = (std_kv_wal_verify_record(kvc_magic(), ((1) & 65535) | (((2) & 255) << 16) | (((0) & 255) << 24), ((5) & 65535) | (((10) & 65535) << 16), 40, ((c1) & 4294967295) | (((c1) & 4294967295) << 32), ((10) & 4294967295) | (((11) & 4294967295) << 32)) == 0) ? 1 : 0 in
  let t39 = (std_kv_wal_verify_record(kvc_magic(), ((1) & 65535) | (((2) & 255) << 16) | (((0) & 255) << 24), ((5) & 65535) | (((10) & 65535) << 16), 40, ((c1) & 4294967295) | (((c3) & 4294967295) << 32), ((10) & 4294967295) | (((11) & 4294967295) << 32)) != 0) ? 1 : 0 in
  let t40 = (std_kv_wal_replay_step(0, 0, 0, 0, 40, 8192) == 1 && std_kv_wal_replay_step(0, 1, 0, 7000, 40, 8192) == 3 && std_kv_wal_replay_step(0, 1, 0, 1000, 40, 8192) == 5 && std_kv_wal_replay_step(0, 0, 1, 8192, 0, 8192) == 4) ? 1 : 0 in
  let t41 = (ep_wal_checkpoint_due(512, 10) == 0 && ep_wal_checkpoint_due(ep_wal_max_dirty_bytes(), 10) == 1 && ep_wal_checkpoint_due(512, ep_wal_max_recs()) == 1) ? 1 : 0 in
  let t42 = (ep_drain_step(3, 6) == 0 && ep_drain_step(5, 6) == 0) ? 1 : 0 in
  let t43 = (ep_drain_step(6, 0) == 0 && ep_drain_step(0, 5) == 302) ? 1 : 0 in
  let t44 = (ep_drain_queue_step(50, 16) == 34 && ep_drain_queue_step(10, 16) == 0 && ep_drain_queue_step(300, 16) == (0 - 1)) ? 1 : 0 in
  t23 + t24 + t25 + t26 + t27 + t28 + t29 + t30 + t31 + t32 + t33 +
  t34 + t35 + t36 + t37 + t38 + t39 + t40 + t41 + t42 + t43 + t44;

/// Execute part 3 of the edge-proxy self-test suite (DNS, TLS record, X.509 checks).
fn ep_selftest_part3() -> int =
  let t45 = (ep_check_dns_upstream(33152, ((1) << 16) | ((1) & 65535), 1, 1, 16, 64) == 0) ? 1 : 0 in
  let t46 = (ep_check_dns_upstream(33152, ((1) << 16) | ((1) & 65535), 28, 1, 16, 11) != 0) ? 1 : 0 in
  let t47 = (ep_check_dns_upstream(33152, ((0) << 16) | ((0) & 65535), 1, 1, 16, 64) != 0) ? 1 : 0 in
  let t48 = (ep_check_dns_upstream(33152, ((1) << 16) | ((257) & 65535), 1, 1, 16, 64) != 0) ? 1 : 0 in
  let t49 = (ep_check_dns_upstream(33152, ((1) << 16) | ((1) & 65535), 99, 1, 16, 64) != 0) ? 1 : 0 in
  let t50 = (ep_check_dns_upstream(33152, ((1) << 16) | ((1) & 65535), 1, 9, 16, 64) != 0) ? 1 : 0 in
  let t51 = (ep_check_dns_ptr_and_rdata(40, 12, ((1) << 32) | ((128) & 4294967295), ((1) << 16) | ((1) & 65535), 300, ((4) << 32) | ((14) & 4294967295)) == 0) ? 1 : 0 in
  let t52 = (ep_check_dns_ptr_and_rdata(40, 40, ((1) << 32) | ((128) & 4294967295), ((1) << 16) | ((1) & 65535), 300, ((4) << 32) | ((14) & 4294967295)) == 611) ? 1 : 0 in
  let t53 = (ep_check_dns_ptr_and_rdata(40, 12, ((17) << 32) | ((128) & 4294967295), ((1) << 16) | ((1) & 65535), 300, ((4) << 32) | ((14) & 4294967295)) == 611) ? 1 : 0 in
  let t54 = (ep_check_dns_ptr_and_rdata(40, 12, ((1) << 32) | ((128) & 4294967295), ((28) << 16) | ((1) & 65535), 300, ((4) << 32) | ((14) & 4294967295)) != 0) ? 1 : 0 in
  let t55 = (ep_check_tls_ingress(23, 771, 64, 69, ((2) << 16) | ((3) & 65535), 10) == 0) ? 1 : 0 in
  let t56 = (ep_check_tls_ingress(23, 771, 64, 69, ((3) << 16) | ((2) & 65535), 10) == 621) ? 1 : 0 in
  let t57 = (ep_check_tls_ingress(23, 771, 16641, 16646, ((2) << 16) | ((3) & 65535), 10) != 0) ? 1 : 0 in
  let t58 = (ep_check_tls_ingress(23, 770, 64, 69, ((2) << 16) | ((3) & 65535), 10) != 0) ? 1 : 0 in
  let t59 = (ep_check_tls_ingress(23, 771, 64, 68, ((2) << 16) | ((3) & 65535), 10) != 0) ? 1 : 0 in
  let t60 = (ep_check_tls_ingress(23, 771, 64, 69, ((2) << 16) | ((3) & 65535), std_tls_rec_max_seq()) != 0) ? 1 : 0 in
  let t61 = (std_tls_seq_next(41) == 42 && std_tls_seq_next(std_tls_rec_max_seq()) == (0 - 1)) ? 1 : 0 in
  let t62 = (ep_tls_alert_action(1, 0) == 200) ? 1 : 0 in
  let t63 = (ep_tls_alert_action(2, 20) == 502 && ep_tls_alert_action(2, 45) == 502 && ep_tls_alert_action(2, 50) == 502) ? 1 : 0 in
  let t64 = (ep_tls_alert_action(9, 99) == 400 && std_tls_epoch_transition_ok(0, 1) == 1 && std_tls_epoch_transition_ok(1, 2) == 1) ? 1 : 0 in
  t45 + t46 + t47 + t48 + t49 + t50 + t51 + t52 + t53 + t54 +
  t55 + t56 + t57 + t58 + t59 + t60 + t61 + t62 + t63 + t64;

/// Execute part 4 of the edge-proxy self-test suite (WAL checksums and ingress verdict).
fn ep_selftest_part4() -> int =
  let w_ok = std_kv_wal_checksum_step(0, 77) in
  let w_bad = std_kv_wal_checksum_step(0, 78) in
  let dns_ok = ep_check_dns_ptr_and_rdata(40, 12, ((1) << 32) | ((128) & 4294967295), ((1) << 16) | ((1) & 65535), 300, ((4) << 32) | ((14) & 4294967295)) in
  let dns_loop = ep_check_dns_ptr_and_rdata(40, 40, ((1) << 32) | ((128) & 4294967295), ((1) << 16) | ((1) & 65535), 300, ((4) << 32) | ((14) & 4294967295)) in
  let tls_ok = ep_check_tls_ingress(23, 771, 64, 69, ((2) << 16) | ((3) & 65535), 10) in
  let tls_down = ep_check_tls_ingress(23, 771, 64, 69, ((3) << 16) | ((2) & 65535), 10) in
  let cert_ok = ep_check_x509_cert(((2) << 32) | ((16) & 4294967295), 1700000000, 1800000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((1) & 1) << 32) | (((1) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) in
  let cert_exp = ep_check_x509_cert(((2) << 32) | ((16) & 4294967295), 1700000000, 1710000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((0) & 1) << 32) | (((0) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) in
  let http_ok = ep_check_http_ingress(4, 3, 11, 16, 8, 512) in
  let http_smug = ep_check_payload_and_load(3, 1, 1, 1024, 1, 10) in
  let wal_ok = std_kv_wal_verify_record(kvc_magic(), ((1) & 65535) | (((2) & 255) << 16) | (((0) & 255) << 24), ((5) & 65535) | (((10) & 65535) << 16), 40, ((w_ok) & 4294967295) | (((w_ok) & 4294967295) << 32), ((10) & 4294967295) | (((11) & 4294967295) << 32)) in
  let wal_bad = std_kv_wal_verify_record(kvc_magic(), ((1) & 65535) | (((2) & 255) << 16) | (((0) & 255) << 24), ((5) & 65535) | (((10) & 65535) << 16), 40, ((w_ok) & 4294967295) | (((w_bad) & 4294967295) << 32), ((10) & 4294967295) | (((11) & 4294967295) << 32)) in
  let sch_ok = ep_validate_config(3, 512, 1024, 12, 2, 0) in
  let sch_bad = ep_validate_config(9, 512, 1024, 12, 2, 0) in
  let t65 = (cert_ok == 0) ? 1 : 0 in
  let t66 = (cert_exp == 631) ? 1 : 0 in
  let t67 = (ep_check_x509_cert(((2) << 32) | ((16) & 4294967295), 1760000000, 1800000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((0) & 1) << 32) | (((0) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) == 631) ? 1 : 0 in
  let t68 = (ep_check_x509_cert(((0) << 32) | ((16) & 4294967295), 1700000000, 1800000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((0) & 1) << 32) | (((0) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) != 0) ? 1 : 0 in
  let t69 = (ep_check_x509_cert(((2) << 32) | ((21) & 4294967295), 1700000000, 1800000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((0) & 1) << 32) | (((0) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) != 0) ? 1 : 0 in
  let t70 = (ep_check_x509_cert(((2) << 32) | ((16) & 4294967295), 1700000000, 1800000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((100) & 8388607), (((0) & 1) << 32) | (((0) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) != 0) ? 1 : 0 in
  let t71 = (ep_check_x509_cert(((2) << 32) | ((16) & 4294967295), 1700000000, 1800000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((1) & 1) << 32) | (((0) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) == 632) ? 1 : 0 in
  let t72 = (ep_check_x509_cert(((2) << 32) | ((16) & 4294967295), 1700000000, 1800000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((1) & 1) << 32) | (((1) & 1) << 31) | (((1) & 255) << 16) | ((7) & 65535)) == 632) ? 1 : 0 in
  let t73 = (ep_check_x509_validity_date(2024, 2, 29, 12, 0, 0) == 0) ? 1 : 0 in
  let t74 = (ep_check_x509_validity_date(2025, 2, 29, 12, 0, 0) != 0) ? 1 : 0 in
  let t75 = (ep_ingress_decide(dns_ok, tls_ok, cert_ok, http_ok, wal_ok, sch_ok) == 0) ? 1 : 0 in
  let t76 = (ep_ingress_decide(dns_loop, tls_ok, cert_ok, http_ok, wal_ok, sch_ok) == 701) ? 1 : 0 in
  let t77 = (ep_ingress_decide(dns_ok, tls_down, cert_ok, http_ok, wal_ok, sch_ok) == 702) ? 1 : 0 in
  let t78 = (ep_ingress_decide(dns_ok, tls_ok, cert_exp, http_ok, wal_ok, sch_ok) == 703) ? 1 : 0 in
  let t79 = (ep_ingress_decide(dns_ok, tls_ok, cert_ok, http_smug, wal_ok, sch_ok) == 704) ? 1 : 0 in
  let t80 = (ep_ingress_decide(dns_ok, tls_ok, cert_ok, http_ok, wal_bad, sch_ok) == 705) ? 1 : 0 in
  let t81 = (ep_ingress_decide(dns_ok, tls_ok, cert_ok, http_ok, wal_ok, sch_bad) == 706) ? 1 : 0 in
  let t82 = (ep_ingress_decide(dns_loop, tls_ok, cert_exp, http_ok, wal_ok, sch_ok) == 701) ? 1 : 0 in
  t65 + t66 + t67 + t68 + t69 + t70 + t71 + t72 + t73 + t74 +
  t75 + t76 + t77 + t78 + t79 + t80 + t81 + t82;

/// Execute part 5 of the edge-proxy self-test suite (TLS 1.3 handshake and KeyUpdate).
fn ep_selftest_part5() -> int =
  let t13_hs_ok = ep_tls13_handshake_check(20, 4865, 2, 8, 32, 32) in
  let t13_rt_ok = ep_tls13_replay_and_tag_check(ep_tls13_replay_check(10, 11, 9001), 111, 222, 111, 222, 16) in
  let t13_bad_tag = ep_tls13_replay_and_tag_check(ep_tls13_replay_check(10, 11, 9001), 111, 222, 111, 223, 16) in
  let cert_ok = ep_check_x509_cert(((2) << 32) | ((16) & 4294967295), 1700000000, 1800000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((1) & 1) << 32) | (((1) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) in
  let cert_exp = ep_check_x509_cert(((2) << 32) | ((16) & 4294967295), 1700000000, 1710000000, 1750000000, ((256) << 40) | (((1) & 1) << 39) | (((48) & 255) << 31) | (((4) & 255) << 23) | ((300) & 8388607), (((0) & 1) << 32) | (((0) & 1) << 31) | (((2) & 255) << 16) | ((7) & 65535)) in
  let t83 = (t13_hs_ok == 0) ? 1 : 0 in
  let t84 = (std_tls13_key_len_for_suite(4867) == 32 && ep_tls13_handshake_check(2, 4867, 1, 6, 32, 32) == 0) ? 1 : 0 in
  let t85 = (ep_tls13_handshake_check(99, 4865, 2, 8, 32, 32) == 641) ? 1 : 0 in
  let t86 = (ep_tls13_handshake_check(20, 47, 2, 8, 32, 32) == 642) ? 1 : 0 in
  let t87 = (ep_tls13_handshake_check(20, 4865, 3, 8, 32, 32) == 643) ? 1 : 0 in
  let t88 = (ep_tls13_handshake_check(20, 4865, 2, 250, 32, 32) == 644) ? 1 : 0 in
  let t89 = (t13_rt_ok == 0) ? 1 : 0 in
  let t90 = (ep_tls13_replay_and_tag_check(ep_tls13_replay_check(10, 10, 9001), 111, 222, 111, 222, 16) == 645) ? 1 : 0 in
  let t91 = (ep_tls13_replay_and_tag_check(ep_tls13_replay_check(10, 9, 9001), 111, 222, 111, 222, 16) == 645) ? 1 : 0 in
  let t92 = (ep_tls13_replay_and_tag_check(ep_tls13_replay_check(10, std_tls_rec_max_seq(), 9001), 111, 222, 111, 222, 16) == 645) ? 1 : 0 in
  let t93 = (t13_bad_tag == 647) ? 1 : 0 in
  let t94 = (ep_tls13_replay_and_tag_check(ep_tls13_replay_check(10, 11, 9001), 111, 222, 111, 222, 12) == 647) ? 1 : 0 in
  let t95 = (ep_tls13_keyupdate_epoch(2, 3, std_tls_rec_max_seq()) == 0) ? 1 : 0 in
  let t96 = (ep_tls13_keyupdate_epoch(2, 2, std_tls_rec_max_seq()) == 648) ? 1 : 0 in
  let t97 = (ep_ingress_decide_full(0, 0, t13_rt_ok, cert_ok, ((0) << 32) | ((0) & 4294967295), 0) == 0) ? 1 : 0 in
  let t98 = (ep_ingress_decide_full(0, 0, t13_bad_tag, cert_ok, ((0) << 32) | ((0) & 4294967295), 0) == 707) ? 1 : 0 in
  let t99 = (ep_ingress_decide_full(0, 0, t13_rt_ok, cert_exp, ((0) << 32) | ((0) & 4294967295), 0) == 703) ? 1 : 0 in
  let t100 = (ep_ingress_decide_full(0, 621, t13_bad_tag, cert_exp, ((0) << 32) | ((0) & 4294967295), 0) == 702 &&
              ep_ingress_decide_full(0, 0, t13_bad_tag, cert_exp, ((0) << 32) | ((0) & 4294967295), 0) == 707) ? 1 : 0 in
  t83 + t84 + t85 + t86 + t87 + t88 + t89 + t90 + t91 + t92 +
  t93 + t94 + t95 + t96 + t97 + t98 + t99 + t100;

/// Run all five edge-proxy self-test parts and return 0 when all 100 checks pass.
fn ep_selftest() -> int =
  let passed = ep_selftest_part1() + ep_selftest_part2() + ep_selftest_part3() + ep_selftest_part4() + ep_selftest_part5() in
  (passed == 100) ? 0 : (100 - passed);

/// Entrypoint invoking `ep_selftest()` and returning its status code.
effect(pure) fn main(x: int) -> int = ep_selftest();
