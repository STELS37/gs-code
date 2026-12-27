// tools/gs-logistics-guard/de3_logistics_business_inbox_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B2 (salt=135861)
// Pure-GS zero-libc O_NOFOLLOW fast-path guard for logistics-business-command-dispatch.timer (60s).
// Modes:
//   --selftest
//   (no args)      -> canonical /a0/usr/projects/Office Managers/Logistics Managers/shared/state/business_run_commands
//   <state_root>   -> explicit state root directory (testing/parity)
// Exit: 0=CLEAN/PASS, 1=BUSY (non-empty queue/receipts/failed -> fallback to Python), 2=IO_ERR/SYMLINK/ARGS.

/// Reads an unsigned byte from buffer b at offset o.
effect(mmap) fn bi_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes byte v into buffer b at offset o.
effect(mmap) fn bi_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 64-bit word from buffer b at offset o.
effect(mmap) fn bi_r64(b:int, o:int) -> int = buf_u64(b, o);
/// Writes a 64-bit word v into buffer b at offset o.
effect(mmap) fn bi_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

/// Checks whether argument pointer p matches the selftest flag.
effect(mmap) fn bi_is_selftest(p:int) -> int =
  (bi_ub(p, 0) == 45 && bi_ub(p, 1) == 45 && bi_ub(p, 2) == 115 &&
   bi_ub(p, 3) == 101 && bi_ub(p, 4) == 108 && bi_ub(p, 5) == 102 &&
   bi_ub(p, 6) == 116 && bi_ub(p, 7) == 101 && bi_ub(p, 8) == 115 &&
   bi_ub(p, 9) == 116 && bi_ub(p, 10) == 0) ? 1 : 0;

/// Returns 1 when directory entry name at offset o is . or ..
effect(mmap) fn bi_is_dot_or_dotdot(b:int, o:int) -> int =
  bi_ub(b, o) != 46 ? 0 :
  bi_ub(b, o + 1) == 0 ? 1 :
  (bi_ub(b, o + 1) == 46 && bi_ub(b, o + 2) == 0) ? 1 : 0;

/// Inspects one linux_dirent64 entry for unexpected inbox files.
effect(mmap) fn bi_scan_dents_step(acc:int, _k:int, st:int) -> int =
  let pos = bi_r64(st, 16) in
  let nbytes = bi_r64(st, 8) in
  pos >= nbytes ? acc : (
    let dbuf = bi_r64(st, 0) in
    let reclen = bi_ub(dbuf, pos + 16) + (bi_ub(dbuf, pos + 17) * 256) in
    reclen < 20 ? (0 - 1) : (
      let bad = bi_is_dot_or_dotdot(dbuf, pos + 19) == 1 ? 0 : 1 in
      let _p = bi_w64(st, 16, pos + reclen) in
      let _c = bad == 1 ? bi_w64(st, 24, bi_r64(st, 24) + 1) : 0 in
      (acc < 0 ? acc : acc + bad) + ((_p + _c) & 0)
    )
  );

/// Scans directory entry buffer of size nbytes for inbox policy violations.
effect(mmap) fn bi_scan_dents_buf(st:int, dbuf:int, nbytes:int) -> int =
  let _0 = bi_w64(st, 0, dbuf) in
  let _1 = bi_w64(st, 8, nbytes) in
  let _2 = bi_w64(st, 16, 0) in
  let _3 = bi_w64(st, 24, 0) in
  let _r = iterate(bi_scan_dents_step, 1024, 0 + ((_0 + _1 + _2 + _3) & 0), st) in
  _r < 0 ? (0 - 1) : bi_r64(st, 24);

/// Reads and scans one getdents64 batch from inbox directory fd.
effect(openat, read, mmap) fn bi_dir_loop_step(acc:int, _k:int, st:int) -> int =
  acc != 0 ? acc : (
    let fd = bi_r64(st, 32) in
    let dbuf = bi_r64(st, 40) in
    let nb = sys_getdents64(fd, dbuf, 16384) in
    nb == 0 ? 2 : (
      nb < 0 ? (0 - 1) : (
        let c = bi_scan_dents_buf(st, dbuf, nb) in
        c < 0 ? (0 - 1) : (c > 0 ? 1 : 0)
      )
    )
  );

/// Verifies that directory fd contains no entries other than . and ..
effect(openat, read, close, mmap) fn bi_check_empty_fd(st:int, fd:int, dbuf:int) -> int =
  fd < 0 ? 2 : (
    let _0 = bi_w64(st, 32, fd) in
    let _1 = bi_w64(st, 40, dbuf) in
    let res = iterate(bi_dir_loop_step, 64, 0 + ((_0 + _1) & 0), st) in
    let _c = sys_close(fd) in
    (res == 2 ? 0 : (res == 1 ? 1 : 2)) + (_c & 0)
  );

