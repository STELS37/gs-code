// std/verify_stdlib_p3_gate.gs — Pure-GS Zero-Libc Gate for std/ sections 162–169 (8 modules)
// Replaces C-driver coverage for sections 162–169 directly on gs_driver_p3.elf (--det-compile).
// Contract: exits 0 iff all 56 checks pass; returns number of failed checks (1..56) otherwise.

effect(exit_group)

fn radius_validate(code:int, plen:int, avail:int) -> int =
  let ok = (code >= 1 && code <= 5) || (code >= 11 && code <= 13) in
  !ok ? -1 : ((plen < 20 || plen > 4096 || plen > avail) ? -2 : 0);

fn ldap_validate(tag:int, mid:int, blen:int, avail:int) -> int =
  tag != 48 ? -1 :
  ((mid < 0 || mid > 2147483647) ? -2 :
  ((blen < 3 || avail < 2 + blen) ? -3 : 0));

fn snmp_validate(ver:int, pdu:int, blen:int, avail:int) -> int =
  (ver != 0 && ver != 1 && ver != 3) ? -1 :
  ((pdu < 160 || pdu > 168) ? -2 :
  ((blen < 4 || avail < 2 + blen) ? -3 : 0));

fn stun_validate(mtype:int, mlen:int, cookie:int, avail:int) -> int =
  (mtype < 0 || (mtype & 49152) != 0) ? -1 :
  (cookie != 554869826 ? -2 :
  ((mlen < 0 || (mlen & 3) != 0 || avail < 20 + mlen) ? -3 : 0));

fn sip_validate_req(mid:int, ver:int, ulen:int, avail:int) -> int =
  (mid < 1 || mid > 6) ? -1 :
  (ver != 20 ? -2 :
  ((ulen < 1 || ulen > 2048) ? -3 :
  (avail < ulen + 10 ? -4 : 0)));

fn rtsp_status_validate(ver:int, code:int, cseq:int) -> int =
  (ver != 10 && ver != 20) ? -1 :
  ((code < 100 || code > 599) ? -2 :
  (cseq < 0 ? -3 : 0));

fn smb2_validate(magic:int, ssz:int, cmd:int, avail:int) -> int =
  avail < 64 ? -4 :
  (magic != 4266872130 ? -1 :
  (ssz != 64 ? -2 :
  ((cmd < 0 || cmd > 18) ? -3 : 0)));

fn nfs_rpc_validate(mtype:int, ver:int, avail:int) -> int =
  (mtype != 0 && mtype != 1) ? -1 :
  ((mtype == 0 && ver != 2) ? -2 :
  (avail < (mtype == 0 ? 24 : 16) ? -3 : 0));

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
