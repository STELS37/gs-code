// Canonical GS Standard Library: std/http-response (ABI v1)
// Scalar contract facade matching src/stdlib/http-response.gs (no duplicated engine).
import std/http

fn std_http_resp_ok() -> int = 200;
fn std_http_resp_bad_request() -> int = 400;
fn std_http_resp_not_found() -> int = 404;

fn std_http_resp_is_success(status:int) -> int =
  (status >= 200 && status < 300) ? 1 : 0;
