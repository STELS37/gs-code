// Pure-GS extraction: src/cli.mjs:19726-19825 (active goal reuse, receipt schema & handoff lifecycle guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn active_goal_reuse_action(fp_eq: int, is_unbound: int, has_prior: int, prior_fp_eq: int, all_equiv: int) -> int =
  (fp_eq == 1 && is_unbound == 1) ? 1 :
  fp_eq == 1 ? 2 :
  (has_prior == 1 && prior_fp_eq == 1 && all_equiv == 1) ? 3 : 4;

fn handoff_no_mem_guard(has_mem: int, has_ops: int) -> int =
  (has_mem == 0 && has_ops == 1) ? 1 :
  has_mem == 0 ? 2 : 3;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? active_goal_reuse_action(a, b, c, d, e) :
  op == 1 ? (a > 0 ? 4 : 1) :
  op == 2 ? ((a == 1 || b == 1) ? 1 : 0) :
  op == 3 ? handoff_no_mem_guard(a, b) :
  op == 4 ? (a > 0 ? 0 : 1) : 9;
