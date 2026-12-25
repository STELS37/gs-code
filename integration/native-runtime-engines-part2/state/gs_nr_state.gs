// Pure-GS Zero-Libc Native Runtime Engine: state (W1.5 CLI)
// Byte-for-byte CLI parity replacement for gs_nr_state.c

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

// CSV i64 scanner over argv[ai] (token len <= 31, max 128 items)
fn csv_sep1(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in (c == 0 || c == 44) ? pos : (0 - 2);

fn csv_sep4(ai:int, pos:int) -> int =
  let r0 = csv_sep1(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep1(ai, pos + 1) in r1 != (0 - 2) ? r1 :
   (let r2 = csv_sep1(ai, pos + 2) in r2 != (0 - 2) ? r2 :
    csv_sep1(ai, pos + 3)));

fn csv_sep16(ai:int, pos:int) -> int =
  let r0 = csv_sep4(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep4(ai, pos + 4) in r1 != (0 - 2) ? r1 :
   (let r2 = csv_sep4(ai, pos + 8) in r2 != (0 - 2) ? r2 :
    csv_sep4(ai, pos + 12)));

fn csv_sep32(ai:int, pos:int) -> int =
  let r0 = csv_sep16(ai, pos) in r0 != (0 - 2) ? r0 :
  (let r1 = csv_sep16(ai, pos + 16) in r1 != (0 - 2) ? r1 : (0 - 1));

fn tok_d1_ok(ai:int, pos:int, lim:int) -> int =
  pos >= lim ? 1 :
  (let c = cli_argv_byte(ai, pos) in (c >= 48 && c <= 57) ? 1 : 0);

fn tok_d5_ok(ai:int, pos:int, lim:int) -> int =
  pos >= lim ? 1 :
  ((tok_d1_ok(ai, pos, lim) == 1 && tok_d1_ok(ai, pos + 1, lim) == 1 &&
    tok_d1_ok(ai, pos + 2, lim) == 1 && tok_d1_ok(ai, pos + 3, lim) == 1 &&
    tok_d1_ok(ai, pos + 4, lim) == 1) ? 1 : 0);

fn tok_i64_ok(ai:int, pos:int, lim:int) -> int =
  (lim <= pos || lim - pos > 31) ? 0 :
  (let neg = cli_argv_byte(ai, pos) == 45 ? 1 : 0 in
   let st = pos + neg in
   lim <= st ? 0 :
   ((tok_d5_ok(ai, st, lim) == 1 && tok_d5_ok(ai, st + 5, lim) == 1 &&
     tok_d5_ok(ai, st + 10, lim) == 1 && tok_d5_ok(ai, st + 15, lim) == 1 &&
     tok_d5_ok(ai, st + 20, lim) == 1 && tok_d5_ok(ai, st + 25, lim) == 1 &&
     tok_d1_ok(ai, st + 30, lim) == 1) ? 1 : 0));

fn tok_d1_acc(ai:int, pos:int, lim:int, acc:int) -> int =
  pos >= lim ? acc : acc * 10 + (cli_argv_byte(ai, pos) - 48);

fn tok_d5_acc(ai:int, pos:int, lim:int, acc:int) -> int =
  pos >= lim ? acc :
  (let a0 = tok_d1_acc(ai, pos, lim, acc) in
   let a1 = tok_d1_acc(ai, pos + 1, lim, a0) in
   let a2 = tok_d1_acc(ai, pos + 2, lim, a1) in
   let a3 = tok_d1_acc(ai, pos + 3, lim, a2) in
   tok_d1_acc(ai, pos + 4, lim, a3));

fn tok_i64_val(ai:int, pos:int, lim:int) -> int =
  let neg = cli_argv_byte(ai, pos) == 45 ? 1 : 0 in
  let st = pos + neg in
  let a0 = tok_d5_acc(ai, st, lim, 0) in
  let a1 = tok_d5_acc(ai, st + 5, lim, a0) in
  let a2 = tok_d5_acc(ai, st + 10, lim, a1) in
  let a3 = tok_d5_acc(ai, st + 15, lim, a2) in
  let a4 = tok_d5_acc(ai, st + 20, lim, a3) in
  let a5 = tok_d5_acc(ai, st + 25, lim, a4) in
  let a6 = tok_d1_acc(ai, st + 30, lim, a5) in
  neg == 1 ? (0 - a6) : a6;

// CSV state: pos[0:14] | cnt[14:24] | status[24:26] (0=run, 1=done, 2=err) | target_pos[26:40] | target_end[40:54]
fn csv_pack(pos:int, cnt:int, st:int, tp:int, te:int) -> int =
  (pos & 16383) | ((cnt & 1023) << 14) | ((st & 3) << 24) |
  ((tp & 16383) << 26) | ((te & 16383) << 40);

fn csv_step1(ai:int, idx:int, s:int) -> int =
  let st = (s >> 24) & 3 in
  st != 0 ? s :
  (let pos = s & 16383 in
   let cnt = (s >> 14) & 1023 in
   let tp = (s >> 26) & 16383 in
   let te = (s >> 40) & 16383 in
   cli_argv_byte(ai, pos) == 0 ? (cnt == 0 ? csv_pack(pos, cnt, 2, tp, te) : csv_pack(pos, cnt, 1, tp, te)) :
   cnt >= 128 ? csv_pack(pos, cnt, 2, tp, te) :
   (let end = csv_sep32(ai, pos) in
    (end < 0 || tok_i64_ok(ai, pos, end) == 0) ? csv_pack(pos, cnt, 2, tp, te) :
    (let sep = cli_argv_byte(ai, end) in
     let ntp = cnt == idx ? pos : tp in
     let nte = cnt == idx ? end : te in
     sep == 44 ?
       (cli_argv_byte(ai, end + 1) == 0 ? csv_pack(end + 1, cnt + 1, 2, ntp, nte) :
        csv_pack(end + 1, cnt + 1, 0, ntp, nte)) :
       csv_pack(end, cnt + 1, 1, ntp, nte))));

fn csv_step4(ai:int, idx:int, s:int) -> int =
  csv_step1(ai, idx, csv_step1(ai, idx, csv_step1(ai, idx, csv_step1(ai, idx, s))));

fn csv_step16(ai:int, idx:int, s:int) -> int =
  csv_step4(ai, idx, csv_step4(ai, idx, csv_step4(ai, idx, csv_step4(ai, idx, s))));

fn csv_step64(ai:int, idx:int, s:int) -> int =
  csv_step16(ai, idx, csv_step16(ai, idx, csv_step16(ai, idx, csv_step16(ai, idx, s))));

fn csv_scan128(ai:int, idx:int) -> int =
  let s0 = csv_step64(ai, idx, 0) in
  let s1 = csv_step64(ai, idx, s0) in
  csv_step1(ai, idx, s1);

effect(write)
fn put_usage(d:int) -> int =
  let w0 = put_u56(2, 9071268477358933, 7) in
  let w1 = put_u56(2, 32763713042984237, 7) in
  let w2 = put_u56(2, 32405339814261605, 7) in
  let w3 = put_u56(2, 31352769041424744, 7) in
  let w4 = put_u56(2, 9078806902039406, 7) in
  let w5 = put_u56(2, 27417916416467010, 7) in
  let w6 = put_u56(2, 18331497709528432, 7) in
  let w7 = put_u56(2, 31352713587474976, 7) in
  let w8 = put_u56(2, 30787898297315951, 7) in
  let w9 = put_u56(2, 9143677597283173, 7) in
  let w10 = put_u56(2, 32777736144447858, 7) in
  let w11 = put_u56(2, 24805327247536229, 7) in
  let w12 = put_u56(2, 678176, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12;

effect(write)
fn put_selftest_ok(d:int) -> int =
  let w0 = put_u56(1, 23715728475509326, 7) in
  let w1 = put_u56(1, 23721191438245701, 7) in
  let w2 = put_u56(1, 2897554040968005, 7) in
  w0 + w1 + w2;

effect(write)
fn put_err_shape(d:int) -> int =
  let w0 = put_u56(2, 18375396404908613, 7) in
  let w1 = put_u56(2, 673104, 3) in
  w0 + w1;

effect(write)
fn put_err_shape_neg(d:int) -> int =
  let w0 = put_u56(2, 18375396404908613, 7) in
  let w1 = put_u56(2, 2893112760288592, 7) in
  w0 + w1;

effect(write)
fn put_err_shape_range(d:int) -> int =
  let w0 = put_u56(2, 18375396404908613, 7) in
  let w1 = put_u56(2, 20070765808272720, 7) in
  let w2 = put_u56(2, 2629, 2) in
  w0 + w1 + w2;

effect(write)
fn put_err_width(d:int) -> int =
  let w0 = put_u56(2, 19220938026537541, 7) in
  let w1 = put_u56(2, 673876, 3) in
  w0 + w1;

effect(write)
fn put_err_caps(d:int) -> int =
  let w0 = put_u56(2, 22589755754697285, 7) in
  let w1 = put_u56(2, 2643, 2) in
  w0 + w1;

effect(write)
fn put_err_bounds(d:int) -> int =
  let w0 = put_u56(2, 24012519506072133, 7) in
  let w1 = put_u56(2, 173229134, 4) in
  w0 + w1;

effect(write)
fn put_err_ring_args(d:int) -> int =
  let w0 = put_u56(2, 22035666318807621, 7) in
  let w1 = put_u56(2, 2906315554905927, 7) in
  w0 + w1;

effect(write)
fn put_err_ring_x(d:int) -> int =
  let w0 = put_u56(2, 22035666318807621, 7) in
  let w1 = put_u56(2, 173563719, 4) in
  w0 + w1;

effect(write)
fn put_err_ring_arity(d:int) -> int =
  let w0 = put_u56(2, 22035666318807621, 7) in
  let w1 = put_u56(2, 25143946816610119, 7) in
  let w2 = put_u56(2, 10, 1) in
  w0 + w1 + w2;

effect(write)
fn put_err_ring_y(d:int) -> int =
  let w0 = put_u56(2, 22035666318807621, 7) in
  let w1 = put_u56(2, 173629255, 4) in
  w0 + w1;

effect(write)
fn put_err_ring_op(d:int) -> int =
  let w0 = put_u56(2, 22035666318807621, 7) in
  let w1 = put_u56(2, 44297051975, 5) in
  w0 + w1;

effect(write)
fn put_err_ints_get(d:int) -> int =
  let w0 = put_u56(2, 23729975082504773, 7) in
  let w1 = put_u56(2, 11357055835987, 6) in
  w0 + w1;

effect(write)
fn put_err_cmd(d:int) -> int =
  let w0 = put_u56(2, 19225250173702725, 7) in
  let w1 = put_u56(2, 10, 1) in
  w0 + w1;

effect(write)
fn put_width_eq(d:int) -> int =
  put_u56(1, 67518838630775, 6);

effect(write)
fn put_valid_true(d:int) -> int =
  let w0 = put_u56(1, 17280377532020256, 7) in
  let w1 = put_u56(1, 44651868788, 5) in
  w0 + w1;

effect(write)
fn put_valid_false(d:int) -> int =
  let w0 = put_u56(1, 17280377532020256, 7) in
  let w1 = put_u56(1, 11430844457318, 6) in
  w0 + w1;

effect(write)
fn put_mismatch(d:int) -> int =
  let w0 = put_u56(1, 27993984491284845, 7) in
  let w1 = put_u56(1, 2664, 2) in
  w0 + w1;

effect(write)
fn put_state_pfx(d:int) -> int =
  put_u56(1, 111550525633316, 6);

effect(write)
fn put_index_tok(d:int) -> int =
  put_u56(1, 132376871987492, 6);

effect(write)
fn put_cap_pfx(d:int) -> int =
  let w0 = put_u56(1, 33060598294193196, 7) in
  let w1 = put_u56(1, 25970, 2) in
  w0 + w1;

fn is_selftest(ai:int) -> int =
  ((eq_u56(ai, 0, 32763713042984237, 7) == 1) && (eq_u56(ai, 7, 7631717, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;

fn is_shape_concat(ai:int) -> int =
  ((eq_u56(ai, 0, 27915936394733683, 7) == 1) && (eq_u56(ai, 7, 499850112623, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;

fn is_shape_if(ai:int) -> int =
  ((eq_u56(ai, 0, 29604786254997619, 7) == 1) && (eq_u56(ai, 7, 102, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_coord_names(ai:int) -> int =
  ((eq_u56(ai, 0, 31012156878057315, 7) == 1) && (eq_u56(ai, 7, 1936026977, 4) == 1) && (cli_argv_byte(ai, 11) == 0)) ? 1 : 0;

fn is_ring_step(ai:int) -> int =
  ((eq_u56(ai, 0, 32777736144447858, 7) == 1) && (eq_u56(ai, 7, 28773, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;

fn is_ints_get(ai:int) -> int =
  ((eq_u56(ai, 0, 28542417555975785, 7) == 1) && (eq_u56(ai, 7, 116, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;

fn is_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 6776174, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_add(ai:int) -> int =
  ((eq_u56(ai, 0, 6579297, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_sub(ai:int) -> int =
  ((eq_u56(ai, 0, 6452595, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

fn is_mul(ai:int) -> int =
  ((eq_u56(ai, 0, 7107949, 3) == 1) && (cli_argv_byte(ai, 3) == 0)) ? 1 : 0;

effect(write)
fn emit_state1(i:int, w:int) -> int =
  i >= w ? 0 :
  (let w0 = i > 0 ? sys_write_byte(1, 44) : 0 in
   let w1 = put_state_pfx(0) in
   let w2 = sys_write_i64(1, i) in
   w0 + w1 + w2);

effect(write)
fn emit_state4(i:int, w:int) -> int =
  i >= w ? 0 :
  (emit_state1(i, w) + emit_state1(i + 1, w) + emit_state1(i + 2, w) + emit_state1(i + 3, w));

effect(write)
fn emit_state16(i:int, w:int) -> int =
  i >= w ? 0 :
  (emit_state4(i, w) + emit_state4(i + 4, w) + emit_state4(i + 8, w) + emit_state4(i + 12, w));

effect(write)
fn emit_state64(i:int, w:int) -> int =
  i >= w ? 0 :
  (emit_state16(i, w) + emit_state16(i + 16, w) + emit_state16(i + 32, w) + emit_state16(i + 48, w));

effect(write)
fn emit_cap1(i:int, c:int) -> int =
  i >= c ? 0 : (put_cap_pfx(0) + sys_write_i64(1, i));

effect(write)
fn emit_cap4(i:int, c:int) -> int =
  i >= c ? 0 :
  (emit_cap1(i, c) + emit_cap1(i + 1, c) + emit_cap1(i + 2, c) + emit_cap1(i + 3, c));

effect(write)
fn emit_cap16(c:int) -> int =
  emit_cap4(0, c) + emit_cap4(4, c) + emit_cap4(8, c) + emit_cap4(12, c);

effect(write, exit_group)
fn cmd_shape_concat(ac:int) -> int =
  (ac != 4 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0) ?
    (let w = put_err_shape(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let a = parse_i64_val(2) in
   let b = parse_i64_val(3) in
   (a < 0 || b < 0) ?
     (let w = put_err_shape_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let s0 = a + b in
    let s = s0 > 129 ? 129 : s0 in
    let w0 = put_width_eq(0) in
    let w1 = sys_write_i64(1, s) in
    let w2 = s > 128 ? put_valid_false(0) : put_valid_true(0) in
    sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_shape_if(ac:int) -> int =
  (ac != 4 || parse_i64_ok(2) == 0 || parse_i64_ok(3) == 0) ?
    (let w = put_err_shape(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let a = parse_i64_val(2) in
   let b = parse_i64_val(3) in
   (a != b && a != (0 - 1) && b != (0 - 1)) ?
     (let w = put_mismatch(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (let r = a == b ? a : (a == (0 - 1) ? b : a) in
    (r < (0 - 1) || r > 128) ?
      (let w = put_err_shape_range(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
    (let w0 = put_width_eq(0) in
     let w1 = sys_write_i64(1, r) in
     let w2 = sys_write_byte(1, 10) in
     sys_exit((w0 + w1 + w2) < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn cmd_coord_names(ac:int) -> int =
  (ac < 3 || ac > 4 || parse_i64_ok(2) == 0) ?
    (let w = put_err_width(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (ac == 4 && parse_i64_ok(3) == 0) ?
    (let w = put_err_caps(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let w = parse_i64_val(2) in
   let caps = ac == 4 ? parse_i64_val(3) : 0 in
   (w < 0 || w > 128 || caps < 0 || caps > 16) ?
     (let r = put_err_bounds(0) in sys_exit(r < (0 - 1000000) ? 99 : 3)) :
   (let r0 = emit_state64(0, w) in
    let r1 = emit_state64(64, w) in
    let r2 = w > 0 ? sys_write_byte(1, 44) : 0 in
    let r3 = put_index_tok(0) in
    let r4 = emit_cap16(caps) in
    let r5 = sys_write_byte(1, 10) in
    sys_exit((r0 + r1 + r2 + r3 + r4 + r5) < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn emit_i64_nl(v:int) -> int =
  let w0 = sys_write_i64(1, v) in
  let w1 = sys_write_byte(1, 10) in
  sys_exit((w0 + w1) < (0 - 1000000) ? 99 : 0);

effect(write, exit_group)
fn cmd_ring_step(ac:int) -> int =
  ac < 4 ? (let w = put_err_ring_args(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  parse_i64_ok(3) == 0 ? (let w = put_err_ring_x(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let x = parse_i64_val(3) in
   is_neg(2) == 1 ?
     (ac != 4 ? (let w = put_err_ring_arity(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
      emit_i64_nl(0 - x)) :
   (ac != 5 || parse_i64_ok(4) == 0) ?
     (let w = put_err_ring_y(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let y = parse_i64_val(4) in
    is_add(2) == 1 ? emit_i64_nl(x + y) :
    is_sub(2) == 1 ? emit_i64_nl(x - y) :
    is_mul(2) == 1 ? emit_i64_nl(x * y) :
    (let w = put_err_ring_op(0) in sys_exit(w < (0 - 1000000) ? 99 : 3))));

effect(write, exit_group)
fn cmd_ints_get(ac:int) -> int =
  (ac != 5 || parse_i64_ok(3) == 0 || parse_i64_ok(4) == 0) ?
    (let w = put_err_ints_get(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
  (let idx = parse_i64_val(3) in
   let defv = parse_i64_val(4) in
   let s = csv_scan128(2, idx) in
   let st = (s >> 24) & 3 in
   st != 1 ? (let w = put_err_ints_get(0) in sys_exit(w < (0 - 1000000) ? 99 : 3)) :
   (let cnt = (s >> 14) & 1023 in
    let tp = (s >> 26) & 16383 in
    let te = (s >> 40) & 16383 in
    let v = (idx >= 0 && idx < cnt) ? tok_i64_val(2, tp, te) : defv in
    emit_i64_nl(v)));

effect(write, exit_group)
fn gs_nr_state_main(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? (let w = put_usage(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  is_selftest(1) == 1 ? (let w = put_selftest_ok(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
  is_shape_concat(1) == 1 ? cmd_shape_concat(ac) :
  is_shape_if(1) == 1 ? cmd_shape_if(ac) :
  is_coord_names(1) == 1 ? cmd_coord_names(ac) :
  is_ring_step(1) == 1 ? cmd_ring_step(ac) :
  is_ints_get(1) == 1 ? cmd_ints_get(ac) :
  (let w = put_err_cmd(0) in sys_exit(w < (0 - 1000000) ? 99 : 3));
