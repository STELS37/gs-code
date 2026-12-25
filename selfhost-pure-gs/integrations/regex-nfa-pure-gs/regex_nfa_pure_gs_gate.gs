// Pure-GS zero-libc deterministic Thompson NFA Regex Engine & Gate
// Strict linear s:ints, O(N*M) backtracking-free simulation (ReDoS-safe)
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn bit_test(word:int, b:int) -> int = (word >> b) & 1;
fn bit_set(word:int, b:int) -> int = word | (1 << b);
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn emit_tok(s:ints, op:int, arg:int) -> ints =
  r(s, 515) >= 255 ? w(s, 516, 10) :
  w(w(w(s, 600 + r(s, 515), op), 856 + r(s, 515), arg), 515, r(s, 515) + 1);

fn flush_cat_before_atom(s:ints) -> ints =
  r(s, 1532 + r(s, 523)) >= 2 ? w(emit_tok(s, 10, 0), 1532 + r(s, 523), r(s, 1532 + r(s, 523)) - 1) : s;

fn inc_natom(s:ints) -> ints =
  w(s, 1532 + r(s, 523), r(s, 1532 + r(s, 523)) + 1);

fn flush_cats_step(s:ints, i:int) -> ints =
  r(s, 1532 + r(s, 523)) > 1 ? w(emit_tok(s, 10, 0), 1532 + r(s, 523), r(s, 1532 + r(s, 523)) - 1) : s;

fn flush_cats(s:ints) -> ints =
  r(s, 1532 + r(s, 523)) > 1 ? iterate(flush_cats_step, r(s, 1532 + r(s, 523)) - 1, s) : s;

fn flush_alts_step(s:ints, i:int) -> ints =
  r(s, 1500 + r(s, 523)) > 0 ? w(emit_tok(s, 11, 0), 1500 + r(s, 523), r(s, 1500 + r(s, 523)) - 1) : s;

fn flush_alts(s:ints) -> ints =
  r(s, 1500 + r(s, 523)) > 0 ? iterate(flush_alts_step, r(s, 1500 + r(s, 523)), s) : s;

// Character class helpers (32 classes x 8 int32 words = ASCII 0..255)
fn cls_clear_step(s:ints, i:int) -> ints =
  w(s, 1200 + r(s, 545) * 8 + i, 0);

fn cls_add_char(s:ints, cid:int, ch:int) -> ints =
  w(s, 1200 + cid * 8 + ((ch & 255) >> 5), bit_set(r(s, 1200 + cid * 8 + ((ch & 255) >> 5)), ch & 31));

fn cls_add_range_step(s:ints, i:int) -> ints =
  cls_add_char(s, r(s, 545), r(s, 569) + i);

fn cls_add_range(s:ints, lo:int, hi:int) -> ints =
  lo > hi ? w(s, 516, 20) :
  iterate(cls_add_range_step, hi - lo + 1, w(s, 569, lo));

fn cls_match(s:ints, cid:int, ch:int) -> int =
  r(s, 1456 + cid) == 1 ? (bit_test(r(s, 1200 + cid * 8 + ((ch & 255) >> 5)), ch & 31) == 0 ? 1 : 0)
                        : bit_test(r(s, 1200 + cid * 8 + ((ch & 255) >> 5)), ch & 31);

fn read_esc_char(s:ints, pos:int) -> int =
  r(s, pos) == 110 ? 10 : (r(s, pos) == 116 ? 9 : (r(s, pos) == 114 ? 13 : r(s, pos)));

fn parse_cls_atom(s:ints) -> ints =
  r(s, 516) != 0 ? s :
  r(s, 514) >= r(s, 512) ? w(s, 516, 21) :
  r(s, r(s, 514)) == 92 ? (
    r(s, 514) + 1 >= r(s, 512) ? w(s, 516, 22) :
    w(w(s, 558, read_esc_char(s, r(s, 514) + 1)), 514, r(s, 514) + 2)
  ) : w(w(s, 558, r(s, r(s, 514))), 514, r(s, 514) + 1);

fn parse_cls_after_atom(s:ints) -> ints =
  r(s, 516) != 0 ? s :
  (r(s, 514) + 1 < r(s, 512) && r(s, r(s, 514)) == 45 && r(s, r(s, 514) + 1) != 93) ?
    parse_cls_range(w(w(s, 570, r(s, 558)), 514, r(s, 514) + 1))
  : cls_add_char(s, r(s, 545), r(s, 558));

fn parse_cls_range_done(s:ints) -> ints =
  r(s, 516) != 0 ? s : cls_add_range(s, r(s, 570), r(s, 558));

fn parse_cls_range(s:ints) -> ints =
  parse_cls_range_done(parse_cls_atom(s));

fn parse_cls_step(s:ints, i:int) -> ints =
  (r(s, 516) != 0 || r(s, 580) == 1) ? s :
  r(s, 514) >= r(s, 512) ? w(s, 516, 23) :
  (r(s, r(s, 514)) == 93 && r(s, 557) == 0) ? w(w(s, 514, r(s, 514) + 1), 580, 1) :
  parse_cls_after_atom(parse_cls_atom(w(s, 557, 0)));

