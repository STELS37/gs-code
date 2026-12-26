fn nominee_known(support: int) -> int =
  support >= 2 ? 1 : 0;

fn nominee_positive(support: int, upper_bps: int, min_gain_bps: int) -> int =
  (support >= 2 && upper_bps <= (10000 - min_gain_bps)) ? 1 : 0;

fn nominee_narrow_ok(has_pos: int, distinct_known_shapes: int) -> int =
  (has_pos != 0 || distinct_known_shapes >= 2) ? 1 : 0;

fn guide_chosen_valid(chosen_len: int, nominees_len: int) -> int =
  (chosen_len > 0 && chosen_len < nominees_len) ? 1 : 0;

fn timing_context_eligible(is_sysv: int, opt: int, all_auto: int, is_latency: int, has_env: int) -> int =
  (is_sysv == 1 && opt == 1 && all_auto == 1 && is_latency == 1 && has_env == 1) ? 1 : 0;

fn receipt_match_ok(parsed_ok: int, all_ctx_eq: int) -> int =
  (parsed_ok == 1 && all_ctx_eq == 1) ? 1 : 0;

fn evidence_verify_ok(hash_eq: int, bytes_eq: int, stack_eq: int, ins_eq: int, unused_obs: int) -> int =
  (hash_eq == 1 && bytes_eq == 1 && stack_eq == 1 && ins_eq == 1 && unused_obs == 0) ? 1 : 0;

fn storage_is_private_stack(stack_bytes: int) -> int =
  stack_bytes > 0 ? 1 : 0;

fn dispatch_core(op: int, a: int, b: int, c: int, d: int, e: int) -> int =
  op == 0 ? 31202 :
  op == 1 ? nominee_known(a) :
  op == 2 ? nominee_positive(a, b, c) :
  op == 3 ? nominee_narrow_ok(a, b) :
  op == 4 ? guide_chosen_valid(a, b) :
  op == 5 ? timing_context_eligible(a, b, c, d, e) :
  op == 6 ? receipt_match_ok(a, b) :
  op == 7 ? evidence_verify_ok(a, b, c, d, e) :
  op == 8 ? storage_is_private_stack(a) :
  0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0 || op > 8) ? (0 - 1) :
  dispatch_core(op, a, b, c, d, e);
