import "std/slice.gs"
import "std/arena.gs"


// Migrated onto std/kit (--dep std/arena.gs: k_get_u32_le, k_put_u32_le, k_get_u64_le, k_put_u64_le)
effect(mmap) fn cpy_step(acc:int, i:int, st:int) -> int =
  let src = k_get_u64_le(st, 0) in
  let dst = k_get_u64_le(st, 8) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

effect(mmap) fn mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = k_put_u64_le(tmp, 0, src) + k_put_u64_le(tmp, 8, dst) in
  iterate(cpy_step, n + u * 0, 0, tmp);

effect(mmap) fn eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let a = k_get_u64_le(st, 0) in
  let b = k_get_u64_le(st, 8) in
  buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

effect(mmap) fn mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  let u = k_put_u64_le(tmp, 0, a) + k_put_u64_le(tmp, 8, b) in
  iterate(eq_step, n + u * 0, 1, tmp);

effect(mmap) fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = k_get_u64_le(st, 0) in
  let hlen = k_get_u64_le(st, 8) in
  let ndl = k_get_u64_le(st, 16) in
  let nlen = k_get_u64_le(st, 24) in
  let off = k_get_u64_le(st, 32) in
  let pos = k_get_u64_le(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = k_put_u64_le(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, pos + 1) in
    acc + u * 0
  );

effect(mmap) fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = k_put_u64_le(st, 0, hay) + k_put_u64_le(st, 8, hlen) + k_put_u64_le(st, 16, ndl) + k_put_u64_le(st, 24, nlen) + k_put_u64_le(st, 32, 0) + k_put_u64_le(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);

effect(mmap) fn count_sub_step(acc:int, i:int, st:int) -> int =
  let done = k_get_u64_le(st, 48) in
  done != 0 ? acc :
  let hay = k_get_u64_le(st, 0) in
  let hlen = k_get_u64_le(st, 8) in
  let ndl = k_get_u64_le(st, 16) in
  let nlen = k_get_u64_le(st, 24) in
  let cur = k_get_u64_le(st, 56) in
  cur + nlen > hlen ? (let u = k_put_u64_le(st, 48, 1) in acc + u * 0) :
  let p = find_sub(hay + cur, hlen - cur, ndl, nlen, st) in
  p < 0 ? (let u = k_put_u64_le(st, 48, 1) in acc + u * 0) :
  let u = k_put_u64_le(st, 56, cur + p + nlen) in
  acc + 1 + u * 0;

effect(mmap) fn count_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  let u0 = k_put_u64_le(st, 48, 0) + k_put_u64_le(st, 56, 0) + k_put_u64_le(st, 0, hay) + k_put_u64_le(st, 8, hlen) + k_put_u64_le(st, 16, ndl) + k_put_u64_le(st, 24, nlen) in
  iterate(count_sub_step, 32 + u0 * 0, 0, st);

effect(mmap) fn fmt_digits_step(acc:int, i:int, st:int) -> int =
  let v = k_get_u64_le(st, 16) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 32 + (acc & 31), 48 + d) in
  let u = k_put_u64_le(st, 16, v / 10) in
  (acc + 1) + (w + u) * 0;

effect(mmap) fn rev_digits_step(acc:int, i:int, st:int) -> int =
  let cnt = k_get_u64_le(st, 24) in
  let c = buf_byte(st, 32 + (cnt - 1 - i)) in
  let w = buf_set_byte(st, 64 + i, c) in
  acc + w * 0 + 1;

