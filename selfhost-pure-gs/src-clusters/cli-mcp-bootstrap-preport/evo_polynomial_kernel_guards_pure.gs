// evo_polynomial_kernel_guards_pure.gs — src/evolution.mjs:18146-18245
// ABI: <8q -> <q (mode, a, b, c, d, e, f, g)
// mode 1: charge_units(bit_len) -> 1 + ceil(bit_len / 64)
// mode 2: merge_branch(i, j, alen, blen, ai, bj) -> 1=take_a, 2=take_b, 3=combine
// mode 3: is_nonlinear(powers_len, exp0) -> 1/0
// mode 4: intrinsic_bound(is_const, all_even, coeff_neg) -> 0=none, 1=lower, 2=upper, 3=both
// mode 5: put_action(coeff_zero, sum_zero) -> 0=skip, 1=delete, 2=set
// mode 6: scalar_affine(is_affine, all_zero_coeff) -> 1/0
fn evo_charge(bl: int) -> int =
  1 + (bl + 63) / 64;

fn evo_merge(i: int, j: int, al: int, bl: int, ai: int, bj: int) -> int =
  j == bl || (i < al && ai < bj) ? 1
  : i == al || bj < ai ? 2
  : 3;

fn evo_nonlin(pl: int, e0: int) -> int =
  pl > 2 || (pl == 2 && e0 != 1) ? 1 : 0;

fn evo_ibound(ic: int, ae: int, cn: int) -> int =
  ic != 0 ? 3
  : ae == 0 ? 0
  : cn != 0 ? 2
  : 1;

fn evo_put(cz: int, sz: int) -> int =
  cz != 0 ? 0
  : sz != 0 ? 1
  : 2;

fn evo_sc_aff(ia: int, az: int) -> int =
  ia != 0 && az != 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? evo_charge(a)
  : mode == 2 ? evo_merge(a, b, c, d, e, f)
  : mode == 3 ? evo_nonlin(a, b)
  : mode == 4 ? evo_ibound(a, b, c)
  : mode == 5 ? evo_put(a, b)
  : mode == 6 ? evo_sc_aff(a, b)
  : 0;
