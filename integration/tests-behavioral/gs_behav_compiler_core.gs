fn max_i64() -> int = 9223372036854775807;
fn min_i64() -> int = 0 - 9223372036854775807 - 1;

fn is_open(c:int) -> int =
  (c == 40) ? 1 : ((c == 91) ? 2 : ((c == 123) ? 3 : 0));

fn is_close(c:int) -> int =
  (c == 41) ? 1 : ((c == 93) ? 2 : ((c == 125) ? 3 : 0));

fn delim_step(st:int, c:int) -> int =
  (st < 0) ? (0 - 1) :
  ((is_open(c) > 0) ? (st * 4 + is_open(c)) :
   ((is_close(c) > 0) ?
     ((st == 0) ? (0 - 1) : (((st % 4) == is_close(c)) ? (st / 4) : (0 - 1))) :
    st));

fn bal_case1() -> int =
  let s = delim_step(delim_step(delim_step(delim_step(delim_step(delim_step(0, 40), 91), 93), 41), 123), 125) in
  (s == 0) ? 1 : 0;

fn bal_case2() -> int =
  let s = delim_step(delim_step(delim_step(delim_step(0, 40), 91), 41), 93) in
  (s == 0) ? 0 : 1;

fn bal_case3() -> int =
  let s = delim_step(delim_step(delim_step(delim_step(delim_step(0, 123), 123), 123), 125), 125) in
  (s == 0) ? 0 : 1;

fn bal_case4() -> int = (delim_step(0, 0) == 0) ? 1 : 0;

fn kahn_3_has_cycle(e01:int, e02:int, e10:int, e12:int, e20:int, e21:int) -> int =
  ((e01 + e02 + e10 + e12 + e20 + e21) == 0) ? 0 :
  ((e10 + e20 == 0) ? ((e21 == 0) ? 0 : ((e12 == 0) ? 0 : 1)) :
   ((e01 + e21 == 0) ? ((e20 == 0) ? 0 : ((e02 == 0) ? 0 : 1)) :
    ((e02 + e12 == 0) ? ((e10 == 0) ? 0 : ((e01 == 0) ? 0 : 1)) : 1)));

fn safe_rel_path4(c0:int, has_dotdot:int) -> int =
  (c0 == 0) ? 0 : ((c0 == 47) ? 0 : ((has_dotdot != 0) ? 0 : 1));

fn utf8_2_valid(b0:int, b1:int) -> int =
  (b0 >= 194) ? ((b0 <= 223) ? ((b1 >= 128) ? ((b1 <= 191) ? 1 : 0) : 0) : 0) : 0;

fn utf8_1_valid(b0:int) -> int =
  (b0 >= 0) ? ((b0 < 128) ? 1 : 0) : 0;

fn checked_add_ok(a:int, b:int) -> int =
  (b > 0) ? ((a > (max_i64() - b)) ? 0 : 1) :
  ((b < 0) ? ((a < (min_i64() - b)) ? 0 : 1) : 1);

fn intervals_overlap(a0:int, a1:int, b0:int, b1:int) -> int =
  (a0 <= b1) ? ((b0 <= a1) ? 1 : 0) : 0;

fn semver_cmp(a0:int, a1:int, a2:int, b0:int, b1:int, b2:int) -> int =
  (a0 != b0) ? ((a0 < b0) ? (0 - 1) : 1) :
  ((a1 != b1) ? ((a1 < b1) ? (0 - 1) : 1) :
   ((a2 != b2) ? ((a2 < b2) ? (0 - 1) : 1) : 0));

fn main() -> int =
  bal_case1() +
  bal_case2() +
  bal_case3() +
  bal_case4() +
  ((kahn_3_has_cycle(1, 0, 0, 1, 0, 0) == 0) ? 1 : 0) +
  ((kahn_3_has_cycle(1, 0, 0, 1, 1, 0) == 1) ? 1 : 0) +
  ((safe_rel_path4(115, 0) == 1) ? 1 : 0) +
  ((safe_rel_path4(47, 0) == 0) ? 1 : 0) +
  ((safe_rel_path4(115, 1) == 0) ? 1 : 0) +
  ((safe_rel_path4(46, 1) == 0) ? 1 : 0) +
  ((utf8_1_valid(104) == 1) ? 1 : 0) +
  ((utf8_2_valid(208, 159) * utf8_2_valid(209, 128) == 1) ? 1 : 0) +
  ((utf8_2_valid(192, 175) == 0) ? 1 : 0) +
  ((utf8_1_valid(255) == 0) ? 1 : 0) +
  ((checked_add_ok(100, 200) == 1) ? 1 : 0) +
  ((checked_add_ok(max_i64(), 1) == 0) ? 1 : 0) +
  ((checked_add_ok(min_i64(), 0 - 1) == 0) ? 1 : 0) +
  ((intervals_overlap(1, 5, 4, 9) == 1) ? 1 : 0) +
  ((intervals_overlap(1, 3, 4, 6) == 0) ? 1 : 0) +
  ((semver_cmp(1, 2, 3, 1, 2, 4) == (0 - 1)) ? 1 : 0) +
  ((semver_cmp(2, 0, 0, 1, 9, 9) == 1) ? 1 : 0) +
  ((semver_cmp(1, 2, 3, 1, 2, 3) == 0) ? 1 : 0) +
  1;
