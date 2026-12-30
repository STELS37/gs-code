// std/gs_cli_router.gs — Phase 1 unified multicall `gs` CLI router (pure-GS, zero-libc).
// Zero duplicate functions across std/*.gs, <= 6 parameters per function.
// Compiled & tested in <tmp>/ only (Phase 0 moratorium: 0 .elf in Git).

// ---- Canonical 12 subcommands of unified `gs` ----
/// CLI subcommand router: gs cli cmd build. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_cmd_build() -> int = 1;
/// CLI subcommand router: gs cli flag no verify. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_flag_no_verify() -> int = 64;
/// CLI subcommand router: gs cli flag allow libc. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_flag_allow_libc() -> int = 512;
/// CLI subcommand router: gs cli flag danger mask. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_flag_danger_mask() -> int = 960;
/// CLI subcommand router: gs cli flag known mask. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_flag_known_mask() -> int = 1023;

// ---- Router exit / error codes ----
/// CLI subcommand router: gs cli err unknown cmd. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_err_unknown_cmd() -> int = 201;
/// CLI subcommand router: gs cli err unknown flag. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_err_unknown_flag() -> int = 202;
/// CLI subcommand router: gs cli err danger mode. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_err_danger_mode() -> int = 203;
/// CLI subcommand router: gs cli err bad argc. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_err_bad_argc() -> int = 204;
/// CLI subcommand router: gs cli err flag conflict. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_err_flag_conflict() -> int = 205;
/// CLI subcommand router: gs cli err missing target. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_err_missing_target() -> int = 207;
/// CLI subcommand router: gs cli err readonly cmd. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_err_readonly_cmd() -> int = 208;
/// CLI subcommand router: gs cli err sec mode. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_err_sec_mode() -> int = 209;

// ---- Argc bounds ----
/// CLI subcommand router: gs cli valid cmd. params: (cmd_id:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_valid_cmd(cmd_id:int) -> int =
  (cmd_id >= gs_cli_cmd_build() && cmd_id <= 12) ? 1 : 0;

// Deterministic dispatch tag (prime-spaced) for verifying exact multicall routing.
/// CLI subcommand router: gs cli cmd tag. params: (cmd_id:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_cmd_tag(cmd_id:int) -> int =
  gs_cli_valid_cmd(cmd_id) == 0 ? 0 : (cmd_id * 1009) + 17;

/// CLI subcommand router: gs cli cmd from tag. params: (tag:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_cmd_from_tag(tag:int) -> int =
  (tag < 1026 || ((tag - 17) % 1009) != 0) ? 0 :
  let cid = (tag - 17) / 1009 in
  gs_cli_valid_cmd(cid) == 1 ? cid : 0;

/// CLI subcommand router: gs cli cmd needs target. params: (cmd_id:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_cmd_needs_target(cmd_id:int) -> int =
  (cmd_id == gs_cli_cmd_build() ||
   cmd_id == 2 ||
   cmd_id == 4 ||
   cmd_id == 5 ||
   cmd_id == 7 ||
   cmd_id == 8 ||
   cmd_id == 9) ? 1 : 0;

/// CLI subcommand router: gs cli cmd is mutating. params: (cmd_id:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_cmd_is_mutating(cmd_id:int) -> int =
  (cmd_id == gs_cli_cmd_build() || cmd_id == 5) ? 1 : 0;

// ---- Flag parsing helper (numeric flag token -> bitmask, 0 = unknown) ----
/// CLI subcommand router: gs cli parse flag bit. params: (flag_id:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_parse_flag_bit(flag_id:int) -> int =
  flag_id == 1 ? 1 :
  flag_id == 2 ? 2 :
  flag_id == 3 ? 4 :
  flag_id == 4 ? 8 :
  flag_id == 5 ? 16 :
  flag_id == 6 ? 32 :
  flag_id == 7 ? gs_cli_flag_no_verify() :
  flag_id == 8 ? 128 :
  flag_id == 9 ? 256 :
  flag_id == 10 ? gs_cli_flag_allow_libc() :
  0;

// ---- Flag validation (fail-closed) ----
/// CLI subcommand router: gs cli check flags. params: (cmd_id:int, flag_mask:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_check_flags(cmd_id:int, flag_mask:int) -> int =
  gs_cli_valid_cmd(cmd_id) == 0 ? gs_cli_err_unknown_cmd() :
  (flag_mask < 0 || (flag_mask & gs_cli_flag_known_mask()) != flag_mask) ? gs_cli_err_unknown_flag() :
  (flag_mask & gs_cli_flag_danger_mask()) != 0 ? gs_cli_err_danger_mode() :
  ((flag_mask & 16) != 0 && (flag_mask & 32) != 0) ? gs_cli_err_flag_conflict() :
  ((flag_mask & 8) != 0 && gs_cli_cmd_is_mutating(cmd_id) == 0) ? gs_cli_err_readonly_cmd() :
  0;

