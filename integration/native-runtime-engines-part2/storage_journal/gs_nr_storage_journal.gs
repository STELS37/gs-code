// Pure-GS zero-libc gs_nr_storage_journal.gs (replaces gs_nr_storage_journal.c)
// Zero recursion, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0.

effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 655360, 0);
effect(openat) fn fx_open_stage(p:int) -> int = sys_openat(0 - 100, p, 193, 384);
effect(write)  fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(write)  fn fx_fsync(fd:int) -> int = sys_fsync(fd);
effect(write)  fn fx_link(oldp:int, newp:int) -> int = sys_link(oldp, newp);
effect(write)  fn fx_unlink(p:int) -> int = sys_unlink(p);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

fn ld8(b:int, off:int) -> int = buf_byte(b, off);
fn st8(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);
fn ld64(b:int, slot:int) -> int =
  let off = 6784 + slot * 8 in
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);
fn st64(b:int, slot:int, v:int) -> int =
  let off = 6784 + slot * 8 in
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn init_p0(b:int) -> int = st8(b, 0, 85) + st8(b, 1, 83) + st8(b, 2, 65) + st8(b, 3, 71) + st8(b, 4, 69) + st8(b, 5, 58) + st8(b, 6, 32) + st8(b, 7, 45) + st8(b, 8, 45) + st8(b, 9, 115) + st8(b, 10, 101) + st8(b, 11, 108) + st8(b, 12, 102) + st8(b, 13, 116) + st8(b, 14, 101) + st8(b, 15, 115) + st8(b, 16, 116) + st8(b, 17, 32) + st8(b, 18, 124) + st8(b, 19, 32) + st8(b, 20, 102) + st8(b, 21, 105) + st8(b, 22, 108) + st8(b, 23, 101) + st8(b, 24, 45) + st8(b, 25, 110) + st8(b, 26, 97) + st8(b, 27, 109) + st8(b, 28, 101) + st8(b, 29, 32) + st8(b, 30, 82) + st8(b, 31, 69);
fn init_p1(b:int) -> int = st8(b, 32, 86) + st8(b, 33, 32) + st8(b, 34, 124) + st8(b, 35, 32) + st8(b, 36, 118) + st8(b, 37, 97) + st8(b, 38, 108) + st8(b, 39, 105) + st8(b, 40, 100) + st8(b, 41, 45) + st8(b, 42, 104) + st8(b, 43, 97) + st8(b, 44, 115) + st8(b, 45, 104) + st8(b, 46, 32) + st8(b, 47, 72) + st8(b, 48, 69) + st8(b, 49, 88) + st8(b, 50, 54) + st8(b, 51, 52) + st8(b, 52, 32) + st8(b, 53, 124) + st8(b, 54, 32) + st8(b, 55, 112) + st8(b, 56, 117) + st8(b, 57, 98) + st8(b, 58, 108) + st8(b, 59, 105) + st8(b, 60, 115) + st8(b, 61, 104) + st8(b, 62, 45) + st8(b, 63, 99);
fn init_p2(b:int) -> int = st8(b, 64, 97) + st8(b, 65, 115) + st8(b, 66, 32) + st8(b, 67, 68) + st8(b, 68, 73) + st8(b, 69, 82) + st8(b, 70, 32) + st8(b, 71, 84) + st8(b, 72, 65) + st8(b, 73, 82) + st8(b, 74, 71) + st8(b, 75, 69) + st8(b, 76, 84) + st8(b, 77, 32) + st8(b, 78, 84) + st8(b, 79, 69) + st8(b, 80, 77) + st8(b, 81, 80) + st8(b, 82, 32) + st8(b, 83, 80) + st8(b, 84, 65) + st8(b, 85, 89) + st8(b, 86, 76) + st8(b, 87, 79) + st8(b, 88, 65) + st8(b, 89, 68) + st8(b, 90, 10) + st8(b, 91, 78) + st8(b, 92, 82) + st8(b, 93, 95) + st8(b, 94, 83) + st8(b, 95, 84);
fn init_p3(b:int) -> int = st8(b, 96, 79) + st8(b, 97, 82) + st8(b, 98, 65) + st8(b, 99, 71) + st8(b, 100, 69) + st8(b, 101, 95) + st8(b, 102, 74) + st8(b, 103, 79) + st8(b, 104, 85) + st8(b, 105, 82) + st8(b, 106, 78) + st8(b, 107, 65) + st8(b, 108, 76) + st8(b, 109, 95) + st8(b, 110, 83) + st8(b, 111, 69) + st8(b, 112, 76) + st8(b, 113, 70) + st8(b, 114, 84) + st8(b, 115, 69) + st8(b, 116, 83) + st8(b, 117, 84) + st8(b, 118, 95) + st8(b, 119, 79) + st8(b, 120, 75) + st8(b, 121, 10) + st8(b, 122, 69) + st8(b, 123, 82) + st8(b, 124, 82) + st8(b, 125, 95) + st8(b, 126, 82) + st8(b, 127, 69);
fn init_p4(b:int) -> int = st8(b, 128, 86) + st8(b, 129, 10) + st8(b, 130, 69) + st8(b, 131, 82) + st8(b, 132, 82) + st8(b, 133, 95) + st8(b, 134, 72) + st8(b, 135, 65) + st8(b, 136, 83) + st8(b, 137, 72) + st8(b, 138, 95) + st8(b, 139, 65) + st8(b, 140, 82) + st8(b, 141, 71) + st8(b, 142, 83) + st8(b, 143, 10) + st8(b, 144, 69) + st8(b, 145, 82) + st8(b, 146, 82) + st8(b, 147, 95) + st8(b, 148, 67) + st8(b, 149, 65) + st8(b, 150, 83) + st8(b, 151, 95) + st8(b, 152, 65) + st8(b, 153, 82) + st8(b, 154, 71) + st8(b, 155, 83) + st8(b, 156, 10) + st8(b, 157, 69) + st8(b, 158, 82) + st8(b, 159, 82);
fn init_p5(b:int) -> int = st8(b, 160, 95) + st8(b, 161, 83) + st8(b, 162, 84) + st8(b, 163, 65) + st8(b, 164, 71) + st8(b, 165, 69) + st8(b, 166, 95) + st8(b, 167, 79) + st8(b, 168, 80) + st8(b, 169, 69) + st8(b, 170, 78) + st8(b, 171, 10) + st8(b, 172, 69) + st8(b, 173, 82) + st8(b, 174, 82) + st8(b, 175, 95) + st8(b, 176, 83) + st8(b, 177, 84) + st8(b, 178, 65) + st8(b, 179, 71) + st8(b, 180, 69) + st8(b, 181, 95) + st8(b, 182, 87) + st8(b, 183, 82) + st8(b, 184, 73) + st8(b, 185, 84) + st8(b, 186, 69) + st8(b, 187, 10) + st8(b, 188, 69) + st8(b, 189, 82) + st8(b, 190, 82) + st8(b, 191, 95);
fn init_p6(b:int) -> int = st8(b, 192, 83) + st8(b, 193, 84) + st8(b, 194, 65) + st8(b, 195, 71) + st8(b, 196, 69) + st8(b, 197, 95) + st8(b, 198, 70) + st8(b, 199, 83) + st8(b, 200, 89) + st8(b, 201, 78) + st8(b, 202, 67) + st8(b, 203, 10) + st8(b, 204, 69) + st8(b, 205, 82) + st8(b, 206, 82) + st8(b, 207, 95) + st8(b, 208, 67) + st8(b, 209, 65) + st8(b, 210, 83) + st8(b, 211, 95) + st8(b, 212, 76) + st8(b, 213, 73) + st8(b, 214, 78) + st8(b, 215, 75) + st8(b, 216, 10) + st8(b, 217, 69) + st8(b, 218, 82) + st8(b, 219, 82) + st8(b, 220, 95) + st8(b, 221, 67) + st8(b, 222, 77) + st8(b, 223, 68);
fn init_p7(b:int) -> int = st8(b, 224, 10) + st8(b, 225, 116) + st8(b, 226, 114) + st8(b, 227, 117) + st8(b, 228, 101) + st8(b, 229, 10) + st8(b, 230, 102) + st8(b, 231, 97) + st8(b, 232, 108) + st8(b, 233, 115) + st8(b, 234, 101) + st8(b, 235, 10) + st8(b, 236, 99) + st8(b, 237, 111) + st8(b, 238, 110) + st8(b, 239, 102) + st8(b, 240, 108) + st8(b, 241, 105) + st8(b, 242, 99) + st8(b, 243, 116) + st8(b, 244, 61) + st8(b, 245, 69) + st8(b, 246, 69) + st8(b, 247, 88) + st8(b, 248, 73) + st8(b, 249, 83) + st8(b, 250, 84) + st8(b, 251, 10) + st8(b, 252, 112) + st8(b, 253, 117) + st8(b, 254, 98) + st8(b, 255, 108);
fn init_p8(b:int) -> int = st8(b, 256, 105) + st8(b, 257, 115) + st8(b, 258, 104) + st8(b, 259, 101) + st8(b, 260, 100) + st8(b, 261, 61) + st8(b, 262, 49) + st8(b, 263, 10) + st8(b, 264, 46) + st8(b, 265, 106) + st8(b, 266, 115) + st8(b, 267, 111) + st8(b, 268, 110) + st8(b, 269, 10) + st8(b, 270, 45) + st8(b, 271, 45) + st8(b, 272, 115) + st8(b, 273, 101) + st8(b, 274, 108) + st8(b, 275, 102) + st8(b, 276, 116) + st8(b, 277, 101) + st8(b, 278, 115) + st8(b, 279, 116) + st8(b, 281, 102) + st8(b, 282, 105) + st8(b, 283, 108) + st8(b, 284, 101) + st8(b, 285, 45) + st8(b, 286, 110) + st8(b, 287, 97);
fn init_p9(b:int) -> int = st8(b, 288, 109) + st8(b, 289, 101) + st8(b, 291, 118) + st8(b, 292, 97) + st8(b, 293, 108) + st8(b, 294, 105) + st8(b, 295, 100) + st8(b, 296, 45) + st8(b, 297, 104) + st8(b, 298, 97) + st8(b, 299, 115) + st8(b, 300, 104) + st8(b, 302, 112) + st8(b, 303, 117) + st8(b, 304, 98) + st8(b, 305, 108) + st8(b, 306, 105) + st8(b, 307, 115) + st8(b, 308, 104) + st8(b, 309, 45) + st8(b, 310, 99) + st8(b, 311, 97) + st8(b, 312, 115);
fn init_pool(b:int) -> int = init_p0(b) + init_p1(b) + init_p2(b) + init_p3(b) + init_p4(b) + init_p5(b) + init_p6(b) + init_p7(b) + init_p8(b) + init_p9(b);

