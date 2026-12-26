fn obs_union_route(a_keyed: int, b_keyed: int, same_ab: int, a_is_cov: int) -> int =
  (a_keyed != 0 || b_keyed != 0) ? 0 : ((same_ab != 0 && a_is_cov != 0) ? 1 : 2);

fn obs_key_cov_to_mask(has_x_mask: int, has_y_mask: int, keys_len: int, limit: int, key_bytes: int) -> int =
  (has_x_mask != 0 || has_y_mask != 0 || keys_len > limit || key_bytes > 8192) ? 1 : 0;

fn obs_repair_entry_route(has_prior: int, has_reads: int, reads_whole: int, is_keyed: int) -> int =
  has_prior == 0 ? (has_reads != 0 ? 1 : 0) : (reads_whole != 0 ? 2 : (is_keyed != 0 ? 3 : 4));

fn obs_repair_length_keep(keep_old: int, new_len_uses: int) -> int =
  new_len_uses != 0 ? 2 : (keep_old != 0 ? 1 : 0);

fn obs_repair_shape_action(points_len: int, next_len_uses: int, same_shape: int, unchanged: int) -> int =
  (points_len == 0 && next_len_uses == 0) ? 0 :
  (same_shape != 0 ? (unchanged != 0 ? 1 : 2) : 3);

fn obs_strip_incidence_needed(has_incidence: int) -> int =
  has_incidence != 0 ? 1 : 0;

fn obs_intersects_route(is_whole: int, is_keyed: int, has_mask: int, has_coords: int) -> int =
  is_whole != 0 ? 1 : (is_keyed != 0 ? (has_mask != 0 ? 2 : 3) : (has_coords != 0 ? 4 : 0));

fn obs_coord_in_range(has_idx: int, coord_val: int, range_end: int) -> int =
  (has_idx != 0 && coord_val < range_end) ? 1 : 0;

fn evo_obs_repair(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? obs_union_route(a, b, c, d) :
  (op == 1 ? obs_key_cov_to_mask(a, b, c, d, e) :
  (op == 2 ? obs_repair_entry_route(a, b, c, d) :
  (op == 3 ? obs_repair_length_keep(a, b) :
  (op == 4 ? obs_repair_shape_action(a, b, c, d) :
  (op == 5 ? obs_strip_incidence_needed(a) :
  (op == 6 ? obs_intersects_route(a, b, c, d) :
  obs_coord_in_range(a, b, c))))))));
