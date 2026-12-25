import std/sip_req_line
import std/snmp_pdu_hdr

// Arena v2 milestone (987_sip_snmp_r2_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  sip_validate_req(1, 20, a, b) + snmp_validate(3, 160, a, b) + a + b;
