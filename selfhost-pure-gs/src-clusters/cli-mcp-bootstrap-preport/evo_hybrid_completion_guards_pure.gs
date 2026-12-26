// Pure-GS W113: src/evolution.mjs:5751-5845
// Hybrid-composition completion feedback gate, match-kind classification,
// and arithmetic cost-profile shape validation.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = completion feedback action:
//       a1=yielded, a2=limit, a3=partial, a4=has_unmet, a5=step_ok
//       returns: 10=return (yielded>=limit), 20=break, 30=complete unmet callers
//   1 = match kind code:
//       a1=partial, a2=rest_transports, a3=rest_comps, a4=chains,
//       a5=algorithms, a6=parametric
//       returns: 1=hybrid, 2=restoration-transport, 3=restoration-composition,
//                4=chained, 5=algorithm, 6=parametric, 7=composed
//   2 = arithmetic profile shape guard:
//       a1=widths_strict_inc, a2=ops_len_eq_n, a3=mul_rows_eq_n,
//       a4=mul_cols_eq_n, a5=limb_bits, a6=min_gain_bps
//       returns: 1 if valid, else 0
//   else returns 0

fn feedback_action(yielded: int, limit: int, partial: int, has_unmet: int, step_ok: int) -> int =
  (yielded >= limit)
    ? 10
    : (((partial == 0) || (has_unmet == 0) || (step_ok == 0)) ? 20 : 30);

fn match_kind_code(
  partial: int,
  rest_tr: int,
  rest_cmp: int,
  chains: int,
  algos: int,
  param: int
) -> int =
  (partial == 1)
    ? 1
    : ((rest_tr == 1)
        ? 2
        : ((rest_cmp == 1)
            ? 3
            : ((chains == 1)
                ? 4
                : ((algos == 1) ? 5 : ((param == 1) ? 6 : 7)))));

fn arith_profile_shape_ok(
  strict_inc: int,
  ops_eq: int,
  mul_r_eq: int,
  mul_c_eq: int,
  limb_bits: int,
  min_gain_bps: int
) -> int =
  (strict_inc == 1)
    && (ops_eq == 1)
    && (mul_r_eq == 1)
    && (mul_c_eq == 1)
    && ((limb_bits == 32) || (limb_bits == 64))
    && (min_gain_bps <= 9999)
    ? 1
    : 0;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? feedback_action(a1, a2, a3, a4, a5)
    : ((a0 == 1)
        ? match_kind_code(a1, a2, a3, a4, a5, a6)
        : ((a0 == 2)
            ? arith_profile_shape_ok(a1, a2, a3, a4, a5, a6)
            : 0));
