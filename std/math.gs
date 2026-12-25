// Canonical GS Standard Library: std/math (ABI v1)
// Pure scalar integer helpers compatible with zero-libc native ELF64 compilation.
fn std_abs(x:int) -> int = x < 0 ? (0 - x) : x;
fn std_min(a:int, b:int) -> int = a < b ? a : b;
fn std_max(a:int, b:int) -> int = a > b ? a : b;
fn std_clamp(x:int, lo:int, hi:int) -> int = x < lo ? lo : (x > hi ? hi : x);
fn std_mix_hash(h:int, v:int) -> int = ((h * 131 + std_abs(v) + 17) % 2147483647);
