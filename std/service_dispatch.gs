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
fn sdsp_magic() -> int = 1196639826;
fn sdsp_version() -> int = 1;
fn sdsp_header_bytes() -> int = 32;
fn sdsp_max_payload() -> int = 16777216;
fn sdsp_allowed_flags_mask() -> int = 15;

// ---- FSM constants ----
fn sdsp_st_init() -> int = 0;
fn sdsp_st_frame_recv() -> int = 1;
fn sdsp_st_frame_valid() -> int = 2;
fn sdsp_st_bp_checked() -> int = 3;
fn sdsp_st_routed() -> int = 4;
fn sdsp_st_dispatched() -> int = 5;
fn sdsp_st_responded() -> int = 6;
fn sdsp_st_rejected() -> int = 7;
fn sdsp_st_retry() -> int = 8;

fn sdsp_valid_svc(svc_id: int) -> int =
  ((svc_id >= 1) && (svc_id <= 4)) ? 1 : 0;

fn sdsp_valid_flags(flags: int) -> int =
  ((flags >= 0) && ((flags & sdsp_allowed_flags_mask()) == flags)) ? 1 : 0;

fn sdsp_valid_state(st: int) -> int =
  ((st >= 0) && (st <= 8)) ? 1 : 0;

// ---- Dispatcher FSM transition table (returns 0 if legal, 702 if illegal) ----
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
fn sdsp_err_domain(code: int) -> int =
  (code == 0) ? 0 :
  ((code >= 1) && (code <= 4)) ? 1 :
  (((code >= 101) && (code <= 107)) || (code == 201)) ? 2 :
  (((code >= 301) && (code <= 308)) || (code == 399)) ? 3 :
  (((code >= 401) && (code <= 408)) || (code == 499)) ? 4 :
  (((code >= 501) && (code <= 508)) || (code == 599)) ? 5 :
  (((code >= 601) && (code <= 608)) || (code == 699)) ? 6 : 99;

fn sdsp_err_retryable(code: int) -> int =
  ((code == 1) || (code == 3) || (code == 306) || (code == 307) || (code == 606)) ? 1 : 0;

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

fn sdsp_norm_code(raw_code: int) -> int =
  (raw_code == 0) ? 0 :
  (sdsp_err_domain(raw_code) != 99) ? raw_code : 999;

// ---- Stage 1: Frame ingest & validation (magic/ver/svc/flags/bounds/truncation) ----
fn sdsp_ingest_frame(magic: int, version: int, svc_id: int, payload_len: int, avail_bytes: int, flags: int) -> int =
  (magic != sdsp_magic()) ? 601 :
  (version != sdsp_version()) ? 602 :
  (sdsp_valid_svc(svc_id) == 0) ? 603 :
  (sdsp_valid_flags(flags) == 0) ? 603 :
  ((payload_len < 0) || (payload_len > sdsp_max_payload())) ? 604 :
  (avail_bytes < (sdsp_header_bytes() + payload_len)) ? 607 : 0;

// ---- Stage 2: Backpressure + sequence monotonicity ----
// Returns: 0=OK, 1=SHED_SOFT (>=80% depth), 603=bad flags, 606=REJECT_HARD, 608=seq replay
fn sdsp_check_bp_and_seq(depth: int, max_depth: int, peer_bp: int, flags: int, prev_seq: int, next_seq: int) -> int =
  (sdsp_valid_flags(flags) == 0) ? 603 :
  ((prev_seq < 0) || (next_seq <= prev_seq)) ? 608 :
  ((max_depth <= 0) || (depth < 0)) ? 606 :
  ((peer_bp != 0) || (depth >= max_depth) || ((flags & 4) != 0)) ? 606 :
  ((depth * 10) >= (max_depth * 8)) ? 1 : 0;

