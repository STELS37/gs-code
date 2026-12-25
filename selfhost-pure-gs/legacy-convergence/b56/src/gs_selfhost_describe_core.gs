// Pure-GS deterministic core for src/selfhost/describe.mjs
// Batch 56 (legacy-convergence/b56)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn selection_field_count() -> int = 10;

fn can_use_fallback(has_bitwise_or_div:int, parse_ok:int) -> int =
  (parse_ok == 0 && has_bitwise_or_div != 0) ? 1 : 0;

fn clamp_selection_limit(limit:int, total:int) -> int =
  (limit < 0 || total < 0) ? (0 - 1) :
  (limit > total ? total : limit);

fn is_complete_describe(returned:int, total:int) -> int =
  (total < 0 || returned < 0) ? 0 :
  (returned == total ? 1 : 0);

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5602 :
  s0 == 1 ? selection_field_count() :
  s0 == 2 ? can_use_fallback(s1, s2) :
  s0 == 3 ? clamp_selection_limit(s1, s2) :
  s0 == 4 ? is_complete_describe(s1, s2) :
  0 - 1;
