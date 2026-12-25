import std/bindgen_emit_ipc

// IPC1 binding emitter magic constant invariant.
fn solve(magic:int, delta:int) -> int =
  (bemit_ipc_magic() == magic) ? (magic + delta) : -1;