// ---- Stage 3a: Route RPC (svc_id=1) via net_contract ----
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
fn sdsp_route_http(method_id: int, ver: int, target_len: int, hdr_bytes: int, hdr_flags: int, content_len: int) -> int =
  ((method_id < 1) || (method_id > 7)) ? 401 :
  ((ver != 10) && (ver != 11)) ? 402 :
  ((target_len <= 0) || (target_len > 8192)) ? 403 :
  (hdr_flags != 0) ? 405 :
  ((hdr_bytes < 0) || (hdr_bytes > 32768)) ? 404 :
  ((content_len < 0) || (content_len > 16777216)) ? 407 :
  ((content_len > 0) && !((method_id == 3) || (method_id == 4) || (method_id == 7))) ? 407 : 0;

// ---- Stage 3c: Route KV (svc_id=3) via kv_contract ----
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

fn sdsp_route_kv(op_type: int, key_len: int, val_len: int, avail_bytes: int, from_st: int, to_st: int) -> int =
  ((op_type < 1) || (op_type > 4)) ? 503 :
  (sdsp_kv_trans_ok(from_st, to_st) == 0) ? 507 :
  ((key_len <= 0) || (key_len > 4096)) ? 504 :
  ((val_len < 0) || (val_len > 16777216)) ? 504 :
  (((op_type == 1) || (op_type == 3)) && (val_len != 0)) ? 504 :
  (avail_bytes < (24 + key_len + val_len)) ? 506 : 0;

// ---- Stage 3d: Route IO_CTRL (svc_id=4) via io_contract ----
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
fn sdsp_pack_response(norm_code: int, disp: int, http_status: int, next_st: int, dom: int) -> int =
  let dom_nibble = (dom == 99) ? 15 : (dom & 15) in
  (norm_code & 65535) |
  ((disp & 15) << 16) |
  ((http_status & 1023) << 20) |
  ((next_st & 15) << 30) |
  (dom_nibble << 34);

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
  let next_st = (eff_code == 0) ? sdsp_st_responded() : (can_retry == 1) ? sdsp_st_retry() : sdsp_st_rejected() in
  sdsp_pack_response(eff_code, disp, http_st, next_st, dom);

// ---- End-to-end single-call dispatch pipeline ----
fn sdsp_dispatch_pipeline(svc_id: int, payload_len: int, avail_bytes: int, depth: int, max_depth: int, sub_code: int) -> int =
  let fe = sdsp_ingest_frame(sdsp_magic(), sdsp_version(), svc_id, payload_len, avail_bytes, 0) in
  let bp = (fe != 0) ? fe : sdsp_check_bp_and_seq(depth, max_depth, 0, 0, 1, 2) in
  let rc = (fe != 0) ? fe : (bp == 606 || bp == 603 || bp == 608) ? bp : sub_code in
  sdsp_normalize_response(svc_id, rc, sdsp_st_dispatched(), 0, 0, 3);

// ---- Self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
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

fn main(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (op == 1) ? sdsp_ingest_frame(sdsp_magic(), a, b, c, d, e) :
  (op == 2) ? sdsp_check_bp_and_seq(a, b, c, d, e, e + 1) :
  (op == 3) ? sdsp_route_net(a, b, c, 1500, d, e) :
  (op == 4) ? sdsp_route_http(a, b, c, d, 0, e) :
  (op == 5) ? sdsp_route_kv(a, b, c, d, 3, e) :
  (op == 6) ? sdsp_route_io(a, b, c, d, e, b) :
  (op == 7) ? sdsp_normalize_response(a, b, c, d, e, 3) :
  (op == 8) ? sdsp_dispatch_pipeline(a, b, c, d, e, 0) :
  (op == 9) ? sdsp_fsm_transition(a, b) :
  (op == 10) ? sdsp_selftest(a) :
  (op == 11) ? sdsp_ingest_frame(a, b, c, d, e, 0) :
  (op == 12) ? sdsp_check_bp_and_seq(a, b, 0, 0, c, d) :
  (op == 13) ? sdsp_route_http(a, b, c, d, e, 0) :
  (op == 14) ? sdsp_route_io(a, b, c, 500, d, e) :
  (op == 15) ? sdsp_dispatch_pipeline(a, b, c, d, 100, e) : 699;
