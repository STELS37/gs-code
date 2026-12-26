// Replaces scripts/gs-local-activate.py (zero Python, zero libc, env={}).
// Reuses shared_sha256_pure.gs verbatim (does NOT touch src/selfhost/sha256.gs).
// Guarantees: O_NOFOLLOW, flock(LOCK_EX), fsync+rename, atomic symlink switch,
// idempotent replay, auto-rollback on confirm failure, explicit rollback with
// fail-closed prev_target check, --dry-run, and --self-test (6/6 scenarios).

fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;
effect(mmap)
fn sget(st:int, slot:int) -> int = rd_u64_le(st, slot * 8);
effect(mmap)
fn sset(st:int, slot:int, val:int) -> int =
  let u = wr_u64_le(st, slot * 8, val) in st + (u & 0);

// Generic buffer writer (dst ptr in slot 1, pos in slot 2)
effect(mmap)
fn bp_set(st:int, dst:int, pos:int) -> int =
  sset(sset(st, 1, dst), 2, pos);
effect(mmap)
fn bp_put(st:int, b:int) -> int =
  let p = sget(st, 2) in
  let u = wr_b(sget(st, 1), p, b) in
  sset(st + (u & 0), 2, p + 1);
effect(mmap)
fn bp_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  bp_put(bp_put(bp_put(bp_put(st, a), b), c), d);

effect(mmap)
fn bp_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  let u = bp_put(st, b) in acc + (u & 0);
effect(mmap)
fn bp_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 4, ptr), 5, 0) in
  let r = iterate(bp_copy_cstr_step, 4096, 0, s0) in
  s0 + (r & 0);

effect(mmap)
fn bp_copy_n_step(acc:int, i:int, st:int) -> int =
  let u = bp_put(st, ub(sget(st, 4), i)) in acc + (u & 0);
effect(mmap)
fn bp_put_n(st:int, ptr:int, n:int) -> int =
  let s0 = sset(st, 4, ptr) in
  let r = n > 0 ? iterate(bp_copy_n_step, n, 0, s0) : 0 in
  s0 + (r & 0);

// JSON-escaped string writer
effect(mmap)
fn bp_put_jchr(st:int, b:int) -> int =
  b == 34 ? bp_put(bp_put(st, 92), 34) :
  b == 92 ? bp_put(bp_put(st, 92), 92) :
  b == 10 ? bp_put(bp_put(st, 92), 110) :
  b == 13 ? bp_put(bp_put(st, 92), 114) :
  b == 9  ? bp_put(bp_put(st, 92), 116) :
  b < 32  ? bp_put(st, 32) :
  bp_put(st, b);
effect(mmap)
fn bp_put_jstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  let u = bp_put_jchr(st, b) in acc + (u & 0);
effect(mmap)
fn bp_put_jstr(st:int, ptr:int) -> int =
  let s0 = bp_put(st, 34) in
  let s1 = sset(sset(s0, 4, ptr), 5, 0) in
  let r = iterate(bp_put_jstr_step, 4096, 0, s1) in
  bp_put(s1 + (r & 0), 34);
effect(mmap)
fn bp_put_jstr_or_null(st:int, ptr:int) -> int =
  ptr == 0 ? bp_put4(st, 110, 117, 108, 108) : bp_put_jstr(st, ptr);
effect(mmap)
fn bp_put_bool(st:int, v:int) -> int =
  v != 0 ? bp_put4(st, 116, 114, 117, 101) : bp_put(bp_put4(st, 102, 97, 108, 115), 101);

// Unsigned int decimal writer
effect(mmap)
fn rev_dig_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? 0 :
  let c = sget(st, 3) in
  let u = wr_b(st, 330000 + c, 48 + (acc % 10)) in
  let s1 = sset(st + (u & 0), 3, c + 1) in
  (acc / 10) + (s1 & 0);
effect(mmap)
fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 3) in
  let u = bp_put(st, ub(st, 330000 + (cnt - 1 - i))) in
  acc + (u & 0);
effect(mmap)
fn bp_put_uint(st:int, v:int) -> int =
  v == 0 ? bp_put(st, 48) :
  let s1 = sset(st, 3, 0) in
  let r0 = iterate(rev_dig_step, 20, v, s1) in
  let cnt = sget(s1 + (r0 & 0), 3) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

