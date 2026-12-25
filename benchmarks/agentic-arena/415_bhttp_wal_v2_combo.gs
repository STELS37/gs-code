import std/bindgen_http_json
import std/wal_frame

// Pillar 5 ABI v2: HTTP/JSON binding contract + WAL1 monotonic seq/CRC.
fn solve(req_len:int, seq:int) -> int =
  let pos = bhttp_method_ok(1) == 1 && wal_validate_header(wal_magic(), 1, 1, 9, seq, 256, 777, 777) == 0 in
  let neg = bhttp_method_ok(9) == 0 && wal_validate_header(wal_magic(), 1, 1, seq, seq, 256, 777, 777) == -2 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg && wb > 0) ? (bhttp_status_code(0) + seq + 256) : -1;
