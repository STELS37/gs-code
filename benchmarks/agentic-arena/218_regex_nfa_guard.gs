import std/regex_nfa

// Regex NFA bounded state/text invariant + ok enum guard.
fn solve(states:int, max_t:int) -> int =
  (rnfa_max_states() == states && rnfa_max_text() == max_t && rnfa_ok() == 0) ? (states + max_t) : -1;
