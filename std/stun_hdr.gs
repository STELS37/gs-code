// std/stun_hdr.gs — RFC 5389/8489 STUN 20-Byte Message Header Contract (Pure-GS)
// Validates top 2 bits of msg_type == 0, magic_cookie == 0x2112A442 (554869826),
// msg_len multiple of 4, avail >= 20 + msg_len.

import std/hdr_status
fn stun_hdr_len() -> int = 20;
fn stun_magic_cookie() -> int = 554869826;

fn stun_validate(msg_type: int, msg_len: int, cookie: int, avail: int) -> int =
  (msg_type < 0 || (msg_type & 49152) != 0) ? gs_hdr_err1() :
  (cookie != stun_magic_cookie() ? gs_hdr_err2() :
  ((msg_len < 0 || (msg_len & 3) != 0 || avail < stun_hdr_len() + msg_len) ? gs_hdr_err3() : gs_hdr_ok()));
