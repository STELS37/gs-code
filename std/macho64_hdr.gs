// std/macho64_hdr.gs — Mach-O 64-bit Header (32 B) Contract (Pure-GS)
// Validates avail>=32, magic==0xFEEDFACF (4277009103), cputype in {x86_64=16777223,arm64=16777228},
// filetype in [1,11], sizeofcmds>=0 and avail>=32+sizeofcmds.

import std/hdr_status
fn macho64_validate(magic: int, cpu: int, ftype: int, szcmds: int, avail: int) -> int =
  avail < 32 ? gs_hdr_err1() :
  (magic != 4277009103 ? gs_hdr_err2() :
  ((cpu != 16777223 && cpu != 16777228) ? gs_hdr_err3() :
  ((ftype < 1 || ftype > 11) ? gs_hdr_err4() :
  ((szcmds < 0 || avail < 32 + szcmds) ? gs_hdr_err5() : gs_hdr_ok()))));
