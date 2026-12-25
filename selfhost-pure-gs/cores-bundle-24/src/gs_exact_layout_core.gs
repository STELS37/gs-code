// Pure-GS physical layout geometry & capacity calculation core
// Extracted from gs-code/src/native-exact-layout.mjs (17,389 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//
// Modes:
//   0: el_exact_limb_count(bits)                         max(1, ceil(bits / 16)) for 0..512
//   1: el_coord_words(bits)                              exactLimbCount(bits) + 1
//   2: el_physical_extent_ok(n)                          1 if n <= 2147483648 else 0
//   3: el_compact_dir_words(max_count)                   2 + 2 * (max_count + 1)
//   4: el_seq_words_padded(max_count, elem_words)        2 + max_count * elem_words
//   5: el_seq_words_compact(max_count, payload_words)    2 + 2 * (max_count + 1) + payload_words
//   6: el_directory_words(count, max_count, is_var_hdr)  is_var_hdr ? 4+2*count : 2+2*(max_count+1)
//   7: el_compact_selected(max_count, max_payload, ew)   1 if 4*(dir+mp) <= 3*padded within 2^31
//   8: el_choice_words(tag_w, c0, c1, c2, c3)            tag_w + max(c0, c1, c2, c3)
//   9: el_record_words(w0, w1, w2, w3)                   max(1, w0 + w1 + w2 + w3)

fn el_max2(a: int, b: int) -> int = (a > b) ? a : b;

fn el_ceil16_64(bits: int) -> int =
  (bits <= 0) ? 0 :
  (bits <= 16) ? 1 :
  (bits <= 32) ? 2 :
  (bits <= 48) ? 3 : 4;

fn el_ceil16_256(bits: int) -> int =
  (bits <= 64) ? el_ceil16_64(bits) :
  (bits <= 128) ? (4 + el_ceil16_64(bits - 64)) :
  (bits <= 192) ? (8 + el_ceil16_64(bits - 128)) :
  (12 + el_ceil16_64(bits - 192));

fn el_ceil16(bits: int) -> int =
  (bits <= 256) ? el_ceil16_256(bits) :
  (16 + el_ceil16_256(bits - 256));

fn el_exact_limb_count(bits: int) -> int =
  el_max2(1, el_ceil16(bits));

fn el_coord_words(bits: int) -> int =
  el_exact_limb_count(bits) + 1;

fn el_physical_extent_ok(n: int) -> int =
  (n <= 2147483648) ? 1 : 0;

fn el_compact_dir_words(max_count: int) -> int =
  2 + (2 * (max_count + 1));

fn el_seq_words_padded(max_count: int, elem_words: int) -> int =
  2 + (max_count * elem_words);

fn el_seq_words_compact(max_count: int, payload_words: int) -> int =
  el_compact_dir_words(max_count) + payload_words;

fn el_directory_words(count: int, max_count: int, is_var_hdr: int) -> int =
  (is_var_hdr != 0) ? (4 + (2 * count)) : el_compact_dir_words(max_count);

fn el_compact_selected(max_count: int, max_payload: int, elem_words: int) -> int =
  ((4 + (2 * max_count) + max_payload) > 2147483648) ? 0 :
  ((2 + (max_count * elem_words)) > 2147483648) ? 1 :
  ((4 * (4 + (2 * max_count) + max_payload)) <= (3 * (2 + (max_count * elem_words)))) ? 1 : 0;

fn el_choice_words(tag_w: int, c0: int, c1: int, c2: int, c3: int) -> int =
  tag_w + el_max2(el_max2(c0, c1), el_max2(c2, c3));

fn el_record_words(w0: int, w1: int, w2: int, w3: int) -> int =
  el_max2(1, w0 + w1 + w2 + w3);

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? el_exact_limb_count(s1) :
  (mode == 1) ? el_coord_words(s1) :
  (mode == 2) ? el_physical_extent_ok(s1) :
  (mode == 3) ? el_compact_dir_words(s1) :
  (mode == 4) ? el_seq_words_padded(s1, s2) :
  (mode == 5) ? el_seq_words_compact(s1, s2) :
  (mode == 6) ? el_directory_words(s1, s2, s3) :
  (mode == 7) ? el_compact_selected(s1, s2, s3) :
  (mode == 8) ? el_choice_words(s1, s2, s3, s4, s5) :
  (mode == 9) ? el_record_words(s1, s2, s3, s4) : (0 - 1);
