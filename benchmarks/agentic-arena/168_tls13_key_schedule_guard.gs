import std/tls13_key_schedule

// RFC 8446 TLS 1.3 HKDF label wire bytes positive + out_len overflow guard.
fn solve(label_len:int, ctx_len:int) -> int =
  let pos = tls13ks_label_wire_bytes(label_len, ctx_len, 32) in
  let neg = tls13ks_label_wire_bytes(label_len, ctx_len, 65) in
  (pos > 0 && neg == -3) ? pos : -1;
