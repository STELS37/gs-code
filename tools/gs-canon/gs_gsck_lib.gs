// tools/gs-canon/gs_gsck_lib.gs
// Shared pure-GS zero-libc hardened GSCK 64-byte persistent checkpoint helpers.
// Enforces O_NOFOLLOW (131072/131649), exact regular-file mode 0600 (33152),
// atomic write(64) -> fsync(fd) -> close(fd) -> rename(tmp, path) -> fsync(parent_dir),
// strict header validation ("GSCK", reserved=0, exact len=64), and branchless CT 32-byte compare.
// Zero recursion (bounded iterate), zero hidden globals, zero libc.

/// [gs_gsck_lib] gsck u8 (b, o) -> int [effect: mmap].
effect(mmap) fn gsck_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// [gs_gsck_lib] gsck sb (b, o, v) -> int [effect: mmap].
effect(mmap) fn gsck_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// [gs_gsck_lib] gsck get32le (b, o) -> int [effect: mmap].
effect(mmap) fn gsck_get32le(b:int, o:int) -> int =
  gsck_u8(b, o) | (gsck_u8(b, o + 1) << 8) |
  (gsck_u8(b, o + 2) << 16) | (gsck_u8(b, o + 3) << 24);

/// [gs_gsck_lib] gsck put32le (b, o, v) -> int [effect: mmap].
effect(mmap) fn gsck_put32le(b:int, o:int, v:int) -> int =
  (gsck_sb(b, o, v & 255) + gsck_sb(b, o + 1, (v >> 8) & 255) +
   gsck_sb(b, o + 2, (v >> 16) & 255) + gsck_sb(b, o + 3, (v >> 24) & 255)) & 0;

/// [gs_gsck_lib] gsck put64le (b, o, v) -> int [effect: mmap].
effect(mmap) fn gsck_put64le(b:int, o:int, v:int) -> int =
  (gsck_put32le(b, o, v & 4294967295) +
   gsck_put32le(b, o + 4, (v >> 32) & 4294967295)) & 0;

/// [gs_gsck_lib] gsck get64le (b, o) -> int [effect: mmap].
effect(mmap) fn gsck_get64le(b:int, o:int) -> int =
  gsck_get32le(b, o) | (gsck_get32le(b, o + 4) << 32);

/// [gs_gsck_lib] gsck cstr step (len, i, dst, src) -> int [effect: mmap].
effect(mmap) fn gsck_cstr_step(len:int, i:int, dst:int, src:int) -> int =
  (i != len) ? len :
  let ch = gsck_u8(src, i) in
  (ch == 0) ? len :
  len + 1 + gsck_sb(dst, i, ch);

/// [gs_gsck_lib] gsck copy step (acc, i, dst, src) -> int [effect: mmap].
effect(mmap) fn gsck_copy_step(acc:int, i:int, dst:int, src:int) -> int =
  acc + gsck_sb(dst, i, gsck_u8(src, i));

/// [gs_gsck_lib] gsck last slash step (last, i, buf) -> int [effect: mmap].
effect(mmap) fn gsck_last_slash_step(last:int, i:int, buf:int) -> int =
  (gsck_u8(buf, i) == 47) ? i : last;

/// [gs_gsck_lib] gsck make tmp (tbuf, path) -> int [effect: mmap].
effect(mmap) fn gsck_make_tmp(tbuf:int, path:int) -> int =
  let n = iterate(gsck_cstr_step, 480, 0, tbuf, path) in
  (n <= 0 || n >= 480) ? 0 :
  n + ((gsck_sb(tbuf, n, 46) + gsck_sb(tbuf, n + 1, 116) +
        gsck_sb(tbuf, n + 2, 109) + gsck_sb(tbuf, n + 3, 112) +
        gsck_sb(tbuf, n + 4, 0)) & 0);

/// [gs_gsck_lib] gsck make parent (dbuf, tbuf, n) -> int [effect: mmap].
effect(mmap) fn gsck_make_parent(dbuf:int, tbuf:int, n:int) -> int =
  let last = iterate(gsck_last_slash_step, n, 0 - 1, tbuf) in
  (last < 0) ? ((gsck_sb(dbuf, 0, 46) + gsck_sb(dbuf, 1, 0)) & 0) :
  (last == 0) ? ((gsck_sb(dbuf, 0, 47) + gsck_sb(dbuf, 1, 0)) & 0) :
  let _c = iterate(gsck_copy_step, last, 0, dbuf, tbuf) in
  ((_c & 0) + gsck_sb(dbuf, last, 0)) & 0;

