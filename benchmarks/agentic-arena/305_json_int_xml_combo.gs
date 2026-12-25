import std/json-integer
import std/xml_tok

// Cross-module: JSON i64 digit-length boundary + XML tokenizer depth/entity limits.
fn solve(digits:int, ents:int) -> int =
  let pos = std_jint_fits_i64(digits) == 1 && std_jint_status_ok() == 1 && std_xml_max_entity_refs() == ents && std_xml_is_name_char(65) == 1 in
  let neg = std_jint_fits_i64(20) == 0 && std_jint_status_overflow() == 2 in
  (pos && neg) ? (digits + std_jint_status_ok() + std_xml_max_depth() + ents) : -1;
