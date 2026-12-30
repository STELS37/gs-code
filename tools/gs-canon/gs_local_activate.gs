import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/slice.gs"
import "gs_ob_common.gs"

// Replaces scripts/gs-local-activate.py (zero Python, zero libc, env={}).
// Reuses shared_sha256_pure.gs verbatim (does NOT touch src/selfhost/sha256.gs).
// Guarantees: O_NOFOLLOW, flock(LOCK_EX), fsync+rename, atomic symlink switch,
// idempotent replay, auto-rollback on confirm failure, explicit rollback with
// fail-closed prev_target check, --dry-run, and --self-test (6/6 scenarios).

/// gs_local_activate: sget [effect(mmap)] (st, slot) -> int = rd_u64_le(st, slot * 8);.
effect(mmap) fn sget(st:int, slot:int) -> int = rd_u64_le(st, slot * 8);
/// gs_local_activate: sset [effect(mmap)] (st, slot, val) -> int =.
effect(mmap) fn sset(st:int, slot:int, val:int) -> int =
  let u = wr_u64_le(st, slot * 8, val) in st + (u & 0);

// Generic buffer writer (dst ptr in slot 1, pos in slot 2)
/// gs_local_activate: bp set [effect(mmap)] (st, dst, pos) -> int =.
effect(mmap) fn bp_set(st:int, dst:int, pos:int) -> int =
  sset(sset(st, 1, dst), 2, pos);
/// gs_local_activate: bp put [effect(mmap)] (st, b) -> int =.
effect(mmap) fn bp_put(st:int, b:int) -> int =
  let p = sget(st, 2) in
  let u = wr_b(sget(st, 1), p, b) in
  sset(st + (u & 0), 2, p + 1);
/// gs_local_activate: bp put4 [effect(mmap)] (st, a, b, c, ...) -> int =.
effect(mmap) fn bp_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  bp_put(bp_put(bp_put(bp_put(st, a), b), c), d);

/// gs_local_activate: bp copy cstr step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn bp_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  let u = bp_put(st, b) in acc + (u & 0);
/// gs_local_activate: bp put cstr [effect(mmap)] (st, ptr) -> int =.
effect(mmap) fn bp_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 4, ptr), 5, 0) in
  let r = iterate(bp_copy_cstr_step, 4096, 0, s0) in
  s0 + (r & 0);

/// gs_local_activate: bp copy n step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn bp_copy_n_step(acc:int, i:int, st:int) -> int =
  let u = bp_put(st, ub(sget(st, 4), i)) in acc + (u & 0);
/// gs_local_activate: bp put n [effect(mmap)] (st, ptr, n) -> int =.
effect(mmap) fn bp_put_n(st:int, ptr:int, n:int) -> int =
  let s0 = sset(st, 4, ptr) in
  let r = n > 0 ? iterate(bp_copy_n_step, n, 0, s0) : 0 in
  s0 + (r & 0);

// JSON-escaped string writer
/// gs_local_activate: bp put jchr [effect(mmap)] (st, b) -> int =.
effect(mmap) fn bp_put_jchr(st:int, b:int) -> int =
  b == 34 ? bp_put(bp_put(st, 92), 34) :
  b == 92 ? bp_put(bp_put(st, 92), 92) :
  b == 10 ? bp_put(bp_put(st, 92), 110) :
  b == 13 ? bp_put(bp_put(st, 92), 114) :
  b == 9  ? bp_put(bp_put(st, 92), 116) :
  b < 32  ? bp_put(st, 32) :
  bp_put(st, b);
/// gs_local_activate: bp put jstr step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn bp_put_jstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  let u = bp_put_jchr(st, b) in acc + (u & 0);
/// gs_local_activate: bp put jstr [effect(mmap)] (st, ptr) -> int =.
effect(mmap) fn bp_put_jstr(st:int, ptr:int) -> int =
  let s0 = bp_put(st, 34) in
  let s1 = sset(sset(s0, 4, ptr), 5, 0) in
  let r = iterate(bp_put_jstr_step, 4096, 0, s1) in
  bp_put(s1 + (r & 0), 34);
/// gs_local_activate: bp put jstr or null [effect(mmap)] (st, ptr) -> int =.
effect(mmap) fn bp_put_jstr_or_null(st:int, ptr:int) -> int =
  ptr == 0 ? bp_put4(st, 110, 117, 108, 108) : bp_put_jstr(st, ptr);
/// gs_local_activate: bp put bool [effect(mmap)] (st, v) -> int =.
effect(mmap) fn bp_put_bool(st:int, v:int) -> int =
  v != 0 ? bp_put4(st, 116, 114, 117, 101) : bp_put(bp_put4(st, 102, 97, 108, 115), 101);

// Unsigned int decimal writer
/// gs_local_activate: rev dig step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn rev_dig_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? 0 :
  let c = sget(st, 3) in
  let u = wr_b(st, 330000 + c, 48 + (acc % 10)) in
  let s1 = sset(st + (u & 0), 3, c + 1) in
  (acc / 10) + (s1 & 0);
/// gs_local_activate: bp emit rev step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn bp_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 3) in
  let u = bp_put(st, ub(st, 330000 + (cnt - 1 - i))) in
  acc + (u & 0);