fn finish_class_emit(s:ints, cid:int) -> ints =
  inc_natom(w(emit_tok(w(w(s, 517, r(s, 515)), 518, r(s, 515) + 1), 3, cid), 545, cid + 1));

fn finish_class(s:ints, cid:int) -> ints =
  finish_class_emit(flush_cat_before_atom(s), cid);

fn parse_class_body(s:ints, cid:int) -> ints =
  r(s, 516) != 0 ? s :
  r(s, 580) == 0 ? w(s, 516, 26) :
  finish_class(s, cid);

fn parse_class_neg(s:ints, cid:int, neg:int) -> ints =
  parse_class_body(iterate(parse_cls_step, 128, w(w(w(s, 1456 + cid, neg), 514, r(s, 514) + neg), 557, 1)), cid);

fn parse_class_start(s:ints, cid:int) -> ints =
  r(s, 514) >= r(s, 512) ? w(s, 516, 25) :
  parse_class_neg(s, cid, r(s, r(s, 514)) == 94 ? 1 : 0);

fn parse_class(s:ints) -> ints =
  r(s, 545) >= 32 ? w(s, 516, 24) :
  parse_class_start(iterate(cls_clear_step, 8, w(s, 580, 0)), r(s, 545));

// Token copy & brace quantifier {m,n}
// Scratch registers: s[524]=copy_src, s[525]=copy_dst (NO extra iterate args)
fn copy_tok_step(s:ints, i:int) -> ints =
  w(w(s, 600 + r(s, 525) + i, r(s, 600 + r(s, 524) + i)), 856 + r(s, 525) + i, r(s, 856 + r(s, 524) + i));

fn dup_atom_exec(s:ints, src_start:int, src_len:int, dst:int) -> ints =
  w(iterate(copy_tok_step, src_len, w(w(s, 524, src_start), 525, dst)), 515, dst + src_len);

fn dup_atom(s:ints, src_start:int, src_len:int) -> ints =
  r(s, 515) + src_len >= 254 ? w(s, 516, 35) :
  dup_atom_exec(s, src_start, src_len, r(s, 515));

fn emit_brace_exact_step(s:ints, i:int) -> ints =
  r(s, 516) != 0 ? s :
  emit_tok(dup_atom(s, r(s, 517), r(s, 518) - r(s, 517)), 10, 0);

fn emit_brace_opt_step(s:ints, i:int) -> ints =
  r(s, 516) != 0 ? s :
  emit_tok(emit_tok(dup_atom(s, r(s, 517), r(s, 518) - r(s, 517)), 12, 0), 10, 0);

fn emit_brace_ge1_tail(s:ints, m:int, n:int, has_c:int, has_n:int, a_start:int, a_len:int) -> ints =
  has_c == 0 ? s :
  has_n == 0 ? emit_tok(emit_tok(dup_atom(s, a_start, a_len), 13, 0), 10, 0) :
  n == m ? s :
  iterate(emit_brace_opt_step, n - m, s);

fn emit_brace_expand(s:ints) -> ints =
  (r(s, 518) - r(s, 517)) <= 0 ? w(s, 516, 36) :
  r(s, 519) > 32 ? w(s, 516, 37) :
  (r(s, 521) == 1 && r(s, 522) == 1 && (r(s, 520) < r(s, 519) || r(s, 520) > 32)) ? w(s, 516, 38) :
  r(s, 519) == 0 ? (
    r(s, 521) == 0 ? w(s, 515, r(s, 517)) :
    r(s, 522) == 0 ? emit_tok(s, 13, 0) :
    r(s, 520) == 0 ? w(s, 515, r(s, 517)) :
    r(s, 520) > 1 ? iterate(emit_brace_opt_step, r(s, 520) - 1, emit_tok(s, 12, 0)) : emit_tok(s, 12, 0)
  ) : emit_brace_ge1_tail(
        r(s, 519) > 1 ? iterate(emit_brace_exact_step, r(s, 519) - 1, s) : s,
        r(s, 519), r(s, 520), r(s, 521), r(s, 522), r(s, 517), r(s, 518) - r(s, 517));

fn read_num_step(s:ints, i:int) -> ints =
  r(s, 580) == 1 ? s :
  r(s, 514) >= r(s, 512) ? w(s, 580, 1) :
  is_digit(r(s, r(s, 514))) == 1 ? w(w(w(s, 526, r(s, 526) * 10 + (r(s, r(s, 514)) - 48)), 527, 1), 514, r(s, 514) + 1) :
  w(s, 580, 1);

fn read_uint(s:ints) -> ints =
  iterate(read_num_step, 6, w(w(w(s, 526, 0), 527, 0), 580, 0));

fn parse_brace_after_n(s:ints) -> ints =
  r(s, 527) == 0 ? w(s, 516, 39) :
  (r(s, 514) >= r(s, 512) || r(s, r(s, 514)) != 125) ? w(s, 516, 40) :
  emit_brace_expand(w(w(w(s, 520, r(s, 526)), 514, r(s, 514) + 1), 522, 1));

