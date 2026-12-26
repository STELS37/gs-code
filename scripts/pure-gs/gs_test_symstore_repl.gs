import "std/slice.gs"


/// Reads a little-endian 32-bit unsigned integer from buffer b at offset off.
fn w21_d61411_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

/// Writes a little-endian 32-bit unsigned integer into buffer b at offset off.
fn w21_d61411_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

/// Reads a little-endian 64-bit unsigned integer from buffer b at offset off.
fn w21_d61411_rd_u64(b:int, off:int) -> int =
  w21_d61411_rd_u32(b, off) + (w21_d61411_rd_u32(b, off + 4) << 32);

/// Writes a little-endian 64-bit unsigned integer into buffer b at offset off.
fn w21_d61411_wr_u64(b:int, off:int, v:int) -> int =
  w21_d61411_wr_u32(b, off, v & 4294967295) + w21_d61411_wr_u32(b, off + 4, (v >> 32) & 4294967295);

effect(mmap)
/// Copies n bytes from src to dst using staging scratch buffer tmp.
fn w21_d61411_mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  bslice_copy_n(dst, 0, src, 0, n) + (tmp & 0);
effect(mmap)
/// Returns 1 if n bytes at pointers a and b match using scratch buffer tmp.
fn w21_d61411_mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  bslice_eq_n(a, 0, b, 0, n, tmp);

