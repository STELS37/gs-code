// Consolidated domain module: std/service_core.gs
// Members: std/service_descriptor.gs, std/service_dispatch.gs, std/service_error.gs, std/service_frame.gs

// === begin std/service_descriptor.gs ===
import "std/hdr_status.gs"
import "std/frame_envelope_schema.gs"
// std/service_descriptor.gs — Canonical GSE4 Service Descriptor Validator (Pure-GS, Zero-Libc)
// Validates a complete service contract: service_id, ops table bounds, capability mask,
// max req/resp bytes, timeout_ms, error code mask, and deterministic descriptor fingerprint.

/// Resident service core: sdesc magic. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn sdesc_magic() -> int = 1196639044; // "GSD4"
/// Resident service core: sdesc max timeout ms. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn sdesc_max_timeout_ms() -> int = 60000;


// Validate top-level service descriptor invariants (fail-closed)
/// Resident service core: sdesc validate. params: (service_id: int, ops_count: int, cap_mask: int, max_req: int, max_resp: int, timeout_ms: int, err_mask: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdesc_validate(service_id: int, ops_count: int, cap_mask: int, max_req: int, max_resp: int, timeout_ms: int, err_mask: int) -> int =
  service_id <= 0 ? gs_c_1() :
  (ops_count < 1 || ops_count > gs_c_64() ? gs_c_2() :
  (fschema_cap_mask_ok(cap_mask) == 0 ? gs_c_3() :
  (max_req < 0 || max_req > gs_c_64() ||
   max_resp < 0 || max_resp > gs_c_64() ? gs_c_4() :
  (timeout_ms < 1 || timeout_ms > sdesc_max_timeout_ms() ? gs_c_5() :
  (err_mask < 0 || (err_mask & 255) != err_mask ? gs_c_6() :
  0)))));

// Deterministic descriptor fingerprint (collision-sensitive mixing over all contract fields)
/// Resident service core: sdesc fingerprint. params: (service_id: int, ops_count: int, cap_mask: int, max_req: int, max_resp: int, timeout_ms: int, err_mask: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdesc_fingerprint(service_id: int, ops_count: int, cap_mask: int, max_req: int, max_resp: int, timeout_ms: int, err_mask: int) -> int =
  sdesc_magic() ^ (1 * 31) ^ (service_id * 131) ^ (ops_count * 17) ^
  (cap_mask * 29) ^ (max_req * 37) ^ (max_resp * 41) ^ (timeout_ms * 43) ^ (err_mask * 47);

// Validate a single operation entry (op_id > 0, req_cap subset of svc cap_mask, bounded sizes)
/// Resident service core: sdesc op ok. params: (op_id: int, req_cap: int, svc_cap: int, op_req: int, max_req: int, op_resp: int, max_resp: int, op_timeout_ms: int, svc_timeout_ms: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdesc_op_ok(op_id: int, req_cap: int, svc_cap: int, op_req: int, max_req: int, op_resp: int, max_resp: int, op_timeout_ms: int, svc_timeout_ms: int) -> int =
  op_id > 0 && req_cap >= 0 && (svc_cap & req_cap) == req_cap &&
  op_req >= 0 && op_req <= max_req &&
  op_resp >= 0 && op_resp <= max_resp &&
  op_timeout_ms >= 1 && op_timeout_ms <= svc_timeout_ms ? 1 : 0;
// === end std/service_descriptor.gs ===

// === begin std/service_dispatch.gs ===
// Canonical GS Standard Library: std/service_dispatch (ABI v1)
// Unified pure-GS zero-libc service dispatcher finite-state machine combining:
//   - std/service_frame.gs  (envelope magic/version/bounds/checksum/seq/backpressure: 601..608, 699)
//   - std/service_error.gs  (taxonomy domains 0..6/99, retryability, severity, fail-closed, HTTP status)
//   - std/net_contract.gs   (RPC/socket state machine, family/port/addr/MTU: 301..308)
//   - std/http_contract.gs  (HTTP/1.1 request-line/headers/CRLF/smuggling/body: 401..408)
//   - std/kv_contract.gs    (KV/WAL ops, bounds/truncation/CRC/seq/compaction FSM: 501..508)
//   - std/io_contract.gs    (IO_CTRL fd/rw_len/timeout/epoll/rw-classification: 1..4)
//
// Dispatcher FSM states:
//   0 = INIT
//   1 = FRAME_RECV
//   2 = FRAME_VALIDATED
//   3 = BP_CHECKED
//   4 = ROUTED
//   5 = DISPATCHED
//   6 = RESPONDED
//   7 = REJECTED_CLOSED
//   8 = RETRY_SCHEDULED
//
// Service classes (svc_id):
//   1 = RPC, 2 = HTTP, 3 = KV, 4 = IO_CTRL
//
// Packed response word layout (non-negative 38-bit integer):
//   bits [15:0]  = normalized error code (0..999)
//   bits [19:16] = fail-closed disposition (0=PROCEED, 1=RETRY, 2=REJECT_CLOSED)
//   bits [29:20] = canonical HTTP status (200..504)
//   bits [33:30] = next dispatcher FSM state (0..8)
//   bits [37:34] = error domain (0..6, or 15 for unknown 99)
//
// Zero duplicate function names across std/*.gs; all functions <= 6 args.

