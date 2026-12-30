/// Pure-GS zero-libc replacement for /usr/local/bin/gs-priv-cache-exec.
/// Provides private mount-namespace /var/tmp tmpfs cache isolation via
/// /usr/bin/unshare + self re-exec, /usr/bin/mount, /usr/bin/umount,
/// repeatable --bind directory preservation, $PATH lookup, exit-code
/// propagation, fail-closed error handling, and --selftest.
///
/// Memory map (single 1 MiB sys_mmap_rw arena, BRKS=0, MMAPS=1):
///   0..255        : state u64 slots
///   256..511      : stat buffer (x86_64 struct stat, 144 B)
///   512..767      : timespec + decimal scratch
///   1024..2047    : TMPFS_SIZE (null-terminated)
///   2048..6143    : orig_pwd (4096 B)
///   6144..10239   : mount options buffer (mode=1777,size=...,nosuid,nodev)
///   10240..14335  : selftest marker path
///   14336..18431  : selftest bind_dir path
///   18432..22527  : bind probe / mountpoint buffer (/mnt/b<i>)
///   22528..26623  : $PATH candidate path buffer
///   26624..30719  : self executable path (/proc/self/exe)
///   30720..34815  : argv pointer array (up to 512 pointers)
///   34816..38911  : helper argv pointer array (up to 32 pointers)
///   38912..55295  : binds path storage (32 x 512 B)
///   55296..63487  : static literal scratch buffer
///   65536..131071 : /proc/self/mounts read buffer (64 KiB)
///   131072..196607: general I/O / scratch buffer (64 KiB)

/// Combine a write return value as a zero-mask dependency guard.
fn zmask(v:int) -> int = v & 0;

/// Read a single unsigned byte from memory at base + off.
fn rb(b:int, off:int) -> int = buf_byte(b, off);

/// Write a single byte to memory at base + off, returning masked 0.
fn wb(b:int, off:int, v:int) -> int = zmask(buf_set_byte(b, off, v));

/// Read a 64-bit integer from scratch slot index idx (offset idx * 8).
fn sget(b:int, idx:int) -> int = buf_u64(b, idx * 8);

/// Write a 64-bit integer to scratch slot index idx, returning masked 0.
fn sset(b:int, idx:int, v:int) -> int = (buf_set_u64(b, idx * 8, v) & 0);

/// Return length of NUL-terminated C string at ptr (bounded by maxn).
fn cstrlen_step(b:int, i:int) -> int =
  sget(b, 14) != 0 ? b :
  b + (buf_byte(sget(b, 12), i) == 0 ? sset(b, 14, 1) : sset(b, 13, i + 1));

/// Compute length of NUL-terminated string at ptr up to maxn bytes.
fn cstrlen(b:int, ptr:int, maxn:int) -> int =
  ptr == 0 ? 0 :
  let _0 = sset(b, 12, ptr) + sset(b, 13, 0) + sset(b, 14, 0) in
  let _1 = iterate(cstrlen_step, maxn, b + _0) in
  sget(b, 13) + zmask(_1);

/// Step helper for copying a NUL-terminated C string from src to dst.
fn cstrcpy_step(b:int, i:int) -> int =
  sget(b, 14) != 0 ? b :
  let ch = buf_byte(sget(b, 12), i) in
  let _w = buf_set_byte(sget(b, 11), i, ch) in
  b + (ch == 0 ? (sset(b, 14, 1) + zmask(_w)) : (sset(b, 13, i + 1) + zmask(_w)));

/// Copy NUL-terminated C string from src to dst (up to maxn-1 bytes + NUL).
fn cstrcpy(b:int, dst:int, src:int, maxn:int) -> int =
  let _0 = sset(b, 11, dst) + sset(b, 12, src) + sset(b, 13, 0) + sset(b, 14, 0) in
  let _1 = iterate(cstrcpy_step, maxn - 1, b + _0) in
  let n = sget(b, 13) in
  let _z = buf_set_byte(dst, n, 0) in
  n + zmask(_1) + zmask(_z);

/// Step helper for comparing two NUL-terminated C strings.
fn cstreq_step(b:int, i:int) -> int =
  sget(b, 14) != 0 ? b :
  let c1 = buf_byte(sget(b, 11), i) in
  let c2 = buf_byte(sget(b, 12), i) in
  b + (c1 != c2 ? (sset(b, 13, 0) + sset(b, 14, 1)) :
  (c1 == 0 ? (sset(b, 13, 1) + sset(b, 14, 1)) : 0));

/// Return 1 if NUL-terminated C strings p1 and p2 are identical, else 0.
fn cstreq(b:int, p1:int, p2:int) -> int =
  (p1 == 0 || p2 == 0) ? 0 :
  let _0 = sset(b, 11, p1) + sset(b, 12, p2) + sset(b, 13, 0) + sset(b, 14, 0) in
  let _1 = iterate(cstreq_step, 4096, b + _0) in
  sget(b, 13) + zmask(_1);

/// Step helper for checking if string p contains byte needle.
fn str_has_byte_step(b:int, i:int) -> int =
  sget(b, 14) != 0 ? b :
  let ch = buf_byte(sget(b, 11), i) in
  b + (ch == 0 ? sset(b, 14, 1) :
  (ch == sget(b, 12) ? (sset(b, 13, 1) + sset(b, 14, 1)) : 0));

/// Return 1 if NUL-terminated string p contains byte ch, else 0.
fn str_has_byte(b:int, p:int, ch:int) -> int =
  let _0 = sset(b, 11, p) + sset(b, 12, ch) + sset(b, 13, 0) + sset(b, 14, 0) in
  let _1 = iterate(str_has_byte_step, 4096, b + _0) in
  sget(b, 13) + zmask(_1);

/// Step helper for appending a NUL-terminated C string at dst + cur_len.
fn cstrcat_step(b:int, i:int) -> int =
  sget(b, 14) != 0 ? b :
  let pos = sget(b, 13) in
  pos >= sget(b, 15) ? (b + sset(b, 14, 1)) :
  let ch = buf_byte(sget(b, 12), i) in
  ch == 0 ? (b + sset(b, 14, 1)) :
  (b + wb(sget(b, 11), pos, ch) + sset(b, 13, pos + 1));

/// Append src to dst starting at offset cur_len, NUL-terminating at cap.
fn cstrcat(b:int, dst:int, cur_len:int, src:int, cap:int) -> int =
  let _0 = sset(b, 11, dst) + sset(b, 12, src) + sset(b, 13, cur_len) + sset(b, 14, 0) + sset(b, 15, cap - 1) in
  let _1 = iterate(cstrcat_step, cap - 1, b + _0) in
  let n = sget(b, 13) in
  n + wb(dst, n, 0) + zmask(_1);

/// Step helper for converting non-negative integer to decimal digits reversed.
fn fmt_u64_rev_step(b:int, i:int) -> int =
  let v = sget(b, 20) in
  v == 0 ? b :
  let n = sget(b, 21) in
  let d = v - (v / 10) * 10 in
  b + wb(b, 560 + n, 48 + d) + sset(b, 20, v / 10) + sset(b, 21, n + 1) + zmask(i);

/// Step helper for reversing decimal digits into dst buffer.
fn fmt_u64_copy_step(b:int, i:int) -> int =
  let n = sget(b, 21) in
  i >= n ? b :
  b + wb(sget(b, 22), sget(b, 23) + i, rb(b, 560 + (n - 1 - i)));

/// Format unsigned integer val in decimal at dst+off, return new length.
fn fmt_u64(b:int, dst:int, off:int, val:int) -> int =
  val == 0 ? (off + 1 + wb(dst, off, 48) + wb(dst, off + 1, 0)) :
  let _0 = sset(b, 20, val) + sset(b, 21, 0) + sset(b, 22, dst) + sset(b, 23, off) in
  let _1 = iterate(fmt_u64_rev_step, 24, b + _0) in
  let n = sget(b, 21) in
  let _2 = iterate(fmt_u64_copy_step, n, b + zmask(_1)) in
  off + n + wb(dst, off + n, 0) + zmask(_2);

