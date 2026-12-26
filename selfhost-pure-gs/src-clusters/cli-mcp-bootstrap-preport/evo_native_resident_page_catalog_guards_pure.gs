fn evo_tag() -> int = 30701;

fn block_of(id: int) -> int = id / 32;

fn slot_of(id: int) -> int = id % 32;

fn coord_offset(slot: int) -> int = 2 + (2 * slot);

fn is_partial_page(live: int, capacity: int) -> int =
  (live > 0 && live < capacity) ? 1 : 0;

fn page_unchanged(before_seg: int, seg: int, before_off: int, off: int, old_partial: int, partial: int) -> int =
  (before_seg == seg && before_off == off && old_partial == partial) ? 1 : 0;

fn abort_needed(installing: int, locked: int) -> int =
  installing == 0 ? locked : 0;

fn has_resident_page(at: int, record_len: int, seg: int) -> int =
  (at < record_len && seg != 0) ? 1 : 0;

fn variable_slot_word(slot: int) -> int = slot / 32;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? block_of(a) :
  op == 2 ? slot_of(a) :
  op == 3 ? coord_offset(a) :
  op == 4 ? is_partial_page(a, b) :
  op == 5 ? page_unchanged(a, b, c, d, e, f) :
  op == 6 ? abort_needed(a, b) :
  op == 7 ? has_resident_page(a, b, c) :
  op == 8 ? variable_slot_word(a) :
  0;
