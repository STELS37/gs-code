// Canonical GS Standard Library: std/math (ABI v1)
// Pure scalar integer helpers compatible with zero-libc native ELF64 compilation.
/// Return |x| for signed ints with a representable magnitude; INT64_MIN is outside this contract.
fn std_abs(x:int) -> int = x < 0 ? (0 - x) : x;
/// Return the lesser of two signed ints; negative and zero results are valid.
fn std_min(a:int, b:int) -> int = a < b ? a : b;
/// Return the greater of two signed ints; negative and zero results are valid.
fn std_max(a:int, b:int) -> int = a > b ? a : b;
/// For lo <= hi, return x clipped to the inclusive interval [lo, hi]; reversed bounds are outside this contract.
fn std_clamp(x:int, lo:int, hi:int) -> int = x < lo ? lo : (x > hi ? hi : x);
/// Return the signed integer remainder of 131*h + |v| + 17 modulo 2147483647.
/// Zero, positive, and negative remainders are valid results, not status codes.
/// The documented arithmetic domain requires |v| and each intermediate product and sum to fit a signed int.
fn std_mix_hash(h:int, v:int) -> int = ((h * 131 + std_abs(v) + 17) % 2147483647);
