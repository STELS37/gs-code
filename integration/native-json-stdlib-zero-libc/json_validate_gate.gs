import std/json

// Zero-libc bounded-memory RFC 8259 validator entrypoint.
// r0 = state/scratch arena (512 i32 words), r1 = input bytes (256 i32 words), s0 = input len.
fn json_validate_entry(tape: ints, input: ints, n: int) -> ints =
  std_json_validate(tape, input, n);
