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
fn put_u1(fd:int, v:int) -> int =
  sys_write_byte(fd, 48 + (v % 10));

effect(write)
fn put_u_rec(fd:int, v:int) -> int =
  v >= 100000000000000000 ? (let q = v / 1000000000 in let r = v % 1000000000 in
    let w0 = put_u_9(fd, q) in let w1 = put_u1(fd, r / 100000000) in
    let w2 = put_u1(fd, (r / 10000000) % 10) in let w3 = put_u1(fd, (r / 1000000) % 10) in
    let w4 = put_u1(fd, (r / 100000) % 10) in let w5 = put_u1(fd, (r / 10000) % 10) in
    let w6 = put_u1(fd, (r / 1000) % 10) in let w7 = put_u1(fd, (r / 100) % 10) in
    let w8 = put_u1(fd, (r / 10) % 10) in let w9 = put_u1(fd, r % 10) in
    w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 1000000000 ? (let q = v / 1000000000 in let r = v % 1000000000 in
    let w0 = put_u_9(fd, q) in let w1 = put_u1(fd, r / 100000000) in
    let w2 = put_u1(fd, (r / 10000000) % 10) in let w3 = put_u1(fd, (r / 1000000) % 10) in
    let w4 = put_u1(fd, (r / 100000) % 10) in let w5 = put_u1(fd, (r / 10000) % 10) in
    let w6 = put_u1(fd, (r / 1000) % 10) in let w7 = put_u1(fd, (r / 100) % 10) in
    let w8 = put_u1(fd, (r / 10) % 10) in let w9 = put_u1(fd, r % 10) in
    w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  put_u_9(fd, v));

effect(write)
fn put_u_9(fd:int, v:int) -> int =
  v >= 100000000 ? (let w1 = put_u1(fd, v / 100000000) in
    let w2 = put_u1(fd, (v / 10000000) % 10) in let w3 = put_u1(fd, (v / 1000000) % 10) in
    let w4 = put_u1(fd, (v / 100000) % 10) in let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in let w9 = put_u1(fd, v % 10) in
    w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 10000000 ? (let w2 = put_u1(fd, v / 10000000) in
    let w3 = put_u1(fd, (v / 1000000) % 10) in let w4 = put_u1(fd, (v / 100000) % 10) in
    let w5 = put_u1(fd, (v / 10000) % 10) in let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 1000000 ? (let w3 = put_u1(fd, v / 1000000) in
    let w4 = put_u1(fd, (v / 100000) % 10) in let w5 = put_u1(fd, (v / 10000) % 10) in
    let w6 = put_u1(fd, (v / 1000) % 10) in let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in let w9 = put_u1(fd, v % 10) in
    w3 + w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 100000 ? (let w4 = put_u1(fd, v / 100000) in
    let w5 = put_u1(fd, (v / 10000) % 10) in let w6 = put_u1(fd, (v / 1000) % 10) in
    let w7 = put_u1(fd, (v / 100) % 10) in let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in w4 + w5 + w6 + w7 + w8 + w9) :
  (v >= 10000 ? (let w5 = put_u1(fd, v / 10000) in
    let w6 = put_u1(fd, (v / 1000) % 10) in let w7 = put_u1(fd, (v / 100) % 10) in
    let w8 = put_u1(fd, (v / 10) % 10) in let w9 = put_u1(fd, v % 10) in
    w5 + w6 + w7 + w8 + w9) :
  (v >= 1000 ? (let w6 = put_u1(fd, v / 1000) in
    let w7 = put_u1(fd, (v / 100) % 10) in let w8 = put_u1(fd, (v / 10) % 10) in
    let w9 = put_u1(fd, v % 10) in w6 + w7 + w8 + w9) :
  (v >= 100 ? (let w7 = put_u1(fd, v / 100) in
    let w8 = put_u1(fd, (v / 10) % 10) in let w9 = put_u1(fd, v % 10) in
    w7 + w8 + w9) :
  (v >= 10 ? (let w8 = put_u1(fd, v / 10) in
    let w9 = put_u1(fd, v % 10) in w8 + w9) :
  put_u1(fd, v))))))));

effect(write)
fn put_i64_line(fd:int, v:int) -> int =
  let w0 = v < 0 ? sys_write_byte(fd, 45) : 0 in
  let mag = v < 0 ? (0 - v) : v in
  let w1 = put_u_rec(fd, mag) in
  let w2 = sys_write_byte(fd, 10) in
  w0 + w1 + w2;

fn eq_json(ai:int) -> int =
  ((eq_u56(ai, 0, 121424956763437, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_neg(ai:int) -> int =
  ((eq_u56(ai, 0, 12778989696527661, 7) == 1) && (eq_u56(ai, 7, 28550114154079604, 7) == 1) && (eq_u56(ai, 14, 111559249781095, 6) == 1) && (cli_argv_byte(ai, 20) == 0)) ? 1 : 0;
fn eq_eval(ai:int) -> int =
  ((eq_u56(ai, 0, 119165853969709, 6) == 1) && (cli_argv_byte(ai, 6) == 0)) ? 1 : 0;
fn eq_m_0(ai:int) -> int =
  ((eq_u56(ai, 0, 1919248756, 4) == 1) && (cli_argv_byte(ai, 4) == 0)) ? 1 : 0;
fn eq_m_1(ai:int) -> int =
  ((eq_u56(ai, 0, 495874041197, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
fn eq_m_2(ai:int) -> int =
  ((eq_u56(ai, 0, 32758181191770486, 7) == 1) && (eq_u56(ai, 7, 101, 1) == 1) && (cli_argv_byte(ai, 8) == 0)) ? 1 : 0;
fn eq_m_3(ai:int) -> int =
  ((eq_u56(ai, 0, 491328398945, 5) == 1) && (cli_argv_byte(ai, 5) == 0)) ? 1 : 0;
effect(write)
fn put_pass(d:int) -> int =
  let w0 = put_u56(1, 20638131055185231, 7) in
  let w1 = put_u56(1, 19226358091569478, 7) in
  let w2 = put_u56(1, 21201123975057989, 7) in
  let w3 = put_u56(1, 18383973000499020, 7) in
  let w4 = put_u56(1, 29680635373179731, 7) in
  let w5 = put_u56(1, 13844166479804788, 7) in
  let w6 = put_u56(1, 28273260578152498, 7) in
  let w7 = put_u56(1, 13846352617356659, 7) in
  let w8 = put_u56(1, 17289139400438816, 7) in
  let w9 = put_u56(1, 30515164530881330, 7) in
  let w10 = put_u56(1, 43759002725, 5) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10;
effect(write)
fn put_json(d:int) -> int =
  let w0 = put_u56(1, 30528371711353467, 7) in
  let w1 = put_u56(1, 31073796903019109, 7) in
  let w2 = put_u56(1, 32210704999277924, 7) in
  let w3 = put_u56(1, 12422713502035051, 7) in
  let w4 = put_u56(1, 32498765033403170, 7) in
  let w5 = put_u56(1, 23453963049384482, 7) in
  let w6 = put_u56(1, 28556934288387106, 7) in
  let w7 = put_u56(1, 28259044202475615, 7) in
  let w8 = put_u56(1, 27412071162591778, 7) in
  let w9 = put_u56(1, 32476757587354995, 7) in
  let w10 = put_u56(1, 12446721311532403, 7) in
  let w11 = put_u56(1, 34186468421365794, 7) in
  let w12 = put_u56(1, 28259044202475615, 7) in
  let w13 = put_u56(1, 29029495817189922, 7) in
  let w14 = put_u56(1, 31630146602688885, 7) in
  let w15 = put_u56(1, 16363363243357025, 7) in
  let w16 = put_u56(1, 32773641878647089, 7) in
  let w17 = put_u56(1, 32496484656049249, 7) in
  let w18 = put_u56(1, 12441189791982693, 7) in
  let w19 = put_u56(1, 28259013969929762, 7) in
  let w20 = put_u56(1, 33059162882587170, 7) in
  let w21 = put_u56(1, 27417917471945833, 7) in
  let w22 = put_u56(1, 27340705818359090, 7) in
  let w23 = put_u56(1, 28773538046698297, 7) in
  let w24 = put_u56(1, 28765631031884133, 7) in
  let w25 = put_u56(1, 28486380039516722, 7) in
  let w26 = put_u56(1, 14183929349484856, 7) in
  let w27 = put_u56(1, 13617878376211554, 7) in
  let w28 = put_u56(1, 14689696104866405, 7) in
  let w29 = put_u56(1, 28538264032929073, 7) in
  let w30 = put_u56(1, 27977508106430051, 7) in
  let w31 = put_u56(1, 16155550394234168, 7) in
  let w32 = put_u56(1, 687394, 3) in
  w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32;
effect(write)
fn put_neg(d:int) -> int =
  let w0 = put_u56(1, 24287474218386766, 7) in
  let w1 = put_u56(1, 19230738973417285, 7) in
  let w2 = put_u56(1, 28555912040947795, 7) in
  let w3 = put_u56(1, 43774983524, 5) in
  w0 + w1 + w2 + w3;
effect(write)
fn put_err_parse(d:int) -> int =
  let w0 = put_u56(2, 23152761542693445, 7) in
  let w1 = put_u56(2, 673107, 3) in
  w0 + w1;
effect(write)
fn put_err_mode(d:int) -> int =
  let w0 = put_u56(2, 18390729438155333, 7) in
  let w1 = put_u56(2, 2890909457669964, 7) in
  w0 + w1;
fn check_args_ok(argc:int) -> int =
  ((argc <= 3 || parse_i64_ok(3) == 1) &&
   (argc <= 4 || parse_i64_ok(4) == 1) &&
   (argc <= 5 || parse_i64_ok(5) == 1) &&
   (argc <= 6 || parse_i64_ok(6) == 1) &&
   (argc <= 7 || parse_i64_ok(7) == 1) &&
   (argc <= 8 || parse_i64_ok(8) == 1) &&
   (argc <= 9 || parse_i64_ok(9) == 1) &&
   (argc <= 10 || parse_i64_ok(10) == 1) &&
   (argc <= 11 || parse_i64_ok(11) == 1) &&
   (argc <= 12 || parse_i64_ok(12) == 1) &&
   (argc <= 13 || parse_i64_ok(13) == 1) &&
   (argc <= 14 || parse_i64_ok(14) == 1) &&
   (argc <= 15 || parse_i64_ok(15) == 1) &&
   (argc <= 16 || parse_i64_ok(16) == 1) &&
   (argc <= 17 || parse_i64_ok(17) == 1) &&
   (argc <= 18 || parse_i64_ok(18) == 1)) ? 1 : 0;
fn wl_is_leap(y:int) -> int =
  ((y % 4 == 0 && y % 100 != 0) || (y % 400 == 0)) ? 1 : 0;

fn wl_month_days(y:int, m:int) -> int =
  m == 2 ? (wl_is_leap(y) == 1 ? 29 : 28) :
  ((m == 4 || m == 6 || m == 9 || m == 11) ? 30 :
   (m >= 1 && m <= 12 ? 31 : 0));

fn wl_valid_date(ymd:int) -> int =
  ymd < 10101 || ymd > 99991231 ? 0 :
  (let y = ymd / 10000 in
   let m = (ymd / 100) % 100 in
   let d = ymd % 100 in
   let md = wl_month_days(y, m) in
   (y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= md) ? 1 : 0);

fn wl_after_months(ymd:int, m:int) -> int =
  wl_valid_date(ymd) == 0 || m < 0 || m > 1200 ? (0 - 1) :
  (let y = ymd / 10000 in
   let mo = (ymd / 100) % 100 in
   let d = ymd % 100 in
   let total = y * 12 + (mo - 1) + m in
   let ny = total / 12 in
   let nm = (total % 12) + 1 in
   let md = wl_month_days(ny, nm) in
   let nd = d > md ? md : d in
   ny > 9999 ? (0 - 1) : (ny * 10000 + nm * 100 + nd));

fn wl_add_one_day(ymd:int) -> int =
  wl_valid_date(ymd) == 0 ? (0 - 1) :
  (let y = ymd / 10000 in
   let m = (ymd / 100) % 100 in
   let d = ymd % 100 in
   let md = wl_month_days(y, m) in
   d < md ? (y * 10000 + m * 100 + d + 1) :
   (m < 12 ? (y * 10000 + (m + 1) * 100 + 1) :
    (y < 9999 ? ((y + 1) * 10000 + 101) : (0 - 1))));

fn wl_validate_at(off:int) -> int =
  let hv = parse_i64_val(off + 0) in
  let tod = parse_i64_val(off + 1) in
  let mm = parse_i64_val(off + 2) in
  let st = parse_i64_val(off + 3) in
  let en = parse_i64_val(off + 4) in
  let sm = parse_i64_val(off + 5) in
  let sch = parse_i64_val(off + 6) in
  let minw = parse_i64_val(off + 7) in
  let fl = parse_i64_val(off + 8) in
  let sok = parse_i64_val(off + 9) in
  wl_valid_date(tod) == 0 ? 1 :
  (mm < 0 || mm > 1200 ? 2 :
   (hv != 0 && hv != 1 ? 3 :
    (sch < 0 || sch > 4 ? 4 :
     (minw != 0 && minw != 1 ? 5 :
      (fl != 0 && fl != 1 ? 6 :
       (sok != 0 && sok != 1 ? 7 :
        (st != 0 && wl_valid_date(st) == 0 ? 8 :
         (en != 0 && wl_valid_date(en) == 0 ? 9 : 0))))))));

fn wl_meets_at(off:int) -> int =
  let val = wl_validate_at(off) in
  val != 0 ? (0 - 1) :
  (let hv = parse_i64_val(off + 0) in
   let tod = parse_i64_val(off + 1) in
   let mm = parse_i64_val(off + 2) in
   let st = parse_i64_val(off + 3) in
   let en = parse_i64_val(off + 4) in
   let sm = parse_i64_val(off + 5) in
   hv == 0 ? 2 :
   (st != 0 ? (let rem_st = st < tod ? tod : st in
               let target = wl_after_months(rem_st, mm) in
               let end_p1 = wl_add_one_day(en) in
               (en >= rem_st && target > 0 && end_p1 >= target) ? 1 : 0) :
    (sm != 0 ? (sm >= mm ? 1 : 0) : 2)));

fn wl_tier_at(off:int) -> int =
  let val = wl_validate_at(off) in
  val != 0 ? (0 - 1) :
  (let hv = parse_i64_val(off + 0) in
   let sch = parse_i64_val(off + 6) in
   let minw = parse_i64_val(off + 7) in
   let meets = wl_meets_at(off) in
   hv == 0 ? 3 :
   (meets == 0 || sch == 4 ? 4 :
    (meets == 1 && sch <= 2 ? (minw == 0 ? 0 : 1) :
     (meets == 1 ? 2 : 3))));


effect(write, exit_group)
fn handle_eval(argc:int) -> int =
  argc < 3 ? (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
  (check_args_ok(argc) == 0 ? (let w = put_err_parse(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)) :
   (eq_m_3(2) == 1 ? (let v = argc < 5 ? (0 - 1) : wl_after_months(parse_i64_val(3), parse_i64_val(4)) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_2(2) == 1 ? (let v = argc < 13 ? (0 - 1) : wl_validate_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_1(2) == 1 ? (let v = argc < 13 ? (0 - 1) : wl_meets_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (eq_m_0(2) == 1 ? (let v = argc < 13 ? (0 - 1) : wl_tier_at(3) in let w = put_i64_line(1, v) in sys_exit(w < (0 - 1000000) ? 99 : 0)) : (let w = put_err_mode(0) in sys_exit(w < (0 - 1000000) ? 99 : 2)))))));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc >= 2 && eq_eval(1) == 1 ? handle_eval(argc) :
  (argc >= 2 && eq_neg(1) == 1 ? (let w = put_neg(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
   (argc >= 2 && eq_json(1) == 1 ? (let w = put_json(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (let w = put_pass(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))));
