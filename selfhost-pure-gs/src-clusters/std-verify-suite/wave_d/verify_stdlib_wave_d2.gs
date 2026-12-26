import std/amqp_frame_hdr
import std/asn1_tlv_scan
import std/coap_hdr
import std/grpc_length_prefix
import std/kafka_api_hdr
import std/protobuf_wire
import std/quic_varint_pkt
import std/tls_record_hdr

// Pure-GS Zero-Libc verify_stdlib_wave_d2: sections 153..160 (8 secs, 80 checks)

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,50)+buf_set_byte(b,14,95)+buf_set_byte(b,15,80)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,32)) & 0 in
  let _5 = (buf_set_byte(b,20,56)+buf_set_byte(b,21,47)+buf_set_byte(b,22,56)+buf_set_byte(b,23,32)) & 0 in
  let _6 = (buf_set_byte(b,24,56)+buf_set_byte(b,25,48)+buf_set_byte(b,26,47)+buf_set_byte(b,27,56)) & 0 in
  let _7 = (buf_set_byte(b,28,48)+buf_set_byte(b,29,10)) & 0 in
  30 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,50)+buf_set_byte(b,14,95)+buf_set_byte(b,15,70)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,73)+buf_set_byte(b,18,76)+buf_set_byte(b,19,10)) & 0 in
  20 + ((_0+_1+_2+_3+_4) & 0);


