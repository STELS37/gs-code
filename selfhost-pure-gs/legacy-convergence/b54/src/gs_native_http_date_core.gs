// Pure-GS deterministic core for test/fixtures/native-http-date.mjs
// Batch 54 (legacy-convergence/b54)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn invalid_case_count() -> int = 20;
fn retry_case_count() -> int = 25;
fn year_boundary_case_count() -> int = 7;

fn retry_delay_delta_ms(seconds:int, cap_ms:int) -> int =
  (seconds < 0 || cap_ms < 0) ? (0 - 1) :
  let ms = seconds * 1000 in
  ms > cap_ms ? cap_ms : ms;

fn rfc850_year_resolve(yy:int, now_year:int) -> int =
  let century = (now_year / 100) * 100 in
  let cand = century + yy in
  (cand - now_year) > 50 ? (cand - 100) :
  ((now_year - cand) >= 50 ? (cand + 100) : cand);

fn is_valid_http_day(day:int, month:int, year:int) -> int =
  (year < 1900 || month < 1 || month > 12 || day < 1) ? 0 :
  (month == 2 ?
    let leap = ((year - ((year / 4) * 4)) == 0 && ((year - ((year / 100) * 100)) != 0 || (year - ((year / 400) * 400)) == 0)) ? 1 : 0 in
    (day <= (28 + leap) ? 1 : 0) :
  ((month == 4 || month == 6 || month == 9 || month == 11) ?
    (day <= 30 ? 1 : 0) :
    (day <= 31 ? 1 : 0)));

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5403 :
  s0 == 1 ? invalid_case_count() :
  s0 == 2 ? retry_case_count() :
  s0 == 3 ? year_boundary_case_count() :
  s0 == 4 ? retry_delay_delta_ms(s1, s2) :
  s0 == 5 ? rfc850_year_resolve(s1, s2) :
  s0 == 6 ? is_valid_http_day(s1, s2, s3) :
  0 - 1;
