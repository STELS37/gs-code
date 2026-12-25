fn valid_op(op:int) -> int =
  (op >= 0) ? ((op <= 6) ? 1 : 0) : 0;

fn requires_cache(op:int) -> int =
  (op >= 2) ? ((op <= 6) ? 1 : 0) : 0;

fn allocates_serial(op:int) -> int =
  (op == 0) ? 1 : ((op == 3) ? 1 : 0);

fn accepts_expected_revision(op:int) -> int =
  (op >= 2) ? ((op <= 5) ? 1 : 0) : 0;

fn valid_create_args(kv_heads:int, key_width:int, value_width_opt:int, page_tokens_opt:int) -> int =
  (kv_heads >= 1) ? ((key_width >= 1) ? 1 : 0) : 0;

fn describe_mode(has_cache_id:int) -> int =
  (has_cache_id != 0) ? 1 : 0;

fn next_serial(serial:int, op:int) -> int =
  (allocates_serial(op) == 1) ? (serial + 1) : serial;

fn cache_found_action(op:int, exists:int) -> int =
  (valid_op(op) == 0) ? 0 :
  ((requires_cache(op) == 1) ? ((exists == 1) ? 1 : 0) : 1);

fn release_deletes(op:int, exists:int) -> int =
  (op == 6) ? ((exists == 1) ? 1 : 0) : 0;

fn uses_attention(op:int) -> int =
  (op == 5) ? 1 : 0;

fn valid_mask_mode(mode_id:int) -> int =
  (mode_id <= 2) ? 1 : 0;

fn valid_backend_flag(is_linear:int) -> int =
  (is_linear == 0) ? 1 : 0;

fn tool_is_stateful(tool_id:int) -> int =
  (tool_id == 0) ? 1 : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? valid_op(a) :
  (mode == 1) ? requires_cache(a) :
  (mode == 2) ? allocates_serial(a) :
  (mode == 3) ? accepts_expected_revision(a) :
  (mode == 4) ? valid_create_args(a, b, c, d) :
  (mode == 5) ? describe_mode(a) :
  (mode == 6) ? next_serial(a, b) :
  (mode == 7) ? cache_found_action(a, b) :
  (mode == 8) ? release_deletes(a, b) :
  (mode == 9) ? uses_attention(a) :
  (mode == 10) ? valid_mask_mode(a) :
  (mode == 11) ? valid_backend_flag(a) :
  (mode == 12) ? tool_is_stateful(a) : 0;
