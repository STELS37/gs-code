fn affine_component(p0:int, p1:int, p2:int, p3:int, p4:int) -> int
  ensures (result >= 0 || result < 0)
  = ((p0 * p2) + (p1 * p3)) + (1048576 * p4);

fn affine_det(p0:int, p1:int, p2:int, p3:int) -> int
  ensures (result >= 0 || result < 0)
  = (p0 * p3) - (p1 * p2);

fn circle_x(p0:int, p1:int) -> int
  ensures (result >= 0 || result < 0)
  = (p1 - p0) * (p1 + p0);

fn circle_y(p0:int, p1:int) -> int
  ensures (result >= 0 || result < 0)
  = (p0 * p1) + (p0 * p1);

fn circle_den(p0:int, p1:int) -> int
  ensures (result >= 0)
  = (p1 * p1) + (p0 * p0);

fn circle_radius(p0:int, p1:int) -> int
  ensures (result >= 0)
  = (circle_x(p0, p1) * circle_x(p0, p1)) + (circle_y(p0, p1) * circle_y(p0, p1));

fn main(mode:int, p0:int, p1:int, p2:int, p3:int, p4:int, p5:int, p6:int) -> int
  ensures (result >= 0 || result < 0)
  = (mode == 0) ? affine_component(p0, p1, p2, p3, p4)
  : (mode == 1) ? affine_det(p0, p1, p2, p3)
  : (mode == 2) ? circle_x(p0, p1)
  : (mode == 3) ? circle_y(p0, p1)
  : (mode == 4) ? circle_den(p0, p1)
  : (mode == 5) ? circle_radius(p0, p1)
  : (p5 >= 0 && p6 >= 0) ? 99 : 99;
