fn flush_empty_prefix(live: int, has_rel_patch: int) -> int =
  (live == 0 && has_rel_patch == 0) ? 1 : 0;

fn batch_slot_valid(slot: int, capacity: int, i: int, n: int) -> int =
  (slot < capacity && i < n) ? 1 : 0;

fn local_avail_action(live: int, capacity: int) -> int =
  live < capacity ? 1 : 0;

fn initial_change_action(has_dup: int, has_entry: int) -> int =
  has_dup != 0 ? 0 : (has_entry != 0 ? 1 : 2);

fn pending_should_flush(pending_len: int, capacity: int, live: int) -> int =
  (live < capacity && pending_len == (capacity - live)) ? 1 : 0;

fn change_dispatch(has_addr: int, has_entry: int) -> int =
  has_addr == 0 ? (has_entry != 0 ? 1 : 0) : (has_entry != 0 ? 2 : 3);

fn page_edit_action(live: int, has_rows: int) -> int =
  live == 0 ? 0 : (has_rows != 0 ? 1 : 2);

fn bool_patch_needed(fresh: int, changed: int) -> int =
  (changed > 0 && fresh == 0) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int) -> int =
  op == 0 ? 31201 :
  op == 1 ? flush_empty_prefix(a, b) :
  op == 2 ? batch_slot_valid(a, b, c, d) :
  op == 3 ? local_avail_action(a, b) :
  op == 4 ? initial_change_action(a, b) :
  op == 5 ? pending_should_flush(a, b, c) :
  op == 6 ? change_dispatch(a, b) :
  op == 7 ? page_edit_action(a, b) :
  op == 8 ? bool_patch_needed(a, b) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d);
