// Standalone Pure-GS Zero-Libc Rivest/SPKI Canonical S-Expression Parser & Security Guard
// Subsystem: selfhost-pure-gs/integrations/sexp-canon-pure-gs/sexp_canon_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers and pure iterate(...) loops.
// Avoids signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn b2(s:ints, a:int, b:int) -> ints = w(w(s, 0, a), 1, b);
fn b3(s:ints, a:int, b:int, c:int) -> ints = w(w(w(s, 0, a), 1, b), 2, c);
fn b4(s:ints, a:int, b:int, c:int, d:int) -> ints = w(w(w(w(s, 0, a), 1, b), 2, c), 3, d);

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      input bytes (one byte per i32 slot)
//   7000..7017  parser state:
//     7000 = err (0=OK)
//     7001 = pos
//     7002 = end
//     7003 = depth (0..max_depth)
//     7004 = elems (total atoms + lists)
//     7005 = max_elems (<= 64)
//     7006 = max_depth (<= 8)
//     7007 = strict_no_empty (1=reject "()")
//     7008 = done (1=stop)
//     7009 = str_off
//     7010 = str_len
//     7011 = tmp_val
//     7012 = tmp_cnt (digits seen)
//     7013 = tmp_lead_zero
//     7014 = tmp_done
//     7015 = max_atom_len (4096)
//     7016 = hint_active (1=just read display hint, next must be atom)
//     7017 = sp (stack depth)
//   7100..7109  stack item_cnt[sp]
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = atom_ok (1)
//     7941 = hint_list_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x53455850 ("SEXP" = 1397053520)
//     7944..7985 = checks 1..42
//
// Error codes:
//   1  = empty input / unexpected EOF
//   2  = whitespace forbidden outside byte strings
//   3  = invalid canonical length (leading zero, missing ':', non-digit)
//   4  = oversized atom length (> max_atom_len = 4096)
//   5  = truncated byte string payload
//   6  = invalid display hint
//   7  = empty list "()" forbidden in strict mode
//   8  = unbalanced parentheses
//   9  = nesting depth cap exceeded (> max_depth)
//  10  = element budget cap exceeded (> max_elems)
//  11  = trailing garbage after top-level S-expression
//  12  = unexpected token / byte
// ---------------------------------------------------------------------------

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

// ---------------------------------------------------------------------------
// Canonical decimal byte string parser: ('0' | [1-9][0-9]*) ':' <len bytes>
// Sets 7009 = str_off, 7010 = str_len
// ---------------------------------------------------------------------------
fn len_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 7014) != 0 || r(s, 7000) != 0) ? s :
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  (pos >= end) ? w(w(s, 7000, 3), 7014, 1) :
  let c = r(s, pos) & 255 in
  (c == 58) ? w(w(s, 7001, pos + 1), 7014, 1) : // ':'
  ((c < 48 || c > 57) ? w(w(s, 7000, 3), 7014, 1) :
  let d = c - 48 in
  let cnt = r(s, 7012) in
  let lead0 = r(s, 7013) in
  let val = r(s, 7011) in
  let max_a = r(s, 7015) in
  ((cnt == 1 && lead0 == 1) ? w(w(s, 7000, 3), 7014, 1) :
  ((val > 999999) ? w(w(s, 7000, 4), 7014, 1) :
  let nval = val * 10 + d in
  (nval > max_a) ? w(w(s, 7000, 4), 7014, 1) :
  w(w(w(w(s, 7001, pos + 1), 7011, nval), 7012, cnt + 1),
    7013, (cnt == 0 && d == 0) ? 1 : lead0))));

