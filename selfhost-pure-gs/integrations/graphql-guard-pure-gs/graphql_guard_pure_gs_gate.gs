// Standalone Pure-GS Zero-Libc GraphQL Lexer, Iterative AST Parser & DoS Security Guard
// (depth / complexity / alias-bomb / batch-limit / directive-limit / duplicate arg-var-frag /
//  cyclic fragment spread via Floyd-Warshall / prod introspection __schema & __type block).
// Subsystem: selfhost-pure-gs/integrations/graphql-guard-pure-gs/graphql_guard_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and STRICT single-use linear s:ints parameter passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers (zero multi-use let bindings on s:ints)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn wb(s:ints, p:int, a:int) -> ints = w(s, p, a & 255);
fn wb2(s:ints, p:int, a:int, b:int) -> ints = wb(wb(s, p, a), p + 1, b);
fn wb3(s:ints, p:int, a:int, b:int, c:int) -> ints = wb(wb2(s, p, a, b), p + 2, c);
fn wb4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = wb(wb3(s, p, a, b, c), p + 3, d);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_ok(s:ints, id:int) -> ints =
  rec(s, id, (r(s, 1024) == 0 && r(s, 1051) == 1) ? 1 : 0);

fn rec_err(s:ints, id:int, code:int) -> ints =
  rec(s, id, r(s, 1024) == code ? 1 : 0);

// ---------------------------------------------------------------------------
// Character classification & polynomial hashing
// ---------------------------------------------------------------------------
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13 || c == 44) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_name_start(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;
fn is_name_cont(c:int) -> int = (is_name_start(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn hash_step(h:int, c:int) -> int = ((h * 131) + c) % 1000000007;

// Keyword hashes (h = (h * 131 + c) % 1000000007):
//   query=543265805  mutation=165631782  subscription=577640385
//   fragment=846336337  on=14651  __schema=417971133  __type=291853299

// ---------------------------------------------------------------------------
// Error codes (s[1024]):
//   0  OK
//   1  ERR_EMPTY              (empty / whitespace / comment-only document)
//   2  ERR_SYNTAX             (unexpected token, unclosed string/brace/paren/bracket, bad char)
//   3  ERR_DEPTH_LIMIT        (selection-set depth > max_depth = 5)
//   4  ERR_ALIAS_LIMIT        (alias count > max_aliases = 6)
//   5  ERR_COMPLEXITY_LIMIT   (complexity > max_complexity = 25)
//   6  ERR_BATCH_LIMIT        (operation count > max_ops = 3)
//   7  ERR_INTROSPECTION      (__schema / __type blocked in prod mode)
//   8  ERR_DUP_ARG            (duplicate argument name in field/directive call)
//   9  ERR_DUP_VAR            (duplicate variable name in operation definition)
//   10 ERR_FRAG_CYCLE         (cyclic fragment spread A->A / A->B->A / A->B->C->A)
//   11 ERR_FRAG_UNDEF         (spread of undefined fragment name)
//   12 ERR_DUP_FRAG           (duplicate fragment definition name)
//   13 ERR_DIR_LIMIT          (directive count > max_dirs = 6)
//   14 ERR_TOKEN_LIMIT        (token count > max_tokens = 256)
//
// Token kinds (s[1040]):
//   0 EOF   1 NAME   2 INT/FLOAT  3 STR     4 {   5 }   6 (   7 )
//   8 [     9 ]     10 :         11 !      12 $  13 @  14 =  15 ...
//  16 |    99 BAD
//
// State layout (s[1024..1071]):
//   1024 err_code      1025 q_len          1026 pos           1027 prod_mode
//   1028 max_depth     1029 max_aliases    1030 max_complex   1031 max_ops
//   1032 max_dirs      1033 op_count       1034 frag_count    1035 alias_count
//   1036 dir_count     1037 complexity     1038 max_depth_s   1039 tok_count
//   1040 tok_kind      1041 tok_start      1042 tok_len       1043 tok_hash
//   1044 peeked        1045 cur_depth      1046 cur_frag_id   1047 edge_count
//   1048 var_count     1049 arg_count      1050 op_kind       1051 parsed_ok
//   1052 spread_count  1053 inline_count   1054 sel_count     1055 val_done
//   1056 scan_done     1057 intro_seen     1058 max_tokens    1059 frag_match
//   1060 dup_found     1061 arg_done       1062 var_done      1063 dir_done
//   1064 sel_done      1065 doc_done       1066 val_depth     1067 max_frags
//   1068 str_esc       1069 str_closed     1070 str_err       1071 fw_bits
//
// Tables:
//   s[1600..1615] fragment def name hashes (max 16 for exact bitmask cycle closure)
//   s[1632..1663] fragment edge from_idx (max 32 edges)
//   s[1664..1695] fragment edge to_hash  (max 32 edges)
//   s[1700..1715] fragment reachability bitmask reach[0..15]
//   s[1800..1831] current operation variable hashes (max 32)
//   s[1900..1931] current field/directive argument hashes (max 32)
// ---------------------------------------------------------------------------

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn init_state(s:ints, qlen:int, prod_mode:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(zero_range(s, 1024, 48), 1025, qlen), 1027, prod_mode), 1028, 5), 1029, 6), 1030, 25), 1031, 3), 1032, 6), 1046, 999), 1058, 256), 1067, 16);

fn clear_tables(s:ints) -> ints =
  zero_range(zero_range(zero_range(zero_range(s, 1600, 16), 1632, 64), 1700, 16), 1800, 132);

// ---------------------------------------------------------------------------
// Lexer (whitespace, comma, # comments, names, numbers, strings, punctuators)
// ---------------------------------------------------------------------------
fn skip_comment_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  (r(s, 1056) == 1 || p >= n) ? w(s, 1056, 1) :
  r(s, p) == 10 ? w(w(s, 1026, p + 1), 1056, 1) :
  w(s, 1026, p + 1);

fn skip_ws_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  (r(s, 1056) == 1 || p >= n) ? w(s, 1056, 1) :
  is_ws(r(s, p)) == 1 ? w(s, 1026, p + 1) :
  r(s, p) == 35 ? skip_ws_comment(w(s, 1056, 0)) :
  w(s, 1056, 1);

fn skip_ws_comment(s:ints) -> ints =
  w(iterate(skip_comment_step, 256, w(s, 1026, r(s, 1026) + 1), 0), 1056, 0);

