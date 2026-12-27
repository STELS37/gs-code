// tools/gs-logistics-guard/de3_logistics_platform_messenger_recovery_oleg_guard.gs
// DE3-LOGISTICS-HIGH-FREQ-TIMERS-PURE-GS-B5 (salt=136741)
// Pure-GS zero-libc O_NOFOLLOW|O_CLOEXEC pre-check guard for logistics-platform-messenger-recovery-oleg.timer (2min / 720/d).
// Modes (strict \0-terminated CLI flags):
//   --selftest
//   --dry-run                    (default if no flags)
//   --instance <instance_root>   (or single positional <instance_root>)
//   --require-opt / --skip-opt   (verify platform_messenger_recovery.py under /opt/...)
// Checks:
//   - <instance_root> opened strictly with O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC (720896)
//   - config/agent.json: O_NOFOLLOW|O_CLOEXEC (655360), non-empty, JSON object start '{'
//   - state/platform_messenger_recovery.json: O_NOFOLLOW|O_CLOEXEC, non-empty, JSON object start '{', contains "attempts" & "version"
//   - state/.platform-messenger-recovery.lock: if present, must NOT be a symlink (O_NOFOLLOW)
//   - platform_messenger_recovery.py (when check_opt=1): O_NOFOLLOW|O_CLOEXEC, non-empty
// Exit: 0=PRECHECK_OK/PASS, 1=DRIFT (fallback to Python), 2=IO_ERR, 64=ARGS_ERR.

/// Reads an unsigned byte from raw memory at offset o.
effect(mmap) fn mr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value v to raw memory at offset o.
effect(mmap) fn mr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 64-bit unsigned integer from raw memory at offset o.
effect(mmap) fn mr_r64(b:int, o:int) -> int = buf_u64(b, o);
/// Writes a 64-bit unsigned integer v to raw memory at offset o.
effect(mmap) fn mr_w64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

/// Checks whether a CLI argument matches --selftest.
effect(mmap) fn mr_is_selftest(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 115 && mr_ub(b, 3) == 101 && mr_ub(b, 4) == 108 && mr_ub(b, 5) == 102 && mr_ub(b, 6) == 116 && mr_ub(b, 7) == 101 && mr_ub(b, 8) == 115 && mr_ub(b, 9) == 116 && mr_ub(b, 10) == 0) ? 1 : 0;
/// Checks whether a CLI argument matches --dry-run.
effect(mmap) fn mr_is_dry_run(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 100 && mr_ub(b, 3) == 114 && mr_ub(b, 4) == 121 && mr_ub(b, 5) == 45 && mr_ub(b, 6) == 114 && mr_ub(b, 7) == 117 && mr_ub(b, 8) == 110 && mr_ub(b, 9) == 0) ? 1 : 0;
/// Checks whether a CLI argument matches --instance.
effect(mmap) fn mr_is_instance(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 105 && mr_ub(b, 3) == 110 && mr_ub(b, 4) == 115 && mr_ub(b, 5) == 116 && mr_ub(b, 6) == 97 && mr_ub(b, 7) == 110 && mr_ub(b, 8) == 99 && mr_ub(b, 9) == 101 && mr_ub(b, 10) == 0) ? 1 : 0;
/// Checks whether a CLI argument specifies a required option.
effect(mmap) fn mr_is_req_opt(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 114 && mr_ub(b, 3) == 101 && mr_ub(b, 4) == 113 && mr_ub(b, 5) == 117 && mr_ub(b, 6) == 105 && mr_ub(b, 7) == 114 && mr_ub(b, 8) == 101 && mr_ub(b, 9) == 45 && mr_ub(b, 10) == 111 && mr_ub(b, 11) == 112 && mr_ub(b, 12) == 116 && mr_ub(b, 13) == 0) ? 1 : 0;
/// Checks whether a CLI argument specifies a skippable option.
effect(mmap) fn mr_is_skip_opt(b:int) -> int =
  (mr_ub(b, 0) == 45 && mr_ub(b, 1) == 45 && mr_ub(b, 2) == 115 && mr_ub(b, 3) == 107 && mr_ub(b, 4) == 105 && mr_ub(b, 5) == 112 && mr_ub(b, 6) == 45 && mr_ub(b, 7) == 111 && mr_ub(b, 8) == 112 && mr_ub(b, 9) == 116 && mr_ub(b, 10) == 0) ? 1 : 0;

