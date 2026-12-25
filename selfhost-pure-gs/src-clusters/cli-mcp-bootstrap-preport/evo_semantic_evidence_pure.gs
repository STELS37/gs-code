// Pure-GS zero-libc port of src/evolution.mjs assessSemanticEvidence (W64).
// Mirrors lines 1633-1640.
// Verdict codes: 0=inconclusive, 1=positive, 2=negative.
// Status codes: 0=missing, 1=positive, 2=negative, 3=inconclusive, 4=conflict.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: evidence_status(current_count, has_pos, has_neg) -> 0..4
//   mode=2: conclusive_count(has_pos, has_neg) -> 0..2
//   mode=3: is_divergent_historical(status, hist_verdict) -> 1 divergent, 0 aligned/ignored
//   mode=4: is_current_receipt(r_eval, target_eval) -> 1 current, 0 historical
//   mode=5: is_conclusive_verdict(verdict) -> 1 conclusive, 0 inconclusive

fn b1(x:int) -> int = x != 0 ? 1 : 0;

fn conclusive_count(has_pos:int, has_neg:int) -> int = b1(has_pos) + b1(has_neg);

fn evidence_status(current_count:int, has_pos:int, has_neg:int) -> int =
  (has_pos != 0 && has_neg != 0) ? 4 :
  (has_pos != 0 ? 1 :
  (has_neg != 0 ? 2 :
  (current_count > 0 ? 3 : 0)));

fn is_divergent_historical(status:int, hist_verdict:int) -> int =
  ((status == 1 || status == 2) && (hist_verdict == 1 || hist_verdict == 2) && hist_verdict != status) ? 1 : 0;

fn is_current_receipt(r_eval:int, target_eval:int) -> int =
  r_eval == target_eval ? 1 : 0;

fn is_conclusive_verdict(verdict:int) -> int =
  (verdict == 1 || verdict == 2) ? 1 : 0;

fn selftest() -> int =
  evidence_status(2, 1, 1) != 4 ? 1 :
  (evidence_status(1, 1, 0) != 1 ? 2 :
  (evidence_status(1, 0, 1) != 2 ? 3 :
  (evidence_status(1, 0, 0) != 3 ? 4 :
  (evidence_status(0, 0, 0) != 0 ? 5 :
  (conclusive_count(1, 1) != 2 ? 6 :
  (is_divergent_historical(1, 2) != 1 ? 7 :
  (is_divergent_historical(1, 1) != 0 ? 8 :
  (is_divergent_historical(1, 0) != 0 ? 9 :
  (is_divergent_historical(3, 2) != 0 ? 10 :
  (is_current_receipt(5, 5) != 1 ? 11 :
  (is_conclusive_verdict(0) != 0 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? evidence_status(a, b, c) :
  (mode == 2 ? conclusive_count(a, b) :
  (mode == 3 ? is_divergent_historical(a, b) :
  (mode == 4 ? is_current_receipt(a, b) :
  (mode == 5 ? is_conclusive_verdict(a) : -99)))));