/// Tests whether needle matches haystack at offset i in search state st.
fn w21_d61411_find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = w21_d61411_rd_u64(st, 0) in
  let hlen = w21_d61411_rd_u64(st, 8) in
  let ndl = w21_d61411_rd_u64(st, 16) in
  let nlen = w21_d61411_rd_u64(st, 24) in
  let off = w21_d61411_rd_u64(st, 32) in
  let pos = w21_d61411_rd_u64(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = w21_d61411_wr_u64(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = w21_d61411_wr_u64(st, 32, 0) + w21_d61411_wr_u64(st, 40, pos + 1) in
    acc + u * 0
  );

/// Returns byte offset of first occurrence of needle in haystack, or -1 if absent.
fn w23_gs_test_symstore_repl_d61411_find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = w21_d61411_wr_u64(st, 0, hay) + w21_d61411_wr_u64(st, 8, hlen) + w21_d61411_wr_u64(st, 16, ndl) + w21_d61411_wr_u64(st, 24, nlen) + w21_d61411_wr_u64(st, 32, 0) + w21_d61411_wr_u64(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(w21_d61411_find_sub_step, max_it + u * 0, 0 - 1, st);

/// Counts one matching needle occurrence inside haystack search state st.
fn w21_d61411_count_sub_step(acc:int, i:int, st:int) -> int =
  let done = w21_d61411_rd_u64(st, 48) in
  done != 0 ? acc :
  let hay = w21_d61411_rd_u64(st, 0) in
  let hlen = w21_d61411_rd_u64(st, 8) in
  let ndl = w21_d61411_rd_u64(st, 16) in
  let nlen = w21_d61411_rd_u64(st, 24) in
  let cur = w21_d61411_rd_u64(st, 56) in
  cur + nlen > hlen ? (let u = w21_d61411_wr_u64(st, 48, 1) in acc + u * 0) :
  let p = w23_gs_test_symstore_repl_d61411_find_sub(hay + cur, hlen - cur, ndl, nlen, st) in
  p < 0 ? (let u = w21_d61411_wr_u64(st, 48, 1) in acc + u * 0) :
  let u = w21_d61411_wr_u64(st, 56, cur + p + nlen) in
  acc + 1 + u * 0;

/// Counts occurrences of needle inside haystack using state st.
fn w21_d61411_count_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  let u0 = w21_d61411_wr_u64(st, 48, 0) + w21_d61411_wr_u64(st, 56, 0) + w21_d61411_wr_u64(st, 0, hay) + w21_d61411_wr_u64(st, 8, hlen) + w21_d61411_wr_u64(st, 16, ndl) + w21_d61411_wr_u64(st, 24, nlen) in
  iterate(w21_d61411_count_sub_step, 32 + u0 * 0, 0, st);

/// Extracts one decimal digit while formatting an unsigned 64-bit integer.
fn w21_d61411_fmt_digits_step(acc:int, i:int, st:int) -> int =
  let v = w21_d61411_rd_u64(st, 16) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 32 + (acc & 31), 48 + d) in
  let u = w21_d61411_wr_u64(st, 16, v / 10) in
  (acc + 1) + (w + u) * 0;

/// Reverses one formatted digit byte into canonical left-to-right order.
fn w21_d61411_rev_digits_step(acc:int, i:int, st:int) -> int =
  let cnt = w21_d61411_rd_u64(st, 24) in
  let c = buf_byte(st, 32 + (cnt - 1 - i)) in
  let w = buf_set_byte(st, 64 + i, c) in
  acc + w * 0 + 1;

effect(mmap, fs_rw)
/// Formats and writes unsigned integer sz to file descriptor fd.
fn w23_gs_test_symstore_repl_d61411_emit_u64(fd:int, st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(fd, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = w21_d61411_wr_u64(st, 16, sz) in
  let cnt = iterate(w21_d61411_fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = w21_d61411_wr_u64(st, 24, cnt) in
  let u2 = iterate(w21_d61411_rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(fd, st + u2 * 0 + 64, cnt) in
  0 + r * 0;

effect(mmap, fs_rw)
/// Writes NUL-terminated string s to file descriptor fd.
fn w21_d61411_emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

/// Reads one chunk from fd into destination buffer until EOF or capacity.
fn w21_d61411_read_all_step(acc:int, i:int, st:int) -> int =
  let done = w21_d61411_rd_u64(st, 0) in
  done != 0 ? acc :
  let fd = w21_d61411_rd_u64(st, 8) in
  let dst = w21_d61411_rd_u64(st, 16) in
  let cap = w21_d61411_rd_u64(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = w21_d61411_wr_u64(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = w21_d61411_wr_u64(st, 0, 1) in acc + u * 0) :
  acc + n;

/// Drains file descriptor fd into dst up to cap bytes and returns total read.
fn w21_d61411_read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = w21_d61411_wr_u64(st, 0, 0) + w21_d61411_wr_u64(st, 8, fd) + w21_d61411_wr_u64(st, 16, dst) + w21_d61411_wr_u64(st, 24, cap) in
  iterate(w21_d61411_read_all_step, 256 + u * 0, 0, st);

/// Reads up to cap bytes from file path into dst and returns byte count.
fn w23_gs_test_symstore_repl_d61411_read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = w21_d61411_read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

/// Writes len bytes from src to file path creating or truncating it.
fn w23_gs_test_symstore_repl_d61411_write_file(path:int, src:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let w = len > 0 ? sys_write(fd, src, len) : 0 in
  let c = sys_close(fd + w * 0) in
  w + c * 0;

effect(proc, fs_ro, fs_rw, mmap)
/// Executes the configured shell command via vfork/execve and captures output and status.
fn w21_d61411_run_ctx(ctx:int) -> int =
  let st = w21_d61411_rd_u64(ctx, 8) in
  let pfd = w21_d61411_rd_u64(ctx, 16) in
  let wstat = w21_d61411_rd_u64(ctx, 24) in
  let argv = w21_d61411_rd_u64(ctx, 32) in
  let envp0 = w21_d61411_rd_u64(ctx, 88) in
  let envp = envp0 != 0 ? envp0 : w21_d61411_rd_u64(ctx, 40) in
  let out_b = w21_d61411_rd_u64(ctx, 48) in
  let out_cap = w21_d61411_rd_u64(ctx, 56) in
  let in_b = w21_d61411_rd_u64(ctx, 64) in
  let in_len = w21_d61411_rd_u64(ctx, 72) in
  let cwd_opt = w21_d61411_rd_u64(ctx, 80) in
  let argv0 = w21_d61411_rd_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + r0 * 0 + 8, 0) : (0 + r0 * 0) in
  let pr = w21_d61411_rd_u32(pfd + (r0 + r1) * 0, 0) in
  let pw = w21_d61411_rd_u32(pfd + (r0 + r1) * 0, 4) in
  let ir = in_len > 0 ? w21_d61411_rd_u32(pfd + (r0 + r1) * 0, 8) : (0 - 1) in
  let iw = in_len > 0 ? w21_d61411_rd_u32(pfd + (r0 + r1) * 0, 12) : (0 - 1) in
  let pid = sys_fork() + (pr + pw + ir + iw) * 0 in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let ch = cwd_opt != 0 ? sys_chdir(cwd_opt + c0 * 0) : (0 + c0 * 0) in
    let d1 = sys_dup2(pw + ch * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let c2 = in_len > 0 ? sys_close(iw + c1 * 0) : (0 + c1 * 0) in
    let d0 = in_len > 0 ? sys_dup2(ir + c2 * 0, 0) : (0 + c2 * 0) in
    let c3 = in_len > 0 ? sys_close(ir + d0 * 0) : (0 + d0 * 0) in
    let ex = sys_execve(argv0 + c3 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c1 = sys_close(pw) in
    let c2 = in_len > 0 ? sys_close(ir + c1 * 0) : (0 + c1 * 0) in
    let w_in = in_len > 0 ? sys_write(iw + c2 * 0, in_b, in_len) : (0 + c2 * 0) in
    let c3 = in_len > 0 ? sys_close(iw + w_in * 0) : (0 + w_in * 0) in
    let n = w21_d61411_read_all_fd(pr + c3 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = w21_d61411_rd_u32(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = w21_d61411_wr_u64(ctx, 96, n) + w21_d61411_wr_u64(ctx, 104, rc) in
    rc + u * 0
  );

/// Writes failure message msg and returns non-zero exit code rc.
fn w21_d61411_fail_msg(msg:int, rc:int) -> int =
  let w = w21_d61411_emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

/// Returns 1 if captured output in ctx contains token tok of length tlen.
fn w21_d61411_has_tok(ctx:int, tok:int, tlen:int) -> int =
  w23_gs_test_symstore_repl_d61411_find_sub(w21_d61411_rd_u64(ctx, 48), w21_d61411_rd_u64(ctx, 96), tok, tlen, w21_d61411_rd_u64(ctx, 8) + 64);
/// Stores byte value v at offset off inside static pool buffer p.
fn w21_d61411_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// Initializes embedded script pool byte chunk 0 inside buffer p.
fn w21_d61411_init_c_0(p:int) -> int = w21_d61411_set_b(p, 0, 47) + w21_d61411_set_b(p, 1, 98) + w21_d61411_set_b(p, 2, 105) + w21_d61411_set_b(p, 3, 110) + w21_d61411_set_b(p, 4, 47) + w21_d61411_set_b(p, 5, 115) + w21_d61411_set_b(p, 6, 104) + w21_d61411_set_b(p, 7, 0) + w21_d61411_set_b(p, 8, 47) + w21_d61411_set_b(p, 9, 98) + w21_d61411_set_b(p, 10, 105) + w21_d61411_set_b(p, 11, 110) + w21_d61411_set_b(p, 12, 47) + w21_d61411_set_b(p, 13, 114) + w21_d61411_set_b(p, 14, 109) + w21_d61411_set_b(p, 15, 0) + w21_d61411_set_b(p, 16, 80) + w21_d61411_set_b(p, 17, 65) + w21_d61411_set_b(p, 18, 84) + w21_d61411_set_b(p, 19, 72) + w21_d61411_set_b(p, 20, 61) + w21_d61411_set_b(p, 21, 47) + w21_d61411_set_b(p, 22, 117) + w21_d61411_set_b(p, 23, 115) + w21_d61411_set_b(p, 24, 114) + w21_d61411_set_b(p, 25, 47) + w21_d61411_set_b(p, 26, 108) + w21_d61411_set_b(p, 27, 111) + w21_d61411_set_b(p, 28, 99) + w21_d61411_set_b(p, 29, 97) + w21_d61411_set_b(p, 30, 108) + w21_d61411_set_b(p, 31, 47);
/// Initializes embedded script pool byte chunk 1 inside buffer p.
fn w21_d61411_init_c_1(p:int) -> int = w21_d61411_set_b(p, 32, 115) + w21_d61411_set_b(p, 33, 98) + w21_d61411_set_b(p, 34, 105) + w21_d61411_set_b(p, 35, 110) + w21_d61411_set_b(p, 36, 58) + w21_d61411_set_b(p, 37, 47) + w21_d61411_set_b(p, 38, 117) + w21_d61411_set_b(p, 39, 115) + w21_d61411_set_b(p, 40, 114) + w21_d61411_set_b(p, 41, 47) + w21_d61411_set_b(p, 42, 108) + w21_d61411_set_b(p, 43, 111) + w21_d61411_set_b(p, 44, 99) + w21_d61411_set_b(p, 45, 97) + w21_d61411_set_b(p, 46, 108) + w21_d61411_set_b(p, 47, 47) + w21_d61411_set_b(p, 48, 98) + w21_d61411_set_b(p, 49, 105) + w21_d61411_set_b(p, 50, 110) + w21_d61411_set_b(p, 51, 58) + w21_d61411_set_b(p, 52, 47) + w21_d61411_set_b(p, 53, 117) + w21_d61411_set_b(p, 54, 115) + w21_d61411_set_b(p, 55, 114) + w21_d61411_set_b(p, 56, 47) + w21_d61411_set_b(p, 57, 115) + w21_d61411_set_b(p, 58, 98) + w21_d61411_set_b(p, 59, 105) + w21_d61411_set_b(p, 60, 110) + w21_d61411_set_b(p, 61, 58) + w21_d61411_set_b(p, 62, 47) + w21_d61411_set_b(p, 63, 117);
/// Initializes embedded script pool byte chunk 2 inside buffer p.
fn w21_d61411_init_c_2(p:int) -> int = w21_d61411_set_b(p, 64, 115) + w21_d61411_set_b(p, 65, 114) + w21_d61411_set_b(p, 66, 47) + w21_d61411_set_b(p, 67, 98) + w21_d61411_set_b(p, 68, 105) + w21_d61411_set_b(p, 69, 110) + w21_d61411_set_b(p, 70, 58) + w21_d61411_set_b(p, 71, 47) + w21_d61411_set_b(p, 72, 115) + w21_d61411_set_b(p, 73, 98) + w21_d61411_set_b(p, 74, 105) + w21_d61411_set_b(p, 75, 110) + w21_d61411_set_b(p, 76, 58) + w21_d61411_set_b(p, 77, 47) + w21_d61411_set_b(p, 78, 98) + w21_d61411_set_b(p, 79, 105) + w21_d61411_set_b(p, 80, 110) + w21_d61411_set_b(p, 81, 0) + w21_d61411_set_b(p, 82, 46) + w21_d61411_set_b(p, 83, 103) + w21_d61411_set_b(p, 84, 115) + w21_d61411_set_b(p, 85, 45) + w21_d61411_set_b(p, 86, 99) + w21_d61411_set_b(p, 87, 97) + w21_d61411_set_b(p, 88, 99) + w21_d61411_set_b(p, 89, 104) + w21_d61411_set_b(p, 90, 101) + w21_d61411_set_b(p, 91, 47) + w21_d61411_set_b(p, 92, 99) + w21_d61411_set_b(p, 93, 97) + w21_d61411_set_b(p, 94, 115) + w21_d61411_set_b(p, 95, 47);
/// Initializes embedded script pool byte chunk 3 inside buffer p.
fn w21_d61411_init_c_3(p:int) -> int = w21_d61411_set_b(p, 96, 103) + w21_d61411_set_b(p, 97, 115) + w21_d61411_set_b(p, 98, 95) + w21_d61411_set_b(p, 99, 115) + w21_d61411_set_b(p, 100, 121) + w21_d61411_set_b(p, 101, 109) + w21_d61411_set_b(p, 102, 115) + w21_d61411_set_b(p, 103, 116) + w21_d61411_set_b(p, 104, 111) + w21_d61411_set_b(p, 105, 114) + w21_d61411_set_b(p, 106, 101) + w21_d61411_set_b(p, 107, 95) + w21_d61411_set_b(p, 108, 99) + w21_d61411_set_b(p, 109, 97) + w21_d61411_set_b(p, 110, 115) + w21_d61411_set_b(p, 111, 46) + w21_d61411_set_b(p, 112, 101) + w21_d61411_set_b(p, 113, 108) + w21_d61411_set_b(p, 114, 102) + w21_d61411_set_b(p, 115, 0) + w21_d61411_set_b(p, 116, 0) + w21_d61411_set_b(p, 117, 0) + w21_d61411_set_b(p, 118, 0) + w21_d61411_set_b(p, 119, 0) + w21_d61411_set_b(p, 120, 0) + w21_d61411_set_b(p, 121, 0) + w21_d61411_set_b(p, 122, 0) + w21_d61411_set_b(p, 123, 0) + w21_d61411_set_b(p, 124, 0) + w21_d61411_set_b(p, 125, 0) + w21_d61411_set_b(p, 126, 0) + w21_d61411_set_b(p, 127, 0);
/// Initializes embedded script pool byte chunk 4 inside buffer p.
fn w21_d61411_init_c_4(p:int) -> int = w21_d61411_set_b(p, 128, 0) + w21_d61411_set_b(p, 129, 0) + w21_d61411_set_b(p, 130, 0) + w21_d61411_set_b(p, 131, 0) + w21_d61411_set_b(p, 132, 0) + w21_d61411_set_b(p, 133, 0) + w21_d61411_set_b(p, 134, 0) + w21_d61411_set_b(p, 135, 0) + w21_d61411_set_b(p, 136, 0) + w21_d61411_set_b(p, 137, 0) + w21_d61411_set_b(p, 138, 0) + w21_d61411_set_b(p, 139, 0) + w21_d61411_set_b(p, 140, 0) + w21_d61411_set_b(p, 141, 0) + w21_d61411_set_b(p, 142, 0) + w21_d61411_set_b(p, 143, 0) + w21_d61411_set_b(p, 144, 0) + w21_d61411_set_b(p, 145, 0) + w21_d61411_set_b(p, 146, 0) + w21_d61411_set_b(p, 147, 0) + w21_d61411_set_b(p, 148, 0) + w21_d61411_set_b(p, 149, 0) + w21_d61411_set_b(p, 150, 0) + w21_d61411_set_b(p, 151, 0) + w21_d61411_set_b(p, 152, 0) + w21_d61411_set_b(p, 153, 0) + w21_d61411_set_b(p, 154, 0) + w21_d61411_set_b(p, 155, 0) + w21_d61411_set_b(p, 156, 0) + w21_d61411_set_b(p, 157, 0) + w21_d61411_set_b(p, 158, 0) + w21_d61411_set_b(p, 159, 0);
/// Initializes embedded script pool byte chunk 5 inside buffer p.
fn w21_d61411_init_c_5(p:int) -> int = w21_d61411_set_b(p, 160, 0) + w21_d61411_set_b(p, 161, 0) + w21_d61411_set_b(p, 162, 0) + w21_d61411_set_b(p, 163, 0) + w21_d61411_set_b(p, 164, 0) + w21_d61411_set_b(p, 165, 0) + w21_d61411_set_b(p, 166, 0) + w21_d61411_set_b(p, 167, 0) + w21_d61411_set_b(p, 168, 0) + w21_d61411_set_b(p, 169, 0) + w21_d61411_set_b(p, 170, 0) + w21_d61411_set_b(p, 171, 0) + w21_d61411_set_b(p, 172, 0) + w21_d61411_set_b(p, 173, 0) + w21_d61411_set_b(p, 174, 0) + w21_d61411_set_b(p, 175, 0) + w21_d61411_set_b(p, 176, 0) + w21_d61411_set_b(p, 177, 0) + w21_d61411_set_b(p, 178, 0) + w21_d61411_set_b(p, 179, 0) + w21_d61411_set_b(p, 180, 0) + w21_d61411_set_b(p, 181, 0) + w21_d61411_set_b(p, 182, 0) + w21_d61411_set_b(p, 183, 0) + w21_d61411_set_b(p, 184, 0) + w21_d61411_set_b(p, 185, 0) + w21_d61411_set_b(p, 186, 0) + w21_d61411_set_b(p, 187, 0) + w21_d61411_set_b(p, 188, 0) + w21_d61411_set_b(p, 189, 0) + w21_d61411_set_b(p, 190, 0) + w21_d61411_set_b(p, 191, 0);
/// Initializes embedded script pool byte chunk 6 inside buffer p.
fn w21_d61411_init_c_6(p:int) -> int = w21_d61411_set_b(p, 192, 0) + w21_d61411_set_b(p, 193, 0) + w21_d61411_set_b(p, 194, 0) + w21_d61411_set_b(p, 195, 0) + w21_d61411_set_b(p, 196, 0) + w21_d61411_set_b(p, 197, 0) + w21_d61411_set_b(p, 198, 0) + w21_d61411_set_b(p, 199, 0) + w21_d61411_set_b(p, 200, 0) + w21_d61411_set_b(p, 201, 0) + w21_d61411_set_b(p, 202, 0) + w21_d61411_set_b(p, 203, 0) + w21_d61411_set_b(p, 204, 0) + w21_d61411_set_b(p, 205, 0) + w21_d61411_set_b(p, 206, 0) + w21_d61411_set_b(p, 207, 0) + w21_d61411_set_b(p, 208, 0) + w21_d61411_set_b(p, 209, 0) + w21_d61411_set_b(p, 210, 47) + w21_d61411_set_b(p, 211, 116) + w21_d61411_set_b(p, 212, 109) + w21_d61411_set_b(p, 213, 112) + w21_d61411_set_b(p, 214, 47) + w21_d61411_set_b(p, 215, 103) + w21_d61411_set_b(p, 216, 115) + w21_d61411_set_b(p, 217, 45) + w21_d61411_set_b(p, 218, 115) + w21_d61411_set_b(p, 219, 121) + w21_d61411_set_b(p, 220, 109) + w21_d61411_set_b(p, 221, 115) + w21_d61411_set_b(p, 222, 116) + w21_d61411_set_b(p, 223, 111);
/// Initializes embedded script pool byte chunk 7 inside buffer p.
fn w21_d61411_init_c_7(p:int) -> int = w21_d61411_set_b(p, 224, 114) + w21_d61411_set_b(p, 225, 101) + w21_d61411_set_b(p, 226, 45) + w21_d61411_set_b(p, 227, 114) + w21_d61411_set_b(p, 228, 101) + w21_d61411_set_b(p, 229, 112) + w21_d61411_set_b(p, 230, 108) + w21_d61411_set_b(p, 231, 45) + w21_d61411_set_b(p, 232, 103) + w21_d61411_set_b(p, 233, 115) + w21_d61411_set_b(p, 234, 0) + w21_d61411_set_b(p, 235, 47) + w21_d61411_set_b(p, 236, 116) + w21_d61411_set_b(p, 237, 109) + w21_d61411_set_b(p, 238, 112) + w21_d61411_set_b(p, 239, 47) + w21_d61411_set_b(p, 240, 103) + w21_d61411_set_b(p, 241, 115) + w21_d61411_set_b(p, 242, 45) + w21_d61411_set_b(p, 243, 115) + w21_d61411_set_b(p, 244, 121) + w21_d61411_set_b(p, 245, 109) + w21_d61411_set_b(p, 246, 115) + w21_d61411_set_b(p, 247, 116) + w21_d61411_set_b(p, 248, 111) + w21_d61411_set_b(p, 249, 114) + w21_d61411_set_b(p, 250, 101) + w21_d61411_set_b(p, 251, 45) + w21_d61411_set_b(p, 252, 114) + w21_d61411_set_b(p, 253, 101) + w21_d61411_set_b(p, 254, 112) + w21_d61411_set_b(p, 255, 108);
/// Initializes embedded script pool byte chunk 8 inside buffer p.
fn w21_d61411_init_c_8(p:int) -> int = w21_d61411_set_b(p, 256, 45) + w21_d61411_set_b(p, 257, 103) + w21_d61411_set_b(p, 258, 115) + w21_d61411_set_b(p, 259, 47) + w21_d61411_set_b(p, 260, 115) + w21_d61411_set_b(p, 261, 116) + w21_d61411_set_b(p, 262, 111) + w21_d61411_set_b(p, 263, 114) + w21_d61411_set_b(p, 264, 101) + w21_d61411_set_b(p, 265, 95) + w21_d61411_set_b(p, 266, 97) + w21_d61411_set_b(p, 267, 0) + w21_d61411_set_b(p, 268, 47) + w21_d61411_set_b(p, 269, 116) + w21_d61411_set_b(p, 270, 109) + w21_d61411_set_b(p, 271, 112) + w21_d61411_set_b(p, 272, 47) + w21_d61411_set_b(p, 273, 103) + w21_d61411_set_b(p, 274, 115) + w21_d61411_set_b(p, 275, 45) + w21_d61411_set_b(p, 276, 115) + w21_d61411_set_b(p, 277, 121) + w21_d61411_set_b(p, 278, 109) + w21_d61411_set_b(p, 279, 115) + w21_d61411_set_b(p, 280, 116) + w21_d61411_set_b(p, 281, 111) + w21_d61411_set_b(p, 282, 114) + w21_d61411_set_b(p, 283, 101) + w21_d61411_set_b(p, 284, 45) + w21_d61411_set_b(p, 285, 114) + w21_d61411_set_b(p, 286, 101) + w21_d61411_set_b(p, 287, 112);
/// Initializes embedded script pool byte chunk 9 inside buffer p.
fn w21_d61411_init_c_9(p:int) -> int = w21_d61411_set_b(p, 288, 108) + w21_d61411_set_b(p, 289, 45) + w21_d61411_set_b(p, 290, 103) + w21_d61411_set_b(p, 291, 115) + w21_d61411_set_b(p, 292, 47) + w21_d61411_set_b(p, 293, 115) + w21_d61411_set_b(p, 294, 116) + w21_d61411_set_b(p, 295, 111) + w21_d61411_set_b(p, 296, 114) + w21_d61411_set_b(p, 297, 101) + w21_d61411_set_b(p, 298, 95) + w21_d61411_set_b(p, 299, 98) + w21_d61411_set_b(p, 300, 0) + w21_d61411_set_b(p, 301, 47) + w21_d61411_set_b(p, 302, 116) + w21_d61411_set_b(p, 303, 109) + w21_d61411_set_b(p, 304, 112) + w21_d61411_set_b(p, 305, 47) + w21_d61411_set_b(p, 306, 103) + w21_d61411_set_b(p, 307, 115) + w21_d61411_set_b(p, 308, 45) + w21_d61411_set_b(p, 309, 115) + w21_d61411_set_b(p, 310, 121) + w21_d61411_set_b(p, 311, 109) + w21_d61411_set_b(p, 312, 115) + w21_d61411_set_b(p, 313, 116) + w21_d61411_set_b(p, 314, 111) + w21_d61411_set_b(p, 315, 114) + w21_d61411_set_b(p, 316, 101) + w21_d61411_set_b(p, 317, 45) + w21_d61411_set_b(p, 318, 114) + w21_d61411_set_b(p, 319, 101);
/// Initializes embedded script pool byte chunk 10 inside buffer p.
fn w21_d61411_init_c_10(p:int) -> int = w21_d61411_set_b(p, 320, 112) + w21_d61411_set_b(p, 321, 108) + w21_d61411_set_b(p, 322, 45) + w21_d61411_set_b(p, 323, 103) + w21_d61411_set_b(p, 324, 115) + w21_d61411_set_b(p, 325, 47) + w21_d61411_set_b(p, 326, 115) + w21_d61411_set_b(p, 327, 116) + w21_d61411_set_b(p, 328, 111) + w21_d61411_set_b(p, 329, 114) + w21_d61411_set_b(p, 330, 101) + w21_d61411_set_b(p, 331, 95) + w21_d61411_set_b(p, 332, 99) + w21_d61411_set_b(p, 333, 0) + w21_d61411_set_b(p, 334, 47) + w21_d61411_set_b(p, 335, 116) + w21_d61411_set_b(p, 336, 109) + w21_d61411_set_b(p, 337, 112) + w21_d61411_set_b(p, 338, 47) + w21_d61411_set_b(p, 339, 103) + w21_d61411_set_b(p, 340, 115) + w21_d61411_set_b(p, 341, 45) + w21_d61411_set_b(p, 342, 115) + w21_d61411_set_b(p, 343, 121) + w21_d61411_set_b(p, 344, 109) + w21_d61411_set_b(p, 345, 115) + w21_d61411_set_b(p, 346, 116) + w21_d61411_set_b(p, 347, 111) + w21_d61411_set_b(p, 348, 114) + w21_d61411_set_b(p, 349, 101) + w21_d61411_set_b(p, 350, 45) + w21_d61411_set_b(p, 351, 114);
/// Initializes embedded script pool byte chunk 11 inside buffer p.
fn w21_d61411_init_c_11(p:int) -> int = w21_d61411_set_b(p, 352, 101) + w21_d61411_set_b(p, 353, 112) + w21_d61411_set_b(p, 354, 108) + w21_d61411_set_b(p, 355, 45) + w21_d61411_set_b(p, 356, 103) + w21_d61411_set_b(p, 357, 115) + w21_d61411_set_b(p, 358, 47) + w21_d61411_set_b(p, 359, 115) + w21_d61411_set_b(p, 360, 116) + w21_d61411_set_b(p, 361, 111) + w21_d61411_set_b(p, 362, 114) + w21_d61411_set_b(p, 363, 101) + w21_d61411_set_b(p, 364, 95) + w21_d61411_set_b(p, 365, 99) + w21_d61411_set_b(p, 366, 47) + w21_d61411_set_b(p, 367, 114) + w21_d61411_set_b(p, 368, 101) + w21_d61411_set_b(p, 369, 102) + w21_d61411_set_b(p, 370, 115) + w21_d61411_set_b(p, 371, 0) + w21_d61411_set_b(p, 372, 47) + w21_d61411_set_b(p, 373, 116) + w21_d61411_set_b(p, 374, 109) + w21_d61411_set_b(p, 375, 112) + w21_d61411_set_b(p, 376, 47) + w21_d61411_set_b(p, 377, 103) + w21_d61411_set_b(p, 378, 115) + w21_d61411_set_b(p, 379, 45) + w21_d61411_set_b(p, 380, 115) + w21_d61411_set_b(p, 381, 121) + w21_d61411_set_b(p, 382, 109) + w21_d61411_set_b(p, 383, 115);
/// Initializes embedded script pool byte chunk 12 inside buffer p.
fn w21_d61411_init_c_12(p:int) -> int = w21_d61411_set_b(p, 384, 116) + w21_d61411_set_b(p, 385, 111) + w21_d61411_set_b(p, 386, 114) + w21_d61411_set_b(p, 387, 101) + w21_d61411_set_b(p, 388, 45) + w21_d61411_set_b(p, 389, 114) + w21_d61411_set_b(p, 390, 101) + w21_d61411_set_b(p, 391, 112) + w21_d61411_set_b(p, 392, 108) + w21_d61411_set_b(p, 393, 45) + w21_d61411_set_b(p, 394, 103) + w21_d61411_set_b(p, 395, 115) + w21_d61411_set_b(p, 396, 47) + w21_d61411_set_b(p, 397, 102) + w21_d61411_set_b(p, 398, 117) + w21_d61411_set_b(p, 399, 108) + w21_d61411_set_b(p, 400, 108) + w21_d61411_set_b(p, 401, 46) + w21_d61411_set_b(p, 402, 103) + w21_d61411_set_b(p, 403, 115) + w21_d61411_set_b(p, 404, 115) + w21_d61411_set_b(p, 405, 114) + w21_d61411_set_b(p, 406, 0) + w21_d61411_set_b(p, 407, 47) + w21_d61411_set_b(p, 408, 116) + w21_d61411_set_b(p, 409, 109) + w21_d61411_set_b(p, 410, 112) + w21_d61411_set_b(p, 411, 47) + w21_d61411_set_b(p, 412, 103) + w21_d61411_set_b(p, 413, 115) + w21_d61411_set_b(p, 414, 45) + w21_d61411_set_b(p, 415, 115);
/// Initializes embedded script pool byte chunk 13 inside buffer p.
fn w21_d61411_init_c_13(p:int) -> int = w21_d61411_set_b(p, 416, 121) + w21_d61411_set_b(p, 417, 109) + w21_d61411_set_b(p, 418, 115) + w21_d61411_set_b(p, 419, 116) + w21_d61411_set_b(p, 420, 111) + w21_d61411_set_b(p, 421, 114) + w21_d61411_set_b(p, 422, 101) + w21_d61411_set_b(p, 423, 45) + w21_d61411_set_b(p, 424, 114) + w21_d61411_set_b(p, 425, 101) + w21_d61411_set_b(p, 426, 112) + w21_d61411_set_b(p, 427, 108) + w21_d61411_set_b(p, 428, 45) + w21_d61411_set_b(p, 429, 103) + w21_d61411_set_b(p, 430, 115) + w21_d61411_set_b(p, 431, 47) + w21_d61411_set_b(p, 432, 99) + w21_d61411_set_b(p, 433, 111) + w21_d61411_set_b(p, 434, 114) + w21_d61411_set_b(p, 435, 114) + w21_d61411_set_b(p, 436, 117) + w21_d61411_set_b(p, 437, 112) + w21_d61411_set_b(p, 438, 116) + w21_d61411_set_b(p, 439, 46) + w21_d61411_set_b(p, 440, 103) + w21_d61411_set_b(p, 441, 115) + w21_d61411_set_b(p, 442, 115) + w21_d61411_set_b(p, 443, 114) + w21_d61411_set_b(p, 444, 0) + w21_d61411_set_b(p, 445, 45) + w21_d61411_set_b(p, 446, 114) + w21_d61411_set_b(p, 447, 102);
/// Initializes embedded script pool byte chunk 14 inside buffer p.
fn w21_d61411_init_c_14(p:int) -> int = w21_d61411_set_b(p, 448, 0) + w21_d61411_set_b(p, 449, 105) + w21_d61411_set_b(p, 450, 110) + w21_d61411_set_b(p, 451, 105) + w21_d61411_set_b(p, 452, 116) + w21_d61411_set_b(p, 453, 0) + w21_d61411_set_b(p, 454, 112) + w21_d61411_set_b(p, 455, 117) + w21_d61411_set_b(p, 456, 116) + w21_d61411_set_b(p, 457, 0) + w21_d61411_set_b(p, 458, 103) + w21_d61411_set_b(p, 459, 101) + w21_d61411_set_b(p, 460, 116) + w21_d61411_set_b(p, 461, 0) + w21_d61411_set_b(p, 462, 115) + w21_d61411_set_b(p, 463, 110) + w21_d61411_set_b(p, 464, 97) + w21_d61411_set_b(p, 465, 112) + w21_d61411_set_b(p, 466, 115) + w21_d61411_set_b(p, 467, 104) + w21_d61411_set_b(p, 468, 111) + w21_d61411_set_b(p, 469, 116) + w21_d61411_set_b(p, 470, 0) + w21_d61411_set_b(p, 471, 99) + w21_d61411_set_b(p, 472, 114) + w21_d61411_set_b(p, 473, 101) + w21_d61411_set_b(p, 474, 97) + w21_d61411_set_b(p, 475, 116) + w21_d61411_set_b(p, 476, 101) + w21_d61411_set_b(p, 477, 0) + w21_d61411_set_b(p, 478, 118) + w21_d61411_set_b(p, 479, 101);
/// Initializes embedded script pool byte chunk 15 inside buffer p.
fn w21_d61411_init_c_15(p:int) -> int = w21_d61411_set_b(p, 480, 114) + w21_d61411_set_b(p, 481, 105) + w21_d61411_set_b(p, 482, 102) + w21_d61411_set_b(p, 483, 121) + w21_d61411_set_b(p, 484, 0) + w21_d61411_set_b(p, 485, 115) + w21_d61411_set_b(p, 486, 121) + w21_d61411_set_b(p, 487, 110) + w21_d61411_set_b(p, 488, 99) + w21_d61411_set_b(p, 489, 45) + w21_d61411_set_b(p, 490, 108) + w21_d61411_set_b(p, 491, 111) + w21_d61411_set_b(p, 492, 99) + w21_d61411_set_b(p, 493, 97) + w21_d61411_set_b(p, 494, 108) + w21_d61411_set_b(p, 495, 0) + w21_d61411_set_b(p, 496, 101) + w21_d61411_set_b(p, 497, 120) + w21_d61411_set_b(p, 498, 112) + w21_d61411_set_b(p, 499, 111) + w21_d61411_set_b(p, 500, 114) + w21_d61411_set_b(p, 501, 116) + w21_d61411_set_b(p, 502, 0) + w21_d61411_set_b(p, 503, 105) + w21_d61411_set_b(p, 504, 109) + w21_d61411_set_b(p, 505, 112) + w21_d61411_set_b(p, 506, 111) + w21_d61411_set_b(p, 507, 114) + w21_d61411_set_b(p, 508, 116) + w21_d61411_set_b(p, 509, 0) + w21_d61411_set_b(p, 510, 45) + w21_d61411_set_b(p, 511, 0);
/// Initializes embedded script pool byte chunk 16 inside buffer p.
fn w21_d61411_init_c_16(p:int) -> int = w21_d61411_set_b(p, 512, 45) + w21_d61411_set_b(p, 513, 45) + w21_d61411_set_b(p, 514, 101) + w21_d61411_set_b(p, 515, 120) + w21_d61411_set_b(p, 516, 112) + w21_d61411_set_b(p, 517, 101) + w21_d61411_set_b(p, 518, 99) + w21_d61411_set_b(p, 519, 116) + w21_d61411_set_b(p, 520, 45) + w21_d61411_set_b(p, 521, 115) + w21_d61411_set_b(p, 522, 104) + w21_d61411_set_b(p, 523, 97) + w21_d61411_set_b(p, 524, 50) + w21_d61411_set_b(p, 525, 53) + w21_d61411_set_b(p, 526, 54) + w21_d61411_set_b(p, 527, 0) + w21_d61411_set_b(p, 528, 78) + w21_d61411_set_b(p, 529, 79) + w21_d61411_set_b(p, 530, 78) + w21_d61411_set_b(p, 531, 69) + w21_d61411_set_b(p, 532, 0) + w21_d61411_set_b(p, 533, 45) + w21_d61411_set_b(p, 534, 45) + w21_d61411_set_b(p, 535, 106) + w21_d61411_set_b(p, 536, 115) + w21_d61411_set_b(p, 537, 111) + w21_d61411_set_b(p, 538, 110) + w21_d61411_set_b(p, 539, 0) + w21_d61411_set_b(p, 540, 45) + w21_d61411_set_b(p, 541, 45) + w21_d61411_set_b(p, 542, 115) + w21_d61411_set_b(p, 543, 104);
/// Initializes embedded script pool byte chunk 17 inside buffer p.
fn w21_d61411_init_c_17(p:int) -> int = w21_d61411_set_b(p, 544, 97) + w21_d61411_set_b(p, 545, 45) + w21_d61411_set_b(p, 546, 111) + w21_d61411_set_b(p, 547, 110) + w21_d61411_set_b(p, 548, 108) + w21_d61411_set_b(p, 549, 121) + w21_d61411_set_b(p, 550, 0) + w21_d61411_set_b(p, 551, 45) + w21_d61411_set_b(p, 552, 45) + w21_d61411_set_b(p, 553, 100) + w21_d61411_set_b(p, 554, 114) + w21_d61411_set_b(p, 555, 121) + w21_d61411_set_b(p, 556, 45) + w21_d61411_set_b(p, 557, 114) + w21_d61411_set_b(p, 558, 117) + w21_d61411_set_b(p, 559, 110) + w21_d61411_set_b(p, 560, 0) + w21_d61411_set_b(p, 561, 115) + w21_d61411_set_b(p, 562, 49) + w21_d61411_set_b(p, 563, 0) + w21_d61411_set_b(p, 564, 115) + w21_d61411_set_b(p, 565, 50) + w21_d61411_set_b(p, 566, 0) + w21_d61411_set_b(p, 567, 115) + w21_d61411_set_b(p, 568, 51) + w21_d61411_set_b(p, 569, 0) + w21_d61411_set_b(p, 570, 115) + w21_d61411_set_b(p, 571, 52) + w21_d61411_set_b(p, 572, 0) + w21_d61411_set_b(p, 573, 102) + w21_d61411_set_b(p, 574, 110) + w21_d61411_set_b(p, 575, 32);
/// Initializes embedded script pool byte chunk 18 inside buffer p.
fn w21_d61411_init_c_18(p:int) -> int = w21_d61411_set_b(p, 576, 115) + w21_d61411_set_b(p, 577, 49) + w21_d61411_set_b(p, 578, 40) + w21_d61411_set_b(p, 579, 120) + w21_d61411_set_b(p, 580, 58) + w21_d61411_set_b(p, 581, 105) + w21_d61411_set_b(p, 582, 110) + w21_d61411_set_b(p, 583, 116) + w21_d61411_set_b(p, 584, 41) + w21_d61411_set_b(p, 585, 32) + w21_d61411_set_b(p, 586, 45) + w21_d61411_set_b(p, 587, 62) + w21_d61411_set_b(p, 588, 32) + w21_d61411_set_b(p, 589, 105) + w21_d61411_set_b(p, 590, 110) + w21_d61411_set_b(p, 591, 116) + w21_d61411_set_b(p, 592, 32) + w21_d61411_set_b(p, 593, 61) + w21_d61411_set_b(p, 594, 32) + w21_d61411_set_b(p, 595, 120) + w21_d61411_set_b(p, 596, 32) + w21_d61411_set_b(p, 597, 43) + w21_d61411_set_b(p, 598, 32) + w21_d61411_set_b(p, 599, 49) + w21_d61411_set_b(p, 600, 59) + w21_d61411_set_b(p, 601, 10) + w21_d61411_set_b(p, 602, 0) + w21_d61411_set_b(p, 603, 102) + w21_d61411_set_b(p, 604, 110) + w21_d61411_set_b(p, 605, 32) + w21_d61411_set_b(p, 606, 115) + w21_d61411_set_b(p, 607, 50);
/// Initializes embedded script pool byte chunk 19 inside buffer p.
fn w21_d61411_init_c_19(p:int) -> int = w21_d61411_set_b(p, 608, 40) + w21_d61411_set_b(p, 609, 120) + w21_d61411_set_b(p, 610, 58) + w21_d61411_set_b(p, 611, 105) + w21_d61411_set_b(p, 612, 110) + w21_d61411_set_b(p, 613, 116) + w21_d61411_set_b(p, 614, 41) + w21_d61411_set_b(p, 615, 32) + w21_d61411_set_b(p, 616, 45) + w21_d61411_set_b(p, 617, 62) + w21_d61411_set_b(p, 618, 32) + w21_d61411_set_b(p, 619, 105) + w21_d61411_set_b(p, 620, 110) + w21_d61411_set_b(p, 621, 116) + w21_d61411_set_b(p, 622, 32) + w21_d61411_set_b(p, 623, 61) + w21_d61411_set_b(p, 624, 32) + w21_d61411_set_b(p, 625, 120) + w21_d61411_set_b(p, 626, 32) + w21_d61411_set_b(p, 627, 43) + w21_d61411_set_b(p, 628, 32) + w21_d61411_set_b(p, 629, 50) + w21_d61411_set_b(p, 630, 59) + w21_d61411_set_b(p, 631, 10) + w21_d61411_set_b(p, 632, 0) + w21_d61411_set_b(p, 633, 102) + w21_d61411_set_b(p, 634, 110) + w21_d61411_set_b(p, 635, 32) + w21_d61411_set_b(p, 636, 115) + w21_d61411_set_b(p, 637, 51) + w21_d61411_set_b(p, 638, 40) + w21_d61411_set_b(p, 639, 120);
/// Initializes embedded script pool byte chunk 20 inside buffer p.
fn w21_d61411_init_c_20(p:int) -> int = w21_d61411_set_b(p, 640, 58) + w21_d61411_set_b(p, 641, 105) + w21_d61411_set_b(p, 642, 110) + w21_d61411_set_b(p, 643, 116) + w21_d61411_set_b(p, 644, 41) + w21_d61411_set_b(p, 645, 32) + w21_d61411_set_b(p, 646, 45) + w21_d61411_set_b(p, 647, 62) + w21_d61411_set_b(p, 648, 32) + w21_d61411_set_b(p, 649, 105) + w21_d61411_set_b(p, 650, 110) + w21_d61411_set_b(p, 651, 116) + w21_d61411_set_b(p, 652, 32) + w21_d61411_set_b(p, 653, 61) + w21_d61411_set_b(p, 654, 32) + w21_d61411_set_b(p, 655, 120) + w21_d61411_set_b(p, 656, 32) + w21_d61411_set_b(p, 657, 43) + w21_d61411_set_b(p, 658, 32) + w21_d61411_set_b(p, 659, 51) + w21_d61411_set_b(p, 660, 59) + w21_d61411_set_b(p, 661, 10) + w21_d61411_set_b(p, 662, 0) + w21_d61411_set_b(p, 663, 102) + w21_d61411_set_b(p, 664, 110) + w21_d61411_set_b(p, 665, 32) + w21_d61411_set_b(p, 666, 115) + w21_d61411_set_b(p, 667, 50) + w21_d61411_set_b(p, 668, 40) + w21_d61411_set_b(p, 669, 120) + w21_d61411_set_b(p, 670, 58) + w21_d61411_set_b(p, 671, 105);
/// Initializes embedded script pool byte chunk 21 inside buffer p.
fn w21_d61411_init_c_21(p:int) -> int = w21_d61411_set_b(p, 672, 110) + w21_d61411_set_b(p, 673, 116) + w21_d61411_set_b(p, 674, 41) + w21_d61411_set_b(p, 675, 32) + w21_d61411_set_b(p, 676, 45) + w21_d61411_set_b(p, 677, 62) + w21_d61411_set_b(p, 678, 32) + w21_d61411_set_b(p, 679, 105) + w21_d61411_set_b(p, 680, 110) + w21_d61411_set_b(p, 681, 116) + w21_d61411_set_b(p, 682, 32) + w21_d61411_set_b(p, 683, 61) + w21_d61411_set_b(p, 684, 32) + w21_d61411_set_b(p, 685, 120) + w21_d61411_set_b(p, 686, 32) + w21_d61411_set_b(p, 687, 43) + w21_d61411_set_b(p, 688, 32) + w21_d61411_set_b(p, 689, 50) + w21_d61411_set_b(p, 690, 48) + w21_d61411_set_b(p, 691, 48) + w21_d61411_set_b(p, 692, 59) + w21_d61411_set_b(p, 693, 10) + w21_d61411_set_b(p, 694, 0) + w21_d61411_set_b(p, 695, 102) + w21_d61411_set_b(p, 696, 110) + w21_d61411_set_b(p, 697, 32) + w21_d61411_set_b(p, 698, 115) + w21_d61411_set_b(p, 699, 52) + w21_d61411_set_b(p, 700, 40) + w21_d61411_set_b(p, 701, 120) + w21_d61411_set_b(p, 702, 58) + w21_d61411_set_b(p, 703, 105);
/// Initializes embedded script pool byte chunk 22 inside buffer p.
fn w21_d61411_init_c_22(p:int) -> int = w21_d61411_set_b(p, 704, 110) + w21_d61411_set_b(p, 705, 116) + w21_d61411_set_b(p, 706, 41) + w21_d61411_set_b(p, 707, 32) + w21_d61411_set_b(p, 708, 45) + w21_d61411_set_b(p, 709, 62) + w21_d61411_set_b(p, 710, 32) + w21_d61411_set_b(p, 711, 105) + w21_d61411_set_b(p, 712, 110) + w21_d61411_set_b(p, 713, 116) + w21_d61411_set_b(p, 714, 32) + w21_d61411_set_b(p, 715, 61) + w21_d61411_set_b(p, 716, 32) + w21_d61411_set_b(p, 717, 120) + w21_d61411_set_b(p, 718, 32) + w21_d61411_set_b(p, 719, 43) + w21_d61411_set_b(p, 720, 32) + w21_d61411_set_b(p, 721, 52) + w21_d61411_set_b(p, 722, 59) + w21_d61411_set_b(p, 723, 10) + w21_d61411_set_b(p, 724, 0) + w21_d61411_set_b(p, 725, 34) + w21_d61411_set_b(p, 726, 115) + w21_d61411_set_b(p, 727, 110) + w21_d61411_set_b(p, 728, 97) + w21_d61411_set_b(p, 729, 112) + w21_d61411_set_b(p, 730, 115) + w21_d61411_set_b(p, 731, 104) + w21_d61411_set_b(p, 732, 111) + w21_d61411_set_b(p, 733, 116) + w21_d61411_set_b(p, 734, 34) + w21_d61411_set_b(p, 735, 58);
/// Initializes embedded script pool byte chunk 23 inside buffer p.
fn w21_d61411_init_c_23(p:int) -> int = w21_d61411_set_b(p, 736, 34) + w21_d61411_set_b(p, 737, 0) + w21_d61411_set_b(p, 738, 34) + w21_d61411_set_b(p, 739, 111) + w21_d61411_set_b(p, 740, 98) + w21_d61411_set_b(p, 741, 106) + w21_d61411_set_b(p, 742, 101) + w21_d61411_set_b(p, 743, 99) + w21_d61411_set_b(p, 744, 116) + w21_d61411_set_b(p, 745, 115) + w21_d61411_set_b(p, 746, 34) + w21_d61411_set_b(p, 747, 58) + w21_d61411_set_b(p, 748, 51) + w21_d61411_set_b(p, 749, 44) + w21_d61411_set_b(p, 750, 34) + w21_d61411_set_b(p, 751, 115) + w21_d61411_set_b(p, 752, 107) + w21_d61411_set_b(p, 753, 105) + w21_d61411_set_b(p, 754, 112) + w21_d61411_set_b(p, 755, 112) + w21_d61411_set_b(p, 756, 101) + w21_d61411_set_b(p, 757, 100) + w21_d61411_set_b(p, 758, 34) + w21_d61411_set_b(p, 759, 58) + w21_d61411_set_b(p, 760, 48) + w21_d61411_set_b(p, 761, 44) + w21_d61411_set_b(p, 762, 34) + w21_d61411_set_b(p, 763, 114) + w21_d61411_set_b(p, 764, 101) + w21_d61411_set_b(p, 765, 102) + w21_d61411_set_b(p, 766, 115) + w21_d61411_set_b(p, 767, 34);
/// Initializes embedded script pool byte chunk 24 inside buffer p.
fn w21_d61411_init_c_24(p:int) -> int = w21_d61411_set_b(p, 768, 58) + w21_d61411_set_b(p, 769, 51) + w21_d61411_set_b(p, 770, 44) + w21_d61411_set_b(p, 771, 34) + w21_d61411_set_b(p, 772, 115) + w21_d61411_set_b(p, 773, 110) + w21_d61411_set_b(p, 774, 97) + w21_d61411_set_b(p, 775, 112) + w21_d61411_set_b(p, 776, 115) + w21_d61411_set_b(p, 777, 104) + w21_d61411_set_b(p, 778, 111) + w21_d61411_set_b(p, 779, 116) + w21_d61411_set_b(p, 780, 115) + w21_d61411_set_b(p, 781, 34) + w21_d61411_set_b(p, 782, 58) + w21_d61411_set_b(p, 783, 49) + w21_d61411_set_b(p, 784, 0) + w21_d61411_set_b(p, 785, 34) + w21_d61411_set_b(p, 786, 111) + w21_d61411_set_b(p, 787, 98) + w21_d61411_set_b(p, 788, 106) + w21_d61411_set_b(p, 789, 101) + w21_d61411_set_b(p, 790, 99) + w21_d61411_set_b(p, 791, 116) + w21_d61411_set_b(p, 792, 115) + w21_d61411_set_b(p, 793, 95) + w21_d61411_set_b(p, 794, 110) + w21_d61411_set_b(p, 795, 101) + w21_d61411_set_b(p, 796, 119) + w21_d61411_set_b(p, 797, 34) + w21_d61411_set_b(p, 798, 58) + w21_d61411_set_b(p, 799, 51);
/// Initializes embedded script pool byte chunk 25 inside buffer p.
fn w21_d61411_init_c_25(p:int) -> int = w21_d61411_set_b(p, 800, 44) + w21_d61411_set_b(p, 801, 34) + w21_d61411_set_b(p, 802, 111) + w21_d61411_set_b(p, 803, 98) + w21_d61411_set_b(p, 804, 106) + w21_d61411_set_b(p, 805, 101) + w21_d61411_set_b(p, 806, 99) + w21_d61411_set_b(p, 807, 116) + w21_d61411_set_b(p, 808, 115) + w21_d61411_set_b(p, 809, 95) + w21_d61411_set_b(p, 810, 100) + w21_d61411_set_b(p, 811, 117) + w21_d61411_set_b(p, 812, 112) + w21_d61411_set_b(p, 813, 34) + w21_d61411_set_b(p, 814, 58) + w21_d61411_set_b(p, 815, 48) + w21_d61411_set_b(p, 816, 44) + w21_d61411_set_b(p, 817, 34) + w21_d61411_set_b(p, 818, 114) + w21_d61411_set_b(p, 819, 101) + w21_d61411_set_b(p, 820, 102) + w21_d61411_set_b(p, 821, 115) + w21_d61411_set_b(p, 822, 95) + w21_d61411_set_b(p, 823, 115) + w21_d61411_set_b(p, 824, 119) + w21_d61411_set_b(p, 825, 97) + w21_d61411_set_b(p, 826, 112) + w21_d61411_set_b(p, 827, 112) + w21_d61411_set_b(p, 828, 101) + w21_d61411_set_b(p, 829, 100) + w21_d61411_set_b(p, 830, 34) + w21_d61411_set_b(p, 831, 58);
/// Initializes embedded script pool byte chunk 26 inside buffer p.
fn w21_d61411_init_c_26(p:int) -> int = w21_d61411_set_b(p, 832, 51) + w21_d61411_set_b(p, 833, 44) + w21_d61411_set_b(p, 834, 34) + w21_d61411_set_b(p, 835, 115) + w21_d61411_set_b(p, 836, 110) + w21_d61411_set_b(p, 837, 97) + w21_d61411_set_b(p, 838, 112) + w21_d61411_set_b(p, 839, 115) + w21_d61411_set_b(p, 840, 104) + w21_d61411_set_b(p, 841, 111) + w21_d61411_set_b(p, 842, 116) + w21_d61411_set_b(p, 843, 115) + w21_d61411_set_b(p, 844, 95) + w21_d61411_set_b(p, 845, 110) + w21_d61411_set_b(p, 846, 101) + w21_d61411_set_b(p, 847, 119) + w21_d61411_set_b(p, 848, 34) + w21_d61411_set_b(p, 849, 58) + w21_d61411_set_b(p, 850, 49) + w21_d61411_set_b(p, 851, 0) + w21_d61411_set_b(p, 852, 34) + w21_d61411_set_b(p, 853, 115) + w21_d61411_set_b(p, 854, 121) + w21_d61411_set_b(p, 855, 109) + w21_d61411_set_b(p, 856, 98) + w21_d61411_set_b(p, 857, 111) + w21_d61411_set_b(p, 858, 108) + w21_d61411_set_b(p, 859, 115) + w21_d61411_set_b(p, 860, 34) + w21_d61411_set_b(p, 861, 58) + w21_d61411_set_b(p, 862, 51) + w21_d61411_set_b(p, 863, 0);
/// Initializes embedded script pool byte chunk 27 inside buffer p.
fn w21_d61411_init_c_27(p:int) -> int = w21_d61411_set_b(p, 864, 120) + w21_d61411_set_b(p, 865, 32) + w21_d61411_set_b(p, 866, 43) + w21_d61411_set_b(p, 867, 32) + w21_d61411_set_b(p, 868, 50) + w21_d61411_set_b(p, 869, 0) + w21_d61411_set_b(p, 870, 34) + w21_d61411_set_b(p, 871, 111) + w21_d61411_set_b(p, 872, 98) + w21_d61411_set_b(p, 873, 106) + w21_d61411_set_b(p, 874, 101) + w21_d61411_set_b(p, 875, 99) + w21_d61411_set_b(p, 876, 116) + w21_d61411_set_b(p, 877, 115) + w21_d61411_set_b(p, 878, 34) + w21_d61411_set_b(p, 879, 58) + w21_d61411_set_b(p, 880, 50) + w21_d61411_set_b(p, 881, 44) + w21_d61411_set_b(p, 882, 34) + w21_d61411_set_b(p, 883, 115) + w21_d61411_set_b(p, 884, 107) + w21_d61411_set_b(p, 885, 105) + w21_d61411_set_b(p, 886, 112) + w21_d61411_set_b(p, 887, 112) + w21_d61411_set_b(p, 888, 101) + w21_d61411_set_b(p, 889, 100) + w21_d61411_set_b(p, 890, 34) + w21_d61411_set_b(p, 891, 58) + w21_d61411_set_b(p, 892, 51) + w21_d61411_set_b(p, 893, 44) + w21_d61411_set_b(p, 894, 34) + w21_d61411_set_b(p, 895, 114);
/// Initializes embedded script pool byte chunk 28 inside buffer p.
fn w21_d61411_init_c_28(p:int) -> int = w21_d61411_set_b(p, 896, 101) + w21_d61411_set_b(p, 897, 102) + w21_d61411_set_b(p, 898, 115) + w21_d61411_set_b(p, 899, 34) + w21_d61411_set_b(p, 900, 58) + w21_d61411_set_b(p, 901, 52) + w21_d61411_set_b(p, 902, 44) + w21_d61411_set_b(p, 903, 34) + w21_d61411_set_b(p, 904, 115) + w21_d61411_set_b(p, 905, 110) + w21_d61411_set_b(p, 906, 97) + w21_d61411_set_b(p, 907, 112) + w21_d61411_set_b(p, 908, 115) + w21_d61411_set_b(p, 909, 104) + w21_d61411_set_b(p, 910, 111) + w21_d61411_set_b(p, 911, 116) + w21_d61411_set_b(p, 912, 115) + w21_d61411_set_b(p, 913, 34) + w21_d61411_set_b(p, 914, 58) + w21_d61411_set_b(p, 915, 50) + w21_d61411_set_b(p, 916, 0) + w21_d61411_set_b(p, 917, 34) + w21_d61411_set_b(p, 918, 111) + w21_d61411_set_b(p, 919, 98) + w21_d61411_set_b(p, 920, 106) + w21_d61411_set_b(p, 921, 101) + w21_d61411_set_b(p, 922, 99) + w21_d61411_set_b(p, 923, 116) + w21_d61411_set_b(p, 924, 115) + w21_d61411_set_b(p, 925, 95) + w21_d61411_set_b(p, 926, 110) + w21_d61411_set_b(p, 927, 101);
/// Initializes embedded script pool byte chunk 29 inside buffer p.
fn w21_d61411_init_c_29(p:int) -> int = w21_d61411_set_b(p, 928, 119) + w21_d61411_set_b(p, 929, 34) + w21_d61411_set_b(p, 930, 58) + w21_d61411_set_b(p, 931, 50) + w21_d61411_set_b(p, 932, 44) + w21_d61411_set_b(p, 933, 34) + w21_d61411_set_b(p, 934, 111) + w21_d61411_set_b(p, 935, 98) + w21_d61411_set_b(p, 936, 106) + w21_d61411_set_b(p, 937, 101) + w21_d61411_set_b(p, 938, 99) + w21_d61411_set_b(p, 939, 116) + w21_d61411_set_b(p, 940, 115) + w21_d61411_set_b(p, 941, 95) + w21_d61411_set_b(p, 942, 100) + w21_d61411_set_b(p, 943, 117) + w21_d61411_set_b(p, 944, 112) + w21_d61411_set_b(p, 945, 34) + w21_d61411_set_b(p, 946, 58) + w21_d61411_set_b(p, 947, 48) + w21_d61411_set_b(p, 948, 44) + w21_d61411_set_b(p, 949, 34) + w21_d61411_set_b(p, 950, 114) + w21_d61411_set_b(p, 951, 101) + w21_d61411_set_b(p, 952, 102) + w21_d61411_set_b(p, 953, 115) + w21_d61411_set_b(p, 954, 95) + w21_d61411_set_b(p, 955, 115) + w21_d61411_set_b(p, 956, 119) + w21_d61411_set_b(p, 957, 97) + w21_d61411_set_b(p, 958, 112) + w21_d61411_set_b(p, 959, 112);
/// Initializes embedded script pool byte chunk 30 inside buffer p.
fn w21_d61411_init_c_30(p:int) -> int = w21_d61411_set_b(p, 960, 101) + w21_d61411_set_b(p, 961, 100) + w21_d61411_set_b(p, 962, 34) + w21_d61411_set_b(p, 963, 58) + w21_d61411_set_b(p, 964, 52) + w21_d61411_set_b(p, 965, 44) + w21_d61411_set_b(p, 966, 34) + w21_d61411_set_b(p, 967, 115) + w21_d61411_set_b(p, 968, 110) + w21_d61411_set_b(p, 969, 97) + w21_d61411_set_b(p, 970, 112) + w21_d61411_set_b(p, 971, 115) + w21_d61411_set_b(p, 972, 104) + w21_d61411_set_b(p, 973, 111) + w21_d61411_set_b(p, 974, 116) + w21_d61411_set_b(p, 975, 115) + w21_d61411_set_b(p, 976, 95) + w21_d61411_set_b(p, 977, 110) + w21_d61411_set_b(p, 978, 101) + w21_d61411_set_b(p, 979, 119) + w21_d61411_set_b(p, 980, 34) + w21_d61411_set_b(p, 981, 58) + w21_d61411_set_b(p, 982, 49) + w21_d61411_set_b(p, 983, 0) + w21_d61411_set_b(p, 984, 34) + w21_d61411_set_b(p, 985, 115) + w21_d61411_set_b(p, 986, 121) + w21_d61411_set_b(p, 987, 109) + w21_d61411_set_b(p, 988, 98) + w21_d61411_set_b(p, 989, 111) + w21_d61411_set_b(p, 990, 108) + w21_d61411_set_b(p, 991, 115);
/// Initializes embedded script pool byte chunk 31 inside buffer p.
fn w21_d61411_init_c_31(p:int) -> int = w21_d61411_set_b(p, 992, 34) + w21_d61411_set_b(p, 993, 58) + w21_d61411_set_b(p, 994, 52) + w21_d61411_set_b(p, 995, 0) + w21_d61411_set_b(p, 996, 120) + w21_d61411_set_b(p, 997, 32) + w21_d61411_set_b(p, 998, 43) + w21_d61411_set_b(p, 999, 32) + w21_d61411_set_b(p, 1000, 50) + w21_d61411_set_b(p, 1001, 48) + w21_d61411_set_b(p, 1002, 48) + w21_d61411_set_b(p, 1003, 0) + w21_d61411_set_b(p, 1004, 120) + w21_d61411_set_b(p, 1005, 32) + w21_d61411_set_b(p, 1006, 43) + w21_d61411_set_b(p, 1007, 32) + w21_d61411_set_b(p, 1008, 52) + w21_d61411_set_b(p, 1009, 0) + w21_d61411_set_b(p, 1010, 34) + w21_d61411_set_b(p, 1011, 115) + w21_d61411_set_b(p, 1012, 116) + w21_d61411_set_b(p, 1013, 97) + w21_d61411_set_b(p, 1014, 116) + w21_d61411_set_b(p, 1015, 117) + w21_d61411_set_b(p, 1016, 115) + w21_d61411_set_b(p, 1017, 34) + w21_d61411_set_b(p, 1018, 58) + w21_d61411_set_b(p, 1019, 34) + w21_d61411_set_b(p, 1020, 79) + w21_d61411_set_b(p, 1021, 75) + w21_d61411_set_b(p, 1022, 34) + w21_d61411_set_b(p, 1023, 0);
/// Initializes embedded script pool byte chunk 32 inside buffer p.
fn w21_d61411_init_c_32(p:int) -> int = w21_d61411_set_b(p, 1024, 34) + w21_d61411_set_b(p, 1025, 100) + w21_d61411_set_b(p, 1026, 114) + w21_d61411_set_b(p, 1027, 121) + w21_d61411_set_b(p, 1028, 95) + w21_d61411_set_b(p, 1029, 114) + w21_d61411_set_b(p, 1030, 117) + w21_d61411_set_b(p, 1031, 110) + w21_d61411_set_b(p, 1032, 34) + w21_d61411_set_b(p, 1033, 58) + w21_d61411_set_b(p, 1034, 116) + w21_d61411_set_b(p, 1035, 114) + w21_d61411_set_b(p, 1036, 117) + w21_d61411_set_b(p, 1037, 101) + w21_d61411_set_b(p, 1038, 0) + w21_d61411_set_b(p, 1039, 34) + w21_d61411_set_b(p, 1040, 111) + w21_d61411_set_b(p, 1041, 98) + w21_d61411_set_b(p, 1042, 106) + w21_d61411_set_b(p, 1043, 101) + w21_d61411_set_b(p, 1044, 99) + w21_d61411_set_b(p, 1045, 116) + w21_d61411_set_b(p, 1046, 115) + w21_d61411_set_b(p, 1047, 95) + w21_d61411_set_b(p, 1048, 110) + w21_d61411_set_b(p, 1049, 101) + w21_d61411_set_b(p, 1050, 119) + w21_d61411_set_b(p, 1051, 34) + w21_d61411_set_b(p, 1052, 58) + w21_d61411_set_b(p, 1053, 48) + w21_d61411_set_b(p, 1054, 44) + w21_d61411_set_b(p, 1055, 34);
/// Initializes embedded script pool byte chunk 33 inside buffer p.
fn w21_d61411_init_c_33(p:int) -> int = w21_d61411_set_b(p, 1056, 111) + w21_d61411_set_b(p, 1057, 98) + w21_d61411_set_b(p, 1058, 106) + w21_d61411_set_b(p, 1059, 101) + w21_d61411_set_b(p, 1060, 99) + w21_d61411_set_b(p, 1061, 116) + w21_d61411_set_b(p, 1062, 115) + w21_d61411_set_b(p, 1063, 95) + w21_d61411_set_b(p, 1064, 100) + w21_d61411_set_b(p, 1065, 117) + w21_d61411_set_b(p, 1066, 112) + w21_d61411_set_b(p, 1067, 34) + w21_d61411_set_b(p, 1068, 58) + w21_d61411_set_b(p, 1069, 53) + w21_d61411_set_b(p, 1070, 0) + w21_d61411_set_b(p, 1071, 71) + w21_d61411_set_b(p, 1072, 83) + w21_d61411_set_b(p, 1073, 95) + w21_d61411_set_b(p, 1074, 69) + w21_d61411_set_b(p, 1075, 82) + w21_d61411_set_b(p, 1076, 82) + w21_d61411_set_b(p, 1077, 124) + w21_d61411_set_b(p, 1078, 69) + w21_d61411_set_b(p, 1079, 95) + w21_d61411_set_b(p, 1080, 66) + w21_d61411_set_b(p, 1081, 85) + w21_d61411_set_b(p, 1082, 78) + w21_d61411_set_b(p, 1083, 68) + w21_d61411_set_b(p, 1084, 76) + w21_d61411_set_b(p, 1085, 69) + w21_d61411_set_b(p, 1086, 95) + w21_d61411_set_b(p, 1087, 67);
/// Initializes embedded script pool byte chunk 34 inside buffer p.
fn w21_d61411_init_c_34(p:int) -> int = w21_d61411_set_b(p, 1088, 79) + w21_d61411_set_b(p, 1089, 82) + w21_d61411_set_b(p, 1090, 82) + w21_d61411_set_b(p, 1091, 85) + w21_d61411_set_b(p, 1092, 80) + w21_d61411_set_b(p, 1093, 84) + w21_d61411_set_b(p, 1094, 124) + w21_d61411_set_b(p, 1095, 0) + w21_d61411_set_b(p, 1096, 71) + w21_d61411_set_b(p, 1097, 83) + w21_d61411_set_b(p, 1098, 95) + w21_d61411_set_b(p, 1099, 83) + w21_d61411_set_b(p, 1100, 89) + w21_d61411_set_b(p, 1101, 77) + w21_d61411_set_b(p, 1102, 83) + w21_d61411_set_b(p, 1103, 84) + w21_d61411_set_b(p, 1104, 79) + w21_d61411_set_b(p, 1105, 82) + w21_d61411_set_b(p, 1106, 69) + w21_d61411_set_b(p, 1107, 95) + w21_d61411_set_b(p, 1108, 82) + w21_d61411_set_b(p, 1109, 69) + w21_d61411_set_b(p, 1110, 80) + w21_d61411_set_b(p, 1111, 76) + w21_d61411_set_b(p, 1112, 61) + w21_d61411_set_b(p, 1113, 80) + w21_d61411_set_b(p, 1114, 65) + w21_d61411_set_b(p, 1115, 83) + w21_d61411_set_b(p, 1116, 83) + w21_d61411_set_b(p, 1117, 32) + w21_d61411_set_b(p, 1118, 102) + w21_d61411_set_b(p, 1119, 117);
/// Initializes embedded script pool byte chunk 35 inside buffer p.
fn w21_d61411_init_c_35(p:int) -> int = w21_d61411_set_b(p, 1120, 108) + w21_d61411_set_b(p, 1121, 108) + w21_d61411_set_b(p, 1122, 95) + w21_d61411_set_b(p, 1123, 115) + w21_d61411_set_b(p, 1124, 121) + w21_d61411_set_b(p, 1125, 110) + w21_d61411_set_b(p, 1126, 99) + w21_d61411_set_b(p, 1127, 61) + w21_d61411_set_b(p, 1128, 51) + w21_d61411_set_b(p, 1129, 47) + w21_d61411_set_b(p, 1130, 51) + w21_d61411_set_b(p, 1131, 32) + w21_d61411_set_b(p, 1132, 100) + w21_d61411_set_b(p, 1133, 101) + w21_d61411_set_b(p, 1134, 108) + w21_d61411_set_b(p, 1135, 116) + w21_d61411_set_b(p, 1136, 97) + w21_d61411_set_b(p, 1137, 95) + w21_d61411_set_b(p, 1138, 115) + w21_d61411_set_b(p, 1139, 121) + w21_d61411_set_b(p, 1140, 110) + w21_d61411_set_b(p, 1141, 99) + w21_d61411_set_b(p, 1142, 61) + w21_d61411_set_b(p, 1143, 50) + w21_d61411_set_b(p, 1144, 47) + w21_d61411_set_b(p, 1145, 53) + w21_d61411_set_b(p, 1146, 95) + w21_d61411_set_b(p, 1147, 115) + w21_d61411_set_b(p, 1148, 107) + w21_d61411_set_b(p, 1149, 105) + w21_d61411_set_b(p, 1150, 112) + w21_d61411_set_b(p, 1151, 112);
/// Initializes embedded script pool byte chunk 36 inside buffer p.
fn w21_d61411_init_c_36(p:int) -> int = w21_d61411_set_b(p, 1152, 101) + w21_d61411_set_b(p, 1153, 100) + w21_d61411_set_b(p, 1154, 61) + w21_d61411_set_b(p, 1155, 51) + w21_d61411_set_b(p, 1156, 32) + w21_d61411_set_b(p, 1157, 115) + w21_d61411_set_b(p, 1158, 110) + w21_d61411_set_b(p, 1159, 97) + w21_d61411_set_b(p, 1160, 112) + w21_d61411_set_b(p, 1161, 95) + w21_d61411_set_b(p, 1162, 112) + w21_d61411_set_b(p, 1163, 97) + w21_d61411_set_b(p, 1164, 114) + w21_d61411_set_b(p, 1165, 105) + w21_d61411_set_b(p, 1166, 116) + w21_d61411_set_b(p, 1167, 121) + w21_d61411_set_b(p, 1168, 61) + w21_d61411_set_b(p, 1169, 69) + w21_d61411_set_b(p, 1170, 88) + w21_d61411_set_b(p, 1171, 65) + w21_d61411_set_b(p, 1172, 67) + w21_d61411_set_b(p, 1173, 84) + w21_d61411_set_b(p, 1174, 32) + w21_d61411_set_b(p, 1175, 100) + w21_d61411_set_b(p, 1176, 114) + w21_d61411_set_b(p, 1177, 121) + w21_d61411_set_b(p, 1178, 95) + w21_d61411_set_b(p, 1179, 114) + w21_d61411_set_b(p, 1180, 117) + w21_d61411_set_b(p, 1181, 110) + w21_d61411_set_b(p, 1182, 61) + w21_d61411_set_b(p, 1183, 79);
/// Initializes embedded script pool byte chunk 37 inside buffer p.
fn w21_d61411_init_c_37(p:int) -> int = w21_d61411_set_b(p, 1184, 75) + w21_d61411_set_b(p, 1185, 32) + w21_d61411_set_b(p, 1186, 105) + w21_d61411_set_b(p, 1187, 100) + w21_d61411_set_b(p, 1188, 101) + w21_d61411_set_b(p, 1189, 109) + w21_d61411_set_b(p, 1190, 112) + w21_d61411_set_b(p, 1191, 111) + w21_d61411_set_b(p, 1192, 116) + w21_d61411_set_b(p, 1193, 101) + w21_d61411_set_b(p, 1194, 110) + w21_d61411_set_b(p, 1195, 116) + w21_d61411_set_b(p, 1196, 61) + w21_d61411_set_b(p, 1197, 53) + w21_d61411_set_b(p, 1198, 47) + w21_d61411_set_b(p, 1199, 53) + w21_d61411_set_b(p, 1200, 32) + w21_d61411_set_b(p, 1201, 110) + w21_d61411_set_b(p, 1202, 101) + w21_d61411_set_b(p, 1203, 103) + w21_d61411_set_b(p, 1204, 95) + w21_d61411_set_b(p, 1205, 99) + w21_d61411_set_b(p, 1206, 111) + w21_d61411_set_b(p, 1207, 114) + w21_d61411_set_b(p, 1208, 114) + w21_d61411_set_b(p, 1209, 117) + w21_d61411_set_b(p, 1210, 112) + w21_d61411_set_b(p, 1211, 116) + w21_d61411_set_b(p, 1212, 61) + w21_d61411_set_b(p, 1213, 82) + w21_d61411_set_b(p, 1214, 67) + w21_d61411_set_b(p, 1215, 51);
/// Initializes embedded script pool byte chunk 38 inside buffer p.
fn w21_d61411_init_c_38(p:int) -> int = w21_d61411_set_b(p, 1216, 32) + w21_d61411_set_b(p, 1217, 122) + w21_d61411_set_b(p, 1218, 101) + w21_d61411_set_b(p, 1219, 114) + w21_d61411_set_b(p, 1220, 111) + w21_d61411_set_b(p, 1221, 95) + w21_d61411_set_b(p, 1222, 108) + w21_d61411_set_b(p, 1223, 105) + w21_d61411_set_b(p, 1224, 98) + w21_d61411_set_b(p, 1225, 99) + w21_d61411_set_b(p, 1226, 61) + w21_d61411_set_b(p, 1227, 49) + w21_d61411_set_b(p, 1228, 10) + w21_d61411_set_b(p, 1229, 0) + w21_d61411_set_b(p, 1230, 71) + w21_d61411_set_b(p, 1231, 83) + w21_d61411_set_b(p, 1232, 95) + w21_d61411_set_b(p, 1233, 83) + w21_d61411_set_b(p, 1234, 89) + w21_d61411_set_b(p, 1235, 77) + w21_d61411_set_b(p, 1236, 83) + w21_d61411_set_b(p, 1237, 84) + w21_d61411_set_b(p, 1238, 79) + w21_d61411_set_b(p, 1239, 82) + w21_d61411_set_b(p, 1240, 69) + w21_d61411_set_b(p, 1241, 95) + w21_d61411_set_b(p, 1242, 82) + w21_d61411_set_b(p, 1243, 69) + w21_d61411_set_b(p, 1244, 80) + w21_d61411_set_b(p, 1245, 76) + w21_d61411_set_b(p, 1246, 61) + w21_d61411_set_b(p, 1247, 70);
/// Initializes embedded script pool byte chunk 39 inside buffer p.
fn w21_d61411_init_c_39(p:int) -> int = w21_d61411_set_b(p, 1248, 65) + w21_d61411_set_b(p, 1249, 73) + w21_d61411_set_b(p, 1250, 76) + w21_d61411_set_b(p, 1251, 10) + w21_d61411_set_b(p, 1252, 0);
/// Initializes embedded script pool chunk group 0 inside buffer p.
fn w21_d61411_init_g_0(p:int) -> int = w21_d61411_init_c_0(p) + w21_d61411_init_c_1(p) + w21_d61411_init_c_2(p) + w21_d61411_init_c_3(p) + w21_d61411_init_c_4(p) + w21_d61411_init_c_5(p) + w21_d61411_init_c_6(p) + w21_d61411_init_c_7(p) + w21_d61411_init_c_8(p) + w21_d61411_init_c_9(p) + w21_d61411_init_c_10(p) + w21_d61411_init_c_11(p) + w21_d61411_init_c_12(p) + w21_d61411_init_c_13(p) + w21_d61411_init_c_14(p) + w21_d61411_init_c_15(p);
/// Initializes embedded script pool chunk group 1 inside buffer p.
fn w21_d61411_init_g_1(p:int) -> int = w21_d61411_init_c_16(p) + w21_d61411_init_c_17(p) + w21_d61411_init_c_18(p) + w21_d61411_init_c_19(p) + w21_d61411_init_c_20(p) + w21_d61411_init_c_21(p) + w21_d61411_init_c_22(p) + w21_d61411_init_c_23(p) + w21_d61411_init_c_24(p) + w21_d61411_init_c_25(p) + w21_d61411_init_c_26(p) + w21_d61411_init_c_27(p) + w21_d61411_init_c_28(p) + w21_d61411_init_c_29(p) + w21_d61411_init_c_30(p) + w21_d61411_init_c_31(p);
/// Initializes embedded script pool chunk group 2 inside buffer p.
fn w21_d61411_init_g_2(p:int) -> int = w21_d61411_init_c_32(p) + w21_d61411_init_c_33(p) + w21_d61411_init_c_34(p) + w21_d61411_init_c_35(p) + w21_d61411_init_c_36(p) + w21_d61411_init_c_37(p) + w21_d61411_init_c_38(p) + w21_d61411_init_c_39(p);
/// Initializes extended script pool byte chunk 0 inside buffer p.
fn init_ext_0(p:int) -> int = w21_d61411_set_b(p, 1280, 111) + w21_d61411_set_b(p, 1281, 98) + w21_d61411_set_b(p, 1282, 106) + w21_d61411_set_b(p, 1283, 101) + w21_d61411_set_b(p, 1284, 99) + w21_d61411_set_b(p, 1285, 116) + w21_d61411_set_b(p, 1286, 115) + w21_d61411_set_b(p, 1287, 0);
/// Initializes extended script pool byte chunk 1 inside buffer p.
fn init_ext_1(p:int) -> int = w21_d61411_set_b(p, 1296, 45) + w21_d61411_set_b(p, 1297, 45) + w21_d61411_set_b(p, 1298, 104) + w21_d61411_set_b(p, 1299, 97) + w21_d61411_set_b(p, 1300, 118) + w21_d61411_set_b(p, 1301, 101) + w21_d61411_set_b(p, 1302, 45) + w21_d61411_set_b(p, 1303, 102) + w21_d61411_set_b(p, 1304, 105) + w21_d61411_set_b(p, 1305, 108) + w21_d61411_set_b(p, 1306, 101) + w21_d61411_set_b(p, 1307, 0);
/// Initializes extended script pool byte chunk 2 inside buffer p.
fn init_ext_2(p:int) -> int = w21_d61411_set_b(p, 1312, 47) + w21_d61411_set_b(p, 1313, 116) + w21_d61411_set_b(p, 1314, 109) + w21_d61411_set_b(p, 1315, 112) + w21_d61411_set_b(p, 1316, 47) + w21_d61411_set_b(p, 1317, 103) + w21_d61411_set_b(p, 1318, 115) + w21_d61411_set_b(p, 1319, 45) + w21_d61411_set_b(p, 1320, 115) + w21_d61411_set_b(p, 1321, 121) + w21_d61411_set_b(p, 1322, 109) + w21_d61411_set_b(p, 1323, 115) + w21_d61411_set_b(p, 1324, 116) + w21_d61411_set_b(p, 1325, 111) + w21_d61411_set_b(p, 1326, 114) + w21_d61411_set_b(p, 1327, 101) + w21_d61411_set_b(p, 1328, 45) + w21_d61411_set_b(p, 1329, 114) + w21_d61411_set_b(p, 1330, 101) + w21_d61411_set_b(p, 1331, 112) + w21_d61411_set_b(p, 1332, 108) + w21_d61411_set_b(p, 1333, 45) + w21_d61411_set_b(p, 1334, 103) + w21_d61411_set_b(p, 1335, 115) + w21_d61411_set_b(p, 1336, 47) + w21_d61411_set_b(p, 1337, 104) + w21_d61411_set_b(p, 1338, 97) + w21_d61411_set_b(p, 1339, 118) + w21_d61411_set_b(p, 1340, 101) + w21_d61411_set_b(p, 1341, 46) + w21_d61411_set_b(p, 1342, 116) + w21_d61411_set_b(p, 1343, 120) + w21_d61411_set_b(p, 1344, 116) + w21_d61411_set_b(p, 1345, 0);
/// Initializes extended script pool byte chunk 3 inside buffer p.
fn init_ext_3(p:int) -> int = w21_d61411_set_b(p, 1360, 47) + w21_d61411_set_b(p, 1361, 116) + w21_d61411_set_b(p, 1362, 109) + w21_d61411_set_b(p, 1363, 112) + w21_d61411_set_b(p, 1364, 47) + w21_d61411_set_b(p, 1365, 103) + w21_d61411_set_b(p, 1366, 115) + w21_d61411_set_b(p, 1367, 45) + w21_d61411_set_b(p, 1368, 115) + w21_d61411_set_b(p, 1369, 121) + w21_d61411_set_b(p, 1370, 109) + w21_d61411_set_b(p, 1371, 115) + w21_d61411_set_b(p, 1372, 116) + w21_d61411_set_b(p, 1373, 111) + w21_d61411_set_b(p, 1374, 114) + w21_d61411_set_b(p, 1375, 101) + w21_d61411_set_b(p, 1376, 45) + w21_d61411_set_b(p, 1377, 114) + w21_d61411_set_b(p, 1378, 101) + w21_d61411_set_b(p, 1379, 112) + w21_d61411_set_b(p, 1380, 108) + w21_d61411_set_b(p, 1381, 45) + w21_d61411_set_b(p, 1382, 103) + w21_d61411_set_b(p, 1383, 115) + w21_d61411_set_b(p, 1384, 47) + w21_d61411_set_b(p, 1385, 115) + w21_d61411_set_b(p, 1386, 121) + w21_d61411_set_b(p, 1387, 110) + w21_d61411_set_b(p, 1388, 99) + w21_d61411_set_b(p, 1389, 46) + w21_d61411_set_b(p, 1390, 103) + w21_d61411_set_b(p, 1391, 115) + w21_d61411_set_b(p, 1392, 115) + w21_d61411_set_b(p, 1393, 114) + w21_d61411_set_b(p, 1394, 0);
/// Populates the complete embedded script pool inside buffer p.
fn w21_d61411_init_pool(p:int) -> int = w21_d61411_init_g_0(p) + w21_d61411_init_g_1(p) + w21_d61411_init_g_2(p) + init_ext_0(p) + init_ext_1(p) + init_ext_2(p) + init_ext_3(p);

/// Extracts the snapshot SHA-256 hex digest from command output in ctx into dst.
fn extract_snap_sha(ctx:int, dst:int) -> int =
  let st = w21_d61411_rd_u64(ctx, 8) in
  let pool = w21_d61411_rd_u64(ctx, 0) in
  let p = w21_d61411_has_tok(ctx, pool + 725, 12) in
  p < 0 ? 0 :
  let start = p + 12 in
  let c = w21_d61411_mem_cpy(dst, w21_d61411_rd_u64(ctx, 48) + start, 64, st + 64) in
  let z = buf_set_byte(dst, 64 + c * 0, 0) in
  64 + z * 0;

/// Removes the temporary workspace directory created for the REPL test run.
fn rm_tmp(ctx:int) -> int =
  let pool = w21_d61411_rd_u64(ctx, 0) in
  let argv = w21_d61411_rd_u64(ctx, 32) in
  let u = w21_d61411_wr_u64(argv, 0, pool + 8) + w21_d61411_wr_u64(argv, 8, pool + 445) + w21_d61411_wr_u64(argv, 16, pool + 210) + w21_d61411_wr_u64(argv, 24, 0) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 88, 0) in
  w21_d61411_run_ctx(ctx + u * 0);

/// Stores symbol source slice [src, slen) into CAS expecting hash token expect.
fn cas_put(ctx:int, sym:int, src:int, slen:int, expect:int) -> int =
  let pool = w21_d61411_rd_u64(ctx, 0) in
  let argv = w21_d61411_rd_u64(ctx, 32) in
  let u = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 454) + w21_d61411_wr_u64(argv, 16, pool + 235) + w21_d61411_wr_u64(argv, 24, sym) + w21_d61411_wr_u64(argv, 32, pool + 510) + w21_d61411_wr_u64(argv, 40, pool + 512) + w21_d61411_wr_u64(argv, 48, expect) + w21_d61411_wr_u64(argv, 56, pool + 533) + w21_d61411_wr_u64(argv, 64, 0) + w21_d61411_wr_u64(ctx, 64, src) + w21_d61411_wr_u64(ctx, 72, slen) + w21_d61411_wr_u64(ctx, 88, w21_d61411_rd_u64(ctx, 152)) in
  w21_d61411_run_ctx(ctx + u * 0);

/// Creates a symbol store snapshot under store and writes its SHA-256 to sha_dst.
fn cas_snap_create(ctx:int, store:int, sha_dst:int) -> int =
  let pool = w21_d61411_rd_u64(ctx, 0) in
  let argv = w21_d61411_rd_u64(ctx, 32) in
  let u = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 462) + w21_d61411_wr_u64(argv, 16, pool + 471) + w21_d61411_wr_u64(argv, 24, store) + w21_d61411_wr_u64(argv, 32, pool + 533) + w21_d61411_wr_u64(argv, 40, 0) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 88, w21_d61411_rd_u64(ctx, 152)) in
  let rc = w21_d61411_run_ctx(ctx + u * 0) in
  extract_snap_sha(ctx + rc * 0, sha_dst);

/// Verifies CAS sync output in ctx against expected and imported token slices.
fn cas_sync_check(ctx:int, use_have:int, exp_tok:int, exp_len:int, imp_tok:int, imp_len:int) -> int =
  let pool = w21_d61411_rd_u64(ctx, 0) in
  let argv = w21_d61411_rd_u64(ctx, 32) in
  let out_b = w21_d61411_rd_u64(ctx, 48) in
  let envp0 = w21_d61411_rd_u64(ctx, 152) in
  let w_hv = use_have != 0 ? (
    let uo = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 1280) + w21_d61411_wr_u64(argv, 16, pool + 268) + w21_d61411_wr_u64(argv, 24, pool + 540) + w21_d61411_wr_u64(argv, 32, 0) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 88, envp0) in
    let ro = w21_d61411_run_ctx(ctx + uo * 0) in
    let hlen = w21_d61411_rd_u64(ctx, 96 + ro * 0) in
    w23_gs_test_symstore_repl_d61411_write_file(pool + 1312, out_b, hlen)
  ) : 0 in
  let ue = use_have != 0 ? (
    w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 496) + w21_d61411_wr_u64(argv, 16, pool + 235) + w21_d61411_wr_u64(argv, 24, pool + 1360) + w21_d61411_wr_u64(argv, 32, pool + 1296) + w21_d61411_wr_u64(argv, 40, pool + 1312) + w21_d61411_wr_u64(argv, 48, pool + 533) + w21_d61411_wr_u64(argv, 56, 0) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 88, envp0)
  ) : (
    w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 496) + w21_d61411_wr_u64(argv, 16, pool + 235) + w21_d61411_wr_u64(argv, 24, pool + 1360) + w21_d61411_wr_u64(argv, 32, pool + 533) + w21_d61411_wr_u64(argv, 40, 0) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 88, envp0)
  ) in
  let re = w21_d61411_run_ctx(ctx + (w_hv + ue) * 0) in
  let ok_e = re == 0 && w21_d61411_has_tok(ctx, exp_tok, exp_len) >= 0 ? 1 : 0 in
  let ui = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 503) + w21_d61411_wr_u64(argv, 16, pool + 268) + w21_d61411_wr_u64(argv, 24, pool + 1360) + w21_d61411_wr_u64(argv, 32, pool + 533) + w21_d61411_wr_u64(argv, 40, 0) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 88, envp0) in
  let ri = w21_d61411_run_ctx(ctx + (ok_e + ui) * 0) in
  let ok_i = ri == 0 && w21_d61411_has_tok(ctx, imp_tok, imp_len) >= 0 ? 1 : 0 in
  (ok_e == 1 && ok_i == 1) ? 1 : 0;

