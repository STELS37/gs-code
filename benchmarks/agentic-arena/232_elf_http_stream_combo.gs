import std/elf-http
import std/elf-stream

// Cross-module: ELF-HTTP frame bytes + ELF-stream chunk buffer invariant.
fn solve(body:int, chunks:int) -> int =
  let pos = std_elf_http_default_port() == 8080 && std_elf_stream_max_conn() == 256 in
  pos ? (std_elf_http_frame_bytes(body) + std_elf_stream_buffer_bytes(chunks)) : -1;
