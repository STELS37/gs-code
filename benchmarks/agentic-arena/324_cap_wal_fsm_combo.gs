import std/stateful_cap_token
import std/wal_frame

// Security FSM: capability attenuation + WAL1 monotonic seq/CRC witness pair.
fn solve(parent_cap:int, seq:int) -> int =
  let pos = scap_attenuate_ok(parent_cap, 3, 100, 90) == 0 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  (pos && neg) ? (parent_cap + 3 + seq + 256) : -1;