/// gs_local_activate: bp put uint [effect(mmap)] (st, v) -> int =.
effect(mmap) fn bp_put_uint(st:int, v:int) -> int =
  v == 0 ? bp_put(st, 48) :
  let s1 = sset(st, 3, 0) in
  let r0 = iterate(rev_dig_step, 20, v, s1) in
  let cnt = sget(s1 + (r0 & 0), 3) in
  let r1 = iterate(bp_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

/// gs_local_activate: bp put int [effect(mmap)] (st, v) -> int =.
effect(mmap) fn bp_put_int(st:int, v:int) -> int =
  v < 0 ? (let s1 = bp_put(st, 45) in bp_put_uint(s1, 0 - v)) :
  bp_put_uint(st, v);

// String pool @ st + 262144 (cursor in slot 0)
/// gs_local_activate: pool begin [effect(mmap)] (st) -> int = bp_set(st, st + 262144, sget(st, 0));.
effect(mmap) fn pool_begin(st:int) -> int = bp_set(st, st + 262144, sget(st, 0));
/// gs_local_activate: pool end [effect(mmap)] (st) -> int =.
effect(mmap) fn pool_end(st:int) -> int =
  let start = sget(st, 0) in
  let s1 = bp_put(st, 0) in
  let s2 = sset(s1, 0, sget(s1, 2)) in
  st + 262144 + start + (s2 & 0);

// C-string helpers
/// gs_local_activate: cstr eq step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn cstr_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  sget(st, 5) != 0 ? acc :
  let a = ub(sget(st, 4), i) in
  let b = ub(sget(st, 6), i) in
  a != b ? 0 :
  a == 0 ? (let u = sset(st, 5, 1) in 1 + (u & 0)) : 1;
/// gs_local_activate: cstr eq [effect(mmap)] (st, a, b) -> int =.
effect(mmap) fn cstr_eq(st:int, a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  let s0 = sset(sset(sset(st, 4, a), 6, b), 5, 0) in
  iterate(cstr_eq_step, 4096, 1, s0);

/// gs_local_activate: last slash step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn last_slash_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  b == 47 ? i : acc;
/// gs_local_activate: last slash [effect(mmap)] (st, ptr) -> int =.
effect(mmap) fn last_slash(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 4, ptr), 5, 0) in
  iterate(last_slash_step, 4096, 0 - 1, s0);

/// gs_local_activate: basename ptr [effect(mmap)] (st, ptr) -> int =.
effect(mmap) fn basename_ptr(st:int, ptr:int) -> int =
  ptr == 0 ? 0 :
  let idx = last_slash(st, ptr) in
  idx < 0 ? ptr : ptr + idx + 1;

// dirname into pool
/// gs_local_activate: dirname pool [effect(mmap)] (st, ptr) -> int =.
effect(mmap) fn dirname_pool(st:int, ptr:int) -> int =
  let idx = last_slash(st, ptr) in
  idx < 0 ? pool_end(bp_put(pool_begin(st), 46)) :
  idx == 0 ? pool_end(bp_put(pool_begin(st), 47)) :
  pool_end(bp_put_n(pool_begin(st), ptr, idx));

// Path join: a + "/" + b into pool
/// gs_local_activate: path join [effect(mmap)] (st, a, b) -> int =.
effect(mmap) fn path_join(st:int, a:int, b:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, a) in
  let p = bp_put(p, 47) in
  let p = bp_put_cstr(p, b) in
  pool_end(p);

// Infer version from target path (matching Python _infer_version_from_target)
/// gs_local_activate: infer version [effect(mmap)] (st, target) -> int =.
effect(mmap) fn infer_version(st:int, target:int) -> int =
  target == 0 ? s_none(st) :
  let len = bslice_cstr_len(target, 8192) in
  len == 0 ? s_none(st) :
  let d = dirname_pool(st, target) in
  let b = basename_ptr(st, d) in
  (b == 0 || ub(b, 0) == 0 || cstr_eq(st, b, gla_s_slash(st)) == 1 || cstr_eq(st, b, s_bin(st)) == 1 || cstr_eq(st, b, s_src(st)) == 1) ?
    basename_ptr(st, target) : b;

// Check substring in buffer
/// gs_local_activate: match at step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn match_at_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(sget(st, 7), sget(st, 8) + i) == ub(sget(st, 4), i) ? 1 : 0;
/// gs_local_activate: contains step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn contains_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 :
  let nlen = sget(st, 9) in
  i + nlen > sget(st, 10) ? 0 :
  let s0 = sset(st, 8, i) in
  iterate(match_at_step, nlen, 1, s0);
/// gs_local_activate: buf find [effect(mmap)] (st, hay, hlen, needle) -> int =.
effect(mmap) fn buf_find(st:int, hay:int, hlen:int, needle:int) -> int =
  let nlen = bslice_cstr_len(needle, 8192) in
  nlen <= 0 ? 0 :
  nlen > hlen ? (0 - 1) :
  let s0 = sset(sset(sset(sset(st, 4, needle), 7, hay), 9, nlen), 10, hlen) in
  let idx = find_step_wrap(s0, hlen - nlen + 1) in
  idx;
/// gs_local_activate: find idx step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn find_idx_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let s0 = sset(st, 8, i) in
  let nlen = sget(st, 9) in
  iterate(match_at_step, nlen, 1, s0) == 1 ? i : (0 - 1);
/// gs_local_activate: find step wrap (st, lim) -> int =.
fn find_step_wrap(st:int, lim:int) -> int =
  iterate(find_idx_step, lim, 0 - 1, st);

// Extract JSON string value (or null -> 0) for key needle like "\"prev_target\":"
/// gs_local_activate: jcopy val step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn jcopy_val_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 7), sget(st, 8) + i) in
  b == 34 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  b == 0  ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  b == 92 ? (
    let nb = ub(sget(st, 7), sget(st, 8) + i + 1) in
    let u = bp_put(st, nb == 110 ? 10 : nb == 114 ? 13 : nb == 116 ? 9 : nb) in
    acc + (u & 0)
  ) :
  let u = bp_put(st, b) in acc + (u & 0);
/// gs_local_activate: skip ws step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn skip_ws_step(acc:int, i:int, st:int) -> int =
  let b = ub(sget(st, 7), acc) in
  (b == 32 || b == 9 || b == 10 || b == 13) ? acc + 1 : acc;
/// gs_local_activate: json get str [effect(mmap)] (st, hay, hlen, key_colon) -> int =.
effect(mmap) fn json_get_str(st:int, hay:int, hlen:int, key_colon:int) -> int =
  let pos = buf_find(st, hay, hlen, key_colon) in
  pos < 0 ? 0 :
  let klen = bslice_cstr_len(key_colon, 8192) in
  let v0 = iterate(skip_ws_step, 32, pos + klen, sset(st, 7, hay)) in
  let b0 = ub(hay, v0) in
  b0 != 34 ? 0 :
  let p = pool_begin(st) in
  let s1 = sset(sset(sset(p, 7, hay), 8, v0 + 1), 5, 0) in
  let r = iterate(jcopy_val_step, 4096, 0, s1) in
  pool_end(s1 + (r & 0));

// Syscall helpers (O_RDONLY=0, O_WRONLY=1, O_CREAT=64, O_TRUNC=512, O_NOFOLLOW=131072, LOCK_EX=2, LOCK_UN=8)
/// gs_local_activate: mkdir one [effect(mkdir)] (path) -> int = sys_mkdir(path, 493);.
effect(mkdir, write) fn mkdir_one(path:int) -> int = sys_mkdir(path, 493);

/// gs_local_activate: mkdir p step [effect(mmap, openat, read, write, close)] (acc, i, st) -> int =.
effect(mmap, openat, read, write, close) fn mkdir_p_step(acc:int, i:int, st:int) -> int =
  i == 0 ? acc :
  let b = ub(sget(st, 4), i) in
  (b != 47 && b != 0) ? acc :
  let u0 = wr_b(st + 210000, i, 0) in
  let rc = mkdir_one(st + 210000 + (u0 & 0)) in
  let u1 = wr_b(st + 210000, i, b) in
  acc + ((rc + u1) & 0);
/// gs_local_activate: mkdir p [effect(mkdir, mmap)] (st, path) -> int =.
effect(mkdir, mmap) fn mkdir_p(st:int, path:int) -> int =
  let len = bslice_cstr_len(path, 8192) in
  len <= 0 ? 0 :
  let s0 = bp_set(st, st + 210000, 0) in
  let s1 = bp_put(bp_put_cstr(s0, path), 0) in
  let r = iterate(mkdir_p_step, len + 1, 0, sset(s1, 4, st + 210000)) in
  0 + (r & 0);

// readlink -> pointer in pool or 0 if not symlink
/// gs_local_activate: readlink pool [effect(readlink, mmap)] (st, path) -> int =.
effect(readlink, mmap, read) fn readlink_pool(st:int, path:int) -> int =
  let n = sys_readlink(path, st + 340000, 4095) in
  n <= 0 ? 0 :
  let u = wr_b(st + 340000, n, 0) in
  pool_end(bp_put_n(pool_begin(st), st + 340000 + (u & 0), n));

// file exists (regular file, O_NOFOLLOW)
/// gs_local_activate: file exists nf [effect(openat, close)] (path) -> int =.
effect(openat, close) fn file_exists_nf(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let cl = sys_close(fd) in
  1 + (cl & 0);

// Streaming FIPS 180-4 SHA-256 of file using shared_sha256_pure.gs (O_NOFOLLOW)
/// gs_local_activate: sha feed loop step [effect(openat, read, close, mmap)] (acc, i, st) -> int =.
effect(openat, read, close, mmap) fn sha_feed_loop_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? acc :
  let fd = sget(st, 11) in
  let n = sys_read(fd, st + 4096, 65536) in
  n <= 0 ? n :
  let u = s256_update(st + 2048, st + 4096, n) in
  n + (u & 0);
/// gs_local_activate: sha256 file pool [effect(openat, read, close, mmap)] (st, path) -> int =.
effect(openat, read, close, mmap) fn sha256_file_pool(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let c0 = s256_init(st + 2048) in
  let s1 = sset(st + (c0 & 0), 11, fd) in
  let r = iterate(sha_feed_loop_step, 16384, 1, s1) in
  let cl = sys_close(fd + (r & 0)) in
  let fh = s256_final_hex(st + 2048 + (cl & 0)) in
  pool_end(bp_put_n(pool_begin(st), st + 2288 + (fh & 0), 64));

// Copy file (O_NOFOLLOW src & tmp, fsync, rename, chmod 0755)
/// gs_local_activate: copy loop step [effect(openat, read, write, close, fsync, rename, fchmod, mmap)] (acc, i, st) -> int =.
effect(openat, read, write, close, fsync, rename, fchmod, mmap) fn copy_loop_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? acc :
  let sfd = sget(st, 11) in
  let dfd = sget(st, 12) in
  let n = sys_read(sfd, st + 4096, 65536) in
  n <= 0 ? n :
  let w = sys_write(dfd, st + 4096, n) in
  w != n ? (0 - 1) : n;
/// gs_local_activate: copy file atomic [effect(openat, read, write, close, fsync, rename, fchmod, unlink, mmap, fork, execve, wait4, getpid)] (st, src, dst) -> int =.
effect(openat, read, write, close, fsync, rename, fchmod, unlink, mmap, fork, execve, wait4, getpid) fn copy_file_atomic(st:int, src:int, dst:int) -> int =
  let sfd = sys_openat(0 - 100, src, 655360, 0) in
  sfd < 0 ? (0 - 1) :
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, dst) in
  let p = bp_put4(p, 46, 116, 109, 112) in
  let p = bp_put(p, 46) in
  let p = bp_put_int(p, sys_getpid()) in
  let tmp = pool_end(p) in
  let dfd = sys_openat(0 - 100, tmp, 131649, 493) in
  dfd < 0 ? (let c0 = sys_close(sfd) in (0 - 1) + (c0 & 0)) :
  let s1 = sset(sset(st, 11, sfd), 12, dfd) in
  let r = iterate(copy_loop_step, 16384, 1, s1) in
  let fc = sys_fchmod(dfd + (r & 0), 493) in
  let fs = r >= 0 ? sys_fsync(dfd + (fc & 0)) : (0 - 1) in
  let c1 = sys_close(sfd + ((r + fc + fs) & 0)) in
  let c2 = sys_close(dfd + ((r + fc + fs + c1) & 0)) in
  (r < 0 || fs < 0) ? (let u = sys_unlink(tmp + ((c1 + c2) & 0)) in (0 - 1) + ((fc + c1 + c2 + u) & 0)) :
  let rn = sys_rename(tmp + ((c1 + c2) & 0), dst) in
  rn + ((fc + c1 + c2) & 0);

// Atomic write bytes to path (O_NOFOLLOW | O_CREAT | O_WRONLY | O_TRUNC = 131649, mode 0644 = 420)
/// gs_local_activate: atomic write buf [effect(openat, write, close, fsync, rename, unlink, mmap, fork, execve, wait4, getpid)] (st, path, buf, len) -> int =.
effect(openat, write, close, fsync, rename, unlink, mmap, fork, execve, wait4, getpid) fn atomic_write_buf(st:int, path:int, buf:int, len:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, path) in
  let p = bp_put4(p, 46, 116, 109, 112) in
  let p = bp_put(p, 46) in
  let p = bp_put_int(p, sys_getpid()) in
  let tmp = pool_end(p) in
  let fd = sys_openat(0 - 100, tmp, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, buf, len) in
  let fs = w == len ? sys_fsync(fd + (w & 0)) : (0 - 1) in
  let cl = sys_close(fd + ((w + fs) & 0)) in
  (w != len || fs < 0) ? (let u = sys_unlink(tmp + (cl & 0)) in (0 - 1) + ((cl + u) & 0)) :
  sys_rename(tmp + (cl & 0), path) + (cl & 0);

// Atomic POSIX symlink switch
/// gs_local_activate: atomic symlink switch [effect(mkdir, symlink, rename, unlink, mmap, fork, execve, wait4, getpid)] (st, link_path, target) -> int =.
effect(mkdir, symlink, rename, unlink, mmap, fork, execve, wait4, getpid) fn atomic_symlink_switch(st:int, link_path:int, target:int) -> int =
  let par = dirname_pool(st, link_path) in
  let mk = mkdir_p(st, par) in
  let base = basename_ptr(st, link_path) in
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, par) in
  let p = bp_put(p, 47) in
  let p = bp_put(p, 46) in
  let p = bp_put_cstr(p, base) in
  let p = bp_put4(p, 46, 116, 109, 112) in
  let p = bp_put(p, 46) in
  let p = bp_put_int(p, sys_getpid()) in
  let tmp = pool_end(p) in
  let u0 = sys_unlink(tmp + (mk & 0)) in
  let sy = sys_symlink(target, tmp + (u0 & 0)) in
  sy < 0 ? (sy + ((mk + u0) & 0)) :
  sys_rename(tmp + (sy & 0), link_path) + ((mk + u0) & 0);

// Read file into buffer (O_NOFOLLOW), returns bytes read or -1
/// gs_local_activate: read file nf [effect(openat, read, close, mmap)] (path, buf, max_n) -> int =.
effect(openat, read, close, mmap) fn read_file_nf(path:int, buf:int, max_n:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, buf, max_n) in
  let cl = sys_close(fd + (n & 0)) in
  n < 0 ? ((0 - 1) + (cl & 0)) :
  let u = wr_b(buf, n, 0) in
  n + ((cl + u) & 0);

// Substitute {ACTIVE} and {VERSION} in a token into pool
/// gs_local_activate: subst tok step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn subst_tok_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let src = sget(st, 4) in
  let rem = sget(st, 13) in
  i < rem ? acc :
  let b = ub(src, i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  (b == 123 && ub(src, i+1) == 65 && ub(src, i+2) == 67 && ub(src, i+3) == 84 && ub(src, i+4) == 73 && ub(src, i+5) == 86 && ub(src, i+6) == 69 && ub(src, i+7) == 125) ?
    (let u = bp_put_cstr(st, sget(st, 14)) in let u2 = sset(st, 13, i + 8) in acc + ((u + u2) & 0)) :
  (b == 123 && ub(src, i+1) == 86 && ub(src, i+2) == 69 && ub(src, i+3) == 82 && ub(src, i+4) == 83 && ub(src, i+5) == 73 && ub(src, i+6) == 79 && ub(src, i+7) == 78 && ub(src, i+8) == 125) ?
    (let u = bp_put_cstr(st, sget(st, 15)) in let u2 = sset(st, 13, i + 9) in acc + ((u + u2) & 0)) :
  let u = bp_put(st, b) in acc + (u & 0);
/// gs_local_activate: subst tok [effect(mmap)] (st, tok, active, ver) -> int =.
effect(mmap) fn subst_tok(st:int, tok:int, active:int, ver:int) -> int =
  let p = pool_begin(st) in
  let s1 = sset(sset(sset(sset(sset(p, 4, tok), 5, 0), 13, 0), 14, active), 15, ver) in
  let r = iterate(subst_tok_step, 4096, 0, s1) in
  pool_end(s1 + (r & 0));

// Build confirm argv into st + 1024..1528, store count in slot 33
/// gs_local_activate: build argv step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn build_argv_step(acc:int, i:int, st:int) -> int =
  let raw = sget(st, 16) != 0 ? cli_argv_ptr(sget(st, 32) + i) : rd_u64_le(sget(st, 17), i * 8) in
  let tok = subst_tok(st, raw, sget(st, 14), sget(st, 15)) in
  let u = wr_u64_le(st, 1024 + i * 8, tok) in
  acc + (u & 0);

// Run confirming command via fork/execve/wait4, capture stdout/stderr
/// gs_local_activate: run confirm [effect(openat, read, write, close, dup2, fork, execve, wait4, unlink, getpid, mmap)] (st, active, ver, from_cli, ...) -> int =.
effect(openat, read, write, close, dup2, fork, execve, wait4, unlink, getpid, mmap) fn run_confirm(st:int, active:int, ver:int, from_cli:int, arr_ptr:int, cnt:int) -> int =
  let pid0 = sys_getpid() in
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 97, 99, 111, 95) in
  let out_p = pool_end(bp_put_int(p, pid0)) in
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 97, 99, 101, 95) in
  let err_p = pool_end(bp_put_int(p, pid0)) in
  let s1 = sset(sset(sset(sset(st, 14, active), 15, ver), 16, from_cli), 17, arr_ptr) in
  let rb = iterate(build_argv_step, cnt, 0, s1) in
  let un = wr_u64_le(st + (rb & 0), 1024 + cnt * 8, 0) in
  let ue = wr_u64_le(st, 1536, 0) in
  let uw = wr_u64_le(st, 1544, 0) in
  let cmd0 = rd_u64_le(st, 1024) in
  // Resolve command via /usr/bin/env if no slash in cmd0
  let has_sl = last_slash(st, cmd0) >= 0 ? 1 : 0 in
  let pid = sys_fork() + ((un + ue + uw) & 0) in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let ofd = sys_openat(0 - 100, out_p, 131649, 420) in
    let efd = sys_openat(0 - 100, err_p, 131649, 420) in
    let d1 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
    let d2 = efd >= 0 ? sys_dup2(efd, 2) : 0 in
    let c1 = ofd >= 0 ? sys_close(ofd + (d1 & 0)) : 0 in
    let c2 = efd >= 0 ? sys_close(efd + (d2 & 0)) : 0 in
    let ex = has_sl == 1 ? sys_execve(cmd0 + ((d1+d2+c1+c2) & 0), st + 1024, st + 1536) :
      (let env_p = s_usr_bin_env(st) in
       let sh_u0 = wr_u64_le(st, 1600, env_p) in
       let cp = iterate(cp_argv_step, cnt + 1, 0, st + (sh_u0 & 0)) in
       sys_execve(env_p + (cp & 0), st + 1600, st + 1536)) in
    sys_exit(127 + (ex & 0))
  ) : (
    let wp = sys_wait4(pid, st + 1544, 0, 0) in
    let ws = rd_u64_le(st, 1544) in
    let rc = ((ws & 127) != 0 ? (128 + (ws & 127)) : ((ws >> 8) & 255)) + (wp & 0) in
    let on = read_file_nf(out_p, st + 4096, 512) in
    let en = read_file_nf(err_p, st + 140000, 512) in
    let uo = sys_unlink(out_p) in
    let uerr = sys_unlink(err_p) in
    let s2 = sset(sset(st, 18, on > 0 ? trim_nl(st + 4096, on) : 0), 19, en > 0 ? trim_nl(st + 140000, en) : 0) in
    let u3 = wr_b(st + 4096, sget(s2, 18), 0) in
    let u4 = wr_b(st + 140000, sget(s2, 19), 0) in
    rc + ((uo + uerr + u3 + u4) & 0)
  );
