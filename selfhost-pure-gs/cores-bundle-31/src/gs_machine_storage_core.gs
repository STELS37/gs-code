// Pure-GS machine storage eviction, liveness, preserved-reg & arena reuse core
// Extracted from gs-code/src/native-machine-storage.mjs (13,698 B, 289 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: ms_stack_fits(high_water, word_bytes, stack_capacity)
//   1: ms_evict_compare(cheap_a, next_a, reg_a, cheap_b, next_b, reg_b)
//   2: ms_operand_dies(is_preserved, future_len, cursor, use_count)
//   3: ms_reg_available(is_preserved, occupied, in_counts, dies)
//   4: ms_slot_valid(slot_idx, slot_count)
//   5: ms_edge_valid(succ_idx, action_count)
//   6: ms_order_compare(score_a, idx_a, score_b, idx_b)
//   7: ms_preserved_reg_ok(is_preserved, already_saved, score)
//   8: ms_arena_gap_better(words_a, off_a, words_b, off_b)
//   9: ms_arena_reused_tail(n, high_water, offset)
//  10: ms_arena_coalesce(off_a, words_a, off_b, words_b)
//  11: ms_arena_tail_shrink(tail_off, tail_words, end)

fn ms_stack_fits(high_water: int, word_bytes: int, stack_capacity: int) -> int =
  (high_water + word_bytes <= stack_capacity) ? 1 : 0;

fn ms_evict_compare(cheap_a: int, next_a: int, reg_a: int, cheap_b: int, next_b: int, reg_b: int) -> int =
  (cheap_a > cheap_b) ? -1 :
  ((cheap_a < cheap_b) ? 1 :
  ((next_a > next_b) ? -1 :
  ((next_a < next_b) ? 1 :
  ((reg_a < reg_b) ? -1 :
  ((reg_a > reg_b) ? 1 : 0)))));

fn ms_operand_dies(is_preserved: int, future_len: int, cursor: int, use_count: int) -> int =
  (is_preserved == 0 && future_len >= cursor && future_len - cursor == use_count) ? 1 : 0;

fn ms_reg_available(is_preserved: int, occupied: int, in_counts: int, dies: int) -> int =
  (is_preserved == 0 && (occupied == 0 || (in_counts == 1 && dies == 1))) ? 1 : 0;

fn ms_slot_valid(slot_idx: int, slot_count: int) -> int =
  (slot_idx < slot_count) ? 1 : 0;

fn ms_edge_valid(succ_idx: int, action_count: int) -> int =
  (succ_idx < action_count) ? 1 : 0;

fn ms_order_compare(score_a: int, idx_a: int, score_b: int, idx_b: int) -> int =
  (score_a > score_b) ? -1 :
  ((score_a < score_b) ? 1 :
  ((idx_a < idx_b) ? -1 :
  ((idx_a > idx_b) ? 1 : 0)));

fn ms_preserved_reg_ok(is_preserved: int, already_saved: int, score: int) -> int =
  (is_preserved == 0 || already_saved == 1 || score > 2) ? 1 : 0;

fn ms_arena_gap_better(words_a: int, off_a: int, words_b: int, off_b: int) -> int =
  (words_a < words_b || (words_a == words_b && off_a < off_b)) ? 1 : 0;

fn ms_arena_reused_tail(n: int, high_water: int, offset: int) -> int =
  (high_water <= offset) ? 0 :
  ((n < high_water - offset) ? n : (high_water - offset));

fn ms_arena_coalesce(off_a: int, words_a: int, off_b: int, words_b: int) -> int =
  (off_a + words_a == off_b) ? 1 : 0;

fn ms_arena_tail_shrink(tail_off: int, tail_words: int, end: int) -> int =
  (tail_off + tail_words == end) ? tail_off : end;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? ms_stack_fits(s1, s2, s3) :
  ((op == 1) ? ms_evict_compare(s1, s2, s3, s4, s5, s6) :
  ((op == 2) ? ms_operand_dies(s1, s2, s3, s4) :
  ((op == 3) ? ms_reg_available(s1, s2, s3, s4) :
  ((op == 4) ? ms_slot_valid(s1, s2) :
  ((op == 5) ? ms_edge_valid(s1, s2) :
  ((op == 6) ? ms_order_compare(s1, s2, s3, s4) :
  ((op == 7) ? ms_preserved_reg_ok(s1, s2, s3) :
  ((op == 8) ? ms_arena_gap_better(s1, s2, s3, s4) :
  ((op == 9) ? ms_arena_reused_tail(s1, s2, s3) :
  ((op == 10) ? ms_arena_coalesce(s1, s2, s3, s4) :
  ((op == 11) ? ms_arena_tail_shrink(s1, s2, s3) : -1)))))))))));
