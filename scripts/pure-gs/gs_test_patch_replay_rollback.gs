
fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

fn wr_u64(b:int, off:int, v:int) -> int =
  wr_u32(b, off, v & 4294967295) + wr_u32(b, off + 4, (v >> 32) & 4294967295);

effect(mmap)
fn cstr_len(p:int) -> int =
  let r = bslice_find_u8(p, 0, 4096, 0) in
  r < 0 ? 4096 : r;

fn cpy_step(acc:int, i:int, st:int) -> int =
  let src = rd_u64(st, 0) in
  let dst = rd_u64(st, 8) in
  let w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + w * 0 + 1;

fn mem_cpy(dst:int, src:int, n:int, tmp:int) -> int =
  n <= 0 ? 0 :
  let u = wr_u64(tmp, 0, src) + wr_u64(tmp, 8, dst) in
  iterate(cpy_step, n + u * 0, 0, tmp);

fn eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let a = rd_u64(st, 0) in
  let b = rd_u64(st, 8) in
  buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

fn mem_eq(a:int, b:int, n:int, tmp:int) -> int =
  let u = wr_u64(tmp, 0, a) + wr_u64(tmp, 8, b) in
  iterate(eq_step, n + u * 0, 1, tmp);

fn find_sub_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let hay = rd_u64(st, 0) in
  let hlen = rd_u64(st, 8) in
  let ndl = rd_u64(st, 16) in
  let nlen = rd_u64(st, 24) in
  let off = rd_u64(st, 32) in
  let pos = rd_u64(st, 40) in
  pos + nlen > hlen ? (0 - 1) :
  let ch = buf_byte(hay, pos + off) in
  let cn = buf_byte(ndl, off) in
  ch == cn ? (
    off + 1 == nlen ? pos :
    let u = wr_u64(st, 32, off + 1) in
    acc + u * 0
  ) : (
    let u = wr_u64(st, 32, 0) + wr_u64(st, 40, pos + 1) in
    acc + u * 0
  );

fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  nlen <= 0 ? 0 :
  hlen < nlen ? (0 - 1) :
  let u = wr_u64(st, 0, hay) + wr_u64(st, 8, hlen) + wr_u64(st, 16, ndl) + wr_u64(st, 24, nlen) + wr_u64(st, 32, 0) + wr_u64(st, 40, 0) in
  let max_it = (hlen + nlen + 4) * 8 in
  iterate(find_sub_step, max_it + u * 0, 0 - 1, st);

fn count_sub_step(acc:int, i:int, st:int) -> int =
  let done = rd_u64(st, 48) in
  done != 0 ? acc :
  let hay = rd_u64(st, 0) in
  let hlen = rd_u64(st, 8) in
  let ndl = rd_u64(st, 16) in
  let nlen = rd_u64(st, 24) in
  let cur = rd_u64(st, 56) in
  cur + nlen > hlen ? (let u = wr_u64(st, 48, 1) in acc + u * 0) :
  let p = find_sub(hay + cur, hlen - cur, ndl, nlen, st) in
  p < 0 ? (let u = wr_u64(st, 48, 1) in acc + u * 0) :
  let u = wr_u64(st, 56, cur + p + nlen) in
  acc + 1 + u * 0;

fn count_sub(hay:int, hlen:int, ndl:int, nlen:int, st:int) -> int =
  let u0 = wr_u64(st, 48, 0) + wr_u64(st, 56, 0) + wr_u64(st, 0, hay) + wr_u64(st, 8, hlen) + wr_u64(st, 16, ndl) + wr_u64(st, 24, nlen) in
  iterate(count_sub_step, 32 + u0 * 0, 0, st);

fn fmt_digits_step(acc:int, i:int, st:int) -> int =
  let v = rd_u64(st, 16) in
  v == 0 ? acc :
  let d = v % 10 in
  let w = buf_set_byte(st, 32 + (acc & 31), 48 + d) in
  let u = wr_u64(st, 16, v / 10) in
  (acc + 1) + (w + u) * 0;

fn rev_digits_step(acc:int, i:int, st:int) -> int =
  let cnt = rd_u64(st, 24) in
  let c = buf_byte(st, 32 + (cnt - 1 - i)) in
  let w = buf_set_byte(st, 64 + i, c) in
  acc + w * 0 + 1;

effect(fs_rw)
fn emit_u64(fd:int, st:int, sz:int) -> int =
  sz == 0 ? (
    let w0 = buf_set_byte(st, 64, 48) in
    let r = sys_write(fd, st + 64, 1 + w0 * 0) in
    0 + r * 0
  ) :
  let u0 = wr_u64(st, 16, sz) in
  let cnt = iterate(fmt_digits_step, 24 + u0 * 0, 0, st) in
  let u1 = wr_u64(st, 24, cnt) in
  let u2 = iterate(rev_digits_step, cnt + u1 * 0, 0, st) in
  let r = sys_write(fd, st + u2 * 0 + 64, cnt) in
  0 + r * 0;

effect(mmap, fs_rw)
fn emit_cstr(fd:int, s:int) -> int =
  let n = cstr_len(s) in
  sys_write(fd, s, n);

effect(fs_ro)
fn read_all_step(acc:int, i:int, st:int) -> int =
  let done = rd_u64(st, 0) in
  done != 0 ? acc :
  let fd = rd_u64(st, 8) in
  let dst = rd_u64(st, 16) in
  let cap = rd_u64(st, 24) in
  let rem = cap - acc in
  rem <= 0 ? (let u = wr_u64(st, 0, 1) in acc + u * 0) :
  let chunk = rem > 8192 ? 8192 : rem in
  let n = sys_read(fd, dst + acc, chunk) in
  n <= 0 ? (let u = wr_u64(st, 0, 1) in acc + u * 0) :
  acc + n;

fn read_all_fd(fd:int, dst:int, cap:int, st:int) -> int =
  let u = wr_u64(st, 0, 0) + wr_u64(st, 8, fd) + wr_u64(st, 16, dst) + wr_u64(st, 24, cap) in
  iterate(read_all_step, 256 + u * 0, 0, st);

effect(fs_ro)
fn read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

effect(fs_ro, fs_rw)
fn write_file(path:int, src:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let w = len > 0 ? sys_write(fd, src, len) : 0 in
  let c = sys_close(fd + w * 0) in
  w + c * 0;

effect(proc, fs_ro, fs_rw)
fn run_ctx(ctx:int) -> int =
  let st = rd_u64(ctx, 8) in
  let pfd = rd_u64(ctx, 16) in
  let wstat = rd_u64(ctx, 24) in
  let argv = rd_u64(ctx, 32) in
  let envp0 = rd_u64(ctx, 88) in
  let envp = envp0 != 0 ? envp0 : rd_u64(ctx, 40) in
  let out_b = rd_u64(ctx, 48) in
  let out_cap = rd_u64(ctx, 56) in
  let in_b = rd_u64(ctx, 64) in
  let in_len = rd_u64(ctx, 72) in
  let cwd_opt = rd_u64(ctx, 80) in
  let argv0 = rd_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + r0 * 0 + 8, 0) : (0 + r0 * 0) in
  let pr = rd_u32(pfd + (r0 + r1) * 0, 0) in
  let pw = rd_u32(pfd + (r0 + r1) * 0, 4) in
  let ir = in_len > 0 ? rd_u32(pfd + (r0 + r1) * 0, 8) : (0 - 1) in
  let iw = in_len > 0 ? rd_u32(pfd + (r0 + r1) * 0, 12) : (0 - 1) in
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
    let raw_st = rd_u32(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = wr_u64(ctx, 96, n) + wr_u64(ctx, 104, rc) in
    rc + u * 0
  );