fn parse_brace_after_comma(s:ints) -> ints =
  r(s, 514) >= r(s, 512) ? w(s, 516, 34) :
  r(s, r(s, 514)) == 125 ? emit_brace_expand(w(w(w(s, 514, r(s, 514) + 1), 520, 0), 522, 0)) :
  parse_brace_after_n(read_uint(s));

fn parse_brace_after_m(s:ints) -> ints =
  r(s, 527) == 0 ? w(s, 516, 31) :
  r(s, 514) >= r(s, 512) ? w(s, 516, 32) :
  r(s, r(s, 514)) == 125 ? emit_brace_expand(w(w(w(w(w(s, 519, r(s, 526)), 520, r(s, 526)), 514, r(s, 514) + 1), 521, 0), 522, 1)) :
  r(s, r(s, 514)) != 44 ? w(s, 516, 33) :
  parse_brace_after_comma(w(w(w(s, 519, r(s, 526)), 514, r(s, 514) + 1), 521, 1));

fn parse_brace(s:ints) -> ints =
  r(s, 1532 + r(s, 523)) == 0 ? w(s, 516, 30) :
  parse_brace_after_m(read_uint(s));

// Main regex parser -> postfix token stream
fn emit_simple_atom_2(s:ints, op:int, arg:int) -> ints =
  inc_natom(emit_tok(w(w(s, 517, r(s, 515)), 518, r(s, 515) + 1), op, arg));

fn emit_simple_atom(s:ints, op:int, arg:int) -> ints =
  emit_simple_atom_2(flush_cat_before_atom(s), op, arg);

fn parse_quant_simple(s:ints, op:int) -> ints =
  r(s, 1532 + r(s, 523)) == 0 ? w(s, 516, 15) : emit_tok(s, op, 0);

fn parse_lparen_2(s:ints) -> ints =
  r(s, 523) >= 30 ? w(s, 516, 11) :
  w(w(w(w(s, 1500 + r(s, 523) + 1, 0), 1532 + r(s, 523) + 1, 0), 1564 + r(s, 523) + 1, r(s, 515)), 523, r(s, 523) + 1);

fn parse_lparen(s:ints) -> ints =
  parse_lparen_2(flush_cat_before_atom(s));

fn parse_rparen_2(s:ints, d:int) -> ints =
  inc_natom(w(w(w(s, 517, r(s, 1564 + d)), 518, r(s, 515)), 523, d - 1));

fn parse_rparen(s:ints) -> ints =
  r(s, 523) <= 0 ? w(s, 516, 12) :
  parse_rparen_2(flush_alts(flush_cats(s)), r(s, 523));

fn parse_pipe_2(s:ints) -> ints =
  w(w(s, 1532 + r(s, 523), 0), 1500 + r(s, 523), r(s, 1500 + r(s, 523)) + 1);

fn parse_pipe(s:ints) -> ints =
  parse_pipe_2(flush_cats(s));

fn parse_dispatch(s:ints, pos:int, c:int) -> ints =
  c == 92 ? (pos + 1 >= r(s, 512) ? w(s, 516, 14) : emit_simple_atom(w(s, 514, pos + 2), 1, read_esc_char(s, pos + 1))) :
  c == 46 ? emit_simple_atom(s, 2, 0) :
  c == 94 ? emit_simple_atom(s, 4, 0) :
  c == 36 ? emit_simple_atom(s, 5, 0) :
  c == 91 ? parse_class(s) :
  c == 40 ? parse_lparen(s) :
  c == 41 ? parse_rparen(s) :
  c == 124 ? parse_pipe(s) :
  c == 63 ? parse_quant_simple(s, 12) :
  c == 42 ? parse_quant_simple(s, 13) :
  c == 43 ? parse_quant_simple(s, 14) :
  c == 123 ? parse_brace(s) :
  emit_simple_atom(s, 1, c);

fn parse_step(s:ints, i:int) -> ints =
  r(s, 516) != 0 ? s :
  r(s, 514) >= r(s, 512) ? s :
  parse_dispatch(w(s, 514, r(s, 514) + 1), r(s, 514), r(s, r(s, 514)));

fn parse_finish(s:ints) -> ints =
  r(s, 516) != 0 ? s :
  r(s, 523) != 0 ? w(s, 516, 13) :
  flush_alts(flush_cats(s));

fn parse_regex(s:ints) -> ints =
  parse_finish(iterate(parse_step, 256, w(w(w(w(w(w(w(w(s, 514, 0), 515, 0), 516, 0), 523, 0), 545, 0), 1500, 0), 1532, 0), 1564, 0)));

// Thompson NFA compiler (single-entry, single-exit fragments)
fn new_state(s:ints, op:int, arg:int, o1:int, o2:int) -> ints =
  r(s, 530) >= 254 ? w(s, 516, 50) :
  w(w(w(w(w(s, 1600 + r(s, 530), op), 1856 + r(s, 530), arg), 2112 + r(s, 530), o1), 2368 + r(s, 530), o2), 530, r(s, 530) + 1);

