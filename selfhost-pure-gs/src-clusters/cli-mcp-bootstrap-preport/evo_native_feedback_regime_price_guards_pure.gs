fn min2(a: int, b: int) -> int = a < b ? a : b;

fn feedback_regime_enabled(feedback_flag: int, retain_history: int, retain_evidence: int, has_budget: int) -> int =
  feedback_flag == 1 ? (retain_history == 1 ? (retain_evidence == 1 ? (has_budget == 1 ? 1 : 0) : 0) : 0) : 0;

fn feedback_seen_ok(seen_size: int) -> int =
  seen_size <= 128 ? 1 : 0;

fn feedback_regime_len_ok(regime_len: int) -> int =
  regime_len <= 2048 ? 1 : 0;

fn memory_charge_ratio_cap(bytes_val: int, budget: int) -> int =
  budget == 0 ? 0 : min2(32, (bytes_val * 8) / budget);

fn choose_whole_family_ok(whole_family: int, has_footprint: int) -> int =
  whole_family == 1 ? (has_footprint == 1 ? 1 : 0) : 0;

fn price_evidence_bytes(retain_evidence: int, missing: int) -> int =
  retain_evidence == 0 ? 0 : (24 * missing + 256 * ((missing + 127) / 128));

fn price_repair_flag(cold: int, repair_only: int, missing_rows: int, dirty_leaves: int) -> int =
  cold == 0 ? (repair_only == 1 ? (missing_rows > 0 ? (dirty_leaves > 0 ? 1 : 0) : 0) : 0) : 0;

fn price_eligible_ok(feedback_flag: int, retain_history: int, terms_len: int, cold: int, row_work: int, repair: int, group_len: int) -> int =
  feedback_flag == 1 ? (retain_history == 1 ? (terms_len > 0 ? ((cold == 1 ? (row_work >= 65536 ? 1 : 0) : 0) == 1 ? 1 : (repair == 1 ? (group_len >= 4096 ? 1 : 0) : 0)) : 0) : 0) : 0;

fn dispatch(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op == 1 ? feedback_regime_enabled(a1, a2, a3, a4) :
  (op == 2 ? feedback_seen_ok(a1) :
  (op == 3 ? feedback_regime_len_ok(a1) :
  (op == 4 ? memory_charge_ratio_cap(a1, a2) :
  (op == 5 ? choose_whole_family_ok(a1, a2) :
  (op == 6 ? price_evidence_bytes(a1, a2) :
  (op == 7 ? price_repair_flag(a1, a2, a3, a4) :
  (op == 8 ? price_eligible_ok(a1, a2, a3, a4, a5, a6, a7) : (0 - 1))))))));

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  op < 1 ? (0 - 1) :
  (op > 8 ? (0 - 1) :
  (a1 < 0 ? (0 - 1) :
  (a2 < 0 ? (0 - 1) :
  (a3 < 0 ? (0 - 1) :
  (a4 < 0 ? (0 - 1) :
  (a5 < 0 ? (0 - 1) :
  (a6 < 0 ? (0 - 1) :
  (a7 < 0 ? (0 - 1) : dispatch(op, a1, a2, a3, a4, a5, a6, a7)))))))));
