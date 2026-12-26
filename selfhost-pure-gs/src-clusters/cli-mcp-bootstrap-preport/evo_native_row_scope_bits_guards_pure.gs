fn evo_tag() -> int = 30901;

fn header_words(words: int, layout_len: int) -> int =
  words + 1 + (3 * layout_len);

fn scope_drop_action(already_done: int, is_fresh: int) -> int =
  already_done != 0 ? 0 : (is_fresh != 0 ? 1 : 2);

fn slot_address(page: int, capacity: int, slot: int) -> int =
  (page * capacity) + slot;

fn page_address(address: int, capacity: int) -> int =
  capacity == 0 ? 0 : (address / capacity);

fn bit_index(slot: int, word_bits: int) -> int =
  word_bits == 0 ? 0 : (slot % word_bits);

fn word_index(slot: int, word_bits: int) -> int =
  word_bits == 0 ? 0 : (slot / word_bits);

fn apply_bits_ok(rc: int) -> int =
  rc == 1 ? 1 : 0;

fn prefix_counted_ok(rc: int, col4: int, n: int) -> int =
  (rc == 1 && col4 == n) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? evo_tag() :
  op == 1 ? header_words(a, b) :
  op == 2 ? scope_drop_action(a, b) :
  op == 3 ? slot_address(a, b, c) :
  op == 4 ? page_address(a, b) :
  op == 5 ? bit_index(a, b) :
  op == 6 ? word_index(a, b) :
  op == 7 ? apply_bits_ok(a) :
  op == 8 ? prefix_counted_ok(a, b, c) :
  0;
