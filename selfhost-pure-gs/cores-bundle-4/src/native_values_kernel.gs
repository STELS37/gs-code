// Pure-GS value/word/type/bounds kernel extracted from:
//   /srv/projects/gs-code/src/native-values.mjs (19,416 B, 345 L)
// ABI: 16 scalar i64 args -> 1 scalar i64 result (zero-libc static ELF64, seccomp-BPF).
//
// op == 1: int_min / int_max / int_abs / int_clamp (lines 258-261)
//   a1=0 (min): a2, a3
//   a1=1 (max): a2, a3
//   a1=2 (abs): a2
//   a1=3 (clamp): a2=x, a3=lo, a4=hi
//
// op == 2: u32 word primitives (lines 238-245)
//   a1=0 (u32): a2
//   a1=1 (u32_add): a2, a3
//   a1=2 (u32_sub): a2, a3
//   a1=3 (u32_mul): a2, a3
//   a1=4 (u32_and): a2, a3
//   a1=5 (u32_or): a2, a3
//   a1=6 (u32_xor): a2, a3
//
// op == 3: type codes & numeric theory gate (lines 81-82, 96-98, 137-139)
//   a1=0 (type valid/code): a2=code(1=int,2=bool,3=text,4=ints) -> code or 0
//   a1=1 (is scalar type): a2=code -> 1 if 1..3 else 0
//   a1=2 (requireNumericTheory): a2=code -> 1 if int/bool else 0
//
// op == 4: text/collection bounds (lines 141-149, 155-158, 162-166)
//   a1=0 (clamp slice bound): a2=pos, a3=length
//   a1=1 (in bounds): a2=idx, a3=length -> 1 if 0<=idx<length else 0
//
// op == 5: invocationSignature gate (lines 320-345)
//   a1=op_code(1=filter,2=map,3=seq_fold,4=fold,5=map_ints,6=iterate),
//   a2=has_element(0/1), a3=is_generic_seq(0/1), a4=args_len
//   Returns: 1=VALID, 0=INVALID
//
// op == 6: structuralType cache eviction (line 53)
//   a1=cache_size -> 1 if >512 else 0

fn nv_int_op(sub: int, a2: int, a3: int, a4: int) -> int =
  sub == 0 ? (a2 <= a3 ? a2 : a3) :
  sub == 1 ? (a2 >= a3 ? a2 : a3) :
  sub == 2 ? (a2 < 0 ? 0 - a2 : a2) :
  sub == 3 ? (a3 > a4 ? a3 : a2 < a3 ? a3 : a2 > a4 ? a4 : a2) : -1;

fn nv_u32_op(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? u32(a2) :
  sub == 1 ? u32_add(a2, a3) :
  sub == 2 ? u32_sub(a2, a3) :
  sub == 3 ? u32_mul(a2, a3) :
  sub == 4 ? u32_and(a2, a3) :
  sub == 5 ? u32_or(a2, a3) :
  sub == 6 ? u32_xor(a2, a3) : -1;

fn nv_type_op(sub: int, code: int) -> int =
  sub == 0 ? (code >= 1 && code <= 4 ? code : 0) :
  sub == 1 ? (code >= 1 && code <= 3 ? 1 : 0) :
  sub == 2 ? (code == 1 || code == 2 ? 1 : 0) : -1;

fn nv_bounds_op(sub: int, a2: int, a3: int) -> int =
  sub == 0 ? (a2 < 0 ? 0 : a2 > a3 ? a3 : a2) :
  sub == 1 ? (a2 >= 0 && a2 < a3 ? 1 : 0) : -1;

fn nv_invoc_gate(op_code: int, has_elem: int, is_gen: int, args_len: int) -> int =
  op_code == 1 || op_code == 2 ? (has_elem == 1 && args_len >= 1 ? 1 : 0) :
  op_code == 3 ? (is_gen == 1 && args_len >= 2 ? 1 : 0) :
  op_code == 4 ? (is_gen == 1 ? (args_len >= 2 ? 1 : 0) : (args_len >= 2 ? 1 : 0)) :
  op_code == 5 ? (args_len >= 1 ? 1 : 0) :
  op_code == 6 ? (args_len >= 2 ? 1 : 0) : 0;

fn native_values_kernel(
  op: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  op == 1 ? nv_int_op(a1, a2, a3, a4) :
  op == 2 ? nv_u32_op(a1, a2, a3) :
  op == 3 ? nv_type_op(a1, a2) :
  op == 4 ? nv_bounds_op(a1, a2, a3) :
  op == 5 ? nv_invoc_gate(a1, a2, a3, a4) :
  op == 6 ? (a1 > 512 ? 1 : 0) :
  -2;
