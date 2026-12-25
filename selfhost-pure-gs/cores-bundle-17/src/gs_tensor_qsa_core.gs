fn safe_max() -> int = 9007199254740991;
fn safe_qtr() -> int = 2251799813685247;

fn checked_pos(n: int) -> int =
  (n >= 0) ? ((n <= safe_qtr()) ? n : (0 - 1)) : (0 - 1);

fn qsa_cfg_basic(h: int, qh: int, kvh: int, hw: int, vw: int, ih: int, iw: int, cr: int, tk: int, rw: int, pt: int) -> int =
  (h <= 0) ? 0 : (qh <= 0) ? 0 : (kvh <= 0) ? 0 : (hw <= 0) ? 0 :
  (vw <= 0) ? 0 : (ih <= 0) ? 0 : (iw <= 0) ? 0 : (cr < 2) ? 0 :
  (tk <= 0) ? 0 : (rw <= 0) ? 0 : (pt <= 0) ? 0 :
  (hw != vw) ? 0 : (rw > hw) ? 0 : (rw > iw) ? 0 : 1;

fn check_qsa_config(sub: int, h: int, qh: int, kvh: int, hw: int, vw: int, ih: int, iw: int, cr: int, tk: int, rw: int, pt: int) -> int =
  (sub == 0) ? qsa_cfg_basic(h, qh, kvh, hw, vw, ih, iw, cr, tk, rw, pt) :
  (sub == 1) ? checked_pos(tk + cr - 1) :
  (sub == 2) ? checked_pos(qh * hw) :
  (sub == 3) ? checked_pos(kvh * hw) :
  (sub == 4) ? checked_pos(ih * iw) : (0 - 1);

fn check_index_report(sub: int, blocks: int, tail_cnt: int, iw: int, cr: int, pt: int, pages: int) -> int =
  (sub == 0) ? (blocks * iw * 4) :
  (sub == 1) ? (iw * 4) :
  (sub == 2) ? (pages * pt * iw * 4 + iw * 4) :
  (sub == 3) ? ((blocks * cr + tail_cnt) * iw * 4) : (0 - 1);

fn check_block_tie_break(a_sc: int, a_id: int, b_sc: int, b_id: int) -> int =
  (a_sc > b_sc) ? 1 : ((a_sc == b_sc) ? ((a_id < b_id) ? 1 : 0) : 0);

fn check_selection_metrics(sub: int, x: int, y: int, z: int, w: int) -> int =
  (sub == 0) ? ((x > y) ? 1 : 0) :
  (sub == 1) ? ((w != 0) ? (x * y * z) : 0) :
  (sub == 2) ? (x * y + z) :
  (sub == 3) ? (x - y) :
  (sub == 4) ? ((y != 0) ? (x * 8) : 0) : (0 - 1);

fn check_range_merge(sub: int, last_end: int, p_start: int, p_end: int) -> int =
  (sub == 0) ? ((last_end == p_start) ? 1 : 0) :
  (sub == 1) ? ((last_end == p_start) ? p_end : last_end) : (0 - 1);

fn check_batch_parent_and_rev(sub: int, a: int, b: int, c: int, d: int, e: int) -> int =
  (sub == 0) ? ((a == 0) ? 1 : ((b == c) ? 1 : 0)) :
  (sub == 1) ? ((a == 0) ? 1 : ((b >= 0) ? ((b < c) ? 1 : 0) : 0)) :
  (sub == 2) ? ((a != 0) ? 1 : ((b == 0) ? ((c == 0) ? ((d != 0) ? ((e != 0) ? 1 : 0) : 0) : 0) : 0)) :
  (sub == 3) ? ((a <= 0) ? 0 : (((b + a) * c * 4 <= safe_max()) ? (((d + a) * 2 * e * 4 <= safe_max()) ? 1 : 0) : 0)) : (0 - 1);

fn check_page_cow_bytes(sub: int, x: int, y: int, z: int) -> int =
  (sub == 0) ? ((x == 0) ? 1 : ((y != z) ? 1 : 0)) :
  (sub == 1) ? ((x != 0) ? ((y > 0) ? (y * z * 4) : 0) : 0) : (0 - 1);

fn check_cache_limits(sub: int, sz: int) -> int =
  (sub == 0) ? ((sz > 6) ? 1 : 0) :
  (sub == 1) ? ((sz > 4) ? 1 : 0) : (0 - 1);

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  (a0 == 0) ? check_qsa_config(a1, a2, a3, a4, a5, a6, a7, a8, a9, a10, a11, a12) :
  (a0 == 1) ? check_index_report(a1, a2, a3, a4, a5, a6, a7) :
  (a0 == 2) ? check_block_tie_break(a2, a3, a4, a5) :
  (a0 == 3) ? check_selection_metrics(a1, a2, a3, a4, a5) :
  (a0 == 4) ? check_range_merge(a1, a2, a3, a4) :
  (a0 == 5) ? check_batch_parent_and_rev(a1, a2, a3, a4, a5, a6) :
  (a0 == 6) ? check_page_cow_bytes(a1, a2, a3, a4) :
  (a0 == 7) ? check_cache_limits(a1, a2) : (0 - 1);
