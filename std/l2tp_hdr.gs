// std/l2tp_hdr.gs — RFC 2661 L2TPv2 Header Contract (Pure-GS)
// Validates version==2 (bits 3..0), reserved bits (0x34F0) == 0,
// computes minimum header length (6 B data, +2 B L-bit, +4 B S-bit, +2 B O-bit, +6 B control).

fn l2tp_ok() -> int = 0;
fn l2tp_err_ver() -> int = -1;
fn l2tp_err_rsv() -> int = -2;
fn l2tp_err_len() -> int = -3;

fn l2tp_min_len(flags: int) -> int =
  6 + (((flags & 16384) != 0) ? 2 : 0) +
  (((flags & 2048) != 0) ? 4 : 0) +
  (((flags & 512) != 0) ? 2 : 0);

fn l2tp_validate(flags: int, avail: int) -> int =
  (flags & 15) != 2 ? l2tp_err_ver() :
  ((flags & 13552) != 0 ? l2tp_err_rsv() :
  (avail < l2tp_min_len(flags) ? l2tp_err_len() : l2tp_ok()));
