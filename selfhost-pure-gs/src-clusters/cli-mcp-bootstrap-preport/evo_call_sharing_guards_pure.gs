// Pure-GS extraction: src/evolution.mjs:9046-9145 (computation-sharing & nativeCallSharing guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn bucket_repeat_ok(seen_before: int) -> int =
  seen_before != 0 ? 1 : 0;

fn prefer_impl_update(has_known: int, cand_cost: int, known_cost: int, cand_ops: int, known_ops: int) -> int =
  has_known == 0 ? 1 :
  (cand_cost < known_cost ? 1 :
  ((cand_cost == known_cost && cand_ops < known_ops) ? 1 : 0));

fn alias_emit_ok(same_name: int) -> int =
  same_name == 0 ? 1 : 0;

fn call_share_eligible(has_plan: int, dep_count: int) -> int =
  (has_plan != 0 && dep_count > 0) ? 1 : 0;

fn call_visit_mode(has_args: int, is_arith: int, is_seq: int, is_pure_total_call: int) -> int =
  (has_args == 0 || is_arith != 0) ? 0 :
  (is_seq != 0 ? 1 :
  (is_pure_total_call != 0 ? 2 : 3));

fn slot_group_emit(group_len: int) -> int =
  group_len > 1 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? bucket_repeat_ok(a) :
  op == 1 ? prefer_impl_update(a, b, c, d, e) :
  op == 2 ? alias_emit_ok(a) :
  op == 3 ? call_share_eligible(a, b) :
  op == 4 ? call_visit_mode(a, b, c, d) :
  op == 5 ? slot_group_emit(a) :
  99;
