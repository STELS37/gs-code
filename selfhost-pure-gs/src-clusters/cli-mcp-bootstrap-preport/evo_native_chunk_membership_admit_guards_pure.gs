fn work_delta(cur_val: int, prior_val: int) -> int =
  cur_val >= prior_val ? (cur_val - prior_val) : 0;

fn discard_history_entry(succeeded: int, initialize: int, entry_to: int, starting_serial: int) -> int =
  succeeded == 0
    ? (entry_to > starting_serial ? 1 : 0)
    : ((initialize != 0 && entry_to <= starting_serial) ? 1 : 0);

fn standalone_req_ok(has_req: int, has_initial: int, has_base_rev: int) -> int =
  (has_req != 0 && has_initial != 0 && has_base_rev == 0) ? 1 : 0;

fn admit_upper_bytes(raw: int, upper_bytes: int, chunk_bytes: int, items_len: int, max_bytes: int) -> int =
  raw == 0
    ? (upper_bytes + chunk_bytes + 192 + 128 * items_len)
    : ((upper_bytes + chunk_bytes + 192 + 128 * items_len) <= max_bytes
        ? (upper_bytes + chunk_bytes + 192 + 128 * items_len) : 0);

fn queued_chunk_check(has_queued: int, chunk_len: int, ref_len: int) -> int =
  has_queued == 0 ? 0 : (chunk_len == ref_len ? 1 : 2);

fn body_len_check(has_body: int, body_len: int, ref_len: int) -> int =
  has_body == 0 ? 0 : (body_len == ref_len ? 1 : 2);

fn raw_key_admit(count: int, ref_len: int, key_valid: int, entry_exists: int, upper_bytes: int, body_bytes: int, max_bytes: int) -> int =
  (count >= ref_len || key_valid == 0) ? 0 :
  (entry_exists != 0 ? 1 :
  ((upper_bytes + body_bytes + 192 + 128) <= max_bytes ? 2 : 0));

fn nonraw_block_ok(is_array: int, values_len: int, ref_len: int, all_keys_valid: int) -> int =
  (is_array != 0 && values_len == ref_len && all_keys_valid != 0) ? 1 : 0;

fn block_load_step(body_loaded: int, prev_blocks: int, prev_cells: int, ref_len: int) -> int =
  body_loaded != 0
    ? (prev_blocks * 100000 + prev_cells)
    : ((prev_blocks + 1) * 100000 + prev_cells + ref_len);

fn evo_chunk_membership_admit(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op < 0 || op > 8 || a < 0 || b < 0 || c < 0 || d < 0 || e < 0 || f < 0 || g < 0) ? (0 - 1) :
  (op == 0 ? work_delta(a, b) :
  (op == 1 ? discard_history_entry(a, b, c, d) :
  (op == 2 ? standalone_req_ok(a, b, c) :
  (op == 3 ? admit_upper_bytes(a, b, c, d, e) :
  (op == 4 ? queued_chunk_check(a, b, c) :
  (op == 5 ? body_len_check(a, b, c) :
  (op == 6 ? raw_key_admit(a, b, c, d, e, f, g) :
  (op == 7 ? nonraw_block_ok(a, b, c, d) :
  block_load_step(a, b, c, d)))))))));
