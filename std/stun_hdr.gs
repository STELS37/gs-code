// std/stun_hdr.gs — RFC 5389/8489 STUN 20-Byte Message Header Contract (Pure-GS)
// Validates top 2 bits of msg_type == 0, magic_cookie == 0x2112A442 (554869826),
// msg_len multiple of 4, avail >= 20 + msg_len.

fn stun_hdr_len() -> int = 20;
fn stun_magic_cookie() -> int = 554869826;
fn stun_ok() -> int = 0;
fn stun_err_type() -> int = -1;
fn stun_err_cookie() -> int = -2;
fn stun_err_len() -> int = -3;

fn stun_validate(msg_type: int, msg_len: int, cookie: int, avail: int) -> int =
  (msg_type < 0 || (msg_type & 49152) != 0) ? stun_err_type() :
  (cookie != stun_magic_cookie() ? stun_err_cookie() :
  ((msg_len < 0 || (msg_len & 3) != 0 || avail < stun_hdr_len() + msg_len) ? stun_err_len() : stun_ok()));