effect(mmap)
fn bp_put_int(st:int, v:int) -> int =
  v < 0 ? (let s1 = bp_put(st, 45) in bp_put_uint(s1, 0 - v)) :
  bp_put_uint(st, v);

// String pool @ st + 262144 (cursor in slot 0)
effect(mmap)
fn pool_begin(st:int) -> int = bp_set(st, st + 262144, sget(st, 0));
effect(mmap)
fn pool_end(st:int) -> int =
  let start = sget(st, 0) in
  let s1 = bp_put(st, 0) in
  let s2 = sset(s1, 0, sget(s1, 2)) in
  st + 262144 + start + (s2 & 0);

// C-string helpers
effect(mmap)
fn cstr_len_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  ub(sget(st, 4), i) == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) : acc + 1;
effect(mmap)
fn cstr_len(st:int, ptr:int) -> int =
  ptr == 0 ? 0 :
  let s0 = sset(sset(st, 4, ptr), 5, 0) in
  iterate(cstr_len_step, 8192, 0, s0);

effect(mmap)
fn cstr_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  sget(st, 5) != 0 ? acc :
  let a = ub(sget(st, 4), i) in
  let b = ub(sget(st, 6), i) in
  a != b ? 0 :
  a == 0 ? (let u = sset(st, 5, 1) in 1 + (u & 0)) : 1;
effect(mmap)
fn cstr_eq(st:int, a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  let s0 = sset(sset(sset(st, 4, a), 6, b), 5, 0) in
  iterate(cstr_eq_step, 4096, 1, s0);

effect(mmap)
fn last_slash_step(acc:int, i:int, st:int) -> int =
  sget(st, 5) != 0 ? acc :
  let b = ub(sget(st, 4), i) in
  b == 0 ? (let u = sset(st, 5, 1) in acc + (u & 0)) :
  b == 47 ? i : acc;
effect(mmap)
fn last_slash(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 4, ptr), 5, 0) in
  iterate(last_slash_step, 4096, 0 - 1, s0);

effect(mmap)
fn basename_ptr(st:int, ptr:int) -> int =
  ptr == 0 ? 0 :
  let idx = last_slash(st, ptr) in
  idx < 0 ? ptr : ptr + idx + 1;

// dirname into pool
effect(mmap)
fn dirname_pool(st:int, ptr:int) -> int =
  let idx = last_slash(st, ptr) in
  idx < 0 ? pool_end(bp_put(pool_begin(st), 46)) :
  idx == 0 ? pool_end(bp_put(pool_begin(st), 47)) :
  pool_end(bp_put_n(pool_begin(st), ptr, idx));

