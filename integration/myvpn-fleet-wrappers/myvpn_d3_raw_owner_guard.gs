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
effect(mmap) fn s_owner_path(p:int) -> int = (og_sb(p,0,47) + og_sb(p,1,101) + og_sb(p,2,116) + og_sb(p,3,99) + og_sb(p,4,47) + og_sb(p,5,109) + og_sb(p,6,121) + og_sb(p,7,118) + og_sb(p,8,112) + og_sb(p,9,110) + og_sb(p,10,47) + og_sb(p,11,100) + og_sb(p,12,51) + og_sb(p,13,45) + og_sb(p,14,115) + og_sb(p,15,116) + og_sb(p,16,97) + og_sb(p,17,110) + og_sb(p,18,100) + og_sb(p,19,98) + og_sb(p,20,121) + og_sb(p,21,45) + og_sb(p,22,111) + og_sb(p,23,119) + og_sb(p,24,110) + og_sb(p,25,101) + og_sb(p,26,114) + og_sb(p,27,0)) & 0;
/// Returns the length of the canonical owner state file path.
fn s_owner_path_len() -> int = 27;

/// Writes the expected owner identifier literal into the buffer.
effect(mmap) fn s_owner_exp(p:int) -> int = (og_sb(p,0,111) + og_sb(p,1,119) + og_sb(p,2,110) + og_sb(p,3,101) + og_sb(p,4,114) + og_sb(p,5,61) + og_sb(p,6,77) + og_sb(p,7,121) + og_sb(p,8,86) + og_sb(p,9,80) + og_sb(p,10,78) + og_sb(p,11,10) + og_sb(p,12,114) + og_sb(p,13,111) + og_sb(p,14,108) + og_sb(p,15,101) + og_sb(p,16,61) + og_sb(p,17,100) + og_sb(p,18,51) + og_sb(p,19,45) + og_sb(p,20,114) + og_sb(p,21,97) + og_sb(p,22,119) + og_sb(p,23,45) + og_sb(p,24,104) + og_sb(p,25,111) + og_sb(p,26,116) + og_sb(p,27,45) + og_sb(p,28,115) + og_sb(p,29,116) + og_sb(p,30,97) + og_sb(p,31,110) + og_sb(p,32,100) + og_sb(p,33,98) + og_sb(p,34,121) + og_sb(p,35,10) + og_sb(p,36,99) + og_sb(p,37,97) + og_sb(p,38,110) + og_sb(p,39,111) + og_sb(p,40,110) + og_sb(p,41,105) + og_sb(p,42,99) + og_sb(p,43,97) + og_sb(p,44,108) + og_sb(p,45,95) + og_sb(p,46,115) + og_sb(p,47,111) + og_sb(p,48,117) + og_sb(p,49,114) + og_sb(p,50,99) + og_sb(p,51,101) + og_sb(p,52,61) + og_sb(p,53,68) + og_sb(p,54,69) + og_sb(p,55,50) + og_sb(p,56,58) + og_sb(p,57,47) + og_sb(p,58,97) + og_sb(p,59,48) + og_sb(p,60,47) + og_sb(p,61,117) + og_sb(p,62,115) + og_sb(p,63,114) + og_sb(p,64,47) + og_sb(p,65,112) + og_sb(p,66,114) + og_sb(p,67,111) + og_sb(p,68,106) + og_sb(p,69,101) + og_sb(p,70,99) + og_sb(p,71,116) + og_sb(p,72,115) + og_sb(p,73,47) + og_sb(p,74,118) + og_sb(p,75,112) + og_sb(p,76,110) + og_sb(p,77,47) + og_sb(p,78,115) + og_sb(p,79,101) + og_sb(p,80,114) + og_sb(p,81,118) + og_sb(p,82,101) + og_sb(p,83,114) + og_sb(p,84,115) + og_sb(p,85,47) + og_sb(p,86,100) + og_sb(p,87,101) + og_sb(p,88,47) + og_sb(p,89,100) + og_sb(p,90,51) + og_sb(p,91,10) + og_sb(p,92,114) + og_sb(p,93,101) + og_sb(p,94,116) + og_sb(p,95,105) + og_sb(p,96,114) + og_sb(p,97,101) + og_sb(p,98,109) + og_sb(p,99,101) + og_sb(p,100,110) + og_sb(p,101,116) + og_sb(p,102,95) + og_sb(p,103,114) + og_sb(p,104,101) + og_sb(p,105,113) + og_sb(p,106,117) + og_sb(p,107,105) + og_sb(p,108,114) + og_sb(p,109,101) + og_sb(p,110,115) + og_sb(p,111,95) + og_sb(p,112,101) + og_sb(p,113,120) + og_sb(p,114,112) + og_sb(p,115,108) + og_sb(p,116,105) + og_sb(p,117,99) + og_sb(p,118,105) + og_sb(p,119,116) + og_sb(p,120,95) + og_sb(p,121,77) + og_sb(p,122,121) + og_sb(p,123,86) + og_sb(p,124,80) + og_sb(p,125,78) + og_sb(p,126,95) + og_sb(p,127,99) + og_sb(p,128,104) + og_sb(p,129,97) + og_sb(p,130,110) + og_sb(p,131,103) + og_sb(p,132,101) + og_sb(p,133,61) + og_sb(p,134,116) + og_sb(p,135,114) + og_sb(p,136,117) + og_sb(p,137,101) + og_sb(p,138,10)) & 0;
/// Returns the length of the expected owner identifier literal.
fn s_owner_exp_len() -> int = 139;

