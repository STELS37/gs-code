// MYVPN-FLEET-WRAPPERS-B3-ZERO-LIBC-CUTOVER (salts=135821..135840)
// Pure-GS zero-libc atomic rollback rotator for de2:myvpn-publish-release-retention.py.
// Rotates release-retention.json.rollback-{2->3, 1->2} and copies release-retention.json
// to release-retention.json.rollback-1 via O_NOFOLLOW + 0644 temp + fsync + rename.
// Usage: myvpn_retention_rollback_rotate.elf [--dir <path> | --selftest]
// Exit: 0=OK, 1=selftest/write fail, 2=io/arg/symlink error.

fn fw_retention_rotate_salt() -> int = 135822;

effect(openat) fn rr_openat(d:int, p:int, f:int, m:int) -> int = sys_openat(d, p, f, m);
effect(fstat)  fn rr_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(read)   fn rr_read(fd:int, b:int, n:int) -> int = sys_read(fd, b, n);
effect(write)  fn rr_write(fd:int, b:int, n:int) -> int = sys_write(fd, b, n);
effect(close)  fn rr_close(fd:int) -> int = sys_close(fd);
effect(fsync)  fn rr_fsync(fd:int) -> int = sys_fsync(fd);
effect(rename) fn rr_rename(a:int, b:int) -> int = sys_rename(a, b);
effect(mmap)   fn rr_mmap(n:int) -> int = sys_mmap_rw(n);

effect(mmap) fn rr_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
effect(mmap) fn rr_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
effect(mmap) fn rr_r64(p:int, o:int) -> int = buf_u64(p, o);
effect(mmap) fn rr_u32(p:int, o:int) -> int =
  rr_ub(p, o) | (rr_ub(p, o + 1) << 8) | (rr_ub(p, o + 2) << 16) | (rr_ub(p, o + 3) << 24);
