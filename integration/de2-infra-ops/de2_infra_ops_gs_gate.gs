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
  let _0 = buf_set_u64(p, 0, 7165064483209180463) in
  let _1 = buf_set_u64(p, 8, 8675448462125263969) in
  let _2 = buf_set_u64(p, 16, 8011114723215893349) in
  let _3 = buf_set_u64(p, 24, 3273669850704999280) in
  let _4 = buf_set_u64(p, 32, 8752290014008669031) in
  let _5 = buf_set_u64(p, 40, 8462931564616969311) in
  let _6 = buf_set_u64(p, 48, 7380385139532455790) in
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
  let _0 = buf_set_u64(p, 0, 4428012001347007264) in
  let _1 = buf_set_u64(p, 8, 734154236587166543) in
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
  let _0 = buf_set_u64(p, 0, 8391162081330357619) in
  let _1 = buf_set_u64(p, 8, 7022273261228609597) in
  let _2 = buf_set_u64(p, 16, 736406105158412146) in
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
  let _0 = buf_set_u64(p, 0, 741773688711772261) in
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
   ca != cb ? (let _z = buf_set_u64(ctx, 16, 0) in ctx + (_z & 0)) :
   ca == 0 ? (let _z = buf_set_u64(ctx, 16, 2) in ctx + (_z & 0)) :
   ctx);

/// Compare or query dg streq.
effect(mmap) fn dg_streq(a:int, b:int) -> int =
  (a == 0 || b == 0) ? 0 :
  (let ctx = dg_mmap_rw(64) in
   let _0 = buf_set_u64(ctx, 0, a) in
   let _1 = buf_set_u64(ctx, 8, b) in
   let _2 = buf_set_u64(ctx, 16, 1) in
   let c1 = iterate(dg_streq_step, 64, ctx + ((_0 + _1 + _2) & 0)) in
   let r = buf_u64(c1, 16) in
   (r == 2 || r == 1) ? 1 : 0);

/// Execute one iteration step for dg strlen.
effect(mmap) fn dg_strlen_step(ctx:int, i:int) -> int =
  let done = buf_u64(ctx, 16) in
  done != 0 ? ctx :
  (let a = buf_u64(ctx, 0) in
   dg_cb(a, i) == 0 ? (let _0 = buf_set_u64(ctx, 8, i) in let _1 = buf_set_u64(ctx, 16, 1) in ctx + ((_0 + _1) & 0)) : ctx);

/// Helper function dg_strlen handling dg strlen.
effect(mmap) fn dg_strlen(a:int) -> int =
  a == 0 ? 0 :
  (let ctx = dg_mmap_rw(64) in
   let _0 = buf_set_u64(ctx, 0, a) in
   let _1 = buf_set_u64(ctx, 8, 256) in
   let _2 = buf_set_u64(ctx, 16, 0) in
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
      let _z0 = buf_set_u64(hdr, 0, 0) in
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
  eval_omniroute_hc_simple(200, 0) != 0 ? 1 :
  eval_omniroute_hc_simple(204, 1) != 0 ? 1 :
  eval_omniroute_hc_simple(503, 0) != 1 ? 1 :
  eval_omniroute_hc_simple(0, 124) != 2 ? 1 :
  eval_omniroute_hc_simple(0 - 1, 0) != (0 - 1) ? 1 :
  eval_server_health(10, 10, 20, 0, 50, 0, 0) != 0 ? 1 :
  eval_server_health(85, 85, 90, 50, 200, 1, 2) != 127 ? 1 :
  eval_server_health(0 - 1, 0, 0, 0, 0, 0, 0) != (0 - 1) ? 1 :
  eval_mirror_verify(0, 0, 0, 0) != 0 ? 1 :
  eval_mirror_verify(0, 1, 0, 0) != 1 ? 1 :
  eval_mirror_verify(0 - 1, 0, 0, 0) != (0 - 1) ? 1 :
  eval_backlog_status(5, 0, 0) != 0 ? 1 :
  eval_backlog_status(0, 0, 0) != 1 ? 1 :
  eval_backlog_status(5, 0, 1) != 1 ? 1 :
  eval_backlog_status(0 - 1, 0, 0) != (0 - 1) ? 1 :
  eval_backlog_guard(100, 100, 0, 0) != 0 ? 1 :
  eval_backlog_guard(100, 100, 0, 1) != 1 ? 1 :
  eval_backlog_guard(100, 100, 1, 0) != 2 ? 1 :
  eval_backlog_guard(0, 100, 0, 0) != 3 ? 1 :
  eval_backlog_guard(0, 0, 0, 0) != 4 ? 1 :
  eval_backlog_guard(100, 100, 0, 2) != (0 - 1) ? 1 :
  eval_worktree_hygiene(0, 0, 0, 1) != 0 ? 1 :
  eval_worktree_hygiene(1, 0, 0, 1) != 1 ? 1 :
  eval_worktree_hygiene(0, 1, 0, 0) != 1 ? 1 :
  eval_worktree_hygiene(0, 0, 0, 2) != (0 - 1) ? 1 :
  eval_boot_notify(1, 1) != 0 ? 1 :
  eval_boot_notify(2, 0) != 1 ? 1 :
  eval_boot_notify(0, 0) != 2 ? 1 :
  eval_boot_notify(0, 1) != 3 ? 1 :
  eval_boot_notify(3, 0) != (0 - 1) ? 1 :
  eval_claude_ipv6_port(1, 0) != 10811 ? 1 :
  eval_claude_ipv6_port(1, 10815) != 10816 ? 1 :
  eval_claude_ipv6_port(0, 10815) != 0 ? 1 :
  eval_claude_ipv6_port(1, 65535) != (0 - 1) ? 1 :
  eval_gemini_ipv6_port(1, 0, 0, 0) != 21001 ? 1 :
  eval_gemini_ipv6_port(1, 21004, 5, 4) != 21005 ? 1 :
  eval_gemini_ipv6_port(1, 21004, 5, 5) != 1 ? 1 :
  eval_gemini_ipv6_port(0, 21004, 0, 0) != 0 ? 1 :
  eval_gemini_ipv6_port(2, 0, 0, 0) != (0 - 1) ? 1 :
  eval_tcpmss_rules(1, 1, 0) != 0 ? 1 :
  eval_tcpmss_rules(0, 0, 1) != 7 ? 1 :
  eval_tcpmss_rules(2, 0, 0) != (0 - 1) ? 1 :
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



// === P1 dispatch hook & omniroute-healthcheck.sh pure-GS policy ===
/// Match --p1-dispatch.
effect(mmap) fn dg_eq_p1_dispatch(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8316288332182072621 && dg_cb(p, 8) == 112 && dg_cb(p, 9) == 97 && dg_cb(p, 10) == 116 && dg_cb(p, 11) == 99 && dg_cb(p, 12) == 104 && dg_cb(p, 13) == 0 ? 1 : 0);
/// Match omniroute-db-plan.
effect(mmap) fn dg_eq_p1_db_plan(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8391736017860586863 && buf_u64(p, 8) == 7020109259390332261 && dg_cb(p, 16) == 110 && dg_cb(p, 17) == 0 ? 1 : 0);
/// Match omniroute-hc-eval.
effect(mmap) fn dg_eq_p1_hc_eval(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8391736017860586863 && buf_u64(p, 8) == 7022911914546572645 && dg_cb(p, 16) == 108 && dg_cb(p, 17) == 0 ? 1 : 0);
/// Match --omniroute-hc-simple-eval.
effect(mmap) fn dg_eq_hc_simple(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8030597008558337325 && buf_u64(p, 8) == 8299398987403064437 && buf_u64(p, 16) == 8531274982757526889 && dg_cb(p, 24) == 97 && dg_cb(p, 25) == 108 && dg_cb(p, 26) == 0 ? 1 : 0);
/// Emit P1 db-plan.
effect(mmap) fn dg_s_p1_db(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4706353184746975568) in
  let _1 = buf_set_u64(p, 8, 8247064188397568852) in
  let _2 = buf_set_u64(p, 16, 7795568645537492015) in
  let _3 = buf_set_u64(p, 24, 7435270797274735209) in
  let _4 = buf_set_u64(p, 32, 7959395869754077043) in
  let _5 = buf_set_u64(p, 40, 7598528538205775214) in
  let _6 = buf_set_u64(p, 48, 7016438222194829676) in
  let _7 = buf_set_u64(p, 56, 7380385139549365365) in
  let _8 = buf_set_u64(p, 64, 8244242009174125856) in
  let _9 = buf_set_u64(p, 72, 3270286425562838383) in
  let _10 = buf_set_u64(p, 77, 751645306183836260) in
  85 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
/// Emit P1 hc-eval.
effect(mmap) fn dg_s_p1_hc(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4706353184746975568) in
  let _1 = buf_set_u64(p, 8, 8247064188397568852) in
  let _2 = buf_set_u64(p, 16, 7795568645537492015) in
  let _3 = buf_set_u64(p, 24, 7435270797274735209) in
  let _4 = buf_set_u64(p, 32, 7959395869754077043) in
  let _5 = buf_set_u64(p, 40, 7598528538205775214) in
  let _6 = buf_set_u64(p, 48, 7016438222194829676) in
  let _7 = buf_set_u64(p, 56, 7380385139549365365) in
  let _8 = buf_set_u64(p, 64, 8244242009174125856) in
  let _9 = buf_set_u64(p, 72, 3270572298586060143) in
  let _10 = buf_set_u64(p, 77, 751082398995538792) in
  85 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
/// Emit P1 unknown subcommand error listing all 5 valid subcommands.
effect(mmap) fn dg_s_p1_unk(p:int) -> int = 153 + ((buf_set_u64(p, 0, 7959303351340976215) + buf_set_u64(p, 8, 3553375764817604203) + buf_set_u64(p, 16, 7885080995239916320) + buf_set_u64(p, 24, 4204190817321250401) + buf_set_u64(p, 32, 8462108022002249504) + buf_set_u64(p, 40, 7813795254098552180) + buf_set_u64(p, 48, 8244242009179319905) + buf_set_u64(p, 56, 3270572298586060143) + buf_set_u64(p, 64, 8536974949819184741) + buf_set_u64(p, 72, 8317692706003185264) + buf_set_u64(p, 80, 8388357205806380137) + buf_set_u64(p, 88, 8244242009179320943) + buf_set_u64(p, 96, 3270566801027921263) + buf_set_u64(p, 104, 7023132048834323820) + buf_set_u64(p, 112, 8033409563445715828) + buf_set_u64(p, 120, 7310597216650489453) + buf_set_u64(p, 128, 7306080452898615341) + buf_set_u64(p, 136, 8319390330301197682) + buf_set_u64(p, 144, 7526470944284832301) + buf_set_u64(p, 145, 749976217505391986)) & 0);
/// Emit ok.
effect(mmap) fn dg_s_hcs_ok(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8015684336579011425) in
  let _1 = buf_set_u64(p, 2, 750816072523802996) in
  10 + ((_0 + _1) & 0);
/// Emit restarted.
effect(mmap) fn dg_s_hcs_rs(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8231857118692795233) in
  let _1 = buf_set_u64(p, 8, 7234316411050685285) in
  let _2 = buf_set_u64(p, 9, 748834988859946099) in
  17 + ((_0 + _1 + _2) & 0);
/// Emit kill_reset_start.
effect(mmap) fn dg_s_hcs_kr(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7727453960427299681) in
  let _1 = buf_set_u64(p, 8, 7310298162054065257) in
  let _2 = buf_set_u64(p, 16, 753352800568827764) in
  24 + ((_0 + _1 + _2) & 0);
/// Emit err.
effect(mmap) fn dg_s_hcs_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 2319952373620171621) in
  let _5 = buf_set_u64(p, 40, 7018690068163227502) in
  let _6 = buf_set_u64(p, 48, 8389758743699941748) in
  let _7 = buf_set_u64(p, 56, 5279919104095250277) in
  let _8 = buf_set_u64(p, 64, 7957138356454832728) in
  let _9 = buf_set_u64(p, 72, 7506767704757334633) in
  let _10 = buf_set_u64(p, 80, 7308339910538374499) in
  let _11 = buf_set_u64(p, 88, 7510913928410850605) in
  let _12 = buf_set_u64(p, 96, 7309971254359913588) in
  let _13 = buf_set_u64(p, 104, 7165894910839714931) in
  let _14 = buf_set_u64(p, 106, 738136731814228577) in
  114 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14) & 0);
