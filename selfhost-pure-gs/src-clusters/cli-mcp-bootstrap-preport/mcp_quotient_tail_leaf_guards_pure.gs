// Pure-GS port of src/mcp-stdio.mjs:11186-11285 (W248)
// Machine proof cache-hit guard, quotient tail decoders (x86_64/thumb/riscv32) & verifyMachineLeaf guards

fn bit_zero(x: int, sh: int) -> int =
  (((x >> sh) & 1) == 0) ? 1 : 0;

fn cache_hit_mask(mask7: int) -> int =
  mask7 == 127 ? 1 :
  bit_zero(mask7, 0) != 0 ? 9101 :
  bit_zero(mask7, 1) != 0 ? 9102 :
  bit_zero(mask7, 2) != 0 ? 9103 :
  bit_zero(mask7, 3) != 0 ? 9104 :
  bit_zero(mask7, 4) != 0 ? 9105 :
  bit_zero(mask7, 5) != 0 ? 9106 :
  9107;

fn x86_quotient_ret_ext(end_len: int, width: int, is_signed: int, ret_b: int, ext0: int, ext1: int, ext2: int) -> int =
  end_len < 1 ? 9201 :
  ret_b != 195 ? 9202 :
  (width == 32 && is_signed != 0) ? (
    (end_len - 1) < 3 ? 9203 :
    (ext0 != 72 || ext1 != 99 || ext2 != 192) ? 9204 :
    (end_len - 4)
  ) :
  (end_len - 1);

fn x86_expect_op(is_signed: int) -> int = is_signed != 0 ? 248 : 232;

fn x86_quotient_shift(end_len: int, width: int, is_signed: int, shift: int, word32: int) -> int =
  shift == 0 ? 0 :
  (width == 64 && end_len < 4) ? 9301 :
  (width != 64 && end_len < 3) ? 9301 :
  width == 64 ? (
    ((word32 & 255) == 72 && ((word32 >> 8) & 255) == 193 && ((word32 >> 16) & 255) == x86_expect_op(is_signed) && ((word32 >> 24) & 255) == shift) ? 1 : 9302
  ) : (
    ((word32 & 255) == 193 && ((word32 >> 8) & 255) == x86_expect_op(is_signed) && ((word32 >> 16) & 255) == shift) ? 1 : 9302
  );

fn thumb_quotient_tail(end_len: int, is_signed: int, shift: int, ret16: int, insn16: int) -> int =
  end_len < 2 ? 9401 :
  ret16 != 18288 ? 9402 :
  shift == 0 ? 0 :
  end_len < 4 ? 9403 :
  ((insn16 >> 11) == (is_signed != 0 ? 2 : 1) && ((insn16 >> 6) & 31) == shift && (insn16 & 63) == 0) ? 1 :
  9404;

fn riscv_quotient_tail(end_len: int, is_signed: int, shift: int, ret32: int, w32: int) -> int =
  end_len < 4 ? 9501 :
  ret32 != 32871 ? 9502 :
  shift == 0 ? 0 :
  end_len < 8 ? 9503 :
  ((w32 & 127) == 19 && ((w32 >> 7) & 31) == 10 && ((w32 >> 12) & 7) == 5 && ((w32 >> 15) & 31) == 10 && ((w32 >> 20) & 31) == shift && (w32 >> 25) == (is_signed != 0 ? 32 : 0)) ? 1 :
  9504;

fn verify_leaf_entry_guard(modular_obs: int, obs_reg_def: int, scale_is_1: int, width_eq_abi: int, is_signed: int, guard_prefix: int) -> int =
  (modular_obs != 0 && (obs_reg_def == 0 || scale_is_1 == 0 || width_eq_abi == 0 || is_signed == 0)) ? 9601 :
  (scale_is_1 == 0 && (guard_prefix != 0 || obs_reg_def != 0)) ? 9602 :
  1;

fn verify_leaf_post_guard(poly_eq: int, fits: int, base_insns: int, tail_insns: int) -> int =
  poly_eq == 0 ? 9701 :
  fits == 0 ? 9702 :
  (base_insns + tail_insns);

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? cache_hit_mask(a1) :
  op == 2 ? x86_quotient_ret_ext(a1, a2, a3, a4, a5, a6, a7) :
  op == 3 ? x86_quotient_shift(a1, a2, a3, a4, a5) :
  op == 4 ? thumb_quotient_tail(a1, a2, a3, a4, a5) :
  op == 5 ? riscv_quotient_tail(a1, a2, a3, a4, a5) :
  op == 6 ? verify_leaf_entry_guard(a1, a2, a3, a4, a5, a6) :
  op == 7 ? verify_leaf_post_guard(a1, a2, a3, a4) :
  9999;