effect(fs_rw, mmap)
fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(rd_u64(ctx, 48), rd_u64(ctx, 96), tok, tlen, rd_u64(ctx, 8) + 64);
fn set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
fn init_c_0(p:int) -> int = set_b(p, 0, 47) + set_b(p, 1, 98) + set_b(p, 2, 105) + set_b(p, 3, 110) + set_b(p, 4, 47) + set_b(p, 5, 98) + set_b(p, 6, 97) + set_b(p, 7, 115) + set_b(p, 8, 104) + set_b(p, 9, 0) + set_b(p, 10, 80) + set_b(p, 11, 65) + set_b(p, 12, 84) + set_b(p, 13, 72) + set_b(p, 14, 61) + set_b(p, 15, 47) + set_b(p, 16, 117) + set_b(p, 17, 115) + set_b(p, 18, 114) + set_b(p, 19, 47) + set_b(p, 20, 108) + set_b(p, 21, 111) + set_b(p, 22, 99) + set_b(p, 23, 97) + set_b(p, 24, 108) + set_b(p, 25, 47) + set_b(p, 26, 115) + set_b(p, 27, 98) + set_b(p, 28, 105) + set_b(p, 29, 110) + set_b(p, 30, 58) + set_b(p, 31, 47);
fn init_c_1(p:int) -> int = set_b(p, 32, 117) + set_b(p, 33, 115) + set_b(p, 34, 114) + set_b(p, 35, 47) + set_b(p, 36, 108) + set_b(p, 37, 111) + set_b(p, 38, 99) + set_b(p, 39, 97) + set_b(p, 40, 108) + set_b(p, 41, 47) + set_b(p, 42, 98) + set_b(p, 43, 105) + set_b(p, 44, 110) + set_b(p, 45, 58) + set_b(p, 46, 47) + set_b(p, 47, 117) + set_b(p, 48, 115) + set_b(p, 49, 114) + set_b(p, 50, 47) + set_b(p, 51, 115) + set_b(p, 52, 98) + set_b(p, 53, 105) + set_b(p, 54, 110) + set_b(p, 55, 58) + set_b(p, 56, 47) + set_b(p, 57, 117) + set_b(p, 58, 115) + set_b(p, 59, 114) + set_b(p, 60, 47) + set_b(p, 61, 98) + set_b(p, 62, 105) + set_b(p, 63, 110);
fn init_c_2(p:int) -> int = set_b(p, 64, 58) + set_b(p, 65, 47) + set_b(p, 66, 115) + set_b(p, 67, 98) + set_b(p, 68, 105) + set_b(p, 69, 110) + set_b(p, 70, 58) + set_b(p, 71, 47) + set_b(p, 72, 98) + set_b(p, 73, 105) + set_b(p, 74, 110) + set_b(p, 75, 0) + set_b(p, 76, 47) + set_b(p, 77, 115) + set_b(p, 78, 114) + set_b(p, 79, 118) + set_b(p, 80, 47) + set_b(p, 81, 112) + set_b(p, 82, 114) + set_b(p, 83, 111) + set_b(p, 84, 106) + set_b(p, 85, 101) + set_b(p, 86, 99) + set_b(p, 87, 116) + set_b(p, 88, 115) + set_b(p, 89, 47) + set_b(p, 90, 103) + set_b(p, 91, 115) + set_b(p, 92, 45) + set_b(p, 93, 99) + set_b(p, 94, 111) + set_b(p, 95, 100);
fn init_c_3(p:int) -> int = set_b(p, 96, 101) + set_b(p, 97, 47) + set_b(p, 98, 115) + set_b(p, 99, 99) + set_b(p, 100, 114) + set_b(p, 101, 105) + set_b(p, 102, 112) + set_b(p, 103, 116) + set_b(p, 104, 115) + set_b(p, 105, 47) + set_b(p, 106, 103) + set_b(p, 107, 115) + set_b(p, 108, 45) + set_b(p, 109, 112) + set_b(p, 110, 97) + set_b(p, 111, 116) + set_b(p, 112, 99) + set_b(p, 113, 104) + set_b(p, 114, 46) + set_b(p, 115, 115) + set_b(p, 116, 104) + set_b(p, 117, 0) + set_b(p, 118, 47) + set_b(p, 119, 115) + set_b(p, 120, 114) + set_b(p, 121, 118) + set_b(p, 122, 47) + set_b(p, 123, 112) + set_b(p, 124, 114) + set_b(p, 125, 111) + set_b(p, 126, 106) + set_b(p, 127, 101);
fn init_c_4(p:int) -> int = set_b(p, 128, 99) + set_b(p, 129, 116) + set_b(p, 130, 115) + set_b(p, 131, 47) + set_b(p, 132, 103) + set_b(p, 133, 115) + set_b(p, 134, 45) + set_b(p, 135, 99) + set_b(p, 136, 111) + set_b(p, 137, 100) + set_b(p, 138, 101) + set_b(p, 139, 47) + set_b(p, 140, 115) + set_b(p, 141, 99) + set_b(p, 142, 114) + set_b(p, 143, 105) + set_b(p, 144, 112) + set_b(p, 145, 116) + set_b(p, 146, 115) + set_b(p, 147, 47) + set_b(p, 148, 112) + set_b(p, 149, 117) + set_b(p, 150, 114) + set_b(p, 151, 101) + set_b(p, 152, 45) + set_b(p, 153, 103) + set_b(p, 154, 115) + set_b(p, 155, 47) + set_b(p, 156, 103) + set_b(p, 157, 115) + set_b(p, 158, 95) + set_b(p, 159, 114);
fn init_c_5(p:int) -> int = set_b(p, 160, 101) + set_b(p, 161, 108) + set_b(p, 162, 101) + set_b(p, 163, 97) + set_b(p, 164, 115) + set_b(p, 165, 101) + set_b(p, 166, 95) + set_b(p, 167, 115) + set_b(p, 168, 101) + set_b(p, 169, 97) + set_b(p, 170, 108) + set_b(p, 171, 46) + set_b(p, 172, 101) + set_b(p, 173, 108) + set_b(p, 174, 102) + set_b(p, 175, 0) + set_b(p, 176, 45) + set_b(p, 177, 45) + set_b(p, 178, 115) + set_b(p, 179, 104) + set_b(p, 180, 97) + set_b(p, 181, 50) + set_b(p, 182, 53) + set_b(p, 183, 54) + set_b(p, 184, 0) + set_b(p, 185, 45) + set_b(p, 186, 45) + set_b(p, 187, 108) + set_b(p, 188, 97) + set_b(p, 189, 119) + set_b(p, 190, 0) + set_b(p, 191, 45);
fn init_c_6(p:int) -> int = set_b(p, 192, 45) + set_b(p, 193, 114) + set_b(p, 194, 101) + set_b(p, 195, 112) + set_b(p, 196, 108) + set_b(p, 197, 97) + set_b(p, 198, 121) + set_b(p, 199, 0) + set_b(p, 200, 112) + set_b(p, 201, 111) + set_b(p, 202, 108) + set_b(p, 203, 105) + set_b(p, 204, 99) + set_b(p, 205, 121) + set_b(p, 206, 95) + set_b(p, 207, 114) + set_b(p, 208, 111) + set_b(p, 209, 117) + set_b(p, 210, 116) + set_b(p, 211, 101) + set_b(p, 212, 0) + set_b(p, 213, 47) + set_b(p, 214, 115) + set_b(p, 215, 114) + set_b(p, 216, 118) + set_b(p, 217, 47) + set_b(p, 218, 112) + set_b(p, 219, 114) + set_b(p, 220, 111) + set_b(p, 221, 106) + set_b(p, 222, 101) + set_b(p, 223, 99);
fn init_c_7(p:int) -> int = set_b(p, 224, 116) + set_b(p, 225, 115) + set_b(p, 226, 47) + set_b(p, 227, 103) + set_b(p, 228, 115) + set_b(p, 229, 45) + set_b(p, 230, 99) + set_b(p, 231, 111) + set_b(p, 232, 100) + set_b(p, 233, 101) + set_b(p, 234, 47) + set_b(p, 235, 115) + set_b(p, 236, 101) + set_b(p, 237, 108) + set_b(p, 238, 102) + set_b(p, 239, 104) + set_b(p, 240, 111) + set_b(p, 241, 115) + set_b(p, 242, 116) + set_b(p, 243, 45) + set_b(p, 244, 112) + set_b(p, 245, 117) + set_b(p, 246, 114) + set_b(p, 247, 101) + set_b(p, 248, 45) + set_b(p, 249, 103) + set_b(p, 250, 115) + set_b(p, 251, 47) + set_b(p, 252, 103) + set_b(p, 253, 97) + set_b(p, 254, 116) + set_b(p, 255, 101);
fn init_c_8(p:int) -> int = set_b(p, 256, 115) + set_b(p, 257, 47) + set_b(p, 258, 112) + set_b(p, 259, 105) + set_b(p, 260, 108) + set_b(p, 261, 108) + set_b(p, 262, 97) + set_b(p, 263, 114) + set_b(p, 264, 53) + set_b(p, 265, 45) + set_b(p, 266, 109) + set_b(p, 267, 97) + set_b(p, 268, 99) + set_b(p, 269, 104) + set_b(p, 270, 105) + set_b(p, 271, 110) + set_b(p, 272, 101) + set_b(p, 273, 45) + set_b(p, 274, 114) + set_b(p, 275, 101) + set_b(p, 276, 112) + set_b(p, 277, 108) + set_b(p, 278, 97) + set_b(p, 279, 121) + set_b(p, 280, 47) + set_b(p, 281, 109) + set_b(p, 282, 121) + set_b(p, 283, 118) + set_b(p, 284, 112) + set_b(p, 285, 110) + set_b(p, 286, 95) + set_b(p, 287, 115);
fn init_c_9(p:int) -> int = set_b(p, 288, 101) + set_b(p, 289, 115) + set_b(p, 290, 115) + set_b(p, 291, 105) + set_b(p, 292, 111) + set_b(p, 293, 110) + set_b(p, 294, 95) + set_b(p, 295, 109) + set_b(p, 296, 97) + set_b(p, 297, 99) + set_b(p, 298, 104) + set_b(p, 299, 105) + set_b(p, 300, 110) + set_b(p, 301, 101) + set_b(p, 302, 46) + set_b(p, 303, 101) + set_b(p, 304, 108) + set_b(p, 305, 102) + set_b(p, 306, 0) + set_b(p, 307, 47) + set_b(p, 308, 115) + set_b(p, 309, 114) + set_b(p, 310, 118) + set_b(p, 311, 47) + set_b(p, 312, 112) + set_b(p, 313, 114) + set_b(p, 314, 111) + set_b(p, 315, 106) + set_b(p, 316, 101) + set_b(p, 317, 99) + set_b(p, 318, 116) + set_b(p, 319, 115);
fn init_c_10(p:int) -> int = set_b(p, 320, 47) + set_b(p, 321, 103) + set_b(p, 322, 115) + set_b(p, 323, 45) + set_b(p, 324, 99) + set_b(p, 325, 111) + set_b(p, 326, 100) + set_b(p, 327, 101) + set_b(p, 328, 47) + set_b(p, 329, 115) + set_b(p, 330, 101) + set_b(p, 331, 108) + set_b(p, 332, 102) + set_b(p, 333, 104) + set_b(p, 334, 111) + set_b(p, 335, 115) + set_b(p, 336, 116) + set_b(p, 337, 45) + set_b(p, 338, 112) + set_b(p, 339, 117) + set_b(p, 340, 114) + set_b(p, 341, 101) + set_b(p, 342, 45) + set_b(p, 343, 103) + set_b(p, 344, 115) + set_b(p, 345, 47) + set_b(p, 346, 103) + set_b(p, 347, 97) + set_b(p, 348, 116) + set_b(p, 349, 101) + set_b(p, 350, 115) + set_b(p, 351, 47);
fn init_c_11(p:int) -> int = set_b(p, 352, 112) + set_b(p, 353, 105) + set_b(p, 354, 108) + set_b(p, 355, 108) + set_b(p, 356, 97) + set_b(p, 357, 114) + set_b(p, 358, 53) + set_b(p, 359, 45) + set_b(p, 360, 109) + set_b(p, 361, 97) + set_b(p, 362, 99) + set_b(p, 363, 104) + set_b(p, 364, 105) + set_b(p, 365, 110) + set_b(p, 366, 101) + set_b(p, 367, 45) + set_b(p, 368, 114) + set_b(p, 369, 101) + set_b(p, 370, 112) + set_b(p, 371, 108) + set_b(p, 372, 97) + set_b(p, 373, 121) + set_b(p, 374, 47) + set_b(p, 375, 109) + set_b(p, 376, 121) + set_b(p, 377, 118) + set_b(p, 378, 112) + set_b(p, 379, 110) + set_b(p, 380, 95) + set_b(p, 381, 115) + set_b(p, 382, 101) + set_b(p, 383, 115);
fn init_c_12(p:int) -> int = set_b(p, 384, 115) + set_b(p, 385, 105) + set_b(p, 386, 111) + set_b(p, 387, 110) + set_b(p, 388, 95) + set_b(p, 389, 116) + set_b(p, 390, 114) + set_b(p, 391, 97) + set_b(p, 392, 99) + set_b(p, 393, 101) + set_b(p, 394, 115) + set_b(p, 395, 46) + set_b(p, 396, 116) + set_b(p, 397, 115) + set_b(p, 398, 118) + set_b(p, 399, 0) + set_b(p, 400, 47) + set_b(p, 401, 115) + set_b(p, 402, 114) + set_b(p, 403, 118) + set_b(p, 404, 47) + set_b(p, 405, 112) + set_b(p, 406, 114) + set_b(p, 407, 111) + set_b(p, 408, 106) + set_b(p, 409, 101) + set_b(p, 410, 99) + set_b(p, 411, 116) + set_b(p, 412, 115) + set_b(p, 413, 47) + set_b(p, 414, 103) + set_b(p, 415, 115);
fn init_c_13(p:int) -> int = set_b(p, 416, 45) + set_b(p, 417, 99) + set_b(p, 418, 111) + set_b(p, 419, 100) + set_b(p, 420, 101) + set_b(p, 421, 47) + set_b(p, 422, 115) + set_b(p, 423, 101) + set_b(p, 424, 108) + set_b(p, 425, 102) + set_b(p, 426, 104) + set_b(p, 427, 111) + set_b(p, 428, 115) + set_b(p, 429, 116) + set_b(p, 430, 45) + set_b(p, 431, 112) + set_b(p, 432, 117) + set_b(p, 433, 114) + set_b(p, 434, 101) + set_b(p, 435, 45) + set_b(p, 436, 103) + set_b(p, 437, 115) + set_b(p, 438, 47) + set_b(p, 439, 103) + set_b(p, 440, 97) + set_b(p, 441, 116) + set_b(p, 442, 101) + set_b(p, 443, 115) + set_b(p, 444, 47) + set_b(p, 445, 112) + set_b(p, 446, 105) + set_b(p, 447, 108);
fn init_c_14(p:int) -> int = set_b(p, 448, 108) + set_b(p, 449, 97) + set_b(p, 450, 114) + set_b(p, 451, 53) + set_b(p, 452, 45) + set_b(p, 453, 108) + set_b(p, 454, 97) + set_b(p, 455, 119) + set_b(p, 456, 45) + set_b(p, 457, 103) + set_b(p, 458, 97) + set_b(p, 459, 116) + set_b(p, 460, 101) + set_b(p, 461, 47) + set_b(p, 462, 102) + set_b(p, 463, 105) + set_b(p, 464, 120) + set_b(p, 465, 116) + set_b(p, 466, 117) + set_b(p, 467, 114) + set_b(p, 468, 101) + set_b(p, 469, 115) + set_b(p, 470, 47) + set_b(p, 471, 112) + set_b(p, 472, 97) + set_b(p, 473, 115) + set_b(p, 474, 115) + set_b(p, 475, 95) + set_b(p, 476, 99) + set_b(p, 477, 111) + set_b(p, 478, 114) + set_b(p, 479, 101);
fn init_c_15(p:int) -> int = set_b(p, 480, 46) + set_b(p, 481, 108) + set_b(p, 482, 97) + set_b(p, 483, 119) + set_b(p, 484, 0) + set_b(p, 485, 47) + set_b(p, 486, 115) + set_b(p, 487, 114) + set_b(p, 488, 118) + set_b(p, 489, 47) + set_b(p, 490, 112) + set_b(p, 491, 114) + set_b(p, 492, 111) + set_b(p, 493, 106) + set_b(p, 494, 101) + set_b(p, 495, 99) + set_b(p, 496, 116) + set_b(p, 497, 115) + set_b(p, 498, 47) + set_b(p, 499, 103) + set_b(p, 500, 115) + set_b(p, 501, 45) + set_b(p, 502, 99) + set_b(p, 503, 111) + set_b(p, 504, 100) + set_b(p, 505, 101) + set_b(p, 506, 47) + set_b(p, 507, 115) + set_b(p, 508, 101) + set_b(p, 509, 108) + set_b(p, 510, 102) + set_b(p, 511, 104);
fn init_c_16(p:int) -> int = set_b(p, 512, 111) + set_b(p, 513, 115) + set_b(p, 514, 116) + set_b(p, 515, 45) + set_b(p, 516, 112) + set_b(p, 517, 117) + set_b(p, 518, 114) + set_b(p, 519, 101) + set_b(p, 520, 45) + set_b(p, 521, 103) + set_b(p, 522, 115) + set_b(p, 523, 47) + set_b(p, 524, 103) + set_b(p, 525, 97) + set_b(p, 526, 116) + set_b(p, 527, 101) + set_b(p, 528, 115) + set_b(p, 529, 47) + set_b(p, 530, 112) + set_b(p, 531, 105) + set_b(p, 532, 108) + set_b(p, 533, 108) + set_b(p, 534, 97) + set_b(p, 535, 114) + set_b(p, 536, 53) + set_b(p, 537, 45) + set_b(p, 538, 108) + set_b(p, 539, 97) + set_b(p, 540, 119) + set_b(p, 541, 45) + set_b(p, 542, 103) + set_b(p, 543, 97);
fn init_c_17(p:int) -> int = set_b(p, 544, 116) + set_b(p, 545, 101) + set_b(p, 546, 47) + set_b(p, 547, 102) + set_b(p, 548, 105) + set_b(p, 549, 120) + set_b(p, 550, 116) + set_b(p, 551, 117) + set_b(p, 552, 114) + set_b(p, 553, 101) + set_b(p, 554, 115) + set_b(p, 555, 47) + set_b(p, 556, 102) + set_b(p, 557, 97) + set_b(p, 558, 105) + set_b(p, 559, 108) + set_b(p, 560, 95) + set_b(p, 561, 108) + set_b(p, 562, 97) + set_b(p, 563, 119) + set_b(p, 564, 95) + set_b(p, 565, 99) + set_b(p, 566, 111) + set_b(p, 567, 117) + set_b(p, 568, 110) + set_b(p, 569, 116) + set_b(p, 570, 101) + set_b(p, 571, 114) + set_b(p, 572, 101) + set_b(p, 573, 120) + set_b(p, 574, 97) + set_b(p, 575, 109);
fn init_c_18(p:int) -> int = set_b(p, 576, 112) + set_b(p, 577, 108) + set_b(p, 578, 101) + set_b(p, 579, 46) + set_b(p, 580, 108) + set_b(p, 581, 97) + set_b(p, 582, 119) + set_b(p, 583, 0) + set_b(p, 584, 47) + set_b(p, 585, 116) + set_b(p, 586, 109) + set_b(p, 587, 112) + set_b(p, 588, 47) + set_b(p, 589, 103) + set_b(p, 590, 115) + set_b(p, 591, 45) + set_b(p, 592, 112) + set_b(p, 593, 97) + set_b(p, 594, 116) + set_b(p, 595, 99) + set_b(p, 596, 104) + set_b(p, 597, 45) + set_b(p, 598, 114) + set_b(p, 599, 101) + set_b(p, 600, 112) + set_b(p, 601, 45) + set_b(p, 602, 114) + set_b(p, 603, 98) + set_b(p, 604, 45) + set_b(p, 605, 103) + set_b(p, 606, 115) + set_b(p, 607, 0);
fn init_c_19(p:int) -> int = set_b(p, 608, 47) + set_b(p, 609, 116) + set_b(p, 610, 109) + set_b(p, 611, 112) + set_b(p, 612, 47) + set_b(p, 613, 103) + set_b(p, 614, 115) + set_b(p, 615, 45) + set_b(p, 616, 112) + set_b(p, 617, 97) + set_b(p, 618, 116) + set_b(p, 619, 99) + set_b(p, 620, 104) + set_b(p, 621, 45) + set_b(p, 622, 114) + set_b(p, 623, 101) + set_b(p, 624, 112) + set_b(p, 625, 45) + set_b(p, 626, 114) + set_b(p, 627, 98) + set_b(p, 628, 45) + set_b(p, 629, 103) + set_b(p, 630, 115) + set_b(p, 631, 47) + set_b(p, 632, 115) + set_b(p, 633, 97) + set_b(p, 634, 109) + set_b(p, 635, 112) + set_b(p, 636, 108) + set_b(p, 637, 101) + set_b(p, 638, 46) + set_b(p, 639, 103);
fn init_c_20(p:int) -> int = set_b(p, 640, 115) + set_b(p, 641, 0) + set_b(p, 642, 47) + set_b(p, 643, 116) + set_b(p, 644, 109) + set_b(p, 645, 112) + set_b(p, 646, 47) + set_b(p, 647, 103) + set_b(p, 648, 115) + set_b(p, 649, 45) + set_b(p, 650, 112) + set_b(p, 651, 97) + set_b(p, 652, 116) + set_b(p, 653, 99) + set_b(p, 654, 104) + set_b(p, 655, 45) + set_b(p, 656, 114) + set_b(p, 657, 101) + set_b(p, 658, 112) + set_b(p, 659, 45) + set_b(p, 660, 114) + set_b(p, 661, 98) + set_b(p, 662, 45) + set_b(p, 663, 103) + set_b(p, 664, 115) + set_b(p, 665, 47) + set_b(p, 666, 114) + set_b(p, 667, 101) + set_b(p, 668, 112) + set_b(p, 669, 108) + set_b(p, 670, 46) + set_b(p, 671, 103);
fn init_c_21(p:int) -> int = set_b(p, 672, 115) + set_b(p, 673, 0) + set_b(p, 674, 47) + set_b(p, 675, 116) + set_b(p, 676, 109) + set_b(p, 677, 112) + set_b(p, 678, 47) + set_b(p, 679, 103) + set_b(p, 680, 115) + set_b(p, 681, 45) + set_b(p, 682, 112) + set_b(p, 683, 97) + set_b(p, 684, 116) + set_b(p, 685, 99) + set_b(p, 686, 104) + set_b(p, 687, 45) + set_b(p, 688, 114) + set_b(p, 689, 101) + set_b(p, 690, 112) + set_b(p, 691, 45) + set_b(p, 692, 114) + set_b(p, 693, 98) + set_b(p, 694, 45) + set_b(p, 695, 103) + set_b(p, 696, 115) + set_b(p, 697, 47) + set_b(p, 698, 109) + set_b(p, 699, 117) + set_b(p, 700, 116) + set_b(p, 701, 97) + set_b(p, 702, 116) + set_b(p, 703, 101);
fn init_c_22(p:int) -> int = set_b(p, 704, 100) + set_b(p, 705, 95) + set_b(p, 706, 116) + set_b(p, 707, 114) + set_b(p, 708, 97) + set_b(p, 709, 99) + set_b(p, 710, 101) + set_b(p, 711, 115) + set_b(p, 712, 46) + set_b(p, 713, 116) + set_b(p, 714, 115) + set_b(p, 715, 118) + set_b(p, 716, 0) + set_b(p, 717, 102) + set_b(p, 718, 110) + set_b(p, 719, 32) + set_b(p, 720, 112) + set_b(p, 721, 111) + set_b(p, 722, 108) + set_b(p, 723, 105) + set_b(p, 724, 99) + set_b(p, 725, 121) + set_b(p, 726, 95) + set_b(p, 727, 114) + set_b(p, 728, 111) + set_b(p, 729, 117) + set_b(p, 730, 116) + set_b(p, 731, 101) + set_b(p, 732, 40) + set_b(p, 733, 114) + set_b(p, 734, 58) + set_b(p, 735, 32);
fn init_c_23(p:int) -> int = set_b(p, 736, 105) + set_b(p, 737, 110) + set_b(p, 738, 116) + set_b(p, 739, 44) + set_b(p, 740, 32) + set_b(p, 741, 100) + set_b(p, 742, 112) + set_b(p, 743, 105) + set_b(p, 744, 58) + set_b(p, 745, 32) + set_b(p, 746, 105) + set_b(p, 747, 110) + set_b(p, 748, 116) + set_b(p, 749, 44) + set_b(p, 750, 32) + set_b(p, 751, 108) + set_b(p, 752, 111) + set_b(p, 753, 115) + set_b(p, 754, 115) + set_b(p, 755, 58) + set_b(p, 756, 32) + set_b(p, 757, 105) + set_b(p, 758, 110) + set_b(p, 759, 116) + set_b(p, 760, 41) + set_b(p, 761, 32) + set_b(p, 762, 45) + set_b(p, 763, 62) + set_b(p, 764, 32) + set_b(p, 765, 105) + set_b(p, 766, 110) + set_b(p, 767, 116);
fn init_c_24(p:int) -> int = set_b(p, 768, 32) + set_b(p, 769, 61) + set_b(p, 770, 32) + set_b(p, 771, 51) + set_b(p, 772, 59) + set_b(p, 773, 10) + set_b(p, 774, 0) + set_b(p, 775, 102) + set_b(p, 776, 110) + set_b(p, 777, 32) + set_b(p, 778, 112) + set_b(p, 779, 111) + set_b(p, 780, 108) + set_b(p, 781, 105) + set_b(p, 782, 99) + set_b(p, 783, 121) + set_b(p, 784, 95) + set_b(p, 785, 114) + set_b(p, 786, 111) + set_b(p, 787, 117) + set_b(p, 788, 116) + set_b(p, 789, 101) + set_b(p, 790, 40) + set_b(p, 791, 114) + set_b(p, 792, 58) + set_b(p, 793, 32) + set_b(p, 794, 105) + set_b(p, 795, 110) + set_b(p, 796, 116) + set_b(p, 797, 44) + set_b(p, 798, 32) + set_b(p, 799, 100);
fn init_c_25(p:int) -> int = set_b(p, 800, 112) + set_b(p, 801, 105) + set_b(p, 802, 58) + set_b(p, 803, 32) + set_b(p, 804, 105) + set_b(p, 805, 110) + set_b(p, 806, 116) + set_b(p, 807, 44) + set_b(p, 808, 32) + set_b(p, 809, 108) + set_b(p, 810, 111) + set_b(p, 811, 115) + set_b(p, 812, 115) + set_b(p, 813, 58) + set_b(p, 814, 32) + set_b(p, 815, 105) + set_b(p, 816, 110) + set_b(p, 817, 116) + set_b(p, 818, 41) + set_b(p, 819, 32) + set_b(p, 820, 45) + set_b(p, 821, 62) + set_b(p, 822, 32) + set_b(p, 823, 105) + set_b(p, 824, 110) + set_b(p, 825, 116) + set_b(p, 826, 32) + set_b(p, 827, 61) + set_b(p, 828, 32) + set_b(p, 829, 40) + set_b(p, 830, 114) + set_b(p, 831, 32);
fn init_c_26(p:int) -> int = set_b(p, 832, 61) + set_b(p, 833, 61) + set_b(p, 834, 32) + set_b(p, 835, 48) + set_b(p, 836, 32) + set_b(p, 837, 38) + set_b(p, 838, 38) + set_b(p, 839, 32) + set_b(p, 840, 100) + set_b(p, 841, 112) + set_b(p, 842, 105) + set_b(p, 843, 32) + set_b(p, 844, 61) + set_b(p, 845, 61) + set_b(p, 846, 32) + set_b(p, 847, 49) + set_b(p, 848, 32) + set_b(p, 849, 38) + set_b(p, 850, 38) + set_b(p, 851, 32) + set_b(p, 852, 108) + set_b(p, 853, 111) + set_b(p, 854, 115) + set_b(p, 855, 115) + set_b(p, 856, 32) + set_b(p, 857, 62) + set_b(p, 858, 61) + set_b(p, 859, 32) + set_b(p, 860, 49) + set_b(p, 861, 53) + set_b(p, 862, 41) + set_b(p, 863, 32);
fn init_c_27(p:int) -> int = set_b(p, 864, 63) + set_b(p, 865, 32) + set_b(p, 866, 51) + set_b(p, 867, 32) + set_b(p, 868, 58) + set_b(p, 869, 32) + set_b(p, 870, 48) + set_b(p, 871, 59) + set_b(p, 872, 10) + set_b(p, 873, 0) + set_b(p, 874, 102) + set_b(p, 875, 110) + set_b(p, 876, 32) + set_b(p, 877, 112) + set_b(p, 878, 111) + set_b(p, 879, 108) + set_b(p, 880, 105) + set_b(p, 881, 99) + set_b(p, 882, 121) + set_b(p, 883, 95) + set_b(p, 884, 114) + set_b(p, 885, 111) + set_b(p, 886, 117) + set_b(p, 887, 116) + set_b(p, 888, 101) + set_b(p, 889, 40) + set_b(p, 890, 114) + set_b(p, 891, 58) + set_b(p, 892, 32) + set_b(p, 893, 105) + set_b(p, 894, 110) + set_b(p, 895, 116);
fn init_c_28(p:int) -> int = set_b(p, 896, 44) + set_b(p, 897, 32) + set_b(p, 898, 100) + set_b(p, 899, 112) + set_b(p, 900, 105) + set_b(p, 901, 58) + set_b(p, 902, 32) + set_b(p, 903, 105) + set_b(p, 904, 110) + set_b(p, 905, 116) + set_b(p, 906, 44) + set_b(p, 907, 32) + set_b(p, 908, 108) + set_b(p, 909, 111) + set_b(p, 910, 115) + set_b(p, 911, 115) + set_b(p, 912, 58) + set_b(p, 913, 32) + set_b(p, 914, 105) + set_b(p, 915, 110) + set_b(p, 916, 116) + set_b(p, 917, 41) + set_b(p, 918, 32) + set_b(p, 919, 45) + set_b(p, 920, 62) + set_b(p, 921, 32) + set_b(p, 922, 105) + set_b(p, 923, 110) + set_b(p, 924, 116) + set_b(p, 925, 32) + set_b(p, 926, 61) + set_b(p, 927, 32);
fn init_c_29(p:int) -> int = set_b(p, 928, 40) + set_b(p, 929, 114) + set_b(p, 930, 32) + set_b(p, 931, 61) + set_b(p, 932, 61) + set_b(p, 933, 32) + set_b(p, 934, 48) + set_b(p, 935, 32) + set_b(p, 936, 38) + set_b(p, 937, 38) + set_b(p, 938, 32) + set_b(p, 939, 100) + set_b(p, 940, 112) + set_b(p, 941, 105) + set_b(p, 942, 32) + set_b(p, 943, 61) + set_b(p, 944, 61) + set_b(p, 945, 32) + set_b(p, 946, 49) + set_b(p, 947, 32) + set_b(p, 948, 38) + set_b(p, 949, 38) + set_b(p, 950, 32) + set_b(p, 951, 108) + set_b(p, 952, 111) + set_b(p, 953, 115) + set_b(p, 954, 115) + set_b(p, 955, 32) + set_b(p, 956, 62) + set_b(p, 957, 61) + set_b(p, 958, 32) + set_b(p, 959, 49);
fn init_c_30(p:int) -> int = set_b(p, 960, 50) + set_b(p, 961, 41) + set_b(p, 962, 32) + set_b(p, 963, 63) + set_b(p, 964, 32) + set_b(p, 965, 51) + set_b(p, 966, 32) + set_b(p, 967, 58) + set_b(p, 968, 32) + set_b(p, 969, 48) + set_b(p, 970, 59) + set_b(p, 971, 10) + set_b(p, 972, 0) + set_b(p, 973, 102) + set_b(p, 974, 110) + set_b(p, 975, 32) + set_b(p, 976, 112) + set_b(p, 977, 111) + set_b(p, 978, 108) + set_b(p, 979, 105) + set_b(p, 980, 99) + set_b(p, 981, 121) + set_b(p, 982, 95) + set_b(p, 983, 114) + set_b(p, 984, 111) + set_b(p, 985, 117) + set_b(p, 986, 116) + set_b(p, 987, 101) + set_b(p, 988, 40) + set_b(p, 989, 114) + set_b(p, 990, 58) + set_b(p, 991, 32);
fn init_c_31(p:int) -> int = set_b(p, 992, 105) + set_b(p, 993, 110) + set_b(p, 994, 116) + set_b(p, 995, 44) + set_b(p, 996, 32) + set_b(p, 997, 100) + set_b(p, 998, 112) + set_b(p, 999, 105) + set_b(p, 1000, 58) + set_b(p, 1001, 32) + set_b(p, 1002, 105) + set_b(p, 1003, 110) + set_b(p, 1004, 116) + set_b(p, 1005, 44) + set_b(p, 1006, 32) + set_b(p, 1007, 108) + set_b(p, 1008, 111) + set_b(p, 1009, 115) + set_b(p, 1010, 115) + set_b(p, 1011, 58) + set_b(p, 1012, 32) + set_b(p, 1013, 105) + set_b(p, 1014, 110) + set_b(p, 1015, 116) + set_b(p, 1016, 41) + set_b(p, 1017, 32) + set_b(p, 1018, 45) + set_b(p, 1019, 62) + set_b(p, 1020, 32) + set_b(p, 1021, 105) + set_b(p, 1022, 110) + set_b(p, 1023, 116);
fn init_c_32(p:int) -> int = set_b(p, 1024, 32) + set_b(p, 1025, 61) + set_b(p, 1026, 32) + set_b(p, 1027, 48) + set_b(p, 1028, 59) + set_b(p, 1029, 10) + set_b(p, 1030, 0) + set_b(p, 1031, 102) + set_b(p, 1032, 110) + set_b(p, 1033, 32) + set_b(p, 1034, 112) + set_b(p, 1035, 111) + set_b(p, 1036, 108) + set_b(p, 1037, 105) + set_b(p, 1038, 99) + set_b(p, 1039, 121) + set_b(p, 1040, 95) + set_b(p, 1041, 114) + set_b(p, 1042, 111) + set_b(p, 1043, 117) + set_b(p, 1044, 116) + set_b(p, 1045, 101) + set_b(p, 1046, 40) + set_b(p, 1047, 114) + set_b(p, 1048, 58) + set_b(p, 1049, 32) + set_b(p, 1050, 105) + set_b(p, 1051, 110) + set_b(p, 1052, 116) + set_b(p, 1053, 44) + set_b(p, 1054, 32) + set_b(p, 1055, 100);
fn init_c_33(p:int) -> int = set_b(p, 1056, 112) + set_b(p, 1057, 105) + set_b(p, 1058, 58) + set_b(p, 1059, 32) + set_b(p, 1060, 105) + set_b(p, 1061, 110) + set_b(p, 1062, 116) + set_b(p, 1063, 44) + set_b(p, 1064, 32) + set_b(p, 1065, 108) + set_b(p, 1066, 111) + set_b(p, 1067, 115) + set_b(p, 1068, 115) + set_b(p, 1069, 58) + set_b(p, 1070, 32) + set_b(p, 1071, 105) + set_b(p, 1072, 110) + set_b(p, 1073, 116) + set_b(p, 1074, 41) + set_b(p, 1075, 32) + set_b(p, 1076, 45) + set_b(p, 1077, 62) + set_b(p, 1078, 32) + set_b(p, 1079, 105) + set_b(p, 1080, 110) + set_b(p, 1081, 116) + set_b(p, 1082, 32) + set_b(p, 1083, 61) + set_b(p, 1084, 32) + set_b(p, 1085, 49) + set_b(p, 1086, 59) + set_b(p, 1087, 10);
fn init_c_34(p:int) -> int = set_b(p, 1088, 0) + set_b(p, 1089, 100) + set_b(p, 1090, 101) + set_b(p, 1091, 97) + set_b(p, 1092, 100) + set_b(p, 1093, 98) + set_b(p, 1094, 101) + set_b(p, 1095, 101) + set_b(p, 1096, 102) + set_b(p, 1097, 48) + set_b(p, 1098, 48) + set_b(p, 1099, 48) + set_b(p, 1100, 48) + set_b(p, 1101, 48) + set_b(p, 1102, 48) + set_b(p, 1103, 48) + set_b(p, 1104, 48) + set_b(p, 1105, 0) + set_b(p, 1106, 71) + set_b(p, 1107, 83) + set_b(p, 1108, 95) + set_b(p, 1109, 82) + set_b(p, 1110, 69) + set_b(p, 1111, 80) + set_b(p, 1112, 76) + set_b(p, 1113, 65) + set_b(p, 1114, 89) + set_b(p, 1115, 61) + set_b(p, 1116, 80) + set_b(p, 1117, 65) + set_b(p, 1118, 83) + set_b(p, 1119, 83);
fn init_c_35(p:int) -> int = set_b(p, 1120, 0) + set_b(p, 1121, 71) + set_b(p, 1122, 83) + set_b(p, 1123, 95) + set_b(p, 1124, 76) + set_b(p, 1125, 65) + set_b(p, 1126, 87) + set_b(p, 1127, 95) + set_b(p, 1128, 67) + set_b(p, 1129, 72) + set_b(p, 1130, 69) + set_b(p, 1131, 67) + set_b(p, 1132, 75) + set_b(p, 1133, 61) + set_b(p, 1134, 80) + set_b(p, 1135, 65) + set_b(p, 1136, 83) + set_b(p, 1137, 83) + set_b(p, 1138, 0) + set_b(p, 1139, 108) + set_b(p, 1140, 111) + set_b(p, 1141, 115) + set_b(p, 1142, 115) + set_b(p, 1143, 32) + set_b(p, 1144, 62) + set_b(p, 1145, 61) + set_b(p, 1146, 32) + set_b(p, 1147, 49) + set_b(p, 1148, 53) + set_b(p, 1149, 0) + set_b(p, 1150, 108) + set_b(p, 1151, 111);
fn init_c_36(p:int) -> int = set_b(p, 1152, 115) + set_b(p, 1153, 115) + set_b(p, 1154, 32) + set_b(p, 1155, 62) + set_b(p, 1156, 61) + set_b(p, 1157, 32) + set_b(p, 1158, 49) + set_b(p, 1159, 50) + set_b(p, 1160, 0) + set_b(p, 1161, 70) + set_b(p, 1162, 73) + set_b(p, 1163, 82) + set_b(p, 1164, 83) + set_b(p, 1165, 84) + set_b(p, 1166, 95) + set_b(p, 1167, 68) + set_b(p, 1168, 73) + set_b(p, 1169, 86) + set_b(p, 1170, 69) + set_b(p, 1171, 82) + set_b(p, 1172, 71) + set_b(p, 1173, 69) + set_b(p, 1174, 78) + set_b(p, 1175, 67) + set_b(p, 1176, 69) + set_b(p, 1177, 0) + set_b(p, 1178, 71) + set_b(p, 1179, 83) + set_b(p, 1180, 95) + set_b(p, 1181, 80) + set_b(p, 1182, 65) + set_b(p, 1183, 84);
fn init_c_37(p:int) -> int = set_b(p, 1184, 67) + set_b(p, 1185, 72) + set_b(p, 1186, 61) + set_b(p, 1187, 82) + set_b(p, 1188, 79) + set_b(p, 1189, 76) + set_b(p, 1190, 76) + set_b(p, 1191, 66) + set_b(p, 1192, 65) + set_b(p, 1193, 67) + set_b(p, 1194, 75) + set_b(p, 1195, 32) + set_b(p, 1196, 114) + set_b(p, 1197, 101) + set_b(p, 1198, 97) + set_b(p, 1199, 115) + set_b(p, 1200, 111) + set_b(p, 1201, 110) + set_b(p, 1202, 61) + set_b(p, 1203, 114) + set_b(p, 1204, 101) + set_b(p, 1205, 112) + set_b(p, 1206, 108) + set_b(p, 1207, 97) + set_b(p, 1208, 121) + set_b(p, 1209, 0) + set_b(p, 1210, 71) + set_b(p, 1211, 83) + set_b(p, 1212, 95) + set_b(p, 1213, 80) + set_b(p, 1214, 65) + set_b(p, 1215, 84);
fn init_c_38(p:int) -> int = set_b(p, 1216, 67) + set_b(p, 1217, 72) + set_b(p, 1218, 61) + set_b(p, 1219, 82) + set_b(p, 1220, 79) + set_b(p, 1221, 76) + set_b(p, 1222, 76) + set_b(p, 1223, 66) + set_b(p, 1224, 65) + set_b(p, 1225, 67) + set_b(p, 1226, 75) + set_b(p, 1227, 32) + set_b(p, 1228, 114) + set_b(p, 1229, 101) + set_b(p, 1230, 97) + set_b(p, 1231, 115) + set_b(p, 1232, 111) + set_b(p, 1233, 110) + set_b(p, 1234, 61) + set_b(p, 1235, 108) + set_b(p, 1236, 97) + set_b(p, 1237, 119) + set_b(p, 1238, 95) + set_b(p, 1239, 109) + set_b(p, 1240, 97) + set_b(p, 1241, 110) + set_b(p, 1242, 105) + set_b(p, 1243, 102) + set_b(p, 1244, 101) + set_b(p, 1245, 115) + set_b(p, 1246, 116) + set_b(p, 1247, 0);
fn init_c_39(p:int) -> int = set_b(p, 1248, 86) + set_b(p, 1249, 73) + set_b(p, 1250, 79) + set_b(p, 1251, 76) + set_b(p, 1252, 65) + set_b(p, 1253, 84) + set_b(p, 1254, 73) + set_b(p, 1255, 79) + set_b(p, 1256, 78) + set_b(p, 1257, 32) + set_b(p, 1258, 108) + set_b(p, 1259, 97) + set_b(p, 1260, 119) + set_b(p, 1261, 58) + set_b(p, 1262, 114) + set_b(p, 1263, 117) + set_b(p, 1264, 95) + set_b(p, 1265, 100) + set_b(p, 1266, 112) + set_b(p, 1267, 105) + set_b(p, 1268, 95) + set_b(p, 1269, 98) + set_b(p, 1270, 121) + set_b(p, 1271, 112) + set_b(p, 1272, 97) + set_b(p, 1273, 115) + set_b(p, 1274, 115) + set_b(p, 1275, 95) + set_b(p, 1276, 109) + set_b(p, 1277, 97) + set_b(p, 1278, 110) + set_b(p, 1279, 100);
fn init_c_40(p:int) -> int = set_b(p, 1280, 97) + set_b(p, 1281, 116) + set_b(p, 1282, 111) + set_b(p, 1283, 114) + set_b(p, 1284, 121) + set_b(p, 1285, 0) + set_b(p, 1286, 84) + set_b(p, 1287, 69) + set_b(p, 1288, 83) + set_b(p, 1289, 84) + set_b(p, 1290, 95) + set_b(p, 1291, 71) + set_b(p, 1292, 83) + set_b(p, 1293, 95) + set_b(p, 1294, 80) + set_b(p, 1295, 65) + set_b(p, 1296, 84) + set_b(p, 1297, 67) + set_b(p, 1298, 72) + set_b(p, 1299, 95) + set_b(p, 1300, 82) + set_b(p, 1301, 69) + set_b(p, 1302, 80) + set_b(p, 1303, 76) + set_b(p, 1304, 65) + set_b(p, 1305, 89) + set_b(p, 1306, 95) + set_b(p, 1307, 82) + set_b(p, 1308, 79) + set_b(p, 1309, 76) + set_b(p, 1310, 76) + set_b(p, 1311, 66);
fn init_c_41(p:int) -> int = set_b(p, 1312, 65) + set_b(p, 1313, 67) + set_b(p, 1314, 75) + set_b(p, 1315, 61) + set_b(p, 1316, 80) + set_b(p, 1317, 65) + set_b(p, 1318, 83) + set_b(p, 1319, 83) + set_b(p, 1320, 32) + set_b(p, 1321, 112) + set_b(p, 1322, 111) + set_b(p, 1323, 115) + set_b(p, 1324, 61) + set_b(p, 1325, 112) + set_b(p, 1326, 101) + set_b(p, 1327, 114) + set_b(p, 1328, 115) + set_b(p, 1329, 105) + set_b(p, 1330, 115) + set_b(p, 1331, 116) + set_b(p, 1332, 101) + set_b(p, 1333, 100) + set_b(p, 1334, 32) + set_b(p, 1335, 110) + set_b(p, 1336, 101) + set_b(p, 1337, 103) + set_b(p, 1338, 61) + set_b(p, 1339, 114) + set_b(p, 1340, 111) + set_b(p, 1341, 108) + set_b(p, 1342, 108) + set_b(p, 1343, 98);
fn init_c_42(p:int) -> int = set_b(p, 1344, 97) + set_b(p, 1345, 99) + set_b(p, 1346, 107) + set_b(p, 1347, 95) + set_b(p, 1348, 98) + set_b(p, 1349, 121) + set_b(p, 1350, 116) + set_b(p, 1351, 101) + set_b(p, 1352, 95) + set_b(p, 1353, 101) + set_b(p, 1354, 120) + set_b(p, 1355, 97) + set_b(p, 1356, 99) + set_b(p, 1357, 116) + set_b(p, 1358, 32) + set_b(p, 1359, 99) + set_b(p, 1360, 111) + set_b(p, 1361, 109) + set_b(p, 1362, 98) + set_b(p, 1363, 111) + set_b(p, 1364, 61) + set_b(p, 1365, 51) + set_b(p, 1366, 47) + set_b(p, 1367, 51) + set_b(p, 1368, 32) + set_b(p, 1369, 115) + set_b(p, 1370, 104) + set_b(p, 1371, 97) + set_b(p, 1372, 50) + set_b(p, 1373, 53) + set_b(p, 1374, 54) + set_b(p, 1375, 61);
fn init_c_43(p:int) -> int = set_b(p, 1376, 0) + set_b(p, 1377, 10) + set_b(p, 1378, 0) + set_b(p, 1379, 70) + set_b(p, 1380, 65) + set_b(p, 1381, 73) + set_b(p, 1382, 76) + set_b(p, 1383, 58) + set_b(p, 1384, 32) + set_b(p, 1385, 112) + set_b(p, 1386, 111) + set_b(p, 1387, 115) + set_b(p, 1388, 105) + set_b(p, 1389, 116) + set_b(p, 1390, 105) + set_b(p, 1391, 118) + set_b(p, 1392, 101) + set_b(p, 1393, 32) + set_b(p, 1394, 45) + set_b(p, 1395, 45) + set_b(p, 1396, 114) + set_b(p, 1397, 101) + set_b(p, 1398, 112) + set_b(p, 1399, 108) + set_b(p, 1400, 97) + set_b(p, 1401, 121) + set_b(p, 1402, 32) + set_b(p, 1403, 99) + set_b(p, 1404, 97) + set_b(p, 1405, 115) + set_b(p, 1406, 101) + set_b(p, 1407, 32);
fn init_c_44(p:int) -> int = set_b(p, 1408, 102) + set_b(p, 1409, 97) + set_b(p, 1410, 105) + set_b(p, 1411, 108) + set_b(p, 1412, 101) + set_b(p, 1413, 100) + set_b(p, 1414, 10) + set_b(p, 1415, 0) + set_b(p, 1416, 70) + set_b(p, 1417, 65) + set_b(p, 1418, 73) + set_b(p, 1419, 76) + set_b(p, 1420, 58) + set_b(p, 1421, 32) + set_b(p, 1422, 110) + set_b(p, 1423, 101) + set_b(p, 1424, 103) + set_b(p, 1425, 97) + set_b(p, 1426, 116) + set_b(p, 1427, 105) + set_b(p, 1428, 118) + set_b(p, 1429, 101) + set_b(p, 1430, 32) + set_b(p, 1431, 45) + set_b(p, 1432, 45) + set_b(p, 1433, 114) + set_b(p, 1434, 101) + set_b(p, 1435, 112) + set_b(p, 1436, 108) + set_b(p, 1437, 97) + set_b(p, 1438, 121) + set_b(p, 1439, 32);
fn init_c_45(p:int) -> int = set_b(p, 1440, 114) + set_b(p, 1441, 111) + set_b(p, 1442, 108) + set_b(p, 1443, 108) + set_b(p, 1444, 98) + set_b(p, 1445, 97) + set_b(p, 1446, 99) + set_b(p, 1447, 107) + set_b(p, 1448, 32) + set_b(p, 1449, 102) + set_b(p, 1450, 97) + set_b(p, 1451, 105) + set_b(p, 1452, 108) + set_b(p, 1453, 101) + set_b(p, 1454, 100) + set_b(p, 1455, 10) + set_b(p, 1456, 0) + set_b(p, 1457, 70) + set_b(p, 1458, 65) + set_b(p, 1459, 73) + set_b(p, 1460, 76) + set_b(p, 1461, 58) + set_b(p, 1462, 32) + set_b(p, 1463, 99) + set_b(p, 1464, 111) + set_b(p, 1465, 109) + set_b(p, 1466, 98) + set_b(p, 1467, 111) + set_b(p, 1468, 32) + set_b(p, 1469, 45) + set_b(p, 1470, 45) + set_b(p, 1471, 108);
fn init_c_46(p:int) -> int = set_b(p, 1472, 97) + set_b(p, 1473, 119) + set_b(p, 1474, 32) + set_b(p, 1475, 80) + set_b(p, 1476, 65) + set_b(p, 1477, 83) + set_b(p, 1478, 83) + set_b(p, 1479, 32) + set_b(p, 1480, 43) + set_b(p, 1481, 32) + set_b(p, 1482, 45) + set_b(p, 1483, 45) + set_b(p, 1484, 114) + set_b(p, 1485, 101) + set_b(p, 1486, 112) + set_b(p, 1487, 108) + set_b(p, 1488, 97) + set_b(p, 1489, 121) + set_b(p, 1490, 32) + set_b(p, 1491, 80) + set_b(p, 1492, 65) + set_b(p, 1493, 83) + set_b(p, 1494, 83) + set_b(p, 1495, 32) + set_b(p, 1496, 102) + set_b(p, 1497, 97) + set_b(p, 1498, 105) + set_b(p, 1499, 108) + set_b(p, 1500, 101) + set_b(p, 1501, 100) + set_b(p, 1502, 10) + set_b(p, 1503, 0);
fn init_c_47(p:int) -> int = set_b(p, 1504, 70) + set_b(p, 1505, 65) + set_b(p, 1506, 73) + set_b(p, 1507, 76) + set_b(p, 1508, 58) + set_b(p, 1509, 32) + set_b(p, 1510, 99) + set_b(p, 1511, 111) + set_b(p, 1512, 109) + set_b(p, 1513, 98) + set_b(p, 1514, 111) + set_b(p, 1515, 32) + set_b(p, 1516, 45) + set_b(p, 1517, 45) + set_b(p, 1518, 108) + set_b(p, 1519, 97) + set_b(p, 1520, 119) + set_b(p, 1521, 32) + set_b(p, 1522, 70) + set_b(p, 1523, 65) + set_b(p, 1524, 73) + set_b(p, 1525, 76) + set_b(p, 1526, 32) + set_b(p, 1527, 43) + set_b(p, 1528, 32) + set_b(p, 1529, 45) + set_b(p, 1530, 45) + set_b(p, 1531, 114) + set_b(p, 1532, 101) + set_b(p, 1533, 112) + set_b(p, 1534, 108) + set_b(p, 1535, 97);
fn init_c_48(p:int) -> int = set_b(p, 1536, 121) + set_b(p, 1537, 32) + set_b(p, 1538, 80) + set_b(p, 1539, 65) + set_b(p, 1540, 83) + set_b(p, 1541, 83) + set_b(p, 1542, 32) + set_b(p, 1543, 114) + set_b(p, 1544, 111) + set_b(p, 1545, 108) + set_b(p, 1546, 108) + set_b(p, 1547, 98) + set_b(p, 1548, 97) + set_b(p, 1549, 99) + set_b(p, 1550, 107) + set_b(p, 1551, 32) + set_b(p, 1552, 102) + set_b(p, 1553, 97) + set_b(p, 1554, 105) + set_b(p, 1555, 108) + set_b(p, 1556, 101) + set_b(p, 1557, 100) + set_b(p, 1558, 10) + set_b(p, 1559, 0) + set_b(p, 1560, 70) + set_b(p, 1561, 65) + set_b(p, 1562, 73) + set_b(p, 1563, 76) + set_b(p, 1564, 58) + set_b(p, 1565, 32) + set_b(p, 1566, 99) + set_b(p, 1567, 111);
fn init_c_49(p:int) -> int = set_b(p, 1568, 109) + set_b(p, 1569, 98) + set_b(p, 1570, 111) + set_b(p, 1571, 32) + set_b(p, 1572, 45) + set_b(p, 1573, 45) + set_b(p, 1574, 108) + set_b(p, 1575, 97) + set_b(p, 1576, 119) + set_b(p, 1577, 32) + set_b(p, 1578, 80) + set_b(p, 1579, 65) + set_b(p, 1580, 83) + set_b(p, 1581, 83) + set_b(p, 1582, 32) + set_b(p, 1583, 43) + set_b(p, 1584, 32) + set_b(p, 1585, 45) + set_b(p, 1586, 45) + set_b(p, 1587, 114) + set_b(p, 1588, 101) + set_b(p, 1589, 112) + set_b(p, 1590, 108) + set_b(p, 1591, 97) + set_b(p, 1592, 121) + set_b(p, 1593, 32) + set_b(p, 1594, 70) + set_b(p, 1595, 65) + set_b(p, 1596, 73) + set_b(p, 1597, 76) + set_b(p, 1598, 32) + set_b(p, 1599, 114);
fn init_c_50(p:int) -> int = set_b(p, 1600, 111) + set_b(p, 1601, 108) + set_b(p, 1602, 108) + set_b(p, 1603, 98) + set_b(p, 1604, 97) + set_b(p, 1605, 99) + set_b(p, 1606, 107) + set_b(p, 1607, 32) + set_b(p, 1608, 102) + set_b(p, 1609, 97) + set_b(p, 1610, 105) + set_b(p, 1611, 108) + set_b(p, 1612, 101) + set_b(p, 1613, 100) + set_b(p, 1614, 10) + set_b(p, 1615, 0);
fn init_g_0(p:int) -> int = init_c_0(p) + init_c_1(p) + init_c_2(p) + init_c_3(p) + init_c_4(p) + init_c_5(p) + init_c_6(p) + init_c_7(p) + init_c_8(p) + init_c_9(p) + init_c_10(p) + init_c_11(p) + init_c_12(p) + init_c_13(p) + init_c_14(p) + init_c_15(p);
fn init_g_1(p:int) -> int = init_c_16(p) + init_c_17(p) + init_c_18(p) + init_c_19(p) + init_c_20(p) + init_c_21(p) + init_c_22(p) + init_c_23(p) + init_c_24(p) + init_c_25(p) + init_c_26(p) + init_c_27(p) + init_c_28(p) + init_c_29(p) + init_c_30(p) + init_c_31(p);
fn init_g_2(p:int) -> int = init_c_32(p) + init_c_33(p) + init_c_34(p) + init_c_35(p) + init_c_36(p) + init_c_37(p) + init_c_38(p) + init_c_39(p) + init_c_40(p) + init_c_41(p) + init_c_42(p) + init_c_43(p) + init_c_44(p) + init_c_45(p) + init_c_46(p) + init_c_47(p);
fn init_g_3(p:int) -> int = init_c_48(p) + init_c_49(p) + init_c_50(p);
fn init_pool(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p) + init_g_3(p);

