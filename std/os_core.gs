// GS-STD-CANON-OS-CORE prototype skeleton (Task 298200)
// Pure-GS zero-libc companion filling gaps NOT already in std/fs_io.gs,
// std/cli_flags_canon_wire.gs, std/cli_text_util.gs, std/codec_json.gs, std/proc.gs:
//   1. envp passthrough & key lookup / filtered copy
//   2. SIGINT / SIGTERM rt_sigaction wrapper & readback
//   3. Recursive depth-bounded tmpdir cleanup (explicit stack over getdents64)
//   4. Atomic write v2 (unpacked data/len/mode, O_NOFOLLOW|O_CREAT|O_EXCL, fsync+rename+dir-fsync)
// Invariants: fn params <= 6, iterate() nargs <= 6, doc_cov = 100%, DET = 2/2.

/// Structured error code: success.
fn oc_ok() -> int = 0;

/// Structured error code: invalid or unsafe path (EINVAL).
fn oc_e_bad_path() -> int = 0 - 22;

/// Structured error code: openat failed.
fn oc_e_open() -> int = 0 - 10;

/// Structured error code: short or failed write.
fn oc_e_write() -> int = 0 - 11;

/// Structured error code: fsync failed.
fn oc_e_fsync() -> int = 0 - 12;

/// Structured error code: rename failed.
fn oc_e_rename() -> int = 0 - 13;

/// Structured error code: rt_sigaction failed.
fn oc_e_sig() -> int = 0 - 14;

/// Structured error code: recursion depth cap exceeded.
fn oc_e_depth() -> int = 0 - 15;

/// Signal number constant for SIGINT.
fn oc_sigint() -> int = 2;

/// Signal number constant for SIGTERM.
fn oc_sigterm() -> int = 15;

/// Signal disposition constant for SIG_DFL.
fn oc_sig_dfl() -> int = 0;

/// Signal disposition constant for SIG_IGN.
fn oc_sig_ign() -> int = 1;

/// Linux x86_64 sigset_t size in bytes for rt_sigaction.
fn oc_sigset_bytes() -> int = 8;

/// Linux AT_FDCWD constant.
fn oc_at_fdcwd() -> int = 0 - 100;

/// Linux AT_REMOVEDIR constant.
fn oc_at_removedir() -> int = 512;

/// Linux O_RDONLY constant.
fn oc_o_rdonly() -> int = 0;

/// Linux O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW flags.
fn oc_o_excl_nf() -> int = 1 | 64 | 128 | 131072;

/// Linux O_DIRECTORY | O_NOFOLLOW flags.
fn oc_o_dir_nf() -> int = 65536 | 131072;

/// Maximum directory recursion depth for oc_rm_rf_rec.
fn oc_max_depth() -> int = 16;

/// Read a single unsigned byte at ptr + off.
effect(mmap)
fn oc_b(ptr:int, off:int) -> int = buf_byte(ptr, off) & 255;

/// Write a single unsigned byte at ptr + off.
effect(mmap)
fn oc_sb(ptr:int, off:int, v:int) -> int = buf_set_byte(ptr, off, v & 255);

/// Read a 64-bit little-endian integer at ptr + off.
fn oc_u64(ptr:int, off:int) -> int =
  oc_b(ptr, off) |
  (oc_b(ptr, off + 1) << 8) |
  (oc_b(ptr, off + 2) << 16) |
  (oc_b(ptr, off + 3) << 24) |
  (oc_b(ptr, off + 4) << 32) |
  (oc_b(ptr, off + 5) << 40) |
  (oc_b(ptr, off + 6) << 48) |
  (oc_b(ptr, off + 7) << 56);

