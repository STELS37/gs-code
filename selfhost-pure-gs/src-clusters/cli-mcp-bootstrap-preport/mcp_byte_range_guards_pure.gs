// Pure-GS zero-libc port of src/mcp-stdio.mjs resident EOF/response & NativeByteRange guards (W94).
// Mirrors lines 3441-3548. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (op, a0, a1, a2, a3, a4, a5, a6)

fn resp_frame_guard(status:int, length:int, has_exact:int, exact_len:int, has_max:int, max_len:int) -> int =
  (status == 3 && length == 0) ? 3 :
  (status != 0 ? 101 :
  ((has_exact != 0 && length != exact_len) ? 102 :
  ((has_max != 0 && length > max_len) ? 103 : 0)));

fn exchange_pre_guard(is_broken:int, is_exited:int, accepting:int) -> int =
  accepting == 0 ? 201 :
  (is_broken != 0 ? 202 :
  (is_exited != 0 ? 203 : 0));

fn close_eof_guard(is_broken:int, pending_len:int, stream_done:int, exit_status:int, has_signal:int) -> int =
  is_broken != 0 ? 301 :
  ((pending_len != 0 || stream_done == 0) ? 302 :
  ((exit_status != 0 || has_signal != 0) ? 303 : 0));

fn size_of_guard(is_valid_str:int, is_natural_int:int) -> int =
  (is_valid_str != 0 || is_natural_int != 0) ? 0 : 401;

fn byte_range_guard(size:int, has_header:int, match_ok:int, has_start:int, start:int, has_end:int, end:int) -> int =
  (has_header == 0 || match_ok == 0 || (has_start == 0 && has_end == 0)) ? 0 :
  (size == 0 ? 501 :
  (has_start == 0 ? (end == 0 ? 502 : 1) :
  ((start >= size || (has_end != 0 && end < start)) ? 503 : 1)));

fn byte_range_start(size:int, has_start:int, start:int, has_end:int, end:int) -> int =
  has_start != 0 ? start : (end >= size ? 0 : size - end);

fn byte_range_length(size:int, has_start:int, start:int, has_end:int, end:int) -> int =
  size == 0 ? 0 :
  (has_start == 0 ? (end >= size ? size : end) :
  (((has_end == 0 || end >= size) ? size - 1 : end) - start + 1));

fn main(op:int, a0:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int) -> int =
  op == 1 ? resp_frame_guard(a0, a1, a2, a3, a4, a5) :
  (op == 2 ? exchange_pre_guard(a0, a1, a2) :
  (op == 3 ? close_eof_guard(a0, a1, a2, a3, a4) :
  (op == 4 ? size_of_guard(a0, a1) :
  (op == 5 ? byte_range_guard(a0, a1, a2, a3, a4, a5, a6) :
  (op == 6 ? byte_range_start(a0, a1, a2, a3, a4) :
  (op == 7 ? byte_range_length(a0, a1, a2, a3, a4) : 999))))));