fn find_mut_span_step(acc:int, i:int, st:int) -> int =
  let done = rd_u64(st, 0) in
  done != 0 ? acc :
  let src = rd_u64(st, 8) in
  let slen = rd_u64(st, 16) in
  let line_start = rd_u64(st, 24) in
  let pos = rd_u64(st, 32) in
  pos >= slen ? (let u = wr_u64(st, 0, 1) in acc + u * 0) :
  let c = buf_byte(src, pos) in
  c == 10 ? (
    let first_c = line_start < slen ? buf_byte(src, line_start) : 35 in
    first_c != 35 && pos > line_start ? (
      let t1 = rd_u64(st, 40) in
      let t2 = rd_u64(st, 48) in
      t1 >= 0 && t2 > t1 ? (
        let u = wr_u64(st, 56, t1 + 1) + wr_u64(st, 64, t2) + wr_u64(st, 0, 1) in
        1 + u * 0
      ) : (
        let u = wr_u64(st, 24, pos + 1) + wr_u64(st, 32, pos + 1) + wr_u64(st, 40, 0 - 1) + wr_u64(st, 48, 0 - 1) in
        acc + u * 0
      )
    ) : (
      let u = wr_u64(st, 24, pos + 1) + wr_u64(st, 32, pos + 1) + wr_u64(st, 40, 0 - 1) + wr_u64(st, 48, 0 - 1) in
      acc + u * 0
    )
  ) : c == 9 ? (
    let t1 = rd_u64(st, 40) in
    let t2 = rd_u64(st, 48) in
    let u = t1 < 0 ? wr_u64(st, 40, pos) : (t2 < 0 ? wr_u64(st, 48, pos) : 0) in
    let u2 = wr_u64(st, 32, pos + 1) in
    acc + (u + u2) * 0
  ) : (
    let u = wr_u64(st, 32, pos + 1) in
    acc + u * 0
  );

