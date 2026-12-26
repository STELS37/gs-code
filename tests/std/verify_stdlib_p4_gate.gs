import std/dns_hdr_flags
import std/pptp_ctl_hdr
import std/l2tp_hdr
import std/esp_hdr
import std/ah_hdr
import std/ikev2_hdr
import std/sctp_common_hdr
import std/dccp_hdr
import std/nvme_sqe_hdr
import std/scsi_cdb_hdr
import std/ext4_superblock
import std/elf64_ehdr_check
import std/macho64_hdr
import std/btrfs_sb_hdr
import std/zfs_uber_hdr
import std/gpt_hdr_check
// std/verify_stdlib_p4_gate.gs — Pure-GS Zero-Libc Gate for std/ sections 170-185 (16 modules)
// Imports canonical std/*.gs validators directly (0 inlined duplicates).
// Contract: exits 0 iff all 99 checks pass; returns number of failed checks (1..99) otherwise.

effect(exit_group)

fn run_p4_a() -> int =
  let c1 = (dns_flags_validate(256, 12) == 0 ? 1 : 0) + (dns_flags_validate(256, 11) == -1 ? 1 : 0) +
           (dns_flags_validate(6144, 12) == -2 ? 1 : 0) + (dns_flags_validate(16, 12) == -3 ? 1 : 0) +
           (dns_flags_validate(2048, 12) == 0 ? 1 : 0) + (dns_flags_validate(10240, 12) == 0 ? 1 : 0) in
  let c2 = (pptp_validate(12, 1, 439041101, 1, 12) == 0 ? 1 : 0) + (pptp_validate(11, 1, 439041101, 1, 12) == -1 ? 1 : 0) +
           (pptp_validate(12, 2, 439041101, 1, 12) == -2 ? 1 : 0) + (pptp_validate(12, 1, 439041100, 1, 12) == -3 ? 1 : 0) +
           (pptp_validate(12, 1, 439041101, 0, 12) == -4 ? 1 : 0) + (pptp_validate(12, 1, 439041101, 16, 12) == -4 ? 1 : 0) in
  let c3 = (l2tp_min_len(2) == 6 ? 1 : 0) + (l2tp_min_len(16386) == 8 ? 1 : 0) +
           (l2tp_min_len(18434) == 12 ? 1 : 0) + (l2tp_min_len(18946) == 14 ? 1 : 0) +
           (l2tp_validate(2, 6) == 0 ? 1 : 0) + (l2tp_validate(51202, 12) == 0 ? 1 : 0) +
           (l2tp_validate(3, 16) == -1 ? 1 : 0) + (l2tp_validate(18, 16) == -2 ? 1 : 0) +
           (l2tp_validate(2050, 9) == -3 ? 1 : 0) + (l2tp_validate(18946, 13) == -3 ? 1 : 0) in
  let c4 = (esp_validate(256, 8, 16, 32) == 0 ? 1 : 0) + (esp_validate(255, 8, 16, 32) == -1 ? 1 : 0) +
           (esp_validate(4294967296, 8, 16, 32) == -1 ? 1 : 0) + (esp_validate(256, 33, 16, 64) == -2 ? 1 : 0) +
           (esp_validate(256, 8, 16, 31) == -2 ? 1 : 0) + (ah_validate(4, 0, 256, 24) == 0 ? 1 : 0) +
           (ah_validate(4, 1, 256, 24) == -1 ? 1 : 0) + (ah_validate(4, 0, 255, 24) == -2 ? 1 : 0) +
           (ah_validate(4, 0, 256, 23) == -3 ? 1 : 0) in
  let c5 = (ikev2_validate(32, 34, 28, 28) == 0 ? 1 : 0) + (ikev2_validate(33, 34, 28, 28) == -1 ? 1 : 0) +
           (ikev2_validate(32, 33, 28, 28) == -2 ? 1 : 0) + (ikev2_validate(32, 38, 28, 28) == -2 ? 1 : 0) +
           (ikev2_validate(32, 34, 27, 28) == -3 ? 1 : 0) + (sctp_common_validate(1, 1, 1, 12) == 0 ? 1 : 0) +
           (sctp_common_validate(1, 1, 1, 11) == -2 ? 1 : 0) + (sctp_common_validate(0, 1, 1, 12) == -1 ? 1 : 0) +
           (sctp_common_validate(1, 1, 0, 12) == -3 ? 1 : 0) + (dccp_validate(1, 1, 3, 0, 12) == 0 ? 1 : 0) +
           (dccp_validate(0, 1, 3, 0, 12) == -1 ? 1 : 0) + (dccp_validate(1, 1, 2, 0, 12) == -2 ? 1 : 0) +
           (dccp_validate(1, 1, 3, 10, 16) == -3 ? 1 : 0) + (dccp_validate(1, 1, 3, 0, 11) == -4 ? 1 : 0) in
  c1 + c2 + c3 + c4 + c5;

