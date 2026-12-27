import "std/slice.gs"
// DE2-INFRA-OPS-ALL-8-TARGETS-PURE-GS-GATE-V1 (salts=132391..132410)
// Canonical pure-GS zero-libc CLI replacement for legacy de2_infra_ops_gs_gate.c.
// Supports:
//   --all            (or no args) check all 8 targets (target 3 verifies both
//                    /usr/local/libexec/de2-ops-sbin-gs/de2-ops-sbin-gs and
//                    /usr/local/libexec/de2-ops-sbin-gs/heavy_lock_run_gs.elf)
//   --check <name>   check one of the 8 named targets
//   --exec <path>    validate any executable file path (O_NOFOLLOW)
//   --selftest       run embedded positive + fail-closed policy self-test
// Policy return codes:
//   0 = OK, 1 = FAIL_INVALID, 2 = FAIL_SYMLINK (ELOOP=-40) / usage / unknown target.

/// Return module-unique salt constant for de2_infra_ops_gs_gate.
fn w33_de2_infra__3_gs_salt() -> int = 132391;

/// Low-level syscall helper for dg open ro nf.
effect(openat) fn dg_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Low-level syscall helper for dg lstat.
effect(fs_ro)  fn dg_lstat(p:int, sb:int) -> int = sys_lstat(p, sb);
/// Low-level syscall helper for dg read.
effect(read)   fn dg_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Low-level syscall helper for dg write.
effect(write)  fn dg_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Low-level syscall helper for dg close.
effect(close)  fn dg_close(fd:int) -> int = sys_close(fd);
/// Low-level syscall helper for dg mmap rw.
effect(mmap)   fn dg_mmap_rw(n:int) -> int = sys_mmap_rw(n);

/// Helper function dg_cb handling dg cb.
effect(mmap) fn dg_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// Write or encode dg put.
effect(mmap) fn dg_put(p:int, i:int, b:int) -> int =
  let _w = buf_set_byte(p, i, b & 255) in (_w & 0);

/// Read or load dg get u32 le.
effect(mmap) fn dg_get_u32_le(p:int, off:int) -> int =
  dg_cb(p, off + 0) |
  (dg_cb(p, off + 1) << 8) |
  (dg_cb(p, off + 2) << 16) |
  (dg_cb(p, off + 3) << 24);

/// Read or load dg get i64 le.
effect(mmap) fn dg_get_i64_le(p:int, off:int) -> int =
  buf_u64(p, off);

/// Compare or query is valid exec magic.
fn is_valid_exec_magic(magic_u32:int, n:int) -> int =
  n >= 4 ? (magic_u32 == 1179403647 ? 1 : ((magic_u32 % 65536) == 8483 ? 1 : 0)) :
  n >= 2 ? ((magic_u32 % 65536) == 8483 ? 1 : 0) :
  0;

// S_IFMT = 0170000 (61440), S_IFREG = 0100000 (32768) -> (mode / 4096) == 8
// S_IFLNK = 0120000 (40960) -> (mode / 4096) == 10
/// Compare or query is reg file.
fn is_reg_file(mode:int) -> int = ((mode / 4096) == 8) ? 1 : 0;
/// Compare or query is symlink mode.
fn is_symlink_mode(mode:int) -> int = ((mode / 4096) == 10) ? 1 : 0;

/// Compare or query has exec bit.
fn has_exec_bit(mode:int) -> int =
  (((mode / 64) % 2) == 1) ? 1 :
  (((mode / 8) % 2) == 1) ? 1 :
  ((mode % 2) == 1) ? 1 :
  0;

/// Run policy or target check for eval exec check.
fn eval_exec_check(open_rc:int, mode:int, sz:int, magic_u32:int, n:int, salt:int) -> int =
  salt != 132391 ? 3 :
  open_rc == 2 ? 2 :
  open_rc != 0 ? 1 :
  is_symlink_mode(mode) == 1 ? 2 :
  is_reg_file(mode) == 0 ? 1 :
  sz < 2 ? 1 :
  has_exec_bit(mode) == 0 ? 1 :
  is_valid_exec_magic(magic_u32, n) == 0 ? 1 :
  0;

