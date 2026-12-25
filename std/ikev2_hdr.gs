// std/ikev2_hdr.gs — RFC 7296 IKEv2 28-Byte Header Contract (Pure-GS)
// Validates version==0x20 (32), exchange_type in 34..37 (SA_INIT/AUTH/CREATE_CHILD/INFO),
// and msg_len >= 28 (<= avail).

import std/hdr_status
fn ikev2_hdr_len() -> int = 28;

fn ikev2_validate(ver: int, exch_type: int, msg_len: int, avail: int) -> int =
  ver != 32 ? gs_hdr_err1() :
  ((exch_type < 34 || exch_type > 37) ? gs_hdr_err2() :
  ((msg_len < ikev2_hdr_len() || msg_len > avail) ? gs_hdr_err3() : gs_hdr_ok()));