/// Parse unsigned decimal step stopping cleanly at NUL.
effect(mmap) fn dg_pu64_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (let c = dg_cb(p, i) in c == 0 ? (0 - 2 - acc) : ((c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - 1)));
/// Parse NUL-terminated decimal string into st[0]; return 1 if valid.
effect(mmap) fn dg_parse_u64(p:int, st:int) -> int =
  p == 0 ? 0 : (let c0 = dg_cb(p, 0) in (c0 < 48 || c0 > 57) ? 0 : (let v = iterate(dg_pu64_step, 20, 0, p) in v > (0 - 2) ? 0 : (let _s = buf_set_u64(st, 0, 0 - 2 - v) in 1 + (_s & 0))));
/// Pure decision for omniroute-healthcheck.sh: 0=ok, 1=restarted, 2=kill_reset_start, -1=invalid.
fn eval_omniroute_hc_simple(hc:int, rr:int) -> int =
  (hc < 0 || rr < 0) ? (0 - 1) : ((hc >= 200 && hc <= 299) ? 0 : (rr == 0 ? 1 : 2));
/// Match myvpn-transit-monitor.
effect(mmap) fn dg_eq_p1_mtm(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 8247266769978685805 && buf_u64(p, 8) == 8029123688680091233 && dg_cb(p, 16) == 110 && dg_cb(p, 17) == 105 && dg_cb(p, 18) == 116 && dg_cb(p, 19) == 111 && dg_cb(p, 20) == 114 && dg_cb(p, 21) == 0 ? 1 : 0);

/// Match omniroute-cc-lenec-watchdog.
effect(mmap) fn dg_eq_p1_ocw(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 8391736017860586863 && buf_u64(p, 8) == 7954883259016621413 && buf_u64(p, 16) == 7521983764598973285 && dg_cb(p, 24) == 100 && dg_cb(p, 25) == 111 && dg_cb(p, 26) == 103 && dg_cb(p, 27) == 0 ? 1 : 0);

/// Match omniroute-provider-limits-refresh.
effect(mmap) fn dg_eq_p1_opl(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 8391736017860586863 && buf_u64(p, 8) == 7235444497380814181 && buf_u64(p, 16) == 8388356080508170853 && buf_u64(p, 24) == 8315178071123701107 && dg_cb(p, 32) == 104 && dg_cb(p, 33) == 0 ? 1 : 0);

/// Emit P1 myvpn-transit-monitor dispatch command.
effect(mmap) fn dg_s_p1_mtm(p:int) -> int = 89 + ((buf_set_u64(p, 0, 4706353184746975568) + buf_set_u64(p, 8, 8247064188397568852) + buf_set_u64(p, 16, 7795568645537492015) + buf_set_u64(p, 24, 7435270797274735209) + buf_set_u64(p, 32, 7959395869754077043) + buf_set_u64(p, 40, 7598528538205775214) + buf_set_u64(p, 48, 7016438222194829676) + buf_set_u64(p, 56, 7380385139549365365) + buf_set_u64(p, 64, 7957990805458464032) + buf_set_u64(p, 72, 8388362698872747053) + buf_set_u64(p, 80, 8245937438911851821) + buf_set_u64(p, 81, 752786633500028781)) & 0);

/// Emit P1 omniroute-cc-lenec-watchdog dispatch command.
effect(mmap) fn dg_s_p1_ocw(p:int) -> int = 95 + ((buf_set_u64(p, 0, 4706353184746975568) + buf_set_u64(p, 8, 8247064188397568852) + buf_set_u64(p, 16, 7795568645537492015) + buf_set_u64(p, 24, 7435270797274735209) + buf_set_u64(p, 32, 7959395869754077043) + buf_set_u64(p, 40, 7598528538205775214) + buf_set_u64(p, 48, 7016438222194829676) + buf_set_u64(p, 56, 7380385139549365365) + buf_set_u64(p, 64, 8244242009174125856) + buf_set_u64(p, 72, 3270566801027921263) + buf_set_u64(p, 80, 7023132048834323820) + buf_set_u64(p, 87, 749690340019237985)) & 0);

/// Emit P1 omniroute-provider-limits-refresh dispatch command.
effect(mmap) fn dg_s_p1_opl(p:int) -> int = 101 + ((buf_set_u64(p, 0, 4706353184746975568) + buf_set_u64(p, 8, 8247064188397568852) + buf_set_u64(p, 16, 7795568645537492015) + buf_set_u64(p, 24, 7435270797274735209) + buf_set_u64(p, 32, 7959395869754077043) + buf_set_u64(p, 40, 7598528538205775214) + buf_set_u64(p, 48, 7016438222194829676) + buf_set_u64(p, 56, 7380385139549365365) + buf_set_u64(p, 64, 8244242009174125856) + buf_set_u64(p, 72, 8030604425832985967) + buf_set_u64(p, 80, 7596496640817785206) + buf_set_u64(p, 88, 7378429104052529517) + buf_set_u64(p, 93, 749976217505391986)) & 0);

/// Match --p4-cron-precheck.
effect(mmap) fn dg_eq_p4_cron(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 8030590131359460653 && buf_u64(p, 8) == 7307199682771430766 && dg_cb(p, 16) == 99 && dg_cb(p, 17) == 107 && dg_cb(p, 18) == 0 ? 1 : 0);

/// Match --p4-cron-precheck-selftest.
effect(mmap) fn dg_eq_p4_cron_st(p:int) -> int = p == 0 ? 0 : (buf_u64(p, 0) == 8030590131359460653 && buf_u64(p, 8) == 7307199682771430766 && buf_u64(p, 16) == 8387510539003980643 && dg_cb(p, 24) == 101 && dg_cb(p, 25) == 115 && dg_cb(p, 26) == 116 && dg_cb(p, 27) == 0 ? 1 : 0);

/// Write /etc/cron.d/telega-bot-watchdog path.
effect(mmap) fn dg_s_p4_c1(p:int) -> int = 32 + ((buf_set_u64(p, 0, 8030590140738200879) + buf_set_u64(p, 8, 7308327845001178734) + buf_set_u64(p, 16, 8587648086202736999) + buf_set_u64(p, 24, 29114399639958625)) & 0);

/// Write /etc/cron.d/telegram_to_max_tmp_media_cleanup path.
effect(mmap) fn dg_s_p4_c2(p:int) -> int = 46 + ((buf_set_u64(p, 0, 8030590140738200879) + buf_set_u64(p, 8, 7308327845001178734) + buf_set_u64(p, 16, 6876843109223854695) + buf_set_u64(p, 24, 6877116977580106093) + buf_set_u64(p, 32, 7810191050775225709) + buf_set_u64(p, 38, 31654314332482659)) & 0);

/// Write de2_bin_cron_closure_gate.elf path.
effect(mmap) fn dg_s_p4_e1(p:int) -> int = 52 + ((buf_set_u64(p, 0, 7165064483209180463) + buf_set_u64(p, 8, 8675448462125263969) + buf_set_u64(p, 16, 7306016668200690533) + buf_set_u64(p, 24, 8242536670837235506) + buf_set_u64(p, 32, 8463230636073643631) + buf_set_u64(p, 40, 3343206260087416178) + buf_set_u64(p, 44, 28829629450384481)) & 0);

/// Write de2_bin_cron_telega_watchdog_core.elf path.
effect(mmap) fn dg_s_p4_e2(p:int) -> int = 60 + ((buf_set_u64(p, 0, 7165064483209180463) + buf_set_u64(p, 8, 8675448462125263969) + buf_set_u64(p, 16, 7306016668200690533) + buf_set_u64(p, 24, 8242536670837235506) + buf_set_u64(p, 32, 7450480341554261615) + buf_set_u64(p, 40, 7235142152873271137) + buf_set_u64(p, 48, 3343204121126594415) + buf_set_u64(p, 52, 28829629450383983)) & 0);

