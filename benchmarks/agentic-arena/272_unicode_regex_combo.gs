import std/unicode
import std/regex_nfa

// Cross-module: Unicode scalar/ASCII check + Regex NFA bounded state/text guard.
fn solve(ch:int, max_cp:int) -> int =
  let pos = std_unicode_is_ascii(ch) == 1 && std_unicode_max_scalar() == max_cp && rnfa_ok() == 0 && rnfa_max_states() > 0 in
  let neg = std_unicode_is_ascii(200) == 0 in
  (pos && neg) ? (ch + max_cp) : -1;