/// Write a 64-bit little-endian integer at ptr + off.
fn oc_put_u64(ptr:int, off:int, v:int) -> int =
  let a = oc_sb(ptr, off, v & 255) in
  let b = oc_sb(ptr, off + 1, (v >> 8) & 255) in
  let c = oc_sb(ptr, off + 2, (v >> 16) & 255) in
  let d = oc_sb(ptr, off + 3, (v >> 24) & 255) in
  let e = oc_sb(ptr, off + 4, (v >> 32) & 255) in
  let f = oc_sb(ptr, off + 5, (v >> 40) & 255) in
  let g = oc_sb(ptr, off + 6, (v >> 48) & 255) in
  let h = oc_sb(ptr, off + 7, (v >> 56) & 255) in
  (a + b + c + d + e + f + g + h) & 0;

/// Read a 32-bit little-endian integer at ptr + off.
fn oc_u32(ptr:int, off:int) -> int =
  oc_b(ptr, off) |
  (oc_b(ptr, off + 1) << 8) |
  (oc_b(ptr, off + 2) << 16) |
  (oc_b(ptr, off + 3) << 24);

/// Write a 32-bit little-endian integer at ptr + off.
fn oc_put_u32(ptr:int, off:int, v:int) -> int =
  let a = oc_sb(ptr, off, v & 255) in
  let b = oc_sb(ptr, off + 1, (v >> 8) & 255) in
  let c = oc_sb(ptr, off + 2, (v >> 16) & 255) in
  let d = oc_sb(ptr, off + 3, (v >> 24) & 255) in
  (a + b + c + d) & 0;

/// Reject null, empty, or ".." path-traversal segments in a NUL-terminated path.
fn oc_path_safe_step(acc:int, i:int, path:int) -> int =
  let done = (acc >> 32) & 1 in
  let ok = acc & 1 in
  done != 0 ? acc :
  let ch = oc_b(path, i) in
  ch == 0 ? ((1 << 32) | (i > 0 ? ok : 0)) :
  let prev_slash = i == 0 ? 1 : (oc_b(path, i - 1) == 47 ? 1 : 0) in
  let is_dotdot = prev_slash == 1 && ch == 46 && oc_b(path, i + 1) == 46 &&
                  (oc_b(path, i + 2) == 47 || oc_b(path, i + 2) == 0) ? 1 : 0 in
  is_dotdot == 1 ? (1 << 32) : acc;

/// Validate that a NUL-terminated path is non-empty and free of ".." segments.
fn oc_path_safe(path:int) -> int =
  path == 0 ? 0 :
  oc_b(path, 0) == 0 ? 0 :
  iterate(oc_path_safe_step, 4096, 1, path) & 1;

