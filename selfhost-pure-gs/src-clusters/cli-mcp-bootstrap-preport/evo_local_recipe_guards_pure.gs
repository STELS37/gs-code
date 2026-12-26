// Pure-GS W107: src/evolution.mjs:5161-5265
// localRecipe schema dispatch, restorationRecipes match/active guards,
// and restorationCompositions entry/retained-lead guards.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = localRecipe dispatch:
//       a1=is_restoration_schema, a2=is_algorithm_schema, a3=is_component_recipe_schema,
//       a4=prepare_restoration_ok, a5=valid_algorithm_ok, a6=valid_component_ok,
//       a7=certify_transition_ok
//       returns: 10 if restoration ok, 20 if algorithm ok, 30 if component ok,
//                40 if certify_transition ok, else 0
//   1 = restorationRecipes filter guard:
//       a1=include_inactive, a2=learned_active, a3=schema_match, a4=restoration_applicable
//       returns: 1 if included, else 0
//   2 = restorationCompositions entry & lead guard:
//       a1=max_iterations, a2=clauses_len, a3=all_sources_active, a4=sources_len
//       returns: 1 if (max_iterations>=2 && clauses_len>=2 && all_sources_active==1 && sources_len<=max_iterations && sources_len>0), else 0
//   else returns 0

fn local_recipe_dispatch(
  is_rest: int,
  is_algo: int,
  is_comp: int,
  prep_rest_ok: int,
  valid_algo_ok: int,
  valid_comp_ok: int,
  cert_ok: int
) -> int =
  (is_rest == 1)
    ? ((prep_rest_ok == 1) ? 10 : 0)
    : ((is_algo == 1)
        ? ((valid_algo_ok == 1) ? 20 : 0)
        : ((is_comp == 1)
            ? ((valid_comp_ok == 1) ? 30 : 0)
            : ((cert_ok == 1) ? 40 : 0)));

fn restoration_recipe_match(
  include_inactive: int,
  learned_active: int,
  schema_match: int,
  applicable: int
) -> int =
  ((include_inactive == 1) || (learned_active == 1))
    && (schema_match == 1)
    && (applicable == 1)
    ? 1
    : 0;

fn restoration_comp_guard(
  max_iter: int,
  clauses_len: int,
  all_active: int,
  sources_len: int
) -> int =
  (max_iter >= 2)
    && (clauses_len >= 2)
    && (all_active == 1)
    && (sources_len > 0)
    && (sources_len <= max_iter)
    ? 1
    : 0;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? local_recipe_dispatch(a1, a2, a3, a4, a5, a6, a7)
    : ((a0 == 1)
        ? restoration_recipe_match(a1, a2, a3, a4)
        : ((a0 == 2)
            ? restoration_comp_guard(a1, a2, a3, a4)
            : 0));