fn skip_ws(s:ints) -> ints =
  w(iterate(skip_ws_step, 256, w(s, 1056, 0), 0), 1056, 0);

fn lex_name_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  (r(s, 1056) == 1 || p >= n) ? w(s, 1056, 1) :
  is_name_cont(r(s, p)) == 1 ?
    w(w(w(s, 1026, p + 1), 1042, r(s, 1042) + 1), 1043, hash_step(r(s, 1043), r(s, p))) :
  w(s, 1056, 1);

fn lex_name(s:ints, start:int) -> ints =
  w(w(iterate(lex_name_step, 64, w(w(w(w(s, 1041, start), 1042, 0), 1043, 0), 1056, 0), 0), 1040, 1), 1056, 0);

fn lex_num_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  let c = p < n ? r(s, p) : 0 in
  (r(s, 1056) == 1 || p >= n) ? w(s, 1056, 1) :
  (is_digit(c) == 1 || c == 46 || c == 101 || c == 69 || c == 45 || c == 43) ?
    w(w(s, 1026, p + 1), 1042, r(s, 1042) + 1) :
  w(s, 1056, 1);

fn lex_num(s:ints, start:int) -> ints =
  w(w(iterate(lex_num_step, 32, w(w(w(s, 1041, start), 1042, 0), 1056, 0), 0), 1040, 2), 1056, 0);

fn lex_str_step(s:ints, i:int, dummy:int) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  (r(s, 1069) == 1 || r(s, 1070) == 1) ? s :
  p >= n ? w(s, 1070, 1) :
  lex_str_char(s, r(s, p), p);

fn lex_str_char(s:ints, c:int, p:int) -> ints =
  r(s, 1068) == 1 ? w(w(s, 1026, p + 1), 1068, 0) :
  c == 92 ? w(w(s, 1026, p + 1), 1068, 1) :
  c == 34 ? w(w(s, 1026, p + 1), 1069, 1) :
  (c == 10 || c == 13) ? w(s, 1070, 1) :
  w(s, 1026, p + 1);

fn lex_str_done(s:ints) -> ints =
  (r(s, 1069) == 1 && r(s, 1070) == 0) ? w(s, 1040, 3) : set_err(s, 2);

fn lex_str(s:ints, start:int) -> ints =
  lex_str_done(iterate(lex_str_step, 128, w(w(w(w(w(s, 1041, start), 1026, start + 1), 1068, 0), 1069, 0), 1070, 0), 0));

fn lex_spread(s:ints, p:int) -> ints =
  let n = r(s, 1025) in
  (p + 2 < n && r(s, p + 1) == 46 && r(s, p + 2) == 46) ?
    w(w(s, 1026, p + 3), 1040, 15) :
  set_err(s, 2);

fn lex_punct(s:ints, c:int, p:int) -> ints =
  c == 123 ? w(w(s, 1026, p + 1), 1040, 4) :
  c == 125 ? w(w(s, 1026, p + 1), 1040, 5) :
  c == 40  ? w(w(s, 1026, p + 1), 1040, 6) :
  c == 41  ? w(w(s, 1026, p + 1), 1040, 7) :
  c == 91  ? w(w(s, 1026, p + 1), 1040, 8) :
  c == 93  ? w(w(s, 1026, p + 1), 1040, 9) :
  c == 58  ? w(w(s, 1026, p + 1), 1040, 10) :
  c == 33  ? w(w(s, 1026, p + 1), 1040, 11) :
  c == 36  ? w(w(s, 1026, p + 1), 1040, 12) :
  c == 64  ? w(w(s, 1026, p + 1), 1040, 13) :
  c == 61  ? w(w(s, 1026, p + 1), 1040, 14) :
  c == 124 ? w(w(s, 1026, p + 1), 1040, 16) :
  c == 46  ? lex_spread(s, p) :
  set_err(s, 2);

fn lex_after_ws(s:ints) -> ints =
  let p = r(s, 1026) in
  let n = r(s, 1025) in
  p >= n ? w(s, 1040, 0) :
  lex_dispatch(s, r(s, p), p);

fn lex_dispatch(s:ints, c:int, p:int) -> ints =
  is_name_start(c) == 1 ? lex_name(s, p) :
  (is_digit(c) == 1 || c == 45) ? lex_num(s, p) :
  c == 34 ? lex_str(s, p) :
  lex_punct(s, c, p);

fn next_tok_raw(s:ints) -> ints =
  let cnt = r(s, 1039) + 1 in
  cnt > r(s, 1058) ? set_err(s, 14) :
  lex_after_ws(skip_ws(w(w(s, 1039, cnt), 1043, 0)));

fn peek_tok(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1044) == 1 ? s :
  w(next_tok_raw(s), 1044, 1);