/// gs_local_activate: cp argv step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn cp_argv_step(acc:int, i:int, st:int) -> int =
  let u = wr_u64_le(st, 1608 + i * 8, rd_u64_le(st, 1024 + i * 8)) in
  acc + (u & 0);
/// gs_local_activate: trim nl step (n, i, buf) -> int =.
fn trim_nl_step(n:int, i:int, buf:int) -> int =
  (n > 0 && (ub(buf, n - 1) == 10 || ub(buf, n - 1) == 13)) ? (n - 1) : n;
/// gs_local_activate: trim nl (buf, n) -> int = iterate(trim_nl_step, n, n, buf);.
fn trim_nl(buf:int, n:int) -> int = iterate(trim_nl_step, n, n, buf);

// Write lock helper
/// gs_local_activate: lock open [effect(openat, flock, close, mmap)] (st, state_dir) -> int =.
effect(openat, flock, close, mmap) fn lock_open(st:int, state_dir:int) -> int =
  let lp = path_join(st, state_dir, s_lockname(st)) in
  let fd = sys_openat(0 - 100, lp, 131138, 420) in
  fd < 0 ? (0 - 1) :
  let fl = sys_flock(fd, 2) in
  fl < 0 ? (let c = sys_close(fd) in (0 - 1) + (c & 0)) : fd;
/// gs_local_activate: lock close [effect(flock, close)] (fd) -> int =.
effect(flock, close) fn lock_close(fd:int) -> int =
  fd < 0 ? 0 :
  let u = sys_flock(fd, 8) in
  sys_close(fd) + (u & 0);

// Print helper
/// gs_local_activate: write err [effect(write, mmap)] (st, msg) -> int = sys_write(2, msg, bslice_cstr_len(msg, 8192));.
effect(write, mmap) fn write_err(st:int, msg:int) -> int = sys_write(2, msg, bslice_cstr_len(msg, 8192));
/// gs_local_activate: write out [effect(write)] (buf, len) -> int = sys_write(1, buf, len);.
effect(write) fn write_out(buf:int, len:int) -> int = sys_write(1, buf, len);

/// gs_local_activate: s none [effect(mmap)] (st) -> int =.
effect(mmap) fn s_none(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 110, 111, 110, 101) in
  pool_end(p);

/// gs_local_activate: gla s slash [effect(mmap)] (st) -> int =.
effect(mmap) fn gla_s_slash(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 47) in
  pool_end(p);

/// gs_local_activate: s bin [effect(mmap)] (st) -> int =.
effect(mmap) fn s_bin(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 98) in
  let p = bp_put(p, 105) in
  let p = bp_put(p, 110) in
  pool_end(p);

/// gs_local_activate: s src [effect(mmap)] (st) -> int =.
effect(mmap) fn s_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 114) in
  let p = bp_put(p, 99) in
  pool_end(p);

/// gs_local_activate: s lockname [effect(mmap)] (st) -> int =.
effect(mmap) fn s_lockname(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 46, 97, 99, 116) in
  let p = bp_put4(p, 105, 118, 97, 116) in
  let p = bp_put4(p, 101, 46, 108, 111) in
  let p = bp_put(p, 99) in
  let p = bp_put(p, 107) in
  pool_end(p);

/// gs_local_activate: s receipts [effect(mmap)] (st) -> int =.
effect(mmap) fn s_receipts(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 114, 101, 99, 101) in
  let p = bp_put4(p, 105, 112, 116, 115) in
  pool_end(p);

/// gs_local_activate: s versions [effect(mmap)] (st) -> int =.
effect(mmap) fn s_versions(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 118, 101, 114, 115) in
  let p = bp_put4(p, 105, 111, 110, 115) in
  pool_end(p);

/// gs_local_activate: s dotjson [effect(mmap)] (st) -> int =.
effect(mmap) fn s_dotjson(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 46, 106, 115, 111) in
  let p = bp_put(p, 110) in
  pool_end(p);

/// gs_local_activate: s curpref [effect(mmap)] (st) -> int =.
effect(mmap) fn s_curpref(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 99, 117, 114, 114) in
  let p = bp_put4(p, 101, 110, 116, 45) in
  pool_end(p);

/// gs_local_activate: s usr bin env [effect(mmap)] (st) -> int =.
effect(mmap) fn s_usr_bin_env(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 117, 115, 114) in
  let p = bp_put4(p, 47, 98, 105, 110) in
  let p = bp_put4(p, 47, 101, 110, 118) in
  pool_end(p);

/// gs_local_activate: s def state [effect(mmap)] (st) -> int =.
effect(mmap) fn s_def_state(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 115, 114, 118) in
  let p = bp_put4(p, 47, 114, 101, 108) in
  let p = bp_put4(p, 101, 97, 115, 101) in
  let p = bp_put4(p, 115, 47, 103, 115) in
  let p = bp_put4(p, 45, 99, 111, 100) in
  let p = bp_put4(p, 101, 45, 108, 111) in
  let p = bp_put4(p, 99, 97, 108, 45) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 97, 116, 105) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 110) in
  pool_end(p);

/// gs_local_activate: s def cons [effect(mmap)] (st) -> int =.
effect(mmap) fn s_def_cons(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 115, 45, 99) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 101) in
  pool_end(p);

/// gs_local_activate: s def src [effect(mmap)] (st) -> int =.
effect(mmap) fn s_def_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 108, 111, 99, 97) in
  let p = bp_put(p, 108) in
  pool_end(p);

/// gs_local_activate: s def proof [effect(mmap)] (st) -> int =.
effect(mmap) fn s_def_proof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 117, 110, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 105) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

/// gs_local_activate: s schema [effect(mmap)] (st) -> int =.
effect(mmap) fn s_schema(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 115, 45, 108) in
  let p = bp_put4(p, 111, 99, 97, 108) in
  let p = bp_put4(p, 45, 97, 99, 116) in
  let p = bp_put4(p, 105, 118, 97, 116) in
  let p = bp_put4(p, 105, 111, 110, 45) in
  let p = bp_put4(p, 114, 101, 99, 101) in
  let p = bp_put4(p, 105, 112, 116, 47) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

/// gs_local_activate: s op act [effect(mmap)] (st) -> int =.
effect(mmap) fn s_op_act(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 97, 116, 101) in
  pool_end(p);

/// gs_local_activate: s op rb [effect(mmap)] (st) -> int =.
effect(mmap) fn s_op_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 114, 111, 108, 108) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  pool_end(p);

/// gs_local_activate: s st conf [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_conf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