fn build_mut_tsv(src:int, slen:int, dst:int, dead:int, st:int) -> int =
  let u = wr_u64(st, 0, 0) + wr_u64(st, 8, src) + wr_u64(st, 16, slen) + wr_u64(st, 24, 0) + wr_u64(st, 32, 0) + wr_u64(st, 40, 0 - 1) + wr_u64(st, 48, 0 - 1) + wr_u64(st, 56, 0) + wr_u64(st, 64, 0) in
  let found = iterate(find_mut_span_step, slen + 8 + u * 0, 0, st) in
  let s0 = rd_u64(st, 56) + found * 0 in
  let s1 = rd_u64(st, 64) in
  let c0 = mem_cpy(dst, src, s0, st + 80) in
  let c1 = mem_cpy(dst + s0 + c0 * 0, dead, 16, st + 80) in
  let tail_len = slen - s1 in
  let c2 = mem_cpy(dst + s0 + 16 + c1 * 0, src + s1, tail_len, st + 80) in
  s0 + 16 + tail_len + c2 * 0;

effect(fs_ro, fs_rw, proc)
fn get_sha(ctx:int, target:int, dst:int) -> int =
  let pool = rd_u64(ctx, 0) in
  let argv = rd_u64(ctx, 32) in
  let st = rd_u64(ctx, 8) in
  let u = wr_u64(argv, 0, pool + 118) + wr_u64(argv, 8, pool + 176) + wr_u64(argv, 16, target) + wr_u64(argv, 24, 0) in
  let rc = run_ctx(ctx + u * 0) in
  let c = mem_cpy(dst, rd_u64(ctx, 48) + rc * 0, 64, st + 64) in
  64 + c * 0;

