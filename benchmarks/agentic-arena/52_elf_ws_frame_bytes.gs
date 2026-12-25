import std/elf-websocket

fn solve(a:int, b:int) -> int =
  std_elf_ws_frame_bytes(a) + std_max(0, b) * std_elf_ws_magic_len();
