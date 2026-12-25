fn p_atom(p0:int, p1:int, p2:int) -> int
  ensures (result >= 0)
  = (p0 == 7) ? 10
  : (p0 >= 1 && p0 <= 4) ? p0
  : (p0 == 5 && p1 == 1) ? 5
  : (p0 == 6) ? 6
  : (p1 == 1 && p2 >= 1 && p2 <= 3) ? (p2 + 6)
  : 0;

fn p_follow(p0:int, p1:int) -> int
  ensures (result >= 0 && result <= 1)
  = (p1 >= p0) ? 1 : 0;

fn p_group(i:int) -> int
  ensures (result >= 0)
  = (i == 0) ? 0 : (i == 1) ? 41 : (i == 2) ? 1 : (i == 3) ? 2 : 99;

fn p_iter(i:int) -> int
  ensures (result >= 0)
  = (i == 0) ? 1 : (i == 1) ? 2 : (i == 2) ? 1 : (i == 3) ? 1 : (i == 4) ? 0 : (i == 5) ? 1 : (i == 6) ? 1 : 99;

fn p_prim(i:int) -> int
  ensures (result >= 0)
  = (i >= 0 && i <= 4) ? 0 : 99;

fn p_direct(i:int) -> int
  ensures (result >= 0)
  = (i == 0) ? 2 : (i == 1) ? 1 : (i >= 2 && i <= 4) ? 0 : 99;

fn p_arg(p0:int, p1:int) -> int
  ensures (result >= 0)
  = (p0 == 0) ? ((p1 == 1) ? 0 : 1)
  : (p0 == 1 && p1 == 2) ? 2
  : 0;

fn p_cont(p0:int, p1:int) -> int
  ensures (result >= 0 && result <= 1)
  = (p0 == 0 && p1 == 1) ? 1 : 0;

fn main(mode:int, p0:int, p1:int, p2:int, p3:int, p4:int, p5:int, p6:int) -> int
  ensures (result >= 0)
  = (mode == 0) ? p_atom(p0, p1, p2)
  : (mode == 1) ? p_follow(p0, p1)
  : (mode == 2) ? p_group(p0)
  : (mode == 3) ? p_iter(p0)
  : (mode == 4) ? p_prim(p0)
  : (mode == 5) ? p_direct(p0)
  : (mode == 6) ? p_arg(p0, p1)
  : (mode == 7) ? p_cont(p0, p1)
  : (p3 >= 0 && p4 >= 0 && p5 >= 0 && p6 >= 0) ? 99 : 99;