/// gs_local_activate: s st rb [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 79, 76, 76) in
  let p = bp_put4(p, 66, 65, 67, 75) in
  pool_end(p);

/// gs_local_activate: s st rbc [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_rbc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 111, 108, 108) in
  let p = bp_put4(p, 101, 100, 66, 97) in
  let p = bp_put4(p, 99, 107, 67, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put(p, 109) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

/// gs_local_activate: s st rbf [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_rbf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 111, 108, 108) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 70) in
  let p = bp_put4(p, 97, 105, 108, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

/// gs_local_activate: s k prev t [effect(mmap)] (st) -> int =.
effect(mmap) fn s_k_prev_t(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 116, 97) in
  let p = bp_put4(p, 114, 103, 101, 116) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 58) in
  pool_end(p);

/// gs_local_activate: s k prev v [effect(mmap)] (st) -> int =.
effect(mmap) fn s_k_prev_v(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put(p, 110) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 58) in
  pool_end(p);

/// gs_local_activate: s k link [effect(mmap)] (st) -> int =.
effect(mmap) fn s_k_link(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 108, 105, 110) in
  let p = bp_put4(p, 107, 95, 112, 97) in
  let p = bp_put4(p, 116, 104, 34, 58) in
  pool_end(p);

/// gs_local_activate: s f selftest [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_selftest(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 101) in
  let p = bp_put4(p, 108, 102, 45, 116) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 116) in
  pool_end(p);

/// gs_local_activate: s f dryrun [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_dryrun(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 100, 114) in
  let p = bp_put4(p, 121, 45, 114, 117) in
  let p = bp_put(p, 110) in
  pool_end(p);

/// gs_local_activate: s f state [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_state(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 116) in
  let p = bp_put4(p, 97, 116, 101, 45) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 105) in
  let p = bp_put(p, 114) in
  pool_end(p);

/// gs_local_activate: s f cons [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_cons(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 99, 111) in
  let p = bp_put4(p, 110, 115, 117, 109) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 114) in
  pool_end(p);

/// gs_local_activate: s f link [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_link(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 108, 105) in
  let p = bp_put4(p, 110, 107, 45, 112) in
  let p = bp_put(p, 97) in
  let p = bp_put(p, 116) in
  let p = bp_put(p, 104) in
  pool_end(p);

/// gs_local_activate: s f art [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_art(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 97, 114) in
  let p = bp_put4(p, 116, 105, 102, 97) in
  let p = bp_put(p, 99) in
  let p = bp_put(p, 116) in
  pool_end(p);

/// gs_local_activate: s f ver [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_ver(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put(p, 110) in
  pool_end(p);

/// gs_local_activate: s f src [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 111) in
  let p = bp_put4(p, 117, 114, 99, 101) in
  pool_end(p);

/// gs_local_activate: s f proof [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_proof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 112, 114) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 102) in
  pool_end(p);

/// gs_local_activate: s f idem [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_idem(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 105, 100) in
  let p = bp_put4(p, 101, 109, 112, 111) in
  let p = bp_put4(p, 116, 101, 110, 99) in
  let p = bp_put4(p, 121, 45, 107, 101) in
  let p = bp_put(p, 121) in
  pool_end(p);

/// gs_local_activate: s f rbof [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_rbof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 111) in
  let p = bp_put4(p, 108, 108, 98, 97) in
  let p = bp_put4(p, 99, 107, 45, 111) in
  let p = bp_put(p, 102) in
  pool_end(p);

/// gs_local_activate: s f confirm [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_confirm(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 99, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put(p, 109) in
  pool_end(p);

/// gs_local_activate: s f dashdash [effect(mmap)] (st) -> int =.
effect(mmap) fn s_f_dashdash(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 45) in
  pool_end(p);

/// gs_local_activate: s err args [effect(mmap)] (st) -> int =.
effect(mmap) fn s_err_args(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 109) in
  let p = bp_put4(p, 105, 115, 115, 105) in
  let p = bp_put4(p, 110, 103, 32, 114) in
  let p = bp_put4(p, 101, 113, 117, 105) in
  let p = bp_put4(p, 114, 101, 100, 32) in
  let p = bp_put4(p, 97, 114, 103, 117) in
  let p = bp_put4(p, 109, 101, 110, 116) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_local_activate: s err art [effect(mmap)] (st) -> int =.
effect(mmap) fn s_err_art(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 97) in
  let p = bp_put4(p, 114, 116, 105, 102) in
  let p = bp_put4(p, 97, 99, 116, 32) in
  let p = bp_put4(p, 110, 111, 116, 32) in
  let p = bp_put4(p, 102, 111, 117, 110) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_local_activate: s err srcrec [effect(mmap)] (st) -> int =.
effect(mmap) fn s_err_srcrec(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 115) in
  let p = bp_put4(p, 111, 117, 114, 99) in
  let p = bp_put4(p, 101, 32, 114, 101) in
  let p = bp_put4(p, 99, 101, 105, 112) in
  let p = bp_put4(p, 116, 32, 110, 111) in
  let p = bp_put4(p, 116, 32, 102, 111) in
  let p = bp_put4(p, 117, 110, 100, 10) in
  pool_end(p);

/// gs_local_activate: s err noprev [effect(mmap)] (st) -> int =.
effect(mmap) fn s_err_noprev(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 114) in
  let p = bp_put4(p, 101, 99, 101, 105) in
  let p = bp_put4(p, 112, 116, 32, 104) in
  let p = bp_put4(p, 97, 115, 32, 110) in
  let p = bp_put4(p, 111, 32, 112, 114) in
  let p = bp_put4(p, 101, 118, 95, 116) in
  let p = bp_put4(p, 97, 114, 103, 101) in
  let p = bp_put4(p, 116, 32, 116, 111) in
  let p = bp_put4(p, 32, 114, 111, 108) in
  let p = bp_put4(p, 108, 32, 98, 97) in
  let p = bp_put4(p, 99, 107, 32, 116) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_local_activate: s err io [effect(mmap)] (st) -> int =.
effect(mmap) fn s_err_io(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 71, 83, 95, 65) in
  let p = bp_put4(p, 67, 84, 95, 69) in
  let p = bp_put4(p, 82, 82, 32, 105) in
  let p = bp_put4(p, 111, 47, 115, 121) in
  let p = bp_put4(p, 109, 108, 105, 110) in
  let p = bp_put4(p, 107, 47, 108, 111) in
  let p = bp_put4(p, 99, 107, 32, 102) in
  let p = bp_put4(p, 97, 105, 108, 117) in
  let p = bp_put(p, 114) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_local_activate: s st pass [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_pass(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 76, 79, 67, 65) in
  let p = bp_put4(p, 76, 95, 65, 67) in
  let p = bp_put4(p, 84, 73, 86, 65) in
  let p = bp_put4(p, 84, 73, 79, 78) in
  let p = bp_put4(p, 95, 83, 69, 76) in
  let p = bp_put4(p, 70, 84, 69, 83) in
  let p = bp_put4(p, 84, 32, 112, 97) in
  let p = bp_put4(p, 115, 115, 61, 54) in
  let p = bp_put4(p, 32, 102, 97, 105) in
  let p = bp_put4(p, 108, 61, 48, 32) in
  let p = bp_put4(p, 40, 118, 49, 45) in
  let p = bp_put4(p, 62, 118, 50, 44) in
  let p = bp_put4(p, 32, 114, 101, 112) in
  let p = bp_put4(p, 108, 97, 121, 44) in
  let p = bp_put4(p, 32, 114, 111, 108) in
  let p = bp_put4(p, 108, 98, 97, 99) in
  let p = bp_put4(p, 107, 95, 118, 49) in
  let p = bp_put4(p, 44, 32, 114, 98) in
  let p = bp_put4(p, 95, 114, 101, 112) in
  let p = bp_put4(p, 108, 97, 121, 44) in
  let p = bp_put4(p, 32, 118, 51, 45) in
  let p = bp_put4(p, 62, 97, 117, 116) in
  let p = bp_put4(p, 111, 95, 114, 111) in
  let p = bp_put4(p, 108, 108, 98, 97) in
  let p = bp_put4(p, 99, 107, 95, 118) in
  let p = bp_put4(p, 49, 44, 32, 108) in
  let p = bp_put4(p, 105, 110, 107, 95) in
  let p = bp_put4(p, 112, 97, 116, 104) in
  let p = bp_put(p, 41) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_local_activate: s sh cmd [effect(mmap)] (st) -> int =.
effect(mmap) fn s_sh_cmd(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 98, 105, 110) in
  let p = bp_put(p, 47) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

/// gs_local_activate: s sh c [effect(mmap)] (st) -> int =.
effect(mmap) fn s_sh_c(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 99) in
  pool_end(p);

/// gs_local_activate: s sh v1 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_sh_v1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 35, 33, 47, 98) in
  let p = bp_put4(p, 105, 110, 47, 115) in
  let p = bp_put4(p, 104, 10, 101, 99) in
  let p = bp_put4(p, 104, 111, 32, 118) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_local_activate: s sh v2 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_sh_v2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 35, 33, 47, 98) in
  let p = bp_put4(p, 105, 110, 47, 115) in
  let p = bp_put4(p, 104, 10, 101, 99) in
  let p = bp_put4(p, 104, 111, 32, 118) in
  let p = bp_put(p, 50) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_local_activate: s sh v3 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_sh_v3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 35, 33, 47, 98) in
  let p = bp_put4(p, 105, 110, 47, 115) in
  let p = bp_put4(p, 104, 10, 101, 99) in
  let p = bp_put4(p, 104, 111, 32, 98) in
  let p = bp_put4(p, 114, 111, 107, 101) in
  let p = bp_put4(p, 110, 32, 62, 38) in
  let p = bp_put4(p, 50, 59, 32, 101) in
  let p = bp_put4(p, 120, 105, 116, 32) in
  let p = bp_put(p, 55) in
  let p = bp_put(p, 10) in
  pool_end(p);

/// gs_local_activate: s sh probe [effect(mmap)] (st) -> int =.
effect(mmap) fn s_sh_probe(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put4(p, 32, 34, 36, 40) in
  let p = bp_put4(p, 47, 98, 105, 110) in
  let p = bp_put4(p, 47, 115, 104, 32) in
  let p = bp_put4(p, 34, 36, 49, 34) in
  let p = bp_put4(p, 41, 34, 32, 61) in
  let p = bp_put4(p, 32, 34, 118, 49) in
  let p = bp_put(p, 34) in
  pool_end(p);

/// gs_local_activate: s sh under [effect(mmap)] (st) -> int =.
effect(mmap) fn s_sh_under(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 95) in
  pool_end(p);

/// gs_local_activate: s active tok [effect(mmap)] (st) -> int =.
effect(mmap) fn s_active_tok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 65, 67, 84) in
  let p = bp_put4(p, 73, 86, 69, 125) in
  pool_end(p);