effect(mmap) fn rr_w64(p:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(p, o + 0, v & 255) in let _1 = buf_set_byte(p, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, o + 2, (v >> 16) & 255) in let _3 = buf_set_byte(p, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, o + 4, (v >> 32) & 255) in let _5 = buf_set_byte(p, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, o + 6, (v >> 48) & 255) in let _7 = buf_set_byte(p, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap) fn s_def_dir(p:int) -> int = (rr_sb(p,0,47) + rr_sb(p,1,118) + rr_sb(p,2,97) + rr_sb(p,3,114) + rr_sb(p,4,47) + rr_sb(p,5,119) + rr_sb(p,6,119) + rr_sb(p,7,119) + rr_sb(p,8,47) + rr_sb(p,9,104) + rr_sb(p,10,116) + rr_sb(p,11,109) + rr_sb(p,12,108) + rr_sb(p,13,47) + rr_sb(p,14,118) + rr_sb(p,15,112) + rr_sb(p,16,110) + rr_sb(p,17,0)) & 0;
fn s_def_dir_len() -> int = 17;
effect(mmap) fn s_flag_dir(p:int) -> int = (rr_sb(p,0,45) + rr_sb(p,1,45) + rr_sb(p,2,100) + rr_sb(p,3,105) + rr_sb(p,4,114) + rr_sb(p,5,0)) & 0;
fn s_flag_dir_len() -> int = 5;
effect(mmap) fn s_flag_st(p:int) -> int = (rr_sb(p,0,45) + rr_sb(p,1,45) + rr_sb(p,2,115) + rr_sb(p,3,101) + rr_sb(p,4,108) + rr_sb(p,5,102) + rr_sb(p,6,116) + rr_sb(p,7,101) + rr_sb(p,8,115) + rr_sb(p,9,116) + rr_sb(p,10,0)) & 0;
fn s_flag_st_len() -> int = 10;
effect(mmap) fn s_cat(p:int) -> int = (rr_sb(p,0,47) + rr_sb(p,1,114) + rr_sb(p,2,101) + rr_sb(p,3,108) + rr_sb(p,4,101) + rr_sb(p,5,97) + rr_sb(p,6,115) + rr_sb(p,7,101) + rr_sb(p,8,45) + rr_sb(p,9,114) + rr_sb(p,10,101) + rr_sb(p,11,116) + rr_sb(p,12,101) + rr_sb(p,13,110) + rr_sb(p,14,116) + rr_sb(p,15,105) + rr_sb(p,16,111) + rr_sb(p,17,110) + rr_sb(p,18,46) + rr_sb(p,19,106) + rr_sb(p,20,115) + rr_sb(p,21,111) + rr_sb(p,22,110) + rr_sb(p,23,0)) & 0;
fn s_cat_len() -> int = 23;
effect(mmap) fn s_rb1(p:int) -> int = (rr_sb(p,0,47) + rr_sb(p,1,114) + rr_sb(p,2,101) + rr_sb(p,3,108) + rr_sb(p,4,101) + rr_sb(p,5,97) + rr_sb(p,6,115) + rr_sb(p,7,101) + rr_sb(p,8,45) + rr_sb(p,9,114) + rr_sb(p,10,101) + rr_sb(p,11,116) + rr_sb(p,12,101) + rr_sb(p,13,110) + rr_sb(p,14,116) + rr_sb(p,15,105) + rr_sb(p,16,111) + rr_sb(p,17,110) + rr_sb(p,18,46) + rr_sb(p,19,106) + rr_sb(p,20,115) + rr_sb(p,21,111) + rr_sb(p,22,110) + rr_sb(p,23,46) + rr_sb(p,24,114) + rr_sb(p,25,111) + rr_sb(p,26,108) + rr_sb(p,27,108) + rr_sb(p,28,98) + rr_sb(p,29,97) + rr_sb(p,30,99) + rr_sb(p,31,107) + rr_sb(p,32,45) + rr_sb(p,33,49) + rr_sb(p,34,0)) & 0;
fn s_rb1_len() -> int = 34;
effect(mmap) fn s_rb2(p:int) -> int = (rr_sb(p,0,47) + rr_sb(p,1,114) + rr_sb(p,2,101) + rr_sb(p,3,108) + rr_sb(p,4,101) + rr_sb(p,5,97) + rr_sb(p,6,115) + rr_sb(p,7,101) + rr_sb(p,8,45) + rr_sb(p,9,114) + rr_sb(p,10,101) + rr_sb(p,11,116) + rr_sb(p,12,101) + rr_sb(p,13,110) + rr_sb(p,14,116) + rr_sb(p,15,105) + rr_sb(p,16,111) + rr_sb(p,17,110) + rr_sb(p,18,46) + rr_sb(p,19,106) + rr_sb(p,20,115) + rr_sb(p,21,111) + rr_sb(p,22,110) + rr_sb(p,23,46) + rr_sb(p,24,114) + rr_sb(p,25,111) + rr_sb(p,26,108) + rr_sb(p,27,108) + rr_sb(p,28,98) + rr_sb(p,29,97) + rr_sb(p,30,99) + rr_sb(p,31,107) + rr_sb(p,32,45) + rr_sb(p,33,50) + rr_sb(p,34,0)) & 0;
fn s_rb2_len() -> int = 34;
effect(mmap) fn s_rb3(p:int) -> int = (rr_sb(p,0,47) + rr_sb(p,1,114) + rr_sb(p,2,101) + rr_sb(p,3,108) + rr_sb(p,4,101) + rr_sb(p,5,97) + rr_sb(p,6,115) + rr_sb(p,7,101) + rr_sb(p,8,45) + rr_sb(p,9,114) + rr_sb(p,10,101) + rr_sb(p,11,116) + rr_sb(p,12,101) + rr_sb(p,13,110) + rr_sb(p,14,116) + rr_sb(p,15,105) + rr_sb(p,16,111) + rr_sb(p,17,110) + rr_sb(p,18,46) + rr_sb(p,19,106) + rr_sb(p,20,115) + rr_sb(p,21,111) + rr_sb(p,22,110) + rr_sb(p,23,46) + rr_sb(p,24,114) + rr_sb(p,25,111) + rr_sb(p,26,108) + rr_sb(p,27,108) + rr_sb(p,28,98) + rr_sb(p,29,97) + rr_sb(p,30,99) + rr_sb(p,31,107) + rr_sb(p,32,45) + rr_sb(p,33,51) + rr_sb(p,34,0)) & 0;
fn s_rb3_len() -> int = 34;
effect(mmap) fn s_tmp(p:int) -> int = (rr_sb(p,0,47) + rr_sb(p,1,114) + rr_sb(p,2,101) + rr_sb(p,3,108) + rr_sb(p,4,101) + rr_sb(p,5,97) + rr_sb(p,6,115) + rr_sb(p,7,101) + rr_sb(p,8,45) + rr_sb(p,9,114) + rr_sb(p,10,101) + rr_sb(p,11,116) + rr_sb(p,12,101) + rr_sb(p,13,110) + rr_sb(p,14,116) + rr_sb(p,15,105) + rr_sb(p,16,111) + rr_sb(p,17,110) + rr_sb(p,18,46) + rr_sb(p,19,106) + rr_sb(p,20,115) + rr_sb(p,21,111) + rr_sb(p,22,110) + rr_sb(p,23,46) + rr_sb(p,24,114) + rr_sb(p,25,111) + rr_sb(p,26,108) + rr_sb(p,27,108) + rr_sb(p,28,98) + rr_sb(p,29,97) + rr_sb(p,30,99) + rr_sb(p,31,107) + rr_sb(p,32,45) + rr_sb(p,33,49) + rr_sb(p,34,46) + rr_sb(p,35,103) + rr_sb(p,36,115) + rr_sb(p,37,46) + rr_sb(p,38,116) + rr_sb(p,39,109) + rr_sb(p,40,112) + rr_sb(p,41,0)) & 0;
fn s_tmp_len() -> int = 41;
effect(mmap) fn s_missing(p:int) -> int = (rr_sb(p,0,47) + rr_sb(p,1,110) + rr_sb(p,2,111) + rr_sb(p,3,110) + rr_sb(p,4,101) + rr_sb(p,5,120) + rr_sb(p,6,105) + rr_sb(p,7,115) + rr_sb(p,8,116) + rr_sb(p,9,101) + rr_sb(p,10,110) + rr_sb(p,11,116) + rr_sb(p,12,47) + rr_sb(p,13,114) + rr_sb(p,14,101) + rr_sb(p,15,116) + rr_sb(p,16,101) + rr_sb(p,17,110) + rr_sb(p,18,116) + rr_sb(p,19,105) + rr_sb(p,20,111) + rr_sb(p,21,110) + rr_sb(p,22,95) + rr_sb(p,23,114) + rr_sb(p,24,111) + rr_sb(p,25,116) + rr_sb(p,26,97) + rr_sb(p,27,116) + rr_sb(p,28,101) + rr_sb(p,29,95) + rr_sb(p,30,109) + rr_sb(p,31,105) + rr_sb(p,32,115) + rr_sb(p,33,115) + rr_sb(p,34,105) + rr_sb(p,35,110) + rr_sb(p,36,103) + rr_sb(p,37,0)) & 0;
fn s_missing_len() -> int = 37;
effect(mmap) fn s_msg_ok(p:int) -> int = (rr_sb(p,0,82) + rr_sb(p,1,69) + rr_sb(p,2,84) + rr_sb(p,3,69) + rr_sb(p,4,78) + rr_sb(p,5,84) + rr_sb(p,6,73) + rr_sb(p,7,79) + rr_sb(p,8,78) + rr_sb(p,9,95) + rr_sb(p,10,82) + rr_sb(p,11,79) + rr_sb(p,12,84) + rr_sb(p,13,65) + rr_sb(p,14,84) + rr_sb(p,15,69) + rr_sb(p,16,61) + rr_sb(p,17,79) + rr_sb(p,18,75) + rr_sb(p,19,10)) & 0;
fn s_msg_ok_len() -> int = 20;
effect(mmap) fn s_msg_err(p:int) -> int = (rr_sb(p,0,82) + rr_sb(p,1,69) + rr_sb(p,2,84) + rr_sb(p,3,69) + rr_sb(p,4,78) + rr_sb(p,5,84) + rr_sb(p,6,73) + rr_sb(p,7,79) + rr_sb(p,8,78) + rr_sb(p,9,95) + rr_sb(p,10,82) + rr_sb(p,11,79) + rr_sb(p,12,84) + rr_sb(p,13,65) + rr_sb(p,14,84) + rr_sb(p,15,69) + rr_sb(p,16,61) + rr_sb(p,17,69) + rr_sb(p,18,82) + rr_sb(p,19,82) + rr_sb(p,20,10)) & 0;
fn s_msg_err_len() -> int = 21;
effect(mmap) fn s_msg_pass(p:int) -> int = (rr_sb(p,0,77) + rr_sb(p,1,89) + rr_sb(p,2,86) + rr_sb(p,3,80) + rr_sb(p,4,78) + rr_sb(p,5,95) + rr_sb(p,6,82) + rr_sb(p,7,69) + rr_sb(p,8,84) + rr_sb(p,9,69) + rr_sb(p,10,78) + rr_sb(p,11,84) + rr_sb(p,12,73) + rr_sb(p,13,79) + rr_sb(p,14,78) + rr_sb(p,15,95) + rr_sb(p,16,82) + rr_sb(p,17,79) + rr_sb(p,18,84) + rr_sb(p,19,65) + rr_sb(p,20,84) + rr_sb(p,21,69) + rr_sb(p,22,95) + rr_sb(p,23,83) + rr_sb(p,24,69) + rr_sb(p,25,76) + rr_sb(p,26,70) + rr_sb(p,27,84) + rr_sb(p,28,69) + rr_sb(p,29,83) + rr_sb(p,30,84) + rr_sb(p,31,61) + rr_sb(p,32,80) + rr_sb(p,33,65) + rr_sb(p,34,83) + rr_sb(p,35,83) + rr_sb(p,36,32) + rr_sb(p,37,53) + rr_sb(p,38,47) + rr_sb(p,39,53) + rr_sb(p,40,10)) & 0;
fn s_msg_pass_len() -> int = 41;
effect(mmap) fn s_msg_fail(p:int) -> int = (rr_sb(p,0,77) + rr_sb(p,1,89) + rr_sb(p,2,86) + rr_sb(p,3,80) + rr_sb(p,4,78) + rr_sb(p,5,95) + rr_sb(p,6,82) + rr_sb(p,7,69) + rr_sb(p,8,84) + rr_sb(p,9,69) + rr_sb(p,10,78) + rr_sb(p,11,84) + rr_sb(p,12,73) + rr_sb(p,13,79) + rr_sb(p,14,78) + rr_sb(p,15,95) + rr_sb(p,16,82) + rr_sb(p,17,79) + rr_sb(p,18,84) + rr_sb(p,19,65) + rr_sb(p,20,84) + rr_sb(p,21,69) + rr_sb(p,22,95) + rr_sb(p,23,83) + rr_sb(p,24,69) + rr_sb(p,25,76) + rr_sb(p,26,70) + rr_sb(p,27,84) + rr_sb(p,28,69) + rr_sb(p,29,83) + rr_sb(p,30,84) + rr_sb(p,31,61) + rr_sb(p,32,70) + rr_sb(p,33,65) + rr_sb(p,34,73) + rr_sb(p,35,76) + rr_sb(p,36,10)) & 0;
fn s_msg_fail_len() -> int = 37;

effect(write,mmap) fn say_ok(fd:int) -> int = let b = rr_mmap(64) in let _ = s_msg_ok(b) in rr_write(fd, b, s_msg_ok_len());
effect(write,mmap) fn say_err(fd:int) -> int = let b = rr_mmap(64) in let _ = s_msg_err(b) in rr_write(fd, b, s_msg_err_len());
effect(write,mmap) fn say_pass(fd:int) -> int = let b = rr_mmap(64) in let _ = s_msg_pass(b) in rr_write(fd, b, s_msg_pass_len());
effect(write,mmap) fn say_fail(fd:int) -> int = let b = rr_mmap(64) in let _ = s_msg_fail(b) in rr_write(fd, b, s_msg_fail_len());

effect(mmap) fn rr_eq_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 16) != 0 ? ctx :
  (rr_ub(rr_r64(ctx, 0), i) != rr_ub(rr_r64(ctx, 8), i) ?
     (let _ = rr_w64(ctx, 16, 1) in ctx) : ctx);

