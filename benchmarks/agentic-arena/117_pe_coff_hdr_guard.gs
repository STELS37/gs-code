import std/pe_coff_hdr

// PE/COFF header positive + fail-closed machine-type guard.
fn solve(machine:int, file_size:int) -> int =
  let pos = pe_validate_hdr(pe_mz_magic(), 128, pe_sig(), machine, 4, file_size) in
  let neg = pe_validate_hdr(pe_mz_magic(), 128, pe_sig(), 0, 4, file_size) in
  (pos == 0 && neg == -4) ? (file_size + 4) : -1;
