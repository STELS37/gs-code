// MYVPN-FLEET-WRAPPERS-B3-ZERO-LIBC-CUTOVER (salts=135821..135840)
// Pure-GS zero-libc atomic rollback rotator for de2:myvpn-publish-release-retention.py.
// Rotates release-retention.json.rollback-{2->3, 1->2} and copies release-retention.json
// to release-retention.json.rollback-1 via O_NOFOLLOW + 0644 temp + fsync + rename.
// Usage: myvpn_retention_rollback_rotate.elf [--dir <path> | --selftest]
// Exit: 0=OK, 1=selftest/write fail, 2=io/arg/symlink error.

/// Helper function fw_retention_rotate_salt handling fw retention rotate salt.
fn fw_retention_rotate_salt() -> int = 135822;

/// Low-level syscall helper for openat.
effect(openat) fn rr_openat(d:int, p:int, f:int, m:int) -> int = sys_openat(d, p, f, m);
/// Low-level syscall helper for fstat.
effect(fstat)  fn rr_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Low-level syscall helper for read.
effect(read)   fn rr_read(fd:int, b:int, n:int) -> int = sys_read(fd, b, n);
/// Low-level syscall helper for write.
effect(write)  fn rr_write(fd:int, b:int, n:int) -> int = sys_write(fd, b, n);
/// Low-level syscall helper for close.
effect(close)  fn rr_close(fd:int) -> int = sys_close(fd);
/// Low-level syscall helper for fsync.
effect(fsync)  fn rr_fsync(fd:int) -> int = sys_fsync(fd);
/// Low-level syscall helper for rename.
effect(rename) fn rr_rename(a:int, b:int) -> int = sys_rename(a, b);
/// Low-level syscall helper for mmap.
effect(mmap)   fn rr_mmap(n:int) -> int = sys_mmap_rw(n);

/// Helper function rr_ub handling ub.
effect(mmap) fn rr_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Helper function rr_sb handling sb.
effect(mmap) fn rr_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Writes a little-endian 64-bit constant (0 <= v < 2^63) into buffer p at offset i.
effect(mmap) fn rr_s64(p:int, i:int, v:int) -> int = let _w = buf_set_u64(p, i, v) in (_w & 0);
/// Helper function rr_r64 handling r64.
effect(mmap) fn rr_r64(p:int, o:int) -> int = buf_u64(p, o);
/// Helper function rr_u32 handling u32.
effect(mmap) fn rr_u32(p:int, o:int) -> int =
  rr_ub(p, o) | (rr_ub(p, o + 1) << 8) | (rr_ub(p, o + 2) << 16) | (rr_ub(p, o + 3) << 24);
/// Helper function rr_w64 handling w64.
effect(mmap) fn rr_w64(p:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(p, o + 0, v & 255) in let _1 = buf_set_byte(p, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, o + 2, (v >> 16) & 255) in let _3 = buf_set_byte(p, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, o + 4, (v >> 32) & 255) in let _5 = buf_set_byte(p, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, o + 6, (v >> 48) & 255) in let _7 = buf_set_byte(p, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Write literal string "s def dir" into the arena buffer.
effect(mmap) fn s_def_dir(p:int) -> int = (rr_s64(p, 0, 8608480258408150575) + rr_s64(p, 8, 8103716722239105071) + rr_sb(p,16,110) + rr_sb(p,17,0)) & 0;
/// Write literal string "s def dir len" into the arena buffer.
fn s_def_dir_len() -> int = 17;
/// Write literal string "s flag dir" into the arena buffer.
effect(mmap) fn s_flag_dir(p:int) -> int = (rr_sb(p,0,45) + rr_sb(p,1,45) + rr_sb(p,2,100) + rr_sb(p,3,105) + rr_sb(p,4,114) + rr_sb(p,5,0)) & 0;
/// Write literal string "s flag dir len" into the arena buffer.
fn s_flag_dir_len() -> int = 5;
/// Write literal string "s flag st" into the arena buffer.
effect(mmap) fn s_flag_st(p:int) -> int = (rr_s64(p, 0, 7310580710873705773) + rr_sb(p,8,115) + rr_sb(p,9,116) + rr_sb(p,10,0)) & 0;
/// Write literal string "s flag st len" into the arena buffer.
fn s_flag_st_len() -> int = 10;
/// Write literal string "s cat" into the arena buffer.
effect(mmap) fn s_cat(p:int) -> int = (rr_s64(p, 0, 7310293708390625839) + rr_s64(p, 8, 7598819853304427053) + rr_s64(p, 16, 31084788931522159)) & 0;
/// Write literal string "s cat len" into the arena buffer.
fn s_cat_len() -> int = 23;
/// Write literal string "s rb1" into the arena buffer.
effect(mmap) fn s_rb1(p:int) -> int = (rr_s64(p, 0, 7310293708390625839) + rr_s64(p, 8, 7598819853304427053) + rr_s64(p, 16, 3345734114676207215) + rr_s64(p, 24, 7738135660106379122) + rr_sb(p,32,45) + rr_sb(p,33,49) + rr_sb(p,34,0)) & 0;
/// Write literal string "s rb1 len" into the arena buffer.
fn s_rb1_len() -> int = 34;
/// Write literal string "s rb2" into the arena buffer.
effect(mmap) fn s_rb2(p:int) -> int = (rr_s64(p, 0, 7310293708390625839) + rr_s64(p, 8, 7598819853304427053) + rr_s64(p, 16, 3345734114676207215) + rr_s64(p, 24, 7738135660106379122) + rr_sb(p,32,45) + rr_sb(p,33,50) + rr_sb(p,34,0)) & 0;
/// Write literal string "s rb2 len" into the arena buffer.
fn s_rb2_len() -> int = 34;
/// Write literal string "s rb3" into the arena buffer.
effect(mmap) fn s_rb3(p:int) -> int = (rr_s64(p, 0, 7310293708390625839) + rr_s64(p, 8, 7598819853304427053) + rr_s64(p, 16, 3345734114676207215) + rr_s64(p, 24, 7738135660106379122) + rr_sb(p,32,45) + rr_sb(p,33,51) + rr_sb(p,34,0)) & 0;
/// Write literal string "s rb3 len" into the arena buffer.
fn s_rb3_len() -> int = 34;
/// Write literal string "s tmp" into the arena buffer.
effect(mmap) fn s_tmp(p:int) -> int = (rr_s64(p, 0, 7310293708390625839) + rr_s64(p, 8, 7598819853304427053) + rr_s64(p, 16, 3345734114676207215) + rr_s64(p, 24, 7738135660106379122) + rr_s64(p, 32, 7886979920619778349) + rr_sb(p,40,112) + rr_sb(p,41,0)) & 0;
/// Write literal string "s tmp len" into the arena buffer.
fn s_tmp_len() -> int = 41;
/// Write literal string "s missing" into the arena buffer.
effect(mmap) fn s_missing(p:int) -> int = (rr_s64(p, 0, 8316310563956157999) + rr_s64(p, 8, 8387235429189838196) + rr_s64(p, 16, 8241427267900960357) + rr_s64(p, 24, 7596833035792774255) + rr_sb(p,32,115) + rr_sb(p,33,115) + rr_sb(p,34,105) + rr_sb(p,35,110) + rr_sb(p,36,103) + rr_sb(p,37,0)) & 0;
/// Write literal string "s missing len" into the arena buffer.
fn s_missing_len() -> int = 37;
/// Write literal string "s msg ok" into the arena buffer.
effect(mmap) fn s_msg_ok(p:int) -> int = (rr_s64(p, 0, 5713190297443517778) + rr_s64(p, 8, 4995689717024579406) + rr_sb(p,16,61) + rr_sb(p,17,79) + rr_sb(p,18,75) + rr_sb(p,19,10)) & 0;
/// Write literal string "s msg ok len" into the arena buffer.
fn s_msg_ok_len() -> int = 20;
/// Write literal string "s msg err" into the arena buffer.
effect(mmap) fn s_msg_err(p:int) -> int = (rr_s64(p, 0, 5713190297443517778) + rr_s64(p, 8, 4995689717024579406) + rr_sb(p,16,61) + rr_sb(p,17,69) + rr_sb(p,18,82) + rr_sb(p,19,82) + rr_sb(p,20,10)) & 0;
/// Write literal string "s msg err len" into the arena buffer.
fn s_msg_err_len() -> int = 21;
/// Write literal string "s msg pass" into the arena buffer.
effect(mmap) fn s_msg_pass(p:int) -> int = (rr_s64(p, 0, 4995159726667225421) + rr_s64(p, 8, 6867513658152207700) + rr_s64(p, 16, 6007596656111144786) + rr_s64(p, 24, 4419248691589041221) + rr_s64(p, 32, 3832340220868772176) + rr_sb(p,40,10)) & 0;
/// Write literal string "s msg pass len" into the arena buffer.
fn s_msg_pass_len() -> int = 41;
/// Write literal string "s msg fail" into the arena buffer.
effect(mmap) fn s_msg_fail(p:int) -> int = (rr_s64(p, 0, 4995159726667225421) + rr_s64(p, 8, 6867513658152207700) + rr_s64(p, 16, 6007596656111144786) + rr_s64(p, 24, 4419248691589041221) + rr_sb(p,32,70) + rr_sb(p,33,65) + rr_sb(p,34,73) + rr_sb(p,35,76) + rr_sb(p,36,10)) & 0;
/// Write literal string "s msg fail len" into the arena buffer.
fn s_msg_fail_len() -> int = 37;

/// Helper function say_ok handling say ok.
effect(write,mmap) fn say_ok(fd:int) -> int = let b = rr_mmap(64) in let _ = s_msg_ok(b) in rr_write(fd, b, s_msg_ok_len());
/// Helper function say_err handling say err.
effect(write,mmap) fn say_err(fd:int) -> int = let b = rr_mmap(64) in let _ = s_msg_err(b) in rr_write(fd, b, s_msg_err_len());
/// Helper function say_pass handling say pass.
effect(write,mmap) fn say_pass(fd:int) -> int = let b = rr_mmap(64) in let _ = s_msg_pass(b) in rr_write(fd, b, s_msg_pass_len());
/// Helper function say_fail handling say fail.
effect(write,mmap) fn say_fail(fd:int) -> int = let b = rr_mmap(64) in let _ = s_msg_fail(b) in rr_write(fd, b, s_msg_fail_len());

/// Execute one iteration step for eq.
effect(mmap) fn rr_eq_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 16) != 0 ? ctx :
  (rr_ub(rr_r64(ctx, 0), i) != rr_ub(rr_r64(ctx, 8), i) ?
     (let _ = rr_w64(ctx, 16, 1) in ctx) : ctx);

/// Compare or query streq.
effect(mmap) fn rr_streq(a:int, b:int, n:int) -> int =
  let c = rr_mmap(32) in
  let _ = (rr_w64(c, 0, a) + rr_w64(c, 8, b) + rr_w64(c, 16, 0)) & 0 in
  let c1 = iterate(rr_eq_step, n, c) in
  (rr_r64(c1, 16) == 0 && rr_ub(a, n) == 0) ? 1 : 0;

/// Execute one iteration step for len.
effect(mmap) fn rr_len_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 8) >= 0 ? ctx :
  (rr_ub(rr_r64(ctx, 0), i) == 0 ? (let _ = rr_w64(ctx, 8, i) in ctx) : ctx);

/// Helper function rr_strlen handling strlen.
effect(mmap) fn rr_strlen(s:int, maxn:int) -> int =
  let c = rr_mmap(16) in
  let _ = (rr_w64(c, 0, s) + rr_w64(c, 8, 0 - 1)) & 0 in
  let c1 = iterate(rr_len_step, maxn, c) in
  rr_r64(c1, 8);