effect(write) fn put_usage(b:int, fd:int) -> int = fx_write(fd, b + 0, 91);
effect(write) fn put_selftest(b:int, fd:int) -> int = fx_write(fd, b + 91, 31);
effect(write) fn put_err_rev(b:int, fd:int) -> int = fx_write(fd, b + 122, 8);
effect(write) fn put_err_hash_args(b:int, fd:int) -> int = fx_write(fd, b + 130, 14);
effect(write) fn put_err_cas_args(b:int, fd:int) -> int = fx_write(fd, b + 144, 13);
effect(write) fn put_err_stage_open(b:int, fd:int) -> int = fx_write(fd, b + 157, 15);
effect(write) fn put_err_stage_write(b:int, fd:int) -> int = fx_write(fd, b + 172, 16);
effect(write) fn put_err_stage_fsync(b:int, fd:int) -> int = fx_write(fd, b + 188, 16);
effect(write) fn put_err_cas_link(b:int, fd:int) -> int = fx_write(fd, b + 204, 13);
effect(write) fn put_err_cmd(b:int, fd:int) -> int = fx_write(fd, b + 217, 8);
effect(write) fn put_true(b:int, fd:int) -> int = fx_write(fd, b + 225, 5);
effect(write) fn put_false(b:int, fd:int) -> int = fx_write(fd, b + 230, 6);
effect(write) fn put_conflict(b:int, fd:int) -> int = fx_write(fd, b + 236, 16);
effect(write) fn put_published(b:int, fd:int) -> int = fx_write(fd, b + 252, 12);
effect(write) fn put_json_nl(b:int, fd:int) -> int = fx_write(fd, b + 264, 6);

