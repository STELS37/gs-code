effect(write)
fn put_u56(fd:int, p:int, n:int) -> int =
  let w0 = n >= 1 ? sys_write_byte(fd, p & 255) : 0 in
  let w1 = n >= 2 ? sys_write_byte(fd, (p >> 8) & 255) : 0 in
  let w2 = n >= 3 ? sys_write_byte(fd, (p >> 16) & 255) : 0 in
  let w3 = n >= 4 ? sys_write_byte(fd, (p >> 24) & 255) : 0 in
  let w4 = n >= 5 ? sys_write_byte(fd, (p >> 32) & 255) : 0 in
  let w5 = n >= 6 ? sys_write_byte(fd, (p >> 40) & 255) : 0 in
  let w6 = n >= 7 ? sys_write_byte(fd, (p >> 48) & 255) : 0 in
  w0 + w1 + w2 + w3 + w4 + w5 + w6;

fn eq_u56(ai:int, pos:int, p:int, n:int) -> int =
  (n < 1 || cli_argv_byte(ai, pos) == (p & 255)) &&
  (n < 2 || cli_argv_byte(ai, pos + 1) == ((p >> 8) & 255)) &&
  (n < 3 || cli_argv_byte(ai, pos + 2) == ((p >> 16) & 255)) &&
  (n < 4 || cli_argv_byte(ai, pos + 3) == ((p >> 24) & 255)) &&
  (n < 5 || cli_argv_byte(ai, pos + 4) == ((p >> 32) & 255)) &&
  (n < 6 || cli_argv_byte(ai, pos + 5) == ((p >> 40) & 255)) &&
  (n < 7 || cli_argv_byte(ai, pos + 6) == ((p >> 48) & 255)) ? 1 : 0;

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 30435014977287013, 7) in
  let w3 = put_u56(2, 9081220115757157, 7) in
  let w4 = put_u56(2, 9126365108707452, 7) in
  let w5 = put_u56(2, 9143677516535877, 7) in
  let w6 = put_u56(2, 22272224696626793, 7) in
  let w7 = put_u56(2, 2640, 2) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 22026844454998611, 7) in
  let w1 = put_u56(1, 23721191438245703, 7) in
  let w2 = put_u56(1, 17252777853211461, 7) in
  let w3 = put_u56(1, 2611, 2) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_err_lex(d:int) -> int =
  let w0 = put_u56(2, 24845992269599301, 7) in
  let w1 = put_u56(2, 11348398850911, 6) in
  w0 + w1;

effect(write)
fn put_err_parse(d:int) -> int =
  let w0 = put_u56(2, 23152761542693445, 7) in
  let w1 = put_u56(2, 673107, 3) in
  w0 + w1;

