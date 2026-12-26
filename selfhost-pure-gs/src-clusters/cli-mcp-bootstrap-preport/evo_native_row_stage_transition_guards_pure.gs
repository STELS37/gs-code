fn evo_tag() -> int = 31101;

fn transition_count_ok(rc: int, mask4: int, live: int, n: int) -> int =
  (rc == 1 && mask4 == (live + n)) ? 1 : 0;

fn batch_free_slots_ok(found: int, n: int) -> int =
  found == n ? 1 : 0;

fn flush_release_action(has_rel_patch: int, live: int) -> int =
  has_rel_patch == 0 ? 0 : (live > 0 ? 1 : 2);

fn free_page_available(live: int, capacity: int) -> int =
  live < capacity ? 1 : 0;

fn claim_initial_need_alloc(has_page: int, live: int, capacity: int) -> int =
  (has_page == 0 || live == capacity) ? 1 : 0;

fn release_slot_ok(bit_set: int, already_released: int) -> int =
  (bit_set == 1 && already_released == 0) ? 1 : 0;

fn mask_copy_needed(mask_writable: int) -> int =
  mask_writable == 0 ? 1 : 0;

fn column_copy_needed(fresh: int) -> int =
  fresh == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? transition_count_ok(a, b, c, d) :
  op == 2 ? batch_free_slots_ok(a, b) :
  op == 3 ? flush_release_action(a, b) :
  op == 4 ? free_page_available(a, b) :
  op == 5 ? claim_initial_need_alloc(a, b, c) :
  op == 6 ? release_slot_ok(a, b) :
  op == 7 ? mask_copy_needed(a) :
  op == 8 ? column_copy_needed(a) :
  0;
