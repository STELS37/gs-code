// Pure-GS Zero-Libc Native Visual Composition & Desktop Gate (Wave 8, 16-scalar)
// Replaces invariants of src/native_visual_composition.py and src/native-app-desktop.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1221..1228:
//   1221: composition formula denominator == 0
//   1222: negative axis bound (< 0)
//   1223: nonzero axis condition
//   1224: MAX_SAFE (2^53-1) overflow detected
//   1225: invalid desktop IPC message stream
//   1226: desktop view or root widget missing
//   1227: affine/layout/motion/vector binding mismatch
//   1228: scene/widget integrity failure or nonzero error count

fn gs_native_visual_desktop_gate_w8_eval(
  comp_denom:int,
  min_bound_neg:int,
  cond_nonzero:int,
  safe_overflow:int,
  ipc_stream_ok:int,
  view_ok:int,
  root_ok:int,
  affine_ok:int,
  layout_ok:int,
  motion_ok:int,
  vector_ok:int,
  scene_cnt:int,
  widgets_ok:int,
  errors_cnt:int,
  no_py_solver:int,
  exact_coeff_ok:int
) -> int
  ensures result == 0 || (result >= 1221 && result <= 1228)
  = comp_denom == 0 ? 1221 :
    (min_bound_neg != 0 ? 1222 :
    (cond_nonzero != 0 ? 1223 :
    (safe_overflow != 0 || exact_coeff_ok != 1 ? 1224 :
    (ipc_stream_ok != 1 ? 1225 :
    (view_ok != 1 || root_ok != 1 ? 1226 :
    (affine_ok != 1 || layout_ok != 1 || motion_ok != 1 || vector_ok != 1 || no_py_solver != 1 ? 1227 :
    (scene_cnt < 1 || widgets_ok != 1 || errors_cnt != 0 ? 1228 : 0)))))));
