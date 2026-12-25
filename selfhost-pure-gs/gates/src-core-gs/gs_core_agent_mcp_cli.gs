// Pure-GS Zero-Libc Core Agent/MCP/CLI Kernel (replaces gs_core_agent_mcp_cli.c)
// Covers 14 modules: agent-guide, agent-index, agent-mcp, agent-session, cli,
// guided-mcp, http-shapes, interfaces, mcp-stdio, shared-mcp, zero-dep-mcp-client,
// zero-dep-mcp, zero-dep-schema, zero-dep-ts-cjs.
// Session states: 0=idle, 1=active, 2=paused, 3=closed.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS, 1 = semver incompatible, 2 = denied/invalid (tx/jsonrpc/method/verb/schema), 10..11 = selftest fail.

fn gs_session_tx_ok(from_st:int, to_st:int) -> int
  = (from_st == 0 && (to_st == 1 || to_st == 3)) ? 1 :
    ((from_st == 1 && (to_st == 2 || to_st == 3)) ? 1 :
    ((from_st == 2 && (to_st == 1 || to_st == 3)) ? 1 : 0));

fn gs_core_agent_mcp_cli_eval(
  from_st:int,
  to_st:int,
  major_a:int,
  major_b:int,
  jsonrpc_ok:int,
  http_method_tag:int,
  cli_verb_tag:int,
  ext_tag:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 10
  = gs_session_tx_ok(0, 1) != 1 || gs_session_tx_ok(3, 1) != 0 ? 10 :
    (gs_session_tx_ok(from_st, to_st) != 1 ? 2 :
    (major_a != major_b ? 1 :
    (jsonrpc_ok != 1 ? 2 :
    ((http_method_tag < 1 || http_method_tag > 7) ? 2 :
    ((cli_verb_tag < 1 || cli_verb_tag > 14) ? 2 :
    ((ext_tag < 1 || ext_tag > 6) ? 2 : 0))))));
