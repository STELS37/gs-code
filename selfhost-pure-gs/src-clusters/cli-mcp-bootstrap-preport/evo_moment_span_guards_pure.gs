// Pure-GS extraction: src/evolution.mjs:8446-8545 (observed moment abstract, partition, row cost & span dim guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn min65536(v: int) -> int =
  v > 65536 ? 65536 : v;

fn op_cost(kind: int) -> int =
  kind == 0 ? 0 :
  (kind == 1 ? 8 :
  (kind == 2 ? 3 :
  (kind == 3 ? 2 : 1)));

fn abstract_depth_ok(depth: int, is_int: int) -> int =
  (depth <= 128 && is_int != 0) ? 1 : 0;

fn abstract_mul_mode(is_ring: int, factored: int, is_mul: int) -> int =
  (factored != 0 && is_mul != 0) ? 2 :
  ((is_ring != 0 && (factored == 0 || is_mul == 0)) ? 1 : 0);

fn partition_terms_ok(source_len: int, max_power: int) -> int =
  (source_len <= 32 && max_power <= 16) ? 1 : 0;

fn partition_fallback_ok(expanded: int) -> int =
  expanded <= 128 ? 1 : 0;

fn row_cost_calc(kind: int, sub_cost: int) -> int =
  8 + min65536(op_cost(kind) + sub_cost);

fn span_dims_ok(offsets_len: int, coeffs_len: int) -> int =
  (offsets_len >= 1 && offsets_len <= 64 && coeffs_len <= 64) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? abstract_depth_ok(a, b) :
  op == 1 ? abstract_mul_mode(a, b, c) :
  op == 2 ? partition_terms_ok(a, b) :
  op == 3 ? partition_fallback_ok(a) :
  op == 4 ? row_cost_calc(a, b) :
  op == 5 ? span_dims_ok(a, b) :
  99;
