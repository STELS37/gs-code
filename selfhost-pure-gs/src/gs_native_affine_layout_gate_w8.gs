// Pure-GS Zero-Libc Native Affine & Layout Gate (Wave 8, 16-scalar)
// Replaces invariants of src/native_affine.py, src/generated/native_affine.py,
// src/native_layout.py, and src/generated/native_layout.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1181..1188:
//   1181: invalid affine unit/denominator (U=1024, D=1048576)
//   1182: invalid exact affine component or slot count != 6
//   1183: division by zero in rounded(n, d)
//   1184: invalid grid columns or minimum (< 1)
//   1185: invalid grid gap (< 0)
//   1186: invalid grid child span (not in 1..columns)
//   1187: duplicate grid child id
//   1188: semantic hash mismatch (affine or layout)

fn gs_native_affine_layout_gate_w8_eval(
  u:int,
  d:int,
  exact_valid:int,
  slots_cnt:int,
  round_denom:int,
  columns:int,
  minimum:int,
  gap:int,
  span:int,
  dup_id:int,
  affine_hash_ok:int,
  layout_hash_ok:int,
  children_cnt:int,
  visible_ok:int,
  weight:int,
  dirty_ok:int
) -> int
  ensures result == 0 || (result >= 1181 && result <= 1188)
  = u != 1024 || d != 1048576 ? 1181 :
    (exact_valid != 1 || slots_cnt != 6 ? 1182 :
    (round_denom == 0 ? 1183 :
    (columns < 1 || minimum < 1 ? 1184 :
    (gap < 0 ? 1185 :
    (span < 1 || span > columns ? 1186 :
    (dup_id != 0 ? 1187 :
    (affine_hash_ok != 1 || layout_hash_ok != 1 || children_cnt < 0 || visible_ok != 1 || weight < 0 || dirty_ok != 1 ? 1188 : 0)))))));
