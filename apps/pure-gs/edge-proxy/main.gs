// apps/pure-gs/edge-proxy/main.gs — Phase 2.6 Dogfooding #1
// Pure-GS zero-libc Edge-Proxy Daemon Core (mcp-webagents / myvpn bridge).
// Composes std/io_contract, std/net_contract, std/http_contract, std/schema,
// and fail-closed effect(...) self-sandboxing with bounded buffers and zero heap allocation.
//
// Compile-time invariants:
//   - Zero libc, zero dynamic allocations, zero ambient FS/PROC effects in core policy engine
//   - Every external boundary validated fail-closed with explicit non-zero error codes
//   - Self-test returns 0 iff all 28 deterministic checks PASS

import "std/io_contract";
import "std/net_contract";
import "std/http_contract";
import "std/schema";

// ---- Edge-proxy bounded limits & protocol constants ----
fn ep_magic() -> int = 1162102608;          // "EDGP" (0x45444750)
fn ep_proto_ver() -> int = 1;
fn ep_max_frame_bytes() -> int = 65536;
fn ep_max_queue_depth() -> int = 256;
fn ep_max_timeout_ms() -> int = 30000;
fn ep_max_body_bytes() -> int = 1048576;
fn ep_max_cfg_keys() -> int = 64;
fn ep_max_cfg_depth() -> int = 8;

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
// Returns 0=ADMIT, 1=SHED_SOFT, 2=REJECT_HARD, or fail-closed error code (4xx/3xx/5xx)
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

// ---- Deterministic self-test suite (28 checks; returns 0 on full PASS) ----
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

  // 12..16: Config validation via std/schema (YAML/JSON ok, bad fmt, zero keys, deep nesting, flags)
  let ok = ok + (ep_validate_config(3, 512, 1024, 12, 2, 0) == 0 ? 1 : 0);
  let ok = ok + (ep_validate_config(2, 1024, 4096, 16, 4, 0) == 0 ? 1 : 0);
  let ok = ok + (ep_validate_config(9, 512, 1024, 12, 2, 0) == 101 ? 1 : 0);
  let ok = ok + (ep_validate_config(3, 512, 1024, 0, 2, 0) == 103 ? 1 : 0);
  let ok = ok + (ep_validate_config(3, 512, 1024, 12, 12, 0) == 107 ? 1 : 0);

  // 17..20: HTTP ingress + smuggling + body limit enforcement
  let ok = ok + (ep_check_http_ingress(4, 3, 11, 16, 8, 512) == 0 ? 1 : 0);
  let ok = ok + (ep_check_http_ingress(4, 3, 11, 9000, 8, 512) == 403 ? 1 : 0);
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 1024, 1, 10) == 406 ? 1 : 0);   // CL+TE smuggling
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 2097152, 0, 10) == 407 ? 1 : 0); // body > 1 MiB

  // 21..24: Backpressure & socket state machine via std/net_contract
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 256, 0, 100) == 0 ? 1 : 0);      // OK (<80%)
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 256, 0, 205) == 1 ? 1 : 0);      // SHED_SOFT (>=80%)
  let ok = ok + (ep_check_payload_and_load(3, 1, 1, 256, 0, 256) == 2 ? 1 : 0);      // REJECT_HARD (100%)
  let ok = ok + (netc_check_transition(0, 1) == 0 && netc_check_transition(0, 5) == 302 ? 1 : 0);

  // 25..26: I/O contract buffer/timeout/events & retry classification
  let ok = ok + (ep_check_upstream_io(4, 1024, 4096, 5000, 1 | 4) == 0 ? 1 : 0);
  let ok = ok + (io_classify_rw(0 - 11) == 1 && io_classify_rw(0) == 2 && io_classify_rw(0 - 110) == 3 ? 1 : 0);

  // 27..28: Fail-closed effect policy enforcement (deny EF_PROC=256 and negative masks)
  let ok = ok + (ep_check_effect_mask(15) == 0 ? 1 : 0);
  let ok = ok + (ep_check_effect_mask(15 | 256) == 501 && ep_check_effect_mask(0 - 1) == 501 ? 1 : 0);

  return (ok == 28 ? 0 : (28 - ok));
}

fn main() -> int effect(exit_group) {
  let rc = ep_selftest();
  sys_exit(rc);
}
