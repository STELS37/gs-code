fn is_odd_pass(p:int) -> int
  ensures (result >= 0 && result <= 1)
  = (p == 1 || p == 3 || p == 5 || p == 7) ? 1 : 0;

fn pass_src(p:int) -> int
  ensures (result >= 0)
  = (is_odd_pass(p) == 1) ? 256 : 0;

fn pass_dst(p:int) -> int
  ensures (result >= 0)
  = 256 - pass_src(p);

fn pass_shift(p:int) -> int
  ensures (result >= 0)
  = (p >= 0 && p <= 8) ? (p * 4) : 999999;

fn valid_page(n:int, passes:int) -> int
  ensures (result >= 0 && result <= 1)
  = (n >= 0 && n <= 128 && passes >= 0 && passes <= 8) ? 1 : 0;

fn final_bank(passes:int) -> int
  ensures (result >= 0)
  = (is_odd_pass(passes) == 1) ? 256 : 0;

fn rank4(t:int, v0:int, v1:int, v2:int, v3:int) -> int
  ensures (result >= 0 && result <= 4)
  = ((v0 < t) ? 1 : 0) + ((v1 < t) ? 1 : 0) + ((v2 < t) ? 1 : 0) + ((v3 < t) ? 1 : 0);

fn main(mode:int, p0:int, p1:int, p2:int, p3:int, p4:int, p5:int, p6:int) -> int
  ensures (result >= 0)
  = (mode == 0) ? pass_src(p0)
  : (mode == 1) ? pass_dst(p0)
  : (mode == 2) ? pass_shift(p0)
  : (mode == 3) ? valid_page(p0, p1)
  : (mode == 4) ? final_bank(p0)
  : (mode == 5) ? rank4(p0, p1, p2, p3, p4)
  : (p5 >= 0 && p6 >= 0) ? 99 : 99;
