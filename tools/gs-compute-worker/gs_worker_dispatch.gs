// tools/gs-compute-worker/gs_worker_dispatch.gs — Pure-GS Zero-Libc Daemon-Side
// Direct Worker Dispatch & Cross-Node Offload Framing Contract (GSDW0001).
// Nodes: 0 = local(de3), 1 = de2, 2 = ru-spaceweb.
// Return codes:
//   0 = DISPATCH_OK (admitted, framed, routed)
//   1 = REJECT_OR_THROTTLED (bulk GCRA backpressure or invalid frame bounds)
//   2 = TIMEOUT_OR_CORRUPT_HEADER (fail-closed)
//   3 = INVALID_INPUT (negative params / unknown lane / unknown node)

fn gsdw_frame_ok(magic_ok: int, payload_bytes: int, timeout_ms: int, node_id: int) -> int =
  (magic_ok < 0 || payload_bytes < 0 || timeout_ms < 0 || node_id < 0) ? 3 :
  (node_id > 2 ? 3 :
   ((magic_ok != 1 || timeout_ms == 0) ? 2 :
    ((payload_bytes < 48 || payload_bytes > 4194304 || timeout_ms > 60000) ? 1 : 0)));

fn dispatch_gcra(lane: int, slack_ok: int) -> int =
  (lane < 0 || slack_ok < 0) ? 3 :
  (lane == 0 ? 0 :
   (lane == 1 ? (slack_ok == 1 ? 0 : 1) : 3));

fn dispatch_route(lane: int, slack_ok: int, magic_ok: int, payload_bytes: int,
                  timeout_ms: int, node_id: int) -> int =
  let hdr = gsdw_frame_ok(magic_ok, payload_bytes, timeout_ms, node_id) in
  hdr != 0 ? hdr : dispatch_gcra(lane, slack_ok);

fn dispatch_selftest() -> int =
  (dispatch_route(0, 0, 1, 172, 5000, 0) == 0 &&
   dispatch_route(0, 0, 1, 172, 5000, 1) == 0 &&
   dispatch_route(0, 0, 1, 172, 5000, 2) == 0 &&
   dispatch_route(1, 0, 1, 172, 5000, 2) == 1 &&
   dispatch_route(1, 1, 1, 172, 5000, 1) == 0 &&
   dispatch_route(0, 1, 0, 172, 5000, 0) == 2 &&
   dispatch_route(0, 1, 1, 172,    0, 0) == 2 &&
   dispatch_route(0, 1, 1,  40, 5000, 0) == 1 &&
   dispatch_route(9, 1, 1, 172, 5000, 0) == 3 &&
   dispatch_route(0, 1, 1, 172, 5000, 9) == 3) ? 0 : 1;

fn main() -> int = dispatch_selftest();
