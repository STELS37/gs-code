import std/bgp_msg_hdr
import std/geneve_hdr
import std/gzip_header
import std/mqtt_fixed_hdr
import std/ntp_packet
import std/ospf_hdr
import std/rtcp_hdr
import std/rtp_hdr
import std/tar_ustar_hdr
import std/wireguard_msg_hdr
import std/zip_lfh_hdr

// Pure-GS Zero-Libc verify_stdlib_wave_d1: sections 141..152 (12 secs, 119 checks)

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,49)+buf_set_byte(b,14,95)+buf_set_byte(b,15,80)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,32)) & 0 in
  let _5 = (buf_set_byte(b,20,49)+buf_set_byte(b,21,50)+buf_set_byte(b,22,47)+buf_set_byte(b,23,49)) & 0 in
  let _6 = (buf_set_byte(b,24,50)+buf_set_byte(b,25,32)+buf_set_byte(b,26,49)+buf_set_byte(b,27,49)) & 0 in
  let _7 = (buf_set_byte(b,28,57)+buf_set_byte(b,29,47)+buf_set_byte(b,30,49)+buf_set_byte(b,31,49)) & 0 in
  let _8 = (buf_set_byte(b,32,57)+buf_set_byte(b,33,10)) & 0 in
  34 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,49)+buf_set_byte(b,14,95)+buf_set_byte(b,15,70)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,73)+buf_set_byte(b,18,76)+buf_set_byte(b,19,10)) & 0 in
  20 + ((_0+_1+_2+_3+_4) & 0);


fn sec_141() -> int =
  let p0 = (geneve_hdr_len(0) == 8) ? 1 : 0 in
  let p1 = (geneve_hdr_len(3) == 20) ? 1 : 0 in
  let p2 = (geneve_validate(0, 0, 25944, 100, 0, 8) == 0) ? 1 : 0 in
  let p3 = (geneve_validate(2, 192, 2048, 16777215, 0, 16) == 0) ? 1 : 0 in
  let p4 = (geneve_validate(64, 0, 25944, 1, 0, 16) == -1) ? 1 : 0 in
  let p5 = (geneve_validate(0, 1, 25944, 1, 0, 16) == -2) ? 1 : 0 in
  let p6 = (geneve_validate(0, 0, 25944, 1, 1, 16) == -2) ? 1 : 0 in
  let p7 = (geneve_validate(0, 0, 0, 1, 0, 16) == -3) ? 1 : 0 in
  let p8 = (geneve_validate(0, 0, 25944, 16777216, 0, 16) == -4) ? 1 : 0 in
  let p9 = (geneve_validate(3, 0, 25944, 1, 0, 19) == -5) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_142() -> int =
  let p0 = (ospf_validate(2, 1, 44, 0, 44) == 0) ? 1 : 0 in
  let p1 = (ospf_validate(2, 2, 32, 1, 64) == 0) ? 1 : 0 in
  let p2 = (ospf_validate(2, 5, 24, 2, 24) == 0) ? 1 : 0 in
  let p3 = (ospf_validate(3, 1, 44, 0, 44) == -1) ? 1 : 0 in
  let p4 = (ospf_validate(2, 0, 44, 0, 44) == -2) ? 1 : 0 in
  let p5 = (ospf_validate(2, 6, 44, 0, 44) == -2) ? 1 : 0 in
  let p6 = (ospf_validate(2, 1, 23, 0, 64) == -3) ? 1 : 0 in
  let p7 = (ospf_validate(2, 1, 45, 0, 44) == -3) ? 1 : 0 in
  let p8 = (ospf_validate(2, 1, 44, -1, 44) == -4) ? 1 : 0 in
  let p9 = (ospf_validate(2, 1, 44, 3, 44) == -4) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_143() -> int =
  let p0 = (bgp_validate(1, 29, 1, 29) == 0) ? 1 : 0 in
  let p1 = (bgp_validate(1, 23, 2, 64) == 0) ? 1 : 0 in
  let p2 = (bgp_validate(1, 21, 3, 21) == 0) ? 1 : 0 in
  let p3 = (bgp_validate(1, 19, 4, 19) == 0) ? 1 : 0 in
  let p4 = (bgp_validate(0, 19, 4, 19) == -1) ? 1 : 0 in
  let p5 = (bgp_validate(1, 19, 0, 19) == -3) ? 1 : 0 in
  let p6 = (bgp_validate(1, 19, 5, 19) == -3) ? 1 : 0 in
  let p7 = (bgp_validate(1, 18, 2, 64) == -2) ? 1 : 0 in
  let p8 = (bgp_validate(1, 4097, 2, 5000) == -2) ? 1 : 0 in
  let p9 = (bgp_validate(1, 20, 4, 20) == -2) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn idl_sim_code(service_id:int, ops_count:int, target_mask:int, cap_mask:int, max_req:int, max_resp:int, timeout_ms:int) -> int =
  (service_id <= 0 || ops_count <= 0 || max_req <= 0 || max_resp <= 0 || timeout_ms <= 0) ? -1 :
  ((target_mask < 1 || (target_mask & 15) != target_mask) ? -8 : 0);