/// Run policy or target check for verify pair.
fn verify_pair(rc_sbin:int, rc_lock:int) -> int =
  rc_sbin == 2 ? 2 :
  rc_lock == 2 ? 2 :
  rc_sbin != 0 ? 1 :
  rc_lock != 0 ? 1 :
  0;

// 'background-task-limiter' (23 bytes)
/// Helper function dg_tname_0 handling dg tname 0.
effect(mmap) fn dg_tname_0(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8462108013361324386) in
  let _1 = buf_set_u64(p, 8, 3272836416612951150) in
  let _2 = buf_set_u64(p, 16, 32199698004404588) in
  23 + ((_0 + _1 + _2) & 0);

// '/usr/local/sbin/background-task-limiter' (39 bytes)
/// Helper function dg_tpath_0 handling dg tpath 0.
effect(mmap) fn dg_tpath_0(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 3417785038780984417) in
  let _2 = buf_set_u64(p, 16, 8462108013361324386) in
  let _3 = buf_set_u64(p, 24, 3272836416612951150) in
  let _4 = buf_set_u64(p, 32, 32199698004404588) in
  39 + ((_0 + _1 + _2 + _3 + _4) & 0);

// 'de2-docker-safe-gc' (18 bytes)
/// Helper function dg_tname_1 handling dg tname 1.
effect(mmap) fn dg_tname_1(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7738151060798334308) in
  let _1 = buf_set_u64(p, 8, 3271133273084752485) in
  let _2 = buf_set_u64(p, 11, 27979467366752627) in
  18 + ((_0 + _1 + _2) & 0);

// '/usr/local/sbin/de2-docker-safe-gc.sh' (37 bytes)
/// Helper function dg_tpath_1 handling dg tpath 1.
effect(mmap) fn dg_tpath_1(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 3417785038780984417) in
  let _2 = buf_set_u64(p, 16, 7738151060798334308) in
  let _3 = buf_set_u64(p, 24, 3271133273084752485) in
  let _4 = buf_set_u64(p, 30, 29400040651304293) in
  37 + ((_0 + _1 + _2 + _3 + _4) & 0);

// 'de2-recovery-snapshot' (21 bytes)
/// Helper function dg_tname_2 handling dg tname 2.
effect(mmap) fn dg_tname_2(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8026370501963310436) in
  let _1 = buf_set_u64(p, 8, 7020675508265444726) in
  let _2 = buf_set_u64(p, 14, 32773591702462830) in
  21 + ((_0 + _1 + _2) & 0);

// '/usr/local/sbin/de2-recovery-snapshot' (37 bytes)
/// Helper function dg_tpath_2 handling dg tpath 2.
effect(mmap) fn dg_tpath_2(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 3417785038780984417) in
  let _2 = buf_set_u64(p, 16, 8026370501963310436) in
  let _3 = buf_set_u64(p, 24, 7020675508265444726) in
  let _4 = buf_set_u64(p, 30, 32773591702462830) in
  37 + ((_0 + _1 + _2 + _3 + _4) & 0);

// 'de2-vartmp-retention-gc' (23 bytes)
/// Helper function dg_tname_3 handling dg tname 3.
effect(mmap) fn dg_tname_3(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8390876215936968036) in
  let _1 = buf_set_u64(p, 8, 7954892295875948653) in
  let _2 = buf_set_u64(p, 16, 27979467518339444) in
  23 + ((_0 + _1 + _2) & 0);

// '/usr/local/libexec/de2-ops-sbin-gs/de2-ops-sbin-gs' (50 bytes)
/// Helper function dg_tpath_3 handling dg tpath 3.
effect(mmap) fn dg_tpath_3(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 8675448462125263969) in
  let _2 = buf_set_u64(p, 16, 8011114723215893349) in
  let _3 = buf_set_u64(p, 24, 3273669850704999280) in
  let _4 = buf_set_u64(p, 32, 8011114723215897447) in
  let _5 = buf_set_u64(p, 40, 3273669850704999280) in
  let _6 = buf_set_u64(p, 43, 32483067145314931) in
  50 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0);

// 'globalsystem-storage-hygiene' (28 bytes)
/// Helper function dg_tname_4 handling dg tname 4.
effect(mmap) fn dg_tname_4(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8751457666430102631) in
  let _1 = buf_set_u64(p, 8, 8031170674454525043) in
  let _2 = buf_set_u64(p, 16, 7456105202272657778) in
  let _3 = buf_set_u64(p, 21, 28550354486917480) in
  28 + ((_0 + _1 + _2 + _3) & 0);