fn run_p4_b() -> int =
  let c1 = (nvme_sqe_validate(2, 0, 0, 1, 64) == 0 ? 1 : 0) + (nvme_sqe_validate(1, 2, 2, 65535, 64) == 0 ? 1 : 0) +
           (nvme_sqe_validate(2, 0, 0, 1, 63) == -1 ? 1 : 0) + (nvme_sqe_validate(256, 0, 0, 1, 64) == -2 ? 1 : 0) +
           (nvme_sqe_validate(2, 3, 0, 1, 64) == -3 ? 1 : 0) + (nvme_sqe_validate(2, 0, 3, 1, 64) == -4 ? 1 : 0) +
           (nvme_sqe_validate(2, 0, 0, 65536, 64) == -5 ? 1 : 0) in
  let c2 = (scsi_cdb_len(18) == 6 ? 1 : 0) + (scsi_cdb_len(40) == 10 ? 1 : 0) +
           (scsi_cdb_len(136) == 16 ? 1 : 0) + (scsi_cdb_len(168) == 12 ? 1 : 0) +
           (scsi_cdb_len(96) == -1 ? 1 : 0) + (scsi_cdb_validate(18, 6) == 0 ? 1 : 0) +
           (scsi_cdb_validate(18, 5) == -3 ? 1 : 0) + (scsi_cdb_validate(192, 16) == -2 ? 1 : 0) +
           (scsi_cdb_validate(256, 16) == -1 ? 1 : 0) in
  let c3 = (ext4_block_size(0) == 1024 ? 1 : 0) + (ext4_block_size(2) == 4096 ? 1 : 0) +
           (ext4_block_size(6) == 65536 ? 1 : 0) + (ext4_block_size(7) == -1 ? 1 : 0) +
           (ext4_sb_validate(61267, 2, 1024) == 0 ? 1 : 0) + (ext4_sb_validate(61267, 2, 1023) == -1 ? 1 : 0) +
           (ext4_sb_validate(61266, 2, 1024) == -2 ? 1 : 0) + (ext4_sb_validate(61267, 7, 1024) == -3 ? 1 : 0) in
  let c4 = (elf64_ehdr_validate(2135247942, 2, 1, 64, 64) == 0 ? 1 : 0) + (elf64_ehdr_validate(2135247942, 2, 2, 64, 128) == 0 ? 1 : 0) +
           (elf64_ehdr_validate(2135247942, 2, 1, 64, 63) == -1 ? 1 : 0) + (elf64_ehdr_validate(2135247943, 2, 1, 64, 64) == -2 ? 1 : 0) +
           (elf64_ehdr_validate(2135247942, 1, 1, 64, 64) == -3 ? 1 : 0) + (elf64_ehdr_validate(2135247942, 2, 3, 64, 64) == -4 ? 1 : 0) +
           (elf64_ehdr_validate(2135247942, 2, 1, 52, 64) == -5 ? 1 : 0) in
  let c5 = (macho64_validate(4277009103, 16777223, 2, 0, 32) == 0 ? 1 : 0) + (macho64_validate(4277009103, 16777228, 6, 100, 132) == 0 ? 1 : 0) +
           (macho64_validate(4277009103, 16777223, 1, 0, 31) == -1 ? 1 : 0) + (macho64_validate(4277009102, 16777223, 2, 0, 32) == -2 ? 1 : 0) +
           (macho64_validate(4277009103, 7, 2, 0, 32) == -3 ? 1 : 0) + (macho64_validate(4277009103, 16777223, 12, 0, 32) == -4 ? 1 : 0) +
           (macho64_validate(4277009103, 16777223, 2, 101, 132) == -5 ? 1 : 0) in
  let c6 = (btrfs_sb_validate(1380467295, 1298092902, 4096, 16384, 4096) == 0 ? 1 : 0) +
           (btrfs_sb_validate(1380467295, 1298092902, 4096, 16384, 4095) == -1 ? 1 : 0) +
           (btrfs_sb_validate(1380467294, 1298092902, 4096, 16384, 4096) == -2 ? 1 : 0) +
           (btrfs_sb_validate(1380467295, 1298092902, 2048, 16384, 4096) == -3 ? 1 : 0) +
           (btrfs_sb_validate(1380467295, 1298092902, 8192, 4096, 4096) == -4 ? 1 : 0) +
           (zfs_uber_validate(12235020, 5000, 1, 128) == 0 ? 1 : 0) + (zfs_uber_validate(12235020, 5000, 1, 127) == -1 ? 1 : 0) +
           (zfs_uber_validate(12235021, 5000, 1, 128) == -2 ? 1 : 0) + (zfs_uber_validate(12235020, 5001, 1, 128) == -3 ? 1 : 0) +
           (zfs_uber_validate(12235020, 5000, 0, 128) == -4 ? 1 : 0) +
           (gpt_hdr_validate(541673029, 1414676816, 65536, 92, 512, 92) == 0 ? 1 : 0) +
           (gpt_hdr_validate(541673029, 1414676816, 65536, 92, 1024, 512) == -1 ? 1 : 0) +
           (gpt_hdr_validate(541673029, 1414676816, 65536, 92, 512, 91) == -2 ? 1 : 0) +
           (gpt_hdr_validate(541673028, 1414676816, 65536, 92, 512, 92) == -3 ? 1 : 0) +
           (gpt_hdr_validate(541673029, 1414676816, 65535, 92, 512, 92) == -4 ? 1 : 0) +
           (gpt_hdr_validate(541673029, 1414676816, 65536, 513, 512, 512) == -5 ? 1 : 0) in
  c1 + c2 + c3 + c4 + c5 + c6;

fn main_gate(x:int) -> int =
  let total = run_p4_a() + run_p4_b() in
  let expected = 99 in
  sys_exit(total == expected ? 0 : (expected - total));
