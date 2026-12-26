// std/gs_cli_router.gs — Phase 1 unified multicall `gs` CLI router (pure-GS, zero-libc).
// Zero duplicate functions across std/*.gs, <= 6 parameters per function.
// Compiled & tested in /tmp/ only (Phase 0 moratorium: 0 .elf in Git).

// ---- Canonical 12 subcommands of unified `gs` ----
fn gs_cli_cmd_build() -> int = 1;
fn gs_cli_cmd_run() -> int = 2;
fn gs_cli_cmd_test() -> int = 3;
fn gs_cli_cmd_query() -> int = 4;
fn gs_cli_cmd_patch() -> int = 5;
fn gs_cli_cmd_map() -> int = 6;
fn gs_cli_cmd_impact() -> int = 7;
fn gs_cli_cmd_replay() -> int = 8;
fn gs_cli_cmd_verify() -> int = 9;
fn gs_cli_cmd_mcp() -> int = 10;
fn gs_cli_cmd_schema() -> int = 11;
fn gs_cli_cmd_doctor() -> int = 12;

// ---- Safe flag bitmask ----
fn gs_cli_flag_json() -> int = 1;
fn gs_cli_flag_strict() -> int = 2;
fn gs_cli_flag_det() -> int = 4;
fn gs_cli_flag_dry_run() -> int = 8;
fn gs_cli_flag_help() -> int = 16;
fn gs_cli_flag_version() -> int = 32;
fn gs_cli_flag_safe_mask() -> int = 63;

// ---- Dangerous / forbidden flag bitmask (always fail-closed) ----
fn gs_cli_flag_no_verify() -> int = 64;
fn gs_cli_flag_force() -> int = 128;
fn gs_cli_flag_unsafe() -> int = 256;
fn gs_cli_flag_allow_libc() -> int = 512;
fn gs_cli_flag_danger_mask() -> int = 960;
fn gs_cli_flag_known_mask() -> int = 1023;

// ---- Router exit / error codes ----
fn gs_cli_ok() -> int = 0;
fn gs_cli_err_unknown_cmd() -> int = 201;
fn gs_cli_err_unknown_flag() -> int = 202;
fn gs_cli_err_danger_mode() -> int = 203;
fn gs_cli_err_bad_argc() -> int = 204;
fn gs_cli_err_flag_conflict() -> int = 205;
fn gs_cli_err_bad_exit_code() -> int = 206;
fn gs_cli_err_missing_target() -> int = 207;
fn gs_cli_err_readonly_cmd() -> int = 208;
fn gs_cli_err_sec_mode() -> int = 209;

// ---- Argc bounds ----
fn gs_cli_max_argc() -> int = 64;

// ---- Subcommand metadata & lookup ----
fn gs_cli_valid_cmd(cmd_id:int) -> int =
  (cmd_id >= gs_cli_cmd_build() && cmd_id <= gs_cli_cmd_doctor()) ? 1 : 0;

// Deterministic dispatch tag (prime-spaced) for verifying exact multicall routing.
fn gs_cli_cmd_tag(cmd_id:int) -> int =
  gs_cli_valid_cmd(cmd_id) == 0 ? 0 : (cmd_id * 1009) + 17;

fn gs_cli_cmd_from_tag(tag:int) -> int =
  (tag < 1026 || ((tag - 17) % 1009) != 0) ? 0 :
  let cid = (tag - 17) / 1009 in
  gs_cli_valid_cmd(cid) == 1 ? cid : 0;

fn gs_cli_cmd_needs_target(cmd_id:int) -> int =
  (cmd_id == gs_cli_cmd_build() ||
   cmd_id == gs_cli_cmd_run() ||
   cmd_id == gs_cli_cmd_query() ||
   cmd_id == gs_cli_cmd_patch() ||
   cmd_id == gs_cli_cmd_impact() ||
   cmd_id == gs_cli_cmd_replay() ||
   cmd_id == gs_cli_cmd_verify()) ? 1 : 0;

fn gs_cli_cmd_is_mutating(cmd_id:int) -> int =
  (cmd_id == gs_cli_cmd_build() || cmd_id == gs_cli_cmd_patch()) ? 1 : 0;