/// Write de2_bin_cron_tg_max_cleanup_core.elf path.
effect(mmap) fn dg_s_p4_e3(p:int) -> int = 59 + ((buf_set_u64(p, 0, 7165064483209180463) + buf_set_u64(p, 8, 8675448462125263969) + buf_set_u64(p, 16, 7306016668200690533) + buf_set_u64(p, 24, 8242536670837235506) + buf_set_u64(p, 32, 7020372292079152751) + buf_set_u64(p, 40, 8461807838113783672) + buf_set_u64(p, 48, 7290876388928872304) + buf_set_u64(p, 51, 28829629450383983)) & 0);

/// Write P4 cron precheck output template.
effect(mmap) fn dg_s_p4_fmt(p:int) -> int = 99 + ((buf_set_u64(p, 0, 6867513696522810448) + buf_set_u64(p, 8, 5423254552952787536) + buf_set_u64(p, 16, 7310573023049966368) + buf_set_u64(p, 24, 7142762049194911084) + buf_set_u64(p, 32, 7020381143655411570) + buf_set_u64(p, 40, 6874301062815169912) + buf_set_u64(p, 48, 7286877237338726759) + buf_set_u64(p, 56, 7450480341554259564) + buf_set_u64(p, 64, 6874301062815169889) + buf_set_u64(p, 72, 2319421395335735156) + buf_set_u64(p, 80, 8295688990405520239) + buf_set_u64(p, 88, 4703514426936156532) + buf_set_u64(p, 91, 742048583309423477)) & 0);

/// Write P4 selftest PASS line.
effect(mmap) fn dg_s_p4_st_ok(p:int) -> int = 31 + ((buf_set_u64(p, 0, 6867513696522810448) + buf_set_u64(p, 8, 5423254552952787536) + buf_set_u64(p, 16, 6000294739445109599) + buf_set_u64(p, 23, 744029903430440019)) & 0);

/// Write P4 selftest FAIL line.
effect(mmap) fn dg_s_p4_st_bad(p:int) -> int = 31 + ((buf_set_u64(p, 0, 6867513696522810448) + buf_set_u64(p, 8, 5423254552952787536) + buf_set_u64(p, 16, 6000294739445109599) + buf_set_u64(p, 23, 742048583309415507)) & 0);

/// Open path read-only with O_NOFOLLOW and return 1 if accessible, else 0.
effect(openat, fs_ro, close, mmap) fn dg_p4_exists(path:int) -> int =
  let fd = dg_open_ro_nf(path) in
  fd < 0 ? 0 : (1 + (dg_close(fd) & 0));

/// Patch PASS over FAIL in P4 precheck output buffer at offset 94.
effect(mmap) fn dg_p4_mark_pass(ob:int) -> int =
  buf_set_byte(ob, 94, 80) + buf_set_byte(ob, 95, 65) +
  buf_set_byte(ob, 96, 83) + buf_set_byte(ob, 97, 83);

/// Run read-only P4 cron-refs precheck across 2 cron files and 3 pure-GS cron ELF binaries.
effect(openat, fs_ro, close, mmap, write) fn dg_do_p4_cron_precheck(ob:int, pb:int) -> int =
  let c1 = dg_p4_exists(pb + (dg_s_p4_c1(pb) & 0)) in
  let c2 = dg_p4_exists(pb + (dg_s_p4_c2(pb) & 0)) in
  let e1 = dg_p4_exists(pb + (dg_s_p4_e1(pb) & 0)) in
  let e2 = dg_p4_exists(pb + (dg_s_p4_e2(pb) & 0)) in
  let e3 = dg_p4_exists(pb + (dg_s_p4_e3(pb) & 0)) in
  let tot = c1 + c2 + e1 + e2 + e3 in
  let ln = dg_s_p4_fmt(ob) in
  let _p = buf_set_byte(ob, 29, 48 + c1) + buf_set_byte(ob, 42, 48 + c2) +
           buf_set_byte(ob, 53, 48 + e1) + buf_set_byte(ob, 66, 48 + e2) +
           buf_set_byte(ob, 78, 48 + e3) + buf_set_byte(ob, 83, 48 + tot) +
           (tot == 5 ? dg_p4_mark_pass(ob) : 0) in
  let _w = dg_emit_b(1, ob, ln) in
  (tot == 5 ? 0 : 1) + ((_p + _w) & 0);

/// Run in-memory selftest for P4 cron precheck formatter and PASS patching.
effect(mmap, write) fn dg_do_p4_cron_precheck_selftest(ob:int) -> int =
  let _ln = dg_s_p4_fmt(ob) in
  let _p = dg_p4_mark_pass(ob) in
  let ok = (dg_cb(ob, 94) == 80 && dg_cb(ob, 95) == 65 &&
            dg_cb(ob, 96) == 83 && dg_cb(ob, 97) == 83) ? 1 : 0 in
  ok == 1 ? (0 + ((dg_emit_b(1, ob, dg_s_p4_st_ok(ob)) + _ln + _p) & 0)) :
            (1 + ((dg_emit_b(2, ob, dg_s_p4_st_bad(ob)) + _ln + _p) & 0));

/// Dispatch --p1-dispatch <subcmd> to canonical pure-GS P1 commands.
effect(mmap, write) fn dg_do_p1_dispatch(a2:int, ob:int) -> int =
  dg_eq_p1_db_plan(a2) == 1 ? (let l = dg_s_p1_db(ob) in let _w = dg_emit_b(1, ob, l) in 0 + (_w & 0)) : (
  dg_eq_p1_hc_eval(a2) == 1 ? (let l = dg_s_p1_hc(ob) in let _w = dg_emit_b(1, ob, l) in 0 + (_w & 0)) : (
  dg_eq_p1_mtm(a2) == 1 ? (let l = dg_s_p1_mtm(ob) in let _w = dg_emit_b(1, ob, l) in 0 + (_w & 0)) : (
  dg_eq_p1_ocw(a2) == 1 ? (let l = dg_s_p1_ocw(ob) in let _w = dg_emit_b(1, ob, l) in 0 + (_w & 0)) : (
  dg_eq_p1_opl(a2) == 1 ? (let l = dg_s_p1_opl(ob) in let _w = dg_emit_b(1, ob, l) in 0 + (_w & 0)) : (
  let l = dg_s_p1_unk(ob) in let _w = dg_emit_b(2, ob, l) in 2 + (_w & 0))))));
/// Evaluate --omniroute-hc-simple-eval <http_code> <restart_rc>.
effect(mmap, write) fn dg_do_hc_simple(argc:int, ob:int, st:int) -> int =
  argc != 4 ? (let l = dg_s_hcs_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let hc = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let rr = buf_u64(st, 0) in
  let rc = (k0 == 1 && k1 == 1) ? eval_omniroute_hc_simple(hc, rr) : (0 - 1) in
  rc < 0 ? (let l = dg_s_hcs_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let l = rc == 0 ? dg_s_hcs_ok(ob) : (rc == 1 ? dg_s_hcs_rs(ob) : dg_s_hcs_kr(ob)) in
  let _w = dg_emit_b(1, ob, l) in rc + (_w & 0)));



// === P3 batch 2: server-health, mirror-verify, backlog-status policies ===
/// Match --server-health-eval.
effect(mmap) fn dg_eq_sh_eval(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8243124926671957293 && buf_u64(p, 8) == 3271993138123991085 && dg_cb(p, 16) == 101 && dg_cb(p, 17) == 118 && dg_cb(p, 18) == 97 && dg_cb(p, 19) == 108 && dg_cb(p, 20) == 0 ? 1 : 0);
/// Match --mirror-verify-eval.
effect(mmap) fn dg_eq_mv_eval(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8245935278459268397 && buf_u64(p, 8) == 3276762806965597741 && dg_cb(p, 16) == 101 && dg_cb(p, 17) == 118 && dg_cb(p, 18) == 97 && dg_cb(p, 19) == 108 && dg_cb(p, 20) == 0 ? 1 : 0);
/// Match --backlog-status-eval.
effect(mmap) fn dg_eq_bs_eval(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8028910310274510125 && buf_u64(p, 8) == 8319683848551214439 && dg_cb(p, 16) == 45 && dg_cb(p, 17) == 101 && dg_cb(p, 18) == 118 && dg_cb(p, 19) == 97 && dg_cb(p, 20) == 108 && dg_cb(p, 21) == 0 ? 1 : 0);
/// Emit server-health breach mask prefix.
effect(mmap) fn dg_s_sh_hdr(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7520855682836489587) in
  let _1 = buf_set_u64(p, 8, 8242255170275926373) in
  let _2 = buf_set_u64(p, 16, 8314046643643310437) in
  let _3 = buf_set_u64(p, 18, 4425757921105635427) in
  26 + ((_0 + _1 + _2 + _3) & 0);
/// Emit server-health error.
effect(mmap) fn dg_s_sh_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 2321359748503724901) in
  let _5 = buf_set_u64(p, 40, 7018690068163227502) in
  let _6 = buf_set_u64(p, 48, 8389758743699941748) in
  let _7 = buf_set_u64(p, 56, 5279919104095250277) in
  let _8 = buf_set_u64(p, 64, 8243121330839370328) in
  let _9 = buf_set_u64(p, 72, 7809634726950626678) in
  let _10 = buf_set_u64(p, 80, 2336349467829954676) in
  let _11 = buf_set_u64(p, 88, 4332531472749126716) in
  let _12 = buf_set_u64(p, 96, 4332531446728060521) in
  let _13 = buf_set_u64(p, 104, 8607289422019126637) in
  let _14 = buf_set_u64(p, 112, 7020949349588693089) in
  let _15 = buf_set_u64(p, 120, 7811882120374140516) in
  let _16 = buf_set_u64(p, 128, 7525080928482124901) in
  let _17 = buf_set_u64(p, 136, 738160878472159589) in
  144 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17) & 0);
/// Emit mirror OK.
effect(mmap) fn dg_s_mv_ok(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5709845725562693997) in
  let _1 = buf_set_u64(p, 2, 741773688964084338) in
  10 + ((_0 + _1) & 0);
