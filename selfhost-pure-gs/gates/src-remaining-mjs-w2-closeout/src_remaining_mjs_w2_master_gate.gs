// Master gate for selfhost-pure-gs/gates/src-remaining-mjs-w2-closeout/
// Covers 11 modules (mask=2047, total_elfs=12, unique_shas=12, loc_sum=1446)
fn srm2m_check(count: int, mask: int, det_ok: int, zl_ok: int, unique_shas: int, loc_sum: int) -> int =
  (count != 11) ? 101 :
  (mask != 2047) ? 102 :
  (det_ok != 1) ? 103 :
  (zl_ok != 1) ? 104 :
  (unique_shas != 12) ? 105 :
  (loc_sum != 1446) ? 106 : 0;

fn srm2m_summary(total_elfs: int, fenced_writes: int) -> int =
  ((total_elfs == 12) && (fenced_writes == 0)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? srm2m_check(a, b, c, d, e, f) :
  (op == 1) ? srm2m_summary(a, b) : 201;
