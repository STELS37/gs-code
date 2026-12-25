import std/policy-eval
import std/service-kit
fn app_main(payload_bytes:int, elapsed_sec:int) -> int =
  let st = sk_http_gate(1, 2, 1, payload_bytes, 4096) in
  std_within_grace(elapsed_sec, 10, 5) == 1 ? st : 504;
