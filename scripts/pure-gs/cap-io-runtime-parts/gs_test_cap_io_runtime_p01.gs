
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

effect(fs_rw)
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

effect(proc, fs_ro)
fn run_ctx(ctx:int) -> int =
  let st = rd_u64(ctx, 8) in
  let pfd = rd_u64(ctx, 16) in
  let wstat = rd_u64(ctx, 24) in
  let argv = rd_u64(ctx, 32) in
  let envp = rd_u64(ctx, 40) in
  let out_b = rd_u64(ctx, 48) in
  let out_cap = rd_u64(ctx, 56) in
  let argv0 = rd_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let pr = rd_u32(pfd + r0 * 0, 0) in
  let pw = rd_u32(pfd + r0 * 0, 4) in
  let pid = sys_fork() + (pr + pw) * 0 in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let d1 = sys_dup2(pw + c0 * 0, 1) in
    let d2 = sys_dup2(pw + d1 * 0, 2) in
    let c1 = sys_close(pw + d2 * 0) in
    let ex = sys_execve(argv0 + c1 * 0, argv, envp) in
    sys_exit(127 + ex * 0)
  ) : (
    let c1 = sys_close(pw) in
    let n = read_all_fd(pr + c1 * 0, out_b, out_cap, st) in
    let c0 = sys_close(pr + n * 0) in
    let wp = sys_wait4(pid + c0 * 0, wstat, 0, 0) in
    let raw_st = rd_u32(wstat + wp * 0, 0) in
    let rc = (raw_st & 127) != 0 ? (128 + (raw_st & 127)) : ((raw_st >> 8) & 255) in
    let u = wr_u64(ctx, 96, n) + wr_u64(ctx, 104, rc) in
    rc + u * 0
  );

effect(fs_rw)
fn fail_msg(msg:int, rc:int) -> int =
  let w = emit_cstr(2, msg) in
  sys_exit(rc + w * 0);

fn has_tok(ctx:int, tok:int, tlen:int) -> int =
  find_sub(rd_u64(ctx, 48), rd_u64(ctx, 96), tok, tlen, rd_u64(ctx, 8) + 64);

effect(fs_ro, proc)
fn run_sh(ctx:int, cmd:int) -> int =
  let pool = rd_u64(ctx, 0) in
  let argv = rd_u64(ctx, 32) in
  let ua = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 10) + wr_u64(argv, 16, cmd) + wr_u64(argv, 24, 0) in
  run_ctx(ctx + ua * 0);