// ---- Frame constants ----
/// Resident service core: sdsp magic. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_magic() -> int = 1196639826;
/// Resident service core: sdsp valid svc. params: (svc_id: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_valid_svc(svc_id: int) -> int =
  ((svc_id >= 1) && (svc_id <= 4)) ? 1 : 0;

/// Resident service core: sdsp valid flags. params: (flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_valid_flags(flags: int) -> int =
  ((flags >= 0) && ((flags & 15) == flags)) ? 1 : 0;

/// Resident service core: sdsp valid state. params: (st: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_valid_state(st: int) -> int =
  ((st >= 0) && (st <= 8)) ? 1 : 0;

// ---- Dispatcher FSM transition table (returns 0 if legal, 702 if illegal) ----
/// Resident service core: sdsp fsm transition. params: (from_st: int, to_st: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_fsm_transition(from_st: int, to_st: int) -> int =
  ((sdsp_valid_state(from_st) == 0) || (sdsp_valid_state(to_st) == 0)) ? 702 :
  ((from_st == 0) && (to_st == 1)) ? 0 :
  ((from_st == 1) && ((to_st == 2) || (to_st == 7))) ? 0 :
  ((from_st == 2) && ((to_st == 3) || (to_st == 7) || (to_st == 8))) ? 0 :
  ((from_st == 3) && ((to_st == 4) || (to_st == 7) || (to_st == 8))) ? 0 :
  ((from_st == 4) && ((to_st == 5) || (to_st == 7) || (to_st == 8))) ? 0 :
  ((from_st == 5) && ((to_st == 6) || (to_st == 7) || (to_st == 8))) ? 0 :
  ((from_st == 6) && (to_st == 0)) ? 0 :
  ((from_st == 7) && (to_st == 0)) ? 0 :
  ((from_st == 8) && ((to_st == 1) || (to_st == 7))) ? 0 : 702;

// ---- Unified error taxonomy (mirrors std/service_error.gs) ----
/// Resident service core: sdsp err domain. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_err_domain(code: int) -> int =
  (code == 0) ? 0 :
  ((code >= 1) && (code <= 4)) ? 1 :
  (((code >= 101) && (code <= 107)) || (code == 201)) ? 2 :
  (((code >= 301) && (code <= 308)) || (code == 399)) ? 3 :
  (((code >= 401) && (code <= 408)) || (code == 499)) ? 4 :
  (((code >= 501) && (code <= 508)) || (code == 599)) ? 5 :
  (((code >= 601) && (code <= 608)) || (code == 699)) ? 6 : 99;

/// Resident service core: sdsp err retryable. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_err_retryable(code: int) -> int =
  ((code == 1) || (code == 3) || (code == 306) || (code == 307) || (code == 606)) ? 1 : 0;

/// Resident service core: sdsp err http status. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_err_http_status(code: int) -> int =
  (code == 0) ? 200 :
  (code == 1) ? 503 :
  (code == 2) ? 502 :
  (code == 3) ? 504 :
  (code == 4) ? 500 :
  ((code >= 101) && (code <= 107)) ? 400 :
  (code == 201) ? 501 :
  (code == 306) ? 429 :
  (code == 307) ? 504 :
  ((code >= 301) && (code <= 308)) ? 400 :
  (code == 399) ? 501 :
  (code == 407) ? 413 :
  ((code >= 401) && (code <= 408)) ? 400 :
  (code == 499) ? 501 :
  ((code == 505) || (code == 508)) ? 409 :
  (code == 507) ? 500 :
  ((code >= 501) && (code <= 506)) ? 400 :
  (code == 599) ? 501 :
  (code == 606) ? 429 :
  (code == 608) ? 409 :
  ((code >= 601) && (code <= 607)) ? 400 :
  (code == 699) ? 501 : 500;

/// Resident service core: sdsp norm code. params: (raw_code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_norm_code(raw_code: int) -> int =
  (raw_code == 0) ? 0 :
  (sdsp_err_domain(raw_code) != 99) ? raw_code : 999;

