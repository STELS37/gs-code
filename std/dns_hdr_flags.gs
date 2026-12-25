// std/dns_hdr_flags.gs — RFC 1035/6891 DNS 12-Byte Header Flags Contract (Pure-GS)
// Validates avail >= 12, opcode in {0,1,2,4,5}, Z reserved bits (bits 6..4) == 0,
// and rcode in 0..15.

fn dns_hdr_len() -> int = 12;
fn dns_ok() -> int = 0;
fn dns_err_len() -> int = -1;
fn dns_err_opcode() -> int = -2;
fn dns_err_z() -> int = -3;
fn dns_err_rcode() -> int = -4;

fn dns_flags_validate(flags: int, avail: int) -> int =
  let opcode = (flags >> 11) & 15 in
  let z = (flags >> 4) & 7 in
  let rcode = flags & 15 in
  avail < dns_hdr_len() ? dns_err_len() :
  ((opcode != 0 && opcode != 1 && opcode != 2 && opcode != 4 && opcode != 5) ? dns_err_opcode() :
  (z != 0 ? dns_err_z() :
  ((rcode < 0 || rcode > 15) ? dns_err_rcode() : dns_ok())));