// '/usr/local/sbin/globalsystem-storage-hygiene' (44 bytes)
/// Helper function dg_tpath_4 handling dg tpath 4.
effect(mmap) fn dg_tpath_4(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 3417785038780984417) in
  let _2 = buf_set_u64(p, 16, 8751457666430102631) in
  let _3 = buf_set_u64(p, 24, 8031170674454525043) in
  let _4 = buf_set_u64(p, 32, 7456105202272657778) in
  let _5 = buf_set_u64(p, 37, 28550354486917480) in
  44 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// 'globalsystem-tls-health' (23 bytes)
/// Helper function dg_tname_5 handling dg tname 5.
effect(mmap) fn dg_tname_5(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8751457666430102631) in
  let _1 = buf_set_u64(p, 8, 8317150350304179315) in
  let _2 = buf_set_u64(p, 16, 29401406417233965) in
  23 + ((_0 + _1 + _2) & 0);

// '/usr/local/sbin/globalsystem-tls-health' (39 bytes)
/// Helper function dg_tpath_5 handling dg tpath 5.
effect(mmap) fn dg_tpath_5(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 3417785038780984417) in
  let _2 = buf_set_u64(p, 16, 8751457666430102631) in
  let _3 = buf_set_u64(p, 24, 8317150350304179315) in
  let _4 = buf_set_u64(p, 32, 29401406417233965) in
  39 + ((_0 + _1 + _2 + _3 + _4) & 0);

// 'gs-chat-proxy-healthcheck' (25 bytes)
/// Helper function dg_tname_6 handling dg tname 6.
effect(mmap) fn dg_tname_6(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3275349929973609319) in
  let _1 = buf_set_u64(p, 8, 7307140395143492208) in
  let _2 = buf_set_u64(p, 16, 7162245558566153313) in
  let _3 = buf_set_u64(p, 18, 30227109702232180) in
  25 + ((_0 + _1 + _2 + _3) & 0);

// '/usr/local/sbin/gs-chat-proxy-healthcheck' (41 bytes)
/// Helper function dg_tpath_6 handling dg tpath 6.
effect(mmap) fn dg_tpath_6(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 3417785038780984417) in
  let _2 = buf_set_u64(p, 16, 3275349929973609319) in
  let _3 = buf_set_u64(p, 24, 7307140395143492208) in
  let _4 = buf_set_u64(p, 32, 7162245558566153313) in
  let _5 = buf_set_u64(p, 34, 30227109702232180) in
  41 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// 'ipv6-searchpool' (15 bytes)
/// Helper function dg_tname_7 handling dg tname 7.
effect(mmap) fn dg_tname_7(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7018142232351240297) in
  let _1 = buf_set_u64(p, 8, 30521821902693234) in
  15 + ((_0 + _1) & 0);

// '/usr/local/sbin/ipv6-searchpool-ensure.sh' (41 bytes)
/// Helper function dg_tpath_7 handling dg tpath 7.
effect(mmap) fn dg_tpath_7(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 3417785038780984417) in
  let _2 = buf_set_u64(p, 16, 7018142232351240297) in
  let _3 = buf_set_u64(p, 24, 3273113553609450354) in
  let _4 = buf_set_u64(p, 32, 8299682705561579109) in
  let _5 = buf_set_u64(p, 34, 29400040685598067) in
  41 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

// '/usr/local/libexec/de2-ops-sbin-gs/heavy_lock_run_gs.elf' (56 bytes)
/// Helper function dg_tpath_lock handling dg tpath lock.
effect(mmap) fn dg_tpath_lock(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 7165064483209180463) in
  let _1 = bslice_put_u64_le(p, 8, 8675448462125263969) in
  let _2 = bslice_put_u64_le(p, 16, 8011114723215893349) in
  let _3 = bslice_put_u64_le(p, 24, 3273669850704999280) in
  let _4 = bslice_put_u64_le(p, 32, 8752290014008669031) in
  let _5 = bslice_put_u64_le(p, 40, 8462931564616969311) in
  let _6 = bslice_put_u64_le(p, 48, 7380385139532455790) in
  let _z = dg_put(p, 56, 0) in
  56 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _z) & 0);

