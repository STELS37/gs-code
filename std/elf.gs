// Canonical GS Standard Library: std/elf (ABI v1)
// Scalar contract facade matching src/selfhost/elf.gs (no duplicated engine).
import std/binary

fn std_elf64_phdr_bytes() -> int = 56;
fn std_elf64_total_size(code_bytes:int) -> int =
  120 + std_max(0, code_bytes);
