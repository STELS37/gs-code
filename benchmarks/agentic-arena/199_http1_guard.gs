import std/http1

// HTTP/1.1 request-line & header-count limits invariant.
fn solve(max_rl:int, max_h:int) -> int =
  let pos = std_http1_version_minor() == 1 && std_http1_max_request_line() == max_rl && std_http1_max_headers() == max_h in
  pos ? (max_rl + max_h) : -1;
