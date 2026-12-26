// Pure-GS W111: src/evolution.mjs:5561-5655
// Affine rule match guard, recipesForChain dispatch, single-source coverage
// skip guard, and fragment dedup action.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = affine rule match guard:
//       a1=has_relation, a2=impl_key_matches
//       returns: 1 if (has_relation==1 && impl_key_matches==1), else 0
//   1 = recipesForChain method dispatch:
//       a1=is_affine, a2=has_goal, a3=is_structural
//       returns: 0=skip/unknown, 1=structural, 2=integer-affine
//   2 = single-source coverage skip guard:
//       a1=has_learned, a2=has_chain_goals, a3=targets_eq_roles,
//       a4=unique_fam_eq_roles, a5=sources_size, a6=cov_eq_targets, a7=all_covered
//       returns: 1 if all skip conditions hold, else 0
//   3 = fragment dedup action:
//       a1=has_candidate, a2=seen_has_key
//       returns: 0=skip(no candidate), 1=skip(duplicate), 2=yield
//   else returns 0

fn affine_rule_ok(has_rel: int, impl_eq: int) -> int =
  (has_rel == 1) && (impl_eq == 1) ? 1 : 0;

fn chain_method_dispatch(is_affine: int, has_goal: int, is_struct: int) -> int =
  (is_affine == 1)
    ? ((has_goal == 1) ? 2 : 0)
    : ((is_struct == 1) ? 1 : 0);

fn single_source_skip(
  has_learned: int,
  has_chain: int,
  t_eq_r: int,
  uniq_eq_r: int,
  sources_sz: int,
  cov_eq_t: int,
  all_cov: int
) -> int =
  (has_learned == 0)
    && (has_chain == 0)
    && (t_eq_r == 1)
    && (uniq_eq_r == 1)
    && (sources_sz == 1)
    && (cov_eq_t == 1)
    && (all_cov == 1)
    ? 1
    : 0;

fn fragment_dedup(has_cand: int, seen: int) -> int =
  (has_cand == 0) ? 0 : ((seen == 1) ? 1 : 2);

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? affine_rule_ok(a1, a2)
    : ((a0 == 1)
        ? chain_method_dispatch(a1, a2, a3)
        : ((a0 == 2)
            ? single_source_skip(a1, a2, a3, a4, a5, a6, a7)
            : ((a0 == 3)
                ? fragment_dedup(a1, a2)
                : 0)));
