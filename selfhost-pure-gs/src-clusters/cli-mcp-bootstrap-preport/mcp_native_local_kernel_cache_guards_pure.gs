// Pure-GS W288 guard module: mcp_native_local_kernel_cache_guards_pure
// Source: src/mcp-stdio.mjs:13186-13285 (fragment discovery, localKernel, preservedKernel, observedLeaf, domainHull)

fn tag_id() -> int = 28802;

fn fragment_should_store(has_old: int, old_work: int, new_work: int) -> int =
  (has_old == 0 || old_work < new_work) ? 1 : 0;

fn prior_feedback_action(has_key: int, has_feedback: int, prior_valid: int, recipe_match: int, shape_match: int, check_ok: int, improves: int) -> int =
  (has_key == 0 || has_feedback == 0) ? 0 :
  prior_valid == 0 ? 1 :
  (recipe_match > 0 && shape_match > 0 && check_ok > 0) ? (improves > 0 ? 3 : 2) :
  4;

fn avoided_schedules_delta(prior_schedules: int) -> int =
  prior_schedules > 1 ? prior_schedules - 1 : 0;

fn candidate_loop_action(improves: int, collect_fragments: int, check_ok: int) -> int =
  (improves == 0 && collect_fragments == 0) ? 2 :
  check_ok == 0 ? 0 :
  improves > 0 ? 3 : 1;

fn ret_bytes_for_target(target_id: int) -> int =
  target_id == 1 ? 1 :
  target_id == 2 ? 2 : 4;

fn preserved_kernel_valid(consumed: int, ret_bytes: int, total_len: int, stack_bytes: int) -> int =
  (consumed + ret_bytes == total_len && stack_bytes == 0) ? 1 : 0;

fn leaf_cache_status(has_node: int, has_key: int) -> int =
  has_node == 0 ? 0 :
  has_key == 0 ? 1 : 2;

fn observed_leaf_choice(has_rewrite: int, learned_ok: int) -> int =
  has_rewrite == 0 ? 0 :
  learned_ok > 0 ? 2 : 1;

fn domain_hull_lo(has_r: int, lo: int, r_lo: int) -> int =
  has_r == 0 ? lo : (lo < r_lo ? lo : r_lo);

fn domain_hull_hi(has_r: int, hi: int, r_hi: int) -> int =
  has_r == 0 ? hi : (hi > r_hi ? hi : r_hi);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 1 ? tag_id() :
  op == 2 ? fragment_should_store(a, b, c) :
  op == 3 ? prior_feedback_action(a, b, c, d, e, f, g) :
  op == 4 ? avoided_schedules_delta(a) :
  op == 5 ? candidate_loop_action(a, b, c) :
  op == 6 ? ret_bytes_for_target(a) :
  op == 7 ? preserved_kernel_valid(a, b, c, d) :
  op == 8 ? leaf_cache_status(a, b) :
  op == 9 ? observed_leaf_choice(a, b) :
  op == 10 ? domain_hull_lo(a, b, c) :
  op == 11 ? domain_hull_hi(a, b, c) :
  0;