// ---- Stage 1: Frame ingest & validation (magic/ver/svc/flags/bounds/truncation) ----
/// Resident service core: sdsp ingest frame. params: (magic: int, version: int, svc_id: int, payload_len: int, avail_bytes: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_ingest_frame(magic: int, version: int, svc_id: int, payload_len: int, avail_bytes: int, flags: int) -> int =
  (magic != sdsp_magic()) ? 601 :
  (version != 1) ? 602 :
  (sdsp_valid_svc(svc_id) == 0) ? 603 :
  (sdsp_valid_flags(flags) == 0) ? 603 :
  ((payload_len < 0) || (payload_len > 16777216)) ? 604 :
  (avail_bytes < (32 + payload_len)) ? 607 : 0;

// ---- Stage 2: Backpressure + sequence monotonicity ----
// Returns: 0=OK, 1=SHED_SOFT (>=80% depth), 603=bad flags, 606=REJECT_HARD, 608=seq replay
/// Resident service core: sdsp check bp and seq. params: (depth: int, max_depth: int, peer_bp: int, flags: int, prev_seq: int, next_seq: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_check_bp_and_seq(depth: int, max_depth: int, peer_bp: int, flags: int, prev_seq: int, next_seq: int) -> int =
  (sdsp_valid_flags(flags) == 0) ? 603 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 608 :
  ((max_depth <= 0) || (depth < 0)) ? 606 :
  ((peer_bp != 0) || (depth >= max_depth) || ((flags & 4) != 0)) ? 606 :
  ((depth * 10) >= (max_depth * 8)) ? 1 : 0;

// ---- Stage 3a: Route RPC (svc_id=1) via net_contract ----
/// Resident service core: sdsp net trans ok. params: (from_st: int, to_st: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_net_trans_ok(from_st: int, to_st: int) -> int =
  ((from_st < 0) || (from_st > 7) || (to_st < 0) || (to_st > 7)) ? 0 :
  ((from_st == 0) && (to_st == 1)) ? 1 :
  ((from_st == 1) && ((to_st == 2) || (to_st == 4) || (to_st == 0) || (to_st == 7))) ? 1 :
  ((from_st == 2) && ((to_st == 3) || (to_st == 4) || (to_st == 0) || (to_st == 7))) ? 1 :
  ((from_st == 3) && ((to_st == 6) || (to_st == 0) || (to_st == 7))) ? 1 :
  ((from_st == 4) && ((to_st == 5) || (to_st == 0) || (to_st == 7))) ? 1 :
  ((from_st == 5) && ((to_st == 6) || (to_st == 0) || (to_st == 7))) ? 1 :
  ((from_st == 6) && ((to_st == 0) || (to_st == 7))) ? 1 :
  ((from_st == 7) && (to_st == 0)) ? 1 : 0;

/// Resident service core: sdsp route net. params: (fam: int, port: int, addr_len: int, mtu: int, from_st: int, to_st: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_route_net(fam: int, port: int, addr_len: int, mtu: int, from_st: int, to_st: int) -> int =
  ((fam != 1) && (fam != 2) && (fam != 3)) ? 301 :
  (sdsp_net_trans_ok(from_st, to_st) == 0) ? 302 :
  ((fam == 1) && (port != 0)) ? 303 :
  ((fam != 1) && ((port < 1) || (port > 65535))) ? 303 :
  ((fam == 1) && ((addr_len < 1) || (addr_len > 107))) ? 305 :
  ((fam == 2) && (addr_len != 4)) ? 305 :
  ((fam == 3) && (addr_len != 16)) ? 305 :
  ((fam == 1) && !((mtu == 0) || ((mtu >= 64) && (mtu <= 65536)))) ? 304 :
  ((fam == 2) && ((mtu < 576) || (mtu > 9000))) ? 304 :
  ((fam == 3) && ((mtu < 1280) || (mtu > 9000))) ? 304 : 0;

// ---- Stage 3b: Route HTTP (svc_id=2) via http_contract ----
/// Resident service core: sdsp route http. params: (method_id: int, ver: int, target_len: int, hdr_bytes: int, hdr_flags: int, content_len: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_route_http(method_id: int, ver: int, target_len: int, hdr_bytes: int, hdr_flags: int, content_len: int) -> int =
  ((method_id < 1) || (method_id > 7)) ? 401 :
  ((ver != 10) && (ver != 11)) ? 402 :
  ((target_len <= 0) || (target_len > 8192)) ? 403 :
  (hdr_flags != 0) ? 405 :
  ((hdr_bytes < 0) || (hdr_bytes > 32768)) ? 404 :
  ((content_len < 0) || (content_len > 16777216)) ? 407 :
  ((content_len > 0) && !((method_id == 3) || (method_id == 4) || (method_id == 7))) ? 407 : 0;

