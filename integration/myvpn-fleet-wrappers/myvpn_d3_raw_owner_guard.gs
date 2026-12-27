// MYVPN-FLEET-WRAPPERS-B3-ZERO-LIBC-CUTOVER (salts=135821..135840)
// Pure-GS zero-libc owner marker & health JSON guard for de3:myvpn-d3-raw-reconcile.service.
// Verifies /etc/myvpn/d3-standby-owner (O_NOFOLLOW, S_ISREG, exact 139B match) and
// /var/lib/myvpn/d3-raw-health.json (O_NOFOLLOW, S_ISREG, schema, ok:true, updated_at <= 600s).
// Exit: 0=OK, 1=policy/freshness/selftest fail, 2=io/arg/symlink error.

/// Returns the unique build salt for myvpn_d3_raw_owner_guard.
fn fw_d3_raw_owner_guard_salt() -> int = 135821;

/// Opens a file read-only with O_NOFOLLOW.
effect(openat)        fn og_open_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Invokes fstat on an open file descriptor.
effect(fstat)         fn og_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Reads bytes from an open file descriptor into a buffer.
effect(read)          fn og_read(fd:int, b:int, n:int) -> int = sys_read(fd, b, n);
/// Writes bytes from a buffer to an open file descriptor.
effect(write)         fn og_write(fd:int, b:int, n:int) -> int = sys_write(fd, b, n);
/// Closes an open file descriptor.
effect(close)         fn og_close(fd:int) -> int = sys_close(fd);
/// Reads the current wall-clock time via clock_gettime.
effect(clock_gettime) fn og_clock_rt(ts:int) -> int = sys_clock_gettime(0, ts);
/// Allocates an anonymous read-write memory mapping.
effect(mmap)          fn og_mmap(n:int) -> int = sys_mmap_rw(n);

/// Reads an unsigned byte from raw memory at offset o.
effect(mmap) fn og_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Writes a single byte value v to raw memory at offset o.
effect(mmap) fn og_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Reads a 64-bit unsigned integer from raw memory at offset o.
effect(mmap) fn og_r64(p:int, o:int) -> int = buf_u64(p, o);
/// Reads a 32-bit unsigned integer from raw memory at offset o.
effect(mmap) fn og_u32(p:int, o:int) -> int =
  og_ub(p, o) | (og_ub(p, o + 1) << 8) | (og_ub(p, o + 2) << 16) | (og_ub(p, o + 3) << 24);