/// Execute one iteration step for cp.
effect(mmap) fn rr_cp_step(ctx:int, i:int) -> int =
  let _ = rr_sb(rr_r64(ctx, 0), rr_r64(ctx, 16) + i, rr_ub(rr_r64(ctx, 8), i)) in ctx;

/// Helper function rr_copy handling copy.
effect(mmap) fn rr_copy(dst:int, off:int, src:int, n:int) -> int =
  let c = rr_mmap(24) in
  let _ = (rr_w64(c, 0, dst) + rr_w64(c, 8, src) + rr_w64(c, 16, off)) & 0 in
  let _1 = iterate(rr_cp_step, n, c) in 0;

/// Helper function rr_join handling join.
effect(mmap) fn rr_join(dir:int, dlen:int, suf:int, slen:int) -> int =
  let out = rr_mmap(512) in
  let _1 = rr_copy(out, 0, dir, dlen) in
  let _2 = rr_copy(out, dlen, suf, slen) in
  let _3 = rr_sb(out, dlen + slen, 0) in
  out;

/// Low-level syscall helper for read reg.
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

/// Low-level syscall helper for write atomic.
effect(openat, write, fsync, close, mmap) fn rr_write_atomic(tmp:int, buf:int, n:int) -> int =
  let fd = rr_openat(0 - 100, tmp, 131649, 420) in
  fd < 0 ? (0 - 1) :
  (let w = rr_write(fd, buf, n) in
   let fs = w == n ? rr_fsync(fd) : (0 - 1) in
   let _c = rr_close(fd) in
   (w == n && fs == 0) ? 0 : (0 - 1));

/// Helper function rr_rotate_dir handling rotate dir.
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

/// Run verification check for selftest.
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


/// Low-level syscall helper for mr lstat.
effect(fstat) fn mr_lstat(p:int, st:int) -> int = sys_lstat(p, st);
/// Read or parse mr getdents64.
effect(read) fn mr_getdents64(fd:int, b:int, n:int) -> int = sys_getdents64(fd, b, n);
/// Helper function mr_now_sec handling mr now sec.
effect(clock_gettime, mmap) fn mr_now_sec() -> int =
  let ts = rr_mmap(32) in let r = sys_clock_gettime(0, ts) in r == 0 ? rr_r64(ts, 0) : 0;
/// Helper function ms_flag_ret handling ms flag ret.
effect(mmap) fn ms_flag_ret(p:int) -> int = (rr_s64(p, 0, 3273677633290579245) + rr_s64(p, 8, 8386654023577793121) + rr_s64(p, 16, 7598819853304427053) + rr_sb(p,24,111) + rr_sb(p,25,110) + rr_sb(p,26,0)) & 0;
/// Helper function ms_flag_ret_len handling ms flag ret len.
fn ms_flag_ret_len() -> int = 26;

/// Helper function ms_flag_ret_st handling ms flag ret st.
effect(mmap) fn ms_flag_ret_st(p:int) -> int = (rr_s64(p, 0, 3273677633290579245) + rr_s64(p, 8, 8386654023577793121) + rr_s64(p, 16, 7598819853304427053) + rr_s64(p, 24, 8387510539003981423) + rr_sb(p,32,101) + rr_sb(p,33,115) + rr_sb(p,34,116) + rr_sb(p,35,0)) & 0;
/// Helper function ms_flag_ret_st_len handling ms flag ret st len.
fn ms_flag_ret_st_len() -> int = 35;

/// Helper function ms_flag_root handling ms flag root.
effect(mmap) fn ms_flag_root(p:int) -> int = (rr_sb(p,0,45) + rr_sb(p,1,45) + rr_sb(p,2,114) + rr_sb(p,3,111) + rr_sb(p,4,111) + rr_sb(p,5,116) + rr_sb(p,6,0)) & 0;
/// Helper function ms_flag_root_len handling ms flag root len.
fn ms_flag_root_len() -> int = 6;

/// Helper function ms_flag_dry handling ms flag dry.
effect(mmap) fn ms_flag_dry(p:int) -> int = (rr_s64(p, 0, 8462876649416043821) + rr_sb(p,8,110) + rr_sb(p,9,0)) & 0;
/// Helper function ms_flag_dry_len handling ms flag dry len.
fn ms_flag_dry_len() -> int = 9;

/// Helper function ms_flag_apply handling ms flag apply.
effect(mmap) fn ms_flag_apply(p:int) -> int = (rr_s64(p, 0, 34177702359543085)) & 0;
/// Helper function ms_flag_apply_len handling ms flag apply len.
fn ms_flag_apply_len() -> int = 7;

/// Helper function ms_usage handling ms usage.
effect(mmap) fn ms_usage(p:int) -> int = (rr_s64(p, 0, 5927123374556207437) + rr_s64(p, 8, 5935555481732270420) + rr_s64(p, 16, 5642809484557767749) + rr_s64(p, 24, 7078904689933305183) + rr_s64(p, 32, 753059303658579041) + rr_sb(p,40,0)) & 0;
/// Helper function ms_usage_len handling ms usage len.
fn ms_usage_len() -> int = 40;

/// Helper function ms_st_pass handling ms st pass.
effect(mmap) fn ms_st_pass(p:int) -> int = (rr_s64(p, 0, 5927123374556207437) + rr_s64(p, 8, 5935555481732270420) + rr_s64(p, 16, 5642809484557767749) + rr_s64(p, 24, 6000294739445109599) + rr_s64(p, 32, 3539920924156378452) + rr_sb(p,40,51) + rr_sb(p,41,47) + rr_sb(p,42,49) + rr_sb(p,43,51) + rr_sb(p,44,10) + rr_sb(p,45,0)) & 0;
/// Helper function ms_st_pass_len handling ms st pass len.
fn ms_st_pass_len() -> int = 45;

/// Helper function ms_st_fail handling ms st fail.
effect(mmap) fn ms_st_fail(p:int) -> int = (rr_s64(p, 0, 5927123374556207437) + rr_s64(p, 8, 5935555481732270420) + rr_s64(p, 16, 5642809484557767749) + rr_s64(p, 24, 6000294739445109599) + rr_s64(p, 32, 2898627278552404)) & 0;
/// Helper function ms_st_fail_len handling ms st fail len.
fn ms_st_fail_len() -> int = 39;

/// Low-level syscall helper for ms dev state.
effect(mmap) fn ms_dev_state(p:int) -> int = (rr_s64(p, 0, 8536974618956948783) + rr_s64(p, 8, 8030591510794694256) + rr_s64(p, 16, 8389754650527491177) + rr_s64(p, 24, 7651164367474684767) + rr_sb(p,32,115) + rr_sb(p,33,111) + rr_sb(p,34,110) + rr_sb(p,35,0)) & 0;
/// Low-level syscall helper for ms dev state len.
fn ms_dev_state_len() -> int = 35;

/// Helper function ms_rel_ret handling ms rel ret.
effect(mmap) fn ms_rel_ret(p:int) -> int = (rr_s64(p, 0, 7310293708390625839) + rr_s64(p, 8, 7598819853304427053) + rr_s64(p, 16, 31084788931522159)) & 0;
/// Helper function ms_rel_ret_len handling ms rel ret len.
fn ms_rel_ret_len() -> int = 23;

/// Helper function ms_idx_html handling ms idx html.
effect(mmap) fn ms_idx_html(p:int) -> int = (rr_s64(p, 0, 7507070005745183023) + rr_sb(p,8,116) + rr_sb(p,9,109) + rr_sb(p,10,108) + rr_sb(p,11,0)) & 0;
/// Helper function ms_idx_html_len handling ms idx html len.
fn ms_idx_html_len() -> int = 11;

/// Helper function ms_abi_pfx handling ms abi pfx.
effect(mmap) fn ms_abi_pfx(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_sb(p,8,97) + rr_sb(p,9,98) + rr_sb(p,10,105) + rr_sb(p,11,45) + rr_sb(p,12,118) + rr_sb(p,13,0)) & 0;
/// Helper function ms_abi_pfx_len handling ms abi pfx len.
fn ms_abi_pfx_len() -> int = 13;

/// Helper function ms_canary_pfx handling ms canary pfx.
effect(mmap) fn ms_canary_pfx(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_s64(p, 8, 7146479734231429237) + rr_s64(p, 16, 7306014495135067745) + rr_sb(p,24,118) + rr_sb(p,25,105) + rr_sb(p,26,99) + rr_sb(p,27,101) + rr_sb(p,28,45) + rr_sb(p,29,0)) & 0;
/// Helper function ms_canary_pfx_len handling ms canary pfx len.
fn ms_canary_pfx_len() -> int = 29;

/// Helper function ms_json_ext handling ms json ext.
effect(mmap) fn ms_json_ext(p:int) -> int = (rr_sb(p,0,46) + rr_sb(p,1,106) + rr_sb(p,2,115) + rr_sb(p,3,111) + rr_sb(p,4,110) + rr_sb(p,5,0)) & 0;
/// Helper function ms_json_ext_len handling ms json ext len.
fn ms_json_ext_len() -> int = 5;

/// Helper function ms_apk_ext handling ms apk ext.
effect(mmap) fn ms_apk_ext(p:int) -> int = (rr_sb(p,0,46) + rr_sb(p,1,97) + rr_sb(p,2,112) + rr_sb(p,3,107) + rr_sb(p,4,0)) & 0;
/// Helper function ms_apk_ext_len handling ms apk ext len.
fn ms_apk_ext_len() -> int = 4;

/// Helper function ms_dex_ext handling ms dex ext.
effect(mmap) fn ms_dex_ext(p:int) -> int = (rr_sb(p,0,46) + rr_sb(p,1,100) + rr_sb(p,2,101) + rr_sb(p,3,120) + rr_sb(p,4,0)) & 0;
/// Helper function ms_dex_ext_len handling ms dex ext len.
fn ms_dex_ext_len() -> int = 4;

/// Helper function ms_dev_art handling ms dev art.
effect(mmap) fn ms_dev_art(p:int) -> int = (rr_s64(p, 0, 8390875903632434223) + rr_s64(p, 8, 13356267626129001)) & 0;
/// Helper function ms_dev_art_len handling ms dev art len.
fn ms_dev_art_len() -> int = 15;

/// Helper function ms_k_art_sha handling ms k art sha.
effect(mmap) fn ms_k_art_sha(p:int) -> int = (rr_s64(p, 0, 7161117485607051554) + rr_s64(p, 8, 3906083645759381364) + rr_sb(p,16,34) + rr_sb(p,17,0)) & 0;
/// Helper function ms_k_art_sha_len handling ms k art sha len.
fn ms_k_art_sha_len() -> int = 17;

/// Helper function ms_k_url handling ms k url.
effect(mmap) fn ms_k_url(p:int) -> int = (rr_sb(p,0,34) + rr_sb(p,1,117) + rr_sb(p,2,114) + rr_sb(p,3,108) + rr_sb(p,4,34) + rr_sb(p,5,0)) & 0;
/// Helper function ms_k_url_len handling ms k url len.
fn ms_k_url_len() -> int = 5;

/// Helper function ms_k_name handling ms k name.
effect(mmap) fn ms_k_name(p:int) -> int = (rr_sb(p,0,34) + rr_sb(p,1,110) + rr_sb(p,2,97) + rr_sb(p,3,109) + rr_sb(p,4,101) + rr_sb(p,5,34) + rr_sb(p,6,0)) & 0;
/// Helper function ms_k_name_len handling ms k name len.
fn ms_k_name_len() -> int = 6;

/// Helper function ms_k_size handling ms k size.
effect(mmap) fn ms_k_size(p:int) -> int = (rr_sb(p,0,34) + rr_sb(p,1,115) + rr_sb(p,2,105) + rr_sb(p,3,122) + rr_sb(p,4,101) + rr_sb(p,5,34) + rr_sb(p,6,0)) & 0;
/// Helper function ms_k_size_len handling ms k size len.
fn ms_k_size_len() -> int = 6;