fn __l_str_fin(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let done = r(s, 7014) in
  let cnt = r(s, 7012) in
  let slen = r(s, 7011) in
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  (done == 0 || cnt == 0) ? w(s, 7000, 3) :
  ((slen > r(s, 7015)) ? w(s, 7000, 4) :
  ((pos + slen > end) ? w(s, 7000, 5) :
  w(w(w(s, 7009, pos), 7010, slen), 7001, pos + slen)));

fn parse_bytes(s:ints) -> ints =
  let s0 = w(w(w(w(s, 7011, 0), 7012, 0), 7013, 0), 7014, 0) in
  __l_str_fin(iterate(len_step, 12, s0, 0));

// ---------------------------------------------------------------------------
// Single-use linear helpers for element counting, display hints, and lists
// ---------------------------------------------------------------------------
fn __l_bump_elem(s:ints) -> ints =
  let e = r(s, 7004) + 1 in
  (e > r(s, 7005)) ? w(s, 7000, 10) : w(s, 7004, e);

fn __l_inc_parent_cnt(s:ints) -> ints =
  let sp = r(s, 7017) in
  (sp > 0) ? w(s, 7100 + (sp - 1), r(s, 7100 + (sp - 1)) + 1) : s;

fn __l_after_atom(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  let s1 = w(s, 7016, 0) in
  let sp = r(s1, 7017) in
  (sp == 0) ? w(s1, 7008, 1) : __l_inc_parent_cnt(s1);

fn __l_atom_after_bump(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  __l_after_atom(parse_bytes(s));

fn __l_parse_atom(s:ints) -> ints =
  __l_atom_after_bump(__l_bump_elem(s));

fn __l_hint_after_bytes(s:ints) -> ints =
  (r(s, 7000) != 0) ? w(s, 7000, 6) :
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  (pos >= end || (r(s, pos) & 255) != 93) ? w(s, 7000, 6) : // ']'
  w(w(s, 7001, pos + 1), 7016, 1);

fn __l_parse_hint(s:ints) -> ints =
  // Reject double hint [[...]]
  (r(s, 7016) != 0) ? w(s, 7000, 6) :
  let pos = r(s, 7001) + 1 in
  let end = r(s, 7002) in
  (pos >= end) ? w(s, 7000, 6) :
  let c = r(s, pos) & 255 in
  (c < 48 || c > 57) ? w(s, 7000, 6) :
  __l_hint_after_bytes(parse_bytes(w(s, 7001, pos)));

fn __l_open_after_bump(s:ints, sp:int, d:int) -> ints =
  (r(s, 7000) != 0) ? s :
  let pos = r(s, 7001) in
  let s1 = (sp > 0) ? w(s, 7100 + (sp - 1), r(s, 7100 + (sp - 1)) + 1) : s in
  w(w(w(w(s1, 7001, pos + 1), 7003, d), 7017, sp + 1), 7100 + sp, 0);

fn __l_open_list(s:ints) -> ints =
  // Display hint cannot precede a list
  (r(s, 7016) != 0) ? w(s, 7000, 6) :
  let sp = r(s, 7017) in
  let d = r(s, 7003) + 1 in
  (d > r(s, 7006)) ? w(s, 7000, 9) :
  __l_open_after_bump(__l_bump_elem(s), sp, d);

fn __l_close_list(s:ints) -> ints =
  (r(s, 7016) != 0) ? w(s, 7000, 6) :
  let sp = r(s, 7017) in
  (sp <= 0) ? w(s, 7000, 8) :
  let top = sp - 1 in
  let items = r(s, 7100 + top) in
  (items == 0 && r(s, 7007) != 0) ? w(s, 7000, 7) :
  let pos = r(s, 7001) in
  let d = r(s, 7003) - 1 in
  let s1 = w(w(w(s, 7001, pos + 1), 7003, d), 7017, top) in
  (top == 0) ? w(s1, 7008, 1) : s1;

fn parse_step(s:ints, i:int, dummy:int) -> ints =
  (r(s, 7000) != 0 || r(s, 7008) != 0) ? s :
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  let sp = r(s, 7017) in
  let ha = r(s, 7016) in
  (pos >= end) ? w(s, 7000, (ha != 0) ? 6 : ((sp > 0) ? 8 : 1)) :
  let c = r(s, pos) & 255 in
  (is_ws(c) != 0) ? w(s, 7000, 2) :
  ((c >= 48 && c <= 57) ? __l_parse_atom(s) :
  ((c == 91) ? __l_parse_hint(s) :               // '['
  ((c == 40) ? __l_open_list(s) :                // '('
  ((c == 41) ? __l_close_list(s) :               // ')'
  w(s, 7000, 12)))));

fn __l_parse_fin(s:ints) -> ints =
  (r(s, 7000) != 0) ? s :
  ((r(s, 7016) != 0) ? w(s, 7000, 6) :
  ((r(s, 7017) != 0 || r(s, 7008) == 0) ? w(s, 7000, 8) :
  ((r(s, 7001) != r(s, 7002)) ? w(s, 7000, 11) : s)));

fn parse_sexp(s:ints, len:int, max_depth:int, max_elems:int, strict_no_empty:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(w(w(s,
    7000, 0), 7001, 0), 7002, len), 7003, 0), 7004, 0),
    7005, max_elems), 7006, max_depth), 7007, strict_no_empty),
    7008, 0), 7015, 4096) in
  let s1 = w(w(s0, 7016, 0), 7017, 0) in
  __l_parse_fin(iterate(parse_step, 160, s1, 0));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn dig_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 48 + i);
