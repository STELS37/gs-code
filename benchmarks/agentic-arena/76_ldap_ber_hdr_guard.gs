import std/ldap_ber_hdr

// RFC 4511 LDAPMessage BER envelope positive + fail-closed SEQUENCE tag guard.
fn solve(body_len:int, avail:int) -> int =
  let pos = ldap_validate(48, 1, body_len, avail) in
  let neg = ldap_validate(49, 1, body_len, avail) in
  (pos == 0 && neg == -1) ? (2 + body_len) : -1;
