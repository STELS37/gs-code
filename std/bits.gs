// Canonical GS Standard Library: std/bits (ABI v1)
// Safe pure scalar bit-field extraction and mask primitives
// compatible with zero-libc native ELF64 compilation.
fn std_bit_get(x:int, shift:int) -> int = (x >> shift) & 1;
fn std_bit_extract(x:int, shift:int, mask:int) -> int = (x >> shift) & mask;
fn std_bit_has_mask(x:int, mask:int) -> int = (x & mask) == mask ? 1 : 0;
fn std_bit_set_if(x:int, mask:int, cond:int) -> int = cond != 0 ? (x | mask) : x;
fn std_bit_clear(x:int, mask:int) -> int = x & (0 - 1 - mask);

// Modular 32-bit unsigned helpers (pure-GS, zero-libc) for std/sha256 and crypto modules
fn u32(x:int) -> int = x & 4294967295;
fn u32_add(a:int, b:int) -> int = (a + b) & 4294967295;
fn u32_and(a:int, b:int) -> int = (a & b) & 4294967295;
fn u32_or(a:int, b:int) -> int = (a | b) & 4294967295;
fn u32_xor(a:int, b:int) -> int = (a ^ b) & 4294967295;
fn u32_shl(x:int, n:int) -> int = (x << n) & 4294967295;
fn u32_shr(x:int, n:int) -> int = ((x & 4294967295) >> n) & 4294967295;
fn u32_rotr(x:int, n:int) -> int = let v = x & 4294967295 in ((v >> n) | (v << (32 - n))) & 4294967295;