effect(mmap) fn rr_streq(a:int, b:int, n:int) -> int =
  let c = rr_mmap(32) in
  let _ = (rr_w64(c, 0, a) + rr_w64(c, 8, b) + rr_w64(c, 16, 0)) & 0 in
  let c1 = iterate(rr_eq_step, n, c) in
  (rr_r64(c1, 16) == 0 && rr_ub(a, n) == 0) ? 1 : 0;

effect(mmap) fn rr_len_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 8) >= 0 ? ctx :
  (rr_ub(rr_r64(ctx, 0), i) == 0 ? (let _ = rr_w64(ctx, 8, i) in ctx) : ctx);

effect(mmap) fn rr_strlen(s:int, maxn:int) -> int =
  let c = rr_mmap(16) in
  let _ = (rr_w64(c, 0, s) + rr_w64(c, 8, 0 - 1)) & 0 in
  let c1 = iterate(rr_len_step, maxn, c) in
  rr_r64(c1, 8);

effect(mmap) fn rr_cp_step(ctx:int, i:int) -> int =
  let _ = rr_sb(rr_r64(ctx, 0), rr_r64(ctx, 16) + i, rr_ub(rr_r64(ctx, 8), i)) in ctx;

effect(mmap) fn rr_copy(dst:int, off:int, src:int, n:int) -> int =
  let c = rr_mmap(24) in
  let _ = (rr_w64(c, 0, dst) + rr_w64(c, 8, src) + rr_w64(c, 16, off)) & 0 in
  let _1 = iterate(rr_cp_step, n, c) in 0;

