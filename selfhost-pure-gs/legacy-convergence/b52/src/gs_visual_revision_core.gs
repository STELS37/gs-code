// Pure-GS deterministic core for integration/native-app/visual-revision.mjs
// Batch 52 (legacy-convergence/b52)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn expected_collisions() -> int = 1;

fn expected_generated() -> int = 4;

fn expected_trials() -> int = 6;

fn expected_cases() -> int = 3;

fn revision_search_ok(collisions:int, generated:int, trials:int) -> int =
  (collisions == 1 && generated == 4 && trials == 6) ? 1 : 0;

fn is_improvement(before_findings:int, after_findings:int) -> int =
  (before_findings > 0 && after_findings < before_findings) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5203 :
  s0 == 1 ? expected_collisions() :
  s0 == 2 ? expected_generated() :
  s0 == 3 ? expected_trials() :
  s0 == 4 ? expected_cases() :
  s0 == 5 ? revision_search_ok(s1, s2, s3) :
  s0 == 6 ? is_improvement(s1, s2) :
  0 - 1;