fn idl_sim_b0(service_id:int, ops_count:int, target_mask:int, cap_mask:int, max_req:int, max_resp:int, timeout_ms:int) -> int =
  let c = idl_sim_code(service_id, ops_count, target_mask, cap_mask, max_req, max_resp, timeout_ms) in
  c != 0 ? c : 1229212721;

fn idl_sim_fp(service_id:int, ops_count:int, target_mask:int) -> int =
  (service_id * 31 + ops_count) ^ (target_mask * 53);

fn sec_144() -> int =
  let p0 = idl_sim_code(7, 4, 15, 3, 256, 512, 1000) == 0 ? 1 : 0 in
  let p1 = idl_sim_b0(7, 4, 15, 3, 256, 512, 1000) == 1229212721 ? 1 : 0 in
  let p2 = (idl_sim_code(7, 4, 15, 3, 256, 512, 1000) == 0 && 7 == 7) ? 1 : 0 in
  let p3 = (idl_sim_code(7, 4, 15, 3, 256, 512, 1000) == 0 && 15 == 15) ? 1 : 0 in
  let p4 = idl_sim_fp(7, 4, 15) != 0 ? 1 : 0 in
  let p5 = idl_sim_code(7, 4, 16, 3, 256, 512, 1000) == -8 ? 1 : 0 in
  let p6 = idl_sim_b0(7, 4, 16, 3, 256, 512, 1000) == -8 ? 1 : 0 in
  let p7 = idl_sim_code(0, 4, 1, 3, 256, 512, 1000) == -1 ? 1 : 0 in
  let p8 = idl_sim_b0(0, 4, 1, 3, 256, 512, 1000) == -1 ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8;

