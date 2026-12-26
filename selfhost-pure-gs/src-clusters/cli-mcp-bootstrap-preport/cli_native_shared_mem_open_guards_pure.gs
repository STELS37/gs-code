fn catalog_schema_ok(schema_id: int) -> int =
  (schema_id >= 1 && schema_id <= 4) ? 1 : 0;

fn catalog_sel_ok(is_sel: int, sel_schema_ok: int, sel_bytes_ok: int, is_paged: int, sel_rec_eq: int, sel_undef: int) -> int =
  is_sel != 0 ?
    ((sel_schema_ok != 0 && sel_bytes_ok != 0 && is_paged != 0 && sel_rec_eq != 0) ? 1 : 0) :
    (sel_undef != 0 ? 1 : 0);

fn catalog_paged_ok(is_paged: int, prim_valid: int, prim_obj_eq: int, is_auth: int, has_proof: int, both_undef: int) -> int =
  is_paged != 0 ?
    ((prim_valid != 0 && prim_obj_eq != 0 && (is_auth == 0 || has_proof != 0)) ? 1 : 0) :
    (both_undef != 0 ? 1 : 0);

fn catalog_bytes_match(desc_bytes: int, s0_bytes: int, s1_bytes: int, is_paged: int, sum_bytes: int, prim_bytes: int, sel_bytes: int) -> int =
  desc_bytes == (s0_bytes + s1_bytes + (is_paged != 0 ? sum_bytes + prim_bytes : 0) + sel_bytes) ? 1 : 0;

fn validate_frag_pos(seq: int, slot: int, prefix_len: int, seq_span: int) -> int =
  (seq >= 1 && seq < prefix_len && slot >= 0 && slot < seq_span) ? 1 : 0;

fn frag_order_ok(prev_pos: int, cur_pos: int) -> int =
  cur_pos > prev_pos ? 1 : 0;

fn validate_expr_loc(seq: int, is_valid: int, node: int, slot_is_neg1: int, slot_in_range: int) -> int =
  (seq >= 1 && is_valid != 0 && node >= 0 && (slot_is_neg1 != 0 || slot_in_range != 0)) ? 1 : 0;

fn create_codec_opts_ok(min_obj: int, has_history: int, proj_ok: int, rev_fn: int, rec_fn: int) -> int =
  (min_obj >= 1 && (has_history == 0 || (proj_ok != 0 && rev_fn != 0 && rec_fn != 0))) ? 1 : 0;

fn cli_shared_mem_open(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? catalog_schema_ok(a) :
  (op == 1 ? catalog_sel_ok(a, b, c, d, e, f) :
  (op == 2 ? catalog_paged_ok(a, b, c, d, e, f) :
  (op == 3 ? catalog_bytes_match(a, b, c, d, e, f, g) :
  (op == 4 ? validate_frag_pos(a, b, c, d) :
  (op == 5 ? frag_order_ok(a, b) :
  (op == 6 ? validate_expr_loc(a, b, c, d, e) :
  create_codec_opts_ok(a, b, c, d, e))))))));
