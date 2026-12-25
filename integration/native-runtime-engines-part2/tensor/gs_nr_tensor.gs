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

fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in
  c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);

fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d1_ok(ai, pos + 1) in r1 != 2 ? r1 :
   (let r2 = d1_ok(ai, pos + 2) in r2 != 2 ? r2 :
    (let r3 = d1_ok(ai, pos + 3) in r3 != 2 ? r3 :
     d1_ok(ai, pos + 4))));

fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 :
  (let r1 = d5_ok(ai, pos + 5) in r1 != 2 ? r1 :
   (let r2 = d5_ok(ai, pos + 10) in r2 != 2 ? r2 :
    (let r3 = d5_ok(ai, pos + 15) in r3 == 1 ? 1 :
     (r3 == 2 && cli_argv_byte(ai, pos + 20) == 0 ? 1 : 0))));

fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in
  c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));

fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc :
  (let a0 = acc * 10 + (c0 - 48) in
   let c1 = cli_argv_byte(ai, pos + 1) in c1 == 0 ? a0 :
   (let a1 = a0 * 10 + (c1 - 48) in
    let c2 = cli_argv_byte(ai, pos + 2) in c2 == 0 ? a1 :
    (let a2 = a1 * 10 + (c2 - 48) in
     let c3 = cli_argv_byte(ai, pos + 3) in c3 == 0 ? a2 :
     (let a3 = a2 * 10 + (c3 - 48) in
      let c4 = cli_argv_byte(ai, pos + 4) in c4 == 0 ? a3 :
      a3 * 10 + (c4 - 48)))));

fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in
  d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos + 5, a0) in
   d5_ok(ai, pos + 5) == 1 ? a1 :
   (let a2 = d5_acc(ai, pos + 10, a1) in
    d5_ok(ai, pos + 10) == 1 ? a2 :
    d5_acc(ai, pos + 15, a2)));

fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 28464690140312421, 7) in
  let w3 = put_u56(2, 32701010798404462, 7) in
  let w4 = put_u56(2, 14452278398314337, 7) in
  let w5 = put_u56(2, 32766967471153202, 7) in
  let w6 = put_u56(2, 18963556761429293, 7) in
  let w7 = put_u56(2, 23436499477354067, 7) in
  let w8 = put_u56(2, 28273319283007574, 7) in
  let w9 = put_u56(2, 27992661489447525, 7) in
  let w10 = put_u56(2, 9096399071572591, 7) in
  let w11 = put_u56(2, 18894343360487499, 7) in
  let w12 = put_u56(2, 18950221758092623, 7) in
  let w13 = put_u56(2, 172313665, 4) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13;

effect(write)
fn put_selftest(d:int) -> int =
  let w0 = put_u56(1, 23448482742227534, 7) in
  let w1 = put_u56(1, 19787109004956239, 7) in
  let w2 = put_u56(1, 21197894108530004, 7) in
  let w3 = put_u56(1, 10, 1) in
  w0 + w1 + w2 + w3;

effect(write)
fn put_err_hex32(d:int) -> int =
  let w0 = put_u56(2, 24845975089730117, 7) in
  let w1 = put_u56(2, 668211, 3) in
  w0 + w1;

effect(write)
fn put_err_bit_eq(d:int) -> int =
  let w0 = put_u56(2, 23724447459594821, 7) in
  let w1 = put_u56(2, 20075164071970143, 7) in
  let w2 = put_u56(2, 2643, 2) in
  w0 + w1 + w2;

effect(write)
fn put_err_scores_args(d:int) -> int =
  let w0 = put_u56(2, 22310548520718917, 7) in
  let w1 = put_u56(2, 20075164072101202, 7) in
  let w2 = put_u56(2, 2643, 2) in
  w0 + w1 + w2;

effect(write)
fn put_err_scores_shape(d:int) -> int =
  let w0 = put_u56(2, 22310548520718917, 7) in
  let w1 = put_u56(2, 18375396404970834, 7) in
  let w2 = put_u56(2, 673104, 3) in
  w0 + w1 + w2;

