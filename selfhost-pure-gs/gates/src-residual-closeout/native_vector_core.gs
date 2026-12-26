// Pure-GS port of src/native_vector.py and src/native-vector.mjs core logic
// Core ID: 9301
// ABI: mode (0=selftest, 1=clamp, 2=visibility, 3=core_id, other=11), a, b, c, d, e

fn v_clamp(v:int, limit:int) -> int =
  limit < 0 ? -1 : (v < 0 ? 0 : (v > limit ? limit : v));

fn v_vis(kind:int, x1:int, y1:int, x2:int, y2:int) -> int =
  kind == 0 ? ((x1 != x2 && y1 != y2) ? 1 : 0) :
  (kind == 1 ? ((x1 != x2 || y1 != y2) ? 1 : 0) :
  (kind == 2 ? ((x1 != x2 || y1 != y2) ? 1 : 0) : -1));

fn selftest() -> int =
  (v_clamp(-5, 100) != 0 ? 10 :
  (v_clamp(50, 100) != 50 ? 10 :
  (v_clamp(150, 100) != 100 ? 10 :
  (v_clamp(10, -1) != -1 ? 10 :
  (v_vis(0, 1, 2, 1, 5) != 0 ? 10 :
  (v_vis(0, 1, 2, 3, 5) != 1 ? 10 :
  (v_vis(1, 1, 2, 1, 5) != 1 ? 10 :
  (v_vis(1, 1, 2, 1, 2) != 0 ? 10 :
  (v_vis(9, 1, 2, 3, 4) != -1 ? 10 : 0)))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? v_clamp(a, b) :
  (mode == 2 ? v_vis(a, b, c, d, e) :
  (mode == 3 ? 9301 : 11)));