// '--all' (5 bytes)
/// Helper function dg_s_all handling dg s all.
effect(mmap) fn dg_s_all(p:int) -> int =
  let _0 = dg_put(p, 0, 45) in
  let _1 = dg_put(p, 1, 45) in
  let _2 = dg_put(p, 2, 97) in
  let _3 = dg_put(p, 3, 108) in
  let _4 = dg_put(p, 4, 108) in
  let _z = dg_put(p, 5, 0) in
  5 + ((_0 + _1 + _2 + _3 + _4 + _z) & 0);

// '--selftest' (10 bytes)
/// Run policy or target check for dg s selftest.
effect(mmap) fn dg_s_selftest(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7310580710873705773) in
  let _1 = buf_set_u64(p, 3, 32777976880196709) in
  10 + ((_0 + _1) & 0);

// '--check' (7 bytes)
/// Run policy or target check for dg s check.
effect(mmap) fn dg_s_check(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 30227109702217005) in
  7 + ((_0) & 0);

// '--exec' (6 bytes)
/// Helper function dg_s_exec handling dg s exec.
effect(mmap) fn dg_s_exec(p:int) -> int =
  let _0 = dg_put(p, 0, 45) in
  let _1 = dg_put(p, 1, 45) in
  let _2 = dg_put(p, 2, 101) in
  let _3 = dg_put(p, 3, 120) in
  let _4 = dg_put(p, 4, 101) in
  let _5 = dg_put(p, 5, 99) in
  let _z = dg_put(p, 6, 0) in
  6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _z) & 0);

// 'target=' (7 bytes)
/// Read or load dg s target.
effect(mmap) fn dg_s_target(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 17297952455418228) in
  7 + ((_0) & 0);

// ' status=OK rc=0\n' (16 bytes)
/// Helper function dg_s_ok handling dg s ok.
effect(mmap) fn dg_s_ok(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 4428012001347007264) in
  let _1 = bslice_put_u64_le(p, 8, 734154236587166543) in
  let _z = dg_put(p, 16, 0) in
  16 + ((_0 + _1 + _z) & 0);

// ' status=FAIL_INVALID rc=1\n' (26 bytes)
/// Helper function dg_s_finv handling dg s finv.
effect(mmap) fn dg_s_finv(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4428012001347007264) in
  let _1 = buf_set_u64(p, 8, 6218988809095823686) in
  let _2 = buf_set_u64(p, 16, 4423504741918133313) in
  let _3 = buf_set_u64(p, 19, 2868889498296388) in
  26 + ((_0 + _1 + _2 + _3) & 0);

// ' status=FAIL_SYMLINK rc=2\n' (26 bytes)
/// Helper function dg_s_fsym handling dg s fsym.
effect(mmap) fn dg_s_fsym(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4428012001347007264) in
  let _1 = buf_set_u64(p, 8, 5573577682614567238) in
  let _2 = buf_set_u64(p, 16, 4423504742035900748) in
  let _3 = buf_set_u64(p, 19, 2869989009924171) in
  26 + ((_0 + _1 + _2 + _3) & 0);

// 'selftest=PASS targets=8\n' (24 bytes)
/// Helper function dg_s_st_pass handling dg s st pass.
effect(mmap) fn dg_s_st_pass(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 8391162081330357619) in
  let _1 = bslice_put_u64_le(p, 8, 7022273261228609597) in
  let _2 = bslice_put_u64_le(p, 16, 736406105158412146) in
  let _z = dg_put(p, 24, 0) in
  24 + ((_0 + _1 + _2 + _z) & 0);

// 'selftest=FAIL\n' (14 bytes)
/// Helper function dg_s_st_fail handling dg s st fail.
effect(mmap) fn dg_s_st_fail(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8391162081330357619) in
  let _1 = buf_set_u64(p, 7, 2898627278552436) in
  14 + ((_0 + _1) & 0);

// 'suite=de2-infra-ops-gs-b2 ok=' (29 bytes)
/// Helper function dg_s_suite handling dg s suite.
effect(mmap) fn dg_s_suite(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7306032001455846771) in
  let _1 = buf_set_u64(p, 8, 3270020588712308018) in
  let _2 = buf_set_u64(p, 16, 7074437476650283119) in
  let _3 = buf_set_u64(p, 22, 17288098605064749) in
  29 + ((_0 + _1 + _2 + _3) & 0);

