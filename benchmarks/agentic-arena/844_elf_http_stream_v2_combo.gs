import std/elf-http
import std/elf-stream

// Arena v2 expansion (844_elf_http_stream_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let neg = std_elf_http_frame_bytes(-10) == 120 && std_elf_stream_buffer_bytes(0) == 4096 in
  neg ? (std_elf_http_frame_bytes(a) + std_elf_stream_buffer_bytes(b) + std_elf_http_default_port() + std_elf_stream_max_conn()) : -1;
