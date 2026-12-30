// std/gs_unified_router.gs — Contour 3 unified native `gs` subcommand router & `gs mcp` skeleton check.
// Pure-GS, zero-libc, deterministic (DET=2/2), <= 6 params/fn, zero duplicate symbols across std/*.gs.
// Collapses the 50+ subcommands of scripts/gs into the 8 orthogonal native commands
// (new|build|run|test|check|sym|cas|doctor) + mcp + bootstrap.
// Compiled & verified in <tmp>/ only (REPO_ELF_COUNT=7 moratorium).

// ---- Canonical 10 native commands ----
/// [gs unified router] gur cmd new. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_new() -> int = 1;
/// [gs unified router] gur cmd build. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_build() -> int = 2;
/// [gs unified router] gur cmd run. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_run() -> int = 3;
/// [gs unified router] gur cmd test. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_test() -> int = 4;
/// [gs unified router] gur cmd check. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_check() -> int = 5;
/// [gs unified router] gur cmd sym. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_sym() -> int = 6;
/// [gs unified router] gur cmd cas. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_cas() -> int = 7;
/// [gs unified router] gur cmd doctor. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_doctor() -> int = 8;
/// [gs unified router] gur cmd mcp. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_mcp() -> int = 9;
/// [gs unified router] gur cmd bootstrap. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_bootstrap() -> int = 10;

/// [gs unified router] gur cmd valid. Params: (cmd). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_valid(cmd:int) -> int =
  (cmd >= 1 && cmd <= 10) ? 1 : 0;

// ---- Error codes (fail-closed) ----
/// [gs unified router] gur ok. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_ok() -> int = 0;
/// [gs unified router] gur err unknown cmd. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_unknown_cmd() -> int = 211;
/// [gs unified router] gur err unknown legacy. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_unknown_legacy() -> int = 212;
/// [gs unified router] gur err sec mode. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_sec_mode() -> int = 213;
/// [gs unified router] gur err readonly. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_readonly() -> int = 214;
/// [gs unified router] gur err bad argc. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_bad_argc() -> int = 215;
/// [gs unified router] gur err mcp proto. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_mcp_proto() -> int = 216;
/// [gs unified router] gur err mcp method. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_mcp_method() -> int = 217;
/// [gs unified router] gur err mcp readonly. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_mcp_readonly() -> int = 218;
/// [gs unified router] gur err danger flag. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gur_err_danger_flag() -> int = 219;

// ---- Mutating command classification ----
// 1 = mutating (new, build, sym, cas, bootstrap); 0 = read-only/exec (run, test, check, doctor, mcp).
/// [gs unified router] gur cmd mutating. Params: (cmd). Returns: int (negative/non-zero signals contract error).
fn gur_cmd_mutating(cmd:int) -> int =
  (cmd == 1 || cmd == 2 || cmd == 6 || cmd == 7 || cmd == 10) ? 1 : 0;

// ---- Map legacy scripts/gs subcommand IDs (1..44) -> canonical command ID (1..10) ----
// Groups match docs/GS_CLI_UNIFIED_MAPPING.md (5-Contour Architecture Doctrine):
//   new(1):       init(1), new(2), new-service(3)
//   build(2):     build(4), compile(5), record-lower(6), semantic-lower(7), rebuild-kernels(8), semantic-export(9)
//   run(3):       run(10), run-sandboxed(11), trace-replay(12), replay(13), sym-replay(14)
//   test(4):      test(15), bench(16), apps(17), contracts(18), parity(19), office-math-gate(20), semantic-suite(21)
//   check(5):     lint(22), audit-tree(23), audit-tmp(24), exec-det(25), verify(26), verify-all(27),
//                 verify-deps(28), release-check(29), canon(30), anticopy(31), dedup(32),
//                 topology-check(33), topology-prove(34), machine-prove(35), law-check(36),
//                 law-verify(37), proof-summary(38), semantic-audit(39), effect-check(40),
//                 effect-bpf(41), autofix(42), handoff(43), ci-stats(44)
//   sym(6):       query(45), patch(46), sym-query(47), sym-patch(48), map(49), xray(50),
//                 xray-impact(51), impact(52), graph(53), semantic-diff(54), evolve(55), evolve-apply(56), cap(57), arena(58)
//   cas(7):       activate(59), rollback(60), verify-receipts(61), pins-list(62), pins-prune(63),
//                 supply-chain-verify(64), receipts-verify-all(65), cache-stats(66), cache-gc(67), seal(68)
//   doctor(8):    doctor(69), help(70), target-route(71)
//   mcp(9):       mcp(72)
//   bootstrap(10): bootstrap(73)
/// [gs unified router] gur legacy to canon. Params: (lid). Returns: int (negative/non-zero signals contract error).
fn gur_legacy_to_canon(lid:int) -> int =
  (lid >= 1 && lid <= 3) ? gur_cmd_new() :
  (lid >= 4 && lid <= 9) ? gur_cmd_build() :
  (lid >= 10 && lid <= 14) ? gur_cmd_run() :
  (lid >= 15 && lid <= 21) ? gur_cmd_test() :
  (lid >= 22 && lid <= 44) ? gur_cmd_check() :
  (lid >= 45 && lid <= 58) ? gur_cmd_sym() :
  (lid >= 59 && lid <= 68) ? gur_cmd_cas() :
  (lid >= 69 && lid <= 71) ? gur_cmd_doctor() :
  lid == 72 ? gur_cmd_mcp() :
  lid == 73 ? gur_cmd_bootstrap() :
  0;