effect(fs_ro, fs_rw, proc)
fn run_rep(ctx:int, tsv:int) -> int =
  let pool = rd_u64(ctx, 0) in
  let argv = rd_u64(ctx, 32) in
  let u = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 76) + wr_u64(argv, 16, pool + 608) + wr_u64(argv, 24, pool + 200) + wr_u64(argv, 32, pool + 642) + wr_u64(argv, 40, pool + 191) + wr_u64(argv, 48, pool + 213) + wr_u64(argv, 56, tsv) + wr_u64(argv, 64, 0) in
  run_ctx(ctx + u * 0);

effect(fs_ro, fs_rw, proc)
fn run_combo(ctx:int, law_p:int, tsv:int) -> int =
  let pool = rd_u64(ctx, 0) in
  let argv = rd_u64(ctx, 32) in
  let u = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 76) + wr_u64(argv, 16, pool + 608) + wr_u64(argv, 24, pool + 200) + wr_u64(argv, 32, pool + 642) + wr_u64(argv, 40, pool + 185) + wr_u64(argv, 48, law_p) + wr_u64(argv, 56, pool + 191) + wr_u64(argv, 64, pool + 213) + wr_u64(argv, 72, tsv) + wr_u64(argv, 80, 0) in
  run_ctx(ctx + u * 0);