/// Emit mirror DRIFT.
effect(mmap) fn dg_s_mv_dr(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4917212191145486701) in
  let _1 = buf_set_u64(p, 5, 744297119149735282) in
  13 + ((_0 + _1) & 0);
/// Emit mirror-verify error.
effect(mmap) fn dg_s_mv_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 2320515323573592933) in
  let _5 = buf_set_u64(p, 40, 7018690068163227502) in
  let _6 = buf_set_u64(p, 48, 8389758743699941748) in
  let _7 = buf_set_u64(p, 56, 5279919104095250277) in
  let _8 = buf_set_u64(p, 64, 8244240633676446296) in
  let _9 = buf_set_u64(p, 72, 7598247079570468722) in
  let _10 = buf_set_u64(p, 80, 2336349467829959014) in
  let _11 = buf_set_u64(p, 88, 7526486254955098684) in
  let _12 = buf_set_u64(p, 96, 7232553907077783614) in
  let _13 = buf_set_u64(p, 104, 8462892758966101609) in
  let _14 = buf_set_u64(p, 112, 4332531459864878898) in
  let _15 = buf_set_u64(p, 120, 7378700919307924850) in
  let _16 = buf_set_u64(p, 122, 738139978976223026) in
  130 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0);
/// Emit backlog VALID.
effect(mmap) fn dg_s_bs_ok(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 6214214686792045651) in
  let _1 = buf_set_u64(p, 5, 739796830658116947) in
  13 + ((_0 + _1) & 0);
/// Emit backlog INVALID.
effect(mmap) fn dg_s_bs_bad(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5277465964298982483) in
  let _1 = buf_set_u64(p, 7, 739796830658121289) in
  15 + ((_0 + _1) & 0);
/// Emit backlog-status error.
effect(mmap) fn dg_s_bs_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 2320233848596882277) in
  let _5 = buf_set_u64(p, 40, 7018690068163227502) in
  let _6 = buf_set_u64(p, 48, 8389758743699941748) in
  let _7 = buf_set_u64(p, 56, 5279919104095250277) in
  let _8 = buf_set_u64(p, 64, 7161112828665936472) in
  let _9 = buf_set_u64(p, 72, 7022364357823523947) in
  let _10 = buf_set_u64(p, 80, 7809653405763466612) in
  let _11 = buf_set_u64(p, 88, 4498077280550272032) in
  let _12 = buf_set_u64(p, 96, 8318833999042919456) in
  let _13 = buf_set_u64(p, 104, 6875698586319593534) in
  let _14 = buf_set_u64(p, 112, 8386662845389893475) in
  let _15 = buf_set_u64(p, 115, 738154332656594022) in
  123 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0);
/// Write decimal value 0..127 at dst+o; return new offset.
effect(mmap) fn dg_wr_dec_127(dst:int, o:int, v:int) -> int =
  v >= 100 ? (
    let _w = buf_set_byte(dst, o, 49) + buf_set_byte(dst, o + 1, 48 + ((v / 10) % 10)) + buf_set_byte(dst, o + 2, 48 + (v % 10)) in
    (o + 3) + (_w & 0)
  ) : (
  v >= 10 ? (
    let _w = buf_set_byte(dst, o, 48 + (v / 10)) + buf_set_byte(dst, o + 1, 48 + (v % 10)) in
    (o + 2) + (_w & 0)
  ) : (
    let _w = buf_set_byte(dst, o, 48 + v) in
    (o + 1) + (_w & 0)
  ));
/// Pure 7-bit breach mask for server-health.sh thresholds (always exits 0 on valid metrics).
fn eval_server_health(disk:int, inode:int, mem:int, swap:int, load:int, failed:int, unhl:int) -> int =
  (disk < 0 || inode < 0 || mem < 0 || swap < 0 || load < 0 || failed < 0 || unhl < 0) ? (0 - 1) : (
    (disk >= 85 ? 1 : 0) + (inode >= 85 ? 2 : 0) + (mem >= 90 ? 4 : 0) +
    (swap >= 50 ? 8 : 0) + (load >= 200 ? 16 : 0) + (failed > 0 ? 32 : 0) + (unhl > 0 ? 64 : 0)
  );
/// Pure decision for myvpn-mirror-verify.sh: 0=OK, 1=DRIFT, -1=invalid.
fn eval_mirror_verify(r1s:int, r1d:int, r2s:int, r2d:int) -> int =
  (r1s < 0 || r1d < 0 || r2s < 0 || r2d < 0) ? (0 - 1) : (
    (r1s == 0 && r1d == 0 && r2s == 0 && r2d == 0) ? 0 : 1
  );
/// Pure decision for agent-backlog-status.sh: 0=VALID, 1=INVALID, -1=invalid.
fn eval_backlog_status(total:int, errors:int, locks:int) -> int =
  (total < 0 || errors < 0 || locks < 0) ? (0 - 1) : (
    (total > 0 && errors == 0 && locks == 0) ? 0 : 1
  );
/// Handle --server-health-eval (always exits 0 on valid inputs to avoid alert feedback loops).
effect(mmap, write) fn dg_do_sh_eval(argc:int, ob:int, st:int) -> int =
  argc != 9 ? (let l = dg_s_sh_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
  let k3 = dg_parse_u64(cli_argv_ptr(5), st) in let a3 = buf_u64(st, 0) in
  let k4 = dg_parse_u64(cli_argv_ptr(6), st) in let a4 = buf_u64(st, 0) in
  let k5 = dg_parse_u64(cli_argv_ptr(7), st) in let a5 = buf_u64(st, 0) in
  let k6 = dg_parse_u64(cli_argv_ptr(8), st) in let a6 = buf_u64(st, 0) in
  let m = (k0 + k1 + k2 + k3 + k4 + k5 + k6) == 7 ? eval_server_health(a0, a1, a2, a3, a4, a5, a6) : (0 - 1) in
  m < 0 ? (let l = dg_s_sh_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let o0 = dg_s_sh_hdr(ob) in
  let o1 = dg_wr_dec_127(ob, o0, m) in
  let _nl = buf_set_byte(ob, o1, 10) in
  let _w = dg_emit_b(1, ob, o1 + 1) in 0 + ((_nl + _w) & 0)));
/// Handle --mirror-verify-eval <ru1_ssh> <ru1_diff> <ru2_ssh> <ru2_diff>.
effect(mmap, write) fn dg_do_mv_eval(argc:int, ob:int, st:int) -> int =
  argc != 6 ? (let l = dg_s_mv_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
  let k3 = dg_parse_u64(cli_argv_ptr(5), st) in let a3 = buf_u64(st, 0) in
  let rc = (k0 + k1 + k2 + k3) == 4 ? eval_mirror_verify(a0, a1, a2, a3) : (0 - 1) in
  rc < 0 ? (let l = dg_s_mv_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let l = rc == 0 ? dg_s_mv_ok(ob) : dg_s_mv_dr(ob) in
  let _w = dg_emit_b(1, ob, l) in rc + (_w & 0)));
/// Handle --backlog-status-eval <total> <errors> <lock_conflicts>.
effect(mmap, write) fn dg_do_bs_eval(argc:int, ob:int, st:int) -> int =
  argc != 5 ? (let l = dg_s_bs_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
  let rc = (k0 + k1 + k2) == 3 ? eval_backlog_status(a0, a1, a2) : (0 - 1) in
  rc < 0 ? (let l = dg_s_bs_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let l = rc == 0 ? dg_s_bs_ok(ob) : dg_s_bs_bad(ob) in
  let _w = dg_emit_b(1, ob, l) in rc + (_w & 0)));



// === P3 batch 3: backlog-guard, worktree-hygiene, boot-notify policies ===
/// Match --backlog-guard-eval.
effect(mmap) fn dg_eq_bg_eval(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8028910310274510125 && buf_u64(p, 8) == 3270864992284912999 && dg_cb(p, 16) == 101 && dg_cb(p, 17) == 118 && dg_cb(p, 18) == 97 && dg_cb(p, 19) == 108 && dg_cb(p, 20) == 0 ? 1 : 0);
/// Match --worktree-hygiene-eval.
effect(mmap) fn dg_eq_wh_eval(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8247334956862745901 && buf_u64(p, 8) == 7307485641521849701 && buf_u64(p, 16) == 30506458616259950 ? 1 : 0);
/// Match --boot-notify-eval.
effect(mmap) fn dg_eq_bn_eval(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 7939129740082949421 && buf_u64(p, 8) == 8531275068555752559 && dg_cb(p, 16) == 97 && dg_cb(p, 17) == 108 && dg_cb(p, 18) == 0 ? 1 : 0);
/// Emit backlog-guard ok_noop.
effect(mmap) fn dg_s_bg_noop(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8015684336579011425) in
  let _1 = buf_set_u64(p, 7, 752223662154673007) in
  15 + ((_0 + _1) & 0);
/// Emit backlog-guard update_golden_sync.
effect(mmap) fn dg_s_bg_upd(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8448029900806579041) in
  let _1 = buf_set_u64(p, 8, 8027489750160073840) in
  let _2 = buf_set_u64(p, 16, 7960520670065288300) in
  let _3 = buf_set_u64(p, 18, 748563430979366501) in
  26 + ((_0 + _1 + _2 + _3) & 0);
/// Emit backlog-guard invalid_keep_live.
effect(mmap) fn dg_s_bg_inv(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7583338772351443809) in
  let _1 = buf_set_u64(p, 8, 7737013088798471790) in
  let _2 = buf_set_u64(p, 16, 7311146959261164901) in
  let _3 = buf_set_u64(p, 17, 749135108188893285) in
  25 + ((_0 + _1 + _2 + _3) & 0);
/// Emit backlog-guard restore_from_golden.
effect(mmap) fn dg_s_bg_res(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8231857118692795233) in
  let _1 = buf_set_u64(p, 8, 7376726256826741605) in
  let _2 = buf_set_u64(p, 16, 7236281191050866546) in
  let _3 = buf_set_u64(p, 19, 751649669807826783) in
  27 + ((_0 + _1 + _2 + _3) & 0);
