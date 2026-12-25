// std/macho64_hdr.gs — Mach-O 64-bit Header (32 B) Contract (Pure-GS)
// Validates avail>=32, magic==0xFEEDFACF (4277009103), cputype in {x86_64=16777223,arm64=16777228},
// filetype in [1,11], sizeofcmds>=0 and avail>=32+sizeofcmds.

fn macho64_ok() -> int = 0;
fn macho64_err_len() -> int = -1;
fn macho64_err_magic() -> int = -2;
fn macho64_err_cpu() -> int = -3;
fn macho64_err_ftype() -> int = -4;
fn macho64_err_cmds() -> int = -5;

fn macho64_validate(magic: int, cpu: int, ftype: int, szcmds: int, avail: int) -> int =
  avail < 32 ? macho64_err_len() :
  (magic != 4277009103 ? macho64_err_magic() :
  ((cpu != 16777223 && cpu != 16777228) ? macho64_err_cpu() :
  ((ftype < 1 || ftype > 11) ? macho64_err_ftype() :
  ((szcmds < 0 || avail < 32 + szcmds) ? macho64_err_cmds() : macho64_ok()))));