effect(mmap) fn rr_join(dir:int, dlen:int, suf:int, slen:int) -> int =
  let out = rr_mmap(512) in
  let _1 = rr_copy(out, 0, dir, dlen) in
  let _2 = rr_copy(out, dlen, suf, slen) in
  let _3 = rr_sb(out, dlen + slen, 0) in
  out;

effect(openat, fstat, read, close, mmap) fn rr_read_reg(path:int, buf:int, maxn:int) -> int =
  let fd = rr_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let st = rr_mmap(256) in
   let r = rr_fstat(fd, st) in
   r != 0 ? (let _ = rr_close(fd) in 0 - 1) :
   (let mode = rr_u32(st, 24) in
    let sz = rr_r64(st, 48) in
    (((mode & 61440) != 32768) || sz <= 0 || sz > maxn) ? (let _ = rr_close(fd) in 0 - 1) :
    (let n = rr_read(fd, buf, sz) in let _ = rr_close(fd) in n == sz ? n : (0 - 1))));

effect(openat, write, fsync, close, mmap) fn rr_write_atomic(tmp:int, buf:int, n:int) -> int =
  let fd = rr_openat(0 - 100, tmp, 131649, 420) in
  fd < 0 ? (0 - 1) :
  (let w = rr_write(fd, buf, n) in
   let fs = w == n ? rr_fsync(fd) : (0 - 1) in
   let _c = rr_close(fd) in
   (w == n && fs == 0) ? 0 : (0 - 1));

