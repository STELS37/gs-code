// Pure-GS zero-libc port of src/cli.mjs createAgentSession guards (W82).
// Mirrors lines 13005-13114.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: session_init_ok(has_capture_fn, has_manifest, has_resume, has_store) -> 1 ok, 0 invalid
//   mode=2: resolve_identity(has_req, req_id, has_resumed, resumed_id) -> 0=legacy, 1=merkle, 2=fragment, -1=mismatch, -2=unknown
//   mode=3: retain_capture_session(has_store, resolved_id) -> 1 retain, 0 plain
//   mode=4: pinned_lookup(eq_current, eq_baseline) -> 1 current, 2 baseline, 0 not_retained
//   mode=5: expect_current_ok(eq_current) -> 1 ok, 0 stale
//   mode=6: review_source_mode(has_store_review, has_cached, can_compare_access) -> 0 store_review, 1 cached, 2 compare_access, 3 compare_graph
//   mode=7: refresh_hash_action(eq_current, eq_baseline) -> 0 noop, 1 reuse_baseline, 2 adopt_next

fn session_init_ok(has_capture_fn:int, has_manifest:int, has_resume:int, has_store:int) -> int =
  (has_capture_fn == 0 || has_manifest == 0) ? 0 :
  ((has_resume != 0 && has_store == 0) ? 0 : 1);

fn resolve_identity(has_req:int, req_id:int, has_resumed:int, resumed_id:int) -> int =
  (has_req != 0 && has_resumed != 0 && req_id != resumed_id) ? -1 :
  (has_req != 0 ? ((req_id >= 0 && req_id <= 2) ? req_id : -2) :
  (has_resumed != 0 ? ((resumed_id >= 0 && resumed_id <= 2) ? resumed_id : -2) : 0));

fn retain_capture_session(has_store:int, resolved_id:int) -> int =
  (has_store == 0 || resolved_id != 0) ? 1 : 0;

fn pinned_lookup(eq_current:int, eq_baseline:int) -> int =
  eq_current != 0 ? 1 : (eq_baseline != 0 ? 2 : 0);

fn expect_current_ok(eq_current:int) -> int =
  eq_current != 0 ? 1 : 0;

fn review_source_mode(has_store_review:int, has_cached:int, can_compare_access:int) -> int =
  has_store_review != 0 ? 0 :
  (has_cached != 0 ? 1 :
  (can_compare_access != 0 ? 2 : 3));

fn refresh_hash_action(eq_current:int, eq_baseline:int) -> int =
  eq_current != 0 ? 0 : (eq_baseline != 0 ? 1 : 2);

fn selftest() -> int =
  session_init_ok(0, 1, 0, 1) != 0 ? 1 :
  (session_init_ok(1, 1, 1, 0) != 0 ? 2 :
  (session_init_ok(1, 1, 1, 1) != 1 ? 3 :
  (resolve_identity(0, 0, 0, 0) != 0 ? 4 :
  (resolve_identity(0, 0, 1, 1) != 1 ? 5 :
  (resolve_identity(1, 2, 1, 1) != -1 ? 6 :
  (resolve_identity(1, 3, 0, 0) != -2 ? 7 :
  (retain_capture_session(0, 0) != 1 ? 8 :
  (retain_capture_session(1, 0) != 0 ? 9 :
  (retain_capture_session(1, 1) != 1 ? 10 :
  (pinned_lookup(1, 1) != 1 ? 11 :
  (pinned_lookup(0, 1) != 2 ? 12 :
  (pinned_lookup(0, 0) != 0 ? 13 :
  (review_source_mode(0, 0, 1) != 2 ? 14 :
  (refresh_hash_action(0, 1) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? session_init_ok(a, b, c, d) :
  (mode == 2 ? resolve_identity(a, b, c, d) :
  (mode == 3 ? retain_capture_session(a, b) :
  (mode == 4 ? pinned_lookup(a, b) :
  (mode == 5 ? expect_current_ok(a) :
  (mode == 6 ? review_source_mode(a, b, c) :
  (mode == 7 ? refresh_hash_action(a, b) : -99)))))));
