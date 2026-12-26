// Master gate for selfhost-pure-gs/gates/integration-policy-closeout/
// Covers 8 pure-GS contract cores (mask=255, total_elfs=9, det=1, zl=1, unique_shas=9, loc_sum=1877)
fn ip_check(count: int, mask: int, det_ok: int, zl_ok: int, unique_shas: int, loc_sum: int) -> int =
  (count != 8) ? 101 :
  (mask != 255) ? 102 :
  (det_ok != 1) ? 103 :
  (zl_ok != 1) ? 104 :
  (unique_shas != 9) ? 105 :
  (loc_sum != 1877) ? 106 : 0;

fn ip_summary(total_elfs: int, fenced_writes: int) -> int =
  ((total_elfs == 9) && (fenced_writes == 0)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ip_check(a, b, c, d, e, f) :
  (op == 1) ? ip_summary(a, b) : 201;
