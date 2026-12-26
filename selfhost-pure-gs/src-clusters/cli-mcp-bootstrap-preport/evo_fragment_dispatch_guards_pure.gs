// Pure-GS W112: src/evolution.mjs:5656-5750
// Portable-recipe phase entry guard, chained-candidate yield/component
// dispatch, and affine-search early-return guard.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = portable phase entry guard:
//       a1=learned_len, a2=max_iterations, a3=chain_work, a4=rest_work, a5=max_steps
//       returns: 1 if (learned_len>0 && max_iterations>=2 && chain_work+rest_work<max_steps), else 0
//   1 = candidate yield action:
//       a1=has_candidate, a2=seen_has_key, a3=has_components
//       returns: 0=skip(no candidate), 1=skip(duplicate), 2=yield plain, 3=yield with componentRecipe
//   2 = affine early-stop guard:
//       a1=direct, a2=has_chain_goal
//       returns: 1 if (direct==1 && has_chain_goal==0) [return], else 0 [search affine]
//   else returns 0

fn portable_entry_ok(
  learned_len: int,
  max_iter: int,
  chain_work: int,
  rest_work: int,
  max_steps: int
) -> int =
  (learned_len > 0) && (max_iter >= 2) && ((chain_work + rest_work) < max_steps) ? 1 : 0;

fn candidate_yield_action(has_cand: int, seen: int, has_comp: int) -> int =
  (has_cand == 0) ? 0 : ((seen == 1) ? 1 : ((has_comp == 1) ? 3 : 2));

fn affine_early_stop(direct: int, has_chain: int) -> int =
  (direct == 1) && (has_chain == 0) ? 1 : 0;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? portable_entry_ok(a1, a2, a3, a4, a5)
    : ((a0 == 1)
        ? candidate_yield_action(a1, a2, a3)
        : ((a0 == 2)
            ? affine_early_stop(a1, a2)
            : 0));
