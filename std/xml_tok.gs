// Canonical GS Standard Library: std/xml_tok (ABI v1)
// Linear-time streaming XML tokenizer contracts (rejects unclosed tags, NUL, entity bombs).
import std/hdr_status
import std/math

fn std_xml_is_name_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45 || b == 58 || b == 46) ? 1 : 0;

