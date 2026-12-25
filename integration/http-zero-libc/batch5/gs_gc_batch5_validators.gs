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

fn i64_min(a:int, b:int) -> int = a < b ? a : b;
fn i64_max(a:int, b:int) -> int = a > b ? a : b;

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

fn all_ok_range(st:int, en:int) -> int =
  (st >= en || parse_i64_ok(st) == 1) &&
  (st + 1 >= en || parse_i64_ok(st + 1) == 1) &&
  (st + 2 >= en || parse_i64_ok(st + 2) == 1) &&
  (st + 3 >= en || parse_i64_ok(st + 3) == 1) ? 1 : 0;
fn all_ok_yr(d:int) -> int =
  all_ok_range(2, 6) == 1 && all_ok_range(6, 10) == 1 && all_ok_range(10, 14) == 1 &&
  all_ok_range(14, 18) == 1 && all_ok_range(18, 20) == 1 ? 1 : 0;
fn all_ok_8(d:int) -> int = all_ok_range(2, 6) == 1 && all_ok_range(6, 8) == 1 ? 1 : 0;
fn all_ok_7(d:int) -> int = all_ok_range(2, 6) == 1 && parse_i64_ok(6) == 1 ? 1 : 0;

effect(write)
fn put_u_rec(v:int, p:int) -> int =
  p == 0 ? 0 :
  (v < p ? 0 : sys_write_byte(1, 48 + ((v / p) % 10)));

effect(write)
fn put_u64(v:int) -> int =
  let w0 = v >= 1000000000000000 ? put_u_rec(v, 1000000000000000) : 0 in
  let w1 = v >= 100000000000000 ? put_u_rec(v, 100000000000000) : 0 in
  let w2 = v >= 10000000000000 ? put_u_rec(v, 10000000000000) : 0 in
  let w3 = v >= 1000000000000 ? put_u_rec(v, 1000000000000) : 0 in
  let w4 = v >= 100000000000 ? put_u_rec(v, 100000000000) : 0 in
  let w5 = v >= 10000000000 ? put_u_rec(v, 10000000000) : 0 in
  let w6 = v >= 1000000000 ? put_u_rec(v, 1000000000) : 0 in
  let w7 = v >= 100000000 ? put_u_rec(v, 100000000) : 0 in
  let w8 = v >= 10000000 ? put_u_rec(v, 10000000) : 0 in
  let w9 = v >= 1000000 ? put_u_rec(v, 1000000) : 0 in
  let w10 = v >= 100000 ? put_u_rec(v, 100000) : 0 in
  let w11 = v >= 10000 ? put_u_rec(v, 10000) : 0 in
  let w12 = v >= 1000 ? put_u_rec(v, 1000) : 0 in
  let w13 = v >= 100 ? put_u_rec(v, 100) : 0 in
  let w14 = v >= 10 ? put_u_rec(v, 10) : 0 in
  let w15 = sys_write_byte(1, 48 + (v % 10)) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15;

effect(write)
fn put_i64(v:int) -> int =
  v < 0 ? (let wm = sys_write_byte(1, 45) in wm + put_u64(0 - v)) : put_u64(v);

effect(write)
fn put_sp(d:int) -> int = sys_write_byte(1, 32);
effect(write)
fn put_nl(d:int) -> int = sys_write_byte(1, 10);
effect(write)
fn put_errc(d:int) -> int = put_u56(2, 19225250173702725, 7) + put_u56(2, 10, 1);
effect(write)
fn put_erra(d:int) -> int = put_u56(2, 20075164072038981, 7) + put_u56(2, 2627, 2);
effect(write)
fn put_erri(d:int) -> int = put_u56(2, 23729975082504773, 7) + put_u56(2, 10, 1);
effect(write)
fn put_m1(d:int) -> int = put_u56(1, 667949, 3);
effect(write)
fn put_m1m1(d:int) -> int = put_u56(1, 11206326759725, 6);

