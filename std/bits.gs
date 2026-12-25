// Canonical GS Standard Library: std/bits (ABI v1)
// Safe pure scalar bit-field extraction and mask primitives
// compatible with zero-libc native ELF64 compilation.
fn std_bit_get(x:int, shift:int) -> int = (x >> shift) & 1;
fn std_bit_extract(x:int, shift:int, mask:int) -> int = (x >> shift) & mask;
fn std_bit_has_mask(x:int, mask:int) -> int = (x & mask) == mask ? 1 : 0;
fn std_bit_set_if(x:int, mask:int, cond:int) -> int = cond != 0 ? (x | mask) : x;
fn std_bit_clear(x:int, mask:int) -> int = x & (0 - 1 - mask);