effect(openat, fstat, read, write, fsync, rename, close, mmap) fn rr_rotate_dir(dir:int) -> int =
  let dlen = rr_strlen(dir, 400) in
  (dlen <= 0 || dlen > 380) ? 2 :
  (let sc = rr_mmap(64) in let _1 = s_cat(sc) in
   let s1 = rr_mmap(64) in let _2 = s_rb1(s1) in
   let s2 = rr_mmap(64) in let _3 = s_rb2(s2) in
   let s3 = rr_mmap(64) in let _4 = s_rb3(s3) in
   let st = rr_mmap(64) in let _5 = s_tmp(st) in
   let pcat = rr_join(dir, dlen, sc, s_cat_len()) in
   let prb1 = rr_join(dir, dlen, s1, s_rb1_len()) in
   let prb2 = rr_join(dir, dlen, s2, s_rb2_len()) in
   let prb3 = rr_join(dir, dlen, s3, s_rb3_len()) in
   let ptmp = rr_join(dir, dlen, st, s_tmp_len()) in
   let buf = rr_mmap(1048576) in
   let sz = rr_read_reg(pcat, buf, 1048576) in
   sz <= 0 ? (let _ = say_err(2) in 2) :
   (let _r1 = rr_rename(prb2, prb3) in
    let _r2 = rr_rename(prb1, prb2) in
    let wr = rr_write_atomic(ptmp, buf, sz) in
    wr != 0 ? (let _ = say_err(2) in 1) :
    (let rn = rr_rename(ptmp, prb1) in
     rn != 0 ? (let _ = say_err(2) in 2) : (let _ = say_ok(1) in 0))));

