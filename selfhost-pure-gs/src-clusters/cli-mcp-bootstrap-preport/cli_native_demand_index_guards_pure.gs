// Pure-GS extraction: src/cli.mjs:18526-18625 (checkpoint query & demand membership index guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn query_gate_ok(closed: int, exact_ok: int, bindings_ok: int, ranges_ok: int) -> int =
  (closed == 0 && exact_ok != 0 && bindings_ok != 0 && ranges_ok != 0) ? 1 : 0;

fn binding_admit_ok(is_str: int, known_type: int, not_seen: int) -> int =
  (is_str != 0 && known_type != 0 && not_seen != 0) ? 1 : 0;

fn seq_range_bounds_ok(is_seq: int, start: int, count: int, length: int) -> int =
  (is_seq != 0 && start <= length && count <= length - start) ? 1 : 0;

fn membership_strategy(has_direct: int, order_tag: int, has_chunk_index: int) -> int =
  (has_direct != 0 || order_tag == 1 || order_tag == 2) ? 1 :
  (has_chunk_index != 0 ? 2 : 3);

fn exclusive_unordered_skip_locator(old_users: int, has_chunk_idx: int, is_unordered: int) -> int =
  (old_users == 1 && has_chunk_idx != 0 && is_unordered != 0) ? 1 : 0;

fn old_index_evict_ok(has_old: int, old_users_after_dec: int) -> int =
  (has_old != 0 && old_users_after_dec == 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? query_gate_ok(a, b, c, d) :
  op == 1 ? binding_admit_ok(a, b, c) :
  op == 2 ? seq_range_bounds_ok(a, b, c, d) :
  op == 3 ? membership_strategy(a, b, c) :
  op == 4 ? exclusive_unordered_skip_locator(a, b, c) :
  op == 5 ? old_index_evict_ok(a, b) : 0;
