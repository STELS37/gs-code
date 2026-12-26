// Consolidated pure-GS domain module: std/regex_core.gs
// Members: std/regex.gs, std/regex_nfa.gs

// === begin std/regex.gs ===
// Canonical GS Standard Library: std/regex (ABI v1)
// Non-backtracking Thompson NFA / PikeVM linear-time regex & glob contract
// primitives (zero ReDoS / exponential blowup) compatible with zero-libc
// ELF64 compilation. Runtime bytecode/byte-stream execution lives in
// integration/native-regex-zero-libc/gs_regex_engine.h.
import std/char-class
import std/hdr_status
import std/math

// Core limits (ABI v1 constants preserved)
// Thompson NFA / PikeVM bytecode opcode constants
fn std_regex_op_any() -> int = 258;
fn std_regex_op_bol() -> int = 259;
fn std_regex_op_eol() -> int = 260;
fn std_regex_op_class() -> int = 261;
fn std_regex_op_nclass() -> int = 262;
fn std_regex_op_nword_bound() -> int = 264;
fn std_regex_op_save_base() -> int = 265;

// Syntax & metacharacter classifiers
fn std_regex_is_quantifier(ch:int) -> int =
  ch == 42 || ch == 43 || ch == 63 ? 1 : 0;

fn std_regex_is_meta(ch:int) -> int =
  ch == 46 || ch == 42 || ch == 43 || ch == 63 || ch == 124 ||
  ch == 40 || ch == 41 || ch == 91 || ch == 93 || ch == 94 ||
  ch == 36 || ch == 92 ? 1 : 0;

fn std_regex_is_meta_ext(ch:int) -> int =
  std_regex_is_meta(ch) == 1 || ch == 123 || ch == 125 ? 1 : 0;

fn std_regex_is_anchor_op(op:int) -> int =
  op == 259 || op == 260 || op == 263 || op == 264 ? 1 : 0;

fn std_glob_is_wildcard(ch:int) -> int =
  ch == 42 || ch == 63 || ch == 91 ? 1 : 0;

// Linear-time NFA / PikeVM complexity & bounds proofs
fn std_regex_nfa_op_count(pat_len:int, quant_count:int) -> int =
  std_max(0, pat_len) + std_max(0, quant_count) * 2 + 2;

fn std_regex_nfa_op_count_bounded(pat_len:int, quant_count:int, repeat_sum:int) -> int =
  std_regex_nfa_op_count(pat_len, quant_count) + std_max(0, repeat_sum);

fn std_regex_within_linear_budget(pat_len:int, input_len:int, states:int) -> int =
  pat_len >= 0 && input_len >= 0 && input_len <= gs_c_65536() &&
  states > 0 && states <= 256 &&
  states * (input_len + 1) <= 16777216 ? 1 : 0;

fn std_regex_pike_within_budget(input_len:int, states:int, groups:int) -> int =
  input_len >= 0 && input_len <= gs_c_65536() &&
  states > 0 && states <= gs_c_2048() &&
  groups >= 0 && groups <= gs_c_8() &&
  states * (input_len + 1) <= 16777216 ? 1 : 0;

fn std_regex_repeat_bounds_valid(lo:int, hi:int) -> int =
  lo >= 0 && lo <= 256 &&
  (hi == -1 || (hi >= lo && hi <= 256)) ? 1 : 0;

fn std_regex_step_cost(active_states:int, max_states:int) -> int =
  std_clamp(active_states, 0, std_max(0, max_states));

// Zero-width anchor & boundary semantics
fn std_regex_anchor_bol_ok(pos:int) -> int =
  pos == 0 ? 1 : 0;

fn std_regex_anchor_eol_ok(pos:int, input_len:int) -> int =
  input_len >= 0 && pos == input_len ? 1 : 0;

fn std_regex_is_word_boundary(prev_is_word:int, curr_is_word:int) -> int =
  (prev_is_word != 0 ? 1 : 0) ^ (curr_is_word != 0 ? 1 : 0);

// Match mode validation: 0=search, 1=fullmatch, 2=prefix
fn std_regex_match_mode_valid(mode:int) -> int =
  mode >= 0 && mode <= 2 ? 1 : 0;

// ASCII character class predicates
fn std_regex_char_in_range(ch:int, lo:int, hi:int) -> int =
  lo <= hi && ch >= lo && ch <= hi ? 1 : 0;

fn std_regex_is_digit(ch:int) -> int = std_cc_is_digit(ch);

fn std_regex_is_alpha(ch:int) -> int =
  (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) ? 1 : 0;

fn std_regex_is_word(ch:int) -> int =
  (ch >= 48 && ch <= 57) || (ch >= 65 && ch <= 90) ||
  (ch >= 97 && ch <= 122) || ch == 95 ? 1 : 0;

fn std_regex_is_space(ch:int) -> int =
  ch == 32 || ch == 9 || ch == 10 || ch == 13 || ch == 11 || ch == 12 ? 1 : 0;

fn std_regex_is_hex_lower(ch:int) -> int = std_cc_is_hex_lower(ch);

fn std_regex_is_hex(ch:int) -> int =
  std_regex_is_hex_lower(ch) == 1 || (ch >= 65 && ch <= 70) ? 1 : 0;

fn std_regex_is_email_domain(ch:int) -> int =
  (ch >= 48 && ch <= 57) || (ch >= 65 && ch <= 90) ||
  (ch >= 97 && ch <= 122) || ch == 45 || ch == 46 ? 1 : 0;

fn std_regex_is_email_local(ch:int) -> int =
  std_regex_is_word(ch) == 1 || ch == 46 || ch == 45 || ch == 43 ||
  ch == 33 || ch == 35 || ch == 36 || ch == 37 || ch == 38 ||
  ch == 39 || ch == 42 || ch == 47 || ch == 61 || ch == 63 ||
  ch == 94 || ch == 123 || ch == 124 || ch == 125 || ch == 126 ? 1 : 0;

fn std_regex_is_phone_char(ch:int) -> int =
  std_regex_is_digit(ch) == 1 || ch == 43 || ch == 45 ||
  ch == 32 || ch == 40 || ch == 41 ? 1 : 0;

fn std_regex_is_uuid_delim(ch:int) -> int =
  ch == 45 ? 1 : 0;
// === end std/regex.gs ===

// === begin std/regex_nfa.gs ===
import std/hdr_status
import std/regex
// std/regex_nfa.gs — Bounded Backtracking-Free Thompson NFA Matcher Contract (Pure-GS)
// Guarantees O(pat_len * text_len) linear-time matching with zero ReDoS exposure.

fn rnfa_bounds_ok(pat_len: int, text_len: int) -> int =
  pat_len >= 0 && pat_len <= 64 &&
  text_len >= 0 && text_len <= 4096 ? 1 : 0;

fn rnfa_meta_char(c: int) -> int =
  c == 46 || c == 42 || c == 43 || c == 63 ? 1 : 0; // . * + ?
// === end std/regex_nfa.gs ===
