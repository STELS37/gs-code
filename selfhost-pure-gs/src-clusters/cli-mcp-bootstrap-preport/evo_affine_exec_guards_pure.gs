// Pure-GS extraction: src/evolution.mjs:8746-8845 (summarizeAffineFold & executeAffineFold guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn block_step_mode(has_factor: int, flag_bit2: int, factor_zero: int, span_pos: int) -> int =
  has_factor == 0 ? 3 :
  (flag_bit2 != 0 ? 0 :
  (factor_zero != 0 ? (span_pos != 0 ? 1 : 0) : 2));

fn block_end(start: int, total_len: int) -> int =
  start + 128 < total_len ? start + 128 : total_len;

fn exec_fast_path(n: int, factor_zero: int, has_factor: int, flag_bit2: int, has_shift: int, shift_pos: int) -> int =
  n == 0 ? 0 :
  (factor_zero != 0 ? 1 :
  ((has_factor != 0 && flag_bit2 != 0) ? 2 :
  ((has_shift != 0 && shift_pos != 0 && n >= 256) ? 3 : 4)));

fn empty_result_mode(has_shift: int) -> int =
  has_shift != 0 ? 1 : 0;

fn live_summary_max(cur_max: int, cur_live: int) -> int =
  cur_live > cur_max ? cur_live : cur_max;

fn seed_zero_shortcut(seed: int) -> int =
  seed == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? block_step_mode(a, b, c, d) :
  op == 1 ? block_end(a, b) :
  op == 2 ? exec_fast_path(a, b, c, d, e, f) :
  op == 3 ? empty_result_mode(a) :
  op == 4 ? live_summary_max(a, b) :
  op == 5 ? seed_zero_shortcut(a) :
  99;
