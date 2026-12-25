import std/elf-http

// ELF-HTTP default port + frame size geometry invariant.
fn solve(port:int, body:int) -> int =
  let pos = std_elf_http_default_port() == port && std_elf_http_max_header_bytes() == 8192 in
  pos ? std_elf_http_frame_bytes(body) : -1;
