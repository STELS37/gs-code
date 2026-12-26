fn max2(a: int, b: int) -> int = a > b ? a : b;
fn min2(a: int, b: int) -> int = a < b ? a : b;

fn budget_ok(samples: int, total_bits: int) -> int =
  samples > 0 && total_bits > 0 && (samples * total_bits) <= 67108864 ? 1 : 0;

fn dist_class(complete: int) -> int = complete == 1 ? 1 : 0;

fn eff_lo(has_lo: int, lo: int) -> int = has_lo == 1 ? lo : 0;
fn eff_hi(has_hi: int, hi: int, lim: int) -> int = has_hi == 1 ? hi : lim;

fn is_degenerate(l: int, h: int) -> int = l > h ? 1 : 0;
fn in_box(v: int, l: int, h: int) -> int = v >= l && v <= h ? 1 : 0;

fn clamp_box(v: int, l: int, h: int, lim: int) -> int =
  l > h ? l
  : (v >= l && v <= h) ? v
  : (max2(l, 0) > min2(h, lim) ? (l > lim ? l : h) : (v < max2(l, 0) ? max2(l, 0) : min2(h, lim)));

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 1 ? budget_ok(a, b)
  : mode == 2 ? dist_class(a)
  : mode == 3 ? eff_lo(a, b)
  : mode == 4 ? eff_hi(a, b, c)
  : mode == 5 ? is_degenerate(eff_lo(a, b), eff_hi(c, d, e))
  : mode == 6 ? in_box(f, eff_lo(a, b), eff_hi(c, d, e))
  : mode == 7 ? clamp_box(f, eff_lo(a, b), eff_hi(c, d, e), e)
  : mode == 8 ? (
      budget_ok(a, b) == 0 ? 101
      : is_degenerate(eff_lo(c, d), eff_hi(e, f, g)) == 1 ? 102
      : 0
    )
  : 999999;
