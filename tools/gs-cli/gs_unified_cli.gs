// Unified monolithic zero-libc gs CLI entrypoint (GS Core v2 Stage 1.4/2.1).
// Aligned with tools/gs-cli/gs_main.gs: resolves O_NOFOLLOW-safe canonical CAS linker
// (.gs-cache/cas/gs_chunk_cache.elf -> /usr/local/libexec/gs/gs_chunk_cache.elf) and
// CAS build driver (.gs-cache/cas/gs_o32_cas_build.elf -> /usr/local/libexec/gs/gs_o32_cas_build.elf).
//
// CLI modes:
//   gs_unified_cli link <cache_dir> <manifest> <out_elf>
//   gs_unified_cli cas  <src.gs> <cache_dir> <out_elf>
//   gs_unified_cli o32  [args...]
//   gs_unified_cli probe-linker
//   gs_unified_cli <subcmd:1..6> <a> <b> <c> <d> <diag_json:0|1>  (numeric contract mode)

/// Evaluates the unified CLI hook subcommand status code.
fn gs_u_hook_eval(fenced:int, bad_ext:int, policy:int, integ:int) -> int = (integ != 1) ? 90 : (fenced != 0) ? 91 : (bad_ext != 0) ? 92 : (policy != 0) ? 93 : 0;
/// Evaluates the unified CLI doctor subcommand status code.
fn gs_u_doctor_eval(bs_ok:int, sock_live:int) -> int = (bs_ok != 1) ? 84 : (sock_live == 1) ? 0 : 31;
/// Checks O32 CAS link eligibility for unified CLI dispatch.
fn gs_u_o32_cas_link(code_len:int, n_relocs:int, cas_hit:int, cache_ok:int) -> int =
  (cache_ok != 1) ? 80 :
  (code_len <= 0 || n_relocs < 0) ? 81 :
  (cas_hit == 1) ? 10 : 11;
/// Evaluates specification validation status in unified CLI mode.
fn gs_u_spec_eval(mode:int, tokens:int, stale_node:int, stale_py:int) -> int =
  (mode != 1) ? 99 :
  (stale_node != 0) ? 42 :
  (stale_py != 0) ? 42 :
  (tokens <= 0 || tokens >= 2000) ? 41 : 0;
/// Evaluates integer-lowering subcommand readiness.
fn gs_u_ints_lower_eval(op:int, i:int, n:int, val:int) -> int =
  (n < 0) ? 82 :
  (op == 1) ? ((i < 0 || i >= n) ? 83 : 0) :
  (op == 2) ? ((i < 0 || i >= n) ? 83 : val * 0) :
  (op == 3) ? n : 99;
/// Evaluates overall unified CLI status code.
fn gs_u_status_eval(sock_live:int, wal_ok:int, compactions_ok:int, fd_delta:int) -> int =
  (sock_live != 1) ? 31 : (wal_ok != 1) ? 32 : (fd_delta != 0) ? 33 : (compactions_ok == 1) ? 0 : 34;
/// Returns the diagnostic code for a unified CLI command result.
fn gs_u_diag_code(rc:int, diag_json:int) -> int = (diag_json == 1) ? (1000 + rc) : rc;
/// Dispatches a numeric subcommand ID to its unified CLI evaluator.
fn gs_u_dispatch(subcmd:int, a:int, b:int, c:int, d:int, diag_json:int) -> int
  requires subcmd >= -100 && subcmd <= 100 && a >= -1000 && a <= 1000 && b >= -1000 && b <= 1000 && c >= -1000 && c <= 1000 && d >= -1000 && d <= 1000 && diag_json >= 0 && diag_json <= 1