// ---- Argc & exit-code validators ----
/// CLI subcommand router: gs cli check argc. params: (cmd_id:int, argc:int, has_target:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_check_argc(cmd_id:int, argc:int, has_target:int) -> int =
  gs_cli_valid_cmd(cmd_id) == 0 ? gs_cli_err_unknown_cmd() :
  (argc < 1 || argc > 64) ? gs_cli_err_bad_argc() :
  (gs_cli_cmd_needs_target(cmd_id) == 1 && has_target == 0) ? gs_cli_err_missing_target() :
  0;

/// CLI subcommand router: gs cli validate exit code. params: (rc:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_validate_exit_code(rc:int) -> int =
  (rc >= 0 && rc <= 255) ? 0 : 206;

// 0 = OK, 1 = FAIL, 2 = USAGE_OR_GATE, 3 = ROUTER_ERR, 4 = INVALID
/// CLI subcommand router: gs cli classify exit. params: (rc:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_classify_exit(rc:int) -> int =
  rc == 0 ? 0 :
  rc == 1 ? 1 :
  rc == 2 ? 2 :
  (rc >= 201 && rc <= 209) ? 3 :
  4;

// ---- Unified fail-closed multicall route check (5 args <= 6) ----
// sec_mode: 0 = standard strict (zero-libc, isolated), 1 = dry-run/read-only, anything else = fail-closed.
/// CLI subcommand router: gs cli route. params: (cmd_id:int, argc:int, flag_mask:int, has_target:int, sec_mode:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_route(cmd_id:int, argc:int, flag_mask:int, has_target:int, sec_mode:int) -> int =
  gs_cli_valid_cmd(cmd_id) == 0 ? gs_cli_err_unknown_cmd() :
  (sec_mode != 0 && sec_mode != 1) ? gs_cli_err_sec_mode() :
  let frc = gs_cli_check_flags(cmd_id, flag_mask) in
  frc != 0 ? frc :
  (flag_mask & (16 | 32)) != 0 ? 0 :
  (sec_mode == 1 && gs_cli_cmd_is_mutating(cmd_id) == 1 && (flag_mask & 8) == 0) ? gs_cli_err_readonly_cmd() :
  gs_cli_check_argc(cmd_id, argc, has_target);


// ---- Contour 3: Canonical 8 orthogonal commands of unified `gs` + `gs mcp` ----
// Collapses legacy scripts/gs subcommands (1..74) into 8 orthogonal entrypoints:
//   1=build, 2=run, 3=test, 4=check, 5=land, 6=query, 7=doctor, 8=mcp.
/// CLI subcommand router: gs cli canon8 build. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_build() -> int = 1;
/// CLI subcommand router: gs cli canon8 run. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_run() -> int = 2;
/// CLI subcommand router: gs cli canon8 test. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_test() -> int = 3;
/// CLI subcommand router: gs cli canon8 check. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_check() -> int = 4;
/// CLI subcommand router: gs cli canon8 land. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_land() -> int = 5;
/// CLI subcommand router: gs cli canon8 query. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_query() -> int = 6;
/// CLI subcommand router: gs cli canon8 doctor. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_doctor() -> int = 7;
/// CLI subcommand router: gs cli canon8 mcp. params: (none); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_mcp() -> int = 8;

/// CLI subcommand router: gs cli canon8 valid. params: (c8:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_valid(c8:int) -> int =
  (c8 >= 1 && c8 <= 8) ? 1 : 0;

// 1 = mutating (build, land); 0 = read-only/exec (run, test, check, query, doctor, mcp).
/// CLI subcommand router: gs cli canon8 is mutating. params: (c8:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_is_mutating(c8:int) -> int =
  (c8 == gs_cli_canon8_build() || c8 == gs_cli_canon8_land()) ? 1 : 0;

/// CLI subcommand router: gs cli canon8 needs target. params: (c8:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_needs_target(c8:int) -> int =
  (c8 == gs_cli_canon8_build() ||
   c8 == gs_cli_canon8_run() ||
   c8 == gs_cli_canon8_query()) ? 1 : 0;

// Legacy IDs 1..73 match std/gs_unified_router.gs; ID 74 is `land`.
/// CLI subcommand router: gs cli canon8 from legacy. params: (lid:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_from_legacy(lid:int) -> int =
  (lid >= 1 && lid <= 9) ? gs_cli_canon8_build() :
  lid == 73 ? gs_cli_canon8_build() :
  (lid >= 10 && lid <= 14) ? gs_cli_canon8_run() :
  (lid >= 15 && lid <= 21) ? gs_cli_canon8_test() :
  (lid >= 22 && lid <= 44) ? gs_cli_canon8_check() :
  (lid >= 59 && lid <= 68) ? gs_cli_canon8_check() :
  (lid == 46 || lid == 48 || lid == 56 || lid == 74) ? gs_cli_canon8_land() :
  (lid == 45 || lid == 47 || (lid >= 49 && lid <= 55) || lid == 57 || lid == 58) ? gs_cli_canon8_query() :
  (lid >= 69 && lid <= 71) ? gs_cli_canon8_doctor() :
  lid == 72 ? gs_cli_canon8_mcp() :
  0;

