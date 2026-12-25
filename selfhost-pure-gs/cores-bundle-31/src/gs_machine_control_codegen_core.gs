// Pure-GS machine control transfer encoding, range, alignment & cost core
// Extracted from gs-code/src/native-machine-control-codegen.mjs (13,666 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Ops:
//   0: mcc_rex(r, b)
//   1: mcc_frame_bytes(arity, word_bytes)
//   2: mcc_computed_overhead(target, arity)
//   3: mcc_cond_code(target, is_lt, inverted)
//   4: mcc_branch_counts(target, fall, delta, compact)
//   5: mcc_jump_byte_len(target, fall, delta, compact)
//   6: mcc_branch_byte_len(target, delta, compact)
//   7: mcc_range_valid(kind, d, is_neg)
//   8: mcc_budget_ok(code_size)
//   9: mcc_x86_cmp_imm_insns(k_abs, is_neg)
//  10: mcc_x86_cmp_imm_bytes(k_abs, is_neg)
//  11: mcc_thumb_cmp_imm_ok(k_abs, is_neg)
//  12: mcc_path_cost(local_c, yes_c, no_c, is_max)

fn mcc_sub(x: int, p: int) -> int = (x >= p) ? (x - p) : x;

fn mcc_strip_hi(x: int) -> int =
  mcc_sub(mcc_sub(mcc_sub(mcc_sub(mcc_sub(x, 1048576), 524288), 262144), 131072), 65536);

fn mcc_strip_mid1(x: int) -> int =
  mcc_sub(mcc_sub(mcc_sub(mcc_sub(mcc_sub(x, 32768), 16384), 8192), 4096), 2048);

fn mcc_strip_mid2(x: int) -> int =
  mcc_sub(mcc_sub(mcc_sub(mcc_sub(mcc_sub(x, 1024), 512), 256), 128), 64);

fn mcc_strip_lo(x: int) -> int =
  mcc_sub(mcc_sub(mcc_sub(mcc_sub(mcc_sub(x, 32), 16), 8), 4), 2);

fn mcc_is_even(x: int) -> int =
  (x >= 2097152) ? 0 :
  ((mcc_strip_lo(mcc_strip_mid2(mcc_strip_mid1(mcc_strip_hi(x)))) == 0) ? 1 : 0);

fn mcc_rex(r: int, b: int) -> int =
  72 + ((r >= 8) ? 4 : 0) + ((b >= 8) ? 1 : 0);

fn mcc_align16_lo(x: int) -> int =
  (x == 0) ? 0 :
  ((x <= 16) ? 16 :
   ((x <= 32) ? 32 :
    ((x <= 48) ? 48 :
     ((x <= 64) ? 64 :
      ((x <= 80) ? 80 :
       ((x <= 96) ? 96 :
        ((x <= 112) ? 112 : 128)))))));

fn mcc_align16_hi(x: int) -> int =
  (x <= 144) ? 144 :
  ((x <= 160) ? 160 :
   ((x <= 176) ? 176 :
    ((x <= 192) ? 192 :
     ((x <= 208) ? 208 :
      ((x <= 224) ? 224 :
       ((x <= 240) ? 240 : 256))))));

fn mcc_align16(x: int) -> int =
  (x <= 128) ? mcc_align16_lo(x) : mcc_align16_hi(x);

fn mcc_frame_bytes(arity: int, word_bytes: int) -> int =
  mcc_align16(arity * word_bytes);

fn mcc_computed_overhead(target: int, arity: int) -> int =
  (target == 1) ? 3 : ((target == 0) ? (2 * arity + 3) : ((target == 2) ? (2 * arity + 3) : 0));

fn mcc_cond_x86(is_lt: int, inverted: int) -> int =
  (is_lt != 0) ? ((inverted != 0) ? 141 : 140) : ((inverted != 0) ? 133 : 132);

fn mcc_cond_thumb(is_lt: int, inverted: int) -> int =
  (is_lt != 0) ? ((inverted != 0) ? 10 : 11) : ((inverted != 0) ? 1 : 0);

fn mcc_cond_rv(is_lt: int, inverted: int) -> int =
  (is_lt != 0) ? ((inverted != 0) ? 5 : 4) : ((inverted != 0) ? 1 : 0);

fn mcc_cond_code(target: int, is_lt: int, inverted: int) -> int =
  (target == 0) ? mcc_cond_x86(is_lt, inverted) :
  ((target == 1) ? mcc_cond_thumb(is_lt, inverted) :
   ((target == 2) ? mcc_cond_rv(is_lt, inverted) : 0));

fn mcc_branch_counts_rv(fall: int, delta: int, compact: int) -> int =
  ((compact != 0) ? ((delta <= 4094) ? 1 : 2) : 2) + ((fall != 0) ? 0 : 1);

fn mcc_branch_counts(target: int, fall: int, delta: int, compact: int) -> int =
  (target == 2) ? mcc_branch_counts_rv(fall, delta, compact) :
  ((fall != 0) ? 1 : 2);

fn mcc_jump_len_x86(delta: int, compact: int) -> int =
  (compact != 0) ? ((delta <= 127) ? 2 : 5) : 5;

