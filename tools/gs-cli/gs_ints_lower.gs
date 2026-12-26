import std/arena
// Minimal deterministic zero-libc ints_get / ints_set / ints_len lowering contract
// Backed by std/arena.gs k_get_u64_le / k_put_u64_le (8-byte word stride, bounds-checked).
// Region layout: word 0 = len (>=0), word 1+i = element i.
effect(mmap)
fn gs_ints_get(base:int, i:int, def:int) -> int =
  let n = k_get_u64_le(base, 0) in
  (i < 0 || i >= n) ? def : k_get_u64_le(base, (i + 1) * 8);
effect(mmap)
fn gs_ints_set(base:int, i:int, val:int) -> int =
  let n = k_get_u64_le(base, 0) in
  (i < 0 || i >= n) ? base : (k_put_u64_le(base, (i + 1) * 8, val) * 0 + base);
effect(mmap)
fn gs_ints_len(base:int) -> int =
  k_get_u64_le(base, 0);