// ---- Flag parsing helper (numeric flag token -> bitmask, 0 = unknown) ----
fn gs_cli_parse_flag_bit(flag_id:int) -> int =
  flag_id == 1 ? gs_cli_flag_json() :
  flag_id == 2 ? gs_cli_flag_strict() :
  flag_id == 3 ? gs_cli_flag_det() :
  flag_id == 4 ? gs_cli_flag_dry_run() :
  flag_id == 5 ? gs_cli_flag_help() :
  flag_id == 6 ? gs_cli_flag_version() :
  flag_id == 7 ? gs_cli_flag_no_verify() :
  flag_id == 8 ? gs_cli_flag_force() :
  flag_id == 9 ? gs_cli_flag_unsafe() :
  flag_id == 10 ? gs_cli_flag_allow_libc() :
  0;

// ---- Flag validation (fail-closed) ----
fn gs_cli_check_flags(cmd_id:int, flag_mask:int) -> int =
  gs_cli_valid_cmd(cmd_id) == 0 ? gs_cli_err_unknown_cmd() :
  (flag_mask < 0 || (flag_mask & gs_cli_flag_known_mask()) != flag_mask) ? gs_cli_err_unknown_flag() :
  (flag_mask & gs_cli_flag_danger_mask()) != 0 ? gs_cli_err_danger_mode() :
  ((flag_mask & gs_cli_flag_help()) != 0 && (flag_mask & gs_cli_flag_version()) != 0) ? gs_cli_err_flag_conflict() :
  ((flag_mask & gs_cli_flag_dry_run()) != 0 && gs_cli_cmd_is_mutating(cmd_id) == 0) ? gs_cli_err_readonly_cmd() :
  gs_cli_ok();

// ---- Argc & exit-code validators ----
fn gs_cli_check_argc(cmd_id:int, argc:int, has_target:int) -> int =
  gs_cli_valid_cmd(cmd_id) == 0 ? gs_cli_err_unknown_cmd() :
  (argc < 1 || argc > gs_cli_max_argc()) ? gs_cli_err_bad_argc() :
  (gs_cli_cmd_needs_target(cmd_id) == 1 && has_target == 0) ? gs_cli_err_missing_target() :
  gs_cli_ok();

fn gs_cli_validate_exit_code(rc:int) -> int =
  (rc >= 0 && rc <= 255) ? gs_cli_ok() : gs_cli_err_bad_exit_code();

// 0 = OK, 1 = FAIL, 2 = USAGE_OR_GATE, 3 = ROUTER_ERR, 4 = INVALID
fn gs_cli_classify_exit(rc:int) -> int =
  rc == 0 ? 0 :
  rc == 1 ? 1 :
  rc == 2 ? 2 :
  (rc >= 201 && rc <= 209) ? 3 :
  4;

// ---- Unified fail-closed multicall route check (5 args <= 6) ----
// sec_mode: 0 = standard strict (zero-libc, isolated), 1 = dry-run/read-only, anything else = fail-closed.
fn gs_cli_route(cmd_id:int, argc:int, flag_mask:int, has_target:int, sec_mode:int) -> int =
  gs_cli_valid_cmd(cmd_id) == 0 ? gs_cli_err_unknown_cmd() :
  (sec_mode != 0 && sec_mode != 1) ? gs_cli_err_sec_mode() :
  let frc = gs_cli_check_flags(cmd_id, flag_mask) in
  frc != gs_cli_ok() ? frc :
  (flag_mask & (gs_cli_flag_help() | gs_cli_flag_version())) != 0 ? gs_cli_ok() :
  (sec_mode == 1 && gs_cli_cmd_is_mutating(cmd_id) == 1 && (flag_mask & gs_cli_flag_dry_run()) == 0) ? gs_cli_err_readonly_cmd() :
  gs_cli_check_argc(cmd_id, argc, has_target);

