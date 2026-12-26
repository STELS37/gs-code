import std/amqp_frame_hdr
import std/asn1_tlv_scan
import std/bgp_msg_hdr
import std/coap_hdr
import std/geneve_hdr
import std/gre_hdr
import std/grpc_length_prefix
import std/gtpv1_hdr
import std/gzip_header
import std/igmp_hdr
import std/kafka_api_hdr
import std/mqtt_fixed_hdr
import std/ntp_packet
import std/ospf_hdr
import std/protobuf_wire
import std/quic_varint_pkt
import std/rtcp_hdr
import std/rtp_hdr
import std/sctp_chunk_hdr
import std/tar_ustar_hdr
import std/tls_record_hdr
import std/vxlan_hdr
import std/wireguard_msg_hdr
import std/zip_lfh_hdr

// Pure-GS Zero-Libc verify_stdlib_wave_d3: sections 161..161 (1 secs, 81 checks)

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,51)+buf_set_byte(b,14,95)+buf_set_byte(b,15,80)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,32)) & 0 in
  let _5 = (buf_set_byte(b,20,49)+buf_set_byte(b,21,47)+buf_set_byte(b,22,49)+buf_set_byte(b,23,32)) & 0 in
  let _6 = (buf_set_byte(b,24,56)+buf_set_byte(b,25,49)+buf_set_byte(b,26,47)+buf_set_byte(b,27,56)) & 0 in
  let _7 = (buf_set_byte(b,28,49)+buf_set_byte(b,29,10)) & 0 in
  30 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,51)+buf_set_byte(b,14,95)+buf_set_byte(b,15,70)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,73)+buf_set_byte(b,18,76)+buf_set_byte(b,19,10)) & 0 in
  20 + ((_0+_1+_2+_3+_4) & 0);


fn sec_161_0() -> int =
  let p0 = (igmp_validate(17, 255, 8) == 0) ? 1 : 0 in
  let p1 = (igmp_validate(18, 0, 7) == -1) ? 1 : 0 in
  let p2 = (igmp_validate(22, 0, 7) == -1) ? 1 : 0 in
  let p3 = (igmp_validate(23, 1, 8) == -3) ? 1 : 0 in
  let p4 = (igmp_validate(34, 0, 64) == 0) ? 1 : 0 in
  let p5 = (gre_hdr_len(49152) == 8) ? 1 : 0 in
  let p6 = (gre_hdr_len(40960) == 12) ? 1 : 0 in
  let p7 = (gre_hdr_len(12288) == 12) ? 1 : 0 in
  let p8 = (gre_validate(32768, 2048, 7) == -3) ? 1 : 0 in
  let p9 = (gre_validate(8192, 2048, 8) == 0) ? 1 : 0 in
  let p10 = (sctp_chunk_padded(6) == 8) ? 1 : 0 in
  let p11 = (sctp_chunk_padded(7) == 8) ? 1 : 0 in
  let p12 = (sctp_chunk_padded(9) == 12) ? 1 : 0 in
  let p13 = (sctp_validate(65535, 65535, 4294967295, 10, 4, 16) == 0) ? 1 : 0 in
  let p14 = (sctp_validate(65536, 1, 1, 1, 4, 32) == -2) ? 1 : 0 in
  let p15 = (sctp_validate(1, 0, 1, 1, 4, 32) == -2) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15;