/// Writes the health status file path into the buffer.
effect(mmap) fn s_health_path(p:int) -> int = (og_sb(p,0,47) + og_sb(p,1,118) + og_sb(p,2,97) + og_sb(p,3,114) + og_sb(p,4,47) + og_sb(p,5,108) + og_sb(p,6,105) + og_sb(p,7,98) + og_sb(p,8,47) + og_sb(p,9,109) + og_sb(p,10,121) + og_sb(p,11,118) + og_sb(p,12,112) + og_sb(p,13,110) + og_sb(p,14,47) + og_sb(p,15,100) + og_sb(p,16,51) + og_sb(p,17,45) + og_sb(p,18,114) + og_sb(p,19,97) + og_sb(p,20,119) + og_sb(p,21,45) + og_sb(p,22,104) + og_sb(p,23,101) + og_sb(p,24,97) + og_sb(p,25,108) + og_sb(p,26,116) + og_sb(p,27,104) + og_sb(p,28,46) + og_sb(p,29,106) + og_sb(p,30,115) + og_sb(p,31,111) + og_sb(p,32,110) + og_sb(p,33,0)) & 0;
/// Returns the length of the health status file path.
fn s_health_path_len() -> int = 33;

/// Writes the schema JSON key literal into the buffer.
effect(mmap) fn s_k_schema(p:int) -> int = (og_sb(p,0,34) + og_sb(p,1,115) + og_sb(p,2,99) + og_sb(p,3,104) + og_sb(p,4,101) + og_sb(p,5,109) + og_sb(p,6,97) + og_sb(p,7,34) + og_sb(p,8,58) + og_sb(p,9,34) + og_sb(p,10,109) + og_sb(p,11,121) + og_sb(p,12,118) + og_sb(p,13,112) + og_sb(p,14,110) + og_sb(p,15,45) + og_sb(p,16,100) + og_sb(p,17,51) + og_sb(p,18,45) + og_sb(p,19,114) + og_sb(p,20,97) + og_sb(p,21,119) + og_sb(p,22,45) + og_sb(p,23,104) + og_sb(p,24,101) + og_sb(p,25,97) + og_sb(p,26,108) + og_sb(p,27,116) + og_sb(p,28,104) + og_sb(p,29,47) + og_sb(p,30,118) + og_sb(p,31,49) + og_sb(p,32,34)) & 0;
/// Returns the length of the schema JSON key literal.
fn s_k_schema_len() -> int = 33;

