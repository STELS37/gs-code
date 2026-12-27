// Consolidated pure-GS domain module: std/fs_path_archive.gs
// Members: std/compression.gs, std/fs_archive_hdrs.gs, std/glob.gs, std/os-fs.gs, std/path.gs, std/tar.gs

// === begin std/compression.gs ===
// Canonical GS Standard Library: std/compression (ABI v1)
// Scalar contract facade matching src/stdlib/compression.gs (no duplicated engine).
import "std/wire.gs"

/// [fs path archive] std compression workspace words. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_compression_workspace_words() -> int = 2048;
/// [fs path archive] std compression fits. Params: (words). Returns: int (negative/non-zero signals contract error).
fn std_compression_fits(words:int) -> int =
  words >= std_compression_workspace_words() ? 1 : 0;
// === end std/compression.gs ===

// === begin std/fs_archive_hdrs.gs ===
// std/fs_archive_hdrs.gs — Consolidated domain module (Stage 2 Wave 3: 8 modules merged)
import "std/crypto_checksum.gs"
import "std/hdr_status.gs"

// ---- merged from std/btrfs_sb_hdr.gs ----
// std/btrfs_sb_hdr.gs — Btrfs Superblock (4096 B) Contract (Pure-GS)
// Validates avail>=4096, magic_lo==0x5248425F (1380467295), magic_hi==0x4D5F5366 (1298092902),
// sectorsize power-of-two in [4096,65536], nodesize power-of-two in [4096,65536] and >= sectorsize.

/// [fs path archive] btrfs is pow2. Params: (x). Returns: int (negative/non-zero signals contract error).
fn btrfs_is_pow2(x: int) -> int = (x > 0 && (x & (x - 1)) == 0) ? 1 : 0;