/// Populates the buffer with the default recovery root path.
effect(mmap) fn mr_fill_def_root(b:int) -> int =
  let _b0 = buf_set_u64(b, 0, 3418922014267695407) in
  let _b8 = buf_set_u64(b, 8, 8319383698888684144) in
  let _b16 = buf_set_u64(b, 16, 2334381286202167087) in
  let _b24 = buf_set_u64(b, 24, 8318822956397388109) in
  let _b32 = buf_set_u64(b, 32, 7598825367824976943) in
  let _b40 = buf_set_u64(b, 40, 7449356622832366435) in
  let _b48 = buf_set_u64(b, 48, 7450480383347618405) in
  let _z = mr_sb(b, 56, 0) in
  56 + ((_b0 + _b8 + _b16 + _b24 + _b32 + _b40 + _b48 + _z) & 0);
/// Populates the buffer with the relative config file path.
effect(mmap) fn mr_fill_cfg_rel(b:int) -> int =
  let _b0 = buf_set_u64(b, 0, 7002929647972151139) in
  let _b8 = buf_set_u64(b, 8, 8030879308286158183) in
  let _b16 = mr_sb(b, 16, 110) in
  let _z = mr_sb(b, 17, 0) in
  17 + ((_b0 + _b8 + _b16 + _z) & 0);
/// Populates the buffer with the relative state file path.
effect(mmap) fn mr_fill_st_rel(b:int) -> int =
  let _b0 = buf_set_u64(b, 0, 7813797466278556787) in
  let _b8 = buf_set_u64(b, 8, 7881138211184342113) in
  let _b16 = buf_set_u64(b, 16, 8243108416817689445) in
  let _b24 = buf_set_u64(b, 24, 8243124913752601183) in
  let _b32 = mr_sb(b, 32, 121) in
  let _b33 = mr_sb(b, 33, 46) in
  let _b34 = mr_sb(b, 34, 106) in
  let _b35 = mr_sb(b, 35, 115) in
  let _b36 = mr_sb(b, 36, 111) in
  let _b37 = mr_sb(b, 37, 110) in
  let _z = mr_sb(b, 38, 0) in
  38 + ((_b0 + _b8 + _b16 + _b24 + _b32 + _b33 + _b34 + _b35 + _b36 + _b37 + _z) & 0);
/// Populates the buffer with the relative lock file path.
effect(mmap) fn mr_fill_lock_rel(b:int) -> int =
  let _b0 = buf_set_u64(b, 0, 8083450493967365235) in
  let _b8 = buf_set_u64(b, 8, 3273398326954058092) in
  let _b16 = buf_set_u64(b, 16, 7306930302439613805) in
  let _b24 = buf_set_u64(b, 24, 7311153517777005938) in
  let _b32 = buf_set_u64(b, 32, 30227152715544946) in
  39 + ((_b0 + _b8 + _b16 + _b24 + _b32) & 0);
/// Populates the buffer with the recovery Python script path.
effect(mmap) fn mr_fill_py_path(b:int) -> int =
  let _b0 = buf_set_u64(b, 0, 7453294859394248495) in
  let _b8 = buf_set_u64(b, 8, 7867070994894320489) in
  let _b16 = buf_set_u64(b, 16, 8371473062203321953) in
  let _b24 = buf_set_u64(b, 24, 3420879120222875759) in
  let _b32 = buf_set_u64(b, 32, 3419479399071905123) in
  let _b40 = buf_set_u64(b, 40, 5557553417819678287) in
  let _b48 = buf_set_u64(b, 48, 3419202321956040289) in
  let _b56 = buf_set_u64(b, 56, 7163384721347931980) in
  let _b64 = buf_set_u64(b, 64, 7306916047138660467) in
  let _b72 = buf_set_u64(b, 72, 7310012246412718962) in
  let _b80 = buf_set_u64(b, 80, 7308895138223566692) in
  let _b88 = buf_set_u64(b, 88, 7020109267997979439) in
  let _b96 = buf_set_u64(b, 96, 7308602693968160372) in
  let _b104 = buf_set_u64(b, 104, 6877671075856348019) in
  let _b112 = buf_set_u64(b, 112, 8751168585283626354) in
  let _b120 = mr_sb(b, 120, 46) in
  let _b121 = mr_sb(b, 121, 112) in
  let _b122 = mr_sb(b, 122, 121) in
  let _z = mr_sb(b, 123, 0) in
  123 + ((_b0 + _b8 + _b16 + _b24 + _b32 + _b40 + _b48 + _b56 + _b64 + _b72 + _b80 + _b88 + _b96 + _b104 + _b112 + _b120 + _b121 + _b122 + _z) & 0);

