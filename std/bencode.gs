// Canonical GS Standard Library: std/bencode (ABI v1)
// Deterministic canonical Bencode contracts (int/bstr/list/dict, strict key-order & no leading/negative zero).
import std/math

fn std_bencode_max_depth() -> int = 16;
fn std_bencode_is_int_tag(c:int) -> int = (c == 105) ? 1 : 0;   // 'i'
fn std_bencode_is_list_tag(c:int) -> int = (c == 108) ? 1 : 0;  // 'l'
fn std_bencode_is_dict_tag(c:int) -> int = (c == 100) ? 1 : 0;  // 'd'
fn std_bencode_is_end_tag(c:int) -> int = (c == 101) ? 1 : 0;   // 'e'
fn std_bencode_depth_ok(depth:int) -> int = (depth >= 0 && depth <= 16) ? 1 : 0;
