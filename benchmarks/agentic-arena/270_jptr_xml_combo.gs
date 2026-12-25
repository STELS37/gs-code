import std/json_pointer
import std/xml_tok

// Cross-module: RFC 6901 JSON Pointer limits + XML tokenizer depth/entity limits.
fn solve(max_t:int, ents:int) -> int =
  let pos = std_json_pointer_max_tokens() == max_t && std_json_pointer_valid_escape(48) == 1 && std_xml_max_entity_refs() == ents && std_xml_is_name_char(65) == 1 in
  let neg = std_json_pointer_valid_escape(50) == 0 in
  (pos && neg) ? (max_t + 48 + std_xml_max_depth() + ents) : -1;