fn eat_tok(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  w(s, 1044, 0);

// ---------------------------------------------------------------------------
// Duplicate-name checks (variables, arguments, fragments)
// ---------------------------------------------------------------------------
fn check_dup_step(s:ints, i:int, base:int) -> ints =
  (r(s, base + i) == r(s, 1043)) ? w(s, 1060, 1) : s;

fn add_unique_var_done(s:ints, cnt:int, h:int) -> ints =
  r(s, 1060) == 1 ? set_err(s, 9) :
  cnt >= 32 ? set_err(s, 2) :
  w(w(s, 1800 + cnt, h), 1048, cnt + 1);

fn add_unique_var(s:ints, h:int) -> ints =
  let cnt = r(s, 1048) in
  add_unique_var_done(iterate(check_dup_step, cnt, w(w(s, 1060, 0), 1043, h), 1800), cnt, h);

fn add_unique_arg_done(s:ints, cnt:int, h:int) -> ints =
  r(s, 1060) == 1 ? set_err(s, 8) :
  cnt >= 32 ? set_err(s, 2) :
  w(w(s, 1900 + cnt, h), 1049, cnt + 1);

fn add_unique_arg(s:ints, h:int) -> ints =
  let cnt = r(s, 1049) in
  add_unique_arg_done(iterate(check_dup_step, cnt, w(w(s, 1060, 0), 1043, h), 1900), cnt, h);

fn add_unique_frag_done(s:ints, cnt:int, h:int) -> ints =
  r(s, 1060) == 1 ? set_err(s, 12) :
  cnt >= r(s, 1067) ? set_err(s, 2) :
  w(w(w(s, 1600 + cnt, h), 1034, cnt + 1), 1046, cnt);

fn add_unique_frag(s:ints, h:int) -> ints =
  let cnt = r(s, 1034) in
  add_unique_frag_done(iterate(check_dup_step, cnt, w(w(s, 1060, 0), 1043, h), 1600), cnt, h);

fn record_frag_edge(s:ints, to_hash:int) -> ints =
  let from_id = r(s, 1046) in
  let ec = r(s, 1047) in
  ec >= 32 ? set_err(s, 2) :
  w(w(w(s, 1632 + ec, from_id), 1664 + ec, to_hash), 1047, ec + 1);

// ---------------------------------------------------------------------------
// Value parser (scalars, variables, nested lists & input objects via stack)
// Uses simple balanced-delimiter counter so it handles arbitrarily nested
// input objects/lists cleanly with zero recursion.
// ---------------------------------------------------------------------------
fn parse_value_after_first(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let k = r(s, 1040) in
  k == 12 ? parse_value_var(eat_tok(s)) :
  (k == 1 || k == 2 || k == 3) ? eat_tok(s) :
  (k == 6 || k == 8 || k == 4) ? parse_compound_val(eat_tok(s), k) :
  set_err(s, 2);

fn parse_value_var_d(s:ints) -> ints =
  r(s, 1040) == 1 ? eat_tok(s) : set_err(s, 2);
fn parse_value_var(s:ints) -> ints =
  parse_value_var_d(peek_tok(s));

fn cval_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1066) <= 0) ? s :
  cval_step_tok(peek_tok(s));

fn cval_step_tok(s:ints) -> ints =
  let k = r(s, 1040) in
  k == 0 ? set_err(s, 2) :
  (k == 4 || k == 8) ? w(eat_tok(s), 1066, r(s, 1066) + 1) :
  (k == 5 || k == 9) ? w(eat_tok(s), 1066, r(s, 1066) - 1) :
  (k == 1 || k == 2 || k == 3 || k == 10 || k == 12) ? eat_tok(s) :
  set_err(s, 2);

fn parse_compound_val_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1066) != 0 ? set_err(s, 2) : s;

fn parse_compound_val(s:ints, open_k:int) -> ints =
  open_k == 6 ? set_err(s, 2) :
  parse_compound_val_done(iterate(cval_step, 128, w(s, 1066, 1), 0));

fn parse_value(s:ints) -> ints =
  parse_value_after_first(peek_tok(s));

// ---------------------------------------------------------------------------
// Arguments parser: ( arg1: val1, arg2: val2, ... ) with dup check
// ---------------------------------------------------------------------------
fn parse_arg_colon(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 10 ? set_err(s, 2) :
  parse_value(eat_tok(s));

fn parse_one_arg(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 1 ? set_err(s, 2) :
  parse_arg_colon(peek_tok(eat_tok(add_unique_arg(s, r(s, 1043)))));

fn args_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1061) == 1) ? s :
  args_step_tok(peek_tok(s));

fn args_step_tok(s:ints) -> ints =
  r(s, 1040) == 7 ? w(eat_tok(s), 1061, 1) :
  parse_one_arg(s);

fn parse_args_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1061) == 0 ? set_err(s, 2) :
  w(s, 1061, 0);

fn parse_args(s:ints) -> ints =
  parse_args_done(iterate(args_step, 64, w(w(s, 1049, 0), 1061, 0), 0));

fn maybe_parse_args_tok(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) == 6 ? parse_args(eat_tok(s)) : s;

fn maybe_parse_args(s:ints) -> ints =
  maybe_parse_args_tok(peek_tok(s));

// ---------------------------------------------------------------------------
// Directives parser: @name(args) ... with max_dirs guard
// ---------------------------------------------------------------------------
fn parse_dir_name_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 1 ? set_err(s, 2) :
  maybe_parse_args(eat_tok(s));

fn dir_step_tok(s:ints) -> ints =
  r(s, 1040) != 13 ? w(s, 1063, 1) :
  let dc = r(s, 1036) + 1 in
  dc > r(s, 1032) ? set_err(s, 13) :
  parse_dir_name_d(peek_tok(eat_tok(w(s, 1036, dc))));

fn dir_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1063) == 1) ? s :
  dir_step_tok(peek_tok(s));

fn parse_directives(s:ints) -> ints =
  w(iterate(dir_step, 16, w(s, 1063, 0), 0), 1063, 0);

// ---------------------------------------------------------------------------
// Variable definitions parser: ($a: ID!, $b: [String!] = "x")
// ---------------------------------------------------------------------------
fn parse_var_type_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1055) == 1) ? s :
  parse_var_type_tok(peek_tok(s));

fn parse_var_type_tok(s:ints) -> ints =
  let k = r(s, 1040) in
  (k == 1 || k == 8 || k == 9 || k == 11) ? eat_tok(s) :
  w(s, 1055, 1);

fn parse_var_default_tok(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) == 14 ? parse_value(eat_tok(s)) : s;

fn parse_var_after_colon(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 10 ? set_err(s, 2) :
  parse_var_default_tok(peek_tok(parse_directives(w(iterate(parse_var_type_step, 16, w(eat_tok(s), 1055, 0), 0), 1055, 0))));

fn parse_var_name_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 1 ? set_err(s, 2) :
  parse_var_after_colon(peek_tok(eat_tok(add_unique_var(s, r(s, 1043)))));

fn vars_step_tok(s:ints) -> ints =
  r(s, 1040) == 7 ? w(eat_tok(s), 1062, 1) :
  r(s, 1040) != 12 ? set_err(s, 2) :
  parse_var_name_d(peek_tok(eat_tok(s)));

fn vars_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1062) == 1) ? s :
  vars_step_tok(peek_tok(s));

fn parse_vars_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1062) == 0 ? set_err(s, 2) :
  w(s, 1062, 0);

fn parse_var_defs(s:ints) -> ints =
  parse_vars_done(iterate(vars_step, 32, w(w(s, 1048, 0), 1062, 0), 0));

fn maybe_parse_var_defs_tok(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) == 6 ? parse_var_defs(eat_tok(s)) : s;

fn maybe_parse_var_defs(s:ints) -> ints =
  maybe_parse_var_defs_tok(peek_tok(s));

