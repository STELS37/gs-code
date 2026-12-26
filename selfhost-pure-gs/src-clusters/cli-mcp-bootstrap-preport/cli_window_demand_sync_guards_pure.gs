// Pure-GS extraction: src/cli.mjs:17926-18025 (createNativeLocalAppSession visit/pinnedWindow/demandWindow/updateCollections/replaceDemand guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn visit_node_kind(is_action: int, is_repeat: int, has_viewport: int, is_sparse: int) -> int =
  is_action != 0 ? 1 : (is_repeat != 0 ? (has_viewport != 0 ? (is_sparse != 0 ? 4 : 3) : 2) : 0);

fn pinned_window_match(rev_eq: int, hash_eq: int) -> int =
  (rev_eq != 0 && hash_eq != 0) ? 1 : 0;

fn demand_window_valid(has_viewport: int, start_safe_int: int, start_val: int) -> int =
  (has_viewport != 0 && start_safe_int != 0 && start_val >= 0) ? 1 : 0;

fn demand_window_clamp(start: int, count: int, size: int) -> int =
  count <= size ? 0 : (start < (count - size) ? start : (count - size));

fn update_slot_is_items(slot_is_items: int, has_viewport: int) -> int =
  slot_is_items == 0 ? 0 : (has_viewport != 0 ? 2 : 1);

fn replace_demand_changed_rev(rev_eq: int, hash_eq: int) -> int =
  (rev_eq == 0 || hash_eq == 0) ? 1 : 0;

fn replace_demand_needs_refetch(w_start: int, w_len: int, size: int) -> int =
  (w_len <= size ? 0 : (w_start < (w_len - size) ? w_start : (w_len - size))) != w_start ? 1 : 0;

fn replace_demand_emit_change(rem: int, add: int, plc: int, ret: int, prev_cnt_neq: int, prev_start_neq: int) -> int =
  (rem > 0 || add > 0 || plc > 0 || ret > 0 || prev_cnt_neq != 0 || prev_start_neq != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? visit_node_kind(a, b, c, d) :
  op == 1 ? pinned_window_match(a, b) :
  op == 2 ? demand_window_valid(a, b, c) :
  op == 3 ? demand_window_clamp(a, b, c) :
  op == 4 ? update_slot_is_items(a, b) :
  op == 5 ? replace_demand_changed_rev(a, b) :
  op == 6 ? replace_demand_needs_refetch(a, b, c) :
  op == 7 ? replace_demand_emit_change(a, b, c, d, e, f) : 0;