/// Matches the 'attempts' JSON key literal at buffer offset.
effect(mmap) fn mr_has_attempts_at(b:int, pos:int) -> int =
  (mr_ub(b, pos + 0) == 34 && mr_ub(b, pos + 1) == 97 && mr_ub(b, pos + 2) == 116 && mr_ub(b, pos + 3) == 116 && mr_ub(b, pos + 4) == 101 && mr_ub(b, pos + 5) == 109 && mr_ub(b, pos + 6) == 112 && mr_ub(b, pos + 7) == 116 && mr_ub(b, pos + 8) == 115 && mr_ub(b, pos + 9) == 34) ? 1 : 0;

/// Advances the scan looking for the 'attempts' JSON key.
effect(mmap) fn mr_has_attempts_step(acc:int, k:int, b:int) -> int =
  acc != 0 ? acc : (mr_has_attempts_at(b, k) == 1 ? 1 : 0);

/// Returns 1 if the JSON buffer contains an 'attempts' key.
effect(mmap) fn mr_has_attempts(b:int, n:int) -> int =
  n < 10 ? 0 : iterate(mr_has_attempts_step, n - 9, 0, b);
/// Matches the 'version' JSON key literal at buffer offset.
effect(mmap) fn mr_has_version_at(b:int, pos:int) -> int =
  (mr_ub(b, pos + 0) == 34 && mr_ub(b, pos + 1) == 118 && mr_ub(b, pos + 2) == 101 && mr_ub(b, pos + 3) == 114 && mr_ub(b, pos + 4) == 115 && mr_ub(b, pos + 5) == 105 && mr_ub(b, pos + 6) == 111 && mr_ub(b, pos + 7) == 110 && mr_ub(b, pos + 8) == 34) ? 1 : 0;

/// Advances the scan looking for the 'version' JSON key.
effect(mmap) fn mr_has_version_step(acc:int, k:int, b:int) -> int =
  acc != 0 ? acc : (mr_has_version_at(b, k) == 1 ? 1 : 0);

/// Returns 1 if the JSON buffer contains a 'version' key.
effect(mmap) fn mr_has_version(b:int, n:int) -> int =
  n < 9 ? 0 : iterate(mr_has_version_step, n - 8, 0, b);

/// Skips one ASCII whitespace byte while advancing offset.
effect(mmap) fn mr_skip_step(acc:int, _k:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = mr_ub(b, acc) in
    (c == 32 || c == 9 || c == 10 || c == 13) ? (acc + 1) : (0 - 1 - acc)
  );

/// Returns 1 if the trimmed buffer slice starts with '{'.
effect(mmap) fn mr_is_json_obj_start(b:int, n:int) -> int =
  let limit = n > 64 ? 64 : n in
  let r = iterate(mr_skip_step, limit, 0, b) in
  let i = r < 0 ? (0 - 1 - r) : r in
  (i < n && mr_ub(b, i) == 123) ? 1 : 0;

// O_RDONLY | O_NOFOLLOW | O_CLOEXEC = 131072 | 524288 = 655360
/// Validates the messenger recovery config file descriptor.
effect(openat, read, close, mmap) fn mr_check_cfg_fd(rfd:int, pbuf:int, buf:int) -> int =
  let _f = mr_fill_cfg_rel(pbuf) in
  let fd = sys_openat(rfd, pbuf, 655360, 0) in
  fd < 0 ? (1 + (_f & 0)) : (
    let n = sys_read(fd, buf, 4096) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (mr_is_json_obj_start(buf, n) == 1 ? 0 : 1)) + ((_c + _f) & 0)
  );

