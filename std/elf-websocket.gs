// Canonical GS Standard Library: std/elf-websocket (ABI v1)
// Scalar contract facade matching src/selfhost/elf-websocket.gs (no duplicated engine).
import std/elf-stream

fn std_elf_ws_magic_len() -> int = 36;
fn std_elf_ws_header_bytes() -> int = 14;

fn std_elf_ws_frame_bytes(payload_bytes:int) -> int =
  std_elf_ws_header_bytes() + std_max(0, payload_bytes);
