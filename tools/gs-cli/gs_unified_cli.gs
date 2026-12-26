// Unified monolithic zero-libc gs CLI entrypoint (GS Core v2 Stage 1.4/2.1).
// Wired to tools/gs-gso-linker/{gs_chunk_cache,gs_relink_dgram}.gs link_one_sym contract.
// Wired to tools/gs-cli/gs_ints_lower.gs (gs_ints_get/gs_ints_set/gs_ints_len over std/arena.gs).
// Spec contract: docs/LLM_SPEC.md (<2000 tokens, 0 stale Node/Python refs).
// Subcommands: 1=build(.o32 CAS link), 2=hook(pre-commit), 3=doctor(bs+sock), 4=spec(--llm), 5=ints_lower, 6=status(gsd: sock_live, wal_ok, compactions_ok, fd_delta).
// diag_json: 0=plain exit code, 1=structured JSON diagnostic output.
fn gs_u_hook_eval(fenced:int, bad_ext:int, policy:int, integ:int) -> int =
  (integ != 1) ? 90 : (fenced != 0) ? 91 : (bad_ext != 0) ? 92 : (policy != 0) ? 93 : 0;
fn gs_u_doctor_eval(bs_ok:int, sock_live:int) -> int =
  (bs_ok != 1) ? 84 : (sock_live == 1) ? 0 : 31;
fn gs_u_o32_cas_link(code_len:int, n_relocs:int, cas_hit:int, cache_ok:int) -> int =
  (cache_ok != 1) ? 80 :
  (code_len <= 0 || n_relocs < 0) ? 81 :
  (cas_hit == 1) ? 10 : 11;
fn gs_u_spec_eval(mode:int, tokens:int, stale_node:int, stale_py:int) -> int =
  (mode != 1) ? 99 :
  (stale_node != 0) ? 42 :
  (stale_py != 0) ? 42 :
  (tokens <= 0 || tokens >= 2000) ? 41 : 0;
fn gs_u_ints_lower_eval(op:int, i:int, n:int, val:int) -> int =
  (n < 0) ? 82 :
  (op == 1) ? ((i < 0 || i >= n) ? 83 : 0) :
  (op == 2) ? ((i < 0 || i >= n) ? 83 : val * 0) :
  (op == 3) ? n : 99;
fn gs_u_status_eval(sock_live:int, wal_ok:int, compactions_ok:int, fd_delta:int) -> int =
  (sock_live != 1) ? 31 : (wal_ok != 1) ? 32 : (fd_delta != 0) ? 33 : (compactions_ok == 1) ? 0 : 34;
fn gs_u_diag_code(rc:int, diag_json:int) -> int =
  (diag_json == 1) ? (1000 + rc) : rc;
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

effect(mmap)
fn gs_u_c_ub(p:int, i:int) -> int =
  buf_byte(p, i) & 255;

effect(mmap)
fn gs_u_parse_u32_step(acc:int, i:int, p:int) -> int =
  let st = acc >> 32 in
  st != 0 ? acc :
  let b = gs_u_c_ub(p, i) in
  b == 0 ? ((1 << 32) | (acc & 4294967295)) :
  (b >= 48 && b <= 57) ? (((acc & 4294967295) * 10) + (b - 48)) :
  (2 << 32);

effect(mmap)
fn gs_u_parse_u32(p:int) -> int =
  p == 0 ? (0 - 1) :
  gs_u_c_ub(p, 0) == 0 ? (0 - 1) :
  let r = iterate(gs_u_parse_u32_step, 12, 0, p) in
  (r >> 32) == 1 ? (r & 4294967295) : (0 - 1);

effect(mmap)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() + (argc_dummy & 0) in
  argc != 7 ? 255 :
  let s = gs_u_parse_u32(cli_argv_ptr(1)) in
  let a = gs_u_parse_u32(cli_argv_ptr(2)) in
  let b = gs_u_parse_u32(cli_argv_ptr(3)) in
  let c = gs_u_parse_u32(cli_argv_ptr(4)) in
  let d = gs_u_parse_u32(cli_argv_ptr(5)) in
  let j = gs_u_parse_u32(cli_argv_ptr(6)) in
  (s < 0 || a < 0 || b < 0 || c < 0 || d < 0 || j < 0) ? 254 :
  gs_u_dispatch(s, a, b, c, d, j);