// ---- Stage 3c: Route KV (svc_id=3) via kv_contract ----
/// Resident service core: sdsp kv trans ok. params: (from_st: int, to_st: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_kv_trans_ok(from_st: int, to_st: int) -> int =
  ((from_st < 0) || (from_st > 7) || (to_st < 0) || (to_st > 7)) ? 0 :
  ((from_st == 0) && ((to_st == 1) || (to_st == 7))) ? 1 :
  ((from_st == 1) && ((to_st == 2) || (to_st == 3) || (to_st == 6) || (to_st == 7))) ? 1 :
  ((from_st == 2) && ((to_st == 3) || (to_st == 6))) ? 1 :
  ((from_st == 3) && ((to_st == 4) || (to_st == 5) || (to_st == 6) || (to_st == 7))) ? 1 :
  ((from_st == 4) && ((to_st == 5) || (to_st == 3) || (to_st == 6))) ? 1 :
  ((from_st == 5) && ((to_st == 3) || (to_st == 7) || (to_st == 6))) ? 1 :
  ((from_st == 6) && ((to_st == 1) || (to_st == 7))) ? 1 :
  ((from_st == 7) && (to_st == 0)) ? 1 : 0;

/// Resident service core: sdsp route kv. params: (op_type: int, key_len: int, val_len: int, avail_bytes: int, from_st: int, to_st: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_route_kv(op_type: int, key_len: int, val_len: int, avail_bytes: int, from_st: int, to_st: int) -> int =
  ((op_type < 1) || (op_type > 4)) ? 503 :
  (sdsp_kv_trans_ok(from_st, to_st) == 0) ? 507 :
  ((key_len <= 0) || (key_len > 4096)) ? 504 :
  ((val_len < 0) || (val_len > 16777216)) ? 504 :
  (((op_type == 1) || (op_type == 3)) && (val_len != 0)) ? 504 :
  (avail_bytes < (24 + key_len + val_len)) ? 506 : 0;

// ---- Stage 3d: Route IO_CTRL (svc_id=4) via io_contract ----
/// Resident service core: sdsp route io. params: (fd: int, rw_len: int, cap: int, timeout_ms: int, epoll_op: int, raw_rc: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_route_io(fd: int, rw_len: int, cap: int, timeout_ms: int, epoll_op: int, raw_rc: int) -> int =
  ((fd < 0) || (fd >= 1048576)) ? 4 :
  ((rw_len < 0) || (rw_len > 67108864) || (cap < rw_len)) ? 4 :
  !((timeout_ms == (0 - 1)) || ((timeout_ms >= 0) && (timeout_ms <= 86400000))) ? 3 :
  ((epoll_op != 1) && (epoll_op != 2) && (epoll_op != 3)) ? 4 :
  (raw_rc > 0) ? 0 :
  (raw_rc == 0) ? 2 :
  let err = 0 - raw_rc in
  ((err == 4) || (err == 11)) ? 1 :
  (err == 110) ? 3 : 4;

// ---- Stage 4: Pack fail-closed normalized response word ----
/// Resident service core: sdsp pack response. params: (norm_code: int, disp: int, http_status: int, next_st: int, dom: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_pack_response(norm_code: int, disp: int, http_status: int, next_st: int, dom: int) -> int =
  let dom_nibble = (dom == 99) ? 15 : (dom & 15) in
  (norm_code & 65535) |
  ((disp & 15) << 16) |
  ((http_status & 1023) << 20) |
  ((next_st & 15) << 30) |
  (dom_nibble << 34);

/// Resident service core: sdsp normalize response. params: (svc_id: int, raw_code: int, cur_st: int, peer_bp: int, retry_cnt: int, max_retries: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_normalize_response(svc_id: int, raw_code: int, cur_st: int, peer_bp: int, retry_cnt: int, max_retries: int) -> int =
  let eff_code =
    (sdsp_valid_svc(svc_id) == 0) ? 603 :
    (sdsp_valid_state(cur_st) == 0) ? 699 :
    (peer_bp != 0) ? 606 :
    sdsp_norm_code(raw_code) in
  let dom = sdsp_err_domain(eff_code) in
  let http_st = sdsp_err_http_status(eff_code) in
  let can_retry = ((sdsp_err_retryable(eff_code) == 1) && (retry_cnt >= 0) && (retry_cnt < max_retries)) ? 1 : 0 in
  let disp = (eff_code == 0) ? 0 : (can_retry == 1) ? 1 : 2 in
  let next_st = (eff_code == 0) ? 6 : (can_retry == 1) ? 8 : 7 in
  sdsp_pack_response(eff_code, disp, http_st, next_st, dom);

