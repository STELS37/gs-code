import std/websocket

fn solve(a:int, b:int) -> int =
  let w = std_ws_arena_words(a) in
  (b == std_ws_event_text() || b == std_ws_event_binary()) ? w : std_ws_err_protocol();
