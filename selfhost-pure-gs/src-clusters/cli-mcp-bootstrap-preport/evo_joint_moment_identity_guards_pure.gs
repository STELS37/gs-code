// Pure-GS extraction: src/evolution.mjs:14546-14645 (joint moment cache eviction, affine position & block hit guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn moment_evict_more(bytes: int, target: int, entries: int) -> int =
  (bytes > target && entries > 0) ? 1 : 0;

fn moment_effective_stride(start: int, end: int, stride: int) -> int =
  end - start <= 1 ? 0 : stride;

fn moment_summary_hit(val_len: int, degree: int) -> int =
  val_len > degree ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? moment_evict_more(a, b, c) :
  op == 1 ? a + b * c :
  op == 2 ? moment_effective_stride(a, b, c) :
  op == 3 ? a - b * c :
  op == 4 ? moment_summary_hit(a, b) : 9;