effect(fs_rw, mmap) fn emit_u64(fd:int, st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(fd, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = k_put_u64_le(st, 16, sz) in
  let cnt = iterate(fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = k_put_u64_le(st, 24, cnt) in
  let u2 = iterate(rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(fd, st + u2 * 0 + 64, cnt) in
  0 + r * 0;

effect(fs_rw) fn emit_cstr(fd:int, s:int) -> int =
  let n = bslice_cstr_len(s, 4096) in
  sys_write(fd, s, n);

effect(fs_ro, mmap) fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = k_get_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = k_get_u64_le(st, 8) in
  let dst = k_get_u64_le(st, 16) in
  let cap = k_get_u64_le(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = k_put_u64_le(st, 0, 1) in acc + u * 0) :
  acc + n;

effect(mmap) fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = k_put_u64_le(st, 0, 0) + k_put_u64_le(st, 8, fd) + k_put_u64_le(st, 16, dst) + k_put_u64_le(st, 24, cap) in
  iterate(read_all_step, 256 + u * 0, 0, st);

effect(fs_ro, mmap) fn read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let n = read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

effect(fs_ro, fs_rw) fn write_file(path:int, src:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let w = len > 0 ? sys_write(fd, src, len) : 0 in
  let c = sys_close(fd + w * 0) in
  w + c * 0;

effect(proc, fs_ro, fs_rw, mmap) fn run_ctx(ctx:int) -> int =
  let st = k_get_u64_le(ctx, 8) in
  let pfd = k_get_u64_le(ctx, 16) in
  let wstat = k_get_u64_le(ctx, 24) in
  let argv = k_get_u64_le(ctx, 32) in
  let envp0 = k_get_u64_le(ctx, 88) in
  let envp = envp0 != 0 ? envp0 : k_get_u64_le(ctx, 40) in
  let out_b = k_get_u64_le(ctx, 48) in
  let out_cap = k_get_u64_le(ctx, 56) in
  let in_b = k_get_u64_le(ctx, 64) in
  let in_len = k_get_u64_le(ctx, 72) in
  let cwd_opt = k_get_u64_le(ctx, 80) in
  let argv0 = k_get_u64_le(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + r0 * 0 + 8, 0) : (0 + r0 * 0) in
  let pr = k_get_u32_le(pfd + (r0 + r1) * 0, 0) in
  let pw = k_get_u32_le(pfd + (r0 + r1) * 0, 4) in
  let ir = in_len > 0 ? k_get_u32_le(pfd + (r0 + r1) * 0, 8) : (0 - 1) in
  let iw = in_len > 0 ? k_get_u32_le(pfd + (r0 + r1) * 0, 12) : (0 - 1) in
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
    let n = read_all_fd(pr + c3 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = k_get_u32_le(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = k_put_u64_le(ctx, 96, n) + k_put_u64_le(ctx, 104, rc) in
    rc + u * 0
  );

effect(fs_rw) fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

effect(mmap) fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(k_get_u64_le(ctx, 48), k_get_u64_le(ctx, 96), tok, tlen, k_get_u64_le(ctx, 8) + 64);
/// Stores byte value v at offset off inside static benchmark pool buffer p.
fn w21_0ad3d6_set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
/// Initializes embedded script pool byte chunk 0 inside buffer p.
fn w21_0ad3d6_init_c_0(p:int) -> int = w21_0ad3d6_set_b(p, 0, 47) + w21_0ad3d6_set_b(p, 1, 115) + w21_0ad3d6_set_b(p, 2, 114) + w21_0ad3d6_set_b(p, 3, 118) + w21_0ad3d6_set_b(p, 4, 47) + w21_0ad3d6_set_b(p, 5, 112) + w21_0ad3d6_set_b(p, 6, 114) + w21_0ad3d6_set_b(p, 7, 111) + w21_0ad3d6_set_b(p, 8, 106) + w21_0ad3d6_set_b(p, 9, 101) + w21_0ad3d6_set_b(p, 10, 99) + w21_0ad3d6_set_b(p, 11, 116) + w21_0ad3d6_set_b(p, 12, 115) + w21_0ad3d6_set_b(p, 13, 47) + w21_0ad3d6_set_b(p, 14, 103) + w21_0ad3d6_set_b(p, 15, 115) + w21_0ad3d6_set_b(p, 16, 45) + w21_0ad3d6_set_b(p, 17, 99) + w21_0ad3d6_set_b(p, 18, 111) + w21_0ad3d6_set_b(p, 19, 100) + w21_0ad3d6_set_b(p, 20, 101) + w21_0ad3d6_set_b(p, 21, 0) + w21_0ad3d6_set_b(p, 22, 47) + w21_0ad3d6_set_b(p, 23, 115) + w21_0ad3d6_set_b(p, 24, 114) + w21_0ad3d6_set_b(p, 25, 118) + w21_0ad3d6_set_b(p, 26, 47) + w21_0ad3d6_set_b(p, 27, 112) + w21_0ad3d6_set_b(p, 28, 114) + w21_0ad3d6_set_b(p, 29, 111) + w21_0ad3d6_set_b(p, 30, 106) + w21_0ad3d6_set_b(p, 31, 101);
/// Initializes embedded script pool byte chunk 1 inside buffer p.
fn w21_0ad3d6_init_c_1(p:int) -> int = w21_0ad3d6_set_b(p, 32, 99) + w21_0ad3d6_set_b(p, 33, 116) + w21_0ad3d6_set_b(p, 34, 115) + w21_0ad3d6_set_b(p, 35, 47) + w21_0ad3d6_set_b(p, 36, 103) + w21_0ad3d6_set_b(p, 37, 115) + w21_0ad3d6_set_b(p, 38, 45) + w21_0ad3d6_set_b(p, 39, 99) + w21_0ad3d6_set_b(p, 40, 111) + w21_0ad3d6_set_b(p, 41, 100) + w21_0ad3d6_set_b(p, 42, 101) + w21_0ad3d6_set_b(p, 43, 47) + w21_0ad3d6_set_b(p, 44, 105) + w21_0ad3d6_set_b(p, 45, 110) + w21_0ad3d6_set_b(p, 46, 116) + w21_0ad3d6_set_b(p, 47, 101) + w21_0ad3d6_set_b(p, 48, 103) + w21_0ad3d6_set_b(p, 49, 114) + w21_0ad3d6_set_b(p, 50, 97) + w21_0ad3d6_set_b(p, 51, 116) + w21_0ad3d6_set_b(p, 52, 105) + w21_0ad3d6_set_b(p, 53, 111) + w21_0ad3d6_set_b(p, 54, 110) + w21_0ad3d6_set_b(p, 55, 47) + w21_0ad3d6_set_b(p, 56, 110) + w21_0ad3d6_set_b(p, 57, 97) + w21_0ad3d6_set_b(p, 58, 116) + w21_0ad3d6_set_b(p, 59, 105) + w21_0ad3d6_set_b(p, 60, 118) + w21_0ad3d6_set_b(p, 61, 101) + w21_0ad3d6_set_b(p, 62, 45) + w21_0ad3d6_set_b(p, 63, 109);
/// Initializes embedded script pool byte chunk 2 inside buffer p.
fn w21_0ad3d6_init_c_2(p:int) -> int = w21_0ad3d6_set_b(p, 64, 99) + w21_0ad3d6_set_b(p, 65, 112) + w21_0ad3d6_set_b(p, 66, 45) + w21_0ad3d6_set_b(p, 67, 122) + w21_0ad3d6_set_b(p, 68, 101) + w21_0ad3d6_set_b(p, 69, 114) + w21_0ad3d6_set_b(p, 70, 111) + w21_0ad3d6_set_b(p, 71, 45) + w21_0ad3d6_set_b(p, 72, 108) + w21_0ad3d6_set_b(p, 73, 105) + w21_0ad3d6_set_b(p, 74, 98) + w21_0ad3d6_set_b(p, 75, 99) + w21_0ad3d6_set_b(p, 76, 47) + w21_0ad3d6_set_b(p, 77, 103) + w21_0ad3d6_set_b(p, 78, 115) + w21_0ad3d6_set_b(p, 79, 45) + w21_0ad3d6_set_b(p, 80, 109) + w21_0ad3d6_set_b(p, 81, 99) + w21_0ad3d6_set_b(p, 82, 112) + w21_0ad3d6_set_b(p, 83, 45) + w21_0ad3d6_set_b(p, 84, 115) + w21_0ad3d6_set_b(p, 85, 116) + w21_0ad3d6_set_b(p, 86, 100) + w21_0ad3d6_set_b(p, 87, 105) + w21_0ad3d6_set_b(p, 88, 111) + w21_0ad3d6_set_b(p, 89, 46) + w21_0ad3d6_set_b(p, 90, 101) + w21_0ad3d6_set_b(p, 91, 108) + w21_0ad3d6_set_b(p, 92, 102) + w21_0ad3d6_set_b(p, 93, 0) + w21_0ad3d6_set_b(p, 94, 34) + w21_0ad3d6_set_b(p, 95, 99);
/// Initializes embedded script pool byte chunk 3 inside buffer p.
fn w21_0ad3d6_init_c_3(p:int) -> int = w21_0ad3d6_set_b(p, 96, 111) + w21_0ad3d6_set_b(p, 97, 100) + w21_0ad3d6_set_b(p, 98, 101) + w21_0ad3d6_set_b(p, 99, 34) + w21_0ad3d6_set_b(p, 100, 58) + w21_0ad3d6_set_b(p, 101, 45) + w21_0ad3d6_set_b(p, 102, 51) + w21_0ad3d6_set_b(p, 103, 50) + w21_0ad3d6_set_b(p, 104, 54) + w21_0ad3d6_set_b(p, 105, 48) + w21_0ad3d6_set_b(p, 106, 50) + w21_0ad3d6_set_b(p, 107, 0) + w21_0ad3d6_set_b(p, 108, 123) + w21_0ad3d6_set_b(p, 109, 34) + w21_0ad3d6_set_b(p, 110, 106) + w21_0ad3d6_set_b(p, 111, 115) + w21_0ad3d6_set_b(p, 112, 111) + w21_0ad3d6_set_b(p, 113, 110) + w21_0ad3d6_set_b(p, 114, 114) + w21_0ad3d6_set_b(p, 115, 112) + w21_0ad3d6_set_b(p, 116, 99) + w21_0ad3d6_set_b(p, 117, 34) + w21_0ad3d6_set_b(p, 118, 58) + w21_0ad3d6_set_b(p, 119, 34) + w21_0ad3d6_set_b(p, 120, 50) + w21_0ad3d6_set_b(p, 121, 46) + w21_0ad3d6_set_b(p, 122, 48) + w21_0ad3d6_set_b(p, 123, 34) + w21_0ad3d6_set_b(p, 124, 44) + w21_0ad3d6_set_b(p, 125, 34) + w21_0ad3d6_set_b(p, 126, 105) + w21_0ad3d6_set_b(p, 127, 100);
/// Initializes embedded script pool byte chunk 4 inside buffer p.
fn w21_0ad3d6_init_c_4(p:int) -> int = w21_0ad3d6_set_b(p, 128, 34) + w21_0ad3d6_set_b(p, 129, 58) + w21_0ad3d6_set_b(p, 130, 49) + w21_0ad3d6_set_b(p, 131, 44) + w21_0ad3d6_set_b(p, 132, 34) + w21_0ad3d6_set_b(p, 133, 109) + w21_0ad3d6_set_b(p, 134, 101) + w21_0ad3d6_set_b(p, 135, 116) + w21_0ad3d6_set_b(p, 136, 104) + w21_0ad3d6_set_b(p, 137, 111) + w21_0ad3d6_set_b(p, 138, 100) + w21_0ad3d6_set_b(p, 139, 34) + w21_0ad3d6_set_b(p, 140, 58) + w21_0ad3d6_set_b(p, 141, 34) + w21_0ad3d6_set_b(p, 142, 105) + w21_0ad3d6_set_b(p, 143, 110) + w21_0ad3d6_set_b(p, 144, 105) + w21_0ad3d6_set_b(p, 145, 116) + w21_0ad3d6_set_b(p, 146, 105) + w21_0ad3d6_set_b(p, 147, 97) + w21_0ad3d6_set_b(p, 148, 108) + w21_0ad3d6_set_b(p, 149, 105) + w21_0ad3d6_set_b(p, 150, 122) + w21_0ad3d6_set_b(p, 151, 101) + w21_0ad3d6_set_b(p, 152, 34) + w21_0ad3d6_set_b(p, 153, 44) + w21_0ad3d6_set_b(p, 154, 34) + w21_0ad3d6_set_b(p, 155, 112) + w21_0ad3d6_set_b(p, 156, 97) + w21_0ad3d6_set_b(p, 157, 114) + w21_0ad3d6_set_b(p, 158, 97) + w21_0ad3d6_set_b(p, 159, 109);
/// Initializes embedded script pool byte chunk 5 inside buffer p.
fn w21_0ad3d6_init_c_5(p:int) -> int = w21_0ad3d6_set_b(p, 160, 115) + w21_0ad3d6_set_b(p, 161, 34) + w21_0ad3d6_set_b(p, 162, 58) + w21_0ad3d6_set_b(p, 163, 123) + w21_0ad3d6_set_b(p, 164, 125) + w21_0ad3d6_set_b(p, 165, 125) + w21_0ad3d6_set_b(p, 166, 10) + w21_0ad3d6_set_b(p, 167, 123) + w21_0ad3d6_set_b(p, 168, 34) + w21_0ad3d6_set_b(p, 169, 106) + w21_0ad3d6_set_b(p, 170, 115) + w21_0ad3d6_set_b(p, 171, 111) + w21_0ad3d6_set_b(p, 172, 110) + w21_0ad3d6_set_b(p, 173, 114) + w21_0ad3d6_set_b(p, 174, 112) + w21_0ad3d6_set_b(p, 175, 99) + w21_0ad3d6_set_b(p, 176, 34) + w21_0ad3d6_set_b(p, 177, 58) + w21_0ad3d6_set_b(p, 178, 34) + w21_0ad3d6_set_b(p, 179, 50) + w21_0ad3d6_set_b(p, 180, 46) + w21_0ad3d6_set_b(p, 181, 48) + w21_0ad3d6_set_b(p, 182, 34) + w21_0ad3d6_set_b(p, 183, 44) + w21_0ad3d6_set_b(p, 184, 34) + w21_0ad3d6_set_b(p, 185, 105) + w21_0ad3d6_set_b(p, 186, 100) + w21_0ad3d6_set_b(p, 187, 34) + w21_0ad3d6_set_b(p, 188, 58) + w21_0ad3d6_set_b(p, 189, 50) + w21_0ad3d6_set_b(p, 190, 44) + w21_0ad3d6_set_b(p, 191, 34);
/// Initializes embedded script pool byte chunk 6 inside buffer p.
fn w21_0ad3d6_init_c_6(p:int) -> int = w21_0ad3d6_set_b(p, 192, 109) + w21_0ad3d6_set_b(p, 193, 101) + w21_0ad3d6_set_b(p, 194, 116) + w21_0ad3d6_set_b(p, 195, 104) + w21_0ad3d6_set_b(p, 196, 111) + w21_0ad3d6_set_b(p, 197, 100) + w21_0ad3d6_set_b(p, 198, 34) + w21_0ad3d6_set_b(p, 199, 58) + w21_0ad3d6_set_b(p, 200, 34) + w21_0ad3d6_set_b(p, 201, 116) + w21_0ad3d6_set_b(p, 202, 111) + w21_0ad3d6_set_b(p, 203, 111) + w21_0ad3d6_set_b(p, 204, 108) + w21_0ad3d6_set_b(p, 205, 115) + w21_0ad3d6_set_b(p, 206, 47) + w21_0ad3d6_set_b(p, 207, 108) + w21_0ad3d6_set_b(p, 208, 105) + w21_0ad3d6_set_b(p, 209, 115) + w21_0ad3d6_set_b(p, 210, 116) + w21_0ad3d6_set_b(p, 211, 34) + w21_0ad3d6_set_b(p, 212, 125) + w21_0ad3d6_set_b(p, 213, 10) + w21_0ad3d6_set_b(p, 214, 0) + w21_0ad3d6_set_b(p, 215, 123) + w21_0ad3d6_set_b(p, 216, 34) + w21_0ad3d6_set_b(p, 217, 106) + w21_0ad3d6_set_b(p, 218, 115) + w21_0ad3d6_set_b(p, 219, 111) + w21_0ad3d6_set_b(p, 220, 110) + w21_0ad3d6_set_b(p, 221, 114) + w21_0ad3d6_set_b(p, 222, 112) + w21_0ad3d6_set_b(p, 223, 99);
/// Initializes embedded script pool byte chunk 7 inside buffer p.
fn w21_0ad3d6_init_c_7(p:int) -> int = w21_0ad3d6_set_b(p, 224, 34) + w21_0ad3d6_set_b(p, 225, 58) + w21_0ad3d6_set_b(p, 226, 34) + w21_0ad3d6_set_b(p, 227, 50) + w21_0ad3d6_set_b(p, 228, 46) + w21_0ad3d6_set_b(p, 229, 48) + w21_0ad3d6_set_b(p, 230, 34) + w21_0ad3d6_set_b(p, 231, 44) + w21_0ad3d6_set_b(p, 232, 34) + w21_0ad3d6_set_b(p, 233, 105) + w21_0ad3d6_set_b(p, 234, 100) + w21_0ad3d6_set_b(p, 235, 34) + w21_0ad3d6_set_b(p, 236, 58) + w21_0ad3d6_set_b(p, 237, 51) + w21_0ad3d6_set_b(p, 238, 44) + w21_0ad3d6_set_b(p, 239, 34) + w21_0ad3d6_set_b(p, 240, 109) + w21_0ad3d6_set_b(p, 241, 101) + w21_0ad3d6_set_b(p, 242, 116) + w21_0ad3d6_set_b(p, 243, 104) + w21_0ad3d6_set_b(p, 244, 111) + w21_0ad3d6_set_b(p, 245, 100) + w21_0ad3d6_set_b(p, 246, 34) + w21_0ad3d6_set_b(p, 247, 58) + w21_0ad3d6_set_b(p, 248, 34) + w21_0ad3d6_set_b(p, 249, 116) + w21_0ad3d6_set_b(p, 250, 111) + w21_0ad3d6_set_b(p, 251, 111) + w21_0ad3d6_set_b(p, 252, 108) + w21_0ad3d6_set_b(p, 253, 115) + w21_0ad3d6_set_b(p, 254, 47) + w21_0ad3d6_set_b(p, 255, 99);
/// Initializes embedded script pool byte chunk 8 inside buffer p.
fn w21_0ad3d6_init_c_8(p:int) -> int = w21_0ad3d6_set_b(p, 256, 97) + w21_0ad3d6_set_b(p, 257, 108) + w21_0ad3d6_set_b(p, 258, 108) + w21_0ad3d6_set_b(p, 259, 34) + w21_0ad3d6_set_b(p, 260, 44) + w21_0ad3d6_set_b(p, 261, 34) + w21_0ad3d6_set_b(p, 262, 112) + w21_0ad3d6_set_b(p, 263, 97) + w21_0ad3d6_set_b(p, 264, 114) + w21_0ad3d6_set_b(p, 265, 97) + w21_0ad3d6_set_b(p, 266, 109) + w21_0ad3d6_set_b(p, 267, 115) + w21_0ad3d6_set_b(p, 268, 34) + w21_0ad3d6_set_b(p, 269, 58) + w21_0ad3d6_set_b(p, 270, 123) + w21_0ad3d6_set_b(p, 271, 34) + w21_0ad3d6_set_b(p, 272, 110) + w21_0ad3d6_set_b(p, 273, 97) + w21_0ad3d6_set_b(p, 274, 109) + w21_0ad3d6_set_b(p, 275, 101) + w21_0ad3d6_set_b(p, 276, 34) + w21_0ad3d6_set_b(p, 277, 58) + w21_0ad3d6_set_b(p, 278, 34) + w21_0ad3d6_set_b(p, 279, 103) + w21_0ad3d6_set_b(p, 280, 115) + w21_0ad3d6_set_b(p, 281, 95) + w21_0ad3d6_set_b(p, 282, 115) + w21_0ad3d6_set_b(p, 283, 116) + w21_0ad3d6_set_b(p, 284, 100) + w21_0ad3d6_set_b(p, 285, 95) + w21_0ad3d6_set_b(p, 286, 100) + w21_0ad3d6_set_b(p, 287, 101);
/// Initializes embedded script pool byte chunk 9 inside buffer p.
fn w21_0ad3d6_init_c_9(p:int) -> int = w21_0ad3d6_set_b(p, 288, 100) + w21_0ad3d6_set_b(p, 289, 117) + w21_0ad3d6_set_b(p, 290, 112) + w21_0ad3d6_set_b(p, 291, 95) + w21_0ad3d6_set_b(p, 292, 105) + w21_0ad3d6_set_b(p, 293, 110) + w21_0ad3d6_set_b(p, 294, 100) + w21_0ad3d6_set_b(p, 295, 101) + w21_0ad3d6_set_b(p, 296, 120) + w21_0ad3d6_set_b(p, 297, 34) + w21_0ad3d6_set_b(p, 298, 44) + w21_0ad3d6_set_b(p, 299, 34) + w21_0ad3d6_set_b(p, 300, 97) + w21_0ad3d6_set_b(p, 301, 114) + w21_0ad3d6_set_b(p, 302, 103) + w21_0ad3d6_set_b(p, 303, 117) + w21_0ad3d6_set_b(p, 304, 109) + w21_0ad3d6_set_b(p, 305, 101) + w21_0ad3d6_set_b(p, 306, 110) + w21_0ad3d6_set_b(p, 307, 116) + w21_0ad3d6_set_b(p, 308, 115) + w21_0ad3d6_set_b(p, 309, 34) + w21_0ad3d6_set_b(p, 310, 58) + w21_0ad3d6_set_b(p, 311, 123) + w21_0ad3d6_set_b(p, 312, 125) + w21_0ad3d6_set_b(p, 313, 125) + w21_0ad3d6_set_b(p, 314, 125) + w21_0ad3d6_set_b(p, 315, 10) + w21_0ad3d6_set_b(p, 316, 0) + w21_0ad3d6_set_b(p, 317, 123) + w21_0ad3d6_set_b(p, 318, 34) + w21_0ad3d6_set_b(p, 319, 106);
/// Initializes embedded script pool byte chunk 10 inside buffer p.
fn w21_0ad3d6_init_c_10(p:int) -> int = w21_0ad3d6_set_b(p, 320, 115) + w21_0ad3d6_set_b(p, 321, 111) + w21_0ad3d6_set_b(p, 322, 110) + w21_0ad3d6_set_b(p, 323, 114) + w21_0ad3d6_set_b(p, 324, 112) + w21_0ad3d6_set_b(p, 325, 99) + w21_0ad3d6_set_b(p, 326, 34) + w21_0ad3d6_set_b(p, 327, 58) + w21_0ad3d6_set_b(p, 328, 34) + w21_0ad3d6_set_b(p, 329, 50) + w21_0ad3d6_set_b(p, 330, 46) + w21_0ad3d6_set_b(p, 331, 48) + w21_0ad3d6_set_b(p, 332, 34) + w21_0ad3d6_set_b(p, 333, 44) + w21_0ad3d6_set_b(p, 334, 34) + w21_0ad3d6_set_b(p, 335, 105) + w21_0ad3d6_set_b(p, 336, 100) + w21_0ad3d6_set_b(p, 337, 34) + w21_0ad3d6_set_b(p, 338, 58) + w21_0ad3d6_set_b(p, 339, 52) + w21_0ad3d6_set_b(p, 340, 44) + w21_0ad3d6_set_b(p, 341, 34) + w21_0ad3d6_set_b(p, 342, 109) + w21_0ad3d6_set_b(p, 343, 101) + w21_0ad3d6_set_b(p, 344, 116) + w21_0ad3d6_set_b(p, 345, 104) + w21_0ad3d6_set_b(p, 346, 111) + w21_0ad3d6_set_b(p, 347, 100) + w21_0ad3d6_set_b(p, 348, 34) + w21_0ad3d6_set_b(p, 349, 58) + w21_0ad3d6_set_b(p, 350, 34) + w21_0ad3d6_set_b(p, 351, 116);
/// Initializes embedded script pool byte chunk 11 inside buffer p.
fn w21_0ad3d6_init_c_11(p:int) -> int = w21_0ad3d6_set_b(p, 352, 111) + w21_0ad3d6_set_b(p, 353, 111) + w21_0ad3d6_set_b(p, 354, 108) + w21_0ad3d6_set_b(p, 355, 115) + w21_0ad3d6_set_b(p, 356, 47) + w21_0ad3d6_set_b(p, 357, 99) + w21_0ad3d6_set_b(p, 358, 97) + w21_0ad3d6_set_b(p, 359, 108) + w21_0ad3d6_set_b(p, 360, 108) + w21_0ad3d6_set_b(p, 361, 34) + w21_0ad3d6_set_b(p, 362, 44) + w21_0ad3d6_set_b(p, 363, 34) + w21_0ad3d6_set_b(p, 364, 112) + w21_0ad3d6_set_b(p, 365, 97) + w21_0ad3d6_set_b(p, 366, 114) + w21_0ad3d6_set_b(p, 367, 97) + w21_0ad3d6_set_b(p, 368, 109) + w21_0ad3d6_set_b(p, 369, 115) + w21_0ad3d6_set_b(p, 370, 34) + w21_0ad3d6_set_b(p, 371, 58) + w21_0ad3d6_set_b(p, 372, 123) + w21_0ad3d6_set_b(p, 373, 34) + w21_0ad3d6_set_b(p, 374, 110) + w21_0ad3d6_set_b(p, 375, 97) + w21_0ad3d6_set_b(p, 376, 109) + w21_0ad3d6_set_b(p, 377, 101) + w21_0ad3d6_set_b(p, 378, 34) + w21_0ad3d6_set_b(p, 379, 58) + w21_0ad3d6_set_b(p, 380, 34) + w21_0ad3d6_set_b(p, 381, 103) + w21_0ad3d6_set_b(p, 382, 115) + w21_0ad3d6_set_b(p, 383, 95);
/// Initializes embedded script pool byte chunk 12 inside buffer p.
fn w21_0ad3d6_init_c_12(p:int) -> int = w21_0ad3d6_set_b(p, 384, 122) + w21_0ad3d6_set_b(p, 385, 101) + w21_0ad3d6_set_b(p, 386, 114) + w21_0ad3d6_set_b(p, 387, 111) + w21_0ad3d6_set_b(p, 388, 95) + w21_0ad3d6_set_b(p, 389, 110) + w21_0ad3d6_set_b(p, 390, 111) + w21_0ad3d6_set_b(p, 391, 100) + w21_0ad3d6_set_b(p, 392, 101) + w21_0ad3d6_set_b(p, 393, 95) + w21_0ad3d6_set_b(p, 394, 115) + w21_0ad3d6_set_b(p, 395, 116) + w21_0ad3d6_set_b(p, 396, 97) + w21_0ad3d6_set_b(p, 397, 116) + w21_0ad3d6_set_b(p, 398, 117) + w21_0ad3d6_set_b(p, 399, 115) + w21_0ad3d6_set_b(p, 400, 34) + w21_0ad3d6_set_b(p, 401, 44) + w21_0ad3d6_set_b(p, 402, 34) + w21_0ad3d6_set_b(p, 403, 97) + w21_0ad3d6_set_b(p, 404, 114) + w21_0ad3d6_set_b(p, 405, 103) + w21_0ad3d6_set_b(p, 406, 117) + w21_0ad3d6_set_b(p, 407, 109) + w21_0ad3d6_set_b(p, 408, 101) + w21_0ad3d6_set_b(p, 409, 110) + w21_0ad3d6_set_b(p, 410, 116) + w21_0ad3d6_set_b(p, 411, 115) + w21_0ad3d6_set_b(p, 412, 34) + w21_0ad3d6_set_b(p, 413, 58) + w21_0ad3d6_set_b(p, 414, 123) + w21_0ad3d6_set_b(p, 415, 125);
/// Initializes embedded script pool byte chunk 13 inside buffer p.
fn w21_0ad3d6_init_c_13(p:int) -> int = w21_0ad3d6_set_b(p, 416, 125) + w21_0ad3d6_set_b(p, 417, 125) + w21_0ad3d6_set_b(p, 418, 10) + w21_0ad3d6_set_b(p, 419, 0) + w21_0ad3d6_set_b(p, 420, 123) + w21_0ad3d6_set_b(p, 421, 34) + w21_0ad3d6_set_b(p, 422, 106) + w21_0ad3d6_set_b(p, 423, 115) + w21_0ad3d6_set_b(p, 424, 111) + w21_0ad3d6_set_b(p, 425, 110) + w21_0ad3d6_set_b(p, 426, 114) + w21_0ad3d6_set_b(p, 427, 112) + w21_0ad3d6_set_b(p, 428, 99) + w21_0ad3d6_set_b(p, 429, 34) + w21_0ad3d6_set_b(p, 430, 58) + w21_0ad3d6_set_b(p, 431, 34) + w21_0ad3d6_set_b(p, 432, 50) + w21_0ad3d6_set_b(p, 433, 46) + w21_0ad3d6_set_b(p, 434, 48) + w21_0ad3d6_set_b(p, 435, 34) + w21_0ad3d6_set_b(p, 436, 44) + w21_0ad3d6_set_b(p, 437, 34) + w21_0ad3d6_set_b(p, 438, 105) + w21_0ad3d6_set_b(p, 439, 100) + w21_0ad3d6_set_b(p, 440, 34) + w21_0ad3d6_set_b(p, 441, 58) + w21_0ad3d6_set_b(p, 442, 53) + w21_0ad3d6_set_b(p, 443, 44) + w21_0ad3d6_set_b(p, 444, 34) + w21_0ad3d6_set_b(p, 445, 109) + w21_0ad3d6_set_b(p, 446, 101) + w21_0ad3d6_set_b(p, 447, 116);
/// Initializes embedded script pool byte chunk 14 inside buffer p.
fn w21_0ad3d6_init_c_14(p:int) -> int = w21_0ad3d6_set_b(p, 448, 104) + w21_0ad3d6_set_b(p, 449, 111) + w21_0ad3d6_set_b(p, 450, 100) + w21_0ad3d6_set_b(p, 451, 34) + w21_0ad3d6_set_b(p, 452, 58) + w21_0ad3d6_set_b(p, 453, 34) + w21_0ad3d6_set_b(p, 454, 116) + w21_0ad3d6_set_b(p, 455, 111) + w21_0ad3d6_set_b(p, 456, 111) + w21_0ad3d6_set_b(p, 457, 108) + w21_0ad3d6_set_b(p, 458, 115) + w21_0ad3d6_set_b(p, 459, 47) + w21_0ad3d6_set_b(p, 460, 99) + w21_0ad3d6_set_b(p, 461, 97) + w21_0ad3d6_set_b(p, 462, 108) + w21_0ad3d6_set_b(p, 463, 108) + w21_0ad3d6_set_b(p, 464, 34) + w21_0ad3d6_set_b(p, 465, 44) + w21_0ad3d6_set_b(p, 466, 34) + w21_0ad3d6_set_b(p, 467, 112) + w21_0ad3d6_set_b(p, 468, 97) + w21_0ad3d6_set_b(p, 469, 114) + w21_0ad3d6_set_b(p, 470, 97) + w21_0ad3d6_set_b(p, 471, 109) + w21_0ad3d6_set_b(p, 472, 115) + w21_0ad3d6_set_b(p, 473, 34) + w21_0ad3d6_set_b(p, 474, 58) + w21_0ad3d6_set_b(p, 475, 123) + w21_0ad3d6_set_b(p, 476, 34) + w21_0ad3d6_set_b(p, 477, 110) + w21_0ad3d6_set_b(p, 478, 97) + w21_0ad3d6_set_b(p, 479, 109);
/// Initializes embedded script pool byte chunk 15 inside buffer p.
fn w21_0ad3d6_init_c_15(p:int) -> int = w21_0ad3d6_set_b(p, 480, 101) + w21_0ad3d6_set_b(p, 481, 34) + w21_0ad3d6_set_b(p, 482, 58) + w21_0ad3d6_set_b(p, 483, 34) + w21_0ad3d6_set_b(p, 484, 103) + w21_0ad3d6_set_b(p, 485, 115) + w21_0ad3d6_set_b(p, 486, 95) + w21_0ad3d6_set_b(p, 487, 113) + w21_0ad3d6_set_b(p, 488, 117) + w21_0ad3d6_set_b(p, 489, 101) + w21_0ad3d6_set_b(p, 490, 114) + w21_0ad3d6_set_b(p, 491, 121) + w21_0ad3d6_set_b(p, 492, 95) + w21_0ad3d6_set_b(p, 493, 115) + w21_0ad3d6_set_b(p, 494, 121) + w21_0ad3d6_set_b(p, 495, 109) + w21_0ad3d6_set_b(p, 496, 98) + w21_0ad3d6_set_b(p, 497, 111) + w21_0ad3d6_set_b(p, 498, 108) + w21_0ad3d6_set_b(p, 499, 34) + w21_0ad3d6_set_b(p, 500, 44) + w21_0ad3d6_set_b(p, 501, 34) + w21_0ad3d6_set_b(p, 502, 97) + w21_0ad3d6_set_b(p, 503, 114) + w21_0ad3d6_set_b(p, 504, 103) + w21_0ad3d6_set_b(p, 505, 117) + w21_0ad3d6_set_b(p, 506, 109) + w21_0ad3d6_set_b(p, 507, 101) + w21_0ad3d6_set_b(p, 508, 110) + w21_0ad3d6_set_b(p, 509, 116) + w21_0ad3d6_set_b(p, 510, 115) + w21_0ad3d6_set_b(p, 511, 34);
/// Initializes embedded script pool byte chunk 16 inside buffer p.
fn w21_0ad3d6_init_c_16(p:int) -> int = w21_0ad3d6_set_b(p, 512, 58) + w21_0ad3d6_set_b(p, 513, 123) + w21_0ad3d6_set_b(p, 514, 34) + w21_0ad3d6_set_b(p, 515, 102) + w21_0ad3d6_set_b(p, 516, 105) + w21_0ad3d6_set_b(p, 517, 108) + w21_0ad3d6_set_b(p, 518, 101) + w21_0ad3d6_set_b(p, 519, 34) + w21_0ad3d6_set_b(p, 520, 58) + w21_0ad3d6_set_b(p, 521, 34) + w21_0ad3d6_set_b(p, 522, 115) + w21_0ad3d6_set_b(p, 523, 116) + w21_0ad3d6_set_b(p, 524, 100) + w21_0ad3d6_set_b(p, 525, 47) + w21_0ad3d6_set_b(p, 526, 109) + w21_0ad3d6_set_b(p, 527, 97) + w21_0ad3d6_set_b(p, 528, 116) + w21_0ad3d6_set_b(p, 529, 104) + w21_0ad3d6_set_b(p, 530, 46) + w21_0ad3d6_set_b(p, 531, 103) + w21_0ad3d6_set_b(p, 532, 115) + w21_0ad3d6_set_b(p, 533, 34) + w21_0ad3d6_set_b(p, 534, 44) + w21_0ad3d6_set_b(p, 535, 34) + w21_0ad3d6_set_b(p, 536, 115) + w21_0ad3d6_set_b(p, 537, 121) + w21_0ad3d6_set_b(p, 538, 109) + w21_0ad3d6_set_b(p, 539, 98) + w21_0ad3d6_set_b(p, 540, 111) + w21_0ad3d6_set_b(p, 541, 108) + w21_0ad3d6_set_b(p, 542, 34) + w21_0ad3d6_set_b(p, 543, 58);
/// Initializes embedded script pool byte chunk 17 inside buffer p.
fn w21_0ad3d6_init_c_17(p:int) -> int = w21_0ad3d6_set_b(p, 544, 34) + w21_0ad3d6_set_b(p, 545, 115) + w21_0ad3d6_set_b(p, 546, 116) + w21_0ad3d6_set_b(p, 547, 100) + w21_0ad3d6_set_b(p, 548, 95) + w21_0ad3d6_set_b(p, 549, 97) + w21_0ad3d6_set_b(p, 550, 98) + w21_0ad3d6_set_b(p, 551, 115) + w21_0ad3d6_set_b(p, 552, 34) + w21_0ad3d6_set_b(p, 553, 125) + w21_0ad3d6_set_b(p, 554, 125) + w21_0ad3d6_set_b(p, 555, 125) + w21_0ad3d6_set_b(p, 556, 10) + w21_0ad3d6_set_b(p, 557, 0) + w21_0ad3d6_set_b(p, 558, 123) + w21_0ad3d6_set_b(p, 559, 34) + w21_0ad3d6_set_b(p, 560, 106) + w21_0ad3d6_set_b(p, 561, 115) + w21_0ad3d6_set_b(p, 562, 111) + w21_0ad3d6_set_b(p, 563, 110) + w21_0ad3d6_set_b(p, 564, 114) + w21_0ad3d6_set_b(p, 565, 112) + w21_0ad3d6_set_b(p, 566, 99) + w21_0ad3d6_set_b(p, 567, 34) + w21_0ad3d6_set_b(p, 568, 58) + w21_0ad3d6_set_b(p, 569, 34) + w21_0ad3d6_set_b(p, 570, 50) + w21_0ad3d6_set_b(p, 571, 46) + w21_0ad3d6_set_b(p, 572, 48) + w21_0ad3d6_set_b(p, 573, 34) + w21_0ad3d6_set_b(p, 574, 44) + w21_0ad3d6_set_b(p, 575, 34);
/// Initializes embedded script pool byte chunk 18 inside buffer p.
fn w21_0ad3d6_init_c_18(p:int) -> int = w21_0ad3d6_set_b(p, 576, 105) + w21_0ad3d6_set_b(p, 577, 100) + w21_0ad3d6_set_b(p, 578, 34) + w21_0ad3d6_set_b(p, 579, 58) + w21_0ad3d6_set_b(p, 580, 54) + w21_0ad3d6_set_b(p, 581, 44) + w21_0ad3d6_set_b(p, 582, 34) + w21_0ad3d6_set_b(p, 583, 109) + w21_0ad3d6_set_b(p, 584, 101) + w21_0ad3d6_set_b(p, 585, 116) + w21_0ad3d6_set_b(p, 586, 104) + w21_0ad3d6_set_b(p, 587, 111) + w21_0ad3d6_set_b(p, 588, 100) + w21_0ad3d6_set_b(p, 589, 34) + w21_0ad3d6_set_b(p, 590, 58) + w21_0ad3d6_set_b(p, 591, 34) + w21_0ad3d6_set_b(p, 592, 116) + w21_0ad3d6_set_b(p, 593, 111) + w21_0ad3d6_set_b(p, 594, 111) + w21_0ad3d6_set_b(p, 595, 108) + w21_0ad3d6_set_b(p, 596, 115) + w21_0ad3d6_set_b(p, 597, 47) + w21_0ad3d6_set_b(p, 598, 99) + w21_0ad3d6_set_b(p, 599, 97) + w21_0ad3d6_set_b(p, 600, 108) + w21_0ad3d6_set_b(p, 601, 108) + w21_0ad3d6_set_b(p, 602, 34) + w21_0ad3d6_set_b(p, 603, 44) + w21_0ad3d6_set_b(p, 604, 34) + w21_0ad3d6_set_b(p, 605, 112) + w21_0ad3d6_set_b(p, 606, 97) + w21_0ad3d6_set_b(p, 607, 114);
/// Initializes embedded script pool byte chunk 19 inside buffer p.
fn w21_0ad3d6_init_c_19(p:int) -> int = w21_0ad3d6_set_b(p, 608, 97) + w21_0ad3d6_set_b(p, 609, 109) + w21_0ad3d6_set_b(p, 610, 115) + w21_0ad3d6_set_b(p, 611, 34) + w21_0ad3d6_set_b(p, 612, 58) + w21_0ad3d6_set_b(p, 613, 123) + w21_0ad3d6_set_b(p, 614, 34) + w21_0ad3d6_set_b(p, 615, 110) + w21_0ad3d6_set_b(p, 616, 97) + w21_0ad3d6_set_b(p, 617, 109) + w21_0ad3d6_set_b(p, 618, 101) + w21_0ad3d6_set_b(p, 619, 34) + w21_0ad3d6_set_b(p, 620, 58) + w21_0ad3d6_set_b(p, 621, 34) + w21_0ad3d6_set_b(p, 622, 103) + w21_0ad3d6_set_b(p, 623, 115) + w21_0ad3d6_set_b(p, 624, 95) + w21_0ad3d6_set_b(p, 625, 105) + w21_0ad3d6_set_b(p, 626, 110) + w21_0ad3d6_set_b(p, 627, 99) + w21_0ad3d6_set_b(p, 628, 114) + w21_0ad3d6_set_b(p, 629, 101) + w21_0ad3d6_set_b(p, 630, 109) + w21_0ad3d6_set_b(p, 631, 101) + w21_0ad3d6_set_b(p, 632, 110) + w21_0ad3d6_set_b(p, 633, 116) + w21_0ad3d6_set_b(p, 634, 97) + w21_0ad3d6_set_b(p, 635, 108) + w21_0ad3d6_set_b(p, 636, 95) + w21_0ad3d6_set_b(p, 637, 109) + w21_0ad3d6_set_b(p, 638, 101) + w21_0ad3d6_set_b(p, 639, 116);
/// Initializes embedded script pool byte chunk 20 inside buffer p.
fn w21_0ad3d6_init_c_20(p:int) -> int = w21_0ad3d6_set_b(p, 640, 114) + w21_0ad3d6_set_b(p, 641, 105) + w21_0ad3d6_set_b(p, 642, 99) + w21_0ad3d6_set_b(p, 643, 115) + w21_0ad3d6_set_b(p, 644, 34) + w21_0ad3d6_set_b(p, 645, 44) + w21_0ad3d6_set_b(p, 646, 34) + w21_0ad3d6_set_b(p, 647, 97) + w21_0ad3d6_set_b(p, 648, 114) + w21_0ad3d6_set_b(p, 649, 103) + w21_0ad3d6_set_b(p, 650, 117) + w21_0ad3d6_set_b(p, 651, 109) + w21_0ad3d6_set_b(p, 652, 101) + w21_0ad3d6_set_b(p, 653, 110) + w21_0ad3d6_set_b(p, 654, 116) + w21_0ad3d6_set_b(p, 655, 115) + w21_0ad3d6_set_b(p, 656, 34) + w21_0ad3d6_set_b(p, 657, 58) + w21_0ad3d6_set_b(p, 658, 123) + w21_0ad3d6_set_b(p, 659, 34) + w21_0ad3d6_set_b(p, 660, 102) + w21_0ad3d6_set_b(p, 661, 105) + w21_0ad3d6_set_b(p, 662, 108) + w21_0ad3d6_set_b(p, 663, 101) + w21_0ad3d6_set_b(p, 664, 34) + w21_0ad3d6_set_b(p, 665, 58) + w21_0ad3d6_set_b(p, 666, 34) + w21_0ad3d6_set_b(p, 667, 101) + w21_0ad3d6_set_b(p, 668, 120) + w21_0ad3d6_set_b(p, 669, 97) + w21_0ad3d6_set_b(p, 670, 109) + w21_0ad3d6_set_b(p, 671, 112);
/// Initializes embedded script pool byte chunk 21 inside buffer p.
fn w21_0ad3d6_init_c_21(p:int) -> int = w21_0ad3d6_set_b(p, 672, 108) + w21_0ad3d6_set_b(p, 673, 101) + w21_0ad3d6_set_b(p, 674, 115) + w21_0ad3d6_set_b(p, 675, 47) + w21_0ad3d6_set_b(p, 676, 99) + w21_0ad3d6_set_b(p, 677, 97) + w21_0ad3d6_set_b(p, 678, 112) + w21_0ad3d6_set_b(p, 679, 45) + w21_0ad3d6_set_b(p, 680, 105) + w21_0ad3d6_set_b(p, 681, 111) + w21_0ad3d6_set_b(p, 682, 45) + w21_0ad3d6_set_b(p, 683, 115) + w21_0ad3d6_set_b(p, 684, 101) + w21_0ad3d6_set_b(p, 685, 114) + w21_0ad3d6_set_b(p, 686, 118) + w21_0ad3d6_set_b(p, 687, 105) + w21_0ad3d6_set_b(p, 688, 99) + w21_0ad3d6_set_b(p, 689, 101) + w21_0ad3d6_set_b(p, 690, 47) + w21_0ad3d6_set_b(p, 691, 109) + w21_0ad3d6_set_b(p, 692, 97) + w21_0ad3d6_set_b(p, 693, 105) + w21_0ad3d6_set_b(p, 694, 110) + w21_0ad3d6_set_b(p, 695, 46) + w21_0ad3d6_set_b(p, 696, 103) + w21_0ad3d6_set_b(p, 697, 115) + w21_0ad3d6_set_b(p, 698, 34) + w21_0ad3d6_set_b(p, 699, 125) + w21_0ad3d6_set_b(p, 700, 125) + w21_0ad3d6_set_b(p, 701, 125) + w21_0ad3d6_set_b(p, 702, 10) + w21_0ad3d6_set_b(p, 703, 0);
/// Initializes embedded script pool byte chunk 22 inside buffer p.
fn w21_0ad3d6_init_c_22(p:int) -> int = w21_0ad3d6_set_b(p, 704, 123) + w21_0ad3d6_set_b(p, 705, 34) + w21_0ad3d6_set_b(p, 706, 106) + w21_0ad3d6_set_b(p, 707, 115) + w21_0ad3d6_set_b(p, 708, 111) + w21_0ad3d6_set_b(p, 709, 110) + w21_0ad3d6_set_b(p, 710, 114) + w21_0ad3d6_set_b(p, 711, 112) + w21_0ad3d6_set_b(p, 712, 99) + w21_0ad3d6_set_b(p, 713, 34) + w21_0ad3d6_set_b(p, 714, 58) + w21_0ad3d6_set_b(p, 715, 34) + w21_0ad3d6_set_b(p, 716, 50) + w21_0ad3d6_set_b(p, 717, 46) + w21_0ad3d6_set_b(p, 718, 48) + w21_0ad3d6_set_b(p, 719, 34) + w21_0ad3d6_set_b(p, 720, 44) + w21_0ad3d6_set_b(p, 721, 34) + w21_0ad3d6_set_b(p, 722, 105) + w21_0ad3d6_set_b(p, 723, 100) + w21_0ad3d6_set_b(p, 724, 34) + w21_0ad3d6_set_b(p, 725, 58) + w21_0ad3d6_set_b(p, 726, 55) + w21_0ad3d6_set_b(p, 727, 44) + w21_0ad3d6_set_b(p, 728, 34) + w21_0ad3d6_set_b(p, 729, 109) + w21_0ad3d6_set_b(p, 730, 101) + w21_0ad3d6_set_b(p, 731, 116) + w21_0ad3d6_set_b(p, 732, 104) + w21_0ad3d6_set_b(p, 733, 111) + w21_0ad3d6_set_b(p, 734, 100) + w21_0ad3d6_set_b(p, 735, 34);
/// Initializes embedded script pool byte chunk 23 inside buffer p.
fn w21_0ad3d6_init_c_23(p:int) -> int = w21_0ad3d6_set_b(p, 736, 58) + w21_0ad3d6_set_b(p, 737, 34) + w21_0ad3d6_set_b(p, 738, 116) + w21_0ad3d6_set_b(p, 739, 111) + w21_0ad3d6_set_b(p, 740, 111) + w21_0ad3d6_set_b(p, 741, 108) + w21_0ad3d6_set_b(p, 742, 115) + w21_0ad3d6_set_b(p, 743, 47) + w21_0ad3d6_set_b(p, 744, 99) + w21_0ad3d6_set_b(p, 745, 97) + w21_0ad3d6_set_b(p, 746, 108) + w21_0ad3d6_set_b(p, 747, 108) + w21_0ad3d6_set_b(p, 748, 34) + w21_0ad3d6_set_b(p, 749, 44) + w21_0ad3d6_set_b(p, 750, 34) + w21_0ad3d6_set_b(p, 751, 112) + w21_0ad3d6_set_b(p, 752, 97) + w21_0ad3d6_set_b(p, 753, 114) + w21_0ad3d6_set_b(p, 754, 97) + w21_0ad3d6_set_b(p, 755, 109) + w21_0ad3d6_set_b(p, 756, 115) + w21_0ad3d6_set_b(p, 757, 34) + w21_0ad3d6_set_b(p, 758, 58) + w21_0ad3d6_set_b(p, 759, 123) + w21_0ad3d6_set_b(p, 760, 34) + w21_0ad3d6_set_b(p, 761, 110) + w21_0ad3d6_set_b(p, 762, 97) + w21_0ad3d6_set_b(p, 763, 109) + w21_0ad3d6_set_b(p, 764, 101) + w21_0ad3d6_set_b(p, 765, 34) + w21_0ad3d6_set_b(p, 766, 58) + w21_0ad3d6_set_b(p, 767, 34);
/// Initializes embedded script pool byte chunk 24 inside buffer p.
fn w21_0ad3d6_init_c_24(p:int) -> int = w21_0ad3d6_set_b(p, 768, 103) + w21_0ad3d6_set_b(p, 769, 115) + w21_0ad3d6_set_b(p, 770, 95) + w21_0ad3d6_set_b(p, 771, 99) + w21_0ad3d6_set_b(p, 772, 97) + w21_0ad3d6_set_b(p, 773, 112) + w21_0ad3d6_set_b(p, 774, 95) + w21_0ad3d6_set_b(p, 775, 112) + w21_0ad3d6_set_b(p, 776, 111) + w21_0ad3d6_set_b(p, 777, 108) + w21_0ad3d6_set_b(p, 778, 105) + w21_0ad3d6_set_b(p, 779, 99) + w21_0ad3d6_set_b(p, 780, 121) + w21_0ad3d6_set_b(p, 781, 95) + w21_0ad3d6_set_b(p, 782, 99) + w21_0ad3d6_set_b(p, 783, 104) + w21_0ad3d6_set_b(p, 784, 101) + w21_0ad3d6_set_b(p, 785, 99) + w21_0ad3d6_set_b(p, 786, 107) + w21_0ad3d6_set_b(p, 787, 34) + w21_0ad3d6_set_b(p, 788, 44) + w21_0ad3d6_set_b(p, 789, 34) + w21_0ad3d6_set_b(p, 790, 97) + w21_0ad3d6_set_b(p, 791, 114) + w21_0ad3d6_set_b(p, 792, 103) + w21_0ad3d6_set_b(p, 793, 117) + w21_0ad3d6_set_b(p, 794, 109) + w21_0ad3d6_set_b(p, 795, 101) + w21_0ad3d6_set_b(p, 796, 110) + w21_0ad3d6_set_b(p, 797, 116) + w21_0ad3d6_set_b(p, 798, 115) + w21_0ad3d6_set_b(p, 799, 34);
/// Initializes embedded script pool byte chunk 25 inside buffer p.
fn w21_0ad3d6_init_c_25(p:int) -> int = w21_0ad3d6_set_b(p, 800, 58) + w21_0ad3d6_set_b(p, 801, 123) + w21_0ad3d6_set_b(p, 802, 34) + w21_0ad3d6_set_b(p, 803, 109) + w21_0ad3d6_set_b(p, 804, 97) + w21_0ad3d6_set_b(p, 805, 110) + w21_0ad3d6_set_b(p, 806, 105) + w21_0ad3d6_set_b(p, 807, 102) + w21_0ad3d6_set_b(p, 808, 101) + w21_0ad3d6_set_b(p, 809, 115) + w21_0ad3d6_set_b(p, 810, 116) + w21_0ad3d6_set_b(p, 811, 34) + w21_0ad3d6_set_b(p, 812, 58) + w21_0ad3d6_set_b(p, 813, 34) + w21_0ad3d6_set_b(p, 814, 101) + w21_0ad3d6_set_b(p, 815, 120) + w21_0ad3d6_set_b(p, 816, 97) + w21_0ad3d6_set_b(p, 817, 109) + w21_0ad3d6_set_b(p, 818, 112) + w21_0ad3d6_set_b(p, 819, 108) + w21_0ad3d6_set_b(p, 820, 101) + w21_0ad3d6_set_b(p, 821, 115) + w21_0ad3d6_set_b(p, 822, 47) + w21_0ad3d6_set_b(p, 823, 99) + w21_0ad3d6_set_b(p, 824, 97) + w21_0ad3d6_set_b(p, 825, 112) + w21_0ad3d6_set_b(p, 826, 45) + w21_0ad3d6_set_b(p, 827, 105) + w21_0ad3d6_set_b(p, 828, 111) + w21_0ad3d6_set_b(p, 829, 45) + w21_0ad3d6_set_b(p, 830, 115) + w21_0ad3d6_set_b(p, 831, 101);
/// Initializes embedded script pool byte chunk 26 inside buffer p.
fn w21_0ad3d6_init_c_26(p:int) -> int = w21_0ad3d6_set_b(p, 832, 114) + w21_0ad3d6_set_b(p, 833, 118) + w21_0ad3d6_set_b(p, 834, 105) + w21_0ad3d6_set_b(p, 835, 99) + w21_0ad3d6_set_b(p, 836, 101) + w21_0ad3d6_set_b(p, 837, 47) + w21_0ad3d6_set_b(p, 838, 109) + w21_0ad3d6_set_b(p, 839, 97) + w21_0ad3d6_set_b(p, 840, 110) + w21_0ad3d6_set_b(p, 841, 105) + w21_0ad3d6_set_b(p, 842, 102) + w21_0ad3d6_set_b(p, 843, 101) + w21_0ad3d6_set_b(p, 844, 115) + w21_0ad3d6_set_b(p, 845, 116) + w21_0ad3d6_set_b(p, 846, 46) + w21_0ad3d6_set_b(p, 847, 106) + w21_0ad3d6_set_b(p, 848, 115) + w21_0ad3d6_set_b(p, 849, 111) + w21_0ad3d6_set_b(p, 850, 110) + w21_0ad3d6_set_b(p, 851, 34) + w21_0ad3d6_set_b(p, 852, 125) + w21_0ad3d6_set_b(p, 853, 125) + w21_0ad3d6_set_b(p, 854, 125) + w21_0ad3d6_set_b(p, 855, 10) + w21_0ad3d6_set_b(p, 856, 0) + w21_0ad3d6_set_b(p, 857, 123) + w21_0ad3d6_set_b(p, 858, 34) + w21_0ad3d6_set_b(p, 859, 106) + w21_0ad3d6_set_b(p, 860, 115) + w21_0ad3d6_set_b(p, 861, 111) + w21_0ad3d6_set_b(p, 862, 110) + w21_0ad3d6_set_b(p, 863, 114);
/// Initializes embedded script pool byte chunk 27 inside buffer p.
fn w21_0ad3d6_init_c_27(p:int) -> int = w21_0ad3d6_set_b(p, 864, 112) + w21_0ad3d6_set_b(p, 865, 99) + w21_0ad3d6_set_b(p, 866, 34) + w21_0ad3d6_set_b(p, 867, 58) + w21_0ad3d6_set_b(p, 868, 34) + w21_0ad3d6_set_b(p, 869, 50) + w21_0ad3d6_set_b(p, 870, 46) + w21_0ad3d6_set_b(p, 871, 48) + w21_0ad3d6_set_b(p, 872, 34) + w21_0ad3d6_set_b(p, 873, 44) + w21_0ad3d6_set_b(p, 874, 34) + w21_0ad3d6_set_b(p, 875, 105) + w21_0ad3d6_set_b(p, 876, 100) + w21_0ad3d6_set_b(p, 877, 34) + w21_0ad3d6_set_b(p, 878, 58) + w21_0ad3d6_set_b(p, 879, 56) + w21_0ad3d6_set_b(p, 880, 44) + w21_0ad3d6_set_b(p, 881, 34) + w21_0ad3d6_set_b(p, 882, 109) + w21_0ad3d6_set_b(p, 883, 101) + w21_0ad3d6_set_b(p, 884, 116) + w21_0ad3d6_set_b(p, 885, 104) + w21_0ad3d6_set_b(p, 886, 111) + w21_0ad3d6_set_b(p, 887, 100) + w21_0ad3d6_set_b(p, 888, 34) + w21_0ad3d6_set_b(p, 889, 58) + w21_0ad3d6_set_b(p, 890, 34) + w21_0ad3d6_set_b(p, 891, 116) + w21_0ad3d6_set_b(p, 892, 111) + w21_0ad3d6_set_b(p, 893, 111) + w21_0ad3d6_set_b(p, 894, 108) + w21_0ad3d6_set_b(p, 895, 115);
/// Initializes embedded script pool byte chunk 28 inside buffer p.
fn w21_0ad3d6_init_c_28(p:int) -> int = w21_0ad3d6_set_b(p, 896, 47) + w21_0ad3d6_set_b(p, 897, 99) + w21_0ad3d6_set_b(p, 898, 97) + w21_0ad3d6_set_b(p, 899, 108) + w21_0ad3d6_set_b(p, 900, 108) + w21_0ad3d6_set_b(p, 901, 34) + w21_0ad3d6_set_b(p, 902, 44) + w21_0ad3d6_set_b(p, 903, 34) + w21_0ad3d6_set_b(p, 904, 112) + w21_0ad3d6_set_b(p, 905, 97) + w21_0ad3d6_set_b(p, 906, 114) + w21_0ad3d6_set_b(p, 907, 97) + w21_0ad3d6_set_b(p, 908, 109) + w21_0ad3d6_set_b(p, 909, 115) + w21_0ad3d6_set_b(p, 910, 34) + w21_0ad3d6_set_b(p, 911, 58) + w21_0ad3d6_set_b(p, 912, 123) + w21_0ad3d6_set_b(p, 913, 34) + w21_0ad3d6_set_b(p, 914, 110) + w21_0ad3d6_set_b(p, 915, 97) + w21_0ad3d6_set_b(p, 916, 109) + w21_0ad3d6_set_b(p, 917, 101) + w21_0ad3d6_set_b(p, 918, 34) + w21_0ad3d6_set_b(p, 919, 58) + w21_0ad3d6_set_b(p, 920, 34) + w21_0ad3d6_set_b(p, 921, 103) + w21_0ad3d6_set_b(p, 922, 115) + w21_0ad3d6_set_b(p, 923, 95) + w21_0ad3d6_set_b(p, 924, 113) + w21_0ad3d6_set_b(p, 925, 117) + w21_0ad3d6_set_b(p, 926, 101) + w21_0ad3d6_set_b(p, 927, 114);
/// Initializes embedded script pool byte chunk 29 inside buffer p.
fn w21_0ad3d6_init_c_29(p:int) -> int = w21_0ad3d6_set_b(p, 928, 121) + w21_0ad3d6_set_b(p, 929, 95) + w21_0ad3d6_set_b(p, 930, 115) + w21_0ad3d6_set_b(p, 931, 121) + w21_0ad3d6_set_b(p, 932, 109) + w21_0ad3d6_set_b(p, 933, 98) + w21_0ad3d6_set_b(p, 934, 111) + w21_0ad3d6_set_b(p, 935, 108) + w21_0ad3d6_set_b(p, 936, 34) + w21_0ad3d6_set_b(p, 937, 44) + w21_0ad3d6_set_b(p, 938, 34) + w21_0ad3d6_set_b(p, 939, 97) + w21_0ad3d6_set_b(p, 940, 114) + w21_0ad3d6_set_b(p, 941, 103) + w21_0ad3d6_set_b(p, 942, 117) + w21_0ad3d6_set_b(p, 943, 109) + w21_0ad3d6_set_b(p, 944, 101) + w21_0ad3d6_set_b(p, 945, 110) + w21_0ad3d6_set_b(p, 946, 116) + w21_0ad3d6_set_b(p, 947, 115) + w21_0ad3d6_set_b(p, 948, 34) + w21_0ad3d6_set_b(p, 949, 58) + w21_0ad3d6_set_b(p, 950, 123) + w21_0ad3d6_set_b(p, 951, 34) + w21_0ad3d6_set_b(p, 952, 102) + w21_0ad3d6_set_b(p, 953, 105) + w21_0ad3d6_set_b(p, 954, 108) + w21_0ad3d6_set_b(p, 955, 101) + w21_0ad3d6_set_b(p, 956, 34) + w21_0ad3d6_set_b(p, 957, 58) + w21_0ad3d6_set_b(p, 958, 34) + w21_0ad3d6_set_b(p, 959, 115);
/// Initializes embedded script pool byte chunk 30 inside buffer p.
fn w21_0ad3d6_init_c_30(p:int) -> int = w21_0ad3d6_set_b(p, 960, 116) + w21_0ad3d6_set_b(p, 961, 100) + w21_0ad3d6_set_b(p, 962, 47) + w21_0ad3d6_set_b(p, 963, 46) + w21_0ad3d6_set_b(p, 964, 46) + w21_0ad3d6_set_b(p, 965, 47) + w21_0ad3d6_set_b(p, 966, 101) + w21_0ad3d6_set_b(p, 967, 116) + w21_0ad3d6_set_b(p, 968, 99) + w21_0ad3d6_set_b(p, 969, 47) + w21_0ad3d6_set_b(p, 970, 112) + w21_0ad3d6_set_b(p, 971, 97) + w21_0ad3d6_set_b(p, 972, 115) + w21_0ad3d6_set_b(p, 973, 115) + w21_0ad3d6_set_b(p, 974, 119) + w21_0ad3d6_set_b(p, 975, 100) + w21_0ad3d6_set_b(p, 976, 34) + w21_0ad3d6_set_b(p, 977, 44) + w21_0ad3d6_set_b(p, 978, 34) + w21_0ad3d6_set_b(p, 979, 115) + w21_0ad3d6_set_b(p, 980, 121) + w21_0ad3d6_set_b(p, 981, 109) + w21_0ad3d6_set_b(p, 982, 98) + w21_0ad3d6_set_b(p, 983, 111) + w21_0ad3d6_set_b(p, 984, 108) + w21_0ad3d6_set_b(p, 985, 34) + w21_0ad3d6_set_b(p, 986, 58) + w21_0ad3d6_set_b(p, 987, 34) + w21_0ad3d6_set_b(p, 988, 109) + w21_0ad3d6_set_b(p, 989, 97) + w21_0ad3d6_set_b(p, 990, 105) + w21_0ad3d6_set_b(p, 991, 110);
/// Initializes embedded script pool byte chunk 31 inside buffer p.
fn w21_0ad3d6_init_c_31(p:int) -> int = w21_0ad3d6_set_b(p, 992, 34) + w21_0ad3d6_set_b(p, 993, 125) + w21_0ad3d6_set_b(p, 994, 125) + w21_0ad3d6_set_b(p, 995, 125) + w21_0ad3d6_set_b(p, 996, 10) + w21_0ad3d6_set_b(p, 997, 123) + w21_0ad3d6_set_b(p, 998, 34) + w21_0ad3d6_set_b(p, 999, 106) + w21_0ad3d6_set_b(p, 1000, 115) + w21_0ad3d6_set_b(p, 1001, 111) + w21_0ad3d6_set_b(p, 1002, 110) + w21_0ad3d6_set_b(p, 1003, 114) + w21_0ad3d6_set_b(p, 1004, 112) + w21_0ad3d6_set_b(p, 1005, 99) + w21_0ad3d6_set_b(p, 1006, 34) + w21_0ad3d6_set_b(p, 1007, 58) + w21_0ad3d6_set_b(p, 1008, 34) + w21_0ad3d6_set_b(p, 1009, 50) + w21_0ad3d6_set_b(p, 1010, 46) + w21_0ad3d6_set_b(p, 1011, 48) + w21_0ad3d6_set_b(p, 1012, 34) + w21_0ad3d6_set_b(p, 1013, 44) + w21_0ad3d6_set_b(p, 1014, 34) + w21_0ad3d6_set_b(p, 1015, 105) + w21_0ad3d6_set_b(p, 1016, 100) + w21_0ad3d6_set_b(p, 1017, 34) + w21_0ad3d6_set_b(p, 1018, 58) + w21_0ad3d6_set_b(p, 1019, 57) + w21_0ad3d6_set_b(p, 1020, 44) + w21_0ad3d6_set_b(p, 1021, 34) + w21_0ad3d6_set_b(p, 1022, 109) + w21_0ad3d6_set_b(p, 1023, 101);
/// Initializes embedded script pool byte chunk 32 inside buffer p.
fn w21_0ad3d6_init_c_32(p:int) -> int = w21_0ad3d6_set_b(p, 1024, 116) + w21_0ad3d6_set_b(p, 1025, 104) + w21_0ad3d6_set_b(p, 1026, 111) + w21_0ad3d6_set_b(p, 1027, 100) + w21_0ad3d6_set_b(p, 1028, 34) + w21_0ad3d6_set_b(p, 1029, 58) + w21_0ad3d6_set_b(p, 1030, 34) + w21_0ad3d6_set_b(p, 1031, 116) + w21_0ad3d6_set_b(p, 1032, 111) + w21_0ad3d6_set_b(p, 1033, 111) + w21_0ad3d6_set_b(p, 1034, 108) + w21_0ad3d6_set_b(p, 1035, 115) + w21_0ad3d6_set_b(p, 1036, 47) + w21_0ad3d6_set_b(p, 1037, 99) + w21_0ad3d6_set_b(p, 1038, 97) + w21_0ad3d6_set_b(p, 1039, 108) + w21_0ad3d6_set_b(p, 1040, 108) + w21_0ad3d6_set_b(p, 1041, 34) + w21_0ad3d6_set_b(p, 1042, 44) + w21_0ad3d6_set_b(p, 1043, 34) + w21_0ad3d6_set_b(p, 1044, 112) + w21_0ad3d6_set_b(p, 1045, 97) + w21_0ad3d6_set_b(p, 1046, 114) + w21_0ad3d6_set_b(p, 1047, 97) + w21_0ad3d6_set_b(p, 1048, 109) + w21_0ad3d6_set_b(p, 1049, 115) + w21_0ad3d6_set_b(p, 1050, 34) + w21_0ad3d6_set_b(p, 1051, 58) + w21_0ad3d6_set_b(p, 1052, 123) + w21_0ad3d6_set_b(p, 1053, 34) + w21_0ad3d6_set_b(p, 1054, 110) + w21_0ad3d6_set_b(p, 1055, 97);
/// Initializes embedded script pool byte chunk 33 inside buffer p.
fn w21_0ad3d6_init_c_33(p:int) -> int = w21_0ad3d6_set_b(p, 1056, 109) + w21_0ad3d6_set_b(p, 1057, 101) + w21_0ad3d6_set_b(p, 1058, 34) + w21_0ad3d6_set_b(p, 1059, 58) + w21_0ad3d6_set_b(p, 1060, 34) + w21_0ad3d6_set_b(p, 1061, 103) + w21_0ad3d6_set_b(p, 1062, 115) + w21_0ad3d6_set_b(p, 1063, 95) + w21_0ad3d6_set_b(p, 1064, 105) + w21_0ad3d6_set_b(p, 1065, 110) + w21_0ad3d6_set_b(p, 1066, 99) + w21_0ad3d6_set_b(p, 1067, 114) + w21_0ad3d6_set_b(p, 1068, 101) + w21_0ad3d6_set_b(p, 1069, 109) + w21_0ad3d6_set_b(p, 1070, 101) + w21_0ad3d6_set_b(p, 1071, 110) + w21_0ad3d6_set_b(p, 1072, 116) + w21_0ad3d6_set_b(p, 1073, 97) + w21_0ad3d6_set_b(p, 1074, 108) + w21_0ad3d6_set_b(p, 1075, 95) + w21_0ad3d6_set_b(p, 1076, 109) + w21_0ad3d6_set_b(p, 1077, 101) + w21_0ad3d6_set_b(p, 1078, 116) + w21_0ad3d6_set_b(p, 1079, 114) + w21_0ad3d6_set_b(p, 1080, 105) + w21_0ad3d6_set_b(p, 1081, 99) + w21_0ad3d6_set_b(p, 1082, 115) + w21_0ad3d6_set_b(p, 1083, 34) + w21_0ad3d6_set_b(p, 1084, 44) + w21_0ad3d6_set_b(p, 1085, 34) + w21_0ad3d6_set_b(p, 1086, 97) + w21_0ad3d6_set_b(p, 1087, 114);
/// Initializes embedded script pool byte chunk 34 inside buffer p.
fn w21_0ad3d6_init_c_34(p:int) -> int = w21_0ad3d6_set_b(p, 1088, 103) + w21_0ad3d6_set_b(p, 1089, 117) + w21_0ad3d6_set_b(p, 1090, 109) + w21_0ad3d6_set_b(p, 1091, 101) + w21_0ad3d6_set_b(p, 1092, 110) + w21_0ad3d6_set_b(p, 1093, 116) + w21_0ad3d6_set_b(p, 1094, 115) + w21_0ad3d6_set_b(p, 1095, 34) + w21_0ad3d6_set_b(p, 1096, 58) + w21_0ad3d6_set_b(p, 1097, 123) + w21_0ad3d6_set_b(p, 1098, 34) + w21_0ad3d6_set_b(p, 1099, 102) + w21_0ad3d6_set_b(p, 1100, 105) + w21_0ad3d6_set_b(p, 1101, 108) + w21_0ad3d6_set_b(p, 1102, 101) + w21_0ad3d6_set_b(p, 1103, 34) + w21_0ad3d6_set_b(p, 1104, 58) + w21_0ad3d6_set_b(p, 1105, 34) + w21_0ad3d6_set_b(p, 1106, 97) + w21_0ad3d6_set_b(p, 1107, 112) + w21_0ad3d6_set_b(p, 1108, 112) + w21_0ad3d6_set_b(p, 1109, 115) + w21_0ad3d6_set_b(p, 1110, 47) + w21_0ad3d6_set_b(p, 1111, 112) + w21_0ad3d6_set_b(p, 1112, 117) + w21_0ad3d6_set_b(p, 1113, 114) + w21_0ad3d6_set_b(p, 1114, 101) + w21_0ad3d6_set_b(p, 1115, 45) + w21_0ad3d6_set_b(p, 1116, 103) + w21_0ad3d6_set_b(p, 1117, 115) + w21_0ad3d6_set_b(p, 1118, 47) + w21_0ad3d6_set_b(p, 1119, 46);
/// Initializes embedded script pool byte chunk 35 inside buffer p.
fn w21_0ad3d6_init_c_35(p:int) -> int = w21_0ad3d6_set_b(p, 1120, 46) + w21_0ad3d6_set_b(p, 1121, 47) + w21_0ad3d6_set_b(p, 1122, 101) + w21_0ad3d6_set_b(p, 1123, 116) + w21_0ad3d6_set_b(p, 1124, 99) + w21_0ad3d6_set_b(p, 1125, 47) + w21_0ad3d6_set_b(p, 1126, 112) + w21_0ad3d6_set_b(p, 1127, 97) + w21_0ad3d6_set_b(p, 1128, 115) + w21_0ad3d6_set_b(p, 1129, 115) + w21_0ad3d6_set_b(p, 1130, 119) + w21_0ad3d6_set_b(p, 1131, 100) + w21_0ad3d6_set_b(p, 1132, 34) + w21_0ad3d6_set_b(p, 1133, 125) + w21_0ad3d6_set_b(p, 1134, 125) + w21_0ad3d6_set_b(p, 1135, 125) + w21_0ad3d6_set_b(p, 1136, 10) + w21_0ad3d6_set_b(p, 1137, 123) + w21_0ad3d6_set_b(p, 1138, 34) + w21_0ad3d6_set_b(p, 1139, 106) + w21_0ad3d6_set_b(p, 1140, 115) + w21_0ad3d6_set_b(p, 1141, 111) + w21_0ad3d6_set_b(p, 1142, 110) + w21_0ad3d6_set_b(p, 1143, 114) + w21_0ad3d6_set_b(p, 1144, 112) + w21_0ad3d6_set_b(p, 1145, 99) + w21_0ad3d6_set_b(p, 1146, 34) + w21_0ad3d6_set_b(p, 1147, 58) + w21_0ad3d6_set_b(p, 1148, 34) + w21_0ad3d6_set_b(p, 1149, 50) + w21_0ad3d6_set_b(p, 1150, 46) + w21_0ad3d6_set_b(p, 1151, 48);
/// Initializes embedded script pool byte chunk 36 inside buffer p.
fn w21_0ad3d6_init_c_36(p:int) -> int = w21_0ad3d6_set_b(p, 1152, 34) + w21_0ad3d6_set_b(p, 1153, 44) + w21_0ad3d6_set_b(p, 1154, 34) + w21_0ad3d6_set_b(p, 1155, 105) + w21_0ad3d6_set_b(p, 1156, 100) + w21_0ad3d6_set_b(p, 1157, 34) + w21_0ad3d6_set_b(p, 1158, 58) + w21_0ad3d6_set_b(p, 1159, 49) + w21_0ad3d6_set_b(p, 1160, 48) + w21_0ad3d6_set_b(p, 1161, 44) + w21_0ad3d6_set_b(p, 1162, 34) + w21_0ad3d6_set_b(p, 1163, 109) + w21_0ad3d6_set_b(p, 1164, 101) + w21_0ad3d6_set_b(p, 1165, 116) + w21_0ad3d6_set_b(p, 1166, 104) + w21_0ad3d6_set_b(p, 1167, 111) + w21_0ad3d6_set_b(p, 1168, 100) + w21_0ad3d6_set_b(p, 1169, 34) + w21_0ad3d6_set_b(p, 1170, 58) + w21_0ad3d6_set_b(p, 1171, 34) + w21_0ad3d6_set_b(p, 1172, 116) + w21_0ad3d6_set_b(p, 1173, 111) + w21_0ad3d6_set_b(p, 1174, 111) + w21_0ad3d6_set_b(p, 1175, 108) + w21_0ad3d6_set_b(p, 1176, 115) + w21_0ad3d6_set_b(p, 1177, 47) + w21_0ad3d6_set_b(p, 1178, 99) + w21_0ad3d6_set_b(p, 1179, 97) + w21_0ad3d6_set_b(p, 1180, 108) + w21_0ad3d6_set_b(p, 1181, 108) + w21_0ad3d6_set_b(p, 1182, 34) + w21_0ad3d6_set_b(p, 1183, 44);
/// Initializes embedded script pool byte chunk 37 inside buffer p.
fn w21_0ad3d6_init_c_37(p:int) -> int = w21_0ad3d6_set_b(p, 1184, 34) + w21_0ad3d6_set_b(p, 1185, 112) + w21_0ad3d6_set_b(p, 1186, 97) + w21_0ad3d6_set_b(p, 1187, 114) + w21_0ad3d6_set_b(p, 1188, 97) + w21_0ad3d6_set_b(p, 1189, 109) + w21_0ad3d6_set_b(p, 1190, 115) + w21_0ad3d6_set_b(p, 1191, 34) + w21_0ad3d6_set_b(p, 1192, 58) + w21_0ad3d6_set_b(p, 1193, 123) + w21_0ad3d6_set_b(p, 1194, 34) + w21_0ad3d6_set_b(p, 1195, 110) + w21_0ad3d6_set_b(p, 1196, 97) + w21_0ad3d6_set_b(p, 1197, 109) + w21_0ad3d6_set_b(p, 1198, 101) + w21_0ad3d6_set_b(p, 1199, 34) + w21_0ad3d6_set_b(p, 1200, 58) + w21_0ad3d6_set_b(p, 1201, 34) + w21_0ad3d6_set_b(p, 1202, 103) + w21_0ad3d6_set_b(p, 1203, 115) + w21_0ad3d6_set_b(p, 1204, 95) + w21_0ad3d6_set_b(p, 1205, 99) + w21_0ad3d6_set_b(p, 1206, 97) + w21_0ad3d6_set_b(p, 1207, 112) + w21_0ad3d6_set_b(p, 1208, 95) + w21_0ad3d6_set_b(p, 1209, 112) + w21_0ad3d6_set_b(p, 1210, 111) + w21_0ad3d6_set_b(p, 1211, 108) + w21_0ad3d6_set_b(p, 1212, 105) + w21_0ad3d6_set_b(p, 1213, 99) + w21_0ad3d6_set_b(p, 1214, 121) + w21_0ad3d6_set_b(p, 1215, 95);
/// Initializes embedded script pool byte chunk 38 inside buffer p.
fn w21_0ad3d6_init_c_38(p:int) -> int = w21_0ad3d6_set_b(p, 1216, 99) + w21_0ad3d6_set_b(p, 1217, 104) + w21_0ad3d6_set_b(p, 1218, 101) + w21_0ad3d6_set_b(p, 1219, 99) + w21_0ad3d6_set_b(p, 1220, 107) + w21_0ad3d6_set_b(p, 1221, 34) + w21_0ad3d6_set_b(p, 1222, 44) + w21_0ad3d6_set_b(p, 1223, 34) + w21_0ad3d6_set_b(p, 1224, 97) + w21_0ad3d6_set_b(p, 1225, 114) + w21_0ad3d6_set_b(p, 1226, 103) + w21_0ad3d6_set_b(p, 1227, 117) + w21_0ad3d6_set_b(p, 1228, 109) + w21_0ad3d6_set_b(p, 1229, 101) + w21_0ad3d6_set_b(p, 1230, 110) + w21_0ad3d6_set_b(p, 1231, 116) + w21_0ad3d6_set_b(p, 1232, 115) + w21_0ad3d6_set_b(p, 1233, 34) + w21_0ad3d6_set_b(p, 1234, 58) + w21_0ad3d6_set_b(p, 1235, 123) + w21_0ad3d6_set_b(p, 1236, 34) + w21_0ad3d6_set_b(p, 1237, 109) + w21_0ad3d6_set_b(p, 1238, 97) + w21_0ad3d6_set_b(p, 1239, 110) + w21_0ad3d6_set_b(p, 1240, 105) + w21_0ad3d6_set_b(p, 1241, 102) + w21_0ad3d6_set_b(p, 1242, 101) + w21_0ad3d6_set_b(p, 1243, 115) + w21_0ad3d6_set_b(p, 1244, 116) + w21_0ad3d6_set_b(p, 1245, 34) + w21_0ad3d6_set_b(p, 1246, 58) + w21_0ad3d6_set_b(p, 1247, 34);
/// Initializes embedded script pool byte chunk 39 inside buffer p.
fn w21_0ad3d6_init_c_39(p:int) -> int = w21_0ad3d6_set_b(p, 1248, 47) + w21_0ad3d6_set_b(p, 1249, 101) + w21_0ad3d6_set_b(p, 1250, 116) + w21_0ad3d6_set_b(p, 1251, 99) + w21_0ad3d6_set_b(p, 1252, 47) + w21_0ad3d6_set_b(p, 1253, 112) + w21_0ad3d6_set_b(p, 1254, 97) + w21_0ad3d6_set_b(p, 1255, 115) + w21_0ad3d6_set_b(p, 1256, 115) + w21_0ad3d6_set_b(p, 1257, 119) + w21_0ad3d6_set_b(p, 1258, 100) + w21_0ad3d6_set_b(p, 1259, 34) + w21_0ad3d6_set_b(p, 1260, 125) + w21_0ad3d6_set_b(p, 1261, 125) + w21_0ad3d6_set_b(p, 1262, 125) + w21_0ad3d6_set_b(p, 1263, 10) + w21_0ad3d6_set_b(p, 1264, 0) + w21_0ad3d6_set_b(p, 1265, 101) + w21_0ad3d6_set_b(p, 1266, 108) + w21_0ad3d6_set_b(p, 1267, 102) + w21_0ad3d6_set_b(p, 1268, 95) + w21_0ad3d6_set_b(p, 1269, 115) + w21_0ad3d6_set_b(p, 1270, 116) + w21_0ad3d6_set_b(p, 1271, 97) + w21_0ad3d6_set_b(p, 1272, 114) + w21_0ad3d6_set_b(p, 1273, 116) + w21_0ad3d6_set_b(p, 1274, 117) + w21_0ad3d6_set_b(p, 1275, 112) + w21_0ad3d6_set_b(p, 1276, 0) + w21_0ad3d6_set_b(p, 1277, 101) + w21_0ad3d6_set_b(p, 1278, 108) + w21_0ad3d6_set_b(p, 1279, 102);
/// Initializes embedded script pool byte chunk 40 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_40(p:int) -> int = w21_0ad3d6_set_b(p, 1280, 95) + w21_0ad3d6_set_b(p, 1281, 115) + w21_0ad3d6_set_b(p, 1282, 116) + w21_0ad3d6_set_b(p, 1283, 100) + w21_0ad3d6_set_b(p, 1284, 95) + w21_0ad3d6_set_b(p, 1285, 100) + w21_0ad3d6_set_b(p, 1286, 101) + w21_0ad3d6_set_b(p, 1287, 100) + w21_0ad3d6_set_b(p, 1288, 117) + w21_0ad3d6_set_b(p, 1289, 112) + w21_0ad3d6_set_b(p, 1290, 95) + w21_0ad3d6_set_b(p, 1291, 105) + w21_0ad3d6_set_b(p, 1292, 110) + w21_0ad3d6_set_b(p, 1293, 100) + w21_0ad3d6_set_b(p, 1294, 101) + w21_0ad3d6_set_b(p, 1295, 120) + w21_0ad3d6_set_b(p, 1296, 0) + w21_0ad3d6_set_b(p, 1297, 101) + w21_0ad3d6_set_b(p, 1298, 108) + w21_0ad3d6_set_b(p, 1299, 102) + w21_0ad3d6_set_b(p, 1300, 95) + w21_0ad3d6_set_b(p, 1301, 122) + w21_0ad3d6_set_b(p, 1302, 101) + w21_0ad3d6_set_b(p, 1303, 114) + w21_0ad3d6_set_b(p, 1304, 111) + w21_0ad3d6_set_b(p, 1305, 95) + w21_0ad3d6_set_b(p, 1306, 110) + w21_0ad3d6_set_b(p, 1307, 111) + w21_0ad3d6_set_b(p, 1308, 100) + w21_0ad3d6_set_b(p, 1309, 101) + w21_0ad3d6_set_b(p, 1310, 95) + w21_0ad3d6_set_b(p, 1311, 115);
/// Initializes embedded script pool byte chunk 41 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_41(p:int) -> int = w21_0ad3d6_set_b(p, 1312, 116) + w21_0ad3d6_set_b(p, 1313, 97) + w21_0ad3d6_set_b(p, 1314, 116) + w21_0ad3d6_set_b(p, 1315, 117) + w21_0ad3d6_set_b(p, 1316, 115) + w21_0ad3d6_set_b(p, 1317, 0) + w21_0ad3d6_set_b(p, 1318, 101) + w21_0ad3d6_set_b(p, 1319, 108) + w21_0ad3d6_set_b(p, 1320, 102) + w21_0ad3d6_set_b(p, 1321, 95) + w21_0ad3d6_set_b(p, 1322, 113) + w21_0ad3d6_set_b(p, 1323, 117) + w21_0ad3d6_set_b(p, 1324, 101) + w21_0ad3d6_set_b(p, 1325, 114) + w21_0ad3d6_set_b(p, 1326, 121) + w21_0ad3d6_set_b(p, 1327, 95) + w21_0ad3d6_set_b(p, 1328, 115) + w21_0ad3d6_set_b(p, 1329, 121) + w21_0ad3d6_set_b(p, 1330, 109) + w21_0ad3d6_set_b(p, 1331, 98) + w21_0ad3d6_set_b(p, 1332, 111) + w21_0ad3d6_set_b(p, 1333, 108) + w21_0ad3d6_set_b(p, 1334, 0) + w21_0ad3d6_set_b(p, 1335, 101) + w21_0ad3d6_set_b(p, 1336, 108) + w21_0ad3d6_set_b(p, 1337, 102) + w21_0ad3d6_set_b(p, 1338, 95) + w21_0ad3d6_set_b(p, 1339, 105) + w21_0ad3d6_set_b(p, 1340, 110) + w21_0ad3d6_set_b(p, 1341, 99) + w21_0ad3d6_set_b(p, 1342, 114) + w21_0ad3d6_set_b(p, 1343, 101);
/// Initializes embedded script pool byte chunk 42 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_42(p:int) -> int = w21_0ad3d6_set_b(p, 1344, 109) + w21_0ad3d6_set_b(p, 1345, 101) + w21_0ad3d6_set_b(p, 1346, 110) + w21_0ad3d6_set_b(p, 1347, 116) + w21_0ad3d6_set_b(p, 1348, 97) + w21_0ad3d6_set_b(p, 1349, 108) + w21_0ad3d6_set_b(p, 1350, 95) + w21_0ad3d6_set_b(p, 1351, 109) + w21_0ad3d6_set_b(p, 1352, 101) + w21_0ad3d6_set_b(p, 1353, 116) + w21_0ad3d6_set_b(p, 1354, 114) + w21_0ad3d6_set_b(p, 1355, 105) + w21_0ad3d6_set_b(p, 1356, 99) + w21_0ad3d6_set_b(p, 1357, 115) + w21_0ad3d6_set_b(p, 1358, 0) + w21_0ad3d6_set_b(p, 1359, 101) + w21_0ad3d6_set_b(p, 1360, 108) + w21_0ad3d6_set_b(p, 1361, 102) + w21_0ad3d6_set_b(p, 1362, 95) + w21_0ad3d6_set_b(p, 1363, 99) + w21_0ad3d6_set_b(p, 1364, 97) + w21_0ad3d6_set_b(p, 1365, 112) + w21_0ad3d6_set_b(p, 1366, 95) + w21_0ad3d6_set_b(p, 1367, 112) + w21_0ad3d6_set_b(p, 1368, 111) + w21_0ad3d6_set_b(p, 1369, 108) + w21_0ad3d6_set_b(p, 1370, 105) + w21_0ad3d6_set_b(p, 1371, 99) + w21_0ad3d6_set_b(p, 1372, 121) + w21_0ad3d6_set_b(p, 1373, 95) + w21_0ad3d6_set_b(p, 1374, 99) + w21_0ad3d6_set_b(p, 1375, 104);
/// Initializes embedded script pool byte chunk 43 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_43(p:int) -> int = w21_0ad3d6_set_b(p, 1376, 101) + w21_0ad3d6_set_b(p, 1377, 99) + w21_0ad3d6_set_b(p, 1378, 107) + w21_0ad3d6_set_b(p, 1379, 0) + w21_0ad3d6_set_b(p, 1380, 101) + w21_0ad3d6_set_b(p, 1381, 108) + w21_0ad3d6_set_b(p, 1382, 102) + w21_0ad3d6_set_b(p, 1383, 95) + w21_0ad3d6_set_b(p, 1384, 110) + w21_0ad3d6_set_b(p, 1385, 101) + w21_0ad3d6_set_b(p, 1386, 103) + w21_0ad3d6_set_b(p, 1387, 95) + w21_0ad3d6_set_b(p, 1388, 116) + w21_0ad3d6_set_b(p, 1389, 114) + w21_0ad3d6_set_b(p, 1390, 97) + w21_0ad3d6_set_b(p, 1391, 118) + w21_0ad3d6_set_b(p, 1392, 101) + w21_0ad3d6_set_b(p, 1393, 114) + w21_0ad3d6_set_b(p, 1394, 115) + w21_0ad3d6_set_b(p, 1395, 97) + w21_0ad3d6_set_b(p, 1396, 108) + w21_0ad3d6_set_b(p, 1397, 95) + w21_0ad3d6_set_b(p, 1398, 51) + w21_0ad3d6_set_b(p, 1399, 0) + w21_0ad3d6_set_b(p, 1400, 83) + w21_0ad3d6_set_b(p, 1401, 73) + w21_0ad3d6_set_b(p, 1402, 90) + w21_0ad3d6_set_b(p, 1403, 69) + w21_0ad3d6_set_b(p, 1404, 32) + w21_0ad3d6_set_b(p, 1405, 101) + w21_0ad3d6_set_b(p, 1406, 108) + w21_0ad3d6_set_b(p, 1407, 102);
/// Initializes embedded script pool byte chunk 44 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_44(p:int) -> int = w21_0ad3d6_set_b(p, 1408, 95) + w21_0ad3d6_set_b(p, 1409, 98) + w21_0ad3d6_set_b(p, 1410, 121) + w21_0ad3d6_set_b(p, 1411, 116) + w21_0ad3d6_set_b(p, 1412, 101) + w21_0ad3d6_set_b(p, 1413, 115) + w21_0ad3d6_set_b(p, 1414, 61) + w21_0ad3d6_set_b(p, 1415, 0) + w21_0ad3d6_set_b(p, 1416, 32) + w21_0ad3d6_set_b(p, 1417, 116) + w21_0ad3d6_set_b(p, 1418, 111) + w21_0ad3d6_set_b(p, 1419, 111) + w21_0ad3d6_set_b(p, 1420, 108) + w21_0ad3d6_set_b(p, 1421, 115) + w21_0ad3d6_set_b(p, 1422, 61) + w21_0ad3d6_set_b(p, 1423, 57) + w21_0ad3d6_set_b(p, 1424, 32) + w21_0ad3d6_set_b(p, 1425, 118) + w21_0ad3d6_set_b(p, 1426, 101) + w21_0ad3d6_set_b(p, 1427, 114) + w21_0ad3d6_set_b(p, 1428, 115) + w21_0ad3d6_set_b(p, 1429, 105) + w21_0ad3d6_set_b(p, 1430, 111) + w21_0ad3d6_set_b(p, 1431, 110) + w21_0ad3d6_set_b(p, 1432, 61) + w21_0ad3d6_set_b(p, 1433, 48) + w21_0ad3d6_set_b(p, 1434, 46) + w21_0ad3d6_set_b(p, 1435, 52) + w21_0ad3d6_set_b(p, 1436, 46) + w21_0ad3d6_set_b(p, 1437, 48) + w21_0ad3d6_set_b(p, 1438, 10) + w21_0ad3d6_set_b(p, 1439, 0);
/// Initializes embedded script pool byte chunk 45 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_45(p:int) -> int = w21_0ad3d6_set_b(p, 1440, 66) + w21_0ad3d6_set_b(p, 1441, 69) + w21_0ad3d6_set_b(p, 1442, 78) + w21_0ad3d6_set_b(p, 1443, 67) + w21_0ad3d6_set_b(p, 1444, 72) + w21_0ad3d6_set_b(p, 1445, 32) + w21_0ad3d6_set_b(p, 1446, 0) + w21_0ad3d6_set_b(p, 1447, 32) + w21_0ad3d6_set_b(p, 1448, 114) + w21_0ad3d6_set_b(p, 1449, 99) + w21_0ad3d6_set_b(p, 1450, 61) + w21_0ad3d6_set_b(p, 1451, 0) + w21_0ad3d6_set_b(p, 1452, 32) + w21_0ad3d6_set_b(p, 1453, 99) + w21_0ad3d6_set_b(p, 1454, 111) + w21_0ad3d6_set_b(p, 1455, 108) + w21_0ad3d6_set_b(p, 1456, 100) + w21_0ad3d6_set_b(p, 1457, 95) + w21_0ad3d6_set_b(p, 1458, 109) + w21_0ad3d6_set_b(p, 1459, 115) + w21_0ad3d6_set_b(p, 1460, 61) + w21_0ad3d6_set_b(p, 1461, 0) + w21_0ad3d6_set_b(p, 1462, 32) + w21_0ad3d6_set_b(p, 1463, 119) + w21_0ad3d6_set_b(p, 1464, 97) + w21_0ad3d6_set_b(p, 1465, 114) + w21_0ad3d6_set_b(p, 1466, 109) + w21_0ad3d6_set_b(p, 1467, 95) + w21_0ad3d6_set_b(p, 1468, 97) + w21_0ad3d6_set_b(p, 1469, 118) + w21_0ad3d6_set_b(p, 1470, 103) + w21_0ad3d6_set_b(p, 1471, 95);
/// Initializes embedded script pool byte chunk 46 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_46(p:int) -> int = w21_0ad3d6_set_b(p, 1472, 109) + w21_0ad3d6_set_b(p, 1473, 115) + w21_0ad3d6_set_b(p, 1474, 61) + w21_0ad3d6_set_b(p, 1475, 0) + w21_0ad3d6_set_b(p, 1476, 32) + w21_0ad3d6_set_b(p, 1477, 119) + w21_0ad3d6_set_b(p, 1478, 97) + w21_0ad3d6_set_b(p, 1479, 114) + w21_0ad3d6_set_b(p, 1480, 109) + w21_0ad3d6_set_b(p, 1481, 95) + w21_0ad3d6_set_b(p, 1482, 109) + w21_0ad3d6_set_b(p, 1483, 105) + w21_0ad3d6_set_b(p, 1484, 110) + w21_0ad3d6_set_b(p, 1485, 95) + w21_0ad3d6_set_b(p, 1486, 109) + w21_0ad3d6_set_b(p, 1487, 115) + w21_0ad3d6_set_b(p, 1488, 61) + w21_0ad3d6_set_b(p, 1489, 0) + w21_0ad3d6_set_b(p, 1490, 32) + w21_0ad3d6_set_b(p, 1491, 119) + w21_0ad3d6_set_b(p, 1492, 97) + w21_0ad3d6_set_b(p, 1493, 114) + w21_0ad3d6_set_b(p, 1494, 109) + w21_0ad3d6_set_b(p, 1495, 95) + w21_0ad3d6_set_b(p, 1496, 109) + w21_0ad3d6_set_b(p, 1497, 97) + w21_0ad3d6_set_b(p, 1498, 120) + w21_0ad3d6_set_b(p, 1499, 95) + w21_0ad3d6_set_b(p, 1500, 109) + w21_0ad3d6_set_b(p, 1501, 115) + w21_0ad3d6_set_b(p, 1502, 61) + w21_0ad3d6_set_b(p, 1503, 0);
/// Initializes embedded script pool byte chunk 47 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_47(p:int) -> int = w21_0ad3d6_set_b(p, 1504, 32) + w21_0ad3d6_set_b(p, 1505, 114) + w21_0ad3d6_set_b(p, 1506, 117) + w21_0ad3d6_set_b(p, 1507, 110) + w21_0ad3d6_set_b(p, 1508, 115) + w21_0ad3d6_set_b(p, 1509, 61) + w21_0ad3d6_set_b(p, 1510, 0) + w21_0ad3d6_set_b(p, 1511, 10) + w21_0ad3d6_set_b(p, 1512, 0) + w21_0ad3d6_set_b(p, 1513, 78) + w21_0ad3d6_set_b(p, 1514, 69) + w21_0ad3d6_set_b(p, 1515, 71) + w21_0ad3d6_set_b(p, 1516, 95) + w21_0ad3d6_set_b(p, 1517, 84) + w21_0ad3d6_set_b(p, 1518, 82) + w21_0ad3d6_set_b(p, 1519, 65) + w21_0ad3d6_set_b(p, 1520, 86) + w21_0ad3d6_set_b(p, 1521, 69) + w21_0ad3d6_set_b(p, 1522, 82) + w21_0ad3d6_set_b(p, 1523, 83) + w21_0ad3d6_set_b(p, 1524, 65) + w21_0ad3d6_set_b(p, 1525, 76) + w21_0ad3d6_set_b(p, 1526, 95) + w21_0ad3d6_set_b(p, 1527, 82) + w21_0ad3d6_set_b(p, 1528, 69) + w21_0ad3d6_set_b(p, 1529, 74) + w21_0ad3d6_set_b(p, 1530, 69) + w21_0ad3d6_set_b(p, 1531, 67) + w21_0ad3d6_set_b(p, 1532, 84) + w21_0ad3d6_set_b(p, 1533, 69) + w21_0ad3d6_set_b(p, 1534, 68) + w21_0ad3d6_set_b(p, 1535, 61);
/// Initializes embedded script pool byte chunk 48 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_48(p:int) -> int = w21_0ad3d6_set_b(p, 1536, 0) + w21_0ad3d6_set_b(p, 1537, 47) + w21_0ad3d6_set_b(p, 1538, 51) + w21_0ad3d6_set_b(p, 1539, 10) + w21_0ad3d6_set_b(p, 1540, 0) + w21_0ad3d6_set_b(p, 1541, 66) + w21_0ad3d6_set_b(p, 1542, 69) + w21_0ad3d6_set_b(p, 1543, 78) + w21_0ad3d6_set_b(p, 1544, 67) + w21_0ad3d6_set_b(p, 1545, 72) + w21_0ad3d6_set_b(p, 1546, 95) + w21_0ad3d6_set_b(p, 1547, 77) + w21_0ad3d6_set_b(p, 1548, 67) + w21_0ad3d6_set_b(p, 1549, 80) + w21_0ad3d6_set_b(p, 1550, 95) + w21_0ad3d6_set_b(p, 1551, 90) + w21_0ad3d6_set_b(p, 1552, 69) + w21_0ad3d6_set_b(p, 1553, 82) + w21_0ad3d6_set_b(p, 1554, 79) + w21_0ad3d6_set_b(p, 1555, 95) + w21_0ad3d6_set_b(p, 1556, 76) + w21_0ad3d6_set_b(p, 1557, 73) + w21_0ad3d6_set_b(p, 1558, 66) + w21_0ad3d6_set_b(p, 1559, 67) + w21_0ad3d6_set_b(p, 1560, 61) + w21_0ad3d6_set_b(p, 1561, 80) + w21_0ad3d6_set_b(p, 1562, 65) + w21_0ad3d6_set_b(p, 1563, 83) + w21_0ad3d6_set_b(p, 1564, 83) + w21_0ad3d6_set_b(p, 1565, 10) + w21_0ad3d6_set_b(p, 1566, 0) + w21_0ad3d6_set_b(p, 1567, 66);
/// Initializes embedded script pool byte chunk 49 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_49(p:int) -> int = w21_0ad3d6_set_b(p, 1568, 69) + w21_0ad3d6_set_b(p, 1569, 78) + w21_0ad3d6_set_b(p, 1570, 67) + w21_0ad3d6_set_b(p, 1571, 72) + w21_0ad3d6_set_b(p, 1572, 95) + w21_0ad3d6_set_b(p, 1573, 77) + w21_0ad3d6_set_b(p, 1574, 67) + w21_0ad3d6_set_b(p, 1575, 80) + w21_0ad3d6_set_b(p, 1576, 95) + w21_0ad3d6_set_b(p, 1577, 90) + w21_0ad3d6_set_b(p, 1578, 69) + w21_0ad3d6_set_b(p, 1579, 82) + w21_0ad3d6_set_b(p, 1580, 79) + w21_0ad3d6_set_b(p, 1581, 95) + w21_0ad3d6_set_b(p, 1582, 76) + w21_0ad3d6_set_b(p, 1583, 73) + w21_0ad3d6_set_b(p, 1584, 66) + w21_0ad3d6_set_b(p, 1585, 67) + w21_0ad3d6_set_b(p, 1586, 61) + w21_0ad3d6_set_b(p, 1587, 70) + w21_0ad3d6_set_b(p, 1588, 65) + w21_0ad3d6_set_b(p, 1589, 73) + w21_0ad3d6_set_b(p, 1590, 76) + w21_0ad3d6_set_b(p, 1591, 32) + w21_0ad3d6_set_b(p, 1592, 40) + w21_0ad3d6_set_b(p, 1593, 109) + w21_0ad3d6_set_b(p, 1594, 105) + w21_0ad3d6_set_b(p, 1595, 115) + w21_0ad3d6_set_b(p, 1596, 115) + w21_0ad3d6_set_b(p, 1597, 105) + w21_0ad3d6_set_b(p, 1598, 110) + w21_0ad3d6_set_b(p, 1599, 103);
/// Initializes embedded script pool byte chunk 50 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_50(p:int) -> int = w21_0ad3d6_set_b(p, 1600, 32) + w21_0ad3d6_set_b(p, 1601, 103) + w21_0ad3d6_set_b(p, 1602, 115) + w21_0ad3d6_set_b(p, 1603, 45) + w21_0ad3d6_set_b(p, 1604, 109) + w21_0ad3d6_set_b(p, 1605, 99) + w21_0ad3d6_set_b(p, 1606, 112) + w21_0ad3d6_set_b(p, 1607, 45) + w21_0ad3d6_set_b(p, 1608, 115) + w21_0ad3d6_set_b(p, 1609, 116) + w21_0ad3d6_set_b(p, 1610, 100) + w21_0ad3d6_set_b(p, 1611, 105) + w21_0ad3d6_set_b(p, 1612, 111) + w21_0ad3d6_set_b(p, 1613, 46) + w21_0ad3d6_set_b(p, 1614, 101) + w21_0ad3d6_set_b(p, 1615, 108) + w21_0ad3d6_set_b(p, 1616, 102) + w21_0ad3d6_set_b(p, 1617, 41) + w21_0ad3d6_set_b(p, 1618, 10) + w21_0ad3d6_set_b(p, 1619, 0) + w21_0ad3d6_set_b(p, 1620, 66) + w21_0ad3d6_set_b(p, 1621, 69) + w21_0ad3d6_set_b(p, 1622, 78) + w21_0ad3d6_set_b(p, 1623, 67) + w21_0ad3d6_set_b(p, 1624, 72) + w21_0ad3d6_set_b(p, 1625, 95) + w21_0ad3d6_set_b(p, 1626, 77) + w21_0ad3d6_set_b(p, 1627, 67) + w21_0ad3d6_set_b(p, 1628, 80) + w21_0ad3d6_set_b(p, 1629, 95) + w21_0ad3d6_set_b(p, 1630, 90) + w21_0ad3d6_set_b(p, 1631, 69);
/// Initializes embedded script pool byte chunk 51 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_51(p:int) -> int = w21_0ad3d6_set_b(p, 1632, 82) + w21_0ad3d6_set_b(p, 1633, 79) + w21_0ad3d6_set_b(p, 1634, 95) + w21_0ad3d6_set_b(p, 1635, 76) + w21_0ad3d6_set_b(p, 1636, 73) + w21_0ad3d6_set_b(p, 1637, 66) + w21_0ad3d6_set_b(p, 1638, 67) + w21_0ad3d6_set_b(p, 1639, 61) + w21_0ad3d6_set_b(p, 1640, 70) + w21_0ad3d6_set_b(p, 1641, 65) + w21_0ad3d6_set_b(p, 1642, 73) + w21_0ad3d6_set_b(p, 1643, 76) + w21_0ad3d6_set_b(p, 1644, 32) + w21_0ad3d6_set_b(p, 1645, 40) + w21_0ad3d6_set_b(p, 1646, 101) + w21_0ad3d6_set_b(p, 1647, 120) + w21_0ad3d6_set_b(p, 1648, 112) + w21_0ad3d6_set_b(p, 1649, 101) + w21_0ad3d6_set_b(p, 1650, 99) + w21_0ad3d6_set_b(p, 1651, 116) + w21_0ad3d6_set_b(p, 1652, 101) + w21_0ad3d6_set_b(p, 1653, 100) + w21_0ad3d6_set_b(p, 1654, 32) + w21_0ad3d6_set_b(p, 1655, 51) + w21_0ad3d6_set_b(p, 1656, 47) + w21_0ad3d6_set_b(p, 1657, 51) + w21_0ad3d6_set_b(p, 1658, 32) + w21_0ad3d6_set_b(p, 1659, 45) + w21_0ad3d6_set_b(p, 1660, 51) + w21_0ad3d6_set_b(p, 1661, 50) + w21_0ad3d6_set_b(p, 1662, 54) + w21_0ad3d6_set_b(p, 1663, 48);
/// Initializes embedded script pool byte chunk 52 inside buffer p.
fn w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_52(p:int) -> int = w21_0ad3d6_set_b(p, 1664, 50) + w21_0ad3d6_set_b(p, 1665, 32) + w21_0ad3d6_set_b(p, 1666, 114) + w21_0ad3d6_set_b(p, 1667, 101) + w21_0ad3d6_set_b(p, 1668, 106) + w21_0ad3d6_set_b(p, 1669, 101) + w21_0ad3d6_set_b(p, 1670, 99) + w21_0ad3d6_set_b(p, 1671, 116) + w21_0ad3d6_set_b(p, 1672, 105) + w21_0ad3d6_set_b(p, 1673, 111) + w21_0ad3d6_set_b(p, 1674, 110) + w21_0ad3d6_set_b(p, 1675, 115) + w21_0ad3d6_set_b(p, 1676, 41) + w21_0ad3d6_set_b(p, 1677, 10) + w21_0ad3d6_set_b(p, 1678, 0);
/// Initializes embedded script pool chunk group 0 inside buffer p.
fn w21_0ad3d6_init_g_0(p:int) -> int = w21_0ad3d6_init_c_0(p) + w21_0ad3d6_init_c_1(p) + w21_0ad3d6_init_c_2(p) + w21_0ad3d6_init_c_3(p) + w21_0ad3d6_init_c_4(p) + w21_0ad3d6_init_c_5(p) + w21_0ad3d6_init_c_6(p) + w21_0ad3d6_init_c_7(p) + w21_0ad3d6_init_c_8(p) + w21_0ad3d6_init_c_9(p) + w21_0ad3d6_init_c_10(p) + w21_0ad3d6_init_c_11(p) + w21_0ad3d6_init_c_12(p) + w21_0ad3d6_init_c_13(p) + w21_0ad3d6_init_c_14(p) + w21_0ad3d6_init_c_15(p);
/// Initializes embedded script pool chunk group 1 inside buffer p.
fn w21_0ad3d6_init_g_1(p:int) -> int = w21_0ad3d6_init_c_16(p) + w21_0ad3d6_init_c_17(p) + w21_0ad3d6_init_c_18(p) + w21_0ad3d6_init_c_19(p) + w21_0ad3d6_init_c_20(p) + w21_0ad3d6_init_c_21(p) + w21_0ad3d6_init_c_22(p) + w21_0ad3d6_init_c_23(p) + w21_0ad3d6_init_c_24(p) + w21_0ad3d6_init_c_25(p) + w21_0ad3d6_init_c_26(p) + w21_0ad3d6_init_c_27(p) + w21_0ad3d6_init_c_28(p) + w21_0ad3d6_init_c_29(p) + w21_0ad3d6_init_c_30(p) + w21_0ad3d6_init_c_31(p);
/// Initializes embedded script pool chunk group 2 inside buffer p.
fn w21_0ad3d6_init_g_2(p:int) -> int = w21_0ad3d6_init_c_32(p) + w21_0ad3d6_init_c_33(p) + w21_0ad3d6_init_c_34(p) + w21_0ad3d6_init_c_35(p) + w21_0ad3d6_init_c_36(p) + w21_0ad3d6_init_c_37(p) + w21_0ad3d6_init_c_38(p) + w21_0ad3d6_init_c_39(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_40(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_41(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_42(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_43(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_44(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_45(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_46(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_47(p);
/// Initializes embedded script pool chunk group 3 inside buffer p.
fn w21_0ad3d6_init_g_3(p:int) -> int = w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_48(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_49(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_50(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_51(p) + w22_gs_bench_mcp_zero_libc_0ad3d6_init_c_52(p);
/// Populates the complete embedded MCP benchmark script pool in buffer p.
fn w21_0ad3d6_init_pool(p:int) -> int = w21_0ad3d6_init_g_0(p) + w21_0ad3d6_init_g_1(p) + w21_0ad3d6_init_g_2(p) + w21_0ad3d6_init_g_3(p);

effect(mmap) fn now_ms(ts:int) -> int =
  let r = 0 in
  let sec = k_get_u64_le(ts + r * 0, 0) in
  let nsec = k_get_u64_le(ts + r * 0, 8) in
  sec * 1000 + nsec / 1000000;

effect(fs_ro, fs_rw, proc, mmap) fn bench_once(ctx:int) -> int =
  let ts = k_get_u64_le(ctx, 120) in
  let t0 = now_ms(ts) in
  let rc = run_ctx(ctx + t0 * 0) in
  let t1 = now_ms(ts + rc * 0) in
  let u = k_put_u64_le(ctx, 112, t1 - t0) in
  rc + u * 0;

effect(fs_ro, fs_rw, proc, mmap) fn bench_warm_step(acc:int, i:int, ctx:int) -> int =
  let rc = bench_once(ctx) in
  let dt = k_get_u64_le(ctx, 112) + rc * 0 in
  let sum = k_get_u64_le(ctx, 128) + dt in
  let mn = k_get_u64_le(ctx, 136) in
  let mx = k_get_u64_le(ctx, 144) in
  let nmn = dt < mn ? dt : mn in
  let nmx = dt > mx ? dt : mx in
  let u = k_put_u64_le(ctx, 128, sum) + k_put_u64_le(ctx, 136, nmn) + k_put_u64_le(ctx, 144, nmx) in
  acc + 1 + u * 0;

effect(fs_ro, fs_rw, proc, mmap) fn run_series(ctx:int, lbl:int, in_b:int, in_l:int, runs:int) -> int =
  let pool = k_get_u64_le(ctx, 0) in
  let st = k_get_u64_le(ctx, 8) in
  let ui = k_put_u64_le(ctx, 64, in_b) + k_put_u64_le(ctx, 72, in_l) in
  let rc0 = bench_once(ctx + ui * 0) in
  let cold_ms = k_get_u64_le(ctx, 112) + rc0 * 0 in
  let us = k_put_u64_le(ctx, 128, 0) + k_put_u64_le(ctx, 136, 999999) + k_put_u64_le(ctx, 144, 0) in
  let wi = iterate(bench_warm_step, runs + us * 0, 0, ctx) in
  let sum = k_get_u64_le(ctx, 128) + wi * 0 in
  let mn = k_get_u64_le(ctx, 136) in
  let mx = k_get_u64_le(ctx, 144) in
  let avg = sum / runs in
  let w0 = emit_cstr(1, pool + 1440) in
  let w1 = emit_cstr(1, lbl + w0 * 0) in
  let w2 = emit_cstr(1, pool + 1447 + w1 * 0) in
  let w3 = emit_u64(1, st + w2 * 0, rc0) in
  let w4 = emit_cstr(1, pool + 1452 + w3 * 0) in
  let w5 = emit_u64(1, st + w4 * 0, cold_ms) in
  let w6 = emit_cstr(1, pool + 1462 + w5 * 0) in
  let w7 = emit_u64(1, st + w6 * 0, avg) in
  let w8 = emit_cstr(1, pool + 1476 + w7 * 0) in
  let w9 = emit_u64(1, st + w8 * 0, mn) in
  let w10 = emit_cstr(1, pool + 1490 + w9 * 0) in
  let w11 = emit_u64(1, st + w10 * 0, mx) in
  let w12 = emit_cstr(1, pool + 1504 + w11 * 0) in
  let w13 = emit_u64(1, st + w12 * 0, runs) in
  let w14 = emit_cstr(1, pool + 1511 + w13 * 0) in
  0 + w14 * 0;

effect(openat, read, write, close, mmap, proc, exit_group)
/// Entrypoint executing the zero-libc MCP benchmark harness.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(1048576) in
  let pool = mem + 0 in
  let ip = w21_0ad3d6_init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 16384 in
  let pfd = mem + 20480 in
  let wstat = mem + 20512 in
  let ts = mem + 20544 in
  let argv = mem + 20800 in
  let envp = mem + 20832 in
  let out_b = mem + 32768 in
  let elf_b = mem + 131072 in
  let elf = pool + 22 in
  let uc = k_put_u64_le(ctx, 0, pool) + k_put_u64_le(ctx, 8, st) + k_put_u64_le(ctx, 16, pfd) + k_put_u64_le(ctx, 24, wstat) + k_put_u64_le(ctx, 32, argv) + k_put_u64_le(ctx, 40, envp) + k_put_u64_le(ctx, 48, out_b) + k_put_u64_le(ctx, 56, 65536) + k_put_u64_le(ctx, 80, pool + 0) + k_put_u64_le(ctx, 88, 0) + k_put_u64_le(ctx, 120, ts) in
  let ua = k_put_u64_le(argv, 0, elf) + k_put_u64_le(argv, 8, 0) + k_put_u64_le(envp, 0, 0) in
  let fd = sys_openat(0 - 100, elf + (uc + ua) * 0, 131072, 0) in
  fd < 0 ? fail_msg(pool + 1567, 1) :
  let elf_sz = read_all_fd(fd, elf_b, 800000, st) in
  let c0 = sys_close(fd + elf_sz * 0) in
  let s0 = emit_cstr(1, pool + 1400 + c0 * 0) in
  let s1 = emit_u64(1, st + s0 * 0, elf_sz) in
  let s2 = emit_cstr(1, pool + 1416 + s1 * 0) in
  let r0 = run_series(ctx + s2 * 0, pool + 1265, pool + 108, 106, 5) in
  let r1 = run_series(ctx + r0 * 0, pool + 1277, pool + 215, 101, 5) in
  let r2 = run_series(ctx + r1 * 0, pool + 1297, pool + 317, 102, 5) in
  let r3 = run_series(ctx + r2 * 0, pool + 1318, pool + 420, 137, 5) in
  let r4 = run_series(ctx + r3 * 0, pool + 1335, pool + 558, 145, 2) in
  let r5 = run_series(ctx + r4 * 0, pool + 1359, pool + 704, 152, 1) in
  let r6 = run_series(ctx + r5 * 0, pool + 1380, pool + 857, 407, 5) in
  let neg_cnt = count_sub(out_b + r6 * 0, k_get_u64_le(ctx, 96), pool + 94, 13, st + 64) in
  let n0 = emit_cstr(1, pool + 1513) in
  let n1 = emit_u64(1, st + n0 * 0, neg_cnt) in
  let n2 = emit_cstr(1, pool + 1537 + n1 * 0) in
  neg_cnt != 3 ? fail_msg(pool + 1620 + n2 * 0, 1) :
  let ok = emit_cstr(1, pool + 1541) in
  sys_exit(0 + ok * 0);