/// gs_local_activate: s st t1 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_t1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

/// gs_local_activate: s st t2 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_t2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

/// gs_local_activate: s st t3 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_t3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

/// gs_local_activate: s st iv1 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_iv1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

/// gs_local_activate: s st iv2 (st) -> int =.
effect(mmap) fn s_st_iv2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

/// gs_local_activate: s st iv3 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_iv3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

/// gs_local_activate: s st rbb [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_rbb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put4(p, 45, 114, 98, 45) in
  let p = bp_put(p, 98) in
  let p = bp_put(p, 97) in
  let p = bp_put(p, 100) in
  pool_end(p);

/// gs_local_activate: s st rb1 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_rb1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put4(p, 45, 114, 98, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

/// gs_local_activate: s st n1 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_n1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 49, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

/// gs_local_activate: s st n2 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_n2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 50, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

/// gs_local_activate: s st n3 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_n3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 116, 111, 111, 108) in
  let p = bp_put4(p, 95, 118, 51, 95) in
  let p = bp_put4(p, 98, 97, 100, 46) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

/// gs_local_activate: s st p1 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_p1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 49) in
  pool_end(p);

/// gs_local_activate: s st p2 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_p2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 50) in
  pool_end(p);

/// gs_local_activate: s st p3 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_p3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 115, 104, 97, 50) in
  let p = bp_put4(p, 53, 54, 58, 112) in
  let p = bp_put4(p, 114, 111, 111, 102) in
  let p = bp_put(p, 51) in
  pool_end(p);

/// gs_local_activate: s st g1 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_g1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

/// gs_local_activate: s st g2 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_g2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

/// gs_local_activate: s st g3 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_st_g3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 105, 116, 58) in
  let p = bp_put4(p, 116, 101, 115, 116) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

// Emit JSON receipt into st + 70000, returns length
/// gs_local_activate: emit receipt activate [effect(mmap)] (st, final_state, consumer, active_link, ...) -> int =.
effect(mmap) fn emit_receipt_activate(st:int, final_state:int, consumer:int, active_link:int) -> int =
  let source_ref = sget(st, 40) in
  let proof_digest = sget(st, 41) in
  let idem_key = sget(st, 42) in
  let replay = sget(st, 43) in
  let staged_art = sget(st, 44) in
  let src_art = sget(st, 45) in
  let art_sha = sget(st, 46) in
  let prev_target = sget(st, 47) in
  let prev_ver = sget(st, 48) in
  let new_ver = sget(st, 49) in
  let active_after = sget(st, 50) in
  let rolled_back = sget(st, 51) in
  let confirm_rc = sget(st, 52) in
  let dry_run = sget(st, 53) in
  let b = bp_set(st, st + 70000, 0) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 99, 104) in
  let b = bp_put4(b, 101, 109, 97, 34) in
  let b = bp_put4(b, 58, 32, 34, 103) in
  let b = bp_put4(b, 115, 45, 108, 111) in
  let b = bp_put4(b, 99, 97, 108, 45) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 105) in
  let b = bp_put4(b, 111, 110, 45, 114) in
  let b = bp_put4(b, 101, 99, 101, 105) in
  let b = bp_put4(b, 112, 116, 47, 118) in
  let b = bp_put4(b, 50, 34, 44, 10) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 112, 101, 114, 97) in
  let b = bp_put4(b, 116, 105, 111, 110) in
  let b = bp_put4(b, 34, 58, 32, 34) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 101) in
  let b = bp_put4(b, 34, 44, 10, 32) in
  let b = bp_put4(b, 32, 34, 115, 116) in
  let b = bp_put4(b, 97, 116, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, final_state) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 100, 114, 121) in
  let b = bp_put4(b, 95, 114, 117, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, dry_run) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 99, 121) in
  let b = bp_put4(b, 95, 107, 101, 121) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, idem_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, replay) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 99, 111, 110) in
  let b = bp_put4(b, 115, 117, 109, 101) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, consumer) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 108, 105, 110) in
  let b = bp_put4(b, 107, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, active_link) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 111, 117) in
  let b = bp_put4(b, 114, 99, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, source_ref) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 111) in
  let b = bp_put4(b, 111, 102, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, proof_digest) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 114, 116) in
  let b = bp_put4(b, 105, 102, 97, 99) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 112) in
  let b = bp_put4(b, 97, 116, 104, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, staged_art) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 111, 117, 114, 99) in
  let b = bp_put4(b, 101, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, src_art) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 104, 97, 50, 53) in
  let b = bp_put4(b, 54, 34, 58, 32) in
  let b = bp_put_jstr(b, art_sha) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 116, 97) in
  let b = bp_put4(b, 114, 103, 101, 116) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, prev_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 118, 101) in
  let b = bp_put4(b, 114, 115, 105, 111) in
  let b = bp_put4(b, 110, 34, 58, 32) in
  let b = bp_put_jstr(b, prev_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 110, 101, 119) in
  let b = bp_put4(b, 95, 118, 101, 114) in
  let b = bp_put4(b, 115, 105, 111, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, new_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 99, 116) in
  let b = bp_put4(b, 105, 118, 101, 95) in
  let b = bp_put4(b, 116, 97, 114, 103) in
  let b = bp_put4(b, 101, 116, 95, 97) in
  let b = bp_put4(b, 102, 116, 101, 114) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, active_after) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 114, 111, 108) in
  let b = bp_put4(b, 108, 101, 100, 95) in
  let b = bp_put4(b, 98, 97, 99, 107) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, rolled_back) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 110, 100) in
  let b = bp_put4(b, 101, 112, 101, 110) in
  let b = bp_put4(b, 100, 101, 110, 116) in
  let b = bp_put4(b, 95, 99, 111, 110) in
  let b = bp_put4(b, 102, 105, 114, 109) in
  let b = bp_put4(b, 105, 110, 103, 95) in
  let b = bp_put4(b, 114, 101, 113, 117) in
  let b = bp_put4(b, 101, 115, 116, 34) in
  let b = bp_put4(b, 58, 32, 123, 10) in
  let b = bp_put4(b, 32, 32, 32, 32) in
  let b = bp_put4(b, 34, 114, 101, 116) in
  let b = bp_put4(b, 117, 114, 110, 99) in
  let b = bp_put4(b, 111, 100, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_int(b, confirm_rc) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 111, 117) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 4096) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 101, 114) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 140000) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 107, 34, 58, 32) in
  let b = bp_put_bool(b, confirm_rc == 0 ? 1 : 0) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put(b, 10) in
  let b = bp_put(b, 125) in
  let b = bp_put(b, 10) in
  sget(b, 2);

/// gs_local_activate: emit receipt rollback [effect(mmap)] (st, final_state, consumer, active_link, ...) -> int =.
effect(mmap) fn emit_receipt_rollback(st:int, final_state:int, consumer:int, active_link:int) -> int =
  let source_ref = sget(st, 56) in
  let proof_digest = sget(st, 57) in
  let idem_key = sget(st, 58) in
  let replay = sget(st, 59) in
  let from_key = sget(st, 60) in
  let prev_target = sget(st, 61) in
  let prev_ver = sget(st, 62) in
  let restore_target = sget(st, 63) in
  let restore_ver = sget(st, 64) in
  let confirm_rc = sget(st, 65) in
  let b = bp_set(st, st + 70000, 0) in
  let b = bp_put4(b, 123, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 99, 104) in
  let b = bp_put4(b, 101, 109, 97, 34) in
  let b = bp_put4(b, 58, 32, 34, 103) in
  let b = bp_put4(b, 115, 45, 108, 111) in
  let b = bp_put4(b, 99, 97, 108, 45) in
  let b = bp_put4(b, 97, 99, 116, 105) in
  let b = bp_put4(b, 118, 97, 116, 105) in
  let b = bp_put4(b, 111, 110, 45, 114) in
  let b = bp_put4(b, 101, 99, 101, 105) in
  let b = bp_put4(b, 112, 116, 47, 118) in
  let b = bp_put4(b, 50, 34, 44, 10) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 112, 101, 114, 97) in
  let b = bp_put4(b, 116, 105, 111, 110) in
  let b = bp_put4(b, 34, 58, 32, 34) in
  let b = bp_put4(b, 114, 111, 108, 108) in
  let b = bp_put4(b, 98, 97, 99, 107) in
  let b = bp_put4(b, 34, 44, 10, 32) in
  let b = bp_put4(b, 32, 34, 115, 116) in
  let b = bp_put4(b, 97, 116, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, final_state) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 99, 121) in
  let b = bp_put4(b, 95, 107, 101, 121) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, idem_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_bool(b, replay) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 99, 111, 110) in
  let b = bp_put4(b, 115, 117, 109, 101) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, consumer) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 108, 105, 110) in
  let b = bp_put4(b, 107, 95, 112, 97) in
  let b = bp_put4(b, 116, 104, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, active_link) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 115, 111, 117) in
  let b = bp_put4(b, 114, 99, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, source_ref) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 111) in
  let b = bp_put4(b, 111, 102, 34, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, proof_digest) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 114, 111, 108) in
  let b = bp_put4(b, 108, 98, 97, 99) in
  let b = bp_put4(b, 107, 95, 111, 102) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, from_key) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 116, 97) in
  let b = bp_put4(b, 114, 103, 101, 116) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, prev_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 112, 114, 101) in
  let b = bp_put4(b, 118, 95, 118, 101) in
  let b = bp_put4(b, 114, 115, 105, 111) in
  let b = bp_put4(b, 110, 34, 58, 32) in
  let b = bp_put_jstr(b, prev_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 110, 101, 119) in
  let b = bp_put4(b, 95, 118, 101, 114) in
  let b = bp_put4(b, 115, 105, 111, 110) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr(b, restore_ver) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 97, 99, 116) in
  let b = bp_put4(b, 105, 118, 101, 95) in
  let b = bp_put4(b, 116, 97, 114, 103) in
  let b = bp_put4(b, 101, 116, 95, 97) in
  let b = bp_put4(b, 102, 116, 101, 114) in
  let b = bp_put(b, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_jstr_or_null(b, restore_target) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 34, 105, 110, 100) in
  let b = bp_put4(b, 101, 112, 101, 110) in
  let b = bp_put4(b, 100, 101, 110, 116) in
  let b = bp_put4(b, 95, 99, 111, 110) in
  let b = bp_put4(b, 102, 105, 114, 109) in
  let b = bp_put4(b, 105, 110, 103, 95) in
  let b = bp_put4(b, 114, 101, 113, 117) in
  let b = bp_put4(b, 101, 115, 116, 34) in
  let b = bp_put4(b, 58, 32, 123, 10) in
  let b = bp_put4(b, 32, 32, 32, 32) in
  let b = bp_put4(b, 34, 114, 101, 116) in
  let b = bp_put4(b, 117, 114, 110, 99) in
  let b = bp_put4(b, 111, 100, 101, 34) in
  let b = bp_put(b, 58) in
  let b = bp_put(b, 32) in
  let b = bp_put_int(b, confirm_rc) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 111, 117) in
  let b = bp_put4(b, 116, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 4096) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 115) in
  let b = bp_put4(b, 116, 100, 101, 114) in
  let b = bp_put4(b, 114, 34, 58, 32) in
  let b = bp_put_jstr(b, st + 140000) in
  let b = bp_put4(b, 44, 10, 32, 32) in
  let b = bp_put4(b, 32, 32, 34, 111) in
  let b = bp_put4(b, 107, 34, 58, 32) in
  let b = bp_put_bool(b, confirm_rc == 0 ? 1 : 0) in
  let b = bp_put4(b, 10, 32, 32, 125) in
  let b = bp_put(b, 10) in
  let b = bp_put(b, 125) in
  let b = bp_put(b, 10) in
  sget(b, 2);

