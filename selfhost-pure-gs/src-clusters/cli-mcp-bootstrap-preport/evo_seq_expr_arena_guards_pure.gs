// Pure-GS extraction: src/evolution.mjs:15646-15745 (map/filter aggregateCount, sequence/record/choice op dispatch, lazy tail & workspace words guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn map_filter_agg_keep(src_has_agg: int, is_filter: int, non_inc: int) -> int =
  (src_has_agg == 1 && (is_filter == 1 || non_inc == 1)) ? 1 : 0;

fn seq_op_kind(op_code: int) -> int =
  op_code <= 13 ? op_code + 1 : 0;

fn expr_proj_guard(fixed_res: int, any_child_no_expr: int) -> int =
  (fixed_res == 0 || any_child_no_expr == 1) ? 9 : 1;

fn lazy_tail_eligible(grow_mem: int, has_param_shapes: int, res_initial: int, has_max_count: int, res_words: int) -> int =
  (grow_mem == 1 && has_param_shapes == 0 && res_initial == 0 && has_max_count == 1 && res_words > 32768) ? 1 : 0;

fn workspace_words_calc(storage_words: int, scratch_words: int, tail: int, res_words: int) -> int =
  storage_words + scratch_words + (tail == 1 ? res_words : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? map_filter_agg_keep(a, b, c) :
  op == 1 ? seq_op_kind(a) :
  op == 2 ? expr_proj_guard(a, b) :
  op == 3 ? lazy_tail_eligible(a, b, c, d, e) :
  op == 4 ? workspace_words_calc(a, b, c, d) : 9;
