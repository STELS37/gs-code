// Pure-GS deterministic core for test/helpers/mcp-elf-client.mjs
// Batch 57 (legacy-convergence/b57)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn inherited_env_var_count() -> int = 16;

fn is_env_allowed(in_allowlist:int, is_prefix_ok:int, is_shell_func:int) -> int =
  (is_shell_func == 0 && (in_allowlist != 0 || is_prefix_ok != 0)) ? 1 : 0;

fn is_transport_ready(has_child:int, is_closed:int) -> int =
  (has_child != 0 && is_closed == 0) ? 1 : 0;

fn effective_timeout_ms(req_timeout:int, default_timeout:int) -> int =
  req_timeout > 0 ? req_timeout :
  (default_timeout > 0 ? default_timeout : 30000);

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5701 :
  s0 == 1 ? inherited_env_var_count() :
  s0 == 2 ? is_env_allowed(s1, s2, s3) :
  s0 == 3 ? is_transport_ready(s1, s2) :
  s0 == 4 ? effective_timeout_ms(s1, s2) :
  0 - 1;