/// Write NUL-terminated string at ptr to file descriptor fd.
effect(write) fn write_cstr(b:int, fd:int, ptr:int) -> int =
  let n = cstrlen(b, ptr, 8192) in
  n > 0 ? sys_write(fd, ptr, n) : 0;

/// Step helper for writing a literal sequence of bytes into b+off.
fn wr_q(b:int, off:int, q:int) -> int = (buf_set_u64(b, off, q) & 0);

/// Populate static string "/usr/bin/unshare" at b+55296.
fn lit_unshare(b:int) -> int =
  let p = b + 55296 in
  p + wr_q(p, 0, 7955998172649846063) + wr_q(p, 8, 7310012246416848175) + wb(p, 16, 0);

/// Populate static string "/usr/bin/mount" at b+55328.
fn lit_mount(b:int) -> int =
  let p = b + 55328 in
  p + wr_q(p, 0, 7955998172649846063) + wb(p, 8, 47) + wb(p, 9, 109) + wb(p, 10, 111) + wb(p, 11, 117) + wb(p, 12, 110) + wb(p, 13, 116) + wb(p, 14, 0);

/// Populate static string "/usr/bin/umount" at b+55360.
fn lit_umount(b:int) -> int =
  let p = b + 55360 in
  p + wr_q(p, 0, 7955998172649846063) + wb(p, 8, 47) + wb(p, 9, 117) + wb(p, 10, 109) + wb(p, 11, 111) + wb(p, 12, 117) + wb(p, 13, 110) + wb(p, 14, 116) + wb(p, 15, 0);

/// Populate static string "-m" at b+55392.
fn lit_dash_m(b:int) -> int =
  let p = b + 55392 in
  p + wb(p, 0, 45) + wb(p, 1, 109) + wb(p, 2, 0);

/// Populate static string "--propagation" at b+55408.
fn lit_propagation(b:int) -> int =
  let p = b + 55408 in
  p + wr_q(p, 0, 7449358882611146029) + wb(p, 8, 97) + wb(p, 9, 116) + wb(p, 10, 105) + wb(p, 11, 111) + wb(p, 12, 110) + wb(p, 13, 0);

/// Populate static string "private" at b+55440.
fn lit_private(b:int) -> int =
  let p = b + 55440 in
  p + wb(p, 0, 112) + wb(p, 1, 114) + wb(p, 2, 105) + wb(p, 3, 118) + wb(p, 4, 97) + wb(p, 5, 116) + wb(p, 6, 101) + wb(p, 7, 0);

/// Populate static string "--__gs_priv_inner" at b+55472.
fn lit_inner(b:int) -> int =
  let p = b + 55472 in
  p + wr_q(p, 0, 8097317542854339885) + wr_q(p, 8, 7308900644121110898) + wb(p, 16, 114) + wb(p, 17, 0);

/// Populate static string "--make-rprivate" at b+55504.
fn lit_make_rprivate(b:int) -> int =
  let p = b + 55504 in
  p + wr_q(p, 0, 8227343606146215213) + wb(p, 8, 112) + wb(p, 9, 114) + wb(p, 10, 105) + wb(p, 11, 118) + wb(p, 12, 97) + wb(p, 13, 116) + wb(p, 14, 101) + wb(p, 15, 0);

/// Populate static string "/" at b+55536.
fn lit_slash(b:int) -> int =
  let p = b + 55536 in
  p + wb(p, 0, 47) + wb(p, 1, 0);

/// Populate static string "-t" at b+55552.
fn lit_dash_t(b:int) -> int =
  let p = b + 55552 in
  p + wb(p, 0, 45) + wb(p, 1, 116) + wb(p, 2, 0);

/// Populate static string "tmpfs" at b+55568.
fn lit_tmpfs(b:int) -> int =
  let p = b + 55568 in
  p + wb(p, 0, 116) + wb(p, 1, 109) + wb(p, 2, 112) + wb(p, 3, 102) + wb(p, 4, 115) + wb(p, 5, 0);

/// Populate static string "-o" at b+55584.
fn lit_dash_o(b:int) -> int =
  let p = b + 55584 in
  p + wb(p, 0, 45) + wb(p, 1, 111) + wb(p, 2, 0);

/// Populate static string "mode=0700,size=1m" at b+55600.
fn lit_mnt_opts(b:int) -> int =
  let p = b + 55600 in
  p + wr_q(p, 0, 3474298677791846253) + wr_q(p, 8, 3548103657867390000) + wb(p, 16, 109) + wb(p, 17, 0);

/// Populate static string "/mnt" at b+55632.
fn lit_mnt(b:int) -> int =
  let p = b + 55632 in
  p + wb(p, 0, 47) + wb(p, 1, 109) + wb(p, 2, 110) + wb(p, 3, 116) + wb(p, 4, 0);

/// Populate static string "/var/tmp" at b+55648.
fn lit_vartmp(b:int) -> int =
  let p = b + 55648 in
  p + wr_q(p, 0, 8101259051840665135) + wb(p, 8, 0);

/// Populate static string "--bind" at b+55680.
fn lit_bind(b:int) -> int =
  let p = b + 55680 in
  p + wb(p, 0, 45) + wb(p, 1, 45) + wb(p, 2, 98) + wb(p, 3, 105) + wb(p, 4, 110) + wb(p, 5, 100) + wb(p, 6, 0);

/// Populate static string "-l" at b+55696.
fn lit_dash_l(b:int) -> int =
  let p = b + 55696 in
  p + wb(p, 0, 45) + wb(p, 1, 108) + wb(p, 2, 0);

/// Populate static string "--" at b+55712.
fn lit_ddash(b:int) -> int =
  let p = b + 55712 in
  p + wb(p, 0, 45) + wb(p, 1, 45) + wb(p, 2, 0);

/// Populate static string "--size" at b+55728.
fn lit_size(b:int) -> int =
  let p = b + 55728 in
  p + wb(p, 0, 45) + wb(p, 1, 45) + wb(p, 2, 115) + wb(p, 3, 105) + wb(p, 4, 122) + wb(p, 5, 101) + wb(p, 6, 0);

/// Populate static string "--selftest" at b+55744.
fn lit_selftest(b:int) -> int =
  let p = b + 55744 in
  p + wr_q(p, 0, 7310580710873705773) + wb(p, 8, 115) + wb(p, 9, 116) + wb(p, 10, 0);

/// Populate static string "-h" at b+55776.
fn lit_dash_h(b:int) -> int =
  let p = b + 55776 in
  p + wb(p, 0, 45) + wb(p, 1, 104) + wb(p, 2, 0);

/// Populate static string "--help" at b+55792.
fn lit_help(b:int) -> int =
  let p = b + 55792 in
  p + wb(p, 0, 45) + wb(p, 1, 45) + wb(p, 2, 104) + wb(p, 3, 101) + wb(p, 4, 108) + wb(p, 5, 112) + wb(p, 6, 0);

/// Populate static string "128M" at b+55808.
fn lit_128m(b:int) -> int =
  let p = b + 55808 in
  p + wb(p, 0, 49) + wb(p, 1, 50) + wb(p, 2, 56) + wb(p, 3, 77) + wb(p, 4, 0);

/// Populate static string "16M" at b+55824.
fn lit_16m(b:int) -> int =
  let p = b + 55824 in
  p + wb(p, 0, 49) + wb(p, 1, 54) + wb(p, 2, 77) + wb(p, 3, 0);