/// Helper function ms_k_retain handling ms k retain.
effect(mmap) fn ms_k_retain(p:int) -> int = (rr_s64(p, 0, 6876549548326875682) + rr_sb(p,8,117) + rr_sb(p,9,110) + rr_sb(p,10,116) + rr_sb(p,11,105) + rr_sb(p,12,108) + rr_sb(p,13,34) + rr_sb(p,14,0)) & 0;
/// Helper function ms_k_retain_len handling ms k retain len.
fn ms_k_retain_len() -> int = 14;

/// Helper function ms_k_build handling ms k build.
effect(mmap) fn ms_k_build(p:int) -> int = (rr_s64(p, 0, 9680565996708386)) & 0;
/// Helper function ms_k_build_len handling ms k build len.
fn ms_k_build_len() -> int = 7;

/// Helper function ms_k_sha256 handling ms k sha256.
effect(mmap) fn ms_k_sha256(p:int) -> int = (rr_s64(p, 0, 2465216336530797346) + rr_sb(p,8,0)) & 0;
/// Helper function ms_k_sha256_len handling ms k sha256 len.
fn ms_k_sha256_len() -> int = 8;

/// Helper function ms_k_href handling ms k href.
effect(mmap) fn ms_k_href(p:int) -> int = (rr_sb(p,0,104) + rr_sb(p,1,114) + rr_sb(p,2,101) + rr_sb(p,3,102) + rr_sb(p,4,61) + rr_sb(p,5,0)) & 0;
/// Helper function ms_k_href_len handling ms k href len.
fn ms_k_href_len() -> int = 5;

/// Helper function ms_k_src handling ms k src.
effect(mmap) fn ms_k_src(p:int) -> int = (rr_sb(p,0,115) + rr_sb(p,1,114) + rr_sb(p,2,99) + rr_sb(p,3,61) + rr_sb(p,4,0)) & 0;
/// Helper function ms_k_src_len handling ms k src len.
fn ms_k_src_len() -> int = 4;

/// Helper function ms_k_perma handling ms k perma.
effect(mmap) fn ms_k_perma(p:int) -> int = (rr_s64(p, 0, 8243118033182417252) + rr_s64(p, 8, 17288095538635117)) & 0;
/// Helper function ms_k_perma_len handling ms k perma len.
fn ms_k_perma_len() -> int = 15;

/// Helper function ms_fa0 handling ms fa0.
effect(mmap) fn ms_fa0(p:int) -> int = (rr_s64(p, 0, 7590585511334803789) + rr_s64(p, 8, 7301229394845983854) + rr_s64(p, 16, 28561348613928308)) & 0;
/// Helper function ms_fa0_len handling ms fa0 len.
fn ms_fa0_len() -> int = 23;

/// Helper function ms_fa1 handling ms fa1.
effect(mmap) fn ms_fa1(p:int) -> int = (rr_s64(p, 0, 7599592848567466349) + rr_s64(p, 8, 7310236594100724846) + rr_s64(p, 16, 28561348613928308)) & 0;
/// Helper function ms_fa1_len handling ms fa1 len.
fn ms_fa1_len() -> int = 23;

/// Helper function ms_fa2 handling ms fa2.
effect(mmap) fn ms_fa2(p:int) -> int = (rr_s64(p, 0, 7590585511334803789) + rr_s64(p, 8, 8675391330659034222) + rr_sb(p,16,101) + rr_sb(p,17,0)) & 0;
/// Helper function ms_fa2_len handling ms fa2 len.
fn ms_fa2_len() -> int = 17;

/// Helper function ms_fa3 handling ms fa3.
effect(mmap) fn ms_fa3(p:int) -> int = (rr_s64(p, 0, 8097804656856955245) + rr_sb(p,8,107) + rr_sb(p,9,0)) & 0;
/// Helper function ms_fa3_len handling ms fa3 len.
fn ms_fa3_len() -> int = 9;

/// Helper function ms_fa4 handling ms fa4.
effect(mmap) fn ms_fa4(p:int) -> int = (rr_s64(p, 0, 7020035871520225645) + rr_s64(p, 8, 7741794611599992180) + rr_sb(p,16,0)) & 0;
/// Helper function ms_fa4_len handling ms fa4 len.
fn ms_fa4_len() -> int = 16;

/// Helper function ms_fa5 handling ms fa5.
effect(mmap) fn ms_fa5(p:int) -> int = (rr_s64(p, 0, 8241918745421183341) + rr_s64(p, 8, 30241385197352557)) & 0;
/// Helper function ms_fa5_len handling ms fa5 len.
fn ms_fa5_len() -> int = 15;

/// Helper function ms_fa6 handling ms fa6.
effect(mmap) fn ms_fa6(p:int) -> int = (rr_s64(p, 0, 8535497146130397549) + rr_sb(p,8,46) + rr_sb(p,9,97) + rr_sb(p,10,112) + rr_sb(p,11,107) + rr_sb(p,12,0)) & 0;
/// Helper function ms_fa6_len handling ms fa6 len.
fn ms_fa6_len() -> int = 12;

/// Helper function ms_fa7 handling ms fa7.
effect(mmap) fn ms_fa7(p:int) -> int = (rr_s64(p, 0, 8535497146130397549) + rr_s64(p, 8, 3347427302624554029) + rr_sb(p,16,97) + rr_sb(p,17,112) + rr_sb(p,18,107) + rr_sb(p,19,0)) & 0;
/// Helper function ms_fa7_len handling ms fa7 len.
fn ms_fa7_len() -> int = 19;

/// Helper function ms_fa8 handling ms fa8.
effect(mmap) fn ms_fa8(p:int) -> int = (rr_s64(p, 0, 3275092674338515319) + rr_s64(p, 8, 7651164367473635445) + rr_sb(p,16,115) + rr_sb(p,17,111) + rr_sb(p,18,110) + rr_sb(p,19,0)) & 0;
/// Helper function ms_fa8_len handling ms fa8 len.
fn ms_fa8_len() -> int = 19;

/// Helper function ms_fa9 handling ms fa9.
effect(mmap) fn ms_fa9(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_s64(p, 8, 7651164367473635445) + rr_sb(p,16,115) + rr_sb(p,17,111) + rr_sb(p,18,110) + rr_sb(p,19,0)) & 0;
/// Helper function ms_fa9_len handling ms fa9 len.
fn ms_fa9_len() -> int = 19;

/// Helper function ms_fa10 handling ms fa10.
effect(mmap) fn ms_fa10(p:int) -> int = (rr_s64(p, 0, 8388005400609582697) + rr_sb(p,8,109) + rr_sb(p,9,108) + rr_sb(p,10,0)) & 0;
/// Helper function ms_fa10_len handling ms fa10 len.
fn ms_fa10_len() -> int = 10;

/// Helper function ms_mf0 handling ms mf0.
effect(mmap) fn ms_mf0(p:int) -> int = (rr_s64(p, 0, 3275092674338515319) + rr_s64(p, 8, 7651164367473635445) + rr_sb(p,16,115) + rr_sb(p,17,111) + rr_sb(p,18,110) + rr_sb(p,19,0)) & 0;
/// Helper function ms_mf0_len handling ms mf0 len.
fn ms_mf0_len() -> int = 19;

/// Helper function ms_mf1 handling ms mf1.
effect(mmap) fn ms_mf1(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_s64(p, 8, 7651164367473635445) + rr_sb(p,16,115) + rr_sb(p,17,111) + rr_sb(p,18,110) + rr_sb(p,19,0)) & 0;
/// Helper function ms_mf1_len handling ms mf1 len.
fn ms_mf1_len() -> int = 19;

/// Helper function ms_mf2 handling ms mf2.
effect(mmap) fn ms_mf2(p:int) -> int = (rr_s64(p, 0, 3275092674338515319) + rr_s64(p, 8, 7074422140193501301) + rr_s64(p, 16, 7957705966468822117) + rr_sb(p,24,0)) & 0;
/// Helper function ms_mf2_len handling ms mf2 len.
fn ms_mf2_len() -> int = 24;

/// Helper function ms_mf3 handling ms mf3.
effect(mmap) fn ms_mf3(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_s64(p, 8, 7074422140193501301) + rr_s64(p, 16, 7957705966468822117) + rr_sb(p,24,0)) & 0;
/// Helper function ms_mf3_len handling ms mf3 len.
fn ms_mf3_len() -> int = 24;

/// Helper function ms_mf4 handling ms mf4.
effect(mmap) fn ms_mf4(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_s64(p, 8, 8386094415305602676) + rr_sb(p,16,101) + rr_sb(p,17,46) + rr_sb(p,18,106) + rr_sb(p,19,115) + rr_sb(p,20,111) + rr_sb(p,21,110) + rr_sb(p,22,0)) & 0;
/// Helper function ms_mf4_len handling ms mf4 len.
fn ms_mf4_len() -> int = 22;

/// Helper function ms_mf5 handling ms mf5.
effect(mmap) fn ms_mf5(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_s64(p, 8, 8386094415305602676) + rr_s64(p, 16, 7651159969494084965) + rr_sb(p,24,115) + rr_sb(p,25,111) + rr_sb(p,26,110) + rr_sb(p,27,0)) & 0;
/// Helper function ms_mf5_len handling ms mf5 len.
fn ms_mf5_len() -> int = 27;

/// Helper function ms_hi0 handling ms hi0.
effect(mmap) fn ms_hi0(p:int) -> int = (rr_s64(p, 0, 3275092674338515319) + rr_s64(p, 8, 7506767704421068917) + rr_s64(p, 16, 7651186349352186729) + rr_sb(p,24,115) + rr_sb(p,25,111) + rr_sb(p,26,110) + rr_sb(p,27,0)) & 0;
/// Helper function ms_hi0_len handling ms hi0 len.
fn ms_hi0_len() -> int = 27;

/// Helper function ms_hi1 handling ms hi1.
effect(mmap) fn ms_hi1(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_s64(p, 8, 7506767704421068917) + rr_s64(p, 16, 7651186349352186729) + rr_sb(p,24,115) + rr_sb(p,25,111) + rr_sb(p,26,110) + rr_sb(p,27,0)) & 0;
/// Helper function ms_hi1_len handling ms hi1 len.
fn ms_hi1_len() -> int = 27;

/// Helper function ms_hi2 handling ms hi2.
effect(mmap) fn ms_hi2(p:int) -> int = (rr_s64(p, 0, 3270855156759293537) + rr_s64(p, 8, 8386094415305602676) + rr_s64(p, 16, 8245937481777163621) + rr_sb(p,24,121) + rr_sb(p,25,46) + rr_sb(p,26,106) + rr_sb(p,27,115) + rr_sb(p,28,111) + rr_sb(p,29,110) + rr_sb(p,30,0)) & 0;
/// Helper function ms_hi2_len handling ms hi2 len.
fn ms_hi2_len() -> int = 30;

/// Helper function ms_j_head handling ms j head.
effect(mmap) fn ms_j_head(p:int) -> int = (rr_s64(p, 0, 2484135899649090171) + rr_s64(p, 8, 2462454642678785594) + rr_s64(p, 16, 7088495889096664420) + rr_s64(p, 24, 3184108856190268537) + rr_s64(p, 32, 6874028385210033186) + rr_s64(p, 40, 3475127945934499683) + rr_s64(p, 48, 7310579611361092140) + rr_s64(p, 56, 2482439370538377060) + rr_s64(p, 64, 7308327776059928634) + rr_s64(p, 72, 7959390389040080244) + rr_s64(p, 80, 8243032266154582644) + rr_s64(p, 88, 6727034388048146290) + rr_s64(p, 96, 7016438230851920428) + rr_s64(p, 104, 3184108856173491302) + rr_s64(p, 112, 7305506434646697506) + rr_s64(p, 120, 3184108855956238182) + rr_s64(p, 128, 7310010098882276130) + rr_s64(p, 136, 7234322969682997091) + rr_s64(p, 144, 4189038621173441375) + rr_sb(p,152,0)) & 0;
/// Helper function ms_j_head_len handling ms j head len.
fn ms_j_head_len() -> int = 152;

