// Pure-GS extraction: src/evolution.mjs:13546-13645 (ceilDivBigInt & normalizeAffineLower guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn ceil_div_pos(a: int, b: int) -> int =
  b == 0 ? 0 : ((a / b) + ((a % b) > 0 ? 1 : 0));

fn norm_gcd_skip(g: int) -> int =
  g <= 1 ? 1 : 0;

fn norm_gcd_div(coeff: int, g: int) -> int =
  g <= 1 ? coeff : (coeff / g);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? ceil_div_pos(a, b) :
  op == 1 ? norm_gcd_skip(a) :
  op == 2 ? norm_gcd_div(a, b) : 0;
