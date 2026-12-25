// Pure-GS extraction of expression parser driver decision/validation/bounds logic from
// /srv/projects/gs-code/src/native-parser.mjs (lines 1-328).
// Zero libc, zero div/mod/bitwise/recursion, expression-bodied functions only.

fn source_depth_check(sub: int, depth: int, level: int) -> int =
  sub == 0 ? ((depth >= 0 && level >= 0 && depth + level <= 384) ? 1 : 0) : -1;

fn head_char_class(sub: int, c: int) -> int =
  sub == 0 ? ((c >= 48 && c <= 57) ? 3 : (c == 34 ? 4 : 0)) : -1;

fn head_token_code(sub: int, tok_kind: int) -> int =
  sub == 0 ? ((tok_kind >= 0 && tok_kind <= 7) ? tok_kind : -1) : -1;

fn callable_class(sub: int, paren: int, head: int, shadowed: int, is_iter_or_red: int, is_prim_or_match: int, is_ident: int) -> int =
  sub == 0 ? (
    (paren == 1 && head == 0) ? (
      shadowed == 1 ? 3 :
      is_iter_or_red == 1 ? 1 :
      is_prim_or_match == 1 ? 2 :
      is_ident == 1 ? 3 : 0
    ) : 0
  ) : -1;

fn call_restriction_gate(sub: int, restriction: int, allow_calls: int) -> int =
  sub == 0 ? ((restriction != 0 && allow_calls == 0) ? (restriction == 1 ? 1 : 2) : 0) : -1;

fn inline_param_gate(sub: int, has_ctx: int, has_type: int, type_matches: int, is_dup: int) -> int =
  sub == 0 ? (
    has_ctx == 0 ? 1 :
    has_type == 0 ? 2 :
    type_matches == 0 ? 3 :
    is_dup == 1 ? 4 : 0
  ) : -1;

fn match_coverage_gate(sub: int, has_cases: int, tags_len: int, cases_len: int, all_same_type: int) -> int =
  sub == 0 ? ((has_cases == 1 && tags_len == cases_len && all_same_type == 1) ? 1 : 0) : -1;

fn match_case_entry_gate(sub: int, has_payload: int, is_dup: int) -> int =
  sub == 0 ? ((has_payload == 1 && is_dup == 0) ? 1 : 0) : -1;

fn construction_step_action(sub: int, step_code: int) -> int =
  sub == 0 ? (step_code == 1 ? 1 : (step_code == 2 ? 2 : -1)) : -1;

fn forward_result_gate(sub: int, has_sig: int, result_defined: int, defer_returns: int) -> int =
  sub == 0 ? ((has_sig == 1 && result_defined == 0) ? (defer_returns == 1 ? 1 : -1) : 0) : -1;

fn trailing_decision(sub: int, has_form: int, has_inline_fn: int, is_named_bare: int) -> int =
  sub == 0 ? (
    has_form == 1 ? 0 :
    has_inline_fn == 1 ? 1 :
    is_named_bare == 1 ? 2 : 3
  ) : -1;

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  a0 == 0 ? source_depth_check(a1, a2, a3) :
  a0 == 1 ? head_char_class(a1, a2) :
  a0 == 2 ? head_token_code(a1, a2) :
  a0 == 3 ? callable_class(a1, a2, a3, a4, a5, a6, a7) :
  a0 == 4 ? call_restriction_gate(a1, a2, a3) :
  a0 == 5 ? inline_param_gate(a1, a2, a3, a4, a5) :
  a0 == 6 ? match_coverage_gate(a1, a2, a3, a4, a5) :
  a0 == 7 ? match_case_entry_gate(a1, a2, a3) :
  a0 == 8 ? construction_step_action(a1, a2) :
  a0 == 9 ? forward_result_gate(a1, a2, a3, a4) :
  a0 == 10 ? trailing_decision(a1, a2, a3, a4) :
  -999;
