// Pure-GS deterministic core for integration/http/frontend.mjs
// Batch 48 (legacy-convergence/b48)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn origin_allowed(req_origin_id:int, base_origin_id:int, redirect_flag:int) -> int =
  (req_origin_id == base_origin_id && redirect_flag == 0) ? 1 : 0;

fn timeout_within_budget(elapsed_ms:int) -> int =
  (elapsed_ms >= 0 && elapsed_ms <= 5000) ? 1 : 0;

fn observe_outcome_code(is_throw:int, is_typed:int, is_undefined:int) -> int =
  is_throw != 0 ? 3 :
  (is_typed != 0 && is_undefined != 0) ? 1 :
  is_typed != 0 ? 2 :
  0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 4803 :
  s0 == 1 ? origin_allowed(s1, s2, s3) :
  s0 == 2 ? timeout_within_budget(s1) :
  s0 == 3 ? observe_outcome_code(s1, s2, s3) :
  0 - 1;
