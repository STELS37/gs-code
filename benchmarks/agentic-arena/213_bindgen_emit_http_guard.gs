import std/bindgen_emit_http

// HTTP binding emitter magic constant invariant.
fn solve(magic:int, delta:int) -> int =
  (bemit_http_magic() == magic) ? (magic + delta) : -1;
