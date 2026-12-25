// Pure-GS deterministic core for integration/http/verify.mjs
// Batch 53 (legacy-convergence/b53)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn oracle_scenario_count() -> int = 2;

fn oracle_expected_balance() -> int = 70;

fn is_ts_source_eligible(ends_with_ts:int, ends_with_dts:int) -> int =
  (ends_with_ts != 0 && ends_with_dts == 0) ? 1 : 0;

fn is_dir_skipped(is_node_modules:int, is_dot_prefixed:int) -> int =
  (is_node_modules != 0 || is_dot_prefixed != 0) ? 1 : 0;

fn oracle_parity_ok(api_balance:int, display_balance:int) -> int =
  (api_balance == 70 && display_balance == 70) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5301 :
  s0 == 1 ? oracle_scenario_count() :
  s0 == 2 ? oracle_expected_balance() :
  s0 == 3 ? is_ts_source_eligible(s1, s2) :
  s0 == 4 ? is_dir_skipped(s1, s2) :
  s0 == 5 ? oracle_parity_ok(s1, s2) :
  0 - 1;
