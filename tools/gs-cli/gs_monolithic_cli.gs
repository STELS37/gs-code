// Monolithic zero-libc gs CLI entrypoint contract (GS Core v2 Stage 1.4).
// Subcommands: 1=build(.o32 CAS), 2=hook pre-commit, 3=doctor, 4=spec --llm, 5=mcp
fn gs_cli_hook_state(fenced:int, bad_ext:int, policy:int, integ:int) -> int =
  (integ != 1) ? 90 :
  (fenced != 0) ? 91 :
  (bad_ext != 0) ? 92 :
  (policy != 0) ? 93 :
  0;

fn gs_cli_doctor_state(bs_ok:int, sock_live:int) -> int =
  (bs_ok != 1) ? 84 :
  (sock_live == 1) ? 0 :
  31;

fn gs_cli_dispatch_entry(subcmd:int, a:int, b:int, c:int, d:int, e:int) -> int
  requires subcmd >= -100 && subcmd <= 100 && a >= -1000 && a <= 1000 && b >= -1000 && b <= 1000 && c >= -1000 && c <= 1000 && d >= -1000 && d <= 1000 && e >= -100 && e <= 100
=
  (e != 0) ? 98 :
  (subcmd == 1) ? ((d != 1) ? 80 : (a == b) ? 10 : 11) :
  (subcmd == 2) ? gs_cli_hook_state(a, b, c, d) :
  (subcmd == 3) ? gs_cli_doctor_state(a, b) :
  (subcmd == 4) ? ((a == 1) ? 0 : 99) :
  (subcmd == 5) ? ((a == 2) ? ((b == 1) ? 40 : 88) : 87) :
  99;
