// apps/pure-gs/edge-proxy/main.gs — Phase 2.6b Dogfooding #1
// Pure-GS zero-libc Edge-Proxy Daemon Core (mcp-webagents / myvpn bridge).
// Composes std/io_contract, std/net_contract, std/http_contract, std/http_service,
// std/kv_wal, std/schema, and fail-closed effect(...) self-sandboxing.
//
// Compile-time invariants:
//   - Zero libc, zero dynamic allocations, zero ambient FS/PROC effects in core policy engine
//   - Every external boundary validated fail-closed with explicit non-zero error codes
//   - Self-test returns 0 iff all 44 deterministic checks PASS

import std/io_contract;
import std/net_contract;
import std/http_contract;
import std/http_service;
import std/kv_wal;
import std/schema;

// ---- Edge-proxy bounded limits & protocol constants ----
fn ep_magic() -> int = 1162102608;          // "EDGP" (0x45444750)
fn ep_proto_ver() -> int = 1;
fn ep_max_frame_bytes() -> int = 65536;
fn ep_max_queue_depth() -> int = 256;
fn ep_max_timeout_ms() -> int = 30000;
fn ep_max_body_bytes() -> int = 1048576;
fn ep_max_cfg_keys() -> int = 64;
fn ep_max_cfg_depth() -> int = 8;
fn ep_wal_max_dirty_bytes() -> int = 1048576;
fn ep_wal_max_recs() -> int = 4096;

// ---- Route IDs ----
// 1 = GET /healthz
// 2 = POST /v1/frame        (mcp-webagents / myvpn framed envelope)
// 3 = POST /v1/config/check (std/schema config validation)
// 4 = POST /v1/proxy/bridge (bounded upstream bridge forwarding)
fn ep_route_valid(route_id: int) -> int =
  ((route_id >= 1) && (route_id <= 4)) ? 1 : 0;

// Returns HTTP status code (200=allow, 405=method mismatch, 404=unknown route)
fn ep_dispatch_route(route_id: int, method_id: int) -> int =
  (ep_route_valid(route_id) == 0) ? 404 :
  (route_id == 1) ? ((method_id == 1 || method_id == 2) ? 200 : 405) :
  (method_id == 3) ? 200 : 405;

// ---- Fail-closed effect policy gate ----
// Allowed effect mask for edge-proxy daemon:
//   EF_EXIT (1) | EF_NET_TCP (2) | EF_IO (4) | EF_TIME (8) = 15
// Forbidden: EF_FS_RW, EF_PROC (256), arbitrary exec/spawn
fn ep_allowed_effect_mask() -> int = 15;

fn ep_check_effect_mask(req_mask: int) -> int =
  (req_mask < 0) ? 501 :
  ((req_mask & ep_allowed_effect_mask()) == req_mask) ? 0 : 501;

// ---- Frame envelope validator (magic, version, bounded length, flags) ----
// Error codes: 0=OK, 511=bad magic, 512=bad version, 513=bad len, 514=bad flags
fn ep_check_frame_envelope(magic: int, ver: int, frame_len: int, avail: int, flags: int) -> int =
  (magic != ep_magic()) ? 511 :
  (ver != ep_proto_ver()) ? 512 :
  ((frame_len <= 0) || (frame_len > avail) || (frame_len > ep_max_frame_bytes())) ? 513 :
  (flags != 0) ? 514 : 0;

// ---- Edge-proxy config validation via std/schema ----
// fmt: 1=INI, 2=JSON, 3=YAML, 4=TOML, 5=ENV
fn ep_validate_config(fmt: int, nbytes: int, avail: int, keys: int, depth: int, flags_and_err: int) -> int =
  let se = std_schema_validate(fmt, nbytes, avail, keys, depth, flags_and_err) in
  (se != 0) ? se :
  let ke = std_schema_check_keys(keys, 1, ep_max_cfg_keys()) in
  (ke != 0) ? ke :
  std_schema_check_range(depth, 0, ep_max_cfg_depth());

