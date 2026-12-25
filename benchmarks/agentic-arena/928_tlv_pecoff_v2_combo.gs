import std/tlv_ber
import std/pe_coff_hdr

// Arena v2 expansion (928_tlv_pecoff_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ber_max_len_bytes() + ber_len_bytes_ok(a) + pe_max_sections() + a + b;
