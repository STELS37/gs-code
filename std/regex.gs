// Canonical GS Standard Library: std/regex (ABI v1)
// Non-backtracking Thompson NFA / linear-time regex & glob contract primitives
// (zero ReDoS / exponential blowup) compatible with zero-libc ELF64 compilation.
import std/math

fn std_regex_max_states() -> int = 256;
fn std_regex_max_input() -> int = 65536;
fn std_regex_max_step_budget() -> int = 16777216;

fn std_regex_is_quantifier(ch:int) -> int =
  ch == 42 || ch == 43 || ch == 63 ? 1 : 0;

fn std_regex_is_meta(ch:int) -> int =
  ch == 46 || ch == 42 || ch == 43 || ch == 63 || ch == 124 ||
  ch == 40 || ch == 41 || ch == 91 || ch == 93 || ch == 94 ||
  ch == 36 || ch == 92 ? 1 : 0;

fn std_glob_is_wildcard(ch:int) -> int =
  ch == 42 || ch == 63 || ch == 91 ? 1 : 0;

fn std_regex_nfa_op_count(pat_len:int, quant_count:int) -> int =
  std_max(0, pat_len) + std_max(0, quant_count) * 2 + 2;

fn std_regex_within_linear_budget(pat_len:int, input_len:int, states:int) -> int =
  pat_len >= 0 && input_len >= 0 && input_len <= std_regex_max_input() &&
  states > 0 && states <= std_regex_max_states() &&
  states * (input_len + 1) <= std_regex_max_step_budget() ? 1 : 0;

fn std_regex_char_in_range(ch:int, lo:int, hi:int) -> int =
  lo <= hi && ch >= lo && ch <= hi ? 1 : 0;

fn std_regex_is_digit(ch:int) -> int =
  ch >= 48 && ch <= 57 ? 1 : 0;

fn std_regex_is_alpha(ch:int) -> int =
  (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) ? 1 : 0;

fn std_regex_is_word(ch:int) -> int =
  (ch >= 48 && ch <= 57) || (ch >= 65 && ch <= 90) ||
  (ch >= 97 && ch <= 122) || ch == 95 ? 1 : 0;

fn std_regex_is_space(ch:int) -> int =
  ch == 32 || ch == 9 || ch == 10 || ch == 13 || ch == 11 || ch == 12 ? 1 : 0;

fn std_regex_step_cost(active_states:int, max_states:int) -> int =
  std_clamp(active_states, 0, std_max(0, max_states));
