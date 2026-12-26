// Pure-GS extraction: src/evolution.mjs:15146-15245 (Karatsuba split/root guards, integerNodeBits & arena 32-bit byte domain guard)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn min2(x: int, y: int) -> int = x <= y ? x : y;
fn max2(x: int, y: int) -> int = x >= y ? x : y;

fn karatsuba_split(enabled: int, na: int, nb: int, threshold: int) -> int =
  (enabled == 0 || min2(na, nb) < threshold || min2(na, nb) <= (max2(na, nb) + 1) / 2)
    ? 0
    : (max2(na, nb) + 1) / 2;

fn root_mul_candidate(a: int, b: int, threshold: int) -> int =
  min2(a, b) >= threshold + threshold ? 1 : 0;

fn integer_node_bits(kind: int, c0: int, c1: int, c2: int) -> int =
  kind == 0 ? 1 :
  kind == 1 ? max2(c0, c1) + 1 :
  kind == 2 ? c0 + c1 :
  kind == 3 ? c0 :
  kind == 4 ? max2(c1, c2) :
  kind == 5 ? 1 : 0;

fn arena_domain_ok(words: int) -> int =
  words <= 2147483648 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? karatsuba_split(a, b, c, d) :
  op == 1 ? root_mul_candidate(a, b, c) :
  op == 2 ? integer_node_bits(a, b, c, d) :
  op == 3 ? arena_domain_ok(a) : 9;