// ---- End-to-end single-call dispatch pipeline ----
/// Resident service core: sdsp dispatch pipeline. params: (svc_id: int, payload_len: int, avail_bytes: int, depth: int, max_depth: int, sub_code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_dispatch_pipeline(svc_id: int, payload_len: int, avail_bytes: int, depth: int, max_depth: int, sub_code: int) -> int =
  let fe = sdsp_ingest_frame(sdsp_magic(), 1, svc_id, payload_len, avail_bytes, 0) in
  let bp = (fe != 0) ? fe : sdsp_check_bp_and_seq(depth, max_depth, 0, 0, 1, 2) in
  let rc = (fe != 0) ? fe : (bp == 606 || bp == 603 || bp == 608) ? bp : sub_code in
  sdsp_normalize_response(svc_id, rc, 5, 0, 0, 3);

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
/// Resident service core: sdsp selftest. params: (seed: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sdsp_selftest(seed: int) -> int =
  let z = seed & 0 in
  let m = sdsp_magic() in
  let e1 = (sdsp_fsm_transition(0, 1) == 0 && sdsp_fsm_transition(1, 2) == 0 && sdsp_fsm_transition(2, 3) == 0 && sdsp_fsm_transition(3, 4) == 0 && sdsp_fsm_transition(4, 5) == 0 && sdsp_fsm_transition(5, 6) == 0 && sdsp_fsm_transition(0, 6) == 702) ? 0 : 1 in
  let e2 = (sdsp_ingest_frame(m, 1, 1, 64, 96, z) == 0 && sdsp_ingest_frame(123, 1, 1, 64, 96, 0) == 601 && sdsp_ingest_frame(m, 2, 1, 64, 96, 0) == 602 && sdsp_ingest_frame(m, 1, 9, 64, 96, 0) == 603 && sdsp_ingest_frame(m, 1, 2, 64, 95, 0) == 607) ? 0 : 2 in
  let e3 = (sdsp_check_bp_and_seq(10, 100, 0, 0, 1, 2) == 0 && sdsp_check_bp_and_seq(85, 100, 0, 0, 1, 2) == 1 && sdsp_check_bp_and_seq(100, 100, 0, 0, 1, 2) == 606 && sdsp_check_bp_and_seq(10, 100, 0, 0, 5, 5) == 608) ? 0 : 4 in
  let e4 = (sdsp_route_net(2, 8080, 4, 1500, 4, 5) == 0 && sdsp_route_net(4, 80, 4, 1500, 4, 5) == 301 && sdsp_route_net(2, 8080, 4, 1500, 0, 5) == 302) ? 0 : 8 in
  let e5 = (sdsp_route_http(1, 11, 16, 256, 0, 0) == 0 && sdsp_route_http(1, 11, 16, 256, 1, 0) == 405 && sdsp_route_http(1, 11, 16, 256, 0, 10) == 407) ? 0 : 16 in
  let e6 = (sdsp_route_kv(2, 16, 64, 104, 3, 4) == 0 && sdsp_route_kv(2, 16, 64, 103, 3, 4) == 506 && sdsp_route_kv(1, 16, 1, 50, 3, 4) == 504 && sdsp_route_kv(2, 16, 64, 104, 0, 3) == 507) ? 0 : 32 in
  let e7 = (sdsp_route_io(4, 64, 128, 500, 1, 64) == 0 && sdsp_route_io(4, 64, 128, 500, 1, 0) == 2 && sdsp_route_io(4, 64, 128, 500, 1, 0 - 11) == 1 && sdsp_route_io(4, 64, 128, 500, 1, 0 - 110) == 3) ? 0 : 64 in
  let w_ok = sdsp_dispatch_pipeline(2, 64, 96, 10, 100, 0) in
  let w_bp = sdsp_dispatch_pipeline(2, 64, 96, 100, 100, 0) in
  let w_unk = sdsp_normalize_response(2, 777, 5, 0, 0, 3) in
  let e8 = ((w_ok & 65535) == 0 && ((w_ok >> 20) & 1023) == 200 && ((w_ok >> 30) & 15) == 6) ? 0 : 128 in
  let e9 = ((w_bp & 65535) == 606 && ((w_bp >> 16) & 15) == 1 && ((w_bp >> 20) & 1023) == 429 && ((w_bp >> 30) & 15) == 8) ? 0 : 256 in
  let e10 = ((w_unk & 65535) == 999 && ((w_unk >> 16) & 15) == 2 && ((w_unk >> 20) & 1023) == 500 && ((w_unk >> 30) & 15) == 7 && ((w_unk >> 34) & 15) == 15) ? 0 : 512 in
  e1 | e2 | e3 | e4 | e5 | e6 | e7 | e8 | e9 | e10;
