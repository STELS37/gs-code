import std/dns_hdr_flags
import std/esp_hdr
import std/l2tp_hdr
import std/ldap_ber_hdr
import std/nfs_rpc_hdr
import std/pptp_ctl_hdr
import std/radius_hdr
import std/rtsp_status
import std/sip_req_line
import std/smb2_hdr
import std/snmp_pdu_hdr
import std/stun_hdr

// Pure-GS Zero-Libc verify_stdlib_wave_d4: sections 162..173 (12 secs, 132 checks)

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,52)+buf_set_byte(b,14,95)+buf_set_byte(b,15,80)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,32)) & 0 in
  let _5 = (buf_set_byte(b,20,49)+buf_set_byte(b,21,50)+buf_set_byte(b,22,47)+buf_set_byte(b,23,49)) & 0 in
  let _6 = (buf_set_byte(b,24,50)+buf_set_byte(b,25,32)+buf_set_byte(b,26,49)+buf_set_byte(b,27,51)) & 0 in
  let _7 = (buf_set_byte(b,28,50)+buf_set_byte(b,29,47)+buf_set_byte(b,30,49)+buf_set_byte(b,31,51)) & 0 in
  let _8 = (buf_set_byte(b,32,50)+buf_set_byte(b,33,10)) & 0 in
  34 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,52)+buf_set_byte(b,14,95)+buf_set_byte(b,15,70)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,73)+buf_set_byte(b,18,76)+buf_set_byte(b,19,10)) & 0 in
  20 + ((_0+_1+_2+_3+_4) & 0);


