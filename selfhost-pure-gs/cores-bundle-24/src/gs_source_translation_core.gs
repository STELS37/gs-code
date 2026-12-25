// Pure-GS presentation-only source translation validation & routing core
// Extracted from gs-code/src/native-source-translation.mjs (17,453 B, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (mode, s1..s7) -> 1 signed i64 scalar
//
// Modes:
//   0: st_valid_codepoint(cp)                             1 if 0<=cp<=0x10ffff and not 0xd800..0xdfff
//   1: st_spelling_origin(has_authored, is_encoded_ok)    2=authored, 1=encoded-hint, 0=none
//   2: st_needs_keyword(is_en_base, has_alias)            1 if non-en and not aliased else 0
//   3: st_skip_step_fn(is_step, in_decls, in_source)      1 if gs_step_* skipped else 0
//   4: st_check_source_hash(has_resp_hash, matches)       1 if omitted or matching else 0
//   5: st_symbol_allowed(in_allowed, is_lex, matches)     1 if accepted symbol/lexeme else 0
//   6: st_remaining_keywords(is_en_base, aliased_count)   0 for en else max(0, 15 - aliased_count)
//   7: st_is_lower_hex(ch)                                1 if ASCII 0-9 or a-f else 0
//   8: st_binding_skip(ba, la, ma, sa, na)                1 if any alias present else 0
//   9: st_family_route(is_functions, has_model_kind)      1=functions, 2=model, 3=lexical

fn st_valid_codepoint(cp: int) -> int =
  (cp > 1114111) ? 0 :
  (cp < 55296) ? 1 :
  (cp <= 57343) ? 0 : 1;

fn st_spelling_origin(has_authored: int, is_encoded_ok: int) -> int =
  (has_authored != 0) ? 2 :
  (is_encoded_ok != 0) ? 1 : 0;

fn st_needs_keyword(is_en_base: int, has_alias: int) -> int =
  (is_en_base != 0) ? 0 :
  (has_alias != 0) ? 0 : 1;

fn st_skip_step_fn(is_step: int, in_decls: int, in_source: int) -> int =
  (is_step == 0) ? 0 :
  (in_decls != 0) ? 0 :
  (in_source != 0) ? 0 : 1;

fn st_check_source_hash(has_resp_hash: int, matches: int) -> int =
  (has_resp_hash == 0) ? 1 :
  (matches != 0) ? 1 : 0;

fn st_symbol_allowed(in_allowed: int, is_lex: int, matches: int) -> int =
  (in_allowed != 0) ? 1 :
  (is_lex == 0) ? 0 :
  (matches > 0) ? 1 : 0;

fn st_remaining_keywords(is_en_base: int, aliased_count: int) -> int =
  (is_en_base != 0) ? 0 :
  (aliased_count >= 15) ? 0 : (15 - aliased_count);

fn st_is_lower_hex(ch: int) -> int =
  (ch < 48) ? 0 :
  (ch <= 57) ? 1 :
  (ch < 97) ? 0 :
  (ch <= 102) ? 1 : 0;

fn st_binding_skip(ba: int, la: int, ma: int, sa: int, na: int) -> int =
  (ba != 0) ? 1 :
  (la != 0) ? 1 :
  (ma != 0) ? 1 :
  (sa != 0) ? 1 :
  (na != 0) ? 1 : 0;

fn st_family_route(is_functions: int, has_model_kind: int) -> int =
  (is_functions != 0) ? 1 :
  (has_model_kind != 0) ? 2 : 3;

fn main(mode: int, s1: int, s2: int, s3: int, s4: int, s5: int, s6: int, s7: int) -> int =
  (mode == 0) ? st_valid_codepoint(s1) :
  (mode == 1) ? st_spelling_origin(s1, s2) :
  (mode == 2) ? st_needs_keyword(s1, s2) :
  (mode == 3) ? st_skip_step_fn(s1, s2, s3) :
  (mode == 4) ? st_check_source_hash(s1, s2) :
  (mode == 5) ? st_symbol_allowed(s1, s2, s3) :
  (mode == 6) ? st_remaining_keywords(s1, s2) :
  (mode == 7) ? st_is_lower_hex(s1) :
  (mode == 8) ? st_binding_skip(s1, s2, s3, s4, s5) :
  (mode == 9) ? st_family_route(s1, s2) : (0 - 1);
