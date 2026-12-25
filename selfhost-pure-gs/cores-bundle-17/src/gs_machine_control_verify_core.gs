fn check_reader_bounds(pc: int, n: int, length: int) -> int =
  (pc >= 0) ? ((n >= 0) ? ((pc + n <= length) ? 1 : 0) : 0) : 0;

fn is_valid_rex(rex: int) -> int =
  (rex == 72) ? 1 : (rex == 73) ? 1 : (rex == 76) ? 1 : (rex == 77) ? 1 : 0;

fn check_x86_compare(sub: int, x: int, y: int, z: int, w: int) -> int =
  (sub == 0) ? is_valid_rex(x) :
  (sub == 1) ? (((x == 131) ? 1 : ((x == 129) ? 1 : 0)) == 1 ? ((z == 0) ? ((y == 7) ? 1 : 0) : 0) :
    ((x == 57) ? ((y == 11) ? ((z != 0) ? 1 : 0) : ((z == 0) ? ((w != 0) ? 1 : 0) : 0)) : 0)) :
  (sub == 2) ? ((x == 3) ? ((y != 0) ? 1 : 0) : 0) : (0 - 1);

fn is_rv_funct(f: int) -> int =
  (f == 0) ? 1 : (f == 1) ? 1 : (f == 4) ? 1 : (f == 5) ? 1 : 0;

fn check_rv_funct(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? ((x == 99) ? ((is_rv_funct(y) == 1) ? ((z != 0) ? 1 : 0) : 0) : 0) :
  (sub == 1) ? ((x == 31) ? ((y != 0) ? 1 : ((x == 0) ? ((y == 0) ? 1 : 0) : ((y == 0) ? ((z != 0) ? 1 : 0) : 0))) :
    ((x == 0) ? ((y == 0) ? 1 : 0) : ((y == 0) ? ((z != 0) ? 1 : 0) : 0))) : (0 - 1);

fn check_guard_match(da: int, ea: int, rp: int, hc: int, db: int, eb: int, dc: int, ec: int) -> int =
  (da != ea) ? 0 :
  (rp != 0) ? ((hc == 0) ? ((db == eb) ? 1 : 0) : 0) :
  ((hc != 0) ? ((dc == ec) ? 1 : 0) : 0);

fn check_computed_frame(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? ((x < 0) ? (0 - 1) : ((y != 0) ? (x * 8 + 8) : (x * 8))) :
  (sub == 1) ? 16 :
  (sub == 2) ? ((x + y <= z) ? (x + y) : (0 - 1)) :
  (sub == 3) ? ((x + y <= z) ? 1 : 0) : (0 - 1);

fn base_cond(tc: int, is_lt: int) -> int =
  (tc == 0) ? ((is_lt != 0) ? 140 : 132) :
  (tc == 1) ? ((is_lt != 0) ? 11 : 0) :
  (tc == 2) ? ((is_lt != 0) ? 4 : 0) : (0 - 1);

fn check_target_and_cond(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? base_cond(x, y) :
  (sub == 1) ? ((z != 0) ? ((y != 0) ? (x - 1) : (x + 1)) : x) :
  (sub == 2) ? ((y != 0) ? ((x == 8) ? 1 : 0) : 0) : (0 - 1);

fn check_forward_block_target(sub: int, x: int, y: int, z: int, w: int) -> int =
  (sub == 0) ? ((x >= y) ? ((x < z) ? ((w == 0) ? 1 : 0) : 0) : 0) :
  (sub == 1) ? ((y > x) ? ((y <= z) ? 1 : 0) : 0) : (0 - 1);

fn check_observation_prefix(sub: int, x: int, y: int, z: int, w: int, u: int, v: int) -> int =
  (sub == 0) ? ((x == 0) ? ((y > 0) ? 1 : 0) : 0) :
  (sub == 1) ? ((x == 0) ? 1 : 0) :
  (sub == 2) ? ((x > 1) ? (x - 1) : 0) :
  (sub == 3) ? ((x == y) ? ((z == w) ? ((u == v) ? 1 : 0) : 0) : 0) : (0 - 1);

fn check_path_cost_max(nc: int, yc: int, noc: int) -> int =
  nc + ((yc >= noc) ? yc : noc);

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  (a0 == 0) ? check_reader_bounds(a2, a3, a4) :
  (a0 == 1) ? check_x86_compare(a1, a2, a3, a4, a5) :
  (a0 == 2) ? check_rv_funct(a1, a2, a3, a4) :
  (a0 == 3) ? check_guard_match(a2, a3, a4, a5, a6, a7, a8, a9) :
  (a0 == 4) ? check_computed_frame(a1, a2, a3, a4) :
  (a0 == 5) ? check_target_and_cond(a1, a2, a3, a4) :
  (a0 == 6) ? check_forward_block_target(a1, a2, a3, a4, a5) :
  (a0 == 7) ? check_observation_prefix(a1, a2, a3, a4, a5, a6, a7) :
  (a0 == 8) ? check_path_cost_max(a2, a3, a4) : (0 - 1);