fn sec_162() -> int =
  let p0 = (radius_validate(1, 20, 20) == 0) ? 1 : 0 in
  let p1 = (radius_validate(2, 64, 64) == 0) ? 1 : 0 in
  let p2 = (radius_validate(3, 20, 40) == 0) ? 1 : 0 in
  let p3 = (radius_validate(5, 4096, 4096) == 0) ? 1 : 0 in
  let p4 = (radius_validate(11, 20, 20) == 0) ? 1 : 0 in
  let p5 = (radius_validate(13, 20, 20) == 0) ? 1 : 0 in
  let p6 = (radius_validate(0, 20, 20) == -1) ? 1 : 0 in
  let p7 = (radius_validate(6, 20, 20) == -1) ? 1 : 0 in
  let p8 = (radius_validate(14, 20, 20) == -1) ? 1 : 0 in
  let p9 = (radius_validate(1, 19, 20) == -2) ? 1 : 0 in
  let p10 = (radius_validate(1, 4097, 4097) == -2) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_163() -> int =
  let p0 = (ldap_validate(48, 1, 3, 5) == 0) ? 1 : 0 in
  let p1 = (ldap_validate(48, 0, 10, 12) == 0) ? 1 : 0 in
  let p2 = (ldap_validate(48, 2147483647, 10, 64) == 0) ? 1 : 0 in
  let p3 = (ldap_validate(49, 1, 3, 10) == -1) ? 1 : 0 in
  let p4 = (ldap_validate(0, 1, 3, 10) == -1) ? 1 : 0 in
  let p5 = (ldap_validate(48, -1, 3, 10) == -2) ? 1 : 0 in
  let p6 = (ldap_validate(48, 2147483648, 3, 10) == -2) ? 1 : 0 in
  let p7 = (ldap_validate(48, 1, 2, 10) == -3) ? 1 : 0 in
  let p8 = (ldap_validate(48, 1, 10, 11) == -3) ? 1 : 0 in
  let p9 = (ldap_validate(48, 42, 64, 66) == 0) ? 1 : 0 in
  let p10 = (ldap_validate(48, 42, 64, 65) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_164() -> int =
  let p0 = (snmp_validate(0, 160, 4, 6) == 0) ? 1 : 0 in
  let p1 = (snmp_validate(1, 161, 16, 18) == 0) ? 1 : 0 in
  let p2 = (snmp_validate(3, 162, 32, 34) == 0) ? 1 : 0 in
  let p3 = (snmp_validate(1, 168, 4, 6) == 0) ? 1 : 0 in
  let p4 = (snmp_validate(2, 160, 4, 6) == -1) ? 1 : 0 in
  let p5 = (snmp_validate(4, 160, 4, 6) == -1) ? 1 : 0 in
  let p6 = (snmp_validate(1, 159, 4, 6) == -2) ? 1 : 0 in
  let p7 = (snmp_validate(1, 169, 4, 6) == -2) ? 1 : 0 in
  let p8 = (snmp_validate(1, 160, 3, 10) == -3) ? 1 : 0 in
  let p9 = (snmp_validate(1, 160, 10, 11) == -3) ? 1 : 0 in
  let p10 = (snmp_validate(0, 164, 8, 10) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_165() -> int =
  let p0 = (stun_validate(1, 0, 554869826, 20) == 0) ? 1 : 0 in
  let p1 = (stun_validate(257, 12, 554869826, 32) == 0) ? 1 : 0 in
  let p2 = (stun_validate(17, 8, 554869826, 64) == 0) ? 1 : 0 in
  let p3 = (stun_validate(16384, 0, 554869826, 20) == -1) ? 1 : 0 in
  let p4 = (stun_validate(32768, 0, 554869826, 20) == -1) ? 1 : 0 in
  let p5 = (stun_validate(-1, 0, 554869826, 20) == -1) ? 1 : 0 in
  let p6 = (stun_validate(1, 0, 554869827, 20) == -2) ? 1 : 0 in
  let p7 = (stun_validate(1, 0, 0, 20) == -2) ? 1 : 0 in
  let p8 = (stun_validate(1, 3, 554869826, 32) == -3) ? 1 : 0 in
  let p9 = (stun_validate(1, 12, 554869826, 31) == -3) ? 1 : 0 in
  let p10 = (stun_validate(1, -4, 554869826, 32) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_166() -> int =
  let p0 = (sip_validate_req(1, 20, 16, 26) == 0) ? 1 : 0 in
  let p1 = (sip_validate_req(6, 20, 1, 11) == 0) ? 1 : 0 in
  let p2 = (sip_validate_req(3, 20, 2048, 2058) == 0) ? 1 : 0 in
  let p3 = (sip_validate_req(0, 20, 16, 32) == -1) ? 1 : 0 in
  let p4 = (sip_validate_req(7, 20, 16, 32) == -1) ? 1 : 0 in
  let p5 = (sip_validate_req(1, 10, 16, 32) == -2) ? 1 : 0 in
  let p6 = (sip_validate_req(1, 21, 16, 32) == -2) ? 1 : 0 in
  let p7 = (sip_validate_req(1, 20, 0, 32) == -3) ? 1 : 0 in
  let p8 = (sip_validate_req(1, 20, 2049, 2060) == -3) ? 1 : 0 in
  let p9 = (sip_validate_req(1, 20, 16, 25) == -4) ? 1 : 0 in
  let p10 = (sip_validate_req(4, 20, 20, 40) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_167() -> int =
  let p0 = (rtsp_status_validate(10, 200, 1) == 0) ? 1 : 0 in
  let p1 = (rtsp_status_validate(20, 100, 0) == 0) ? 1 : 0 in
  let p2 = (rtsp_status_validate(20, 404, 10) == 0) ? 1 : 0 in
  let p3 = (rtsp_status_validate(10, 599, 999) == 0) ? 1 : 0 in
  let p4 = (rtsp_status_validate(11, 200, 1) == -1) ? 1 : 0 in
  let p5 = (rtsp_status_validate(0, 200, 1) == -1) ? 1 : 0 in
  let p6 = (rtsp_status_validate(10, 99, 1) == -2) ? 1 : 0 in
  let p7 = (rtsp_status_validate(10, 600, 1) == -2) ? 1 : 0 in
  let p8 = (rtsp_status_validate(10, 200, -1) == -3) ? 1 : 0 in
  let p9 = (rtsp_status_validate(20, 302, 5) == 0) ? 1 : 0 in
  let p10 = (rtsp_status_validate(20, 503, 0) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_168() -> int =
  let p0 = (smb2_validate(4266872130, 64, 0, 64) == 0) ? 1 : 0 in
  let p1 = (smb2_validate(4266872130, 64, 5, 128) == 0) ? 1 : 0 in
  let p2 = (smb2_validate(4266872130, 64, 18, 64) == 0) ? 1 : 0 in
  let p3 = (smb2_validate(4266872130, 64, 0, 63) == -4) ? 1 : 0 in
  let p4 = (smb2_validate(4283649346, 64, 0, 64) == -1) ? 1 : 0 in
  let p5 = (smb2_validate(0, 64, 0, 64) == -1) ? 1 : 0 in
  let p6 = (smb2_validate(4266872130, 63, 0, 64) == -2) ? 1 : 0 in
  let p7 = (smb2_validate(4266872130, 65, 0, 64) == -2) ? 1 : 0 in
  let p8 = (smb2_validate(4266872130, 64, -1, 64) == -3) ? 1 : 0 in
  let p9 = (smb2_validate(4266872130, 64, 19, 64) == -3) ? 1 : 0 in
  let p10 = (smb2_validate(4266872130, 64, 9, 256) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_169() -> int =
  let p0 = (nfs_rpc_validate(0, 2, 24) == 0) ? 1 : 0 in
  let p1 = (nfs_rpc_validate(0, 2, 128) == 0) ? 1 : 0 in
  let p2 = (nfs_rpc_validate(1, 0, 16) == 0) ? 1 : 0 in
  let p3 = (nfs_rpc_validate(1, 99, 32) == 0) ? 1 : 0 in
  let p4 = (nfs_rpc_validate(-1, 2, 24) == -1) ? 1 : 0 in
  let p5 = (nfs_rpc_validate(2, 2, 24) == -1) ? 1 : 0 in
  let p6 = (nfs_rpc_validate(0, 1, 24) == -2) ? 1 : 0 in
  let p7 = (nfs_rpc_validate(0, 3, 24) == -2) ? 1 : 0 in
  let p8 = (nfs_rpc_validate(0, 2, 23) == -3) ? 1 : 0 in
  let p9 = (nfs_rpc_validate(1, 0, 15) == -3) ? 1 : 0 in
  let p10 = (nfs_rpc_validate(0, 2, 0) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_170() -> int =
  let p0 = (dns_flags_validate(256, 12) == 0) ? 1 : 0 in
  let p1 = (dns_flags_validate(33152, 64) == 0) ? 1 : 0 in
  let p2 = (dns_flags_validate(10240, 12) == 0) ? 1 : 0 in
  let p3 = (dns_flags_validate(8192, 12) == 0) ? 1 : 0 in
  let p4 = (dns_flags_validate(4096, 12) == 0) ? 1 : 0 in
  let p5 = (dns_flags_validate(256, 11) == -1) ? 1 : 0 in
  let p6 = (dns_flags_validate(6144, 12) == -2) ? 1 : 0 in
  let p7 = (dns_flags_validate(12288, 12) == -2) ? 1 : 0 in
  let p8 = (dns_flags_validate(16, 12) == -3) ? 1 : 0 in
  let p9 = (dns_flags_validate(64, 12) == -3) ? 1 : 0 in
  let p10 = (dns_flags_validate(33167, 12) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_171() -> int =
  let p0 = (pptp_validate(12, 1, 439041101, 1, 12) == 0) ? 1 : 0 in
  let p1 = (pptp_validate(156, 1, 439041101, 15, 156) == 0) ? 1 : 0 in
  let p2 = (pptp_validate(11, 1, 439041101, 1, 64) == -1) ? 1 : 0 in
  let p3 = (pptp_validate(20, 1, 439041101, 1, 19) == -1) ? 1 : 0 in
  let p4 = (pptp_validate(12, 2, 439041101, 1, 12) == -2) ? 1 : 0 in
  let p5 = (pptp_validate(12, 0, 439041101, 1, 12) == -2) ? 1 : 0 in
  let p6 = (pptp_validate(12, 1, 439041102, 1, 12) == -3) ? 1 : 0 in
  let p7 = (pptp_validate(12, 1, 0, 1, 12) == -3) ? 1 : 0 in
  let p8 = (pptp_validate(12, 1, 439041101, 0, 12) == -4) ? 1 : 0 in
  let p9 = (pptp_validate(12, 1, 439041101, 16, 12) == -4) ? 1 : 0 in
  let p10 = (pptp_validate(32, 1, 439041101, 5, 64) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_172() -> int =
  let p0 = (l2tp_min_len(2) == 6) ? 1 : 0 in
  let p1 = (l2tp_min_len(16386) == 8) ? 1 : 0 in
  let p2 = (l2tp_min_len(18434) == 12) ? 1 : 0 in
  let p3 = (l2tp_min_len(18946) == 14) ? 1 : 0 in
  let p4 = (l2tp_validate(2, 6) == 0) ? 1 : 0 in
  let p5 = (l2tp_validate(51202, 12) == 0) ? 1 : 0 in
  let p6 = (l2tp_validate(3, 16) == -1) ? 1 : 0 in
  let p7 = (l2tp_validate(0, 16) == -1) ? 1 : 0 in
  let p8 = (l2tp_validate(18, 16) == -2) ? 1 : 0 in
  let p9 = (l2tp_validate(2050, 9) == -3) ? 1 : 0 in
  let p10 = (l2tp_validate(18946, 13) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_173() -> int =
  let p0 = (esp_validate(256, 0, 0, 8) == 0) ? 1 : 0 in
  let p1 = (esp_validate(4294967295, 16, 16, 40) == 0) ? 1 : 0 in
  let p2 = (esp_validate(255, 8, 16, 64) == -1) ? 1 : 0 in
  let p3 = (esp_validate(0, 8, 16, 64) == -1) ? 1 : 0 in
  let p4 = (esp_validate(4294967296, 8, 16, 64) == -1) ? 1 : 0 in
  let p5 = (esp_validate(256, -1, 16, 64) == -2) ? 1 : 0 in
  let p6 = (esp_validate(256, 33, 16, 64) == -2) ? 1 : 0 in
  let p7 = (esp_validate(256, 16, -1, 64) == -2) ? 1 : 0 in
  let p8 = (esp_validate(256, 16, 33, 64) == -2) ? 1 : 0 in
  let p9 = (esp_validate(256, 16, 16, 39) == -2) ? 1 : 0 in
  let p10 = (esp_validate(1000, 8, 12, 28) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn run_all() -> int =
  let s0 = sec_162() in
  let s1 = sec_163() in
  let s2 = sec_164() in
  let s3 = sec_165() in
  let s4 = sec_166() in
  let s5 = sec_167() in
  let s6 = sec_168() in
  let s7 = sec_169() in
  let s8 = sec_170() in
  let s9 = sec_171() in
  let s10 = sec_172() in
  let s11 = sec_173() in
  (s0 == 11 && s1 == 11 && s2 == 11 && s3 == 11 && s4 == 11 && s5 == 11 && s6 == 11 && s7 == 11 && s8 == 11 && s9 == 11 && s10 == 11 && s11 == 11) ? 1 : 0;

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(1024) in
  m <= 0 ? sys_exit(1) :
  (run_all() == 1 ?
    (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
    (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit(1 + (_w & 0))));