fn step_copy_arg(b:int, i:int) -> int =
  let z = ld64(b, 4) != 0 ? 0 : (
    let c = cli_argv_byte(ld64(b, 0), i) in
    (c <= 0 || i >= ld64(b, 2) - 1) ? (st8(b, ld64(b, 1) + i, 0) + st64(b, 4, 1)) :
    st8(b, ld64(b, 1) + i, c)
  ) in z != 999999999 ? b : b;

fn copy_arg(b:int, idx:int, dst:int, maxl:int) -> int =
  let z = st64(b, 0, idx) + st64(b, 1, dst) + st64(b, 2, maxl) + st64(b, 4, 0) in
  z != 999999999 ? iterate(step_copy_arg, maxl, b) : 0;

fn step_slen(b:int, i:int) -> int =
  let z = ld64(b, 7) != 0 ? 0 : (
    ld8(b, ld64(b, 5) + i) == 0 ? (st64(b, 6, i) + st64(b, 7, 1)) : 0
  ) in z != 999999999 ? b : b;

fn slen(b:int, off:int, maxl:int) -> int =
  let z = st64(b, 5, off) + st64(b, 6, maxl - 1) + st64(b, 7, 0) in
  let z1 = z != 999999999 ? iterate(step_slen, maxl, b) : 0 in
  z1 != 999999999 ? ld64(b, 6) : 0;

