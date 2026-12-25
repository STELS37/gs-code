// Pure-GS native app session windowing, demand validation & update-gating core
// Extracted from gs-code/src/native-app-session.mjs (13,312 B, 211 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, s1..s7) -> 1 signed i64 scalar
//
// Ops:
//   0: as_window_size(viewport, estimate, gap)
//   1: as_sparse_enabled(presentation_demand, has_demand_fn)
//   2: as_clamp_start(start, count, size)
//   3: as_window_end(start, size, count)
//   4: as_range_reply_ok(rev_match, hash_match, contract_match, ranges_len, binding_match)
//   5: as_seq_idx_in_bounds(at, length)
//   6: as_revision_changed(rev_match, hash_match)
//   7: as_window_reclamp_needed(start, length, size)
//   8: as_change_emitted(removed, added, placements, retired, count_changed, start_changed)
//   9: as_renderer_update_keep(is_items, is_viewport, node_exists)
//  10: as_apply_response_ok(base_rev_eq, base_hash_eq, rev_inc_ok, snap_rev_eq, snap_hash_eq)
//  11: as_invoke_admit(mode_valid, action_exists, action_visible)

fn as_db(n: int, d: int, q: int, p: int) -> int =
  (n >= d * (q + p)) ? (q + p) : q;

fn as_floor_div16(n: int, d: int) -> int =
  as_db(n, d, as_db(n, d, as_db(n, d, as_db(n, d,
  as_db(n, d, as_db(n, d, as_db(n, d, as_db(n, d,
  as_db(n, d, as_db(n, d, as_db(n, d, as_db(n, d,
  as_db(n, d, as_db(n, d, as_db(n, d, as_db(n, d, 0,
  32768), 16384), 8192), 4096),
  2048), 1024), 512), 256),
  128), 64), 32), 16),
  8), 4), 2), 1);

fn as_window_size(viewport: int, estimate: int, gap: int) -> int =
  (viewport <= 0 || estimate + gap <= 0) ? 1 :
  (1 + as_floor_div16(viewport - 1, estimate + gap));

fn as_sparse_enabled(pres_demand: int, has_demand_fn: int) -> int =
  (pres_demand == 1 && has_demand_fn == 1) ? 1 : 0;

fn as_clamp_start(start: int, count: int, size: int) -> int =
  (count <= size) ? 0 : ((start < count - size) ? start : count - size);

fn as_window_end(start: int, size: int, count: int) -> int =
  (start + size < count) ? (start + size) : count;

fn as_range_reply_ok(rev_m: int, hash_m: int, contract_m: int, ranges_len: int, bind_m: int) -> int =
  (rev_m == 1 && hash_m == 1 && contract_m == 1 && ranges_len == 1 && bind_m == 1) ? 1 : 0;

fn as_seq_idx_in_bounds(at: int, length: int) -> int =
  (at >= 0 && at < length) ? 1 : 0;

fn as_revision_changed(rev_m: int, hash_m: int) -> int =
  (rev_m == 0 || hash_m == 0) ? 1 : 0;

fn as_window_reclamp_needed(start: int, length: int, size: int) -> int =
  (as_clamp_start(start, length, size) == start) ? 0 : 1;

fn as_change_emitted(removed: int, added: int, placements: int, retired: int, cnt_chg: int, start_chg: int) -> int =
  (removed > 0 || added > 0 || placements > 0 || retired > 0 || cnt_chg == 1 || start_chg == 1) ? 1 : 0;

fn as_renderer_update_keep(is_items: int, is_viewport: int, node_exists: int) -> int =
  ((is_items == 1 && is_viewport == 1) ? 0 : ((is_items == 1 || node_exists == 1) ? 1 : 0));

fn as_apply_response_ok(base_rev_eq: int, base_hash_eq: int, rev_inc_ok: int, snap_rev_eq: int, snap_hash_eq: int) -> int =
  (base_rev_eq == 1 && base_hash_eq == 1 && rev_inc_ok == 1 && snap_rev_eq == 1 && snap_hash_eq == 1) ? 1 : 0;

fn as_invoke_admit(mode_valid: int, action_exists: int, action_visible: int) -> int =
  (mode_valid == 1 && action_exists == 1 && action_visible == 1) ? 1 : 0;

fn main(op: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (op == 0) ? as_window_size(s1, s2, s3) :
  ((op == 1) ? as_sparse_enabled(s1, s2) :
  ((op == 2) ? as_clamp_start(s1, s2, s3) :
  ((op == 3) ? as_window_end(s1, s2, s3) :
  ((op == 4) ? as_range_reply_ok(s1, s2, s3, s4, s5) :
  ((op == 5) ? as_seq_idx_in_bounds(s1, s2) :
  ((op == 6) ? as_revision_changed(s1, s2) :
  ((op == 7) ? as_window_reclamp_needed(s1, s2, s3) :
  ((op == 8) ? as_change_emitted(s1, s2, s3, s4, s5, s6) :
  ((op == 9) ? as_renderer_update_keep(s1, s2, s3) :
  ((op == 10) ? as_apply_response_ok(s1, s2, s3, s4, s5) :
  ((op == 11) ? as_invoke_admit(s1, s2, s3) : -1)))))))))));
