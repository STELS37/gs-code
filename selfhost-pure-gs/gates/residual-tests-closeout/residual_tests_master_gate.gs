// Master gate for selfhost-pure-gs/gates/residual-tests-closeout/
// Covers 6 pure-GS contract cores (mask=63, total_elfs=7, det=1, zl=1, unique_shas=7)
fn rt_check(count: int, mask: int, det_ok: int, zl_ok: int, unique_shas: int, loc_sum: int) -> int =
  (count != 6) ? 101 :
  (mask != 63) ? 102 :
  (det_ok != 1) ? 103 :
  (zl_ok != 1) ? 104 :
  (unique_shas != 7) ? 105 :
  (loc_sum != 2918) ? 106 : 0;

fn rt_summary(total_elfs: int, fenced_writes: int) -> int =
  ((total_elfs == 7) && (fenced_writes == 0)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? rt_check(a, b, c, d, e, f) :
  (op == 1) ? rt_summary(a, b) : 201;
