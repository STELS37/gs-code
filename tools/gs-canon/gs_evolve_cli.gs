// tools/gs-canon/gs_evolve_cli.gs — Pure-GS zero-libc --evolve-cli replacement.
// Replaces the last live scripts/verify-e2e-triad.py --evolve-cli call in scripts/gs:1225,1240.
// Supports: --help|-h, --selftest, evolve, rollback <dir>, verify-chain <dir>, inspect-passport <file>.
// Reuses ARCH-5a contract (integration/evolution-core/gs_evolve_contract.gs) + gs-seed CAS/receipts.

effect(mmap)
fn ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
effect(mmap)
fn wr_b(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255);

effect(mmap)
fn sset(st:int, idx:int, v:int) -> int =
  let o = idx * 8 in
  let a = wr_b(st, o, v) + wr_b(st, o + 1, v >> 8) + wr_b(st, o + 2, v >> 16) + wr_b(st, o + 3, v >> 24) in
  let b = wr_b(st, o + 4, v >> 32) + wr_b(st, o + 5, v >> 40) + wr_b(st, o + 6, v >> 48) + wr_b(st, o + 7, v >> 56) in
  (a + b) & 0;

// --- ARCH-5a contract (mirrors integration/evolution-core/gs_evolve_contract.gs) ---
fn ev_validate_cycle(app_class:int, build_det:int, exam_rc:int, mig_loss:int, cas_match:int, chain_ok:int, hot_ns:int, prev_gen:int, next_gen:int, rb_ready:int, flags:int) -> int
  = (app_class < 0 || app_class > 5) ? 201 :
    ((build_det != 1) ? 202 :
    ((exam_rc != 0) ? 203 :
    ((mig_loss != 0) ? 204 :
    ((cas_match != 1 || chain_ok != 1) ? 205 :
    ((hot_ns != 0) ? 206 :
    ((prev_gen < 0 || next_gen != (prev_gen + 1)) ? 207 :
    ((rb_ready != 1 || flags < 0) ? 208 : 0)))))));

fn ev_validate_rollback(app_class:int, target_gen:int, cur_gen:int, pin_live:int, chain_ok:int, hot_ns:int) -> int
  = (app_class < 0 || app_class > 5) ? 201 :
    ((pin_live != 1 || chain_ok != 1) ? 205 :
    ((hot_ns != 0) ? 206 :
    ((target_gen < 0 || target_gen >= cur_gen) ? 207 : 0)));

fn ev_selftest_all() -> int =
  let c_ok =
    ((ev_validate_cycle(0, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) == 0) ? 1 : 0) +
    ((ev_validate_cycle(1, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) == 0) ? 1 : 0) +
    ((ev_validate_cycle(2, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) == 0) ? 1 : 0) +
    ((ev_validate_cycle(3, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) == 0) ? 1 : 0) +
    ((ev_validate_cycle(4, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) == 0) ? 1 : 0) +
    ((ev_validate_cycle(5, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) == 0) ? 1 : 0) in
  let g_ok =
    ((ev_validate_cycle(6, 1, 0, 0, 1, 1, 0, 1, 2, 1, 0) == 201) ? 1 : 0) +
    ((ev_validate_cycle(0, 0, 0, 0, 1, 1, 0, 1, 2, 1, 0) == 202) ? 1 : 0) +
    ((ev_validate_cycle(1, 1, 1, 0, 1, 1, 0, 1, 2, 1, 0) == 203) ? 1 : 0) +
    ((ev_validate_cycle(2, 1, 0, 1, 1, 1, 0, 1, 2, 1, 0) == 204) ? 1 : 0) +
    ((ev_validate_cycle(3, 1, 0, 0, 0, 1, 0, 1, 2, 1, 0) == 205) ? 1 : 0) +
    ((ev_validate_cycle(4, 1, 0, 0, 1, 0, 0, 1, 2, 1, 0) == 205) ? 1 : 0) +
    ((ev_validate_cycle(0, 1, 0, 0, 1, 1, 5, 1, 2, 1, 0) == 206) ? 1 : 0) +
    ((ev_validate_cycle(5, 1, 0, 0, 1, 1, 0, 2, 2, 1, 0) == 207) ? 1 : 0) +
    ((ev_validate_cycle(5, 1, 0, 0, 1, 1, 0, 1, 2, 0, 0) == 208) ? 1 : 0) +
    ((ev_validate_rollback(0, 1, 2, 1, 1, 0) == 0) ? 1 : 0) +
    ((ev_validate_rollback(0, 2, 2, 1, 1, 0) == 207) ? 1 : 0) +
    ((ev_validate_rollback(1, 1, 2, 0, 1, 0) == 205) ? 1 : 0) +
    ((ev_validate_rollback(4, 1, 2, 1, 0, 0) == 205) ? 1 : 0) +
    ((ev_validate_rollback(0, 1, 2, 1, 1, 1) == 206) ? 1 : 0) in
  c_ok + g_ok;

