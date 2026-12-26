// Master gate for Wave 2 of selfhost-pure-gs/gates/residual-tests-closeout/
// Covers 8 pure-GS contract cores (mask=255, total_elfs=9, det=1, zl=1, unique_shas=9, loc_sum=3414)
fn rtw2_check(count: int, mask: int, det_ok: int, zl_ok: int, unique_shas: int, loc_sum: int) -> int =
  (count != 8) ? 101 :
  (mask != 255) ? 102 :
  (det_ok != 1) ? 103 :
  (zl_ok != 1) ? 104 :
  (unique_shas != 9) ? 105 :
  (loc_sum != 3414) ? 106 : 0;

fn rtw2_summary(total_elfs: int, fenced_writes: int) -> int =
  ((total_elfs == 9) && (fenced_writes == 0)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? rtw2_check(a, b, c, d, e, f) :
  (op == 1) ? rtw2_summary(a, b) : 201;