/// Verifies integrity of snapshot sha inside symbol store.
fn cas_snap_ver(ctx:int, store:int, sha:int) -> int =
  let pool = w21_d61411_rd_u64(ctx, 0) in
  let argv = w21_d61411_rd_u64(ctx, 32) in
  let u = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 462) + w21_d61411_wr_u64(argv, 16, pool + 478) + w21_d61411_wr_u64(argv, 24, store) + w21_d61411_wr_u64(argv, 32, sha) + w21_d61411_wr_u64(argv, 40, pool + 533) + w21_d61411_wr_u64(argv, 48, 0) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 88, w21_d61411_rd_u64(ctx, 152)) in
  w21_d61411_run_ctx(ctx + u * 0);

/// Retrieves symbol sym from store with optional flag fl_opt.
fn cas_get(ctx:int, store:int, sym:int, fl_opt:int) -> int =
  let pool = w21_d61411_rd_u64(ctx, 0) in
  let argv = w21_d61411_rd_u64(ctx, 32) in
  let u = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 458) + w21_d61411_wr_u64(argv, 16, store) + w21_d61411_wr_u64(argv, 24, sym) + w21_d61411_wr_u64(argv, 32, fl_opt) + w21_d61411_wr_u64(argv, 40, 0) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 88, w21_d61411_rd_u64(ctx, 152)) in
  w21_d61411_run_ctx(ctx + u * 0);

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entrypoint running the symbol store replication verification harness.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(524288) in
  let pool = mem + 0 in
  let ip = w21_d61411_init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 12288 in
  let pfd = mem + 16384 in
  let wstat = mem + 16416 in
  let argv = mem + 16448 in
  let envp = mem + 16640 in
  let envp0 = mem + 16672 in
  let out_b = mem + 20480 in
  let b_buf = mem + 65536 in
  let s1_sha = mem + 131072 in
  let s2_sha = mem + 131200 in
  let sb_s2_sha = mem + 131328 in
  let s2_prev = mem + 131456 in
  let uc = w21_d61411_wr_u64(ctx, 0, pool) + w21_d61411_wr_u64(ctx, 8, st) + w21_d61411_wr_u64(ctx, 16, pfd) + w21_d61411_wr_u64(ctx, 24, wstat) + w21_d61411_wr_u64(ctx, 32, argv) + w21_d61411_wr_u64(ctx, 40, envp) + w21_d61411_wr_u64(ctx, 48, out_b) + w21_d61411_wr_u64(ctx, 56, 16384) + w21_d61411_wr_u64(ctx, 64, 0) + w21_d61411_wr_u64(ctx, 72, 0) + w21_d61411_wr_u64(ctx, 80, 0) + w21_d61411_wr_u64(ctx, 88, 0) + w21_d61411_wr_u64(ctx, 152, envp0) in
  let uenv = w21_d61411_wr_u64(envp, 0, pool + 16) + w21_d61411_wr_u64(envp, 8, 0) + w21_d61411_wr_u64(envp0, 0, 0) in
  let rm0 = rm_tmp(ctx + (uc + uenv) * 0) in
  let mk = sys_mkdir(pool + 210 + rm0 * 0, 493) in
  let ui = w21_d61411_wr_u64(argv, 0, pool + 82 + mk * 0) + w21_d61411_wr_u64(argv, 8, pool + 449) + w21_d61411_wr_u64(argv, 16, pool + 235) + w21_d61411_wr_u64(argv, 24, 0) + w21_d61411_wr_u64(ctx, 88, envp0) in
  let r_in = w21_d61411_run_ctx(ctx + ui * 0) in
  let p1 = cas_put(ctx + r_in * 0, pool + 561, pool + 573, 29, pool + 528) in
  let p2 = cas_put(ctx + p1 * 0, pool + 564, pool + 603, 29, pool + 528) in
  let p3 = cas_put(ctx + p2 * 0, pool + 567, pool + 633, 29, pool + 528) in
  let n1 = cas_snap_create(ctx + p3 * 0, pool + 235, s1_sha) in
  let ok_sy1 = cas_sync_check(ctx + n1 * 0, 0, pool + 738, 46, pool + 785, 66) in
  let sv1 = cas_snap_ver(ctx, pool + 268, s1_sha) in
  let ok_sv1 = sv1 == 0 && w21_d61411_has_tok(ctx, pool + 852, 11) >= 0 ? 1 : 0 in
  let g1 = cas_get(ctx, pool + 268, pool + 564, 0) in
  let ok_g1 = g1 == 0 && w21_d61411_has_tok(ctx, pool + 864, 5) >= 0 ? 1 : 0 in
  let gp = cas_get(ctx, pool + 235, pool + 564, pool + 540) in
  let cp_p = w21_d61411_mem_cpy(s2_prev, out_b + gp * 0, 64, st + 64) in
  let z_p = buf_set_byte(s2_prev, 64 + cp_p * 0, 0) in
  let p4 = cas_put(ctx + z_p * 0, pool + 564, pool + 663, 31, s2_prev) in
  let p5 = cas_put(ctx + p4 * 0, pool + 570, pool + 695, 29, pool + 528) in
  let n2 = cas_snap_create(ctx + p5 * 0, pool + 235, s2_sha) in
  let ok_sy2 = cas_sync_check(ctx + n2 * 0, 1, pool + 870, 46, pool + 917, 66) in
  let sv2 = cas_snap_ver(ctx, pool + 268, s2_sha) in
  let ok_sv2 = sv2 == 0 && w21_d61411_has_tok(ctx, pool + 984, 11) >= 0 ? 1 : 0 in
  let g2 = cas_get(ctx, pool + 268, pool + 564, 0) in
  let ok_g2 = g2 == 0 && w21_d61411_has_tok(ctx, pool + 996, 7) >= 0 ? 1 : 0 in
  let g3 = cas_get(ctx, pool + 268, pool + 570, 0) in
  let ok_g3 = g3 == 0 && w21_d61411_has_tok(ctx, pool + 1004, 5) >= 0 ? 1 : 0 in
  let nb = cas_snap_create(ctx, pool + 268, sb_s2_sha) in
  let ok_par = w21_d61411_mem_eq(s2_sha, sb_s2_sha, 64, st + 64 + nb * 0) in
  let ue = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 496) + w21_d61411_wr_u64(argv, 16, pool + 235) + w21_d61411_wr_u64(argv, 24, pool + 372) + w21_d61411_wr_u64(argv, 32, pool + 533) + w21_d61411_wr_u64(argv, 40, 0) + w21_d61411_wr_u64(ctx, 88, envp0) in
  let re = w21_d61411_run_ctx(ctx + ue * 0) in
  let ok_exp = re == 0 && w21_d61411_has_tok(ctx, pool + 1010, 13) >= 0 ? 1 : 0 in
  let ud = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 503) + w21_d61411_wr_u64(argv, 16, pool + 301) + w21_d61411_wr_u64(argv, 24, pool + 372) + w21_d61411_wr_u64(argv, 32, pool + 551) + w21_d61411_wr_u64(argv, 40, pool + 533) + w21_d61411_wr_u64(argv, 48, 0) in
  let rd = w21_d61411_run_ctx(ctx + ud * 0) in
  let ok_dry = rd == 0 && w21_d61411_has_tok(ctx, pool + 1024, 14) >= 0 ? 1 : 0 in
  let ur = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 503) + w21_d61411_wr_u64(argv, 16, pool + 268) + w21_d61411_wr_u64(argv, 24, pool + 372) + w21_d61411_wr_u64(argv, 32, pool + 533) + w21_d61411_wr_u64(argv, 40, 0) in
  let rr = w21_d61411_run_ctx(ctx + ur * 0) in
  let ok_reimp = rr == 0 && w21_d61411_has_tok(ctx, pool + 1039, 31) >= 0 ? 1 : 0 in
  let blen = w23_gs_test_symstore_repl_d61411_read_file(pool + 372, b_buf, 65536, st) in
  let flip = buf_set_byte(b_buf, 20, 88) in
  let wc = w23_gs_test_symstore_repl_d61411_write_file(pool + 407 + flip * 0, b_buf, blen) in
  let uc2 = w21_d61411_wr_u64(argv, 0, pool + 82) + w21_d61411_wr_u64(argv, 8, pool + 503) + w21_d61411_wr_u64(argv, 16, pool + 301) + w21_d61411_wr_u64(argv, 24, pool + 407) + w21_d61411_wr_u64(argv, 32, 0) in
  let rc = w21_d61411_run_ctx(ctx + (wc + uc2) * 0) in
  let ok_corr = rc == 3 && w21_d61411_has_tok(ctx, pool + 1071, 24) >= 0 ? 1 : 0 in
  let fd_refs = sys_openat(0 - 100, pool + 334, 131072, 0) in
  let cl_refs = fd_refs >= 0 ? sys_close(fd_refs) : 0 in
  let rm1 = rm_tmp(ctx + cl_refs * 0) in
  let all_ok = ok_sy1 + ok_sv1 + ok_g1 + ok_sy2 + ok_sv2 + ok_g2 + ok_g3 + ok_par + ok_exp + ok_dry + ok_reimp + ok_corr + (fd_refs < 0 ? 1 : 0) + rm1 * 0 in
  all_ok != 13 ? w21_d61411_fail_msg(pool + 1230, 1) :
  let ok = w21_d61411_emit_cstr(1, pool + 1096) in
  sys_exit(0 + ok * 0);
