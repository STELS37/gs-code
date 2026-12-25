// std/ldap_ber_hdr.gs — RFC 4511 LDAPMessage BER Envelope Contract (Pure-GS)
// Validates outer SEQUENCE tag (0x30=48), non-negative message_id, definite payload length <= avail.

import std/hdr_status
fn ldap_validate(outer_tag: int, msg_id: int, body_len: int, avail: int) -> int =
  outer_tag != 48 ? gs_hdr_err1() :
  (msg_id < 0 || msg_id > 2147483647 ? gs_hdr_err2() :
  ((body_len < 3 || avail < 2 + body_len) ? gs_hdr_err3() : gs_hdr_ok()));