fn push_frag(s:ints, st:int, en:int) -> ints =
  r(s, 533) >= 63 ? w(s, 516, 51) :
  w(w(w(s, 2700 + r(s, 533), st), 2764 + r(s, 533), en), 533, r(s, 533) + 1);

fn compile_atom(s:ints, op:int, arg:int) -> ints =
  push_frag(new_state(s, op, arg, -1, -1), r(s, 530), r(s, 530));

fn compile_cat(s:ints) -> ints =
  r(s, 533) < 2 ? w(s, 516, 52) :
  w(w(w(w(s, 2112 + r(s, 2764 + r(s, 533) - 2), r(s, 2700 + r(s, 533) - 1)), 2700 + r(s, 533) - 2, r(s, 2700 + r(s, 533) - 2)), 2764 + r(s, 533) - 2, r(s, 2764 + r(s, 533) - 1)), 533, r(s, 533) - 1);

fn compile_alt_2(s:ints, sp:int, st0:int, en0:int, e1:int, e2:int) -> ints =
  r(s, 516) != 0 ? s :
  w(w(w(w(w(s, 2112 + e1, en0), 2112 + e2, en0), 2700 + sp - 2, st0), 2764 + sp - 2, en0), 533, sp - 1);

fn compile_alt(s:ints) -> ints =
  r(s, 533) < 2 ? w(s, 516, 53) :
  compile_alt_2(new_state(new_state(s, 0, 0, r(s, 2700 + r(s, 533) - 2), r(s, 2700 + r(s, 533) - 1)), 7, 0, -1, -1),
                r(s, 533), r(s, 530), r(s, 530) + 1, r(s, 2764 + r(s, 533) - 2), r(s, 2764 + r(s, 533) - 1));

fn compile_opt_2(s:ints, sp:int, st0:int, en0:int, e1:int) -> ints =
  r(s, 516) != 0 ? s :
  w(w(w(s, 2112 + e1, en0), 2700 + sp - 1, st0), 2764 + sp - 1, en0);

fn compile_opt(s:ints) -> ints =
  r(s, 533) < 1 ? w(s, 516, 54) :
  compile_opt_2(new_state(new_state(s, 0, 0, r(s, 2700 + r(s, 533) - 1), r(s, 530) + 1), 7, 0, -1, -1),
                r(s, 533), r(s, 530), r(s, 530) + 1, r(s, 2764 + r(s, 533) - 1));

fn compile_star_2(s:ints, sp:int, st0:int, en0:int, e1:int) -> ints =
  r(s, 516) != 0 ? s :
  w(w(w(s, 2112 + e1, st0), 2700 + sp - 1, st0), 2764 + sp - 1, en0);

fn compile_star(s:ints) -> ints =
  r(s, 533) < 1 ? w(s, 516, 55) :
  compile_star_2(new_state(new_state(s, 0, 0, r(s, 2700 + r(s, 533) - 1), r(s, 530) + 1), 7, 0, -1, -1),
                 r(s, 533), r(s, 530), r(s, 530) + 1, r(s, 2764 + r(s, 533) - 1));

fn compile_plus_2(s:ints, sp:int, sp_st:int, en0:int, s1:int, e1:int) -> ints =
  r(s, 516) != 0 ? s :
  w(w(w(s, 2112 + e1, sp_st), 2700 + sp - 1, s1), 2764 + sp - 1, en0);

fn compile_plus(s:ints) -> ints =
  r(s, 533) < 1 ? w(s, 516, 56) :
  compile_plus_2(new_state(new_state(s, 0, 0, r(s, 2700 + r(s, 533) - 1), r(s, 530) + 1), 7, 0, -1, -1),
                 r(s, 533), r(s, 530), r(s, 530) + 1, r(s, 2700 + r(s, 533) - 1), r(s, 2764 + r(s, 533) - 1));

fn compile_tok_step(s:ints, i:int) -> ints =
  r(s, 516) != 0 ? s :
  (r(s, 600 + i) >= 1 && r(s, 600 + i) <= 5) ? compile_atom(s, r(s, 600 + i), r(s, 856 + i)) :
  r(s, 600 + i) == 10 ? compile_cat(s) :
  r(s, 600 + i) == 11 ? compile_alt(s) :
  r(s, 600 + i) == 12 ? compile_opt(s) :
  r(s, 600 + i) == 13 ? compile_star(s) :
  r(s, 600 + i) == 14 ? compile_plus(s) : s;

fn compile_finalize_2(s:ints, st0:int, en0:int, m:int) -> ints =
  r(s, 516) != 0 ? s : w(w(w(s, 2112 + en0, m), 531, st0), 532, m);

fn compile_finalize(s:ints) -> ints =
  r(s, 516) != 0 ? s :
  r(s, 533) != 1 ? w(s, 516, 57) :
  compile_finalize_2(new_state(s, 6, 0, -1, -1), r(s, 2700), r(s, 2764), r(s, 530));

