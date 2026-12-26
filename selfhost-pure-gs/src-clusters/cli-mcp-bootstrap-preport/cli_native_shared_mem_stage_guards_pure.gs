fn stage_raw_len_ok(raw_len: int, min_obj: int) -> int =
  raw_len >= min_obj * 64 ? 1 : 0;

fn stage_obj_cnt_ok(frag_cnt: int, expr_cnt: int, min_obj: int) -> int =
  (frag_cnt + expr_cnt) >= min_obj ? 1 : 0;

fn stage_direct_paged_ok(paged_sums: int, prim_cnt: int, sum_len: int) -> int =
  (paged_sums == 0 || prim_cnt == sum_len) ? 1 : 0;

fn stage_direct_sel_ok(shared_sel: int, auth_pages: int, paged_sums: int) -> int =
  (shared_sel == 0 || (auth_pages != 0 && paged_sums != 0)) ? 1 : 0;

fn stage_direct_cnt_ok(c0: int, c1: int, paged_sums: int, prim_cnt: int, min_obj: int) -> int =
  (c0 + c1 + (paged_sums != 0 ? prim_cnt : 0)) >= min_obj ? 1 : 0;

fn stage_summary_row_ok(kind_ok: int, count_ok: int, occ_ok: int, hash_ok: int) -> int =
  (kind_ok != 0 && count_ok != 0 && occ_ok != 0 && hash_ok != 0) ? 1 : 0;

fn stage_schema_code(has_sel_desc: int, auth_pages: int, paged_sums: int) -> int =
  has_sel_desc != 0 ? 4 : (auth_pages != 0 ? 3 : (paged_sums != 0 ? 2 : 1));

fn stage_omit_sel(has_sel_desc: int, has_accept_fn: int, accepted: int) -> int =
  (has_sel_desc != 0 && has_accept_fn != 0 && accepted == 0) ? 1 : 0;

fn cli_shared_mem_stage(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? stage_raw_len_ok(a, b) :
  (op == 1 ? stage_obj_cnt_ok(a, b, c) :
  (op == 2 ? stage_direct_paged_ok(a, b, c) :
  (op == 3 ? stage_direct_sel_ok(a, b, c) :
  (op == 4 ? stage_direct_cnt_ok(a, b, c, d, e) :
  (op == 5 ? stage_summary_row_ok(a, b, c, d) :
  (op == 6 ? stage_schema_code(a, b, c) :
  stage_omit_sel(a, b, c))))))));
