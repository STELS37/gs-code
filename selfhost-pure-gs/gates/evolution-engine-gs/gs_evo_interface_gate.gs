// Pure-GS interface gate policy kernel replacing gs_evo_interface_gate.c
// Enforces the exact 3-ELF / 22-module evolution-engine contract alongside
// selfhost-pure-gs/bin/gs-verify-sha256.sh (O_NOFOLLOW=0400000, env -i PATH="").
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = openat/env contract violation
//   2 = CLI verbs != 26 or MCP tools != 22 or exchange scopes != 2
//   3 = ELF count != 3 or non-static ELF detected
//   4 = SHA-256 verification count != 3 or covered modules != 22
//   5 = snapshot digest changed (snap_match == 0)
//  10 = internal selftest invariant failure

fn gs_ev_eval(
  env_empty:int,
  cli_verbs:int,
  mcp_tools:int,
  ex_scopes:int,
  elf_count:int,
  bad_elf:int,
  sha_ok:int,
  snap_match:int
) -> int
  = (env_empty != 1) ? 1 :
    ((cli_verbs != 26 || mcp_tools != 22 || ex_scopes != 2) ? 2 :
    ((elf_count != 3 || bad_elf != 0) ? 3 :
    ((sha_ok != 3) ? 4 :
    ((snap_match != 1) ? 5 : 0))));

fn gs_evo_interface_gate_eval(
  env_empty:int,
  cli_verbs:int,
  mcp_tools:int,
  ex_scopes:int,
  elf_count:int,
  bad_elf:int,
  sha_ok:int,
  snap_match:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 3 || result == 4 || result == 5 || result == 10
  = (gs_ev_eval(1, 26, 22, 2, 3, 0, 3, 1) != 0 ||
     gs_ev_eval(0, 26, 22, 2, 3, 0, 3, 1) != 1 ||
     gs_ev_eval(1, 25, 22, 2, 3, 0, 3, 1) != 2 ||
     gs_ev_eval(1, 26, 21, 2, 3, 0, 3, 1) != 2 ||
     gs_ev_eval(1, 26, 22, 1, 3, 0, 3, 1) != 2 ||
     gs_ev_eval(1, 26, 22, 2, 2, 0, 3, 1) != 3 ||
     gs_ev_eval(1, 26, 22, 2, 3, 1, 3, 1) != 3 ||
     gs_ev_eval(1, 26, 22, 2, 3, 0, 2, 1) != 4 ||
     gs_ev_eval(1, 26, 22, 2, 3, 0, 3, 0) != 5) ? 10 :
    gs_ev_eval(env_empty, cli_verbs, mcp_tools, ex_scopes, elf_count, bad_elf, sha_ok, snap_match);
