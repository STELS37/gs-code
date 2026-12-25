// Pure-GS freestanding Linux source-context affine geometry, frame & bounds core
// Extracted from gs-code/src/native-source-context-linux.mjs (11,276 B, 159 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Ops:
//   0: scl_limit()
//   1: scl_max_units_limit()
//   2: scl_affine_eval(slope, constant, u)
//   3: scl_affine_valid(slope, constant)
//   4: scl_arena_envelope_ok(name_base_at_u, u, vocab_len)
//   5: scl_req_limits_ok(u, name_len, max_fn, max_units)
//   6: scl_source_bytes(u)
//   7: scl_name_bytes(name_len)
//   8: scl_vocab_offset(name_base, name_bytes)
//   9: scl_total_arena_bytes(vocab_off, vocab_words)
//  10: scl_frame_slot_ok(lane)
//  11: scl_frame_header_bytes()
//  12: scl_token_count_ok(n, u)
//  13: scl_parse_window_size(start, end)
//  14: scl_out_rows_bytes(count)
//  15: scl_out_text_bytes(length)

fn scl_in_range(v: int, lo: int, hi: int) -> int =
  (v < lo) ? 0 : ((v > hi) ? 0 : 1);

fn scl_limit() -> int = 1048576;
fn scl_max_units_limit() -> int = 3145730;
fn scl_i32_max() -> int = 2147483647;

fn scl_affine_eval(slope: int, constant: int, u: int) -> int =
  (slope < 0) ? (0 - 1) :
  ((constant < 0) ? (0 - 1) :
   ((u < 0) ? (0 - 1) : (slope * u + constant)));

fn scl_affine_valid(slope: int, constant: int) -> int =
  (slope < 0) ? 0 : ((constant < 0) ? 0 : 1);

fn scl_arena_envelope_ok(name_base_at_u: int, u: int, vocab_len: int) -> int =
  (name_base_at_u < 0) ? 0 :
  ((u < 0) ? 0 :
   ((vocab_len < 0) ? 0 :
    ((4 * (name_base_at_u + u + vocab_len) <= scl_i32_max()) ? 1 : 0)));

fn scl_req_limits_ok(u: int, name_len: int, max_fn: int, max_units: int) -> int =
  (scl_in_range(u, 0, scl_limit()) == 0) ? 0 :
  ((name_len <= 0) ? 0 :
   ((name_len > u) ? 0 :
    ((scl_in_range(max_fn, 0, scl_limit()) == 0) ? 0 :
     scl_in_range(max_units, 0, scl_max_units_limit()))));

fn scl_source_bytes(u: int) -> int =
  (u < 0) ? (0 - 1) : (4 * u);

fn scl_name_bytes(name_len: int) -> int =
  (name_len < 0) ? (0 - 1) : (4 * name_len);

fn scl_vocab_offset(name_base: int, name_bytes: int) -> int =
  (name_base < 0) ? (0 - 1) :
  ((name_bytes < 0) ? (0 - 1) : (name_base + name_bytes));

fn scl_total_arena_bytes(vocab_off: int, vocab_words: int) -> int =
  (vocab_off < 0) ? (0 - 1) :
  ((vocab_words < 0) ? (0 - 1) : (vocab_off + 4 * vocab_words));

fn scl_frame_slot_ok(lane: int) -> int =
  scl_in_range(lane, 0, 512);

fn scl_frame_header_bytes() -> int = 32;

fn scl_token_count_ok(n: int, u: int) -> int =
  (n < 0) ? 0 : ((u < 0) ? 0 : ((n <= u) ? 1 : 0));

fn scl_parse_window_size(start: int, end_pos: int) -> int =
  (start < 0) ? (0 - 1) :
  ((end_pos <= start) ? (0 - 1) : (end_pos - start));

fn scl_out_rows_bytes(count: int) -> int =
  (count < 0) ? (0 - 1) : (32 * count);

fn scl_out_text_bytes(length: int) -> int =
  (length < 0) ? (0 - 1) : (4 * length);

fn scl_dispatch_lo(op: int, a: int, b: int, c: int, d: int) -> int =
  (op == 0) ? scl_limit() :
  ((op == 1) ? scl_max_units_limit() :
   ((op == 2) ? scl_affine_eval(a, b, c) :
    ((op == 3) ? scl_affine_valid(a, b) :
     ((op == 4) ? scl_arena_envelope_ok(a, b, c) :
      ((op == 5) ? scl_req_limits_ok(a, b, c, d) :
       ((op == 6) ? scl_source_bytes(a) :
        scl_name_bytes(a)))))));

fn scl_dispatch_hi(op: int, a: int, b: int) -> int =
  (op == 8) ? scl_vocab_offset(a, b) :
  ((op == 9) ? scl_total_arena_bytes(a, b) :
   ((op == 10) ? scl_frame_slot_ok(a) :
    ((op == 11) ? scl_frame_header_bytes() :
     ((op == 12) ? scl_token_count_ok(a, b) :
      ((op == 13) ? scl_parse_window_size(a, b) :
       ((op == 14) ? scl_out_rows_bytes(a) :
        ((op == 15) ? scl_out_text_bytes(a) : (0 - 999))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? scl_dispatch_lo(op, a, b, c, d) : scl_dispatch_hi(op, a, b);