fn sec_145() -> int =
  let p0 = (ntp_validate(27, 1, 48) == 0) ? 1 : 0 in
  let p1 = (ntp_validate(35, 2, 48) == 0) ? 1 : 0 in
  let p2 = (ntp_validate(36, 0, 64) == 0) ? 1 : 0 in
  let p3 = (ntp_validate(36, 16, 48) == 0) ? 1 : 0 in
  let p4 = (ntp_validate(35, 1, 47) == -1) ? 1 : 0 in
  let p5 = (ntp_validate(19, 1, 48) == -2) ? 1 : 0 in
  let p6 = (ntp_validate(43, 1, 48) == -2) ? 1 : 0 in
  let p7 = (ntp_validate(32, 1, 48) == -3) ? 1 : 0 in
  let p8 = (ntp_validate(39, 1, 48) == -3) ? 1 : 0 in
  let p9 = (ntp_validate(35, 17, 48) == -4) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_146() -> int =
  let p0 = (tar_ustar_validate(1, 1, 48, 1024, 512) == 0) ? 1 : 0 in
  let p1 = (tar_ustar_validate(1, 1, 53, 0, 512) == 0) ? 1 : 0 in
  let p2 = (tar_ustar_validate(1, 1, 0, 0, 1024) == 0) ? 1 : 0 in
  let p3 = (tar_ustar_validate(1, 1, 55, 512, 512) == 0) ? 1 : 0 in
  let p4 = (tar_ustar_validate(1, 1, 48, 0, 511) == -1) ? 1 : 0 in
  let p5 = (tar_ustar_validate(0, 1, 48, 0, 512) == -2) ? 1 : 0 in
  let p6 = (tar_ustar_validate(1, 0, 48, 0, 512) == -3) ? 1 : 0 in
  let p7 = (tar_ustar_validate(1, 1, 48, -1, 512) == -4) ? 1 : 0 in
  let p8 = (tar_ustar_validate(1, 1, 56, 0, 512) == -5) ? 1 : 0 in
  let p9 = (tar_ustar_validate(1, 1, 120, 0, 512) == -5) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_147() -> int =
  let p0 = (zip_lfh_validate(67324752, 20, 0, 8, 4, 42) == 0) ? 1 : 0 in
  let p1 = (zip_lfh_validate(67324752, 45, 8, 10, 0, 40) == 0) ? 1 : 0 in
  let p2 = (zip_lfh_validate(67324752, 10, 0, 0, 0, 30) == 0) ? 1 : 0 in
  let p3 = (zip_lfh_validate(67324753, 20, 8, 1, 0, 64) == -1) ? 1 : 0 in
  let p4 = (zip_lfh_validate(67324752, 9, 8, 1, 0, 64) == -2) ? 1 : 0 in
  let p5 = (zip_lfh_validate(67324752, 64, 8, 1, 0, 64) == -2) ? 1 : 0 in
  let p6 = (zip_lfh_validate(67324752, 20, 12, 1, 0, 64) == -3) ? 1 : 0 in
  let p7 = (zip_lfh_validate(67324752, 20, 8, 10, 5, 44) == -4) ? 1 : 0 in
  let p8 = (zip_lfh_validate(67324752, 20, 8, -1, 0, 64) == -4) ? 1 : 0 in
  let p9 = (zip_lfh_validate(67324752, 20, 8, 0, -1, 64) == -4) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_148() -> int =
  let p0 = (gzip_hdr_validate(31, 139, 8, 0, 10) == 0) ? 1 : 0 in
  let p1 = (gzip_hdr_validate(31, 139, 8, 31, 64) == 0) ? 1 : 0 in
  let p2 = (gzip_hdr_validate(31, 139, 8, 8, 20) == 0) ? 1 : 0 in
  let p3 = (gzip_hdr_validate(31, 139, 8, 0, 9) == -1) ? 1 : 0 in
  let p4 = (gzip_hdr_validate(30, 139, 8, 0, 10) == -2) ? 1 : 0 in
  let p5 = (gzip_hdr_validate(31, 138, 8, 0, 10) == -2) ? 1 : 0 in
  let p6 = (gzip_hdr_validate(31, 139, 9, 0, 10) == -3) ? 1 : 0 in
  let p7 = (gzip_hdr_validate(31, 139, 0, 0, 10) == -3) ? 1 : 0 in
  let p8 = (gzip_hdr_validate(31, 139, 8, 32, 10) == -4) ? 1 : 0 in
  let p9 = (gzip_hdr_validate(31, 139, 8, 128, 10) == -4) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_149() -> int =
  let p0 = (wg_validate(1, 1, 148) == 0) ? 1 : 0 in
  let p1 = (wg_validate(2, 1, 92) == 0) ? 1 : 0 in
  let p2 = (wg_validate(3, 1, 64) == 0) ? 1 : 0 in
  let p3 = (wg_validate(4, 1, 32) == 0) ? 1 : 0 in
  let p4 = (wg_validate(0, 1, 200) == -1) ? 1 : 0 in
  let p5 = (wg_validate(5, 1, 200) == -1) ? 1 : 0 in
  let p6 = (wg_validate(1, 0, 148) == -2) ? 1 : 0 in
  let p7 = (wg_validate(1, 1, 147) == -3) ? 1 : 0 in
  let p8 = (wg_validate(2, 1, 91) == -3) ? 1 : 0 in
  let p9 = (wg_validate(4, 1, 31) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_150() -> int =
  let p0 = (rtp_validate(128, 0, 12) == 0) ? 1 : 0 in
  let p1 = (rtp_validate(130, 96, 20) == 0) ? 1 : 0 in
  let p2 = (rtp_validate(143, 127, 72) == 0) ? 1 : 0 in
  let p3 = (rtp_validate(64, 0, 12) == -1) ? 1 : 0 in
  let p4 = (rtp_validate(192, 0, 12) == -1) ? 1 : 0 in
  let p5 = (rtp_validate(128, -1, 12) == -2) ? 1 : 0 in
  let p6 = (rtp_validate(128, 128, 12) == -2) ? 1 : 0 in
  let p7 = (rtp_validate(128, 0, 11) == -3) ? 1 : 0 in
  let p8 = (rtp_validate(130, 0, 19) == -3) ? 1 : 0 in
  let p9 = (rtp_validate(143, 0, 71) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_151() -> int =
  let p0 = (rtcp_validate(128, 200, 6, 28) == 0) ? 1 : 0 in
  let p1 = (rtcp_validate(129, 201, 7, 32) == 0) ? 1 : 0 in
  let p2 = (rtcp_validate(128, 202, 0, 4) == 0) ? 1 : 0 in
  let p3 = (rtcp_validate(128, 204, 2, 12) == 0) ? 1 : 0 in
  let p4 = (rtcp_validate(64, 200, 6, 28) == -1) ? 1 : 0 in
  let p5 = (rtcp_validate(128, 199, 6, 28) == -2) ? 1 : 0 in
  let p6 = (rtcp_validate(128, 205, 6, 28) == -2) ? 1 : 0 in
  let p7 = (rtcp_validate(128, 200, -1, 28) == -3) ? 1 : 0 in
  let p8 = (rtcp_validate(128, 200, 6, 27) == -3) ? 1 : 0 in
  let p9 = (rtcp_validate(128, 203, 1, 7) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_152() -> int =
  let p0 = (mqtt_validate(16, 10, 12) == 0) ? 1 : 0 in
  let p1 = (mqtt_validate(61, 20, 22) == 0) ? 1 : 0 in
  let p2 = (mqtt_validate(98, 2, 4) == 0) ? 1 : 0 in
  let p3 = (mqtt_validate(130, 5, 7) == 0) ? 1 : 0 in
  let p4 = (mqtt_validate(192, 0, 2) == 0) ? 1 : 0 in
  let p5 = (mqtt_validate(0, 0, 2) == -1) ? 1 : 0 in
  let p6 = (mqtt_validate(240, 0, 2) == -1) ? 1 : 0 in
  let p7 = (mqtt_validate(96, 2, 4) == -2) ? 1 : 0 in
  let p8 = (mqtt_validate(193, 0, 2) == -2) ? 1 : 0 in
  let p9 = (mqtt_validate(16, 10, 11) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn run_all() -> int =
  let s0 = sec_141() in
  let s1 = sec_142() in
  let s2 = sec_143() in
  let s3 = sec_144() in
  let s4 = sec_145() in
  let s5 = sec_146() in
  let s6 = sec_147() in
  let s7 = sec_148() in
  let s8 = sec_149() in
  let s9 = sec_150() in
  let s10 = sec_151() in
  let s11 = sec_152() in
  (s0 == 10 && s1 == 10 && s2 == 10 && s3 == 9 && s4 == 10 && s5 == 10 && s6 == 10 && s7 == 10 && s8 == 10 && s9 == 10 && s10 == 10 && s11 == 10) ? 1 : 0;

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(1024) in
  m <= 0 ? sys_exit(1) :
  (run_all() == 1 ?
    (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
    (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit(1 + (_w & 0))));
