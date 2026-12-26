// Pure-GS port of src/native_layout.py grid_required and policy guard
// Core ID: 9304
// ABI: mode (0=selftest, 1=required_width, 2=fits_tracks, 3=core_id, other=11), tracks, minimum, gap, width

fn g_req(tracks:int, minimum:int, gap:int) -> int =
  (tracks < 1 || minimum < 1 || gap < 0) ? -1 :
  (tracks * minimum + (tracks - 1) * gap);

fn g_fits(tracks:int, minimum:int, gap:int, width:int) -> int =
  (tracks < 1 || minimum < 1 || gap < 0 || width < 0) ? -1 :
  (g_req(tracks, minimum, gap) <= width ? 1 : 0);

fn selftest() -> int =
  (g_req(1, 100, 10) != 100 ? 10 :
  (g_req(3, 100, 10) != 320 ? 10 :
  (g_req(0, 100, 10) != -1 ? 10 :
  (g_req(2, 100, -1) != -1 ? 10 :
  (g_fits(3, 100, 10, 320) != 1 ? 10 :
  (g_fits(3, 100, 10, 319) != 0 ? 10 :
  (g_fits(3, 100, 10, -1) != -1 ? 10 : 0)))))));

fn main(mode:int, tracks:int, minimum:int, gap:int, width:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? g_req(tracks, minimum, gap) :
  (mode == 2 ? g_fits(tracks, minimum, gap, width) :
  (mode == 3 ? 9304 : 11)));