fn compile_nfa(s:ints) -> ints =
  r(s, 516) != 0 ? s :
  r(s, 515) == 0 ? w(w(new_state(w(w(s, 530, 0), 533, 0), 6, 0, -1, -1), 531, 0), 532, 0) :
  compile_finalize(iterate(compile_tok_step, r(s, 515), w(w(s, 530, 0), 533, 0)));

// O(N*M) Thompson NFA Simulator (zero backtracking)
fn clear_seen_step(s:ints, i:int) -> ints =
  w(w(s, 3512 + i, 0), 3768 + i, 0);

fn eps_push(s:ints, st:int) -> ints =
  (st < 0 || r(s, 562) >= 255) ? s : w(w(s, 4024 + r(s, 562), st), 562, r(s, 562) + 1);

fn eps_expand_state(s:ints, st:int, lbase:int, sbase:int, cidx:int, gen:int) -> ints =
  r(s, sbase + st) == gen ? s :
  eps_follow(w(w(w(s, sbase + st, gen), lbase + r(s, cidx), st), cidx, r(s, cidx) + 1), st);

fn eps_follow(s:ints, st:int) -> ints =
  r(s, 1600 + st) == 0 ? eps_push(eps_push(s, r(s, 2368 + st)), r(s, 2112 + st)) :
  r(s, 1600 + st) == 7 ? eps_push(s, r(s, 2112 + st)) :
  r(s, 1600 + st) == 4 ? ((r(s, 538) + r(s, 572)) == 0 ? eps_push(s, r(s, 2112 + st)) : s) :
  r(s, 1600 + st) == 5 ? ((r(s, 538) + r(s, 572)) == r(s, 513) ? eps_push(s, r(s, 2112 + st)) : s) : s;

fn eps_expand_step(s:ints, iter_i:int) -> ints =
  r(s, 562) <= 0 ? s :
  r(s, 536) >= r(s, 549) ? w(s, 516, 60) :
  eps_expand_state(w(w(s, 562, r(s, 562) - 1), 536, r(s, 536) + 1),
                   r(s, 4024 + r(s, 562) - 1),
                   r(s, 572) == 1 ? 3256 : 3000,
                   r(s, 572) == 1 ? 3768 : 3512,
                   r(s, 572) == 1 ? 535 : 534,
                   r(s, 572) == 1 ? r(s, 565) : r(s, 564));

fn add_state_closure(s:ints, st:int, is_next:int) -> ints =
  iterate(eps_expand_step, 512, eps_push(w(w(s, 572, is_next), 562, 0), st));

fn char_hits(s:ints, op:int, arg:int, ch:int) -> int =
  (op == 1 && arg == ch) ? 1 :
  (op == 2 && ch != 10) ? 1 :
  op == 3 ? cls_match(s, arg, ch) : 0;

fn step_char_one(s:ints, i:int) -> ints =
  char_hits(s, r(s, 1600 + r(s, 3000 + i)), r(s, 1856 + r(s, 3000 + i)), r(s, 256 + r(s, 538))) == 1 ?
    add_state_closure(s, r(s, 2112 + r(s, 3000 + i)), 1) : s;

fn copy_next_to_cur_step(s:ints, i:int) -> ints =
  w(w(s, 3000 + i, r(s, 3256 + i)), 3512 + r(s, 3256 + i), r(s, 564));

fn sim_move_next(s:ints) -> ints =
  r(s, 535) > 0 ? iterate(copy_next_to_cur_step, r(s, 535), w(w(s, 564, r(s, 564) + 1), 534, r(s, 535)))
                : w(w(s, 564, r(s, 564) + 1), 534, 0);

fn sim_step_all(s:ints) -> ints =
  sim_move_next(r(s, 534) > 0 ? iterate(step_char_one, r(s, 534), w(w(s, 565, r(s, 565) + 1), 535, 0)) : w(w(s, 565, r(s, 565) + 1), 535, 0));

fn sim_after_closure(s:ints, pos:int) -> ints =
  r(s, 3512 + r(s, 532)) == r(s, 564) ? w(s, 537, 1) :
  pos >= r(s, 513) ? s : sim_step_all(s);

fn sim_pos_step(s:ints, pos:int) -> ints =
  (r(s, 516) != 0 || r(s, 537) == 1) ? s :
  sim_after_closure(add_state_closure(w(s, 538, pos), r(s, 531), 0), pos);

fn sim_nfa(s:ints) -> ints =
  r(s, 516) != 0 ? s :
  iterate(sim_pos_step, r(s, 513) + 1, w(iterate(clear_seen_step, 256, w(w(w(w(w(w(s, 534, 0), 535, 0), 536, 0), 537, 0), 564, 1), 565, 1)), 549, 200000));

fn run_match(s:ints) -> ints = sim_nfa(compile_nfa(parse_regex(s)));

fn record_check_2(s:ints, cid:int, ok:int) -> ints =
  w(w(w(w(w(w(s, 7000 + cid, ok), 540, r(s, 540) + 1), 541, r(s, 541) + ok), 542, ok == 1 ? r(s, 542) : cid), 543, r(s, 551) == 1 ? r(s, 536) : r(s, 543)), 551, 0);