// ---- Unified command dispatch policy check ----
// sec_mode: 0 = strict zero-libc, 1 = read-only/dry-run.
// flags: bit0=json, bit1=det, bit2=dry_run, bit3=help, bit4=danger(allow-libc/force/unsafe).
/// [gs unified router] gur dispatch. Params: (cmd, argc, flags, sec_mode). Returns: int (negative/non-zero signals contract error).
fn gur_dispatch(cmd:int, argc:int, flags:int, sec_mode:int) -> int =
  gur_cmd_valid(cmd) == 0 ? gur_err_unknown_cmd() :
  (sec_mode != 0 && sec_mode != 1) ? gur_err_sec_mode() :
  (flags & 16) != 0 ? gur_err_danger_flag() :
  (flags & 8) != 0 ? gur_ok() :
  (argc < 1 || argc > 64) ? gur_err_bad_argc() :
  (sec_mode == 1 && gur_cmd_mutating(cmd) == 1 && (flags & 4) == 0) ? gur_err_readonly() :
  gur_ok();

// ---- `gs mcp` JSON-RPC 2.0 skeleton check ----
// method_id: 1=initialize, 2=ping, 3=tools/list, 4=resources/list, 5=tools/call(ro), 6=tools/call(rw).
/// [gs unified router] gur mcp method valid. Params: (mid). Returns: int (negative/non-zero signals contract error).
fn gur_mcp_method_valid(mid:int) -> int =
  (mid >= 1 && mid <= 6) ? 1 : 0;

/// [gs unified router] gur mcp check req. Params: (jsonrpc_v2, has_id, is_notif, mid, sec_mode). Returns: int (negative/non-zero signals contract error).
fn gur_mcp_check_req(jsonrpc_v2:int, has_id:int, is_notif:int, mid:int, sec_mode:int) -> int =
  jsonrpc_v2 != 1 ? gur_err_mcp_proto() :
  (is_notif == 0 && has_id != 1) ? gur_err_mcp_proto() :
  (is_notif == 1 && has_id != 0) ? gur_err_mcp_proto() :
  gur_mcp_method_valid(mid) == 0 ? gur_err_mcp_method() :
  (sec_mode != 0 && sec_mode != 1) ? gur_err_sec_mode() :
  (sec_mode == 1 && mid == 6) ? gur_err_mcp_readonly() :
  gur_ok();

// ---- Deterministic self-test (returns 0 on full PASS) ----
/// [gs unified router] gur selftest. Params: (seed). Returns: int (negative/non-zero signals contract error).
fn gur_selftest(seed:int) -> int =
  let z = seed & 0 in
  let c1 = (gur_legacy_to_canon(1 + z) == 1 && gur_legacy_to_canon(4) == 2 && gur_legacy_to_canon(10) == 3 && gur_legacy_to_canon(15) == 4) ? 0 : 1 in
  let c2 = (gur_legacy_to_canon(22) == 5 && gur_legacy_to_canon(45) == 6 && gur_legacy_to_canon(59) == 7 && gur_legacy_to_canon(69) == 8) ? 0 : 2 in
  let c3 = (gur_legacy_to_canon(72) == 9 && gur_legacy_to_canon(73) == 10 && gur_legacy_to_canon(74) == 0 && gur_legacy_to_canon(0) == 0) ? 0 : 4 in
  let d1 = (gur_dispatch(gur_cmd_build(), 3, 2, 0) == 0 && gur_dispatch(gur_cmd_doctor(), 1, 1, 1) == 0 && gur_dispatch(gur_cmd_sym(), 2, 4, 1) == 0) ? 0 : 8 in
  let d2 = (gur_dispatch(gur_cmd_sym(), 2, 0, 1) == gur_err_readonly() && gur_dispatch(gur_cmd_build(), 2, 16, 0) == gur_err_danger_flag()) ? 0 : 16 in
  let d3 = (gur_dispatch(99, 1, 0, 0) == gur_err_unknown_cmd() && gur_dispatch(1, 0, 0, 0) == gur_err_bad_argc() && gur_dispatch(1, 1, 0, 2) == gur_err_sec_mode()) ? 0 : 32 in
  let m1 = (gur_mcp_check_req(1, 1, 0, 1, 0) == 0 && gur_mcp_check_req(1, 1, 0, 3, 1) == 0 && gur_mcp_check_req(1, 1, 0, 5, 1) == 0 && gur_mcp_check_req(1, 0, 1, 2, 0) == 0) ? 0 : 64 in
  let m2 = (gur_mcp_check_req(0, 1, 0, 1, 0) == gur_err_mcp_proto() && gur_mcp_check_req(1, 0, 0, 1, 0) == gur_err_mcp_proto() && gur_mcp_check_req(1, 1, 1, 1, 0) == gur_err_mcp_proto()) ? 0 : 128 in
  let m3 = (gur_mcp_check_req(1, 1, 0, 99, 0) == gur_err_mcp_method() && gur_mcp_check_req(1, 1, 0, 6, 1) == gur_err_mcp_readonly() && gur_mcp_check_req(1, 1, 0, 6, 0) == 0) ? 0 : 256 in
  c1 | c2 | c3 | d1 | d2 | d3 | m1 | m2 | m3;

/// [gs unified router] main. Params: (x). Returns: int (negative/non-zero signals contract error).
effect(pure) fn main(x:int) -> int = gur_selftest(x);
