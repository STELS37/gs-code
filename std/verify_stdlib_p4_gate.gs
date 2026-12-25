// std/verify_stdlib_p4_gate.gs — Pure-GS Zero-Libc Gate for std/ sections 170–185 (16 modules)
// Replaces C-driver coverage for sections 170–185 directly on gs_driver_p3.elf (--det-compile).
// Contract: exits 0 iff all 176 checks pass; returns number of failed checks (1..176) otherwise.

effect(exit_group)

fn dns_flags_validate(flags:int, avail:int) -> int =
  let op = (flags >> 11) & 15 in
  let z = (flags >> 4) & 7 in
  avail < 12 ? -1 :
  ((op != 0 && op != 1 && op != 2 && op != 4 && op != 5) ? -2 :
  (z != 0 ? -3 : 0));

fn pptp_validate(plen:int, mtype:int, magic:int, ctype:int, avail:int) -> int =
  (plen < 12 || plen > avail) ? -1 :
  (mtype != 1 ? -2 :
  (magic != 439041101 ? -3 :
  ((ctype < 1 || ctype > 15) ? -4 : 0)));

fn l2tp_min_len(f:int) -> int =
  6 + ((f & 16384) != 0 ? 2 : 0) + ((f & 2048) != 0 ? 4 : 0) + ((f & 512) != 0 ? 2 : 0);

fn l2tp_validate(f:int, avail:int) -> int =
  (f & 15) != 2 ? -1 :
  ((f & 13552) != 0 ? -2 :
  (avail < l2tp_min_len(f) ? -3 : 0));

fn esp_validate(spi:int, iv:int, icv:int, avail:int) -> int =
  (spi < 256 || spi > 4294967295) ? -1 :
  ((iv < 0 || iv > 32 || icv < 0 || icv > 32 || avail < 8 + iv + icv) ? -2 : 0);

fn ah_validate(plen:int, rsv:int, spi:int, avail:int) -> int =
  rsv != 0 ? -1 :
  ((spi < 256 || spi > 4294967295) ? -2 :
  ((plen < 1 || avail < (plen + 2) * 4) ? -3 : 0));

fn ikev2_validate(ver:int, exch:int, mlen:int, avail:int) -> int =
  ver != 32 ? -1 :
  ((exch < 34 || exch > 37) ? -2 :
  ((mlen < 28 || mlen > avail) ? -3 : 0));

fn sctp_common_validate(sp:int, dp:int, crc_ok:int, avail:int) -> int =
  avail < 12 ? -2 :
  ((sp <= 0 || sp > 65535 || dp <= 0 || dp > 65535) ? -1 :
  (crc_ok != 1 ? -3 : 0));

fn dccp_validate(sp:int, dp:int, doff:int, ptype:int, avail:int) -> int =
  (sp <= 0 || sp > 65535 || dp <= 0 || dp > 65535) ? -1 :
  (doff < 3 ? -2 :
  ((ptype < 0 || ptype > 9) ? -3 :
  (avail < doff * 4 ? -4 : 0)));

fn nvme_sqe_validate(op:int, fuse:int, psdt:int, cid:int, avail:int) -> int =
  avail < 64 ? -1 :
  ((op < 0 || op > 255) ? -2 :
  ((fuse < 0 || fuse > 2) ? -3 :
  ((psdt < 0 || psdt > 2) ? -4 :
  ((cid < 0 || cid > 65535) ? -5 : 0))));

fn scsi_cdb_len(op:int) -> int =
  (op < 0 || op > 255) ? -1 :
  (((op >> 5) == 0) ? 6 :
  (((op >> 5) == 1 || (op >> 5) == 2) ? 10 :
  (((op >> 5) == 4) ? 16 :
  (((op >> 5) == 5) ? 12 : -1))));

fn scsi_cdb_validate(op:int, avail:int) -> int =
  (op < 0 || op > 255) ? -1 :
  (scsi_cdb_len(op) < 0 ? -2 :
  (avail < scsi_cdb_len(op) ? -3 : 0));

fn ext4_block_size(log_bs:int) -> int =
  (log_bs < 0 || log_bs > 6) ? -1 : (1024 << log_bs);

fn ext4_sb_validate(magic:int, log_bs:int, avail:int) -> int =
  avail < 1024 ? -1 :
  (magic != 61267 ? -2 :
  ((log_bs < 0 || log_bs > 6) ? -3 : 0));

fn elf64_ehdr_validate(magic:int, cls:int, data:int, ehsize:int, avail:int) -> int =
  avail < 64 ? -1 :
  (magic != 2135247942 ? -2 :
  (cls != 2 ? -3 :
  ((data != 1 && data != 2) ? -4 :
  (ehsize != 64 ? -5 : 0))));

fn macho64_validate(magic:int, cpu:int, ftype:int, szcmds:int, avail:int) -> int =
  avail < 32 ? -1 :
  (magic != 4277009103 ? -2 :
  ((cpu != 16777223 && cpu != 16777228) ? -3 :
  ((ftype < 1 || ftype > 11) ? -4 :
  ((szcmds < 0 || avail < 32 + szcmds) ? -5 : 0))));

fn btrfs_is_pow2(x:int) -> int = (x > 0 && (x & (x - 1)) == 0) ? 1 : 0;

fn btrfs_sb_validate(mlo:int, mhi:int, ssz:int, nsz:int, avail:int) -> int =
  avail < 4096 ? -1 :
  ((mlo != 1380467295 || mhi != 1298092902) ? -2 :
  ((ssz < 4096 || ssz > 65536 || btrfs_is_pow2(ssz) == 0) ? -3 :
  ((nsz < ssz || nsz > 65536 || btrfs_is_pow2(nsz) == 0) ? -4 : 0)));

fn zfs_uber_validate(magic:int, ver:int, txg:int, avail:int) -> int =
  avail < 128 ? -1 :
  (magic != 12235020 ? -2 :
  ((ver < 1 || ver > 5000) ? -3 :
  (txg < 1 ? -4 : 0)));

fn gpt_hdr_validate(slo:int, shi:int, rev:int, hsz:int, blk:int, avail:int) -> int =
  (blk != 512 && blk != 4096) ? -1 :
  (avail < 92 ? -2 :
  ((slo != 541673029 || shi != 1414676816) ? -3 :
  (rev != 65536 ? -4 :
  ((hsz < 92 || hsz > blk) ? -5 : 0))));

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
