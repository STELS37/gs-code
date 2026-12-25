// Pure-GS deterministic core for integration/native-app/viewport.mjs
// Batch 52 (legacy-convergence/b52)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn default_item_count() -> int = 100000;

fn default_viewport_height() -> int = 480;

fn default_estimate_height() -> int = 220;

fn cold_tree_ok(read_nodes:int, decoded_cells:int) -> int =
  (read_nodes == 0 && decoded_cells >= 0 && decoded_cells <= 2048) ? 1 : 0;

fn remote_window_ok(mounted:int, resident_keys:int) -> int =
  (mounted > 0 && mounted < 25 && resident_keys > 0 && resident_keys < 100) ? 1 : 0;

fn visible_window_count(start_idx:int, end_idx:int) -> int =
  (end_idx >= start_idx && start_idx >= 0) ? (end_idx - start_idx) : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5202 :
  s0 == 1 ? default_item_count() :
  s0 == 2 ? default_viewport_height() :
  s0 == 3 ? default_estimate_height() :
  s0 == 4 ? cold_tree_ok(s1, s2) :
  s0 == 5 ? remote_window_ok(s1, s2) :
  s0 == 6 ? visible_window_count(s1, s2) :
  0 - 1;
