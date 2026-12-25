import std/json

// Zero-libc dynamic JSON parse entrypoint.
// r0 = state/tape arena (512 i32 words), r1 = input bytes (256 i32 words), s0 = input len.
fn json_parse_entry(tape: ints, input: ints, n: int) -> ints =
  std_json_parse(tape, input, n);