// Path join: a + "/" + b into pool
effect(mmap)
fn path_join(st:int, a:int, b:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put_cstr(p, a) in
  let p = bp_put(p, 47) in
  let p = bp_put_cstr(p, b) in
  pool_end(p);

// Infer version from target path (matching Python _infer_version_from_target)
effect(mmap)
fn infer_version(st:int, target:int) -> int =
  target == 0 ? s_none(st) :
  let len = cstr_len(st, target) in
  len == 0 ? s_none(st) :
  let d = dirname_pool(st, target) in
  let b = basename_ptr(st, d) in
  (b == 0 || ub(b, 0) == 0 || cstr_eq(st, b, s_slash(st)) == 1 || cstr_eq(st, b, s_bin(st)) == 1 || cstr_eq(st, b, s_src(st)) == 1) ?
    basename_ptr(st, target) : b;

// Check substring in buffer
effect(mmap)
fn match_at_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(sget(st, 7), sget(st, 8) + i) == ub(sget(st, 4), i) ? 1 : 0;
effect(mmap)
fn contains_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? 1 :
  let nlen = sget(st, 9) in
  i + nlen > sget(st, 10) ? 0 :
  let s0 = sset(st, 8, i) in
  iterate(match_at_step, nlen, 1, s0);
effect(mmap)
fn buf_find(st:int, hay:int, hlen:int, needle:int) -> int =
  let nlen = cstr_len(st, needle) in
  nlen <= 0 ? 0 :
  nlen > hlen ? (0 - 1) :
  let s0 = sset(sset(sset(sset(st, 4, needle), 7, hay), 9, nlen), 10, hlen) in
  let idx = find_step_wrap(s0, hlen - nlen + 1) in
  idx;
effect(mmap)
fn find_idx_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let s0 = sset(st, 8, i) in
  let nlen = sget(st, 9) in
  iterate(match_at_step, nlen, 1, s0) == 1 ? i : (0 - 1);
fn find_step_wrap(st:int, lim:int) -> int =
  iterate(find_idx_step, lim, 0 - 1, st);

// Extract JSON string value (or null -> 0) for key needle like "\"prev_target\":"
effect(mmap)
fn jcopy_val_step(acc:int, i:int, st:int) -> int =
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
effect(mmap)
fn skip_ws_step(acc:int, i:int, st:int) -> int =
  let b = ub(sget(st, 7), acc) in
  (b == 32 || b == 9 || b == 10 || b == 13) ? acc + 1 : acc;
effect(mmap)
fn json_get_str(st:int, hay:int, hlen:int, key_colon:int) -> int =
  let pos = buf_find(st, hay, hlen, key_colon) in
  pos < 0 ? 0 :
  let klen = cstr_len(st, key_colon) in
  let v0 = iterate(skip_ws_step, 32, pos + klen, sset(st, 7, hay)) in
  let b0 = ub(hay, v0) in
  b0 != 34 ? 0 :
  let p = pool_begin(st) in
  let s1 = sset(sset(sset(p, 7, hay), 8, v0 + 1), 5, 0) in
  let r = iterate(jcopy_val_step, 4096, 0, s1) in
  pool_end(s1 + (r & 0));

// Syscall helpers (O_RDONLY=0, O_WRONLY=1, O_CREAT=64, O_TRUNC=512, O_NOFOLLOW=131072, LOCK_EX=2, LOCK_UN=8)
effect(mkdir)
fn mkdir_one(path:int) -> int = sys_mkdir(path, 493);

effect(mmap, openat, read, write, close)
fn mkdir_p_step(acc:int, i:int, st:int) -> int =
  i == 0 ? acc :
  let b = ub(sget(st, 4), i) in
  (b != 47 && b != 0) ? acc :
  let u0 = wr_b(st + 210000, i, 0) in
  let rc = mkdir_one(st + 210000 + (u0 & 0)) in
  let u1 = wr_b(st + 210000, i, b) in
  acc + ((rc + u1) & 0);
effect(mkdir, mmap)
fn mkdir_p(st:int, path:int) -> int =
  let len = cstr_len(st, path) in
  len <= 0 ? 0 :
  let s0 = bp_set(st, st + 210000, 0) in
  let s1 = bp_put(bp_put_cstr(s0, path), 0) in
  let r = iterate(mkdir_p_step, len + 1, 0, sset(s1, 4, st + 210000)) in
  0 + (r & 0);

// readlink -> pointer in pool or 0 if not symlink
effect(readlink, mmap)
fn readlink_pool(st:int, path:int) -> int =
  let n = sys_readlink(path, st + 340000, 4095) in
  n <= 0 ? 0 :
  let u = wr_b(st + 340000, n, 0) in
  pool_end(bp_put_n(pool_begin(st), st + 340000 + (u & 0), n));

// file exists (regular file, O_NOFOLLOW)
effect(openat, close)
fn file_exists_nf(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let cl = sys_close(fd) in
  1 + (cl & 0);

// Streaming FIPS 180-4 SHA-256 of file using shared_sha256_pure.gs (O_NOFOLLOW)
effect(openat, read, close, mmap)
fn sha_feed_loop_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? acc :
  let fd = sget(st, 11) in
  let n = sys_read(fd, st + 4096, 65536) in
  n <= 0 ? n :
  let u = s256_update(st + 2048, st + 4096, n) in
  n + (u & 0);
effect(openat, read, close, mmap)
fn sha256_file_pool(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 :
  let c0 = s256_init(st + 2048) in
  let s1 = sset(st + (c0 & 0), 11, fd) in
  let r = iterate(sha_feed_loop_step, 16384, 1, s1) in
  let cl = sys_close(fd + (r & 0)) in
  let fh = s256_final_hex(st + 2048 + (cl & 0)) in
  pool_end(bp_put_n(pool_begin(st), st + 2288 + (fh & 0), 64));

// Copy file (O_NOFOLLOW src & tmp, fsync, rename, chmod 0755)
effect(openat, read, write, close, fsync, rename, fchmod, mmap)
fn copy_loop_step(acc:int, i:int, st:int) -> int =
  acc <= 0 ? acc :
  let sfd = sget(st, 11) in
  let dfd = sget(st, 12) in
  let n = sys_read(sfd, st + 4096, 65536) in
  n <= 0 ? n :
  let w = sys_write(dfd, st + 4096, n) in
  w != n ? (0 - 1) : n;
effect(openat, read, write, close, fsync, rename, fchmod, unlink, mmap, fork, execve, wait4, getpid)
fn copy_file_atomic(st:int, src:int, dst:int) -> int =
  let sfd = sys_openat(0 - 100, src, 131072, 0) in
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
effect(openat, write, close, fsync, rename, unlink, mmap, fork, execve, wait4, getpid)
fn atomic_write_buf(st:int, path:int, buf:int, len:int) -> int =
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
effect(mkdir, symlink, rename, unlink, mmap, fork, execve, wait4, getpid)
fn atomic_symlink_switch(st:int, link_path:int, target:int) -> int =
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
effect(openat, read, close, mmap)
fn read_file_nf(path:int, buf:int, max_n:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, buf, max_n) in
  let cl = sys_close(fd + (n & 0)) in
  n < 0 ? ((0 - 1) + (cl & 0)) :
  let u = wr_b(buf, n, 0) in
  n + ((cl + u) & 0);

// Substitute {ACTIVE} and {VERSION} in a token into pool
effect(mmap)
fn subst_tok_step(acc:int, i:int, st:int) -> int =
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
effect(mmap)
fn subst_tok(st:int, tok:int, active:int, ver:int) -> int =
  let p = pool_begin(st) in
  let s1 = sset(sset(sset(sset(sset(p, 4, tok), 5, 0), 13, 0), 14, active), 15, ver) in
  let r = iterate(subst_tok_step, 4096, 0, s1) in
  pool_end(s1 + (r & 0));

// Build confirm argv into st + 1024..1528, store count in slot 33
effect(mmap)
fn build_argv_step(acc:int, i:int, st:int) -> int =
  let raw = sget(st, 16) != 0 ? cli_argv_ptr(sget(st, 32) + i) : rd_u64_le(sget(st, 17), i * 8) in
  let tok = subst_tok(st, raw, sget(st, 14), sget(st, 15)) in
  let u = wr_u64_le(st, 1024 + i * 8, tok) in
  acc + (u & 0);

// Run confirming command via fork/execve/wait4, capture stdout/stderr
effect(openat, read, write, close, dup2, fork, execve, wait4, unlink, getpid, mmap)
fn run_confirm(st:int, active:int, ver:int, from_cli:int, arr_ptr:int, cnt:int) -> int =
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
    let ofd = sys_openat(0 - 100, out_p, 577, 420) in
    let efd = sys_openat(0 - 100, err_p, 577, 420) in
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
effect(mmap)
fn cp_argv_step(acc:int, i:int, st:int) -> int =
  let u = wr_u64_le(st, 1608 + i * 8, rd_u64_le(st, 1024 + i * 8)) in
  acc + (u & 0);
fn trim_nl_step(n:int, i:int, buf:int) -> int =
  (n > 0 && (ub(buf, n - 1) == 10 || ub(buf, n - 1) == 13)) ? (n - 1) : n;
fn trim_nl(buf:int, n:int) -> int = iterate(trim_nl_step, n, n, buf);

// Write lock helper
effect(openat, flock, close, mmap)
fn lock_open(st:int, state_dir:int) -> int =
  let lp = path_join(st, state_dir, s_lockname(st)) in
  let fd = sys_openat(0 - 100, lp, 131138, 420) in
  fd < 0 ? (0 - 1) :
  let fl = sys_flock(fd, 2) in
  fl < 0 ? (let c = sys_close(fd) in (0 - 1) + (c & 0)) : fd;
effect(flock, close)
fn lock_close(fd:int) -> int =
  fd < 0 ? 0 :
  let u = sys_flock(fd, 8) in
  sys_close(fd) + (u & 0);

// Print helper
effect(write, mmap)
fn write_err(st:int, msg:int) -> int = sys_write(2, msg, cstr_len(st, msg));
effect(write)
fn write_out(buf:int, len:int) -> int = sys_write(1, buf, len);

effect(mmap)
fn s_none(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 110, 111, 110, 101) in
  pool_end(p);

effect(mmap)
fn s_slash(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 47) in
  pool_end(p);

effect(mmap)
fn s_bin(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 98) in
  let p = bp_put(p, 105) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 114) in
  let p = bp_put(p, 99) in
  pool_end(p);

effect(mmap)
fn s_lockname(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 46, 97, 99, 116) in
  let p = bp_put4(p, 105, 118, 97, 116) in
  let p = bp_put4(p, 101, 46, 108, 111) in
  let p = bp_put(p, 99) in
  let p = bp_put(p, 107) in
  pool_end(p);

effect(mmap)
fn s_receipts(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 114, 101, 99, 101) in
  let p = bp_put4(p, 105, 112, 116, 115) in
  pool_end(p);

effect(mmap)
fn s_versions(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 118, 101, 114, 115) in
  let p = bp_put4(p, 105, 111, 110, 115) in
  pool_end(p);

effect(mmap)
fn s_dotjson(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 46, 106, 115, 111) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_curpref(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 99, 117, 114, 114) in
  let p = bp_put4(p, 101, 110, 116, 45) in
  pool_end(p);

effect(mmap)
fn s_usr_bin_env(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 117, 115, 114) in
  let p = bp_put4(p, 47, 98, 105, 110) in
  let p = bp_put4(p, 47, 101, 110, 118) in
  pool_end(p);

effect(mmap)
fn s_def_state(st:int) -> int =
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

effect(mmap)
fn s_def_cons(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 103, 115, 45, 99) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 101) in
  pool_end(p);

effect(mmap)
fn s_def_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 108, 111, 99, 97) in
  let p = bp_put(p, 108) in
  pool_end(p);

