import std/cbor
import std/dns
import std/durable-queue

// Arena v2 expansion (869_cbor_dns_dq_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_dns_scratch_words(a) == 240 && std_cbor_false() == b && std_dq_slot_words() == 12 in
  ok ? (std_dns_scratch_words(a) + b + std_dq_slot_words() + std_cbor_null()) : -1;
