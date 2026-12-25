// std/snmp_pdu_hdr.gs — RFC 1157/3416 SNMPv1/v2c/v3 Message Header Contract (Pure-GS)
// Validates version in {0=v1,1=v2c,3=v3}, PDU tag in 0xA0..0xA8 (160..168), body_len >= 4.

fn snmp_ok() -> int = 0;
fn snmp_err_ver() -> int = -1;
fn snmp_err_pdu() -> int = -2;
fn snmp_err_len() -> int = -3;

fn snmp_validate(ver: int, pdu_tag: int, body_len: int, avail: int) -> int =
  (ver != 0 && ver != 1 && ver != 3) ? snmp_err_ver() :
  ((pdu_tag < 160 || pdu_tag > 168) ? snmp_err_pdu() :
  ((body_len < 4 || avail < 2 + body_len) ? snmp_err_len() : snmp_ok()));