fn eq_tz(ai:int) -> int =
  ((eq_u56(ai, 0, 27977521709283956, 7) == 1) && (eq_u56(ai, 7, 107, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_sc(ai:int) -> int =
  ((eq_u56(ai, 0, 28478881869095795, 7) == 1) && (eq_u56(ai, 7, 7102838, 3) == 1) && (cli_argv_byte(ai, 10) == 0)) ? 1 : 0;
fn eq_yr(ai:int) -> int =
  ((eq_u56(ai, 0, 32138056683579769, 7) == 1) && (eq_u56(ai, 7, 31359671204148325, 7) == 1) && (eq_u56(ai, 14, 110, 1) == 1) && (cli_argv_byte(ai, 15) == 0)) ? 1 : 0;
fn eq_yd(ai:int) -> int =
  ((eq_u56(ai, 0, 28197407009630585, 7) == 1) && (eq_u56(ai, 7, 521560420453, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;
fn eq_ya(ai:int) -> int =
  ((eq_u56(ai, 0, 27352982079498617, 7) == 1) && (eq_u56(ai, 7, 29296, 2) == 1) && (cli_argv_byte(ai, 9) == 0)) ? 1 : 0;
fn eq_ys(ai:int) -> int =
  ((eq_u56(ai, 0, 32419531660290425, 7) == 1) && (eq_u56(ai, 7, 435611268197, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;
fn eq_yb(ai:int) -> int =
  ((eq_u56(ai, 0, 27634457056209273, 7) == 1) && (eq_u56(ai, 7, 512970879599, 5) == 1) && (cli_argv_byte(ai, 12) == 0)) ? 1 : 0;


fn is_ws(c:int) -> int = (c == 9 || c == 10 || c == 11 || c == 12 || c == 13 || c == 32) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_sgn(c:int) -> int = (c == 43 || c == 45) ? 1 : 0;
fn alow(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

fn tz_len8(i:int) -> int =
  cli_argv_byte(2, i) == 0 ? i :
  (cli_argv_byte(2, i + 1) == 0 ? i + 1 :
   (cli_argv_byte(2, i + 2) == 0 ? i + 2 :
    (cli_argv_byte(2, i + 3) == 0 ? i + 3 :
     (cli_argv_byte(2, i + 4) == 0 ? i + 4 :
      (cli_argv_byte(2, i + 5) == 0 ? i + 5 :
       (cli_argv_byte(2, i + 6) == 0 ? i + 6 :
        (cli_argv_byte(2, i + 7) == 0 ? i + 7 : i + 8)))))));
fn tz_len(d:int) -> int =
  let a = tz_len8(0) in a < 8 ? a :
  (let b = tz_len8(8) in b < 16 ? b :
   (let c = tz_len8(16) in c < 24 ? c :
    (let e = tz_len8(24) in e < 32 ? e :
     (let f = tz_len8(32) in f < 40 ? f :
      (let g = tz_len8(40) in g < 48 ? g :
       (let h = tz_len8(48) in h < 56 ? h :
        (let j = tz_len8(56) in j < 64 ? j :
         (let k = tz_len8(64) in k < 72 ? k :
          (let m = tz_len8(72) in m < 80 ? m :
           (cli_argv_byte(2, 80) == 0 ? 80 : 81))))))))));
fn tz_st8(i:int, n:int) -> int =
  (i >= n || is_ws(cli_argv_byte(2, i)) == 0) ? i :
  ((i + 1 >= n || is_ws(cli_argv_byte(2, i + 1)) == 0) ? i + 1 :
   ((i + 2 >= n || is_ws(cli_argv_byte(2, i + 2)) == 0) ? i + 2 :
    ((i + 3 >= n || is_ws(cli_argv_byte(2, i + 3)) == 0) ? i + 3 :
     ((i + 4 >= n || is_ws(cli_argv_byte(2, i + 4)) == 0) ? i + 4 :
      ((i + 5 >= n || is_ws(cli_argv_byte(2, i + 5)) == 0) ? i + 5 :
       ((i + 6 >= n || is_ws(cli_argv_byte(2, i + 6)) == 0) ? i + 6 :
        ((i + 7 >= n || is_ws(cli_argv_byte(2, i + 7)) == 0) ? i + 7 : i + 8)))))));
fn tz_st(i:int, n:int) -> int =
  let a = tz_st8(i, n) in a < i + 8 ? a :
  (let b = tz_st8(i + 8, n) in b < i + 16 ? b :
   (let c = tz_st8(i + 16, n) in c < i + 24 ? c :
    (let e = tz_st8(i + 24, n) in e < i + 32 ? e :
     (let f = tz_st8(i + 32, n) in f < i + 40 ? f :
      (let g = tz_st8(i + 40, n) in g < i + 48 ? g :
       (let h = tz_st8(i + 48, n) in h < i + 56 ? h :
        (let j = tz_st8(i + 56, n) in j < i + 64 ? j :
         (let k = tz_st8(i + 64, n) in k < i + 72 ? k : tz_st8(i + 72, n)))))))));
fn tz_en8(en:int, st:int) -> int =
  (en <= st || is_ws(cli_argv_byte(2, en - 1)) == 0) ? en :
  ((en - 1 <= st || is_ws(cli_argv_byte(2, en - 2)) == 0) ? en - 1 :
   ((en - 2 <= st || is_ws(cli_argv_byte(2, en - 3)) == 0) ? en - 2 :
    ((en - 3 <= st || is_ws(cli_argv_byte(2, en - 4)) == 0) ? en - 3 :
     ((en - 4 <= st || is_ws(cli_argv_byte(2, en - 5)) == 0) ? en - 4 :
      ((en - 5 <= st || is_ws(cli_argv_byte(2, en - 6)) == 0) ? en - 5 :
       ((en - 6 <= st || is_ws(cli_argv_byte(2, en - 7)) == 0) ? en - 6 :
        ((en - 7 <= st || is_ws(cli_argv_byte(2, en - 8)) == 0) ? en - 7 : en - 8)))))));
fn tz_en(en:int, st:int) -> int =
  let a = tz_en8(en, st) in a > en - 8 ? a :
  (let b = tz_en8(en - 8, st) in b > en - 16 ? b :
   (let c = tz_en8(en - 16, st) in c > en - 24 ? c :
    (let e = tz_en8(en - 24, st) in e > en - 32 ? e :
     (let f = tz_en8(en - 32, st) in f > en - 40 ? f :
      (let g = tz_en8(en - 40, st) in g > en - 48 ? g :
       (let h = tz_en8(en - 48, st) in h > en - 56 ? h :
        (let j = tz_en8(en - 56, st) in j > en - 64 ? j :
         (let k = tz_en8(en - 64, st) in k > en - 72 ? k : tz_en8(en - 72, st)))))))));

fn is_num_off(st:int, m:int) -> int =
  m == 3 ? (is_sgn(cli_argv_byte(2, st)) == 1 && is_dig(cli_argv_byte(2, st + 1)) == 1 && is_dig(cli_argv_byte(2, st + 2)) == 1 ? 1 : 0) :
  (m == 5 ? (is_sgn(cli_argv_byte(2, st)) == 1 && is_dig(cli_argv_byte(2, st + 1)) == 1 && is_dig(cli_argv_byte(2, st + 2)) == 1 && is_dig(cli_argv_byte(2, st + 3)) == 1 && is_dig(cli_argv_byte(2, st + 4)) == 1 ? 1 : 0) :
  (m == 6 ? (is_sgn(cli_argv_byte(2, st)) == 1 && is_dig(cli_argv_byte(2, st + 1)) == 1 && is_dig(cli_argv_byte(2, st + 2)) == 1 && cli_argv_byte(2, st + 3) == 58 && is_dig(cli_argv_byte(2, st + 4)) == 1 && is_dig(cli_argv_byte(2, st + 5)) == 1 ? 1 : 0) : 0));

fn is_etc_gmt(st:int, m:int) -> int =
  (m != 9 && m != 10) ? 0 :
  ((alow(cli_argv_byte(2, st)) == 101 &&
    alow(cli_argv_byte(2, st + 1)) == 116 &&
    alow(cli_argv_byte(2, st + 2)) == 99 &&
    cli_argv_byte(2, st + 3) == 47 &&
    alow(cli_argv_byte(2, st + 4)) == 103 &&
    alow(cli_argv_byte(2, st + 5)) == 109 &&
    alow(cli_argv_byte(2, st + 6)) == 116 &&
    is_sgn(cli_argv_byte(2, st + 7)) == 1 &&
    is_dig(cli_argv_byte(2, st + 8)) == 1 &&
    (m == 9 || is_dig(cli_argv_byte(2, st + 9)) == 1)) ? 1 : 0);

effect(write, exit_group)
fn do_tz(d:int) -> int =
  cli_argc() != 3 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let n = tz_len(0) in
   (n == 0 || n > 80) ? (let w = put_m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (let st = tz_st(0, n) in
    st >= n ? (let w = put_m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let en = tz_en(n, st) in
     let m = en - st in
     (m == 0 || is_num_off(st, m) == 1 || is_etc_gmt(st, m) == 1) ?
       (let w = put_m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
       (let w = put_u64(st * 256 + en) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)))));


fn sc_step(st:int, i:int, cnt:int, wd:int, mn:int) -> int =
  i >= cnt ? st :
  (let sc = st >> 32 in sc != 2 ? st :
   (let hit = (st >> 30) & 1 in
    let prev = st & 1073741823 in
    let ai = 6 + i * 3 in
    all_ok_range(ai, ai + 3) == 0 ? (9 << 32) :
    (let w = parse_i64_val(ai) in let s = parse_i64_val(ai + 1) in let e = parse_i64_val(ai + 2) in
     (w >= 1 && w <= 7 && s >= 0 && s < 1440 && e >= 1 && e <= 1440 && s < e && (w * 2048 + s) >= prev) ?
       (let nh = (hit != 0 || (w == wd && mn >= s && mn < e)) ? 1 : 0 in
        (2 << 32) | (nh << 30) | (w * 2048 + e)) :
       0)));
fn sc_4(st:int, i:int, cnt:int, wd:int, mn:int) -> int =
  let a = sc_step(st, i, cnt, wd, mn) in
  let b = sc_step(a, i + 1, cnt, wd, mn) in
  let c = sc_step(b, i + 2, cnt, wd, mn) in
  sc_step(c, i + 3, cnt, wd, mn);
fn sched_scan(i:int, cnt:int, prev:int, wd:int, mn:int, hit:int) -> int =
  let s0 = (2 << 32) | (hit << 30) | prev in
  let s1 = sc_4(s0, 0, cnt, wd, mn) in
  let s2 = sc_4(s1, 4, cnt, wd, mn) in
  let s3 = sc_4(s2, 8, cnt, wd, mn) in
  let s4 = sc_4(s3, 12, cnt, wd, mn) in
  let s5 = sc_4(s4, 16, cnt, wd, mn) in
  let s6 = sc_4(s5, 20, cnt, wd, mn) in
  let s7 = sc_4(s6, 24, cnt, wd, mn) in
  let sc = s7 >> 32 in
  sc != 2 ? sc : (((s7 >> 30) & 1) != 0 ? 3 : 2);

effect(write, exit_group)
fn do_sc(d:int) -> int =
  cli_argc() < 6 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_range(2, 6) == 0 ? (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let cnt = parse_i64_val(2) in let en = parse_i64_val(3) in
    let wd = parse_i64_val(4) in let mn = parse_i64_val(5) in
    (cnt < 0 || cnt > 28 || cli_argc() != (6 + cnt * 3) || (en != 0 && cnt == 0)) ?
      (let w = put_u64(0) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
      (let r = sched_scan(0, cnt, 0, wd, mn, 0) in
       r == 9 ? (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
       (r == 0 ? (let w = put_u64(0) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
        (en == 0 ? (let w = put_u64(1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
         ((wd < 1 || wd > 7 || mn < 0 || mn >= 1440) ?
           (let w = put_u64(0) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
           (let w = put_u64(r) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))))))));


fn stable_ratio_bp(twap:int, aum:int) -> int =
  (aum <= 0 || aum > 100000000 || twap < 0 || twap > 100000000) ? 0 :
  i64_min(10000, (twap * 10000) / aum);

effect(write, exit_group)
fn do_yr(d:int) -> int =
  cli_argc() != 20 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_yr(0) == 0 ? (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let as_of = parse_i64_val(2) in let mkt = parse_i64_val(3) in let pool_bp = parse_i64_val(4) in
    let risk_bp = parse_i64_val(5) in let margin_bp = parse_i64_val(6) in let min_prem = parse_i64_val(7) in
    let min_ret = parse_i64_val(8) in let max_short = parse_i64_val(9) in let max_age = parse_i64_val(10) in
    let prem_bp = parse_i64_val(11) in let adv_bp = parse_i64_val(12) in let max_loy = parse_i64_val(13) in
    let aum = parse_i64_val(14) in let twap = parse_i64_val(15) in let vip_bp = parse_i64_val(16) in
    let has_fc = parse_i64_val(17) in let fc_ret = parse_i64_val(18) in let fc_as_of = parse_i64_val(19) in
    (as_of < 0 || as_of > 100000000 || mkt < 0 || mkt > 100000 || pool_bp < 0 || pool_bp > 100000 ||
     risk_bp < 0 || risk_bp > 100000 || margin_bp < 0 || margin_bp > 100000 || min_prem < 0 || min_prem > 100000 ||
     min_ret < 0 || min_ret > 10000 || max_short < 0 || max_short > 100000 || max_age < 1 || max_age > 100000000 ||
     prem_bp < 0 || prem_bp > 100000 || adv_bp < 0 || adv_bp > 100000 || max_loy < 0 || max_loy > 100000 ||
     aum < 0 || aum > 100000000 || twap < 0 || twap > 100000000 || vip_bp < 0 || vip_bp > 100000 ||
     has_fc < 0 || has_fc > 1 || fc_ret < 0 || fc_ret > 10000 || fc_as_of < 0 || fc_as_of > 100000000) ?
       (let w = put_m1m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
       (let retained = (has_fc != 1 || aum < 0 || aum > 100000000 || fc_ret < 0 || fc_ret > 10000 || fc_as_of > as_of || (as_of - fc_as_of) > max_age) ? 0 : ((aum * fc_ret) / 10000) in
        let ratio = stable_ratio_bp(twap, aum) in
        let loyalty = (max_loy * ratio) / 10000 in
        let competitive = mkt + prem_bp + vip_bp + loyalty in
        let after_ch = i64_max(0, pool_bp - risk_bp - margin_bp) in
        let affordable = i64_min(adv_bp, after_ch) in
        let published = i64_min(competitive, affordable) in
        let shortfall = i64_max(0, competitive - published) in
        let pool_yield = (retained * pool_bp) / 10000 in
        let user_reward = (retained * published) / 10000 in
        let risk_charge = (retained * risk_bp) / 10000 in
        let min_margin = (retained * margin_bp) / 10000 in
        let residual = i64_max(0, pool_yield - user_reward - risk_charge) in
        let port_ret_bp = aum == 0 ? 10000 : ((retained * 10000) / aum) in
        let w_short = retained == 0 ? 0 : shortfall in
        let mk = (prem_bp < min_prem ? 1 : 0) +
                 (has_fc == 0 && aum > 0 ? 2 : 0) +
                 (has_fc == 1 && fc_as_of > as_of ? 4 : 0) +
                 (has_fc == 1 && fc_as_of <= as_of && (as_of - fc_as_of) > max_age ? 8 : 0) +
                 (retained > 0 && residual < min_margin ? 16 : 0) +
                 (port_ret_bp < min_ret ? 32 : 0) +
                 (w_short > max_short ? 64 : 0) +
                 (aum == 0 ? 128 : 0) in
        let w = put_i64(residual) + put_sp(0) + put_i64(mk) + put_nl(0) in
        sys_exit(w < (0 - 1000000) ? 99 : 0))));


effect(write, exit_group)
fn do_yd(d:int) -> int =
  cli_argc() != 7 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_7(0) == 0 ? (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let liab = parse_i64_val(2) in let pend = parse_i64_val(3) in let strd = parse_i64_val(4) in
    let oper = parse_i64_val(5) in let fbp = parse_i64_val(6) in
    (liab < 0 || liab > 100000000 || pend < 0 || pend > 100000000 || strd < 0 || strd > 100000000 ||
     oper < 0 || oper > 100000000 || fbp < 0 || fbp > 10000) ?
       (let w = put_m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
       (let floor_res = (liab * fbp + 9999) / 10000 in
        let reserve = i64_min(liab, i64_max(floor_res, pend + strd + oper)) in
        let w = put_i64(liab - reserve) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));


fn ya_one(i:int) -> int =
  (parse_i64_ok(i) == 0 || parse_i64_val(i) < 0 || parse_i64_val(i) > 100000) ? 1 : 0;
fn ya_bad(d:int) -> int =
  (ya_one(2) + ya_one(3) + ya_one(4) + ya_one(5) + ya_one(6) + ya_one(7) + ya_one(8) + ya_one(9)) > 0 ? 1 : 0;

effect(write, exit_group)
fn do_ya(d:int) -> int =
  cli_argc() != 10 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (ya_bad(0) == 1 ? (let w = put_m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let comp = parse_i64_val(2) + parse_i64_val(3) + parse_i64_val(4) + parse_i64_val(5) in
    let after = i64_max(0, parse_i64_val(7) - parse_i64_val(8) - parse_i64_val(9)) in
    let w = put_i64(i64_min(comp, i64_min(parse_i64_val(6), after))) + put_nl(0) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));


effect(write, exit_group)
fn do_ys(d:int) -> int =
  cli_argc() != 8 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_8(0) == 0 ? (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let real = parse_i64_val(2) in let tgt = parse_i64_val(3) in let savail = parse_i64_val(4) in
    let slim = parse_i64_val(5) in let rshare = parse_i64_val(6) in let pshare = parse_i64_val(7) in
    (real < 0 || real > 100000000 || tgt < 0 || tgt > 100000000 || savail < 0 || savail > 100000000 ||
     slim < 0 || slim > 100000000 || rshare < 0 || rshare > 10000 || pshare < 0 || pshare > 10000 ||
     (rshare + pshare) > 10000) ?
       (let w = put_m1m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
       (let risk_res = (real * rshare) / 10000 in
        let min_plat = (real * pshare) / 10000 in
        let org_user = i64_min(tgt, real - risk_res - min_plat) in
        let draw = i64_min(tgt - org_user, i64_min(savail, slim)) in
        let w = put_i64(org_user + draw) + put_sp(0) + put_i64(real - risk_res - org_user) + put_nl(0) in
        sys_exit(w < (0 - 1000000) ? 99 : 0))));


effect(write, exit_group)
fn do_yb(d:int) -> int =
  cli_argc() != 8 ? (let w = put_erra(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_8(0) == 0 ? (let w = put_erri(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let util = parse_i64_val(2) in let opt = parse_i64_val(3) in let base = parse_i64_val(4) in
    let bef = parse_i64_val(5) in let aft = parse_i64_val(6) in let mx = parse_i64_val(7) in
    (util < 0 || util > 10000 || opt <= 0 || opt >= 10000 || base < 0 || base > 100000 ||
     bef < 0 || bef > 100000 || aft < 0 || aft > 100000 || mx < 0 || mx > 100000) ?
       (let w = put_m1(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
       (let raw = util <= opt ? (base + (bef * util) / opt) : (base + bef + (aft * (util - opt)) / (10000 - opt)) in
        let w = put_i64(i64_min(raw, mx)) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));

effect(write, exit_group)
fn main(d:int) -> int =
  cli_argc() < 2 ? (let w = put_errc(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (eq_tz(1) == 1 ? do_tz(0) :
  (eq_sc(1) == 1 ? do_sc(0) :
  (eq_yr(1) == 1 ? do_yr(0) :
  (eq_yd(1) == 1 ? do_yd(0) :
  (eq_ya(1) == 1 ? do_ya(0) :
  (eq_ys(1) == 1 ? do_ys(0) :
  (eq_yb(1) == 1 ? do_yb(0) :
   (let w = put_errc(0) in sys_exit(w < (0 - 1000000) ? 99 : 1)))))))));
