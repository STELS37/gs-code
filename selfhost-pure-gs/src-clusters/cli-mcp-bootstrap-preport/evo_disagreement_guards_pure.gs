// Pure-GS zero-libc port of src/evolution.mjs measurementDisagreements guards (W58).
// Mirrors lines 1684-1701 (direction bucketing & disagreement predicate).
// Direction codes: 1=increase, 2=decrease, other=equal/ignored.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: report_eligible(has_measurement) -> 1 eligible, 0 skip
//   mode=2: direction_bucket(dir_code) -> 1 increase, 2 decrease, 0 ignore
//   mode=3: has_disagreement(inc_count, dec_count) -> 1 disagree, 0 agree
//   mode=4: update_inc(inc_count, dir_code) -> updated inc count or -1
//   mode=5: update_dec(dec_count, dir_code) -> updated dec count or -1
//   mode=6: total_sides(inc_count, dec_count) -> inc + dec or -1

fn report_eligible(has_measurement:int) -> int = has_measurement != 0 ? 1 : 0;

fn direction_bucket(dir_code:int) -> int =
  dir_code == 1 ? 1 : (dir_code == 2 ? 2 : 0);

fn has_disagreement(inc_count:int, dec_count:int) -> int =
  (inc_count > 0 && dec_count > 0) ? 1 : 0;

fn update_inc(inc_count:int, dir_code:int) -> int =
  inc_count < 0 ? -1 : (dir_code == 1 ? (inc_count + 1) : inc_count);

fn update_dec(dec_count:int, dir_code:int) -> int =
  dec_count < 0 ? -1 : (dir_code == 2 ? (dec_count + 1) : dec_count);

fn total_sides(inc_count:int, dec_count:int) -> int =
  (inc_count < 0 || dec_count < 0) ? -1 : (inc_count + dec_count);

fn selftest() -> int =
  report_eligible(0) != 0 ? 1 :
  (report_eligible(1) != 1 ? 2 :
  (direction_bucket(1) != 1 ? 3 :
  (direction_bucket(2) != 2 ? 4 :
  (direction_bucket(0) != 0 ? 5 :
  (direction_bucket(9) != 0 ? 6 :
  (has_disagreement(1, 1) != 1 ? 7 :
  (has_disagreement(2, 0) != 0 ? 8 :
  (has_disagreement(0, 3) != 0 ? 9 :
  (update_inc(2, 1) != 3 ? 10 :
  (update_dec(2, 2) != 3 ? 11 :
  (total_sides(3, 4) != 7 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? report_eligible(a) :
  (mode == 2 ? direction_bucket(a) :
  (mode == 3 ? has_disagreement(a, b) :
  (mode == 4 ? update_inc(a, b) :
  (mode == 5 ? update_dec(a, b) :
  (mode == 6 ? total_sides(a, b) : -99))))));
