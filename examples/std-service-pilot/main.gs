// Reference multi-module Pure-GS pilot service over canonical std/ facades.
// Built in one command via: sh scripts/gs build examples/std-service-pilot/main.gs <out.elf> --regions 0 --scalars 2 --scalar-result
import std/http1
import std/json
import std/sha256
import std/storage
import std/timezone

// Inlined from src/stdlib/service-kit.gs
fn sk_http_gate(method:int, path:int, ctype:int, content_len:int, max_len:int)->int =
  path == 1 ? (method == 0 ? 200 : 405) :
  path != 0 && path != 2 ? 404 :
  method == 0 ? 200 :
  method != 1 ? 405 :
  ctype != 1 && ctype != 2 ? 415 :
  content_len <= 0 ? 400 :
  content_len > max_len ? 413 :
  200;

fn app_main(payload_bytes:int, year:int) -> int =
  let http_status = sk_http_gate(1, 2, 1, payload_bytes, 4096) in
  let keepalive = std_http1_is_keepalive(1, 0) in
  let json_words = std_json_arena_words(4) in
  let sha_padded = std_sha256_padded_bytes(payload_bytes) in
  let min_obj = std_storage_min_object_bytes(payload_bytes) in
  let leap = std_dt_is_leap_year(year) in
  http_status == 200
    ? (http_status + keepalive + json_words + sha_padded + min_obj + leap)
    : http_status;