fn set_b(p:int, off:int, v:int) -> int = buf_set_byte(p, off, v);
fn init_c_0(p:int) -> int = set_b(p, 0, 47) + set_b(p, 1, 98) + set_b(p, 2, 105) + set_b(p, 3, 110) + set_b(p, 4, 47) + set_b(p, 5, 98) + set_b(p, 6, 97) + set_b(p, 7, 115) + set_b(p, 8, 104) + set_b(p, 9, 0) + set_b(p, 10, 45) + set_b(p, 11, 99) + set_b(p, 12, 0) + set_b(p, 13, 80) + set_b(p, 14, 65) + set_b(p, 15, 84) + set_b(p, 16, 72) + set_b(p, 17, 61) + set_b(p, 18, 47) + set_b(p, 19, 117) + set_b(p, 20, 115) + set_b(p, 21, 114) + set_b(p, 22, 47) + set_b(p, 23, 108) + set_b(p, 24, 111) + set_b(p, 25, 99) + set_b(p, 26, 97) + set_b(p, 27, 108) + set_b(p, 28, 47) + set_b(p, 29, 115) + set_b(p, 30, 98) + set_b(p, 31, 105);
fn init_c_1(p:int) -> int = set_b(p, 32, 110) + set_b(p, 33, 58) + set_b(p, 34, 47) + set_b(p, 35, 117) + set_b(p, 36, 115) + set_b(p, 37, 114) + set_b(p, 38, 47) + set_b(p, 39, 108) + set_b(p, 40, 111) + set_b(p, 41, 99) + set_b(p, 42, 97) + set_b(p, 43, 108) + set_b(p, 44, 47) + set_b(p, 45, 98) + set_b(p, 46, 105) + set_b(p, 47, 110) + set_b(p, 48, 58) + set_b(p, 49, 47) + set_b(p, 50, 117) + set_b(p, 51, 115) + set_b(p, 52, 114) + set_b(p, 53, 47) + set_b(p, 54, 115) + set_b(p, 55, 98) + set_b(p, 56, 105) + set_b(p, 57, 110) + set_b(p, 58, 58) + set_b(p, 59, 47) + set_b(p, 60, 117) + set_b(p, 61, 115) + set_b(p, 62, 114) + set_b(p, 63, 47);
fn init_c_2(p:int) -> int = set_b(p, 64, 98) + set_b(p, 65, 105) + set_b(p, 66, 110) + set_b(p, 67, 58) + set_b(p, 68, 47) + set_b(p, 69, 115) + set_b(p, 70, 98) + set_b(p, 71, 105) + set_b(p, 72, 110) + set_b(p, 73, 58) + set_b(p, 74, 47) + set_b(p, 75, 98) + set_b(p, 76, 105) + set_b(p, 77, 110) + set_b(p, 78, 0) + set_b(p, 79, 115) + set_b(p, 80, 101) + set_b(p, 81, 116) + set_b(p, 82, 32) + set_b(p, 83, 45) + set_b(p, 84, 101) + set_b(p, 85, 117) + set_b(p, 86, 59) + set_b(p, 87, 32) + set_b(p, 88, 82) + set_b(p, 89, 61) + set_b(p, 90, 34) + set_b(p, 91, 36) + set_b(p, 92, 40) + set_b(p, 93, 112) + set_b(p, 94, 119) + set_b(p, 95, 100);
fn init_c_3(p:int) -> int = set_b(p, 96, 41) + set_b(p, 97, 34) + set_b(p, 98, 59) + set_b(p, 99, 32) + set_b(p, 100, 87) + set_b(p, 101, 61) + set_b(p, 102, 34) + set_b(p, 103, 36) + set_b(p, 104, 40) + set_b(p, 105, 109) + set_b(p, 106, 107) + set_b(p, 107, 116) + set_b(p, 108, 101) + set_b(p, 109, 109) + set_b(p, 110, 112) + set_b(p, 111, 32) + set_b(p, 112, 45) + set_b(p, 113, 100) + set_b(p, 114, 32) + set_b(p, 115, 47) + set_b(p, 116, 116) + set_b(p, 117, 109) + set_b(p, 118, 112) + set_b(p, 119, 47) + set_b(p, 120, 103) + set_b(p, 121, 115) + set_b(p, 122, 45) + set_b(p, 123, 99) + set_b(p, 124, 97) + set_b(p, 125, 112) + set_b(p, 126, 105) + set_b(p, 127, 111);
fn init_c_4(p:int) -> int = set_b(p, 128, 45) + set_b(p, 129, 114) + set_b(p, 130, 116) + set_b(p, 131, 46) + set_b(p, 132, 88) + set_b(p, 133, 88) + set_b(p, 134, 88) + set_b(p, 135, 88) + set_b(p, 136, 88) + set_b(p, 137, 88) + set_b(p, 138, 41) + set_b(p, 139, 34) + set_b(p, 140, 59) + set_b(p, 141, 32) + set_b(p, 142, 116) + set_b(p, 143, 114) + set_b(p, 144, 97) + set_b(p, 145, 112) + set_b(p, 146, 32) + set_b(p, 147, 39) + set_b(p, 148, 114) + set_b(p, 149, 109) + set_b(p, 150, 32) + set_b(p, 151, 45) + set_b(p, 152, 114) + set_b(p, 153, 102) + set_b(p, 154, 32) + set_b(p, 155, 34) + set_b(p, 156, 36) + set_b(p, 157, 87) + set_b(p, 158, 34) + set_b(p, 159, 39);
fn init_c_5(p:int) -> int = set_b(p, 160, 32) + set_b(p, 161, 69) + set_b(p, 162, 88) + set_b(p, 163, 73) + set_b(p, 164, 84) + set_b(p, 165, 59) + set_b(p, 166, 32) + set_b(p, 167, 109) + set_b(p, 168, 107) + set_b(p, 169, 100) + set_b(p, 170, 105) + set_b(p, 171, 114) + set_b(p, 172, 32) + set_b(p, 173, 45) + set_b(p, 174, 112) + set_b(p, 175, 32) + set_b(p, 176, 34) + set_b(p, 177, 36) + set_b(p, 178, 87) + set_b(p, 179, 47) + set_b(p, 180, 99) + set_b(p, 181, 97) + set_b(p, 182, 115) + set_b(p, 183, 34) + set_b(p, 184, 59) + set_b(p, 185, 32) + set_b(p, 186, 69) + set_b(p, 187, 78) + set_b(p, 188, 86) + set_b(p, 189, 61) + set_b(p, 190, 34) + set_b(p, 191, 36);
fn init_c_6(p:int) -> int = set_b(p, 192, 87) + set_b(p, 193, 47) + set_b(p, 194, 103) + set_b(p, 195, 115) + set_b(p, 196, 95) + set_b(p, 197, 101) + set_b(p, 198, 110) + set_b(p, 199, 118) + set_b(p, 200, 95) + set_b(p, 201, 101) + set_b(p, 202, 120) + set_b(p, 203, 101) + set_b(p, 204, 99) + set_b(p, 205, 46) + set_b(p, 206, 101) + set_b(p, 207, 108) + set_b(p, 208, 102) + set_b(p, 209, 34) + set_b(p, 210, 59) + set_b(p, 211, 32) + set_b(p, 212, 80) + set_b(p, 213, 65) + set_b(p, 214, 67) + set_b(p, 215, 75) + set_b(p, 216, 61) + set_b(p, 217, 34) + set_b(p, 218, 36) + set_b(p, 219, 87) + set_b(p, 220, 47) + set_b(p, 221, 103) + set_b(p, 222, 115) + set_b(p, 223, 95);
fn init_c_7(p:int) -> int = set_b(p, 224, 112) + set_b(p, 225, 97) + set_b(p, 226, 99) + set_b(p, 227, 107) + set_b(p, 228, 95) + set_b(p, 229, 108) + set_b(p, 230, 101) + set_b(p, 231, 46) + set_b(p, 232, 101) + set_b(p, 233, 108) + set_b(p, 234, 102) + set_b(p, 235, 34) + set_b(p, 236, 59) + set_b(p, 237, 32) + set_b(p, 238, 79) + set_b(p, 239, 68) + set_b(p, 240, 61) + set_b(p, 241, 34) + set_b(p, 242, 36) + set_b(p, 243, 87) + set_b(p, 244, 47) + set_b(p, 245, 103) + set_b(p, 246, 115) + set_b(p, 247, 95) + set_b(p, 248, 111) + set_b(p, 249, 100) + set_b(p, 250, 95) + set_b(p, 251, 114) + set_b(p, 252, 101) + set_b(p, 253, 97) + set_b(p, 254, 100) + set_b(p, 255, 46);
fn init_c_8(p:int) -> int = set_b(p, 256, 101) + set_b(p, 257, 108) + set_b(p, 258, 102) + set_b(p, 259, 34) + set_b(p, 260, 59) + set_b(p, 261, 32) + set_b(p, 262, 83) + set_b(p, 263, 69) + set_b(p, 264, 65) + set_b(p, 265, 76) + set_b(p, 266, 61) + set_b(p, 267, 34) + set_b(p, 268, 36) + set_b(p, 269, 87) + set_b(p, 270, 47) + set_b(p, 271, 103) + set_b(p, 272, 115) + set_b(p, 273, 95) + set_b(p, 274, 114) + set_b(p, 275, 101) + set_b(p, 276, 108) + set_b(p, 277, 101) + set_b(p, 278, 97) + set_b(p, 279, 115) + set_b(p, 280, 101) + set_b(p, 281, 95) + set_b(p, 282, 115) + set_b(p, 283, 101) + set_b(p, 284, 97) + set_b(p, 285, 108) + set_b(p, 286, 46) + set_b(p, 287, 101);
fn init_c_9(p:int) -> int = set_b(p, 288, 108) + set_b(p, 289, 102) + set_b(p, 290, 34) + set_b(p, 291, 59) + set_b(p, 292, 32) + set_b(p, 293, 103) + set_b(p, 294, 99) + set_b(p, 295, 99) + set_b(p, 296, 32) + set_b(p, 297, 45) + set_b(p, 298, 110) + set_b(p, 299, 111) + set_b(p, 300, 115) + set_b(p, 301, 116) + set_b(p, 302, 100) + set_b(p, 303, 108) + set_b(p, 304, 105) + set_b(p, 305, 98) + set_b(p, 306, 32) + set_b(p, 307, 45) + set_b(p, 308, 115) + set_b(p, 309, 116) + set_b(p, 310, 97) + set_b(p, 311, 116) + set_b(p, 312, 105) + set_b(p, 313, 99) + set_b(p, 314, 32) + set_b(p, 315, 45) + set_b(p, 316, 79) + set_b(p, 317, 115) + set_b(p, 318, 32) + set_b(p, 319, 34);
fn init_c_10(p:int) -> int = set_b(p, 320, 36) + set_b(p, 321, 82) + set_b(p, 322, 47) + set_b(p, 323, 115) + set_b(p, 324, 101) + set_b(p, 325, 108) + set_b(p, 326, 102) + set_b(p, 327, 104) + set_b(p, 328, 111) + set_b(p, 329, 115) + set_b(p, 330, 116) + set_b(p, 331, 45) + set_b(p, 332, 112) + set_b(p, 333, 117) + set_b(p, 334, 114) + set_b(p, 335, 101) + set_b(p, 336, 45) + set_b(p, 337, 103) + set_b(p, 338, 115) + set_b(p, 339, 47) + set_b(p, 340, 115) + set_b(p, 341, 114) + set_b(p, 342, 99) + set_b(p, 343, 47) + set_b(p, 344, 103) + set_b(p, 345, 115) + set_b(p, 346, 95) + set_b(p, 347, 101) + set_b(p, 348, 110) + set_b(p, 349, 118) + set_b(p, 350, 95) + set_b(p, 351, 101);
fn init_c_11(p:int) -> int = set_b(p, 352, 120) + set_b(p, 353, 101) + set_b(p, 354, 99) + set_b(p, 355, 46) + set_b(p, 356, 115) + set_b(p, 357, 34) + set_b(p, 358, 32) + set_b(p, 359, 45) + set_b(p, 360, 111) + set_b(p, 361, 32) + set_b(p, 362, 34) + set_b(p, 363, 36) + set_b(p, 364, 69) + set_b(p, 365, 78) + set_b(p, 366, 86) + set_b(p, 367, 34) + set_b(p, 368, 59) + set_b(p, 369, 32) + set_b(p, 370, 103) + set_b(p, 371, 99) + set_b(p, 372, 99) + set_b(p, 373, 32) + set_b(p, 374, 45) + set_b(p, 375, 110) + set_b(p, 376, 111) + set_b(p, 377, 115) + set_b(p, 378, 116) + set_b(p, 379, 100) + set_b(p, 380, 108) + set_b(p, 381, 105) + set_b(p, 382, 98) + set_b(p, 383, 32);
fn init_c_12(p:int) -> int = set_b(p, 384, 45) + set_b(p, 385, 115) + set_b(p, 386, 116) + set_b(p, 387, 97) + set_b(p, 388, 116) + set_b(p, 389, 105) + set_b(p, 390, 99) + set_b(p, 391, 32) + set_b(p, 392, 45) + set_b(p, 393, 79) + set_b(p, 394, 115) + set_b(p, 395, 32) + set_b(p, 396, 34) + set_b(p, 397, 36) + set_b(p, 398, 82) + set_b(p, 399, 47) + set_b(p, 400, 115) + set_b(p, 401, 101) + set_b(p, 402, 108) + set_b(p, 403, 102) + set_b(p, 404, 104) + set_b(p, 405, 111) + set_b(p, 406, 115) + set_b(p, 407, 116) + set_b(p, 408, 45) + set_b(p, 409, 112) + set_b(p, 410, 117) + set_b(p, 411, 114) + set_b(p, 412, 101) + set_b(p, 413, 45) + set_b(p, 414, 103) + set_b(p, 415, 115);
fn init_c_13(p:int) -> int = set_b(p, 416, 47) + set_b(p, 417, 115) + set_b(p, 418, 114) + set_b(p, 419, 99) + set_b(p, 420, 47) + set_b(p, 421, 103) + set_b(p, 422, 115) + set_b(p, 423, 95) + set_b(p, 424, 112) + set_b(p, 425, 97) + set_b(p, 426, 99) + set_b(p, 427, 107) + set_b(p, 428, 95) + set_b(p, 429, 108) + set_b(p, 430, 101) + set_b(p, 431, 46) + set_b(p, 432, 115) + set_b(p, 433, 34) + set_b(p, 434, 32) + set_b(p, 435, 45) + set_b(p, 436, 111) + set_b(p, 437, 32) + set_b(p, 438, 34) + set_b(p, 439, 36) + set_b(p, 440, 80) + set_b(p, 441, 65) + set_b(p, 442, 67) + set_b(p, 443, 75) + set_b(p, 444, 34) + set_b(p, 445, 59) + set_b(p, 446, 32) + set_b(p, 447, 103);
fn init_c_14(p:int) -> int = set_b(p, 448, 99) + set_b(p, 449, 99) + set_b(p, 450, 32) + set_b(p, 451, 45) + set_b(p, 452, 110) + set_b(p, 453, 111) + set_b(p, 454, 115) + set_b(p, 455, 116) + set_b(p, 456, 100) + set_b(p, 457, 108) + set_b(p, 458, 105) + set_b(p, 459, 98) + set_b(p, 460, 32) + set_b(p, 461, 45) + set_b(p, 462, 115) + set_b(p, 463, 116) + set_b(p, 464, 97) + set_b(p, 465, 116) + set_b(p, 466, 105) + set_b(p, 467, 99) + set_b(p, 468, 32) + set_b(p, 469, 45) + set_b(p, 470, 79) + set_b(p, 471, 115) + set_b(p, 472, 32) + set_b(p, 473, 34) + set_b(p, 474, 36) + set_b(p, 475, 82) + set_b(p, 476, 47) + set_b(p, 477, 115) + set_b(p, 478, 101) + set_b(p, 479, 108);
fn init_c_15(p:int) -> int = set_b(p, 480, 102) + set_b(p, 481, 104) + set_b(p, 482, 111) + set_b(p, 483, 115) + set_b(p, 484, 116) + set_b(p, 485, 45) + set_b(p, 486, 112) + set_b(p, 487, 117) + set_b(p, 488, 114) + set_b(p, 489, 101) + set_b(p, 490, 45) + set_b(p, 491, 103) + set_b(p, 492, 115) + set_b(p, 493, 47) + set_b(p, 494, 115) + set_b(p, 495, 114) + set_b(p, 496, 99) + set_b(p, 497, 47) + set_b(p, 498, 103) + set_b(p, 499, 115) + set_b(p, 500, 95) + set_b(p, 501, 111) + set_b(p, 502, 100) + set_b(p, 503, 95) + set_b(p, 504, 114) + set_b(p, 505, 101) + set_b(p, 506, 97) + set_b(p, 507, 100) + set_b(p, 508, 46) + set_b(p, 509, 115) + set_b(p, 510, 34) + set_b(p, 511, 32);
fn init_c_16(p:int) -> int = set_b(p, 512, 45) + set_b(p, 513, 111) + set_b(p, 514, 32) + set_b(p, 515, 34) + set_b(p, 516, 36) + set_b(p, 517, 79) + set_b(p, 518, 68) + set_b(p, 519, 34) + set_b(p, 520, 59) + set_b(p, 521, 32) + set_b(p, 522, 115) + set_b(p, 523, 104) + set_b(p, 524, 32) + set_b(p, 525, 34) + set_b(p, 526, 36) + set_b(p, 527, 82) + set_b(p, 528, 47) + set_b(p, 529, 115) + set_b(p, 530, 99) + set_b(p, 531, 114) + set_b(p, 532, 105) + set_b(p, 533, 112) + set_b(p, 534, 116) + set_b(p, 535, 115) + set_b(p, 536, 47) + set_b(p, 537, 103) + set_b(p, 538, 115) + set_b(p, 539, 45) + set_b(p, 540, 115) + set_b(p, 541, 101) + set_b(p, 542, 108) + set_b(p, 543, 102);
fn init_c_17(p:int) -> int = set_b(p, 544, 104) + set_b(p, 545, 111) + set_b(p, 546, 115) + set_b(p, 547, 116) + set_b(p, 548, 45) + set_b(p, 549, 99) + set_b(p, 550, 111) + set_b(p, 551, 109) + set_b(p, 552, 112) + set_b(p, 553, 105) + set_b(p, 554, 108) + set_b(p, 555, 101) + set_b(p, 556, 46) + set_b(p, 557, 115) + set_b(p, 558, 104) + set_b(p, 559, 34) + set_b(p, 560, 32) + set_b(p, 561, 34) + set_b(p, 562, 36) + set_b(p, 563, 82) + set_b(p, 564, 47) + set_b(p, 565, 115) + set_b(p, 566, 99) + set_b(p, 567, 114) + set_b(p, 568, 105) + set_b(p, 569, 112) + set_b(p, 570, 116) + set_b(p, 571, 115) + set_b(p, 572, 47) + set_b(p, 573, 112) + set_b(p, 574, 117) + set_b(p, 575, 114);
fn init_c_18(p:int) -> int = set_b(p, 576, 101) + set_b(p, 577, 45) + set_b(p, 578, 103) + set_b(p, 579, 115) + set_b(p, 580, 47) + set_b(p, 581, 103) + set_b(p, 582, 115) + set_b(p, 583, 95) + set_b(p, 584, 114) + set_b(p, 585, 101) + set_b(p, 586, 108) + set_b(p, 587, 101) + set_b(p, 588, 97) + set_b(p, 589, 115) + set_b(p, 590, 101) + set_b(p, 591, 95) + set_b(p, 592, 115) + set_b(p, 593, 101) + set_b(p, 594, 97) + set_b(p, 595, 108) + set_b(p, 596, 46) + set_b(p, 597, 103) + set_b(p, 598, 115) + set_b(p, 599, 34) + set_b(p, 600, 32) + set_b(p, 601, 34) + set_b(p, 602, 36) + set_b(p, 603, 83) + set_b(p, 604, 69) + set_b(p, 605, 65) + set_b(p, 606, 76) + set_b(p, 607, 34);
fn init_c_19(p:int) -> int = set_b(p, 608, 32) + set_b(p, 609, 45) + set_b(p, 610, 45) + set_b(p, 611, 100) + set_b(p, 612, 101) + set_b(p, 613, 112) + set_b(p, 614, 32) + set_b(p, 615, 34) + set_b(p, 616, 36) + set_b(p, 617, 82) + set_b(p, 618, 47) + set_b(p, 619, 115) + set_b(p, 620, 116) + set_b(p, 621, 100) + set_b(p, 622, 47) + set_b(p, 623, 97) + set_b(p, 624, 114) + set_b(p, 625, 101) + set_b(p, 626, 110) + set_b(p, 627, 97) + set_b(p, 628, 46) + set_b(p, 629, 103) + set_b(p, 630, 115) + set_b(p, 631, 34) + set_b(p, 632, 32) + set_b(p, 633, 45) + set_b(p, 634, 45) + set_b(p, 635, 100) + set_b(p, 636, 101) + set_b(p, 637, 112) + set_b(p, 638, 32) + set_b(p, 639, 34);
fn init_c_20(p:int) -> int = set_b(p, 640, 36) + set_b(p, 641, 82) + set_b(p, 642, 47) + set_b(p, 643, 115) + set_b(p, 644, 101) + set_b(p, 645, 108) + set_b(p, 646, 102) + set_b(p, 647, 104) + set_b(p, 648, 111) + set_b(p, 649, 115) + set_b(p, 650, 116) + set_b(p, 651, 45) + set_b(p, 652, 112) + set_b(p, 653, 117) + set_b(p, 654, 114) + set_b(p, 655, 101) + set_b(p, 656, 45) + set_b(p, 657, 103) + set_b(p, 658, 115) + set_b(p, 659, 47) + set_b(p, 660, 115) + set_b(p, 661, 114) + set_b(p, 662, 99) + set_b(p, 663, 45) + set_b(p, 664, 99) + set_b(p, 665, 108) + set_b(p, 666, 117) + set_b(p, 667, 115) + set_b(p, 668, 116) + set_b(p, 669, 101) + set_b(p, 670, 114) + set_b(p, 671, 115);
fn init_c_21(p:int) -> int = set_b(p, 672, 47) + set_b(p, 673, 115) + set_b(p, 674, 104) + set_b(p, 675, 97) + set_b(p, 676, 114) + set_b(p, 677, 101) + set_b(p, 678, 100) + set_b(p, 679, 95) + set_b(p, 680, 115) + set_b(p, 681, 104) + set_b(p, 682, 97) + set_b(p, 683, 50) + set_b(p, 684, 53) + set_b(p, 685, 54) + set_b(p, 686, 95) + set_b(p, 687, 112) + set_b(p, 688, 117) + set_b(p, 689, 114) + set_b(p, 690, 101) + set_b(p, 691, 46) + set_b(p, 692, 103) + set_b(p, 693, 115) + set_b(p, 694, 34) + set_b(p, 695, 32) + set_b(p, 696, 45) + set_b(p, 697, 45) + set_b(p, 698, 100) + set_b(p, 699, 101) + set_b(p, 700, 112) + set_b(p, 701, 32) + set_b(p, 702, 34) + set_b(p, 703, 36);
fn init_c_22(p:int) -> int = set_b(p, 704, 82) + set_b(p, 705, 47) + set_b(p, 706, 115) + set_b(p, 707, 116) + set_b(p, 708, 100) + set_b(p, 709, 47) + set_b(p, 710, 104) + set_b(p, 711, 97) + set_b(p, 712, 115) + set_b(p, 713, 104) + set_b(p, 714, 95) + set_b(p, 715, 105) + set_b(p, 716, 111) + set_b(p, 717, 46) + set_b(p, 718, 103) + set_b(p, 719, 115) + set_b(p, 720, 34) + set_b(p, 721, 32) + set_b(p, 722, 62) + set_b(p, 723, 47) + set_b(p, 724, 100) + set_b(p, 725, 101) + set_b(p, 726, 118) + set_b(p, 727, 47) + set_b(p, 728, 110) + set_b(p, 729, 117) + set_b(p, 730, 108) + set_b(p, 731, 108) + set_b(p, 732, 59) + set_b(p, 733, 32) + set_b(p, 734, 67) + set_b(p, 735, 49);
fn init_c_23(p:int) -> int = set_b(p, 736, 61) + set_b(p, 737, 34) + set_b(p, 738, 36) + set_b(p, 739, 40) + set_b(p, 740, 115) + set_b(p, 741, 104) + set_b(p, 742, 32) + set_b(p, 743, 34) + set_b(p, 744, 36) + set_b(p, 745, 82) + set_b(p, 746, 47) + set_b(p, 747, 115) + set_b(p, 748, 99) + set_b(p, 749, 114) + set_b(p, 750, 105) + set_b(p, 751, 112) + set_b(p, 752, 116) + set_b(p, 753, 115) + set_b(p, 754, 47) + set_b(p, 755, 103) + set_b(p, 756, 115) + set_b(p, 757, 34) + set_b(p, 758, 32) + set_b(p, 759, 98) + set_b(p, 760, 117) + set_b(p, 761, 105) + set_b(p, 762, 108) + set_b(p, 763, 100) + set_b(p, 764, 32) + set_b(p, 765, 45) + set_b(p, 766, 45) + set_b(p, 767, 105);
fn init_c_24(p:int) -> int = set_b(p, 768, 110) + set_b(p, 769, 99) + set_b(p, 770, 114) + set_b(p, 771, 101) + set_b(p, 772, 109) + set_b(p, 773, 101) + set_b(p, 774, 110) + set_b(p, 775, 116) + set_b(p, 776, 97) + set_b(p, 777, 108) + set_b(p, 778, 32) + set_b(p, 779, 34) + set_b(p, 780, 36) + set_b(p, 781, 82) + set_b(p, 782, 47) + set_b(p, 783, 101) + set_b(p, 784, 120) + set_b(p, 785, 97) + set_b(p, 786, 109) + set_b(p, 787, 112) + set_b(p, 788, 108) + set_b(p, 789, 101) + set_b(p, 790, 115) + set_b(p, 791, 47) + set_b(p, 792, 115) + set_b(p, 793, 116) + set_b(p, 794, 100) + set_b(p, 795, 45) + set_b(p, 796, 115) + set_b(p, 797, 101) + set_b(p, 798, 114) + set_b(p, 799, 118);
fn init_c_25(p:int) -> int = set_b(p, 800, 105) + set_b(p, 801, 99) + set_b(p, 802, 101) + set_b(p, 803, 45) + set_b(p, 804, 112) + set_b(p, 805, 105) + set_b(p, 806, 108) + set_b(p, 807, 111) + set_b(p, 808, 116) + set_b(p, 809, 47) + set_b(p, 810, 109) + set_b(p, 811, 97) + set_b(p, 812, 105) + set_b(p, 813, 110) + set_b(p, 814, 46) + set_b(p, 815, 103) + set_b(p, 816, 115) + set_b(p, 817, 34) + set_b(p, 818, 32) + set_b(p, 819, 34) + set_b(p, 820, 36) + set_b(p, 821, 87) + set_b(p, 822, 47) + set_b(p, 823, 112) + set_b(p, 824, 99) + set_b(p, 825, 46) + set_b(p, 826, 101) + set_b(p, 827, 108) + set_b(p, 828, 102) + set_b(p, 829, 34) + set_b(p, 830, 32) + set_b(p, 831, 45);
fn init_c_26(p:int) -> int = set_b(p, 832, 45) + set_b(p, 833, 99) + set_b(p, 834, 97) + set_b(p, 835, 99) + set_b(p, 836, 104) + set_b(p, 837, 101) + set_b(p, 838, 45) + set_b(p, 839, 100) + set_b(p, 840, 105) + set_b(p, 841, 114) + set_b(p, 842, 32) + set_b(p, 843, 34) + set_b(p, 844, 36) + set_b(p, 845, 87) + set_b(p, 846, 47) + set_b(p, 847, 99) + set_b(p, 848, 97) + set_b(p, 849, 115) + set_b(p, 850, 34) + set_b(p, 851, 32) + set_b(p, 852, 45) + set_b(p, 853, 45) + set_b(p, 854, 109) + set_b(p, 855, 101) + set_b(p, 856, 116) + set_b(p, 857, 114) + set_b(p, 858, 105) + set_b(p, 859, 99) + set_b(p, 860, 115) + set_b(p, 861, 32) + set_b(p, 862, 45) + set_b(p, 863, 45);
fn init_c_27(p:int) -> int = set_b(p, 864, 114) + set_b(p, 865, 101) + set_b(p, 866, 103) + set_b(p, 867, 105) + set_b(p, 868, 111) + set_b(p, 869, 110) + set_b(p, 870, 115) + set_b(p, 871, 32) + set_b(p, 872, 48) + set_b(p, 873, 32) + set_b(p, 874, 45) + set_b(p, 875, 45) + set_b(p, 876, 115) + set_b(p, 877, 99) + set_b(p, 878, 97) + set_b(p, 879, 108) + set_b(p, 880, 97) + set_b(p, 881, 114) + set_b(p, 882, 115) + set_b(p, 883, 32) + set_b(p, 884, 50) + set_b(p, 885, 32) + set_b(p, 886, 45) + set_b(p, 887, 45) + set_b(p, 888, 115) + set_b(p, 889, 99) + set_b(p, 890, 97) + set_b(p, 891, 108) + set_b(p, 892, 97) + set_b(p, 893, 114) + set_b(p, 894, 45) + set_b(p, 895, 114);
fn init_c_28(p:int) -> int = set_b(p, 896, 101) + set_b(p, 897, 115) + set_b(p, 898, 117) + set_b(p, 899, 108) + set_b(p, 900, 116) + set_b(p, 901, 32) + set_b(p, 902, 50) + set_b(p, 903, 62) + set_b(p, 904, 38) + set_b(p, 905, 49) + set_b(p, 906, 41) + set_b(p, 907, 34) + set_b(p, 908, 59) + set_b(p, 909, 32) + set_b(p, 910, 87) + set_b(p, 911, 49) + set_b(p, 912, 61) + set_b(p, 913, 34) + set_b(p, 914, 36) + set_b(p, 915, 40) + set_b(p, 916, 115) + set_b(p, 917, 104) + set_b(p, 918, 32) + set_b(p, 919, 34) + set_b(p, 920, 36) + set_b(p, 921, 82) + set_b(p, 922, 47) + set_b(p, 923, 115) + set_b(p, 924, 99) + set_b(p, 925, 114) + set_b(p, 926, 105) + set_b(p, 927, 112);
fn init_c_29(p:int) -> int = set_b(p, 928, 116) + set_b(p, 929, 115) + set_b(p, 930, 47) + set_b(p, 931, 103) + set_b(p, 932, 115) + set_b(p, 933, 34) + set_b(p, 934, 32) + set_b(p, 935, 98) + set_b(p, 936, 117) + set_b(p, 937, 105) + set_b(p, 938, 108) + set_b(p, 939, 100) + set_b(p, 940, 32) + set_b(p, 941, 45) + set_b(p, 942, 45) + set_b(p, 943, 105) + set_b(p, 944, 110) + set_b(p, 945, 99) + set_b(p, 946, 114) + set_b(p, 947, 101) + set_b(p, 948, 109) + set_b(p, 949, 101) + set_b(p, 950, 110) + set_b(p, 951, 116) + set_b(p, 952, 97) + set_b(p, 953, 108) + set_b(p, 954, 32) + set_b(p, 955, 34) + set_b(p, 956, 36) + set_b(p, 957, 82) + set_b(p, 958, 47) + set_b(p, 959, 101);
fn init_c_30(p:int) -> int = set_b(p, 960, 120) + set_b(p, 961, 97) + set_b(p, 962, 109) + set_b(p, 963, 112) + set_b(p, 964, 108) + set_b(p, 965, 101) + set_b(p, 966, 115) + set_b(p, 967, 47) + set_b(p, 968, 115) + set_b(p, 969, 116) + set_b(p, 970, 100) + set_b(p, 971, 45) + set_b(p, 972, 115) + set_b(p, 973, 101) + set_b(p, 974, 114) + set_b(p, 975, 118) + set_b(p, 976, 105) + set_b(p, 977, 99) + set_b(p, 978, 101) + set_b(p, 979, 45) + set_b(p, 980, 112) + set_b(p, 981, 105) + set_b(p, 982, 108) + set_b(p, 983, 111) + set_b(p, 984, 116) + set_b(p, 985, 47) + set_b(p, 986, 109) + set_b(p, 987, 97) + set_b(p, 988, 105) + set_b(p, 989, 110) + set_b(p, 990, 46) + set_b(p, 991, 103);
fn init_c_31(p:int) -> int = set_b(p, 992, 115) + set_b(p, 993, 34) + set_b(p, 994, 32) + set_b(p, 995, 34) + set_b(p, 996, 36) + set_b(p, 997, 87) + set_b(p, 998, 47) + set_b(p, 999, 112) + set_b(p, 1000, 119) + set_b(p, 1001, 46) + set_b(p, 1002, 101) + set_b(p, 1003, 108) + set_b(p, 1004, 102) + set_b(p, 1005, 34) + set_b(p, 1006, 32) + set_b(p, 1007, 45) + set_b(p, 1008, 45) + set_b(p, 1009, 99) + set_b(p, 1010, 97) + set_b(p, 1011, 99) + set_b(p, 1012, 104) + set_b(p, 1013, 101) + set_b(p, 1014, 45) + set_b(p, 1015, 100) + set_b(p, 1016, 105) + set_b(p, 1017, 114) + set_b(p, 1018, 32) + set_b(p, 1019, 34) + set_b(p, 1020, 36) + set_b(p, 1021, 87) + set_b(p, 1022, 47) + set_b(p, 1023, 99);
fn init_c_32(p:int) -> int = set_b(p, 1024, 97) + set_b(p, 1025, 115) + set_b(p, 1026, 34) + set_b(p, 1027, 32) + set_b(p, 1028, 45) + set_b(p, 1029, 45) + set_b(p, 1030, 109) + set_b(p, 1031, 101) + set_b(p, 1032, 116) + set_b(p, 1033, 114) + set_b(p, 1034, 105) + set_b(p, 1035, 99) + set_b(p, 1036, 115) + set_b(p, 1037, 32) + set_b(p, 1038, 45) + set_b(p, 1039, 45) + set_b(p, 1040, 114) + set_b(p, 1041, 101) + set_b(p, 1042, 103) + set_b(p, 1043, 105) + set_b(p, 1044, 111) + set_b(p, 1045, 110) + set_b(p, 1046, 115) + set_b(p, 1047, 32) + set_b(p, 1048, 48) + set_b(p, 1049, 32) + set_b(p, 1050, 45) + set_b(p, 1051, 45) + set_b(p, 1052, 115) + set_b(p, 1053, 99) + set_b(p, 1054, 97) + set_b(p, 1055, 108);
fn init_c_33(p:int) -> int = set_b(p, 1056, 97) + set_b(p, 1057, 114) + set_b(p, 1058, 115) + set_b(p, 1059, 32) + set_b(p, 1060, 50) + set_b(p, 1061, 32) + set_b(p, 1062, 45) + set_b(p, 1063, 45) + set_b(p, 1064, 115) + set_b(p, 1065, 99) + set_b(p, 1066, 97) + set_b(p, 1067, 108) + set_b(p, 1068, 97) + set_b(p, 1069, 114) + set_b(p, 1070, 45) + set_b(p, 1071, 114) + set_b(p, 1072, 101) + set_b(p, 1073, 115) + set_b(p, 1074, 117) + set_b(p, 1075, 108) + set_b(p, 1076, 116) + set_b(p, 1077, 32) + set_b(p, 1078, 50) + set_b(p, 1079, 62) + set_b(p, 1080, 38) + set_b(p, 1081, 49) + set_b(p, 1082, 41) + set_b(p, 1083, 34) + set_b(p, 1084, 59) + set_b(p, 1085, 32) + set_b(p, 1086, 116) + set_b(p, 1087, 101);
fn init_c_34(p:int) -> int = set_b(p, 1088, 115) + set_b(p, 1089, 116) + set_b(p, 1090, 32) + set_b(p, 1091, 34) + set_b(p, 1092, 36) + set_b(p, 1093, 40) + set_b(p, 1094, 36) + set_b(p, 1095, 69) + set_b(p, 1096, 78) + set_b(p, 1097, 86) + set_b(p, 1098, 32) + set_b(p, 1099, 36) + set_b(p, 1100, 83) + set_b(p, 1101, 69) + set_b(p, 1102, 65) + set_b(p, 1103, 76) + set_b(p, 1104, 32) + set_b(p, 1105, 45) + set_b(p, 1106, 45) + set_b(p, 1107, 115) + set_b(p, 1108, 104) + set_b(p, 1109, 97) + set_b(p, 1110, 50) + set_b(p, 1111, 53) + set_b(p, 1112, 54) + set_b(p, 1113, 32) + set_b(p, 1114, 36) + set_b(p, 1115, 87) + set_b(p, 1116, 47) + set_b(p, 1117, 112) + set_b(p, 1118, 99) + set_b(p, 1119, 46);
fn init_c_35(p:int) -> int = set_b(p, 1120, 101) + set_b(p, 1121, 108) + set_b(p, 1122, 102) + set_b(p, 1123, 41) + set_b(p, 1124, 34) + set_b(p, 1125, 32) + set_b(p, 1126, 61) + set_b(p, 1127, 32) + set_b(p, 1128, 34) + set_b(p, 1129, 36) + set_b(p, 1130, 40) + set_b(p, 1131, 36) + set_b(p, 1132, 69) + set_b(p, 1133, 78) + set_b(p, 1134, 86) + set_b(p, 1135, 32) + set_b(p, 1136, 36) + set_b(p, 1137, 83) + set_b(p, 1138, 69) + set_b(p, 1139, 65) + set_b(p, 1140, 76) + set_b(p, 1141, 32) + set_b(p, 1142, 45) + set_b(p, 1143, 45) + set_b(p, 1144, 115) + set_b(p, 1145, 104) + set_b(p, 1146, 97) + set_b(p, 1147, 50) + set_b(p, 1148, 53) + set_b(p, 1149, 54) + set_b(p, 1150, 32) + set_b(p, 1151, 36);
fn init_c_36(p:int) -> int = set_b(p, 1152, 87) + set_b(p, 1153, 47) + set_b(p, 1154, 112) + set_b(p, 1155, 119) + set_b(p, 1156, 46) + set_b(p, 1157, 101) + set_b(p, 1158, 108) + set_b(p, 1159, 102) + set_b(p, 1160, 41) + set_b(p, 1161, 34) + set_b(p, 1162, 59) + set_b(p, 1163, 32) + set_b(p, 1164, 99) + set_b(p, 1165, 97) + set_b(p, 1166, 115) + set_b(p, 1167, 101) + set_b(p, 1168, 32) + set_b(p, 1169, 34) + set_b(p, 1170, 36) + set_b(p, 1171, 87) + set_b(p, 1172, 49) + set_b(p, 1173, 34) + set_b(p, 1174, 32) + set_b(p, 1175, 105) + set_b(p, 1176, 110) + set_b(p, 1177, 32) + set_b(p, 1178, 42) + set_b(p, 1179, 34) + set_b(p, 1180, 115) + set_b(p, 1181, 49) + set_b(p, 1182, 61) + set_b(p, 1183, 72);
fn init_c_37(p:int) -> int = set_b(p, 1184, 73) + set_b(p, 1185, 84) + set_b(p, 1186, 58) + set_b(p, 1187, 34) + set_b(p, 1188, 42) + set_b(p, 1189, 34) + set_b(p, 1190, 115) + set_b(p, 1191, 50) + set_b(p, 1192, 61) + set_b(p, 1193, 72) + set_b(p, 1194, 73) + set_b(p, 1195, 84) + set_b(p, 1196, 58) + set_b(p, 1197, 34) + set_b(p, 1198, 42) + set_b(p, 1199, 34) + set_b(p, 1200, 115) + set_b(p, 1201, 51) + set_b(p, 1202, 61) + set_b(p, 1203, 72) + set_b(p, 1204, 73) + set_b(p, 1205, 84) + set_b(p, 1206, 58) + set_b(p, 1207, 34) + set_b(p, 1208, 42) + set_b(p, 1209, 34) + set_b(p, 1210, 115) + set_b(p, 1211, 52) + set_b(p, 1212, 61) + set_b(p, 1213, 72) + set_b(p, 1214, 73) + set_b(p, 1215, 84);
fn init_c_38(p:int) -> int = set_b(p, 1216, 58) + set_b(p, 1217, 34) + set_b(p, 1218, 42) + set_b(p, 1219, 34) + set_b(p, 1220, 115) + set_b(p, 1221, 53) + set_b(p, 1222, 61) + set_b(p, 1223, 72) + set_b(p, 1224, 73) + set_b(p, 1225, 84) + set_b(p, 1226, 58) + set_b(p, 1227, 34) + set_b(p, 1228, 42) + set_b(p, 1229, 41) + set_b(p, 1230, 32) + set_b(p, 1231, 59) + set_b(p, 1232, 59) + set_b(p, 1233, 32) + set_b(p, 1234, 42) + set_b(p, 1235, 41) + set_b(p, 1236, 32) + set_b(p, 1237, 101) + set_b(p, 1238, 120) + set_b(p, 1239, 105) + set_b(p, 1240, 116) + set_b(p, 1241, 32) + set_b(p, 1242, 50) + set_b(p, 1243, 59) + set_b(p, 1244, 59) + set_b(p, 1245, 32) + set_b(p, 1246, 101) + set_b(p, 1247, 115);
fn init_c_39(p:int) -> int = set_b(p, 1248, 97) + set_b(p, 1249, 99) + set_b(p, 1250, 59) + set_b(p, 1251, 32) + set_b(p, 1252, 80) + set_b(p, 1253, 86) + set_b(p, 1254, 61) + set_b(p, 1255, 34) + set_b(p, 1256, 36) + set_b(p, 1257, 40) + set_b(p, 1258, 123) + set_b(p, 1259, 32) + set_b(p, 1260, 36) + set_b(p, 1261, 80) + set_b(p, 1262, 65) + set_b(p, 1263, 67) + set_b(p, 1264, 75) + set_b(p, 1265, 32) + set_b(p, 1266, 117) + set_b(p, 1267, 54) + set_b(p, 1268, 52) + set_b(p, 1269, 32) + set_b(p, 1270, 49) + set_b(p, 1271, 48) + set_b(p, 1272, 48) + set_b(p, 1273, 59) + set_b(p, 1274, 32) + set_b(p, 1275, 36) + set_b(p, 1276, 80) + set_b(p, 1277, 65) + set_b(p, 1278, 67) + set_b(p, 1279, 75);