/// Emit backlog-guard alert_golden_missing.
effect(mmap) fn dg_s_bg_mis(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7006878020048020321) in
  let _1 = buf_set_u64(p, 8, 7813577538184308076) in
  let _2 = buf_set_u64(p, 16, 8319108855156860260) in
  let _3 = buf_set_u64(p, 20, 749689262168041837) in
  28 + ((_0 + _1 + _2 + _3) & 0);
/// Emit backlog-guard error.
effect(mmap) fn dg_s_bg_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 2320515323573592933) in
  let _5 = buf_set_u64(p, 40, 7018690068163227502) in
  let _6 = buf_set_u64(p, 48, 8389758743699941748) in
  let _7 = buf_set_u64(p, 56, 5279919104095250277) in
  let _8 = buf_set_u64(p, 64, 7161112828665936472) in
  let _9 = buf_set_u64(p, 72, 7022632638660701291) in
  let _10 = buf_set_u64(p, 80, 2336349467829953650) in
  let _11 = buf_set_u64(p, 88, 8823500984331889724) in
  let _12 = buf_set_u64(p, 96, 7306083721230950462) in
  let _13 = buf_set_u64(p, 104, 8519720047792578414) in
  let _14 = buf_set_u64(p, 112, 4332531438371957857) in
  let _15 = buf_set_u64(p, 120, 7953753192924276851) in
  let _16 = buf_set_u64(p, 125, 738137775625101672) in
  133 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0);
/// Emit worktree-hygiene OK.
effect(mmap) fn dg_s_wh_ok(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5709811528526550099) in
  let _1 = buf_set_u64(p, 2, 741773688442278977) in
  10 + ((_0 + _1) & 0);
/// Emit worktree-hygiene ALERT.
effect(mmap) fn dg_s_wh_al(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4701005211995558995) in
  let _1 = buf_set_u64(p, 5, 744310296008539475) in
  13 + ((_0 + _1) & 0);
/// Emit worktree-hygiene error.
effect(mmap) fn dg_s_wh_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 2320515323573592933) in
  let _5 = buf_set_u64(p, 40, 8388366762213928553) in
  let _6 = buf_set_u64(p, 48, 8386662871394885736) in
  let _7 = buf_set_u64(p, 56, 3543260312216955168) in
  let _8 = buf_set_u64(p, 64, 3251663081822358141) in
  let _9 = buf_set_u64(p, 72, 7310033150005966637) in
  let _10 = buf_set_u64(p, 80, 7954880209959267685) in
  let _11 = buf_set_u64(p, 88, 4332582007384386917) in
  let _12 = buf_set_u64(p, 96, 8028075772544510326) in
  let _13 = buf_set_u64(p, 104, 7737573645177746286) in
  let _14 = buf_set_u64(p, 112, 7448795924097933374) in
  let _15 = buf_set_u64(p, 120, 8247343519698416745) in
  let _16 = buf_set_u64(p, 125, 738155359255032947) in
  133 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0);
/// Emit boot-notify hypervisor.
effect(mmap) fn dg_s_bn_hyp(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7511281178480043378) in
  let _1 = buf_set_u64(p, 8, 8030878517978034297) in
  let _2 = buf_set_u64(p, 10, 752786629205586533) in
  18 + ((_0 + _1 + _2) & 0);
/// Emit boot-notify systemd.
effect(mmap) fn dg_s_bn_sys(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8303914712897250674) in
  let _1 = buf_set_u64(p, 7, 748843720563194227) in
  15 + ((_0 + _1) & 0);
/// Emit boot-notify journal_missing.
effect(mmap) fn dg_s_bn_mis(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7655396366555899250) in
  let _1 = buf_set_u64(p, 8, 7881137038642279791) in
  let _2 = buf_set_u64(p, 15, 749689262168041837) in
  23 + ((_0 + _1 + _2) & 0);
/// Emit boot-notify crash_unclean.
effect(mmap) fn dg_s_bn_cr(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7150993208290403698) in
  let _1 = buf_set_u64(p, 8, 7164793109827772786) in
  let _2 = buf_set_u64(p, 13, 751645276055498357) in
  21 + ((_0 + _1 + _2) & 0);
/// Emit boot-notify error.
effect(mmap) fn dg_s_bn_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 7309940760746681189) in
  let _5 = buf_set_u64(p, 40, 2336920844664533857) in
  let _6 = buf_set_u64(p, 48, 2341082546687455355) in
  let _7 = buf_set_u64(p, 56, 6877948155772825185) in
  let _8 = buf_set_u64(p, 64, 7236833111913624176) in
  let _9 = buf_set_u64(p, 72, 3543260312216955168) in
  let _10 = buf_set_u64(p, 80, 3251663081822358141) in
  let _11 = buf_set_u64(p, 88, 8029405163757199917) in
  let _12 = buf_set_u64(p, 96, 7022911914915555700) in
  let _13 = buf_set_u64(p, 104, 8030869648867860588) in
  let _14 = buf_set_u64(p, 112, 2323405939809673070) in
  let _15 = buf_set_u64(p, 120, 7310028700435703868) in
  let _16 = buf_set_u64(p, 127, 738137814245275237) in
  135 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16) & 0);
/// Pure decision for agent-backlog-guard.sh: 0=ok_noop, 1=update_golden_sync, 2=invalid_keep_live, 3=restore_from_golden, 4=alert_golden_missing, -1=invalid.
fn eval_backlog_guard(live_sz:int, gold_sz:int, val_rc:int, chg:int) -> int =
  (live_sz < 0 || gold_sz < 0 || val_rc < 0 || chg < 0 || chg > 1) ? (0 - 1) : (
    live_sz == 0 ? (gold_sz > 0 ? 3 : 4) : (
      val_rc != 0 ? 2 : ((chg == 1 || gold_sz == 0) ? 1 : 0)
    )
  );
/// Pure decision for gs-worktree-hygiene-gate.sh: 0=OK, 1=ALERT, -1=invalid.
fn eval_worktree_hygiene(viol:int, bak:int, tgit:int, strict:int) -> int =
  (viol < 0 || bak < 0 || tgit < 0 || strict < 0 || strict > 1) ? (0 - 1) : (
    (viol > 0 || bak > 0 || tgit > 0) ? 1 : 0
  );
/// Pure decision for myvpn-exit-boot-notify.sh: 0=hypervisor, 1=systemd, 2=journal_missing, 3=crash_unclean, -1=invalid.
fn eval_boot_notify(reason:int, has_prev:int) -> int =
  (reason < 0 || reason > 2 || has_prev < 0 || has_prev > 1) ? (0 - 1) : (
    reason == 1 ? 0 : (reason == 2 ? 1 : (has_prev == 0 ? 2 : 3))
  );
/// Handle --backlog-guard-eval <live_sz> <golden_sz> <val_rc> <sha_changed>.
effect(mmap, write) fn dg_do_bg_eval(argc:int, ob:int, st:int) -> int =
  argc != 6 ? (let l = dg_s_bg_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
  let k3 = dg_parse_u64(cli_argv_ptr(5), st) in let a3 = buf_u64(st, 0) in
  let d = (k0 + k1 + k2 + k3) == 4 ? eval_backlog_guard(a0, a1, a2, a3) : (0 - 1) in
  d < 0 ? (let l = dg_s_bg_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let l = d == 0 ? dg_s_bg_noop(ob) : (d == 1 ? dg_s_bg_upd(ob) : (d == 2 ? dg_s_bg_inv(ob) : (d == 3 ? dg_s_bg_res(ob) : dg_s_bg_mis(ob)))) in
  let rc = d <= 1 ? 0 : (d == 2 ? 1 : (d == 3 ? 2 : 3)) in
  let _w = dg_emit_b(1, ob, l) in rc + (_w & 0)));
/// Handle --worktree-hygiene-eval <violations> <bak> <tmp_git> <strict>.
effect(mmap, write) fn dg_do_wh_eval(argc:int, ob:int, st:int) -> int =
  argc != 6 ? (let l = dg_s_wh_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
  let k3 = dg_parse_u64(cli_argv_ptr(5), st) in let a3 = buf_u64(st, 0) in
  let d = (k0 + k1 + k2 + k3) == 4 ? eval_worktree_hygiene(a0, a1, a2, a3) : (0 - 1) in
  d < 0 ? (let l = dg_s_wh_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let l = d == 0 ? dg_s_wh_ok(ob) : dg_s_wh_al(ob) in
  let rc = (a3 == 1 && d == 1) ? 1 : 0 in
  let _w = dg_emit_b(1, ob, l) in rc + (_w & 0)));
/// Handle --boot-notify-eval <reason_code> <has_prev_end> (always exits 0 on valid input).
effect(mmap, write) fn dg_do_bn_eval(argc:int, ob:int, st:int) -> int =
  argc != 4 ? (let l = dg_s_bn_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let d = (k0 + k1) == 2 ? eval_boot_notify(a0, a1) : (0 - 1) in
  d < 0 ? (let l = dg_s_bn_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let l = d == 0 ? dg_s_bn_hyp(ob) : (d == 1 ? dg_s_bn_sys(ob) : (d == 2 ? dg_s_bn_mis(ob) : dg_s_bn_cr(ob))) in
  let _w = dg_emit_b(1, ob, l) in 0 + (_w & 0)));



// === P3 batch 4 (final 3): claude-ipv6, gemini-ipv6, tcpmss-clamp ===
/// Match --claude-ipv6-plan.
effect(mmap) fn dg_eq_ci6_plan(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 7306093556792503597 && buf_u64(p, 8) == 7813795065426372909 && dg_cb(p, 16) == 97 && dg_cb(p, 17) == 110 && dg_cb(p, 18) == 0 ? 1 : 0);
/// Match --gemini-ipv6-plan.
effect(mmap) fn dg_eq_gi6_plan(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 7597125539994217773 && buf_u64(p, 8) == 7813795065426372909 && dg_cb(p, 16) == 97 && dg_cb(p, 17) == 110 && dg_cb(p, 18) == 0 ? 1 : 0);
/// Match --tcpmss-rule-eval.
effect(mmap) fn dg_eq_tm_eval(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 8319113266155760941 && buf_u64(p, 8) == 8531274982757855789 && dg_cb(p, 16) == 97 && dg_cb(p, 17) == 108 && dg_cb(p, 18) == 0 ? 1 : 0);
/// Emit Claude IPv6 header.
effect(mmap) fn dg_s_ci6_hdr(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5287020647346687043) in
  let _1 = buf_set_u64(p, 8, 8392569429266159184) in
  let _2 = buf_set_u64(p, 14, 4428290156564280440) in
  22 + ((_0 + _1 + _2) & 0);
