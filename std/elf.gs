// Canonical GS Standard Library: std/elf (ABI v1)
// Scalar contract facade matching src/selfhost/elf.gs (no duplicated engine).
import std/binary

fn std_elf64_ehdr_bytes() -> int = 64;
fn std_elf64_phdr_bytes() -> int = 56;
fn std_elf64_header_total_bytes() -> int = 120;

fn std_elf64_total_size(code_bytes:int) -> int =
  std_elf64_header_total_bytes() + std_max(0, code_bytes);