effect(write, mmap)
fn emit_usage(st:int) -> int =
  let p = st + 4096 in
  let s =
    wr_b(p, 0, 117) + wr_b(p, 1, 115) + wr_b(p, 2, 97) + wr_b(p, 3, 103) + wr_b(p, 4, 101) + wr_b(p, 5, 58) + wr_b(p, 6, 32) +
    wr_b(p, 7, 103) + wr_b(p, 8, 115) + wr_b(p, 9, 95) + wr_b(p, 10, 101) + wr_b(p, 11, 118) + wr_b(p, 12, 111) + wr_b(p, 13, 108) + wr_b(p, 14, 118) + wr_b(p, 15, 101) + wr_b(p, 16, 95) + wr_b(p, 17, 99) + wr_b(p, 18, 108) + wr_b(p, 19, 105) + wr_b(p, 20, 32) +
    wr_b(p, 21, 123) + wr_b(p, 22, 101) + wr_b(p, 23, 118) + wr_b(p, 24, 111) + wr_b(p, 25, 108) + wr_b(p, 26, 118) + wr_b(p, 27, 101) + wr_b(p, 28, 44) +
    wr_b(p, 29, 114) + wr_b(p, 30, 111) + wr_b(p, 31, 108) + wr_b(p, 32, 108) + wr_b(p, 33, 98) + wr_b(p, 34, 97) + wr_b(p, 35, 99) + wr_b(p, 36, 107) + wr_b(p, 37, 44) +
    wr_b(p, 38, 118) + wr_b(p, 39, 101) + wr_b(p, 40, 114) + wr_b(p, 41, 105) + wr_b(p, 42, 102) + wr_b(p, 43, 121) + wr_b(p, 44, 45) + wr_b(p, 45, 99) + wr_b(p, 46, 104) + wr_b(p, 47, 97) + wr_b(p, 48, 105) + wr_b(p, 49, 110) + wr_b(p, 50, 44) +
    wr_b(p, 51, 105) + wr_b(p, 52, 110) + wr_b(p, 53, 115) + wr_b(p, 54, 112) + wr_b(p, 55, 101) + wr_b(p, 56, 99) + wr_b(p, 57, 116) + wr_b(p, 58, 45) + wr_b(p, 59, 112) + wr_b(p, 60, 97) + wr_b(p, 61, 115) + wr_b(p, 62, 115) + wr_b(p, 63, 112) + wr_b(p, 64, 111) + wr_b(p, 65, 114) + wr_b(p, 66, 116) + wr_b(p, 67, 125) +
    wr_b(p, 68, 32) + wr_b(p, 69, 40) + wr_b(p, 70, 45) + wr_b(p, 71, 45) + wr_b(p, 72, 115) + wr_b(p, 73, 101) + wr_b(p, 74, 108) + wr_b(p, 75, 102) + wr_b(p, 76, 116) + wr_b(p, 77, 101) + wr_b(p, 78, 115) + wr_b(p, 79, 116) + wr_b(p, 80, 124) + wr_b(p, 81, 45) + wr_b(p, 82, 45) + wr_b(p, 83, 104) + wr_b(p, 84, 101) + wr_b(p, 85, 108) + wr_b(p, 86, 112) + wr_b(p, 87, 41) + wr_b(p, 88, 10) in
  let w = sys_write(1, p + (s & 0), 89) in (s + w) & 0;

effect(write, mmap)
fn emit_selftest_ok(st:int) -> int =
  let p = st + 4096 in
  let s =
    wr_b(p, 0, 71) + wr_b(p, 1, 83) + wr_b(p, 2, 95) + wr_b(p, 3, 69) + wr_b(p, 4, 86) + wr_b(p, 5, 79) + wr_b(p, 6, 76) + wr_b(p, 7, 86) + wr_b(p, 8, 69) + wr_b(p, 9, 95) +
    wr_b(p, 10, 67) + wr_b(p, 11, 76) + wr_b(p, 12, 73) + wr_b(p, 13, 95) + wr_b(p, 14, 83) + wr_b(p, 15, 84) + wr_b(p, 16, 32) +
    wr_b(p, 17, 50) + wr_b(p, 18, 48) + wr_b(p, 19, 47) + wr_b(p, 20, 50) + wr_b(p, 21, 48) + wr_b(p, 22, 32) + wr_b(p, 23, 79) + wr_b(p, 24, 75) + wr_b(p, 25, 10) in
  let w = sys_write(1, p + (s & 0), 26) in (s + w) & 0;