// === end std/service_dispatch.gs ===

// === begin std/service_error.gs ===
// Canonical GS Standard Library: std/service_error (ABI v1)
// Unified error taxonomy across system services:
//   domain 0 = OK (code 0)
//   domain 1 = IO      (std/io_contract.gs: 1..4)
//   domain 2 = SCHEMA  (std/schema.gs: 101..107, 201)
//   domain 3 = NET     (std/net_contract.gs: 301..308, 399)
//   domain 4 = HTTP    (std/http_contract.gs: 401..408, 499)
//   domain 5 = KV      (std/kv_contract.gs: 501..508, 599)
//   domain 6 = FRAME   (std/service_frame.gs: 601..608, 699)
//   domain 99 = UNKNOWN (fail-closed)
//
// Severity levels:
//   0 = OK
//   1 = TRANSIENT (retryable)
//   2 = CLIENT_OR_EOF (non-retryable, safe drop)
//   3 = SECURITY_OR_INTEGRITY (fail-closed hard reject)
//   4 = FATAL_INTERNAL (fail-closed abort)
//
// Fail-closed disposition:
//   0 = PROCEED (code == 0)
//   1 = RETRY_WITH_BACKOFF (transient retryable)
//   2 = REJECT_CLOSED (hard reject / drop / abort)

// ---- Domain lookup ----
/// Resident service core: serr domain. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn serr_domain(code: int) -> int =
  (code == 0) ? 0 :
  ((code >= 1) && (code <= 4)) ? 1 :
  (((code >= 101) && (code <= 107)) || (code == 201)) ? 2 :
  (((code >= 301) && (code <= 308)) || (code == 399)) ? 3 :
  (((code >= 401) && (code <= 408)) || (code == 499)) ? 4 :
  (((code >= 501) && (code <= 508)) || (code == 599)) ? 5 :
  (((code >= 601) && (code <= 608)) || (code == 699)) ? 6 : 99;

// ---- Exact known-code predicate (1 = known, 0 = unknown/fail-closed) ----
/// Resident service core: serr is known. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn serr_is_known(code: int) -> int =
  (serr_domain(code) != 99) ? 1 : 0;

// ---- Retryability (1 = retryable transient, 0 = non-retryable fail-closed) ----
/// Resident service core: serr retryable. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn serr_retryable(code: int) -> int =
  ((code == 1) || (code == 3) || (code == 306) || (code == 307) || (code == 606)) ? 1 : 0;

// ---- Severity classification ----
/// Resident service core: serr severity. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn serr_severity(code: int) -> int =
  (code == 0) ? 0 :
  (serr_retryable(code) == 1) ? 1 :
  ((code == 405) || (code == 406) || (code == 501) || (code == 505) || (code == 508) ||
   (code == 601) || (code == 605) || (code == 608)) ? 3 :
  ((code == 4) || (code == 201) || (code == 302) || (code == 399) ||
   (code == 499) || (code == 507) || (code == 599) || (code == 699) ||
   (serr_is_known(code) == 0)) ? 4 : 2;

// ---- Fail-closed disposition ----
/// Resident service core: serr fail closed. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn serr_fail_closed(code: int) -> int =
  (code == 0) ? 0 :
  (serr_retryable(code) == 1) ? 1 : 2;

// ---- Canonical HTTP status mapping ----
/// Resident service core: serr http status. params: (code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn serr_http_status(code: int) -> int =
  (code == 0) ? 200 :
  (code == 1) ? 503 :
  (code == 2) ? 502 :
  (code == 3) ? 504 :
  (code == 4) ? 500 :
  ((code >= 101) && (code <= 107)) ? 400 :
  (code == 201) ? 501 :
  (code == 306) ? 429 :
  (code == 307) ? 504 :
  ((code >= 301) && (code <= 308)) ? 400 :
  (code == 399) ? 501 :
  (code == 407) ? 413 :
  ((code >= 401) && (code <= 408)) ? 400 :
  (code == 499) ? 501 :
  ((code == 505) || (code == 508)) ? 409 :
  (code == 507) ? 500 :
  ((code >= 501) && (code <= 506)) ? 400 :
  (code == 599) ? 501 :
  (code == 606) ? 429 :
  (code == 608) ? 409 :
  ((code >= 601) && (code <= 607)) ? 400 :
  (code == 699) ? 501 : 500;

