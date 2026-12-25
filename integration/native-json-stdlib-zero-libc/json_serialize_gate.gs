import std/json

// Zero-libc canonical compact JSON serializer entrypoint.
// r0 = output buffer (256 i32 words), r1 = parsed tape arena (512 i32 words), r2 = input bytes (256 i32 words), s0 = root node.
fn json_serialize_entry(out: ints, tape: ints, input: ints, root: int) -> ints =
  std_json_serialize(out, tape, input, root);
