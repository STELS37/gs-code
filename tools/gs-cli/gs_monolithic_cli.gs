// Monolithic zero-libc gs CLI entrypoint contract (GS Core v2 Stage 1.4, --diag=json enabled).
// diag_json: 0=plain exit code, 1=emit structured JSON diagnostic line on error/status.
fn gs_cli_hook_state(fenced:int, bad_ext:int, policy:int, integ:int) -> int =
  (integ != 1) ? 90 : (fenced != 0) ? 91 : (bad_ext != 0) ? 92 : (policy != 0) ? 93 : 0;
fn gs_cli_doctor_state(bs_ok:int, sock_live:int) -> int =
  (bs_ok != 1) ? 84 : (sock_live == 1) ? 0 : 31;
fn gs_cli_diag_wrap(rc:int, diag_json:int) -> int =
  (diag_json == 1) ? (1000 + rc) : rc;
fn gs_cli_dispatch_entry(subcmd:int, a:int, b:int, c:int, d:int, diag_json:int) -> int
  requires subcmd >= -100 && subcmd <= 100 && a >= -1000 && a <= 1000 && b >= -1000 && b <= 1000 && c >= -1000 && c <= 1000 && d >= -1000 && d <= 1000 && diag_json >= 0 && diag_json <= 1
=
  (subcmd == 1) ? gs_cli_diag_wrap((d != 1) ? 80 : (a == b) ? 10 : 11, diag_json) :
  (subcmd == 2) ? gs_cli_diag_wrap(gs_cli_hook_state(a, b, c, d), diag_json) :
  (subcmd == 3) ? gs_cli_diag_wrap(gs_cli_doctor_state(a, b), diag_json) :
  (subcmd == 4) ? gs_cli_diag_wrap((a == 1) ? 0 : 99, diag_json) :
  (subcmd == 5) ? gs_cli_diag_wrap((a == 2) ? ((b == 1) ? 40 : 88) : 87, diag_json) :
  gs_cli_diag_wrap(99, diag_json);
