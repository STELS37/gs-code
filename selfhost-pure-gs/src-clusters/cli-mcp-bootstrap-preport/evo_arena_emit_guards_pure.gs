// Pure-GS extraction: src/evolution.mjs:15246-15345 (slotAdmission, emitArenaSource guard/step/chunk & shapedNode guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn slot_admission_flags(code_unit: int, is_bool: int, has_tag: int, bits: int, limbs: int) -> int =
  code_unit == 1 ? 0 :
  1
  + ((is_bool == 1 || has_tag == 1) ? 2 : 0)
  + (has_tag == 1 ? 4 : 0)
  + (bits == 0 ? 8 : 0)
  + (limbs > 1 ? 16 : 0);

fn guard_source_mode(root_id: int, g_kind: int) -> int =
  root_id == 0 ? 0 :
  root_id == 1 ? 1 :
  g_kind == 0 ? 2 :
  g_kind == 1 ? 3 :
  g_kind == 2 ? 4 :
  g_kind == 3 ? 5 : 9;

fn emit_step_action(is_initial: int, guard_id: int, is_internal: int) -> int =
  is_initial == 1 ? 0 :
  guard_id == 0 ? 1 :
  guard_id == 1 ? 2 :
  (is_internal == 1 ? 4 : 3);

fn chunk_count_32(step_count: int) -> int =
  step_count == 0 ? 0 : (step_count + 31) / 32;

fn node_shape_kind(has_max_count: int, is_sequence: int, has_compact: int) -> int =
  (is_sequence == 1 && has_compact == 1) ? 2 :
  is_sequence == 1 ? 1 :
  has_max_count == 1 ? 3 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? slot_admission_flags(a, b, c, d, e) :
  op == 1 ? guard_source_mode(a, b) :
  op == 2 ? emit_step_action(a, b, c) :
  op == 3 ? chunk_count_32(a) :
  op == 4 ? node_shape_kind(a, b, c) : 9;