/// Populate static string "/proc/self/exe" at b+55840.
fn lit_proc_exe(b:int) -> int =
  let p = b + 55840 in
  p + wr_q(p, 0, 7310238724270485551) + wb(p, 8, 108) + wb(p, 9, 102) + wb(p, 10, 47) + wb(p, 11, 101) + wb(p, 12, 120) + wb(p, 13, 101) + wb(p, 14, 0);

/// Populate static string "/proc/self/mounts" at b+55872.
fn lit_proc_mounts(b:int) -> int =
  let p = b + 55872 in
  p + wr_q(p, 0, 7310238724270485551) + wr_q(p, 8, 8389772277271455340) + wb(p, 16, 115) + wb(p, 17, 0);

/// Populate static string "GS_PRIV_CACHE_SIZE=" at b+55904.
fn lit_env_size(b:int) -> int =
  let p = b + 55904 in
  p + wr_q(p, 0, 6869758899484840775) + wr_q(p, 8, 5283671539005473091) + wb(p, 16, 90) + wb(p, 17, 69) + wb(p, 18, 61) + wb(p, 19, 0);

/// Populate static string "PATH=" at b+55936.
fn lit_env_path(b:int) -> int =
  let p = b + 55936 in
  p + wb(p, 0, 80) + wb(p, 1, 65) + wb(p, 2, 84) + wb(p, 3, 72) + wb(p, 4, 61) + wb(p, 5, 0);

/// Populate static string "--__gs_selftest_write" at b+55968.
fn lit_probe_w(b:int) -> int =
  let p = b + 55968 in
  p + wr_q(p, 0, 8313490324968123693) + wr_q(p, 8, 6878249410483350629) + wb(p, 16, 119) + wb(p, 17, 114) + wb(p, 18, 105) + wb(p, 19, 116) + wb(p, 20, 101) + wb(p, 21, 0);

/// Populate static string "--__gs_selftest_bind" at b+56000.
fn lit_probe_b(b:int) -> int =
  let p = b + 56000 in
  p + wr_q(p, 0, 8313490324968123693) + wr_q(p, 8, 6878249410483350629) + wb(p, 16, 98) + wb(p, 17, 105) + wb(p, 18, 110) + wb(p, 19, 100) + wb(p, 20, 0);

/// Populate static string "mode=1777,size=" at b+56032.
fn lit_vt_prefix(b:int) -> int =
  let p = b + 56032 in
  p + wr_q(p, 0, 3978702935568969581) + wb(p, 8, 55) + wb(p, 9, 44) + wb(p, 10, 115) + wb(p, 11, 105) + wb(p, 12, 122) + wb(p, 13, 101) + wb(p, 14, 61) + wb(p, 15, 0);

/// Populate static string ",nosuid,nodev" at b+56064.
fn lit_vt_suffix(b:int) -> int =
  let p = b + 56064 in
  p + wr_q(p, 0, 3198797588508667436) + wb(p, 8, 110) + wb(p, 9, 111) + wb(p, 10, 100) + wb(p, 11, 101) + wb(p, 12, 118) + wb(p, 13, 0);

/// Write clean usage message byte-by-byte into b+56384 and return 2.
effect(write) fn show_usage(b:int) -> int =
  let p = b + 56384 in
  let _0 =
    wb(p, 0, 85) + wb(p, 1, 115) + wb(p, 2, 97) + wb(p, 3, 103) + wb(p, 4, 101) +
    wb(p, 5, 58) + wb(p, 6, 32) + wb(p, 7, 103) + wb(p, 8, 115) + wb(p, 9, 45) +
    wb(p, 10, 112) + wb(p, 11, 114) + wb(p, 12, 105) + wb(p, 13, 118) + wb(p, 14, 45) +
    wb(p, 15, 99) + wb(p, 16, 97) + wb(p, 17, 99) + wb(p, 18, 104) + wb(p, 19, 101) +
    wb(p, 20, 45) + wb(p, 21, 101) + wb(p, 22, 120) + wb(p, 23, 101) + wb(p, 24, 99) +
    wb(p, 25, 32) + wb(p, 26, 91) + wb(p, 27, 45) + wb(p, 28, 45) + wb(p, 29, 115) +
    wb(p, 30, 105) + wb(p, 31, 122) + wb(p, 32, 101) + wb(p, 33, 32) + wb(p, 34, 60) +
    wb(p, 35, 115) + wb(p, 36, 105) + wb(p, 37, 122) + wb(p, 38, 101) + wb(p, 39, 62) +
    wb(p, 40, 93) + wb(p, 41, 32) + wb(p, 42, 91) + wb(p, 43, 45) + wb(p, 44, 45) +
    wb(p, 45, 98) + wb(p, 46, 105) + wb(p, 47, 110) + wb(p, 48, 100) + wb(p, 49, 32) +
    wb(p, 50, 60) + wb(p, 51, 100) + wb(p, 52, 105) + wb(p, 53, 114) + wb(p, 54, 62) +
    wb(p, 55, 93) + wb(p, 56, 46) + wb(p, 57, 46) + wb(p, 58, 46) + wb(p, 59, 32) +
    wb(p, 60, 45) + wb(p, 61, 45) + wb(p, 62, 32) + wb(p, 63, 60) + wb(p, 64, 99) +
    wb(p, 65, 111) + wb(p, 66, 109) + wb(p, 67, 109) + wb(p, 68, 97) + wb(p, 69, 110) +
    wb(p, 70, 100) + wb(p, 71, 46) + wb(p, 72, 46) + wb(p, 73, 46) + wb(p, 74, 62) +
    wb(p, 75, 10)
  in
  let _w1 = sys_write(2, p, 76) in
  let _1 =
    wb(p, 0, 32) + wb(p, 1, 32) + wb(p, 2, 32) + wb(p, 3, 32) + wb(p, 4, 32) +
    wb(p, 5, 32) + wb(p, 6, 32) + wb(p, 7, 103) + wb(p, 8, 115) + wb(p, 9, 45) +
    wb(p, 10, 112) + wb(p, 11, 114) + wb(p, 12, 105) + wb(p, 13, 118) + wb(p, 14, 45) +
    wb(p, 15, 99) + wb(p, 16, 97) + wb(p, 17, 99) + wb(p, 18, 104) + wb(p, 19, 101) +
    wb(p, 20, 45) + wb(p, 21, 101) + wb(p, 22, 120) + wb(p, 23, 101) + wb(p, 24, 99) +
    wb(p, 25, 32) + wb(p, 26, 45) + wb(p, 27, 45) + wb(p, 28, 115) + wb(p, 29, 101) +
    wb(p, 30, 108) + wb(p, 31, 102) + wb(p, 32, 116) + wb(p, 33, 101) + wb(p, 34, 115) +
    wb(p, 35, 116) + wb(p, 36, 10)
  in
  let _w2 = sys_write(2, p, 37) in
  2 + zmask(_0) + zmask(_w1) + zmask(_1) + zmask(_w2);

