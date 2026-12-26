// Pure-GS extraction: src/evolution.mjs:12946-13045 (baseOk guard & LIFO replay guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn solved_guard_fallback(preserve_baseline: int, had_unimod: int, used_scaled: int) -> int =
  (preserve_baseline != 0 && had_unimod == 0 && used_scaled != 0) ? 1 : 0;

fn used_guard_flag(had_unimod: int, fallback_ok: int) -> int =
  (had_unimod != 0 || fallback_ok != 0) ? 1 : 0;

fn back_subst_replay_ok(has_uv: int) -> int =
  has_uv != 0 ? 1 : 0;

fn base_ok_emit(preserve_baseline: int, used_guard: int) -> int =
  (preserve_baseline != 0 && used_guard != 0) ? 1 : 0;

fn eval_at_base_ok(has_idx: int) -> int =
  has_idx != 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? solved_guard_fallback(a, b, c) :
  op == 1 ? used_guard_flag(a, b) :
  op == 2 ? back_subst_replay_ok(a) :
  op == 3 ? base_ok_emit(a, b) :
  op == 4 ? eval_at_base_ok(a) : 0;
