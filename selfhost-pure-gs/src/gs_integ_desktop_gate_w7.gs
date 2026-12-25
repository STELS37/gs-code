// Pure-GS Zero-Libc Native Desktop Integration Gate (Wave 7, 16-scalar)
// Replaces IPC bridge, reduced-motion, vector item count & geometry assertions
// of integration/native-app/desktop.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1161..1168:
//   1161: invalid IPC bridge message framing
//   1162: reduced-motion invariant violated
//   1163: vector canvas item count != 4
//   1164: initial fill bar geometry != [0, 24, 120, 52]
//   1165: settle iterations out of bounds (1..32)
//   1166: missing required widget handles (track, fill, axis, marker)
//   1167: IPC reply sequence mismatch
//   1168: assertion check failure

fn gs_integ_desktop_gate_w7_eval(
  ipc_ok:int,
  reduced_motion:int,
  items_cnt:int,
  x0:int,
  y0:int,
  x1:int,
  y1:int,
  settle_iters:int,
  track_ok:int,
  fill_ok:int,
  axis_ok:int,
  marker_ok:int,
  reply_seq:int,
  expected_seq:int,
  checks_failed:int,
  scene_ok:int
) -> int
  ensures result == 0 || (result >= 1161 && result <= 1168)
  = ipc_ok != 1 ? 1161 :
    (reduced_motion != 1 ? 1162 :
    (items_cnt != 4 ? 1163 :
    (x0 != 0 || y0 != 24 || x1 != 120 || y1 != 52 ? 1164 :
    (settle_iters < 1 || settle_iters > 32 ? 1165 :
    (track_ok != 1 || fill_ok != 1 || axis_ok != 1 || marker_ok != 1 || scene_ok != 1 ? 1166 :
    (reply_seq < 1 || reply_seq != expected_seq ? 1167 :
    (checks_failed != 0 ? 1168 : 0)))))));