fn sec_161_1() -> int =
  let p0 = (vxlan_validate(8, 0, 1, 0, 1500) == 0) ? 1 : 0 in
  let p1 = (vxlan_validate(136, 0, 1, 0, 8) == -2) ? 1 : 0 in
  let p2 = (vxlan_validate(8, 255, 1, 0, 8) == -3) ? 1 : 0 in
  let p3 = (vxlan_validate(8, 0, 1, 255, 8) == -3) ? 1 : 0 in
  let p4 = (gtpv1_hdr_len(49) == 12) ? 1 : 0 in
  let p5 = (gtpv1_hdr_len(55) == 12) ? 1 : 0 in
  let p6 = (gtpv1_validate(48, 255, 0, 8) == 0) ? 1 : 0 in
  let p7 = (gtpv1_validate(48, 255, -1, 16) == -3) ? 1 : 0 in
  let p8 = (gtpv1_validate(16, 255, 0, 16) == -1) ? 1 : 0 in
  let p9 = (geneve_hdr_len(63) == 260) ? 1 : 0 in
  let p10 = (geneve_validate(63, 0, 25944, 0, 0, 259) == -5) ? 1 : 0 in
  let p11 = (geneve_validate(63, 0, 25944, 0, 0, 260) == 0) ? 1 : 0 in
  let p12 = (geneve_validate(0, 0, 65536, 1, 0, 8) == -3) ? 1 : 0 in
  let p13 = (geneve_validate(0, 0, -1, 1, 0, 8) == -3) ? 1 : 0 in
  let p14 = (ospf_validate(2, 3, 24, 0, 24) == 0) ? 1 : 0 in
  let p15 = (ospf_validate(2, 4, 65535, 2, 65535) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15;

fn sec_161_2() -> int =
  let p0 = (ospf_validate(1, 1, 44, 0, 44) == -1) ? 1 : 0 in
  let p1 = (ospf_validate(2, 1, 24, 0, 23) == -3) ? 1 : 0 in
  let p2 = (bgp_validate(1, 4096, 2, 4096) == 0) ? 1 : 0 in
  let p3 = (bgp_validate(1, 4096, 2, 4095) == -2) ? 1 : 0 in
  let p4 = (bgp_validate(1, 19, 1, 19) == 0) ? 1 : 0 in
  let p5 = (bgp_validate(-1, 19, 4, 19) == -1) ? 1 : 0 in
  let p6 = (ntp_validate(28, 15, 48) == 0) ? 1 : 0 in
  let p7 = (ntp_validate(33, 3, 48) == 0) ? 1 : 0 in
  let p8 = (ntp_validate(38, 2, 48) == 0) ? 1 : 0 in
  let p9 = (ntp_validate(35, -1, 48) == -4) ? 1 : 0 in
  let p10 = (ntp_validate(51, 1, 48) == -2) ? 1 : 0 in
  let p11 = (tar_ustar_validate(1, 1, 49, 0, 512) == 0) ? 1 : 0 in
  let p12 = (tar_ustar_validate(1, 1, 50, 0, 512) == 0) ? 1 : 0 in
  let p13 = (tar_ustar_validate(1, 1, 54, 0, 512) == 0) ? 1 : 0 in
  let p14 = (tar_ustar_validate(1, 1, 47, 0, 512) == -5) ? 1 : 0 in
  let p15 = (tar_ustar_validate(1, 1, 48, 0, 0) == -1) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15;

fn sec_161_3() -> int =
  let p0 = (zip_lfh_validate(67324752, 63, 8, 255, 255, 540) == 0) ? 1 : 0 in
  let p1 = (zip_lfh_validate(67324752, 20, 0, 255, 255, 539) == -4) ? 1 : 0 in
  let p2 = (zip_lfh_validate(0, 20, 0, 0, 0, 64) == -1) ? 1 : 0 in
  let p3 = (zip_lfh_validate(67324752, 20, 9, 0, 0, 64) == -3) ? 1 : 0 in
  let p4 = (gzip_hdr_validate(31, 139, 8, 1, 10) == 0) ? 1 : 0 in
  let p5 = (gzip_hdr_validate(31, 139, 8, 64, 10) == -4) ? 1 : 0 in
  let p6 = (gzip_hdr_validate(31, 139, 8, 224, 10) == -4) ? 1 : 0 in
  let p7 = (gzip_hdr_validate(0, 139, 8, 0, 10) == -2) ? 1 : 0 in
  let p8 = (wg_validate(3, 1, 63) == -3) ? 1 : 0 in
  let p9 = (wg_validate(2, 0, 92) == -2) ? 1 : 0 in
  let p10 = (wg_validate(4, 0, 32) == -2) ? 1 : 0 in
  let p11 = (wg_validate(-1, 1, 200) == -1) ? 1 : 0 in
  let p12 = (rtp_validate(129, 8, 16) == 0) ? 1 : 0 in
  let p13 = (rtp_validate(129, 8, 15) == -3) ? 1 : 0 in
  let p14 = (rtp_validate(0, 0, 12) == -1) ? 1 : 0 in
  let p15 = (rtcp_validate(128, 203, 0, 4) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15;

fn sec_161_4() -> int =
  let p0 = (rtcp_validate(0, 200, 6, 28) == -1) ? 1 : 0 in
  let p1 = (rtcp_validate(192, 200, 6, 28) == -1) ? 1 : 0 in
  let p2 = (mqtt_validate(224, 0, 2) == 0) ? 1 : 0 in
  let p3 = (mqtt_validate(162, 4, 6) == 0) ? 1 : 0 in
  let p4 = (mqtt_validate(160, 4, 6) == -2) ? 1 : 0 in
  let p5 = (mqtt_validate(16, 268435455, 268435457) == 0) ? 1 : 0 in
  let p6 = (mqtt_validate(16, 268435456, 268435458) == -3) ? 1 : 0 in
  let p7 = (coap_validate(112, 0, 4) == 0) ? 1 : 0 in
  let p8 = (coap_validate(192, 1, 4) == -2) ? 1 : 0 in
  let p9 = (amqp_validate(8, 0, 0, 206, 7) == -2) ? 1 : 0 in
  let p10 = (kafka_validate(8, 80, 100, 12) == 0) ? 1 : 0 in
  let p11 = (grpc_validate(1, 4194304, 4194309) == 0) ? 1 : 0 in
  let p12 = (quic_short_validate(64, 20, 22) == 0) ? 1 : 0 in
  let p13 = (tls_record_validate(22, 770, 0, 5) == 0) ? 1 : 0 in
  let p14 = (asn1_tlv_validate(48, 132, 1024, 1030) == 0) ? 1 : 0 in
  let p15 = (pb_varint_validate(18999, 0, 3) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15;

fn sec_161_5() -> int =
  let p0 = (pb_varint_validate(20000, 0, 3) == 0) ? 1 : 0 in
  p0;

fn sec_161() -> int = sec_161_0() + sec_161_1() + sec_161_2() + sec_161_3() + sec_161_4() + sec_161_5();

fn run_all() -> int =
  let s0 = sec_161() in
  (s0 == 81) ? 1 : 0;

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(1024) in
  m <= 0 ? sys_exit(1) :
  (run_all() == 1 ?
    (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
    (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit(1 + (_w & 0))));
