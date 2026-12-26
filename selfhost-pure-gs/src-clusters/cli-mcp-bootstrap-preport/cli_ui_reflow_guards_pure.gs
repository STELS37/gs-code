// Pure-GS extraction: src/cli.mjs:16826-16925 (py close latch & UI reflow/composition guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn py_first_err_latch(has_first_err: int, has_new_err: int) -> int =
  (has_first_err == 0 && has_new_err != 0) ? 1 : 0;

fn ui_target_env_ok(has_doc: int, has_win: int, has_match_media: int) -> int =
  (has_doc != 0 && has_win != 0 && has_match_media != 0) ? 1 : 0;

fn reflow_skip(width: int) -> int =
  width == 0 ? 1 : 0;

fn comp_reflow_skip(width: int, running: int, sig_match: int) -> int =
  (width == 0 || running != 0 || sig_match != 0) ? 1 : 0;

fn comp_placement_mode(is_placed: int, has_selection: int) -> int =
  is_placed == 0 ? 0 : (has_selection != 0 ? 2 : 1);

fn grid_pos_1based(pos: int) -> int =
  pos + 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? py_first_err_latch(a, b) :
  op == 1 ? ui_target_env_ok(a, b, c) :
  op == 2 ? reflow_skip(a) :
  op == 3 ? comp_reflow_skip(a, b, c) :
  op == 4 ? comp_placement_mode(a, b) :
  op == 5 ? grid_pos_1based(a) :
  99;
