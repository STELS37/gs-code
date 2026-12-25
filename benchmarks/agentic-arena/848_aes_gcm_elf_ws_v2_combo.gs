import std/aes-gcm
import std/elf-websocket

// Arena v2 expansion (848_aes_gcm_elf_ws_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_gcm_sealed_bytes(a) + std_elf_ws_frame_bytes(b) + std_gcm_key_schedule_words() + std_gcm_header_words();
