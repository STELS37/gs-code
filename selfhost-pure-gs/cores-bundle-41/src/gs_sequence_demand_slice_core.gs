// Pure-GS sequence demand additive/relative/ordered transfer algebra slice
// Extracted from gs-code/src/native-sequence-demand.mjs lines 106-248 (204,693 B, 3,639 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar

fn sd_scalar_add(a: int, b: int) -> int =
  a + b;

fn sd_scalar_sub(a: int, b: int) -> int =
  a - b;

fn sd_additive_eligible(all_bi: int, fixed_mul: int, unit_mul: int, eval_one: int) -> int =
  (all_bi != 0) ?
    ((fixed_mul != 0) ?
      ((unit_mul != 0) ? 1 : ((eval_one != 0) ? 1 : 0)) : 0) : 0;

fn sd_dep_bits(uses_val: int, uses_idx: int) -> int =
  ((uses_val != 0) ? 1 : 0) + ((uses_idx != 0) ? 2 : 0);

fn sd_split_eligible(uses_val: int, uses_idx: int, zero_off: int) -> int =
  (zero_off != 0) ? 0 :
    ((uses_idx != 0) ? 1 : ((uses_val == 0) ? 1 : 0));

fn sd_index_sensitive(uses_idx: int, has_split: int) -> int =
  (uses_idx != 0) ? ((has_split == 0) ? 1 : 0) : 0;

fn sd_additive_result(seed: int, total: int, has_split: int, prefix_val: int) -> int =
  (has_split != 0) ? (seed + total + prefix_val) : (seed + total);

fn sd_rel_combine_len(left_len: int, right_len: int) -> int =
  left_len + right_len;

fn sd_rel_combine_mul(left_mul: int, right_mul: int) -> int =
  right_mul * left_mul;

fn sd_rel_combine_coeff(left_c: int, right_mul: int, translated_c: int) -> int =
  right_mul * left_c + translated_c;

fn sd_rel_result(mul: int, seed: int, coeff0: int) -> int =
  mul * seed + coeff0;

fn sd_ordered_flags(fixed_mul: int, zero_off: int) -> int =
  ((fixed_mul != 0) ? 1 : 0) + ((zero_off != 0) ? 2 : 0);

fn sd_use_relative(prefer_rel: int, a_idx: int, b_idx: int) -> int =
  (prefer_rel != 0) ?
    ((a_idx == 0) ? ((b_idx != 0) ? 1 : 0) : 0) : 0;

fn sd_finite_combine_0(l0: int, l1: int, r0: int, r1: int) -> int =
  (l0 == 0) ? r0 : r1;

fn sd_finite_combine_1(l0: int, l1: int, r0: int, r1: int) -> int =
  (l1 == 0) ? r0 : r1;

fn sd_finite_result(t0: int, t1: int, seed: int) -> int =
  (seed == 0) ? t0 : t1;

fn sd_dispatch_lo(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 0) ? sd_scalar_add(a, b) :
  ((op == 1) ? sd_scalar_sub(a, b) :
   ((op == 2) ? sd_additive_eligible(a, b, c, d) :
    ((op == 3) ? sd_dep_bits(a, b) :
     ((op == 4) ? sd_split_eligible(a, b, c) :
      ((op == 5) ? sd_index_sensitive(a, b) :
       ((op == 6) ? sd_additive_result(a, b, c, d) :
        sd_rel_combine_len(a, b)))))));

fn sd_dispatch_hi(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 8) ? sd_rel_combine_mul(a, b) :
  ((op == 9) ? sd_rel_combine_coeff(a, b, c) :
   ((op == 10) ? sd_rel_result(a, b, c) :
    ((op == 11) ? sd_ordered_flags(a, b) :
     ((op == 12) ? sd_use_relative(a, b, c) :
      ((op == 13) ? sd_finite_combine_0(a, b, c, d) :
       ((op == 14) ? sd_finite_combine_1(a, b, c, d) :
        ((op == 15) ? sd_finite_result(a, b, c) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? sd_dispatch_lo(op, a, b, c, d) : sd_dispatch_hi(op, a, b, c, d);
