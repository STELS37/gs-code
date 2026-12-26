// Canonical GS Standard Library: std/elf-stream (ABI v1)
// Scalar contract facade matching src/selfhost/elf-stream.gs (no duplicated engine).
import std/elf

fn std_elf_stream_buffer_bytes(chunks:int) -> int =
  std_max(1, chunks) * 4096;
