// std/fs_archive_hdrs.gs — Consolidated domain module (Stage 2 Wave 3: 8 modules merged)
import std/crc32_ieee
import std/hdr_status

// ---- merged from std/btrfs_sb_hdr.gs ----
// std/btrfs_sb_hdr.gs — Btrfs Superblock (4096 B) Contract (Pure-GS)
// Validates avail>=4096, magic_lo==0x5248425F (1380467295), magic_hi==0x4D5F5366 (1298092902),
// sectorsize power-of-two in [4096,65536], nodesize power-of-two in [4096,65536] and >= sectorsize.

fn btrfs_is_pow2(x: int) -> int = (x > 0 && (x & (x - 1)) == 0) ? 1 : 0;

fn btrfs_sb_validate(mlo: int, mhi: int, ssz: int, nsz: int, avail: int) -> int =
  avail < 4096 ? gs_hdr_err1() :
  ((mlo != 1380467295 || mhi != 1298092902) ? gs_hdr_err2() :
  ((ssz < 4096 || ssz > 65536 || btrfs_is_pow2(ssz) == 0) ? gs_hdr_err3() :
  ((nsz < ssz || nsz > 65536 || btrfs_is_pow2(nsz) == 0) ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/ext4_superblock.gs ----
// std/ext4_superblock.gs — Canonical Linux ext4 Superblock Geometry Contract (Pure-GS)
// Validates magic 0xEF53, s_log_block_size in [0..6] (1KiB..64KiB), inode_size pow2 in [128..4096], avail>=1024.

fn ext4_magic() -> int = 61267; // 0xEF53

fn ext4_is_pow2(v: int) -> bool = v > 0 && (v & (v - 1)) == 0;

fn ext4_block_size(log_bs: int) -> int =
  (log_bs < 0 || log_bs > 6) ? -1 : (1024 << log_bs);

fn ext4_validate_sb(magic: int, log_bsize: int, inode_size: int, blocks_count: int, inodes_count: int) -> int =
  magic != ext4_magic() ? gs_hdr_err1() :
  (log_bsize < 0 || log_bsize > 6 ? gs_hdr_err2() :
  (!ext4_is_pow2(inode_size) || inode_size < 128 || inode_size > 4096 ? gs_hdr_err3() :
  (blocks_count <= 0 || inodes_count <= 0 ? gs_hdr_err4() : gs_hdr_ok())));

// Minimal 1024 B header validator (merged from ext4_sb_hdr.gs; preserves -1 len/-2 magic/-3 bsize codes).
fn ext4_sb_validate(magic: int, log_bs: int, avail: int) -> int =
  avail < 1024 ? -1 :
  (magic != ext4_magic() ? -2 :
  ((log_bs < 0 || log_bs > 6) ? -3 : gs_hdr_ok()));

// ---- merged from std/zfs_uber_hdr.gs ----
// std/zfs_uber_hdr.gs — ZFS Uberblock (128 B min) Contract (Pure-GS)
// Validates avail>=128, magic==0x00BAB10C (12235020), version in [1,5000], txg>=1.

fn zfs_uber_validate(magic: int, ver: int, txg: int, avail: int) -> int =
  avail < 128 ? gs_hdr_err1() :
  (magic != 12235020 ? gs_hdr_err2() :
  ((ver < 1 || ver > 5000) ? gs_hdr_err3() :
  (txg < 1 ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/tar_ustar_hdr.gs ----
// std/tar_ustar_hdr.gs — POSIX.1-1988 USTAR 512-Byte Header Contract (Pure-GS)
// Validates block size == 512, magic=="ustar" flag, version=="00" flag,
// non-negative size, and typeflag in ASCII '0'..'7' (48..55) or NUL (0).

fn tar_ustar_validate(magic_ok: int, ver_ok: int, typeflag: int, size_bytes: int, avail: int) -> int =
  avail < 512 ? gs_hdr_err1() :
  (magic_ok != 1 ? gs_hdr_err2() :
  (ver_ok != 1 ? gs_hdr_err3() :
  (size_bytes < 0 ? gs_hdr_err4() :
  ((typeflag != 0 && (typeflag < 48 || typeflag > 55)) ? gs_hdr_err5() : gs_hdr_ok()))));

// ---- merged from std/zip_lfh_hdr.gs ----
// std/zip_lfh_hdr.gs — PKZIP Local File Header (30-Byte Fixed) Contract (Pure-GS)
// Validates signature==0x04034B50 (67324752), version_needed in 10..63,
// method in {0=store, 8=deflate}, and avail >= 30 + name_len + extra_len.

fn zip_lfh_sig() -> int = 67324752; // 0x04034B50

fn zip_lfh_validate(sig: int, ver: int, method: int, name_len: int, extra_len: int, avail: int) -> int =
  sig != zip_lfh_sig() ? gs_hdr_err1() :
  (ver < 10 || ver > 63 ? gs_hdr_err2() :
  ((method != 0 && method != 8) ? gs_hdr_err3() :
  ((name_len < 0 || extra_len < 0 || avail < 30 + name_len + extra_len) ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/gzip_header.gs ----
// std/gzip_header.gs — Canonical RFC 1952 GZIP 10-Byte Member Header Contract (Pure-GS)
// Validates magic 0x1f 0x8b, compression method==8 (DEFLATE), reserved FLG bits 5..7 == 0, and avail >= 10 B.

fn gz_id2() -> int = 139; // 0x8b
fn gz_validate_header(id1: int, id2: int, cm: int, flg: int, avail: int) -> int =
  avail < gs_c_10() ? gs_hdr_err4() :
  (id1 != 31 || id2 != gz_id2() ? gs_hdr_err1() :
  (cm != gs_c_8() ? gs_hdr_err2() :
  ((flg & 224) != 0 ? gs_hdr_err3() : gs_hdr_ok())));

// Legacy error-code order wrapper (merged from gzip_hdr_parse.gs: -1 len/-2 magic/-3 cm/-4 flags).
fn gzip_hdr_validate(id1: int, id2: int, cm: int, flags: int, avail: int) -> int =
  let rc = gz_validate_header(id1, id2, cm, flags, avail) in
  rc == gs_hdr_err4() ? -1 :
  (rc == gs_hdr_err1() ? -2 :
  (rc == gs_hdr_err2() ? -3 :
  (rc == gs_hdr_err3() ? -4 : gs_hdr_ok())));

// ---- merged from std/zstd_frame_hdr.gs ----
// std/zstd_frame_hdr.gs — RFC 8878 Zstandard Frame Header Contract (Pure-GS)
// Validates magic 0xFD2FB528, skippable frame range 0x184D2A50..0x184D2A5F, window_log in [10..31].

fn zstd_magic() -> int = 4247762216; // 0xFD2FB528

fn zstd_is_skippable(magic: int) -> bool =
  magic >= 407710288 && magic <= 407710303;

fn zstd_validate_hdr(magic: int, fhd_reserved_bit: int, window_log: int) -> int =
  magic != zstd_magic() && !zstd_is_skippable(magic) ? gs_hdr_err1() :
  (zstd_is_skippable(magic) ? gs_hdr_ok() :
  (fhd_reserved_bit != 0 ? gs_hdr_err3() :
  (window_log < 10 || window_log > 31 ? gs_hdr_err2() : gs_hdr_ok())));

// ---- merged from std/pcap_pkt_hdr.gs ----
// std/pcap_pkt_hdr.gs — Classic Libpcap Global (24B) & Packet (16B) Header Contract (Pure-GS)
// Validates magic (0xa1b2c3d4 / 0xa1b23c4d), version 2.4, snaplen<=262144, incl_len<=orig_len.

fn pcap_magic_usec() -> int = 2712847316; // 0xa1b2c3d4
fn pcap_magic_nsec() -> int = 2712812621; // 0xa1b23c4d
fn pcap_max_snaplen() -> int = 262144;

fn pcap_validate_global(magic: int, v_maj: int, v_min: int, snaplen: int) -> int =
  magic != pcap_magic_usec() && magic != pcap_magic_nsec() ? gs_hdr_err1() :
  (v_maj != 2 || v_min != 4 ? gs_hdr_err2() :
  (snaplen <= 0 || snaplen > pcap_max_snaplen() ? gs_hdr_err3() : gs_hdr_ok()));

fn pcap_validate_pkt(incl_len: int, orig_len: int, snaplen: int, ts_sub: int, is_nsec: bool) -> int =
  incl_len < 0 || orig_len < 0 || incl_len > orig_len || incl_len > snaplen ? gs_hdr_err4() :
  (ts_sub < 0 || (is_nsec ? ts_sub >= 1000000000 : ts_sub >= 1000000) ? gs_hdr_err4() : gs_hdr_ok());