/// Helper function ms_j_mid1 handling ms j mid1.
effect(mmap) fn ms_j_mid1(p:int) -> int = (rr_s64(p, 0, 7809088317788267052) + rr_s64(p, 8, 8028911401163255401) + rr_s64(p, 16, 8746658311110418787) + rr_s64(p, 24, 2462396122509043060) + rr_s64(p, 32, 7310875413622975343) + rr_s64(p, 40, 7162258804412785196) + rr_s64(p, 48, 7959390389040080244) + rr_sb(p,56,116) + rr_sb(p,57,34) + rr_sb(p,58,58) + rr_sb(p,59,0)) & 0;
/// Helper function ms_j_mid1_len handling ms j mid1 len.
fn ms_j_mid1_len() -> int = 59;

/// Helper function ms_j_mid2 handling ms j mid2.
effect(mmap) fn ms_j_mid2(p:int) -> int = (rr_s64(p, 0, 7955449739467694636) + rr_s64(p, 8, 8462091486209866345) + rr_sb(p,16,110) + rr_sb(p,17,116) + rr_sb(p,18,34) + rr_sb(p,19,58) + rr_sb(p,20,0)) & 0;
/// Helper function ms_j_mid2_len handling ms j mid2 len.
fn ms_j_mid2_len() -> int = 20;

/// Helper function ms_j_mid3 handling ms j mid3.
effect(mmap) fn ms_j_mid3(p:int) -> int = (rr_s64(p, 0, 8389754706430403116) + rr_s64(p, 8, 7236281195345899369) + rr_s64(p, 16, 8224184649006064243) + rr_sb(p,24,111) + rr_sb(p,25,111) + rr_sb(p,26,116) + rr_sb(p,27,34) + rr_sb(p,28,58) + rr_sb(p,29,34) + rr_sb(p,30,0)) & 0;
/// Helper function ms_j_mid3_len handling ms j mid3 len.
fn ms_j_mid3_len() -> int = 30;

/// Helper function ms_j_tail handling ms j tail.
effect(mmap) fn ms_j_tail(p:int) -> int = (rr_s64(p, 0, 7813865618798685218) + rr_s64(p, 8, 7310579611361107813) + rr_s64(p, 16, 7742569758320179746) + rr_s64(p, 24, 7377282549412819049) + rr_s64(p, 32, 7953757646806476148) + rr_sb(p,40,34) + rr_sb(p,41,58) + rr_sb(p,42,48) + rr_sb(p,43,125) + rr_sb(p,44,10) + rr_sb(p,45,0)) & 0;
/// Helper function ms_j_tail_len handling ms j tail len.
fn ms_j_tail_len() -> int = 45;

/// Compare or query mr is hex.
fn mr_is_hex(c:int) -> int = ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
/// Compare or query mr is dig.
fn mr_is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Compare or query mr is ws.
fn mr_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
/// Helper function mr_low handling mr low.
fn mr_low(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
/// Execute one iteration step for mr eq.
effect(mmap) fn mr_eq_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 32) != 0 ? ctx :
  (rr_ub(rr_r64(ctx, 0), rr_r64(ctx, 8) + i) != rr_ub(rr_r64(ctx, 16), rr_r64(ctx, 24) + i) ? (let _ = rr_w64(ctx, 32, 1) in ctx) : ctx);
/// Compare or query mr eq pre.
effect(mmap) fn mr_eq_pre(ctx:int, a:int, aoff:int, b:int, boff:int, n:int) -> int =
  let _ = (rr_w64(ctx, 0, a) + rr_w64(ctx, 8, aoff) + rr_w64(ctx, 16, b) + rr_w64(ctx, 24, boff) + rr_w64(ctx, 32, 0)) & 0 in
  let c1 = iterate(mr_eq_step, n, ctx) in rr_r64(c1, 32) == 0 ? 1 : 0;
/// Compare or query mr eq.
effect(mmap) fn mr_eq(a:int, aoff:int, b:int, boff:int, n:int) -> int =
  let ctx = rr_mmap(48) in mr_eq_pre(ctx, a, aoff, b, boff, n);
/// Execute one iteration step for mr find.
effect(mmap) fn mr_find_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 32) >= 0 ? ctx :
  (let pos = rr_r64(ctx, 40) + i in let hay = rr_r64(ctx, 0) in
   rr_ub(hay, pos) != rr_r64(ctx, 56) ? ctx :
   (mr_eq_pre(rr_r64(ctx, 48), hay, pos, rr_r64(ctx, 16), 0, rr_r64(ctx, 24)) == 1 ? (let _ = rr_w64(ctx, 32, pos) in ctx) : ctx));
/// Compare or query mr find pre.
effect(mmap) fn mr_find_pre(hay:int, hlen:int, start:int, needle:int, nlen:int, fctx:int, eqc:int) -> int =
  (nlen <= 0 || start < 0 || start + nlen > hlen) ? (0 - 1) :
  (let limit = hlen - nlen - start + 1 in
   let _ = (rr_w64(fctx, 0, hay) + rr_w64(fctx, 8, hlen) + rr_w64(fctx, 16, needle) + rr_w64(fctx, 24, nlen) + rr_w64(fctx, 32, 0 - 1) + rr_w64(fctx, 40, start) + rr_w64(fctx, 48, eqc) + rr_w64(fctx, 56, rr_ub(needle, 0))) & 0 in
   let c1 = iterate(mr_find_step, limit, fctx) in rr_r64(c1, 32));
/// Compare or query mr find.
effect(mmap) fn mr_find(hay:int, hlen:int, start:int, needle:int, nlen:int) -> int =
  let fctx = rr_mmap(64) in let eqc = rr_mmap(48) in mr_find_pre(hay, hlen, start, needle, nlen, fctx, eqc);
/// Execute one iteration step for mr dec rev.
effect(mmap) fn mr_dec_rev_step(ctx:int, i:int) -> int =
  let v = rr_r64(ctx, 16) in (v == 0 && i > 0) ? ctx :
  (let d = v - (v / 10) * 10 in let ln = rr_r64(ctx, 32) in
   let _ = rr_sb(rr_r64(ctx, 24), ln, 48 + d) in let _1 = rr_w64(ctx, 32, ln + 1) in let _2 = rr_w64(ctx, 16, v / 10) in ctx);
/// Execute one iteration step for mr dec fwd.
effect(mmap) fn mr_dec_fwd_step(ctx:int, i:int) -> int =
  let ln = rr_r64(ctx, 32) in i >= ln ? ctx :
  (let _ = rr_sb(rr_r64(ctx, 0), rr_r64(ctx, 8) + i, rr_ub(rr_r64(ctx, 24), ln - 1 - i)) in ctx);
/// Write or encode mr put dec.
effect(mmap) fn mr_put_dec(buf:int, off:int, val:int) -> int =
  let v = val < 0 ? 0 : val in let tmp = rr_mmap(32) in let c = rr_mmap(48) in
  let _ = (rr_w64(c, 0, buf) + rr_w64(c, 8, off) + rr_w64(c, 16, v) + rr_w64(c, 24, tmp) + rr_w64(c, 32, 0)) & 0 in
  let c1 = iterate(mr_dec_rev_step, 20, c) in let c2 = iterate(mr_dec_fwd_step, rr_r64(c1, 32), c1) in off + rr_r64(c2, 32);
/// Write or encode mr put bytes.
effect(mmap) fn mr_put_bytes(buf:int, off:int, src:int, n:int) -> int = let _ = rr_copy(buf, off, src, n) in off + n;
/// Execute one iteration step for mr cp low.
effect(mmap) fn mr_cp_low_step(ctx:int, i:int) -> int =
  let _ = rr_sb(rr_r64(ctx, 0), rr_r64(ctx, 8) + i, mr_low(rr_ub(rr_r64(ctx, 16), rr_r64(ctx, 24) + i))) in ctx;
/// Helper function mr_copy_low handling mr copy low.
effect(mmap) fn mr_copy_low(dst:int, doff:int, src:int, soff:int, n:int, lc:int) -> int =
  let _ = (rr_w64(lc, 0, dst) + rr_w64(lc, 8, doff) + rr_w64(lc, 16, src) + rr_w64(lc, 24, soff)) & 0 in
  let _1 = iterate(mr_cp_low_step, n, lc) in doff + n;
/// Low-level syscall helper for mr read file.
effect(openat, fstat, read, close, mmap) fn mr_read_file(path:int, buf:int, maxn:int) -> int =
  let fd = rr_openat(0 - 100, path, 131072, 0) in fd < 0 ? (0 - 1) :
  (let st = rr_mmap(256) in let r = rr_fstat(fd, st) in
   r != 0 ? (let _ = rr_close(fd) in 0 - 1) :
   (let mode = rr_u32(st, 24) in let sz = rr_r64(st, 48) in
    (((mode & 61440) != 32768) || sz < 0 || sz > maxn) ? (let _ = rr_close(fd) in 0 - 1) :
    (sz == 0 ? (let _ = rr_close(fd) in 0) : (let n = rr_read(fd, buf, sz) in let _ = rr_close(fd) in n == sz ? n : (0 - 1)))));
/// Write or encode mr set new.
effect(mmap) fn mr_set_new(cap:int) -> int =
  let hdr = rr_mmap(64) in let data = rr_mmap(cap * 160) in let eqc = rr_mmap(48) in
  let _ = (rr_w64(hdr, 0, data) + rr_w64(hdr, 8, 0) + rr_w64(hdr, 16, cap) + rr_w64(hdr, 24, eqc)) & 0 in hdr;
/// Execute one iteration step for mr set has.
effect(mmap) fn mr_set_has_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 32) != 0 ? ctx :
  (let hdr = rr_r64(ctx, 0) in let data = rr_r64(hdr, 0) in let eqc = rr_r64(hdr, 24) in
   let eoff = i * 160 in let nlen = rr_r64(ctx, 24) in
   rr_ub(data, eoff + nlen) != 0 ? ctx :
   (rr_ub(data, eoff) != rr_ub(rr_r64(ctx, 8), rr_r64(ctx, 16)) ? ctx :
    (mr_eq_pre(eqc, data, eoff, rr_r64(ctx, 8), rr_r64(ctx, 16), nlen) == 1 ? (let _ = rr_w64(ctx, 32, 1) in ctx) : ctx)));
/// Write or encode mr set has pre.
effect(mmap) fn mr_set_has_pre(hdr:int, name:int, noff:int, nlen:int, sctx:int) -> int =
  (nlen <= 0 || nlen >= 159) ? 0 :
  (let cnt = rr_r64(hdr, 8) in cnt <= 0 ? 0 :
   (let _ = (rr_w64(sctx, 0, hdr) + rr_w64(sctx, 8, name) + rr_w64(sctx, 16, noff) + rr_w64(sctx, 24, nlen) + rr_w64(sctx, 32, 0)) & 0 in
    let c1 = iterate(mr_set_has_step, cnt, sctx) in rr_r64(c1, 32)));
/// Execute one iteration step for mr cp off.
effect(mmap) fn mr_cp_off_step(ctx:int, i:int) -> int =
  let _ = rr_sb(rr_r64(ctx, 0), rr_r64(ctx, 8) + i, rr_ub(rr_r64(ctx, 16), rr_r64(ctx, 24) + i)) in ctx;
