// Master gate for Wave 2 of selfhost-pure-gs/gates/integration-policy-closeout/
// Covers 12 pure-GS contract cores (mask=4095, total_elfs=13, det=1, zl=1, unique_shas=13, loc_sum=1092)
fn ipw2_check(count: int, mask: int, det_ok: int, zl_ok: int, unique_shas: int, loc_sum: int) -> int =
  (count != 12) ? 101 :
  (mask != 4095) ? 102 :
  (det_ok != 1) ? 103 :
  (zl_ok != 1) ? 104 :
  (unique_shas != 13) ? 105 :
  (loc_sum != 1092) ? 106 : 0;

fn ipw2_summary(total_elfs: int, fenced_writes: int) -> int =
  ((total_elfs == 13) && (fenced_writes == 0)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? ipw2_check(a, b, c, d, e, f) :
  (op == 1) ? ipw2_summary(a, b) : 201;