=
  (subcmd == 1) ? gs_u_diag_code(gs_u_o32_cas_link(a, b, c, d), diag_json) :
  (subcmd == 2) ? gs_u_diag_code(gs_u_hook_eval(a, b, c, d), diag_json) :
  (subcmd == 3) ? gs_u_diag_code(gs_u_doctor_eval(a, b), diag_json) :
  (subcmd == 4) ? gs_u_diag_code(gs_u_spec_eval(a, b, c, d), diag_json) :
  (subcmd == 5) ? gs_u_diag_code(gs_u_ints_lower_eval(a, b, c, d), diag_json) :
  (subcmd == 6) ? gs_u_diag_code(gs_u_status_eval(a, b, c, d), diag_json) :
  gs_u_diag_code(99, diag_json);

/// Loads an unsigned byte from a C string pointer at the given offset.
effect(mmap) fn gs_u_c_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// Recursively parses an unsigned 32-bit decimal argument.
effect(mmap) fn gs_u_parse_u32_step(acc:int, i:int, p:int) -> int =
  let st = acc >> 32 in
  st != 0 ? acc :
  let b = gs_u_c_ub(p, i) in
  b == 0 ? ((1 << 32) | (acc & 4294967295)) :
  (b >= 48 && b <= 57) ? (((acc & 4294967295) * 10) + (b - 48)) :
  (2 << 32);

/// Parses a decimal CLI argument into a u32 value.
effect(mmap) fn gs_u_parse_u32(p:int) -> int =
  p == 0 ? (0 - 1) :
  gs_u_c_ub(p, 0) == 0 ? (0 - 1) :
  let r = iterate(gs_u_parse_u32_step, 12, 0, p) in
  (r >> 32) == 1 ? (r & 4294967295) : (0 - 1);

/// Checks whether the CLI argument matches the link subcommand.
effect(mmap) fn gs_u_is_link(p:int) -> int =
  (gs_u_c_ub(p,0)==108 && gs_u_c_ub(p,1)==105 && gs_u_c_ub(p,2)==110 && gs_u_c_ub(p,3)==107 && gs_u_c_ub(p,4)==0) ? 1 : 0;

/// Checks whether the CLI argument matches the cas subcommand.
effect(mmap) fn gs_u_is_cas(p:int) -> int =
  (gs_u_c_ub(p,0)==99 && gs_u_c_ub(p,1)==97 && gs_u_c_ub(p,2)==115 && gs_u_c_ub(p,3)==0) ? 1 : 0;

/// Checks whether the CLI argument matches the o32 subcommand.
effect(mmap) fn gs_u_is_o32(p:int) -> int =
  (gs_u_c_ub(p,0)==111 && gs_u_c_ub(p,1)==51 && gs_u_c_ub(p,2)==50 && gs_u_c_ub(p,3)==0) ? 1 : 0;

/// Checks whether the CLI argument matches the probe subcommand.
effect(mmap) fn gs_u_is_probe(p:int) -> int =
  (gs_u_c_ub(p,0)==112 && gs_u_c_ub(p,1)==114 && gs_u_c_ub(p,2)==111 && gs_u_c_ub(p,3)==98 &&
   gs_u_c_ub(p,4)==101 && gs_u_c_ub(p,5)==45 && gs_u_c_ub(p,6)==108 && gs_u_c_ub(p,7)==105 &&
   gs_u_c_ub(p,8)==110 && gs_u_c_ub(p,9)==107 && gs_u_c_ub(p,10)==101 && gs_u_c_ub(p,11)==114 &&
   gs_u_c_ub(p,12)==0) ? 1 : 0;

/// Checks whether a filesystem path exists using a non-following stat.
effect(mmap, fs_rw, close) fn gs_u_exists(path:int) -> int =
  let fd = sys_openat((0 - 100), path, 131072, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 1 + (_c & 0)) : 0;

/// Writes the repository-local compiler path into the buffer.
effect(mmap) fn gs_u_w_repo_cc(d:int) -> int =
  let _q = (buf_set_u64(d, 0, 7521962881231054638) + buf_set_u64(d, 8, 8315667409564544869) + buf_set_u64(d, 16, 7160560054702728031) + buf_set_u64(d, 24, 7380385139297641313) + buf_set_byte(d, 32, 0)) & 0 in
  33 + _q;
