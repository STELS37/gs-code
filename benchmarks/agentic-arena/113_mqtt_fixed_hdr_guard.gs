import std/mqtt_fixed_hdr

// MQTT 3.1.1/5.0 fixed header positive + fail-closed reserved-flags guard.
fn solve(rem_len:int, avail:int) -> int =
  let pos = mqtt_validate(16, rem_len, avail) in
  let neg = mqtt_validate(17, rem_len, avail) in
  (pos == 0 && neg == -2) ? (rem_len + avail) : -1;