// ---------------------------------------------------------------------------
// Iterative Selection-Set parser (depth / alias / complexity / introspection / fragments)
// Uses s[2000..2031] to track non-empty selection count at each depth frame.
// ---------------------------------------------------------------------------
fn check_introspection(s:ints, h:int) -> ints =
  (r(s, 1027) == 1 && (h == 417971133 || h == 291853299)) ? set_err(s, 7) : s;

fn enter_sel_brace(s:ints) -> ints =
  let d = r(s, 1045) + 1 in
  d > r(s, 1028) ? set_err(s, 3) :
  let pm = r(s, 1038) in
  w(w(w(s, 1045, d), 1038, d > pm ? d : pm), 2000 + d, 0);

fn bump_frame_sel(s:ints) -> ints =
  let d = r(s, 1045) in
  w(s, 2000 + d, r(s, 2000 + d) + 1);

fn bump_complexity(s:ints) -> ints =
  let c = r(s, 1037) + 1 in
  c > r(s, 1030) ? set_err(s, 5) :
  w(w(s, 1037, c), 1054, r(s, 1054) + 1);

fn bump_alias(s:ints) -> ints =
  let a = r(s, 1035) + 1 in
  a > r(s, 1029) ? set_err(s, 4) :
  w(s, 1035, a);

fn parse_field_tail(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  parse_directives(maybe_parse_args(s));

fn parse_field_after_alias(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 1 ? set_err(s, 2) :
  parse_field_tail(eat_tok(bump_complexity(check_introspection(s, r(s, 1043)))));

fn parse_field_after_name(s:ints, first_hash:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) == 10 ? parse_field_after_alias(peek_tok(eat_tok(bump_alias(s)))) :
  parse_field_tail(bump_complexity(check_introspection(s, first_hash)));

fn parse_field(s:ints) -> ints =
  let fh = r(s, 1043) in
  parse_field_after_name(peek_tok(eat_tok(bump_frame_sel(s))), fh);

fn parse_spread_on_type_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 1 ? set_err(s, 2) :
  parse_directives(eat_tok(s));

fn parse_spread_after_dots(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let k = r(s, 1040) in
  let h = r(s, 1043) in
  (k == 1 && h == 14651) ? parse_spread_on_type_d(peek_tok(eat_tok(w(s, 1053, r(s, 1053) + 1)))) :
  (k == 13 || k == 4) ? parse_directives(w(s, 1053, r(s, 1053) + 1)) :
  k == 1 ? parse_directives(eat_tok(record_frag_edge(w(s, 1052, r(s, 1052) + 1), h))) :
  set_err(s, 2);

fn parse_spread(s:ints) -> ints =
  parse_spread_after_dots(peek_tok(eat_tok(bump_frame_sel(s))));

fn sel_step_tok(s:ints) -> ints =
  let k = r(s, 1040) in
  k == 0 ? set_err(s, 2) :
  k == 4 ? enter_sel_brace(eat_tok(s)) :
  k == 5 ? sel_close_brace(s) :
  k == 1 ? parse_field(s) :
  k == 15 ? parse_spread(s) :
  set_err(s, 2);

fn sel_close_brace(s:ints) -> ints =
  let d = r(s, 1045) in
  r(s, 2000 + d) == 0 ? set_err(s, 2) :
  w(eat_tok(s), 1045, d - 1);

fn sel_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1045) <= 0) ? s :
  sel_step_tok(peek_tok(s));

fn parse_selection_set_done(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1045) != 0 ? set_err(s, 2) : s;

fn parse_selection_set_tok(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 4 ? set_err(s, 2) :
  parse_selection_set_done(iterate(sel_step, 256, enter_sel_brace(eat_tok(w(s, 1045, 0))), 0));

fn parse_selection_set(s:ints) -> ints =
  parse_selection_set_tok(peek_tok(s));

// ---------------------------------------------------------------------------
// Top-level Definitions: query / mutation / subscription / fragment / { ... }
// ---------------------------------------------------------------------------
fn bump_op(s:ints, kind:int) -> ints =
  let oc = r(s, 1033) + 1 in
  oc > r(s, 1031) ? set_err(s, 6) :
  w(w(w(s, 1033, oc), 1050, kind), 1046, 999);

fn parse_op_body(s:ints) -> ints =
  parse_selection_set(parse_directives(maybe_parse_var_defs(s)));

fn maybe_op_name_tok(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) == 1 ? parse_op_body(eat_tok(s)) :
  parse_op_body(s);

fn parse_named_op(s:ints, kind:int) -> ints =
  maybe_op_name_tok(peek_tok(eat_tok(bump_op(s, kind))));

fn parse_frag_type_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 1 ? set_err(s, 2) :
  parse_selection_set(parse_directives(eat_tok(s)));

fn parse_frag_on_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1040) == 1 && r(s, 1043) == 14651) ? parse_frag_type_d(peek_tok(eat_tok(s))) :
  set_err(s, 2);

fn parse_frag_name_d(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1040) != 1 ? set_err(s, 2) :
  parse_frag_on_d(peek_tok(eat_tok(add_unique_frag(s, r(s, 1043)))));

fn parse_frag_def(s:ints) -> ints =
  parse_frag_name_d(peek_tok(eat_tok(s)));

fn doc_step_tok(s:ints) -> ints =
  let k = r(s, 1040) in
  let h = r(s, 1043) in
  k == 0 ? w(s, 1065, 1) :
  k == 4 ? parse_selection_set(bump_op(s, 0)) :
  (k == 1 && h == 543265805) ? parse_named_op(s, 1) :
  (k == 1 && h == 165631782) ? parse_named_op(s, 2) :
  (k == 1 && h == 577640385) ? parse_named_op(s, 3) :
  (k == 1 && h == 846336337) ? parse_frag_def(s) :
  set_err(s, 2);

fn doc_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1065) == 1) ? s :
  doc_step_tok(peek_tok(s));

// ---------------------------------------------------------------------------
// Fragment resolution & Floyd-Warshall bitmask cycle detection (zero recursion)
// ---------------------------------------------------------------------------
fn pow2_bit(k:int) -> int =
  k == 0 ? 1 :
  k == 1 ? 2 :
  k == 2 ? 4 :
  k == 3 ? 8 :
  k == 4 ? 16 :
  k == 5 ? 32 :
  k == 6 ? 64 :
  k == 7 ? 128 :
  k == 8 ? 256 :
  k == 9 ? 512 :
  k == 10 ? 1024 :
  k == 11 ? 2048 :
  k == 12 ? 4096 :
  k == 13 ? 8192 :
  k == 14 ? 16384 :
  k == 15 ? 32768 : 0;