/// Writes the ok JSON key literal into the buffer.
effect(mmap) fn s_k_ok(p:int) -> int = (og_sb(p,0,34) + og_sb(p,1,111) + og_sb(p,2,107) + og_sb(p,3,34) + og_sb(p,4,58) + og_sb(p,5,116) + og_sb(p,6,114) + og_sb(p,7,117) + og_sb(p,8,101)) & 0;
/// Returns the length of the ok JSON key literal.
fn s_k_ok_len() -> int = 9;

/// Writes the updated JSON key literal into the buffer.
effect(mmap) fn s_k_upd(p:int) -> int = (og_sb(p,0,34) + og_sb(p,1,117) + og_sb(p,2,112) + og_sb(p,3,100) + og_sb(p,4,97) + og_sb(p,5,116) + og_sb(p,6,101) + og_sb(p,7,100) + og_sb(p,8,95) + og_sb(p,9,97) + og_sb(p,10,116) + og_sb(p,11,34) + og_sb(p,12,58)) & 0;
/// Returns the length of the updated JSON key literal.
fn s_k_upd_len() -> int = 13;

/// Writes the --selftest CLI flag literal into the buffer.
effect(mmap) fn s_selftest(p:int) -> int = (og_sb(p,0,45) + og_sb(p,1,45) + og_sb(p,2,115) + og_sb(p,3,101) + og_sb(p,4,108) + og_sb(p,5,102) + og_sb(p,6,116) + og_sb(p,7,101) + og_sb(p,8,115) + og_sb(p,9,116) + og_sb(p,10,0)) & 0;
/// Returns the length of the --selftest CLI flag literal.
fn s_selftest_len() -> int = 10;

/// Writes the missing status literal into the buffer.
effect(mmap) fn s_missing(p:int) -> int = (og_sb(p,0,47) + og_sb(p,1,110) + og_sb(p,2,111) + og_sb(p,3,110) + og_sb(p,4,101) + og_sb(p,5,120) + og_sb(p,6,105) + og_sb(p,7,115) + og_sb(p,8,116) + og_sb(p,9,101) + og_sb(p,10,110) + og_sb(p,11,116) + og_sb(p,12,47) + og_sb(p,13,100) + og_sb(p,14,51) + og_sb(p,15,95) + og_sb(p,16,114) + og_sb(p,17,97) + og_sb(p,18,119) + og_sb(p,19,95) + og_sb(p,20,111) + og_sb(p,21,119) + og_sb(p,22,110) + og_sb(p,23,101) + og_sb(p,24,114) + og_sb(p,25,95) + og_sb(p,26,109) + og_sb(p,27,105) + og_sb(p,28,115) + og_sb(p,29,115) + og_sb(p,30,105) + og_sb(p,31,110) + og_sb(p,32,103) + og_sb(p,33,0)) & 0;
/// Returns the length of the missing status literal.
fn s_missing_len() -> int = 33;

/// Writes the PASS diagnostic line to stdout.
effect(write,mmap) fn say_pass(fd:int) -> int = let b = og_mmap(64) in let _w = (og_sb(b,0,77) + og_sb(b,1,89) + og_sb(b,2,86) + og_sb(b,3,80) + og_sb(b,4,78) + og_sb(b,5,95) + og_sb(b,6,68) + og_sb(b,7,51) + og_sb(b,8,95) + og_sb(b,9,82) + og_sb(b,10,65) + og_sb(b,11,87) + og_sb(b,12,95) + og_sb(b,13,79) + og_sb(b,14,87) + og_sb(b,15,78) + og_sb(b,16,69) + og_sb(b,17,82) + og_sb(b,18,95) + og_sb(b,19,71) + og_sb(b,20,85) + og_sb(b,21,65) + og_sb(b,22,82) + og_sb(b,23,68) + og_sb(b,24,95) + og_sb(b,25,83) + og_sb(b,26,69) + og_sb(b,27,76) + og_sb(b,28,70) + og_sb(b,29,84) + og_sb(b,30,69) + og_sb(b,31,83) + og_sb(b,32,84) + og_sb(b,33,61) + og_sb(b,34,80) + og_sb(b,35,65) + og_sb(b,36,83) + og_sb(b,37,83) + og_sb(b,38,32) + og_sb(b,39,54) + og_sb(b,40,47) + og_sb(b,41,54) + og_sb(b,42,10)) & 0 in og_write(fd, b, 43);

