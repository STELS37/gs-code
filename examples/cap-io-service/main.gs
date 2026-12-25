// Reference Capability-Based Zero-Libc HTTP/1.1 + mmap-KV Service Core.
// Built with: scripts/gs build --incremental examples/cap-io-service/main.gs <out.elf> --regions 0 --scalars 3 --scalar-result
import std/http1
import std/json
import std/storage
import std/service-kit

// Inputs:
//   method_code: 1 = GET, 2 = POST
//   payload_bytes: HTTP request body size
//   cap_mask: manifest capability bitmask (cap:event-loop=1 | cap:net-tcp=2 | cap:mmap-kv=8 | cap:http1=16)
// Returns:
//   On valid request with cap:http1 + cap:mmap-kv declared: HTTP status + keepalive + json_words + storage_bytes
//   On oversized payload (>4096): 413
//   On missing required capability bit: 403
fn app_main(method_code:int, payload_bytes:int, cap_mask:int) -> int =
  let has_http = ((cap_mask / 16) % 2) == 1 ? 1 : 0 in
  let has_kv = ((cap_mask / 8) % 2) == 1 ? 1 : 0 in
  (has_http == 0 || has_kv == 0) ? 403 :
  let http_status = sk_http_gate(1, method_code, 1, payload_bytes, 4096) in
  let keepalive = std_http1_is_keepalive(1, 0) in
  let json_words = std_json_arena_words(4) in
  let min_obj = std_storage_min_object_bytes(payload_bytes) in
  http_status == 200
    ? (http_status + keepalive + json_words + min_obj)
    : http_status;
