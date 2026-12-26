// Pure-GS port of src/evolution.mjs:18946-19045 (W245)
// createNativeFunctionDirectory, decodeProgramObjects & vector-machine guards
fn empty_index_valid(level: int, is_arr: int, ch_len: int) -> int =
  (level == 0 && is_arr != 0 && ch_len == 0) ? 1 : 0;

fn index_depth(count: int) -> int =
  count <= 32 ? 0 : (count <= 1024 ? 1 : (count <= 32768 ? 2 :
  (count <= 1048576 ? 3 : (count <= 33554432 ? 4 : 5))));

fn walk_overlap(start: int, end: int, base: int, length: int) -> int =
  (start >= base + length || end <= base) ? 0 : 1;

fn index_range_valid(safe_s: int, safe_e: int, start: int, end: int, count: int) -> int =
  (safe_s != 0 && safe_e != 0 && start >= 0 && end >= start && end <= count) ? 1 : 0;

fn decode_fn_sem_ok(is_graph: int, has_fn_sem: int) -> int =
  (is_graph == 0 || has_fn_sem == 0) ? 1 : 0;

fn decode_fp_match(match: int) -> int = match != 0 ? 1 : 0;

fn word_binary_opcode(op_id: int) -> int =
  op_id == 0 ? 254 : (op_id == 1 ? 250 : (op_id == 2 ? 64 :
  (op_id == 3 ? 219 : (op_id == 4 ? 235 : (op_id == 5 ? 239 : 0)))));

fn in_range(has_r: int, r_lo: int, r_hi: int, lo: int, hi: int) -> int =
  (has_r != 0 && r_lo >= lo && r_hi <= hi) ? 1 : 0;

fn analyze_entry_ok(res_ints: int, no_req: int, owner_ints: int, p_int: int, body_ok: int) -> int =
  (res_ints != 0 && no_req != 0 && owner_ints != 0 && p_int != 0 && body_ok != 0) ? 1 : 0;

fn rep_allowed(rep_id: int) -> int =
  (rep_id >= 0 && rep_id <= 2) ? 1 : 0;

fn main(mode: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  mode == 0 ? empty_index_valid(a, b, c) :
  mode == 1 ? index_depth(a) :
  mode == 2 ? walk_overlap(a, b, c, d) :
  mode == 3 ? index_range_valid(a, b, c, d, e) :
  mode == 4 ? decode_fn_sem_ok(a, b) :
  mode == 5 ? decode_fp_match(a) :
  mode == 6 ? word_binary_opcode(a) :
  mode == 7 ? in_range(a, b, c, d, e) :
  mode == 8 ? analyze_entry_ok(a, b, c, d, e) :
  mode == 9 ? rep_allowed(a) :
  999;
