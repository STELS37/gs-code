// Shared pure-GS integer arena accessors & mutators (single source of truth).

/// Reads integer element i from arena slice s, defaulting to 0.
fn arena_get(s:ints, i:int) -> int = ints_get(s, i, 0);
/// Reads integer element i from arena slice s, defaulting to -1.
fn arena_get_or_neg1(s:ints, i:int) -> int = ints_get(s, i, -1);
/// Sets arena slice element i to zero while preserving length.
fn arena_zero(s:ints, i:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(s, i, 0);
/// Sets arena slice element at dst+i to zero.
fn arena_zero_at(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
/// Updates two integer pairs in arena slice s while preserving length.
fn arena_set2(s:ints, a:int, b:int, c:int, d:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(ints_set(s, a, b), c, d);
/// Writes status code into slot 0 of arena slice s.
fn arena_set0(s:ints, code:int) -> ints ensures ints_len(result)==ints_len(s) = ints_set(s, 0, code);
/// Reads integer element i from arena slice s, defaulting to 3.
fn arena_get_d3(s:ints, i:int) -> int = ints_get(s, i, 3);
/// Copies arena element from src+i to dst+i.
fn arena_copy_at(s:ints, i:int, src:int, dst:int) -> ints = ints_set(s, dst + i, arena_get(s, src + i));
/// Computes number of 32-bit words needed to store n packed bytes.
fn arena_packed_words(n:int) -> int = u32_shr(n, 2) + (u32_and(n, 3) == 0 ? 0 : 1);
/// Extracts byte i from a slice of 32-bit packed little-endian words.
fn arena_packed_byte(input:ints, i:int) -> int = u32_and(u32_shr(ints_get(input, u32_shr(i, 2), 0), 8 * u32_and(i, 3)), 255);