/// Writes the FAIL diagnostic line to stderr.
effect(write,mmap) fn say_fail(fd:int) -> int = let b = og_mmap(64) in let _w = (og_sb(b,0,77) + og_sb(b,1,89) + og_sb(b,2,86) + og_sb(b,3,80) + og_sb(b,4,78) + og_sb(b,5,95) + og_sb(b,6,68) + og_sb(b,7,51) + og_sb(b,8,95) + og_sb(b,9,82) + og_sb(b,10,65) + og_sb(b,11,87) + og_sb(b,12,95) + og_sb(b,13,79) + og_sb(b,14,87) + og_sb(b,15,78) + og_sb(b,16,69) + og_sb(b,17,82) + og_sb(b,18,95) + og_sb(b,19,71) + og_sb(b,20,85) + og_sb(b,21,65) + og_sb(b,22,82) + og_sb(b,23,68) + og_sb(b,24,95) + og_sb(b,25,83) + og_sb(b,26,69) + og_sb(b,27,76) + og_sb(b,28,70) + og_sb(b,29,84) + og_sb(b,30,69) + og_sb(b,31,83) + og_sb(b,32,84) + og_sb(b,33,61) + og_sb(b,34,70) + og_sb(b,35,65) + og_sb(b,36,73) + og_sb(b,37,76) + og_sb(b,38,10)) & 0 in og_write(fd, b, 39);

/// Writes the OK status line to stdout.
effect(write,mmap) fn say_ok(fd:int) -> int = let b = og_mmap(64) in let _w = (og_sb(b,0,68) + og_sb(b,1,51) + og_sb(b,2,95) + og_sb(b,3,82) + og_sb(b,4,65) + og_sb(b,5,87) + og_sb(b,6,95) + og_sb(b,7,79) + og_sb(b,8,87) + og_sb(b,9,78) + og_sb(b,10,69) + og_sb(b,11,82) + og_sb(b,12,95) + og_sb(b,13,71) + og_sb(b,14,85) + og_sb(b,15,65) + og_sb(b,16,82) + og_sb(b,17,68) + og_sb(b,18,61) + og_sb(b,19,79) + og_sb(b,20,75) + og_sb(b,21,10)) & 0 in og_write(fd, b, 22);

/// Writes the error status line to stderr.
effect(write,mmap) fn say_err(fd:int) -> int = let b = og_mmap(64) in let _w = (og_sb(b,0,68) + og_sb(b,1,51) + og_sb(b,2,95) + og_sb(b,3,82) + og_sb(b,4,65) + og_sb(b,5,87) + og_sb(b,6,95) + og_sb(b,7,79) + og_sb(b,8,87) + og_sb(b,9,78) + og_sb(b,10,69) + og_sb(b,11,82) + og_sb(b,12,95) + og_sb(b,13,71) + og_sb(b,14,85) + og_sb(b,15,65) + og_sb(b,16,82) + og_sb(b,17,68) + og_sb(b,18,61) + og_sb(b,19,69) + og_sb(b,20,82) + og_sb(b,21,82) + og_sb(b,22,10)) & 0 in og_write(fd, b, 23);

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
  let _ = (og_sb(hb,0,34)+og_sb(hb,1,117)+og_sb(hb,2,112)+og_sb(hb,3,100)+og_sb(hb,4,97)+og_sb(hb,5,116)+og_sb(hb,6,101)+og_sb(hb,7,100)+og_sb(hb,8,95)+og_sb(hb,9,97)+og_sb(hb,10,116)+og_sb(hb,11,34)+og_sb(hb,12,58)+og_sb(hb,13,49)+og_sb(hb,14,50)+og_sb(hb,15,51)+og_sb(hb,16,52)+og_sb(hb,17,125)) & 0 in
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
