import std/http-response

// HTTP status enum classifier + non-2xx reject witness.
fn solve(ok_st:int, err_st:int) -> int =
  let pos = std_http_resp_ok() == ok_st && std_http_resp_is_success(ok_st) == 1 in
  let neg = std_http_resp_not_found() == err_st && std_http_resp_is_success(err_st) == 0 in
  (pos && neg) ? ok_st : -1;