/// CLI subcommand router: gs cli canon8 check flags. params: (c8:int, flag_mask:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_check_flags(c8:int, flag_mask:int) -> int =
  gs_cli_canon8_valid(c8) == 0 ? gs_cli_err_unknown_cmd() :
  (flag_mask < 0 || (flag_mask & gs_cli_flag_known_mask()) != flag_mask) ? gs_cli_err_unknown_flag() :
  (flag_mask & gs_cli_flag_danger_mask()) != 0 ? gs_cli_err_danger_mode() :
  ((flag_mask & 16) != 0 && (flag_mask & 32) != 0) ? gs_cli_err_flag_conflict() :
  ((flag_mask & 8) != 0 && gs_cli_canon8_is_mutating(c8) == 0) ? gs_cli_err_readonly_cmd() :
  0;

/// CLI subcommand router: gs cli canon8 route. params: (c8:int, argc:int, flag_mask:int, has_target:int, sec_mode:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_route(c8:int, argc:int, flag_mask:int, has_target:int, sec_mode:int) -> int =
  gs_cli_canon8_valid(c8) == 0 ? gs_cli_err_unknown_cmd() :
  (sec_mode != 0 && sec_mode != 1) ? gs_cli_err_sec_mode() :
  let frc = gs_cli_canon8_check_flags(c8, flag_mask) in
  frc != 0 ? frc :
  (flag_mask & (16 | 32)) != 0 ? 0 :
  (sec_mode == 1 && gs_cli_canon8_is_mutating(c8) == 1 && (flag_mask & 8) == 0) ? gs_cli_err_readonly_cmd() :
  (argc < 1 || argc > 64) ? gs_cli_err_bad_argc() :
  (gs_cli_canon8_needs_target(c8) == 1 && has_target == 0) ? gs_cli_err_missing_target() :
  0;

/// CLI subcommand router: gs cli canon8 selftest. params: (seed:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_canon8_selftest(seed:int) -> int =
  let z = seed & 0 in
  let v1 = (gs_cli_canon8_valid(1 + z) == 1 && gs_cli_canon8_valid(8) == 1 && gs_cli_canon8_valid(0) == 0 && gs_cli_canon8_valid(9) == 0) ? 0 : 4096 in
  let m1 = (gs_cli_canon8_from_legacy(1) == 1 && gs_cli_canon8_from_legacy(4) == 1 && gs_cli_canon8_from_legacy(73) == 1 && gs_cli_canon8_from_legacy(10) == 2 && gs_cli_canon8_from_legacy(15) == 3) ? 0 : 8192 in
  let m2 = (gs_cli_canon8_from_legacy(22) == 4 && gs_cli_canon8_from_legacy(59) == 4 && gs_cli_canon8_from_legacy(46) == 5 && gs_cli_canon8_from_legacy(48) == 5 && gs_cli_canon8_from_legacy(56) == 5 && gs_cli_canon8_from_legacy(74) == 5) ? 0 : 16384 in
  let m3 = (gs_cli_canon8_from_legacy(45) == 6 && gs_cli_canon8_from_legacy(52) == 6 && gs_cli_canon8_from_legacy(69) == 7 && gs_cli_canon8_from_legacy(72) == 8 && gs_cli_canon8_from_legacy(75) == 0 && gs_cli_canon8_from_legacy(0) == 0) ? 0 : 32768 in
  let r1 = (gs_cli_canon8_route(1, 2, 0, 1, 0) == 0 && gs_cli_canon8_route(5, 2, 8, 0, 1) == 0 && gs_cli_canon8_route(8, 1, 0, 0, 1) == 0) ? 0 : 65536 in
  let r2 = (gs_cli_canon8_route(5, 2, 0, 0, 1) == gs_cli_err_readonly_cmd() && gs_cli_canon8_route(1, 2, 0, 1, 1) == gs_cli_err_readonly_cmd() && gs_cli_canon8_route(6, 2, 0, 0, 0) == gs_cli_err_missing_target()) ? 0 : 131072 in
  let r3 = (gs_cli_canon8_route(1, 2, gs_cli_flag_no_verify(), 1, 0) == gs_cli_err_danger_mode() && gs_cli_canon8_route(9, 1, 0, 0, 0) == gs_cli_err_unknown_cmd() && gs_cli_canon8_route(7, 1, 0, 0, 2) == gs_cli_err_sec_mode()) ? 0 : 262144 in
  v1 | m1 | m2 | m3 | r1 | r2 | r3;

