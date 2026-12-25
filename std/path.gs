// Canonical GS Standard Library: std/path (ABI v1)
// Scalar contract facade matching src/selfhost/path.gs (no duplicated engine).
import std/math

fn std_path_crossing_sign(y0:int, y1:int, y:int) -> int =
  (y0 <= y && y1 > y) ? 1 : ((y1 <= y && y0 > y) ? -1 : 0);

fn std_path_even_crossing(inside:int, delta:int) -> int =
  delta != 0 ? (1 - inside) : inside;
