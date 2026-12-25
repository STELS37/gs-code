// Canonical GS Standard Library: std/elf-stream (ABI v1)
// Scalar contract facade matching src/selfhost/elf-stream.gs (no duplicated engine).
import std/elf

fn std_elf_stream_chunk_bytes() -> int = 4096;
fn std_elf_stream_max_conn() -> int = 256;

fn std_elf_stream_buffer_bytes(chunks:int) -> int =
  std_max(1, chunks) * std_elf_stream_chunk_bytes();
