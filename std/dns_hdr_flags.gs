// std/dns_hdr_flags.gs — RFC 1035/6891 DNS 12-Byte Header Flags Contract (Pure-GS)
// Validates avail >= 12, opcode in {0,1,2,4,5}, Z reserved bits (bits 6..4) == 0,
// and rcode in 0..15.

import std/hdr_status
fn dns_hdr_len() -> int = 12;

fn dns_flags_validate(flags: int, avail: int) -> int =
  let opcode = (flags >> 11) & 15 in
  let z = (flags >> 4) & 7 in
  let rcode = flags & 15 in
  avail < dns_hdr_len() ? gs_hdr_err1() :
  ((opcode != 0 && opcode != 1 && opcode != 2 && opcode != 4 && opcode != 5) ? gs_hdr_err2() :
  (z != 0 ? gs_hdr_err3() :
  ((rcode < 0 || rcode > 15) ? gs_hdr_err4() : gs_hdr_ok())));