/// Helper function mr_copy_off_pre handling mr copy off pre.
effect(mmap) fn mr_copy_off_pre(dst:int, doff:int, src:int, soff:int, n:int, cctx:int) -> int =
  let _ = (rr_w64(cctx, 0, dst) + rr_w64(cctx, 8, doff) + rr_w64(cctx, 16, src) + rr_w64(cctx, 24, soff)) & 0 in
  let _1 = iterate(mr_cp_off_step, n, cctx) in 0;
/// Write or encode mr set add pre.
effect(mmap) fn mr_set_add_pre(hdr:int, name:int, noff:int, nlen:int, sctx:int, cctx:int) -> int =
  (nlen <= 0 || nlen >= 159) ? 0 :
  (mr_set_has_pre(hdr, name, noff, nlen, sctx) == 1 ? 0 :
   (let cnt = rr_r64(hdr, 8) in let cap = rr_r64(hdr, 16) in cnt >= cap ? 0 :
    (let data = rr_r64(hdr, 0) in let eoff = cnt * 160 in
     let _ = mr_copy_off_pre(data, eoff, name, noff, nlen, cctx) in
     let _1 = rr_sb(data, eoff + nlen, 0) in let _2 = rr_w64(hdr, 8, cnt + 1) in 1)));
/// Write or encode mr set add.
effect(mmap) fn mr_set_add(hdr:int, name:int, nlen:int) -> int =
  let sctx = rr_mmap(48) in let cctx = rr_mmap(32) in mr_set_add_pre(hdr, name, 0, nlen, sctx, cctx);
/// Write or encode mr set has.
effect(mmap) fn mr_set_has(hdr:int, name:int, nlen:int) -> int =
  let sctx = rr_mmap(48) in mr_set_has_pre(hdr, name, 0, nlen, sctx);
/// Execute one iteration step for mr last slash.
effect(mmap) fn mr_last_slash_step(ctx:int, i:int) -> int =
  let pos = rr_r64(ctx, 8) + i in rr_ub(rr_r64(ctx, 0), pos) == 47 ? (let _ = rr_w64(ctx, 16, pos) in ctx) : ctx;
/// Helper function mr_add_basename_pre handling mr add basename pre.
effect(mmap) fn mr_add_basename_pre(hdr:int, buf:int, start:int, endp:int, bctx:int, sctx:int, cctx:int) -> int =
  endp <= start ? 0 :
  (let _ = (rr_w64(bctx, 0, buf) + rr_w64(bctx, 8, start) + rr_w64(bctx, 16, 0 - 1)) & 0 in
   let c1 = iterate(mr_last_slash_step, endp - start, bctx) in let ls = rr_r64(c1, 16) in
   let bs = ls >= 0 ? (ls + 1) : start in let blen = endp - bs in
   blen > 0 && blen < 159 ? mr_set_add_pre(hdr, buf, bs, blen, sctx, cctx) : 0);
/// Execute one iteration step for mr skip ws.
effect(mmap) fn mr_skip_ws_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 16) != 0 ? ctx :
  (let p = rr_r64(ctx, 8) in mr_is_ws(rr_ub(rr_r64(ctx, 0), p)) == 1 ? (let _ = rr_w64(ctx, 8, p + 1) in ctx) : (let _ = rr_w64(ctx, 16, 1) in ctx));
/// Helper function mr_skip_ws_pre handling mr skip ws pre.
effect(mmap) fn mr_skip_ws_pre(buf:int, pos:int, sz:int, wctx:int) -> int =
  pos >= sz ? sz :
  (let _ = (rr_w64(wctx, 0, buf) + rr_w64(wctx, 8, pos) + rr_w64(wctx, 16, 0)) & 0 in
   let maxn = (sz - pos) < 64 ? (sz - pos) : 64 in let c1 = iterate(mr_skip_ws_step, maxn, wctx) in rr_r64(c1, 8));
/// Execute one iteration step for mr parse int.
effect(mmap) fn mr_parse_int_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 24) != 0 ? ctx :
  (let p = rr_r64(ctx, 8) in let ch = rr_ub(rr_r64(ctx, 0), p) in
   mr_is_dig(ch) == 1 ? (let _ = rr_w64(ctx, 16, rr_r64(ctx, 16) * 10 + (ch - 48)) in let _1 = rr_w64(ctx, 8, p + 1) in ctx) : (let _ = rr_w64(ctx, 24, 1) in ctx));
/// Read or parse mr parse int pre.
effect(mmap) fn mr_parse_int_pre(buf:int, pos:int, sz:int, wctx:int) -> int =
  let p = mr_skip_ws_pre(buf, pos, sz, wctx) in p >= sz ? (0 - 1) :
  (mr_is_dig(rr_ub(buf, p)) == 0 ? (0 - 1) :
   (let maxn = (sz - p) < 20 ? (sz - p) : 20 in
    let _ = (rr_w64(wctx, 0, buf) + rr_w64(wctx, 8, p) + rr_w64(wctx, 16, 0) + rr_w64(wctx, 24, 0)) & 0 in
    let c1 = iterate(mr_parse_int_step, maxn, wctx) in rr_r64(c1, 16)));
/// Execute one iteration step for mr find quote.
effect(mmap) fn mr_find_quote_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 16) >= 0 ? ctx :
  (let p = rr_r64(ctx, 8) + i in rr_ub(rr_r64(ctx, 0), p) == 34 ? (let _ = rr_w64(ctx, 16, p) in ctx) : ctx);
/// Compare or query mr find quote pre.
effect(mmap) fn mr_find_quote_pre(buf:int, pos:int, sz:int, maxn:int, qctx:int) -> int =
  pos >= sz ? (0 - 1) :
  (let lim = (sz - pos) < maxn ? (sz - pos) : maxn in
   let _ = (rr_w64(qctx, 0, buf) + rr_w64(qctx, 8, pos) + rr_w64(qctx, 16, 0 - 1)) & 0 in
   let c1 = iterate(mr_find_quote_step, lim, qctx) in rr_r64(c1, 16));
/// Read or parse mr parse json str after key.
effect(mmap) fn mr_parse_json_str_after_key(buf:int, sz:int, after_key:int, wctx:int, out:int) -> int =
  let p0 = mr_skip_ws_pre(buf, after_key, sz, wctx) in (p0 >= sz || rr_ub(buf, p0) != 58) ? 0 :
  (let p1 = mr_skip_ws_pre(buf, p0 + 1, sz, wctx) in (p1 >= sz || rr_ub(buf, p1) != 34) ? 0 :
   (let qend = mr_find_quote_pre(buf, p1 + 1, sz, 512, wctx) in qend < 0 ? 0 :
    (let _ = (rr_w64(out, 0, p1 + 1) + rr_w64(out, 8, qend)) & 0 in 1)));
/// Execute one iteration step for mr hex64.
effect(mmap) fn mr_hex64_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 16) != 0 ? ctx :
  (mr_is_hex(rr_ub(rr_r64(ctx, 0), rr_r64(ctx, 8) + i)) == 0 ? (let _ = rr_w64(ctx, 16, 1) in ctx) : ctx);
/// Compare or query mr is hex64 pre.
effect(mmap) fn mr_is_hex64_pre(buf:int, pos:int, sz:int, hctx:int) -> int =
  (pos < 0 || pos + 64 > sz) ? 0 :
  (let _ = (rr_w64(hctx, 0, buf) + rr_w64(hctx, 8, pos) + rr_w64(hctx, 16, 0)) & 0 in
   let c1 = iterate(mr_hex64_step, 64, hctx) in rr_r64(c1, 16) == 0 ? 1 : 0);
/// Compare or query mr is hex n pre.
effect(mmap) fn mr_is_hex_n_pre(buf:int, pos:int, n:int, sz:int, hctx:int) -> int =
  (pos < 0 || pos + n > sz) ? 0 :
  (let _ = (rr_w64(hctx, 0, buf) + rr_w64(hctx, 8, pos) + rr_w64(hctx, 16, 0)) & 0 in
   let c1 = iterate(mr_hex64_step, n, hctx) in rr_r64(c1, 16) == 0 ? 1 : 0);
/// Read or parse mr load fixed aliases.
effect(mmap) fn mr_load_fixed_aliases(pset:int) -> int =
  let b = rr_mmap(64) in
  let _0 = (ms_fa0(b) + mr_set_add(pset, b, ms_fa0_len())) & 0 in
  let _1 = (ms_fa1(b) + mr_set_add(pset, b, ms_fa1_len())) & 0 in
  let _2 = (ms_fa2(b) + mr_set_add(pset, b, ms_fa2_len())) & 0 in
  let _3 = (ms_fa3(b) + mr_set_add(pset, b, ms_fa3_len())) & 0 in
  let _4 = (ms_fa4(b) + mr_set_add(pset, b, ms_fa4_len())) & 0 in
  let _5 = (ms_fa5(b) + mr_set_add(pset, b, ms_fa5_len())) & 0 in
  let _6 = (ms_fa6(b) + mr_set_add(pset, b, ms_fa6_len())) & 0 in
  let _7 = (ms_fa7(b) + mr_set_add(pset, b, ms_fa7_len())) & 0 in
  let _8 = (ms_fa8(b) + mr_set_add(pset, b, ms_fa8_len())) & 0 in
  let _9 = (ms_fa9(b) + mr_set_add(pset, b, ms_fa9_len())) & 0 in
  let _10 = (ms_fa10(b) + mr_set_add(pset, b, ms_fa10_len())) & 0 in 0;
/// Helper function mr_add_manifest_names handling mr add manifest names.
effect(mmap) fn mr_add_manifest_names(pset:int) -> int =
  // Python load_protected() adds only manifest/history dependencies, never these filenames themselves.
  pset & 0;
/// Run verification check for mr verify ret file.
effect(fstat, mmap) fn mr_verify_ret_file(root:int, rlen:int, name:int, nlen:int, exp_sz:int) -> int =
  let p = rr_mmap(512) in
  let _ = rr_copy(p, 0, root, rlen) in let _1 = rr_sb(p, rlen, 47) in
  let _2 = rr_copy(p, rlen + 1, name, nlen) in let _3 = rr_sb(p, rlen + 1 + nlen, 0) in
  let st = rr_mmap(256) in let r = mr_lstat(p, st) in r != 0 ? 0 :
  (let mode = rr_u32(st, 24) in let uid = rr_u32(st, 28) in let sz = rr_r64(st, 48) in
   ((mode & 61440) == 32768 && uid == 0 && (mode & 18) == 0 && sz == exp_sz) ? 1 : 0);
