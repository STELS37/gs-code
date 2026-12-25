import std/pe_coff_hdr
import std/pptp_ctl_hdr

// Arena v2 expansion (924_pecoff_pptp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  pe_max_sections() + (pptp_magic() & 255) + a + b;