/// Validates the messenger recovery state file descriptor.
effect(openat, read, close, mmap) fn mr_check_state_fd(rfd:int, pbuf:int, buf:int) -> int =
  let _f = mr_fill_st_rel(pbuf) in
  let fd = sys_openat(rfd, pbuf, 655360, 0) in
  fd < 0 ? (1 + (_f & 0)) : (
    let n = sys_read(fd, buf, 16384) in
    let _c = sys_close(fd) in
    (n <= 0 ? 1 : (
      (mr_is_json_obj_start(buf, n) == 1 && mr_has_attempts(buf, n) == 1 && mr_has_version(buf, n) == 1) ? 0 : 1
    )) + ((_c + _f) & 0)
  );

// Lock file is optional; if it exists it must NOT be a symlink (-ELOOP = -40 -> DRIFT).
/// Validates the messenger recovery lock file descriptor.
effect(openat, close, mmap) fn mr_check_lock_fd(rfd:int, pbuf:int) -> int =
  let _f = mr_fill_lock_rel(pbuf) in
  let fd = sys_openat(rfd, pbuf, 655360, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 0 + ((_c + _f) & 0)) :
  fd == (0 - 2) ? (0 + (_f & 0)) :
  (1 + (_f & 0));

/// Checks existence and safety of the recovery helper script.
effect(openat, read, close, mmap) fn mr_check_recovery_py(pbuf:int, buf:int) -> int =
  let _f = mr_fill_py_path(pbuf) in
  let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
  fd < 0 ? (1 + (_f & 0)) : (
    let n = sys_read(fd, buf, 64) in
    let _c = sys_close(fd) in
    (n > 0 ? 0 : 1) + ((_c + _f) & 0)
  );

/// Runs the top-level Oleg messenger recovery guard audit.
effect(openat, read, close, mmap, write, exit_group) fn mr_check_root(st:int, buf:int) -> int =
  let rptr = mr_r64(st, 0) in
  let check_opt = mr_r64(st, 8) in
  let pbuf = st + 1024 in
  // O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC = 65536 | 131072 | 524288 = 720896
  let rfd = sys_openat(0 - 100, rptr, 720896, 0) in
  rfd < 0 ? (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"IO_ERR\"}\n", 107) in
    sys_exit(2 + (w & 0))
  ) : (
    let c_cfg = mr_check_cfg_fd(rfd, pbuf, buf) in
    let c_st = c_cfg == 0 ? mr_check_state_fd(rfd, pbuf, buf) : c_cfg in
    let c_lk = c_st == 0 ? mr_check_lock_fd(rfd, pbuf) : c_st in
    let _cd = sys_close(rfd) in
    let c_all = (c_lk == 0 && check_opt == 1) ? mr_check_recovery_py(pbuf, buf) : c_lk in
    c_all == 0 ? (
      let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"PRECHECK_OK\"}\n", 111) in
      sys_exit(0 + ((w + _cd) & 0))
    ) : (
      let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"DRIFT\"}\n", 106) in
      sys_exit(1 + ((w + _cd) & 0))
    )
  );

/// Writes a CLI argument error message and returns exit code 64.
effect(mmap, write, exit_group) fn mr_args_err() -> int =
  let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"state\":\"ARGS_ERR\"}\n", 109) in
  sys_exit(64 + (w & 0));

/// Runs the built-in messenger recovery guard self-tests.
effect(mmap, write, exit_group) fn mr_selftest(buf:int) -> int =
  let _0 = mr_sb(buf, 0, 10) in
  let _1 = mr_sb(buf, 1, 32) in
  let _2 = mr_sb(buf, 2, 123) in
  let ok0 = mr_is_json_obj_start(buf, 3 + ((_0 + _1 + _2) & 0)) in
  let _3 = mr_sb(buf, 0, 34) in
  let bad0 = mr_is_json_obj_start(buf, 1 + (_3 & 0)) in
  let _4 = mr_sb(buf, 0, 32) in
  let bad1 = mr_is_json_obj_start(buf, 1 + (_4 & 0)) in
  // Check substring matcher for "version" (7 bytes) inside buf
  let _v0 = buf_set_u64(buf, 0, 8028074745930326651) in
  let _v8 = mr_sb(buf, 8, 110) in
  let _v9 = mr_sb(buf, 9, 34) in
  let hv1 = mr_has_version(buf, 10 + ((_v0 + _v8 + _v9) & 0)) in
  let hv0 = mr_has_version(buf, 5) in
  (ok0 == 1 && bad0 == 0 && bad1 == 0 && hv1 == 1 && hv0 == 0) ? (
    let w = sys_write(1, "{\"ok\":true,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"selftest\":\"PASS\"}\n", 107) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(1, "{\"ok\":false,\"guard\":\"de3_logistics_platform_messenger_recovery_oleg_guard\",\"salt\":136741,\"selftest\":\"FAIL\"}\n", 108) in
    sys_exit(1 + (w & 0))
  );

