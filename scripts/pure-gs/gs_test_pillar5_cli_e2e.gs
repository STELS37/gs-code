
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

fn cstr_len_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc :
  (buf_byte(p, i) == 0 ? i : acc);

fn cstr_len(p:int) -> int =
  let r = iterate(cstr_len_step, 4096, 0 - 1, p) in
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

fn emit_cstr(fd:int, s:int) -> int =
  let n = cstr_len(s) in
  sys_write(fd, s, n);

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

fn read_file(path:int, dst:int, cap:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = read_all_fd(fd, dst, cap, st) in
  let c = sys_close(fd + n * 0) in
  n + c * 0;

fn write_file(path:int, src:int, len:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let w = len > 0 ? sys_write(fd, src, len) : 0 in
  let c = sys_close(fd + w * 0) in
  w + c * 0;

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

fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(rd_u64(ctx, 48), rd_u64(ctx, 96), tok, tlen, rd_u64(ctx, 8) + 64);
fn set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
fn init_c_0(p:int) -> int = set_b(p, 0, 47) + set_b(p, 1, 98) + set_b(p, 2, 105) + set_b(p, 3, 110) + set_b(p, 4, 47) + set_b(p, 5, 115) + set_b(p, 6, 104) + set_b(p, 7, 0) + set_b(p, 8, 80) + set_b(p, 9, 65) + set_b(p, 10, 84) + set_b(p, 11, 72) + set_b(p, 12, 61) + set_b(p, 13, 47) + set_b(p, 14, 117) + set_b(p, 15, 115) + set_b(p, 16, 114) + set_b(p, 17, 47) + set_b(p, 18, 108) + set_b(p, 19, 111) + set_b(p, 20, 99) + set_b(p, 21, 97) + set_b(p, 22, 108) + set_b(p, 23, 47) + set_b(p, 24, 115) + set_b(p, 25, 98) + set_b(p, 26, 105) + set_b(p, 27, 110) + set_b(p, 28, 58) + set_b(p, 29, 47) + set_b(p, 30, 117) + set_b(p, 31, 115);
fn init_c_1(p:int) -> int = set_b(p, 32, 114) + set_b(p, 33, 47) + set_b(p, 34, 108) + set_b(p, 35, 111) + set_b(p, 36, 99) + set_b(p, 37, 97) + set_b(p, 38, 108) + set_b(p, 39, 47) + set_b(p, 40, 98) + set_b(p, 41, 105) + set_b(p, 42, 110) + set_b(p, 43, 58) + set_b(p, 44, 47) + set_b(p, 45, 117) + set_b(p, 46, 115) + set_b(p, 47, 114) + set_b(p, 48, 47) + set_b(p, 49, 115) + set_b(p, 50, 98) + set_b(p, 51, 105) + set_b(p, 52, 110) + set_b(p, 53, 58) + set_b(p, 54, 47) + set_b(p, 55, 117) + set_b(p, 56, 115) + set_b(p, 57, 114) + set_b(p, 58, 47) + set_b(p, 59, 98) + set_b(p, 60, 105) + set_b(p, 61, 110) + set_b(p, 62, 58) + set_b(p, 63, 47);
fn init_c_2(p:int) -> int = set_b(p, 64, 115) + set_b(p, 65, 98) + set_b(p, 66, 105) + set_b(p, 67, 110) + set_b(p, 68, 58) + set_b(p, 69, 47) + set_b(p, 70, 98) + set_b(p, 71, 105) + set_b(p, 72, 110) + set_b(p, 73, 0) + set_b(p, 74, 47) + set_b(p, 75, 115) + set_b(p, 76, 114) + set_b(p, 77, 118) + set_b(p, 78, 47) + set_b(p, 79, 112) + set_b(p, 80, 114) + set_b(p, 81, 111) + set_b(p, 82, 106) + set_b(p, 83, 101) + set_b(p, 84, 99) + set_b(p, 85, 116) + set_b(p, 86, 115) + set_b(p, 87, 47) + set_b(p, 88, 103) + set_b(p, 89, 115) + set_b(p, 90, 45) + set_b(p, 91, 99) + set_b(p, 92, 111) + set_b(p, 93, 100) + set_b(p, 94, 101) + set_b(p, 95, 47);
fn init_c_3(p:int) -> int = set_b(p, 96, 115) + set_b(p, 97, 99) + set_b(p, 98, 114) + set_b(p, 99, 105) + set_b(p, 100, 112) + set_b(p, 101, 116) + set_b(p, 102, 115) + set_b(p, 103, 47) + set_b(p, 104, 103) + set_b(p, 105, 115) + set_b(p, 106, 0) + set_b(p, 107, 47) + set_b(p, 108, 115) + set_b(p, 109, 114) + set_b(p, 110, 118) + set_b(p, 111, 47) + set_b(p, 112, 112) + set_b(p, 113, 114) + set_b(p, 114, 111) + set_b(p, 115, 106) + set_b(p, 116, 101) + set_b(p, 117, 99) + set_b(p, 118, 116) + set_b(p, 119, 115) + set_b(p, 120, 47) + set_b(p, 121, 103) + set_b(p, 122, 115) + set_b(p, 123, 45) + set_b(p, 124, 99) + set_b(p, 125, 111) + set_b(p, 126, 100) + set_b(p, 127, 101);
fn init_c_4(p:int) -> int = set_b(p, 128, 47) + set_b(p, 129, 97) + set_b(p, 130, 112) + set_b(p, 131, 112) + set_b(p, 132, 115) + set_b(p, 133, 47) + set_b(p, 134, 112) + set_b(p, 135, 117) + set_b(p, 136, 114) + set_b(p, 137, 101) + set_b(p, 138, 45) + set_b(p, 139, 103) + set_b(p, 140, 115) + set_b(p, 141, 47) + set_b(p, 142, 109) + set_b(p, 143, 121) + set_b(p, 144, 118) + set_b(p, 145, 112) + set_b(p, 146, 110) + set_b(p, 147, 47) + set_b(p, 148, 109) + set_b(p, 149, 97) + set_b(p, 150, 105) + set_b(p, 151, 110) + set_b(p, 152, 46) + set_b(p, 153, 103) + set_b(p, 154, 115) + set_b(p, 155, 0) + set_b(p, 156, 47) + set_b(p, 157, 115) + set_b(p, 158, 114) + set_b(p, 159, 118);
fn init_c_5(p:int) -> int = set_b(p, 160, 47) + set_b(p, 161, 112) + set_b(p, 162, 114) + set_b(p, 163, 111) + set_b(p, 164, 106) + set_b(p, 165, 101) + set_b(p, 166, 99) + set_b(p, 167, 116) + set_b(p, 168, 115) + set_b(p, 169, 47) + set_b(p, 170, 103) + set_b(p, 171, 115) + set_b(p, 172, 45) + set_b(p, 173, 99) + set_b(p, 174, 111) + set_b(p, 175, 100) + set_b(p, 176, 101) + set_b(p, 177, 47) + set_b(p, 178, 115) + set_b(p, 179, 101) + set_b(p, 180, 108) + set_b(p, 181, 102) + set_b(p, 182, 104) + set_b(p, 183, 111) + set_b(p, 184, 115) + set_b(p, 185, 116) + set_b(p, 186, 45) + set_b(p, 187, 112) + set_b(p, 188, 117) + set_b(p, 189, 114) + set_b(p, 190, 101) + set_b(p, 191, 45);
fn init_c_6(p:int) -> int = set_b(p, 192, 103) + set_b(p, 193, 115) + set_b(p, 194, 47) + set_b(p, 195, 103) + set_b(p, 196, 97) + set_b(p, 197, 116) + set_b(p, 198, 101) + set_b(p, 199, 115) + set_b(p, 200, 47) + set_b(p, 201, 112) + set_b(p, 202, 105) + set_b(p, 203, 108) + set_b(p, 204, 108) + set_b(p, 205, 97) + set_b(p, 206, 114) + set_b(p, 207, 53) + set_b(p, 208, 45) + set_b(p, 209, 109) + set_b(p, 210, 97) + set_b(p, 211, 99) + set_b(p, 212, 104) + set_b(p, 213, 105) + set_b(p, 214, 110) + set_b(p, 215, 101) + set_b(p, 216, 45) + set_b(p, 217, 114) + set_b(p, 218, 101) + set_b(p, 219, 112) + set_b(p, 220, 108) + set_b(p, 221, 97) + set_b(p, 222, 121) + set_b(p, 223, 47);
fn init_c_7(p:int) -> int = set_b(p, 224, 109) + set_b(p, 225, 121) + set_b(p, 226, 118) + set_b(p, 227, 112) + set_b(p, 228, 110) + set_b(p, 229, 95) + set_b(p, 230, 115) + set_b(p, 231, 101) + set_b(p, 232, 115) + set_b(p, 233, 115) + set_b(p, 234, 105) + set_b(p, 235, 111) + set_b(p, 236, 110) + set_b(p, 237, 95) + set_b(p, 238, 109) + set_b(p, 239, 97) + set_b(p, 240, 99) + set_b(p, 241, 104) + set_b(p, 242, 105) + set_b(p, 243, 110) + set_b(p, 244, 101) + set_b(p, 245, 46) + set_b(p, 246, 101) + set_b(p, 247, 108) + set_b(p, 248, 102) + set_b(p, 249, 0) + set_b(p, 250, 47) + set_b(p, 251, 115) + set_b(p, 252, 114) + set_b(p, 253, 118) + set_b(p, 254, 47) + set_b(p, 255, 112);
fn init_c_8(p:int) -> int = set_b(p, 256, 114) + set_b(p, 257, 111) + set_b(p, 258, 106) + set_b(p, 259, 101) + set_b(p, 260, 99) + set_b(p, 261, 116) + set_b(p, 262, 115) + set_b(p, 263, 47) + set_b(p, 264, 103) + set_b(p, 265, 115) + set_b(p, 266, 45) + set_b(p, 267, 99) + set_b(p, 268, 111) + set_b(p, 269, 100) + set_b(p, 270, 101) + set_b(p, 271, 47) + set_b(p, 272, 115) + set_b(p, 273, 101) + set_b(p, 274, 108) + set_b(p, 275, 102) + set_b(p, 276, 104) + set_b(p, 277, 111) + set_b(p, 278, 115) + set_b(p, 279, 116) + set_b(p, 280, 45) + set_b(p, 281, 112) + set_b(p, 282, 117) + set_b(p, 283, 114) + set_b(p, 284, 101) + set_b(p, 285, 45) + set_b(p, 286, 103) + set_b(p, 287, 115);
fn init_c_9(p:int) -> int = set_b(p, 288, 47) + set_b(p, 289, 103) + set_b(p, 290, 97) + set_b(p, 291, 116) + set_b(p, 292, 101) + set_b(p, 293, 115) + set_b(p, 294, 47) + set_b(p, 295, 112) + set_b(p, 296, 105) + set_b(p, 297, 108) + set_b(p, 298, 108) + set_b(p, 299, 97) + set_b(p, 300, 114) + set_b(p, 301, 53) + set_b(p, 302, 45) + set_b(p, 303, 109) + set_b(p, 304, 97) + set_b(p, 305, 99) + set_b(p, 306, 104) + set_b(p, 307, 105) + set_b(p, 308, 110) + set_b(p, 309, 101) + set_b(p, 310, 45) + set_b(p, 311, 114) + set_b(p, 312, 101) + set_b(p, 313, 112) + set_b(p, 314, 108) + set_b(p, 315, 97) + set_b(p, 316, 121) + set_b(p, 317, 47) + set_b(p, 318, 109) + set_b(p, 319, 121);
fn init_c_10(p:int) -> int = set_b(p, 320, 118) + set_b(p, 321, 112) + set_b(p, 322, 110) + set_b(p, 323, 95) + set_b(p, 324, 115) + set_b(p, 325, 101) + set_b(p, 326, 115) + set_b(p, 327, 115) + set_b(p, 328, 105) + set_b(p, 329, 111) + set_b(p, 330, 110) + set_b(p, 331, 95) + set_b(p, 332, 116) + set_b(p, 333, 114) + set_b(p, 334, 97) + set_b(p, 335, 99) + set_b(p, 336, 101) + set_b(p, 337, 115) + set_b(p, 338, 46) + set_b(p, 339, 116) + set_b(p, 340, 115) + set_b(p, 341, 118) + set_b(p, 342, 0) + set_b(p, 343, 109) + set_b(p, 344, 97) + set_b(p, 345, 112) + set_b(p, 346, 0) + set_b(p, 347, 105) + set_b(p, 348, 109) + set_b(p, 349, 112) + set_b(p, 350, 97) + set_b(p, 351, 99);
fn init_c_11(p:int) -> int = set_b(p, 352, 116) + set_b(p, 353, 0) + set_b(p, 354, 113) + set_b(p, 355, 117) + set_b(p, 356, 101) + set_b(p, 357, 114) + set_b(p, 358, 121) + set_b(p, 359, 0) + set_b(p, 360, 114) + set_b(p, 361, 101) + set_b(p, 362, 112) + set_b(p, 363, 108) + set_b(p, 364, 97) + set_b(p, 365, 121) + set_b(p, 366, 0) + set_b(p, 367, 108) + set_b(p, 368, 97) + set_b(p, 369, 119) + set_b(p, 370, 45) + set_b(p, 371, 99) + set_b(p, 372, 104) + set_b(p, 373, 101) + set_b(p, 374, 99) + set_b(p, 375, 107) + set_b(p, 376, 0) + set_b(p, 377, 45) + set_b(p, 378, 45) + set_b(p, 379, 106) + set_b(p, 380, 115) + set_b(p, 381, 111) + set_b(p, 382, 110) + set_b(p, 383, 0);
fn init_c_12(p:int) -> int = set_b(p, 384, 45) + set_b(p, 385, 45) + set_b(p, 386, 110) + set_b(p, 387, 111) + set_b(p, 388, 45) + set_b(p, 389, 108) + set_b(p, 390, 97) + set_b(p, 391, 119) + set_b(p, 392, 115) + set_b(p, 393, 0) + set_b(p, 394, 45) + set_b(p, 395, 45) + set_b(p, 396, 115) + set_b(p, 397, 101) + set_b(p, 398, 108) + set_b(p, 399, 102) + set_b(p, 400, 116) + set_b(p, 401, 101) + set_b(p, 402, 115) + set_b(p, 403, 116) + set_b(p, 404, 0) + set_b(p, 405, 109) + set_b(p, 406, 118) + set_b(p, 407, 112) + set_b(p, 408, 110) + set_b(p, 409, 95) + set_b(p, 410, 118) + set_b(p, 411, 51) + set_b(p, 412, 50) + set_b(p, 413, 54) + set_b(p, 414, 95) + set_b(p, 415, 102);
fn init_c_13(p:int) -> int = set_b(p, 416, 99) + set_b(p, 417, 95) + set_b(p, 418, 113) + set_b(p, 419, 0) + set_b(p, 420, 109) + set_b(p, 421, 118) + set_b(p, 422, 112) + set_b(p, 423, 110) + set_b(p, 424, 95) + set_b(p, 425, 118) + set_b(p, 426, 51) + set_b(p, 427, 50) + set_b(p, 428, 54) + set_b(p, 429, 95) + set_b(p, 430, 112) + set_b(p, 431, 105) + set_b(p, 432, 99) + set_b(p, 433, 107) + set_b(p, 434, 0) + set_b(p, 435, 109) + set_b(p, 436, 118) + set_b(p, 437, 112) + set_b(p, 438, 110) + set_b(p, 439, 95) + set_b(p, 440, 118) + set_b(p, 441, 51) + set_b(p, 442, 50) + set_b(p, 443, 54) + set_b(p, 444, 95) + set_b(p, 445, 116) + set_b(p, 446, 114) + set_b(p, 447, 97);
fn init_c_14(p:int) -> int = set_b(p, 448, 110) + set_b(p, 449, 115) + set_b(p, 450, 112) + set_b(p, 451, 111) + set_b(p, 452, 114) + set_b(p, 453, 116) + set_b(p, 454, 0) + set_b(p, 455, 102) + set_b(p, 456, 110) + set_b(p, 457, 115) + set_b(p, 458, 61) + set_b(p, 459, 49) + set_b(p, 460, 53) + set_b(p, 461, 0) + set_b(p, 462, 115) + set_b(p, 463, 116) + set_b(p, 464, 100) + set_b(p, 465, 47) + set_b(p, 466, 98) + set_b(p, 467, 105) + set_b(p, 468, 116) + set_b(p, 469, 115) + set_b(p, 470, 0) + set_b(p, 471, 109) + set_b(p, 472, 118) + set_b(p, 473, 112) + set_b(p, 474, 110) + set_b(p, 475, 95) + set_b(p, 476, 118) + set_b(p, 477, 51) + set_b(p, 478, 50) + set_b(p, 479, 54);
fn init_c_15(p:int) -> int = set_b(p, 480, 95) + set_b(p, 481, 102) + set_b(p, 482, 99) + set_b(p, 483, 95) + set_b(p, 484, 113) + set_b(p, 485, 0) + set_b(p, 486, 109) + set_b(p, 487, 118) + set_b(p, 488, 112) + set_b(p, 489, 110) + set_b(p, 490, 95) + set_b(p, 491, 118) + set_b(p, 492, 51) + set_b(p, 493, 50) + set_b(p, 494, 54) + set_b(p, 495, 95) + set_b(p, 496, 116) + set_b(p, 497, 114) + set_b(p, 498, 97) + set_b(p, 499, 110) + set_b(p, 500, 115) + set_b(p, 501, 112) + set_b(p, 502, 111) + set_b(p, 503, 114) + set_b(p, 504, 116) + set_b(p, 505, 0) + set_b(p, 506, 34) + set_b(p, 507, 105) + set_b(p, 508, 109) + set_b(p, 509, 112) + set_b(p, 510, 111) + set_b(p, 511, 114);
fn init_c_16(p:int) -> int = set_b(p, 512, 116) + set_b(p, 513, 115) + set_b(p, 514, 34) + set_b(p, 515, 58) + set_b(p, 516, 91) + set_b(p, 517, 34) + set_b(p, 518, 115) + set_b(p, 519, 116) + set_b(p, 520, 100) + set_b(p, 521, 47) + set_b(p, 522, 98) + set_b(p, 523, 105) + set_b(p, 524, 116) + set_b(p, 525, 115) + set_b(p, 526, 34) + set_b(p, 527, 93) + set_b(p, 528, 0) + set_b(p, 529, 34) + set_b(p, 530, 110) + set_b(p, 531, 97) + set_b(p, 532, 109) + set_b(p, 533, 101) + set_b(p, 534, 34) + set_b(p, 535, 58) + set_b(p, 536, 34) + set_b(p, 537, 109) + set_b(p, 538, 118) + set_b(p, 539, 112) + set_b(p, 540, 110) + set_b(p, 541, 95) + set_b(p, 542, 118) + set_b(p, 543, 51);
fn init_c_17(p:int) -> int = set_b(p, 544, 50) + set_b(p, 545, 54) + set_b(p, 546, 95) + set_b(p, 547, 116) + set_b(p, 548, 114) + set_b(p, 549, 97) + set_b(p, 550, 110) + set_b(p, 551, 115) + set_b(p, 552, 112) + set_b(p, 553, 111) + set_b(p, 554, 114) + set_b(p, 555, 116) + set_b(p, 556, 34) + set_b(p, 557, 0) + set_b(p, 558, 34) + set_b(p, 559, 102) + set_b(p, 560, 110) + set_b(p, 561, 34) + set_b(p, 562, 58) + set_b(p, 563, 34) + set_b(p, 564, 109) + set_b(p, 565, 118) + set_b(p, 566, 112) + set_b(p, 567, 110) + set_b(p, 568, 95) + set_b(p, 569, 118) + set_b(p, 570, 51) + set_b(p, 571, 50) + set_b(p, 572, 54) + set_b(p, 573, 95) + set_b(p, 574, 116) + set_b(p, 575, 114);
fn init_c_18(p:int) -> int = set_b(p, 576, 97) + set_b(p, 577, 110) + set_b(p, 578, 115) + set_b(p, 579, 112) + set_b(p, 580, 111) + set_b(p, 581, 114) + set_b(p, 582, 116) + set_b(p, 583, 34) + set_b(p, 584, 0) + set_b(p, 585, 67) + set_b(p, 586, 65) + set_b(p, 587, 76) + set_b(p, 588, 76) + set_b(p, 589, 69) + set_b(p, 590, 82) + set_b(p, 591, 83) + set_b(p, 592, 58) + set_b(p, 593, 32) + set_b(p, 594, 109) + set_b(p, 595, 118) + set_b(p, 596, 112) + set_b(p, 597, 110) + set_b(p, 598, 95) + set_b(p, 599, 117) + set_b(p, 600, 110) + set_b(p, 601, 105) + set_b(p, 602, 102) + set_b(p, 603, 105) + set_b(p, 604, 101) + set_b(p, 605, 100) + set_b(p, 606, 95) + set_b(p, 607, 109);
fn init_c_19(p:int) -> int = set_b(p, 608, 105) + set_b(p, 609, 103) + set_b(p, 610, 114) + set_b(p, 611, 97) + set_b(p, 612, 116) + set_b(p, 613, 105) + set_b(p, 614, 111) + set_b(p, 615, 110) + set_b(p, 616, 95) + set_b(p, 617, 118) + set_b(p, 618, 51) + set_b(p, 619, 50) + set_b(p, 620, 54) + set_b(p, 621, 95) + set_b(p, 622, 100) + set_b(p, 623, 101) + set_b(p, 624, 99) + set_b(p, 625, 105) + set_b(p, 626, 100) + set_b(p, 627, 101) + set_b(p, 628, 0) + set_b(p, 629, 109) + set_b(p, 630, 118) + set_b(p, 631, 112) + set_b(p, 632, 110) + set_b(p, 633, 95) + set_b(p, 634, 118) + set_b(p, 635, 51) + set_b(p, 636, 50) + set_b(p, 637, 54) + set_b(p, 638, 95) + set_b(p, 639, 102);
fn init_c_20(p:int) -> int = set_b(p, 640, 99) + set_b(p, 641, 95) + set_b(p, 642, 113) + set_b(p, 643, 56) + set_b(p, 644, 0) + set_b(p, 645, 34) + set_b(p, 646, 115) + set_b(p, 647, 121) + set_b(p, 648, 109) + set_b(p, 649, 98) + set_b(p, 650, 111) + set_b(p, 651, 108) + set_b(p, 652, 34) + set_b(p, 653, 58) + set_b(p, 654, 34) + set_b(p, 655, 109) + set_b(p, 656, 118) + set_b(p, 657, 112) + set_b(p, 658, 110) + set_b(p, 659, 95) + set_b(p, 660, 118) + set_b(p, 661, 51) + set_b(p, 662, 50) + set_b(p, 663, 54) + set_b(p, 664, 95) + set_b(p, 665, 112) + set_b(p, 666, 105) + set_b(p, 667, 99) + set_b(p, 668, 107) + set_b(p, 669, 34) + set_b(p, 670, 0) + set_b(p, 671, 34);
fn init_c_21(p:int) -> int = set_b(p, 672, 116) + set_b(p, 673, 114) + set_b(p, 674, 97) + set_b(p, 675, 110) + set_b(p, 676, 115) + set_b(p, 677, 105) + set_b(p, 678, 116) + set_b(p, 679, 105) + set_b(p, 680, 118) + set_b(p, 681, 101) + set_b(p, 682, 95) + set_b(p, 683, 101) + set_b(p, 684, 102) + set_b(p, 685, 102) + set_b(p, 686, 101) + set_b(p, 687, 99) + set_b(p, 688, 116) + set_b(p, 689, 115) + set_b(p, 690, 34) + set_b(p, 691, 58) + set_b(p, 692, 34) + set_b(p, 693, 112) + set_b(p, 694, 117) + set_b(p, 695, 114) + set_b(p, 696, 101) + set_b(p, 697, 34) + set_b(p, 698, 0) + set_b(p, 699, 34) + set_b(p, 700, 99) + set_b(p, 701, 97) + set_b(p, 702, 108) + set_b(p, 703, 108);
fn init_c_22(p:int) -> int = set_b(p, 704, 101) + set_b(p, 705, 114) + set_b(p, 706, 115) + set_b(p, 707, 34) + set_b(p, 708, 58) + set_b(p, 709, 91) + set_b(p, 710, 34) + set_b(p, 711, 109) + set_b(p, 712, 118) + set_b(p, 713, 112) + set_b(p, 714, 110) + set_b(p, 715, 95) + set_b(p, 716, 117) + set_b(p, 717, 110) + set_b(p, 718, 105) + set_b(p, 719, 102) + set_b(p, 720, 105) + set_b(p, 721, 101) + set_b(p, 722, 100) + set_b(p, 723, 95) + set_b(p, 724, 109) + set_b(p, 725, 105) + set_b(p, 726, 103) + set_b(p, 727, 114) + set_b(p, 728, 97) + set_b(p, 729, 116) + set_b(p, 730, 105) + set_b(p, 731, 111) + set_b(p, 732, 110) + set_b(p, 733, 95) + set_b(p, 734, 118) + set_b(p, 735, 51);
fn init_c_23(p:int) -> int = set_b(p, 736, 50) + set_b(p, 737, 54) + set_b(p, 738, 95) + set_b(p, 739, 100) + set_b(p, 740, 101) + set_b(p, 741, 99) + set_b(p, 742, 105) + set_b(p, 743, 100) + set_b(p, 744, 101) + set_b(p, 745, 34) + set_b(p, 746, 93) + set_b(p, 747, 0) + set_b(p, 748, 66) + set_b(p, 749, 79) + set_b(p, 750, 85) + set_b(p, 751, 78) + set_b(p, 752, 68) + set_b(p, 753, 32) + set_b(p, 754, 76) + set_b(p, 755, 65) + set_b(p, 756, 87) + set_b(p, 757, 83) + set_b(p, 758, 32) + set_b(p, 759, 38) + set_b(p, 760, 32) + set_b(p, 761, 87) + set_b(p, 762, 73) + set_b(p, 763, 84) + set_b(p, 764, 78) + set_b(p, 765, 69) + set_b(p, 766, 83) + set_b(p, 767, 83);
fn init_c_24(p:int) -> int = set_b(p, 768, 69) + set_b(p, 769, 83) + set_b(p, 770, 0) + set_b(p, 771, 108) + set_b(p, 772, 97) + set_b(p, 773, 119) + set_b(p, 774, 32) + set_b(p, 775, 116) + set_b(p, 776, 114) + set_b(p, 777, 97) + set_b(p, 778, 110) + set_b(p, 779, 115) + set_b(p, 780, 112) + set_b(p, 781, 111) + set_b(p, 782, 114) + set_b(p, 783, 116) + set_b(p, 784, 95) + set_b(p, 785, 100) + set_b(p, 786, 112) + set_b(p, 787, 105) + set_b(p, 788, 95) + set_b(p, 789, 102) + set_b(p, 790, 97) + set_b(p, 791, 108) + set_b(p, 792, 108) + set_b(p, 793, 98) + set_b(p, 794, 97) + set_b(p, 795, 99) + set_b(p, 796, 107) + set_b(p, 797, 95) + set_b(p, 798, 111) + set_b(p, 799, 110);
fn init_c_25(p:int) -> int = set_b(p, 800, 95) + set_b(p, 801, 113) + set_b(p, 802, 117) + set_b(p, 803, 105) + set_b(p, 804, 99) + set_b(p, 805, 95) + set_b(p, 806, 98) + set_b(p, 807, 108) + set_b(p, 808, 111) + set_b(p, 809, 99) + set_b(p, 810, 107) + set_b(p, 811, 0) + set_b(p, 812, 108) + set_b(p, 813, 97) + set_b(p, 814, 119) + set_b(p, 815, 32) + set_b(p, 816, 116) + set_b(p, 817, 114) + set_b(p, 818, 97) + set_b(p, 819, 110) + set_b(p, 820, 115) + set_b(p, 821, 112) + set_b(p, 822, 111) + set_b(p, 823, 114) + set_b(p, 824, 116) + set_b(p, 825, 95) + set_b(p, 826, 113) + set_b(p, 827, 117) + set_b(p, 828, 105) + set_b(p, 829, 99) + set_b(p, 830, 95) + set_b(p, 831, 119);
fn init_c_26(p:int) -> int = set_b(p, 832, 104) + set_b(p, 833, 101) + set_b(p, 834, 110) + set_b(p, 835, 95) + set_b(p, 836, 104) + set_b(p, 837, 101) + set_b(p, 838, 97) + set_b(p, 839, 108) + set_b(p, 840, 116) + set_b(p, 841, 104) + set_b(p, 842, 121) + set_b(p, 843, 0) + set_b(p, 844, 119) + set_b(p, 845, 105) + set_b(p, 846, 116) + set_b(p, 847, 110) + set_b(p, 848, 101) + set_b(p, 849, 115) + set_b(p, 850, 115) + set_b(p, 851, 58) + set_b(p, 852, 0) + set_b(p, 853, 80) + set_b(p, 854, 65) + set_b(p, 855, 83) + set_b(p, 856, 83) + set_b(p, 857, 0) + set_b(p, 858, 79) + set_b(p, 859, 75) + set_b(p, 860, 0) + set_b(p, 861, 80) + set_b(p, 862, 73) + set_b(p, 863, 76);
fn init_c_27(p:int) -> int = set_b(p, 864, 76) + set_b(p, 865, 65) + set_b(p, 866, 82) + set_b(p, 867, 53) + set_b(p, 868, 95) + set_b(p, 869, 67) + set_b(p, 870, 76) + set_b(p, 871, 73) + set_b(p, 872, 95) + set_b(p, 873, 69) + set_b(p, 874, 50) + set_b(p, 875, 69) + set_b(p, 876, 61) + set_b(p, 877, 80) + set_b(p, 878, 65) + set_b(p, 879, 83) + set_b(p, 880, 83) + set_b(p, 881, 32) + set_b(p, 882, 109) + set_b(p, 883, 97) + set_b(p, 884, 112) + set_b(p, 885, 61) + set_b(p, 886, 79) + set_b(p, 887, 75) + set_b(p, 888, 32) + set_b(p, 889, 105) + set_b(p, 890, 109) + set_b(p, 891, 112) + set_b(p, 892, 97) + set_b(p, 893, 99) + set_b(p, 894, 116) + set_b(p, 895, 61);
fn init_c_28(p:int) -> int = set_b(p, 896, 79) + set_b(p, 897, 75) + set_b(p, 898, 32) + set_b(p, 899, 113) + set_b(p, 900, 117) + set_b(p, 901, 101) + set_b(p, 902, 114) + set_b(p, 903, 121) + set_b(p, 904, 61) + set_b(p, 905, 79) + set_b(p, 906, 75) + set_b(p, 907, 32) + set_b(p, 908, 114) + set_b(p, 909, 101) + set_b(p, 910, 112) + set_b(p, 911, 108) + set_b(p, 912, 97) + set_b(p, 913, 121) + set_b(p, 914, 61) + set_b(p, 915, 79) + set_b(p, 916, 75) + set_b(p, 917, 32) + set_b(p, 918, 108) + set_b(p, 919, 97) + set_b(p, 920, 119) + set_b(p, 921, 95) + set_b(p, 922, 99) + set_b(p, 923, 104) + set_b(p, 924, 101) + set_b(p, 925, 99) + set_b(p, 926, 107) + set_b(p, 927, 61);
fn init_c_29(p:int) -> int = set_b(p, 928, 79) + set_b(p, 929, 75) + set_b(p, 930, 10) + set_b(p, 931, 0) + set_b(p, 932, 80) + set_b(p, 933, 73) + set_b(p, 934, 76) + set_b(p, 935, 76) + set_b(p, 936, 65) + set_b(p, 937, 82) + set_b(p, 938, 53) + set_b(p, 939, 95) + set_b(p, 940, 67) + set_b(p, 941, 76) + set_b(p, 942, 73) + set_b(p, 943, 95) + set_b(p, 944, 69) + set_b(p, 945, 50) + set_b(p, 946, 69) + set_b(p, 947, 61) + set_b(p, 948, 70) + set_b(p, 949, 65) + set_b(p, 950, 73) + set_b(p, 951, 76) + set_b(p, 952, 32) + set_b(p, 953, 115) + set_b(p, 954, 116) + set_b(p, 955, 101) + set_b(p, 956, 112) + set_b(p, 957, 61) + set_b(p, 958, 109) + set_b(p, 959, 97);
fn init_c_30(p:int) -> int = set_b(p, 960, 112) + set_b(p, 961, 95) + set_b(p, 962, 116) + set_b(p, 963, 101) + set_b(p, 964, 120) + set_b(p, 965, 116) + set_b(p, 966, 10) + set_b(p, 967, 0) + set_b(p, 968, 80) + set_b(p, 969, 73) + set_b(p, 970, 76) + set_b(p, 971, 76) + set_b(p, 972, 65) + set_b(p, 973, 82) + set_b(p, 974, 53) + set_b(p, 975, 95) + set_b(p, 976, 67) + set_b(p, 977, 76) + set_b(p, 978, 73) + set_b(p, 979, 95) + set_b(p, 980, 69) + set_b(p, 981, 50) + set_b(p, 982, 69) + set_b(p, 983, 61) + set_b(p, 984, 70) + set_b(p, 985, 65) + set_b(p, 986, 73) + set_b(p, 987, 76) + set_b(p, 988, 32) + set_b(p, 989, 115) + set_b(p, 990, 116) + set_b(p, 991, 101);
fn init_c_31(p:int) -> int = set_b(p, 992, 112) + set_b(p, 993, 61) + set_b(p, 994, 109) + set_b(p, 995, 97) + set_b(p, 996, 112) + set_b(p, 997, 95) + set_b(p, 998, 106) + set_b(p, 999, 115) + set_b(p, 1000, 111) + set_b(p, 1001, 110) + set_b(p, 1002, 10) + set_b(p, 1003, 0) + set_b(p, 1004, 80) + set_b(p, 1005, 73) + set_b(p, 1006, 76) + set_b(p, 1007, 76) + set_b(p, 1008, 65) + set_b(p, 1009, 82) + set_b(p, 1010, 53) + set_b(p, 1011, 95) + set_b(p, 1012, 67) + set_b(p, 1013, 76) + set_b(p, 1014, 73) + set_b(p, 1015, 95) + set_b(p, 1016, 69) + set_b(p, 1017, 50) + set_b(p, 1018, 69) + set_b(p, 1019, 61) + set_b(p, 1020, 70) + set_b(p, 1021, 65) + set_b(p, 1022, 73) + set_b(p, 1023, 76);
fn init_c_32(p:int) -> int = set_b(p, 1024, 32) + set_b(p, 1025, 115) + set_b(p, 1026, 116) + set_b(p, 1027, 101) + set_b(p, 1028, 112) + set_b(p, 1029, 61) + set_b(p, 1030, 105) + set_b(p, 1031, 109) + set_b(p, 1032, 112) + set_b(p, 1033, 97) + set_b(p, 1034, 99) + set_b(p, 1035, 116) + set_b(p, 1036, 95) + set_b(p, 1037, 116) + set_b(p, 1038, 101) + set_b(p, 1039, 120) + set_b(p, 1040, 116) + set_b(p, 1041, 10) + set_b(p, 1042, 0) + set_b(p, 1043, 80) + set_b(p, 1044, 73) + set_b(p, 1045, 76) + set_b(p, 1046, 76) + set_b(p, 1047, 65) + set_b(p, 1048, 82) + set_b(p, 1049, 53) + set_b(p, 1050, 95) + set_b(p, 1051, 67) + set_b(p, 1052, 76) + set_b(p, 1053, 73) + set_b(p, 1054, 95) + set_b(p, 1055, 69);
fn init_c_33(p:int) -> int = set_b(p, 1056, 50) + set_b(p, 1057, 69) + set_b(p, 1058, 61) + set_b(p, 1059, 70) + set_b(p, 1060, 65) + set_b(p, 1061, 73) + set_b(p, 1062, 76) + set_b(p, 1063, 32) + set_b(p, 1064, 115) + set_b(p, 1065, 116) + set_b(p, 1066, 101) + set_b(p, 1067, 112) + set_b(p, 1068, 61) + set_b(p, 1069, 105) + set_b(p, 1070, 109) + set_b(p, 1071, 112) + set_b(p, 1072, 97) + set_b(p, 1073, 99) + set_b(p, 1074, 116) + set_b(p, 1075, 95) + set_b(p, 1076, 106) + set_b(p, 1077, 115) + set_b(p, 1078, 111) + set_b(p, 1079, 110) + set_b(p, 1080, 10) + set_b(p, 1081, 0) + set_b(p, 1082, 80) + set_b(p, 1083, 73) + set_b(p, 1084, 76) + set_b(p, 1085, 76) + set_b(p, 1086, 65) + set_b(p, 1087, 82);
fn init_c_34(p:int) -> int = set_b(p, 1088, 53) + set_b(p, 1089, 95) + set_b(p, 1090, 67) + set_b(p, 1091, 76) + set_b(p, 1092, 73) + set_b(p, 1093, 95) + set_b(p, 1094, 69) + set_b(p, 1095, 50) + set_b(p, 1096, 69) + set_b(p, 1097, 61) + set_b(p, 1098, 70) + set_b(p, 1099, 65) + set_b(p, 1100, 73) + set_b(p, 1101, 76) + set_b(p, 1102, 32) + set_b(p, 1103, 115) + set_b(p, 1104, 116) + set_b(p, 1105, 101) + set_b(p, 1106, 112) + set_b(p, 1107, 61) + set_b(p, 1108, 113) + set_b(p, 1109, 117) + set_b(p, 1110, 101) + set_b(p, 1111, 114) + set_b(p, 1112, 121) + set_b(p, 1113, 95) + set_b(p, 1114, 108) + set_b(p, 1115, 97) + set_b(p, 1116, 119) + set_b(p, 1117, 95) + set_b(p, 1118, 97) + set_b(p, 1119, 116);
fn init_c_35(p:int) -> int = set_b(p, 1120, 116) + set_b(p, 1121, 97) + set_b(p, 1122, 99) + set_b(p, 1123, 104) + set_b(p, 1124, 10) + set_b(p, 1125, 0) + set_b(p, 1126, 80) + set_b(p, 1127, 73) + set_b(p, 1128, 76) + set_b(p, 1129, 76) + set_b(p, 1130, 65) + set_b(p, 1131, 82) + set_b(p, 1132, 53) + set_b(p, 1133, 95) + set_b(p, 1134, 67) + set_b(p, 1135, 76) + set_b(p, 1136, 73) + set_b(p, 1137, 95) + set_b(p, 1138, 69) + set_b(p, 1139, 50) + set_b(p, 1140, 69) + set_b(p, 1141, 61) + set_b(p, 1142, 70) + set_b(p, 1143, 65) + set_b(p, 1144, 73) + set_b(p, 1145, 76) + set_b(p, 1146, 32) + set_b(p, 1147, 115) + set_b(p, 1148, 116) + set_b(p, 1149, 101) + set_b(p, 1150, 112) + set_b(p, 1151, 61);
fn init_c_36(p:int) -> int = set_b(p, 1152, 113) + set_b(p, 1153, 117) + set_b(p, 1154, 101) + set_b(p, 1155, 114) + set_b(p, 1156, 121) + set_b(p, 1157, 95) + set_b(p, 1158, 110) + set_b(p, 1159, 111) + set_b(p, 1160, 95) + set_b(p, 1161, 108) + set_b(p, 1162, 97) + set_b(p, 1163, 119) + set_b(p, 1164, 115) + set_b(p, 1165, 10) + set_b(p, 1166, 0) + set_b(p, 1167, 80) + set_b(p, 1168, 73) + set_b(p, 1169, 76) + set_b(p, 1170, 76) + set_b(p, 1171, 65) + set_b(p, 1172, 82) + set_b(p, 1173, 53) + set_b(p, 1174, 95) + set_b(p, 1175, 67) + set_b(p, 1176, 76) + set_b(p, 1177, 73) + set_b(p, 1178, 95) + set_b(p, 1179, 69) + set_b(p, 1180, 50) + set_b(p, 1181, 69) + set_b(p, 1182, 61) + set_b(p, 1183, 70);
fn init_c_37(p:int) -> int = set_b(p, 1184, 65) + set_b(p, 1185, 73) + set_b(p, 1186, 76) + set_b(p, 1187, 32) + set_b(p, 1188, 115) + set_b(p, 1189, 116) + set_b(p, 1190, 101) + set_b(p, 1191, 112) + set_b(p, 1192, 61) + set_b(p, 1193, 114) + set_b(p, 1194, 101) + set_b(p, 1195, 112) + set_b(p, 1196, 108) + set_b(p, 1197, 97) + set_b(p, 1198, 121) + set_b(p, 1199, 10) + set_b(p, 1200, 0) + set_b(p, 1201, 80) + set_b(p, 1202, 73) + set_b(p, 1203, 76) + set_b(p, 1204, 76) + set_b(p, 1205, 65) + set_b(p, 1206, 82) + set_b(p, 1207, 53) + set_b(p, 1208, 95) + set_b(p, 1209, 67) + set_b(p, 1210, 76) + set_b(p, 1211, 73) + set_b(p, 1212, 95) + set_b(p, 1213, 69) + set_b(p, 1214, 50) + set_b(p, 1215, 69);
fn init_c_38(p:int) -> int = set_b(p, 1216, 61) + set_b(p, 1217, 70) + set_b(p, 1218, 65) + set_b(p, 1219, 73) + set_b(p, 1220, 76) + set_b(p, 1221, 32) + set_b(p, 1222, 115) + set_b(p, 1223, 116) + set_b(p, 1224, 101) + set_b(p, 1225, 112) + set_b(p, 1226, 61) + set_b(p, 1227, 108) + set_b(p, 1228, 97) + set_b(p, 1229, 119) + set_b(p, 1230, 95) + set_b(p, 1231, 99) + set_b(p, 1232, 104) + set_b(p, 1233, 101) + set_b(p, 1234, 99) + set_b(p, 1235, 107) + set_b(p, 1236, 10) + set_b(p, 1237, 0);
fn init_g_0(p:int) -> int = init_c_0(p) + init_c_1(p) + init_c_2(p) + init_c_3(p) + init_c_4(p) + init_c_5(p) + init_c_6(p) + init_c_7(p) + init_c_8(p) + init_c_9(p) + init_c_10(p) + init_c_11(p) + init_c_12(p) + init_c_13(p) + init_c_14(p) + init_c_15(p);
fn init_g_1(p:int) -> int = init_c_16(p) + init_c_17(p) + init_c_18(p) + init_c_19(p) + init_c_20(p) + init_c_21(p) + init_c_22(p) + init_c_23(p) + init_c_24(p) + init_c_25(p) + init_c_26(p) + init_c_27(p) + init_c_28(p) + init_c_29(p) + init_c_30(p) + init_c_31(p);
fn init_g_2(p:int) -> int = init_c_32(p) + init_c_33(p) + init_c_34(p) + init_c_35(p) + init_c_36(p) + init_c_37(p) + init_c_38(p);
fn init_pool(p:int) -> int = init_g_0(p) + init_g_1(p) + init_g_2(p);

effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let ctx = mem + 8192 + ip * 0 in
  let st = mem + 12288 in
  let pfd = mem + 16384 in
  let wstat = mem + 16416 in
  let argv = mem + 16448 in
  let envp = mem + 16640 in
  let out_b = mem + 20480 in
  let uc = wr_u64(ctx, 0, pool) + wr_u64(ctx, 8, st) + wr_u64(ctx, 16, pfd) + wr_u64(ctx, 24, wstat) + wr_u64(ctx, 32, argv) + wr_u64(ctx, 40, envp) + wr_u64(ctx, 48, out_b) + wr_u64(ctx, 56, 65536) + wr_u64(ctx, 64, 0) + wr_u64(ctx, 72, 0) + wr_u64(ctx, 80, 0) + wr_u64(ctx, 88, 0) in
  let uenv = wr_u64(envp, 0, pool + 8) + wr_u64(envp, 8, 0) in
  let u1 = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 74) + wr_u64(argv, 16, pool + 343) + wr_u64(argv, 24, pool + 107) + wr_u64(argv, 32, 0) in
  let rc1 = run_ctx(ctx + (uc + uenv + u1) * 0) in
  rc1 != 0 || has_tok(ctx, pool + 455, 6) < 0 || has_tok(ctx, pool + 462, 8) < 0 || has_tok(ctx, pool + 471, 14) < 0 || has_tok(ctx, pool + 486, 19) < 0 ? fail_msg(pool + 932, 1) :
  let u2 = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 74) + wr_u64(argv, 16, pool + 343) + wr_u64(argv, 24, pool + 107) + wr_u64(argv, 32, pool + 377) + wr_u64(argv, 40, 0) in
  let rc2 = run_ctx(ctx + u2 * 0) in
  rc2 != 0 || has_tok(ctx, pool + 506, 22) < 0 || (has_tok(ctx, pool + 529, 28) < 0 && has_tok(ctx, pool + 558, 26) < 0) ? fail_msg(pool + 968, 1) :
  let u3 = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 74) + wr_u64(argv, 16, pool + 347) + wr_u64(argv, 24, pool + 107) + wr_u64(argv, 32, pool + 405) + wr_u64(argv, 40, 0) in
  let rc3 = run_ctx(ctx + u3 * 0) in
  rc3 != 0 || has_tok(ctx, pool + 585, 43) < 0 || has_tok(ctx, pool + 629, 15) < 0 ? fail_msg(pool + 1004, 1) :
  let u4 = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 74) + wr_u64(argv, 16, pool + 347) + wr_u64(argv, 24, pool + 107) + wr_u64(argv, 32, pool + 420) + wr_u64(argv, 40, pool + 377) + wr_u64(argv, 48, 0) in
  let rc4 = run_ctx(ctx + u4 * 0) in
  rc4 != 0 || has_tok(ctx, pool + 645, 25) < 0 || has_tok(ctx, pool + 671, 27) < 0 || has_tok(ctx, pool + 699, 48) < 0 ? fail_msg(pool + 1043, 1) :
  let u5 = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 74) + wr_u64(argv, 16, pool + 354) + wr_u64(argv, 24, pool + 107) + wr_u64(argv, 32, pool + 435) + wr_u64(argv, 40, 0) in
  let rc5 = run_ctx(ctx + u5 * 0) in
  rc5 != 0 || has_tok(ctx, pool + 748, 22) < 0 || has_tok(ctx, pool + 771, 40) < 0 || has_tok(ctx, pool + 812, 31) < 0 || has_tok(ctx, pool + 844, 8) < 0 ? fail_msg(pool + 1082, 1) :
  let u6 = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 74) + wr_u64(argv, 16, pool + 354) + wr_u64(argv, 24, pool + 107) + wr_u64(argv, 32, pool + 435) + wr_u64(argv, 40, pool + 384) + wr_u64(argv, 48, 0) in
  let rc6 = run_ctx(ctx + u6 * 0) in
  rc6 != 0 || has_tok(ctx, pool + 748, 22) >= 0 || has_tok(ctx, pool + 486, 19) < 0 ? fail_msg(pool + 1126, 1) :
  let u7 = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 74) + wr_u64(argv, 16, pool + 360) + wr_u64(argv, 24, pool + 156) + wr_u64(argv, 32, pool + 250) + wr_u64(argv, 40, 0) in
  let rc7 = run_ctx(ctx + u7 * 0) in
  rc7 != 0 || (has_tok(ctx, pool + 853, 4) < 0 && has_tok(ctx, pool + 858, 2) < 0) ? fail_msg(pool + 1167, 1) :
  let u8 = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 74) + wr_u64(argv, 16, pool + 367) + wr_u64(argv, 24, pool + 394) + wr_u64(argv, 32, 0) in
  let rc8 = run_ctx(ctx + u8 * 0) in
  rc8 != 0 ? fail_msg(pool + 1201, 1) :
  let ok = emit_cstr(1, pool + 861) in
  sys_exit(0 + ok * 0);