// Patch "idempotent_replay": false -> true in st + 70000 buffer (returns new len)
/// gs_local_activate: mark replay json [effect(mmap)] (st, len) -> int =.
effect(mmap) fn mark_replay_json(st:int, len:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 105, 100, 101) in
  let p = bp_put4(p, 109, 112, 111, 116) in
  let p = bp_put4(p, 101, 110, 116, 95) in
  let p = bp_put4(p, 114, 101, 112, 108) in
  let p = bp_put4(p, 97, 121, 34, 58) in
  let p = bp_put4(p, 32, 102, 97, 108) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 101) in
  let key = pool_end(p) in
  let pos = buf_find(st, st + 70000, len, key) in
  pos < 0 ? len :
  let klen = 26 in
  let b = bp_set(st, st + 210000, 0) in
  let b = bp_put_n(b, st + 70000, pos) in
  let b = bp_put4(b, 34, 105, 100, 101) in
  let b = bp_put4(b, 109, 112, 111, 116) in
  let b = bp_put4(b, 101, 110, 116, 95) in
  let b = bp_put4(b, 114, 101, 112, 108) in
  let b = bp_put4(b, 97, 121, 34, 58) in
  let b = bp_put4(b, 32, 116, 114, 117) in
  let b = bp_put(b, 101) in
  let b = bp_put_n(b, st + 70000 + pos + klen, len - pos - klen) in
  let nlen = sget(b, 2) in
  let cp = bp_put_n(bp_set(st, st + 70000, 0), st + 210000, nlen) in
  nlen + (cp & 0);

// Build receipt path <state_dir>/receipts/<key>.json
/// gs_local_activate: make receipt path [effect(mmap)] (st, state_dir, key) -> int =.
effect(mmap) fn make_receipt_path(st:int, state_dir:int, key:int) -> int =
  let rdir = path_join(st, state_dir, s_receipts(st)) in
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, key) in
  let p = bp_put4(p, 46, 106, 115, 111) in
  let p = bp_put(p, 110) in
  path_join(st, rdir, pool_end(p));

// Default link path <state_dir>/current-<consumer>
/// gs_local_activate: default link path [effect(mmap)] (st, state_dir, consumer) -> int =.
effect(mmap) fn default_link_path(st:int, state_dir:int, consumer:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 99, 117, 114, 114) in
  let p = bp_put4(p, 101, 110, 116, 45) in
  let p = bp_put_cstr(p, consumer) in
  path_join(st, state_dir, pool_end(p));

// --- Optional Atlas live confirmation (P0 Auto-Apply: ACCEPTED -> MATERIALIZED -> ACTIVATED) ---
/// gs_local_activate: s_f_atlas_task [effect(mmap)] (st) -> int = "--atlas-task".
effect(mmap) fn s_f_atlas_task(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 97, 116) in
  let p = bp_put4(p, 108, 97, 115, 45) in
  let p = bp_put4(p, 116, 97, 115, 107) in
  pool_end(p);

/// gs_local_activate: s_f_atlas_epoch [effect(mmap)] (st) -> int = "--atlas-epoch".
effect(mmap) fn s_f_atlas_epoch(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 97, 116) in
  let p = bp_put4(p, 108, 97, 115, 45) in
  let p = bp_put4(p, 101, 112, 111, 99) in
  let p = bp_put(p, 104) in
  pool_end(p);

/// gs_local_activate: s_err_atlas [effect(mmap)] (st) -> int = error message for failed Atlas confirmation.
effect(mmap) fn s_err_atlas(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 97, 116, 108, 97) in
  let p = bp_put4(p, 115, 32, 99, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put4(p, 109, 32, 102, 97) in
  let p = bp_put4(p, 105, 108, 101, 100) in
  pool_end(p);

/// gs_local_activate: atlas_ipc_connect [effect(mmap, net_tcp, close)] (st, is_ipc) -> int = connect AF_UNIX to gsd-ipc.sock (1) or gsd.sock (0).
effect(mmap, net_tcp, close) fn atlas_ipc_connect(st:int, is_ipc:int) -> int =
  let sa = st + 524288 in
  let u0 = wr_b(sa, 0, 1) + wr_b(sa, 1, 0) in
  let p = sa + 2 in
  let u1 = wr_u64_le(p, 0, 7238242479528833583) + wr_u64_le(p, 8, 1685284655) in
  let u2 = is_ipc == 0 ? wr_u64_le(p, 12, 461229749038) : (wr_u64_le(p, 12, 7165072175243749677) + wr_u64_le(p, 20, 107)) in
  let alen = is_ipc == 0 ? 20 : 24 in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? ((0 - 1) + ((u0 + u1 + u2) & 0)) : (
    let rc = sys_connect(fd, sa + ((u0 + u1 + u2) & 0), alen) in
    rc == 0 ? fd : (let cl = sys_close(fd) in (0 - 1) + (cl & 0))
  );

/// gs_local_activate: atlas_confirm_one [effect(mmap, net_tcp, read, write, close)] (st, task_id, epoch_s, state_digit) -> int = send ATLAS_CONFIRM <task> <epoch> <digit>\n; return 0 on OK else -1.
effect(mmap, net_tcp, read, write, close) fn atlas_confirm_one(st:int, task_id:int, epoch_s:int, state_digit:int) -> int =
  let req = st + 524800 in
  let rx = st + 525312 in
  let u0 = wr_u64_le(req, 0, 5711513563618366529) + wr_u64_le(req, 8, 35516465104462) in
  let tlen = bslice_cstr_len(task_id, 128) in
  let elen = bslice_cstr_len(epoch_s, 64) in
  (tlen <= 0 || tlen >= 128 || elen <= 0 || elen >= 64) ? ((0 - 1) + (u0 & 0)) : (
    let p0 = bp_set(st + (u0 & 0), req, 14) in
    let p1 = bp_put_n(p0, task_id, tlen) in
    let p2 = bp_put(p1, 32) in
    let p3 = bp_put_n(p2, epoch_s, elen) in
    let p4 = bp_put(p3, 32) in
    let p5 = bp_put(p4, state_digit) in
    let p6 = bp_put(p5, 10) in
    let rlen = sget(p6, 2) in
    let fd0 = atlas_ipc_connect(st, 1) in
    let fd = fd0 >= 0 ? fd0 : atlas_ipc_connect(st, 0) in
    fd < 0 ? (0 - 1) : (
      let w = sys_write(fd, req, rlen) in
      let n = w == rlen ? sys_read(fd, rx, 256) : 0 in
      let cl = sys_close(fd) in
      let ok = (n >= 2 && (buf_byte(rx, 0) & 255) == 79 && (buf_byte(rx, 1) & 255) == 75) ? 0 : (0 - 1) in
      ok + (cl & 0)
    )
  );

/// gs_local_activate: atlas_confirm_activated [effect(mmap, net_tcp, read, write, close)] (st, task_id, epoch_s) -> int = advance Atlas lifecycle from ACCEPTED(5) -> MATERIALIZED(6) -> ACTIVATED(7); return 0 on OK else -1.
effect(mmap, net_tcp, read, write, close) fn atlas_confirm_activated(st:int, task_id:int, epoch_s:int) -> int =
  let r6 = atlas_confirm_one(st, task_id, epoch_s, 54) in
  r6 != 0 ? (0 - 1) : atlas_confirm_one(st, task_id, epoch_s, 55);

// Core activate (returns 0=Confirmed/replay/dryrun, 1=ROLLBACK, 2=missing art, 3=io)
/// gs_local_activate: do activate [effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap)] (st, state_dir, consumer, art_path, ...) -> int =.
effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap, net_tcp) fn do_activate(st:int, state_dir:int, consumer:int, art_path:int) -> int =
  let new_ver = sget(st, 68) in
  let src_ref = sget(st, 69) in
  let proof_d = sget(st, 70) in
  let idem_key = sget(st, 71) in
  let link_arg = sget(st, 72) in
  let dry_run = sget(st, 73) in
  let from_cli = sget(st, 74) in
  let arr_ptr = sget(st, 75) in
  let cnt = sget(st, 76) in
  let mk0 = dry_run == 0 ? mkdir_p(st, state_dir) : 0 in
  let lfd = dry_run == 0 ? lock_open(st + (mk0 & 0), state_dir) : 0 in
  (dry_run == 0 && lfd < 0) ? (let w = write_err(st, s_err_io(st)) in 3 + ((mk0 + w) & 0)) :
  let rdir = path_join(st, state_dir, s_receipts(st)) in
  let rpath = make_receipt_path(st, state_dir, idem_key) in
  let rn = dry_run == 0 ? read_file_nf(rpath, st + 70000, 65500) : (0 - 1) in
  rn > 0 ? (
    let nlen = mark_replay_json(st, rn) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, nlen) in
    0 + ((u + w) & 0)
  ) :
  file_exists_nf(art_path) == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_art(st)) in
    2 + ((u + w) & 0)
  ) :
  let art_sha = sha256_file_pool(st, art_path) in
  art_sha == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((u + w) & 0)
  ) :
  let vbase = path_join(st, path_join(st, state_dir, s_versions(st)), consumer) in
  let sdir = path_join(st, vbase, new_ver) in
  let staged = path_join(st, sdir, basename_ptr(st, art_path)) in
  let active_link = link_arg != 0 ? link_arg : default_link_path(st, state_dir, consumer) in
  let prev_t = readlink_pool(st, active_link) in
  let prev_v = infer_version(st, prev_t) in
  dry_run != 0 ? (
    let z0 = wr_b(st + 4096, 0, 0) in
    let z1 = wr_b(st + 140000, 0, 0) in
    let jlen = emit_receipt_activate(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(st + ((z0 + z1) & 0), 40, src_ref), 41, proof_d), 42, idem_key), 43, 0), 44, staged), 45, art_path), 46, art_sha), 47, prev_t), 48, prev_v), 49, new_ver), 50, staged), 51, 0), 52, 0), 53, 1), s_st_conf(st), consumer, active_link) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, jlen) in
    0 + ((u + w) & 0)
  ) :
  let m1 = mkdir_p(st, rdir) in
  let m2 = mkdir_p(st + (m1 & 0), sdir) in
  let cp = copy_file_atomic(st + ((m1 + m2) & 0), art_path, staged) in
  cp < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((m1 + m2 + u + w) & 0)
  ) :
  let sw = atomic_symlink_switch(st, active_link, staged) in
  sw < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((m1 + m2 + u + w) & 0)
  ) :
  let crc = run_confirm(st, active_link, new_ver, from_cli, arr_ptr, cnt) in
  let rb_flag = crc == 0 ? 0 : (
    prev_t != 0 ? (let sr = atomic_symlink_switch(st, active_link, prev_t) in 1 + (sr & 0)) :
    (let ul = sys_unlink(active_link) in 1 + (ul & 0))
  ) in
  let atask = sget(st, 34) in
  let aepoch = sget(st, 35) in
  let ac_rc = (crc == 0 && atask != 0 && aepoch != 0) ? atlas_confirm_activated(st, atask, aepoch) : 0 in
  let ae = ac_rc != 0 ? write_err(st, s_err_atlas(st)) : 0 in
  let fstate = crc == 0 ? s_st_conf(st) : s_st_rb(st) in
  let after_t = readlink_pool(st, active_link) in
  let jlen = emit_receipt_activate(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(st, 40, src_ref), 41, proof_d), 42, idem_key), 43, 0), 44, staged), 45, art_path), 46, art_sha), 47, prev_t), 48, prev_v), 49, new_ver), 50, after_t), 51, rb_flag), 52, crc), 53, 0), fstate, consumer, active_link) in
  let wr = atomic_write_buf(st, rpath, st + 70000, jlen) in
  let u = lock_close(lfd) in
  let w = write_out(st + 70000, jlen) in
  (wr < 0 ? 3 : crc != 0 ? 1 : ac_rc != 0 ? 4 : 0) + ((ae + u + w) & 0);

