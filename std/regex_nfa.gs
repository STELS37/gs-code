import std/regex
// std/regex_nfa.gs — Bounded Backtracking-Free Thompson NFA Matcher Contract (Pure-GS)
// Guarantees O(pat_len * text_len) linear-time matching with zero ReDoS exposure.

fn rnfa_max_states() -> int = 64;
fn rnfa_max_text() -> int = 4096;

fn rnfa_ok() -> int = 0;
fn rnfa_err_states() -> int = -1;
fn rnfa_err_text() -> int = -2;
fn rnfa_err_syntax() -> int = -3;

fn rnfa_bounds_ok(pat_len: int, text_len: int) -> int =
  pat_len >= 0 && pat_len <= rnfa_max_states() &&
  text_len >= 0 && text_len <= rnfa_max_text() ? 1 : 0;

fn rnfa_meta_char(c: int) -> int =
  c == 46 || c == 42 || c == 43 || c == 63 ? 1 : 0; // . * + ?
