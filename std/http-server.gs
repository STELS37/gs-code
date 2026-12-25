// Canonical GS Standard Library: std/http-server (ABI v1)
// Scalar contract facade matching src/stdlib/http-server.gs (no duplicated engine).
import std/http1

fn std_http_srv_max_routes() -> int = 64;
fn std_http_srv_backlog() -> int = 128;

fn std_http_srv_valid_route_id(id:int) -> int =
  (id >= 0 && id < std_http_srv_max_routes()) ? 1 : 0;