/// Writes the system-installed compiler path into the buffer.
effect(mmap) fn gs_u_w_sys_cc(d:int) -> int =
  let _q = (buf_set_u64(d, 0, 7165064483209180463) + buf_set_u64(d, 8, 8675448462125263969) + buf_set_u64(d, 16, 8315667409661813605) + buf_set_u64(d, 24, 7160560054702728031) + buf_set_u64(d, 32, 7380385139297641313) + buf_set_byte(d, 40, 0)) & 0 in
  41 + _q;
/// Writes the repository-local CAS binary path into the buffer.
effect(mmap) fn gs_u_w_repo_cas(d:int) -> int =
  let _q = (buf_set_u64(d, 0, 7521962881231054638) + buf_set_u64(d, 8, 8315667409564544869) + buf_set_u64(d, 16, 8314035647617920863) + buf_set_u64(d, 24, 7290875263547957855) + buf_set_byte(d, 32, 108) + buf_set_byte(d, 33, 102) + buf_set_byte(d, 34, 0)) & 0 in
  35 + _q;
/// Writes the system-installed CAS binary path into the buffer.
effect(mmap) fn gs_u_w_sys_cas(d:int) -> int =
  let _q = (buf_set_u64(d, 0, 7165064483209180463) + buf_set_u64(d, 8, 8675448462125263969) + buf_set_u64(d, 16, 8315667409661813605) + buf_set_u64(d, 24, 8314035647617920863) + buf_set_u64(d, 32, 7290875263547957855) + buf_set_byte(d, 40, 108) + buf_set_byte(d, 41, 102) + buf_set_byte(d, 42, 0)) & 0 in
  43 + _q;

/// Resolves the compiler executable path with repo-then-system fallback.
effect(mmap, fs_rw, close) fn gs_u_resolve_cc(mem:int) -> int =
  let _a = gs_u_w_repo_cc(mem + 256) in
  let _b = gs_u_w_sys_cc(mem + 512) in
  gs_u_exists(mem + 256 + ((_a + _b) & 0)) == 1 ? (mem + 256) :
  gs_u_exists(mem + 512) == 1 ? (mem + 512) : 0;

/// Resolves the CAS executable path with repo-then-system fallback.
effect(mmap, fs_rw, close) fn gs_u_resolve_cas(mem:int) -> int =
  let _a = gs_u_w_repo_cas(mem + 256) in
  let _b = gs_u_w_sys_cas(mem + 512) in
  gs_u_exists(mem + 256 + ((_a + _b) & 0)) == 1 ? (mem + 256) :
  gs_u_exists(mem + 512) == 1 ? (mem + 512) : 0;

/// Executes the resolved link backend tool with forwarded arguments.
effect(mmap, fs_ro, fs_rw, read, write, close, mkdirat, proc, fork, execve, wait4, time, clock_gettime, exit_group) fn gs_u_exec_link(mem:int, argc:int) -> int =
  let cc = gs_u_resolve_cc(mem) in
  cc == 0 ? 80 :
  argc < 5 ? 2 :
  let av = mem + 1024 in
  let ev = mem + 1280 in
  let _a = buf_set_u64(av, 0, cc) +
           buf_set_u64(av, 8, cli_argv_ptr(1)) +
           buf_set_u64(av, 16, cli_argv_ptr(2)) +
           buf_set_u64(av, 24, cli_argv_ptr(3)) +
           buf_set_u64(av, 32, cli_argv_ptr(4)) +
           buf_set_u64(av, 40, 0) +
           buf_set_u64(ev, 0, 0) in
  let rc = sys_execve(cc + (_a & 0), av, ev) in
  rc < 0 ? 127 : 1;