// ---- Full HTTP ingress admission gate composing std/http_contract + std/net_contract ----
fn ep_check_http_ingress(route_id: int, method_id: int, ver: int, target_len: int, hdr_count: int, hdr_bytes: int) -> int =
  let st = ep_dispatch_route(route_id, method_id) in
  (st != 200) ? st :
  let rl = httpc_check_request_line(method_id, ver, target_len, 0) in
  (rl != 0) ? rl :
  httpc_check_headers(hdr_count, hdr_bytes, 0);

// ---- Body + anti-smuggling + backpressure gate ----
fn ep_check_payload_and_load(method_id: int, has_cl: int, cl_count: int, cl_val: int, has_te: int, queue_depth: int) -> int =
  let fe = httpc_check_framing(has_cl, cl_count, cl_val, has_te, has_te) in
  (fe != 0) ? fe :
  let be = httpc_check_body(method_id, cl_val, ep_max_body_bytes(), 0) in
  (be != 0) ? be :
  netc_check_backpressure(queue_depth, ep_max_queue_depth(), ep_max_timeout_ms(), 0);

// ---- Upstream socket + I/O contract gate ----
fn ep_check_upstream_io(fd: int, rw_len: int, buf_cap: int, timeout_ms: int, events: int) -> int =
  (io_valid_buf_op(fd, rw_len, buf_cap) == 0) ? 521 :
  (io_valid_timeout_ms(timeout_ms) == 0) ? 522 :
  (io_valid_events_mask(events) == 0) ? 523 : 0;

// ---- HTTP/1.1 keep-alive lifecycle helpers (std/http_service) ----
fn ep_http_step(from_st: int, to_st: int) -> int =
  std_http_svc_transition_ok(from_st, to_st);

fn ep_keepalive_next(ver: int, conn_close_hdr: int, resp_status: int, framing_ok: int, req_count: int) -> int =
  (std_http_svc_keepalive_allowed(ver, conn_close_hdr, resp_status, framing_ok, req_count, std_http_svc_max_keepalive_reqs()) == 1)
    ? std_http_svc_st_keepalive()
    : std_http_svc_st_close();

// ---- Bounded mmap-friendly WAL helpers (std/kv_wal) ----
fn ep_wal_record_size(op_type: int, key_len: int, val_len: int) -> int =
  let raw = std_kv_wal_rec_total_bytes(op_type, key_len, val_len) in
  (raw < 0) ? (0 - 1) : std_kv_wal_rec_aligned_bytes(raw);

fn ep_wal_append_ok(offset: int, op_type: int, key_len: int, val_len: int, file_size: int) -> int =
  let aligned = ep_wal_record_size(op_type, key_len, val_len) in
  (aligned <= 0) ? 0 : std_kv_wal_mmap_offset_valid(offset, aligned, file_size);

fn ep_wal_checkpoint_due(dirty_bytes: int, rec_count: int) -> int =
  std_kv_wal_should_checkpoint(dirty_bytes, ep_wal_max_dirty_bytes(), rec_count, ep_wal_max_recs());

// ---- Graceful drain/shutdown state transitions ----
// Returns 0 if socket transition to drain/close is valid, else 302.
fn ep_drain_step(cur_st: int, next_st: int) -> int =
  ((next_st == netc_st_draining()) || (next_st == netc_st_closed()))
    ? netc_check_transition(cur_st, next_st)
    : 302;

// Drain remaining queued requests under shutdown: returns remaining depth (>=0) or -1 if invalid.
fn ep_drain_queue_step(depth: int, batch: int) -> int =
  (depth < 0 || batch <= 0 || depth > ep_max_queue_depth()) ? (0 - 1) :
  (depth <= batch ? 0 : (depth - batch));

