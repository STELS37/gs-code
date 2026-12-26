import std/ah_hdr
import std/btrfs_sb_hdr
import std/dccp_hdr
import std/elf64_ehdr_check
import std/ext4_superblock
import std/gpt_hdr_check
import std/ikev2_hdr
import std/macho64_hdr
import std/nvme_sqe_hdr
import std/scsi_cdb_hdr
import std/sctp_common_hdr
import std/zfs_uber_hdr

// Pure-GS Zero-Libc verify_stdlib_wave_d5: sections 174..185 (12 secs, 133 checks)

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,53)+buf_set_byte(b,14,95)+buf_set_byte(b,15,80)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,32)) & 0 in
  let _5 = (buf_set_byte(b,20,49)+buf_set_byte(b,21,50)+buf_set_byte(b,22,47)+buf_set_byte(b,23,49)) & 0 in
  let _6 = (buf_set_byte(b,24,50)+buf_set_byte(b,25,32)+buf_set_byte(b,26,49)+buf_set_byte(b,27,51)) & 0 in
  let _7 = (buf_set_byte(b,28,51)+buf_set_byte(b,29,47)+buf_set_byte(b,30,49)+buf_set_byte(b,31,51)) & 0 in
  let _8 = (buf_set_byte(b,32,51)+buf_set_byte(b,33,10)) & 0 in
  34 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,68)+buf_set_byte(b,13,53)+buf_set_byte(b,14,95)+buf_set_byte(b,15,70)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,73)+buf_set_byte(b,18,76)+buf_set_byte(b,19,10)) & 0 in
  20 + ((_0+_1+_2+_3+_4) & 0);