/// Emit no-prefix error.
effect(mmap) fn dg_s_ci6_np(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8029390620541929559) in
  let _1 = buf_set_u64(p, 8, 2336349382102509344) in
  let _2 = buf_set_u64(p, 16, 3762246354113810505) in
  let _3 = buf_set_u64(p, 24, 754468826094137376) in
  let _4 = buf_set_u64(p, 32, 8314040874729818199) in
  let _5 = buf_set_u64(p, 40, 4429406122028462175) in
  let _6 = buf_set_u64(p, 48, 7286888347946322480) in
  let _7 = buf_set_u64(p, 56, 8387145501131502446) in
  let _8 = buf_set_u64(p, 64, 7431066247357280360) in
  let _9 = buf_set_u64(p, 72, 3904375051815907180) in
  let _10 = buf_set_u64(p, 79, 735905676317963318) in
  87 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10) & 0);
/// Emit Claude IPv6 err.
effect(mmap) fn dg_s_ci6_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 7018895634827862885) in
  let _5 = buf_set_u64(p, 40, 8676578743003668339) in
  let _6 = buf_set_u64(p, 48, 3543260312216955168) in
  let _7 = buf_set_u64(p, 56, 7022836284651544701) in
  let _8 = buf_set_u64(p, 64, 6879355552131213676) in
  let _9 = buf_set_u64(p, 72, 6361692959354810224) in
  let _10 = buf_set_u64(p, 80, 8458160748393996346) in
  let _11 = buf_set_u64(p, 88, 3257921605622130020) in
  let _12 = buf_set_u64(p, 96, 7018926129245416560) in
  let _13 = buf_set_u64(p, 104, 8676578743003668339) in
  let _14 = buf_set_u64(p, 112, 8097323014875258942) in
  let _15 = buf_set_u64(p, 117, 738155423780069240) in
  125 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0);
/// Emit Gemini IPv6 header.
effect(mmap) fn dg_s_gi6_hdr(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5287025088142329159) in
  let _1 = buf_set_u64(p, 8, 8392569429266159184) in
  let _2 = buf_set_u64(p, 14, 4428290156564280440) in
  22 + ((_0 + _1 + _2) & 0);
/// Emit Gemini IPv6 limit reached.
effect(mmap) fn dg_s_gi6_lim(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5287025088142329159) in
  let _1 = buf_set_u64(p, 8, 7598807740084278864) in
  let _2 = buf_set_u64(p, 16, 8388356080509218415) in
  let _3 = buf_set_u64(p, 24, 7234303152485659231) in
  let _4 = buf_set_u64(p, 25, 748834937068676466) in
  33 + ((_0 + _1 + _2 + _3 + _4) & 0);
/// Emit Gemini IPv6 err.
effect(mmap) fn dg_s_gi6_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 7022836284501812069) in
  let _5 = buf_set_u64(p, 40, 6877948155772823916) in
  let _6 = buf_set_u64(p, 48, 2318360302273786480) in
  let _7 = buf_set_u64(p, 56, 8390891584173400429) in
  let _8 = buf_set_u64(p, 64, 3203301153608310828) in
  let _9 = buf_set_u64(p, 72, 7308892947875062048) in
  let _10 = buf_set_u64(p, 80, 3251663081822358116) in
  let _11 = buf_set_u64(p, 88, 3272268003347359533) in
  let _12 = buf_set_u64(p, 96, 7020109258653331561) in
  let _13 = buf_set_u64(p, 104, 8097317517233234030) in
  let _14 = buf_set_u64(p, 112, 4332531528415733106) in
  let _15 = buf_set_u64(p, 120, 8390891584173400429) in
  let _16 = buf_set_u64(p, 128, 8388356080509132862) in
  let _17 = buf_set_u64(p, 136, 7451613997850959934) in
  let _18 = buf_set_u64(p, 141, 738137775742085491) in
  149 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15 + _16 + _17 + _18) & 0);
/// Emit idx separator.
effect(mmap) fn dg_s_idx_sep(p:int) -> int =
  let _0 = buf_set_byte(p, 0, 32) in
  let _1 = buf_set_byte(p, 1, 105) in
  let _2 = buf_set_byte(p, 2, 100) in
  let _3 = buf_set_byte(p, 3, 120) in
  let _4 = buf_set_byte(p, 4, 61) in
  5 + ((_0 + _1 + _2 + _3 + _4) & 0);
/// Emit tcpmss mask header.
effect(mmap) fn dg_s_tm_hdr(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7016453684061037428) in
  let _1 = buf_set_u64(p, 8, 7020372322060694627) in
  let _2 = buf_set_u64(p, 11, 4425757921105636975) in
  19 + ((_0 + _1 + _2) & 0);
/// Emit tcpmss error.
effect(mmap) fn dg_s_tm_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7955925651620448343) in
  let _1 = buf_set_u64(p, 8, 8241904408702247286) in
  let _2 = buf_set_u64(p, 16, 753073580197901671) in
  let _3 = buf_set_u64(p, 24, 8104338718545496151) in
  let _4 = buf_set_u64(p, 32, 2320233848596882277) in
  let _5 = buf_set_u64(p, 40, 7359015323291248994) in
  let _6 = buf_set_u64(p, 48, 2336920844747891052) in
  let _7 = buf_set_u64(p, 56, 5279919145950654587) in
  let _8 = buf_set_u64(p, 64, 8098444292321720920) in
  let _9 = buf_set_u64(p, 72, 7308345428564734829) in
  let _10 = buf_set_u64(p, 80, 7366798740334994733) in
  let _11 = buf_set_u64(p, 88, 7741510963402073207) in
  let _12 = buf_set_u64(p, 96, 8529646683242111038) in
  let _13 = buf_set_u64(p, 104, 7943259295237234486) in
  let _14 = buf_set_u64(p, 112, 7310028700436558949) in
  let _15 = buf_set_u64(p, 118, 738155406432626034) in
  126 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 + _13 + _14 + _15) & 0);
/// Write non-negative decimal integer up to 5 digits (0..65535) at dst+o; return new offset.
effect(mmap) fn dg_wr_u16_dec(dst:int, o:int, v:int) -> int =
  v >= 10000 ? (let _w = buf_set_byte(dst, o, 48 + (v / 10000)) + buf_set_byte(dst, o + 1, 48 + ((v / 1000) % 10)) + buf_set_byte(dst, o + 2, 48 + ((v / 100) % 10)) + buf_set_byte(dst, o + 3, 48 + ((v / 10) % 10)) + buf_set_byte(dst, o + 4, 48 + (v % 10)) in (o + 5) + (_w & 0)) : (
  v >= 1000 ? (let _w = buf_set_byte(dst, o, 48 + (v / 1000)) + buf_set_byte(dst, o + 1, 48 + ((v / 100) % 10)) + buf_set_byte(dst, o + 2, 48 + ((v / 10) % 10)) + buf_set_byte(dst, o + 3, 48 + (v % 10)) in (o + 4) + (_w & 0)) : (
  dg_wr_dec_127(dst, o, v)));
/// Pure port planner for claude-ipv6-autoassign.sh; returns next_port (10811..65535), 0=no_prefix, -1=invalid.
fn eval_claude_ipv6_port(has_pfx:int, max_port:int) -> int =
  (has_pfx < 0 || has_pfx > 1 || max_port < 0) ? (0 - 1) : (
    has_pfx == 0 ? 0 : (
      let np = max_port < 10810 ? 10811 : (max_port + 1) in
      np > 65535 ? (0 - 1) : np
    )
  );
/// Pure port planner for gemini-ipv6-autoassign.sh; returns next_port (21001..65535), 0=no_prefix, 1=limit_reached, -1=invalid.
fn eval_gemini_ipv6_port(has_pfx:int, max_port:int, lim:int, asgn:int) -> int =
  (has_pfx < 0 || has_pfx > 1 || max_port < 0 || lim < 0 || asgn < 0) ? (0 - 1) : (
    has_pfx == 0 ? 0 : (
      (lim > 0 && asgn >= lim) ? 1 : (
        let np = max_port < 21000 ? 21001 : (max_port + 1) in
        np > 65535 ? (0 - 1) : np
      )
    )
  );
/// Pure 3-bit action mask for myvpn-tcpmss-clamp.sh: 1=add_v4_fwd, 2=add_v6_fwd, 4=apply_netns_ipp_us, -1=invalid.
fn eval_tcpmss_rules(v4_ok:int, v6_ok:int, ns_ok:int) -> int =
  (v4_ok < 0 || v4_ok > 1 || v6_ok < 0 || v6_ok > 1 || ns_ok < 0 || ns_ok > 1) ? (0 - 1) : (
    (v4_ok == 0 ? 1 : 0) + (v6_ok == 0 ? 2 : 0) + (ns_ok == 1 ? 4 : 0)
  );
/// Handle --claude-ipv6-plan <has_prefix> <max_port>.
effect(mmap, write) fn dg_do_ci6_plan(argc:int, ob:int, st:int) -> int =
  argc != 4 ? (let l = dg_s_ci6_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let np = (k0 + k1) == 2 ? eval_claude_ipv6_port(a0, a1) : (0 - 1) in
  np < 0 ? (let l = dg_s_ci6_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  np == 0 ? (let l = dg_s_ci6_np(ob) in let _w = dg_emit_b(2, ob, l) in 1 + (_w & 0)) : (
  let o0 = dg_s_ci6_hdr(ob) in
  let o1 = dg_wr_u16_dec(ob, o0, np) in
  let o2 = dg_s_idx_sep(ob + o1) in
  let o3 = dg_wr_u16_dec(ob, o1 + o2, np - 10810) in
  let _nl = buf_set_byte(ob, o3, 10) in
  let _w = dg_emit_b(1, ob, o3 + 1) in 0 + ((_nl + _w) & 0))));
