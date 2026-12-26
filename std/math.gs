// Canonical GS Standard Library: std/math (ABI v1)
// Pure scalar integer helpers compatible with zero-libc native ELF64 compilation.
/// [math] std abs. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_abs(x:int) -> int = x < 0 ? (0 - x) : x;
/// [math] std min. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn std_min(a:int, b:int) -> int = a < b ? a : b;
/// [math] std max. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn std_max(a:int, b:int) -> int = a > b ? a : b;
/// [math] std clamp. Params: (x, lo, hi). Returns: int (negative/non-zero signals contract error).
fn std_clamp(x:int, lo:int, hi:int) -> int = x < lo ? lo : (x > hi ? hi : x);
/// [math] std mix hash. Params: (h, v). Returns: int (negative/non-zero signals contract error).
fn std_mix_hash(h:int, v:int) -> int = ((h * 131 + std_abs(v) + 17) % 2147483647);
