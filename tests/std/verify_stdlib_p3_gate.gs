import std/radius_hdr
import std/ldap_ber_hdr
import std/snmp_pdu_hdr
import std/stun_hdr
import std/sip_req_line
import std/rtsp_status
import std/smb2_hdr
import std/nfs_rpc_hdr
// std/verify_stdlib_p3_gate.gs — Pure-GS Zero-Libc Gate for std/ sections 162-169 (8 modules)
// Imports canonical std/*.gs validators directly (0 inlined duplicates).
// Contract: exits 0 iff all 56 checks pass; returns number of failed checks (1..56) otherwise.

effect(exit_group)

fn run_p3_a() -> int =
  let c1 = (radius_validate(1, 20, 20) == 0 ? 1 : 0) + (radius_validate(13, 4096, 4096) == 0 ? 1 : 0) +
           (radius_validate(0, 20, 20) == -1 ? 1 : 0) + (radius_validate(6, 20, 20) == -1 ? 1 : 0) +
           (radius_validate(14, 20, 20) == -1 ? 1 : 0) + (radius_validate(1, 19, 20) == -2 ? 1 : 0) +
           (radius_validate(1, 4097, 5000) == -2 ? 1 : 0) in
  let c2 = (ldap_validate(48, 0, 3, 5) == 0 ? 1 : 0) + (ldap_validate(48, 2147483647, 10, 12) == 0 ? 1 : 0) +
           (ldap_validate(49, 1, 3, 5) == -1 ? 1 : 0) + (ldap_validate(48, -1, 3, 5) == -2 ? 1 : 0) +
           (ldap_validate(48, 2147483648, 3, 5) == -2 ? 1 : 0) + (ldap_validate(48, 1, 2, 5) == -3 ? 1 : 0) +
           (ldap_validate(48, 1, 4, 5) == -3 ? 1 : 0) in
  let c3 = (snmp_validate(0, 160, 4, 6) == 0 ? 1 : 0) + (snmp_validate(1, 165, 4, 6) == 0 ? 1 : 0) +
           (snmp_validate(3, 168, 4, 6) == 0 ? 1 : 0) + (snmp_validate(2, 160, 4, 6) == -1 ? 1 : 0) +
           (snmp_validate(0, 159, 4, 6) == -2 ? 1 : 0) + (snmp_validate(0, 169, 4, 6) == -2 ? 1 : 0) +
           (snmp_validate(0, 160, 4, 5) == -3 ? 1 : 0) in
  let c4 = (stun_validate(1, 0, 554869826, 20) == 0 ? 1 : 0) + (stun_validate(257, 16, 554869826, 36) == 0 ? 1 : 0) +
           (stun_validate(-1, 0, 554869826, 20) == -1 ? 1 : 0) + (stun_validate(16384, 0, 554869826, 20) == -1 ? 1 : 0) +
           (stun_validate(1, 0, 554869825, 20) == -2 ? 1 : 0) + (stun_validate(1, 3, 554869826, 24) == -3 ? 1 : 0) +
           (stun_validate(1, 4, 554869826, 23) == -3 ? 1 : 0) in
  c1 + c2 + c3 + c4;

fn run_p3_b() -> int =
  let c5 = (sip_validate_req(1, 20, 1, 11) == 0 ? 1 : 0) + (sip_validate_req(6, 20, 2048, 2058) == 0 ? 1 : 0) +
           (sip_validate_req(0, 20, 1, 11) == -1 ? 1 : 0) + (sip_validate_req(7, 20, 1, 11) == -1 ? 1 : 0) +
           (sip_validate_req(1, 11, 1, 11) == -2 ? 1 : 0) + (sip_validate_req(1, 20, 0, 20) == -3 ? 1 : 0) +
           (sip_validate_req(1, 20, 10, 19) == -4 ? 1 : 0) in
  let c6 = (rtsp_status_validate(10, 200, 0) == 0 ? 1 : 0) + (rtsp_status_validate(20, 404, 99) == 0 ? 1 : 0) +
           (rtsp_status_validate(11, 200, 0) == -1 ? 1 : 0) + (rtsp_status_validate(10, 99, 0) == -2 ? 1 : 0) +
           (rtsp_status_validate(10, 600, 0) == -2 ? 1 : 0) + (rtsp_status_validate(10, 200, -1) == -3 ? 1 : 0) +
           (rtsp_status_validate(20, 599, 1) == 0 ? 1 : 0) in
  let c7 = (smb2_validate(4266872130, 64, 0, 64) == 0 ? 1 : 0) + (smb2_validate(4266872130, 64, 18, 128) == 0 ? 1 : 0) +
           (smb2_validate(4266872130, 64, 0, 63) == -4 ? 1 : 0) + (smb2_validate(4266872131, 64, 0, 64) == -1 ? 1 : 0) +
           (smb2_validate(4266872130, 65, 0, 64) == -2 ? 1 : 0) + (smb2_validate(4266872130, 64, -1, 64) == -3 ? 1 : 0) +
           (smb2_validate(4266872130, 64, 19, 64) == -3 ? 1 : 0) in
  let c8 = (nfs_rpc_validate(0, 2, 24) == 0 ? 1 : 0) + (nfs_rpc_validate(1, 0, 16) == 0 ? 1 : 0) +
           (nfs_rpc_validate(2, 2, 24) == -1 ? 1 : 0) + (nfs_rpc_validate(-1, 2, 24) == -1 ? 1 : 0) +
           (nfs_rpc_validate(0, 1, 24) == -2 ? 1 : 0) + (nfs_rpc_validate(0, 2, 23) == -3 ? 1 : 0) +
           (nfs_rpc_validate(1, 0, 15) == -3 ? 1 : 0) in
  c5 + c6 + c7 + c8;

fn main_p3_gate(x:int) -> int =
  let total = run_p3_a() + run_p3_b() in
  let expected = 56 in
  sys_exit(total == expected ? 0 : (expected - total));
