import std/elf-stream

// ELF-stream chunk buffer topology + max_conn boundary invariant.
fn solve(chunks:int, max_c:int) -> int =
  let pos = std_elf_stream_max_conn() == max_c && std_elf_stream_chunk_bytes() == 4096 in
  pos ? std_elf_stream_buffer_bytes(chunks) : -1;