// ---- Pure contract self-test (returns 0 on full PASS, non-zero bitmask on failure) ----
fn gs_cli_router_selftest(seed:int) -> int =
  let z = seed & 0 in
  let c1 = (gs_cli_valid_cmd(gs_cli_cmd_build() + z) == 1 && gs_cli_valid_cmd(gs_cli_cmd_run()) == 1 && gs_cli_valid_cmd(gs_cli_cmd_test()) == 1 && gs_cli_valid_cmd(gs_cli_cmd_query()) == 1) ? 0 : 1 in
  let c2 = (gs_cli_valid_cmd(gs_cli_cmd_patch()) == 1 && gs_cli_valid_cmd(gs_cli_cmd_map()) == 1 && gs_cli_valid_cmd(gs_cli_cmd_impact()) == 1 && gs_cli_valid_cmd(gs_cli_cmd_replay()) == 1) ? 0 : 2 in
  let c3 = (gs_cli_valid_cmd(gs_cli_cmd_verify()) == 1 && gs_cli_valid_cmd(gs_cli_cmd_mcp()) == 1 && gs_cli_valid_cmd(gs_cli_cmd_schema()) == 1 && gs_cli_valid_cmd(gs_cli_cmd_doctor()) == 1) ? 0 : 4 in
  let c4 = (gs_cli_cmd_from_tag(gs_cli_cmd_tag(gs_cli_cmd_verify())) == gs_cli_cmd_verify() && gs_cli_cmd_from_tag(gs_cli_cmd_tag(gs_cli_cmd_doctor())) == gs_cli_cmd_doctor() && gs_cli_cmd_from_tag(12345) == 0) ? 0 : 8 in
  let u1 = (gs_cli_valid_cmd(0) == 0 && gs_cli_valid_cmd(13) == 0 && gs_cli_route(99, 2, 0, 1, 0) == gs_cli_err_unknown_cmd()) ? 0 : 16 in
  let p1 = (gs_cli_route(gs_cli_cmd_build(), 3, gs_cli_flag_det() | gs_cli_flag_strict(), 1, 0) == gs_cli_ok() && gs_cli_route(gs_cli_cmd_doctor(), 1, gs_cli_flag_json(), 0, 0) == gs_cli_ok()) ? 0 : 32 in
  let p2 = (gs_cli_route(gs_cli_cmd_patch(), 3, gs_cli_flag_dry_run() | gs_cli_flag_json(), 1, 1) == gs_cli_ok() && gs_cli_route(gs_cli_cmd_query(), 1, gs_cli_flag_help(), 0, 0) == gs_cli_ok() && gs_cli_route(gs_cli_cmd_schema(), 1, gs_cli_flag_version(), 0, 0) == gs_cli_ok()) ? 0 : 64 in
  let f1 = (gs_cli_parse_flag_bit(1) == gs_cli_flag_json() && gs_cli_parse_flag_bit(7) == gs_cli_flag_no_verify() && gs_cli_parse_flag_bit(10) == gs_cli_flag_allow_libc() && gs_cli_parse_flag_bit(99) == 0) ? 0 : 128 in
  let d1 = (gs_cli_route(gs_cli_cmd_build(), 2, gs_cli_flag_no_verify(), 1, 0) == gs_cli_err_danger_mode() && gs_cli_route(gs_cli_cmd_patch(), 2, gs_cli_flag_force(), 1, 0) == gs_cli_err_danger_mode() && gs_cli_route(gs_cli_cmd_run(), 2, gs_cli_flag_unsafe(), 1, 0) == gs_cli_err_danger_mode() && gs_cli_route(gs_cli_cmd_build(), 2, gs_cli_flag_allow_libc(), 1, 0) == gs_cli_err_danger_mode()) ? 0 : 256 in
  let d2 = (gs_cli_route(gs_cli_cmd_build(), 2, 2048, 1, 0) == gs_cli_err_unknown_flag() && gs_cli_route(gs_cli_cmd_build(), 2, gs_cli_flag_help() | gs_cli_flag_version(), 1, 0) == gs_cli_err_flag_conflict() && gs_cli_route(gs_cli_cmd_query(), 2, gs_cli_flag_dry_run(), 1, 0) == gs_cli_err_readonly_cmd() && gs_cli_route(gs_cli_cmd_patch(), 2, gs_cli_flag_json(), 1, 1) == gs_cli_err_readonly_cmd() && gs_cli_route(gs_cli_cmd_build(), 2, 0, 1, 2) == gs_cli_err_sec_mode()) ? 0 : 512 in
  let a1 = (gs_cli_route(gs_cli_cmd_verify(), 2, 0, 0, 0) == gs_cli_err_missing_target() && gs_cli_route(gs_cli_cmd_doctor(), 0, 0, 0, 0) == gs_cli_err_bad_argc() && gs_cli_route(gs_cli_cmd_doctor(), 65, 0, 0, 0) == gs_cli_err_bad_argc()) ? 0 : 1024 in
  let e1 = (gs_cli_validate_exit_code(0) == gs_cli_ok() && gs_cli_validate_exit_code(255) == gs_cli_ok() && gs_cli_validate_exit_code(256) == gs_cli_err_bad_exit_code() && gs_cli_validate_exit_code(0 - 1) == gs_cli_err_bad_exit_code() && gs_cli_classify_exit(0) == 0 && gs_cli_classify_exit(gs_cli_err_danger_mode()) == 3 && gs_cli_classify_exit(999) == 4) ? 0 : 2048 in
  c1 | c2 | c3 | c4 | u1 | p1 | p2 | f1 | d1 | d2 | a1 | e1;

fn main(x:int) -> int = gs_cli_router_selftest(x);