// st[0]=root_ptr, st[8]=check_opt, st[16]=idx, st[24]=argc, st[32]=seen_root, st[40]=seen_req, st[48]=seen_skip, st[56]=err
/// Parses one command-line argument into runtime guard options.
effect(mmap) fn mr_parse_step(acc:int, _k:int, st:int) -> int =
  let idx = mr_r64(st, 16) in
  let argc = mr_r64(st, 24) in
  (idx >= argc || mr_r64(st, 56) != 0) ? acc : (
    let arg = cli_argv_ptr(idx) in
    mr_is_dry_run(arg) == 1 ? (
      let _i = mr_w64(st, 16, idx + 1) in
      acc + (_i & 0)
    ) :
    mr_is_req_opt(arg) == 1 ? (
      let _s = mr_w64(st, 40, 1) in
      let _o = mr_w64(st, 8, 1) in
      let _i = mr_w64(st, 16, idx + 1) in
      acc + ((_s + _o + _i) & 0)
    ) :
    mr_is_skip_opt(arg) == 1 ? (
      let _s = mr_w64(st, 48, 1) in
      let _o = mr_w64(st, 8, 0) in
      let _i = mr_w64(st, 16, idx + 1) in
      acc + ((_s + _o + _i) & 0)
    ) :
    mr_is_instance(arg) == 1 ? (
      idx + 1 >= argc ? (let _e = mr_w64(st, 56, 1) in acc + (_e & 0)) : (
        let val = cli_argv_ptr(idx + 1) in
        (mr_ub(val, 0) == 0 || mr_r64(st, 32) == 1) ? (let _e = mr_w64(st, 56, 1) in acc + (_e & 0)) : (
          let _r = mr_w64(st, 0, val) in
          let _sr = mr_w64(st, 32, 1) in
          let _o = mr_w64(st, 8, 0) in
          let _i = mr_w64(st, 16, idx + 2) in
          acc + ((_r + _sr + _o + _i) & 0)
        )
      )
    ) :
    mr_ub(arg, 0) == 45 ? (
      let _e = mr_w64(st, 56, 1) in acc + (_e & 0)
    ) : (
      mr_r64(st, 32) == 1 ? (
        let _e = mr_w64(st, 56, 1) in acc + (_e & 0)
      ) : (
        let _r = mr_w64(st, 0, arg) in
        let _sr = mr_w64(st, 32, 1) in
        let _o = mr_w64(st, 8, 0) in
        let _i = mr_w64(st, 16, idx + 1) in
        acc + ((_r + _sr + _o + _i) & 0)
      )
    )
  );

/// Entry point for de3_logistics_platform_messenger_recovery_oleg_guard CLI.
effect(mmap, fs_ro, openat, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  mem <= 0 ? sys_exit(2) :
  let st = mem in
  let defroot = mem + 2048 in
  let buf = mem + 4096 in
  let _fr = mr_fill_def_root(defroot) in
  let _0 = mr_w64(st, 0, defroot) in
  let _1 = mr_w64(st, 8, 1) in
  let _2 = mr_w64(st, 16, 1) in
  let argc = cli_argc() in
  let _3 = mr_w64(st, 24, argc) in
  let _4 = mr_w64(st, 32, 0) in
  let _5 = mr_w64(st, 40, 0) in
  let _6 = mr_w64(st, 48, 0) in
  let _7 = mr_w64(st, 56, 0) in
  (argc == 2 && mr_is_selftest(cli_argv_ptr(1)) == 1) ? mr_selftest(buf) : (
    let _p = iterate(mr_parse_step, 16, 0 + ((_fr+_0+_1+_2+_3+_4+_5+_6+_7) & 0), st) in
    (mr_r64(st, 56) != 0 || (mr_r64(st, 40) == 1 && mr_r64(st, 48) == 1)) ? mr_args_err() :
    mr_check_root(st, buf) + (_p & 0)
  );