/// Execute one iteration step for mr ret file.
effect(fstat, mmap) fn mr_ret_file_step(ctx:int, i:int) -> int =
  let buf = rr_r64(ctx, 0) in let sz = rr_r64(ctx, 8) in let pos = rr_r64(ctx, 16) in pos >= sz ? ctx :
  (let kn = rr_r64(ctx, 72) in let ks = rr_r64(ctx, 80) in let kr = rr_r64(ctx, 88) in
   let fctx = rr_r64(ctx, 96) in let eqc = rr_r64(ctx, 104) in let wctx = rr_r64(ctx, 112) in let out = rr_r64(ctx, 120) in
   let pn = mr_find_pre(buf, sz, pos, kn, ms_k_name_len(), fctx, eqc) in
   pn < 0 ? (let _ = rr_w64(ctx, 16, sz) in ctx) :
   (let pr = mr_find_pre(buf, sz, pos, kr, ms_k_retain_len(), fctx, eqc) in
    let active0 = rr_r64(ctx, 64) in
    let active = (pr >= 0 && pr < pn) ?
      (let p0 = mr_skip_ws_pre(buf, pr + ms_k_retain_len(), sz, wctx) in
       (p0 < sz && rr_ub(buf, p0) == 58) ? (let ru = mr_parse_int_pre(buf, p0 + 1, sz, wctx) in ru > rr_r64(ctx, 24) ? 1 : 0) : 0) : active0 in
    let _a = rr_w64(ctx, 64, active) in
    let ok = mr_parse_json_str_after_key(buf, sz, pn + ms_k_name_len(), wctx, out) in
    let _p = rr_w64(ctx, 16, pn + ms_k_name_len() + 2) in
    ok == 0 ? ctx :
    (let ns = rr_r64(out, 0) in let ne = rr_r64(out, 8) in let nlen = ne - ns in
     (nlen <= 0 || nlen >= 159) ? ctx :
     (let _rn = mr_set_add_pre(rr_r64(ctx, 40), buf, ns, nlen, rr_r64(ctx, 128), rr_r64(ctx, 136)) in
      active == 0 ? ctx :
      (let ps = mr_find_pre(buf, sz, ne, ks, ms_k_size_len(), fctx, eqc) in ps < 0 ? ctx :
       (let ps0 = mr_skip_ws_pre(buf, ps + ms_k_size_len(), sz, wctx) in
        ((ps0 >= sz || rr_ub(buf, ps0) != 58) ? ctx :
         (let esz = mr_parse_int_pre(buf, ps0 + 1, sz, wctx) in esz <= 0 ? ctx :
          (let nb = rr_r64(ctx, 144) in let _cp = mr_copy_off_pre(nb, 0, buf, ns, nlen, rr_r64(ctx, 136)) in
           let _nul = rr_sb(nb, nlen, 0) in
           mr_verify_ret_file(rr_r64(ctx, 48), rr_r64(ctx, 56), nb, nlen, esz) == 1 ?
             (let _ap = mr_set_add_pre(rr_r64(ctx, 32), nb, 0, nlen, rr_r64(ctx, 128), rr_r64(ctx, 136)) in ctx) : ctx)))))))));
/// Helper function ms_k_gen_at handling ms k gen at.
effect(mmap) fn ms_k_gen_at(p:int) -> int = (rr_s64(p, 0, 8386109761109976866) + rr_sb(p,8,101) + rr_sb(p,9,100) + rr_sb(p,10,95) + rr_sb(p,11,97) + rr_sb(p,12,116) + rr_sb(p,13,34) + rr_sb(p,14,0)) & 0;
/// Helper function ms_k_gen_at_len handling ms k gen at len.
fn ms_k_gen_at_len() -> int = 14;
/// Helper function ms_k_exp_at handling ms k exp at.
effect(mmap) fn ms_k_exp_at(p:int) -> int = (rr_s64(p, 0, 8315178084193559842) + rr_sb(p,8,95) + rr_sb(p,9,97) + rr_sb(p,10,116) + rr_sb(p,11,34) + rr_sb(p,12,0)) & 0;
/// Helper function ms_k_exp_at_len handling ms k exp at len.
fn ms_k_exp_at_len() -> int = 12;
/// Helper function ms_k_sync_at handling ms k sync at.
effect(mmap) fn ms_k_sync_at(p:int) -> int = (rr_s64(p, 0, 6874009749498589986) + rr_s64(p, 8, 2482716356905957747) + rr_sb(p,16,0)) & 0;
/// Helper function ms_k_sync_at_len handling ms k sync at len.
fn ms_k_sync_at_len() -> int = 16;
/// Parse an integer epoch field from a JSON buffer, returning -1 if missing or invalid.
effect(mmap) fn mr_read_json_epoch(buf:int, sz:int, key:int, klen:int, fctx:int, eqc:int, wctx:int) -> int =
  let p = mr_find_pre(buf, sz, 0, key, klen, fctx, eqc) in p < 0 ? (0 - 1) :
  (let p0 = mr_skip_ws_pre(buf, p + klen, sz, wctx) in
   (p0 >= sz || rr_ub(buf, p0) != 58) ? (0 - 1) :
   mr_parse_int_pre(buf, p0 + 1, sz, wctx));
/// Fail-closed freshness check matching Python candidate_retention_refs (skew=300, max_ttl=86400).
fn mr_check_retention_time(gen:int, exp:int, sync:int, now:int) -> int =
  (gen <= 0 || exp <= 0 || sync <= 0) ? 0 :
  ((gen > now + 300 || exp <= now || exp <= gen || (exp - gen) > 86700 || sync > gen + 300) ? 0 : 1);
/// Read or parse mr load retention json.
effect(openat, fstat, read, close, mmap) fn mr_load_retention_json(root:int, rlen:int, pset:int, rset:int, now:int) -> int =
  let suf = rr_mmap(64) in let _s = ms_rel_ret(suf) in let path = rr_join(root, rlen, suf, ms_rel_ret_len()) in
  let buf = rr_mmap(1048576) in let sz = mr_read_file(path, buf, 1048576) in sz <= 0 ? 0 :
  (let kn = rr_mmap(32) in let _1 = ms_k_name(kn) in let ks = rr_mmap(32) in let _2 = ms_k_size(ks) in
   let kr = rr_mmap(32) in let _3 = ms_k_retain(kr) in let ctx = rr_mmap(160) in
   let _ = (rr_w64(ctx, 0, buf) + rr_w64(ctx, 8, sz) + rr_w64(ctx, 16, 0) + rr_w64(ctx, 24, now) +
            rr_w64(ctx, 32, pset) + rr_w64(ctx, 40, rset) + rr_w64(ctx, 48, root) + rr_w64(ctx, 56, rlen) +
            rr_w64(ctx, 64, 0) + rr_w64(ctx, 72, kn) + rr_w64(ctx, 80, ks) + rr_w64(ctx, 88, kr) +
            rr_w64(ctx, 96, rr_mmap(64)) + rr_w64(ctx, 104, rr_mmap(48)) + rr_w64(ctx, 112, rr_mmap(48)) +
            rr_w64(ctx, 120, rr_mmap(32)) + rr_w64(ctx, 128, rr_mmap(48)) + rr_w64(ctx, 136, rr_mmap(32)) +
            rr_w64(ctx, 144, rr_mmap(192))) & 0 in
   let kg = rr_mmap(32) in let _kg = ms_k_gen_at(kg) in
   let ke = rr_mmap(32) in let _ke = ms_k_exp_at(ke) in
   let ky = rr_mmap(32) in let _ky = ms_k_sync_at(ky) in
   let gen = mr_read_json_epoch(buf, sz, kg, ms_k_gen_at_len(), rr_r64(ctx, 96), rr_r64(ctx, 104), rr_r64(ctx, 112)) in
   let exp = mr_read_json_epoch(buf, sz, ke, ms_k_exp_at_len(), rr_r64(ctx, 96), rr_r64(ctx, 104), rr_r64(ctx, 112)) in
   let sync = mr_read_json_epoch(buf, sz, ky, ms_k_sync_at_len(), rr_r64(ctx, 96), rr_r64(ctx, 104), rr_r64(ctx, 112)) in
   mr_check_retention_time(gen, exp, sync, now) == 0 ? 0 :
   (let _run = iterate(mr_ret_file_step, 512, ctx) in 1));
/// Read or parse mr load one manifest.
effect(openat, fstat, read, close, mmap) fn mr_load_one_manifest(root:int, rlen:int, mname:int, mlen:int, pset:int, abiset:int, w:int) -> int =
  let buf = rr_r64(w, 0) in let fctx = rr_r64(w, 8) in let eqc = rr_r64(w, 16) in
  let wctx = rr_r64(w, 24) in let out = rr_r64(w, 32) in let bctx = rr_r64(w, 40) in
  let sctx = rr_r64(w, 48) in let cctx = rr_r64(w, 56) in let lc = rr_r64(w, 64) in
  let p = rr_mmap(512) in let _0 = rr_copy(p, 0, root, rlen) in let _1 = rr_sb(p, rlen, 47) in
  let _2 = rr_copy(p, rlen + 1, mname, mlen) in let _3 = rr_sb(p, rlen + 1 + mlen, 0) in
  let sz = mr_read_file(p, buf, 131072) in sz <= 0 ? 0 :
  (let ku = rr_mmap(16) in let _ku = ms_k_url(ku) in
   let pu = mr_find_pre(buf, sz, 0, ku, ms_k_url_len(), fctx, eqc) in
   let _u = pu < 0 ? 0 : (mr_parse_json_str_after_key(buf, sz, pu + ms_k_url_len(), wctx, out) == 1 ? mr_add_basename_pre(pset, buf, rr_r64(out, 0), rr_r64(out, 8), bctx, sctx, cctx) : 0) in
   let kb = rr_mmap(16) in let _kb = ms_k_build(kb) in let ks = rr_mmap(16) in let _ks = ms_k_sha256(ks) in
   let pb = mr_find_pre(buf, sz, 0, kb, ms_k_build_len(), fctx, eqc) in
   let ps = mr_find_pre(buf, sz, 0, ks, ms_k_sha256_len(), fctx, eqc) in
   (pb < 0 || ps < 0) ? 1 :
   (let pb0 = mr_skip_ws_pre(buf, pb + ms_k_build_len(), sz, wctx) in
    let bval = (pb0 < sz && rr_ub(buf, pb0) == 58) ? mr_parse_int_pre(buf, pb0 + 1, sz, wctx) : (0 - 1) in
    let sok = mr_parse_json_str_after_key(buf, sz, ps + ms_k_sha256_len(), wctx, out) in
    (bval < 0 || sok == 0 || (rr_r64(out, 8) - rr_r64(out, 0)) != 64) ? 1 :
    (let pfx = rr_mmap(160) in let ab = rr_mmap(32) in let _ab = ms_abi_pfx(ab) in
     let o0 = mr_put_bytes(pfx, 0, ab, ms_abi_pfx_len()) in let o1 = mr_put_dec(pfx, o0, bval) in
     let _d1 = rr_sb(pfx, o1, 45) in let o2 = mr_copy_low(pfx, o1 + 1, buf, rr_r64(out, 0), 64, lc) in
     let _d2 = rr_sb(pfx, o2, 45) in let _nul = rr_sb(pfx, o2 + 1, 0) in
     let _add = mr_set_add_pre(abiset, pfx, 0, o2 + 1, sctx, cctx) in 1)));
/// Execute one iteration step for mr html attr.
effect(mmap) fn mr_html_attr_step(ctx:int, i:int) -> int =
  let buf = rr_r64(ctx, 0) in let sz = rr_r64(ctx, 8) in let pos = rr_r64(ctx, 16) in pos >= sz ? ctx :
  (let p = mr_find_pre(buf, sz, pos, rr_r64(ctx, 24), rr_r64(ctx, 32), rr_r64(ctx, 48), rr_r64(ctx, 56)) in
   p < 0 ? (let _ = rr_w64(ctx, 16, sz) in ctx) :
   (let qpos = p + rr_r64(ctx, 32) in let _adv = rr_w64(ctx, 16, qpos + 1) in qpos >= sz ? ctx :
    (let q = rr_ub(buf, qpos) in (q != 34 && q != 39) ? ctx :
     (let vstart = qpos + 1 in let vend = mr_find_quote_pre(buf, vstart, sz, 512, rr_r64(ctx, 88)) in
      (q == 34 && vend > vstart) ? (let _ab = mr_add_basename_pre(rr_r64(ctx, 40), buf, vstart, vend, rr_r64(ctx, 64), rr_r64(ctx, 72), rr_r64(ctx, 80)) in let _a2 = rr_w64(ctx, 16, vend + 1) in ctx) : ctx))));