/// Write "--bind target not a directory: <dir>\n" to stderr and return 2.
effect(write) fn show_bind_err(b:int, dirp:int) -> int =
  let p = b + 56384 in
  let _0 =
    wb(p, 0, 103) + wb(p, 1, 115) + wb(p, 2, 45) + wb(p, 3, 112) + wb(p, 4, 114) +
    wb(p, 5, 105) + wb(p, 6, 118) + wb(p, 7, 45) + wb(p, 8, 99) + wb(p, 9, 97) +
    wb(p, 10, 99) + wb(p, 11, 104) + wb(p, 12, 101) + wb(p, 13, 45) + wb(p, 14, 101) +
    wb(p, 15, 120) + wb(p, 16, 101) + wb(p, 17, 99) + wb(p, 18, 58) + wb(p, 19, 32) +
    wb(p, 20, 45) + wb(p, 21, 45) + wb(p, 22, 98) + wb(p, 23, 105) + wb(p, 24, 110) +
    wb(p, 25, 100) + wb(p, 26, 32) + wb(p, 27, 116) + wb(p, 28, 97) + wb(p, 29, 114) +
    wb(p, 30, 103) + wb(p, 31, 101) + wb(p, 32, 116) + wb(p, 33, 32) + wb(p, 34, 110) +
    wb(p, 35, 111) + wb(p, 36, 116) + wb(p, 37, 32) + wb(p, 38, 97) + wb(p, 39, 32) +
    wb(p, 40, 100) + wb(p, 41, 105) + wb(p, 42, 114) + wb(p, 43, 101) + wb(p, 44, 99) +
    wb(p, 45, 116) + wb(p, 46, 111) + wb(p, 47, 114) + wb(p, 48, 121) + wb(p, 49, 58) +
    wb(p, 50, 32) + wb(p, 51, 0)
  in
  let _w1 = sys_write(2, p, 51) in
  let _w2 = write_cstr(b, 2, dirp) in
  let _n = wb(p, 0, 10) in
  let _w3 = sys_write(2, p, 1) in
  2 + zmask(_0) + zmask(_w1) + zmask(_w2) + zmask(_n) + zmask(_w3);

/// Write selftest PASS line to stdout and return 0.
effect(write) fn show_selftest_pass(b:int) -> int =
  let p = b + 56384 in
  let _0 =
    wb(p, 0, 71) + wb(p, 1, 83) + wb(p, 2, 95) + wb(p, 3, 80) + wb(p, 4, 82) +
    wb(p, 5, 73) + wb(p, 6, 86) + wb(p, 7, 95) + wb(p, 8, 67) + wb(p, 9, 65) +
    wb(p, 10, 67) + wb(p, 11, 72) + wb(p, 12, 69) + wb(p, 13, 95) + wb(p, 14, 69) +
    wb(p, 15, 88) + wb(p, 16, 69) + wb(p, 17, 67) + wb(p, 18, 95) + wb(p, 19, 83) +
    wb(p, 20, 69) + wb(p, 21, 76) + wb(p, 22, 70) + wb(p, 23, 84) + wb(p, 24, 69) +
    wb(p, 25, 83) + wb(p, 26, 84) + wb(p, 27, 61) + wb(p, 28, 80) + wb(p, 29, 65) +
    wb(p, 30, 83) + wb(p, 31, 83) + wb(p, 32, 32) + wb(p, 33, 104) + wb(p, 34, 111) +
    wb(p, 35, 115) + wb(p, 36, 116) + wb(p, 37, 95) + wb(p, 38, 118) + wb(p, 39, 97) +
    wb(p, 40, 114) + wb(p, 41, 116) + wb(p, 42, 109) + wb(p, 43, 112) + wb(p, 44, 95) +
    wb(p, 45, 117) + wb(p, 46, 110) + wb(p, 47, 116) + wb(p, 48, 111) + wb(p, 49, 117) +
    wb(p, 50, 99) + wb(p, 51, 104) + wb(p, 52, 101) + wb(p, 53, 100) + wb(p, 54, 61) +
    wb(p, 55, 49) + wb(p, 56, 32) + wb(p, 57, 116) + wb(p, 58, 109) + wb(p, 59, 112) +
    wb(p, 60, 102) + wb(p, 61, 115) + wb(p, 62, 95) + wb(p, 63, 105) + wb(p, 64, 115) +
    wb(p, 65, 111) + wb(p, 66, 108) + wb(p, 67, 97) + wb(p, 68, 116) + wb(p, 69, 101) +
    wb(p, 70, 100) + wb(p, 71, 61) + wb(p, 72, 49) + wb(p, 73, 32) + wb(p, 74, 98) +
    wb(p, 75, 105) + wb(p, 76, 110) + wb(p, 77, 100) + wb(p, 78, 95) + wb(p, 79, 111) +
    wb(p, 80, 107) + wb(p, 81, 61) + wb(p, 82, 49) + wb(p, 83, 10)
  in
  let _w = sys_write(1, p, 84) in
  0 + zmask(_0) + zmask(_w);

/// Write selftest host-leak FAIL line to stderr and return 1.
effect(write) fn show_selftest_leak(b:int, basep:int) -> int =
  let p = b + 56384 in
  let _0 =
    wb(p, 0, 71) + wb(p, 1, 83) + wb(p, 2, 95) + wb(p, 3, 80) + wb(p, 4, 82) +
    wb(p, 5, 73) + wb(p, 6, 86) + wb(p, 7, 95) + wb(p, 8, 67) + wb(p, 9, 65) +
    wb(p, 10, 67) + wb(p, 11, 72) + wb(p, 12, 69) + wb(p, 13, 95) + wb(p, 14, 69) +
    wb(p, 15, 88) + wb(p, 16, 69) + wb(p, 17, 67) + wb(p, 18, 95) + wb(p, 19, 83) +
    wb(p, 20, 69) + wb(p, 21, 76) + wb(p, 22, 70) + wb(p, 23, 84) + wb(p, 24, 69) +
    wb(p, 25, 83) + wb(p, 26, 84) + wb(p, 27, 61) + wb(p, 28, 70) + wb(p, 29, 65) +
    wb(p, 30, 73) + wb(p, 31, 76) + wb(p, 32, 32) + wb(p, 33, 114) + wb(p, 34, 101) +
    wb(p, 35, 97) + wb(p, 36, 115) + wb(p, 37, 111) + wb(p, 38, 110) + wb(p, 39, 61) +
    wb(p, 40, 104) + wb(p, 41, 111) + wb(p, 42, 115) + wb(p, 43, 116) + wb(p, 44, 95) +
    wb(p, 45, 109) + wb(p, 46, 97) + wb(p, 47, 114) + wb(p, 48, 107) + wb(p, 49, 101) +
    wb(p, 50, 114) + wb(p, 51, 95) + wb(p, 52, 108) + wb(p, 53, 101) + wb(p, 54, 97) +
    wb(p, 55, 107) + wb(p, 56, 101) + wb(p, 57, 100) + wb(p, 58, 32) + wb(p, 59, 98) +
    wb(p, 60, 97) + wb(p, 61, 115) + wb(p, 62, 101) + wb(p, 63, 61)
  in
  let _w1 = sys_write(2, p, 64) in
  let _w2 = write_cstr(b, 2, basep) in
  let _n = wb(p, 0, 10) in
  let _w3 = sys_write(2, p, 1) in
  1 + zmask(_0) + zmask(_w1) + zmask(_w2) + zmask(_n) + zmask(_w3);

/// Return 1 if path exists and is a directory (S_ISDIR via sys_stat).
effect(stat) fn is_dir(b:int, path:int) -> int =
  let rc = sys_stat(path, b + 256) in
  rc != 0 ? 0 :
  let mode = buf_u64(b, 256 + 24) & 61440 in
  mode == 16384 ? 1 : 0;

/// Step helper for creating parent directories in mkdir_p.
fn mkdir_p_step(b:int, i:int) -> int =
  let pos = i + 1 in
  sget(b, 14) != 0 ? b :
  let ch = buf_byte(b + 131072, pos) in
  ch == 0 ? (b + sset(b, 14, 1)) :
  ch == 47 ? (
    let _z = wb(b + 131072, pos, 0) in
    let _m = sys_mkdir(b + 131072, 493) in
    let _r = wb(b + 131072, pos, 47) in
    b + zmask(_z) + zmask(_m) + zmask(_r)
  ) : b;

