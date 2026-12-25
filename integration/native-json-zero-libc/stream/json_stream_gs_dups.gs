// Pure-GS zero-libc JSON duplicate-key check entrypoint (canonical std/json.gs + std/json-query.gs).
// r0 = parsed tape arena (512 i32 words), r1 = input bytes (256 i32 words), s0 = root node index.
import std/json
import std/json-query

fn json_stream_gs_dups(tape: ints, input: ints, root: int) -> int =
  std_jquery_object_has_dup(tape, input, root);
