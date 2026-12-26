// Pure-GS zero-libc port of src/evolution.mjs evaluator verdict & community action guards (W90).
// Mirrors lines 3441-3560. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: behavior_unexpected(is_intended, status_kind) -> 1 unexpected, 0 ok (status: 1=changed, 2=interface-changed)
//   mode=2: behavior_unresolved(status_kind) -> 1 unresolved, 0 ok (status: 3=unknown, 4=unreachable)
//   mode=3: eval_verdict(unexpected_n, task_present, task_status, contract_failed, unresolved_n, contract_unknown) -> 0=positive, 1=negative, 2=inconclusive (task_status: 0=proven, 1=failed, 2=other)
//   mode=4: finding_historical_kind(hist_len, status_kind) -> 0=none, 1=missing_msg, 2=inconclusive_msg (status: 0=missing, 1=inconclusive, 2=other)
//   mode=5: community_action(verdict_kind, has_inactive, task_established) -> 1=verify, 2=reassess, 3=resolve-conflict, 4=investigate-proof, 5=explore-alternative, 0=none
//   mode=6: work_item_automatic(action_code) -> 1 if verify (1), 0 otherwise
//   mode=7: cert_check_ok(status_avail, verified) -> 1 push, 0 skip
//   mode=8: finding_semantic_conflict(verdict_kind) -> 1 emit, 0 skip (verdict: 2=conflict)
//   mode=9: finding_evaluator_div(divergent_len) -> 1 emit, 0 skip

fn behavior_unexpected(is_intended:int, status_kind:int) -> int =
  (is_intended == 0 && (status_kind == 1 || status_kind == 2)) ? 1 : 0;

fn behavior_unresolved(status_kind:int) -> int =
  (status_kind == 3 || status_kind == 4) ? 1 : 0;

fn eval_verdict(unexpected_n:int, task_present:int, task_status:int, contract_failed:int, unresolved_n:int, contract_unknown:int) -> int =
  (unexpected_n > 0 || (task_present != 0 && task_status == 1) || contract_failed != 0) ? 1 :
  ((unresolved_n > 0 || (task_present != 0 && task_status != 0) || contract_unknown != 0) ? 2 : 0);

fn finding_historical_kind(hist_len:int, status_kind:int) -> int =
  hist_len <= 0 ? 0 : (status_kind == 0 ? 1 : (status_kind == 1 ? 2 : 0));

fn community_action(verdict_kind:int, has_inactive:int, task_established:int) -> int =
  verdict_kind == 0 ? (has_inactive != 0 ? 2 : 1) :
  (verdict_kind == 2 ? 3 :
  (verdict_kind == 1 ? 4 :
  (verdict_kind == 3 ? (task_established == 0 ? 5 : 0) : 0)));

fn work_item_automatic(action_code:int) -> int =
  action_code == 1 ? 1 : 0;

fn cert_check_ok(status_avail:int, verified:int) -> int =
  (status_avail != 0 && verified != 0) ? 1 : 0;

fn finding_semantic_conflict(verdict_kind:int) -> int =
  verdict_kind == 2 ? 1 : 0;

fn finding_evaluator_div(divergent_len:int) -> int =
  divergent_len > 0 ? 1 : 0;

fn selftest() -> int =
  behavior_unexpected(0, 1) != 1 ? 1 :
  (behavior_unexpected(1, 1) != 0 ? 2 :
  (behavior_unresolved(3) != 1 ? 3 :
  (behavior_unresolved(0) != 0 ? 4 :
  (eval_verdict(0, 1, 0, 0, 0, 0) != 0 ? 5 :
  (eval_verdict(1, 0, 0, 0, 0, 0) != 1 ? 6 :
  (eval_verdict(0, 1, 2, 0, 0, 0) != 2 ? 7 :
  (finding_historical_kind(2, 0) != 1 ? 8 :
  (finding_historical_kind(2, 1) != 2 ? 9 :
  (community_action(0, 0, 0) != 1 ? 10 :
  (community_action(0, 1, 0) != 2 ? 11 :
  (community_action(2, 0, 0) != 3 ? 12 :
  (community_action(3, 0, 0) != 5 ? 13 :
  (community_action(3, 0, 1) != 0 ? 14 :
  (work_item_automatic(1) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? behavior_unexpected(a, b) :
  (mode == 2 ? behavior_unresolved(a) :
  (mode == 3 ? eval_verdict(a, b, c, d, e, f) :
  (mode == 4 ? finding_historical_kind(a, b) :
  (mode == 5 ? community_action(a, b, c) :
  (mode == 6 ? work_item_automatic(a) :
  (mode == 7 ? cert_check_ok(a, b) :
  (mode == 8 ? finding_semantic_conflict(a) :
  (mode == 9 ? finding_evaluator_div(a) : -99)))))))));
