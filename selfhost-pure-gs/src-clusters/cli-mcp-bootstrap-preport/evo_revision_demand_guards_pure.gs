// Pure-GS extraction: src/evolution.mjs:9646-9745 (native revision demand lifecycle & request guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn resize_valid_limit(closed: int, has_limit: int, is_safe_int: int) -> int =
  (closed == 0 && (has_limit == 0 || is_safe_int != 0)) ? 1 : 0;

fn run_request_valid(closed: int, is_array: int, req_len: int) -> int =
  (closed == 0 && is_array != 0 && req_len > 0) ? 1 : 0;

fn exec_schema_mode(has_sequence: int) -> int =
  has_sequence != 0 ? 2 : 1;

fn total_request_count(req_len: int, has_sequence: int, epochs_len: int) -> int =
  has_sequence != 0 ? (req_len * epochs_len) : req_len;

fn counter_delta(after_val: int, before_val: int) -> int =
  after_val >= before_val ? after_val - before_val : 0;

fn incremental_enabled(opt_incremental_false: int) -> int =
  opt_incremental_false == 0 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? resize_valid_limit(a, b, c) :
  op == 1 ? run_request_valid(a, b, c) :
  op == 2 ? exec_schema_mode(a) :
  op == 3 ? total_request_count(a, b, c) :
  op == 4 ? counter_delta(a, b) :
  op == 5 ? incremental_enabled(a) :
  99;
