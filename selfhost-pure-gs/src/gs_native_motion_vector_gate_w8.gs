// Pure-GS Zero-Libc Native Motion & Vector Gate (Wave 8, 16-scalar)
// Replaces invariants of src/native_motion.py, src/generated/native_motion.py,
// src/native_vector.py, and src/generated/native_vector.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1201..1208:
//   1201: invalid motion UNIT (!= 1024)
//   1202: invalid motion duration (<= 0)
//   1203: invalid easing mode (1=linear, 2=smooth)
//   1204: invalid phase (< -1) or time ordering (last_time < start)
//   1205: invalid vector coordinate format or count != 4
//   1206: invalid viewport dimensions (vp_w < 1 or vp_h < 1)
//   1207: vector coordinate out of bounds (rep < 0 or rep > vp_limit)
//   1208: semantic hash mismatch (motion or vector)

fn gs_native_motion_vector_gate_w8_eval(
  unit:int,
  duration:int,
  easing_id:int,
  phase:int,
  start_time:int,
  last_time:int,
  coord_valid:int,
  coords_cnt:int,
  vp_w:int,
  vp_h:int,
  rep:int,
  vp_limit:int,
  motion_hash_ok:int,
  vector_hash_ok:int,
  running_ok:int,
  enabled_ok:int
) -> int
  ensures result == 0 || (result >= 1201 && result <= 1208)
  = unit != 1024 ? 1201 :
    (duration <= 0 ? 1202 :
    (easing_id != 1 && easing_id != 2 ? 1203 :
    (phase < -1 || last_time < start_time ? 1204 :
    (coord_valid != 1 || coords_cnt != 4 ? 1205 :
    (vp_w < 1 || vp_h < 1 ? 1206 :
    (rep < 0 || rep > vp_limit ? 1207 :
    (motion_hash_ok != 1 || vector_hash_ok != 1 || running_ok != 1 || enabled_ok != 1 ? 1208 : 0)))))));
