// std/json_rpc2_hdr.gs — JSON-RPC 2.0 Envelope Mutual-Exclusion Contract (Pure-GS)
// Enforces jsonrpc=="2.0", request has method, response has exactly one of result/error, valid error code.

fn jrpc_ok() -> int = 0;
fn jrpc_err_ver() -> int = -1;
fn jrpc_err_shape() -> int = -2;
fn jrpc_err_code() -> int = -3;

fn jrpc_validate_request(ver_ok: bool, has_method: bool, has_result: bool, has_error: bool) -> int =
  !ver_ok ? jrpc_err_ver() :
  (!has_method || has_result || has_error ? jrpc_err_shape() : jrpc_ok());

fn jrpc_validate_response(ver_ok: bool, has_id: bool, has_result: bool, has_error: bool, err_code: int) -> int =
  !ver_ok ? jrpc_err_ver() :
  (!has_id || (has_result == has_error) ? jrpc_err_shape() :
  (has_error && (err_code < -32768 || err_code > -32000) ? jrpc_err_code() : jrpc_ok()));