fn record_check_done(s:ints, cid:int, expect_err:int, expect_match:int) -> ints =
  record_check_2(s, cid, expect_err == 1 ? (r(s, 516) != 0 ? 1 : 0) : (r(s, 516) == 0 && r(s, 537) == expect_match ? 1 : 0));

fn record_check(s:ints, cid:int, expect_err:int, expect_match:int) -> ints =
  record_check_done(run_match(s), cid, expect_err, expect_match);

// 36 Deterministic Verification Checks
fn pat_1(s:ints) -> ints = w(w(w(w(s, 0, 97), 1, 98), 2, 99), 512, 3);
fn txt_1(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 256, 122), 257, 122), 258, 97), 259, 98), 260, 99), 261, 122), 262, 122), 513, 7);
fn chk_1(s:ints) -> ints = record_check(txt_1(pat_1(s)), 1, 0, 1);
fn pat_2(s:ints) -> ints = w(w(w(w(s, 0, 97), 1, 98), 2, 99), 512, 3);
fn txt_2(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 98), 258, 88), 513, 3);
fn chk_2(s:ints) -> ints = record_check(txt_2(pat_2(s)), 2, 0, 0);
fn pat_3(s:ints) -> ints = w(w(w(w(s, 0, 97), 1, 46), 2, 99), 512, 3);
fn txt_3(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 120), 258, 99), 513, 3);
fn chk_3(s:ints) -> ints = record_check(txt_3(pat_3(s)), 3, 0, 1);
fn pat_4(s:ints) -> ints = w(w(w(w(s, 0, 97), 1, 46), 2, 99), 512, 3);
fn txt_4(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 10), 258, 99), 513, 3);
fn chk_4(s:ints) -> ints = record_check(txt_4(pat_4(s)), 4, 0, 0);
fn pat_5(s:ints) -> ints = w(s, 512, 0);
fn txt_5(s:ints) -> ints = w(w(w(w(w(w(s, 256, 104), 257, 101), 258, 108), 259, 108), 260, 111), 513, 5);
fn chk_5(s:ints) -> ints = record_check(txt_5(pat_5(s)), 5, 0, 1);
fn pat_6(s:ints) -> ints = w(w(w(w(w(s, 0, 94), 1, 97), 2, 98), 3, 99), 512, 4);
fn txt_6(s:ints) -> ints = w(w(w(w(w(w(w(s, 256, 97), 257, 98), 258, 99), 259, 100), 260, 101), 261, 102), 513, 6);
fn chk_6(s:ints) -> ints = record_check(txt_6(pat_6(s)), 6, 0, 1);
fn pat_7(s:ints) -> ints = w(w(w(w(w(s, 0, 94), 1, 97), 2, 98), 3, 99), 512, 4);
fn txt_7(s:ints) -> ints = w(w(w(w(w(s, 256, 120), 257, 97), 258, 98), 259, 99), 513, 4);
fn chk_7(s:ints) -> ints = record_check(txt_7(pat_7(s)), 7, 0, 0);
fn pat_8(s:ints) -> ints = w(w(w(w(w(s, 0, 120), 1, 121), 2, 122), 3, 36), 512, 4);
fn txt_8(s:ints) -> ints = w(w(w(w(w(w(w(s, 256, 49), 257, 50), 258, 51), 259, 120), 260, 121), 261, 122), 513, 6);
fn chk_8(s:ints) -> ints = record_check(txt_8(pat_8(s)), 8, 0, 1);
fn pat_9(s:ints) -> ints = w(w(w(w(w(s, 0, 120), 1, 121), 2, 122), 3, 36), 512, 4);
fn txt_9(s:ints) -> ints = w(w(w(w(w(s, 256, 120), 257, 121), 258, 122), 259, 49), 513, 4);
fn chk_9(s:ints) -> ints = record_check(txt_9(pat_9(s)), 9, 0, 0);
fn pat_10(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 0, 94), 1, 101), 2, 120), 3, 97), 4, 99), 5, 116), 6, 36), 512, 7);
fn txt_10(s:ints) -> ints = w(w(w(w(w(w(s, 256, 101), 257, 120), 258, 97), 259, 99), 260, 116), 513, 5);
fn chk_10(s:ints) -> ints = record_check(txt_10(pat_10(s)), 10, 0, 1);
fn pat_11(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 91), 2, 97), 3, 45), 4, 122), 5, 93), 6, 43), 7, 36), 512, 8);
fn txt_11(s:ints) -> ints = w(w(w(w(w(w(s, 256, 104), 257, 101), 258, 108), 259, 108), 260, 111), 513, 5);
fn chk_11(s:ints) -> ints = record_check(txt_11(pat_11(s)), 11, 0, 1);
fn pat_12(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 91), 2, 97), 3, 45), 4, 122), 5, 93), 6, 43), 7, 36), 512, 8);
fn txt_12(s:ints) -> ints = w(w(w(w(w(w(s, 256, 72), 257, 101), 258, 108), 259, 108), 260, 111), 513, 5);
fn chk_12(s:ints) -> ints = record_check(txt_12(pat_12(s)), 12, 0, 0);
fn pat_13(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 91), 2, 94), 3, 48), 4, 45), 5, 57), 6, 93), 7, 43), 8, 36), 512, 9);
fn txt_13(s:ints) -> ints = w(w(w(w(w(w(w(s, 256, 97), 257, 98), 258, 99), 259, 88), 260, 89), 261, 90), 513, 6);
fn chk_13(s:ints) -> ints = record_check(txt_13(pat_13(s)), 13, 0, 1);
fn pat_14(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 91), 2, 94), 3, 48), 4, 45), 5, 57), 6, 93), 7, 43), 8, 36), 512, 9);
fn txt_14(s:ints) -> ints = w(w(w(w(w(w(s, 256, 97), 257, 98), 258, 51), 259, 99), 260, 100), 513, 5);
fn chk_14(s:ints) -> ints = record_check(txt_14(pat_14(s)), 14, 0, 0);
fn pat_15(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 40), 2, 99), 3, 97), 4, 116), 5, 124), 6, 100), 7, 111), 8, 103), 9, 41), 10, 36), 512, 11);
fn txt_15(s:ints) -> ints = w(w(w(w(s, 256, 100), 257, 111), 258, 103), 513, 3);
fn chk_15(s:ints) -> ints = record_check(txt_15(pat_15(s)), 15, 0, 1);
fn pat_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 40), 2, 99), 3, 97), 4, 116), 5, 124), 6, 100), 7, 111), 8, 103), 9, 41), 10, 36), 512, 11);
fn txt_16(s:ints) -> ints = w(w(w(w(w(s, 256, 98), 257, 105), 258, 114), 259, 100), 513, 4);
fn chk_16(s:ints) -> ints = record_check(txt_16(pat_16(s)), 16, 0, 0);
fn pat_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 40), 2, 97), 3, 98), 4, 124), 5, 99), 6, 100), 7, 41), 8, 43), 9, 36), 512, 10);
fn txt_17(s:ints) -> ints = w(w(w(w(w(w(w(s, 256, 97), 257, 98), 258, 99), 259, 100), 260, 97), 261, 98), 513, 6);
fn chk_17(s:ints) -> ints = record_check(txt_17(pat_17(s)), 17, 0, 1);
fn pat_18(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 40), 2, 97), 3, 98), 4, 124), 5, 99), 6, 100), 7, 41), 8, 43), 9, 36), 512, 10);
fn txt_18(s:ints) -> ints = w(w(w(w(w(s, 256, 97), 257, 98), 258, 99), 259, 101), 513, 4);
fn chk_18(s:ints) -> ints = record_check(txt_18(pat_18(s)), 18, 0, 0);
fn pat_19(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 99), 2, 111), 3, 108), 4, 111), 5, 117), 6, 63), 7, 114), 8, 36), 512, 9);
fn txt_19(s:ints) -> ints = w(w(w(w(w(w(s, 256, 99), 257, 111), 258, 108), 259, 111), 260, 114), 513, 5);
fn chk_19(s:ints) -> ints = record_check(txt_19(pat_19(s)), 19, 0, 1);
fn pat_20(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 98), 3, 42), 4, 99), 5, 36), 512, 6);
fn txt_20(s:ints) -> ints = w(w(w(s, 256, 97), 257, 99), 513, 2);
fn chk_20(s:ints) -> ints = record_check(txt_20(pat_20(s)), 20, 0, 1);
fn pat_21(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 98), 3, 43), 4, 99), 5, 36), 512, 6);
fn txt_21(s:ints) -> ints = w(w(w(s, 256, 97), 257, 99), 513, 2);
fn chk_21(s:ints) -> ints = record_check(txt_21(pat_21(s)), 21, 0, 0);
fn pat_22(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 123), 3, 51), 4, 125), 5, 36), 512, 6);
fn txt_22(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 97), 258, 97), 513, 3);
fn chk_22(s:ints) -> ints = record_check(txt_22(pat_22(s)), 22, 0, 1);
fn pat_23(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 123), 3, 51), 4, 125), 5, 36), 512, 6);
fn txt_23(s:ints) -> ints = w(w(w(s, 256, 97), 257, 97), 513, 2);
fn chk_23(s:ints) -> ints = record_check(txt_23(pat_23(s)), 23, 0, 0);
fn pat_24(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 123), 3, 50), 4, 44), 5, 52), 6, 125), 7, 36), 512, 8);
fn txt_24(s:ints) -> ints = w(w(w(w(w(s, 256, 97), 257, 97), 258, 97), 259, 97), 513, 4);
fn chk_24(s:ints) -> ints = record_check(txt_24(pat_24(s)), 24, 0, 1);
fn pat_25(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 123), 3, 50), 4, 44), 5, 52), 6, 125), 7, 36), 512, 8);
fn txt_25(s:ints) -> ints = w(w(w(w(w(w(s, 256, 97), 257, 97), 258, 97), 259, 97), 260, 97), 513, 5);
fn chk_25(s:ints) -> ints = record_check(txt_25(pat_25(s)), 25, 0, 0);
fn pat_26(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 94), 1, 40), 2, 97), 3, 98), 4, 41), 5, 123), 6, 50), 7, 44), 8, 51), 9, 125), 10, 36), 512, 11);
fn txt_26(s:ints) -> ints = w(w(w(w(w(s, 256, 97), 257, 98), 258, 97), 259, 98), 513, 4);
fn chk_26(s:ints) -> ints = record_check(txt_26(pat_26(s)), 26, 0, 1);
fn pat_27(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 92), 3, 46), 4, 98), 5, 36), 512, 6);
fn txt_27(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 46), 258, 98), 513, 3);
fn chk_27(s:ints) -> ints = record_check(txt_27(pat_27(s)), 27, 0, 1);
fn pat_28(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 92), 3, 46), 4, 98), 5, 36), 512, 6);
fn txt_28(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 120), 258, 98), 513, 3);
fn chk_28(s:ints) -> ints = record_check(txt_28(pat_28(s)), 28, 0, 0);
fn pat_29(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 94), 1, 97), 2, 92), 3, 110), 4, 98), 5, 36), 512, 6);
fn txt_29(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 10), 258, 98), 513, 3);
fn chk_29(s:ints) -> ints = record_check(txt_29(pat_29(s)), 29, 0, 1);
fn pat_30(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 40), 1, 97), 2, 43), 3, 41), 4, 43), 5, 98), 512, 6);
fn txt_30(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 97), 257, 97), 258, 97), 259, 97), 260, 97), 261, 97), 262, 97), 263, 97), 264, 97), 265, 97), 266, 97), 267, 97), 268, 97), 269, 97), 270, 97), 271, 97), 272, 97), 273, 97), 274, 97), 275, 97), 276, 97), 277, 97), 278, 97), 279, 97), 280, 97), 281, 97), 282, 97), 283, 97), 284, 98), 513, 29);
fn chk_30(s:ints) -> ints = record_check(txt_30(pat_30(s)), 30, 0, 1);
fn pat_31(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 40), 1, 97), 2, 43), 3, 41), 4, 43), 5, 98), 512, 6);
fn txt_31(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 256, 97), 257, 97), 258, 97), 259, 97), 260, 97), 261, 97), 262, 97), 263, 97), 264, 97), 265, 97), 266, 97), 267, 97), 268, 97), 269, 97), 270, 97), 271, 97), 272, 97), 273, 97), 274, 97), 275, 97), 276, 97), 277, 97), 278, 97), 279, 97), 280, 97), 281, 97), 282, 97), 283, 97), 284, 88), 513, 29);
fn chk_31(s:ints) -> ints = record_check(w(txt_31(pat_31(s)), 551, 1), 31, 0, 0);
fn pat_32(s:ints) -> ints = w(w(w(w(w(s, 0, 40), 1, 97), 2, 98), 3, 99), 512, 4);
fn txt_32(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 98), 258, 99), 513, 3);
fn chk_32(s:ints) -> ints = record_check(txt_32(pat_32(s)), 32, 1, 0);
fn pat_33(s:ints) -> ints = w(w(w(w(w(s, 0, 97), 1, 98), 2, 99), 3, 41), 512, 4);
fn txt_33(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 98), 258, 99), 513, 3);
fn chk_33(s:ints) -> ints = record_check(txt_33(pat_33(s)), 33, 1, 0);
fn pat_34(s:ints) -> ints = w(w(w(w(w(s, 0, 91), 1, 97), 2, 98), 3, 99), 512, 4);
fn txt_34(s:ints) -> ints = w(w(s, 256, 97), 513, 1);
fn chk_34(s:ints) -> ints = record_check(txt_34(pat_34(s)), 34, 1, 0);
fn pat_35(s:ints) -> ints = w(w(w(w(w(w(w(s, 0, 97), 1, 123), 2, 53), 3, 44), 4, 50), 5, 125), 512, 6);
fn txt_35(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 97), 258, 97), 513, 3);
fn chk_35(s:ints) -> ints = record_check(txt_35(pat_35(s)), 35, 1, 0);
fn pat_36(s:ints) -> ints = w(w(w(w(w(s, 0, 42), 1, 97), 2, 98), 3, 99), 512, 4);
fn txt_36(s:ints) -> ints = w(w(w(w(s, 256, 97), 257, 98), 258, 99), 513, 3);
fn chk_36(s:ints) -> ints = record_check(txt_36(pat_36(s)), 36, 1, 0);

fn run_all(s:ints) -> ints = chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_9(chk_8(chk_7(chk_6(chk_5(chk_4(chk_3(chk_2(chk_1(w(w(w(w(s, 540, 0), 541, 0), 542, 0), 543, 0)))))))))))))))))))))))))))))))))))));

fn write_summary(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 7936, 0), 7937, r(s, 541)), 7938, r(s, 540)), 7939, r(s, 542)), 7940, r(s, 543)), 7941, 1), 7942, 1380271960), 7943, r(s, 541) == r(s, 540) ? 1 : 0);

fn main(s:ints) -> ints = write_summary(run_all(s));
