// Canonical GS Standard Library: std/http1 (ABI v1)
// Scalar contract facade matching src/stdlib/http1.gs (no duplicated engine).
import std/http

fn std_http1_version_minor() -> int = 1;
fn std_http1_max_request_line() -> int = 4096;

fn std_http1_is_keepalive(version_minor:int, conn_close:int) -> int =
  (version_minor >= 1 && conn_close == 0) ? 1 : 0;