// Branchless constant-time 32-byte equality: returns 1 if equal, 0 otherwise.
/// [gs_gsck_lib] gsck ct eq32 (a, b) -> int [effect: mmap].
effect(mmap) fn gsck_ct_eq32(a:int, b:int) -> int =
  let d = (buf_u64(a, 0) ^ buf_u64(b, 0)) |
          (buf_u64(a, 8) ^ buf_u64(b, 8)) |
          (buf_u64(a, 16) ^ buf_u64(b, 16)) |
          (buf_u64(a, 24) ^ buf_u64(b, 24)) in
  d == 0 ? 1 : 0;

/// [gs_gsck_lib] gsck write hdr (ck64, ep, seq_hi, win64) -> int [effect: mmap].
effect(mmap) fn gsck_write_hdr(ck64:int, ep:int, seq_hi:int, win64:int) -> int =
  (gsck_sb(ck64, 0, 71) + gsck_sb(ck64, 1, 83) +
   gsck_sb(ck64, 2, 67) + gsck_sb(ck64, 3, 75) +
   gsck_put32le(ck64, 4, ep) +
   gsck_put64le(ck64, 8, seq_hi) +
   gsck_put64le(ck64, 16, win64) +
   gsck_put64le(ck64, 24, 0)) & 0;

/// [gs_gsck_lib] gsck hdr valid (ck64, ck_len) -> int [effect: mmap].
effect(mmap) fn gsck_hdr_valid(ck64:int, ck_len:int) -> int =
  (ck_len == 64 &&
   gsck_u8(ck64, 0) == 71 && gsck_u8(ck64, 1) == 83 &&
   gsck_u8(ck64, 2) == 67 && gsck_u8(ck64, 3) == 75 &&
   gsck_get64le(ck64, 24) == 0) ? 1 : 0;

// Atomic hardened disk commit:
//   O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW (131649), mode 0600 (384)
//   -> write(64) -> fsync(fd) -> close(fd) -> rename(tmp, path)
//   -> openat(parent_dir, O_RDONLY|O_DIRECTORY|O_NOFOLLOW (196608)) -> fsync(dfd) -> close(dfd).
/// [gs_gsck_lib] gsck disk commit (ck64, path, tbuf, dbuf) -> int [effect: mmap, openat, write, fsync, close, rename].
effect(mmap, openat, write, fsync, close, rename) fn gsck_disk_commit(ck64:int, path:int, tbuf:int, dbuf:int) -> int =
  let n = gsck_make_tmp(tbuf, path) in
  (n <= 0) ? 51 :
  let fd = sys_openat(0 - 100, tbuf, 131649, 384) in
  (fd < 0) ? 53 :
  let nw = sys_write(fd, ck64, 64) in
  let fs = sys_fsync(fd) in
  let cl = sys_close(fd) in
  (nw != 64 || fs != 0 || cl != 0) ? 54 :
  (sys_rename(tbuf, path) != 0) ? 55 :
  let _pd = gsck_make_parent(dbuf, tbuf, n) in
  let dfd = sys_openat(0 - 100, dbuf + (_pd & 0), 196608, 0) in
  (dfd < 0) ? 56 :
  let dfs = sys_fsync(dfd) in
  let dcl = sys_close(dfd) in
  (dfs != 0 || dcl != 0) ? 56 : 0;

// Hardened disk read + header validation (caller verifies 256-bit SHAKE256 MAC via gsck_ct_eq32):
//   O_RDONLY|O_NOFOLLOW (131072) -> fstat regular file & exact mode 0600 (33152) -> read(65) == 64 -> hdr valid.
/// [gs_gsck_lib] gsck disk read verified (path, ck64, stbuf) -> int [effect: mmap, openat, read, close, fstat].
effect(mmap, openat, read, close, fstat) fn gsck_disk_read_verified(path:int, ck64:int, stbuf:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  (fd < 0) ? 52 :
  let fst = sys_fstat(fd, stbuf) in
  let mode = (fst == 0) ? (gsck_get32le(stbuf, 24) & 65535) : 0 in
  (fst != 0 || mode != 33152) ? (let _c0 = sys_close(fd) in 52 + (_c0 & 0)) :
  let nr = sys_read(fd, ck64, 65) in
  let cl = sys_close(fd) in
  (nr != 64 || cl != 0) ? 52 :
  (gsck_hdr_valid(ck64, nr) == 1) ? 0 : 52;