/// Create directory path and any missing parent components (mode 0755).
effect(mkdir) fn mkdir_p(b:int, path:int) -> int =
  let n = cstrcpy(b, b + 131072, path, 4096) in
  let _0 = sset(b, 14, 0) in
  let _1 = iterate(mkdir_p_step, n, b + _0) in
  let _m = sys_mkdir(b + 131072, 493) in
  is_dir(b, b + 131072) + zmask(_1) + zmask(_m);

/// Step helper for checking prefix match of env entry against key=.
fn prefix_match_step(b:int, i:int) -> int =
  sget(b, 14) != 0 ? b :
  let k = buf_byte(sget(b, 12), i) in
  b + (k == 0 ? (sset(b, 13, 1) + sset(b, 14, 1)) :
  (buf_byte(sget(b, 11), i) != k ? (sset(b, 13, 0) + sset(b, 14, 1)) : 0));

/// Return pointer past key= in env entry if matched, else 0.
fn env_entry_val(b:int, ent:int, keyeq:int) -> int =
  let _0 = sset(b, 11, ent) + sset(b, 12, keyeq) + sset(b, 13, 0) + sset(b, 14, 0) in
  let _1 = iterate(prefix_match_step, 128, b + _0) in
  sget(b, 13) == 1 ? (ent + cstrlen(b, keyeq, 128) + zmask(_1)) : (0 + zmask(_1));

/// Step helper for scanning envp array for key=.
fn env_get_step(b:int, i:int) -> int =
  sget(b, 18) != 0 ? b :
  let envp = sget(b, 16) in
  let ent = buf_u64(envp, i * 8) in
  ent == 0 ? (b + sset(b, 18, 1)) :
  let val = env_entry_val(b, ent, sget(b, 17)) in
  b + (val != 0 ? (sset(b, 19, val) + sset(b, 18, 1)) : 0);

/// Look up NUL-terminated key= in envp array; return value ptr or 0.
fn env_get(b:int, envp:int, keyeq:int) -> int =
  envp == 0 ? 0 :
  let _0 = sset(b, 16, envp) + sset(b, 17, keyeq) + sset(b, 18, 0) + sset(b, 19, 0) in
  let _1 = iterate(env_get_step, 1024, b + _0) in
  sget(b, 19) + zmask(_1);

/// Convert wait4 raw status word into shell-equivalent exit code.
fn wait_exit_code(wstatus:int) -> int =
  let sig = wstatus & 127 in
  sig == 0 ? ((wstatus / 256) & 255) : (128 + sig);