effect(mmap)
fn s_def_proof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 117, 110, 118, 101) in
  let p = bp_put4(p, 114, 105, 102, 105) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_schema(st:int) -> int =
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

effect(mmap)
fn s_op_act(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 97, 99, 116, 105) in
  let p = bp_put4(p, 118, 97, 116, 101) in
  pool_end(p);

effect(mmap)
fn s_op_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 114, 111, 108, 108) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  pool_end(p);

effect(mmap)
fn s_st_conf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_st_rb(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 79, 76, 76) in
  let p = bp_put4(p, 66, 65, 67, 75) in
  pool_end(p);

effect(mmap)
fn s_st_rbc(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 111, 108, 108) in
  let p = bp_put4(p, 101, 100, 66, 97) in
  let p = bp_put4(p, 99, 107, 67, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put(p, 109) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_st_rbf(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 82, 111, 108, 108) in
  let p = bp_put4(p, 98, 97, 99, 107) in
  let p = bp_put4(p, 67, 111, 110, 102) in
  let p = bp_put4(p, 105, 114, 109, 70) in
  let p = bp_put4(p, 97, 105, 108, 101) in
  let p = bp_put(p, 100) in
  pool_end(p);

effect(mmap)
fn s_k_prev_t(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 116, 97) in
  let p = bp_put4(p, 114, 103, 101, 116) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 58) in
  pool_end(p);