fn step_streq(b:int, i:int) -> int =
  let z = ld64(b, 11) != 0 ? 0 : (
    let ca = ld8(b, ld64(b, 8) + i), cb = ld8(b, ld64(b, 9) + i) in
    ca != cb ? st64(b, 11, 2) :
    ca == 0 ? st64(b, 11, 1) : 0
  ) in z != 999999999 ? b : b;

fn streq(b:int, oa:int, ob:int, maxl:int) -> int =
  let z = st64(b, 8, oa) + st64(b, 9, ob) + st64(b, 11, 0) in
  let z1 = z != 999999999 ? iterate(step_streq, maxl, b) : 0 in
  z1 != 999999999 && ld64(b, 11) == 1 ? 1 : 0;

fn step_parse_u64(b:int, i:int) -> int =
  let z = ld64(b, 16) != 0 ? 0 : (
    let c = ld8(b, ld64(b, 12) + i) in
    c == 0 ? st64(b, 16, 1) :
    (c < 48 || c > 57) ? (st64(b, 15, 0) + st64(b, 16, 1)) :
    let d = c - 48, v = ld64(b, 14) in
    v > (9007199254740991 - d) / 10 ? (st64(b, 15, 0) + st64(b, 16, 1)) :
    st64(b, 14, v * 10 + d)
  ) in z != 999999999 ? b : b;

fn parse_u64(b:int, off:int) -> int =
  ld8(b, off) == 0 ? 0 :
  let z = st64(b, 12, off) + st64(b, 14, 0) + st64(b, 15, 1) + st64(b, 16, 0) in
  let z1 = z != 999999999 ? iterate(step_parse_u64, 64, b) : 0 in
  z1 != 999999999 ? ld64(b, 15) : 0;

fn step_hex64(b:int, i:int) -> int =
  let z = ld64(b, 20) != 0 ? 0 : (
    let c = ld8(b, ld64(b, 17) + i) in
    c == 0 ? (st64(b, 18, i) + st64(b, 20, 1)) :
    ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 0 :
    (st64(b, 19, 0) + st64(b, 20, 1))
  ) in z != 999999999 ? b : b;

fn is_sha256_hex(b:int, off:int) -> int =
  let z = st64(b, 17, off) + st64(b, 18, 0) + st64(b, 19, 1) + st64(b, 20, 0) in
  let z1 = z != 999999999 ? iterate(step_hex64, 80, b) : 0 in
  (z1 != 999999999 && ld64(b, 19) == 1 && ld64(b, 18) == 64) ? 1 : 0;