/// Checks presence and accessibility of the inbox lock file under root_fd.
effect(openat, close) fn bi_check_lock_file(root_fd:int) -> int =
  let fd = sys_openat(root_fd, ".dispatch.lock\0", 131072, 0) in
  fd < 0 ? 2 : (let _c = sys_close(fd) in 0 + (_c & 0));

/// Validates inbox root directory layout, emptiness, and lock invariants.
effect(openat, read, close, mmap, write, exit_group) fn bi_check_root_fd(st:int, rfd:int, dbuf:int) -> int =
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_inbox_guard\",\"salt\":135861,\"state\":\"IO_ERR\"}\n", 89) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_lock = bi_check_lock_file(rfd) in
    let c_inbox = c_lock != 0 ? c_lock : bi_check_empty_fd(st, sys_openat(rfd, "inbox\0", 196608, 0), dbuf) in
    let c_proc = c_inbox != 0 ? c_inbox : bi_check_empty_fd(st, sys_openat(rfd, "processing\0", 196608, 0), dbuf) in
    let c_rcpt = c_proc != 0 ? c_proc : bi_check_empty_fd(st, sys_openat(rfd, "receipts\0", 196608, 0), dbuf) in
    let c_fail = c_rcpt != 0 ? c_rcpt : bi_check_empty_fd(st, sys_openat(rfd, "failed\0", 196608, 0), dbuf) in
    let _c = sys_close(rfd) in
    c_fail == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_business_inbox_guard\",\"salt\":135861,\"state\":\"CLEAN\"}\n", 87) in
      sys_exit(0 + ((w + _c) & 0))
    ) :
    c_fail == 1 ? (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_inbox_guard\",\"salt\":135861,\"state\":\"BUSY\"}\n", 87) in
      sys_exit(1 + ((w + _c) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_inbox_guard\",\"salt\":135861,\"state\":\"IO_ERR\"}\n", 89) in
      sys_exit(2 + ((w + _c) & 0))
    )
  );

/// Runs built-in self-tests for business inbox directory guard checks.
effect(mmap, write, exit_group) fn bi_selftest(st:int, dbuf:int) -> int =
  let _a = bi_sb(dbuf, 16, 24) in
  let _b = bi_sb(dbuf, 17, 0) in
  let _c = bi_sb(dbuf, 19, 46) in
  let _d = bi_sb(dbuf, 20, 0) in
  let _e = bi_sb(dbuf, 40, 24) in
  let _f = bi_sb(dbuf, 41, 0) in
  let _g = bi_sb(dbuf, 43, 46) in
  let _h = bi_sb(dbuf, 44, 46) in
  let _i = bi_sb(dbuf, 45, 0) in
  let c0 = bi_scan_dents_buf(st, dbuf, 48 + ((_a + _b + _c + _d + _e + _f + _g + _h + _i) & 0)) in
  let _j = bi_sb(dbuf, 64, 32) in
  let _k = bi_sb(dbuf, 65, 0) in
  let _l = bi_sb(dbuf, 67, 97) in
  let _m = bi_sb(dbuf, 68, 46) in
  let _n = bi_sb(dbuf, 69, 106) in
  let _o = bi_sb(dbuf, 70, 0) in
  let c1 = bi_scan_dents_buf(st, dbuf, 80 + ((_j + _k + _l + _m + _n + _o) & 0)) in
  (c0 == 0 && c1 == 1) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_business_inbox_guard\",\"salt\":135861,\"selftest\":\"PASS\"}\n", 89) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_inbox_guard\",\"salt\":135861,\"selftest\":\"FAIL\"}\n", 90) in
    sys_exit(1 + (w & 0))
  );

/// CLI entry point dispatching inbox guard validation or self-tests.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let dbuf = mem + 4096 in
  let argc = cli_argc() in
  (argc == 2 && bi_is_selftest(cli_argv_ptr(1)) == 1) ? bi_selftest(st, dbuf) :
  argc == 1 ? bi_check_root_fd(st, sys_openat(0 - 100, "/a0/usr/projects/Office Managers/Logistics Managers/shared/state/business_run_commands\0", 196608, 0), dbuf) :
  argc == 2 ? bi_check_root_fd(st, sys_openat(0 - 100, cli_argv_ptr(1), 196608, 0), dbuf) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_business_inbox_guard\",\"salt\":135861,\"state\":\"ARGS_ERR\"}\n", 91) in
    sys_exit(2 + (w & 0))
  );
