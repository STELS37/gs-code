import std/service-kit
fn app_main(payload_bytes:int, year:int) -> int =
  let st = sk_http_gate(1, 2, 1, payload_bytes, 4096) in
  year >= 2000 ? st : 400;
