import std/json_pointer

// RFC 6901 JSON Pointer max tokens + ~0/~1 escape witness.
fn solve(max_t:int, esc:int) -> int =
  let pos = std_json_pointer_max_tokens() == max_t && std_json_pointer_valid_escape(esc) == 1 in
  let neg = std_json_pointer_valid_escape(50) == 0 in
  (pos && neg) ? (max_t + esc) : -1;
