// std/elf64_ehdr_check.gs — ELF64 Header (64 B) Contract (Pure-GS)
// Validates avail>=64, magic==0x7F454C46 (2135247942), class==2 (ELF64),
// data in {1=LE,2=BE}, ehsize==64.

import std/hdr_status
fn elf64_ehdr_validate(magic: int, cls: int, data: int, ehsize: int, avail: int) -> int =
  avail < 64 ? gs_hdr_err1() :
  (magic != 2135247942 ? gs_hdr_err2() :
  (cls != 2 ? gs_hdr_err3() :
  ((data != 1 && data != 2) ? gs_hdr_err4() :
  (ehsize != 64 ? gs_hdr_err5() : gs_hdr_ok()))));
