// Pure-GS zero-libc port of src/mcp-stdio.mjs host-bound byte port guards (W92).
// Mirrors lines 3201-3320. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: file_stat_ok(is_file, size_rev_ok, file_size, max_bytes) -> 0 ok, 1 not_file, 2 exceeds_cap
//   mode=2: file_mode_ok(replace_is_bool, mode_rev_ok, file_mode) -> 1 ok (<=0o777=511), 0 invalid
//   mode=3: file_port_ok(path_text_ok, is_abs, no_unknown_keys) -> 1 ok, 0 invalid
//   mode=4: http_port_ok(url_text_ok, no_unknown_keys, proto_http_or_https) -> 1 ok, 0 invalid
//   mode=5: http_opts_ok(read_method_ok, write_method_ok, timeout_undef, timeout_rev_ok, timeout_val) -> 1 ok, 0 invalid
//   mode=6: port_request_ok(is_obj, no_unknown_keys, input_ok, output_ok, gen_ok) -> 1 ok, 0 invalid
//   mode=7: response_chunk_ok(chunk_bytes, max_bytes, current_size) -> 1 ok, 0 exceeds_cap
//   mode=8: port_output_should_write(has_output, status_zero, signal_null) -> 1 write, 0 skip_or_no_out
//   mode=9: expected_gen_match(is_undef, actual_gen, expected_gen) -> 1 ok, 0 conflict
//   mode=10: linux_x64_ok(is_linux, is_x64) -> 1 ok, 0 reject

fn file_stat_ok(is_file:int, size_rev_ok:int, file_size:int, max_bytes:int) -> int =
  (is_file == 0 || size_rev_ok == 0) ? 1 : (file_size > max_bytes ? 2 : 0);

fn file_mode_ok(replace_is_bool:int, mode_rev_ok:int, file_mode:int) -> int =
  (replace_is_bool != 0 && mode_rev_ok != 0 && file_mode <= 511) ? 1 : 0;

fn file_port_ok(path_text_ok:int, is_abs:int, no_unknown_keys:int) -> int =
  (path_text_ok != 0 && is_abs != 0 && no_unknown_keys != 0) ? 1 : 0;

fn http_port_ok(url_text_ok:int, no_unknown_keys:int, proto_http_or_https:int) -> int =
  (url_text_ok != 0 && no_unknown_keys != 0 && proto_http_or_https != 0) ? 1 : 0;

fn http_opts_ok(read_method_ok:int, write_method_ok:int, timeout_undef:int, timeout_rev_ok:int, timeout_val:int) -> int =
  (read_method_ok != 0 && write_method_ok != 0 && (timeout_undef != 0 || (timeout_rev_ok != 0 && timeout_val > 0))) ? 1 : 0;

fn port_request_ok(is_obj:int, no_unknown_keys:int, input_ok:int, output_ok:int, gen_ok:int) -> int =
  (is_obj != 0 && no_unknown_keys != 0 && input_ok != 0 && output_ok != 0 && gen_ok != 0) ? 1 : 0;

fn response_chunk_ok(chunk_bytes:int, max_bytes:int, current_size:int) -> int =
  (current_size <= max_bytes && chunk_bytes <= max_bytes - current_size) ? 1 : 0;

fn port_output_should_write(has_output:int, status_zero:int, signal_null:int) -> int =
  (has_output != 0 && status_zero != 0 && signal_null != 0) ? 1 : 0;

fn expected_gen_match(is_undef:int, actual_gen:int, expected_gen:int) -> int =
  (is_undef != 0 || actual_gen == expected_gen) ? 1 : 0;

fn linux_x64_ok(is_linux:int, is_x64:int) -> int =
  (is_linux != 0 && is_x64 != 0) ? 1 : 0;

fn selftest() -> int =
  file_stat_ok(1, 1, 100, 100) != 0 ? 1 :
  (file_stat_ok(0, 1, 100, 100) != 1 ? 2 :
  (file_stat_ok(1, 1, 101, 100) != 2 ? 3 :
  (file_mode_ok(1, 1, 511) != 1 ? 4 :
  (file_mode_ok(1, 1, 512) != 0 ? 5 :
  (file_port_ok(1, 1, 1) != 1 ? 6 :
  (http_port_ok(1, 1, 0) != 0 ? 7 :
  (http_opts_ok(1, 1, 0, 1, 0) != 0 ? 8 :
  (http_opts_ok(1, 1, 0, 1, 50) != 1 ? 9 :
  (port_request_ok(1, 1, 1, 1, 1) != 1 ? 10 :
  (response_chunk_ok(50, 100, 50) != 1 ? 11 :
  (response_chunk_ok(51, 100, 50) != 0 ? 12 :
  (port_output_should_write(1, 1, 1) != 1 ? 13 :
  (expected_gen_match(0, 7, 8) != 0 ? 14 :
  (linux_x64_ok(1, 1) != 1 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? file_stat_ok(a, b, c, d) :
  (mode == 2 ? file_mode_ok(a, b, c) :
  (mode == 3 ? file_port_ok(a, b, c) :
  (mode == 4 ? http_port_ok(a, b, c) :
  (mode == 5 ? http_opts_ok(a, b, c, d, e) :
  (mode == 6 ? port_request_ok(a, b, c, d, e) :
  (mode == 7 ? response_chunk_ok(a, b, c) :
  (mode == 8 ? port_output_should_write(a, b, c) :
  (mode == 9 ? expected_gen_match(a, b, c) :
  (mode == 10 ? linux_x64_ok(a, b) : -99))))))))));
