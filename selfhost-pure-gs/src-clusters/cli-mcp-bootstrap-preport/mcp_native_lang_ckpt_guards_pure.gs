fn lp_prefetch_active(prefetch_bytes: int, prefetch_reqs: int) -> int =
  (prefetch_bytes != 0 && prefetch_reqs != 0) ? 1 : 0;

fn lp_final_idx_ok(index: int, layer_count: int) -> int =
  index == layer_count ? 1 : 0;

fn lc_config_ok(vocab_sz: int, layer_cnt: int, max_entries: int) -> int =
  (vocab_sz >= 1 && layer_cnt >= 1 && max_entries >= 1) ? 1 : 0;

fn lc_restore_exact_hit(skip: int, ids_len: int) -> int =
  skip == ids_len ? 1 : 0;

fn lc_restore_eliminated(skip: int, layer_cnt: int) -> int =
  skip * layer_cnt;

fn lc_retain_eligible(cap_bytes: int, ids_len: int) -> int =
  (cap_bytes != 0 && ids_len != 0) ? 1 : 0;

fn lc_retain_endpoint_ok(sess_len: int, ids_len: int, is_f32: int, data_len: int, vocab_sz: int) -> int =
  (sess_len == ids_len && is_f32 != 0 && data_len == vocab_sz) ? 1 : 0;

fn lc_retain_fits(physical: int, ids_len: int, data_bytes: int, budget: int) -> int =
  (physical + ids_len * 4 + data_bytes) <= budget ? 1 : 0;

fn mcp_lang_ckpt(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 7 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? lp_prefetch_active(a, b) :
  (op == 1 ? lp_final_idx_ok(a, b) :
  (op == 2 ? lc_config_ok(a, b, c) :
  (op == 3 ? lc_restore_exact_hit(a, b) :
  (op == 4 ? lc_restore_eliminated(a, b) :
  (op == 5 ? lc_retain_eligible(a, b) :
  (op == 6 ? lc_retain_endpoint_ok(a, b, c, d, e) :
  lc_retain_fits(a, b, c, d))))))));