fn find_frag_step(s:ints, i:int, target_h:int) -> ints =
  r(s, 1600 + i) == target_h ? w(s, 1059, i) : s;

fn resolve_edge_done(s:ints, from_id:int) -> ints =
  let to_id = r(s, 1059) in
  to_id == 999 ? set_err(s, 11) :
  from_id >= 16 ? s :
  w(s, 1700 + from_id, r(s, 1700 + from_id) | pow2_bit(to_id));

fn resolve_edge_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  let fc = r(s, 1034) in
  let from_id = r(s, 1632 + i) in
  let to_h = r(s, 1664 + i) in
  resolve_edge_done(iterate(find_frag_step, fc, w(s, 1059, 999), to_h), from_id);

fn fw_inner_step(s:ints, i:int, k:int) -> ints =
  let ri = r(s, 1700 + i) in
  let rk = r(s, 1700 + k) in
  (ri & pow2_bit(k)) != 0 ? w(s, 1700 + i, ri | rk) : s;

fn fw_outer_step(s:ints, k:int, dummy:int) -> ints =
  iterate(fw_inner_step, r(s, 1034), s, k);

fn check_cycle_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 1700 + i) & pow2_bit(i)) != 0 ? set_err(s, 10) : s;

fn check_fragments(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  let ec = r(s, 1047) in
  let fc = r(s, 1034) in
  iterate(check_cycle_step, fc, iterate(fw_outer_step, fc, iterate(resolve_edge_step, ec, s, 0), 0), 0);

fn finalize_doc(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  (r(s, 1033) == 0 && r(s, 1034) == 0) ? set_err(s, 1) :
  w(s, 1051, 1);

fn run_gql(s:ints, qlen:int, prod_mode:int) -> ints =
  finalize_doc(check_fragments(iterate(doc_step, 32, clear_tables(init_state(s, qlen, prod_mode)), 0)));

// ---------------------------------------------------------------------------
// Checks 1..20 (positive / AST / features) & 21..44 (fail-closed DoS/security)
// Populated below via exact ASCII byte sequences.
// ---------------------------------------------------------------------------
fn chk_01_d(s:ints) -> ints = rec(s, 1, (r(s, 1024) == 0 && r(s, 1033) == 1 && r(s, 1038) == 2 && r(s, 1037) == 3) ? 1 : 0);
fn chk_01(s:ints) -> ints = chk_01_d(run_gql(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 117, 115), 4, 101, 114, 32, 123), 8, 32, 105, 100, 32), 12, 110, 97, 109, 101), 16, 32, 125, 32, 125), 20, 1));
fn chk_02_d(s:ints) -> ints = rec(s, 2, (r(s, 1024) == 0 && r(s, 1050) == 1 && r(s, 1038) == 2) ? 1 : 0);
fn chk_02(s:ints) -> ints = chk_02_d(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 113, 117, 101, 114), 4, 121, 32, 71, 101), 8, 116, 85, 115, 101), 12, 114, 32, 123, 32), 16, 117, 115, 101, 114), 20, 32, 123, 32, 105), 24, 100, 32, 125, 32), 28, 125), 29, 1));
fn chk_03_d(s:ints) -> ints = rec(s, 3, (r(s, 1024) == 0 && r(s, 1050) == 2) ? 1 : 0);
fn chk_03(s:ints) -> ints = chk_03_d(run_gql(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 109, 117, 116, 97), 4, 116, 105, 111, 110), 8, 32, 67, 114, 101), 12, 97, 116, 101, 85), 16, 115, 101, 114, 32), 20, 123, 32, 99, 114), 24, 101, 97, 116, 101), 28, 85, 115, 101, 114), 32, 40, 110, 97, 109), 36, 101, 58, 32, 34), 40, 97, 34, 41, 32), 44, 123, 32, 105, 100), 48, 32, 125, 32, 125), 52, 1));
fn chk_04_d(s:ints) -> ints = rec(s, 4, (r(s, 1024) == 0 && r(s, 1050) == 3) ? 1 : 0);
fn chk_04(s:ints) -> ints = chk_04_d(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 115, 117, 98, 115), 4, 99, 114, 105, 112), 8, 116, 105, 111, 110), 12, 32, 79, 110, 77), 16, 115, 103, 32, 123), 20, 32, 109, 101, 115), 24, 115, 97, 103, 101), 28, 65, 100, 100, 101), 32, 100, 32, 123, 32), 36, 105, 100, 32, 116), 40, 101, 120, 116, 32), 44, 125, 32, 125), 47, 1));
fn chk_05_d(s:ints) -> ints = rec(s, 5, (r(s, 1024) == 0 && r(s, 1048) == 2) ? 1 : 0);
fn chk_05(s:ints) -> ints = chk_05_d(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 113, 117, 101, 114), 4, 121, 32, 81, 40), 8, 36, 105, 100, 58), 12, 32, 73, 68, 33), 16, 44, 32, 36, 108), 20, 105, 109, 58, 32), 24, 73, 110, 116, 32), 28, 61, 32, 49, 48), 32, 41, 32, 123, 32), 36, 117, 115, 101, 114), 40, 40, 105, 100, 58), 44, 32, 36, 105, 100), 48, 44, 32, 108, 105), 52, 109, 105, 116, 58), 56, 32, 36, 108, 105), 60, 109, 41, 32, 123), 64, 32, 105, 100, 32), 68, 125, 32, 125), 71, 1));
fn chk_06_d(s:ints) -> ints = rec(s, 6, (r(s, 1024) == 0 && r(s, 1035) == 2) ? 1 : 0);
fn chk_06(s:ints) -> ints = chk_06_d(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 58), 4, 32, 117, 115, 101), 8, 114, 32, 123, 32), 12, 105, 100, 32, 125), 16, 32, 98, 58, 32), 20, 117, 115, 101, 114), 24, 32, 123, 32, 110), 28, 97, 109, 101, 32), 32, 125, 32, 125), 35, 1));
fn chk_07_d(s:ints) -> ints = rec(s, 7, (r(s, 1024) == 0 && r(s, 1034) == 1 && r(s, 1052) == 1) ? 1 : 0);
fn chk_07(s:ints) -> ints = chk_07_d(run_gql(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 117, 115), 4, 101, 114, 32, 123), 8, 32, 46, 46, 46), 12, 85, 32, 125, 32), 16, 125, 32, 102, 114), 20, 97, 103, 109, 101), 24, 110, 116, 32, 85), 28, 32, 111, 110, 32), 32, 85, 115, 101, 114), 36, 32, 123, 32, 105), 40, 100, 32, 110, 97), 44, 109, 101, 32, 125), 48, 1));
fn chk_08_d(s:ints) -> ints = rec(s, 8, (r(s, 1024) == 0 && r(s, 1053) == 2) ? 1 : 0);
fn chk_08(s:ints) -> ints = chk_08_d(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 110, 111), 4, 100, 101, 32, 123), 8, 32, 46, 46, 46), 12, 32, 111, 110, 32), 16, 85, 115, 101, 114), 20, 32, 123, 32, 105), 24, 100, 32, 125, 32), 28, 46, 46, 46, 32), 32, 111, 110, 32, 80), 36, 111, 115, 116, 32), 40, 123, 32, 116, 105), 44, 116, 108, 101, 32), 48, 125, 32, 125, 32), 52, 125), 53, 1));
fn chk_09_d(s:ints) -> ints = rec(s, 9, (r(s, 1024) == 0 && r(s, 1036) == 2) ? 1 : 0);
fn chk_09(s:ints) -> ints = chk_09_d(run_gql(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 113, 117, 101, 114), 4, 121, 32, 81, 40), 8, 36, 118, 58, 32), 12, 66, 111, 111, 108), 16, 101, 97, 110, 41), 20, 32, 123, 32, 97), 24, 32, 64, 105, 110), 28, 99, 108, 117, 100), 32, 101, 40, 105, 102), 36, 58, 32, 36, 118), 40, 41, 32, 64, 115), 44, 107, 105, 112, 40), 48, 105, 102, 58, 32), 52, 102, 97, 108, 115), 56, 101, 41, 32, 125), 60, 1));
fn chk_10_d(s:ints) -> ints = rec(s, 10, (r(s, 1024) == 0 && r(s, 1037) == 2) ? 1 : 0);
fn chk_10(s:ints) -> ints = chk_10_d(run_gql(wb2(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 44), 4, 32, 35, 32, 105), 8, 103, 110, 111, 114), 12, 101, 10, 32, 98), 16, 32, 125), 18, 1));
fn chk_11_d(s:ints) -> ints = rec(s, 11, (r(s, 1024) == 0 && r(s, 1051) == 1) ? 1 : 0);
fn chk_11(s:ints) -> ints = chk_11_d(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 115, 101), 4, 97, 114, 99, 104), 8, 40, 102, 105, 108), 12, 116, 101, 114, 58), 16, 32, 123, 32, 116), 20, 97, 103, 115, 58), 24, 32, 91, 34, 97), 28, 34, 44, 32, 34), 32, 98, 34, 93, 44), 36, 32, 110, 58, 32), 40, 49, 32, 125, 41), 44, 32, 123, 32, 105), 48, 100, 32, 125, 32), 52, 125), 53, 1));
fn chk_12_d(s:ints) -> ints = rec(s, 12, (r(s, 1024) == 0 && r(s, 1051) == 1) ? 1 : 0);
fn chk_12(s:ints) -> ints = chk_12_d(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 113, 117, 101, 114), 4, 121, 32, 81, 40), 8, 36, 105, 100, 115), 12, 58, 32, 91, 73), 16, 68, 33, 93, 33), 20, 41, 32, 123, 32), 24, 110, 111, 100, 101), 28, 115, 40, 105, 100), 32, 115, 58, 32, 36), 36, 105, 100, 115, 41), 40, 32, 123, 32, 105), 44, 100, 32, 125, 32), 48, 125), 49, 1));
fn chk_13_d(s:ints) -> ints = rec(s, 13, (r(s, 1024) == 0 && r(s, 1051) == 1) ? 1 : 0);
fn chk_13(s:ints) -> ints = chk_13_d(run_gql(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 113, 40), 4, 97, 58, 32, 116), 8, 114, 117, 101, 44), 12, 32, 98, 58, 32), 16, 102, 97, 108, 115), 20, 101, 44, 32, 99), 24, 58, 32, 110, 117), 28, 108, 108, 44, 32), 32, 100, 58, 32, 65), 36, 83, 67, 41, 32), 40, 123, 32, 105, 100), 44, 32, 125, 32, 125), 48, 1));
fn chk_14_d(s:ints) -> ints = rec(s, 14, (r(s, 1024) == 0 && r(s, 1033) == 2) ? 1 : 0);
fn chk_14(s:ints) -> ints = chk_14_d(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 113, 117, 101, 114), 4, 121, 32, 65, 32), 8, 123, 32, 120, 32), 12, 125, 32, 113, 117), 16, 101, 114, 121, 32), 20, 66, 32, 123, 32), 24, 121, 32, 125), 27, 1));
fn chk_15_d(s:ints) -> ints = rec(s, 15, (r(s, 1024) == 0 && r(s, 1034) == 3) ? 1 : 0);
fn chk_15(s:ints) -> ints = chk_15_d(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 46, 46), 4, 46, 65, 32, 125), 8, 32, 102, 114, 97), 12, 103, 109, 101, 110), 16, 116, 32, 65, 32), 20, 111, 110, 32, 84), 24, 32, 123, 32, 46), 28, 46, 46, 66, 32), 32, 125, 32, 102, 114), 36, 97, 103, 109, 101), 40, 110, 116, 32, 66), 44, 32, 111, 110, 32), 48, 84, 32, 123, 32), 52, 46, 46, 46, 67), 56, 32, 125, 32, 102), 60, 114, 97, 103, 109), 64, 101, 110, 116, 32), 68, 67, 32, 111, 110), 72, 32, 84, 32, 123), 76, 32, 105, 100, 32), 80, 125), 81, 1));
fn chk_16_d(s:ints) -> ints = rec(s, 16, (r(s, 1024) == 0 && r(s, 1051) == 1) ? 1 : 0);
fn chk_16(s:ints) -> ints = chk_16_d(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 95, 95), 4, 115, 99, 104, 101), 8, 109, 97, 32, 123), 12, 32, 116, 121, 112), 16, 101, 115, 32, 123), 20, 32, 110, 97, 109), 24, 101, 32, 125, 32), 28, 125, 32, 125), 31, 0));
fn chk_17_d(s:ints) -> ints = rec(s, 17, (r(s, 1024) == 0 && r(s, 1051) == 1) ? 1 : 0);
fn chk_17(s:ints) -> ints = chk_17_d(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 95, 95), 4, 116, 121, 112, 101), 8, 40, 110, 97, 109), 12, 101, 58, 32, 34), 16, 85, 115, 101, 114), 20, 34, 41, 32, 123), 24, 32, 110, 97, 109), 28, 101, 32, 125, 32), 32, 125), 33, 0));
fn chk_18_d(s:ints) -> ints = rec(s, 18, (r(s, 1024) == 0 && r(s, 1038) == 5) ? 1 : 0);
fn chk_18(s:ints) -> ints = chk_18_d(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 32), 4, 123, 32, 98, 32), 8, 123, 32, 99, 32), 12, 123, 32, 100, 32), 16, 123, 32, 101, 32), 20, 125, 32, 125, 32), 24, 125, 32, 125, 32), 28, 125), 29, 1));
fn chk_19_d(s:ints) -> ints = rec(s, 19, (r(s, 1024) == 0 && r(s, 1035) == 6) ? 1 : 0);
fn chk_19(s:ints) -> ints = chk_19_d(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 49), 4, 58, 32, 120, 32), 8, 97, 50, 58, 32), 12, 120, 32, 97, 51), 16, 58, 32, 120, 32), 20, 97, 52, 58, 32), 24, 120, 32, 97, 53), 28, 58, 32, 120, 32), 32, 97, 54, 58, 32), 36, 120, 32, 125), 39, 1));
fn chk_20_d(s:ints) -> ints = rec(s, 20, (r(s, 1024) == 0 && r(s, 1051) == 1) ? 1 : 0);
fn chk_20(s:ints) -> ints = chk_20_d(run_gql(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 113, 40), 4, 120, 58, 32, 45), 8, 53, 44, 32, 121), 12, 58, 32, 51, 46), 16, 49, 52, 41, 32), 20, 123, 32, 105, 100), 24, 32, 125, 32, 125), 28, 1));
fn chk_21(s:ints) -> ints = rec_err(run_gql(s, 0, 1), 21, 1);
fn chk_22(s:ints) -> ints = rec_err(run_gql(wb(wb4(wb4(wb4(wb4(s, 0, 32, 32, 35, 32), 4, 111, 110, 108, 121), 8, 32, 99, 111, 109), 12, 109, 101, 110, 116), 16, 10), 17, 1), 22, 1);
fn chk_23(s:ints) -> ints = rec_err(run_gql(wb(wb4(wb4(wb4(s, 0, 123, 32, 117, 115), 4, 101, 114, 32, 123), 8, 32, 105, 100, 32), 12, 125), 13, 1), 23, 2);
fn chk_24(s:ints) -> ints = rec_err(run_gql(wb2(s, 0, 123, 125), 2, 1), 24, 2);
fn chk_25(s:ints) -> ints = rec_err(run_gql(wb3(wb4(s, 0, 123, 32, 97, 32), 4, 125, 32, 125), 7, 1), 25, 2);
fn chk_26(s:ints) -> ints = rec_err(run_gql(wb2(wb4(wb4(wb4(s, 0, 123, 32, 97, 40), 4, 120, 58, 32, 34), 8, 97, 98, 99, 41), 12, 32, 125), 14, 1), 26, 2);
fn chk_27(s:ints) -> ints = rec_err(run_gql(wb3(wb4(s, 0, 123, 32, 46, 46), 4, 97, 32, 125), 7, 1), 27, 2);
fn chk_28(s:ints) -> ints = rec_err(run_gql(wb4(wb4(s, 0, 123, 32, 97, 59), 4, 32, 98, 32, 125), 8, 1), 28, 2);
fn chk_29(s:ints) -> ints = rec_err(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 32), 4, 123, 32, 98, 32), 8, 123, 32, 99, 32), 12, 123, 32, 100, 32), 16, 123, 32, 101, 32), 20, 123, 32, 102, 32), 24, 125, 32, 125, 32), 28, 125, 32, 125, 32), 32, 125, 32, 125), 35, 1), 29, 3);
fn chk_30(s:ints) -> ints = rec_err(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 32), 4, 123, 32, 98, 32), 8, 123, 32, 99, 32), 12, 123, 32, 100, 32), 16, 123, 32, 101, 32), 20, 123, 32, 102, 32), 24, 123, 32, 103, 32), 28, 123, 32, 104, 32), 32, 125, 32, 125, 32), 36, 125, 32, 125, 32), 40, 125, 32, 125, 32), 44, 125, 32, 125), 47, 1), 30, 3);
fn chk_31(s:ints) -> ints = rec_err(run_gql(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 49), 4, 58, 120, 32, 97), 8, 50, 58, 120, 32), 12, 97, 51, 58, 120), 16, 32, 97, 52, 58), 20, 120, 32, 97, 53), 24, 58, 120, 32, 97), 28, 54, 58, 120, 32), 32, 97, 55, 58, 120), 36, 32, 125), 38, 1), 31, 4);
fn chk_32(s:ints) -> ints = rec_err(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 49), 4, 58, 120, 32, 97), 8, 50, 58, 120, 32), 12, 97, 51, 58, 120), 16, 32, 97, 52, 58), 20, 120, 32, 97, 53), 24, 58, 120, 32, 97), 28, 54, 58, 120, 32), 32, 97, 55, 58, 120), 36, 32, 97, 56, 58), 40, 120, 32, 125), 43, 1), 32, 4);
fn chk_33(s:ints) -> ints = rec_err(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 102, 48), 4, 32, 102, 49, 32), 8, 102, 50, 32, 102), 12, 51, 32, 102, 52), 16, 32, 102, 53, 32), 20, 102, 54, 32, 102), 24, 55, 32, 102, 56), 28, 32, 102, 57, 32), 32, 102, 49, 48, 32), 36, 102, 49, 49, 32), 40, 102, 49, 50, 32), 44, 102, 49, 51, 32), 48, 102, 49, 52, 32), 52, 102, 49, 53, 32), 56, 102, 49, 54, 32), 60, 102, 49, 55, 32), 64, 102, 49, 56, 32), 68, 102, 49, 57, 32), 72, 102, 50, 48, 32), 76, 102, 50, 49, 32), 80, 102, 50, 50, 32), 84, 102, 50, 51, 32), 88, 102, 50, 52, 32), 92, 102, 50, 53, 32), 96, 125), 97, 1), 33, 5);
fn chk_34(s:ints) -> ints = rec_err(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 113, 117, 101, 114), 4, 121, 32, 65, 32), 8, 123, 32, 97, 32), 12, 125, 32, 113, 117), 16, 101, 114, 121, 32), 20, 66, 32, 123, 32), 24, 98, 32, 125, 32), 28, 113, 117, 101, 114), 32, 121, 32, 67, 32), 36, 123, 32, 99, 32), 40, 125, 32, 113, 117), 44, 101, 114, 121, 32), 48, 68, 32, 123, 32), 52, 100, 32, 125), 55, 1), 34, 6);
fn chk_35(s:ints) -> ints = rec_err(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 95, 95), 4, 115, 99, 104, 101), 8, 109, 97, 32, 123), 12, 32, 116, 121, 112), 16, 101, 115, 32, 123), 20, 32, 110, 97, 109), 24, 101, 32, 125, 32), 28, 125, 32, 125), 31, 1), 35, 7);
fn chk_36(s:ints) -> ints = rec_err(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 95, 95), 4, 116, 121, 112, 101), 8, 40, 110, 97, 109), 12, 101, 58, 32, 34), 16, 85, 115, 101, 114), 20, 34, 41, 32, 123), 24, 32, 110, 97, 109), 28, 101, 32, 125, 32), 32, 125), 33, 1), 36, 7);
fn chk_37(s:ints) -> ints = rec_err(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 97, 32), 4, 123, 32, 95, 95), 8, 115, 99, 104, 101), 12, 109, 97, 32, 123), 16, 32, 116, 121, 112), 20, 101, 115, 32, 123), 24, 32, 110, 97, 109), 28, 101, 32, 125, 32), 32, 125, 32, 125, 32), 36, 125), 37, 1), 37, 7);
fn chk_38(s:ints) -> ints = rec_err(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 123, 32, 117, 115), 4, 101, 114, 40, 105), 8, 100, 58, 32, 49), 12, 44, 32, 105, 100), 16, 58, 32, 50, 41), 20, 32, 123, 32, 105), 24, 100, 32, 125, 32), 28, 125), 29, 1), 38, 8);
fn chk_39(s:ints) -> ints = rec_err(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 113, 117, 101, 114), 4, 121, 32, 81, 40), 8, 36, 105, 100, 58), 12, 32, 73, 68, 44), 16, 32, 36, 105, 100), 20, 58, 32, 83, 116), 24, 114, 105, 110, 103), 28, 41, 32, 123, 32), 32, 97, 32, 125), 35, 1), 39, 9);
fn chk_40(s:ints) -> ints = rec_err(run_gql(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 102, 114, 97, 103), 4, 109, 101, 110, 116), 8, 32, 65, 32, 111), 12, 110, 32, 84, 32), 16, 123, 32, 46, 46), 20, 46, 65, 32, 125), 24, 1), 40, 10);
fn chk_41(s:ints) -> ints = rec_err(run_gql(wb(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 102, 114, 97, 103), 4, 109, 101, 110, 116), 8, 32, 65, 32, 111), 12, 110, 32, 84, 32), 16, 123, 32, 46, 46), 20, 46, 66, 32, 125), 24, 32, 102, 114, 97), 28, 103, 109, 101, 110), 32, 116, 32, 66, 32), 36, 111, 110, 32, 84), 40, 32, 123, 32, 46), 44, 46, 46, 65, 32), 48, 125), 49, 1), 41, 10);
fn chk_42(s:ints) -> ints = rec_err(run_gql(wb2(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 102, 114, 97, 103), 4, 109, 101, 110, 116), 8, 32, 65, 32, 111), 12, 110, 32, 84, 32), 16, 123, 32, 46, 46), 20, 46, 66, 32, 125), 24, 32, 102, 114, 97), 28, 103, 109, 101, 110), 32, 116, 32, 66, 32), 36, 111, 110, 32, 84), 40, 32, 123, 32, 46), 44, 46, 46, 67, 32), 48, 125, 32, 102, 114), 52, 97, 103, 109, 101), 56, 110, 116, 32, 67), 60, 32, 111, 110, 32), 64, 84, 32, 123, 32), 68, 46, 46, 46, 65), 72, 32, 125), 74, 1), 42, 10);
fn chk_43(s:ints) -> ints = rec_err(run_gql(wb2(wb4(wb4(wb4(s, 0, 123, 32, 46, 46), 4, 46, 77, 105, 115), 8, 115, 105, 110, 103), 12, 32, 125), 14, 1), 43, 11);
fn chk_44(s:ints) -> ints = rec_err(run_gql(wb3(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(wb4(s, 0, 102, 114, 97, 103), 4, 109, 101, 110, 116), 8, 32, 65, 32, 111), 12, 110, 32, 84, 32), 16, 123, 32, 120, 32), 20, 125, 32, 102, 114), 24, 97, 103, 109, 101), 28, 110, 116, 32, 65), 32, 32, 111, 110, 32), 36, 84, 32, 123, 32), 40, 121, 32, 125), 43, 1), 44, 12);

fn run_group_a(s:ints) -> ints = chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))))))))));
fn run_group_b(s:ints) -> ints = chk_44(chk_43(chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(s))))))))))))))))))))))));

fn finalize_all(s:ints, a_ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let g_ok = (passed - (a_ok == 1 ? 20 : 0)) == 24 ? 1 : 0 in
  let all_ok = (passed == total && total == 44) ? 1 : 0 in
  // magic 0x47514C47 = "GQLG" = 1196577351
  w(w(w(w(w(s, 7936, all_ok), 7940, a_ok), 7941, g_ok), 7942, 1), 7943, 1196577351);

fn run_after_a(s:ints) -> ints =
  let a_ok = r(s, 7937) == 20 ? 1 : 0 in
  finalize_all(run_group_b(s), a_ok);

fn main(s:ints) -> ints =
  run_after_a(run_group_a(zero_range(s, 7936, 48)));

