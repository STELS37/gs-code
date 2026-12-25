import std/xml_tok

// XML tokenizer max depth/entity-refs limits + name char check.
fn solve(depth:int, ents:int) -> int =
  let pos = std_xml_max_depth() == depth && std_xml_max_entity_refs() == ents && std_xml_is_name_char(65) == 1 in
  (pos) ? (depth + ents) : -1;