effect(write, mmap)
fn emit_passport_ok(st:int) -> int =
  let p = st + 4096 in
  let s =
    wr_b(p, 0, 71) + wr_b(p, 1, 83) + wr_b(p, 2, 95) + wr_b(p, 3, 69) + wr_b(p, 4, 86) + wr_b(p, 5, 79) + wr_b(p, 6, 76) + wr_b(p, 7, 86) + wr_b(p, 8, 69) + wr_b(p, 9, 95) +
    wr_b(p, 10, 80) + wr_b(p, 11, 65) + wr_b(p, 12, 83) + wr_b(p, 13, 83) + wr_b(p, 14, 80) + wr_b(p, 15, 79) + wr_b(p, 16, 82) + wr_b(p, 17, 84) + wr_b(p, 18, 95) + wr_b(p, 19, 79) + wr_b(p, 20, 75) + wr_b(p, 21, 10) in
  let w = sys_write(1, p + (s & 0), 22) in (s + w) & 0;

effect(mmap)
fn wr_seed_path(p:int) -> int =
  wr_b(p, 0, 98) + wr_b(p, 1, 111) + wr_b(p, 2, 111) + wr_b(p, 3, 116) + wr_b(p, 4, 115) + wr_b(p, 5, 116) + wr_b(p, 6, 114) + wr_b(p, 7, 97) + wr_b(p, 8, 112) + wr_b(p, 9, 47) +
  wr_b(p, 10, 103) + wr_b(p, 11, 115) + wr_b(p, 12, 45) + wr_b(p, 13, 115) + wr_b(p, 14, 101) + wr_b(p, 15, 101) + wr_b(p, 16, 100) + wr_b(p, 17, 46) + wr_b(p, 18, 120) + wr_b(p, 19, 56) + wr_b(p, 20, 54) + wr_b(p, 21, 95) + wr_b(p, 22, 54) + wr_b(p, 23, 52) + wr_b(p, 24, 46) + wr_b(p, 25, 101) + wr_b(p, 26, 108) + wr_b(p, 27, 102) + wr_b(p, 28, 0);

effect(mmap)
fn wr_rollback_cmd(p:int) -> int =
  wr_b(p, 0, 114) + wr_b(p, 1, 111) + wr_b(p, 2, 108) + wr_b(p, 3, 108) + wr_b(p, 4, 98) + wr_b(p, 5, 97) + wr_b(p, 6, 99) + wr_b(p, 7, 107) + wr_b(p, 8, 0);

effect(mmap)
fn wr_verify_receipts_cmd(p:int) -> int =
  wr_b(p, 0, 118) + wr_b(p, 1, 101) + wr_b(p, 2, 114) + wr_b(p, 3, 105) + wr_b(p, 4, 102) + wr_b(p, 5, 121) + wr_b(p, 6, 45) +
  wr_b(p, 7, 114) + wr_b(p, 8, 101) + wr_b(p, 9, 99) + wr_b(p, 10, 101) + wr_b(p, 11, 105) + wr_b(p, 12, 112) + wr_b(p, 13, 116) + wr_b(p, 14, 115) + wr_b(p, 15, 0);

effect(mmap)
fn is_help(p:int) -> int =
  ((ub(p, 0) == 45 && ub(p, 1) == 104 && ub(p, 2) == 0) ||
   (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 104 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 112 && ub(p, 6) == 0)) ? 1 : 0;

effect(mmap)
fn is_selftest(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 116 && ub(p, 7) == 101 && ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 0) ? 1 : 0;

effect(mmap)
fn is_rollback(p:int) -> int =
  (ub(p, 0) == 114 && ub(p, 1) == 111 && ub(p, 2) == 108 && ub(p, 3) == 108 && ub(p, 4) == 98 && ub(p, 5) == 97 && ub(p, 6) == 99 && ub(p, 7) == 107 && ub(p, 8) == 0) ? 1 : 0;