fn mcc_jump_len_thumb(delta: int, compact: int) -> int =
  (compact != 0) ? ((delta <= 2048) ? 2 : 4) : 4;

fn mcc_jump_byte_len(target: int, fall: int, delta: int, compact: int) -> int =
  (fall != 0) ? 0 :
  ((target == 0) ? mcc_jump_len_x86(delta, compact) :
   ((target == 1) ? mcc_jump_len_thumb(delta, compact) :
    ((target == 2) ? 4 : 0)));

fn mcc_branch_len_x86(delta: int, compact: int) -> int =
  (compact != 0) ? ((delta <= 127) ? 2 : 6) : 6;

fn mcc_branch_len_thumb(delta: int, compact: int) -> int =
  (compact != 0) ? ((delta <= 256) ? 2 : 4) : 4;

fn mcc_branch_len_rv(delta: int, compact: int) -> int =
  (compact != 0) ? ((delta <= 4094) ? 4 : 8) : 8;

fn mcc_branch_byte_len(target: int, delta: int, compact: int) -> int =
  (target == 0) ? mcc_branch_len_x86(delta, compact) :
  ((target == 1) ? mcc_branch_len_thumb(delta, compact) :
   ((target == 2) ? mcc_branch_len_rv(delta, compact) : 0));

fn mcc_thumb_branch_valid(d: int, is_neg: int) -> int =
  (mcc_is_even(d) == 0) ? 0 :
  ((is_neg != 0) ? ((d <= 1048576) ? 1 : 0) : ((d < 1048576) ? 1 : 0));

fn mcc_rv_branch_valid(d: int, is_neg: int) -> int =
  (mcc_is_even(d) == 0) ? 0 :
  ((is_neg != 0) ? ((d <= 4096) ? 1 : 0) : ((d <= 4094) ? 1 : 0));

fn mcc_rv_jump_valid(d: int, is_neg: int) -> int =
  (mcc_is_even(d) == 0) ? 0 :
  ((is_neg != 0) ? ((d <= 1048576) ? 1 : 0) : ((d <= 1048574) ? 1 : 0));

fn mcc_range_valid(kind: int, d: int, is_neg: int) -> int =
  (kind == 0) ? mcc_thumb_branch_valid(d, is_neg) :
  ((kind == 1) ? mcc_rv_branch_valid(d, is_neg) :
   ((kind == 2) ? mcc_rv_jump_valid(d, is_neg) : 0));

fn mcc_budget_ok(code_size: int) -> int = (code_size <= 65536) ? 1 : 0;

fn mcc_i32_ok(k_abs: int, is_neg: int) -> int =
  (is_neg != 0) ? ((k_abs <= 2147483648) ? 1 : 0) : ((k_abs <= 2147483647) ? 1 : 0);

fn mcc_i8_ok(k_abs: int, is_neg: int) -> int =
  (is_neg != 0) ? ((k_abs <= 128) ? 1 : 0) : ((k_abs <= 127) ? 1 : 0);

fn mcc_x86_cmp_imm_insns(k_abs: int, is_neg: int) -> int =
  (mcc_i32_ok(k_abs, is_neg) != 0) ? 1 : 2;

fn mcc_x86_cmp_imm_bytes(k_abs: int, is_neg: int) -> int =
  (mcc_i8_ok(k_abs, is_neg) != 0) ? 4 :
  ((mcc_i32_ok(k_abs, is_neg) != 0) ? 7 : 13);

fn mcc_thumb_cmp_imm_ok(k_abs: int, is_neg: int) -> int =
  (is_neg != 0) ? 0 : ((k_abs <= 255) ? 1 : 0);

fn mcc_max2(a: int, b: int) -> int = (a >= b) ? a : b;
fn mcc_min2(a: int, b: int) -> int = (a <= b) ? a : b;

fn mcc_path_cost(local_c: int, yes_c: int, no_c: int, is_max: int) -> int =
  local_c + ((is_max != 0) ? mcc_max2(yes_c, no_c) : mcc_min2(yes_c, no_c));

fn mcc_dispatch_lo(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 0) ? mcc_rex(a, b) :
  ((op == 1) ? mcc_frame_bytes(a, b) :
   ((op == 2) ? mcc_computed_overhead(a, b) :
    ((op == 3) ? mcc_cond_code(a, b, c) :
     ((op == 4) ? mcc_branch_counts(a, b, c, d) :
      ((op == 5) ? mcc_jump_byte_len(a, b, c, d) :
       mcc_branch_byte_len(a, b, c))))));

fn mcc_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 7) ? mcc_range_valid(a, b, c) :
  ((op == 8) ? mcc_budget_ok(a) :
   ((op == 9) ? mcc_x86_cmp_imm_insns(a, b) :
    ((op == 10) ? mcc_x86_cmp_imm_bytes(a, b) :
     ((op == 11) ? mcc_thumb_cmp_imm_ok(a, b) :
      ((op == 12) ? mcc_path_cost(a, b, c, d) : 0)))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 6) ? mcc_dispatch_lo(op, a, b, c, d) : mcc_dispatch_hi(op, a, b, c, d);
