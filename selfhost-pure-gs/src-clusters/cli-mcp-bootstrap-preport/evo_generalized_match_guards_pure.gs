// Pure-GS W108: src/evolution.mjs:5266-5370
// Generalized patch search entry guard, exact-task recipe yield/redundancy gate,
// and generalized fallback loop continuation guard.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = search entry guard:
//       a1=limit, a2=experiments_len, a3=learned_len
//       returns: 1 if (limit>0 && (experiments_len>0 || learned_len>0)), else 0
//   1 = exact-task recipe action:
//       a1=yielded, a2=limit, a3=has_recipe, a4=ops_len, a5=max_sites,
//       a6=applicable, a7=patch_seen
//       returns:
//         10 = stop (yielded >= limit)
//         20 = skip & mark redundant (!has_recipe || ops_len > max_sites)
//         30 = skip (not applicable)
//         40 = skip & mark redundant (patch already seen)
//         50 = yield & mark redundant
//   2 = generalized fallback gate:
//       a1=yielded, a2=limit, a3=already_redundant
//       returns:
//         10 = stop (yielded >= limit)
//         20 = skip (already_redundant == 1)
//         30 = proceed
//   else returns 0

fn search_entry_ok(limit: int, exp_len: int, learned_len: int) -> int =
  (limit > 0) && ((exp_len > 0) || (learned_len > 0)) ? 1 : 0;

fn exact_recipe_action(
  yielded: int,
  limit: int,
  has_recipe: int,
  ops_len: int,
  max_sites: int,
  applicable: int,
  patch_seen: int
) -> int =
  (yielded >= limit)
    ? 10
    : (((has_recipe == 0) || (ops_len > max_sites))
        ? 20
        : ((applicable == 0)
            ? 30
            : ((patch_seen == 1) ? 40 : 50)));

fn generalized_gate(yielded: int, limit: int, redundant: int) -> int =
  (yielded >= limit) ? 10 : ((redundant == 1) ? 20 : 30);

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? search_entry_ok(a1, a2, a3)
    : ((a0 == 1)
        ? exact_recipe_action(a1, a2, a3, a4, a5, a6, a7)
        : ((a0 == 2)
            ? generalized_gate(a1, a2, a3)
            : 0));