/// Read or parse mr load index html.
effect(openat, fstat, read, close, mmap) fn mr_load_index_html(root:int, rlen:int, pset:int) -> int =
  let suf = rr_mmap(32) in let _s = ms_idx_html(suf) in let path = rr_join(root, rlen, suf, ms_idx_html_len()) in
  let buf = rr_mmap(524288) in let sz = mr_read_file(path, buf, 524288) in sz <= 0 ? 0 :
  (let ctx = rr_mmap(128) in let kh = rr_mmap(32) in let _kh = ms_k_href(kh) in
   let ks = rr_mmap(32) in let _ks = ms_k_src(ks) in let kp = rr_mmap(32) in let _kp = ms_k_perma(kp) in
   let _0 = (rr_w64(ctx, 0, buf) + rr_w64(ctx, 8, sz) + rr_w64(ctx, 16, 0) + rr_w64(ctx, 24, kh) + rr_w64(ctx, 32, ms_k_href_len()) + rr_w64(ctx, 40, pset) + rr_w64(ctx, 48, rr_mmap(64)) + rr_w64(ctx, 56, rr_mmap(48)) + rr_w64(ctx, 64, rr_mmap(32)) + rr_w64(ctx, 72, rr_mmap(48)) + rr_w64(ctx, 80, rr_mmap(32)) + rr_w64(ctx, 88, rr_mmap(32))) & 0 in
   let _r1 = iterate(mr_html_attr_step, 128, ctx) in
   let _1 = (rr_w64(ctx, 16, 0) + rr_w64(ctx, 24, ks) + rr_w64(ctx, 32, ms_k_src_len())) & 0 in
   let _r2 = iterate(mr_html_attr_step, 64, ctx) in
   let _2 = (rr_w64(ctx, 16, 0) + rr_w64(ctx, 24, kp) + rr_w64(ctx, 32, ms_k_perma_len())) & 0 in
   let _r3 = iterate(mr_html_attr_step, 64, ctx) in 1);
/// Execute one iteration step for mr dev scan.
effect(mmap) fn mr_dev_scan_step(ctx:int, i:int) -> int =
  let buf = rr_r64(ctx, 0) in let c0 = rr_ub(buf, i) in (c0 != 34 && c0 != 47) ? ctx :
  (let sz = rr_r64(ctx, 8) in
   c0 == 34 ?
     ((i + 17 >= sz || rr_ub(buf, i + 1) != 97) ? ctx :
      (mr_eq_pre(rr_r64(ctx, 40), buf, i, rr_r64(ctx, 24), 0, ms_k_art_sha_len()) == 0 ? ctx :
       (let out = rr_r64(ctx, 56) in let ok = mr_parse_json_str_after_key(buf, sz, i + ms_k_art_sha_len(), rr_r64(ctx, 48), out) in
        ok == 0 ? ctx :
        (let s = rr_r64(out, 0) in let e = rr_r64(out, 8) in
         (e - s != 64 || mr_is_hex64_pre(buf, s, sz, rr_r64(ctx, 64)) == 0) ? ctx :
         (let tn = rr_r64(ctx, 96) in
          let _lo = mr_copy_low(tn, 0, buf, s, 64, rr_r64(ctx, 72)) in
          let _a = mr_copy_off_pre(tn, 64, rr_r64(ctx, 104), 0, 4, rr_r64(ctx, 88)) in
          let _na = rr_sb(tn, 68, 0) in
          let _add1 = mr_set_add_pre(rr_r64(ctx, 16), tn, 0, 68, rr_r64(ctx, 80), rr_r64(ctx, 88)) in
          let _d = mr_copy_off_pre(tn, 64, rr_r64(ctx, 112), 0, 4, rr_r64(ctx, 88)) in
          let _add2 = mr_set_add_pre(rr_r64(ctx, 16), tn, 0, 68, rr_r64(ctx, 80), rr_r64(ctx, 88)) in ctx))))) :
     ((i + 16 >= sz || rr_ub(buf, i + 1) != 100) ? ctx :
      (mr_eq_pre(rr_r64(ctx, 40), buf, i, rr_r64(ctx, 32), 0, ms_dev_art_len()) == 0 ? ctx :
       (let qend = mr_find_quote_pre(buf, i + ms_dev_art_len(), sz, 256, rr_r64(ctx, 48)) in
        qend <= i + ms_dev_art_len() ? ctx :
        (let _ab = mr_add_basename_pre(rr_r64(ctx, 16), buf, i + ms_dev_art_len(), qend, rr_r64(ctx, 120), rr_r64(ctx, 80), rr_r64(ctx, 88)) in ctx)))));
/// Low-level syscall helper for mr load dev state refs.
effect(openat, fstat, read, close, mmap) fn mr_load_dev_state_refs(path:int, pset:int) -> int =
  let buf = rr_mmap(16777216) in let sz = mr_read_file(path, buf, 16777216) in sz <= 0 ? 0 :
  (let ksha = rr_mmap(32) in let _ks = ms_k_art_sha(ksha) in let kdev = rr_mmap(32) in let _kd = ms_dev_art(kdev) in
   let eapk = rr_mmap(16) in let _ea = ms_apk_ext(eapk) in let edex = rr_mmap(16) in let _ed = ms_dex_ext(edex) in
   let ctx = rr_mmap(128) in
   let _ = (rr_w64(ctx, 0, buf) + rr_w64(ctx, 8, sz) + rr_w64(ctx, 16, pset) + rr_w64(ctx, 24, ksha) +
            rr_w64(ctx, 32, kdev) + rr_w64(ctx, 40, rr_mmap(48)) + rr_w64(ctx, 48, rr_mmap(48)) +
            rr_w64(ctx, 56, rr_mmap(32)) + rr_w64(ctx, 64, rr_mmap(32)) + rr_w64(ctx, 72, rr_mmap(32)) +
            rr_w64(ctx, 80, rr_mmap(48)) + rr_w64(ctx, 88, rr_mmap(32)) + rr_w64(ctx, 96, rr_mmap(128)) +
            rr_w64(ctx, 104, eapk) + rr_w64(ctx, 112, edex) + rr_w64(ctx, 120, rr_mmap(32))) & 0 in
   let _run = iterate(mr_dev_scan_step, sz, ctx) in 1);
/// Execute one iteration step for mr abi match.
effect(mmap) fn mr_abi_match_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 24) != 0 ? ctx :
  (let hdr = rr_r64(ctx, 0) in let data = rr_r64(hdr, 0) in let eoff = i * 160 in
   let plen = rr_strlen(data + eoff, 159) in let nlen = rr_r64(ctx, 16) in
   (plen <= 0 || nlen < plen) ? ctx :
   (mr_eq_pre(rr_r64(ctx, 32), rr_r64(ctx, 8), 0, data, eoff, plen) == 1 ? (let _ = rr_w64(ctx, 24, 1) in ctx) : ctx));
/// Compare or query mr matches abi prefix.
effect(mmap) fn mr_matches_abi_prefix(abiset:int, name:int, nlen:int, eqc:int) -> int =
  let cnt = rr_r64(abiset, 8) in cnt <= 0 ? 0 :
  (let ctx = rr_mmap(48) in
   let _ = (rr_w64(ctx, 0, abiset) + rr_w64(ctx, 8, name) + rr_w64(ctx, 16, nlen) + rr_w64(ctx, 24, 0) + rr_w64(ctx, 32, eqc)) & 0 in
   let c1 = iterate(mr_abi_match_step, cnt, ctx) in rr_r64(c1, 24));
/// Execute one iteration step for mr dent.
effect(openat, fstat, read, close, mmap) fn mr_dent_step(ctx:int, i:int) -> int =
  let off = rr_r64(ctx, 16) in let nread = rr_r64(ctx, 8) in off >= nread ? ctx :
  (let dbuf = rr_r64(ctx, 0) in let reclen = rr_ub(dbuf, off + 16) | (rr_ub(dbuf, off + 17) << 8) in
   let _adv = rr_w64(ctx, 16, reclen > 0 ? (off + reclen) : nread) in
   let name = dbuf + off + 19 in let nlen = rr_strlen(name, 200) in (nlen <= 0 || nlen >= 159) ? ctx :
   (let cpfx = rr_r64(ctx, 40) in let ejson = rr_r64(ctx, 48) in
    let is_canary = (nlen == 54 && mr_eq_pre(rr_r64(ctx, 56), name, 0, cpfx, 0, 29) == 1 &&
      mr_is_hex_n_pre(name, 29, 20, nlen, rr_r64(ctx, 64)) == 1 && mr_eq_pre(rr_r64(ctx, 56), name, 49, ejson, 0, 5) == 1) ? 1 : 0 in
    is_canary == 1 ? ctx :
      ((nlen > 20 && mr_eq_pre(rr_r64(ctx, 56), name, nlen - 5, ejson, 0, 5) == 1 &&
        mr_matches_abi_prefix(rr_r64(ctx, 32), name, nlen, rr_r64(ctx, 56)) == 1) ?
          (let root = rr_r64(ctx, 88) in let rlen = rr_r64(ctx, 96) in
           let pbuf = rr_r64(ctx, 120) in let jbuf = rr_r64(ctx, 128) in
           let ku = rr_r64(ctx, 136) in let _ku = ms_k_url(ku) in
           let _p0 = rr_copy(pbuf, 0, root, rlen) in let _p1 = rr_sb(pbuf, rlen, 47) in
           let _p2 = rr_copy(pbuf, rlen + 1, name, nlen) in let _p3 = rr_sb(pbuf, rlen + 1 + nlen, 0) in
           let jsz = mr_read_file(pbuf, jbuf, 16384) in
           jsz <= 0 ? ctx :
             (let pu = mr_find_pre(jbuf, jsz, 0, ku, ms_k_url_len(), rr_r64(ctx, 144), rr_r64(ctx, 56)) in
              pu < 0 ? ctx :
                (let out = rr_r64(ctx, 152) in
                 mr_parse_json_str_after_key(jbuf, jsz, pu + ms_k_url_len(), rr_r64(ctx, 160), out) == 1 ?
                   (let _ab = mr_add_basename_pre(rr_r64(ctx, 24), jbuf, rr_r64(out, 0), rr_r64(out, 8), rr_r64(ctx, 168), rr_r64(ctx, 72), rr_r64(ctx, 80)) in ctx) : ctx))) : ctx)));
/// Execute one iteration step for mr scan batch.
effect(openat, fstat, read, close, mmap) fn mr_scan_batch_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 104) != 0 ? ctx :
  (let fd = rr_r64(ctx, 112) in let dbuf = rr_r64(ctx, 0) in let n = mr_getdents64(fd, dbuf, 65536) in
   n <= 0 ? (let _d = rr_w64(ctx, 104, 1) in ctx) :
   (let _r = rr_w64(ctx, 8, n) in let _o = rr_w64(ctx, 16, 0) in iterate(mr_dent_step, 4096, ctx)));
/// Helper function mr_scan_root_sidecars handling mr scan root sidecars.
effect(openat, fstat, read, close, mmap) fn mr_scan_root_sidecars(root:int, rlen:int, pset:int, abiset:int) -> int =
  let fd = rr_openat(0 - 100, root, 196608, 0) in fd < 0 ? 0 :
  (let dbuf = rr_mmap(65536) in let cpfx = rr_mmap(64) in let _cp = ms_canary_pfx(cpfx) in
   let ejson = rr_mmap(16) in let _ej = ms_json_ext(ejson) in let ctx = rr_mmap(192) in
   let _ = (rr_w64(ctx, 0, dbuf) + rr_w64(ctx, 8, 0) + rr_w64(ctx, 16, 0) + rr_w64(ctx, 24, pset) +
            rr_w64(ctx, 32, abiset) + rr_w64(ctx, 40, cpfx) + rr_w64(ctx, 48, ejson) + rr_w64(ctx, 56, rr_mmap(48)) +
            rr_w64(ctx, 64, rr_mmap(32)) + rr_w64(ctx, 72, rr_mmap(48)) + rr_w64(ctx, 80, rr_mmap(32)) +
            rr_w64(ctx, 88, root) + rr_w64(ctx, 96, rlen) +
            rr_w64(ctx, 104, 0) + rr_w64(ctx, 112, fd) +
            rr_w64(ctx, 120, rr_mmap(512)) + rr_w64(ctx, 128, rr_mmap(16384)) +
            rr_w64(ctx, 136, rr_mmap(16)) + rr_w64(ctx, 144, rr_mmap(64)) +
            rr_w64(ctx, 152, rr_mmap(32)) + rr_w64(ctx, 160, rr_mmap(48)) +
            rr_w64(ctx, 168, rr_mmap(32))) & 0 in
   let _run = iterate(mr_scan_batch_step, 64, ctx) in let _cl = rr_close(fd) in 1);