// ' fail=' (6 bytes)
/// Helper function dg_s_fail handling dg s fail.
effect(mmap) fn dg_s_fail(p:int) -> int =
  let _0 = dg_put(p, 0, 32) in
  let _1 = dg_put(p, 1, 102) in
  let _2 = dg_put(p, 2, 97) in
  let _3 = dg_put(p, 3, 105) in
  let _4 = dg_put(p, 4, 108) in
  let _5 = dg_put(p, 5, 61) in
  let _z = dg_put(p, 6, 0) in
  6 + ((_0 + _1 + _2 + _3 + _4 + _5 + _z) & 0);

// ' total=8 rc=' (12 bytes)
/// Helper function dg_s_total handling dg s total.
effect(mmap) fn dg_s_total(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4052514405524403232) in
  let _1 = buf_set_u64(p, 5, 17279315397328236) in
  12 + ((_0 + _1) & 0);

// '\n' (1 bytes)
/// Helper function dg_s_nl handling dg s nl.
effect(mmap) fn dg_s_nl(p:int) -> int =
  let _0 = dg_put(p, 0, 10) in
  let _z = dg_put(p, 1, 0) in
  1 + ((_0 + _z) & 0);

// 'unknown_target=' (15 bytes)
/// Helper function dg_s_unk handling dg s unk.
effect(mmap) fn dg_s_unk(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 6876565001518935669) in
  let _1 = buf_set_u64(p, 8, 17297952455418228) in
  15 + ((_0 + _1) & 0);

// 'exec=OK\n' (8 bytes)
/// Helper function dg_s_eok handling dg s eok.
effect(mmap) fn dg_s_eok(p:int) -> int =
  let _0 = bslice_put_u64_le(p, 0, 741773688711772261) in
  let _z = dg_put(p, 8, 0) in
  8 + ((_0 + _z) & 0);

// 'exec=FAIL_SYMLINK\n' (18 bytes)
/// Helper function dg_s_esym handling dg s esym.
effect(mmap) fn dg_s_esym(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5278577467729475685) in
  let _1 = buf_set_u64(p, 8, 5641123903353085772) in
  let _2 = buf_set_u64(p, 11, 2897549376376153) in
  18 + ((_0 + _1 + _2) & 0);

// 'exec=FAIL_INVALID\n' (18 bytes)
/// Helper function dg_s_einv handling dg s einv.
effect(mmap) fn dg_s_einv(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5278577467729475685) in
  let _1 = buf_set_u64(p, 8, 5281668301935173452) in
  let _2 = buf_set_u64(p, 11, 2889831369758286) in
  18 + ((_0 + _1 + _2) & 0);

// 'usage: de2_infra_ops_gs_gate [--all|--selftest|--check <name>|--exec <path>]\n' (77 bytes)
/// Helper function dg_s_usage handling dg s usage.
effect(mmap) fn dg_s_usage(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7214830810248082293) in
  let _1 = buf_set_u64(p, 8, 7021787393424306789) in
  let _2 = buf_set_u64(p, 16, 6877954715581181791) in
  let _3 = buf_set_u64(p, 24, 3255358300357943655) in
  let _4 = buf_set_u64(p, 32, 7310236293536705633) in
  let _5 = buf_set_u64(p, 40, 3277622667791066732) in
  let _6 = buf_set_u64(p, 48, 4332580916177691437) in
  let _7 = buf_set_u64(p, 56, 3255394713090220398) in
  let _8 = buf_set_u64(p, 64, 7021177928874817637) in
  let _9 = buf_set_u64(p, 70, 2917272388919664) in
  77 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