fn step_fmt_rev(b:int, k:int) -> int =
  let v = ld64(b, 22) in
  let z = st8(b, 6656 + (15 - k), 48 + (v % 10)) + st64(b, 22, v / 10) in
  z != 999999999 ? b : b;

effect(write) fn put_rev_filename(b:int, rev:int) -> int =
  let z = st64(b, 22, rev) in
  let z1 = z != 999999999 ? iterate(step_fmt_rev, 16, b) : 0 in
  let w1 = z1 != 999999999 ? fx_write(1, b + 6656, 16) : 0 in
  w1 != 999999999 ? put_json_nl(b, 1) : 0;

effect(openat, write, close) fn do_publish_cas(b:int, ac:int) -> int =
  ac != 6 ? (put_err_cas_args(b, 2) != 999999999 ? 3 : 3) :
  let z = copy_arg(b, 2, 2560, 1024) + copy_arg(b, 3, 3584, 1024) + copy_arg(b, 4, 4608, 1024) + copy_arg(b, 5, 5632, 1024) in
  let fd = z != 999999999 ? fx_open_stage(b + 4608) : (0 - 1) in
  fd < 0 ? (put_err_stage_open(b, 2) != 999999999 ? 3 : 3) :
  let plen = slen(b, 5632, 1024) in
  let nw = fx_write(fd, b + 5632, plen) in
  nw != plen ? ((fx_close(fd) + fx_unlink(b + 4608) + put_err_stage_write(b, 2)) != 999999999 ? 3 : 3) :
  let fs = fx_fsync(fd) in
  fs < 0 ? ((fx_close(fd) + fx_unlink(b + 4608) + put_err_stage_fsync(b, 2)) != 999999999 ? 3 : 3) :
  let c1 = fx_close(fd) in
  let lk = c1 != 999999999 ? fx_link(b + 4608, b + 3584) : (0 - 1) in
  let u1 = lk != 999999999 ? fx_unlink(b + 4608) : 0 in
  u1 == 999999999 ? 3 :
  lk == (0 - 17) ? (put_conflict(b, 1) != 999999999 ? 0 : 0) :
  lk < 0 ? (put_err_cas_link(b, 2) != 999999999 ? 3 : 3) :
  let dfd = fx_open_ro_nf(b + 2560) in
  let d1 = dfd >= 0 ? (fx_fsync(dfd) + fx_close(dfd)) : 0 in
  (d1 != 999999999 ? put_published(b, 1) : 0) != 999999999 ? 0 : 0;

effect(openat, write, close) fn do_main(b:int) -> int =
  let z = init_pool(b) in
  let ac = cli_argc() in
  z == 999999999 ? 127 :
  ac < 2 ? (put_usage(b, 2) != 999999999 ? 2 : 2) :
  let c1 = copy_arg(b, 1, 2048, 512) in
  c1 == 999999999 ? 127 :
  streq(b, 2048, 270, 64) == 1 ? (put_selftest(b, 1) != 999999999 ? 0 : 0) :
  streq(b, 2048, 281, 64) == 1 ? (
    ac != 3 ? (put_err_rev(b, 2) != 999999999 ? 3 : 3) :
    let c2 = copy_arg(b, 2, 2560, 1024) in
    (c2 != 999999999 && parse_u64(b, 2560) == 1) ? (put_rev_filename(b, ld64(b, 14)) != 999999999 ? 0 : 0) :
    (put_err_rev(b, 2) != 999999999 ? 3 : 3)) :
  streq(b, 2048, 291, 64) == 1 ? (
    ac != 3 ? (put_err_hash_args(b, 2) != 999999999 ? 3 : 3) :
    let c2 = copy_arg(b, 2, 2560, 1024) in
    (c2 != 999999999 && is_sha256_hex(b, 2560) == 1 ? put_true(b, 1) : put_false(b, 1)) != 999999999 ? 0 : 0) :
  streq(b, 2048, 302, 64) == 1 ? do_publish_cas(b, ac) :
  put_err_cmd(b, 2) != 999999999 ? 3 : 3;

effect(mmap, openat, write, close, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(16384) in
  b <= 0 ? fx_exit(127) : fx_exit(do_main(b));