fn lp_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 40);  // '('
fn rp_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 41);  // ')'

fn fx_10dig(s:ints) -> ints =
  w(w(w(iterate(dig_step, 10, s, 3), 0, 49), 1, 48), 2, 58); // 10:0123456789

fn fx_3_sp(s:ints) -> ints =
  w(b4(s, 51, 58, 97, 32), 4, 98); // 3:a b

fn fx_4097(s:ints) -> ints =
  w(b4(s, 52, 48, 57, 55), 4, 58); // 4097:

fn fx_trail(s:ints) -> ints =
  w(w(b4(s, 49, 58, 97, 49), 4, 58), 5, 98); // 1:a1:b

fn fx_hint_ok(s:ints) -> ints =
  // [3:jpg]2:hi (11 bytes)
  let s1 = w(w(w(b4(s, 91, 51, 58, 106), 4, 112), 5, 103), 6, 93) in
  w(w(w(w(s1, 7, 50), 8, 58), 9, 104), 10, 105);

fn fx_hint_empty_bstr(s:ints) -> ints =
  // [0:]1:a (7 bytes)
  w(w(w(b4(s, 91, 48, 58, 93), 4, 49), 5, 58), 6, 97);

fn fx_hint_empty_br(s:ints) -> ints =
  // []1:a (5 bytes)
  w(b4(s, 91, 93, 49, 58), 4, 97);

fn fx_hint_list(s:ints) -> ints =
  // [1:a]() (7 bytes)
  w(w(w(b4(s, 91, 49, 58, 97), 4, 93), 5, 40), 6, 41);

fn fx_hint_dbl(s:ints) -> ints =
  // [1:a][1:b]1:c (13 bytes)
  let s1 = w(w(w(b4(s, 91, 49, 58, 97), 4, 93), 5, 91), 6, 49) in
  w(w(w(w(w(w(s1, 7, 58), 8, 98), 9, 93), 10, 49), 11, 58), 12, 99);

fn fx_hint_before_list(s:ints) -> ints =
  // [1:a](1:b) (10 bytes)
  let s1 = w(w(w(b4(s, 91, 49, 58, 97), 4, 93), 5, 40), 6, 49) in
  w(w(w(s1, 7, 58), 8, 98), 9, 41);

fn fx_list_1(s:ints) -> ints =
  // (1:a) (5 bytes)
  w(b4(s, 40, 49, 58, 97), 4, 41);

fn fx_list_2(s:ints) -> ints =
  // (1:a2:bc) (9 bytes)
  let s1 = w(w(w(b4(s, 40, 49, 58, 97), 4, 50), 5, 58), 6, 98) in
  w(w(s1, 7, 99), 8, 41);

fn fx_list_nested(s:ints) -> ints =
  // (1:a(2:bc3:def)) (16 bytes)
  let s1 = w(w(w(w(b4(s, 40, 49, 58, 97), 4, 40), 5, 50), 6, 58), 7, 98) in
  let s2 = w(w(w(w(s1, 8, 99), 9, 51), 10, 58), 11, 100) in
  w(w(w(w(s2, 12, 101), 13, 102), 14, 41), 15, 41);

fn fx_list_hinted(s:ints) -> ints =
  // ([3:raw]1:x) (12 bytes)
  let s1 = w(w(w(w(b4(s, 40, 91, 51, 58), 4, 114), 5, 97), 6, 119), 7, 93) in
  w(w(w(w(s1, 8, 49), 9, 58), 10, 120), 11, 41);

fn fx_depth(s:ints, n:int) -> ints =
  // (((...(1:a)...))) length = 2*n + 3
  let s1 = iterate(lp_step, n, s, 0) in
  let s2 = w(w(w(s1, n, 49), n + 1, 58), n + 2, 97) in
  iterate(rp_step, n, s2, n + 3);