// ---- Deterministic self-test suite (44 checks; returns 0 on full PASS) ----
fn ep_selftest() -> int {
  let ok = 0;

  // 1..6: Route dispatch & method gating
  let ok = ok + (ep_dispatch_route(1, 1) == 200 ? 1 : 0);   // GET /healthz
  let ok = ok + (ep_dispatch_route(1, 2) == 200 ? 1 : 0);   // HEAD /healthz
  let ok = ok + (ep_dispatch_route(1, 3) == 405 ? 1 : 0);   // POST /healthz rejected
  let ok = ok + (ep_dispatch_route(2, 3) == 200 ? 1 : 0);   // POST /v1/frame
  let ok = ok + (ep_dispatch_route(3, 3) == 200 ? 1 : 0);   // POST /v1/config/check
  let ok = ok + (ep_dispatch_route(9, 1) == 404 ? 1 : 0);   // unknown route

  // 7..11: Frame envelope validation (magic, ver, truncation, overflow, flags)
  let ok = ok + (ep_check_frame_envelope(ep_magic(), 1, 512, 1024, 0) == 0 ? 1 : 0);
  let ok = ok + (ep_check_frame_envelope(999, 1, 512, 1024, 0) == 511 ? 1 : 0);
  let ok = ok + (ep_check_frame_envelope(ep_magic(), 2, 512, 1024, 0) == 512 ? 1 : 0);
  let ok = ok + (ep_check_frame_envelope(ep_magic(), 1, 2048, 1024, 0) == 513 ? 1 : 0);
  let ok = ok + (ep_check_frame_envelope(ep_magic(), 1, 512, 1024, 1) == 514 ? 1 : 0);

  // 12..16: Config validation via std/schema
  let ok = ok + (ep_validate_config(3, 512, 1024, 12, 2, 0) == 0 ? 1 : 0);
  let ok = ok + (ep_validate_config(2, 1024, 4096, 16, 4, 0) == 0 ? 1 : 0);
  let ok = ok + (ep_validate_config(9, 512, 1024, 12, 2, 0) == 101 ? 1 : 0);
  let ok = ok + (ep_validate_config(3, 512, 1024, 0, 2, 0) == 103 ? 1 : 0);
  let ok = ok + (ep_validate_config(3, 512, 1024, 12, 12, 0) == 107 ? 1 : 0);

  // 17..20: HTTP ingress + smuggling + body limit enforcement
  let ok = ok + (ep_check_http_ingress(4, 3, 11, 16, 8, 512) == 0 ? 1 : 0);
  let ok = ok + (ep_check_http_ingress(4, 3, 11, 9000, 8, 512) == 403 ? 1 : 0);
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 1024, 1, 10) == 406 ? 1 : 0);
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 2097152, 0, 10) == 407 ? 1 : 0);

  // 21..24: Backpressure & socket state machine via std/net_contract
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 256, 0, 100) == 0 ? 1 : 0);
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 256, 0, 205) == 1 ? 1 : 0);
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 256, 0, 256) == 2 ? 1 : 0);
  let ok = ok + (netc_check_transition(0, 1) == 0 && netc_check_transition(0, 5) == 302 ? 1 : 0);

  // 25..26: I/O contract buffer/timeout/events & retry classification
  let ok = ok + (ep_check_upstream_io(4, 1024, 4096, 5000, 1 | 4) == 0 ? 1 : 0);
  let ok = ok + (io_classify_rw(0 - 11) == 1 && io_classify_rw(0) == 2 && io_classify_rw(0 - 110) == 3 ? 1 : 0);

  // 27..28: Fail-closed effect policy enforcement
  let ok = ok + (ep_check_effect_mask(15) == 0 ? 1 : 0);
  let ok = ok + (ep_check_effect_mask(15 | 256) == 501 && ep_check_effect_mask(0 - 1) == 501 ? 1 : 0);

  // 29..34: HTTP/1.1 keep-alive lifecycle & typed error mapping (std/http_service)
  let ok = ok + (ep_http_step(0, 1) == 1 && ep_http_step(5, 6) == 1 && ep_http_step(6, 1) == 1 && ep_http_step(0, 5) == 0 ? 1 : 0);
  let ok = ok + (ep_keepalive_next(11, 0, 200, 1, 5) == std_http_svc_st_keepalive() ? 1 : 0);
  let ok = ok + (ep_keepalive_next(11, 1, 200, 1, 5) == std_http_svc_st_close() && ep_keepalive_next(10, 0, 200, 1, 5) == std_http_svc_st_close() ? 1 : 0);
  let ok = ok + (ep_keepalive_next(11, 0, 413, 1, 5) == std_http_svc_st_close() && ep_keepalive_next(11, 0, 200, 1, 1000) == std_http_svc_st_close() ? 1 : 0);
  let ok = ok + (std_http_svc_error_status(202) == 505 && std_http_svc_error_status(203) == 414 && std_http_svc_error_status(204) == 431 && std_http_svc_error_status(206) == 413 ? 1 : 0);
  let ok = ok + (std_http_svc_check_request(3, 11, 16, 4, 256, 1, 1, 128, 0, 0, ep_max_body_bytes()) == 0 && std_http_svc_next_after_body(128, 128, ep_max_body_bytes()) == 1 && std_http_svc_resp_ok(200, 64, 0) == 1 ? 1 : 0);

  // 35..41: Bounded mmap-friendly WAL append/verify/replay/checkpoint (std/kv_wal)
  let ok = ok + (ep_wal_record_size(2, 5, 10) == 40 && ep_wal_record_size(99, 5, 10) == (0 - 1) ? 1 : 0);
  let ok = ok + (ep_wal_append_ok(0, 2, 5, 10, 4096) == 1 && ep_wal_append_ok(4080, 2, 5, 10, 4096) == 0 ? 1 : 0);
  let c1 = std_kv_wal_checksum_step(0, 42);
  let c2 = std_kv_wal_checksum_step(0, 42);
  let c3 = std_kv_wal_checksum_step(0, 43);
  let ok = ok + (c1 == c2 && c1 != c3 ? 1 : 0);
  let ok = ok + (std_kv_wal_verify_record(kvc_magic(), kvc_version(), 2, 0, 5, 10, 40, c1, c1, 10, 11) == 0 ? 1 : 0);
  let ok = ok + (std_kv_wal_verify_record(kvc_magic(), kvc_version(), 2, 0, 5, 10, 40, c1, c3, 10, 11) != 0 ? 1 : 0);
  let ok = ok + (std_kv_wal_replay_step(0, 0, 0, 0, 40, 8192) == 1 && std_kv_wal_replay_step(0, 1, 0, 7000, 40, 8192) == 3 && std_kv_wal_replay_step(0, 1, 0, 1000, 40, 8192) == 5 && std_kv_wal_replay_step(0, 0, 1, 8192, 0, 8192) == 4 ? 1 : 0);
  let ok = ok + (ep_wal_checkpoint_due(512, 10) == 0 && ep_wal_checkpoint_due(ep_wal_max_dirty_bytes(), 10) == 1 && ep_wal_checkpoint_due(512, ep_wal_max_recs()) == 1 ? 1 : 0);

  // 42..44: Graceful drain/shutdown & bounded queue drain
  let ok = ok + (ep_drain_step(netc_st_listening(), netc_st_draining()) == 0 && ep_drain_step(netc_st_established(), netc_st_draining()) == 0 ? 1 : 0);
  let ok = ok + (ep_drain_step(netc_st_draining(), netc_st_closed()) == 0 && ep_drain_step(netc_st_closed(), netc_st_established()) == 302 ? 1 : 0);
  let ok = ok + (ep_drain_queue_step(50, 16) == 34 && ep_drain_queue_step(10, 16) == 0 && ep_drain_queue_step(300, 16) == (0 - 1) ? 1 : 0);

  return (ok == 44 ? 0 : (44 - ok));
}

fn main() -> int effect(exit_group) {
  let rc = ep_selftest();
  sys_exit(rc);
}
