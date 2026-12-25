import std/json_rpc2_hdr

// JSON-RPC 2.0 envelope positive + fail-closed mutual-exclusion guard.
fn solve(err_code_pos:int, bias:int) -> int =
  let err_code = 0 - err_code_pos in
  let pos = jrpc_validate_response(true, true, false, true, err_code) in
  let neg = jrpc_validate_request(true, true, true, false) in
  (pos == 0 && neg == -2) ? (32700 + err_code + bias) : -1;