// Core rollback (returns 0=RolledBackConfirmed/replay, 1=RollbackConfirmFailed, 2=missing src/no prev_target, 3=io)
/// gs_local_activate: do rollback [effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, unlink, dup2, fork, execve, wait4, getpid, mmap)] (st, state_dir, consumer, from_key, ...) -> int =.
effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, unlink, dup2, fork, execve, wait4, getpid, mmap) fn do_rollback(st:int, state_dir:int, consumer:int, from_key:int) -> int =
  let idem_key = sget(st, 80) in
  let src_ref = sget(st, 81) in
  let proof_d = sget(st, 82) in
  let link_arg = sget(st, 83) in
  let from_cli = sget(st, 84) in
  let arr_ptr = sget(st, 85) in
  let cnt = sget(st, 86) in
  let mk0 = mkdir_p(st, state_dir) in
  let lfd = lock_open(st + (mk0 & 0), state_dir) in
  lfd < 0 ? (let w = write_err(st, s_err_io(st)) in 3 + ((mk0 + w) & 0)) :
  let rpath = make_receipt_path(st, state_dir, idem_key) in
  let rn = read_file_nf(rpath, st + 70000, 65500) in
  rn > 0 ? (
    let nlen = mark_replay_json(st, rn) in
    let u = lock_close(lfd) in
    let w = write_out(st + 70000, nlen) in
    0 + ((u + w) & 0)
  ) :
  let spath = make_receipt_path(st, state_dir, from_key) in
  let sn = read_file_nf(spath, st + 360000, 65500) in
  sn <= 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_srcrec(st)) in
    2 + ((u + w) & 0)
  ) :
  let restore_t = json_get_str(st, st + 360000, sn, s_k_prev_t(st)) in
  restore_t == 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_noprev(st)) in
    2 + ((u + w) & 0)
  ) :
  let restore_v_raw = json_get_str(st, st + 360000, sn, s_k_prev_v(st)) in
  let restore_v = restore_v_raw != 0 ? restore_v_raw : infer_version(st, restore_t) in
  let rec_link = json_get_str(st, st + 360000, sn, s_k_link(st)) in
  let active_link = link_arg != 0 ? link_arg : (rec_link != 0 ? rec_link : default_link_path(st, state_dir, consumer)) in
  let cur_t = readlink_pool(st, active_link) in
  let cur_v = infer_version(st, cur_t) in
  let sw = atomic_symlink_switch(st, active_link, restore_t) in
  sw < 0 ? (
    let u = lock_close(lfd) in
    let w = write_err(st, s_err_io(st)) in
    3 + ((u + w) & 0)
  ) :
  let crc = run_confirm(st, active_link, restore_v, from_cli, arr_ptr, cnt) in
  let fstate = crc == 0 ? s_st_rbc(st) : s_st_rbf(st) in
  let jlen = emit_receipt_rollback(sset(sset(sset(sset(sset(sset(sset(sset(sset(sset(st, 56, src_ref), 57, proof_d), 58, idem_key), 59, 0), 60, from_key), 61, cur_t), 62, cur_v), 63, restore_t), 64, restore_v), 65, crc), fstate, consumer, active_link) in
  let wr = atomic_write_buf(st, rpath, st + 70000, jlen) in
  let u = lock_close(lfd) in
  let w = write_out(st + 70000, jlen) in
  (wr < 0 ? 3 : crc == 0 ? 0 : 1) + ((u + w) & 0);

/// gs_local_activate: s chk v2 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_v2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 99, 104) in
  let p = bp_put4(p, 101, 109, 97, 34) in
  let p = bp_put4(p, 58, 32, 34, 103) in
  let p = bp_put4(p, 115, 45, 108, 111) in
  let p = bp_put4(p, 99, 97, 108, 45) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 97, 116, 105) in
  let p = bp_put4(p, 111, 110, 45, 114) in
  let p = bp_put4(p, 101, 99, 101, 105) in
  let p = bp_put4(p, 112, 116, 47, 118) in
  let p = bp_put(p, 50) in
  let p = bp_put(p, 34) in
  pool_end(p);
/// gs_local_activate: s chk conf [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_conf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 67, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put4(p, 109, 101, 100, 34) in
  pool_end(p);
/// gs_local_activate: s chk pnone [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_pnone(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put4(p, 110, 34, 58, 32) in
  let p = bp_put4(p, 34, 110, 111, 110) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 34) in
  pool_end(p);
/// gs_local_activate: s chk rep t [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_rep_t(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 105, 100, 101) in
  let p = bp_put4(p, 109, 112, 111, 116) in
  let p = bp_put4(p, 101, 110, 116, 95) in
  let p = bp_put4(p, 114, 101, 112, 108) in
  let p = bp_put4(p, 97, 121, 34, 58) in
  let p = bp_put4(p, 32, 116, 114, 117) in
  let p = bp_put(p, 101) in
  pool_end(p);
/// gs_local_activate: s chk rbc [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_rbc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 82, 111) in
  let p = bp_put4(p, 108, 108, 101, 100) in
  let p = bp_put4(p, 66, 97, 99, 107) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 101) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 34) in
  pool_end(p);
/// gs_local_activate: s chk nv1 [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_nv1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 110, 101, 119) in
  let p = bp_put4(p, 95, 118, 101, 114) in
  let p = bp_put4(p, 115, 105, 111, 110) in
  let p = bp_put4(p, 34, 58, 32, 34) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 34) in
  pool_end(p);
/// gs_local_activate: s chk rb [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 115, 116, 97) in
  let p = bp_put4(p, 116, 101, 34, 58) in
  let p = bp_put4(p, 32, 34, 82, 79) in
  let p = bp_put4(p, 76, 76, 66, 65) in
  let p = bp_put(p, 67) in
  let p = bp_put(p, 75) in
  let p = bp_put(p, 34) in
  pool_end(p);
/// gs_local_activate: s chk rbt [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_rbt(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 114, 111, 108) in
  let p = bp_put4(p, 108, 101, 100, 95) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  let p = bp_put4(p, 34, 58, 32, 116) in
  let p = bp_put(p, 114) in
  let p = bp_put(p, 117) in
  let p = bp_put(p, 101) in
  pool_end(p);
/// gs_local_activate: s chk okf [effect(mmap)] (st) -> int =.
effect(mmap) fn s_chk_okf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 111, 107, 34) in
  let p = bp_put4(p, 58, 32, 102, 97) in
  let p = bp_put(p, 108) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 101) in
  pool_end(p);
/// gs_local_activate: st has [effect(mmap)] (st, needle) -> int = buf_find(st, st + 70000, 4096, needle) >= 0 ? 1 : 0;.
effect(mmap) fn st_has(st:int, needle:int) -> int = buf_find(st, st + 70000, 4096, needle) >= 0 ? 1 : 0;
/// gs_local_activate: st eq v1 [effect(openat, read, write, close, mmap)] (st, link) -> int =.
effect(openat, read, write, close, mmap) fn st_eq_v1(st:int, link:int) -> int =
  let t = readlink_pool(st, link) in
  t == 0 ? 0 : cstr_eq(st, infer_version(st, t), s_st_t1(st));

// Quiet wrapper for --self-test (suppresses receipt stdout)
/// gs_local_activate: st write file [effect(mmap, openat, read, write, close)] (st, path, data) -> int =.
effect(mmap, openat, read, write, close) fn st_write_file(st:int, path:int, data:int) -> int =
  let len = bslice_cstr_len(data, 8192) in
  let fd = sys_openat(0 - 100, path, 131649, 493) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, data, len) in
  let cl = sys_close(fd) in
  w == len ? (0 + (cl & 0)) : (0 - 1);

