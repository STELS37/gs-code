// std/pe_coff_hdr.gs — PE/COFF (MZ + PE\0\0 + COFF) Structural Bounds Contract (Pure-GS)
// Validates MZ magic 0x5a4d, PE sig 0x00004550, e_lfanew bounds, machine (x86_64/i386/arm64), num_sec<=96.

fn pe_mz_magic() -> int = 23117; // 0x5a4d
fn pe_sig() -> int = 17744;      // 0x00004550 "PE\0\0"
fn pe_max_sections() -> int = 96;
fn pe_ok() -> int = 0;
fn pe_err_mz() -> int = -1;
fn pe_err_sig() -> int = -2;
fn pe_err_off() -> int = -3;
fn pe_err_machine() -> int = -4;
fn pe_err_sec() -> int = -5;

fn pe_valid_machine(m: int) -> bool =
  m == 332 || m == 34404 || m == 43620; // i386=0x014c, x86_64=0x8664, arm64=0xaa64

fn pe_validate_hdr(mz: int, e_lfanew: int, sig: int, machine: int, num_sec: int, file_size: int) -> int =
  mz != pe_mz_magic() ? pe_err_mz() :
  (e_lfanew < 64 || e_lfanew + 24 > file_size ? pe_err_off() :
  (sig != pe_sig() ? pe_err_sig() :
  (!pe_valid_machine(machine) ? pe_err_machine() :
  (num_sec < 1 || num_sec > pe_max_sections() ? pe_err_sec() : pe_ok()))));