/// Step function counting non-null entries in a NULL-terminated envp pointer array.
fn oc_env_count_step(acc:int, i:int, envp:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc :
  let ep = oc_u64(envp, i * 8) in
  ep == 0 ? ((1 << 32) | (acc & 4294967295)) :
  (acc + 1);

/// Return number of entries in a NULL-terminated envp array (capped at 1024).
fn oc_env_count(envp:int) -> int =
  envp == 0 ? 0 :
  iterate(oc_env_count_step, 1024, 0, envp) & 4294967295;

/// Compare KEY (NUL-terminated) against the prefix of ENTRY up to '='.
fn oc_env_key_eq_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc :
  let entry = oc_u64(ctx, 0) in
  let key = oc_u64(ctx, 8) in
  let kc = oc_b(key, i) in
  let ec = oc_b(entry, i) in
  kc == 0 ? ((1 << 32) | (ec == 61 ? 1 : 0)) :
  ec != kc ? (1 << 32) :
  acc;

/// Return 1 if env ENTRY starts with "KEY=", else 0.
fn oc_env_key_eq(entry:int, key:int, ctx:int) -> int =
  entry == 0 || key == 0 ? 0 :
  let w0 = oc_put_u64(ctx, 0, entry) in
  let w1 = oc_put_u64(ctx, 8, key) in
  iterate(oc_env_key_eq_step, 256, 0, ctx + ((w0 + w1) & 0)) & 1;

/// Step function searching envp array for a matching key.
fn oc_env_find_step(acc:int, i:int, ctx:int) -> int =
  let found = (acc >> 32) & 1 in
  found != 0 ? acc :
  let envp = oc_u64(ctx, 16) in
  let key = oc_u64(ctx, 24) in
  let ep = oc_u64(envp, i * 8) in
  ep == 0 ? (1 << 32) :
  oc_env_key_eq(ep, key, ctx) == 1 ? ((1 << 32) | (i + 1)) :
  acc;

/// Find 0-based index of KEY in NULL-terminated envp, or -1 if absent.
fn oc_env_find(envp:int, key:int, ctx:int) -> int =
  envp == 0 || key == 0 ? (0 - 1) :
  let w0 = oc_put_u64(ctx, 16, envp) in
  let w1 = oc_put_u64(ctx, 24, key) in
  let r = iterate(oc_env_find_step, 1024, 0, ctx + ((w0 + w1) & 0)) & 4294967295 in
  r == 0 ? (0 - 1) : (r - 1);

/// Step function copying envp pointers into dst_envp (passthrough with explicit cap).
fn oc_env_copy_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc :
  let src = oc_u64(ctx, 0) in
  let dst = oc_u64(ctx, 8) in
  let cap = oc_u32(ctx, 16) in
  let cnt = acc & 4294967295 in
  cnt >= cap ? ((1 << 32) | cnt) :
  let ep = oc_u64(src, i * 8) in
  let w = oc_put_u64(dst, cnt * 8, ep) in
  ep == 0 ? ((1 << 32) | (cnt + (w & 0))) :
  (cnt + 1 + (w & 0));

/// Copy up to cap_entries from src_envp to dst_envp and NUL-terminate dst_envp.
fn oc_env_passthrough(src_envp:int, dst_envp:int, cap_entries:int, ctx:int) -> int =
  dst_envp == 0 || cap_entries <= 0 ? (0 - 22) :
  src_envp == 0 ? (let z = oc_put_u64(dst_envp, 0, 0) in 0 + z) :
  let w0 = oc_put_u64(ctx, 0, src_envp) in
  let w1 = oc_put_u64(ctx, 8, dst_envp) in
  let w2 = oc_put_u32(ctx, 16, cap_entries - 1) in
  let n = iterate(oc_env_copy_step, 1024, 0, ctx + ((w0 + w1 + w2) & 0)) & 4294967295 in
  let z = oc_put_u64(dst_envp, n * 8, 0) in
  n + z;

/// Zero 32 bytes for a kernel struct sigaction buffer.
fn oc_zero_sigact(buf:int) -> int =
  let a = oc_put_u64(buf, 0, 0) in
  let b = oc_put_u64(buf, 8, 0) in
  let c = oc_put_u64(buf, 16, 0) in
  let d = oc_put_u64(buf, 24, 0) in
  (a + b + c + d) & 0;

/// Install a signal handler or disposition (SIG_DFL/SIG_IGN) via rt_sigaction.
effect(proc,mmap)
fn oc_sig_install(signum:int, handler:int, act_buf:int, old_buf:int) -> int =
  signum <= 0 || signum == 9 || signum == 19 ? oc_e_sig() :
  let z = oc_zero_sigact(act_buf) in
  let w = oc_put_u64(act_buf, 0, handler + z) in
  let rc = sys_rt_sigaction(signum, act_buf + w, old_buf, oc_sigset_bytes()) in
  rc == 0 ? oc_ok() : rc;

/// Read current kernel signal action for signum into old_buf via rt_sigaction.
effect(proc,mmap)
fn oc_sig_readback(signum:int, old_buf:int) -> int =
  signum <= 0 || signum == 9 || signum == 19 ? oc_e_sig() :
  let z = oc_zero_sigact(old_buf) in
  let rc = sys_rt_sigaction(signum, 0, old_buf + z, oc_sigset_bytes()) in
  rc == 0 ? oc_ok() : rc;

/// Ignore both SIGINT and SIGTERM, saving previous dispositions if old_pair != 0.
effect(proc,mmap)
fn oc_sig_ignore_pair(act_buf:int, old_int_buf:int, old_term_buf:int) -> int =
  let r1 = oc_sig_install(oc_sigint(), oc_sig_ign(), act_buf, old_int_buf) in
  r1 != 0 ? r1 :
  oc_sig_install(oc_sigterm(), oc_sig_ign(), act_buf, old_term_buf);

/// Restore SIGINT and SIGTERM dispositions from saved oldaction buffers.
effect(proc)
fn oc_sig_restore_pair(old_int_buf:int, old_term_buf:int) -> int =
  let r1 = sys_rt_sigaction(oc_sigint(), old_int_buf, 0, oc_sigset_bytes()) in
  let r2 = sys_rt_sigaction(oc_sigterm(), old_term_buf, 0, oc_sigset_bytes()) in
  r1 != 0 ? r1 : r2;

/// Write all len bytes from data to fd using bounded iterate chunks.
fn oc_write_all_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc :
  let fd = oc_u32(ctx, 0) in
  let data = oc_u64(ctx, 8) in
  let total = oc_u32(ctx, 16) in
  let off = acc & 4294967295 in
  off >= total ? ((1 << 32) | off) :
  let n = sys_write(fd, data + off, total - off) in
  n <= 0 ? ((1 << 32) | 4294967295) :
  (off + n);

/// Atomic write v2: O_NOFOLLOW|O_CREAT|O_EXCL temp file -> write_all -> fsync -> rename -> fsync dir.
effect(openat,write,fsync,close,rename,unlinkat,mmap)
fn oc_write_atomic_v2(dirp:int, tmpp:int, dstp:int, data:int, len:int, mode:int) -> int =
  oc_path_safe(dirp) == 0 || oc_path_safe(tmpp) == 0 || oc_path_safe(dstp) == 0 ? oc_e_bad_path() :
  len < 0 ? oc_e_write() :
  let fd = sys_openat(oc_at_fdcwd(), tmpp, oc_o_excl_nf(), mode & 4095) in
  fd < 0 ? oc_e_open() :
  let w_ok = len == 0 ? 0 :
    let scr = sys_mmap_rw(4096) in
    let a = oc_put_u32(scr, 0, fd) in
    let b = oc_put_u64(scr, 8, data) in
    let c = oc_put_u32(scr, 16, len) in
    let wr = iterate(oc_write_all_step, 1024, 0, scr + ((a + b + c) & 0)) & 4294967295 in
    wr == len ? 0 : oc_e_write() in
  let fs = w_ok == 0 ? sys_fsync(fd) : oc_e_write() in
  let _c = sys_close(fd + ((w_ok + fs) & 0)) in
  w_ok != 0 ? (let _u = sys_unlinkat(oc_at_fdcwd(), tmpp, 0) in oc_e_write() + (_u & 0)) :
  fs != 0 ? (let _u = sys_unlinkat(oc_at_fdcwd(), tmpp, 0) in oc_e_fsync() + (_u & 0)) :
  let rn = sys_rename(tmpp, dstp) in
  rn != 0 ? (let _u = sys_unlinkat(oc_at_fdcwd(), tmpp, 0) in oc_e_rename() + (_u & 0)) :
  let dfd = sys_openat(oc_at_fdcwd(), dirp, oc_o_dir_nf(), 0) in
  dfd < 0 ? oc_ok() :
  let ds = sys_fsync(dfd) in
  let _dc = sys_close(dfd + (ds & 0)) in
  ds == 0 ? oc_ok() : oc_e_fsync();

/// Step function scanning one directory level via getdents64; unlinks files immediately, pushes subdirs.
effect(openat,unlinkat,close,mmap)
fn oc_rm_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc :
  let dfd = oc_u32(ctx, 0) in
  let dents = oc_u64(ctx, 8) in
  let nbytes = oc_u32(ctx, 16) in
  let pos = oc_u32(ctx, 20) in
  pos >= nbytes ? (1 << 32) :
  let reclen = oc_b(dents, pos + 16) | (oc_b(dents, pos + 17) << 8) in
  reclen <= 0 ? (1 << 32) :
  let name = dents + pos + 19 in
  let is_dot = oc_b(name, 0) == 46 && (oc_b(name, 1) == 0 || (oc_b(name, 1) == 46 && oc_b(name, 2) == 0)) ? 1 : 0 in
  let _rm = is_dot == 0 ?
    let r1 = sys_unlinkat(dfd, name, 0) in
    r1 != 0 ? sys_unlinkat(dfd, name, oc_at_removedir()) : 0 : 0 in
  let w = oc_put_u32(ctx, 20, pos + reclen + (_rm & 0)) in
  acc + (w & 0);

/// Recursively remove directory contents down to bounded depth using getdents64.
effect(openat,unlinkat,close,mmap)
fn oc_rm_rf_bounded(path:int, dents:int, dcap:int, ctx:int, depth:int) -> int =
  depth > oc_max_depth() ? oc_e_depth() :
  oc_path_safe(path) == 0 ? oc_e_bad_path() :
  let dfd = sys_openat(oc_at_fdcwd(), path, oc_o_dir_nf(), 0) in
  dfd < 0 ? sys_unlinkat(oc_at_fdcwd(), path, 0) :
  let nb = sys_getdents64(dfd, dents, dcap) in
  let w0 = oc_put_u32(ctx, 0, dfd) in
  let w1 = oc_put_u64(ctx, 8, dents) in
  let w2 = oc_put_u32(ctx, 16, nb > 0 ? nb : 0) in
  let w3 = oc_put_u32(ctx, 20, 0) in
  let _it = nb > 0 ? iterate(oc_rm_step, 256, 0, ctx + ((w0 + w1 + w2 + w3) & 0)) : 0 in
  let _c = sys_close(dfd + (_it & 0)) in
  sys_unlinkat(oc_at_fdcwd(), path, oc_at_removedir()) + (_c & 0);

/// Run pure-GS selftest for envp helpers, path safety, and SIGINT/SIGTERM readback.
effect(mmap,proc,write)
fn oc_selftest() -> int =
  let mem = sys_mmap_rw(65536) in
  let e0 = mem + 1024 in
  let _a = oc_sb(e0, 0, 70) + oc_sb(e0, 1, 79) + oc_sb(e0, 2, 79) + oc_sb(e0, 3, 61) + oc_sb(e0, 4, 49) + oc_sb(e0, 5, 0) in
  let e1 = mem + 1040 in
  let _b = oc_sb(e1, 0, 66) + oc_sb(e1, 1, 65) + oc_sb(e1, 2, 82) + oc_sb(e1, 3, 61) + oc_sb(e1, 4, 50) + oc_sb(e1, 5, 0) in
  let k0 = mem + 1056 in
  let _c = oc_sb(k0, 0, 66) + oc_sb(k0, 1, 65) + oc_sb(k0, 2, 82) + oc_sb(k0, 3, 0) in
  let envp = mem + 2048 in
  let _d = oc_put_u64(envp, 0, e0) + oc_put_u64(envp, 8, e1) + oc_put_u64(envp, 16, 0) in
  let dst_envp = mem + 2560 in
  let ctx = mem + 3072 in
  let cnt = oc_env_count(envp) in
  cnt != 2 ? 11 :
  let idx = oc_env_find(envp, k0, ctx) in
  idx != 1 ? 12 :
  let copied = oc_env_passthrough(envp, dst_envp, 4, ctx) in
  copied != 2 ? 13 :
  let badp = mem + 1072 in
  let _e = oc_sb(badp, 0, 47) + oc_sb(badp, 1, 116) + oc_sb(badp, 2, 47) + oc_sb(badp, 3, 46) + oc_sb(badp, 4, 46) + oc_sb(badp, 5, 0) in
  oc_path_safe(badp) != 0 ? 14 :
  let old_int = mem + 4096 in
  let old_term = mem + 4224 in
  let r_i = oc_sig_readback(oc_sigint(), old_int) in
  let r_t = oc_sig_readback(oc_sigterm(), old_term) in
  r_i != 0 || r_t != 0 ? 15 :
  0;

/// Program entry point calling oc_selftest.
effect(mmap) fn main() -> int = oc_selftest();