effect(mmap)
fn s_k_prev_v(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 112, 114, 101) in
  let p = bp_put4(p, 118, 95, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put(p, 110) in
  let p = bp_put(p, 34) in
  let p = bp_put(p, 58) in
  pool_end(p);

effect(mmap)
fn s_k_link(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 34, 108, 105, 110) in
  let p = bp_put4(p, 107, 95, 112, 97) in
  let p = bp_put4(p, 116, 104, 34, 58) in
  pool_end(p);

effect(mmap)
fn s_f_selftest(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 101) in
  let p = bp_put4(p, 108, 102, 45, 116) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 116) in
  pool_end(p);

effect(mmap)
fn s_f_dryrun(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 100, 114) in
  let p = bp_put4(p, 121, 45, 114, 117) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_f_state(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 116) in
  let p = bp_put4(p, 97, 116, 101, 45) in
  let p = bp_put(p, 100) in
  let p = bp_put(p, 105) in
  let p = bp_put(p, 114) in
  pool_end(p);

effect(mmap)
fn s_f_cons(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 99, 111) in
  let p = bp_put4(p, 110, 115, 117, 109) in
  let p = bp_put(p, 101) in
  let p = bp_put(p, 114) in
  pool_end(p);

effect(mmap)
fn s_f_link(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 108, 105) in
  let p = bp_put4(p, 110, 107, 45, 112) in
  let p = bp_put(p, 97) in
  let p = bp_put(p, 116) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_f_art(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 97, 114) in
  let p = bp_put4(p, 116, 105, 102, 97) in
  let p = bp_put(p, 99) in
  let p = bp_put(p, 116) in
  pool_end(p);

