import "std/slice.gs"

/// Search after long shared prefixes, a common case in repetitive text.
effect(mmap) fn slice_substring_repeated(p:int) -> int =
  let h = p in
  let n = p + 512 in
  let st = p + 768 in
  let _a = bslice_fill(h, 0, 160, 97) in
  let _b = bslice_set_u8(h + (_a & 0), 160, 98) in
  let _c = bslice_fill(n + (_b & 0), 0, 32, 97) in
  let _d = bslice_set_u8(n + (_c & 0), 32, 98) in
  bslice_find_sub(h + (_d & 0), 161, n, 33, st) != 128 ? 1 :
  let _e = bslice_set_u8(h, 160, 97) in
  bslice_find_sub(h + (_e & 0), 161, n, 33, st) != (0 - 1) ? 2 : 0;

/// Stage up to eight bytes of haystack and needle in caller scratch.
effect(mmap) fn slice_substring_case(p:int, h:int, hlen:int, n:int, nlen:int) -> int =
  let _h = bslice_put_u64_le(p, 0, h) in
  let _n = bslice_put_u64_le(p + 512 + (_h & 0), 0, n) in
  bslice_find_sub(p + (_n & 0), hlen, p + 512, nlen, p + 768);

/// Verify first-occurrence and length boundaries, including embedded NUL data.
effect(mmap) fn slice_substring_edges(p:int) -> int =
  // "abcabc" / "abc"
  slice_substring_case(p, 109274191848033, 6, 6513249, 3) != 0 ? 3 :
  // "xabcabc" / "abc"
  slice_substring_case(p, 27974193113096568, 7, 6513249, 3) != 1 ? 4 :
  // "aabaaab" / "aaab"
  slice_substring_case(p, 27691618591203681, 7, 1650549089, 4) != 3 ? 5 :
  // "abc" / "abc"
  slice_substring_case(p, 6513249, 3, 6513249, 3) != 0 ? 6 :
  // "xab" / "ab"
  slice_substring_case(p, 6447480, 3, 25185, 2) != 1 ? 7 :
  // "abc" / "z"
  slice_substring_case(p, 6513249, 3, 122, 1) != (0 - 1) ? 8 :
  // "ab" / "abc"
  slice_substring_case(p, 25185, 2, 6513249, 3) != (0 - 1) ? 9 :
  // "" / "a"
  slice_substring_case(p, 0, 0, 97, 1) != (0 - 1) ? 10 :
  // "abc" / ""
  slice_substring_case(p, 6513249, 3, 0, 0) != 0 ? 11 :
  // "" / ""
  slice_substring_case(p, 0, 0, 0, 0) != 0 ? 12 :
  // "a\u0000e" / "\u0000e"
  slice_substring_case(p, 6619233, 3, 25856, 2) != 1 ? 13 :
  0;

/// UTF-8 byte sequence repeats. Match Cyrillic 'ЖЖ...Ж!' after 128 copies of 'Ж'.
effect(mmap) fn slice_substring_utf8(p:int) -> int =
  let h = p in
  let n = p + 512 in
  let st = p + 768 in
  let _h = bslice_fill(h, 0, 320, 208) in
  let _n = bslice_fill(n + (_h & 0), 0, 64, 208) in
  let _ah = iterate(slice_substring_utf8_odd, 160, h + (_n & 0)) in
  let _an = iterate(slice_substring_utf8_odd, 32, n + (_ah & 0)) in
  let _end = bslice_set_u8(h + (_an & 0), 320, 33) + bslice_set_u8(n, 64, 33) in
  bslice_find_sub(h + (_end & 0), 321, n, 65, st) != 256 ? 14 : 0;

/// Write the second byte of UTF-8 U+0416 (D0 96).
effect(mmap) fn slice_substring_utf8_odd(p:int, i:int) -> int =
  let _w = bslice_set_u8(p, i * 2 + 1, 150) in p + (_w & 0);

/// Exercise an equal last byte but a differing long prefix.
effect(mmap) fn slice_substring_repeated_equal_last(p:int) -> int =
  let n = p + 512 in
  let _a = bslice_fill(p, 0, 162, 97) in
  let _b = bslice_set_u8(p + (_a & 0), 160, 98) in
  let _c = bslice_fill(n + (_b & 0), 0, 34, 97) in
  let _d = bslice_set_u8(n + (_c & 0), 32, 98) in
  bslice_find_sub(p + (_d & 0), 162, n, 34, p + 768) != 128 ? 15 :
  // "abxcabc" / "abc": the first same-final-byte candidate is not a match.
  slice_substring_case(p, 27974193114538593, 7, 6513249, 3) != 4 ? 16 : 0;

/// Translate bits into a byte sequence over the alphabet {0, 255}.
effect(mmap) fn slice_substring_bits_step(p:int, i:int, mask:int) -> int =
  let _w = bslice_set_u8(p, i, ((mask >> i) & 1) * 255) in p + (_w & 0);

/// Exact scalar reference for 4-byte needle in an 8-byte haystack.
fn slice_substring_bits_ref(acc:int, i:int, hay:int, ndl:int) -> int =
  acc >= 0 ? acc : (((hay >> i) & 15) == ndl ? i : (0 - 1));

/// Verify the real native ByteSlice search against that reference for all 4096 pairs.
effect(mmap) fn slice_substring_bits_case(acc:int, i:int, p:int) -> int =
  acc != 0 ? acc :
  let h = i >> 4 in
  let n = i & 15 in
  let _h = iterate(slice_substring_bits_step, 8, p, h) in
  let _n = iterate(slice_substring_bits_step, 4, p + 512 + (_h & 0), n) in
  let expected = iterate(slice_substring_bits_ref, 5, 0 - 1, h, n) in
  bslice_find_sub(p + (_n & 0), 8, p + 512, 4, p + 768) != expected ? 17 : 0;

/// Report first failed substring case or zero.
effect(exit, mmap) fn main() -> int =
  let p = sys_mmap_rw(4096) in
  sys_exit(p <= 0 ? 99 :
    let a = slice_substring_repeated(p) in a != 0 ? a :
    let b = slice_substring_edges(p) in b != 0 ? b :
    let c = slice_substring_utf8(p) in c != 0 ? c :
    let d = slice_substring_repeated_equal_last(p) in d != 0 ? d :
    iterate(slice_substring_bits_case, 4096, 0, p));
