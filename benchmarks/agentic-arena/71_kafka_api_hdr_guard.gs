import std/kafka_api_hdr

// Apache Kafka request frame header positive + fail-closed api_key guard.
fn solve(msg_size:int, avail:int) -> int =
  let pos = kafka_validate(msg_size, 18, 3, avail) in
  let neg = kafka_validate(msg_size, 99, 3, avail) in
  (pos == 0 && neg == -2) ? (4 + msg_size) : -1;
