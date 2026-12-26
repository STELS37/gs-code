// Pure-GS extraction: src/evolution.mjs:12646-12745 (FM pivot selection & unimod pair guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn fm_pivot_tier(pos_unit: int, neg_unit: int) -> int =
  (pos_unit != 0 && neg_unit != 0) ? 0 :
  ((pos_unit != 0 || neg_unit != 0) ? 1 : 2);

fn fm_better_pivot(tier: int, cost: int, deg: int, best_tier: int, best_cost: int, best_deg: int) -> int =
  tier < best_tier ? 1 :
  (tier > best_tier ? 0 :
  (cost < best_cost ? 1 :
  (cost > best_cost ? 0 :
  (deg < best_deg ? 1 : 0))));

fn fm_unimod_budget_ok(unimod_steps: int) -> int =
  unimod_steps < 8 ? 1 : 0;

fn fm_pair_admit(a1: int, a2: int, d: int) -> int =
  (a1 >= 2 && a2 >= 2 && (d < a1 || d < a2)) ? 1 : 0;

fn fm_better_pair(d: int, deg_sum: int, score: int, bd: int, bdeg: int, bscore: int) -> int =
  d < bd ? 1 :
  (d > bd ? 0 :
  (deg_sum < bdeg ? 1 :
  (deg_sum > bdeg ? 0 :
  (score < bscore ? 1 : 0))));

fn fm_loop_continue(active_size: int, dioph_ok: int) -> int =
  (active_size > 1 && dioph_ok != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? fm_pivot_tier(a, b) :
  op == 1 ? fm_better_pivot(a, b, c, d, e, f) :
  op == 2 ? fm_unimod_budget_ok(a) :
  op == 3 ? fm_pair_admit(a, b, c) :
  op == 4 ? fm_better_pair(a, b, c, d, e, f) :
  op == 5 ? fm_loop_continue(a, b) : 0;
