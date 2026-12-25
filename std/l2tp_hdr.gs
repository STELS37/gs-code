// std/l2tp_hdr.gs — RFC 2661 L2TPv2 Header Contract (Pure-GS)
// Validates version==2 (bits 3..0), reserved bits (0x34F0) == 0,
// computes minimum header length (6 B data, +2 B L-bit, +4 B S-bit, +2 B O-bit, +6 B control).

import std/hdr_status
fn l2tp_min_len(flags: int) -> int =
  6 + (((flags & 16384) != 0) ? 2 : 0) +
  (((flags & 2048) != 0) ? 4 : 0) +
  (((flags & 512) != 0) ? 2 : 0);

fn l2tp_validate(flags: int, avail: int) -> int =
  (flags & 15) != 2 ? gs_hdr_err1() :
  ((flags & 13552) != 0 ? gs_hdr_err2() :
  (avail < l2tp_min_len(flags) ? gs_hdr_err3() : gs_hdr_ok()));
