import std/utf8
import std/websocket

// Arena v2 expansion (966_utf8_ws_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_utf8_status_malformed() + std_ws_event_text() + a + b;
