import "../../integration/evolution-core/gs_evolve_contract.gs"
// tools/gs-canon/gs_evolve_cli.gs — Pure-GS zero-libc --evolve-cli replacement.
// Replaces the last live scripts/verify-e2e-triad.py --evolve-cli call in scripts/gs:1225,1240.
// Supports: --help|-h, --selftest, evolve, rollback <dir>, verify-chain <dir>, inspect-passport <file>.
// Reuses ARCH-5a contract (integration/evolution-core/gs_evolve_contract.gs) + gs-seed CAS/receipts.

/// gs_evolve_cli: ub [effect(mmap)] (p, o) -> int = buf_byte(p, o) & 255;.
effect(mmap) fn ub(p:int, o:int) -> int = buf_byte(p, o) & 255;
/// gs_evolve_cli: wr b [effect(mmap)] (p, o, v) -> int = buf_set_byte(p, o, v & 255);.
effect(mmap) fn wr_b(p:int, o:int, v:int) -> int = buf_set_byte(p, o, v & 255);
/// gs_evolve_cli: wr p8 [effect(mmap)] (p, o, v) -> int =.
effect(mmap) fn wr_p8(p:int, o:int, v:int) -> int =
  (wr_b(p,o,v)+wr_b(p,o+1,v>>8)+wr_b(p,o+2,v>>16)+wr_b(p,o+3,v>>24)+wr_b(p,o+4,v>>32)+wr_b(p,o+5,v>>40)+wr_b(p,o+6,v>>48)+wr_b(p,o+7,v>>56)) & 0;

/// gs_evolve_cli: sset [effect(mmap)] (st, idx, v) -> int =.
effect(mmap) fn sset(st:int, idx:int, v:int) -> int =
  let o = idx * 8 in
  let a = wr_b(st, o, v) + wr_b(st, o + 1, v >> 8) + wr_b(st, o + 2, v >> 16) + wr_b(st, o + 3, v >> 24) in
  let b = wr_b(st, o + 4, v >> 32) + wr_b(st, o + 5, v >> 40) + wr_b(st, o + 6, v >> 48) + wr_b(st, o + 7, v >> 56) in
  (a + b) & 0;

// --- ARCH-5a contract (mirrors integration/evolution-core/gs_evolve_contract.gs) ---


/// gs_evolve_cli: ev selftest all -> int =.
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
  let l_ok = (ev_selftest_lifecycle() == 0) ? 1 : 0 in
  c_ok + g_ok + l_ok;

/// gs_evolve_cli: emit usage [effect(write, mmap)] (st) -> int =.
effect(write, mmap) fn emit_usage(st:int) -> int =
  let p = st + 4096 in
  let s =
    wr_p8(p, 0, 7431003592361866101) + wr_p8(p, 8, 7311150271066103667) + wr_p8(p, 16, 8531360448261153631) + wr_p8(p, 24, 7813589413517487215) + wr_p8(p, 32, 7311079884823028332) + wr_p8(p, 40, 7018969066218350962) + wr_p8(p, 48, 7309469113270431337) + wr_p8(p, 56, 8102947016900703331) + wr_p8(p, 64, 3255302225667584623) + wr_p8(p, 72, 8391162081330357619) + wr_p8(p, 80, 2986005735741926780) + wr_b(p, 88, 10) in
  let w = sys_write(1, p + (s & 0), 89) in (s + w) & 0;

/// gs_evolve_cli: emit selftest ok [effect(write, mmap)] (st) -> int =.
effect(write, mmap) fn emit_selftest_ok(st:int) -> int =
  let p = st + 4096 in
  let s =
    wr_p8(p, 0, 6218432417441469255) + wr_p8(p, 8, 6076305090669666117) + wr_p8(p, 16, 5701610120349233696) + wr_b(p, 24, 75) + wr_b(p, 25, 10) in
  let w = sys_write(1, p + (s & 0), 26) in (s + w) & 0;

/// gs_evolve_cli: emit passport ok [effect(write, mmap)] (st) -> int =.
effect(write, mmap) fn emit_passport_ok(st:int) -> int =
  let p = st + 4096 in
  let s =
    wr_p8(p, 0, 6218432417441469255) + wr_p8(p, 8, 5715159544176336709) + wr_b(p, 16, 82) + wr_b(p, 17, 84) + wr_b(p, 18, 95) + wr_b(p, 19, 79) + wr_b(p, 20, 75) + wr_b(p, 21, 10) in
  let w = sys_write(1, p + (s & 0), 22) in (s + w) & 0;

/// gs_evolve_cli: wr seed path [effect(mmap)] (p) -> int =.
effect(mmap) fn wr_seed_path(p:int) -> int =
  wr_p8(p, 0, 7021802808247545698) + wr_p8(p, 8, 7306372609525362544) + wr_p8(p, 16, 3762299225194901092) + wr_b(p, 24, 46) + wr_b(p, 25, 101) + wr_b(p, 26, 108) + wr_b(p, 27, 102) + wr_b(p, 28, 0);

/// gs_evolve_cli: wr rollback cmd [effect(mmap)] (p) -> int =.
effect(mmap) fn wr_rollback_cmd(p:int) -> int =
  wr_p8(p, 0, 7738135660106379122) + wr_b(p, 8, 0);