fn fx_list_3a(s:ints) -> ints =
  // (1:a1:b1:c) (11 bytes)
  let s1 = w(w(w(w(b4(s, 40, 49, 58, 97), 4, 49), 5, 58), 6, 98), 7, 49) in
  w(w(w(s1, 8, 58), 9, 99), 10, 41);

fn fx_list_4a(s:ints) -> ints =
  // (1:a1:b1:c1:d) (14 bytes)
  let s1 = w(w(w(w(b4(s, 40, 49, 58, 97), 4, 49), 5, 58), 6, 98), 7, 49) in
  w(w(w(w(w(w(s1, 8, 58), 9, 99), 10, 49), 11, 58), 12, 100), 13, 41);

fn fx_spki_e2e(s:ints) -> ints =
  // (3:sig(4:hash[6:sha256]2:ok)) (29 bytes)
  let s1 = w(w(w(w(b4(s, 40, 51, 58, 115), 4, 105), 5, 103), 6, 40), 7, 52) in
  let s2 = w(w(w(w(w(w(w(w(s1, 8, 58), 9, 104), 10, 97), 11, 115), 12, 104), 13, 91), 14, 54), 15, 58) in
  let s3 = w(w(w(w(w(w(w(w(s2, 16, 115), 17, 104), 18, 97), 19, 50), 20, 53), 21, 54), 22, 93), 23, 50) in
  w(w(w(w(w(s3, 24, 58), 25, 111), 26, 107), 27, 41), 28, 41);

// ---------------------------------------------------------------------------
// Tests 1..12: Canonical byte strings / atoms
// ---------------------------------------------------------------------------
fn tests_1_12(s:ints) -> ints =
  let s1  = chk_err(parse_sexp(b2(s, 48, 58), 2, 8, 64, 1), 1, 0) in                       // 0:
  let s2  = chk_err(parse_sexp(b3(s1, 49, 58, 97), 3, 8, 64, 1), 2, 0) in                  // 1:a
  let s3  = chk_err(parse_sexp(w(b4(s2, 51, 58, 97, 98), 4, 99), 5, 8, 64, 1), 3, 0) in    // 3:abc
  let s4  = chk_err(parse_sexp(fx_10dig(s3), 13, 8, 64, 1), 4, 0) in                       // 10:0123456789
  let s5  = chk_err(parse_sexp(fx_3_sp(s4), 5, 8, 64, 1), 5, 0) in                         // 3:a b
  let s6  = chk_err(parse_sexp(s5, 0, 8, 64, 1), 6, 1) in                                  // ""
  let s7  = chk_err(parse_sexp(b4(s6, 48, 49, 58, 97), 4, 8, 64, 1), 7, 3) in              // 01:a
  let s8  = chk_err(parse_sexp(b3(s7, 48, 48, 58), 3, 8, 64, 1), 8, 3) in                  // 00:
  let s9  = chk_err(parse_sexp(b2(s8, 58, 97), 2, 8, 64, 1), 9, 12) in                     // :a
  let s10 = chk_err(parse_sexp(w(b4(s9, 53, 58, 97, 98), 4, 99), 5, 8, 64, 1), 10, 5) in   // 5:abc
  let s11 = chk_err(parse_sexp(b4(s10, 51, 97, 98, 99), 4, 8, 64, 1), 11, 3) in            // 3abc
  chk_err(parse_sexp(fx_4097(s11), 5, 8, 64, 1), 12, 4);                                   // 4097:

// ---------------------------------------------------------------------------
// Tests 13..22: Whitespace, trailing garbage, display hints
// ---------------------------------------------------------------------------
fn tests_13_22(s:ints) -> ints =
  let s13 = chk_err(parse_sexp(b4(s, 32, 49, 58, 97), 4, 8, 64, 1), 13, 2) in              // " 1:a"
  let s14 = chk_err(parse_sexp(b4(s13, 49, 58, 97, 32), 4, 8, 64, 1), 14, 11) in           // "1:a "
  let s15 = chk_err(parse_sexp(b4(s14, 9, 49, 58, 97), 4, 8, 64, 1), 15, 2) in             // "\t1:a"
  let s16 = chk_err(parse_sexp(b4(s15, 10, 49, 58, 97), 4, 8, 64, 1), 16, 2) in            // "\n1:a"
  let s17 = chk_err(parse_sexp(b4(s16, 13, 49, 58, 97), 4, 8, 64, 1), 17, 2) in            // "\r1:a"
  let s18 = chk_err(parse_sexp(fx_trail(s17), 6, 8, 64, 1), 18, 11) in                     // 1:a1:b
  let s19 = chk_err(parse_sexp(fx_hint_ok(s18), 11, 8, 64, 1), 19, 0) in                   // [3:jpg]2:hi
  let s20 = chk_err(parse_sexp(fx_hint_empty_bstr(s19), 7, 8, 64, 1), 20, 0) in            // [0:]1:a
  let s21 = chk_err(parse_sexp(fx_hint_empty_br(s20), 5, 8, 64, 1), 21, 6) in              // []1:a
  chk_err(parse_sexp(fx_hint_list(s21), 7, 8, 64, 1), 22, 6);                              // [1:a]()

