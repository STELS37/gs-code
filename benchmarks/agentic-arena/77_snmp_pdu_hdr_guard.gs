import std/snmp_pdu_hdr

// RFC 1157/3416 SNMP message header positive + fail-closed version guard.
fn solve(body_len:int, avail:int) -> int =
  let pos = snmp_validate(1, 160, body_len, avail) in
  let neg = snmp_validate(2, 160, body_len, avail) in
  (pos == 0 && neg == -1) ? (2 + body_len) : -1;
