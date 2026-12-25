// std/ldap_ber_hdr.gs — RFC 4511 LDAPMessage BER Envelope Contract (Pure-GS)
// Validates outer SEQUENCE tag (0x30=48), non-negative message_id, definite payload length <= avail.

fn ldap_ok() -> int = 0;
fn ldap_err_tag() -> int = -1;
fn ldap_err_msgid() -> int = -2;
fn ldap_err_len() -> int = -3;

fn ldap_validate(outer_tag: int, msg_id: int, body_len: int, avail: int) -> int =
  outer_tag != 48 ? ldap_err_tag() :
  (msg_id < 0 || msg_id > 2147483647 ? ldap_err_msgid() :
  ((body_len < 3 || avail < 2 + body_len) ? ldap_err_len() : ldap_ok()));
