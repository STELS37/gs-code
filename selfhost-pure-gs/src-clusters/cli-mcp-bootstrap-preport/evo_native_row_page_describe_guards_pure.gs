fn evo_tag() -> int = 31001;

fn column_desc_offset(words: int, col_idx: int) -> int =
  words + 1 + (3 * col_idx);

fn column_tag(type_id: int, has_bundle: int, is_i32: int) -> int =
  type_id == 3 ? 4 :
  type_id == 2 ? 3 :
  ((has_bundle != 0 ? 4 : 0) + (is_i32 != 0 ? 1 : 2));

fn flush_limit(area_len: int) -> int =
  (area_len < 128 ? area_len : 128) / 3;

fn flush_words(count: int) -> int =
  (3 * count) < 4 ? 4 : (3 * count);

fn patch_receipt_ok(rc: int, all_match: int) -> int =
  (rc == 1 && all_match == 1) ? 1 : 0;

fn range_extend_ok(count: int, address: int, start: int, next_block: int, block: int) -> int =
  (count > 0 && address == (start + count) && next_block == block) ? 1 : 0;

fn iterator_alive(matches_expected: int, done: int) -> int =
  (matches_expected == 1 && done == 0) ? 1 : 0;

fn read_entry_slot(address: int, capacity: int) -> int =
  capacity == 0 ? 0 : (address % capacity);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? column_desc_offset(a, b) :
  op == 2 ? column_tag(a, b, c) :
  op == 3 ? flush_limit(a) :
  op == 4 ? flush_words(a) :
  op == 5 ? patch_receipt_ok(a, b) :
  op == 6 ? range_extend_ok(a, b, c, d, e) :
  op == 7 ? iterator_alive(a, b) :
  op == 8 ? read_entry_slot(a, b) :
  0;
