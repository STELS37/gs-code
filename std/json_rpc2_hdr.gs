// std/json_rpc2_hdr.gs — JSON-RPC 2.0 Envelope Mutual-Exclusion Contract (Pure-GS)
// Enforces jsonrpc=="2.0", request has method, response has exactly one of result/error, valid error code.

import std/hdr_status
fn jrpc_validate_request(ver_ok: bool, has_method: bool, has_result: bool, has_error: bool) -> int =
  !ver_ok ? gs_hdr_err1() :
  (!has_method || has_result || has_error ? gs_hdr_err2() : gs_hdr_ok());

fn jrpc_validate_response(ver_ok: bool, has_id: bool, has_result: bool, has_error: bool, err_code: int) -> int =
  !ver_ok ? gs_hdr_err1() :
  (!has_id || (has_result == has_error) ? gs_hdr_err2() :
  (has_error && (err_code < -32768 || err_code > -32000) ? gs_hdr_err3() : gs_hdr_ok()));
