// Pure-GS extraction: src/mcp-stdio.mjs:8786-8885 (observation placement & native control encoding guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn obs_place_guard(obs_len: int, has_missing_preds: int, any_unused: int, all_at_root: int) -> int =
  obs_len == 0 ? 0 :
  has_missing_preds == 1 ? 1 :
  any_unused == 1 ? 2 :
  all_at_root == 1 ? 3 : 4;

fn obs_idx_in_range(idx: int, arity: int, obs_len: int) -> int =
  (idx >= arity && idx < arity + obs_len) ? 1 : 0;

fn x64_rex(r: int, b: int) -> int =
  72 + (r >= 8 ? 4 : 0) + (b >= 8 ? 1 : 0);

fn riscv_const_kind(val: int) -> int =
  ((val + 2048) / 4096) == 0 ? 1 :
  (val - ((val + 2048) / 4096) * 4096) == 0 ? 2 : 3;

fn residue_lowbit_fast(is_x64: int, has_mask: int, r_zero: int, mask_fits_i32: int) -> int =
  (is_x64 == 1 && has_mask == 1 && r_zero == 1 && mask_fits_i32 == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? obs_place_guard(a, b, c, d) :
  op == 1 ? obs_idx_in_range(a, b, c) :
  op == 2 ? x64_rex(a, b) :
  op == 3 ? riscv_const_kind(a) :
  op == 4 ? residue_lowbit_fast(a, b, c, d) : 9;
