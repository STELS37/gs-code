// Pure-GS extraction: src/evolution.mjs:13946-14045 (nativeExpressionObjectHash + referenceStats guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn hash_visit_action(has_cached: int, valid_obj: int, ready: int, is_active: int) -> int =
  has_cached == 1 ? 1 :
  valid_obj == 0 ? 8 :
  ready == 1 ? 2 :
  is_active == 1 ? 9 : 3;

fn sat_add(sum: int, n: int, max_safe: int) -> int =
  sum >= max_safe ? max_safe :
  (max_safe - sum) < n ? max_safe : (sum + n);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? hash_visit_action(a, b, c, d) :
  op == 1 ? (a == 1 ? 1 : 0) :
  op == 2 ? sat_add(a, b, c) : 9;
