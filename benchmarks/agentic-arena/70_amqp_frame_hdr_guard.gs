import std/amqp_frame_hdr

// AMQP 0-9-1 frame header positive + fail-closed heartbeat channel guard.
fn solve(size:int, avail:int) -> int =
  let pos = amqp_validate(1, 1, size, amqp_frame_end(), avail) in
  let neg = amqp_validate(8, 1, 0, amqp_frame_end(), 8) in
  (pos == 0 && neg == -4) ? (amqp_hdr_len() + size + 1) : -1;