/// Writes a 64-bit unsigned integer v to raw memory at offset o.
effect(mmap) fn og_w64(p:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(p, o + 0, v & 255) in let _1 = buf_set_byte(p, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(p, o + 2, (v >> 16) & 255) in let _3 = buf_set_byte(p, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(p, o + 4, (v >> 32) & 255) in let _5 = buf_set_byte(p, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(p, o + 6, (v >> 48) & 255) in let _7 = buf_set_byte(p, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

/// Writes the canonical owner state file path into the buffer.
effect(mmap) fn s_owner_path(p:int) -> int = ((buf_set_u64(p,0,8536974618956948783)&0) + (buf_set_u64(p,8,8391100229468778096)&0) + (buf_set_u64(p,16,8606147412293348961)&0) + og_sb(p,24,110) + og_sb(p,25,101) + og_sb(p,26,114) + og_sb(p,27,0)) & 0;
/// Returns the length of the canonical owner state file path.
fn s_owner_path_len() -> int = 27;

/// Writes the expected owner identifier literal into the buffer.
effect(mmap) fn s_owner_exp(p:int) -> int = ((buf_set_u64(p,0,8740710013333305199)&0) + (buf_set_u64(p,8,7308338830905331798)&0) + (buf_set_u64(p,16,3276194396947833917)&0) + (buf_set_u64(p,24,7953766454945673064)&0) + (buf_set_u64(p,32,8029462263653556836)&0) + (buf_set_u64(p,40,8030867479626738030)&0) + (buf_set_u64(p,48,3622376505774142069)&0) + (buf_set_u64(p,56,8247064188181098298)&0) + (buf_set_u64(p,64,8386658438904705071)&0) + (buf_set_u64(p,72,7310238771532148595)&0) + (buf_set_u64(p,80,7306016668388783730)&0) + (buf_set_u64(p,88,7598810011752686639)&0) + (buf_set_u64(p,96,8241433860608189810)&0) + (buf_set_u64(p,104,6877952597994860901)&0) + (buf_set_u64(p,112,8388345085396285541)&0) + (buf_set_u64(p,120,7160528039497518431)&0) + (buf_set_u64(p,128,8247284323358499176)&0) + og_sb(p,136,117) + og_sb(p,137,101) + og_sb(p,138,10)) & 0;
/// Returns the length of the expected owner identifier literal.
fn s_owner_exp_len() -> int = 139;

/// Writes the health status file path into the buffer.
effect(mmap) fn s_health_path(p:int) -> int = ((buf_set_u64(p,0,7091318039309809199)&0) + (buf_set_u64(p,8,7219110157001256239)&0) + (buf_set_u64(p,16,7307140386167860531)&0) + (buf_set_u64(p,24,8030879308085226593)&0) + og_sb(p,32,110) + og_sb(p,33,0)) & 0;
/// Returns the length of the health status file path.
fn s_health_path_len() -> int = 33;

/// Writes the schema JSON key literal into the buffer.
effect(mmap) fn s_k_schema(p:int) -> int = ((buf_set_u64(p,0,2477381552340955938)&0) + (buf_set_u64(p,8,3273677633290576442)&0) + (buf_set_u64(p,16,7506787414307582820)&0) + (buf_set_u64(p,24,3564088280786690405)&0) + og_sb(p,32,34)) & 0;
/// Returns the length of the schema JSON key literal.
fn s_k_schema_len() -> int = 33;

/// Writes the ok JSON key literal into the buffer.
effect(mmap) fn s_k_ok(p:int) -> int = ((buf_set_u64(p,0,8462954442816974626)&0) + og_sb(p,8,101)) & 0;
/// Returns the length of the ok JSON key literal.
fn s_k_ok_len() -> int = 9;

/// Writes the updated JSON key literal into the buffer.
effect(mmap) fn s_k_upd(p:int) -> int = ((buf_set_u64(p,0,7234316338086311202)&0) + og_sb(p,8,95) + og_sb(p,9,97) + og_sb(p,10,116) + og_sb(p,11,34) + og_sb(p,12,58)) & 0;
/// Returns the length of the updated JSON key literal.
fn s_k_upd_len() -> int = 13;

/// Writes the --selftest CLI flag literal into the buffer.
effect(mmap) fn s_selftest(p:int) -> int = ((buf_set_u64(p,0,7310580710873705773)&0) + og_sb(p,8,115) + og_sb(p,9,116) + og_sb(p,10,0)) & 0;
/// Returns the length of the --selftest CLI flag literal.
fn s_selftest_len() -> int = 10;

/// Writes the missing status literal into the buffer.
effect(mmap) fn s_missing(p:int) -> int = ((buf_set_u64(p,0,8316310563956157999)&0) + (buf_set_u64(p,8,6859936812395029876)&0) + (buf_set_u64(p,16,7308910565495628146)&0) + (buf_set_u64(p,24,7956017156253900658)&0) + og_sb(p,32,103) + og_sb(p,33,0)) & 0;
/// Returns the length of the missing status literal.
fn s_missing_len() -> int = 33;

/// Writes the PASS diagnostic line to stdout.
effect(write,mmap) fn say_pass(fd:int) -> int = let b = og_mmap(64) in let _w = ((buf_set_u64(b,0,3694182384310573389)&0) + (buf_set_u64(b,8,5645067928836592223)&0) + (buf_set_u64(b,16,4923069177194828357)&0) + (buf_set_u64(b,24,6000294739445109599)&0) + (buf_set_u64(b,32,3900208894346018132)&0) + og_sb(b,40,47) + og_sb(b,41,54) + og_sb(b,42,10)) & 0 in og_write(fd, b, 43);

/// Writes the FAIL diagnostic line to stderr.
effect(write,mmap) fn say_fail(fd:int) -> int = let b = og_mmap(64) in let _w = ((buf_set_u64(b,0,3694182384310573389)&0) + (buf_set_u64(b,8,5645067928836592223)&0) + (buf_set_u64(b,16,4923069177194828357)&0) + (buf_set_u64(b,24,6000294739445109599)&0) + og_sb(b,32,84) + og_sb(b,33,61) + og_sb(b,34,70) + og_sb(b,35,65) + og_sb(b,36,73) + og_sb(b,37,76) + og_sb(b,38,10)) & 0 in og_write(fd, b, 39);

/// Writes the OK status line to stdout.
effect(write,mmap) fn say_ok(fd:int) -> int = let b = og_mmap(64) in let _w = ((buf_set_u64(b,0,5719385989850280772)&0) + (buf_set_u64(b,8,4707747460213460567)&0) + og_sb(b,16,82) + og_sb(b,17,68) + og_sb(b,18,61) + og_sb(b,19,79) + og_sb(b,20,75) + og_sb(b,21,10)) & 0 in og_write(fd, b, 22);

/// Writes the error status line to stderr.
effect(write,mmap) fn say_err(fd:int) -> int = let b = og_mmap(64) in let _w = ((buf_set_u64(b,0,5719385989850280772)&0) + (buf_set_u64(b,8,4707747460213460567)&0) + og_sb(b,16,82) + og_sb(b,17,68) + og_sb(b,18,61) + og_sb(b,19,69) + og_sb(b,20,82) + og_sb(b,21,82) + og_sb(b,22,10)) & 0 in og_write(fd, b, 23);

/// Compares one byte position between two memory slices.
effect(mmap) fn og_eq_step(ctx:int, i:int) -> int =
  og_r64(ctx, 16) != 0 ? ctx :
  (og_ub(og_r64(ctx, 0), i) != og_ub(og_r64(ctx, 8), i) ?
     (let _1 = og_w64(ctx, 16, 1) in ctx + (_1 & 0)) : ctx);

/// Returns 1 if two memory slices of length n are equal.
effect(mmap) fn og_memeq(a:int, b:int, n:int) -> int =
  let c = og_mmap(32) in
  let _ = (og_w64(c, 0, a) + og_w64(c, 8, b) + og_w64(c, 16, 0)) & 0 in
  let c1 = iterate(og_eq_step, n, c) in
  og_r64(c1, 16) == 0 ? 1 : 0;

/// Returns 1 if two NUL-terminated C strings are equal.
effect(mmap) fn og_streq(a:int, b:int, n:int) -> int =
  og_memeq(a, b, n) == 1 && og_ub(a, n) == 0 ? 1 : 0;

/// Matches one byte while searching for a literal substring.
effect(mmap) fn og_match_step(ctx:int, i:int) -> int =
  og_r64(ctx, 24) != 0 ? ctx :
  (og_ub(og_r64(ctx, 0), og_r64(ctx, 16) + i) != og_ub(og_r64(ctx, 8), i) ?
     (let _ = og_w64(ctx, 24, 1) in ctx) : ctx);

/// Advances the substring search cursor by one position.
effect(mmap) fn og_find_step(ctx:int, i:int) -> int =
  og_r64(ctx, 32) >= 0 ? ctx :
  (let kl = og_r64(ctx, 16) in
   i + kl > og_r64(ctx, 24) ? ctx :
   (let mc = og_mmap(32) in
    let _ = (og_w64(mc, 0, og_r64(ctx, 0)) + og_w64(mc, 8, og_r64(ctx, 8)) + og_w64(mc, 16, i) + og_w64(mc, 24, 0)) & 0 in
    let m1 = iterate(og_match_step, kl, mc) in
    og_r64(m1, 24) == 0 ? (let _ = og_w64(ctx, 32, i + kl) in ctx) : ctx));

/// Searches a buffer slice for the first occurrence of a literal.
effect(mmap) fn og_find(h:int, hl:int, k:int, kl:int) -> int =
  let c = og_mmap(48) in
  let _ = (og_w64(c, 0, h) + og_w64(c, 8, k) + og_w64(c, 16, kl) + og_w64(c, 24, hl) + og_w64(c, 32, 0 - 1)) & 0 in
  let c1 = iterate(og_find_step, hl, c) in
  og_r64(c1, 32);

/// Accumulates one ASCII decimal digit into a u64 parser.
effect(mmap) fn og_dig_step(ctx:int, i:int) -> int =
  og_r64(ctx, 24) != 0 ? ctx :
  (let b = og_ub(og_r64(ctx, 0), og_r64(ctx, 8) + i) in
   (b >= 48 && b <= 57) ?
     (let _ = (og_w64(ctx, 16, og_r64(ctx, 16) * 10 + (b - 48)) + og_w64(ctx, 32, og_r64(ctx, 32) + 1)) & 0 in ctx) :
     (let _ = og_w64(ctx, 24, 1) in ctx));

/// Parses an unsigned 64-bit decimal integer from memory.
effect(mmap) fn og_parse_u64(buf:int, pos:int) -> int =
  let c = og_mmap(48) in
  let _ = (og_w64(c, 0, buf) + og_w64(c, 8, pos) + og_w64(c, 16, 0) + og_w64(c, 24, 0) + og_w64(c, 32, 0)) & 0 in
  let c1 = iterate(og_dig_step, 16, c) in
  og_r64(c1, 32) == 0 ? (0 - 1) : og_r64(c1, 16);

/// Reads a regular file into a buffer under O_NOFOLLOW.
effect(openat, fstat, read, close, mmap) fn og_read_reg(path:int, buf:int, maxn:int) -> int =
  let fd = og_open_nf(path) in
  fd < 0 ? (0 - 1) :
  (let st = og_mmap(256) in
   let r = og_fstat(fd, st) in
   r != 0 ? (let _ = og_close(fd) in 0 - 1) :
   (let mode = og_u32(st, 24) in
    let sz = og_r64(st, 48) in
    (((mode & 61440) != 32768) || sz <= 0 || sz > maxn) ? (let _ = og_close(fd) in 0 - 1) :
    (let n = og_read(fd, buf, sz) in let _ = og_close(fd) in n)));

/// Runs the live d3 raw owner guard verification check.
effect(openat, fstat, read, write, close, clock_gettime, mmap) fn og_run_live() -> int =
  let op = og_mmap(64) in let _ = s_owner_path(op) in
  let ob = og_mmap(256) in let on = og_read_reg(op, ob, 250) in
  let exp = og_mmap(256) in let _ = s_owner_exp(exp) in
  (on != s_owner_exp_len() || og_memeq(ob, exp, s_owner_exp_len()) != 1) ? (let _ = say_err(2) in 2) :
  (let hp = og_mmap(64) in let _ = s_health_path(hp) in
   let hb = og_mmap(16384) in let hn = og_read_reg(hp, hb, 16000) in
   hn <= 0 ? (let _ = say_err(2) in 2) :
   (let ks = og_mmap(64) in let _ = s_k_schema(ks) in
    let ko = og_mmap(32) in let _ = s_k_ok(ko) in
    let ku = og_mmap(32) in let _ = s_k_upd(ku) in
    let ts_pos = og_find(hb, hn, ku, s_k_upd_len()) in
    (og_find(hb, hn, ks, s_k_schema_len()) < 0 || og_find(hb, hn, ko, s_k_ok_len()) < 0 || ts_pos < 0) ?
      (let _ = say_err(2) in 1) :
    (let ts = og_mmap(32) in let _ = og_clock_rt(ts) in
     let now = og_r64(ts, 0) in
     let upd = og_parse_u64(hb, ts_pos) in
     (upd <= 0 || now - upd > 600 || upd - now > 120) ? (let _ = say_err(2) in 1) :
     (let _ = say_ok(1) in 0))));

/// Runs the built-in owner guard verification self-tests.
effect(openat, fstat, read, write, close, mmap) fn og_selftest() -> int =
  let a = og_mmap(256) in let _ = s_owner_exp(a) in
  let b = og_mmap(256) in let _ = s_owner_exp(b) in
  let t1 = s_owner_exp_len() == 139 ? 1 : 0 in
  let t2 = og_memeq(a, b, 139) == 1 ? 1 : 0 in
  let _ = og_sb(b, 0, 88) in
  let t3 = og_memeq(a, b, 139) == 0 ? 1 : 0 in
  let ku = og_mmap(32) in let _ = s_k_upd(ku) in
  let hb = og_mmap(64) in
  let _ = ((buf_set_u64(hb,0,7234316338086311202)&0)+(buf_set_u64(hb,8,3689065170525774175)&0)+og_sb(hb,16,52)+og_sb(hb,17,125)) & 0 in
  let p = og_find(hb, 18, ku, s_k_upd_len()) in
  let t4 = p == 13 ? 1 : 0 in
  let t5 = og_parse_u64(hb, p) == 1234 ? 1 : 0 in
  let mp = og_mmap(64) in let _ = s_missing(mp) in
  let t6 = og_read_reg(mp, hb, 64) < 0 ? 1 : 0 in
  (t1 + t2 + t3 + t4 + t5 + t6) == 6 ? (let _ = say_pass(1) in 0) : (let _ = say_fail(2) in 1);

/// Entry point for myvpn_d3_raw_owner_guard CLI.
effect(openat, fstat, read, write, close, clock_gettime, mmap) fn main() -> int =
  let ac = cli_argc() in
  ac == 1 ? og_run_live() :
  (ac == 2 ?
     (let sp = og_mmap(32) in let _ = s_selftest(sp) in
      og_streq(cli_argv_ptr(1), sp, s_selftest_len()) == 1 ? og_selftest() :
      (let _ = say_err(2) in 2)) :
   (let _ = say_err(2) in 2));
