// tools/gs-compute-worker/gs_daemon_facade_bridge.gs — Pure-GS Zero-Libc
// Persistent Daemon Protocol-Handler Bridge over Unified Compute-Plane Facade.
// Opcodes: 1 = OP_COMPUTE_DISPATCH, 2 = OP_PROBE_TRIGGER, 3 = OP_SNAPSHOT_READ.
// Zero dynamic allocations, zero-libc, fail-closed on malformed/oversized frames.

fn bridge_frame_ok(magic_ok: int, op: int, payload_bytes: int) -> int =
  (magic_ok < 0 || magic_ok > 1 || payload_bytes < 0) ? 3 :
  (magic_ok != 1 ? 2 :
   ((payload_bytes < 48 || payload_bytes > 4194304) ? 1 :
    ((op < 1 || op > 3) ? 3 : 0)));

fn bridge_handle_dispatch(magic_ok: int, payload_bytes: int, lane: int,
                          slack_ok: int, rem1_ok: int, rem2_ok: int) -> int =
  let f = bridge_frame_ok(magic_ok, 1, payload_bytes) in
  f != 0 ? f :
  ((lane < 0 || slack_ok < 0 || slack_ok > 1 || rem1_ok < 0 || rem1_ok > 1 ||
    rem2_ok < 0 || rem2_ok > 1) ? 3 :
   (lane == 0 ? (rem2_ok == 1 ? 12 : (rem1_ok == 1 ? 11 : 10)) :
    (lane == 1 ? (slack_ok == 1 ? (rem2_ok == 1 ? 12 : (rem1_ok == 1 ? 11 : 10)) : 1) : 3)));

fn bridge_handle_probe(magic_ok: int, payload_bytes: int, cb_state: int,
                       fail_streak: int, cooldown_elapsed: int, probe_ok: int) -> int =
  let f = bridge_frame_ok(magic_ok, 2, payload_bytes) in
  f != 0 ? f :
  ((cb_state < 0 || cb_state > 2 || fail_streak < 0 ||
    cooldown_elapsed < 0 || cooldown_elapsed > 1 || probe_ok < 0 || probe_ok > 1) ? 3 :
   (cb_state == 0 ? (fail_streak >= 3 ? 2 : 0) :
    (cb_state == 2 ? (cooldown_elapsed == 1 ? 1 : 2) :
     (probe_ok == 1 ? 0 : 2))));

fn bridge_handle_snapshot(magic_ok: int, payload_bytes: int, local_cb: int,
                          rem1_cb: int, rem2_cb: int, last_lat_bucket: int) -> int =
  let f = bridge_frame_ok(magic_ok, 3, payload_bytes) in
  f != 0 ? f :
  ((local_cb < 0 || local_cb > 2 || rem1_cb < 0 || rem1_cb > 2 ||
    rem2_cb < 0 || rem2_cb > 2 || last_lat_bucket < 0 || last_lat_bucket > 2) ? 3 :
   ((local_cb == 2 && rem1_cb == 2 && rem2_cb == 2) ? 2 :
    ((local_cb == 1 || rem1_cb == 1 || rem2_cb == 1) ? 20 :
     ((rem1_cb == 2 && rem2_cb == 2 && local_cb == 0) ? 21 :
      ((local_cb == 0 && rem1_cb == 0 && rem2_cb == 0 && last_lat_bucket == 0) ? 30 : 22)))));

fn bridge_dispatch_op(op: int, magic_ok: int, payload_bytes: int,
                      arg1: int, arg2: int, arg3: int) -> int =
  let f = bridge_frame_ok(magic_ok, op, payload_bytes) in
  f != 0 ? f :
  (op == 1 ? bridge_handle_dispatch(magic_ok, payload_bytes, arg1, arg2, 1, arg3) :
   (op == 2 ? bridge_handle_probe(magic_ok, payload_bytes, arg1, arg2, arg3, 1) :
    bridge_handle_snapshot(magic_ok, payload_bytes, 0, arg1, arg2, arg3)));

fn bridge_selftest() -> int =
  (bridge_dispatch_op(1, 1, 172, 0, 0, 1) == 12 &&
   bridge_dispatch_op(1, 1, 172, 0, 0, 0) == 11 &&
   bridge_dispatch_op(1, 1, 172, 1, 0, 1) == 1 &&
   bridge_dispatch_op(1, 0, 172, 0, 0, 1) == 2 &&
   bridge_dispatch_op(1, 1, 9000000, 0, 0, 1) == 1 &&
   bridge_dispatch_op(1, 1, 16, 0, 0, 1) == 1 &&
   bridge_dispatch_op(9, 1, 172, 0, 0, 1) == 3 &&
   bridge_dispatch_op(2, 1, 64, 0, 3, 0) == 2 &&
   bridge_dispatch_op(2, 1, 64, 2, 3, 1) == 1 &&
   bridge_dispatch_op(2, 1, 64, 1, 3, 1) == 0 &&
   bridge_dispatch_op(3, 1, 64, 0, 0, 0) == 30 &&
   bridge_dispatch_op(3, 1, 64, 0, 2, 2) == 22 &&
   bridge_dispatch_op(3, 1, 64, 2, 2, 2) == 21 &&
   bridge_dispatch_op(3, 1, 64, 2, 1, 0) == 20 &&
   bridge_handle_dispatch(1, 172, 0, 0, 0, 0) == 10 &&
   bridge_handle_snapshot(1, 64, 2, 2, 2, 2) == 2) ? 0 : 1;

fn main() -> int = bridge_selftest();
