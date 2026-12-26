// Master gate for selfhost-pure-gs/gates/test-py-policy-closeout/
// test/*.py=0; covers 10 core repo Python modules (mask=1023, total_elfs=11, loc_sum=2876)
fn tpm_check(count: int, mask: int, det_ok: int, zl_ok: int, unique_shas: int, loc_sum: int) -> int =
  (count != 10) ? 101 :
  (mask != 1023) ? 102 :
  (det_ok != 1) ? 103 :
  (zl_ok != 1) ? 104 :
  (unique_shas != 11) ? 105 :
  (loc_sum != 2876) ? 106 : 0;

fn tpm_summary(total_elfs: int, fenced_writes: int) -> int =
  ((total_elfs == 11) && (fenced_writes == 0)) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? tpm_check(a, b, c, d, e, f) :
  (op == 1) ? tpm_summary(a, b) : 201;
