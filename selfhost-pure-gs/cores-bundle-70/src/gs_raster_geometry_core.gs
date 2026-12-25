fn workspace_const(sel:int) -> int =
  (sel == 0) ? 18434 :
  (sel == 1) ? 5121 :
  (sel == 2) ? 4096 :
  (sel == 3) ? 0 :
  (sel == 4) ? 10242 :
  (sel == 5) ? 8388608 :
  (sel == 6) ? 8388607 :
  (sel == 7) ? 512 :
  (sel == 8) ? 64512 :
  (sel == 9) ? 65536 : (0 - 1);

fn is_valid_coord(is_neg:int, mag:int) -> int =
  ((is_neg == 0 && mag <= 8388607) || (is_neg == 1 && mag <= 8388608)) ? 1 : 0;

fn encode_coord(is_neg:int, mag:int) -> int =
  (is_valid_coord(is_neg, mag) == 0) ? (0 - 1) :
  (is_neg == 0) ? (8388608 + mag) : (8388608 - mag);

fn validate_contour_points(has_pts:int, pts_len:int, mod2_zero:int) -> int =
  (has_pts == 1 && pts_len >= 4 && mod2_zero == 1) ? 1 : 0;

fn can_pack_edge(count:int) -> int =
  (count >= 0 && count < 512) ? 1 : 0;

fn compute_edge_slot_offset(count:int) -> int =
  (count >= 0 && count < 512) ? (count * 8) : (0 - 1);

fn validate_band_params(band_x:int, tile_y:int, segs:int, sh:int) -> int =
  (band_x >= 0 && band_x <= 64512 &&
   tile_y >= 0 && tile_y <= 65535 &&
   segs >= 1 && segs <= 16 &&
   (band_x + segs * 64) <= 65536 &&
   sh >= 1 && sh <= 64) ? 1 : 0;

fn compute_band_word_count(sh:int, segs:int) -> int =
  (sh >= 1 && sh <= 64 && segs >= 1 && segs <= 16) ? (sh * segs * 4) : (0 - 1);

fn validate_decode_row_args(has_band:int, row_idx:int, band_x:int) -> int =
  (has_band == 1 && row_idx >= 0 && row_idx < 64 && band_x >= 0) ? 1 : 0;

fn compute_segment_word_offset(row_idx:int, segs:int, seg:int) -> int =
  (row_idx >= 0 && row_idx < 64 && segs >= 1 && segs <= 16 && seg >= 0 && seg < segs) ?
  ((row_idx * segs + seg) * 4) : (0 - 1);

fn compute_span_x(band_x:int, seg:int, x:int) -> int =
  band_x + seg * 64 + x;

fn should_merge_span(has_prev:int, prev_end:int, start:int) -> int =
  (has_prev == 1 && prev_end == start) ? 1 : 0;

fn select_fill_mode(is_nonzero:int) -> int =
  (is_nonzero == 1) ? 1 : 0;

fn compute_next_edge_idx(i:int, pts_len:int) -> int =
  let n = i + 2 in (n >= pts_len) ? (n - pts_len) : n;

fn combine_u16_pair(lo:int, hi:int) -> int =
  (lo >= 0 && lo <= 65535 && hi >= 0 && hi <= 65535) ? (lo + hi * 65536) : (0 - 1);

fn check_kernel_accepted(accepted:int) -> int =
  (accepted == 1) ? 1 : 0;

fn dispatch(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 0) ? workspace_const(s1) :
  (s0 == 1) ? is_valid_coord(s1, s2) :
  (s0 == 2) ? encode_coord(s1, s2) :
  (s0 == 3) ? validate_contour_points(s1, s2, s3) :
  (s0 == 4) ? can_pack_edge(s1) :
  (s0 == 5) ? compute_edge_slot_offset(s1) :
  (s0 == 6) ? validate_band_params(s1, s2, s3, s4) :
  (s0 == 7) ? compute_band_word_count(s1, s2) :
  (s0 == 8) ? validate_decode_row_args(s1, s2, s3) :
  (s0 == 9) ? compute_segment_word_offset(s1, s2, s3) :
  (s0 == 10) ? compute_span_x(s1, s2, s3) :
  (s0 == 11) ? should_merge_span(s1, s2, s3) :
  (s0 == 12) ? select_fill_mode(s1) :
  (s0 == 13) ? compute_next_edge_idx(s1, s2) :
  (s0 == 14) ? combine_u16_pair(s1, s2) :
  (s0 == 15) ? check_kernel_accepted(s1) : (0 - 1);