/// Executes the resolved CAS backend tool with forwarded arguments.
effect(mmap, fs_ro, fs_rw, read, write, close, mkdirat, proc, fork, execve, wait4, time, clock_gettime, exit_group) fn gs_u_exec_cas(mem:int, argc:int) -> int =
  let cb = gs_u_resolve_cas(mem) in
  cb == 0 ? 80 :
  argc < 5 ? 2 :
  let av = mem + 1024 in
  let ev = mem + 1280 in
  let _a = buf_set_u64(av, 0, cb) +
           buf_set_u64(av, 8, cli_argv_ptr(2)) +
           buf_set_u64(av, 16, cli_argv_ptr(3)) +
           buf_set_u64(av, 24, cli_argv_ptr(4)) +
           buf_set_u64(av, 32, 0) +
           buf_set_u64(ev, 0, 0) in
  let rc = sys_execve(cb + (_a & 0), av, ev) in
  rc < 0 ? 127 : 1;

/// Executes the O32 CAS link workflow via unified CLI.
effect(mmap, fs_ro, fs_rw, read, write, close, mkdirat, proc, fork, execve, wait4, time, clock_gettime, exit_group) fn gs_u_exec_o32(mem:int, argc:int) -> int =
  let cc = gs_u_resolve_cc(mem) in
  cc == 0 ? 80 :
  let av = mem + 1024 in
  let ev = mem + 1280 in
  let _e = buf_set_u64(ev, 0, 0) + buf_set_u64(av, 0, cc) in
  let _a1 = argc >= 3 ? buf_set_u64(av, 8, cli_argv_ptr(2)) : buf_set_u64(av, 8, 0) in
  let _a2 = argc >= 4 ? buf_set_u64(av, 16, cli_argv_ptr(3)) : buf_set_u64(av, 16, 0) in
  let _a3 = argc >= 5 ? buf_set_u64(av, 24, cli_argv_ptr(4)) : buf_set_u64(av, 24, 0) in
  let _a4 = argc >= 6 ? buf_set_u64(av, 32, cli_argv_ptr(5)) : buf_set_u64(av, 32, 0) in
  let _az = buf_set_u64(av, 40, 0) in
  let rc = sys_execve(cc + ((_e + _a1 + _a2 + _a3 + _a4 + _az) & 0), av, ev) in
  rc < 0 ? 127 : 1;

/// Entry point for the unified pure-GS CLI dispatcher.
effect(mmap, fs_ro, fs_rw, read, write, close, mkdirat, proc, fork, execve, wait4, time, clock_gettime, exit_group) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() + (argc_dummy & 0) in
  let mem = sys_mmap_rw(4096) in
  mem <= 0 ? 1 :
  argc >= 2 && gs_u_is_probe(cli_argv_ptr(1)) == 1 ? (
    gs_u_resolve_cc(mem) != 0 ? 0 : 80
  ) :
  argc >= 2 && gs_u_is_link(cli_argv_ptr(1)) == 1 ? gs_u_exec_link(mem, argc) :
  argc >= 2 && gs_u_is_cas(cli_argv_ptr(1)) == 1 ? gs_u_exec_cas(mem, argc) :
  argc >= 2 && gs_u_is_o32(cli_argv_ptr(1)) == 1 ? gs_u_exec_o32(mem, argc) :
  argc != 7 ? 255 :
  let s = gs_u_parse_u32(cli_argv_ptr(1)) in
  let a = gs_u_parse_u32(cli_argv_ptr(2)) in
  let b = gs_u_parse_u32(cli_argv_ptr(3)) in
  let c = gs_u_parse_u32(cli_argv_ptr(4)) in
  let d = gs_u_parse_u32(cli_argv_ptr(5)) in
  let j = gs_u_parse_u32(cli_argv_ptr(6)) in
  (s < 0 || a < 0 || b < 0 || c < 0 || d < 0 || j < 0) ? 254 :
  gs_u_dispatch(s, a, b, c, d, j);
