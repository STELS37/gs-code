// Pure-GS extraction: src/mcp-stdio.mjs:9086-9185 (machine target ABI, residue class & quotient finalization guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn target_max_stack(target_id: int) -> int =
  target_id == 0 ? 2147483632 :
  target_id == 1 ? 4096 :
  target_id == 2 ? 2032 : 0;

fn target_abi_width(target_id: int) -> int =
  target_id == 0 ? 64 :
  (target_id == 1 || target_id == 2) ? 32 : 0;

fn residue_class_kind(modulus: int, residue: int, size: int) -> int =
  (modulus < 2 || modulus >= size || residue >= modulus) ? 0 :
  (modulus == 2 || modulus == 4 || modulus == 8 || modulus == 16 || modulus == 32 || modulus == 64 || modulus == 128 || modulus == 256) ? 1 :
  modulus % 2 == 0 ? 2 : 3;

fn quotient_finish_insns(scale_eq_1: int, shift: int, width: int, is_signed: int, is_x64: int) -> int =
  scale_eq_1 == 1 ? 0 :
  (shift > 0 ? 1 : 0) + ((is_x64 == 1 && width == 32 && is_signed == 1) ? 1 : 0);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? target_max_stack(a) :
  op == 1 ? target_abi_width(a) :
  op == 2 ? residue_class_kind(a, b, c) :
  op == 3 ? quotient_finish_insns(a, b, c, d, e) :
  op == 4 ? (a < b ? 1 : 0) : 9;