/// Execute one iteration step for dg streq.
effect(mmap) fn dg_streq_step(ctx:int, i:int) -> int =
  let eq = buf_u64(ctx, 16) in
  eq != 1 ? ctx :
  (let a = buf_u64(ctx, 0) in
   let b = buf_u64(ctx, 8) in
   let ca = dg_cb(a, i) in
   let cb = dg_cb(b, i) in
   ca != cb ? (let _z = bslice_put_u64_le(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = bslice_put_u64_le(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Compare or query dg streq.
effect(mmap) fn dg_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = dg_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, a) in
   let _1 = bslice_put_u64_le(ctx, 8, b) in
   let _2 = bslice_put_u64_le(ctx, 16, 1) in
   let c1 = iterate(dg_streq_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

/// Execute one iteration step for dg strlen.
effect(mmap) fn dg_strlen_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 16) in
  done != 0 ? ctx :
  (let a = buf_u64(ctx, 0) in
   dg_cb(a, i) == 0 ? (let _0 = bslice_put_u64_le(ctx, 8, i) in let _1 = bslice_put_u64_le(ctx, 16, 1) in ctx + ((_0 + _1) & 0)) : ctx);

/// Helper function dg_strlen handling dg strlen.
effect(mmap) fn dg_strlen(a:int) -> int =
  a == 0 ? 0 :
  (let ctx = dg_mmap_rw(64) in
   let _0 = bslice_put_u64_le(ctx, 0, a) in
   let _1 = bslice_put_u64_le(ctx, 8, 256) in
   let _2 = bslice_put_u64_le(ctx, 16, 0) in
   let c1 = iterate(dg_strlen_step, 256, ctx + ((_0 + _1 + _2) & 0)) in
   buf_u64(c1, 8));

/// Format and emit dg emit cstr to stdout.
effect(mmap, write) fn dg_emit_cstr(fd:int, p:int) -> int =
  let n = dg_strlen(p) in
  let _w = n > 0 ? dg_write(fd, p, n) : 0 in
  (_w & 0);

/// Format and emit dg emit digit to stdout.
effect(mmap, write) fn dg_emit_digit(fd:int, tmp:int, d:int) -> int =
  let _p = dg_put(tmp, 0, 48 + (d % 10)) in
  let _w = dg_write(fd, tmp, 1) in
  ((_p + _w) & 0);

/// Format and emit dg emit b to stdout.
effect(mmap, write) fn dg_emit_b(fd:int, p:int, n:int) -> int =
  let _w = n > 0 ? dg_write(fd, p, n) : 0 in
  (_w & 0);

/// Run policy or target check for dg check exec file.
effect(openat, fs_ro, read, close, mmap) fn dg_check_exec_file(path:int, sb:int, hdr:int) -> int =
  let lr = dg_lstat(path, sb) in
  lr < 0 ? 1 :
  (let mode_l = dg_get_u32_le(sb, 24) in
   is_symlink_mode(mode_l) == 1 ? 2 :
   (is_reg_file(mode_l) == 0 ? 1 :
    (let fd = dg_open_ro_nf(path) in
     let orc = bslice_check_open_rc(fd) in
     orc != 0 ? orc :
     (let sz = dg_get_i64_le(sb, 48) in
      let _z0 = bslice_put_u64_le(hdr, 0, 0) in
      let n = dg_read(fd, hdr, 4) in
      let _c = dg_close(fd) in
      let m = n > 0 ? dg_get_u32_le(hdr, 0) : 0 in
      eval_exec_check(0, mode_l, sz, m, n, 132391) + ((_z0 + _c) & 0)))));

/// Read or load dg load tname.
effect(mmap) fn dg_load_tname(idx:int, p:int) -> int =
  idx == 0 ? dg_tname_0(p) :
  idx == 1 ? dg_tname_1(p) :
  idx == 2 ? dg_tname_2(p) :
  idx == 3 ? dg_tname_3(p) :
  idx == 4 ? dg_tname_4(p) :
  idx == 5 ? dg_tname_5(p) :
  idx == 6 ? dg_tname_6(p) :
  dg_tname_7(p);

/// Read or load dg load tpath.
effect(mmap) fn dg_load_tpath(idx:int, p:int) -> int =
  idx == 0 ? dg_tpath_0(p) :
  idx == 1 ? dg_tpath_1(p) :
  idx == 2 ? dg_tpath_2(p) :
  idx == 3 ? dg_tpath_3(p) :
  idx == 4 ? dg_tpath_4(p) :
  idx == 5 ? dg_tpath_5(p) :
  idx == 6 ? dg_tpath_6(p) :
  dg_tpath_7(p);

/// Read or load dg run target.
effect(openat, fs_ro, read, write, close, mmap) fn dg_run_target(idx:int, mem:int) -> int =
  let nb = mem + 0 in
  let pb = mem + 256 in
  let sb = mem + 512 in
  let hdr = mem + 768 in
  let ob = mem + 1024 in
  let nl = dg_load_tname(idx, nb) in
  let _pl = dg_load_tpath(idx, pb) in
  let rc1 = dg_check_exec_file(pb, sb, hdr) in
  let rc = idx == 3 ? (let _l = dg_tpath_lock(pb) in let rc2 = dg_check_exec_file(pb, sb, hdr) in verify_pair(rc1, rc2) + (_l & 0)) : rc1 in
  let fd = rc == 0 ? 1 : 2 in
  let l1 = dg_s_target(ob) in
  let _w1 = dg_emit_b(fd, ob, l1) in
  let _w2 = dg_emit_b(fd, nb, nl) in
  let l3 = rc == 0 ? dg_s_ok(ob) : (rc == 2 ? dg_s_fsym(ob) : dg_s_finv(ob)) in
  let _w3 = dg_emit_b(fd, ob, l3) in
  rc + ((_pl + _w1 + _w2 + _w3) & 0);

/// Helper function dg_run_all handling dg run all.
effect(openat, fs_ro, read, write, close, mmap) fn dg_run_all(mem:int) -> int =
  let r0 = dg_run_target(0, mem) in
  let r1 = dg_run_target(1, mem) in
  let r2 = dg_run_target(2, mem) in
  let r3 = dg_run_target(3, mem) in
  let r4 = dg_run_target(4, mem) in
  let r5 = dg_run_target(5, mem) in
  let r6 = dg_run_target(6, mem) in
  let r7 = dg_run_target(7, mem) in
  let ok = (r0 == 0 ? 1 : 0) + (r1 == 0 ? 1 : 0) + (r2 == 0 ? 1 : 0) + (r3 == 0 ? 1 : 0) +
           (r4 == 0 ? 1 : 0) + (r5 == 0 ? 1 : 0) + (r6 == 0 ? 1 : 0) + (r7 == 0 ? 1 : 0) in
  let fail = 8 - ok in
  let sym = (r0 == 2 || r1 == 2 || r2 == 2 || r3 == 2 || r4 == 2 || r5 == 2 || r6 == 2 || r7 == 2) ? 1 : 0 in
  let mrc = sym == 1 ? 2 : (fail > 0 ? 1 : 0) in
  let ob = mem + 1024 in
  let tmp = mem + 1280 in
  let l1 = dg_s_suite(ob) in
  let _w1 = dg_emit_b(1, ob, l1) in
  let _w2 = dg_emit_digit(1, tmp, ok) in
  let l3 = dg_s_fail(ob) in
  let _w3 = dg_emit_b(1, ob, l3) in
  let _w4 = dg_emit_digit(1, tmp, fail) in
  let l5 = dg_s_total(ob) in
  let _w5 = dg_emit_b(1, ob, l5) in
  let _w6 = dg_emit_digit(1, tmp, mrc) in
  let l7 = dg_s_nl(ob) in
  let _w7 = dg_emit_b(1, ob, l7) in
  mrc + ((_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);

/// Compare or query dg match t.
effect(mmap) fn dg_match_t(arg:int, nb:int, idx:int) -> int =
  let _n = dg_load_tname(idx, nb) in
  dg_streq(arg, nb + (_n & 0));

/// Read or load dg find target.
effect(mmap) fn dg_find_target(arg:int, nb:int, idx:int) -> int =
  dg_match_t(arg, nb, 0) == 1 ? 0 :
  dg_match_t(arg, nb, 1) == 1 ? 1 :
  dg_match_t(arg, nb, 2) == 1 ? 2 :
  dg_match_t(arg, nb, 3) == 1 ? 3 :
  dg_match_t(arg, nb, 4) == 1 ? 4 :
  dg_match_t(arg, nb, 5) == 1 ? 5 :
  dg_match_t(arg, nb, 6) == 1 ? 6 :
  dg_match_t(arg, nb, 7) == 1 ? 7 :
  (0 - 1);

/// Run policy or target check for run policy selftest.
fn run_policy_selftest() -> int =
  eval_exec_check(0, 33261, 156248, 1179403647, 4, 132391) != 0 ? 1 :
  eval_exec_check(0, 33261, 17560, 1179403647, 4, 132391) != 0 ? 1 :
  eval_exec_check(0, 33261, 64, 1647255843, 4, 132391) != 0 ? 1 :
  eval_exec_check(0, 33261, 16, 8483, 2, 132391) != 0 ? 1 :
  verify_pair(0, 0) != 0 ? 1 :
  eval_exec_check(1, 0, 0, 0, 0, 132391) != 1 ? 1 :
  eval_exec_check(2, 0, 0, 0, 0, 132391) != 2 ? 1 :
  eval_exec_check(0, 41471, 64, 1179403647, 4, 132391) != 2 ? 1 :
  eval_exec_check(0, 33188, 156248, 1179403647, 4, 132391) != 1 ? 1 :
  eval_exec_check(0, 33261, 100, 558121282, 4, 132391) != 1 ? 1 :
  eval_exec_check(0, 33261, 0, 0, 0, 132391) != 1 ? 1 :
  eval_exec_check(0, 16877, 4096, 1179403647, 4, 132391) != 1 ? 1 :
  eval_exec_check(0, 33261, 100, 1179403647, 3, 132391) != 1 ? 1 :
  eval_exec_check(0, 33261, 156248, 1179403647, 4, 9999) != 3 ? 1 :
  verify_pair(0, 1) != 1 ? 1 :
  verify_pair(1, 0) != 1 ? 1 :
  verify_pair(2, 0) != 2 ? 1 :
  verify_pair(0, 2) != 2 ? 1 :
  bslice_check_open_rc(0 - 40) != 2 ? 1 :
  bslice_check_open_rc(0 - 2) != 1 ? 1 :
  bslice_check_open_rc(3) != 0 ? 1 :
  0;

/// Run policy or target check for dg run selftest.
effect(mmap, write) fn dg_run_selftest(mem:int) -> int =
  let ob = mem + 1024 in
  let rc = run_policy_selftest() in
  let l = rc == 0 ? dg_s_st_pass(ob) : dg_s_st_fail(ob) in
  let _w = dg_emit_b(rc == 0 ? 1 : 2, ob, l) in
  rc + (_w & 0);

/// Format and emit dg emit usage to stdout.
effect(mmap, write) fn dg_emit_usage(mem:int) -> int =
  let ob = mem + 1024 in
  let l = dg_s_usage(ob) in
  let _w = dg_emit_b(2, ob, l) in
  2 + (_w & 0);

/// Helper function dg_main handling dg main.
effect(openat, fs_ro, read, write, close, mmap) fn dg_main() -> int =
  let mem = dg_mmap_rw(8192) in
  let ob = mem + 1024 in
  let lit = mem + 1536 in
  let argc = cli_argc() in
  argc == 1 ? dg_run_all(mem) :
  (let a1 = cli_argv_ptr(1) in
   let _l1 = dg_s_all(lit) in
   (argc == 2 && dg_streq(a1, lit) == 1) ? dg_run_all(mem) :
   (let _l2 = dg_s_selftest(lit) in
    (argc == 2 && dg_streq(a1, lit) == 1) ? dg_run_selftest(mem) :
    (let _l3 = dg_s_check(lit) in
     (argc == 3 && dg_streq(a1, lit) == 1) ?
       (let a2 = cli_argv_ptr(2) in
        let idx = dg_find_target(a2, mem + 0, 0) in
        idx >= 0 ? dg_run_target(idx, mem) :
        (let lu = dg_s_unk(ob) in
         let _w1 = dg_emit_b(2, ob, lu) in
         let _w2 = dg_emit_cstr(2, a2) in
         let ln = dg_s_nl(ob) in
         let _w3 = dg_emit_b(2, ob, ln) in
         2 + ((_w1 + _w2 + _w3) & 0))) :
     (let _l4 = dg_s_exec(lit) in
      (argc == 3 && dg_streq(a1, lit) == 1) ?
        (let a2 = cli_argv_ptr(2) in
         let rc = dg_check_exec_file(a2, mem + 512, mem + 768) in
         let fd = rc == 0 ? 1 : 2 in
         let le = rc == 0 ? dg_s_eok(ob) : (rc == 2 ? dg_s_esym(ob) : dg_s_einv(ob)) in
         let _w = dg_emit_b(fd, ob, le) in
         rc + (_w & 0)) :
      dg_emit_usage(mem)))));

/// Entry point allocating arena memory and dispatching de2_infra_ops_gs_gate CLI.
fn main() -> int = dg_main();
