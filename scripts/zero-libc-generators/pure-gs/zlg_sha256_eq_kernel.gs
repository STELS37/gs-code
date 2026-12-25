// Pure-GS Zero-Libc Deterministic 256-Bit Digest Word Comparator (C-FREEZE: zero C).
// Non-recursive mirror of gs_mem_eq(hex, line, 64) across 259/260 scripts/zero-libc-generators/*.c.
// Input:  buf[0..7]=expected 8xu32 words, buf[8..15]=computed 8xu32 words.
// Output: buf[0]=ok(1/0), buf[1]=matched_words(0..8), buf[2]=diff_bitmask.

fn eq_bit(buf: ints, i: int, bit: int) -> int =
  (ints_get(buf, i, 0) == ints_get(buf, 8 + i, 0)) ? 0 : bit;

fn eq_cnt(buf: ints, i: int) -> int =
  (ints_get(buf, i, 0) == ints_get(buf, 8 + i, 0)) ? 1 : 0;

fn zlg_sha256_eq_kernel(buf: ints) -> ints =
  let matched = eq_cnt(buf, 0) + eq_cnt(buf, 1) + eq_cnt(buf, 2) + eq_cnt(buf, 3) +
                eq_cnt(buf, 4) + eq_cnt(buf, 5) + eq_cnt(buf, 6) + eq_cnt(buf, 7) in
  let diff_mask = eq_bit(buf, 0, 1) | eq_bit(buf, 1, 2) | eq_bit(buf, 2, 4) | eq_bit(buf, 3, 8) |
                  eq_bit(buf, 4, 16) | eq_bit(buf, 5, 32) | eq_bit(buf, 6, 64) | eq_bit(buf, 7, 128) in
  let ok = (matched == 8) ? 1 : 0 in
  ints_set(ints_set(ints_set(buf, 0, ok), 1, matched), 2, diff_mask);
