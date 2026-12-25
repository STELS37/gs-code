fn mp_capacity_ok(is_safe_int: int, n: int) -> int =
  (is_safe_int == 1) ? ((n >= 0) ? 1 : 0) : 0;

fn mp_source_ok(is_fn: int) -> int =
  (is_fn == 1) ? 1 : 0;

fn mp_account_action(next_bytes: int, pinned: int, closed: int) -> int =
  (next_bytes > 0) ?
    ((pinned == 0) ? 1 : 2)
  : ((pinned == 1) ? ((closed == 1) ? 4 : 3) : 0);

fn mp_release_delta(released: int, bytes: int, item_bytes: int) -> int =
  (released == 1) ? bytes :
  ((bytes >= item_bytes) ? (bytes - item_bytes) : 0);

fn mp_discard_action(done: int, released: int, has_weight: int) -> int =
  (done == 1) ?
    ((released == 0) ? ((has_weight == 1) ? 2 : 1) : 0)
  : 0;

fn mp_take_action(has_item: int, done: int, has_weight: int, discarded: int) -> int =
  (has_item == 0) ? 0 :
  (done == 0) ? 1 :
  (has_weight == 0) ? 2 :
  (discarded == 1) ? 2 : 3;

fn mp_start_gate(closed: int, max_bytes_ok: int, max_reqs_ok: int) -> int =
  (closed == 0) ?
    ((max_bytes_ok == 1) ?
      ((max_reqs_ok == 1) ? 1 : 0)
    : 0)
  : 0;

fn mp_headroom(no_resources: int, max_bytes: int, budget: int, est_bytes: int) -> int =
  (no_resources == 1) ? max_bytes :
  ((budget > est_bytes) ? (budget - est_bytes) : 0);

fn mp_allowance(max_bytes: int, cur_bytes: int, headroom: int) -> int =
  (max_bytes <= cur_bytes) ? 0 :
  (((max_bytes - cur_bytes) < headroom) ? (max_bytes - cur_bytes) : headroom);

fn mp_admit_request(already_staged: int, staged_size: int, max_reqs: int, req_bytes: int, allowance: int, reserved: int) -> int =
  (already_staged == 1) ? 0 :
  (staged_size >= max_reqs) ? 1 :
  (allowance < reserved) ? 1 :
  (req_bytes > (allowance - reserved)) ? 1 : 2;

fn mp_read_precheck(discard: int, closed: int) -> int =
  (discard == 1) ? ((closed == 0) ? 1 : 0) : 0;

fn mp_storage_size_ok(storage_bytes: int, item_bytes: int) -> int =
  (storage_bytes == item_bytes) ? 1 : 0;

fn mp_read_finally(discard: int, has_error: int, has_weight: int) -> int =
  (discard == 1) ? ((has_weight == 1) ? 2 : 1) :
  (has_error == 1) ? ((has_weight == 1) ? 2 : 1) : 0;

fn mp_reader_count(granted: int, items_len: int) -> int =
  (granted < items_len) ? granted : items_len;

fn mp_batch_should_track(items_len: int) -> int =
  (items_len >= 1) ? 1 : 0;

fn mp_close_client_now(closed: int, pinned: int) -> int =
  (closed == 0) ? ((pinned == 0) ? 1 : 0) : 0;

fn mp_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? mp_capacity_ok(a, b) :
  (op == 1) ? mp_source_ok(a) :
  (op == 2) ? mp_account_action(a, b, c) :
  (op == 3) ? mp_release_delta(a, b, c) :
  (op == 4) ? mp_discard_action(a, b, c) :
  (op == 5) ? mp_take_action(a, b, c, d) :
  (op == 6) ? mp_start_gate(a, b, c) :
  (op == 7) ? mp_headroom(a, b, c, d) :
  (0 - 1);

fn mp_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? mp_allowance(a, b, c) :
  (op == 9) ? mp_admit_request(a, b, c, d, e, f) :
  (op == 10) ? mp_read_precheck(a, b) :
  (op == 11) ? mp_storage_size_ok(a, b) :
  (op == 12) ? mp_read_finally(a, b, c) :
  (op == 13) ? mp_reader_count(a, b) :
  (op == 14) ? mp_batch_should_track(a) :
  (op == 15) ? mp_close_client_now(a, b) :
  (0 - 1);

fn mp_dispatch(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? mp_dispatch_lo(op, a, b, c, d, e, f, g) :
    mp_dispatch_hi(op, a, b, c, d, e, f, g);
