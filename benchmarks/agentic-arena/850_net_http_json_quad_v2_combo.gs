import std/net-address
import std/elf-http
import std/elf-stream
import std/http-response
import std/http-server
import std/json-integer
import std/json-query

// Arena v2 expansion (850_net_http_json_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_http_resp_is_success(a) == 1 && std_net_is_port(std_elf_http_default_port()) == 1 && std_http_srv_valid_route_id(b) == 1 && std_jint_fits_i64(b) == 1 && std_jquery_valid_depth(b) == 1 in
  ok ? (std_elf_stream_buffer_bytes(1) + std_elf_http_max_header_bytes() + a + b) : -1;
