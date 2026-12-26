fn advance_patch_kind(named: int, is_record: int, state_exists: int, has_val_delta: int, keys_len: int) -> int =
  ((named != 0 && is_record == 0) || state_exists == 0) ? 0 :
  ((is_record != 0 && has_val_delta != 0) ? (keys_len == 1 ? 1 : 0) : 2);

fn advance_delta_counters(has_delta: int, edits_len: int, prev_changed: int, shifted: int, delta_rem: int, delta_ins: int) -> int =
  (has_delta != 0 && edits_len == 0)
    ? prev_changed
    : ((prev_changed + 1) * 100000 + shifted + delta_rem + delta_ins);

fn advance_storage_delta(has_storage: int, patched: int, copied: int, alloc: int) -> int =
  has_storage != 0 ? (patched + copied + alloc) : 0;

fn first_epoch_idx(initialize: int, deltas_len: int) -> int =
  (initialize != 0 || deltas_len == 0) ? 0 : 1;

fn epoch_span(first_epoch: int, deltas_len: int) -> int =
  deltas_len >= first_epoch ? (deltas_len - first_epoch + 1) : 0;

fn joint_moment_cand(incremental: int, joint_moments: int, has_budget: int, res_ok: int, params_ok: int, is_cand: int, has_persist: int) -> int =
  (incremental != 0 && joint_moments != 0 && has_budget != 0 && res_ok != 0 && params_ok != 0 && is_cand != 0 && has_persist != 0) ? 1 : 0;

fn joint_moment_proj(has_values: int, has_partial: int, cand_count: int, prev_joint: int) -> int =
  has_values != 0 ? (prev_joint + cand_count) :
  (has_partial != 0 ? (prev_joint + 1) : prev_joint);

fn resident_streams_active(incremental: int, resident_streams: int, has_budget: int) -> int =
  (incremental != 0 && resident_streams != 0 && has_budget != 0) ? 1 : 0;

fn entry_eval_route(in_projected: int, has_plan: int) -> int =
  in_projected != 0 ? 1 : (has_plan != 0 ? 2 : 3);

fn evo_delta_epoch_joint(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? advance_patch_kind(a, b, c, d, e) :
  (op == 1 ? advance_delta_counters(a, b, c, d, e, f) :
  (op == 2 ? advance_storage_delta(a, b, c, d) :
  (op == 3 ? first_epoch_idx(a, b) :
  (op == 4 ? epoch_span(a, b) :
  (op == 5 ? joint_moment_cand(a, b, c, d, e, f, g) :
  (op == 6 ? joint_moment_proj(a, b, c, d) :
  (op == 7 ? resident_streams_active(a, b, c) :
  entry_eval_route(a, b)))))))));