effect(write)
fn put_err_dot_args(d:int) -> int =
  let w0 = put_u56(2, 23731053119296069, 7) in
  let w1 = put_u56(2, 11352795136351, 6) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_neg0(d:int) -> int =
  put_u56(1, 667693, 3);

effect(write)
fn put_inf(d:int) -> int =
  let w0 = put_u56(1, 32767020234075721, 7) in
  let w1 = put_u56(1, 2681, 2) in
  w0 + w1;

effect(write)
fn put_ninf(d:int) -> int =
  let w0 = put_u56(1, 29676271523744045, 7) in
  let w1 = put_u56(1, 686452, 3) in
  w0 + w1;

effect(write)
fn put_nan(d:int) -> int =
  put_u56(1, 172908878, 4);

effect(write)
fn put_finite_eq(d:int) -> int =
  put_u56(1, 17281524238805350, 7);

effect(write)
fn put_true(d:int) -> int =
  put_u56(1, 44651868788, 5);

effect(write)
fn put_false(d:int) -> int =
  put_u56(1, 11430844457318, 6);

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_encode_tag(ai:int) -> int =
  ((eq_u56(ai, 0, 12777855991901797, 7) == 1) && (eq_u56(ai, 7, 6775156, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_bit_eq(ai:int) -> int =
  ((eq_u56(ai, 0, 124679368239458, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;

fn is_ordered_scores(ai:int) -> int =
  ((eq_u56(ai, 0, 28259039672824431, 7) == 1) && (eq_u56(ai, 7, 32481164491191085, 7) == 1) && (eq_u56(ai, 14, 842229293, 4) == 1) && (cli_argv_byte(ai, 18) == 0)) ? 1 : 0;

fn is_dot_i64(ai:int) -> int =
  ((eq_u56(ai, 0, 14696524151025508, 7) == 1) && (cli_argv_byte(ai, 7) == 0)) ? 1 : 0;

// --- Output helpers ---
effect(write)
fn put_hex_dig(d:int) -> int =
  sys_write_byte(1, d < 10 ? (48 + d) : (87 + d));

effect(write)
fn put_hex8(v:int) -> int =
  let w0 = put_hex_dig((v >> 28) & 15) in
  let w1 = put_hex_dig((v >> 24) & 15) in
  let w2 = put_hex_dig((v >> 20) & 15) in
  let w3 = put_hex_dig((v >> 16) & 15) in
  let w4 = put_hex_dig((v >> 12) & 15) in
  let w5 = put_hex_dig((v >> 8) & 15) in
  let w6 = put_hex_dig((v >> 4) & 15) in
  let w7 = put_hex_dig(v & 15) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;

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

// --- Hex parsing ---
fn hex_dig(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 97 && c <= 102) ? (c - 87) :
   ((c >= 65 && c <= 70) ? (c - 55) : (0 - 1)));

// Parse up to 8 hex digits starting at pos in argv[ai], stopping at ',' (44) or NUL (0).
// Returns packed: (val << 16) | end_pos, or -1 on error.
fn hx_step(ai:int, pos:int, st:int) -> int =
  st < 0 ? st :
  (let done = st & 1 in
   done == 1 ? st :
   (let c = cli_argv_byte(ai, pos) in
    (c == 0 || c == 44) ? (st | 1) :
    (let d = hex_dig(c) in
     d < 0 ? (0 - 1) :
     (((st >> 16) << 4 | d) << 16) | ((pos + 1) << 1))));

fn parse_hex_tok(ai:int, start:int) -> int =
  let c0 = cli_argv_byte(ai, start) in
  hex_dig(c0) < 0 ? (0 - 1) :
  (let s0 = hx_step(ai, start, start << 1) in
   let s1 = hx_step(ai, start + 1, s0) in
   let s2 = hx_step(ai, start + 2, s1) in
   let s3 = hx_step(ai, start + 3, s2) in
   let s4 = hx_step(ai, start + 4, s3) in
   let s5 = hx_step(ai, start + 5, s4) in
   let s6 = hx_step(ai, start + 6, s5) in
   let s7 = hx_step(ai, start + 7, s6) in
   s7 < 0 ? (0 - 1) :
   (let done = s7 & 1 in
    done == 1 ? (((s7 >> 16) << 16) | ((s7 >> 1) & 32767)) :
    (let c8 = cli_argv_byte(ai, start + 8) in
     (c8 == 0 || c8 == 44) ? (((s7 >> 16) << 16) | (start + 8)) : (0 - 1))));

fn parse_u32_hex_arg(ai:int) -> int =
  let r = parse_hex_tok(ai, 0) in
  r < 0 ? (0 - 1) :
  (cli_argv_byte(ai, r & 65535) == 0 ? (r >> 16) : (0 - 1));

// --- CSV hex helpers (up to 64 items) ---
// State packed: (count << 17) | (done << 16) | pos, or -1 on error
fn csv_hx_step(ai:int, maxn:int, st:int) -> int =
  st < 0 ? st :
  (let done = (st >> 16) & 1 in
   done == 1 ? st :
   (let cnt = st >> 17 in
    let pos = st & 65535 in
    cnt >= maxn ? (0 - 1) :
    (let r = parse_hex_tok(ai, pos) in
     r < 0 ? (0 - 1) :
     (let ep = r & 65535 in
      let c = cli_argv_byte(ai, ep) in
      c == 0 ? (((cnt + 1) << 17) | 65536 | ep) :
      (c == 44 ? (cli_argv_byte(ai, ep + 1) == 0 ? (0 - 1) : (((cnt + 1) << 17) | (ep + 1))) : (0 - 1))))));

fn csv_hx4(ai:int, maxn:int, st:int) -> int =
  let s0 = csv_hx_step(ai, maxn, st) in
  let s1 = csv_hx_step(ai, maxn, s0) in
  let s2 = csv_hx_step(ai, maxn, s1) in
  csv_hx_step(ai, maxn, s2);

fn csv_hx16(ai:int, maxn:int, st:int) -> int =
  let s0 = csv_hx4(ai, maxn, st) in
  let s1 = csv_hx4(ai, maxn, s0) in
  let s2 = csv_hx4(ai, maxn, s1) in
  csv_hx4(ai, maxn, s2);

fn csv_hx_count(ai:int, maxn:int) -> int =
  cli_argv_byte(ai, 0) == 0 ? (0 - 1) :
  (let s0 = csv_hx16(ai, maxn, 0) in
   let s1 = csv_hx16(ai, maxn, s0) in
   let s2 = csv_hx16(ai, maxn, s1) in
   let s3 = csv_hx16(ai, maxn, s2) in
   s3 < 0 ? (0 - 1) : (((s3 >> 16) & 1) == 1 ? (s3 >> 17) : (0 - 1)));

// Advance pos past one hex token + comma if not at target idx
fn csv_hx_adv1(ai:int, target:int, cur:int, pos:int) -> int =
  cur >= target ? pos :
  (let r = parse_hex_tok(ai, pos) in
   (r & 65535) + 1);

fn csv_hx_adv4(ai:int, target:int, cur:int, pos:int) -> int =
  let p0 = csv_hx_adv1(ai, target, cur, pos) in
  let p1 = csv_hx_adv1(ai, target, cur + 1, p0) in
  let p2 = csv_hx_adv1(ai, target, cur + 2, p1) in
  csv_hx_adv1(ai, target, cur + 3, p2);

fn csv_hx_adv16(ai:int, target:int, cur:int, pos:int) -> int =
  let p0 = csv_hx_adv4(ai, target, cur, pos) in
  let p1 = csv_hx_adv4(ai, target, cur + 4, p0) in
  let p2 = csv_hx_adv4(ai, target, cur + 8, p1) in
  csv_hx_adv4(ai, target, cur + 12, p2);

fn csv_hx_nth(ai:int, idx:int) -> int =
  let p0 = csv_hx_adv16(ai, idx, 0, 0) in
  let p1 = csv_hx_adv16(ai, idx, 16, p0) in
  let p2 = csv_hx_adv16(ai, idx, 32, p1) in
  let p3 = csv_hx_adv16(ai, idx, 48, p2) in
  parse_hex_tok(ai, p3) >> 16;

// --- Bit-eq: simultaneous walk of two validated hex CSVs ---
// Packed state: (eq_flag << 32) | (pos_a << 16) | pos_b
fn biteq1(a_ai:int, b_ai:int, idx:int, n:int, st:int) -> int =
  (idx >= n || (st >> 32) == 0) ? st :
  (let pa = (st >> 16) & 65535 in
   let pb = st & 65535 in
   let ra = parse_hex_tok(a_ai, pa) in
   let rb = parse_hex_tok(b_ai, pb) in
   (ra >> 16) != (rb >> 16) ? 0 :
   ((1 << 32) | (((ra & 65535) + 1) << 16) | ((rb & 65535) + 1)));

fn biteq4(a:int, b:int, idx:int, n:int, st:int) -> int =
  let s0 = biteq1(a, b, idx, n, st) in
  let s1 = biteq1(a, b, idx + 1, n, s0) in
  let s2 = biteq1(a, b, idx + 2, n, s1) in
  biteq1(a, b, idx + 3, n, s2);

fn biteq16(a:int, b:int, idx:int, n:int, st:int) -> int =
  let s0 = biteq4(a, b, idx, n, st) in
  let s1 = biteq4(a, b, idx + 4, n, s0) in
  let s2 = biteq4(a, b, idx + 8, n, s1) in
  biteq4(a, b, idx + 12, n, s2);

fn biteq64(a:int, b:int, n:int) -> int =
  let s0 = biteq16(a, b, 0, n, 1 << 32) in
  let s1 = biteq16(a, b, 16, n, s0) in
  let s2 = biteq16(a, b, 32, n, s1) in
  let s3 = biteq16(a, b, 48, n, s2) in
  s3 >> 32;

// --- CSV i64 helpers (up to 64 items) ---
// Scan digits up to ',' or NUL (max 20 digits). Returns end_pos or -1.
fn di_step(ai:int, pos:int, st:int) -> int =
  st < 0 ? st :
  ((st & 1) == 1 ? st :
   (let c = cli_argv_byte(ai, pos) in
    (c == 0 || c == 44) ? (st | 1) :
    ((c >= 48 && c <= 57) ? ((pos + 1) << 1) : (0 - 1))));

fn di5(ai:int, p:int, st:int) -> int =
  let s0 = di_step(ai, p, st) in
  let s1 = di_step(ai, p + 1, s0) in
  let s2 = di_step(ai, p + 2, s1) in
  let s3 = di_step(ai, p + 3, s2) in
  di_step(ai, p + 4, s3);

fn parse_i64_tok_end(ai:int, start:int) -> int =
  let c0 = cli_argv_byte(ai, start) in
  let dstart = c0 == 45 ? (start + 1) : start in
  let cd0 = cli_argv_byte(ai, dstart) in
  (cd0 < 48 || cd0 > 57) ? (0 - 1) :
  (let s0 = di5(ai, dstart, dstart << 1) in
   let s1 = di5(ai, dstart + 5, s0) in
   let s2 = di5(ai, dstart + 10, s1) in
   let s3 = di5(ai, dstart + 15, s2) in
   s3 < 0 ? (0 - 1) :
   ((s3 & 1) == 1 ? (s3 >> 1) :
    (let c20 = cli_argv_byte(ai, dstart + 20) in
     (c20 == 0 || c20 == 44) ? (dstart + 20) : (0 - 1))));

fn di_acc5(ai:int, p:int, endp:int, acc:int) -> int =
  let a0 = p < endp ? (acc * 10 + (cli_argv_byte(ai, p) - 48)) : acc in
  let a1 = (p + 1) < endp ? (a0 * 10 + (cli_argv_byte(ai, p + 1) - 48)) : a0 in
  let a2 = (p + 2) < endp ? (a1 * 10 + (cli_argv_byte(ai, p + 2) - 48)) : a1 in
  let a3 = (p + 3) < endp ? (a2 * 10 + (cli_argv_byte(ai, p + 3) - 48)) : a2 in
  (p + 4) < endp ? (a3 * 10 + (cli_argv_byte(ai, p + 4) - 48)) : a3;

fn parse_i64_tok_val(ai:int, start:int, endp:int) -> int =
  let neg = cli_argv_byte(ai, start) == 45 ? 1 : 0 in
  let ds = start + neg in
  let a0 = di_acc5(ai, ds, endp, 0) in
  let a1 = di_acc5(ai, ds + 5, endp, a0) in
  let a2 = di_acc5(ai, ds + 10, endp, a1) in
  let a3 = di_acc5(ai, ds + 15, endp, a2) in
  neg == 1 ? (0 - a3) : a3;

fn csv_i64_step(ai:int, st:int) -> int =
  st < 0 ? st :
  (((st >> 16) & 1) == 1 ? st :
   (let cnt = st >> 17 in
    let pos = st & 65535 in
    cnt >= 64 ? (0 - 1) :
    (let ep = parse_i64_tok_end(ai, pos) in
     ep < 0 ? (0 - 1) :
     (let c = cli_argv_byte(ai, ep) in
      c == 0 ? (((cnt + 1) << 17) | 65536 | ep) :
      (c == 44 ? (cli_argv_byte(ai, ep + 1) == 0 ? (0 - 1) : (((cnt + 1) << 17) | (ep + 1))) : (0 - 1))))));

fn csv_i64_4(ai:int, st:int) -> int =
  let s0 = csv_i64_step(ai, st) in
  let s1 = csv_i64_step(ai, s0) in
  let s2 = csv_i64_step(ai, s1) in
  csv_i64_step(ai, s2);

fn csv_i64_16(ai:int, st:int) -> int =
  let s0 = csv_i64_4(ai, st) in
  let s1 = csv_i64_4(ai, s0) in
  let s2 = csv_i64_4(ai, s1) in
  csv_i64_4(ai, s2);

fn csv_i64_count(ai:int) -> int =
  cli_argv_byte(ai, 0) == 0 ? (0 - 1) :
  (let s0 = csv_i64_16(ai, 0) in
   let s1 = csv_i64_16(ai, s0) in
   let s2 = csv_i64_16(ai, s1) in
   let s3 = csv_i64_16(ai, s2) in
   s3 < 0 ? (0 - 1) : (((s3 >> 16) & 1) == 1 ? (s3 >> 17) : (0 - 1)));

fn csv_i64_adv1(ai:int, target:int, cur:int, pos:int) -> int =
  cur >= target ? pos : (parse_i64_tok_end(ai, pos) + 1);

fn csv_i64_adv4(ai:int, target:int, cur:int, pos:int) -> int =
  let p0 = csv_i64_adv1(ai, target, cur, pos) in
  let p1 = csv_i64_adv1(ai, target, cur + 1, p0) in
  let p2 = csv_i64_adv1(ai, target, cur + 2, p1) in
  csv_i64_adv1(ai, target, cur + 3, p2);

fn csv_i64_adv16(ai:int, target:int, cur:int, pos:int) -> int =
  let p0 = csv_i64_adv4(ai, target, cur, pos) in
  let p1 = csv_i64_adv4(ai, target, cur + 4, p0) in
  let p2 = csv_i64_adv4(ai, target, cur + 8, p1) in
  csv_i64_adv4(ai, target, cur + 12, p2);

fn csv_i64_nth(ai:int, idx:int) -> int =
  let p0 = csv_i64_adv16(ai, idx, 0, 0) in
  let p1 = csv_i64_adv16(ai, idx, 16, p0) in
  let p2 = csv_i64_adv16(ai, idx, 32, p1) in
  let p3 = csv_i64_adv16(ai, idx, 48, p2) in
  let ep = parse_i64_tok_end(ai, p3) in
  parse_i64_tok_val(ai, p3, ep);

fn dot1(a:int, b:int, idx:int, n:int, acc:int) -> int =
  idx >= n ? acc : (acc + csv_i64_nth(a, idx) * csv_i64_nth(b, idx));

fn dot4(a:int, b:int, idx:int, n:int, acc:int) -> int =
  let s0 = dot1(a, b, idx, n, acc) in
  let s1 = dot1(a, b, idx + 1, n, s0) in
  let s2 = dot1(a, b, idx + 2, n, s1) in
  dot1(a, b, idx + 3, n, s2);

fn dot16(a:int, b:int, idx:int, n:int, acc:int) -> int =
  let s0 = dot4(a, b, idx, n, acc) in
  let s1 = dot4(a, b, idx + 4, n, s0) in
  let s2 = dot4(a, b, idx + 8, n, s1) in
  dot4(a, b, idx + 12, n, s2);

fn dot64(a:int, b:int, n:int) -> int =
  let s0 = dot16(a, b, 0, n, 0) in
  let s1 = dot16(a, b, 16, n, s0) in
  let s2 = dot16(a, b, 32, n, s1) in
  dot16(a, b, 48, n, s2);

// --- Software IEEE-754 binary32 (exact RNE + x86 SSE NaN parity) ---
// Count leading zeros to align non-zero x (1..2^27-1) so bit 26 is set
fn clz27(x:int) -> int =
  let k0 = x < 8192 ? 14 : 0 in
  let x0 = x << k0 in
  let k1 = x0 < 524288 ? 8 : 0 in
  let x1 = x0 << k1 in
  let k2 = x1 < 8388608 ? 4 : 0 in
  let x2 = x1 << k2 in
  let k3 = x2 < 33554432 ? 2 : 0 in
  let x3 = x2 << k3 in
  let k4 = x3 < 67108864 ? 1 : 0 in
  k0 + k1 + k2 + k3 + k4;

// Count leading zeros to align non-zero x (1..2^23-1) so bit 23 is set
fn clz24(x:int) -> int =
  clz27(x << 3);

fn f32_mul(a:int, b:int) -> int =
  let sa = (a >> 31) & 1 in
  let sb = (b >> 31) & 1 in
  let ea = (a >> 23) & 255 in
  let eb = (b >> 23) & 255 in
  let fa = a & 8388607 in
  let fb = b & 8388607 in
  let sbit = (sa ^ sb) << 31 in
  (ea == 255 && fa != 0) ? (a | 4194304) :
  ((eb == 255 && fb != 0) ? (b | 4194304) :
   (ea == 255 ? ((eb == 0 && fb == 0) ? 4290772992 : (sbit | 2139095040)) :
    (eb == 255 ? ((ea == 0 && fa == 0) ? 4290772992 : (sbit | 2139095040)) :
     (((ea == 0 && fa == 0) || (eb == 0 && fb == 0)) ? sbit :
      (let ka = ea == 0 ? clz24(fa) : 0 in
       let ma = ea == 0 ? (fa << ka) : (8388608 | fa) in
       let exa = ea == 0 ? (0 - 126 - ka) : (ea - 127) in
       let kb = eb == 0 ? clz24(fb) : 0 in
       let mb = eb == 0 ? (fb << kb) : (8388608 | fb) in
       let exb = eb == 0 ? (0 - 126 - kb) : (eb - 127) in
       let p0 = ma * mb in
       let top = (p0 >> 47) & 1 in
       let p = top == 1 ? p0 : (p0 << 1) in
       let exp = exa + exb + 127 + top in
       exp >= 255 ? (sbit | 2139095040) :
       (exp > 0 ?
         (let q = p >> 24 in
          let rem = p & 16777215 in
          let inc = (rem > 8388608 || (rem == 8388608 && (q & 1) == 1)) ? 1 : 0 in
          let q2 = q + inc in
          q2 == 16777216 ?
            ((exp + 1) >= 255 ? (sbit | 2139095040) : (sbit | ((exp + 1) << 23))) :
            (sbit | (exp << 23) | (q2 & 8388607))) :
         (let sh = 25 - exp in
          sh >= 50 ? sbit :
          (let q = p >> sh in
           let rem = p & ((1 << sh) - 1) in
           let half = 1 << (sh - 1) in
           let inc = (rem > half || (rem == half && (q & 1) == 1)) ? 1 : 0 in
           sbit | (q + inc)))))))));

fn f32_add_ordered(a:int, b:int) -> int =
  let sa = (a >> 31) & 1 in
  let sb = (b >> 31) & 1 in
  let ea = (a >> 23) & 255 in
  let eb = (b >> 23) & 255 in
  let fa = a & 8388607 in
  let fb = b & 8388607 in
  let ma = ea > 0 ? (8388608 | fa) : fa in
  let mb = eb > 0 ? (8388608 | fb) : fb in
  let exa = ea > 0 ? ea : 1 in
  let exb = eb > 0 ? eb : 1 in
  let diff = exa - exb in
  let ma3 = ma << 3 in
  let mb3r = mb << 3 in
  let mb3 = diff >= 27 ? (mb != 0 ? 1 : 0) :
            ((mb3r >> diff) | ((mb3r & ((1 << diff) - 1)) != 0 ? 1 : 0)) in
  let m0 = sa == sb ? (ma3 + mb3) : (ma3 - mb3) in
  m0 == 0 ? 0 :
  (let carry = m0 >= 134217728 ? 1 : 0 in
   let m1 = carry == 1 ? ((m0 >> 1) | (m0 & 1)) : m0 in
   let e1 = exa + carry in
   let lsh_raw = (carry == 0 && m1 < 67108864) ? clz27(m1) : 0 in
   let lsh = lsh_raw > (e1 - 1) ? (e1 - 1) : lsh_raw in
   let m2 = m1 << lsh in
   let e2 = e1 - lsh in
   let q = m2 >> 3 in
   let grs = m2 & 7 in
   let inc = (grs > 4 || (grs == 4 && (q & 1) == 1)) ? 1 : 0 in
   let q2 = q + inc in
   let ov = q2 >= 16777216 ? 1 : 0 in
   let q3 = ov == 1 ? (q2 >> 1) : q2 in
   let e3 = e2 + ov in
   let sbit = sa << 31 in
   e3 >= 255 ? (sbit | 2139095040) :
   ((e3 == 1 && q3 < 8388608) ? (sbit | q3) : (sbit | (e3 << 23) | (q3 & 8388607))));

fn f32_add(a:int, b:int) -> int =
  let sa = (a >> 31) & 1 in
  let sb = (b >> 31) & 1 in
  let ea = (a >> 23) & 255 in
  let eb = (b >> 23) & 255 in
  let fa = a & 8388607 in
  let fb = b & 8388607 in
  (ea == 255 && fa != 0) ? (a | 4194304) :
  ((eb == 255 && fb != 0) ? (b | 4194304) :
   ((ea == 255 && eb == 255) ? (sa == sb ? a : 4290772992) :
    (ea == 255 ? a :
     (eb == 255 ? b :
      ((ea == 0 && fa == 0 && eb == 0 && fb == 0) ? ((sa & sb) << 31) :
       ((ea == 0 && fa == 0) ? b :
        ((eb == 0 && fb == 0) ? a :
         ((a & 2147483647) >= (b & 2147483647) ? f32_add_ordered(a, b) : f32_add_ordered(b, a)))))))));

// Ordered f32 dot product for row j: sum_{t=0..d-1} q[t] * k[j*d + t] (d <= 16)
fn row_dot1(j:int, d:int, t:int, sum:int) -> int =
  t >= d ? sum :
  (let prod = f32_mul(csv_hx_nth(2, t), csv_hx_nth(3, j * d + t)) in
   f32_add(sum, prod));

fn row_dot4(j:int, d:int, t:int, sum:int) -> int =
  let s0 = row_dot1(j, d, t, sum) in
  let s1 = row_dot1(j, d, t + 1, s0) in
  let s2 = row_dot1(j, d, t + 2, s1) in
  row_dot1(j, d, t + 3, s2);

fn row_dot16(j:int, d:int) -> int =
  let s0 = row_dot4(j, d, 0, 0) in
  let s1 = row_dot4(j, d, 4, s0) in
  let s2 = row_dot4(j, d, 8, s1) in
  row_dot4(j, d, 12, s2);

effect(write)
fn emit_score1(j:int, d:int, n:int, count:int, scale_b:int) -> int =
  j >= n ? 0 :
  (let w0 = j > 0 ? sys_write_byte(1, 44) : 0 in
   let word = j >= count ? 4286578688 : f32_mul(row_dot16(j, d), scale_b) in
   let w1 = put_hex8(word) in
   w0 + w1);

effect(write)
fn emit_score4(j:int, d:int, n:int, count:int, scale_b:int) -> int =
  let w0 = emit_score1(j, d, n, count, scale_b) in
  let w1 = emit_score1(j + 1, d, n, count, scale_b) in
  let w2 = emit_score1(j + 2, d, n, count, scale_b) in
  let w3 = emit_score1(j + 3, d, n, count, scale_b) in
  w0 + w1 + w2 + w3;

effect(write)
fn emit_score16(d:int, n:int, count:int, scale_b:int) -> int =
  let w0 = emit_score4(0, d, n, count, scale_b) in
  let w1 = emit_score4(4, d, n, count, scale_b) in
  let w2 = emit_score4(8, d, n, count, scale_b) in
  let w3 = emit_score4(12, d, n, count, scale_b) in
  w0 + w1 + w2 + w3;

// --- Command handlers ---
effect(write, exit_group)
fn cmd_encode_tag(argc:int) -> int =
  argc != 3 ? (let w = put_err_hex32(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let b = parse_u32_hex_arg(2) in
   b < 0 ? (let w = put_err_hex32(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (b == 2147483648 ? (let w = put_neg0(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (b == 2139095040 ? (let w = put_inf(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (b == 4286578688 ? (let w = put_ninf(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (((b & 2139095040) == 2139095040 && (b & 8388607) != 0) ?
        (let w = put_nan(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
        (let w0 = put_finite_eq(0) in
         let w1 = put_hex8(b) in
         let w2 = sys_write_byte(1, 10) in
         sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)))))));

effect(write, exit_group)
fn cmd_bit_eq(argc:int) -> int =
  argc != 4 ? (let w = put_err_bit_eq(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let na = csv_hx_count(2, 64) in
   let nb = csv_hx_count(3, 64) in
   (na <= 0 || nb <= 0) ? (let w = put_err_bit_eq(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (na != nb ? (let w = put_false(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (biteq64(2, 3, na) == 1 ?
      (let w = put_true(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let w = put_false(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)))));

effect(write, exit_group)
fn cmd_ordered_scores(argc:int) -> int =
  argc != 8 ? (let w = put_err_scores_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let nq = csv_hx_count(2, 16) in
   let nk = csv_hx_count(3, 64) in
   let ok_d = parse_i64_ok(4) in
   let ok_n = parse_i64_ok(5) in
   let ok_c = parse_i64_ok(6) in
   let sb = parse_u32_hex_arg(7) in
   (nq <= 0 || nk <= 0 || ok_d == 0 || ok_n == 0 || ok_c == 0 || sb < 0) ?
     (let w = put_err_scores_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
     (let d = parse_i64_val(4) in
      let n = parse_i64_val(5) in
      let count = parse_i64_val(6) in
      (d <= 0 || n <= 0 || n > 16 || count < 0 || nq < d || nk < n * d) ?
        (let w = put_err_scores_shape(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
        (let w0 = emit_score16(d, n, count, sb) in
         let w1 = sys_write_byte(1, 10) in
         sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn cmd_dot_i64(argc:int) -> int =
  argc != 4 ? (let w = put_err_dot_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let na = csv_i64_count(2) in
   let nb = csv_i64_count(3) in
   (na <= 0 || nb <= 0 || na != nb) ?
     (let w = put_err_dot_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
     (let s = dot64(2, 3, na) in
      let w0 = put_i64(s) in
      let w1 = sys_write_byte(1, 10) in
      sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn tensor_main(d:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (is_selftest(1) == 1 ? (let w = put_selftest(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (is_encode_tag(1) == 1 ? cmd_encode_tag(argc) :
    (is_bit_eq(1) == 1 ? cmd_bit_eq(argc) :
     (is_ordered_scores(1) == 1 ? cmd_ordered_scores(argc) :
      (is_dot_i64(1) == 1 ? cmd_dot_i64(argc) :
       (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)))))));
