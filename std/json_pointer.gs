// Canonical GS Standard Library: std/json_pointer (ABI v1)
// RFC 6901 JSON Pointer strict parser & ~0/~1 unescape contracts (reuses std/json).
import std/json

fn std_json_pointer_max_tokens() -> int = 64;
fn std_json_pointer_valid_escape(next_ch:int) -> int =
  (next_ch == 48 || next_ch == 49) ? 1 : 0; // '0' or '1'