// ---- Pure contract self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
/// CLI subcommand router: gs cli router selftest. params: (seed:int); returns `int` (pure/deterministic contract; check caller bounds).
fn gs_cli_router_selftest(seed:int) -> int =
  let z = seed & 0 in
  let c1 = (gs_cli_valid_cmd(gs_cli_cmd_build() + z) == 1 && gs_cli_valid_cmd(2) == 1 && gs_cli_valid_cmd(3) == 1 && gs_cli_valid_cmd(4) == 1) ? 0 : 1 in
  let c2 = (gs_cli_valid_cmd(5) == 1 && gs_cli_valid_cmd(6) == 1 && gs_cli_valid_cmd(7) == 1 && gs_cli_valid_cmd(8) == 1) ? 0 : 2 in
  let c3 = (gs_cli_valid_cmd(9) == 1 && gs_cli_valid_cmd(10) == 1 && gs_cli_valid_cmd(11) == 1 && gs_cli_valid_cmd(12) == 1) ? 0 : 4 in
  let c4 = (gs_cli_cmd_from_tag(gs_cli_cmd_tag(9)) == 9 && gs_cli_cmd_from_tag(gs_cli_cmd_tag(12)) == 12 && gs_cli_cmd_from_tag(12345) == 0) ? 0 : 8 in
  let u1 = (gs_cli_valid_cmd(0) == 0 && gs_cli_valid_cmd(13) == 0 && gs_cli_route(99, 2, 0, 1, 0) == gs_cli_err_unknown_cmd()) ? 0 : 16 in
  let p1 = (gs_cli_route(gs_cli_cmd_build(), 3, 4 | 2, 1, 0) == 0 && gs_cli_route(12, 1, 1, 0, 0) == 0) ? 0 : 32 in
  let p2 = (gs_cli_route(5, 3, 8 | 1, 1, 1) == 0 && gs_cli_route(4, 1, 16, 0, 0) == 0 && gs_cli_route(11, 1, 32, 0, 0) == 0) ? 0 : 64 in
  let f1 = (gs_cli_parse_flag_bit(1) == 1 && gs_cli_parse_flag_bit(7) == gs_cli_flag_no_verify() && gs_cli_parse_flag_bit(10) == gs_cli_flag_allow_libc() && gs_cli_parse_flag_bit(99) == 0) ? 0 : 128 in
  let d1 = (gs_cli_route(gs_cli_cmd_build(), 2, gs_cli_flag_no_verify(), 1, 0) == gs_cli_err_danger_mode() && gs_cli_route(5, 2, 128, 1, 0) == gs_cli_err_danger_mode() && gs_cli_route(2, 2, 256, 1, 0) == gs_cli_err_danger_mode() && gs_cli_route(gs_cli_cmd_build(), 2, gs_cli_flag_allow_libc(), 1, 0) == gs_cli_err_danger_mode()) ? 0 : 256 in
  let d2 = (gs_cli_route(gs_cli_cmd_build(), 2, 2048, 1, 0) == gs_cli_err_unknown_flag() && gs_cli_route(gs_cli_cmd_build(), 2, 16 | 32, 1, 0) == gs_cli_err_flag_conflict() && gs_cli_route(4, 2, 8, 1, 0) == gs_cli_err_readonly_cmd() && gs_cli_route(5, 2, 1, 1, 1) == gs_cli_err_readonly_cmd() && gs_cli_route(gs_cli_cmd_build(), 2, 0, 1, 2) == gs_cli_err_sec_mode()) ? 0 : 512 in
  let a1 = (gs_cli_route(9, 2, 0, 0, 0) == gs_cli_err_missing_target() && gs_cli_route(12, 0, 0, 0, 0) == gs_cli_err_bad_argc() && gs_cli_route(12, 65, 0, 0, 0) == gs_cli_err_bad_argc()) ? 0 : 1024 in
  let e1 = (gs_cli_validate_exit_code(0) == 0 && gs_cli_validate_exit_code(255) == 0 && gs_cli_validate_exit_code(256) == 206 && gs_cli_validate_exit_code(0 - 1) == 206 && gs_cli_classify_exit(0) == 0 && gs_cli_classify_exit(gs_cli_err_danger_mode()) == 3 && gs_cli_classify_exit(999) == 4) ? 0 : 2048 in
  c1 | c2 | c3 | c4 | u1 | p1 | p2 | f1 | d1 | d2 | a1 | e1 | gs_cli_canon8_selftest(seed);

/// CLI subcommand router: main. params: (x:int); returns `int` (pure/deterministic contract; check caller bounds).
effect(pure) fn main(x:int) -> int = gs_cli_router_selftest(x);
