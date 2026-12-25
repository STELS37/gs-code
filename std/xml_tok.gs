// Canonical GS Standard Library: std/xml_tok (ABI v1)
// Linear-time streaming XML tokenizer contracts (rejects unclosed tags, NUL, entity bombs).
import std/math

fn std_xml_max_depth() -> int = 64;
fn std_xml_max_entity_refs() -> int = 32;
fn std_xml_is_name_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45 || b == 58 || b == 46) ? 1 : 0;
fn std_xml_err_ok() -> int = 0;
fn std_xml_err_unclosed() -> int = 1;
fn std_xml_err_nul() -> int = 2;
fn std_xml_err_entity_bomb() -> int = 3;
fn std_xml_err_syntax() -> int = 4;
