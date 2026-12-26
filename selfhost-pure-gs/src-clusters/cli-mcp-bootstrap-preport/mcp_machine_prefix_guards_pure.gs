// Pure-GS extraction: src/mcp-stdio.mjs:8886-8985 (machine control prefix frame, immediate & residue guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn x64_imm_encoding(fits_i32: int, fits_i8: int) -> int =
  (fits_i32 == 1 && fits_i8 == 1) ? 1 :
  fits_i32 == 1 ? 2 : 3;

fn thumb_residue_fast(has_mask: int, r_zero: int, mask_le_255: int, arity: int, abi_args: int) -> int =
  (has_mask == 1 && r_zero == 1 && mask_le_255 == 1) ? 1 :
  (has_mask == 1 && mask_le_255 == 1) ? 2 :
  arity >= abi_args ? 3 : 4;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? (((a * 8 + 15) / 16) * 16) :
  op == 1 ? (((a * 4 + 15) / 16) * 16) :
  op == 2 ? (a == 1 ? 1 : (b == 1 ? 2 : 3)) :
  op == 3 ? x64_imm_encoding(a, b) :
  op == 4 ? thumb_residue_fast(a, b, c, d, e) : 9;