/// Handle --gemini-ipv6-plan <has_prefix> <max_port> <limit> <assigned>.
effect(mmap, write) fn dg_do_gi6_plan(argc:int, ob:int, st:int) -> int =
  argc != 6 ? (let l = dg_s_gi6_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
  let k3 = dg_parse_u64(cli_argv_ptr(5), st) in let a3 = buf_u64(st, 0) in
  let np = (k0 + k1 + k2 + k3) == 4 ? eval_gemini_ipv6_port(a0, a1, a2, a3) : (0 - 1) in
  np < 0 ? (let l = dg_s_gi6_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  np == 0 ? (let l = dg_s_ci6_np(ob) in let _w = dg_emit_b(2, ob, l) in 1 + (_w & 0)) : (
  np == 1 ? (let l = dg_s_gi6_lim(ob) in let _w = dg_emit_b(1, ob, l) in 2 + (_w & 0)) : (
  let o0 = dg_s_gi6_hdr(ob) in
  let o1 = dg_wr_u16_dec(ob, o0, np) in
  let o2 = dg_s_idx_sep(ob + o1) in
  let o3 = dg_wr_u16_dec(ob, o1 + o2, np - 21000) in
  let _nl = buf_set_byte(ob, o3, 10) in
  let _w = dg_emit_b(1, ob, o3 + 1) in 0 + ((_nl + _w) & 0)))));
/// Handle --tcpmss-rule-eval <fwd_v4_ok> <fwd_v6_ok> <netns_present>.
effect(mmap, write) fn dg_do_tm_eval(argc:int, ob:int, st:int) -> int =
  argc != 5 ? (let l = dg_s_tm_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
  let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
  let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
  let m = (k0 + k1 + k2) == 3 ? eval_tcpmss_rules(a0, a1, a2) : (0 - 1) in
  m < 0 ? (let l = dg_s_tm_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) : (
  let o0 = dg_s_tm_hdr(ob) in
  let o1 = dg_wr_dec_127(ob, o0, m) in
  let _nl = buf_set_byte(ob, o1, 10) in
  let _w = dg_emit_b(1, ob, o1 + 1) in 0 + ((_nl + _w) & 0)));


// === Unified P3 10/10 selftest & JSON status ===
/// Match --p3-selftest.
effect(mmap) fn dg_eq_p3_st(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 7810775766717705517 && dg_cb(p, 8) == 102 && dg_cb(p, 9) == 116 && dg_cb(p, 10) == 101 && dg_cb(p, 11) == 115 && dg_cb(p, 12) == 116 && dg_cb(p, 13) == 0 ? 1 : 0);
/// Match --p3-status-json.
effect(mmap) fn dg_eq_p3_json(p:int) -> int =
  p == 0 ? 0 : (buf_u64(p, 0) == 7022364356951158061 && buf_u64(p, 8) == 7957705966453224820 && dg_cb(p, 16) == 0 ? 1 : 0);
/// Emit P3 selftest PASS.
effect(mmap) fn dg_s_p3_pass(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 6072625008190894928) in
  let _1 = buf_set_u64(p, 8, 6004214541097128773) in
  let _2 = buf_set_u64(p, 16, 3548120099203277600) in
  let _3 = buf_set_u64(p, 18, 734985304207684975) in
  26 + ((_0 + _1 + _2 + _3) & 0);
/// Emit P3 selftest FAIL.
effect(mmap) fn dg_s_p3_fail(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 6072625008190894928) in
  let _1 = buf_set_u64(p, 8, 5496996590114853701) in
  let _2 = buf_set_u64(p, 16, 3548120099203277600) in
  let _3 = buf_set_u64(p, 18, 734985304207684975) in
  26 + ((_0 + _1 + _2 + _3) & 0);
/// Emit P3 JSON PASS.
effect(mmap) fn dg_s_p3_jok(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8245932996925858427) in
  let _1 = buf_set_u64(p, 8, 3184943487235941748) in
  let _2 = buf_set_u64(p, 16, 7022360264581541922) in
  let _3 = buf_set_u64(p, 24, 8800645220216218220) in
  let _4 = buf_set_u64(p, 32, 7161402271651033701) in
  let _5 = buf_set_u64(p, 40, 7810775719351499298) in
  let _6 = buf_set_u64(p, 48, 2466321629486347366) in
  let _7 = buf_set_u64(p, 55, 755798053742530594) in
  63 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);
/// Emit P3 JSON FAIL.
effect(mmap) fn dg_s_p3_jbad(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8245932996925858427) in
  let _1 = buf_set_u64(p, 8, 3184943487235941748) in
  let _2 = buf_set_u64(p, 16, 7022360264581541922) in
  let _3 = buf_set_u64(p, 24, 8800645220216218220) in
  let _4 = buf_set_u64(p, 32, 7161402271651033701) in
  let _5 = buf_set_u64(p, 40, 7810775719351499298) in
  let _6 = buf_set_u64(p, 48, 2466321629486347366) in
  let _7 = buf_set_u64(p, 55, 755798023509984802) in
  63 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

/// Match --docker-gc-eval.
effect(mmap) fn dg_eq_dgc_eval(p:int) -> int = (buf_u64(p, 0) == 8243112767786331437 && buf_u64(p, 8) == 7809653405762414381 && buf_byte(p, 16) == 0) ? 1 : 0;
/// Match --inotify-guard-eval.
effect(mmap) fn dg_eq_ing_eval(p:int) -> int = (buf_u64(p, 0) == 7379557486365846829 && buf_u64(p, 8) == 3270864992284913017 && buf_byte(p, 16) == 101 && buf_byte(p, 17) == 118 && buf_byte(p, 18) == 97 && buf_byte(p, 19) == 108 && buf_byte(p, 20) == 0) ? 1 : 0;
/// Match --duckdns-cert-eval.
effect(mmap) fn dg_eq_ddc_eval(p:int) -> int = (buf_u64(p, 0) == 7954600916758572333 && buf_u64(p, 8) == 7290611406458793331 && buf_byte(p, 16) == 118 && buf_byte(p, 17) == 97 && buf_byte(p, 18) == 108 && buf_byte(p, 19) == 0) ? 1 : 0;
/// Emit docker-gc KEEP.
effect(mmap) fn dg_s_dgc_keep(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7434724339777498980) in
  let _1 = buf_set_u64(p, 7, 743170102433506151) in
  15 + ((_0 + _1) & 0);
/// Emit docker-gc REMOVE.
effect(mmap) fn dg_s_dgc_rem(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7434724339777498980) in
  let _1 = buf_set_u64(p, 8, 4996268029908237667) in
  let _2 = buf_set_u64(p, 9, 740092612371108413) in
  17 + ((_0 + _1 + _2) & 0);
/// Emit docker-gc error.
effect(mmap) fn dg_s_dgc_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7434724339777498980) in
  let _1 = buf_set_u64(p, 6, 743747345805698861) in
  14 + ((_0 + _1) & 0);
/// Emit inotify OK prefix.
effect(mmap) fn dg_s_ing_ok(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4429684311606652521) in
  let _1 = buf_set_u64(p, 7, 4428273666841333565) in
  15 + ((_0 + _1) & 0);
/// Emit inotify WARN prefix.
effect(mmap) fn dg_s_ing_warn(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4429684311606652521) in
  let _1 = buf_set_u64(p, 8, 8386670215149273431) in
  let _2 = buf_set_u64(p, 9, 4428273666841530945) in
  17 + ((_0 + _1 + _2) & 0);
/// Emit inotify error.
effect(mmap) fn dg_s_ing_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4429684311606652521) in
  let _1 = buf_set_u64(p, 4, 743747345807140457) in
  12 + ((_0 + _1) & 0);
/// Emit duckdns-cert OK.
effect(mmap) fn dg_s_ddc_ok(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3275082731605947748) in
  let _1 = buf_set_u64(p, 8, 741773688997832035) in
  16 + ((_0 + _1) & 0);
/// Emit duckdns-cert NGINX_READ_FAIL.
effect(mmap) fn dg_s_ddc_ng(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3275082731605947748) in
  let _1 = buf_set_u64(p, 8, 5280275113968821603) in
  let _2 = buf_set_u64(p, 16, 6864683498010007630) in
  let _3 = buf_set_u64(p, 21, 742048583311639617) in
  29 + ((_0 + _1 + _2 + _3) & 0);
/// Emit duckdns-cert NO_PUBLIC_NAMES.
effect(mmap) fn dg_s_ddc_pub(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3275082731605947748) in
  let _1 = buf_set_u64(p, 8, 6867793982616921443) in
  let _2 = buf_set_u64(p, 16, 5647306439836980560) in
  let _3 = buf_set_u64(p, 21, 744014561556717379) in
  29 + ((_0 + _1 + _2 + _3) & 0);
/// Emit duckdns-cert CERT_FETCH_FAIL.
effect(mmap) fn dg_s_ddc_cf(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3275082731605947748) in
  let _1 = buf_set_u64(p, 8, 5928218415728846179) in
  let _2 = buf_set_u64(p, 16, 6865811661144874836) in
  let _3 = buf_set_u64(p, 21, 742048583311640643) in
  29 + ((_0 + _1 + _2 + _3) & 0);
/// Emit duckdns-cert EXPIRING_SOON.
effect(mmap) fn dg_s_ddc_exp(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3275082731605947748) in
  let _1 = buf_set_u64(p, 8, 5789453451233748323) in
  let _2 = buf_set_u64(p, 16, 5716017111924036169) in
  let _3 = buf_set_u64(p, 19, 742618190682474318) in
  27 + ((_0 + _1 + _2 + _3) & 0);
/// Emit duckdns-cert error.
effect(mmap) fn dg_s_ddc_err(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3275082731605947748) in
  let _1 = buf_set_u64(p, 8, 5931879789449340259) in
  let _2 = buf_set_u64(p, 9, 743747345806815845) in
  17 + ((_0 + _1 + _2) & 0);

