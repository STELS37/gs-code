// Pure-GS contract for p167_zero_dep_mcp_client (replaces gs_p167_zero_dep_mcp_client.c)
// env_kind: 1=starts_with_"() {", 0=normal
fn p167_env_kept(is_shellshock_fn:int) -> bool = is_shellshock_fn == 0;

// method_id: 1=initialize, 2=tools/list, 3=tools/call, other=not_found
fn p167_rpc_ok(method_id:int) -> bool = method_id >= 1 && method_id <= 3;

fn gs_p167_zero_dep_mcp_client() -> int =
  let c0 = !p167_env_kept(1) && p167_env_kept(0) ? 1 : 0 in
  let c1 = c0 + (p167_rpc_ok(1) && p167_rpc_ok(2) && p167_rpc_ok(3) ? 1 : 0) in
  let c2 = c1 + (!p167_rpc_ok(0) && !p167_rpc_ok(4) ? 1 : 0) in
  c2 == 3 ? 0 : 3;
