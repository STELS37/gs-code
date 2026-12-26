// Pure-GS extraction: src/evolution.mjs:8046-8145 (renderNativeCollection + affine-fold guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn sink_needs_acc(sink_kind: int) -> int =
  (sink_kind == 1 || sink_kind == 2) ? 1 : 0;

fn sink_needs_idx(sink_kind: int) -> int =
  sink_kind != 2 ? 1 : 0;

fn sink_length_only(sink_kind: int) -> int =
  (sink_kind == 3 || sink_kind == 4) ? 1 : 0;

fn affine_fold_eval(n: int, seed: int, b: int, d: int, zero_base: int, zero_slope: int) -> int =
  n == 0 ? seed :
  (zero_slope == 1 ? (seed + (zero_base == 1 ? 0 : n * b)) :
  (n == 1 ? (seed + (zero_base == 1 ? 0 : b)) :
  (seed + (zero_base == 1 ? 0 : n * b) + ((n * (n - 1)) / 2) * d)));

fn append_set_in_bounds(at: int, len: int) -> int =
  at < len ? 1 : 0;

fn append_skip_empty(q0: int) -> int =
  q0 == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? sink_needs_acc(a) :
  op == 1 ? sink_needs_idx(a) :
  op == 2 ? sink_length_only(a) :
  op == 3 ? affine_fold_eval(a, b, c, d, e, f) :
  op == 4 ? append_set_in_bounds(a, b) :
  op == 5 ? append_skip_empty(a) :
  99;
