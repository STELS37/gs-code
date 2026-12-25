fn is_leap(y:int) -> int =
  ((y % 400) == 0) ? 1 : (((y % 100) == 0) ? 0 : (((y % 4) == 0) ? 1 : 0));

fn days_in_month(y:int, m:int) -> int =
  (m < 1) ? 0 :
  ((m > 12) ? 0 :
   ((m == 2) ? ((is_leap(y) == 1) ? 29 : 28) :
    ((m == 4) ? 30 :
     ((m == 6) ? 30 :
      ((m == 9) ? 30 :
       ((m == 11) ? 30 : 31))))));

fn valid_tz_offset_min(off:int) -> int =
  (off >= (0 - 720)) ? ((off <= 840) ? 1 : 0) : 0;

fn to_local_epoch(utc_sec:int, off_min:int) -> int =
  utc_sec + off_min * 60;

fn mix31(h:int, b:int) -> int =
  (h * 131 + b) % 2147483647;

fn merkle_leaf4(b0:int, b1:int, b2:int, b3:int) -> int =
  mix31(mix31(mix31(mix31(mix31(17, 0), b0), b1), b2), b3);

fn merkle_pair(l:int, r:int) -> int =
  mix31(mix31(mix31(17, 1), l % 65536), r % 65536);

fn evolution_accept(old_cost:int, new_cost:int, parity_ok:int) -> int =
  (parity_ok != 0) ? ((new_cost <= old_cost) ? 1 : 0) : 0;

fn migration_allowed(from_v:int, to_v:int) -> int =
  (to_v == (from_v + 1)) ? 1 : 0;

fn main() -> int =
  ((is_leap(2024) == 1) ? 1 : 0) +
  ((is_leap(2026) == 0) ? 1 : 0) +
  ((is_leap(2000) == 1) ? 1 : 0) +
  ((is_leap(1900) == 0) ? 1 : 0) +
  ((days_in_month(2024, 2) == 29) ? 1 : 0) +
  ((days_in_month(2026, 2) == 28) ? 1 : 0) +
  ((days_in_month(2026, 13) == 0) ? 1 : 0) +
  ((valid_tz_offset_min(180) == 1) ? 1 : 0) +
  ((valid_tz_offset_min(0 - 720) == 1) ? 1 : 0) +
  ((valid_tz_offset_min(840) == 1) ? 1 : 0) +
  ((valid_tz_offset_min(900) == 0) ? 1 : 0) +
  ((to_local_epoch(1700000000, 180) == 1700010800) ? 1 : 0) +
  ((merkle_leaf4(97, 108, 112, 104) == merkle_leaf4(97, 108, 112, 104)) ? 1 : 0) +
  ((merkle_leaf4(97, 108, 112, 104) != merkle_leaf4(98, 101, 116, 97)) ? 1 : 0) +
  ((merkle_pair(merkle_leaf4(97, 108, 112, 104), merkle_leaf4(98, 101, 116, 97)) !=
    merkle_pair(merkle_leaf4(98, 101, 116, 97), merkle_leaf4(97, 108, 112, 104))) ? 1 : 0) +
  ((merkle_pair(merkle_leaf4(97, 108, 112, 104), merkle_leaf4(98, 101, 116, 97)) !=
    merkle_pair(merkle_leaf4(97, 108, 112, 104), merkle_leaf4(103, 97, 109, 109))) ? 1 : 0) +
  ((evolution_accept(1000, 900, 1) == 1) ? 1 : 0) +
  ((evolution_accept(1000, 1000, 1) == 1) ? 1 : 0) +
  ((evolution_accept(1000, 1100, 1) == 0) ? 1 : 0) +
  ((evolution_accept(1000, 500, 0) == 0) ? 1 : 0) +
  ((migration_allowed(3, 4) == 1) ? 1 : 0) +
  ((migration_allowed(3, 5) == 0) ? 1 : 0) +
  ((migration_allowed(4, 3) == 0) ? 1 : 0);
