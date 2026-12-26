// Pure-GS port of src/cli.mjs:21826-21925 (W247)
// runNativeAffineFold dispatch + prepareNativeModuleCohort validation guards
fn fold_grant_action(granted: int, reserved: int) -> int =
  granted <= 1 ? 0 : (reserved != 0 ? 2 : 1);

fn chunk_start(prefix: int, n: int, w: int, limit: int) -> int =
  limit <= 0 ? 999 : prefix + ((n - prefix) * w) / limit;

fn chunk_end(prefix: int, n: int, w: int, limit: int) -> int =
  limit <= 0 ? 999 : prefix + ((n - prefix) * (w + 1)) / limit;

fn cohort_input_nonempty(is_arr: int, len: int) -> int =
  (is_arr != 0 && len > 0) ? 1 : 0;

fn cohort_item_valid(truthy: int, path_ok: int, src_str: int, deps_arr: int, no_extra: int, not_dup: int) -> int =
  (truthy != 0 && path_ok != 0 && src_str != 0 && deps_arr != 0 && no_extra != 0) ? (not_dup != 0 ? 1 : 2) : 0;

fn cohort_dep_valid(is_str: int, known: int, is_self: int, is_dup: int) -> int =
  (is_str == 0 || known == 0) ? 2 : ((is_self != 0 || is_dup != 0) ? 0 : 1);

fn cohort_pair_ok(has_prior: int, has_base: int) -> int =
  ((has_prior != 0 && has_base != 0) || (has_prior == 0 && has_base == 0)) ? 1 : 0;

fn cohort_decls_nonempty(decl_len: int) -> int = decl_len > 0 ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? fold_grant_action(a, b) :
  mode == 1 ? chunk_start(a, b, c, d) :
  mode == 2 ? chunk_end(a, b, c, d) :
  mode == 3 ? cohort_input_nonempty(a, b) :
  mode == 4 ? cohort_item_valid(a, b, c, d, e, f) :
  mode == 5 ? cohort_dep_valid(a, b, c, d) :
  mode == 6 ? cohort_pair_ok(a, b) :
  mode == 7 ? cohort_decls_nonempty(a) :
  999;