effect(openat, fstat, read, write, close, mmap) fn rr_selftest() -> int =
  let d = rr_mmap(64) in let _ = s_def_dir(d) in
  let c = rr_mmap(64) in let _1 = s_cat(c) in
  let j = rr_join(d, s_def_dir_len(), c, s_cat_len()) in
  let t1 = rr_strlen(d, 64) == 17 ? 1 : 0 in
  let t2 = rr_strlen(j, 128) == 40 ? 1 : 0 in
  let t3 = rr_ub(j, 17) == 47 && rr_ub(j, 39) == 110 ? 1 : 0 in
  let mp = rr_mmap(64) in let _2 = s_missing(mp) in
  let b = rr_mmap(64) in
  let t4 = rr_read_reg(mp, b, 64) < 0 ? 1 : 0 in
  let f = rr_mmap(32) in let _3 = s_flag_st(f) in
  let t5 = rr_streq(f, f, s_flag_st_len()) == 1 ? 1 : 0 in
  (t1 + t2 + t3 + t4 + t5) == 5 ? (let _ = say_pass(1) in 0) : (let _ = say_fail(2) in 1);

effect(openat, fstat, read, write, fsync, rename, close, mmap) fn main() -> int =
  let ac = cli_argc() in
  ac == 1 ?
    (let d = rr_mmap(64) in let _ = s_def_dir(d) in rr_rotate_dir(d)) :
  (ac == 2 ?
     (let sp = rr_mmap(32) in let _ = s_flag_st(sp) in
      rr_streq(cli_argv_ptr(1), sp, s_flag_st_len()) == 1 ? rr_selftest() :
      (let _ = say_err(2) in 2)) :
   (ac == 3 ?
      (let dp = rr_mmap(32) in let _ = s_flag_dir(dp) in
       rr_streq(cli_argv_ptr(1), dp, s_flag_dir_len()) == 1 ? rr_rotate_dir(cli_argv_ptr(2)) :
       (let _ = say_err(2) in 2)) :
    (let _ = say_err(2) in 2)));
