// Unified monolithic zero-libc gs CLI entrypoint (GS Core v2 Stage 1.4).
// Subcommands: 1=build(cas), 2=hook(pre-commit), 3=doctor(bs+sock), 4=spec(--llm), 5=mcp.
// diag_json: 0=plain exit code, 1=structured JSON diagnostic output.
fn gs_u_hook_eval(fenced:int, bad_ext:int, policy:int, integ:int) -> int =
  (integ != 1) ? 90 : (fenced != 0) ? 91 : (bad_ext != 0) ? 92 : (policy != 0) ? 93 : 0;
fn gs_u_doctor_eval(bs_ok:int, sock_live:int) -> int =
  (bs_ok != 1) ? 84 : (sock_live == 1) ? 0 : 31;
fn gs_u_build_eval(cas_hit:int, cache_ok:int, link_ok:int) -> int =
  (cache_ok != 1) ? 80 : (link_ok != 1) ? 81 : (cas_hit == 1) ? 10 : 11;
fn gs_u_spec_eval(mode:int) -> int =
  (mode == 1) ? 0 : 99;
fn gs_u_diag_code(rc:int, diag_json:int) -> int =
  (diag_json == 1) ? (1000 + rc) : rc;
fn gs_u_dispatch(subcmd:int, a:int, b:int, c:int, d:int, diag_json:int) -> int
  requires subcmd >= -100 && subcmd <= 100 && a >= -1000 && a <= 1000 && b >= -1000 && b <= 1000 && c >= -1000 && c <= 1000 && d >= -1000 && d <= 1000 && diag_json >= 0 && diag_json <= 1
=
  (subcmd == 1) ? gs_u_diag_code(gs_u_build_eval(a, b, c), diag_json) :
  (subcmd == 2) ? gs_u_diag_code(gs_u_hook_eval(a, b, c, d), diag_json) :
  (subcmd == 3) ? gs_u_diag_code(gs_u_doctor_eval(a, b), diag_json) :
  (subcmd == 4) ? gs_u_diag_code(gs_u_spec_eval(a), diag_json) :
  gs_u_diag_code(99, diag_json);
