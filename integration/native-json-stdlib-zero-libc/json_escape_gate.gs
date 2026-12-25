import std/json

// Zero-libc canonical raw JSON string escaper.
// r0 = output buffer (256 i32 words), r1 = raw bytes (128 i32 words), s0 = len.
fn json_escape_entry(out: ints, raw: ints, len: int) -> ints =
  std_json_ser_raw_string(std_json_ser_init(out), raw, 0, len);