// Emit minimal static zero-libc x86_64 ELF64 test stub (no /bin/sh for strict seccomp-BPF)
// kind=1: writes "v1\n" to fd=1, exits 0 (159 B)
// kind=2: writes "v2\n" to fd=1, exits 0 (159 B)
// kind=3: writes "broken\n" to fd=2, exits 7 (163 B)
/// gs_local_activate: st write stub elf [effect(mmap, openat, write, close)] (st, path, kind) -> int =.
effect(mmap, openat, write, close) fn st_write_stub_elf(st:int, path:int, kind:int) -> int =
  let o = 410000 in
  let sz = kind == 3 ? 163 : 159 in
  let u0 = wr_u64_le(st, o + 0, 282584257676671) in
  let u1 = wr_u64_le(st, o + 8, 0) in
  let u2 = wr_u64_le(st, o + 16, 4299030530) in
  let u3 = wr_u64_le(st, o + 24, 4194424) in
  let u4 = wr_u64_le(st, o + 32, 64) in
  let u5 = wr_u64_le(st, o + 40, 0) in
  let u6 = wr_u64_le(st, o + 48, 15762873573703680) in
  let u7 = wr_u64_le(st, o + 56, 1) in
  let u8 = wr_u64_le(st, o + 64, 21474836481) in
  let u9 = wr_u64_le(st, o + 72, 0) in
  let u10 = wr_u64_le(st, o + 80, 4194304) in
  let u11 = wr_u64_le(st, o + 88, 4194304) in
  let u12 = wr_u64_le(st, o + 96, sz) in
  let u13 = wr_u64_le(st, o + 104, sz) in
  let u14 = wr_u64_le(st, o + 112, 4096) in
  let u15 = wr_u64_le(st, o + 120, kind == 3 ? 772956674326968 : 491481697616312) in
  let u16 = wr_u64_le(st, o + 128, 21120724500480) in
  let u17 = wr_u64_le(st, o + 136, kind == 3 ? 364510094840805888 : 364510094840543744) in
  let u18 = wr_u64_le(st, o + 144, kind == 3 ? 2180331557895352 : 210006720920760) in
  let u19 = wr_u64_le(st, o + 152, kind == 1 ? 2869132727877632 : (kind == 2 ? 2870232239505408 : 7741532049790402560)) in
  let u20 = wr_u64_le(st, o + 160, kind == 3 ? 683621 : 0) in
  let z = (u0+u1+u2+u3+u4+u5+u6+u7+u8+u9+u10+u11+u12+u13+u14+u15+u16+u17+u18+u19+u20) & 0 in
  let fd = sys_openat(0 - 100, path + z, 131649, 493) in
  fd < 0 ? (0 - 1) :
  let w = sys_write(fd, st + o, sz) in
  let cl = sys_close(fd) in
  w == sz ? (0 + (cl & 0)) : (0 - 1);

/// gs_local_activate: run selftest [effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap)] (st) -> int =.
effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap) fn run_selftest(st:int) -> int =
  let pid0 = sys_getpid() in
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 116, 109, 112) in
  let p = bp_put4(p, 47, 103, 115, 95) in
  let p = bp_put4(p, 97, 99, 116, 95) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 116) in
  let p = bp_put(p, 95) in
  let root = pool_end(bp_put_int(p, pid0)) in
  let state = path_join(st, root, s_def_src(st)) in
  let bin_d = path_join(st, root, s_bin(st)) in
  let link = path_join(st, bin_d, s_def_cons(st)) in
  let a1 = path_join(st, root, s_st_n1(st)) in
  let a2 = path_join(st, root, s_st_n2(st)) in
  let a3 = path_join(st, root, s_st_n3(st)) in
  let m0 = mkdir_p(st, root) in
  let m1 = mkdir_p(st, bin_d) in
  let w1 = st_write_stub_elf(st, a1, 1) in
  let w2 = st_write_stub_elf(st, a2, 2) in
  let w3 = st_write_stub_elf(st, a3, 3) in
  (m0 < 0 || m1 < 0 || w1 < 0 || w2 < 0 || w3 < 0) ? 10 :
  // build cmd1: ["{ACTIVE}"] at st + 400000 (direct zero-libc ELF64 stub, no /bin/sh)
  let u0 = wr_u64_le(st, 400000, s_active_tok(st)) in
  let z = u0 & 0 in
  // 1. activate v1
  let r1 = do_activate(sset(sset(sset(sset(sset(sset(sset(sset(sset(st + z, 68, s_st_t1(st)), 69, s_st_g1(st)), 70, s_st_p1(st)), 71, s_st_iv1(st)), 72, link), 73, 0), 74, 0), 75, st + 400000), 76, 1), state, s_def_cons(st), a1) in
  (r1 != 0 || st_has(st, s_chk_v2(st)) == 0 || st_has(st, s_chk_conf(st)) == 0 || st_has(st, s_chk_pnone(st)) == 0) ? 11 :
  // 2. rollback on initial v1 must fail closed (rc=2)
  let rbad = do_rollback(sset(sset(sset(sset(sset(sset(sset(st, 80, s_st_rbb(st)), 81, s_op_rb(st)), 82, s_op_rb(st)), 83, link), 84, 0), 85, st + 400000), 86, 1), state, s_def_cons(st), s_st_iv1(st)) in
  rbad != 2 ? 12 :
  // 3. activate v2
  let r2 = do_activate(sset(sset(sset(sset(sset(sset(sset(sset(sset(st, 68, s_st_t2(st)), 69, s_st_g2(st)), 70, s_st_p2(st)), 71, s_st_iv2(st)), 72, link), 73, 0), 74, 0), 75, st + 400000), 76, 1), state, s_def_cons(st), a2) in
  (r2 != 0 || st_has(st, s_chk_conf(st)) == 0) ? 13 :
  // 4. replay idem-v2
  let r2p = do_activate(sset(sset(sset(sset(sset(sset(sset(sset(sset(st, 68, s_st_t2(st)), 69, s_st_g2(st)), 70, s_st_p2(st)), 71, s_st_iv2(st)), 72, link), 73, 0), 74, 0), 75, st + 400000), 76, 1), state, s_def_cons(st), a2) in
  (r2p != 0 || st_has(st, s_chk_rep_t(st)) == 0) ? 14 :
  // 5. explicit rollback v2 -> v1 with confirming probe + replay
  let rb1 = do_rollback(sset(sset(sset(sset(sset(sset(sset(st, 80, s_st_rb1(st)), 81, s_op_rb(st)), 82, s_op_rb(st)), 83, link), 84, 0), 85, st + 400000), 86, 1), state, s_def_cons(st), s_st_iv2(st)) in
  (rb1 != 0 || st_has(st, s_chk_v2(st)) == 0 || st_has(st, s_chk_rbc(st)) == 0 || st_has(st, s_chk_nv1(st)) == 0 || st_eq_v1(st, link) == 0) ? 15 :
  let rb1p = do_rollback(sset(sset(sset(sset(sset(sset(sset(st, 80, s_st_rb1(st)), 81, s_op_rb(st)), 82, s_op_rb(st)), 83, link), 84, 0), 85, st + 400000), 86, 1), state, s_def_cons(st), s_st_iv2(st)) in
  (rb1p != 0 || st_has(st, s_chk_rep_t(st)) == 0) ? 17 :
  // 6. activate failing v3 -> auto-rollback to v1 (rc=1)
  let r3 = do_activate(sset(sset(sset(sset(sset(sset(sset(sset(sset(st, 68, s_st_t3(st)), 69, s_st_g3(st)), 70, s_st_p3(st)), 71, s_st_iv3(st)), 72, link), 73, 0), 74, 0), 75, st + 400000), 76, 1), state, s_def_cons(st), a3) in
  (r3 != 1 || st_has(st, s_chk_rb(st)) == 0 || st_has(st, s_chk_rbt(st)) == 0 || st_has(st, s_chk_okf(st)) == 0 || st_eq_v1(st, link) == 0) ? 16 :
  let ok = write_out(s_st_pass(st), bslice_cstr_len(s_st_pass(st), 8192)) in
  0 + (ok & 0);

// CLI parser
/// gs_local_activate: parse step [effect(mmap)] (acc, i, st) -> int =.
effect(mmap) fn parse_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) > 0 ? acc :
  i >= sget(st, 20) ? acc :
  sget(st, 19) != 0 ? (let u = sset(st, 19, 0) in acc + (u & 0)) :
  let a = cli_argv_ptr(i + 1) in
  cstr_eq(st, a, s_f_selftest(st)) == 1 ? (let u = sset(st, 22, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_dryrun(st)) == 1 ? (let u = sset(st, 21, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_state(st)) == 1 ? (let u = sset(sset(st, 23, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_cons(st)) == 1 ? (let u = sset(sset(st, 24, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_link(st)) == 1 ? (let u = sset(sset(st, 25, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_art(st)) == 1 ? (let u = sset(sset(st, 26, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_ver(st)) == 1 ? (let u = sset(sset(st, 27, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_src(st)) == 1 ? (let u = sset(sset(st, 28, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_proof(st)) == 1 ? (let u = sset(sset(st, 29, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_idem(st)) == 1 ? (let u = sset(sset(st, 30, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_rbof(st)) == 1 ? (let u = sset(sset(st, 31, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_atlas_task(st)) == 1 ? (let u = sset(sset(st, 34, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_atlas_epoch(st)) == 1 ? (let u = sset(sset(st, 35, cli_argv_ptr(i + 2)), 19, 1) in acc + (u & 0)) :
  cstr_eq(st, a, s_f_confirm(st)) == 1 ? (
    let cs0 = i + 2 in
    let cs = (cs0 < sget(st, 20) && cstr_eq(st, cli_argv_ptr(cs0), s_f_dashdash(st)) == 1) ? cs0 + 1 : cs0 in
    let cc = sget(st, 20) - cs in
    let u = sset(sset(st, 32, cs), 33, cc > 0 ? cc : 0) in
    acc + (u & 0)
  ) : acc;

/// gs_local_activate: main [effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap, net_tcp, exit_group)] (argc_dummy) -> int =.
effect(openat, read, write, close, mkdir, symlink, readlink, rename, fsync, flock, fchmod, unlink, dup2, fork, execve, wait4, getpid, mmap, net_tcp, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(1048576) in
  st <= 0 ? sys_exit(202) :
  let s0 = sset(sset(sset(sset(sset(st, 0, 0), 20, argc), 23, s_def_state(st)), 24, s_def_cons(st)), 28, s_def_src(st)) in
  let s0 = sset(sset(sset(s0, 29, s_def_proof(st)), 34, 0), 35, 0) in
  let rp = iterate(parse_step, argc > 1 ? argc - 1 : 0, 0, sset(s0, 19, 0)) in
  let s1 = s0 + (rp & 0) in
  sget(s1, 22) != 0 ? sys_exit(run_selftest(s1)) :
  let rbof = sget(s1, 31) in
  let idem = sget(s1, 30) in
  let cc = sget(s1, 33) in
  rbof != 0 ? (
    (idem == 0 || cc <= 0) ? (let w = write_err(s1, s_err_args(s1)) in sys_exit(2 + (w & 0))) :
    sys_exit(do_rollback(sset(sset(sset(sset(sset(sset(sset(s1, 80, idem), 81, sget(s1, 28)), 82, sget(s1, 29)), 83, sget(s1, 25)), 84, 1), 85, 0), 86, cc), sget(s1, 23), sget(s1, 24), rbof))
  ) : (
    let art = sget(s1, 26) in
    let ver = sget(s1, 27) in
    let dr = sget(s1, 21) in
    (art == 0 || ver == 0 || idem == 0 || (dr == 0 && cc <= 0)) ? (let w = write_err(s1, s_err_args(s1)) in sys_exit(2 + (w & 0))) :
    sys_exit(do_activate(sset(sset(sset(sset(sset(sset(sset(sset(sset(s1, 68, ver), 69, sget(s1, 28)), 70, sget(s1, 29)), 71, idem), 72, sget(s1, 25)), 73, dr), 74, 1), 75, 0), 76, cc), sget(s1, 23), sget(s1, 24), art))
  );