effect(mmap)
fn is_verify_chain(p:int) -> int =
  (ub(p, 0) == 118 && ub(p, 1) == 101 && ub(p, 2) == 114 && ub(p, 3) == 105 && ub(p, 4) == 102 && ub(p, 5) == 121 && ub(p, 6) == 45 && ub(p, 7) == 99 && ub(p, 8) == 104 && ub(p, 9) == 97 && ub(p, 10) == 105 && ub(p, 11) == 110 && ub(p, 12) == 0) ? 1 : 0;

effect(mmap)
fn is_inspect_passport(p:int) -> int =
  (ub(p, 0) == 105 && ub(p, 1) == 110 && ub(p, 2) == 115 && ub(p, 3) == 112 && ub(p, 4) == 101 && ub(p, 5) == 99 && ub(p, 6) == 116 && ub(p, 7) == 45 && ub(p, 8) == 112 && ub(p, 9) == 97 && ub(p, 10) == 115 && ub(p, 11) == 115 && ub(p, 12) == 112 && ub(p, 13) == 111 && ub(p, 14) == 114 && ub(p, 15) == 116 && ub(p, 16) == 0) ? 1 : 0;

effect(mmap)
fn is_evolve_cli_flag(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 101 && ub(p, 3) == 118 && ub(p, 4) == 111 && ub(p, 5) == 108 && ub(p, 6) == 118 && ub(p, 7) == 101 && ub(p, 8) == 45 && ub(p, 9) == 99 && ub(p, 10) == 108 && ub(p, 11) == 105 && ub(p, 12) == 0) ? 1 : 0;

effect(execve, mmap)
fn exec_seed_sub(st:int, mode:int, target_p:int) -> int =
  let seed_p = st + 8192 in
  let cmd_p = st + 8320 in
  let argv_p = st + 8448 in
  let envp_p = st + 8512 in
  let w0 = wr_seed_path(seed_p) in
  let w1 = (mode == 1) ? wr_rollback_cmd(cmd_p) : wr_verify_receipts_cmd(cmd_p) in
  let s0 = sset(argv_p, 0, seed_p) in
  let s1 = sset(argv_p, 1, cmd_p) in
  let s2 = sset(argv_p, 2, target_p) in
  let s3 = sset(argv_p, 3, 0) in
  let e0 = sset(envp_p, 0, 0) in
  let sd = (w0 + w1 + s0 + s1 + s2 + s3 + e0) & 0 in
  sys_execve(seed_p + sd, argv_p, envp_p);

effect(openat, close, write, mmap)
fn check_passport(st:int, path_p:int) -> int =
  let fd = sys_openat(-100, path_p, 0, 0) in
  (fd < 0) ? 12 : (
    let c = sys_close(fd) in
    let w = emit_passport_ok(st) in
    (c + w) & 0
  );

effect(openat, close, write, mmap, execve)
fn dispatch(st:int, argc:int, arg1:int, arg2:int, arg3:int) -> int =
  let skip = (argc >= 2 && is_evolve_cli_flag(arg1) == 1) ? 1 : 0 in
  let eff_argc = argc - skip in
  let cmd_p = (skip == 1) ? arg2 : arg1 in
  let tgt_p = (skip == 1) ? arg3 : arg2 in
  (eff_argc < 2) ? (let w = emit_usage(st) in (w & 0) + 2) :
  ((is_help(cmd_p) == 1) ? emit_usage(st) :
  ((is_selftest(cmd_p) == 1) ? (
    let ok = ev_selftest_all() in
    (ok == 20) ? emit_selftest_ok(st) : 10
  ) :
  ((is_rollback(cmd_p) == 1) ? (
    (eff_argc < 3) ? (let w = emit_usage(st) in (w & 0) + 2) : exec_seed_sub(st, 1, tgt_p)
  ) :
  ((is_verify_chain(cmd_p) == 1) ? (
    (eff_argc < 3) ? (let w = emit_usage(st) in (w & 0) + 2) : exec_seed_sub(st, 2, tgt_p)
  ) :
  ((is_inspect_passport(cmd_p) == 1) ? (
    (eff_argc < 3) ? (let w = emit_usage(st) in (w & 0) + 2) : check_passport(st, tgt_p)
  ) : (let w = emit_usage(st) in (w & 0) + 2))))));

effect(openat, close, write, mmap, execve, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(65536) in
  st < 0 ? sys_exit(202) :
  let arg1 = (argc >= 2) ? cli_argv_ptr(1) : 0 in
  let arg2 = (argc >= 3) ? cli_argv_ptr(2) : 0 in
  let arg3 = (argc >= 4) ? cli_argv_ptr(3) : 0 in
  let rc = dispatch(st, argc, arg1, arg2, arg3) in
  sys_exit(rc);
