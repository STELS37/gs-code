// Canonical GS Standard Library: std/websocket (ABI v1)
// Scalar contract facade matching src/stdlib/websocket.gs (no duplicated engine).
import std/hdr_status
import std/http

fn std_ws_event_text() -> int = 1;
fn std_ws_event_binary() -> int = 2;
fn std_ws_event_ping() -> int = 9;
fn std_ws_err_protocol() -> int = 1002;
fn std_ws_err_utf8() -> int = 1007;
fn std_ws_err_capacity() -> int = 1009;

fn std_ws_arena_words(max_msg_bytes:int) -> int =
  gs_c_64() + ((std_max(0, max_msg_bytes) + 3) / 4);