/// Pure decision for de2-docker-safe-gc.sh: 0=KEEP, 1=REMOVE, -1=invalid.
fn eval_docker_gc(now_s:int, fin_s:int, max_h:int) -> int =
  (max_h <= 0 || now_s < fin_s) ? (0 - 1) :
  (((now_s - fin_s) / 3600) >= max_h ? 1 : 0);

/// Pure decision for inotify-watch-guard.sh: 0=OK, 1=WARN, -1=invalid.
fn eval_inotify_guard(used:int, ceil:int, warn_pct:int) -> int =
  (warn_pct <= 0 || warn_pct > 100) ? (0 - 1) :
  ((ceil > 0 ? ((used * 100) / ceil) : 0) >= warn_pct ? 1 : 0);

/// Pure decision for duckdns-cert-check.sh: 0=OK, 1=NGINX_READ_FAIL, 2=NO_PUBLIC_NAMES, 3=CERT_FETCH_FAIL, 4=EXPIRING_SOON, -1=invalid.
fn eval_duckdns_cert(ng_ok:int, pub_ok:int, cert_ok:int, left:int, warn_d:int) -> int =
  (ng_ok < 0 || ng_ok > 1 || pub_ok < 0 || pub_ok > 1 || cert_ok < 0 || cert_ok > 1 || warn_d <= 0 || warn_d > 365) ? (0 - 1) :
  (ng_ok == 0 ? 1 :
  (pub_ok == 0 ? 2 :
  (cert_ok == 0 ? 3 :
  (left < warn_d ? 4 : 0))));

/// Handle --docker-gc-eval <now_sec> <finished_sec> <max_age_hours>.
effect(mmap, write) fn dg_do_dgc_eval(argc:int, ob:int, st:int) -> int =
  argc != 5 ? (let l = dg_s_dgc_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) :
  (let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
   let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
   let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
   let r = (k0 + k1 + k2) == 3 ? eval_docker_gc(a0, a1, a2) : (0 - 1) in
   r < 0 ? (let l = dg_s_dgc_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) :
   (let l = r == 0 ? dg_s_dgc_keep(ob) : dg_s_dgc_rem(ob) in
    let _w = dg_emit_b(1, ob, l) in 0 + (_w & 0)));

/// Handle --inotify-guard-eval <used> <ceiling> <warn_pct>.
effect(mmap, write) fn dg_do_ing_eval(argc:int, ob:int, st:int) -> int =
  argc != 5 ? (let l = dg_s_ing_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) :
  (let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
   let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
   let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
   let r = (k0 + k1 + k2) == 3 ? eval_inotify_guard(a0, a1, a2) : (0 - 1) in
   r < 0 ? (let l = dg_s_ing_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) :
   (let pct = a1 > 0 ? ((a0 * 100) / a1) : 0 in
    let pct_c = pct > 127 ? 127 : pct in
    let l0 = r == 0 ? dg_s_ing_ok(ob) : dg_s_ing_warn(ob) in
    let l1 = dg_wr_dec_127(ob, l0, pct_c) in
    let _nl = buf_set_byte(ob, l1, 10) in
    let _w = dg_emit_b(r == 0 ? 1 : 2, ob, l1 + 1) in
    r + ((_w + _nl) & 0)));

/// Handle --duckdns-cert-eval <nginx_ok> <public_names_ok> <cert_fetch_ok> <days_left> <warn_days>.
effect(mmap, write) fn dg_do_ddc_eval(argc:int, ob:int, st:int) -> int =
  argc != 7 ? (let l = dg_s_ddc_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) :
  (let k0 = dg_parse_u64(cli_argv_ptr(2), st) in let a0 = buf_u64(st, 0) in
   let k1 = dg_parse_u64(cli_argv_ptr(3), st) in let a1 = buf_u64(st, 0) in
   let k2 = dg_parse_u64(cli_argv_ptr(4), st) in let a2 = buf_u64(st, 0) in
   let k3 = dg_parse_u64(cli_argv_ptr(5), st) in let a3 = buf_u64(st, 0) in
   let k4 = dg_parse_u64(cli_argv_ptr(6), st) in let a4 = buf_u64(st, 0) in
   let r = (k0 + k1 + k2 + k3 + k4) == 5 ? eval_duckdns_cert(a0, a1, a2, a3, a4) : (0 - 1) in
   r < 0 ? (let l = dg_s_ddc_err(ob) in let _w = dg_emit_b(2, ob, l) in 64 + (_w & 0)) :
   (let l = r == 0 ? dg_s_ddc_ok(ob) :
            (r == 1 ? dg_s_ddc_ng(ob) :
            (r == 2 ? dg_s_ddc_pub(ob) :
            (r == 3 ? dg_s_ddc_cf(ob) : dg_s_ddc_exp(ob)))) in
    let _w = dg_emit_b(r == 0 ? 1 : 2, ob, l) in
    (r == 0 ? 0 : 1) + (_w & 0)));

/// Verify the 3 extended P3 kernels (docker-gc, inotify-guard, duckdns-cert); returns 0 on PASS.
fn eval_p3_ext_selftest() -> int =
  let d1 = eval_docker_gc(1000000, 1000000 - (167 * 3600), 168) == 0 ? 1 : 0 in
  let d2 = eval_docker_gc(1000000, 1000000 - (168 * 3600), 168) == 1 ? 1 : 0 in
  let d3 = eval_docker_gc(100, 200, 168) == (0 - 1) ? 1 : 0 in
  let d4 = eval_docker_gc(1000, 500, 0) == (0 - 1) ? 1 : 0 in
  let i1 = eval_inotify_guard(499, 1000, 50) == 0 ? 1 : 0 in
  let i2 = eval_inotify_guard(500, 1000, 50) == 1 ? 1 : 0 in
  let i3 = eval_inotify_guard(10, 0, 50) == 0 ? 1 : 0 in
  let i4 = eval_inotify_guard(10, 100, 0) == (0 - 1) ? 1 : 0 in
  let c1 = eval_duckdns_cert(1, 1, 1, 21, 21) == 0 ? 1 : 0 in
  let c2 = eval_duckdns_cert(1, 1, 1, 20, 21) == 4 ? 1 : 0 in
  let c3 = eval_duckdns_cert(0, 1, 1, 60, 21) == 1 ? 1 : 0 in
  let c4 = eval_duckdns_cert(1, 0, 1, 60, 21) == 2 ? 1 : 0 in
  let c5 = eval_duckdns_cert(1, 1, 0, 60, 21) == 3 ? 1 : 0 in
  let c6 = eval_duckdns_cert(2, 1, 1, 60, 21) == (0 - 1) ? 1 : 0 in
  (d1 + d2 + d3 + d4 + i1 + i2 + i3 + i4 + c1 + c2 + c3 + c4 + c5 + c6) == 14 ? 0 : 1;
/// Handle --p3-selftest running the unified 13/13 P3 policy verification suite.
effect(mmap, write) fn dg_do_p3_selftest(ob:int) -> int =
  let rc1 = run_policy_selftest() in
  let rc2 = eval_p3_ext_selftest() in
  let rc = (rc1 == 0 && rc2 == 0) ? 0 : 1 in
  let l = rc == 0 ? dg_s_p3_pass(ob) : dg_s_p3_fail(ob) in
  let _w = dg_emit_b(rc == 0 ? 1 : 2, ob, l) in rc + (_w & 0);
/// Handle --p3-status-json emitting compact machine-readable P3 readiness JSON.
effect(mmap, write) fn dg_do_p3_json(ob:int) -> int =
  let rc1 = run_policy_selftest() in
  let rc2 = eval_p3_ext_selftest() in
  let rc = (rc1 == 0 && rc2 == 0) ? 0 : 1 in
  let l = rc == 0 ? dg_s_p3_jok(ob) : dg_s_p3_jbad(ob) in
  let _w = dg_emit_b(1, ob, l) in rc + (_w & 0);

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
      (dg_eq_p1_dispatch(a1) == 1 && argc == 3) ? dg_do_p1_dispatch(cli_argv_ptr(2), ob) :
      (dg_eq_hc_simple(a1) == 1) ? dg_do_hc_simple(argc, ob, mem + 1792) :
      (dg_eq_sh_eval(a1) == 1) ? dg_do_sh_eval(argc, ob, mem + 1792) :
      (dg_eq_mv_eval(a1) == 1) ? dg_do_mv_eval(argc, ob, mem + 1792) :
      (dg_eq_bs_eval(a1) == 1) ? dg_do_bs_eval(argc, ob, mem + 1792) :
      (dg_eq_p4_cron(a1) == 1 && argc == 2) ? dg_do_p4_cron_precheck(ob, mem + 2048) :
      (dg_eq_p4_cron_st(a1) == 1 && argc == 2) ? dg_do_p4_cron_precheck_selftest(ob) :
      (dg_eq_bg_eval(a1) == 1) ? dg_do_bg_eval(argc, ob, mem + 1792) :
      (dg_eq_wh_eval(a1) == 1) ? dg_do_wh_eval(argc, ob, mem + 1792) :
      (dg_eq_bn_eval(a1) == 1) ? dg_do_bn_eval(argc, ob, mem + 1792) :
      (dg_eq_ci6_plan(a1) == 1) ? dg_do_ci6_plan(argc, ob, mem + 1792) :
      (dg_eq_gi6_plan(a1) == 1) ? dg_do_gi6_plan(argc, ob, mem + 1792) :
      (dg_eq_tm_eval(a1) == 1) ? dg_do_tm_eval(argc, ob, mem + 1792) :
      (dg_eq_dgc_eval(a1) == 1) ? dg_do_dgc_eval(argc, ob, mem + 1792) :
      (dg_eq_ing_eval(a1) == 1) ? dg_do_ing_eval(argc, ob, mem + 1792) :
      (dg_eq_ddc_eval(a1) == 1) ? dg_do_ddc_eval(argc, ob, mem + 1792) :
      (argc == 2 && dg_eq_p3_st(a1) == 1) ? dg_do_p3_selftest(ob) :
      (argc == 2 && dg_eq_p3_json(a1) == 1) ? dg_do_p3_json(ob) :
      dg_emit_usage(mem)))));

/// Entry point allocating arena memory and dispatching de2_infra_ops_gs_gate CLI.
fn main() -> int = dg_main();
