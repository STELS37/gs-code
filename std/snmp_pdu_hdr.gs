// std/snmp_pdu_hdr.gs — RFC 1157/3416 SNMPv1/v2c/v3 Message Header Contract (Pure-GS)
// Validates version in {0=v1,1=v2c,3=v3}, PDU tag in 0xA0..0xA8 (160..168), body_len >= 4.

import std/hdr_status
fn snmp_validate(ver: int, pdu_tag: int, body_len: int, avail: int) -> int =
  (ver != 0 && ver != 1 && ver != 3) ? gs_hdr_err1() :
  ((pdu_tag < 160 || pdu_tag > 168) ? gs_hdr_err2() :
  ((body_len < 4 || avail < 2 + body_len) ? gs_hdr_err3() : gs_hdr_ok()));
