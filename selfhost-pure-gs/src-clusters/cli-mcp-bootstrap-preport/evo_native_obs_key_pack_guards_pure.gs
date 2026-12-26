fn obs_inc_at_route(has_col: int, has_single: int, has_offsets: int) -> int =
  has_col == 0 ? 0 : (has_single != 0 ? 1 : (has_offsets != 0 ? 2 : 3));

fn obs_pack_keys_route(is_whole: int, has_uses: int) -> int =
  is_whole != 0 ? 1 : (has_uses != 0 ? 2 : 3);

fn obs_key_bit_word(bit: int) -> int =
  bit / 32;

fn obs_key_bit_shift(bit: int) -> int =
  bit % 32;

fn obs_pack_route(is_keyed: int, is_whole: int, has_uses: int) -> int =
  is_keyed != 0 ? 1 : (is_whole != 0 ? 2 : (has_uses != 0 ? 3 : 4));

fn obs_packed_info_exact(is_points: int, is_key_points: int) -> int =
  (is_points != 0 || is_key_points != 0) ? 1 : 0;

fn obs_packed_ranges_route(is_whole: int, has_ranges: int, has_data: int, n: int, step: int) -> int =
  is_whole != 0 ? 0 : (has_ranges != 0 ? 1 : ((has_data == 0 && (n <= 1 || step == 1)) ? 2 : 3));

fn obs_union_compact_needed(merged_len: int, limit: int) -> int =
  merged_len > limit ? 1 : 0;

fn evo_obs_key_pack(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? obs_inc_at_route(a, b, c) :
  (op == 1 ? obs_pack_keys_route(a, b) :
  (op == 2 ? obs_key_bit_word(a) :
  (op == 3 ? obs_key_bit_shift(a) :
  (op == 4 ? obs_pack_route(a, b, c) :
  (op == 5 ? obs_packed_info_exact(a, b) :
  (op == 6 ? obs_packed_ranges_route(a, b, c, d, e) :
  obs_union_compact_needed(a, b))))))));
