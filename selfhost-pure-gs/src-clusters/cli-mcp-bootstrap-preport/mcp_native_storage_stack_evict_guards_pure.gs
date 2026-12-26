fn mcp_tag() -> int = 30002;

fn stack_align(bytes: int, align: int) -> int =
  align > 0 ? (((bytes + align - 1) / align) * align) : bytes;

fn stack_slot_fits(high_water: int, word_bytes: int, align: int, stack_capacity: int) -> int =
  stack_align(high_water + word_bytes, align) <= stack_capacity ? 1 : 0;

fn acquire_mode(has_free_reg: int, stack_capacity: int) -> int =
  has_free_reg != 0 ? 1 :
  stack_capacity > 0 ? 2 :
  0;

fn evict_prefer_first(a_remat: int, a_next: int, a_reg: int, b_remat: int, b_next: int, b_reg: int) -> int =
  a_remat > b_remat ? 1 :
  a_remat < b_remat ? 2 :
  a_next > b_next ? 1 :
  a_next < b_next ? 2 :
  a_reg <= b_reg ? 1 :
  2;

fn evict_needs_store(is_literal: int, has_slot: int) -> int =
  (is_literal == 0 && has_slot == 0) ? 1 : 0;

fn operand_dies(is_preserved: int, future_len: int, cursor: int, use_count: int) -> int =
  (is_preserved == 0 && future_len >= cursor && (future_len - cursor) == use_count) ? 1 : 0;

fn finish_needs_dst(future_len: int, has_dst: int) -> int =
  future_len == 0 ? 1 :
  has_dst != 0 ? 2 :
  0;

fn control_slot_valid(slot_idx: int, slot_count: int) -> int =
  slot_idx < slot_count ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? mcp_tag() :
  op == 1 ? stack_align(a, b) :
  op == 2 ? stack_slot_fits(a, b, c, d) :
  op == 3 ? acquire_mode(a, b) :
  op == 4 ? evict_prefer_first(a, b, c, d, e, f) :
  op == 5 ? evict_needs_store(a, b) :
  op == 6 ? operand_dies(a, b, c, d) :
  op == 7 ? finish_needs_dst(a, b) :
  op == 8 ? control_slot_valid(a, b) :
  999;