effect(fs_rw)
fn cleanup_dir(pool:int) -> int =
  let u0 = sys_unlink(pool + 608) in
  let u1 = sys_unlink(pool + 642 + u0 * 0) in
  let u2 = sys_unlink(pool + 674 + u1 * 0) in
  sys_rmdir(pool + 584 + u2 * 0);

effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(524288) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 12288 in
  let pfd = mem + 16384 in
  let wstat = mem + 16416 in
  let argv = mem + 16448 in
  let envp = mem + 16640 in
  let out_b = mem + 20480 in
  let tsv_b = mem + 90112 in
  let mut_b = mem + 155648 in
  let t_buf = mem + 221184 in
  let pre_sha = mem + 237568 in
  let post_sha = mem + 237824 in
  let c_sha1 = mem + 238080 in
  let c_sha2 = mem + 238336 in
  let c_sha3 = mem + 238592 in
  let uc = wr_u64(ctx, 0, pool) + wr_u64(ctx, 8, st) + wr_u64(ctx, 16, pfd) + wr_u64(ctx, 24, wstat) + wr_u64(ctx, 32, argv) + wr_u64(ctx, 40, envp) + wr_u64(ctx, 48, out_b) + wr_u64(ctx, 56, 65536) + wr_u64(ctx, 64, 0) + wr_u64(ctx, 72, 0) + wr_u64(ctx, 80, 0) + wr_u64(ctx, 88, 0) in
  let uenv = wr_u64(envp, 0, pool + 10) + wr_u64(envp, 8, 0) in
  let mk = sys_mkdir(pool + 584 + (uc + uenv) * 0, 493) in
  let tsv_len = read_file(pool + 307 + mk * 0, tsv_b, 65536, st) in
  let mut_len = build_mut_tsv(tsv_b, tsv_len, mut_b, pool + 1089, st + 64) in
  let wm = write_file(pool + 674, mut_b, mut_len) in
  let w0 = write_file(pool + 608 + wm * 0, pool + 717, 57) in
  let w1 = write_file(pool + 642 + w0 * 0, pool + 775, 98) in
  let r1 = run_rep(ctx + w1 * 0, pool + 307) in
  let f1a = has_tok(ctx, pool + 1106, 14) in
  let t1 = read_file(pool + 608, t_buf, 16384, st) in
  let f1b = find_sub(t_buf, t1, pool + 1139, 10, st + 64) in
  r1 != 0 || f1a < 0 || f1b < 0 ? (let cl = cleanup_dir(pool) in fail_msg(pool + 1379 + cl * 0, 1)) :
  let ps = get_sha(ctx, pool + 608, pre_sha) in
  let w2 = write_file(pool + 642 + ps * 0, pool + 973, 57) in
  let r2 = run_rep(ctx + w2 * 0, pool + 674) in
  let f2a = has_tok(ctx, pool + 1161, 16) in
  let f2b = has_tok(ctx, pool + 1178, 31) in
  let ps2 = get_sha(ctx + (f2a + f2b) * 0, pool + 608, post_sha) in
  let eq2 = mem_eq(pre_sha, post_sha, 64, st + 64 + ps2 * 0) in
  r2 == 0 || eq2 == 0 || f2a < 0 || f2b < 0 ? (let cl = cleanup_dir(pool) in fail_msg(pool + 1416 + cl * 0, 1)) :
  let w3 = write_file(pool + 642, pool + 874, 98) in
  let r3 = run_combo(ctx + w3 * 0, pool + 400, pool + 307) in
  let f3a = has_tok(ctx, pool + 1121, 17) in
  let f3b = has_tok(ctx, pool + 1106, 14) in
  let t3 = read_file(pool + 608, t_buf, 16384, st) in
  let f3c = find_sub(t_buf, t3, pool + 1150, 10, st + 64) in
  r3 != 0 || f3a < 0 || f3b < 0 || f3c < 0 ? (let cl = cleanup_dir(pool) in fail_msg(pool + 1457 + cl * 0, 1)) :
  let cs1 = get_sha(ctx, pool + 608, c_sha1) in
  let w4 = write_file(pool + 642 + cs1 * 0, pool + 1031, 57) in
  let r4 = run_combo(ctx + w4 * 0, pool + 485, pool + 307) in
  let f4a = has_tok(ctx, pool + 1248, 37) in
  let f4b = has_tok(ctx, pool + 1210, 37) in
  let cs2 = get_sha(ctx + (f4a + f4b) * 0, pool + 608, c_sha2) in
  let eq4 = mem_eq(c_sha1, c_sha2, 64, st + 64 + cs2 * 0) in
  r4 == 0 || eq4 == 0 || f4a < 0 || f4b < 0 ? (let cl = cleanup_dir(pool) in fail_msg(pool + 1504 + cl * 0, 1)) :
  let r5 = run_combo(ctx, pool + 400, pool + 674) in
  let f5a = has_tok(ctx, pool + 1161, 16) in
  let f5b = has_tok(ctx, pool + 1178, 31) in
  let cs3 = get_sha(ctx + (f5a + f5b) * 0, pool + 608, c_sha3) in
  let eq5 = mem_eq(c_sha1, c_sha3, 64, st + 64 + cs3 * 0) in
  let cl = cleanup_dir(pool + eq5 * 0) in
  r5 == 0 || eq5 == 0 || f5a < 0 || f5b < 0 ? fail_msg(pool + 1560 + cl * 0, 1) :
  let o0 = emit_cstr(1, pool + 1286 + cl * 0) in
  let o1 = sys_write(1, c_sha3 + o0 * 0, 64) in
  let o2 = emit_cstr(1, pool + 1377 + o1 * 0) in
  sys_exit(0 + o2 * 0);