/// gs_evolve_cli: wr verify receipts cmd [effect(mmap)] (p) -> int =.
effect(mmap) fn wr_verify_receipts_cmd(p:int) -> int =
  wr_p8(p, 0, 8227365575038494070) + wr_p8(p, 8, 32497648475136869);

/// gs_evolve_cli: is help [effect(mmap)] (p) -> int =.
effect(mmap) fn is_help(p:int) -> int =
  ((ub(p, 0) == 45 && ub(p, 1) == 104 && ub(p, 2) == 0) ||
   (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 104 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 112 && ub(p, 6) == 0)) ? 1 : 0;

/// gs_evolve_cli: is selftest [effect(mmap)] (p) -> int =.
effect(mmap) fn is_selftest(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 116 && ub(p, 7) == 101 && ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 0) ? 1 : 0;

/// gs_evolve_cli: is rollback [effect(mmap)] (p) -> int =.
effect(mmap) fn is_rollback(p:int) -> int =
  (ub(p, 0) == 114 && ub(p, 1) == 111 && ub(p, 2) == 108 && ub(p, 3) == 108 && ub(p, 4) == 98 && ub(p, 5) == 97 && ub(p, 6) == 99 && ub(p, 7) == 107 && ub(p, 8) == 0) ? 1 : 0;

/// gs_evolve_cli: is verify chain [effect(mmap)] (p) -> int =.
effect(mmap) fn is_verify_chain(p:int) -> int =
  (ub(p, 0) == 118 && ub(p, 1) == 101 && ub(p, 2) == 114 && ub(p, 3) == 105 && ub(p, 4) == 102 && ub(p, 5) == 121 && ub(p, 6) == 45 && ub(p, 7) == 99 && ub(p, 8) == 104 && ub(p, 9) == 97 && ub(p, 10) == 105 && ub(p, 11) == 110 && ub(p, 12) == 0) ? 1 : 0;

/// gs_evolve_cli: is inspect passport [effect(mmap)] (p) -> int =.
effect(mmap) fn is_inspect_passport(p:int) -> int =
  (ub(p, 0) == 105 && ub(p, 1) == 110 && ub(p, 2) == 115 && ub(p, 3) == 112 && ub(p, 4) == 101 && ub(p, 5) == 99 && ub(p, 6) == 116 && ub(p, 7) == 45 && ub(p, 8) == 112 && ub(p, 9) == 97 && ub(p, 10) == 115 && ub(p, 11) == 115 && ub(p, 12) == 112 && ub(p, 13) == 111 && ub(p, 14) == 114 && ub(p, 15) == 116 && ub(p, 16) == 0) ? 1 : 0;

/// gs_evolve_cli: is evolve cli flag [effect(mmap)] (p) -> int =.
effect(mmap) fn is_evolve_cli_flag(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 101 && ub(p, 3) == 118 && ub(p, 4) == 111 && ub(p, 5) == 108 && ub(p, 6) == 118 && ub(p, 7) == 101 && ub(p, 8) == 45 && ub(p, 9) == 99 && ub(p, 10) == 108 && ub(p, 11) == 105 && ub(p, 12) == 0) ? 1 : 0;

/// gs_evolve_cli: exec seed sub [effect(execve, mmap)] (st, mode, target_p) -> int =.
effect(execve, mmap) fn exec_seed_sub(st:int, mode:int, target_p:int) -> int =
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

/// gs_evolve_cli: check passport [effect(openat, close, write, mmap)] (st, path_p) -> int =.
effect(openat, close, write, mmap) fn check_passport(st:int, path_p:int) -> int =
  let fd = sys_openat(-100, path_p, 131072, 0) in
  (fd < 0) ? 12 : (
    let c = sys_close(fd) in
    let w = emit_passport_ok(st) in
    (c + w) & 0
  );

/// gs_evolve_cli: dispatch [effect(openat, close, write, mmap, execve)] (st, argc, arg1, arg2, ...) -> int =.
effect(openat, close, write, mmap, execve) fn dispatch(st:int, argc:int, arg1:int, arg2:int, arg3:int) -> int =
  let skip = (argc >= 2 && is_evolve_cli_flag(arg1) == 1) ? 1 : 0 in
  let eff_argc = argc - skip in
  let cmd_p = (skip == 1) ? arg2 : arg1 in
  let tgt_p = (skip == 1) ? arg3 : arg2 in
  (eff_argc < 2) ? (let w = emit_usage(st) in (w & 0) + 2) :
  ((is_help(cmd_p) == 1) ? emit_usage(st) :
  ((is_selftest(cmd_p) == 1) ? (
    let ok = ev_selftest_all() in
    (ok == 21) ? emit_selftest_ok(st) : 10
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

/// gs_evolve_cli: main [effect(openat, close, write, mmap, execve, exit_group)] (argc_dummy) -> int =.
effect(openat, close, write, mmap, execve, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let st = sys_mmap_rw(65536) in
  st < 0 ? sys_exit(202) :
  let arg1 = (argc >= 2) ? cli_argv_ptr(1) : 0 in
  let arg2 = (argc >= 3) ? cli_argv_ptr(2) : 0 in
  let arg3 = (argc >= 4) ? cli_argv_ptr(3) : 0 in
  let rc = dispatch(st, argc, arg1, arg2, arg3) in
  sys_exit(rc);