/// Format and emit mr emit json to stdout.
effect(write, mmap) fn mr_emit_json(fd:int, root:int, rlen:int, prot_cnt:int, rec_cnt:int, kept_cnt:int) -> int =
  let out = rr_mmap(1024) in let t = rr_mmap(256) in
  let _0 = ms_j_head(t) in let o0 = mr_put_bytes(out, 0, t, ms_j_head_len()) in
  let o1 = mr_put_dec(out, o0, kept_cnt) in
  let _1 = ms_j_mid1(t) in let o2 = mr_put_bytes(out, o1, t, ms_j_mid1_len()) in
  let o3 = mr_put_dec(out, o2, prot_cnt) in
  let _2 = ms_j_mid2(t) in let o4 = mr_put_bytes(out, o3, t, ms_j_mid2_len()) in
  let o5 = mr_put_dec(out, o4, rec_cnt) in
  let _3 = ms_j_mid3(t) in let o6 = mr_put_bytes(out, o5, t, ms_j_mid3_len()) in
  let o7 = mr_put_bytes(out, o6, root, rlen) in
  let _4 = ms_j_tail(t) in let o8 = mr_put_bytes(out, o7, t, ms_j_tail_len()) in
  rr_write(fd, out, o8);
/// Helper function mr_run_dry handling mr run dry.
effect(openat, fstat, read, write, close, clock_gettime, mmap) fn mr_run_dry(root:int) -> int =
  let rlen = rr_strlen(root, 400) in (rlen <= 0 || rlen > 380) ? 2 :
  (let pset = mr_set_new(1024) in let rset = mr_set_new(512) in let abiset = mr_set_new(64) in
   let now = mr_now_sec() in let _fa = mr_load_fixed_aliases(pset) in
   let _am = mr_add_manifest_names(pset) in let _rj = mr_load_retention_json(root, rlen, pset, rset, now) in
   let w = rr_mmap(80) in
   let _w0 = (rr_w64(w, 0, rr_mmap(131072)) + rr_w64(w, 8, rr_mmap(64)) + rr_w64(w, 16, rr_mmap(48)) +
              rr_w64(w, 24, rr_mmap(48)) + rr_w64(w, 32, rr_mmap(32)) + rr_w64(w, 40, rr_mmap(32)) +
              rr_w64(w, 48, rr_mmap(48)) + rr_w64(w, 56, rr_mmap(32)) + rr_w64(w, 64, rr_mmap(32))) & 0 in
   let mn = rr_mmap(64) in
   let _m0 = (ms_mf0(mn) + mr_load_one_manifest(root, rlen, mn, ms_mf0_len(), pset, abiset, w)) & 0 in
   let _m1 = (ms_mf1(mn) + mr_load_one_manifest(root, rlen, mn, ms_mf1_len(), pset, abiset, w)) & 0 in
   let _m2 = (ms_mf2(mn) + mr_load_one_manifest(root, rlen, mn, ms_mf2_len(), pset, abiset, w)) & 0 in
   let _m3 = (ms_mf3(mn) + mr_load_one_manifest(root, rlen, mn, ms_mf3_len(), pset, abiset, w)) & 0 in
   let _m4 = (ms_mf4(mn) + mr_load_one_manifest(root, rlen, mn, ms_mf4_len(), pset, abiset, w)) & 0 in
   let _m5 = (ms_mf5(mn) + mr_load_one_manifest(root, rlen, mn, ms_mf5_len(), pset, abiset, w)) & 0 in
   let _sc = mr_scan_root_sidecars(root, rlen, pset, abiset) in
   let _ix = mr_load_index_html(root, rlen, pset) in
   let ds = rr_mmap(64) in let _ds = ms_dev_state(ds) in let _dv = mr_load_dev_state_refs(ds, pset) in
   let pcnt = rr_r64(pset, 8) in let rcnt = rr_r64(rset, 8) in
   let _em = mr_emit_json(1, root, rlen, pcnt, rcnt, rcnt) in 0);
/// Run verification check for mr selftest.
effect(write, mmap) fn mr_selftest() -> int =
  let b = rr_mmap(64) in
  let t1 = mr_is_hex(48) == 1 && mr_is_hex(102) == 1 && mr_is_hex(103) == 0 ? 1 : 0 in
  let t2 = mr_is_dig(57) == 1 && mr_is_dig(65) == 0 ? 1 : 0 in
  let t3 = mr_low(65) == 97 && mr_low(97) == 97 ? 1 : 0 in
  let _fa0 = ms_fa0(b) in
  let t4 = mr_eq(b, 0, b, 0, ms_fa0_len()) == 1 ? 1 : 0 in
  let t5 = mr_find(b, ms_fa0_len(), 0, b, 3) == 0 ? 1 : 0 in
  let ps = mr_set_new(32) in
  let _a1 = mr_set_add(ps, b, ms_fa0_len()) in let _a2 = mr_set_add(ps, b, ms_fa0_len()) in
  let t6 = rr_r64(ps, 8) == 1 ? 1 : 0 in
  let t7 = mr_set_has(ps, b, ms_fa0_len()) == 1 ? 1 : 0 in
  let _d1 = mr_load_fixed_aliases(ps) in
  let t8 = rr_r64(ps, 8) == 11 ? 1 : 0 in
  let dec = rr_mmap(32) in let dl = mr_put_dec(dec, 0, 12345) in
  let t9 = dl == 5 && rr_ub(dec, 0) == 49 && rr_ub(dec, 4) == 53 ? 1 : 0 in
  let wctx = rr_mmap(48) in
  let t10 = mr_parse_int_pre(dec, 0, 5, wctx) == 12345 ? 1 : 0 in
  let h64 = rr_mmap(80) in let _h = rr_copy(h64, 0, b, 0) in
  let t11 = mr_is_hex64_pre(h64, 0, 64, wctx) == 0 ? 1 : 0 in
  let _m1 = mr_add_manifest_names(ps) in
  let t12 = rr_r64(ps, 8) == 11 ? 1 : 0 in
  let tnow = 1798330000 in
  let t13 = (mr_check_retention_time(tnow - 60, tnow + 3600, tnow - 120, tnow) == 1 &&
             mr_check_retention_time(tnow - 3600, tnow - 1, tnow - 3700, tnow) == 0 &&
             mr_check_retention_time(tnow + 301, tnow + 3600, tnow, tnow) == 0 &&
             mr_check_retention_time(tnow, tnow + 86701, tnow, tnow) == 0 &&
             mr_check_retention_time(tnow, tnow + 3600, tnow + 301, tnow) == 0) ? 1 : 0 in
  let sum = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12 + t13 in
  sum == 13 ?
    (let m = rr_mmap(64) in let _ = ms_st_pass(m) in let _w = rr_write(1, m, ms_st_pass_len()) in 0) :
    (let m = rr_mmap(64) in let _ = ms_st_fail(m) in let _w = rr_write(2, m, ms_st_fail_len()) in 1);
/// Helper function mr_bad_args handling mr bad args.
effect(write, mmap) fn mr_bad_args() -> int =
  let m = rr_mmap(64) in let _ = ms_usage(m) in let _w = rr_write(2, m, ms_usage_len()) in 64;
/// Execute one iteration step for mr parse arg.
effect(mmap) fn mr_parse_arg_step(ctx:int, i:int) -> int =
  rr_r64(ctx, 24) != 0 ? ctx :
  (rr_r64(ctx, 32) != 0 ? (let _s = rr_w64(ctx, 32, 0) in ctx) :
   (let idx = i + 2 in let ac = rr_r64(ctx, 40) in idx >= ac ? ctx :
    (let arg = cli_argv_ptr(idx) in
     rr_streq(arg, rr_r64(ctx, 48), ms_flag_dry_len()) == 1 ?
       (rr_r64(ctx, 0) != 0 ? (let _e = rr_w64(ctx, 24, 1) in ctx) : (let _d = rr_w64(ctx, 0, 1) in ctx)) :
     (rr_streq(arg, rr_r64(ctx, 56), ms_flag_root_len()) == 1 ?
       ((rr_r64(ctx, 8) != 0 || idx + 1 >= ac) ?
          (let _e = rr_w64(ctx, 24, 1) in ctx) :
          (let _r = rr_w64(ctx, 8, 1) in let _p = rr_w64(ctx, 16, cli_argv_ptr(idx + 1)) in let _sk = rr_w64(ctx, 32, 1) in ctx)) :
      (let _e = rr_w64(ctx, 24, 1) in ctx)))));
/// Helper function mr_cli_retention handling mr cli retention.
effect(openat, fstat, read, write, close, clock_gettime, mmap) fn mr_cli_retention(ac:int) -> int =
  let fdry = rr_mmap(32) in let _fd = ms_flag_dry(fdry) in
  let froot = rr_mmap(32) in let _fr = ms_flag_root(froot) in
  let fapp = rr_mmap(32) in let _fa = ms_flag_apply(fapp) in
  let defr = rr_mmap(64) in let _dr = s_def_dir(defr) in
  let ctx = rr_mmap(80) in
  let _ = (rr_w64(ctx, 0, 0) + rr_w64(ctx, 8, 0) + rr_w64(ctx, 16, defr) + rr_w64(ctx, 24, 0) +
           rr_w64(ctx, 32, 0) + rr_w64(ctx, 40, ac) + rr_w64(ctx, 48, fdry) + rr_w64(ctx, 56, froot) + rr_w64(ctx, 64, fapp)) & 0 in
  let c1 = iterate(mr_parse_arg_step, ac - 2, ctx) in
  (rr_r64(c1, 24) != 0 || rr_r64(c1, 0) != 1) ? mr_bad_args() : mr_run_dry(rr_r64(c1, 16));
/// Entry point for myvpn_retention_rollback_rotate CLI.
effect(openat, fstat, read, write, fsync, rename, close, clock_gettime, mmap) fn main() -> int =
  let ac = cli_argc() in
  ac == 1 ? (let d = rr_mmap(64) in let _ = s_def_dir(d) in rr_rotate_dir(d)) :
  (let a1 = cli_argv_ptr(1) in let f_rst = rr_mmap(64) in let _1 = ms_flag_ret_st(f_rst) in
   (ac == 2 && rr_streq(a1, f_rst, ms_flag_ret_st_len()) == 1) ? mr_selftest() :
   (let f_ret = rr_mmap(64) in let _2 = ms_flag_ret(f_ret) in
    rr_streq(a1, f_ret, ms_flag_ret_len()) == 1 ? mr_cli_retention(ac) :
    (ac == 2 ? (let sp = rr_mmap(32) in let _3 = s_flag_st(sp) in rr_streq(a1, sp, s_flag_st_len()) == 1 ? rr_selftest() : mr_bad_args()) :
     (ac == 3 ? (let dp = rr_mmap(32) in let _4 = s_flag_dir(dp) in rr_streq(a1, dp, s_flag_dir_len()) == 1 ? rr_rotate_dir(cli_argv_ptr(2)) : mr_bad_args()) :
      mr_bad_args()))));
