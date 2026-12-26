// Master gate for Wave 3 of selfhost-pure-gs/gates/integration-policy-closeout/
// Covers 15 pure-GS contract cores (mask=32767, total_elfs=16, det=1, zl=1, unique_shas=16, loc_sum=1091)
fn ipw3_check(count: int, mask: int, det_ok: int, zl_ok: int, unique_shas: int, loc_sum: int) -> int =
  (count != 15) ? 101 :
  (mask != 32767) ? 102 :
  (det_ok != 1) ? 103 :
  (zl_ok != 1) ? 104 :
  (unique_shas != 16) ? 105 :
  (loc_sum != 1091) ? 106 : 0;

fn ipw3_summary(total_elfs: int, fenced_writes: int) -> int =
  ((total_elfs == 16) && (fenced_writes == 0)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ipw3_check(a, b, c, d, e, f) :
  (op == 1) ? ipw3_summary(a, b) : 201;