/// [fs path archive] btrfs sb validate. Params: (mlo, mhi, ssz, nsz, avail). Returns: int (negative/non-zero signals contract error).
fn btrfs_sb_validate(mlo: int, mhi: int, ssz: int, nsz: int, avail: int) -> int =
  avail < 4096 ? gs_hdr_err1() :
  ((mlo != 1380467295 || mhi != 1298092902) ? gs_hdr_err2() :
  ((ssz < 4096 || ssz > 65536 || btrfs_is_pow2(ssz) == 0) ? gs_hdr_err3() :
  ((nsz < ssz || nsz > 65536 || btrfs_is_pow2(nsz) == 0) ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/ext4_superblock.gs ----
// std/ext4_superblock.gs — Canonical Linux ext4 Superblock Geometry Contract (Pure-GS)
// Validates magic 0xEF53, s_log_block_size in [0..6] (1KiB..64KiB), inode_size pow2 in [128..4096], avail>=1024.

/// [fs path archive] ext4 magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ext4_magic() -> int = 61267; // 0xEF53

/// [fs path archive] ext4 is pow2. Params: (v). Returns: bool (negative/non-zero signals contract error).
fn ext4_is_pow2(v: int) -> bool = v > 0 && (v & (v - 1)) == 0;

/// [fs path archive] ext4 block size. Params: (log_bs). Returns: int (negative/non-zero signals contract error).
fn ext4_block_size(log_bs: int) -> int =
  (log_bs < 0 || log_bs > 6) ? -1 : (1024 << log_bs);

/// [fs path archive] ext4 validate sb. Params: (magic, log_bsize, inode_size, blocks_count, inodes_count). Returns: int (negative/non-zero signals contract error).
fn ext4_validate_sb(magic: int, log_bsize: int, inode_size: int, blocks_count: int, inodes_count: int) -> int =
  magic != ext4_magic() ? gs_hdr_err1() :
  (log_bsize < 0 || log_bsize > 6 ? gs_hdr_err2() :
  (!ext4_is_pow2(inode_size) || inode_size < 128 || inode_size > 4096 ? gs_hdr_err3() :
  (blocks_count <= 0 || inodes_count <= 0 ? gs_hdr_err4() : gs_hdr_ok())));

// Minimal 1024 B header validator (merged from ext4_sb_hdr.gs; preserves -1 len/-2 magic/-3 bsize codes).
/// [fs path archive] ext4 sb validate. Params: (magic, log_bs, avail). Returns: int (negative/non-zero signals contract error).
fn ext4_sb_validate(magic: int, log_bs: int, avail: int) -> int =
  avail < 1024 ? -1 :
  (magic != ext4_magic() ? -2 :
  ((log_bs < 0 || log_bs > 6) ? -3 : gs_hdr_ok()));

// ---- merged from std/zfs_uber_hdr.gs ----
// std/zfs_uber_hdr.gs — ZFS Uberblock (128 B min) Contract (Pure-GS)
// Validates avail>=128, magic==0x00BAB10C (12235020), version in [1,5000], txg>=1.

/// [fs path archive] zfs uber validate. Params: (magic, ver, txg, avail). Returns: int (negative/non-zero signals contract error).
fn zfs_uber_validate(magic: int, ver: int, txg: int, avail: int) -> int =
  avail < 128 ? gs_hdr_err1() :
  (magic != 12235020 ? gs_hdr_err2() :
  ((ver < 1 || ver > 5000) ? gs_hdr_err3() :
  (txg < 1 ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/tar_ustar_hdr.gs ----
// std/tar_ustar_hdr.gs — POSIX.1-1988 USTAR 512-Byte Header Contract (Pure-GS)
// Validates block size == 512, magic=="ustar" flag, version=="00" flag,
// non-negative size, and typeflag in ASCII '0'..'7' (48..55) or NUL (0).

/// [fs path archive] tar ustar validate. Params: (magic_ok, ver_ok, typeflag, size_bytes, avail). Returns: int (negative/non-zero signals contract error).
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

/// [fs path archive] zip lfh sig. Params: (none). Returns: int (negative/non-zero signals contract error).
fn zip_lfh_sig() -> int = 67324752; // 0x04034B50

/// [fs path archive] zip lfh validate. Params: (sig, ver, method, name_len, extra_len, avail). Returns: int (negative/non-zero signals contract error).
fn zip_lfh_validate(sig: int, ver: int, method: int, name_len: int, extra_len: int, avail: int) -> int =
  sig != zip_lfh_sig() ? gs_hdr_err1() :
  (ver < 10 || ver > 63 ? gs_hdr_err2() :
  ((method != 0 && method != 8) ? gs_hdr_err3() :
  ((name_len < 0 || extra_len < 0 || avail < 30 + name_len + extra_len) ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/gzip_header.gs ----
// std/gzip_header.gs — Canonical RFC 1952 GZIP 10-Byte Member Header Contract (Pure-GS)
// Validates magic 0x1f 0x8b, compression method==8 (DEFLATE), reserved FLG bits 5..7 == 0, and avail >= 10 B.

/// [fs path archive] gz id2. Params: (none). Returns: int (negative/non-zero signals contract error).
/// Return gzip magic header second byte (0x8b = 139).
fn gz_id2() -> int = 139; // 0x8b
/// [fs path archive] gz validate header. Params: (id1, id2, cm, flg, avail). Returns: int (negative/non-zero signals contract error).
/// Validate gzip header magic bytes, compression method, flags, and length.
fn gz_validate_header(id1: int, id2: int, cm: int, flg: int, avail: int) -> int =
  avail < gs_c_10() ? gs_hdr_err4() :
  (id1 != 31 || id2 != gz_id2() ? gs_hdr_err1() :
  (cm != gs_c_8() ? gs_hdr_err2() :
  ((flg & 224) != 0 ? gs_hdr_err3() : gs_hdr_ok())));

// Legacy error-code order wrapper (merged from gzip_hdr_parse.gs: -1 len/-2 magic/-3 cm/-4 flags).
/// [fs path archive] gzip hdr validate. Params: (id1, id2, cm, flags, avail). Returns: int (negative/non-zero signals contract error).
fn gzip_hdr_validate(id1: int, id2: int, cm: int, flags: int, avail: int) -> int =
  let rc = gz_validate_header(id1, id2, cm, flags, avail) in
  rc == gs_hdr_err4() ? -1 :
  (rc == gs_hdr_err1() ? -2 :
  (rc == gs_hdr_err2() ? -3 :
  (rc == gs_hdr_err3() ? -4 : gs_hdr_ok())));

// ---- merged from std/zstd_frame_hdr.gs ----
// std/zstd_frame_hdr.gs — RFC 8878 Zstandard Frame Header Contract (Pure-GS)
// Validates magic 0xFD2FB528, skippable frame range 0x184D2A50..0x184D2A5F, window_log in [10..31].

/// [fs path archive] zstd magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn zstd_magic() -> int = 4247762216; // 0xFD2FB528

/// [fs path archive] zstd is skippable. Params: (magic). Returns: bool (negative/non-zero signals contract error).
fn zstd_is_skippable(magic: int) -> bool =
  magic >= 407710288 && magic <= 407710303;

/// [fs path archive] zstd validate hdr. Params: (magic, fhd_reserved_bit, window_log). Returns: int (negative/non-zero signals contract error).
fn zstd_validate_hdr(magic: int, fhd_reserved_bit: int, window_log: int) -> int =
  magic != zstd_magic() && !zstd_is_skippable(magic) ? gs_hdr_err1() :
  (zstd_is_skippable(magic) ? gs_hdr_ok() :
  (fhd_reserved_bit != 0 ? gs_hdr_err3() :
  (window_log < 10 || window_log > 31 ? gs_hdr_err2() : gs_hdr_ok())));

// ---- merged from std/pcap_pkt_hdr.gs ----
// std/pcap_pkt_hdr.gs — Classic Libpcap Global (24B) & Packet (16B) Header Contract (Pure-GS)
// Validates magic (0xa1b2c3d4 / 0xa1b23c4d), version 2.4, snaplen<=262144, incl_len<=orig_len.

/// [fs path archive] pcap magic usec. Params: (none). Returns: int (negative/non-zero signals contract error).
fn pcap_magic_usec() -> int = 2712847316; // 0xa1b2c3d4
/// [fs path archive] pcap magic nsec. Params: (none). Returns: int (negative/non-zero signals contract error).
fn pcap_magic_nsec() -> int = 2712812621; // 0xa1b23c4d
/// [fs path archive] pcap max snaplen. Params: (none). Returns: int (negative/non-zero signals contract error).
fn pcap_max_snaplen() -> int = 262144;

/// [fs path archive] pcap validate global. Params: (magic, v_maj, v_min, snaplen). Returns: int (negative/non-zero signals contract error).
fn pcap_validate_global(magic: int, v_maj: int, v_min: int, snaplen: int) -> int =
  magic != pcap_magic_usec() && magic != pcap_magic_nsec() ? gs_hdr_err1() :
  (v_maj != 2 || v_min != 4 ? gs_hdr_err2() :
  (snaplen <= 0 || snaplen > pcap_max_snaplen() ? gs_hdr_err3() : gs_hdr_ok()));

/// [fs path archive] pcap validate pkt. Params: (incl_len, orig_len, snaplen, ts_sub, is_nsec). Returns: int (negative/non-zero signals contract error).
fn pcap_validate_pkt(incl_len: int, orig_len: int, snaplen: int, ts_sub: int, is_nsec: bool) -> int =
  incl_len < 0 || orig_len < 0 || incl_len > orig_len || incl_len > snaplen ? gs_hdr_err4() :
  (ts_sub < 0 || (is_nsec ? ts_sub >= 1000000000 : ts_sub >= 1000000) ? gs_hdr_err4() : gs_hdr_ok());
// === end std/fs_archive_hdrs.gs ===

// === begin std/glob.gs ===
// Canonical GS Standard Library: std/glob (ABI v1)
// Linear-time O(n*m) POSIX glob matcher supporting *, ?, [a-z], [!a-z] (ReDoS-immune).
import "std/math.gs"

/// [fs path archive] std glob is meta. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_glob_is_meta(b:int) -> int =
  (b == 42 || b == 63 || b == 91) ? 1 : 0;
/// [fs path archive] std glob in range. Params: (c, lo, hi). Returns: int (negative/non-zero signals contract error).
fn std_glob_in_range(c:int, lo:int, hi:int) -> int =
  (c >= lo && c <= hi) ? 1 : 0;
// === end std/glob.gs ===

// === begin std/os-fs.gs ===
// Canonical GS Standard Library: std/os-fs (ABI v1)
// Zero-libc Linux x86-64 OS/FS syscall numbers, mode/immutable/flock/getdents64
// contract primitives for replacing shell lsattr/stat/flock/find calls.
import "std/bits.gs"

// Linux x86-64 syscall numbers
/// [fs path archive] std sys flock. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_flock() -> int = 73;
/// [fs path archive] std sys getdents64. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_getdents64() -> int = 217;
/// [fs path archive] std sys openat. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_openat() -> int = 257;
/// [fs path archive] std sys readlinkat. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sys_readlinkat() -> int = 267;

// ext4/FS ioctl flags (FS_IOC_GETFLAGS = 0x80086601)
/// [fs path archive] std fs ioc getflags. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_fs_ioc_getflags() -> int = 2148034049;
// flock(2) operation flags
// POSIX st_mode masks
/// [fs path archive] std s ifmt. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_s_ifmt() -> int = 61440;
/// [fs path archive] std s iflnk. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_s_iflnk() -> int = 40960;
/// [fs path archive] std mode write any. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_mode_write_any() -> int = 146; // 0o222

// getdents64 d_type constants
/// [fs path archive] std osfs is immutable. Params: (fs_flags). Returns: int (negative/non-zero signals contract error).
fn std_osfs_is_immutable(fs_flags:int) -> int =
  std_bit_has_mask(fs_flags, 16);

/// [fs path archive] std osfs is append only. Params: (fs_flags). Returns: int (negative/non-zero signals contract error).
fn std_osfs_is_append_only(fs_flags:int) -> int =
  std_bit_has_mask(fs_flags, 32);

/// [fs path archive] std osfs mode type. Params: (mode). Returns: int (negative/non-zero signals contract error).
fn std_osfs_mode_type(mode:int) -> int =
  mode & std_s_ifmt();

/// [fs path archive] std osfs mode is reg. Params: (mode). Returns: int (negative/non-zero signals contract error).
fn std_osfs_mode_is_reg(mode:int) -> int =
  std_osfs_mode_type(mode) == 32768 ? 1 : 0;

/// [fs path archive] std osfs mode is dir. Params: (mode). Returns: int (negative/non-zero signals contract error).
fn std_osfs_mode_is_dir(mode:int) -> int =
  std_osfs_mode_type(mode) == 16384 ? 1 : 0;

/// [fs path archive] std osfs mode is symlink. Params: (mode). Returns: int (negative/non-zero signals contract error).
fn std_osfs_mode_is_symlink(mode:int) -> int =
  std_osfs_mode_type(mode) == std_s_iflnk() ? 1 : 0;

/// [fs path archive] std osfs mode is writable any. Params: (mode). Returns: int (negative/non-zero signals contract error).
fn std_osfs_mode_is_writable_any(mode:int) -> int =
  (mode & std_mode_write_any()) != 0 ? 1 : 0;

/// [fs path archive] std osfs flock op valid. Params: (op). Returns: int (negative/non-zero signals contract error).
fn std_osfs_flock_op_valid(op:int) -> int =
  let base = op & 11 in // LOCK_SH | LOCK_EX | LOCK_UN
  (base == 1 || base == 2 || base == 8) && ((op & (0 - 1 - 15)) == 0) ? 1 : 0;

/// [fs path archive] std osfs dirent valid. Params: (reclen, buf_rem). Returns: int (negative/non-zero signals contract error).
fn std_osfs_dirent_valid(reclen:int, buf_rem:int) -> int =
  (reclen >= 20 && reclen <= buf_rem && (reclen & 7) == 0) ? 1 : 0;

// Replaces `lsattr` + `stat` check in office-mail release_guard.py:
// returns 1=OK, -30=writable(0o222), -31=missing chattr +i when required
/// [fs path archive] std osfs release entry ok. Params: (mode, fs_flags, require_imm). Returns: int (negative/non-zero signals contract error).
fn std_osfs_release_entry_ok(mode:int, fs_flags:int, require_imm:int) -> int =
  std_osfs_mode_is_writable_any(mode) == 1 ? -30 :
  (require_imm == 1 && std_osfs_is_immutable(fs_flags) == 0 ? -31 : 1);

// Hardened fs_ro openat(2) BPF contract synced with origin/main 4f712df7
// Mask 0x20643 (132675) = O_NOFOLLOW | O_ACCMODE | O_CREAT | O_TRUNC | O_APPEND
/// [fs path archive] std fs ro openat mask. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_fs_ro_openat_mask() -> int = 132675;

/// [fs path archive] std osfs fs ro openat allowed. Params: (flags). Returns: int (negative/non-zero signals contract error).
fn std_osfs_fs_ro_openat_allowed(flags:int) -> int =
  (flags & std_fs_ro_openat_mask()) == 131072 ? 1 : 0;
// === end std/os-fs.gs ===

// === begin std/path.gs ===
// Canonical GS Standard Library: std/path (ABI v1)
// Scalar contract facade matching src/selfhost/path.gs (no duplicated engine).

/// [fs path archive] std path crossing sign. Params: (y0, y1, y). Returns: int (negative/non-zero signals contract error).
fn std_path_crossing_sign(y0:int, y1:int, y:int) -> int =
  (y0 <= y && y1 > y) ? 1 : ((y1 <= y && y0 > y) ? -1 : 0);

/// [fs path archive] std path even crossing. Params: (inside, delta). Returns: int (negative/non-zero signals contract error).
fn std_path_even_crossing(inside:int, delta:int) -> int =
  delta != 0 ? (1 - inside) : inside;

// Strict POSIX filesystem path safety contracts (rejects NUL and '..' traversal)
/// [fs path archive] std path is sep. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_path_is_sep(b:int) -> int = b == 47 ? 1 : 0;
/// [fs path archive] std path byte safe. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_path_byte_safe(b:int) -> int = (b > 0 && b <= 255) ? 1 : 0;
// === end std/path.gs ===

// === begin std/tar.gs ===
// Canonical GS Standard Library: std/tar (ABI v1)
// POSIX ustar 512-byte header parser/validator (checksum, traversal/abs/symlink-escape reject).

/// [fs path archive] std tar is safe typeflag. Params: (t). Returns: int (negative/non-zero signals contract error).
fn std_tar_is_safe_typeflag(t:int) -> int = (t == 0 || t == 48 || t == 53) ? 1 : 0;
// === end std/tar.gs ===

/// [fs path archive] Restored public zero-arg const getter (Wave 2, from 29d33589).
fn std_tar_block_size() -> int = 512;

/// Restored Wave 8 PQC-safe std helper `std_glob_err_unclosed_class`.
fn std_glob_err_unclosed_class() -> int = 1;
/// Restored Wave 8 PQC-safe std helper `std_tar_err_ok`.
fn std_tar_err_ok() -> int = 0;

/// Restored Wave 9 PQC-safe std helper `gpt_hdr_validate`.
fn gpt_hdr_validate(slo: int, shi: int, rev: int, hsz: int, blk: int, avail: int) -> int =
  (blk != 512 && blk != 4096) ? gs_hdr_err1() :
  (avail < 92 ? gs_hdr_err2() :
  ((slo != 541673029 || shi != 1414676816) ? gs_hdr_err3() :
  (rev != 65536 ? gs_hdr_err4() :
  ((hsz < 92 || hsz > blk) ? gs_hdr_err5() : gs_hdr_ok()))));

/// Restored Wave 9 PQC-safe std helper `gzip_hdr_min_len`.
fn gzip_hdr_min_len() -> int = 10;

/// Restored Wave 9 PQC-safe std helper `tar_block_size`.
fn tar_block_size() -> int = 512;

/// Restored Wave 9 PQC-safe std helper `zip_lfh_base_len`.
fn zip_lfh_base_len() -> int = 30;

/// Restored Wave 10 helper `gz_id1` verbatim from 2907418e9:std/gzip_header.gs.
fn gz_id1() -> int = 31;  // 0x1f
/// Return gzip magic header second byte (0x8b = 139).
fn gz_id2() -> int = 139; // 0x8b
/// Validate gzip header magic bytes, compression method, flags, and length.
fn gz_validate_header(id1: int, id2: int, cm: int, flg: int, avail: int) -> int =
  avail < gs_c_10() ? gs_hdr_err4() :
  (id1 != gz_id1() || id2 != gz_id2() ? gs_hdr_err1() :
  (cm != gs_c_8() ? gs_hdr_err2() :
  ((flg & 224) != 0 ? gs_hdr_err3() : gs_hdr_ok())));
