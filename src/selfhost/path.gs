/// Oriented half-open scanline crossings and winding parity transitions.
fn path_crossing_sign(y0:int,y1:int,y:int)->int
  ensures result >= -1 && result <= 1
  ensures (result == 1) == (y0 <= y && y < y1)
  ensures (result == -1) == (y1 <= y && y < y0)
  = y0 <= y && y < y1 ? 1 : (y1 <= y && y < y0 ? -1 : 0);
/// Return signed crossing direction (+1, -1, or 0) for edge segment.
fn path_reverse_sign(y0:int,y1:int,y:int)->int
  ensures result == 0
  = path_crossing_sign(y0,y1,y)+path_crossing_sign(y1,y0,y);
/// Toggle even-odd inside flag on non-zero edge crossing delta.
fn path_even_crossing(inside:bool,delta:int)->bool
  requires delta >= -1 && delta <= 1
  ensures result == (delta == 0 ? inside : !inside)
  = delta == 0 ? inside : !inside;