// ---- Domain-code normalization (returns code if valid pair, else 999) ----
/// Resident service core: serr normalize. params: (domain: int, code: int); returns `int` (pure/deterministic contract; check caller bounds).
fn serr_normalize(domain: int, code: int) -> int =
  (code == 0) ? 0 :
  ((domain >= 1) && (domain <= 6) && (serr_domain(code) == domain)) ? code : 999;

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
/// Resident service core: serr selftest. params: (seed: int); returns `int` (negative/`-1` on error or invalid input).
fn serr_selftest(seed: int) -> int =
  let z = seed & 0 in
  let e1 = (serr_domain(z) == 0 && serr_domain(1) == 1 && serr_domain(101) == 2 && serr_domain(301) == 3 && serr_domain(401) == 4 && serr_domain(501) == 5 && serr_domain(601) == 6 && serr_domain(777) == 99) ? 0 : 1 in
  let e2 = (serr_is_known(0) == 1 && serr_is_known(406) == 1 && serr_is_known(608) == 1 && serr_is_known(999) == 0 && serr_is_known(-1) == 0) ? 0 : 2 in
  let e3 = (serr_retryable(1) == 1 && serr_retryable(3) == 1 && serr_retryable(306) == 1 && serr_retryable(606) == 1 && serr_retryable(406) == 0 && serr_retryable(505) == 0) ? 0 : 4 in
  let e4 = (serr_severity(0) == 0 && serr_severity(306) == 1 && serr_severity(401) == 2 && serr_severity(406) == 3 && serr_severity(505) == 3 && serr_severity(507) == 4 && serr_severity(777) == 4) ? 0 : 8 in
  let e5 = (serr_fail_closed(0) == 0 && serr_fail_closed(307) == 1 && serr_fail_closed(405) == 2 && serr_fail_closed(777) == 2) ? 0 : 16 in
  let e6 = (serr_http_status(0) == 200 && serr_http_status(306) == 429 && serr_http_status(606) == 429 && serr_http_status(407) == 413 && serr_http_status(505) == 409 && serr_http_status(777) == 500) ? 0 : 32 in
  let e7 = (serr_normalize(4, 406) == 406 && serr_normalize(3, 406) == 999 && serr_normalize(5, 0) == 0) ? 0 : 64 in
  e1 | e2 | e3 | e4 | e5 | e6 | e7;
// === end std/service_error.gs ===

// === begin std/service_frame.gs ===
// Canonical GS Standard Library: std/service_frame (ABI v1)
// Unified framing/envelope for RPC/HTTP/KV system service calls:
// magic/version validation, service_id & flags mask checks, bounds/truncation,
// deterministic non-zero checksum verification, sequence monotonicity, and
// backpressure propagation.
//
// Error codes (fail-closed, unified with std/service_error.gs):
//   0   = OK
//   601 = invalid frame magic (expected 1196639826 == "GSFR" / 0x47534652)
//   602 = unsupported envelope version (expected 1)
//   603 = invalid service_id (1=RPC, 2=HTTP, 3=KV, 4=IO_CTRL) or forbidden flags
//   604 = payload length out of bounds (0..16777216)
//   605 = checksum mismatch or zero checksum
//   606 = backpressure hard reject (depth >= max_depth or peer_bp != 0)
//   607 = truncated frame (avail_bytes < header_bytes + payload_len)
//   608 = sequence monotonicity / replay violation (prev_seq < 0 or next_seq <= prev_seq)
//   699 = unknown op

// ---- Constants ----

// ---- Flags validator (bits 0..3 only; fail-closed on negative or unknown bits) ----

// ---- Envelope header validator ----
/// Resident service core: sfrm check envelope. params: (magic: int, version: int, svc_id: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sfrm_check_envelope(magic: int, version: int, svc_id: int, flags: int) -> int =
  (magic != 1196639826) ? 601 :
  (version != 1) ? 602 :
  ((((svc_id) >= 1) && ((svc_id) <= 4) ? 1 : 0) == 0) ? 603 :
  ((((flags) >= 0) && (((flags) & 15) == (flags)) ? 1 : 0) == 0) ? 603 : 0;

// ---- Payload bounds & truncation validator ----
/// Resident service core: sfrm check bounds. params: (svc_id: int, payload_len: int, avail_bytes: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sfrm_check_bounds(svc_id: int, payload_len: int, avail_bytes: int, flags: int) -> int =
  ((((svc_id) >= 1) && ((svc_id) <= 4) ? 1 : 0) == 0) ? 603 :
  ((((flags) >= 0) && (((flags) & 15) == (flags)) ? 1 : 0) == 0) ? 603 :
  ((payload_len < 0) || (payload_len > 16777216)) ? 604 :
  (avail_bytes < (32 + payload_len)) ? 607 : 0;

