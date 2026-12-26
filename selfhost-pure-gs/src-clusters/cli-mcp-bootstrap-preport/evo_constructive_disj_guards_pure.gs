// Pure-GS extraction: src/evolution.mjs:11346-11445 (nativeConstructiveResults, rawNativeConstructiveResults, nativeDifferenceProduct guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn disj_eligible(depth: int, is_ints: int, has_record_fields: int) -> int =
  (depth < 2 && (is_ints != 0 || has_record_fields != 0)) ? 1 : 0;

fn disj_strip_guard(has_shared_guard: int, guard_is_true: int) -> int =
  (has_shared_guard != 0 && guard_is_true == 0) ? 1 : 0;

fn disj_combine_ready(branch_count: int, all_nonempty: int) -> int =
  (branch_count >= 2 && all_nonempty != 0) ? 1 : 0;

fn disj_base_wrap_needed(synthetic_baseline: int, same_as_baseline: int) -> int =
  (synthetic_baseline == 0 && same_as_baseline == 0) ? 1 : 0;

fn disj_short_circuit(yielded_size: int) -> int =
  yielded_size > 0 ? 1 : 0;

fn diff_product_eligible(fields_len: int) -> int =
  fields_len >= 2 ? 1 : 0;

fn constructive_emit_new(already_seen: int) -> int =
  already_seen == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? disj_eligible(a, b, c) :
  op == 1 ? disj_strip_guard(a, b) :
  op == 2 ? disj_combine_ready(a, b) :
  op == 3 ? disj_base_wrap_needed(a, b) :
  op == 4 ? disj_short_circuit(a) :
  op == 5 ? diff_product_eligible(a) :
  op == 6 ? constructive_emit_new(a) : 0;
