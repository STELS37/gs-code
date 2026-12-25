// Pure-GS zero-libc JSON stream parse entrypoint (canonical std/json.gs).
// r0 = state/tape arena (512 i32 words), r1 = input bytes (256 i32 words), s0 = input len.
import std/json

fn json_stream_gs_parse(tape: ints, input: ints, n: int) -> ints =
  std_json_parse(tape, input, n);
