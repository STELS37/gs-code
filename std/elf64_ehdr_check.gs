// std/elf64_ehdr_check.gs — ELF64 Header (64 B) Contract (Pure-GS)
// Validates avail>=64, magic==0x7F454C46 (2135247942), class==2 (ELF64),
// data in {1=LE,2=BE}, ehsize==64.

fn elf64_ok() -> int = 0;
fn elf64_err_len() -> int = -1;
fn elf64_err_magic() -> int = -2;
fn elf64_err_class() -> int = -3;
fn elf64_err_data() -> int = -4;
fn elf64_err_ehsize() -> int = -5;

fn elf64_ehdr_validate(magic: int, cls: int, data: int, ehsize: int, avail: int) -> int =
  avail < 64 ? elf64_err_len() :
  (magic != 2135247942 ? elf64_err_magic() :
  (cls != 2 ? elf64_err_class() :
  ((data != 1 && data != 2) ? elf64_err_data() :
  (ehsize != 64 ? elf64_err_ehsize() : elf64_ok()))));
