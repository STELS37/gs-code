fn forward_block_target_guard(addr: int, start: int, bytes_len: int, align: int, loc_conflict: int, owner_conflict: int) -> int =
  (align > 0 && addr >= start && addr < bytes_len && ((addr / align) * align == addr) && loc_conflict == 0 && owner_conflict == 0) ? 1 : 0;

fn decision_obs_guard(idx: int, arity: int, has_obs: int, is_live: int) -> int =
  idx < arity ? 1 : ((has_obs == 1 && is_live == 1) ? 1 : 0);

fn leaf_boundary_guard(loc_eq_pc: int, pc: int, end_addr: int, bytes_len: int) -> int =
  (loc_eq_pc == 1 && end_addr > pc && end_addr <= bytes_len) ? 1 : 0;

fn verify_final_guard(pc: int, bytes_len: int, locs_len: int, order_len: int, pub_len: int, obs_len: int) -> int =
  (pc == bytes_len && locs_len == order_len && pub_len == obs_len) ? 1 : 0;

fn private_key_file_guard(is_file: int, uid_match: int, mode_ok: int, key_len: int) -> int =
  (is_file == 1 && uid_match == 1 && mode_ok == 1 && key_len == 32) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? 27402
  : op == 1 ? forward_block_target_guard(a, b, c, d, e, f)
  : op == 2 ? decision_obs_guard(a, b, c, d)
  : op == 3 ? leaf_boundary_guard(a, b, c, d)
  : op == 4 ? verify_final_guard(a, b, c, d, e, f)
  : op == 5 ? private_key_file_guard(a, b, c, d)
  : -1;
