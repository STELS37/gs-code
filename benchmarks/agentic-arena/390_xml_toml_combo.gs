import std/xml_tok
import std/toml_lite

// Parser: XML tokenizer depth/entity limits + TOML bare-key/ctrl rejection.
fn solve(ents:int, key_ch:int) -> int =
  let pos = std_xml_max_entity_refs() == ents && std_xml_is_name_char(65) == 1 && std_toml_is_bare_key_char(key_ch) == 1 in
  let neg = std_toml_is_ctrl(1) == 1 in
  (pos && neg) ? (std_xml_max_depth() + ents + key_ch) : -1;