effect(write)
fn put_err_op(d:int) -> int =
  let w0 = put_u56(2, 21196751831716421, 7) in
  let w1 = put_u56(2, 22605268891684686, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_lex(ai:int) -> int =
  ((eq_u56(ai, 0, 7890284, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 1818326629, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;

fn is_infix(ai:int) -> int =
  ((eq_u56(ai, 0, 517164396137, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;

fn is_op_or(ai:int) -> int =
  ((eq_u56(ai, 0, 31868, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

effect(write)
fn put_op_or(d:int) -> int =
  let w0 = put_u56(1, 31560873256251503, 7) in
  let w1 = put_u56(1, 27901418549765490, 7) in
  let w2 = put_u56(1, 27415486772371816, 7) in
  let w3 = put_u56(1, 174420844, 4) in
  w0 + w1 + w2 + w3;

fn is_op_and(ai:int) -> int =
  ((eq_u56(ai, 0, 9766, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

effect(write)
fn put_op_and(d:int) -> int =
  let w0 = put_u56(1, 9117624495337583, 7) in
  let w1 = put_u56(1, 9062438496727664, 7) in
  let w2 = put_u56(1, 28777992048175203, 7) in
  let w3 = put_u56(1, 44651736161, 5) in
  w0 + w1 + w2 + w3;

fn is_op_eq(ai:int) -> int =
  ((eq_u56(ai, 0, 15677, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

effect(write)
fn put_op_eq(d:int) -> int =
  let w0 = put_u56(1, 31560868793512047, 7) in
  let w1 = put_u56(1, 27901427139700082, 7) in
  let w2 = put_u56(1, 27415486772371816, 7) in
  let w3 = put_u56(1, 174420844, 4) in
  w0 + w1 + w2 + w3;

fn is_op_ne(ai:int) -> int =
  ((eq_u56(ai, 0, 15649, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

effect(write)
fn put_op_ne(d:int) -> int =
  let w0 = put_u56(1, 31560817404899439, 7) in
  let w1 = put_u56(1, 27901427139700082, 7) in
  let w2 = put_u56(1, 27415486772371816, 7) in
  let w3 = put_u56(1, 174420844, 4) in
  w0 + w1 + w2 + w3;

fn is_op_lt(ai:int) -> int =
  ((eq_u56(ai, 0, 60, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

effect(write)
fn put_op_lt(d:int) -> int =
  let w0 = put_u56(1, 31560881795854447, 7) in
  let w1 = put_u56(1, 27901431434667378, 7) in
  let w2 = put_u56(1, 32215954539241832, 7) in
  let w3 = put_u56(1, 681333, 3) in
  w0 + w1 + w2 + w3;

fn is_op_lte(ai:int) -> int =
  ((eq_u56(ai, 0, 15676, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

effect(write)
fn put_op_lte(d:int) -> int =
  let w0 = put_u56(1, 9118749961318511, 7) in
  let w1 = put_u56(1, 9064637519983216, 7) in
  let w2 = put_u56(1, 32718641722124387, 7) in
  let w3 = put_u56(1, 174421362, 4) in
  w0 + w1 + w2 + w3;

fn is_op_gt(ai:int) -> int =
  ((eq_u56(ai, 0, 62, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

effect(write)
fn put_op_gt(d:int) -> int =
  let w0 = put_u56(1, 31560881711968367, 7) in
  let w1 = put_u56(1, 27901431434667378, 7) in
  let w2 = put_u56(1, 32215954539241832, 7) in
  let w3 = put_u56(1, 681333, 3) in
  w0 + w1 + w2 + w3;

fn is_op_gte(ai:int) -> int =
  ((eq_u56(ai, 0, 15678, 2) == 1) && (cli_argv_byte(ai, 2) == 0)) ? 1 : 0;

effect(write)
fn put_op_gte(d:int) -> int =
  let w0 = put_u56(1, 9118749877432431, 7) in
  let w1 = put_u56(1, 9064637519983216, 7) in
  let w2 = put_u56(1, 32718641722124387, 7) in
  let w3 = put_u56(1, 174421362, 4) in
  w0 + w1 + w2 + w3;

fn is_op_add(ai:int) -> int =
  ((eq_u56(ai, 0, 43, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

effect(write)
fn put_op_add(d:int) -> int =
  let w0 = put_u56(1, 9117581545664623, 7) in
  let w1 = put_u56(1, 9065737031610992, 7) in
  let w2 = put_u56(1, 28777992048175203, 7) in
  let w3 = put_u56(1, 44651736161, 5) in
  w0 + w1 + w2 + w3;

fn is_op_sub(ai:int) -> int =
  ((eq_u56(ai, 0, 45, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

effect(write)
fn put_op_sub(d:int) -> int =
  let w0 = put_u56(1, 9115455838842991, 7) in
  let w1 = put_u56(1, 9065737031610992, 7) in
  let w2 = put_u56(1, 28777992048175203, 7) in
  let w3 = put_u56(1, 44651736161, 5) in
  w0 + w1 + w2 + w3;

fn is_op_mul(ai:int) -> int =
  ((eq_u56(ai, 0, 42, 1) == 1) && (cli_argv_byte(ai, 1) == 0)) ? 1 : 0;

effect(write)
fn put_op_mul(d:int) -> int =
  let w0 = put_u56(1, 9126450854457455, 7) in
  let w1 = put_u56(1, 9066836543238768, 7) in
  let w2 = put_u56(1, 28777992048175203, 7) in
  let w3 = put_u56(1, 44651736161, 5) in
  w0 + w1 + w2 + w3;

// --- Character classes ---
fn is_space(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn is_alpha(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

fn is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn is_alnum(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1) ? 1 : 0;

fn is_op2(c0:int, c1:int) -> int =
  ((c0 == 45 && c1 == 62) ||
   (c0 == 61 && c1 == 61) ||
   (c0 == 33 && c1 == 61) ||
   (c0 == 60 && c1 == 61) ||
   (c0 == 62 && c1 == 61) ||
   (c0 == 38 && c1 == 38) ||
   (c0 == 124 && c1 == 124)) ? 1 : 0;

fn is_op1(c:int) -> int =
  (c == 40 || c == 41 || c == 44 || c == 58 || c == 59 ||
   c == 61 || c == 43 || c == 45 || c == 42 || c == 47 ||
   c == 60 || c == 62 || c == 33 || c == 63 || c == 46) ? 1 : 0;

// --- Skip whitespace (up to 64 spaces) ---
fn sw1(p:int) -> int = is_space(cli_argv_byte(2, p)) == 1 ? (p + 1) : p;
fn sw4(p:int) -> int = sw1(sw1(sw1(sw1(p))));
fn sw16(p:int) -> int = sw4(sw4(sw4(sw4(p))));
fn skip_ws(p:int) -> int = sw16(sw16(sw16(sw16(p))));

// --- Output i64 ---
effect(write)
fn put_u64_d(v:int, p:int, started:int) -> int =
  let q = v / p in
  let d = q % 10 in
  (started == 1 || d > 0) ? sys_write_byte(1, 48 + d) : 0;

effect(write)
fn put_pos_i64(v:int) -> int =
  v == 0 ? sys_write_byte(1, 48) :
  (let s0 = v >= 1000000000000000000 ? 1 : 0 in
   let w0 = put_u64_d(v, 1000000000000000000, s0) in
   let s1 = s0 == 1 || v >= 100000000000000000 ? 1 : 0 in
   let w1 = put_u64_d(v, 100000000000000000, s1) in
   let s2 = s1 == 1 || v >= 10000000000000000 ? 1 : 0 in
   let w2 = put_u64_d(v, 10000000000000000, s2) in
   let s3 = s2 == 1 || v >= 1000000000000000 ? 1 : 0 in
   let w3 = put_u64_d(v, 1000000000000000, s3) in
   let s4 = s3 == 1 || v >= 100000000000000 ? 1 : 0 in
   let w4 = put_u64_d(v, 100000000000000, s4) in
   let s5 = s4 == 1 || v >= 10000000000000 ? 1 : 0 in
   let w5 = put_u64_d(v, 10000000000000, s5) in
   let s6 = s5 == 1 || v >= 1000000000000 ? 1 : 0 in
   let w6 = put_u64_d(v, 1000000000000, s6) in
   let s7 = s6 == 1 || v >= 100000000000 ? 1 : 0 in
   let w7 = put_u64_d(v, 100000000000, s7) in
   let s8 = s7 == 1 || v >= 10000000000 ? 1 : 0 in
   let w8 = put_u64_d(v, 10000000000, s8) in
   let s9 = s8 == 1 || v >= 1000000000 ? 1 : 0 in
   let w9 = put_u64_d(v, 1000000000, s9) in
   let s10 = s9 == 1 || v >= 100000000 ? 1 : 0 in
   let w10 = put_u64_d(v, 100000000, s10) in
   let s11 = s10 == 1 || v >= 10000000 ? 1 : 0 in
   let w11 = put_u64_d(v, 10000000, s11) in
   let s12 = s11 == 1 || v >= 1000000 ? 1 : 0 in
   let w12 = put_u64_d(v, 1000000, s12) in
   let s13 = s12 == 1 || v >= 100000 ? 1 : 0 in
   let w13 = put_u64_d(v, 100000, s13) in
   let s14 = s13 == 1 || v >= 10000 ? 1 : 0 in
   let w14 = put_u64_d(v, 10000, s14) in
   let s15 = s14 == 1 || v >= 1000 ? 1 : 0 in
   let w15 = put_u64_d(v, 1000, s15) in
   let s16 = s15 == 1 || v >= 100 ? 1 : 0 in
   let w16 = put_u64_d(v, 100, s16) in
   let s17 = s16 == 1 || v >= 10 ? 1 : 0 in
   let w17 = put_u64_d(v, 10, s17) in
   let w18 = sys_write_byte(1, 48 + (v % 10)) in
   w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18);

effect(write)
fn put_i64(v:int) -> int =
  v < 0 ? (
    let w0 = sys_write_byte(1, 45) in
    let w1 = put_pos_i64(0 - v) in
    w0 + w1
  ) : put_pos_i64(v);

// --- Lexer ---
effect(write)
fn emit_alnum1(p:int) -> int =
  let c = cli_argv_byte(2, p) in
  is_alnum(c) == 1 ? (let w = sys_write_byte(1, c) in w < (0 - 1000000) ? p : (p + 1)) : p;

effect(write)
fn emit_alnum4(p:int) -> int = emit_alnum1(emit_alnum1(emit_alnum1(emit_alnum1(p))));
effect(write)
fn emit_alnum16(p:int) -> int = emit_alnum4(emit_alnum4(emit_alnum4(emit_alnum4(p))));
effect(write)
fn emit_alnum64(p:int) -> int = emit_alnum16(emit_alnum16(emit_alnum16(emit_alnum16(p))));

effect(write)
fn emit_dig1(p:int) -> int =
  let c = cli_argv_byte(2, p) in
  is_digit(c) == 1 ? (let w = sys_write_byte(1, c) in w < (0 - 1000000) ? p : (p + 1)) : p;

effect(write)
fn emit_dig4(p:int) -> int = emit_dig1(emit_dig1(emit_dig1(emit_dig1(p))));
effect(write)
fn emit_dig16(p:int) -> int = emit_dig4(emit_dig4(emit_dig4(emit_dig4(p))));
effect(write)
fn emit_dig64(p:int) -> int = emit_dig16(emit_dig16(emit_dig16(emit_dig16(p))));

// Lex state: (err << 18) | (done << 17) | (has_tok << 16) | pos
effect(write)
fn lex_step(st:int) -> int =
  ((st >> 17) & 3) != 0 ? st :
  (let p = skip_ws(st & 65535) in
   let c = cli_argv_byte(2, p) in
   c == 0 ? (st | 131072) :
   (let has = (st >> 16) & 1 in
    let c1 = cli_argv_byte(2, p + 1) in
    is_alpha(c) == 1 ?
      (let w0 = has == 1 ? sys_write_byte(1, 124) : 0 in
       let np = emit_alnum64(w0 < (0 - 1000000) ? p : p) in
       65536 | np) :
    (is_digit(c) == 1 ?
      (let w0 = has == 1 ? sys_write_byte(1, 124) : 0 in
       let np = emit_dig64(w0 < (0 - 1000000) ? p : p) in
       65536 | np) :
     (is_op2(c, c1) == 1 ?
      (let w0 = has == 1 ? sys_write_byte(1, 124) : 0 in
       let w1 = sys_write_byte(1, c) in
       let w2 = sys_write_byte(1, c1) in
       (w0 + w1 + w2) < (0 - 1000000) ? (65536 | (p + 2)) : (65536 | (p + 2))) :
      (is_op1(c) == 1 ?
       (let w0 = has == 1 ? sys_write_byte(1, 124) : 0 in
        let w1 = sys_write_byte(1, c) in
        (w0 + w1) < (0 - 1000000) ? (65536 | (p + 1)) : (65536 | (p + 1))) :
       (let w0 = has == 1 ? sys_write_byte(1, 124) : 0 in
        let w1 = put_err_lex(0) in
        (w0 + w1) < (0 - 1000000) ? 262144 : 262144))))));

effect(write)
fn lex4(st:int) -> int = lex_step(lex_step(lex_step(lex_step(st))));
effect(write)
fn lex16(st:int) -> int = lex4(lex4(lex4(lex4(st))));
effect(write)
fn lex64(st:int) -> int = lex16(lex16(lex16(lex16(st))));

effect(write, exit_group)
fn cmd_lex(d:int) -> int =
  let s0 = lex64(0) in
  let s1 = lex64(s0) in
  ((s1 >> 18) & 1) == 1 ? sys_exit(3) :
  (let w = sys_write_byte(1, 10) in sys_exit(w < (0 - 1000000) ? 99 : 0));

// --- Digit scanner for eval ---
fn sd_e1(p:int) -> int = is_digit(cli_argv_byte(2, p)) == 1 ? (p + 1) : p;
fn sd_e5(p:int) -> int = sd_e1(sd_e1(sd_e1(sd_e1(sd_e1(p)))));
fn scan_digits_end(p:int) -> int = sd_e5(sd_e5(sd_e5(sd_e5(p))));

fn sd_v5(p:int, endp:int, acc:int) -> int =
  let a0 = p < endp ? (acc * 10 + (cli_argv_byte(2, p) - 48)) : acc in
  let a1 = (p + 1) < endp ? (a0 * 10 + (cli_argv_byte(2, p + 1) - 48)) : a0 in
  let a2 = (p + 2) < endp ? (a1 * 10 + (cli_argv_byte(2, p + 2) - 48)) : a1 in
  let a3 = (p + 3) < endp ? (a2 * 10 + (cli_argv_byte(2, p + 3) - 48)) : a2 in
  (p + 4) < endp ? (a3 * 10 + (cli_argv_byte(2, p + 4) - 48)) : a3;

fn scan_digits_val(p:int) -> int =
  let ep = scan_digits_end(p) in
  let a0 = sd_v5(p, ep, 0) in
  let a1 = sd_v5(p + 5, ep, a0) in
  let a2 = sd_v5(p + 10, ep, a1) in
  sd_v5(p + 15, ep, a2);

fn end_atom_5(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? (0 - 1) :
  (is_digit(c) == 1 ? scan_digits_end(p) : (0 - 1));

fn val_atom_5(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? 0 : scan_digits_val(p);

// Unroll up to 4 unary +/- signs
fn end_prim_5(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? end_atom_5(p0) :
  (let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? end_atom_5(p1) :
   (let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? end_atom_5(p2) :
    (let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? end_atom_5(p3) : end_atom_5(p3 + 1))));

fn val_prim_5(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? val_atom_5(p0) :
  (let s0 = c0 == 45 ? 1 : 0 in
   let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? (let v = val_atom_5(p1) in s0 == 1 ? (0 - v) : v) :
   (let s1 = c1 == 45 ? (s0 ^ 1) : s0 in
    let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? (let v = val_atom_5(p2) in s1 == 1 ? (0 - v) : v) :
    (let s2 = c2 == 45 ? (s1 ^ 1) : s1 in
     let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? (let v = val_atom_5(p3) in s2 == 1 ? (0 - v) : v) :
     (let s3 = c3 == 45 ? (s2 ^ 1) : s2 in
      let v = val_atom_5(p3 + 1) in s3 == 1 ? (0 - v) : v))));

// Mul loop: up to 16 '*' factors
fn end_mul_step_5(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   cli_argv_byte(2, p) == 42 ? end_prim_5(p + 1) : p);

fn end_mul4_5(pos:int) -> int =
  let p0 = end_mul_step_5(pos) in
  let p1 = end_mul_step_5(p0) in
  let p2 = end_mul_step_5(p1) in
  end_mul_step_5(p2);

fn end_mul_5(pos:int) -> int =
  let p0 = end_prim_5(pos) in
  let p1 = end_mul4_5(p0) in
  let p2 = end_mul4_5(p1) in
  let p3 = end_mul4_5(p2) in
  end_mul4_5(p3);

fn val_mul_step_5(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  cli_argv_byte(2, p) == 42 ? (acc * val_prim_5(p + 1)) : acc;

fn val_mul4_5(pos:int, acc:int) -> int =
  let a0 = val_mul_step_5(pos, acc) in
  let p0 = end_mul_step_5(pos) in
  let a1 = val_mul_step_5(p0, a0) in
  let p1 = end_mul_step_5(p0) in
  let a2 = val_mul_step_5(p1, a1) in
  let p2 = end_mul_step_5(p1) in
  val_mul_step_5(p2, a2);

fn val_mul_5(pos:int) -> int =
  let a0 = val_prim_5(pos) in
  let p0 = end_prim_5(pos) in
  let a1 = val_mul4_5(p0, a0) in
  let p1 = end_mul4_5(p0) in
  let a2 = val_mul4_5(p1, a1) in
  let p2 = end_mul4_5(p1) in
  let a3 = val_mul4_5(p2, a2) in
  let p3 = end_mul4_5(p2) in
  val_mul4_5(p3, a3);

// Expr loop: up to 16 '+'/'-' terms
fn end_expr_step_5(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   let c = cli_argv_byte(2, p) in
   (c == 43 || c == 45) ? end_mul_5(p + 1) : p);

fn end_expr4_5(pos:int) -> int =
  let p0 = end_expr_step_5(pos) in
  let p1 = end_expr_step_5(p0) in
  let p2 = end_expr_step_5(p1) in
  end_expr_step_5(p2);

fn end_expr_5(pos:int) -> int =
  let p0 = end_mul_5(pos) in
  let p1 = end_expr4_5(p0) in
  let p2 = end_expr4_5(p1) in
  let p3 = end_expr4_5(p2) in
  end_expr4_5(p3);

fn val_expr_step_5(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 43 ? (acc + val_mul_5(p + 1)) :
  (c == 45 ? (acc - val_mul_5(p + 1)) : acc);

fn val_expr4_5(pos:int, acc:int) -> int =
  let a0 = val_expr_step_5(pos, acc) in
  let p0 = end_expr_step_5(pos) in
  let a1 = val_expr_step_5(p0, a0) in
  let p1 = end_expr_step_5(p0) in
  let a2 = val_expr_step_5(p1, a1) in
  let p2 = end_expr_step_5(p1) in
  val_expr_step_5(p2, a2);

fn val_expr_5(pos:int) -> int =
  let a0 = val_mul_5(pos) in
  let p0 = end_mul_5(pos) in
  let a1 = val_expr4_5(p0, a0) in
  let p1 = end_expr4_5(p0) in
  let a2 = val_expr4_5(p1, a1) in
  let p2 = end_expr4_5(p1) in
  let a3 = val_expr4_5(p2, a2) in
  let p3 = end_expr4_5(p2) in
  val_expr4_5(p3, a3);


fn end_atom_4(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? (let ep = end_expr_5(p + 1) in
             ep < 0 ? (0 - 1) :
             (let p2 = skip_ws(ep) in
              cli_argv_byte(2, p2) == 41 ? (p2 + 1) : (0 - 1))) :
  (is_digit(c) == 1 ? scan_digits_end(p) : (0 - 1));

fn val_atom_4(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? val_expr_5(p + 1) : scan_digits_val(p);

// Unroll up to 4 unary +/- signs
fn end_prim_4(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? end_atom_4(p0) :
  (let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? end_atom_4(p1) :
   (let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? end_atom_4(p2) :
    (let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? end_atom_4(p3) : end_atom_4(p3 + 1))));

fn val_prim_4(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? val_atom_4(p0) :
  (let s0 = c0 == 45 ? 1 : 0 in
   let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? (let v = val_atom_4(p1) in s0 == 1 ? (0 - v) : v) :
   (let s1 = c1 == 45 ? (s0 ^ 1) : s0 in
    let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? (let v = val_atom_4(p2) in s1 == 1 ? (0 - v) : v) :
    (let s2 = c2 == 45 ? (s1 ^ 1) : s1 in
     let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? (let v = val_atom_4(p3) in s2 == 1 ? (0 - v) : v) :
     (let s3 = c3 == 45 ? (s2 ^ 1) : s2 in
      let v = val_atom_4(p3 + 1) in s3 == 1 ? (0 - v) : v))));

// Mul loop: up to 16 '*' factors
fn end_mul_step_4(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   cli_argv_byte(2, p) == 42 ? end_prim_4(p + 1) : p);

fn end_mul4_4(pos:int) -> int =
  let p0 = end_mul_step_4(pos) in
  let p1 = end_mul_step_4(p0) in
  let p2 = end_mul_step_4(p1) in
  end_mul_step_4(p2);

fn end_mul_4(pos:int) -> int =
  let p0 = end_prim_4(pos) in
  let p1 = end_mul4_4(p0) in
  let p2 = end_mul4_4(p1) in
  let p3 = end_mul4_4(p2) in
  end_mul4_4(p3);

fn val_mul_step_4(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  cli_argv_byte(2, p) == 42 ? (acc * val_prim_4(p + 1)) : acc;

fn val_mul4_4(pos:int, acc:int) -> int =
  let a0 = val_mul_step_4(pos, acc) in
  let p0 = end_mul_step_4(pos) in
  let a1 = val_mul_step_4(p0, a0) in
  let p1 = end_mul_step_4(p0) in
  let a2 = val_mul_step_4(p1, a1) in
  let p2 = end_mul_step_4(p1) in
  val_mul_step_4(p2, a2);

fn val_mul_4(pos:int) -> int =
  let a0 = val_prim_4(pos) in
  let p0 = end_prim_4(pos) in
  let a1 = val_mul4_4(p0, a0) in
  let p1 = end_mul4_4(p0) in
  let a2 = val_mul4_4(p1, a1) in
  let p2 = end_mul4_4(p1) in
  let a3 = val_mul4_4(p2, a2) in
  let p3 = end_mul4_4(p2) in
  val_mul4_4(p3, a3);

// Expr loop: up to 16 '+'/'-' terms
fn end_expr_step_4(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   let c = cli_argv_byte(2, p) in
   (c == 43 || c == 45) ? end_mul_4(p + 1) : p);

fn end_expr4_4(pos:int) -> int =
  let p0 = end_expr_step_4(pos) in
  let p1 = end_expr_step_4(p0) in
  let p2 = end_expr_step_4(p1) in
  end_expr_step_4(p2);

fn end_expr_4(pos:int) -> int =
  let p0 = end_mul_4(pos) in
  let p1 = end_expr4_4(p0) in
  let p2 = end_expr4_4(p1) in
  let p3 = end_expr4_4(p2) in
  end_expr4_4(p3);

fn val_expr_step_4(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 43 ? (acc + val_mul_4(p + 1)) :
  (c == 45 ? (acc - val_mul_4(p + 1)) : acc);

fn val_expr4_4(pos:int, acc:int) -> int =
  let a0 = val_expr_step_4(pos, acc) in
  let p0 = end_expr_step_4(pos) in
  let a1 = val_expr_step_4(p0, a0) in
  let p1 = end_expr_step_4(p0) in
  let a2 = val_expr_step_4(p1, a1) in
  let p2 = end_expr_step_4(p1) in
  val_expr_step_4(p2, a2);

fn val_expr_4(pos:int) -> int =
  let a0 = val_mul_4(pos) in
  let p0 = end_mul_4(pos) in
  let a1 = val_expr4_4(p0, a0) in
  let p1 = end_expr4_4(p0) in
  let a2 = val_expr4_4(p1, a1) in
  let p2 = end_expr4_4(p1) in
  let a3 = val_expr4_4(p2, a2) in
  let p3 = end_expr4_4(p2) in
  val_expr4_4(p3, a3);


fn end_atom_3(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? (let ep = end_expr_4(p + 1) in
             ep < 0 ? (0 - 1) :
             (let p2 = skip_ws(ep) in
              cli_argv_byte(2, p2) == 41 ? (p2 + 1) : (0 - 1))) :
  (is_digit(c) == 1 ? scan_digits_end(p) : (0 - 1));

fn val_atom_3(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? val_expr_4(p + 1) : scan_digits_val(p);

// Unroll up to 4 unary +/- signs
fn end_prim_3(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? end_atom_3(p0) :
  (let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? end_atom_3(p1) :
   (let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? end_atom_3(p2) :
    (let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? end_atom_3(p3) : end_atom_3(p3 + 1))));

fn val_prim_3(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? val_atom_3(p0) :
  (let s0 = c0 == 45 ? 1 : 0 in
   let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? (let v = val_atom_3(p1) in s0 == 1 ? (0 - v) : v) :
   (let s1 = c1 == 45 ? (s0 ^ 1) : s0 in
    let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? (let v = val_atom_3(p2) in s1 == 1 ? (0 - v) : v) :
    (let s2 = c2 == 45 ? (s1 ^ 1) : s1 in
     let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? (let v = val_atom_3(p3) in s2 == 1 ? (0 - v) : v) :
     (let s3 = c3 == 45 ? (s2 ^ 1) : s2 in
      let v = val_atom_3(p3 + 1) in s3 == 1 ? (0 - v) : v))));

// Mul loop: up to 16 '*' factors
fn end_mul_step_3(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   cli_argv_byte(2, p) == 42 ? end_prim_3(p + 1) : p);

fn end_mul4_3(pos:int) -> int =
  let p0 = end_mul_step_3(pos) in
  let p1 = end_mul_step_3(p0) in
  let p2 = end_mul_step_3(p1) in
  end_mul_step_3(p2);

fn end_mul_3(pos:int) -> int =
  let p0 = end_prim_3(pos) in
  let p1 = end_mul4_3(p0) in
  let p2 = end_mul4_3(p1) in
  let p3 = end_mul4_3(p2) in
  end_mul4_3(p3);

fn val_mul_step_3(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  cli_argv_byte(2, p) == 42 ? (acc * val_prim_3(p + 1)) : acc;

fn val_mul4_3(pos:int, acc:int) -> int =
  let a0 = val_mul_step_3(pos, acc) in
  let p0 = end_mul_step_3(pos) in
  let a1 = val_mul_step_3(p0, a0) in
  let p1 = end_mul_step_3(p0) in
  let a2 = val_mul_step_3(p1, a1) in
  let p2 = end_mul_step_3(p1) in
  val_mul_step_3(p2, a2);

fn val_mul_3(pos:int) -> int =
  let a0 = val_prim_3(pos) in
  let p0 = end_prim_3(pos) in
  let a1 = val_mul4_3(p0, a0) in
  let p1 = end_mul4_3(p0) in
  let a2 = val_mul4_3(p1, a1) in
  let p2 = end_mul4_3(p1) in
  let a3 = val_mul4_3(p2, a2) in
  let p3 = end_mul4_3(p2) in
  val_mul4_3(p3, a3);

// Expr loop: up to 16 '+'/'-' terms
fn end_expr_step_3(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   let c = cli_argv_byte(2, p) in
   (c == 43 || c == 45) ? end_mul_3(p + 1) : p);

fn end_expr4_3(pos:int) -> int =
  let p0 = end_expr_step_3(pos) in
  let p1 = end_expr_step_3(p0) in
  let p2 = end_expr_step_3(p1) in
  end_expr_step_3(p2);

fn end_expr_3(pos:int) -> int =
  let p0 = end_mul_3(pos) in
  let p1 = end_expr4_3(p0) in
  let p2 = end_expr4_3(p1) in
  let p3 = end_expr4_3(p2) in
  end_expr4_3(p3);

fn val_expr_step_3(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 43 ? (acc + val_mul_3(p + 1)) :
  (c == 45 ? (acc - val_mul_3(p + 1)) : acc);

fn val_expr4_3(pos:int, acc:int) -> int =
  let a0 = val_expr_step_3(pos, acc) in
  let p0 = end_expr_step_3(pos) in
  let a1 = val_expr_step_3(p0, a0) in
  let p1 = end_expr_step_3(p0) in
  let a2 = val_expr_step_3(p1, a1) in
  let p2 = end_expr_step_3(p1) in
  val_expr_step_3(p2, a2);

fn val_expr_3(pos:int) -> int =
  let a0 = val_mul_3(pos) in
  let p0 = end_mul_3(pos) in
  let a1 = val_expr4_3(p0, a0) in
  let p1 = end_expr4_3(p0) in
  let a2 = val_expr4_3(p1, a1) in
  let p2 = end_expr4_3(p1) in
  let a3 = val_expr4_3(p2, a2) in
  let p3 = end_expr4_3(p2) in
  val_expr4_3(p3, a3);


fn end_atom_2(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? (let ep = end_expr_3(p + 1) in
             ep < 0 ? (0 - 1) :
             (let p2 = skip_ws(ep) in
              cli_argv_byte(2, p2) == 41 ? (p2 + 1) : (0 - 1))) :
  (is_digit(c) == 1 ? scan_digits_end(p) : (0 - 1));

fn val_atom_2(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? val_expr_3(p + 1) : scan_digits_val(p);

// Unroll up to 4 unary +/- signs
fn end_prim_2(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? end_atom_2(p0) :
  (let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? end_atom_2(p1) :
   (let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? end_atom_2(p2) :
    (let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? end_atom_2(p3) : end_atom_2(p3 + 1))));

fn val_prim_2(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? val_atom_2(p0) :
  (let s0 = c0 == 45 ? 1 : 0 in
   let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? (let v = val_atom_2(p1) in s0 == 1 ? (0 - v) : v) :
   (let s1 = c1 == 45 ? (s0 ^ 1) : s0 in
    let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? (let v = val_atom_2(p2) in s1 == 1 ? (0 - v) : v) :
    (let s2 = c2 == 45 ? (s1 ^ 1) : s1 in
     let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? (let v = val_atom_2(p3) in s2 == 1 ? (0 - v) : v) :
     (let s3 = c3 == 45 ? (s2 ^ 1) : s2 in
      let v = val_atom_2(p3 + 1) in s3 == 1 ? (0 - v) : v))));

// Mul loop: up to 16 '*' factors
fn end_mul_step_2(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   cli_argv_byte(2, p) == 42 ? end_prim_2(p + 1) : p);

fn end_mul4_2(pos:int) -> int =
  let p0 = end_mul_step_2(pos) in
  let p1 = end_mul_step_2(p0) in
  let p2 = end_mul_step_2(p1) in
  end_mul_step_2(p2);

fn end_mul_2(pos:int) -> int =
  let p0 = end_prim_2(pos) in
  let p1 = end_mul4_2(p0) in
  let p2 = end_mul4_2(p1) in
  let p3 = end_mul4_2(p2) in
  end_mul4_2(p3);

fn val_mul_step_2(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  cli_argv_byte(2, p) == 42 ? (acc * val_prim_2(p + 1)) : acc;

fn val_mul4_2(pos:int, acc:int) -> int =
  let a0 = val_mul_step_2(pos, acc) in
  let p0 = end_mul_step_2(pos) in
  let a1 = val_mul_step_2(p0, a0) in
  let p1 = end_mul_step_2(p0) in
  let a2 = val_mul_step_2(p1, a1) in
  let p2 = end_mul_step_2(p1) in
  val_mul_step_2(p2, a2);

fn val_mul_2(pos:int) -> int =
  let a0 = val_prim_2(pos) in
  let p0 = end_prim_2(pos) in
  let a1 = val_mul4_2(p0, a0) in
  let p1 = end_mul4_2(p0) in
  let a2 = val_mul4_2(p1, a1) in
  let p2 = end_mul4_2(p1) in
  let a3 = val_mul4_2(p2, a2) in
  let p3 = end_mul4_2(p2) in
  val_mul4_2(p3, a3);

// Expr loop: up to 16 '+'/'-' terms
fn end_expr_step_2(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   let c = cli_argv_byte(2, p) in
   (c == 43 || c == 45) ? end_mul_2(p + 1) : p);

fn end_expr4_2(pos:int) -> int =
  let p0 = end_expr_step_2(pos) in
  let p1 = end_expr_step_2(p0) in
  let p2 = end_expr_step_2(p1) in
  end_expr_step_2(p2);

fn end_expr_2(pos:int) -> int =
  let p0 = end_mul_2(pos) in
  let p1 = end_expr4_2(p0) in
  let p2 = end_expr4_2(p1) in
  let p3 = end_expr4_2(p2) in
  end_expr4_2(p3);

fn val_expr_step_2(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 43 ? (acc + val_mul_2(p + 1)) :
  (c == 45 ? (acc - val_mul_2(p + 1)) : acc);

fn val_expr4_2(pos:int, acc:int) -> int =
  let a0 = val_expr_step_2(pos, acc) in
  let p0 = end_expr_step_2(pos) in
  let a1 = val_expr_step_2(p0, a0) in
  let p1 = end_expr_step_2(p0) in
  let a2 = val_expr_step_2(p1, a1) in
  let p2 = end_expr_step_2(p1) in
  val_expr_step_2(p2, a2);

fn val_expr_2(pos:int) -> int =
  let a0 = val_mul_2(pos) in
  let p0 = end_mul_2(pos) in
  let a1 = val_expr4_2(p0, a0) in
  let p1 = end_expr4_2(p0) in
  let a2 = val_expr4_2(p1, a1) in
  let p2 = end_expr4_2(p1) in
  let a3 = val_expr4_2(p2, a2) in
  let p3 = end_expr4_2(p2) in
  val_expr4_2(p3, a3);


fn end_atom_1(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? (let ep = end_expr_2(p + 1) in
             ep < 0 ? (0 - 1) :
             (let p2 = skip_ws(ep) in
              cli_argv_byte(2, p2) == 41 ? (p2 + 1) : (0 - 1))) :
  (is_digit(c) == 1 ? scan_digits_end(p) : (0 - 1));

fn val_atom_1(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? val_expr_2(p + 1) : scan_digits_val(p);

// Unroll up to 4 unary +/- signs
fn end_prim_1(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? end_atom_1(p0) :
  (let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? end_atom_1(p1) :
   (let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? end_atom_1(p2) :
    (let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? end_atom_1(p3) : end_atom_1(p3 + 1))));

fn val_prim_1(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? val_atom_1(p0) :
  (let s0 = c0 == 45 ? 1 : 0 in
   let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? (let v = val_atom_1(p1) in s0 == 1 ? (0 - v) : v) :
   (let s1 = c1 == 45 ? (s0 ^ 1) : s0 in
    let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? (let v = val_atom_1(p2) in s1 == 1 ? (0 - v) : v) :
    (let s2 = c2 == 45 ? (s1 ^ 1) : s1 in
     let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? (let v = val_atom_1(p3) in s2 == 1 ? (0 - v) : v) :
     (let s3 = c3 == 45 ? (s2 ^ 1) : s2 in
      let v = val_atom_1(p3 + 1) in s3 == 1 ? (0 - v) : v))));

// Mul loop: up to 16 '*' factors
fn end_mul_step_1(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   cli_argv_byte(2, p) == 42 ? end_prim_1(p + 1) : p);

fn end_mul4_1(pos:int) -> int =
  let p0 = end_mul_step_1(pos) in
  let p1 = end_mul_step_1(p0) in
  let p2 = end_mul_step_1(p1) in
  end_mul_step_1(p2);

fn end_mul_1(pos:int) -> int =
  let p0 = end_prim_1(pos) in
  let p1 = end_mul4_1(p0) in
  let p2 = end_mul4_1(p1) in
  let p3 = end_mul4_1(p2) in
  end_mul4_1(p3);

fn val_mul_step_1(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  cli_argv_byte(2, p) == 42 ? (acc * val_prim_1(p + 1)) : acc;

fn val_mul4_1(pos:int, acc:int) -> int =
  let a0 = val_mul_step_1(pos, acc) in
  let p0 = end_mul_step_1(pos) in
  let a1 = val_mul_step_1(p0, a0) in
  let p1 = end_mul_step_1(p0) in
  let a2 = val_mul_step_1(p1, a1) in
  let p2 = end_mul_step_1(p1) in
  val_mul_step_1(p2, a2);

fn val_mul_1(pos:int) -> int =
  let a0 = val_prim_1(pos) in
  let p0 = end_prim_1(pos) in
  let a1 = val_mul4_1(p0, a0) in
  let p1 = end_mul4_1(p0) in
  let a2 = val_mul4_1(p1, a1) in
  let p2 = end_mul4_1(p1) in
  let a3 = val_mul4_1(p2, a2) in
  let p3 = end_mul4_1(p2) in
  val_mul4_1(p3, a3);

// Expr loop: up to 16 '+'/'-' terms
fn end_expr_step_1(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   let c = cli_argv_byte(2, p) in
   (c == 43 || c == 45) ? end_mul_1(p + 1) : p);

fn end_expr4_1(pos:int) -> int =
  let p0 = end_expr_step_1(pos) in
  let p1 = end_expr_step_1(p0) in
  let p2 = end_expr_step_1(p1) in
  end_expr_step_1(p2);

fn end_expr_1(pos:int) -> int =
  let p0 = end_mul_1(pos) in
  let p1 = end_expr4_1(p0) in
  let p2 = end_expr4_1(p1) in
  let p3 = end_expr4_1(p2) in
  end_expr4_1(p3);

fn val_expr_step_1(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 43 ? (acc + val_mul_1(p + 1)) :
  (c == 45 ? (acc - val_mul_1(p + 1)) : acc);

fn val_expr4_1(pos:int, acc:int) -> int =
  let a0 = val_expr_step_1(pos, acc) in
  let p0 = end_expr_step_1(pos) in
  let a1 = val_expr_step_1(p0, a0) in
  let p1 = end_expr_step_1(p0) in
  let a2 = val_expr_step_1(p1, a1) in
  let p2 = end_expr_step_1(p1) in
  val_expr_step_1(p2, a2);

fn val_expr_1(pos:int) -> int =
  let a0 = val_mul_1(pos) in
  let p0 = end_mul_1(pos) in
  let a1 = val_expr4_1(p0, a0) in
  let p1 = end_expr4_1(p0) in
  let a2 = val_expr4_1(p1, a1) in
  let p2 = end_expr4_1(p1) in
  let a3 = val_expr4_1(p2, a2) in
  let p3 = end_expr4_1(p2) in
  val_expr4_1(p3, a3);


fn end_atom_0(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? (let ep = end_expr_1(p + 1) in
             ep < 0 ? (0 - 1) :
             (let p2 = skip_ws(ep) in
              cli_argv_byte(2, p2) == 41 ? (p2 + 1) : (0 - 1))) :
  (is_digit(c) == 1 ? scan_digits_end(p) : (0 - 1));

fn val_atom_0(pos:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 40 ? val_expr_1(p + 1) : scan_digits_val(p);

// Unroll up to 4 unary +/- signs
fn end_prim_0(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? end_atom_0(p0) :
  (let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? end_atom_0(p1) :
   (let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? end_atom_0(p2) :
    (let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? end_atom_0(p3) : end_atom_0(p3 + 1))));

fn val_prim_0(pos:int) -> int =
  let p0 = skip_ws(pos) in
  let c0 = cli_argv_byte(2, p0) in
  (c0 != 43 && c0 != 45) ? val_atom_0(p0) :
  (let s0 = c0 == 45 ? 1 : 0 in
   let p1 = skip_ws(p0 + 1) in
   let c1 = cli_argv_byte(2, p1) in
   (c1 != 43 && c1 != 45) ? (let v = val_atom_0(p1) in s0 == 1 ? (0 - v) : v) :
   (let s1 = c1 == 45 ? (s0 ^ 1) : s0 in
    let p2 = skip_ws(p1 + 1) in
    let c2 = cli_argv_byte(2, p2) in
    (c2 != 43 && c2 != 45) ? (let v = val_atom_0(p2) in s1 == 1 ? (0 - v) : v) :
    (let s2 = c2 == 45 ? (s1 ^ 1) : s1 in
     let p3 = skip_ws(p2 + 1) in
     let c3 = cli_argv_byte(2, p3) in
     (c3 != 43 && c3 != 45) ? (let v = val_atom_0(p3) in s2 == 1 ? (0 - v) : v) :
     (let s3 = c3 == 45 ? (s2 ^ 1) : s2 in
      let v = val_atom_0(p3 + 1) in s3 == 1 ? (0 - v) : v))));

// Mul loop: up to 16 '*' factors
fn end_mul_step_0(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   cli_argv_byte(2, p) == 42 ? end_prim_0(p + 1) : p);

fn end_mul4_0(pos:int) -> int =
  let p0 = end_mul_step_0(pos) in
  let p1 = end_mul_step_0(p0) in
  let p2 = end_mul_step_0(p1) in
  end_mul_step_0(p2);

fn end_mul_0(pos:int) -> int =
  let p0 = end_prim_0(pos) in
  let p1 = end_mul4_0(p0) in
  let p2 = end_mul4_0(p1) in
  let p3 = end_mul4_0(p2) in
  end_mul4_0(p3);

fn val_mul_step_0(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  cli_argv_byte(2, p) == 42 ? (acc * val_prim_0(p + 1)) : acc;

fn val_mul4_0(pos:int, acc:int) -> int =
  let a0 = val_mul_step_0(pos, acc) in
  let p0 = end_mul_step_0(pos) in
  let a1 = val_mul_step_0(p0, a0) in
  let p1 = end_mul_step_0(p0) in
  let a2 = val_mul_step_0(p1, a1) in
  let p2 = end_mul_step_0(p1) in
  val_mul_step_0(p2, a2);

fn val_mul_0(pos:int) -> int =
  let a0 = val_prim_0(pos) in
  let p0 = end_prim_0(pos) in
  let a1 = val_mul4_0(p0, a0) in
  let p1 = end_mul4_0(p0) in
  let a2 = val_mul4_0(p1, a1) in
  let p2 = end_mul4_0(p1) in
  let a3 = val_mul4_0(p2, a2) in
  let p3 = end_mul4_0(p2) in
  val_mul4_0(p3, a3);

// Expr loop: up to 16 '+'/'-' terms
fn end_expr_step_0(pos:int) -> int =
  pos < 0 ? (0 - 1) :
  (let p = skip_ws(pos) in
   let c = cli_argv_byte(2, p) in
   (c == 43 || c == 45) ? end_mul_0(p + 1) : p);

fn end_expr4_0(pos:int) -> int =
  let p0 = end_expr_step_0(pos) in
  let p1 = end_expr_step_0(p0) in
  let p2 = end_expr_step_0(p1) in
  end_expr_step_0(p2);

fn end_expr_0(pos:int) -> int =
  let p0 = end_mul_0(pos) in
  let p1 = end_expr4_0(p0) in
  let p2 = end_expr4_0(p1) in
  let p3 = end_expr4_0(p2) in
  end_expr4_0(p3);

fn val_expr_step_0(pos:int, acc:int) -> int =
  let p = skip_ws(pos) in
  let c = cli_argv_byte(2, p) in
  c == 43 ? (acc + val_mul_0(p + 1)) :
  (c == 45 ? (acc - val_mul_0(p + 1)) : acc);

fn val_expr4_0(pos:int, acc:int) -> int =
  let a0 = val_expr_step_0(pos, acc) in
  let p0 = end_expr_step_0(pos) in
  let a1 = val_expr_step_0(p0, a0) in
  let p1 = end_expr_step_0(p0) in
  let a2 = val_expr_step_0(p1, a1) in
  let p2 = end_expr_step_0(p1) in
  val_expr_step_0(p2, a2);

fn val_expr_0(pos:int) -> int =
  let a0 = val_mul_0(pos) in
  let p0 = end_mul_0(pos) in
  let a1 = val_expr4_0(p0, a0) in
  let p1 = end_expr4_0(p0) in
  let a2 = val_expr4_0(p1, a1) in
  let p2 = end_expr4_0(p1) in
  let a3 = val_expr4_0(p2, a2) in
  let p3 = end_expr4_0(p2) in
  val_expr4_0(p3, a3);


effect(write, exit_group)
fn cmd_eval(d:int) -> int =
  let ep = end_expr_0(0) in
  (ep < 0 || cli_argv_byte(2, skip_ws(ep)) != 0) ?
    (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
    (let v = val_expr_0(0) in
     let w0 = put_i64(v) in
     let w1 = sys_write_byte(1, 10) in
     sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_infix(d:int) -> int =
  (is_op_or(2) == 1 ? (let w = put_op_or(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_and(2) == 1 ? (let w = put_op_and(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_eq(2) == 1 ? (let w = put_op_eq(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_ne(2) == 1 ? (let w = put_op_ne(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_lt(2) == 1 ? (let w = put_op_lt(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_lte(2) == 1 ? (let w = put_op_lte(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_gt(2) == 1 ? (let w = put_op_gt(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_gte(2) == 1 ? (let w = put_op_gte(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_add(2) == 1 ? (let w = put_op_add(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_sub(2) == 1 ? (let w = put_op_sub(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (is_op_mul(2) == 1 ? (let w = put_op_mul(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_op(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)))))))))))));

effect(write, exit_group)
fn source_lang_main(d:int) -> int =
  let argc = cli_argc() in
  (argc == 2 && is_selftest(1) == 1) ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  ((argc == 3 && is_lex(1) == 1) ? cmd_lex(0) :
   ((argc == 3 && is_eval(1) == 1) ? cmd_eval(0) :
    ((argc == 3 && is_infix(1) == 1) ? cmd_infix(0) :
     (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))));