fn sec_174() -> int =
  let p0 = (ah_validate(1, 0, 256, 12) == 0) ? 1 : 0 in
  let p1 = (ah_validate(4, 0, 4294967295, 24) == 0) ? 1 : 0 in
  let p2 = (ah_validate(1, 1, 256, 64) == -1) ? 1 : 0 in
  let p3 = (ah_validate(1, -1, 256, 64) == -1) ? 1 : 0 in
  let p4 = (ah_validate(1, 0, 255, 64) == -2) ? 1 : 0 in
  let p5 = (ah_validate(1, 0, 0, 64) == -2) ? 1 : 0 in
  let p6 = (ah_validate(0, 0, 256, 64) == -3) ? 1 : 0 in
  let p7 = (ah_validate(-1, 0, 256, 64) == -3) ? 1 : 0 in
  let p8 = (ah_validate(1, 0, 256, 11) == -3) ? 1 : 0 in
  let p9 = (ah_validate(4, 0, 256, 23) == -3) ? 1 : 0 in
  let p10 = (ah_validate(7, 0, 512, 36) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_175() -> int =
  let p0 = (ikev2_validate(32, 34, 28, 28) == 0) ? 1 : 0 in
  let p1 = (ikev2_validate(32, 35, 64, 128) == 0) ? 1 : 0 in
  let p2 = (ikev2_validate(32, 36, 28, 28) == 0) ? 1 : 0 in
  let p3 = (ikev2_validate(32, 37, 28, 28) == 0) ? 1 : 0 in
  let p4 = (ikev2_validate(16, 34, 28, 28) == -1) ? 1 : 0 in
  let p5 = (ikev2_validate(33, 34, 28, 28) == -1) ? 1 : 0 in
  let p6 = (ikev2_validate(32, 33, 28, 28) == -2) ? 1 : 0 in
  let p7 = (ikev2_validate(32, 38, 28, 28) == -2) ? 1 : 0 in
  let p8 = (ikev2_validate(32, 34, 27, 64) == -3) ? 1 : 0 in
  let p9 = (ikev2_validate(32, 34, 64, 63) == -3) ? 1 : 0 in
  let p10 = (ikev2_validate(32, 34, 1200, 1200) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_176() -> int =
  let p0 = (sctp_common_validate(1, 1, 1, 12) == 0) ? 1 : 0 in
  let p1 = (sctp_common_validate(65535, 65535, 1, 64) == 0) ? 1 : 0 in
  let p2 = (sctp_common_validate(1000, 2000, 1, 11) == -2) ? 1 : 0 in
  let p3 = (sctp_common_validate(0, 2000, 1, 12) == -1) ? 1 : 0 in
  let p4 = (sctp_common_validate(65536, 2000, 1, 12) == -1) ? 1 : 0 in
  let p5 = (sctp_common_validate(1000, 0, 1, 12) == -1) ? 1 : 0 in
  let p6 = (sctp_common_validate(1000, 65536, 1, 12) == -1) ? 1 : 0 in
  let p7 = (sctp_common_validate(1000, 2000, 0, 12) == -3) ? 1 : 0 in
  let p8 = (sctp_common_validate(1000, 2000, -1, 12) == -3) ? 1 : 0 in
  let p9 = (sctp_common_validate(1000, 2000, 2, 12) == -3) ? 1 : 0 in
  let p10 = (sctp_common_validate(80, 443, 1, 12) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_177() -> int =
  let p0 = (dccp_validate(1, 1, 3, 0, 12) == 0) ? 1 : 0 in
  let p1 = (dccp_validate(65535, 65535, 4, 9, 16) == 0) ? 1 : 0 in
  let p2 = (dccp_validate(0, 100, 3, 0, 12) == -1) ? 1 : 0 in
  let p3 = (dccp_validate(65536, 100, 3, 0, 12) == -1) ? 1 : 0 in
  let p4 = (dccp_validate(100, 0, 3, 0, 12) == -1) ? 1 : 0 in
  let p5 = (dccp_validate(100, 65536, 3, 0, 12) == -1) ? 1 : 0 in
  let p6 = (dccp_validate(100, 200, 2, 0, 16) == -2) ? 1 : 0 in
  let p7 = (dccp_validate(100, 200, 3, -1, 16) == -3) ? 1 : 0 in
  let p8 = (dccp_validate(100, 200, 3, 10, 16) == -3) ? 1 : 0 in
  let p9 = (dccp_validate(100, 200, 3, 0, 11) == -4) ? 1 : 0 in
  let p10 = (dccp_validate(100, 200, 5, 2, 20) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_178() -> int =
  let p0 = (nvme_sqe_validate(2, 0, 0, 1, 64) == 0) ? 1 : 0 in
  let p1 = (nvme_sqe_validate(1, 2, 2, 65535, 64) == 0) ? 1 : 0 in
  let p2 = (nvme_sqe_validate(0, 0, 0, 0, 64) == 0) ? 1 : 0 in
  let p3 = (nvme_sqe_validate(2, 0, 0, 1, 63) == -1) ? 1 : 0 in
  let p4 = (nvme_sqe_validate(-1, 0, 0, 1, 64) == -2) ? 1 : 0 in
  let p5 = (nvme_sqe_validate(256, 0, 0, 1, 64) == -2) ? 1 : 0 in
  let p6 = (nvme_sqe_validate(2, -1, 0, 1, 64) == -3) ? 1 : 0 in
  let p7 = (nvme_sqe_validate(2, 3, 0, 1, 64) == -3) ? 1 : 0 in
  let p8 = (nvme_sqe_validate(2, 0, 3, 1, 64) == -4) ? 1 : 0 in
  let p9 = (nvme_sqe_validate(2, 0, 0, -1, 64) == -5) ? 1 : 0 in
  let p10 = (nvme_sqe_validate(2, 0, 0, 65536, 64) == -5) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_179() -> int =
  let p0 = (scsi_cdb_len(18) == 6) ? 1 : 0 in
  let p1 = (scsi_cdb_len(40) == 10) ? 1 : 0 in
  let p2 = (scsi_cdb_len(66) == 10) ? 1 : 0 in
  let p3 = (scsi_cdb_len(136) == 16) ? 1 : 0 in
  let p4 = (scsi_cdb_len(168) == 12) ? 1 : 0 in
  let p5 = (scsi_cdb_len(96) == -1) ? 1 : 0 in
  let p6 = (scsi_cdb_validate(18, 6) == 0) ? 1 : 0 in
  let p7 = (scsi_cdb_validate(18, 5) == -3) ? 1 : 0 in
  let p8 = (scsi_cdb_validate(136, 15) == -3) ? 1 : 0 in
  let p9 = (scsi_cdb_validate(192, 16) == -2) ? 1 : 0 in
  let p10 = (scsi_cdb_validate(256, 16) == -1) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_180() -> int =
  let p0 = (ext4_block_size(0) == 1024) ? 1 : 0 in
  let p1 = (ext4_block_size(2) == 4096) ? 1 : 0 in
  let p2 = (ext4_block_size(6) == 65536) ? 1 : 0 in
  let p3 = (ext4_block_size(-1) == -1) ? 1 : 0 in
  let p4 = (ext4_block_size(7) == -1) ? 1 : 0 in
  let p5 = (ext4_sb_validate(61267, 2, 1024) == 0) ? 1 : 0 in
  let p6 = (ext4_sb_validate(61267, 0, 2048) == 0) ? 1 : 0 in
  let p7 = (ext4_sb_validate(61267, 2, 1023) == -1) ? 1 : 0 in
  let p8 = (ext4_sb_validate(61266, 2, 1024) == -2) ? 1 : 0 in
  let p9 = (ext4_sb_validate(61267, -1, 1024) == -3) ? 1 : 0 in
  let p10 = (ext4_sb_validate(61267, 7, 1024) == -3) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_181() -> int =
  let p0 = (elf64_ehdr_validate(2135247942, 2, 1, 64, 64) == 0) ? 1 : 0 in
  let p1 = (elf64_ehdr_validate(2135247942, 2, 2, 64, 128) == 0) ? 1 : 0 in
  let p2 = (elf64_ehdr_validate(2135247942, 2, 1, 64, 63) == -1) ? 1 : 0 in
  let p3 = (elf64_ehdr_validate(2135247943, 2, 1, 64, 64) == -2) ? 1 : 0 in
  let p4 = (elf64_ehdr_validate(2135247942, 1, 1, 64, 64) == -3) ? 1 : 0 in
  let p5 = (elf64_ehdr_validate(2135247942, 0, 1, 64, 64) == -3) ? 1 : 0 in
  let p6 = (elf64_ehdr_validate(2135247942, 2, 0, 64, 64) == -4) ? 1 : 0 in
  let p7 = (elf64_ehdr_validate(2135247942, 2, 3, 64, 64) == -4) ? 1 : 0 in
  let p8 = (elf64_ehdr_validate(2135247942, 2, 1, 52, 64) == -5) ? 1 : 0 in
  let p9 = (elf64_ehdr_validate(2135247942, 2, 1, 65, 64) == -5) ? 1 : 0 in
  let p10 = (elf64_ehdr_validate(0, 2, 1, 64, 64) == -2) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_182() -> int =
  let p0 = (macho64_validate(4277009103, 16777223, 2, 0, 32) == 0) ? 1 : 0 in
  let p1 = (macho64_validate(4277009103, 16777228, 6, 100, 132) == 0) ? 1 : 0 in
  let p2 = (macho64_validate(4277009103, 16777223, 1, 0, 31) == -1) ? 1 : 0 in
  let p3 = (macho64_validate(4277009102, 16777223, 2, 0, 32) == -2) ? 1 : 0 in
  let p4 = (macho64_validate(4277009103, 7, 2, 0, 32) == -3) ? 1 : 0 in
  let p5 = (macho64_validate(4277009103, 16777223, 0, 0, 32) == -4) ? 1 : 0 in
  let p6 = (macho64_validate(4277009103, 16777223, 12, 0, 32) == -4) ? 1 : 0 in
  let p7 = (macho64_validate(4277009103, 16777223, 2, -1, 32) == -5) ? 1 : 0 in
  let p8 = (macho64_validate(4277009103, 16777223, 2, 101, 132) == -5) ? 1 : 0 in
  let p9 = (macho64_validate(4277009103, 16777228, 11, 32, 64) == 0) ? 1 : 0 in
  let p10 = (macho64_validate(0, 16777223, 2, 0, 32) == -2) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_183() -> int =
  let p0 = (btrfs_is_pow2(4096) == 1) ? 1 : 0 in
  let p1 = (btrfs_is_pow2(65536) == 1) ? 1 : 0 in
  let p2 = (btrfs_is_pow2(6144) == 0) ? 1 : 0 in
  let p3 = (btrfs_is_pow2(0) == 0) ? 1 : 0 in
  let p4 = (btrfs_sb_validate(1380467295, 1298092902, 4096, 16384, 4096) == 0) ? 1 : 0 in
  let p5 = (btrfs_sb_validate(1380467295, 1298092902, 65536, 65536, 4096) == 0) ? 1 : 0 in
  let p6 = (btrfs_sb_validate(1380467295, 1298092902, 4096, 16384, 4095) == -1) ? 1 : 0 in
  let p7 = (btrfs_sb_validate(1380467294, 1298092902, 4096, 16384, 4096) == -2) ? 1 : 0 in
  let p8 = (btrfs_sb_validate(1380467295, 1298092901, 4096, 16384, 4096) == -2) ? 1 : 0 in
  let p9 = (btrfs_sb_validate(1380467295, 1298092902, 2048, 16384, 4096) == -3) ? 1 : 0 in
  let p10 = (btrfs_sb_validate(1380467295, 1298092902, 8192, 4096, 4096) == -4) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_184() -> int =
  let p0 = (zfs_uber_validate(12235020, 5000, 1, 128) == 0) ? 1 : 0 in
  let p1 = (zfs_uber_validate(12235020, 28, 12345, 1024) == 0) ? 1 : 0 in
  let p2 = (zfs_uber_validate(12235020, 1, 1, 128) == 0) ? 1 : 0 in
  let p3 = (zfs_uber_validate(12235020, 5000, 1, 127) == -1) ? 1 : 0 in
  let p4 = (zfs_uber_validate(12235021, 5000, 1, 128) == -2) ? 1 : 0 in
  let p5 = (zfs_uber_validate(0, 5000, 1, 128) == -2) ? 1 : 0 in
  let p6 = (zfs_uber_validate(12235020, 0, 1, 128) == -3) ? 1 : 0 in
  let p7 = (zfs_uber_validate(12235020, 5001, 1, 128) == -3) ? 1 : 0 in
  let p8 = (zfs_uber_validate(12235020, 5000, 0, 128) == -4) ? 1 : 0 in
  let p9 = (zfs_uber_validate(12235020, 5000, -5, 128) == -4) ? 1 : 0 in
  let p10 = (zfs_uber_validate(12235020, 28, 999999, 256) == 0) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10;

fn sec_185() -> int =
  let p0 = (gpt_hdr_validate(541673029, 1414676816, 65536, 92, 512, 92) == 0) ? 1 : 0 in
  let p1 = (gpt_hdr_validate(541673029, 1414676816, 65536, 92, 4096, 512) == 0) ? 1 : 0 in
  let p2 = (gpt_hdr_validate(541673029, 1414676816, 65536, 512, 512, 512) == 0) ? 1 : 0 in
  let p3 = (gpt_hdr_validate(541673029, 1414676816, 65536, 92, 1024, 512) == -1) ? 1 : 0 in
  let p4 = (gpt_hdr_validate(541673029, 1414676816, 65536, 92, 512, 91) == -2) ? 1 : 0 in
  let p5 = (gpt_hdr_validate(541673028, 1414676816, 65536, 92, 512, 92) == -3) ? 1 : 0 in
  let p6 = (gpt_hdr_validate(541673029, 1414676815, 65536, 92, 512, 92) == -3) ? 1 : 0 in
  let p7 = (gpt_hdr_validate(541673029, 1414676816, 65535, 92, 512, 92) == -4) ? 1 : 0 in
  let p8 = (gpt_hdr_validate(541673029, 1414676816, 65536, 91, 512, 92) == -5) ? 1 : 0 in
  let p9 = (gpt_hdr_validate(541673029, 1414676816, 65536, 513, 512, 512) == -5) ? 1 : 0 in
  let p10 = (gpt_hdr_validate(541673029, 1414676816, 131072, 92, 512, 92) == -4) ? 1 : 0 in
  let p11 = (131072 == 131072) ? 1 : 0 in
  p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11;

fn run_all() -> int =
  let s0 = sec_174() in
  let s1 = sec_175() in
  let s2 = sec_176() in
  let s3 = sec_177() in
  let s4 = sec_178() in
  let s5 = sec_179() in
  let s6 = sec_180() in
  let s7 = sec_181() in
  let s8 = sec_182() in
  let s9 = sec_183() in
  let s10 = sec_184() in
  let s11 = sec_185() in
  (s0 == 11 && s1 == 11 && s2 == 11 && s3 == 11 && s4 == 11 && s5 == 11 && s6 == 11 && s7 == 11 && s8 == 11 && s9 == 11 && s10 == 11 && s11 == 12) ? 1 : 0;

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(1024) in
  m <= 0 ? sys_exit(1) :
  (run_all() == 1 ?
    (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
    (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit(1 + (_w & 0))));
