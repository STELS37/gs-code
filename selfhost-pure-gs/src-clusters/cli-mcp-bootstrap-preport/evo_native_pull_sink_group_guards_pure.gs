fn pull_fold_plan_ok(has_plan: int, scalar_body: int, is_affine: int, scalar_offset: int, unit_mult: int, scalar_mult: int) -> int =
  (has_plan == 1 && scalar_body == 1 &&
   (is_affine == 0 || (scalar_offset == 1 && (unit_mult == 1 || scalar_mult == 1)))) ? 1 : 0;

fn pull_fold_args_ok(is_persistent: int, is_bigint_seed: int, has_node_capture: int) -> int =
  (is_persistent == 1 && is_bigint_seed == 1 && has_node_capture == 1) ? 1 : 0;

fn pull_sink_cache_eligible(owners: int, compound: int, allowance: int) -> int =
  ((owners > 1 || compound != 0) && allowance > 0) ? 1 : 0;

fn pull_sink_entry_bytes(val_bytes: int) -> int =
  128 + val_bytes;

fn pull_epoch_eligible(inc: int, obs_blocks: int, obs_scalar_plans: int, obs_pull: int) -> int =
  (inc != 0 && obs_blocks != 0 && obs_scalar_plans != 0 && obs_pull != 0) ? 1 : 0;

fn pull_row_candidate(has_res: int, res_ok: int, reqs_len: int, is_cand: int) -> int =
  (has_res == 0 && res_ok == 1 && reqs_len == 0 && is_cand == 1) ? 1 : 0;

fn pull_est_add(estimated: int, used_size: int) -> int =
  (estimated >= 1 ? estimated : 1) * used_size;

fn pull_group_sink_eligible(is_req: int, is_affine: int, input_len: int) -> int =
  (is_req == 1 && is_affine == 1 && input_len > 0) ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 32901 :
  op == 1 ? pull_fold_plan_ok(a, b, c, d, e, f) :
  op == 2 ? pull_fold_args_ok(a, b, c) :
  op == 3 ? pull_sink_cache_eligible(a, b, c) :
  op == 4 ? pull_sink_entry_bytes(a) :
  op == 5 ? pull_epoch_eligible(a, b, c, d) :
  op == 6 ? pull_row_candidate(a, b, c, d) :
  op == 7 ? pull_est_add(a, b) :
  op == 8 ? pull_group_sink_eligible(a, b, c) :
  (0 - 1);

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e, f, g);
