fn op_config_valid(v_ok:int, l_ok:int, d_fn:int, s_fn:int, c_ok:int, m_ok:int) -> int =
  (v_ok == 1) ? ((l_ok == 1) ? ((d_fn == 1) ? ((s_fn == 1) ? ((c_ok == 1) ? ((m_ok == 1) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn op_payload_bytes(physical:int, meta:int) -> int =
  physical + meta;

fn op_restore_computed(ids_len:int, skip:int) -> int =
  (ids_len >= skip) ? (ids_len - skip) : 0;

fn op_eliminated_rows(skip:int, layer_count:int) -> int =
  skip * layer_count;

fn op_exact_hit(skip:int, ids_len:int) -> int =
  (skip == ids_len) ? 1 : 0;

fn op_better_prefix(same_scope:int, is_prefix:int, best_len:int, cand_len:int) -> int =
  (same_scope == 1) ? ((is_prefix == 1) ? ((cand_len >= best_len) ? 1 : 0) : 0) : 0;

fn op_retain_pre_ok(cap_pos:int, ids_pos:int) -> int =
  (cap_pos == 1) ? ((ids_pos == 1) ? 1 : 0) : 0;

fn op_endpoint_valid(sess_len:int, ids_len:int, is_f32:int, data_len:int, vocab:int) -> int =
  (sess_len == ids_len) ? ((is_f32 == 1) ? ((data_len == vocab) ? 1 : 0) : 0) : 0;

fn op_entry_fits_meta(ids_len:int, vocab:int, budget:int) -> int =
  (((ids_len * 4) + (vocab * 4)) <= budget) ? 1 : 0;

fn op_entry_fits_total(physical:int, ids_len:int, vocab:int, budget:int) -> int =
  ((physical + (ids_len * 4) + (vocab * 4)) <= budget) ? 1 : 0;

fn op_evict_needed(entries:int, max_entries:int, payload:int, budget:int) -> int =
  (entries > max_entries) ? 1 : ((payload > budget) ? 1 : 0);

fn op_reclaim_needed(bytes:int, target:int, entries:int) -> int =
  (bytes > target) ? ((entries > 0) ? 1 : 0) : 0;

fn dispatch_lo(op:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (op == 1) ? op_config_valid(a, b, c, d, e, f) :
  (op == 2) ? op_payload_bytes(a, b) :
  (op == 3) ? op_restore_computed(a, b) :
  (op == 4) ? op_eliminated_rows(a, b) :
  (op == 5) ? op_exact_hit(a, b) :
  (op == 6) ? op_better_prefix(a, b, c, d) : 0;

fn dispatch_hi(op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (op == 7) ? op_retain_pre_ok(a, b) :
  (op == 8) ? op_endpoint_valid(a, b, c, d, e) :
  (op == 9) ? op_entry_fits_meta(a, b, c) :
  (op == 10) ? op_entry_fits_total(a, b, c, d) :
  (op == 11) ? op_evict_needed(a, b, c, d) :
  (op == 12) ? op_reclaim_needed(a, b, c) : 0;

fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (op <= 6) ? dispatch_lo(op, a, b, c, d, e, f) : dispatch_hi(op, a, b, c, d, e);
