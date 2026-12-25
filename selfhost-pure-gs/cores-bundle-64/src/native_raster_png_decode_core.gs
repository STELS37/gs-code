fn is_valid_input_len(hi:int, lo:int) -> int =
  (hi == 0) ? ((lo >= 0) ? 1 : 0) : 0;

fn is_valid_max_mem(hi:int, lo:int) -> int =
  (hi == 0) ? ((lo >= 65536) ? 1 : 0) :
  ((hi == 1) ? ((lo == 0) ? 1 : 0) : 0);

fn is_valid_output_depth(depth:int) -> int =
  (depth == 8) ? 1 : ((depth == 16) ? 1 : 0);

fn extract_words(input_words:int) -> int =
  320 + input_words;

fn input_offset_bytes(ext_words:int) -> int =
  4 * ext_words;

fn plan_offset_bytes(input_offset:int, input_words:int) -> int =
  input_offset + 4 * input_words;

fn inflate_offset_bytes(compressed_words:int) -> int =
  1280 + 4 * compressed_words;

fn pixel_offset_bytes(inflate_offset:int, inflate_words:int) -> int =
  inflate_offset + 4 * inflate_words;

fn call_status_ok(accepted:int, status:int, check_status:int) -> int =
  (accepted == 1) ?
    ((check_status == 1) ? ((status == 1) ? 1 : 0) : 1) : 0;

fn output_span_ok(header_off:int, header_len:int, expected_bytes:int) -> int =
  (header_off == 1280) ? ((header_len == expected_bytes) ? 1 : 0) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? is_valid_input_len(a, b) :
  (mode == 1) ? is_valid_max_mem(a, b) :
  (mode == 2) ? is_valid_output_depth(a) :
  (mode == 3) ? extract_words(a) :
  (mode == 4) ? input_offset_bytes(a) :
  (mode == 5) ? plan_offset_bytes(a, b) :
  (mode == 6) ? inflate_offset_bytes(a) :
  (mode == 7) ? pixel_offset_bytes(a, b) :
  (mode == 8) ? call_status_ok(a, b, c) :
  (mode == 9) ? output_span_ok(a, b, c) :
  999;