// ---------------------------------------------------------------------------
// Tests 23..32: Hint errors & balanced lists
// ---------------------------------------------------------------------------
fn tests_23_32(s:ints) -> ints =
  let s23 = chk_err(parse_sexp(b4(s, 91, 49, 58, 97), 4, 8, 64, 1), 23, 6) in              // [1:a
  let s24 = chk_err(parse_sexp(w(b4(s23, 91, 49, 58, 97), 4, 93), 5, 8, 64, 1), 24, 6) in  // [1:a]
  let s25 = chk_err(parse_sexp(fx_hint_dbl(s24), 13, 8, 64, 1), 25, 6) in                  // [1:a][1:b]1:c
  let s26 = chk_err(parse_sexp(fx_hint_before_list(s25), 10, 8, 64, 1), 26, 6) in          // [1:a](1:b)
  let s27 = chk_err(parse_sexp(fx_list_1(s26), 5, 8, 64, 1), 27, 0) in                     // (1:a)
  let s28 = chk_err(parse_sexp(fx_list_2(s27), 9, 8, 64, 1), 28, 0) in                     // (1:a2:bc)
  let s29 = chk_err(parse_sexp(fx_list_nested(s28), 16, 8, 64, 1), 29, 0) in               // (1:a(2:bc3:def))
  let s30 = chk_err(parse_sexp(fx_list_hinted(s29), 12, 8, 64, 1), 30, 0) in               // ([3:raw]1:x)
  let s31 = chk_err(parse_sexp(b2(s30, 40, 41), 2, 8, 64, 1), 31, 7) in                    // () strict
  chk_err(parse_sexp(b2(s31, 40, 41), 2, 8, 64, 0), 32, 0);                                // () non-strict

// ---------------------------------------------------------------------------
// Tests 33..42: Unbalanced parens, anti-DoS caps, E2E SPKI
// ---------------------------------------------------------------------------
fn tests_33_42(s:ints) -> ints =
  let s33 = chk_err(parse_sexp(b4(s, 40, 49, 58, 97), 4, 8, 64, 1), 33, 8) in              // (1:a
  let s34 = chk_err(parse_sexp(w(s33, 0, 41), 1, 8, 64, 1), 34, 8) in                      // )
  let s35 = chk_err(parse_sexp(w(fx_list_1(s34), 5, 41), 6, 8, 64, 1), 35, 11) in          // (1:a))
  let s36 = chk_err(parse_sexp(w(w(b4(s35, 40, 32, 49, 58), 4, 97), 5, 41), 6, 8, 64, 1), 36, 2) in // ( 1:a)
  let s37 = chk_err(parse_sexp(fx_depth(s36, 8), 19, 8, 64, 1), 37, 0) in                  // depth 8
  let s38 = chk_err(parse_sexp(fx_depth(s37, 9), 21, 8, 64, 1), 38, 9) in                  // depth 9
  let s39 = chk_err(parse_sexp(fx_list_3a(s38), 11, 8, 4, 1), 39, 0) in                    // 4 elems == cap
  let s40 = chk_err(parse_sexp(fx_list_4a(s39), 14, 8, 4, 1), 40, 10) in                   // 5 elems > cap
  let s41 = chk_err(parse_sexp(b3(s40, 97, 98, 99), 3, 8, 64, 1), 41, 12) in               // abc
  chk_err(parse_sexp(fx_spki_e2e(s41), 29, 8, 64, 1), 42, 0);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x53455850 = "SEXP" = 1397053520
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1397053520);

fn main(s:ints) -> ints =
  finalize(tests_33_42(tests_23_32(tests_13_22(tests_1_12(zero_range(s, 7936, 64))))));
