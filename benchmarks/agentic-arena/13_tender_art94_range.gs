import std/policy-eval
import std/math
fn app_main(doc_type:int, days_since:int) -> int =
  std_in_range(doc_type, 1, 3) == 1 && std_within_grace(days_since, 10, 5) == 1
    ? 100140 + std_clamp(doc_type, 1, 3)
    : 90140;
