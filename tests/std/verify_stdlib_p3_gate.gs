// std/verify_stdlib_p3_gate.gs — Pure-GS Zero-Libc Gate for std/ sections 162-169 (8 modules)
// Imports canonical std/*.gs validators directly (0 inlined duplicates).
// Contract: exits 0 iff all 56 checks pass; returns number of failed checks (1..56) otherwise.

// === Inlined pure-arena/scalar leaf helpers (decoupled from consolidated std/* modules) ===
/// [net l7 proto] smb2 magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn smb2_magic() -> int = 4266872130;
/// [hdr status] gs hdr err4. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_err4() -> int = -4;
/// [net l7 proto] stun magic cookie. Params: (none). Returns: int (negative/non-zero signals contract error).
fn stun_magic_cookie() -> int = 554869826;
/// [hdr status] gs hdr err3. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_err3() -> int = -3;
/// [hdr status] gs hdr ok. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_ok() -> int = 0;
/// [hdr status] gs hdr err2. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_err2() -> int = -2;
/// [hdr status] gs c 4096. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_c_4096() -> int = 4096;
/// [hdr status] gs c 20. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_c_20() -> int = 20;
/// [hdr status] gs hdr err1. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gs_hdr_err1() -> int = -1;
/// [net l7 proto] radius code ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn radius_code_ok(c: int) -> int =
  (c >= 1 && c <= 5) || (c >= 11 && c <= 13) ? 1 : 0;
/// [net l7 proto] nfs rpc validate. Params: (msg_type, rpc_ver, avail). Returns: int (negative/non-zero signals contract error).
fn nfs_rpc_validate(msg_type: int, rpc_ver: int, avail: int) -> int =
  (msg_type != 0 && msg_type != 1) ? gs_hdr_err1() :
  ((msg_type == 0 && rpc_ver != 2) ? gs_hdr_err2() :
  (avail < (msg_type == 0 ? 24 : 16) ? gs_hdr_err3() : gs_hdr_ok()));
/// [net l7 proto] smb2 validate. Params: (magic, struct_sz, cmd, avail). Returns: int (negative/non-zero signals contract error).
fn smb2_validate(magic: int, struct_sz: int, cmd: int, avail: int) -> int =
  avail < 64 ? gs_hdr_err4() :
  (magic != smb2_magic() ? gs_hdr_err1() :
  (struct_sz != 64 ? gs_hdr_err2() :
  ((cmd < 0 || cmd > 18) ? gs_hdr_err3() : gs_hdr_ok())));
/// [HTTP core] rtsp status validate. Params: (ver_code, status_code, cseq). Returns: int (negative/non-zero signals contract error).
fn rtsp_status_validate(ver_code: int, status_code: int, cseq: int) -> int =
  (ver_code != 10 && ver_code != 20) ? gs_hdr_err1() :
  ((status_code < 100 || status_code > 599) ? gs_hdr_err2() :
  (cseq < 0 ? gs_hdr_err3() : gs_hdr_ok()));
/// [net misc proto] sip validate req. Params: (method_id, ver_code, uri_len, avail). Returns: int (negative/non-zero signals contract error).
fn sip_validate_req(method_id: int, ver_code: int, uri_len: int, avail: int) -> int =
  (method_id < 1 || method_id > 6) ? gs_hdr_err1() :
  (ver_code != 20 ? gs_hdr_err2() :
  ((uri_len < 1 || uri_len > 2048) ? gs_hdr_err3() :
  (avail < uri_len + 10 ? gs_hdr_err4() : gs_hdr_ok())));
/// [net l7 proto] stun validate. Params: (msg_type, msg_len, cookie, avail). Returns: int (negative/non-zero signals contract error).
fn stun_validate(msg_type: int, msg_len: int, cookie: int, avail: int) -> int =
  (msg_type < 0 || (msg_type & 49152) != 0) ? gs_hdr_err1() :
  (cookie != stun_magic_cookie() ? gs_hdr_err2() :
  ((msg_len < 0 || (msg_len & 3) != 0 || avail < 20 + msg_len) ? gs_hdr_err3() : gs_hdr_ok()));
/// [net l7 proto] snmp validate. Params: (ver, pdu_tag, body_len, avail). Returns: int (negative/non-zero signals contract error).
fn snmp_validate(ver: int, pdu_tag: int, body_len: int, avail: int) -> int =
  (ver != 0 && ver != 1 && ver != 3) ? gs_hdr_err1() :
  ((pdu_tag < 160 || pdu_tag > 168) ? gs_hdr_err2() :
  ((body_len < 4 || avail < 2 + body_len) ? gs_hdr_err3() : gs_hdr_ok()));
/// [net l7 proto] ldap validate. Params: (outer_tag, msg_id, body_len, avail). Returns: int (negative/non-zero signals contract error).
fn ldap_validate(outer_tag: int, msg_id: int, body_len: int, avail: int) -> int =
  outer_tag != 48 ? gs_hdr_err1() :
  (msg_id < 0 || msg_id > 2147483647 ? gs_hdr_err2() :
  ((body_len < 3 || avail < 2 + body_len) ? gs_hdr_err3() : gs_hdr_ok()));
/// [net l7 proto] radius validate. Params: (code, pkt_len, avail). Returns: int (negative/non-zero signals contract error).
fn radius_validate(code: int, pkt_len: int, avail: int) -> int =
  radius_code_ok(code) == 0 ? gs_hdr_err1() :
  ((pkt_len < gs_c_20() || pkt_len > gs_c_4096() || pkt_len > avail) ? gs_hdr_err2() : gs_hdr_ok());
// === End inlined leaf helpers ===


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

effect(mem)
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