fn sec_153() -> int =
  let p0 = (coap_validate(64, 1, 4) == 0) ? 1 : 0 in
  let p1 = (coap_validate(72, 2, 12) == 0) ? 1 : 0 in
  let p2 = (coap_validate(82, 69, 6) == 0) ? 1 : 0 in
  let p3 = (coap_validate(0, 1, 8) == -2) ? 1 : 0 in
  let p4 = (coap_validate(128, 1, 8) == -2) ? 1 : 0 in
  let p5 = (coap_validate(73, 1, 16) == -3) ? 1 : 0 in
  let p6 = (coap_validate(64, -1, 4) == -4) ? 1 : 0 in
  let p7 = (coap_validate(64, 256, 4) == -4) ? 1 : 0 in
  let p8 = (coap_validate(64, 1, 3) == -1) ? 1 : 0 in
  let p9 = (coap_validate(68, 1, 7) == -1) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_154() -> int =
  let p0 = (amqp_validate(1, 1, 12, 206, 20) == 0) ? 1 : 0 in
  let p1 = (amqp_validate(2, 1, 14, 206, 22) == 0) ? 1 : 0 in
  let p2 = (amqp_validate(3, 1, 64, 206, 72) == 0) ? 1 : 0 in
  let p3 = (amqp_validate(8, 0, 0, 206, 8) == 0) ? 1 : 0 in
  let p4 = (amqp_validate(4, 1, 0, 206, 8) == -1) ? 1 : 0 in
  let p5 = (amqp_validate(8, 1, 0, 206, 8) == -4) ? 1 : 0 in
  let p6 = (amqp_validate(8, 0, 1, 206, 9) == -4) ? 1 : 0 in
  let p7 = (amqp_validate(1, 1, -1, 206, 8) == -2) ? 1 : 0 in
  let p8 = (amqp_validate(1, 1, 10, 206, 17) == -2) ? 1 : 0 in
  let p9 = (amqp_validate(1, 1, 0, 207, 8) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_155() -> int =
  let p0 = (kafka_validate(8, 0, 0, 12) == 0) ? 1 : 0 in
  let p1 = (kafka_validate(64, 3, 2, 68) == 0) ? 1 : 0 in
  let p2 = (kafka_validate(104857600, 1, 12, 104857604) == 0) ? 1 : 0 in
  let p3 = (kafka_validate(7, 0, 0, 64) == -1) ? 1 : 0 in
  let p4 = (kafka_validate(104857601, 0, 0, 104857605) == -1) ? 1 : 0 in
  let p5 = (kafka_validate(12, 0, 0, 15) == -1) ? 1 : 0 in
  let p6 = (kafka_validate(12, -1, 0, 16) == -2) ? 1 : 0 in
  let p7 = (kafka_validate(12, 81, 0, 16) == -2) ? 1 : 0 in
  let p8 = (kafka_validate(12, 0, -1, 16) == -3) ? 1 : 0 in
  let p9 = (kafka_validate(12, 80, 0, 16) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_156() -> int =
  let p0 = (grpc_validate(0, 0, 5) == 0) ? 1 : 0 in
  let p1 = (grpc_validate(1, 100, 105) == 0) ? 1 : 0 in
  let p2 = (grpc_validate(0, 4194304, 4194309) == 0) ? 1 : 0 in
  let p3 = (grpc_validate(2, 0, 5) == -1) ? 1 : 0 in
  let p4 = (grpc_validate(-1, 0, 5) == -1) ? 1 : 0 in
  let p5 = (grpc_validate(0, -1, 5) == -2) ? 1 : 0 in
  let p6 = (grpc_validate(0, 4194305, 4194310) == -2) ? 1 : 0 in
  let p7 = (grpc_validate(0, 0, 4) == -2) ? 1 : 0 in
  let p8 = (grpc_validate(0, 10, 14) == -2) ? 1 : 0 in
  let p9 = (grpc_validate(1, 1, 6) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_157() -> int =
  let p0 = (quic_short_validate(64, 8, 10) == 0) ? 1 : 0 in
  let p1 = (quic_short_validate(67, 20, 25) == 0) ? 1 : 0 in
  let p2 = (quic_short_validate(65, 0, 3) == 0) ? 1 : 0 in
  let p3 = (quic_short_validate(192, 8, 16) == -1) ? 1 : 0 in
  let p4 = (quic_short_validate(0, 8, 16) == -2) ? 1 : 0 in
  let p5 = (quic_short_validate(64, -1, 16) == -3) ? 1 : 0 in
  let p6 = (quic_short_validate(64, 21, 30) == -3) ? 1 : 0 in
  let p7 = (quic_short_validate(64, 8, 9) == -5) ? 1 : 0 in
  let p8 = (quic_short_validate(67, 8, 12) == -5) ? 1 : 0 in
  let p9 = (quic_short_validate(66, 4, 8) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_158() -> int =
  let p0 = (tls_record_validate(20, 771, 1, 6) == 0) ? 1 : 0 in
  let p1 = (tls_record_validate(21, 771, 2, 7) == 0) ? 1 : 0 in
  let p2 = (tls_record_validate(22, 769, 512, 517) == 0) ? 1 : 0 in
  let p3 = (tls_record_validate(23, 771, 16640, 16645) == 0) ? 1 : 0 in
  let p4 = (tls_record_validate(19, 771, 1, 6) == -1) ? 1 : 0 in
  let p5 = (tls_record_validate(24, 771, 1, 6) == -1) ? 1 : 0 in
  let p6 = (tls_record_validate(22, 768, 1, 6) == -2) ? 1 : 0 in
  let p7 = (tls_record_validate(22, 772, 1, 6) == -2) ? 1 : 0 in
  let p8 = (tls_record_validate(23, 771, 16641, 16646) == -3) ? 1 : 0 in
  let p9 = (tls_record_validate(22, 771, 10, 14) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_159() -> int =
  let p0 = (asn1_tlv_validate(48, 10, 10, 12) == 0) ? 1 : 0 in
  let p1 = (asn1_tlv_validate(4, 129, 200, 203) == 0) ? 1 : 0 in
  let p2 = (asn1_tlv_validate(48, 130, 512, 516) == 0) ? 1 : 0 in
  let p3 = (asn1_tlv_validate(0, 0, 0, 2) == -1) ? 1 : 0 in
  let p4 = (asn1_tlv_validate(255, 0, 0, 2) == -1) ? 1 : 0 in
  let p5 = (asn1_tlv_validate(48, 128, 0, 8) == -2) ? 1 : 0 in
  let p6 = (asn1_tlv_validate(48, 255, 0, 8) == -2) ? 1 : 0 in
  let p7 = (asn1_tlv_validate(48, 133, 1, 16) == -2) ? 1 : 0 in
  let p8 = (asn1_tlv_validate(48, 10, 10, 11) == -3) ? 1 : 0 in
  let p9 = (asn1_tlv_validate(48, 130, 10, 13) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn sec_160() -> int =
  let p0 = (pb_varint_validate(1, 0, 1) == 0) ? 1 : 0 in
  let p1 = (pb_varint_validate(15, 2, 1) == 0) ? 1 : 0 in
  let p2 = (pb_varint_validate(536870911, 5, 5) == 0) ? 1 : 0 in
  let p3 = (pb_varint_validate(1, 1, 10) == 0) ? 1 : 0 in
  let p4 = (pb_varint_validate(1, 3, 1) == -1) ? 1 : 0 in
  let p5 = (pb_varint_validate(1, 6, 1) == -1) ? 1 : 0 in
  let p6 = (pb_varint_validate(0, 0, 1) == -2) ? 1 : 0 in
  let p7 = (pb_varint_validate(19000, 0, 3) == -2) ? 1 : 0 in
  let p8 = (pb_varint_validate(19999, 0, 3) == -2) ? 1 : 0 in
  let p9 = (pb_varint_validate(1, 0, 11) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;

fn run_all() -> int =
  let s0 = sec_153() in
  let s1 = sec_154() in
  let s2 = sec_155() in
  let s3 = sec_156() in
  let s4 = sec_157() in
  let s5 = sec_158() in
  let s6 = sec_159() in
  let s7 = sec_160() in
  (s0 == 10 && s1 == 10 && s2 == 10 && s3 == 10 && s4 == 10 && s5 == 10 && s6 == 10 && s7 == 10) ? 1 : 0;

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(1024) in
  m <= 0 ? sys_exit(1) :
  (run_all() == 1 ?
    (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
    (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit(1 + (_w & 0))));
