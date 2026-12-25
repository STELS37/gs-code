// Canonical GS Standard Library: std/os-fs (ABI v1)
// Zero-libc Linux x86-64 OS/FS syscall numbers, mode/immutable/flock/getdents64
// contract primitives for replacing shell lsattr/stat/flock/find calls.
import std/bits

// Linux x86-64 syscall numbers
fn std_sys_close() -> int = 3;
fn std_sys_fstat() -> int = 5;
fn std_sys_lstat() -> int = 6;
fn std_sys_ioctl() -> int = 16;
fn std_sys_flock() -> int = 73;
fn std_sys_getdents64() -> int = 217;
fn std_sys_openat() -> int = 257;
fn std_sys_readlinkat() -> int = 267;

// ext4/FS ioctl flags (FS_IOC_GETFLAGS = 0x80086601)
fn std_fs_ioc_getflags() -> int = 2148034049;
fn std_fs_immutable_fl() -> int = 16;
fn std_fs_append_fl() -> int = 32;

// flock(2) operation flags
fn std_flock_sh() -> int = 1;
fn std_flock_ex() -> int = 2;
fn std_flock_nb() -> int = 4;
fn std_flock_un() -> int = 8;

// POSIX st_mode masks
fn std_s_ifmt() -> int = 61440;
fn std_s_ifdir() -> int = 16384;
fn std_s_ifreg() -> int = 32768;
fn std_s_iflnk() -> int = 40960;
fn std_mode_write_any() -> int = 146; // 0o222

// getdents64 d_type constants
fn std_dt_dir() -> int = 4;
fn std_dt_reg() -> int = 8;
fn std_dt_lnk() -> int = 10;

fn std_osfs_is_immutable(fs_flags:int) -> int =
  std_bit_has_mask(fs_flags, std_fs_immutable_fl());

fn std_osfs_is_append_only(fs_flags:int) -> int =
  std_bit_has_mask(fs_flags, std_fs_append_fl());

fn std_osfs_mode_type(mode:int) -> int =
  mode & std_s_ifmt();

fn std_osfs_mode_is_reg(mode:int) -> int =
  std_osfs_mode_type(mode) == std_s_ifreg() ? 1 : 0;

fn std_osfs_mode_is_dir(mode:int) -> int =
  std_osfs_mode_type(mode) == std_s_ifdir() ? 1 : 0;

fn std_osfs_mode_is_symlink(mode:int) -> int =
  std_osfs_mode_type(mode) == std_s_iflnk() ? 1 : 0;

fn std_osfs_mode_is_writable_any(mode:int) -> int =
  (mode & std_mode_write_any()) != 0 ? 1 : 0;

fn std_osfs_flock_op_valid(op:int) -> int =
  let base = op & 11 in // LOCK_SH | LOCK_EX | LOCK_UN
  (base == 1 || base == 2 || base == 8) && ((op & (0 - 1 - 15)) == 0) ? 1 : 0;

fn std_osfs_dirent_valid(reclen:int, buf_rem:int) -> int =
  (reclen >= 20 && reclen <= buf_rem && (reclen & 7) == 0) ? 1 : 0;

// Replaces `lsattr` + `stat` check in office-mail release_guard.py:
// returns 1=OK, -30=writable(0o222), -31=missing chattr +i when required
fn std_osfs_release_entry_ok(mode:int, fs_flags:int, require_imm:int) -> int =
  std_osfs_mode_is_writable_any(mode) == 1 ? -30 :
  (require_imm == 1 && std_osfs_is_immutable(fs_flags) == 0 ? -31 : 1);

// Hardened fs_ro openat(2) BPF contract synced with origin/main 4f712df7
// Mask 0x20643 (132675) = O_NOFOLLOW | O_ACCMODE | O_CREAT | O_TRUNC | O_APPEND
fn std_o_creat() -> int = 64;
fn std_o_trunc() -> int = 512;
fn std_o_append() -> int = 1024;
fn std_o_nofollow() -> int = 131072;
fn std_fs_ro_openat_mask() -> int = 132675;

fn std_osfs_fs_ro_openat_allowed(flags:int) -> int =
  (flags & std_fs_ro_openat_mask()) == std_o_nofollow() ? 1 : 0;
