// Pillar 5 Zero-MD UI Layout Geometry Gate
// Enforces:
//   - min_tap_target >= 44 on both widgets (w >= 44 && h >= 44)
//   - no_overlap between axis-aligned rectangles (x1, y1, w1, h1) and (x2, y2, w2, h2)
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   x1, y1, w1, h1, x2, y2, w2, h2
// Return codes:
//   0 = PASS
//   1 = VIOLATION ui:min_tap_target(<44)
//   2 = VIOLATION ui:no_overlap
//   3 = VIOLATION ui:invalid_dim

fn ui_min_tap() -> int = 44;

fn ui_rects_overlap(x1:int, y1:int, w1:int, h1:int, x2:int, y2:int, w2:int, h2:int) -> int
  = (x1 + w1 <= x2 || x2 + w2 <= x1 || y1 + h1 <= y2 || y2 + h2 <= y1) ? 0 : 1;

fn ui_layout_eval(x1:int, y1:int, w1:int, h1:int, x2:int, y2:int, w2:int, h2:int) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 3
  = (w1 <= 0 || h1 <= 0 || w2 <= 0 || h2 <= 0) ? 3 :
    ((w1 < ui_min_tap() || h1 < ui_min_tap() || w2 < ui_min_tap() || h2 < ui_min_tap()) ? 1 :
    ((ui_rects_overlap(x1, y1, w1, h1, x2, y2, w2, h2) != 0) ? 2 : 0));
