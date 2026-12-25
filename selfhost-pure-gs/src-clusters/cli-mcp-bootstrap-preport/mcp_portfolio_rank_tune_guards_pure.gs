// Pure-GS zero-libc port of src/mcp-stdio.mjs batch portfolio rank/report/tune guards (W84).
// Mirrors lines 2384-2498. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: local_expired(now_ms, recorded_ms) -> 1 expired (age<0 or >=86400000), 0 fresh
//   mode=2: obs_validated_ok(has_trial, base_ns_pos, is_selected, is_validated, val_accepted, val_base_pos) -> 1 ok, 0 skip
//   mode=3: report_selection_kind(has_selected, has_evidence, is_baseline, is_reference) -> 0=unavailable, 1=validated, 2=baseline, 3=reference, 4=fallback
//   mode=4: tune_batch_pair_ok(batch_len, val_len, key_eq, content_eq) -> 1 ok, 0 invalid
//   mode=5: tune_route_action(fresh, allowed, has_saved, expired) -> 0=reuse, 1=pending
//   mode=6: tune_trial_result(exec_ok, exact_ok) -> 0=ok, 1=exec_deferred, 2=raw_f32_mismatch

fn local_expired(now_ms:int, recorded_ms:int) -> int =
  (now_ms < recorded_ms || now_ms - recorded_ms >= 86400000) ? 1 : 0;

fn obs_validated_ok(has_trial:int, base_ns_pos:int, is_selected:int, is_validated:int, val_accepted:int, val_base_pos:int) -> int =
  (has_trial != 0 && base_ns_pos != 0 && is_selected != 0 && is_validated != 0 && val_accepted != 0 && val_base_pos != 0) ? 1 : 0;

fn report_selection_kind(has_selected:int, has_evidence:int, is_baseline:int, is_reference:int) -> int =
  has_selected == 0 ? 0 :
  (has_evidence != 0 ? 1 :
  (is_baseline != 0 ? 2 :
  (is_reference != 0 ? 3 : 4)));

fn tune_batch_pair_ok(batch_len:int, val_len:int, key_eq:int, content_eq:int) -> int =
  (batch_len > 0 && batch_len == val_len && key_eq != 0 && content_eq == 0) ? 1 : 0;

fn tune_route_action(fresh:int, allowed:int, has_saved:int, expired:int) -> int =
  (fresh == 0 && allowed != 0 && has_saved != 0 && expired == 0) ? 0 : 1;

fn tune_trial_result(exec_ok:int, exact_ok:int) -> int =
  exec_ok == 0 ? 1 : (exact_ok != 0 ? 0 : 2);

fn selftest() -> int =
  local_expired(1000, 1000) != 0 ? 1 :
  (local_expired(999, 1000) != 1 ? 2 :
  (local_expired(86401000, 1000) != 1 ? 3 :
  (obs_validated_ok(1, 1, 1, 1, 1, 1) != 1 ? 4 :
  (obs_validated_ok(1, 1, 1, 0, 1, 1) != 0 ? 5 :
  (report_selection_kind(0, 1, 1, 1) != 0 ? 6 :
  (report_selection_kind(1, 1, 0, 0) != 1 ? 7 :
  (report_selection_kind(1, 0, 1, 0) != 2 ? 8 :
  (report_selection_kind(1, 0, 0, 1) != 3 ? 9 :
  (report_selection_kind(1, 0, 0, 0) != 4 ? 10 :
  (tune_batch_pair_ok(4, 4, 1, 0) != 1 ? 11 :
  (tune_batch_pair_ok(4, 4, 1, 1) != 0 ? 12 :
  (tune_route_action(0, 1, 1, 0) != 0 ? 13 :
  (tune_route_action(1, 1, 1, 0) != 1 ? 14 :
  (tune_trial_result(1, 0) != 2 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? local_expired(a, b) :
  (mode == 2 ? obs_validated_ok(a, b, c, d, e, f) :
  (mode == 3 ? report_selection_kind(a, b, c, d) :
  (mode == 4 ? tune_batch_pair_ok(a, b, c, d) :
  (mode == 5 ? tune_route_action(a, b, c, d) :
  (mode == 6 ? tune_trial_result(a, b) : -99))))));
