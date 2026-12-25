// Canonical GS Standard Library: std/json (ABI v1)
// Scalar contract facade matching src/selfhost/json.gs (no duplicated engine).
import std/utf8

fn std_json_header_words() -> int = 16;
fn std_json_node_words() -> int = 10;

fn std_json_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn std_json_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn std_json_hex(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : -1));

fn std_json_arena_words(node_count:int) -> int =
  std_json_header_words() + std_max(0, node_count) * std_json_node_words();
