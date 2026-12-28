// Canonical GS Standard Library: std/bits (ABI v1)
// Safe pure scalar bit-field extraction and mask primitives
// compatible with zero-libc native ELF64 compilation.
/// For zero-based bit index shift in 0..63 (least significant bit 0), return 1 if that bit of x is set or 0 otherwise. Both are values, not status codes.
fn std_bit_get(x:int, shift:int) -> int = (x >> shift) & 1;
/// For shift in 0..63, the native source profile zero-fills the 64-bit right shift of x, then ANDs mask. Return the signed bit-pattern value, not a status code or TIR arithmetic shift.
fn std_bit_extract(x:int, shift:int, mask:int) -> int = (x >> shift) & mask;
/// Return 1 when every bit selected by mask is set in x, including mask=0, or 0 otherwise. Both are predicate values, not status codes.
fn std_bit_has_mask(x:int, mask:int) -> int = (x & mask) == mask ? 1 : 0;
/// Return x with all mask bits set when cond is nonzero (including negative), otherwise x unchanged. The signed bit-pattern result is not a status code.
fn std_bit_set_if(x:int, mask:int, cond:int) -> int = cond != 0 ? (x | mask) : x;
/// Return x with every bit selected by mask cleared. Negative, zero and positive signed bit-pattern results are valid values, not error status.
fn std_bit_clear(x:int, mask:int) -> int = x & (0 - 1 - mask);

// Modular 32-bit unsigned helpers (pure-GS, zero-libc) for std/sha256 and crypto modules
/// [bits] u32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn u32(x:int) -> int = x & 4294967295;
/// [bits] u32 add. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn u32_add(a:int, b:int) -> int = (a + b) & 4294967295;
/// [bits] u32 and. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn u32_and(a:int, b:int) -> int = (a & b) & 4294967295;
/// [bits] u32 or. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn u32_or(a:int, b:int) -> int = (a | b) & 4294967295;
/// [bits] u32 xor. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn u32_xor(a:int, b:int) -> int = (a ^ b) & 4294967295;
/// [bits] u32 shl. Params: (x, n). Returns: int (negative/non-zero signals contract error).
fn u32_shl(x:int, n:int) -> int = (x << n) & 4294967295;
/// [bits] u32 shr. Params: (x, n). Returns: int (negative/non-zero signals contract error).
fn u32_shr(x:int, n:int) -> int = ((x & 4294967295) >> n) & 4294967295;
/// [bits] u32 rotr. Params: (x, n). Returns: int (negative/non-zero signals contract error).
fn u32_rotr(x:int, n:int) -> int = let v = x & 4294967295 in ((v >> n) | (v << (32 - n))) & 4294967295;