// ---- Deterministic non-zero 31-bit envelope checksum ----
/// Resident service core: sfrm checksum. params: (svc_id: int, version: int, seq: int, payload_len: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sfrm_checksum(svc_id: int, version: int, seq: int, payload_len: int, flags: int) -> int =
  let h0 = 2166136261 in
  let h1 = ((h0 ^ (svc_id + 17)) * 16777619) & 2147483647 in
  let h2 = ((h1 ^ (version + 31)) * 16777619) & 2147483647 in
  let h3 = ((h2 ^ (seq + 131)) * 16777619) & 2147483647 in
  let h4 = ((h3 ^ (payload_len + 257)) * 16777619) & 2147483647 in
  let h5 = ((h4 ^ (flags + 521)) * 16777619) & 2147483647 in
  (h5 == 0) ? 1 : h5;

// ---- Checksum & sequence monotonicity validator ----
/// Resident service core: sfrm check integrity. params: (expected_ck: int, actual_ck: int, prev_seq: int, next_seq: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sfrm_check_integrity(expected_ck: int, actual_ck: int, prev_seq: int, next_seq: int) -> int =
  ((expected_ck == 0) || (actual_ck == 0) || (expected_ck != actual_ck)) ? 605 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 608 : 0;

// ---- Backpressure propagation validator ----
// Returns: 0 = OK, 1 = SHED_SOFT (>= 80% queue depth), 606 = REJECT_HARD (full or peer_bp != 0)
/// Resident service core: sfrm check backpressure. params: (depth: int, max_depth: int, peer_bp: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sfrm_check_backpressure(depth: int, max_depth: int, peer_bp: int, flags: int) -> int =
  ((((flags) >= 0) && (((flags) & 15) == (flags)) ? 1 : 0) == 0) ? 603 :
  ((max_depth <= 0) || (depth < 0)) ? 606 :
  ((peer_bp != 0) || (depth >= max_depth) || ((flags & 4) != 0)) ? 606 :
  ((depth * 10) >= (max_depth * 8)) ? 1 : 0;

// ---- Combined envelope + bounds validator (<=6 args) ----
/// Resident service core: sfrm check full header. params: (magic: int, version: int, svc_id: int, payload_len: int, avail_bytes: int, flags: int); returns `int` (pure/deterministic contract; check caller bounds).
fn sfrm_check_full_header(magic: int, version: int, svc_id: int, payload_len: int, avail_bytes: int, flags: int) -> int =
  let e = sfrm_check_envelope(magic, version, svc_id, flags) in
  (e != 0) ? e : sfrm_check_bounds(svc_id, payload_len, avail_bytes, flags);

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
/// Resident service core: sfrm selftest. params: (seed: int); returns `int` (negative/`-1` on error or invalid input).
fn sfrm_selftest(seed: int) -> int =
  let z = seed & 0 in
  let m = 1196639826 in
  let ck = sfrm_checksum(1, 1, 10, 64, 0) in
  let e1 = (sfrm_check_envelope(m, 1, 1, z) == 0 && sfrm_check_envelope(123, 1, 1, 0) == 601 && sfrm_check_envelope(m, 2, 1, 0) == 602 && sfrm_check_envelope(m, 1, 9, 0) == 603 && sfrm_check_envelope(m, 1, 1, 16) == 603) ? 0 : 1 in
  let e2 = (sfrm_check_bounds(2, 64, 96, 0) == 0 && sfrm_check_bounds(2, 64, 95, 0) == 607 && sfrm_check_bounds(2, -1, 96, 0) == 604) ? 0 : 2 in
  let e3 = (ck > 0 && sfrm_check_integrity(ck, ck, 9, 10) == 0 && sfrm_check_integrity(ck, ck + 1, 9, 10) == 605 && sfrm_check_integrity(0, 0, 9, 10) == 605 && sfrm_check_integrity(ck, ck, 10, 10) == 608) ? 0 : 4 in
  let e4 = (sfrm_check_backpressure(10, 100, 0, 0) == 0 && sfrm_check_backpressure(80, 100, 0, 0) == 1 && sfrm_check_backpressure(100, 100, 0, 0) == 606 && sfrm_check_backpressure(10, 100, 1, 0) == 606 && sfrm_check_backpressure(10, 100, 0, 4) == 606) ? 0 : 8 in
  let e5 = (sfrm_check_full_header(m, 1, 3, 16, 48, 2) == 0 && sfrm_check_full_header(m, 1, 3, 16, 47, 2) == 607) ? 0 : 16 in
  e1 | e2 | e3 | e4 | e5;
// === end std/service_frame.gs ===