effect(mmap)
fn s_f_ver(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 118, 101) in
  let p = bp_put4(p, 114, 115, 105, 111) in
  let p = bp_put(p, 110) in
  pool_end(p);

effect(mmap)
fn s_f_src(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 115, 111) in
  let p = bp_put4(p, 117, 114, 99, 101) in
  pool_end(p);

effect(mmap)
fn s_f_proof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 112, 114) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 111) in
  let p = bp_put(p, 102) in
  pool_end(p);

effect(mmap)
fn s_f_idem(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 105, 100) in
  let p = bp_put4(p, 101, 109, 112, 111) in
  let p = bp_put4(p, 116, 101, 110, 99) in
  let p = bp_put4(p, 121, 45, 107, 101) in
  let p = bp_put(p, 121) in
  pool_end(p);

effect(mmap)
fn s_f_rbof(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 114, 111) in
  let p = bp_put4(p, 108, 108, 98, 97) in
  let p = bp_put4(p, 99, 107, 45, 111) in
  let p = bp_put(p, 102) in
  pool_end(p);

effect(mmap)
fn s_f_confirm(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 45, 45, 99, 111) in
  let p = bp_put4(p, 110, 102, 105, 114) in
  let p = bp_put(p, 109) in
  pool_end(p);

effect(mmap)
fn s_f_dashdash(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 45) in
  pool_end(p);

effect(mmap)
fn s_err_args(st:int) -> int =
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

effect(mmap)
fn s_err_art(st:int) -> int =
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

effect(mmap)
fn s_err_srcrec(st:int) -> int =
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

effect(mmap)
fn s_err_noprev(st:int) -> int =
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

effect(mmap)
fn s_err_io(st:int) -> int =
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

effect(mmap)
fn s_st_pass(st:int) -> int =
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

effect(mmap)
fn s_sh_cmd(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 47, 98, 105, 110) in
  let p = bp_put(p, 47) in
  let p = bp_put(p, 115) in
  let p = bp_put(p, 104) in
  pool_end(p);

effect(mmap)
fn s_sh_c(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 99) in
  pool_end(p);

effect(mmap)
fn s_sh_v1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 35, 33, 47, 98) in
  let p = bp_put4(p, 105, 110, 47, 115) in
  let p = bp_put4(p, 104, 10, 101, 99) in
  let p = bp_put4(p, 104, 111, 32, 118) in
  let p = bp_put(p, 49) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_sh_v2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 35, 33, 47, 98) in
  let p = bp_put4(p, 105, 110, 47, 115) in
  let p = bp_put4(p, 104, 10, 101, 99) in
  let p = bp_put4(p, 104, 111, 32, 118) in
  let p = bp_put(p, 50) in
  let p = bp_put(p, 10) in
  pool_end(p);

effect(mmap)
fn s_sh_v3(st:int) -> int =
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

effect(mmap)
fn s_sh_probe(st:int) -> int =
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

effect(mmap)
fn s_sh_under(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 95) in
  pool_end(p);

effect(mmap)
fn s_active_tok(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 123, 65, 67, 84) in
  let p = bp_put4(p, 73, 86, 69, 125) in
  pool_end(p);

effect(mmap)
fn s_st_t1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
fn s_st_t2(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 50) in
  pool_end(p);

effect(mmap)
fn s_st_t3(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 51) in
  pool_end(p);

effect(mmap)
fn s_st_iv1(st:int) -> int =
  let p = pool_begin(st) in
  let p = bp_put4(p, 105, 100, 101, 109) in
  let p = bp_put(p, 45) in
  let p = bp_put(p, 118) in
  let p = bp_put(p, 49) in
  pool_end(p);

effect(mmap)
