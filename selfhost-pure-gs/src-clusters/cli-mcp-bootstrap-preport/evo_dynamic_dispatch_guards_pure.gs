// Pure-GS extraction: src/evolution.mjs:7946-8045 (dynamic producer ordinal/liveness/dispatch guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn stage_counter_needed(is_map: int, is_needed: int) -> int =
  (is_map == 0 || is_needed == 1) ? 1 : 0;

fn ordinal_counter_needed(has_fold: int, has_get: int) -> int =
  (has_fold == 1 || has_get == 1) ? 1 : 0;

fn get_live_cond(target_idx: int, ordinal: int) -> int =
  ordinal <= target_idx ? 1 : 0;

fn parent_live_cond(has_true: int, cond_count: int) -> int =
  has_true == 1 ? 1 : (cond_count > 0 ? 2 : 0);

fn dispatch_get_hit(ordinal: int, target_idx: int) -> int =
  ordinal == target_idx ? 1 : 0;

fn dispatch_fold_step(is_true: int, is_active: int) -> int =
  (is_true == 1 || is_active == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? stage_counter_needed(a, b) :
  op == 1 ? ordinal_counter_needed(a, b) :
  op == 2 ? get_live_cond(a, b) :
  op == 3 ? parent_live_cond(a, b) :
  op == 4 ? dispatch_get_hit(a, b) :
  op == 5 ? dispatch_fold_step(a, b) :
  99;
