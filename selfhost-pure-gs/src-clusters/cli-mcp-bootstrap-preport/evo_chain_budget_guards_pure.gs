// Pure-GS W110: src/evolution.mjs:5466-5560
// Chain/affine goal entry guard, step() topology budget accounting,
// portableRecipes active check, and learnedTransitions entry gate.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = chain/affine entry guard:
//       a1=max_iterations, a2=max_topology_steps
//       returns: 1 if (max_iterations >= 2 && max_topology_steps > 0), else 0
//   1 = step(n) budget check:
//       a1=n, a2=max_steps, a3=rest_work, a4=chain_work
//       returns: 1 if (rest_work + chain_work <= max_steps && n <= max_steps - rest_work - chain_work), else 0
//   2 = portableRecipes candidate gate:
//       a1=learned_active, a2=has_recipe
//       returns: 1 if (learned_active == 1 && has_recipe == 1), else 0
//   3 = learnedTransitions entry guard:
//       a1=chain_work, a2=rest_work, a3=max_steps
//       returns: 1 if (chain_work + rest_work < max_steps), else 0
//   4 = chain/affine goal classification:
//       a1=depth, a2=is_ring_transition
//       returns: (depth>=2 ? 1 : 0) + (is_ring_transition==1 ? 2 : 0)
//   else returns 0

fn chain_entry_ok(max_iter: int, max_steps: int) -> int =
  (max_iter >= 2) && (max_steps > 0) ? 1 : 0;

fn step_budget_ok(n: int, max_steps: int, rest_work: int, chain_work: int) -> int =
  ((rest_work + chain_work) <= max_steps) && (n <= (max_steps - rest_work - chain_work)) ? 1 : 0;

fn portable_candidate_ok(active: int, has_recipe: int) -> int =
  (active == 1) && (has_recipe == 1) ? 1 : 0;

fn learned_trans_entry_ok(chain_work: int, rest_work: int, max_steps: int) -> int =
  (chain_work + rest_work) < max_steps ? 1 : 0;

fn goal_class_mask(depth: int, is_ring: int) -> int =
  ((depth >= 2) ? 1 : 0) + ((is_ring == 1) ? 2 : 0);

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? chain_entry_ok(a1, a2)
    : ((a0 == 1)
        ? step_budget_ok(a1, a2, a3, a4)
        : ((a0 == 2)
            ? portable_candidate_ok(a1, a2)
            : ((a0 == 3)
                ? learned_trans_entry_ok(a1, a2, a3)
                : ((a0 == 4)
                    ? goal_class_mask(a1, a2)
                    : 0))));