/// Fork, execve path with argv_ptr and envp, wait4, return exit code.
effect(fork, exec, wait) fn run_and_wait(b:int, path:int, argv_ptr:int, envp:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 126 :
  pid == 0 ? (
    let _e = sys_execve(path, argv_ptr, envp) in
    let _x = sys_exit(127 + zmask(_e)) in
    127 + zmask(_x)
  ) : (
    let _z = sset(b, 8, 0) in
    let _w = sys_wait4(pid, b + 64, 0, 0) in
    _w < 0 ? (1 + zmask(_z)) : (wait_exit_code(buf_u64(b, 64)) + zmask(_z))
  );

/// Step helper for extracting one colon-separated directory from PATH.
fn path_scan_step(b:int, i:int) -> int =
  sget(b, 26) != 0 ? b :
  let pat = sget(b, 24) in
  let pos = sget(b, 25) in
  let ch = buf_byte(pat, pos) in
  (ch == 0 || ch == 58) ? (b + sset(b, 26, 1)) :
  let n = sget(b, 27) in
  let _w = n < 3800 ? wb(b + 22528, n, ch) : 0 in
  let _n = n < 3800 ? sset(b, 27, n + 1) : 0 in
  b + sset(b, 25, pos + 1) + zmask(_w) + zmask(_n) + zmask(i);

/// Step helper for trying each directory in PATH with sys_execve.
fn exec_path_step(b:int, i:int) -> int =
  sget(b, 28) != 0 ? b :
  let _0 = sset(b, 26, 0) + sset(b, 27, 0) in
  let _1 = iterate(path_scan_step, 3800, b + _0) in
  let dlen = sget(b, 27) in
  let dlen2 = dlen == 0 ? (wb(b + 22528, 0, 46) + 1) : dlen in
  let _s = wb(b + 22528, dlen2, 47) in
  let _c = cstrcat(b, b + 22528, dlen2 + 1, sget(b, 29), 4096) in
  let _e = sys_execve(b + 22528, sget(b, 30), sget(b, 31)) in
  let next_ch = buf_byte(sget(b, 24), sget(b, 25)) in
  b + (next_ch == 0 ? sset(b, 28, 1) : sset(b, 25, sget(b, 25) + 1)) + zmask(_1) + zmask(_s) + zmask(_c) + zmask(_e) + zmask(i);

/// Execute cmd with argv_ptr and envp, searching PATH if no '/'.
effect(exec) fn exec_cmd(b:int, cmd:int, argv_ptr:int, envp:int) -> int =
  str_has_byte(b, cmd, 47) == 1 ? (
    let _e = sys_execve(cmd, argv_ptr, envp) in
    sys_exit(127 + zmask(_e))
  ) : (
    let path_v = env_get(b, envp, lit_env_path(b)) in
    path_v == 0 ? sys_exit(127) : (
      let _0 = sset(b, 24, path_v) + sset(b, 25, 0) + sset(b, 28, 0) + sset(b, 29, cmd) + sset(b, 30, argv_ptr) + sset(b, 31, envp) in
      let _1 = iterate(exec_path_step, 128, b + _0) in
      sys_exit(127 + zmask(_1))
    )
  );

/// Build helper argv for "mount --make-rprivate /" and execute it.
effect(fork, exec, wait) fn mount_rprivate_root(b:int, envp:int) -> int =
  let a = b + 34816 in
  let mp = lit_mount(b) in
  let _0 =
    (buf_set_u64(a, 0, mp) & 0) +
    (buf_set_u64(a, 8, lit_make_rprivate(b) & 0)) +
    (buf_set_u64(a, 16, lit_slash(b) & 0)) +
    (buf_set_u64(a, 24, 0) & 0)
  in
  run_and_wait(b, mp, a, envp) + _0;

/// Build helper argv for "mount -t tmpfs -o mode=0700,size=1m tmpfs /mnt".
effect(fork, exec, wait) fn mount_mnt_stage(b:int, envp:int) -> int =
  let a = b + 34816 in
  let mp = lit_mount(b) in
  let tf = lit_tmpfs(b) in
  let _0 =
    (buf_set_u64(a, 0, mp) & 0) +
    (buf_set_u64(a, 8, lit_dash_t(b) & 0)) +
    (buf_set_u64(a, 16, tf) & 0) +
    (buf_set_u64(a, 24, lit_dash_o(b) & 0)) +
    (buf_set_u64(a, 32, lit_mnt_opts(b) & 0)) +
    (buf_set_u64(a, 40, tf) & 0) +
    (buf_set_u64(a, 48, lit_mnt(b) & 0)) +
    (buf_set_u64(a, 56, 0) & 0)
  in
  run_and_wait(b, mp, a, envp) + _0;

/// Build helper argv for "mount -t tmpfs -o mode=1777,size=<sz>,nosuid,nodev tmpfs /var/tmp".
effect(fork, exec, wait) fn mount_vartmp(b:int, szp:int, envp:int) -> int =
  let opts = b + 6144 in
  let n0 = cstrcpy(b, opts, lit_vt_prefix(b), 4096) in
  let n1 = cstrcat(b, opts, n0, szp, 4096) in
  let _n2 = cstrcat(b, opts, n1, lit_vt_suffix(b), 4096) in
  let a = b + 34816 in
  let mp = lit_mount(b) in
  let tf = lit_tmpfs(b) in
  let _0 =
    (buf_set_u64(a, 0, mp) & 0) +
    (buf_set_u64(a, 8, lit_dash_t(b) & 0)) +
    (buf_set_u64(a, 16, tf) & 0) +
    (buf_set_u64(a, 24, lit_dash_o(b) & 0)) +
    (buf_set_u64(a, 32, opts) & 0) +
    (buf_set_u64(a, 40, tf) & 0) +
    (buf_set_u64(a, 48, lit_vartmp(b) & 0)) +
    (buf_set_u64(a, 56, 0) & 0)
  in
  run_and_wait(b, mp, a, envp) + _0 + zmask(_n2);

/// Build helper argv for "mount --bind src dst".
effect(fork, exec, wait) fn mount_bind(b:int, src:int, dst:int, envp:int) -> int =
  let a = b + 34816 in
  let mp = lit_mount(b) in
  let _0 =
    (buf_set_u64(a, 0, mp) & 0) +
    (buf_set_u64(a, 8, lit_bind(b) & 0)) +
    (buf_set_u64(a, 16, src) & 0) +
    (buf_set_u64(a, 24, dst) & 0) +
    (buf_set_u64(a, 32, 0) & 0)
  in
  run_and_wait(b, mp, a, envp) + _0;

/// Build helper argv for "umount -l /mnt".
effect(fork, exec, wait) fn umount_mnt(b:int, envp:int) -> int =
  let a = b + 34816 in
  let up = lit_umount(b) in
  let _0 =
    (buf_set_u64(a, 0, up) & 0) +
    (buf_set_u64(a, 8, lit_dash_l(b) & 0)) +
    (buf_set_u64(a, 16, lit_mnt(b) & 0)) +
    (buf_set_u64(a, 24, 0) & 0)
  in
  run_and_wait(b, up, a, envp) + _0;

/// Format "/mnt/b<i>" into b+18432 and return its pointer.
fn fmt_mnt_b(b:int, i:int) -> int =
  let dst = b + 18432 in
  let _0 = wb(dst, 0, 47) + wb(dst, 1, 109) + wb(dst, 2, 110) + wb(dst, 3, 116) + wb(dst, 4, 47) + wb(dst, 5, 98) in
  let _1 = fmt_u64(b, dst, 6, i) in
  dst + zmask(_0) + zmask(_1);

/// Step helper for staging each --bind directory into /mnt/b<i>.
fn stage_binds_step(b:int, i:int) -> int =
  (i >= sget(b, 2) || sget(b, 9) != 0) ? b :
  let dst = fmt_mnt_b(b, i) in
  let _mk = mkdir_p(b, dst) in
  let src = cli_argv_ptr(5 + i) in
  let rc = mount_bind(b, src, dst, sget(b, 6)) in
  b + (rc != 0 ? (sset(b, 9, rc) + zmask(_mk)) : zmask(_mk));

/// Step helper for restoring each --bind directory from /mnt/b<i>.
fn restore_binds_step(b:int, i:int) -> int =
  (i >= sget(b, 2) || sget(b, 9) != 0) ? b :
  let src = fmt_mnt_b(b, i) in
  let dst = cli_argv_ptr(5 + i) in
  let _mk = mkdir_p(b, dst) in
  let rc = mount_bind(b, src, dst, sget(b, 6)) in
  b + (rc != 0 ? (sset(b, 9, rc) + zmask(_mk)) : zmask(_mk));

/// Parse unsigned decimal integer from NUL-terminated string at ptr.
fn parse_u64_step(b:int, i:int) -> int =
  sget(b, 14) != 0 ? b :
  let ch = buf_byte(sget(b, 12), i) in
  b + ((ch < 48 || ch > 57) ? sset(b, 14, 1) :
  sset(b, 13, sget(b, 13) * 10 + (ch - 48)));

/// Convert NUL-terminated decimal string to integer.
fn parse_u64(b:int, ptr:int) -> int =
  let _0 = sset(b, 12, ptr) + sset(b, 13, 0) + sset(b, 14, 0) in
  let _1 = iterate(parse_u64_step, 20, b + _0) in
  sget(b, 13) + zmask(_1);

/// Step helper for copying command argv pointers starting at cmd_idx.
fn copy_cmd_argv_step(b:int, i:int) -> int =
  let ci = sget(b, 5) + i in
  let dst_idx = sget(b, 10) + i in
  b + (ci >= sget(b, 0) ? (buf_set_u64(b + 30720, dst_idx * 8, 0) & 0) :
  (buf_set_u64(b + 30720, dst_idx * 8, cli_argv_ptr(ci) & 0)));

/// Inner namespace worker: perform private mounts, restore binds, chdir, exec.
effect(fork, exec, wait, mkdir, stat) fn run_inner(b:int, argc:int, envp:int) -> int =
  let szp = cli_argv_ptr(2) in
  let orig_pwd = cli_argv_ptr(3) in
  let nb = parse_u64(b, cli_argv_ptr(4)) in
  let cmd_idx = 5 + nb + 1 in
  cmd_idx >= argc ? show_usage(b) :
  let _0 = sset(b, 0, argc) + sset(b, 2, nb) + sset(b, 5, cmd_idx) + sset(b, 6, envp) + sset(b, 9, 0) in
  let r0 = mount_rprivate_root(b, envp) in
  r0 != 0 ? (r0 + _0) :
  let r1 = nb > 0 ? mount_mnt_stage(b, envp) : 0 in
  r1 != 0 ? r1 :
  let _s = nb > 0 ? iterate(stage_binds_step, nb, b) : 0 in
  sget(b, 9) != 0 ? (sget(b, 9) + zmask(_s)) :
  let r2 = mount_vartmp(b, szp, envp) in
  r2 != 0 ? r2 :
  let _r = nb > 0 ? iterate(restore_binds_step, nb, b) : 0 in
  sget(b, 9) != 0 ? (sget(b, 9) + zmask(_r)) :
  let r3 = nb > 0 ? umount_mnt(b, envp) : 0 in
  r3 != 0 ? r3 :
  let _cd = is_dir(b, orig_pwd) == 1 ? sys_chdir(orig_pwd) : 0 in
  let _ca = sset(b, 10, 0) in
  let _cp = iterate(copy_cmd_argv_step, (argc - cmd_idx) + 1, b + _ca) in
  let cmd0 = cli_argv_ptr(cmd_idx) in
  cstreq(b, cmd0, lit_probe_w(b)) == 1 ? (run_probe_write(b, cli_argv_ptr(cmd_idx + 1)) + zmask(_cd) + zmask(_cp)) :
  cstreq(b, cmd0, lit_probe_b(b)) == 1 ? (run_probe_bind(b, cli_argv_ptr(cmd_idx + 1)) + zmask(_cd) + zmask(_cp)) :
  exec_cmd(b, cmd0, b + 30720, envp) + zmask(_cd) + zmask(_cp);

/// Step helper for scanning /proc/self/mounts for " /var/tmp tmpfs ".
fn mounts_scan_step(b:int, i:int) -> int =
  sget(b, 23) != 0 ? b :
  let n = sget(b, 22) in
  i + 16 > n ? (b + sset(b, 23, 1)) :
  let mb = b + 65536 in
  b + ((rb(mb, i) == 32 && rb(mb, i + 1) == 47 && rb(mb, i + 2) == 118 &&
   rb(mb, i + 3) == 97 && rb(mb, i + 4) == 114 && rb(mb, i + 5) == 47 &&
   rb(mb, i + 6) == 116 && rb(mb, i + 7) == 109 && rb(mb, i + 8) == 112 &&
   rb(mb, i + 9) == 32 && rb(mb, i + 10) == 116 && rb(mb, i + 11) == 109 &&
   rb(mb, i + 12) == 112 && rb(mb, i + 13) == 102 && rb(mb, i + 14) == 115 &&
   rb(mb, i + 15) == 32) ? (sset(b, 21, 1) + sset(b, 23, 1)) : 0);

/// Step helper for chunked reading and scanning /proc/self/mounts.
fn mounts_read_step(b:int, i:int) -> int =
  sget(b, 21) != 0 ? b :
  sget(b, 29) != 0 ? b :
  let fd = sget(b, 28) in
  let nr = sys_read(fd, b + 65536, 65535) in
  nr <= 0 ? (b + sset(b, 29, 1)) :
  let _0 = sset(b, 22, nr) + sset(b, 23, 0) in
  let _1 = iterate(mounts_scan_step, nr, b + _0) in
  b + zmask(_1) + zmask(i);

/// Return 1 if /proc/self/mounts shows /var/tmp mounted as tmpfs, else 0.
effect(open, read, close) fn vartmp_is_tmpfs(b:int) -> int =
  let fd = sys_openat(0 - 100, lit_proc_mounts(b), 0, 0) in
  fd < 0 ? 0 :
  let _0 = sset(b, 21, 0) + sset(b, 28, fd) + sset(b, 29, 0) in
  let _1 = iterate(mounts_read_step, 128, b + _0) in
  let _cl = sys_close(fd) in
  sget(b, 21) + zmask(_cl) + zmask(_1);

/// Selftest child probe: write marker, verify exists, verify /var/tmp is tmpfs.
effect(open, read, write, close, stat) fn run_probe_write(b:int, marker:int) -> int =
  let fd = sys_openat(0 - 100, marker, 577, 420) in
  fd < 0 ? 1 :
  let p = b + 56384 in
  let _s = wb(p, 0, 115) + wb(p, 1, 101) + wb(p, 2, 108) + wb(p, 3, 102) + wb(p, 4, 116) + wb(p, 5, 101) + wb(p, 6, 115) + wb(p, 7, 116) + wb(p, 8, 10) in
  let nw = sys_write(fd, p, 9) in
  let _cl = sys_close(fd) in
  let ex = sys_stat(marker, b + 256) in
  let tm = vartmp_is_tmpfs(b) in
  (nw == 9 && ex == 0 && tm == 1) ? (0 + zmask(_s) + zmask(_cl)) : (1 + zmask(_s) + zmask(_cl));

/// Selftest child probe: verify /var/tmp is tmpfs and probe file contains bind_ok.
effect(open, read, close) fn run_probe_bind(b:int, probe:int) -> int =
  let tm = vartmp_is_tmpfs(b) in
  tm != 1 ? 1 :
  let fd = sys_openat(0 - 100, probe, 0, 0) in
  fd < 0 ? 1 :
  let nr = sys_read(fd, b + 131072, 64) in
  let _cl = sys_close(fd) in
  let ok = (nr >= 7 &&
    rb(b + 131072, 0) == 98 && rb(b + 131072, 1) == 105 &&
    rb(b + 131072, 2) == 110 && rb(b + 131072, 3) == 100 &&
    rb(b + 131072, 4) == 95 && rb(b + 131072, 5) == 111 &&
    rb(b + 131072, 6) == 107) ? 1 : 0 in
  ok == 1 ? (0 + zmask(_cl)) : (1 + zmask(_cl));

/// Read self executable path into b+26624 via /proc/self/exe readlink.
effect(readlink) fn read_self_exe(b:int) -> int =
  let dst = b + 26624 in
  let n = sys_readlink(lit_proc_exe(b), dst, 4095) in
  n > 0 ? (dst + wb(dst, n, 0)) : cli_argv_ptr(0);

/// Build unique selftest filename prefix at dst using prefix, pid, and clock ns.
effect(getpid, clock) fn build_st_path(b:int, dst:int, kind:int) -> int =
  let _0 =
    wb(dst, 0, 47) + wb(dst, 1, 118) + wb(dst, 2, 97) + wb(dst, 3, 114) +
    wb(dst, 4, 47) + wb(dst, 5, 116) + wb(dst, 6, 109) + wb(dst, 7, 112) +
    wb(dst, 8, 47) + wb(dst, 9, 103) + wb(dst, 10, 115) + wb(dst, 11, 95)
  in
  let _k = kind == 0 ? (
    wb(dst, 12, 112) + wb(dst, 13, 97) + wb(dst, 14, 115) + wb(dst, 15, 115) +
    wb(dst, 16, 112) + wb(dst, 17, 111) + wb(dst, 18, 114) + wb(dst, 19, 116) +
    wb(dst, 20, 95) + wb(dst, 21, 115) + wb(dst, 22, 116) + wb(dst, 23, 97) +
    wb(dst, 24, 116) + wb(dst, 25, 95) + wb(dst, 26, 99) + wb(dst, 27, 97) +
    wb(dst, 28, 99) + wb(dst, 29, 104) + wb(dst, 30, 101) + wb(dst, 31, 46) +
    wb(dst, 32, 115) + wb(dst, 33, 101) + wb(dst, 34, 108) + wb(dst, 35, 102) +
    wb(dst, 36, 116) + wb(dst, 37, 101) + wb(dst, 38, 115) + wb(dst, 39, 116) +
    wb(dst, 40, 46) + 41
  ) : (
    wb(dst, 12, 112) + wb(dst, 13, 114) + wb(dst, 14, 105) + wb(dst, 15, 118) +
    wb(dst, 16, 95) + wb(dst, 17, 98) + wb(dst, 18, 105) + wb(dst, 19, 110) +
    wb(dst, 20, 100) + wb(dst, 21, 95) + wb(dst, 22, 115) + wb(dst, 23, 101) +
    wb(dst, 24, 108) + wb(dst, 25, 102) + wb(dst, 26, 116) + wb(dst, 27, 101) +
    wb(dst, 28, 115) + wb(dst, 29, 116) + wb(dst, 30, 46) + 31
  ) in
  let pid = sys_getpid() in
  let _t = sys_clock_gettime(0, b + 512) in
  let ns = buf_u64(b, 512 + 8) in
  let p1 = fmt_u64(b, dst, _k, pid) in
  let _d = wb(dst, p1, 46) in
  let _p2 = fmt_u64(b, dst, p1 + 1, ns) in
  dst + zmask(_0) + zmask(_t) + zmask(_d) + zmask(_p2);

/// Execute full two-stage --selftest matching live helper invariants.
effect(fork, exec, wait, open, write, close, stat, mkdir, rmdir, unlink, readlink, getpid, clock)
fn run_selftest(b:int, envp:int) -> int =
  let self = read_self_exe(b) in
  let marker = build_st_path(b, b + 10240, 0) in
  let a = b + 34816 in
  let _a1 =
    (buf_set_u64(a, 0, self) & 0) +
    (buf_set_u64(a, 8, lit_size(b) & 0)) +
    (buf_set_u64(a, 16, lit_16m(b) & 0)) +
    (buf_set_u64(a, 24, lit_ddash(b) & 0)) +
    (buf_set_u64(a, 32, lit_probe_w(b) & 0)) +
    (buf_set_u64(a, 40, marker) & 0) +
    (buf_set_u64(a, 48, 0) & 0)
  in
  let r1 = run_and_wait(b, self, a, envp) in
  r1 != 0 ? (r1 + _a1) :
  sys_stat(marker, b + 256) == 0 ? (
    let _ul = sys_unlink(marker) in
    show_selftest_leak(b, marker + 9) + zmask(_ul)
  ) :
  let bdir = build_st_path(b, b + 14336, 1) in
  let _mk = sys_mkdir(bdir, 448) in
  _mk != 0 ? 1 :
  let probe = b + 18432 in
  let n0 = cstrcpy(b, probe, bdir, 4000) in
  let _n1 = wb(probe, n0, 47) + wb(probe, n0 + 1, 112) + wb(probe, n0 + 2, 114) + wb(probe, n0 + 3, 111) + wb(probe, n0 + 4, 98) + wb(probe, n0 + 5, 101) + wb(probe, n0 + 6, 0) in
  let pfd = sys_openat(0 - 100, probe, 577, 420) in
  pfd < 0 ? (let _rm = sys_rmdir(bdir) in 1 + zmask(_rm)) :
  let tp = b + 56384 in
  let _tp = wb(tp, 0, 98) + wb(tp, 1, 105) + wb(tp, 2, 110) + wb(tp, 3, 100) + wb(tp, 4, 95) + wb(tp, 5, 111) + wb(tp, 6, 107) + wb(tp, 7, 10) in
  let _pw = sys_write(pfd, tp, 8) in
  let _pc = sys_close(pfd) in
  let _a2 =
    (buf_set_u64(a, 0, self) & 0) +
    (buf_set_u64(a, 8, lit_size(b) & 0)) +
    (buf_set_u64(a, 16, lit_16m(b) & 0)) +
    (buf_set_u64(a, 24, lit_bind(b) & 0)) +
    (buf_set_u64(a, 32, bdir) & 0) +
    (buf_set_u64(a, 40, lit_ddash(b) & 0)) +
    (buf_set_u64(a, 48, lit_probe_b(b) & 0)) +
    (buf_set_u64(a, 56, probe) & 0) +
    (buf_set_u64(a, 64, 0) & 0)
  in
  let r2 = run_and_wait(b, self, a, envp) in
  let _u2 = sys_unlink(probe) in
  let _r2 = sys_rmdir(bdir) in
  r2 != 0 ? (r2 + _a2 + zmask(_pw) + zmask(_pc) + zmask(_u2) + zmask(_r2) + zmask(_tp) + zmask(_n1)) :
  show_selftest_pass(b) + _a2 + zmask(_pw) + zmask(_pc) + zmask(_u2) + zmask(_r2) + zmask(_tp) + zmask(_n1);

/// Step helper for parsing outer CLI flags (--size, --bind, --, -h/--help).
fn parse_opts_step(b:int, i:int) -> int =
  sget(b, 4) != 0 ? b :
  let idx = sget(b, 1) in
  let argc = sget(b, 0) in
  idx >= argc ? (b + sset(b, 4, 1)) :
  let arg = cli_argv_ptr(idx) in
  cstreq(b, arg, lit_size(b)) == 1 ? (
    b + (idx + 1 >= argc ? (sset(b, 7, 2) + sset(b, 4, 1)) :
    (sset(b, 3, cli_argv_ptr(idx + 1)) + sset(b, 1, idx + 2)))
  ) :
  cstreq(b, arg, lit_bind(b)) == 1 ? (
    idx + 1 >= argc ? (b + sset(b, 7, 2) + sset(b, 4, 1)) :
    let bd = cli_argv_ptr(idx + 1) in
    is_dir(b, bd) != 1 ? (
      let _e = show_bind_err(b, bd) in
      b + sset(b, 7, 3) + sset(b, 4, 1) + zmask(_e)
    ) :
    let nb = sget(b, 2) in
    nb >= 32 ? (b + sset(b, 7, 2) + sset(b, 4, 1)) :
    let _st = (buf_set_u64(b + 38912, nb * 8, bd) & 0) in
    b + sset(b, 2, nb + 1) + sset(b, 1, idx + 2) + zmask(_st)
  ) :
  cstreq(b, arg, lit_ddash(b)) == 1 ? (b + sset(b, 1, idx + 1) + sset(b, 4, 1)) :
  (cstreq(b, arg, lit_dash_h(b)) == 1 || cstreq(b, arg, lit_help(b)) == 1) ? (b + sset(b, 7, 2) + sset(b, 4, 1)) :
  b + sset(b, 4, 1) + zmask(i);

/// Step helper for copying validated --bind pointers into unshare argv.
fn copy_binds_argv_step(b:int, i:int) -> int =
  i >= sget(b, 2) ? b :
  b + (buf_set_u64(b + 30720, (sget(b, 10) + i) * 8, buf_u64(b + 38912, i * 8) & 0));

/// Outer dispatcher: parse flags, validate binds, re-exec self inside unshare -m.
effect(exec, getcwd, readlink, stat, write) fn run_outer(b:int, argc:int, envp:int) -> int =
  let ev_sz = env_get(b, envp, lit_env_size(b)) in
  let def_sz = (ev_sz != 0 && buf_byte(ev_sz, 0) != 0) ? ev_sz : lit_128m(b) in
  let _0 = sset(b, 0, argc) + sset(b, 1, 1) + sset(b, 2, 0) + sset(b, 3, def_sz) + sset(b, 4, 0) + sset(b, 7, 0) in
  let _1 = iterate(parse_opts_step, argc, b + _0) in
  sget(b, 7) == 3 ? 2 :
  (sget(b, 7) == 2 || sget(b, 1) >= argc) ? show_usage(b) :
  let szp = sget(b, 3) in
  buf_byte(szp, 0) == 0 ? show_usage(b) :
  let _gw = sys_getcwd(b + 2048, 4095) in
  let orig_pwd = _gw > 0 ? (b + 2048) : lit_slash(b) in
  let self = read_self_exe(b) in
  let nb = sget(b, 2) in
  let nb_str = b + 512 in
  let _ns = fmt_u64(b, nb_str, 0, nb) in
  let av = b + 30720 in
  let us = lit_unshare(b) in
  let _h =
    (buf_set_u64(av, 0, us) & 0) +
    (buf_set_u64(av, 8, lit_dash_m(b) & 0)) +
    (buf_set_u64(av, 16, lit_propagation(b) & 0)) +
    (buf_set_u64(av, 24, lit_private(b) & 0)) +
    (buf_set_u64(av, 32, self) & 0) +
    (buf_set_u64(av, 40, lit_inner(b) & 0)) +
    (buf_set_u64(av, 48, szp) & 0) +
    (buf_set_u64(av, 56, orig_pwd) & 0) +
    (buf_set_u64(av, 64, nb_str) & 0)
  in
  let _b0 = sset(b, 10, 9) in
  let _cb = nb > 0 ? iterate(copy_binds_argv_step, nb, b + _b0) : 0 in
  let dd_idx = 9 + nb in
  let _dd = (buf_set_u64(av, dd_idx * 8, lit_ddash(b) & 0)) in
  let _c0 = sset(b, 5, sget(b, 1)) + sset(b, 10, dd_idx + 1) in
  let _cc = iterate(copy_cmd_argv_step, (argc - sget(b, 1)) + 1, b + _c0) in
  let _ex = sys_execve(us, av, envp) in
  126 + zmask(_1) + zmask(_ns) + _h + zmask(_cb) + _dd + zmask(_cc) + zmask(_ex);

/// Entry point: allocate 1 MiB scratch arena and dispatch mode.
effect(mmap, exit) fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? sys_exit(126) :
  let argc = cli_argc() in
  let envp = cli_envp() in
  argc < 2 ? sys_exit(show_usage(b)) :
  let a1 = cli_argv_ptr(1) in
  cstreq(b, a1, lit_selftest(b)) == 1 ? sys_exit(run_selftest(b, envp)) :
  cstreq(b, a1, lit_inner(b)) == 1 ? sys_exit(run_inner(b, argc, envp)) :
  cstreq(b, a1, lit_probe_w(b)) == 1 ? (argc < 3 ? sys_exit(2) : sys_exit(run_probe_write(b, cli_argv_ptr(2)))) :
  cstreq(b, a1, lit_probe_b(b)) == 1 ? (argc < 3 ? sys_exit(2) : sys_exit(run_probe_bind(b, cli_argv_ptr(2)))) :
  sys_exit(run_outer(b, argc, envp));
