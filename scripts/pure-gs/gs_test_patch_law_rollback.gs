import "std/slice.gs"


fn w21_b6f544_rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn w21_b6f544_wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn w21_b6f544_rd_u64(b:int, off:int) -> int =
  w21_b6f544_rd_u32(b, off) + (w21_b6f544_rd_u32(b, off + 4) << 32);

fn w21_b6f544_wr_u64(b:int, off:int, v:int) -> int =
  w21_b6f544_wr_u32(b, off, v & 4294967295) + w21_b6f544_wr_u32(b, off + 4, (v >> 32) & 4294967295);

effect(mmap)
fn w21_b6f544_mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  bslice_copy_n(dst, 0, src, 0, n) + (tmp & 0);
effect(mmap)
fn w21_b6f544_mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  bslice_eq_n(a, 0, b, 0, n, tmp);

fn w21_b6f544_find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = w21_b6f544_rd_u64(st, 0) in
  let hlen = w21_b6f544_rd_u64(st, 8) in
  let ndl = w21_b6f544_rd_u64(st, 16) in
  let nlen = w21_b6f544_rd_u64(st, 24) in
  let off = w21_b6f544_rd_u64(st, 32) in
  let pos = w21_b6f544_rd_u64(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = w21_b6f544_wr_u64(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = w21_b6f544_wr_u64(st, 32, 0) + w21_b6f544_wr_u64(st, 40, pos + 1) in
    acc + u * 0
  );

fn w23_gs_test_patch_law_rollback_b6f544_find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = w21_b6f544_wr_u64(st, 0, hay) + w21_b6f544_wr_u64(st, 8, hlen) + w21_b6f544_wr_u64(st, 16, ndl) + w21_b6f544_wr_u64(st, 24, nlen) + w21_b6f544_wr_u64(st, 32, 0) + w21_b6f544_wr_u64(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(w21_b6f544_find_sub_step, max_it + u * 0, 0 - 1, st);

fn w21_b6f544_count_sub_step(acc:int, i:int, st:int) -> int =
  let done = w21_b6f544_rd_u64(st, 48) in
  done != 0 ? acc :
  let hay = w21_b6f544_rd_u64(st, 0) in
  let hlen = w21_b6f544_rd_u64(st, 8) in
  let ndl = w21_b6f544_rd_u64(st, 16) in
  let nlen = w21_b6f544_rd_u64(st, 24) in
  let cur = w21_b6f544_rd_u64(st, 56) in
  cur + nlen > hlen ? (let u = w21_b6f544_wr_u64(st, 48, 1) in acc + u * 0) :
  let p = w23_gs_test_patch_law_rollback_b6f544_find_sub(hay + cur, hlen - cur, ndl, nlen, st) in
  p < 0 ? (let u = w21_b6f544_wr_u64(st, 48, 1) in acc + u * 0) :
  let u = w21_b6f544_wr_u64(st, 56, cur + p + nlen) in
  acc + 1 + u * 0;

fn w21_b6f544_count_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  let u0 = w21_b6f544_wr_u64(st, 48, 0) + w21_b6f544_wr_u64(st, 56, 0) + w21_b6f544_wr_u64(st, 0, hay) + w21_b6f544_wr_u64(st, 8, hlen) + w21_b6f544_wr_u64(st, 16, ndl) + w21_b6f544_wr_u64(st, 24, nlen) in
  iterate(w21_b6f544_count_sub_step, 32 + u0 * 0, 0, st);

fn w21_b6f544_fmt_digits_step(acc:int, i:int, st:int) -> int =
  let v = w21_b6f544_rd_u64(st, 16) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 32 + (acc & 31), 48 + d) in
  let u = w21_b6f544_wr_u64(st, 16, v / 10) in
  (acc + 1) + (w + u) * 0;

fn w21_b6f544_rev_digits_step(acc:int, i:int, st:int) -> int =
  let cnt = w21_b6f544_rd_u64(st, 24) in
  let c = buf_byte(st, 32 + (cnt - 1 - i)) in
  let w = buf_set_byte(st, 64 + i, c) in
  acc + w * 0 + 1;

effect(fs_rw, mmap) fn emit_u64(fd:int, st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(fd, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = w21_b6f544_wr_u64(st, 16, sz) in
  let cnt = iterate(w21_b6f544_fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = w21_b6f544_wr_u64(st, 24, cnt) in
  let u2 = iterate(w21_b6f544_rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(fd, st + u2 * 0 + 64, cnt) in
  0 + r * 0;

fn w21_b6f544_emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 65536) in
  sys_write(fd, s, n);

fn w21_b6f544_read_all_step(acc:int, i:int, st:int) -> int =
  let done = w21_b6f544_rd_u64(st, 0) in
  done != 0 ? acc :
  let fd = w21_b6f544_rd_u64(st, 8) in
  let dst = w21_b6f544_rd_u64(st, 16) in
  let cap = w21_b6f544_rd_u64(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = w21_b6f544_wr_u64(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = w21_b6f544_wr_u64(st, 0, 1) in acc + u * 0) :
  acc + n;

fn w21_b6f544_read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = w21_b6f544_wr_u64(st, 0, 0) + w21_b6f544_wr_u64(st, 8, fd) + w21_b6f544_wr_u64(st, 16, dst) + w21_b6f544_wr_u64(st, 24, cap) in
  iterate(w21_b6f544_read_all_step, 256 + u * 0, 0, st);

fn w23_gs_test_patch_law_rollback_b6f544_read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = w21_b6f544_read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

fn w23_gs_test_patch_law_rollback_b6f544_write_file(path:int, src:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let w = len > 0 ? sys_write(fd, src, len) : 0 in
  let c = sys_close(fd + w * 0) in
  w + c * 0;

effect(proc, mmap, fs_ro, fs_rw) fn run_ctx(ctx:int) -> int =
  let st = w21_b6f544_rd_u64(ctx, 8) in
  let pfd = w21_b6f544_rd_u64(ctx, 16) in
  let wstat = w21_b6f544_rd_u64(ctx, 24) in
  let argv = w21_b6f544_rd_u64(ctx, 32) in
  let envp0 = w21_b6f544_rd_u64(ctx, 88) in
  let envp = envp0 != 0 ? envp0 : w21_b6f544_rd_u64(ctx, 40) in
  let out_b = w21_b6f544_rd_u64(ctx, 48) in
  let out_cap = w21_b6f544_rd_u64(ctx, 56) in
  let in_b = w21_b6f544_rd_u64(ctx, 64) in
  let in_len = w21_b6f544_rd_u64(ctx, 72) in
  let cwd_opt = w21_b6f544_rd_u64(ctx, 80) in
  let argv0 = w21_b6f544_rd_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + r0 * 0 + 8, 0) : (0 + r0 * 0) in
  let pr = w21_b6f544_rd_u32(pfd + (r0 + r1) * 0, 0) in
  let pw = w21_b6f544_rd_u32(pfd + (r0 + r1) * 0, 4) in
  let ir = in_len > 0 ? w21_b6f544_rd_u32(pfd + (r0 + r1) * 0, 8) : (0 - 1) in
  let iw = in_len > 0 ? w21_b6f544_rd_u32(pfd + (r0 + r1) * 0, 12) : (0 - 1) in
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
    let n = w21_b6f544_read_all_fd(pr + c3 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = w21_b6f544_rd_u32(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = w21_b6f544_wr_u64(ctx, 96, n) + w21_b6f544_wr_u64(ctx, 104, rc) in
    rc + u * 0
  );

fn w21_b6f544_fail_msg(msg:int, rc:int) -> int =
  let w = w21_b6f544_emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

fn w21_b6f544_has_tok(ctx:int, tok:int, tlen:int) -> int =
  w23_gs_test_patch_law_rollback_b6f544_find_sub(w21_b6f544_rd_u64(ctx, 48), w21_b6f544_rd_u64(ctx, 96), tok, tlen, w21_b6f544_rd_u64(ctx, 8) + 64);
fn w21_b6f544_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
fn w21_b6f544_init_c_0(p:int) -> int = w21_b6f544_set_b(p, 0, 47) + w21_b6f544_set_b(p, 1, 98) + w21_b6f544_set_b(p, 2, 105) + w21_b6f544_set_b(p, 3, 110) + w21_b6f544_set_b(p, 4, 47) + w21_b6f544_set_b(p, 5, 98) + w21_b6f544_set_b(p, 6, 97) + w21_b6f544_set_b(p, 7, 115) + w21_b6f544_set_b(p, 8, 104) + w21_b6f544_set_b(p, 9, 0) + w21_b6f544_set_b(p, 10, 80) + w21_b6f544_set_b(p, 11, 65) + w21_b6f544_set_b(p, 12, 84) + w21_b6f544_set_b(p, 13, 72) + w21_b6f544_set_b(p, 14, 61) + w21_b6f544_set_b(p, 15, 47) + w21_b6f544_set_b(p, 16, 117) + w21_b6f544_set_b(p, 17, 115) + w21_b6f544_set_b(p, 18, 114) + w21_b6f544_set_b(p, 19, 47) + w21_b6f544_set_b(p, 20, 108) + w21_b6f544_set_b(p, 21, 111) + w21_b6f544_set_b(p, 22, 99) + w21_b6f544_set_b(p, 23, 97) + w21_b6f544_set_b(p, 24, 108) + w21_b6f544_set_b(p, 25, 47) + w21_b6f544_set_b(p, 26, 115) + w21_b6f544_set_b(p, 27, 98) + w21_b6f544_set_b(p, 28, 105) + w21_b6f544_set_b(p, 29, 110) + w21_b6f544_set_b(p, 30, 58) + w21_b6f544_set_b(p, 31, 47);
fn w21_b6f544_init_c_1(p:int) -> int = w21_b6f544_set_b(p, 32, 117) + w21_b6f544_set_b(p, 33, 115) + w21_b6f544_set_b(p, 34, 114) + w21_b6f544_set_b(p, 35, 47) + w21_b6f544_set_b(p, 36, 108) + w21_b6f544_set_b(p, 37, 111) + w21_b6f544_set_b(p, 38, 99) + w21_b6f544_set_b(p, 39, 97) + w21_b6f544_set_b(p, 40, 108) + w21_b6f544_set_b(p, 41, 47) + w21_b6f544_set_b(p, 42, 98) + w21_b6f544_set_b(p, 43, 105) + w21_b6f544_set_b(p, 44, 110) + w21_b6f544_set_b(p, 45, 58) + w21_b6f544_set_b(p, 46, 47) + w21_b6f544_set_b(p, 47, 117) + w21_b6f544_set_b(p, 48, 115) + w21_b6f544_set_b(p, 49, 114) + w21_b6f544_set_b(p, 50, 47) + w21_b6f544_set_b(p, 51, 115) + w21_b6f544_set_b(p, 52, 98) + w21_b6f544_set_b(p, 53, 105) + w21_b6f544_set_b(p, 54, 110) + w21_b6f544_set_b(p, 55, 58) + w21_b6f544_set_b(p, 56, 47) + w21_b6f544_set_b(p, 57, 117) + w21_b6f544_set_b(p, 58, 115) + w21_b6f544_set_b(p, 59, 114) + w21_b6f544_set_b(p, 60, 47) + w21_b6f544_set_b(p, 61, 98) + w21_b6f544_set_b(p, 62, 105) + w21_b6f544_set_b(p, 63, 110);
fn w21_b6f544_init_c_2(p:int) -> int = w21_b6f544_set_b(p, 64, 58) + w21_b6f544_set_b(p, 65, 47) + w21_b6f544_set_b(p, 66, 115) + w21_b6f544_set_b(p, 67, 98) + w21_b6f544_set_b(p, 68, 105) + w21_b6f544_set_b(p, 69, 110) + w21_b6f544_set_b(p, 70, 58) + w21_b6f544_set_b(p, 71, 47) + w21_b6f544_set_b(p, 72, 98) + w21_b6f544_set_b(p, 73, 105) + w21_b6f544_set_b(p, 74, 110) + w21_b6f544_set_b(p, 75, 0) + w21_b6f544_set_b(p, 76, 47) + w21_b6f544_set_b(p, 77, 115) + w21_b6f544_set_b(p, 78, 114) + w21_b6f544_set_b(p, 79, 118) + w21_b6f544_set_b(p, 80, 47) + w21_b6f544_set_b(p, 81, 112) + w21_b6f544_set_b(p, 82, 114) + w21_b6f544_set_b(p, 83, 111) + w21_b6f544_set_b(p, 84, 106) + w21_b6f544_set_b(p, 85, 101) + w21_b6f544_set_b(p, 86, 99) + w21_b6f544_set_b(p, 87, 116) + w21_b6f544_set_b(p, 88, 115) + w21_b6f544_set_b(p, 89, 47) + w21_b6f544_set_b(p, 90, 103) + w21_b6f544_set_b(p, 91, 115) + w21_b6f544_set_b(p, 92, 45) + w21_b6f544_set_b(p, 93, 99) + w21_b6f544_set_b(p, 94, 111) + w21_b6f544_set_b(p, 95, 100);
fn w21_b6f544_init_c_3(p:int) -> int = w21_b6f544_set_b(p, 96, 101) + w21_b6f544_set_b(p, 97, 47) + w21_b6f544_set_b(p, 98, 115) + w21_b6f544_set_b(p, 99, 99) + w21_b6f544_set_b(p, 100, 114) + w21_b6f544_set_b(p, 101, 105) + w21_b6f544_set_b(p, 102, 112) + w21_b6f544_set_b(p, 103, 116) + w21_b6f544_set_b(p, 104, 115) + w21_b6f544_set_b(p, 105, 47) + w21_b6f544_set_b(p, 106, 103) + w21_b6f544_set_b(p, 107, 115) + w21_b6f544_set_b(p, 108, 45) + w21_b6f544_set_b(p, 109, 112) + w21_b6f544_set_b(p, 110, 97) + w21_b6f544_set_b(p, 111, 116) + w21_b6f544_set_b(p, 112, 99) + w21_b6f544_set_b(p, 113, 104) + w21_b6f544_set_b(p, 114, 46) + w21_b6f544_set_b(p, 115, 115) + w21_b6f544_set_b(p, 116, 104) + w21_b6f544_set_b(p, 117, 0) + w21_b6f544_set_b(p, 118, 47) + w21_b6f544_set_b(p, 119, 115) + w21_b6f544_set_b(p, 120, 114) + w21_b6f544_set_b(p, 121, 118) + w21_b6f544_set_b(p, 122, 47) + w21_b6f544_set_b(p, 123, 112) + w21_b6f544_set_b(p, 124, 114) + w21_b6f544_set_b(p, 125, 111) + w21_b6f544_set_b(p, 126, 106) + w21_b6f544_set_b(p, 127, 101);
fn w21_b6f544_init_c_4(p:int) -> int = w21_b6f544_set_b(p, 128, 99) + w21_b6f544_set_b(p, 129, 116) + w21_b6f544_set_b(p, 130, 115) + w21_b6f544_set_b(p, 131, 47) + w21_b6f544_set_b(p, 132, 103) + w21_b6f544_set_b(p, 133, 115) + w21_b6f544_set_b(p, 134, 45) + w21_b6f544_set_b(p, 135, 99) + w21_b6f544_set_b(p, 136, 111) + w21_b6f544_set_b(p, 137, 100) + w21_b6f544_set_b(p, 138, 101) + w21_b6f544_set_b(p, 139, 47) + w21_b6f544_set_b(p, 140, 115) + w21_b6f544_set_b(p, 141, 99) + w21_b6f544_set_b(p, 142, 114) + w21_b6f544_set_b(p, 143, 105) + w21_b6f544_set_b(p, 144, 112) + w21_b6f544_set_b(p, 145, 116) + w21_b6f544_set_b(p, 146, 115) + w21_b6f544_set_b(p, 147, 47) + w21_b6f544_set_b(p, 148, 112) + w21_b6f544_set_b(p, 149, 117) + w21_b6f544_set_b(p, 150, 114) + w21_b6f544_set_b(p, 151, 101) + w21_b6f544_set_b(p, 152, 45) + w21_b6f544_set_b(p, 153, 103) + w21_b6f544_set_b(p, 154, 115) + w21_b6f544_set_b(p, 155, 47) + w21_b6f544_set_b(p, 156, 103) + w21_b6f544_set_b(p, 157, 115) + w21_b6f544_set_b(p, 158, 95) + w21_b6f544_set_b(p, 159, 114);
fn w21_b6f544_init_c_5(p:int) -> int = w21_b6f544_set_b(p, 160, 101) + w21_b6f544_set_b(p, 161, 108) + w21_b6f544_set_b(p, 162, 101) + w21_b6f544_set_b(p, 163, 97) + w21_b6f544_set_b(p, 164, 115) + w21_b6f544_set_b(p, 165, 101) + w21_b6f544_set_b(p, 166, 95) + w21_b6f544_set_b(p, 167, 115) + w21_b6f544_set_b(p, 168, 101) + w21_b6f544_set_b(p, 169, 97) + w21_b6f544_set_b(p, 170, 108) + w21_b6f544_set_b(p, 171, 46) + w21_b6f544_set_b(p, 172, 101) + w21_b6f544_set_b(p, 173, 108) + w21_b6f544_set_b(p, 174, 102) + w21_b6f544_set_b(p, 175, 0) + w21_b6f544_set_b(p, 176, 45) + w21_b6f544_set_b(p, 177, 45) + w21_b6f544_set_b(p, 178, 115) + w21_b6f544_set_b(p, 179, 104) + w21_b6f544_set_b(p, 180, 97) + w21_b6f544_set_b(p, 181, 50) + w21_b6f544_set_b(p, 182, 53) + w21_b6f544_set_b(p, 183, 54) + w21_b6f544_set_b(p, 184, 0) + w21_b6f544_set_b(p, 185, 45) + w21_b6f544_set_b(p, 186, 45) + w21_b6f544_set_b(p, 187, 108) + w21_b6f544_set_b(p, 188, 97) + w21_b6f544_set_b(p, 189, 119) + w21_b6f544_set_b(p, 190, 0) + w21_b6f544_set_b(p, 191, 112);
fn w21_b6f544_init_c_6(p:int) -> int = w21_b6f544_set_b(p, 192, 111) + w21_b6f544_set_b(p, 193, 108) + w21_b6f544_set_b(p, 194, 105) + w21_b6f544_set_b(p, 195, 99) + w21_b6f544_set_b(p, 196, 121) + w21_b6f544_set_b(p, 197, 95) + w21_b6f544_set_b(p, 198, 114) + w21_b6f544_set_b(p, 199, 111) + w21_b6f544_set_b(p, 200, 117) + w21_b6f544_set_b(p, 201, 116) + w21_b6f544_set_b(p, 202, 101) + w21_b6f544_set_b(p, 203, 0) + w21_b6f544_set_b(p, 204, 47) + w21_b6f544_set_b(p, 205, 115) + w21_b6f544_set_b(p, 206, 114) + w21_b6f544_set_b(p, 207, 118) + w21_b6f544_set_b(p, 208, 47) + w21_b6f544_set_b(p, 209, 112) + w21_b6f544_set_b(p, 210, 114) + w21_b6f544_set_b(p, 211, 111) + w21_b6f544_set_b(p, 212, 106) + w21_b6f544_set_b(p, 213, 101) + w21_b6f544_set_b(p, 214, 99) + w21_b6f544_set_b(p, 215, 116) + w21_b6f544_set_b(p, 216, 115) + w21_b6f544_set_b(p, 217, 47) + w21_b6f544_set_b(p, 218, 103) + w21_b6f544_set_b(p, 219, 115) + w21_b6f544_set_b(p, 220, 45) + w21_b6f544_set_b(p, 221, 99) + w21_b6f544_set_b(p, 222, 111) + w21_b6f544_set_b(p, 223, 100);
fn w21_b6f544_init_c_7(p:int) -> int = w21_b6f544_set_b(p, 224, 101) + w21_b6f544_set_b(p, 225, 47) + w21_b6f544_set_b(p, 226, 115) + w21_b6f544_set_b(p, 227, 101) + w21_b6f544_set_b(p, 228, 108) + w21_b6f544_set_b(p, 229, 102) + w21_b6f544_set_b(p, 230, 104) + w21_b6f544_set_b(p, 231, 111) + w21_b6f544_set_b(p, 232, 115) + w21_b6f544_set_b(p, 233, 116) + w21_b6f544_set_b(p, 234, 45) + w21_b6f544_set_b(p, 235, 112) + w21_b6f544_set_b(p, 236, 117) + w21_b6f544_set_b(p, 237, 114) + w21_b6f544_set_b(p, 238, 101) + w21_b6f544_set_b(p, 239, 45) + w21_b6f544_set_b(p, 240, 103) + w21_b6f544_set_b(p, 241, 115) + w21_b6f544_set_b(p, 242, 47) + w21_b6f544_set_b(p, 243, 103) + w21_b6f544_set_b(p, 244, 97) + w21_b6f544_set_b(p, 245, 116) + w21_b6f544_set_b(p, 246, 101) + w21_b6f544_set_b(p, 247, 115) + w21_b6f544_set_b(p, 248, 47) + w21_b6f544_set_b(p, 249, 112) + w21_b6f544_set_b(p, 250, 105) + w21_b6f544_set_b(p, 251, 108) + w21_b6f544_set_b(p, 252, 108) + w21_b6f544_set_b(p, 253, 97) + w21_b6f544_set_b(p, 254, 114) + w21_b6f544_set_b(p, 255, 53);
fn w21_b6f544_init_c_8(p:int) -> int = w21_b6f544_set_b(p, 256, 45) + w21_b6f544_set_b(p, 257, 108) + w21_b6f544_set_b(p, 258, 97) + w21_b6f544_set_b(p, 259, 119) + w21_b6f544_set_b(p, 260, 45) + w21_b6f544_set_b(p, 261, 103) + w21_b6f544_set_b(p, 262, 97) + w21_b6f544_set_b(p, 263, 116) + w21_b6f544_set_b(p, 264, 101) + w21_b6f544_set_b(p, 265, 47) + w21_b6f544_set_b(p, 266, 102) + w21_b6f544_set_b(p, 267, 105) + w21_b6f544_set_b(p, 268, 120) + w21_b6f544_set_b(p, 269, 116) + w21_b6f544_set_b(p, 270, 117) + w21_b6f544_set_b(p, 271, 114) + w21_b6f544_set_b(p, 272, 101) + w21_b6f544_set_b(p, 273, 115) + w21_b6f544_set_b(p, 274, 47) + w21_b6f544_set_b(p, 275, 112) + w21_b6f544_set_b(p, 276, 97) + w21_b6f544_set_b(p, 277, 115) + w21_b6f544_set_b(p, 278, 115) + w21_b6f544_set_b(p, 279, 95) + w21_b6f544_set_b(p, 280, 99) + w21_b6f544_set_b(p, 281, 111) + w21_b6f544_set_b(p, 282, 114) + w21_b6f544_set_b(p, 283, 101) + w21_b6f544_set_b(p, 284, 46) + w21_b6f544_set_b(p, 285, 108) + w21_b6f544_set_b(p, 286, 97) + w21_b6f544_set_b(p, 287, 119);
fn w21_b6f544_init_c_9(p:int) -> int = w21_b6f544_set_b(p, 288, 0) + w21_b6f544_set_b(p, 289, 47) + w21_b6f544_set_b(p, 290, 115) + w21_b6f544_set_b(p, 291, 114) + w21_b6f544_set_b(p, 292, 118) + w21_b6f544_set_b(p, 293, 47) + w21_b6f544_set_b(p, 294, 112) + w21_b6f544_set_b(p, 295, 114) + w21_b6f544_set_b(p, 296, 111) + w21_b6f544_set_b(p, 297, 106) + w21_b6f544_set_b(p, 298, 101) + w21_b6f544_set_b(p, 299, 99) + w21_b6f544_set_b(p, 300, 116) + w21_b6f544_set_b(p, 301, 115) + w21_b6f544_set_b(p, 302, 47) + w21_b6f544_set_b(p, 303, 103) + w21_b6f544_set_b(p, 304, 115) + w21_b6f544_set_b(p, 305, 45) + w21_b6f544_set_b(p, 306, 99) + w21_b6f544_set_b(p, 307, 111) + w21_b6f544_set_b(p, 308, 100) + w21_b6f544_set_b(p, 309, 101) + w21_b6f544_set_b(p, 310, 47) + w21_b6f544_set_b(p, 311, 115) + w21_b6f544_set_b(p, 312, 101) + w21_b6f544_set_b(p, 313, 108) + w21_b6f544_set_b(p, 314, 102) + w21_b6f544_set_b(p, 315, 104) + w21_b6f544_set_b(p, 316, 111) + w21_b6f544_set_b(p, 317, 115) + w21_b6f544_set_b(p, 318, 116) + w21_b6f544_set_b(p, 319, 45);
fn w21_b6f544_init_c_10(p:int) -> int = w21_b6f544_set_b(p, 320, 112) + w21_b6f544_set_b(p, 321, 117) + w21_b6f544_set_b(p, 322, 114) + w21_b6f544_set_b(p, 323, 101) + w21_b6f544_set_b(p, 324, 45) + w21_b6f544_set_b(p, 325, 103) + w21_b6f544_set_b(p, 326, 115) + w21_b6f544_set_b(p, 327, 47) + w21_b6f544_set_b(p, 328, 103) + w21_b6f544_set_b(p, 329, 97) + w21_b6f544_set_b(p, 330, 116) + w21_b6f544_set_b(p, 331, 101) + w21_b6f544_set_b(p, 332, 115) + w21_b6f544_set_b(p, 333, 47) + w21_b6f544_set_b(p, 334, 112) + w21_b6f544_set_b(p, 335, 105) + w21_b6f544_set_b(p, 336, 108) + w21_b6f544_set_b(p, 337, 108) + w21_b6f544_set_b(p, 338, 97) + w21_b6f544_set_b(p, 339, 114) + w21_b6f544_set_b(p, 340, 53) + w21_b6f544_set_b(p, 341, 45) + w21_b6f544_set_b(p, 342, 108) + w21_b6f544_set_b(p, 343, 97) + w21_b6f544_set_b(p, 344, 119) + w21_b6f544_set_b(p, 345, 45) + w21_b6f544_set_b(p, 346, 103) + w21_b6f544_set_b(p, 347, 97) + w21_b6f544_set_b(p, 348, 116) + w21_b6f544_set_b(p, 349, 101) + w21_b6f544_set_b(p, 350, 47) + w21_b6f544_set_b(p, 351, 102);
fn w21_b6f544_init_c_11(p:int) -> int = w21_b6f544_set_b(p, 352, 105) + w21_b6f544_set_b(p, 353, 120) + w21_b6f544_set_b(p, 354, 116) + w21_b6f544_set_b(p, 355, 117) + w21_b6f544_set_b(p, 356, 114) + w21_b6f544_set_b(p, 357, 101) + w21_b6f544_set_b(p, 358, 115) + w21_b6f544_set_b(p, 359, 47) + w21_b6f544_set_b(p, 360, 102) + w21_b6f544_set_b(p, 361, 97) + w21_b6f544_set_b(p, 362, 105) + w21_b6f544_set_b(p, 363, 108) + w21_b6f544_set_b(p, 364, 95) + w21_b6f544_set_b(p, 365, 108) + w21_b6f544_set_b(p, 366, 97) + w21_b6f544_set_b(p, 367, 119) + w21_b6f544_set_b(p, 368, 95) + w21_b6f544_set_b(p, 369, 99) + w21_b6f544_set_b(p, 370, 111) + w21_b6f544_set_b(p, 371, 117) + w21_b6f544_set_b(p, 372, 110) + w21_b6f544_set_b(p, 373, 116) + w21_b6f544_set_b(p, 374, 101) + w21_b6f544_set_b(p, 375, 114) + w21_b6f544_set_b(p, 376, 101) + w21_b6f544_set_b(p, 377, 120) + w21_b6f544_set_b(p, 378, 97) + w21_b6f544_set_b(p, 379, 109) + w21_b6f544_set_b(p, 380, 112) + w21_b6f544_set_b(p, 381, 108) + w21_b6f544_set_b(p, 382, 101) + w21_b6f544_set_b(p, 383, 46);
fn w21_b6f544_init_c_12(p:int) -> int = w21_b6f544_set_b(p, 384, 108) + w21_b6f544_set_b(p, 385, 97) + w21_b6f544_set_b(p, 386, 119) + w21_b6f544_set_b(p, 387, 0) + w21_b6f544_set_b(p, 388, 47) + w21_b6f544_set_b(p, 389, 116) + w21_b6f544_set_b(p, 390, 109) + w21_b6f544_set_b(p, 391, 112) + w21_b6f544_set_b(p, 392, 47) + w21_b6f544_set_b(p, 393, 103) + w21_b6f544_set_b(p, 394, 115) + w21_b6f544_set_b(p, 395, 45) + w21_b6f544_set_b(p, 396, 112) + w21_b6f544_set_b(p, 397, 97) + w21_b6f544_set_b(p, 398, 116) + w21_b6f544_set_b(p, 399, 99) + w21_b6f544_set_b(p, 400, 104) + w21_b6f544_set_b(p, 401, 45) + w21_b6f544_set_b(p, 402, 108) + w21_b6f544_set_b(p, 403, 97) + w21_b6f544_set_b(p, 404, 119) + w21_b6f544_set_b(p, 405, 45) + w21_b6f544_set_b(p, 406, 114) + w21_b6f544_set_b(p, 407, 98) + w21_b6f544_set_b(p, 408, 45) + w21_b6f544_set_b(p, 409, 103) + w21_b6f544_set_b(p, 410, 115) + w21_b6f544_set_b(p, 411, 0) + w21_b6f544_set_b(p, 412, 47) + w21_b6f544_set_b(p, 413, 116) + w21_b6f544_set_b(p, 414, 109) + w21_b6f544_set_b(p, 415, 112);
fn w21_b6f544_init_c_13(p:int) -> int = w21_b6f544_set_b(p, 416, 47) + w21_b6f544_set_b(p, 417, 103) + w21_b6f544_set_b(p, 418, 115) + w21_b6f544_set_b(p, 419, 45) + w21_b6f544_set_b(p, 420, 112) + w21_b6f544_set_b(p, 421, 97) + w21_b6f544_set_b(p, 422, 116) + w21_b6f544_set_b(p, 423, 99) + w21_b6f544_set_b(p, 424, 104) + w21_b6f544_set_b(p, 425, 45) + w21_b6f544_set_b(p, 426, 108) + w21_b6f544_set_b(p, 427, 97) + w21_b6f544_set_b(p, 428, 119) + w21_b6f544_set_b(p, 429, 45) + w21_b6f544_set_b(p, 430, 114) + w21_b6f544_set_b(p, 431, 98) + w21_b6f544_set_b(p, 432, 45) + w21_b6f544_set_b(p, 433, 103) + w21_b6f544_set_b(p, 434, 115) + w21_b6f544_set_b(p, 435, 47) + w21_b6f544_set_b(p, 436, 115) + w21_b6f544_set_b(p, 437, 97) + w21_b6f544_set_b(p, 438, 109) + w21_b6f544_set_b(p, 439, 112) + w21_b6f544_set_b(p, 440, 108) + w21_b6f544_set_b(p, 441, 101) + w21_b6f544_set_b(p, 442, 46) + w21_b6f544_set_b(p, 443, 103) + w21_b6f544_set_b(p, 444, 115) + w21_b6f544_set_b(p, 445, 0) + w21_b6f544_set_b(p, 446, 47) + w21_b6f544_set_b(p, 447, 116);
fn w21_b6f544_init_c_14(p:int) -> int = w21_b6f544_set_b(p, 448, 109) + w21_b6f544_set_b(p, 449, 112) + w21_b6f544_set_b(p, 450, 47) + w21_b6f544_set_b(p, 451, 103) + w21_b6f544_set_b(p, 452, 115) + w21_b6f544_set_b(p, 453, 45) + w21_b6f544_set_b(p, 454, 112) + w21_b6f544_set_b(p, 455, 97) + w21_b6f544_set_b(p, 456, 116) + w21_b6f544_set_b(p, 457, 99) + w21_b6f544_set_b(p, 458, 104) + w21_b6f544_set_b(p, 459, 45) + w21_b6f544_set_b(p, 460, 108) + w21_b6f544_set_b(p, 461, 97) + w21_b6f544_set_b(p, 462, 119) + w21_b6f544_set_b(p, 463, 45) + w21_b6f544_set_b(p, 464, 114) + w21_b6f544_set_b(p, 465, 98) + w21_b6f544_set_b(p, 466, 45) + w21_b6f544_set_b(p, 467, 103) + w21_b6f544_set_b(p, 468, 115) + w21_b6f544_set_b(p, 469, 47) + w21_b6f544_set_b(p, 470, 114) + w21_b6f544_set_b(p, 471, 101) + w21_b6f544_set_b(p, 472, 112) + w21_b6f544_set_b(p, 473, 108) + w21_b6f544_set_b(p, 474, 46) + w21_b6f544_set_b(p, 475, 103) + w21_b6f544_set_b(p, 476, 115) + w21_b6f544_set_b(p, 477, 0) + w21_b6f544_set_b(p, 478, 102) + w21_b6f544_set_b(p, 479, 110);
fn w21_b6f544_init_c_15(p:int) -> int = w21_b6f544_set_b(p, 480, 32) + w21_b6f544_set_b(p, 481, 112) + w21_b6f544_set_b(p, 482, 111) + w21_b6f544_set_b(p, 483, 108) + w21_b6f544_set_b(p, 484, 105) + w21_b6f544_set_b(p, 485, 99) + w21_b6f544_set_b(p, 486, 121) + w21_b6f544_set_b(p, 487, 95) + w21_b6f544_set_b(p, 488, 114) + w21_b6f544_set_b(p, 489, 111) + w21_b6f544_set_b(p, 490, 117) + w21_b6f544_set_b(p, 491, 116) + w21_b6f544_set_b(p, 492, 101) + w21_b6f544_set_b(p, 493, 40) + w21_b6f544_set_b(p, 494, 114) + w21_b6f544_set_b(p, 495, 58) + w21_b6f544_set_b(p, 496, 32) + w21_b6f544_set_b(p, 497, 105) + w21_b6f544_set_b(p, 498, 110) + w21_b6f544_set_b(p, 499, 116) + w21_b6f544_set_b(p, 500, 44) + w21_b6f544_set_b(p, 501, 32) + w21_b6f544_set_b(p, 502, 100) + w21_b6f544_set_b(p, 503, 112) + w21_b6f544_set_b(p, 504, 105) + w21_b6f544_set_b(p, 505, 58) + w21_b6f544_set_b(p, 506, 32) + w21_b6f544_set_b(p, 507, 105) + w21_b6f544_set_b(p, 508, 110) + w21_b6f544_set_b(p, 509, 116) + w21_b6f544_set_b(p, 510, 44) + w21_b6f544_set_b(p, 511, 32);
fn w21_b6f544_init_c_16(p:int) -> int = w21_b6f544_set_b(p, 512, 108) + w21_b6f544_set_b(p, 513, 111) + w21_b6f544_set_b(p, 514, 115) + w21_b6f544_set_b(p, 515, 115) + w21_b6f544_set_b(p, 516, 58) + w21_b6f544_set_b(p, 517, 32) + w21_b6f544_set_b(p, 518, 105) + w21_b6f544_set_b(p, 519, 110) + w21_b6f544_set_b(p, 520, 116) + w21_b6f544_set_b(p, 521, 41) + w21_b6f544_set_b(p, 522, 32) + w21_b6f544_set_b(p, 523, 45) + w21_b6f544_set_b(p, 524, 62) + w21_b6f544_set_b(p, 525, 32) + w21_b6f544_set_b(p, 526, 105) + w21_b6f544_set_b(p, 527, 110) + w21_b6f544_set_b(p, 528, 116) + w21_b6f544_set_b(p, 529, 32) + w21_b6f544_set_b(p, 530, 61) + w21_b6f544_set_b(p, 531, 32) + w21_b6f544_set_b(p, 532, 51) + w21_b6f544_set_b(p, 533, 59) + w21_b6f544_set_b(p, 534, 10) + w21_b6f544_set_b(p, 535, 0) + w21_b6f544_set_b(p, 536, 102) + w21_b6f544_set_b(p, 537, 110) + w21_b6f544_set_b(p, 538, 32) + w21_b6f544_set_b(p, 539, 112) + w21_b6f544_set_b(p, 540, 111) + w21_b6f544_set_b(p, 541, 108) + w21_b6f544_set_b(p, 542, 105) + w21_b6f544_set_b(p, 543, 99);
fn w21_b6f544_init_c_17(p:int) -> int = w21_b6f544_set_b(p, 544, 121) + w21_b6f544_set_b(p, 545, 95) + w21_b6f544_set_b(p, 546, 114) + w21_b6f544_set_b(p, 547, 111) + w21_b6f544_set_b(p, 548, 117) + w21_b6f544_set_b(p, 549, 116) + w21_b6f544_set_b(p, 550, 101) + w21_b6f544_set_b(p, 551, 40) + w21_b6f544_set_b(p, 552, 114) + w21_b6f544_set_b(p, 553, 58) + w21_b6f544_set_b(p, 554, 32) + w21_b6f544_set_b(p, 555, 105) + w21_b6f544_set_b(p, 556, 110) + w21_b6f544_set_b(p, 557, 116) + w21_b6f544_set_b(p, 558, 44) + w21_b6f544_set_b(p, 559, 32) + w21_b6f544_set_b(p, 560, 100) + w21_b6f544_set_b(p, 561, 112) + w21_b6f544_set_b(p, 562, 105) + w21_b6f544_set_b(p, 563, 58) + w21_b6f544_set_b(p, 564, 32) + w21_b6f544_set_b(p, 565, 105) + w21_b6f544_set_b(p, 566, 110) + w21_b6f544_set_b(p, 567, 116) + w21_b6f544_set_b(p, 568, 44) + w21_b6f544_set_b(p, 569, 32) + w21_b6f544_set_b(p, 570, 108) + w21_b6f544_set_b(p, 571, 111) + w21_b6f544_set_b(p, 572, 115) + w21_b6f544_set_b(p, 573, 115) + w21_b6f544_set_b(p, 574, 58) + w21_b6f544_set_b(p, 575, 32);
fn w21_b6f544_init_c_18(p:int) -> int = w21_b6f544_set_b(p, 576, 105) + w21_b6f544_set_b(p, 577, 110) + w21_b6f544_set_b(p, 578, 116) + w21_b6f544_set_b(p, 579, 41) + w21_b6f544_set_b(p, 580, 32) + w21_b6f544_set_b(p, 581, 45) + w21_b6f544_set_b(p, 582, 62) + w21_b6f544_set_b(p, 583, 32) + w21_b6f544_set_b(p, 584, 105) + w21_b6f544_set_b(p, 585, 110) + w21_b6f544_set_b(p, 586, 116) + w21_b6f544_set_b(p, 587, 32) + w21_b6f544_set_b(p, 588, 61) + w21_b6f544_set_b(p, 589, 32) + w21_b6f544_set_b(p, 590, 40) + w21_b6f544_set_b(p, 591, 114) + w21_b6f544_set_b(p, 592, 32) + w21_b6f544_set_b(p, 593, 61) + w21_b6f544_set_b(p, 594, 61) + w21_b6f544_set_b(p, 595, 32) + w21_b6f544_set_b(p, 596, 48) + w21_b6f544_set_b(p, 597, 32) + w21_b6f544_set_b(p, 598, 38) + w21_b6f544_set_b(p, 599, 38) + w21_b6f544_set_b(p, 600, 32) + w21_b6f544_set_b(p, 601, 100) + w21_b6f544_set_b(p, 602, 112) + w21_b6f544_set_b(p, 603, 105) + w21_b6f544_set_b(p, 604, 32) + w21_b6f544_set_b(p, 605, 61) + w21_b6f544_set_b(p, 606, 61) + w21_b6f544_set_b(p, 607, 32);
fn w21_b6f544_init_c_19(p:int) -> int = w21_b6f544_set_b(p, 608, 49) + w21_b6f544_set_b(p, 609, 32) + w21_b6f544_set_b(p, 610, 38) + w21_b6f544_set_b(p, 611, 38) + w21_b6f544_set_b(p, 612, 32) + w21_b6f544_set_b(p, 613, 108) + w21_b6f544_set_b(p, 614, 111) + w21_b6f544_set_b(p, 615, 115) + w21_b6f544_set_b(p, 616, 115) + w21_b6f544_set_b(p, 617, 32) + w21_b6f544_set_b(p, 618, 62) + w21_b6f544_set_b(p, 619, 61) + w21_b6f544_set_b(p, 620, 32) + w21_b6f544_set_b(p, 621, 49) + w21_b6f544_set_b(p, 622, 53) + w21_b6f544_set_b(p, 623, 41) + w21_b6f544_set_b(p, 624, 32) + w21_b6f544_set_b(p, 625, 63) + w21_b6f544_set_b(p, 626, 32) + w21_b6f544_set_b(p, 627, 51) + w21_b6f544_set_b(p, 628, 32) + w21_b6f544_set_b(p, 629, 58) + w21_b6f544_set_b(p, 630, 32) + w21_b6f544_set_b(p, 631, 48) + w21_b6f544_set_b(p, 632, 59) + w21_b6f544_set_b(p, 633, 10) + w21_b6f544_set_b(p, 634, 0) + w21_b6f544_set_b(p, 635, 102) + w21_b6f544_set_b(p, 636, 110) + w21_b6f544_set_b(p, 637, 32) + w21_b6f544_set_b(p, 638, 112) + w21_b6f544_set_b(p, 639, 111);
fn w21_b6f544_init_c_20(p:int) -> int = w21_b6f544_set_b(p, 640, 108) + w21_b6f544_set_b(p, 641, 105) + w21_b6f544_set_b(p, 642, 99) + w21_b6f544_set_b(p, 643, 121) + w21_b6f544_set_b(p, 644, 95) + w21_b6f544_set_b(p, 645, 114) + w21_b6f544_set_b(p, 646, 111) + w21_b6f544_set_b(p, 647, 117) + w21_b6f544_set_b(p, 648, 116) + w21_b6f544_set_b(p, 649, 101) + w21_b6f544_set_b(p, 650, 40) + w21_b6f544_set_b(p, 651, 114) + w21_b6f544_set_b(p, 652, 58) + w21_b6f544_set_b(p, 653, 32) + w21_b6f544_set_b(p, 654, 105) + w21_b6f544_set_b(p, 655, 110) + w21_b6f544_set_b(p, 656, 116) + w21_b6f544_set_b(p, 657, 44) + w21_b6f544_set_b(p, 658, 32) + w21_b6f544_set_b(p, 659, 100) + w21_b6f544_set_b(p, 660, 112) + w21_b6f544_set_b(p, 661, 105) + w21_b6f544_set_b(p, 662, 58) + w21_b6f544_set_b(p, 663, 32) + w21_b6f544_set_b(p, 664, 105) + w21_b6f544_set_b(p, 665, 110) + w21_b6f544_set_b(p, 666, 116) + w21_b6f544_set_b(p, 667, 44) + w21_b6f544_set_b(p, 668, 32) + w21_b6f544_set_b(p, 669, 108) + w21_b6f544_set_b(p, 670, 111) + w21_b6f544_set_b(p, 671, 115);
fn w21_b6f544_init_c_21(p:int) -> int = w21_b6f544_set_b(p, 672, 115) + w21_b6f544_set_b(p, 673, 58) + w21_b6f544_set_b(p, 674, 32) + w21_b6f544_set_b(p, 675, 105) + w21_b6f544_set_b(p, 676, 110) + w21_b6f544_set_b(p, 677, 116) + w21_b6f544_set_b(p, 678, 41) + w21_b6f544_set_b(p, 679, 32) + w21_b6f544_set_b(p, 680, 45) + w21_b6f544_set_b(p, 681, 62) + w21_b6f544_set_b(p, 682, 32) + w21_b6f544_set_b(p, 683, 105) + w21_b6f544_set_b(p, 684, 110) + w21_b6f544_set_b(p, 685, 116) + w21_b6f544_set_b(p, 686, 32) + w21_b6f544_set_b(p, 687, 61) + w21_b6f544_set_b(p, 688, 32) + w21_b6f544_set_b(p, 689, 48) + w21_b6f544_set_b(p, 690, 59) + w21_b6f544_set_b(p, 691, 10) + w21_b6f544_set_b(p, 692, 0) + w21_b6f544_set_b(p, 693, 71) + w21_b6f544_set_b(p, 694, 83) + w21_b6f544_set_b(p, 695, 95) + w21_b6f544_set_b(p, 696, 76) + w21_b6f544_set_b(p, 697, 65) + w21_b6f544_set_b(p, 698, 87) + w21_b6f544_set_b(p, 699, 95) + w21_b6f544_set_b(p, 700, 67) + w21_b6f544_set_b(p, 701, 72) + w21_b6f544_set_b(p, 702, 69) + w21_b6f544_set_b(p, 703, 67);
fn w21_b6f544_init_c_22(p:int) -> int = w21_b6f544_set_b(p, 704, 75) + w21_b6f544_set_b(p, 705, 61) + w21_b6f544_set_b(p, 706, 80) + w21_b6f544_set_b(p, 707, 65) + w21_b6f544_set_b(p, 708, 83) + w21_b6f544_set_b(p, 709, 83) + w21_b6f544_set_b(p, 710, 0) + w21_b6f544_set_b(p, 711, 108) + w21_b6f544_set_b(p, 712, 111) + w21_b6f544_set_b(p, 713, 115) + w21_b6f544_set_b(p, 714, 115) + w21_b6f544_set_b(p, 715, 32) + w21_b6f544_set_b(p, 716, 62) + w21_b6f544_set_b(p, 717, 61) + w21_b6f544_set_b(p, 718, 32) + w21_b6f544_set_b(p, 719, 49) + w21_b6f544_set_b(p, 720, 53) + w21_b6f544_set_b(p, 721, 0) + w21_b6f544_set_b(p, 722, 86) + w21_b6f544_set_b(p, 723, 73) + w21_b6f544_set_b(p, 724, 79) + w21_b6f544_set_b(p, 725, 76) + w21_b6f544_set_b(p, 726, 65) + w21_b6f544_set_b(p, 727, 84) + w21_b6f544_set_b(p, 728, 73) + w21_b6f544_set_b(p, 729, 79) + w21_b6f544_set_b(p, 730, 78) + w21_b6f544_set_b(p, 731, 32) + w21_b6f544_set_b(p, 732, 108) + w21_b6f544_set_b(p, 733, 97) + w21_b6f544_set_b(p, 734, 119) + w21_b6f544_set_b(p, 735, 58);
fn w21_b6f544_init_c_23(p:int) -> int = w21_b6f544_set_b(p, 736, 114) + w21_b6f544_set_b(p, 737, 117) + w21_b6f544_set_b(p, 738, 95) + w21_b6f544_set_b(p, 739, 100) + w21_b6f544_set_b(p, 740, 112) + w21_b6f544_set_b(p, 741, 105) + w21_b6f544_set_b(p, 742, 95) + w21_b6f544_set_b(p, 743, 98) + w21_b6f544_set_b(p, 744, 121) + w21_b6f544_set_b(p, 745, 112) + w21_b6f544_set_b(p, 746, 97) + w21_b6f544_set_b(p, 747, 115) + w21_b6f544_set_b(p, 748, 115) + w21_b6f544_set_b(p, 749, 95) + w21_b6f544_set_b(p, 750, 109) + w21_b6f544_set_b(p, 751, 97) + w21_b6f544_set_b(p, 752, 110) + w21_b6f544_set_b(p, 753, 100) + w21_b6f544_set_b(p, 754, 97) + w21_b6f544_set_b(p, 755, 116) + w21_b6f544_set_b(p, 756, 111) + w21_b6f544_set_b(p, 757, 114) + w21_b6f544_set_b(p, 758, 121) + w21_b6f544_set_b(p, 759, 0) + w21_b6f544_set_b(p, 760, 71) + w21_b6f544_set_b(p, 761, 83) + w21_b6f544_set_b(p, 762, 95) + w21_b6f544_set_b(p, 763, 80) + w21_b6f544_set_b(p, 764, 65) + w21_b6f544_set_b(p, 765, 84) + w21_b6f544_set_b(p, 766, 67) + w21_b6f544_set_b(p, 767, 72);
fn w21_b6f544_init_c_24(p:int) -> int = w21_b6f544_set_b(p, 768, 61) + w21_b6f544_set_b(p, 769, 82) + w21_b6f544_set_b(p, 770, 79) + w21_b6f544_set_b(p, 771, 76) + w21_b6f544_set_b(p, 772, 76) + w21_b6f544_set_b(p, 773, 66) + w21_b6f544_set_b(p, 774, 65) + w21_b6f544_set_b(p, 775, 67) + w21_b6f544_set_b(p, 776, 75) + w21_b6f544_set_b(p, 777, 32) + w21_b6f544_set_b(p, 778, 114) + w21_b6f544_set_b(p, 779, 101) + w21_b6f544_set_b(p, 780, 97) + w21_b6f544_set_b(p, 781, 115) + w21_b6f544_set_b(p, 782, 111) + w21_b6f544_set_b(p, 783, 110) + w21_b6f544_set_b(p, 784, 61) + w21_b6f544_set_b(p, 785, 108) + w21_b6f544_set_b(p, 786, 97) + w21_b6f544_set_b(p, 787, 119) + w21_b6f544_set_b(p, 788, 95) + w21_b6f544_set_b(p, 789, 109) + w21_b6f544_set_b(p, 790, 97) + w21_b6f544_set_b(p, 791, 110) + w21_b6f544_set_b(p, 792, 105) + w21_b6f544_set_b(p, 793, 102) + w21_b6f544_set_b(p, 794, 101) + w21_b6f544_set_b(p, 795, 115) + w21_b6f544_set_b(p, 796, 116) + w21_b6f544_set_b(p, 797, 0) + w21_b6f544_set_b(p, 798, 84) + w21_b6f544_set_b(p, 799, 69);
fn w21_b6f544_init_c_25(p:int) -> int = w21_b6f544_set_b(p, 800, 83) + w21_b6f544_set_b(p, 801, 84) + w21_b6f544_set_b(p, 802, 95) + w21_b6f544_set_b(p, 803, 71) + w21_b6f544_set_b(p, 804, 83) + w21_b6f544_set_b(p, 805, 95) + w21_b6f544_set_b(p, 806, 80) + w21_b6f544_set_b(p, 807, 65) + w21_b6f544_set_b(p, 808, 84) + w21_b6f544_set_b(p, 809, 67) + w21_b6f544_set_b(p, 810, 72) + w21_b6f544_set_b(p, 811, 95) + w21_b6f544_set_b(p, 812, 76) + w21_b6f544_set_b(p, 813, 65) + w21_b6f544_set_b(p, 814, 87) + w21_b6f544_set_b(p, 815, 95) + w21_b6f544_set_b(p, 816, 82) + w21_b6f544_set_b(p, 817, 79) + w21_b6f544_set_b(p, 818, 76) + w21_b6f544_set_b(p, 819, 76) + w21_b6f544_set_b(p, 820, 66) + w21_b6f544_set_b(p, 821, 65) + w21_b6f544_set_b(p, 822, 67) + w21_b6f544_set_b(p, 823, 75) + w21_b6f544_set_b(p, 824, 61) + w21_b6f544_set_b(p, 825, 80) + w21_b6f544_set_b(p, 826, 65) + w21_b6f544_set_b(p, 827, 83) + w21_b6f544_set_b(p, 828, 83) + w21_b6f544_set_b(p, 829, 32) + w21_b6f544_set_b(p, 830, 112) + w21_b6f544_set_b(p, 831, 111);
fn w21_b6f544_init_c_26(p:int) -> int = w21_b6f544_set_b(p, 832, 115) + w21_b6f544_set_b(p, 833, 61) + w21_b6f544_set_b(p, 834, 112) + w21_b6f544_set_b(p, 835, 101) + w21_b6f544_set_b(p, 836, 114) + w21_b6f544_set_b(p, 837, 115) + w21_b6f544_set_b(p, 838, 105) + w21_b6f544_set_b(p, 839, 115) + w21_b6f544_set_b(p, 840, 116) + w21_b6f544_set_b(p, 841, 101) + w21_b6f544_set_b(p, 842, 100) + w21_b6f544_set_b(p, 843, 32) + w21_b6f544_set_b(p, 844, 110) + w21_b6f544_set_b(p, 845, 101) + w21_b6f544_set_b(p, 846, 103) + w21_b6f544_set_b(p, 847, 61) + w21_b6f544_set_b(p, 848, 114) + w21_b6f544_set_b(p, 849, 111) + w21_b6f544_set_b(p, 850, 108) + w21_b6f544_set_b(p, 851, 108) + w21_b6f544_set_b(p, 852, 98) + w21_b6f544_set_b(p, 853, 97) + w21_b6f544_set_b(p, 854, 99) + w21_b6f544_set_b(p, 855, 107) + w21_b6f544_set_b(p, 856, 95) + w21_b6f544_set_b(p, 857, 98) + w21_b6f544_set_b(p, 858, 121) + w21_b6f544_set_b(p, 859, 116) + w21_b6f544_set_b(p, 860, 101) + w21_b6f544_set_b(p, 861, 95) + w21_b6f544_set_b(p, 862, 101) + w21_b6f544_set_b(p, 863, 120);
fn w21_b6f544_init_c_27(p:int) -> int = w21_b6f544_set_b(p, 864, 97) + w21_b6f544_set_b(p, 865, 99) + w21_b6f544_set_b(p, 866, 116) + w21_b6f544_set_b(p, 867, 32) + w21_b6f544_set_b(p, 868, 115) + w21_b6f544_set_b(p, 869, 104) + w21_b6f544_set_b(p, 870, 97) + w21_b6f544_set_b(p, 871, 50) + w21_b6f544_set_b(p, 872, 53) + w21_b6f544_set_b(p, 873, 54) + w21_b6f544_set_b(p, 874, 61) + w21_b6f544_set_b(p, 875, 0) + w21_b6f544_set_b(p, 876, 10) + w21_b6f544_set_b(p, 877, 0) + w21_b6f544_set_b(p, 878, 70) + w21_b6f544_set_b(p, 879, 65) + w21_b6f544_set_b(p, 880, 73) + w21_b6f544_set_b(p, 881, 76) + w21_b6f544_set_b(p, 882, 58) + w21_b6f544_set_b(p, 883, 32) + w21_b6f544_set_b(p, 884, 112) + w21_b6f544_set_b(p, 885, 111) + w21_b6f544_set_b(p, 886, 115) + w21_b6f544_set_b(p, 887, 105) + w21_b6f544_set_b(p, 888, 116) + w21_b6f544_set_b(p, 889, 105) + w21_b6f544_set_b(p, 890, 118) + w21_b6f544_set_b(p, 891, 101) + w21_b6f544_set_b(p, 892, 32) + w21_b6f544_set_b(p, 893, 45) + w21_b6f544_set_b(p, 894, 45) + w21_b6f544_set_b(p, 895, 108);
fn w21_b6f544_init_c_28(p:int) -> int = w21_b6f544_set_b(p, 896, 97) + w21_b6f544_set_b(p, 897, 119) + w21_b6f544_set_b(p, 898, 32) + w21_b6f544_set_b(p, 899, 112) + w21_b6f544_set_b(p, 900, 97) + w21_b6f544_set_b(p, 901, 116) + w21_b6f544_set_b(p, 902, 99) + w21_b6f544_set_b(p, 903, 104) + w21_b6f544_set_b(p, 904, 32) + w21_b6f544_set_b(p, 905, 102) + w21_b6f544_set_b(p, 906, 97) + w21_b6f544_set_b(p, 907, 105) + w21_b6f544_set_b(p, 908, 108) + w21_b6f544_set_b(p, 909, 101) + w21_b6f544_set_b(p, 910, 100) + w21_b6f544_set_b(p, 911, 10) + w21_b6f544_set_b(p, 912, 0) + w21_b6f544_set_b(p, 913, 70) + w21_b6f544_set_b(p, 914, 65) + w21_b6f544_set_b(p, 915, 73) + w21_b6f544_set_b(p, 916, 76) + w21_b6f544_set_b(p, 917, 58) + w21_b6f544_set_b(p, 918, 32) + w21_b6f544_set_b(p, 919, 101) + w21_b6f544_set_b(p, 920, 120) + w21_b6f544_set_b(p, 921, 112) + w21_b6f544_set_b(p, 922, 101) + w21_b6f544_set_b(p, 923, 99) + w21_b6f544_set_b(p, 924, 116) + w21_b6f544_set_b(p, 925, 101) + w21_b6f544_set_b(p, 926, 100) + w21_b6f544_set_b(p, 927, 32);
fn w21_b6f544_init_c_29(p:int) -> int = w21_b6f544_set_b(p, 928, 110) + w21_b6f544_set_b(p, 929, 111) + w21_b6f544_set_b(p, 930, 110) + w21_b6f544_set_b(p, 931, 45) + w21_b6f544_set_b(p, 932, 122) + w21_b6f544_set_b(p, 933, 101) + w21_b6f544_set_b(p, 934, 114) + w21_b6f544_set_b(p, 935, 111) + w21_b6f544_set_b(p, 936, 32) + w21_b6f544_set_b(p, 937, 101) + w21_b6f544_set_b(p, 938, 120) + w21_b6f544_set_b(p, 939, 105) + w21_b6f544_set_b(p, 940, 116) + w21_b6f544_set_b(p, 941, 32) + w21_b6f544_set_b(p, 942, 99) + w21_b6f544_set_b(p, 943, 111) + w21_b6f544_set_b(p, 944, 100) + w21_b6f544_set_b(p, 945, 101) + w21_b6f544_set_b(p, 946, 32) + w21_b6f544_set_b(p, 947, 111) + w21_b6f544_set_b(p, 948, 110) + w21_b6f544_set_b(p, 949, 32) + w21_b6f544_set_b(p, 950, 118) + w21_b6f544_set_b(p, 951, 105) + w21_b6f544_set_b(p, 952, 111) + w21_b6f544_set_b(p, 953, 108) + w21_b6f544_set_b(p, 954, 97) + w21_b6f544_set_b(p, 955, 116) + w21_b6f544_set_b(p, 956, 105) + w21_b6f544_set_b(p, 957, 110) + w21_b6f544_set_b(p, 958, 103) + w21_b6f544_set_b(p, 959, 32);
fn w21_b6f544_init_c_30(p:int) -> int = w21_b6f544_set_b(p, 960, 45) + w21_b6f544_set_b(p, 961, 45) + w21_b6f544_set_b(p, 962, 108) + w21_b6f544_set_b(p, 963, 97) + w21_b6f544_set_b(p, 964, 119) + w21_b6f544_set_b(p, 965, 32) + w21_b6f544_set_b(p, 966, 109) + w21_b6f544_set_b(p, 967, 97) + w21_b6f544_set_b(p, 968, 110) + w21_b6f544_set_b(p, 969, 105) + w21_b6f544_set_b(p, 970, 102) + w21_b6f544_set_b(p, 971, 101) + w21_b6f544_set_b(p, 972, 115) + w21_b6f544_set_b(p, 973, 116) + w21_b6f544_set_b(p, 974, 10) + w21_b6f544_set_b(p, 975, 0) + w21_b6f544_set_b(p, 976, 70) + w21_b6f544_set_b(p, 977, 65) + w21_b6f544_set_b(p, 978, 73) + w21_b6f544_set_b(p, 979, 76) + w21_b6f544_set_b(p, 980, 58) + w21_b6f544_set_b(p, 981, 32) + w21_b6f544_set_b(p, 982, 116) + w21_b6f544_set_b(p, 983, 97) + w21_b6f544_set_b(p, 984, 114) + w21_b6f544_set_b(p, 985, 103) + w21_b6f544_set_b(p, 986, 101) + w21_b6f544_set_b(p, 987, 116) + w21_b6f544_set_b(p, 988, 32) + w21_b6f544_set_b(p, 989, 102) + w21_b6f544_set_b(p, 990, 105) + w21_b6f544_set_b(p, 991, 108);
fn w21_b6f544_init_c_31(p:int) -> int = w21_b6f544_set_b(p, 992, 101) + w21_b6f544_set_b(p, 993, 32) + w21_b6f544_set_b(p, 994, 110) + w21_b6f544_set_b(p, 995, 111) + w21_b6f544_set_b(p, 996, 116) + w21_b6f544_set_b(p, 997, 32) + w21_b6f544_set_b(p, 998, 114) + w21_b6f544_set_b(p, 999, 111) + w21_b6f544_set_b(p, 1000, 108) + w21_b6f544_set_b(p, 1001, 108) + w21_b6f544_set_b(p, 1002, 101) + w21_b6f544_set_b(p, 1003, 100) + w21_b6f544_set_b(p, 1004, 32) + w21_b6f544_set_b(p, 1005, 98) + w21_b6f544_set_b(p, 1006, 97) + w21_b6f544_set_b(p, 1007, 99) + w21_b6f544_set_b(p, 1008, 107) + w21_b6f544_set_b(p, 1009, 32) + w21_b6f544_set_b(p, 1010, 98) + w21_b6f544_set_b(p, 1011, 121) + w21_b6f544_set_b(p, 1012, 116) + w21_b6f544_set_b(p, 1013, 101) + w21_b6f544_set_b(p, 1014, 45) + w21_b6f544_set_b(p, 1015, 102) + w21_b6f544_set_b(p, 1016, 111) + w21_b6f544_set_b(p, 1017, 114) + w21_b6f544_set_b(p, 1018, 45) + w21_b6f544_set_b(p, 1019, 98) + w21_b6f544_set_b(p, 1020, 121) + w21_b6f544_set_b(p, 1021, 116) + w21_b6f544_set_b(p, 1022, 101) + w21_b6f544_set_b(p, 1023, 10);
fn w21_b6f544_init_c_32(p:int) -> int = w21_b6f544_set_b(p, 1024, 0) + w21_b6f544_set_b(p, 1025, 70) + w21_b6f544_set_b(p, 1026, 65) + w21_b6f544_set_b(p, 1027, 73) + w21_b6f544_set_b(p, 1028, 76) + w21_b6f544_set_b(p, 1029, 58) + w21_b6f544_set_b(p, 1030, 32) + w21_b6f544_set_b(p, 1031, 109) + w21_b6f544_set_b(p, 1032, 105) + w21_b6f544_set_b(p, 1033, 115) + w21_b6f544_set_b(p, 1034, 115) + w21_b6f544_set_b(p, 1035, 105) + w21_b6f544_set_b(p, 1036, 110) + w21_b6f544_set_b(p, 1037, 103) + w21_b6f544_set_b(p, 1038, 32) + w21_b6f544_set_b(p, 1039, 86) + w21_b6f544_set_b(p, 1040, 73) + w21_b6f544_set_b(p, 1041, 79) + w21_b6f544_set_b(p, 1042, 76) + w21_b6f544_set_b(p, 1043, 65) + w21_b6f544_set_b(p, 1044, 84) + w21_b6f544_set_b(p, 1045, 73) + w21_b6f544_set_b(p, 1046, 79) + w21_b6f544_set_b(p, 1047, 78) + w21_b6f544_set_b(p, 1048, 47) + w21_b6f544_set_b(p, 1049, 82) + w21_b6f544_set_b(p, 1050, 79) + w21_b6f544_set_b(p, 1051, 76) + w21_b6f544_set_b(p, 1052, 76) + w21_b6f544_set_b(p, 1053, 66) + w21_b6f544_set_b(p, 1054, 65) + w21_b6f544_set_b(p, 1055, 67);
fn w21_b6f544_init_c_33(p:int) -> int = w21_b6f544_set_b(p, 1056, 75) + w21_b6f544_set_b(p, 1057, 32) + w21_b6f544_set_b(p, 1058, 100) + w21_b6f544_set_b(p, 1059, 105) + w21_b6f544_set_b(p, 1060, 97) + w21_b6f544_set_b(p, 1061, 103) + w21_b6f544_set_b(p, 1062, 110) + w21_b6f544_set_b(p, 1063, 111) + w21_b6f544_set_b(p, 1064, 115) + w21_b6f544_set_b(p, 1065, 116) + w21_b6f544_set_b(p, 1066, 105) + w21_b6f544_set_b(p, 1067, 99) + w21_b6f544_set_b(p, 1068, 32) + w21_b6f544_set_b(p, 1069, 111) + w21_b6f544_set_b(p, 1070, 110) + w21_b6f544_set_b(p, 1071, 32) + w21_b6f544_set_b(p, 1072, 45) + w21_b6f544_set_b(p, 1073, 45) + w21_b6f544_set_b(p, 1074, 108) + w21_b6f544_set_b(p, 1075, 97) + w21_b6f544_set_b(p, 1076, 119) + w21_b6f544_set_b(p, 1077, 10) + w21_b6f544_set_b(p, 1078, 0);
fn w21_b6f544_init_g_0(p:int) -> int = w21_b6f544_init_c_0(p) + w21_b6f544_init_c_1(p) + w21_b6f544_init_c_2(p) + w21_b6f544_init_c_3(p) + w21_b6f544_init_c_4(p) + w21_b6f544_init_c_5(p) + w21_b6f544_init_c_6(p) + w21_b6f544_init_c_7(p) + w21_b6f544_init_c_8(p) + w21_b6f544_init_c_9(p) + w21_b6f544_init_c_10(p) + w21_b6f544_init_c_11(p) + w21_b6f544_init_c_12(p) + w21_b6f544_init_c_13(p) + w21_b6f544_init_c_14(p) + w21_b6f544_init_c_15(p);
fn w21_b6f544_init_g_1(p:int) -> int = w21_b6f544_init_c_16(p) + w21_b6f544_init_c_17(p) + w21_b6f544_init_c_18(p) + w21_b6f544_init_c_19(p) + w21_b6f544_init_c_20(p) + w21_b6f544_init_c_21(p) + w21_b6f544_init_c_22(p) + w21_b6f544_init_c_23(p) + w21_b6f544_init_c_24(p) + w21_b6f544_init_c_25(p) + w21_b6f544_init_c_26(p) + w21_b6f544_init_c_27(p) + w21_b6f544_init_c_28(p) + w21_b6f544_init_c_29(p) + w21_b6f544_init_c_30(p) + w21_b6f544_init_c_31(p);
fn w21_b6f544_init_g_2(p:int) -> int = w21_b6f544_init_c_32(p) + w21_b6f544_init_c_33(p);
fn w21_b6f544_init_pool(p:int) -> int = w21_b6f544_init_g_0(p) + w21_b6f544_init_g_1(p) + w21_b6f544_init_g_2(p);

fn get_sha(ctx:int, target:int, dst:int) -> int =
  let pool = w21_b6f544_rd_u64(ctx, 0) in
  let argv = w21_b6f544_rd_u64(ctx, 32) in
  let st = w21_b6f544_rd_u64(ctx, 8) in
  let u = w21_b6f544_wr_u64(argv, 0, pool + 118) + w21_b6f544_wr_u64(argv, 8, pool + 176) + w21_b6f544_wr_u64(argv, 16, target) + w21_b6f544_wr_u64(argv, 24, 0) in
  let rc = run_ctx(ctx + u * 0) in
  let c = w21_b6f544_mem_cpy(dst, w21_b6f544_rd_u64(ctx, 48) + rc * 0, 64, st + 64) in
  64 + c * 0;

effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = w21_b6f544_init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 12288 in
  let pfd = mem + 16384 in
  let wstat = mem + 16416 in
  let argv = mem + 16448 in
  let envp = mem + 16576 in
  let out_b = mem + 20480 in
  let t_buf = mem + 90112 in
  let pre_sha = mem + 106496 in
  let post_sha = mem + 106752 in
  let uc = w21_b6f544_wr_u64(ctx, 0, pool) + w21_b6f544_wr_u64(ctx, 8, st) + w21_b6f544_wr_u64(ctx, 16, pfd) + w21_b6f544_wr_u64(ctx, 24, wstat) + w21_b6f544_wr_u64(ctx, 32, argv) + w21_b6f544_wr_u64(ctx, 40, envp) + w21_b6f544_wr_u64(ctx, 48, out_b) + w21_b6f544_wr_u64(ctx, 56, 65536) + w21_b6f544_wr_u64(ctx, 64, 0) + w21_b6f544_wr_u64(ctx, 72, 0) + w21_b6f544_wr_u64(ctx, 80, 0) + w21_b6f544_wr_u64(ctx, 88, 0) in
  let uenv = w21_b6f544_wr_u64(envp, 0, pool + 10) + w21_b6f544_wr_u64(envp, 8, 0) in
  let mk = sys_mkdir(pool + 388 + (uc + uenv) * 0, 493) in
  let target = pool + 412 + mk * 0 in
  let repl = pool + 446 in
  let w0 = w23_gs_test_patch_law_rollback_b6f544_write_file(target, pool + 478, 57) in
  let w1 = w23_gs_test_patch_law_rollback_b6f544_write_file(repl, pool + 536, 98) in
  let uav1 = w21_b6f544_wr_u64(argv, 0, pool + 0) + w21_b6f544_wr_u64(argv, 8, pool + 76) + w21_b6f544_wr_u64(argv, 16, target) + w21_b6f544_wr_u64(argv, 24, pool + 191) + w21_b6f544_wr_u64(argv, 32, repl) + w21_b6f544_wr_u64(argv, 40, pool + 185) + w21_b6f544_wr_u64(argv, 48, pool + 204) + w21_b6f544_wr_u64(argv, 56, 0) in
  let rc1 = run_ctx(ctx + (w0 + w1 + uav1) * 0) in
  let ok_lp = w21_b6f544_has_tok(ctx, pool + 693, 17) in
  let tlen = w23_gs_test_patch_law_rollback_b6f544_read_file(target, t_buf, 16384, st) in
  let ok_l15 = w23_gs_test_patch_law_rollback_b6f544_find_sub(t_buf, tlen, pool + 711, 10, st + 64) in
  rc1 != 0 || ok_lp < 0 || ok_l15 < 0 ? w21_b6f544_fail_msg(pool + 878, 1) :
  let pre_n = get_sha(ctx, target, pre_sha) in
  let w2 = w23_gs_test_patch_law_rollback_b6f544_write_file(repl + pre_n * 0, pool + 635, 57) in
  let uav2 = w21_b6f544_wr_u64(argv, 0, pool + 0 + w2 * 0) + w21_b6f544_wr_u64(argv, 8, pool + 76) + w21_b6f544_wr_u64(argv, 16, target) + w21_b6f544_wr_u64(argv, 24, pool + 191) + w21_b6f544_wr_u64(argv, 32, repl) + w21_b6f544_wr_u64(argv, 40, pool + 185) + w21_b6f544_wr_u64(argv, 48, pool + 289) + w21_b6f544_wr_u64(argv, 56, 0) in
  let rc2 = run_ctx(ctx + uav2 * 0) in
  let ok_v = w21_b6f544_has_tok(ctx, pool + 722, 37) in
  let ok_rb = w21_b6f544_has_tok(ctx, pool + 760, 37) in
  let post_n = get_sha(ctx + (ok_v + ok_rb) * 0, target, post_sha) in
  let u_rm1 = sys_unlink(target + post_n * 0) in
  let u_rm2 = sys_unlink(repl + u_rm1 * 0) in
  let u_rm3 = sys_rmdir(pool + 388 + u_rm2 * 0) in
  rc2 == 0 ? w21_b6f544_fail_msg(pool + 913 + (post_n + u_rm3) * 0, 1) :
  let sha_eq = w21_b6f544_mem_eq(pre_sha, post_sha + (post_n + u_rm3) * 0, 64, st + 64) in
  sha_eq == 0 ? w21_b6f544_fail_msg(pool + 976, 1) :
  ok_v < 0 || ok_rb < 0 ? w21_b6f544_fail_msg(pool + 1025, 1) :
  let o0 = w21_b6f544_emit_cstr(1, pool + 798) in
  let o1 = sys_write(1, post_sha + o0 * 0, 64) in
  let o2 = w21_b6f544_emit_cstr(1, pool + 876 + o1 * 0) in
  sys_exit(0 + o2 * 0);
