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

fn is_b64url(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;
fn is_b64_body(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 43 || c == 47) ? 1 : 0;
fn ut_is_hi(u:int) -> int = (u >= 55296 && u <= 56319) ? 1 : 0;
fn ut_is_lo(u:int) -> int = (u >= 56320 && u <= 57343) ? 1 : 0;
fn ut_is_stripped(u:int) -> int =
  (u <= 8 || u == 11 || u == 12 || (u >= 14 && u <= 31) || u == 127 ||
   (u >= 8234 && u <= 8238) || (u >= 8294 && u <= 8297)) ? 1 : 0;
fn sc_clamp_dim(x:int) -> int = x < 0 ? 0 : (x > 100000 ? 100000 : x);

fn d1_ok(ai:int, pos:int) -> int =
  let c = cli_argv_byte(ai, pos) in c == 0 ? 1 : ((c >= 48 && c <= 57) ? 2 : 0);
fn d5_ok(ai:int, pos:int) -> int =
  let r0 = d1_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d1_ok(ai, pos+1) in r1 != 2 ? r1 :
  (let r2 = d1_ok(ai, pos+2) in r2 != 2 ? r2 : (let r3 = d1_ok(ai, pos+3) in r3 != 2 ? r3 : d1_ok(ai, pos+4))));
fn d20_ok(ai:int, pos:int) -> int =
  let r0 = d5_ok(ai, pos) in r0 != 2 ? r0 : (let r1 = d5_ok(ai, pos+5) in r1 != 2 ? r1 :
  (let r2 = d5_ok(ai, pos+10) in r2 != 2 ? r2 : (let r3 = d5_ok(ai, pos+15) in r3 == 1 ? 1 :
  (r3 == 2 && cli_argv_byte(ai, pos+20) == 0 ? 1 : 0))));
fn parse_i64_ok(ai:int) -> int =
  let c0 = cli_argv_byte(ai, 0) in c0 == 0 ? 0 :
  (c0 == 45 ? (cli_argv_byte(ai, 1) == 0 ? 0 : d20_ok(ai, 1)) : d20_ok(ai, 0));
fn d5_acc(ai:int, pos:int, acc:int) -> int =
  let c0 = cli_argv_byte(ai, pos) in c0 == 0 ? acc : (let a0 = acc*10+(c0-48) in
  let c1 = cli_argv_byte(ai, pos+1) in c1 == 0 ? a0 : (let a1 = a0*10+(c1-48) in
  let c2 = cli_argv_byte(ai, pos+2) in c2 == 0 ? a1 : (let a2 = a1*10+(c2-48) in
  let c3 = cli_argv_byte(ai, pos+3) in c3 == 0 ? a2 : (let a3 = a2*10+(c3-48) in
  let c4 = cli_argv_byte(ai, pos+4) in c4 == 0 ? a3 : a3*10+(c4-48)))));
fn d20_acc(ai:int, pos:int) -> int =
  let a0 = d5_acc(ai, pos, 0) in d5_ok(ai, pos) == 1 ? a0 :
  (let a1 = d5_acc(ai, pos+5, a0) in d5_ok(ai, pos+5) == 1 ? a1 :
  (let a2 = d5_acc(ai, pos+10, a1) in d5_ok(ai, pos+10) == 1 ? a2 : d5_acc(ai, pos+15, a2)));
fn parse_i64_val(ai:int) -> int =
  cli_argv_byte(ai, 0) == 45 ? (0 - d20_acc(ai, 1)) : d20_acc(ai, 0);

fn len8(ai:int, pos:int) -> int =
  cli_argv_byte(ai, pos) == 0 ? 0 : (cli_argv_byte(ai, pos+1) == 0 ? 1 : (cli_argv_byte(ai, pos+2) == 0 ? 2 :
  (cli_argv_byte(ai, pos+3) == 0 ? 3 : (cli_argv_byte(ai, pos+4) == 0 ? 4 : (cli_argv_byte(ai, pos+5) == 0 ? 5 :
  (cli_argv_byte(ai, pos+6) == 0 ? 6 : (cli_argv_byte(ai, pos+7) == 0 ? 7 : 8)))))));
fn len64(ai:int, pos:int) -> int =
  let a = len8(ai, pos) in a < 8 ? a : (let b = len8(ai, pos+8) in b < 8 ? 8+b :
  (let c = len8(ai, pos+16) in c < 8 ? 16+c : (let d = len8(ai, pos+24) in d < 8 ? 24+d :
  (let e = len8(ai, pos+32) in e < 8 ? 32+e : (let f = len8(ai, pos+40) in f < 8 ? 40+f :
  (let g = len8(ai, pos+48) in g < 8 ? 48+g : 56 + len8(ai, pos+56)))))));
fn len512(ai:int) -> int =
  let a = len64(ai, 0) in a < 64 ? a : (let b = len64(ai, 64) in b < 64 ? 64+b :
  (let c = len64(ai, 128) in c < 64 ? 128+c : (let d = len64(ai, 192) in d < 64 ? 192+d :
  (let e = len64(ai, 256) in e < 64 ? 256+e : (let f = len64(ai, 320) in f < 64 ? 320+f :
  (let g = len64(ai, 384) in g < 64 ? 384+g : (let h = len64(ai, 448) in h < 64 ? 448+h : 513)))))));

effect(write)
fn put_u_rec(v:int, p:int) -> int = p == 0 ? 0 : (v < p ? 0 : sys_write_byte(1, 48 + ((v / p) % 10)));
effect(write)
fn put_u64(v:int) -> int =
  (v >= 1000000000000000000 ? put_u_rec(v, 1000000000000000000) : 0) +
  (v >= 100000000000000000 ? put_u_rec(v, 100000000000000000) : 0) +
  (v >= 10000000000000000 ? put_u_rec(v, 10000000000000000) : 0) +
  (v >= 1000000000000000 ? put_u_rec(v, 1000000000000000) : 0) +
  (v >= 100000000000000 ? put_u_rec(v, 100000000000000) : 0) +
  (v >= 10000000000000 ? put_u_rec(v, 10000000000000) : 0) +
  (v >= 1000000000000 ? put_u_rec(v, 1000000000000) : 0) +
  (v >= 100000000000 ? put_u_rec(v, 100000000000) : 0) +
  (v >= 10000000000 ? put_u_rec(v, 10000000000) : 0) +
  (v >= 1000000000 ? put_u_rec(v, 1000000000) : 0) +
  (v >= 100000000 ? put_u_rec(v, 100000000) : 0) +
  (v >= 10000000 ? put_u_rec(v, 10000000) : 0) +
  (v >= 1000000 ? put_u_rec(v, 1000000) : 0) +
  (v >= 100000 ? put_u_rec(v, 100000) : 0) +
  (v >= 10000 ? put_u_rec(v, 10000) : 0) +
  (v >= 1000 ? put_u_rec(v, 1000) : 0) +
  (v >= 100 ? put_u_rec(v, 100) : 0) +
  (v >= 10 ? put_u_rec(v, 10) : 0) +
  sys_write_byte(1, 48 + (v % 10));
effect(write)
fn put_i64(v:int) -> int = v < 0 ? (sys_write_byte(1, 45) + put_u64(0 - v)) : put_u64(v);
effect(write)
fn put_sp(d:int) -> int = sys_write_byte(1, 32);
effect(write)
fn put_nl(d:int) -> int = sys_write_byte(1, 10);

fn b64url8(o:int) -> int =
  is_b64url(cli_argv_byte(2, o)) == 1 && is_b64url(cli_argv_byte(2, o+1)) == 1 &&
  is_b64url(cli_argv_byte(2, o+2)) == 1 && is_b64url(cli_argv_byte(2, o+3)) == 1 &&
  is_b64url(cli_argv_byte(2, o+4)) == 1 && is_b64url(cli_argv_byte(2, o+5)) == 1 &&
  is_b64url(cli_argv_byte(2, o+6)) == 1 && is_b64url(cli_argv_byte(2, o+7)) == 1 ? 1 : 0;
fn b64url43(d:int) -> int =
  b64url8(0) == 1 && b64url8(8) == 1 && b64url8(16) == 1 && b64url8(24) == 1 && b64url8(32) == 1 &&
  is_b64url(cli_argv_byte(2, 40)) == 1 && is_b64url(cli_argv_byte(2, 41)) == 1 && is_b64url(cli_argv_byte(2, 42)) == 1 ? 1 : 0;

fn b64_step(st:int, c:int) -> int =
  st < 0 ? (0 - 1) :
  (st == 0 ? (is_b64_body(c) == 1 ? 1 : (0 - 1)) :
  (st == 1 ? (is_b64_body(c) == 1 ? 1 : (c == 61 ? 2 : (0 - 1))) :
  (st == 2 ? (c == 61 ? 3 : (0 - 1)) : (0 - 1))));
fn b64_1(o:int, n:int, st:int) -> int = o >= n || st < 0 ? st : b64_step(st, cli_argv_byte(2, o));
fn b64_8(o:int, n:int, st:int) -> int =
  let s = b64_1(o,n,st) in let s = b64_1(o+1,n,s) in let s = b64_1(o+2,n,s) in let s = b64_1(o+3,n,s) in
  let s = b64_1(o+4,n,s) in let s = b64_1(o+5,n,s) in let s = b64_1(o+6,n,s) in b64_1(o+7,n,s);
fn b64_64(o:int, n:int, st:int) -> int =
  let s = b64_8(o,n,st) in let s = b64_8(o+8,n,s) in let s = b64_8(o+16,n,s) in let s = b64_8(o+24,n,s) in
  let s = b64_8(o+32,n,s) in let s = b64_8(o+40,n,s) in let s = b64_8(o+48,n,s) in b64_8(o+56,n,s);
fn b64_all(n:int) -> int =
  let s = b64_64(0,n,0) in let s = b64_64(64,n,s) in let s = b64_64(128,n,s) in let s = b64_64(192,n,s) in
  let s = b64_64(256,n,s) in let s = b64_64(320,n,s) in let s = b64_64(384,n,s) in b64_64(448,n,s);

// ut-san streaming step (state: pos, err bit 16)
effect(write)
fn san_step(st:int, n:int) -> int =
  let err = (st >> 16) & 1 in
  let pos = st & 65535 in
  err == 1 || pos >= n ? st :
  (let b0 = cli_argv_byte(2, pos) in
   let b1 = cli_argv_byte(2, pos + 1) in
   let b2 = cli_argv_byte(2, pos + 2) in
   let b3 = cli_argv_byte(2, pos + 3) in
   let step = b0 < 128 ? 1 :
              (((b0 & 224) == 192 && pos + 1 < n) ? 2 :
              (((b0 & 240) == 224 && pos + 2 < n) ? 3 :
              (((b0 & 248) == 240 && pos + 3 < n) ? 4 : 0))) in
   step == 0 ? (st | 65536) :
   (let cp = step == 1 ? b0 :
             (step == 2 ? (((b0 & 31) << 6) | (b1 & 63)) :
             (step == 3 ? (((b0 & 15) << 12) | ((b1 & 63) << 6) | (b2 & 63)) :
                          (((b0 & 7) << 18) | ((b1 & 63) << 12) | ((b2 & 63) << 6) | (b3 & 63)))) in
    let w = ut_is_stripped(cp) == 1 ? 0 :
            ((step >= 1 ? sys_write_byte(1, b0) : 0) +
             (step >= 2 ? sys_write_byte(1, b1) : 0) +
             (step >= 3 ? sys_write_byte(1, b2) : 0) +
             (step >= 4 ? sys_write_byte(1, b3) : 0)) in
    w < (0 - 1000000) ? (st | 65536) : (pos + step)));
effect(write)
fn san_8(st:int, n:int) -> int =
  let s = san_step(st, n) in let s = san_step(s, n) in let s = san_step(s, n) in let s = san_step(s, n) in
  let s = san_step(s, n) in let s = san_step(s, n) in let s = san_step(s, n) in san_step(s, n);
effect(write)
fn san_64(st:int, n:int) -> int =
  let s = san_8(st, n) in let s = san_8(s, n) in let s = san_8(s, n) in let s = san_8(s, n) in
  let s = san_8(s, n) in let s = san_8(s, n) in let s = san_8(s, n) in san_8(s, n);
effect(write)
fn san_all(n:int) -> int = san_64(san_64(0, n), n);

// Check utf8 validity up front for ut-san so ERR_UTF8 emits clean stderr without partial stdout
fn san_chk(st:int, n:int) -> int =
  let err = (st >> 16) & 1 in
  let pos = st & 65535 in
  err == 1 || pos >= n ? st :
  (let b0 = cli_argv_byte(2, pos) in
   let step = b0 < 128 ? 1 :
              (((b0 & 224) == 192 && pos + 1 < n) ? 2 :
              (((b0 & 240) == 224 && pos + 2 < n) ? 3 :
              (((b0 & 248) == 240 && pos + 3 < n) ? 4 : 0))) in
   step == 0 ? (st | 65536) : (pos + step));
fn schk_8(st:int, n:int) -> int =
  let s = san_chk(st, n) in let s = san_chk(s, n) in let s = san_chk(s, n) in let s = san_chk(s, n) in
  let s = san_chk(s, n) in let s = san_chk(s, n) in let s = san_chk(s, n) in san_chk(s, n);
fn schk_64(st:int, n:int) -> int =
  let s = schk_8(st, n) in let s = schk_8(s, n) in let s = schk_8(s, n) in let s = schk_8(s, n) in
  let s = schk_8(s, n) in let s = schk_8(s, n) in let s = schk_8(s, n) in schk_8(s, n);
fn schk_all(n:int) -> int = schk_64(schk_64(0, n), n);

fn all_ok_i(i:int, n:int) -> int = i >= n || parse_i64_ok(i) == 1 ? 1 : 0;
fn all_ok_og(d:int) -> int =
  parse_i64_ok(2)==1 && parse_i64_ok(3)==1 && parse_i64_ok(4)==1 && parse_i64_ok(5)==1 &&
  parse_i64_ok(6)==1 && parse_i64_ok(7)==1 && parse_i64_ok(8)==1 && parse_i64_ok(9)==1 && parse_i64_ok(10)==1 ? 1 : 0;
fn all_ok_sm(d:int) -> int =
  parse_i64_ok(2)==1 && parse_i64_ok(3)==1 && parse_i64_ok(4)==1 && parse_i64_ok(5)==1 &&
  parse_i64_ok(6)==1 && parse_i64_ok(7)==1 && parse_i64_ok(8)==1 && parse_i64_ok(9)==1 &&
  parse_i64_ok(10)==1 && parse_i64_ok(11)==1 && parse_i64_ok(12)==1 && parse_i64_ok(13)==1 && parse_i64_ok(14)==1 ? 1 : 0;
fn all_ok_sa(d:int) -> int =
  parse_i64_ok(2)==1 && parse_i64_ok(3)==1 && parse_i64_ok(4)==1 && parse_i64_ok(5)==1 &&
  parse_i64_ok(6)==1 && parse_i64_ok(7)==1 && parse_i64_ok(8)==1 && parse_i64_ok(9)==1 ? 1 : 0;

// ut-surr step (st: 0,1,2; err=3)
fn surr_step(i:int, argc:int, st:int) -> int =
  st == 3 || i >= argc ? st :
  (let ok = parse_i64_ok(i) in
   let u = ok == 1 ? parse_i64_val(i) : (0 - 1) in
   (ok == 0 || u < 0 || u > 65535) ? 3 :
   (st == 2 ? 2 :
   (st == 1 ? (ut_is_lo(u) == 1 ? 0 : 2) :
   (ut_is_hi(u) == 1 ? 1 : (ut_is_lo(u) == 1 ? 2 : 0)))));
fn surr_all(argc:int) -> int =
  let s = 0 in
  let s = surr_step(2,argc,s) in let s = surr_step(3,argc,s) in let s = surr_step(4,argc,s) in let s = surr_step(5,argc,s) in
  let s = surr_step(6,argc,s) in let s = surr_step(7,argc,s) in let s = surr_step(8,argc,s) in let s = surr_step(9,argc,s) in
  let s = surr_step(10,argc,s) in let s = surr_step(11,argc,s) in let s = surr_step(12,argc,s) in let s = surr_step(13,argc,s) in
  let s = surr_step(14,argc,s) in let s = surr_step(15,argc,s) in let s = surr_step(16,argc,s) in surr_step(17,argc,s);

// ut-trunc step: pack end_u[0..15] | cnt[16..31] | prev_hi[32] | err[33]
fn tr_step(i:int, argc:int, max_cp:int, st:int) -> int =
  let err = (st >> 33) & 1 in
  err == 1 || i >= argc ? st :
  (let ok = parse_i64_ok(i) in
   let u = ok == 1 ? parse_i64_val(i) : (0 - 1) in
   (ok == 0 || u < 0 || u > 65535) ? (st | (1 << 33)) :
   (let eu = st & 65535 in
    let cnt = (st >> 16) & 65535 in
    let phi = (st >> 32) & 1 in
    phi == 1 ?
      (ut_is_lo(u) == 1 ? ((eu + 1) | (cnt << 16)) :
       (cnt >= max_cp ? (eu | (cnt << 16)) :
        ((eu + 1) | ((cnt + 1) << 16) | (ut_is_hi(u) << 32)))) :
      (cnt >= max_cp ? st :
       ((eu + 1) | ((cnt + 1) << 16) | (ut_is_hi(u) << 32)))));
fn tr_all(argc:int, max_cp:int) -> int =
  let s = 0 in
  let s = tr_step(3,argc,max_cp,s) in let s = tr_step(4,argc,max_cp,s) in let s = tr_step(5,argc,max_cp,s) in let s = tr_step(6,argc,max_cp,s) in
  let s = tr_step(7,argc,max_cp,s) in let s = tr_step(8,argc,max_cp,s) in let s = tr_step(9,argc,max_cp,s) in let s = tr_step(10,argc,max_cp,s) in
  let s = tr_step(11,argc,max_cp,s) in let s = tr_step(12,argc,max_cp,s) in let s = tr_step(13,argc,max_cp,s) in let s = tr_step(14,argc,max_cp,s) in
  let s = tr_step(15,argc,max_cp,s) in let s = tr_step(16,argc,max_cp,s) in let s = tr_step(17,argc,max_cp,s) in tr_step(18,argc,max_cp,s);

effect(write)
fn err_argc(fd:int) -> int =
  let w0 = put_u56(fd, 20075164072038981, 7) in
  w0 + put_u56(fd, 2627, 2);
effect(write)
fn err_int(fd:int) -> int =
  let w0 = put_u56(fd, 23729975082504773, 7) in
  w0 + put_u56(fd, 10, 1);
effect(write)
fn err_cmd(fd:int) -> int =
  let w0 = put_u56(fd, 19225250173702725, 7) in
  w0 + put_u56(fd, 10, 1);
effect(write)
fn err_utf8(fd:int) -> int =
  let w0 = put_u56(fd, 19795974017929797, 7) in
  w0 + put_u56(fd, 2616, 2);
effect(write)
fn err_unit(fd:int) -> int =
  let w0 = put_u56(fd, 20633801878295109, 7) in
  w0 + put_u56(fd, 2644, 2);
effect(write)
fn p_10(fd:int) -> int = put_u56(fd, 170926129, 4);
effect(write)
fn p_00(fd:int) -> int = put_u56(fd, 170926128, 4);
effect(write)
fn p_01(fd:int) -> int = put_u56(fd, 170991664, 4);
effect(write)
fn p_02(fd:int) -> int = put_u56(fd, 171057200, 4);
effect(write)
fn p_03(fd:int) -> int = put_u56(fd, 171122736, 4);
effect(write)
fn p_04(fd:int) -> int = put_u56(fd, 171188272, 4);
effect(write)
fn p_05(fd:int) -> int = put_u56(fd, 171253808, 4);
effect(write)
fn p_0sp(fd:int) -> int = put_u56(fd, 8240, 2);
fn is_og_key_id(ai:int) -> int = eq_u56(ai, 0, 12799850448775023, 7) == 1 && eq_u56(ai, 7, 25705, 2) == 1 && cli_argv_byte(ai, 9) == 0 ? 1 : 0;
fn is_og_b64(ai:int) -> int = eq_u56(ai, 0, 57408180021103, 6) == 1 && cli_argv_byte(ai, 6) == 0 ? 1 : 0;
fn is_og_binding(ai:int) -> int = eq_u56(ai, 0, 28268896568829807, 7) == 1 && eq_u56(ai, 7, 6778473, 3) == 1 && cli_argv_byte(ai, 10) == 0 ? 1 : 0;
fn is_ut_san(ai:int) -> int = eq_u56(ai, 0, 121364823241845, 6) == 1 && cli_argv_byte(ai, 6) == 0 ? 1 : 0;
fn is_ut_surr(ai:int) -> int = eq_u56(ai, 0, 32213996114113653, 7) == 1 && cli_argv_byte(ai, 7) == 0 ? 1 : 0;
fn is_ut_trunc(ai:int) -> int = eq_u56(ai, 0, 31091381874029685, 7) == 1 && eq_u56(ai, 7, 99, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn is_sc_media(ai:int) -> int = eq_u56(ai, 0, 29665259340784499, 7) == 1 && eq_u56(ai, 7, 97, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;
fn is_sc_aud(ai:int) -> int = eq_u56(ai, 0, 110455304315763, 6) == 1 && cli_argv_byte(ai, 6) == 0 ? 1 : 0;
fn is_sc_story(ai:int) -> int = eq_u56(ai, 0, 32210693284258675, 7) == 1 && eq_u56(ai, 7, 121, 1) == 1 && cli_argv_byte(ai, 8) == 0 ? 1 : 0;

effect(write, exit_group)
fn cmd_og_key_id(argc:int) -> int =
  argc != 3 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let n = len512(2) in
   let w = (n == 43 && b64url43(0) == 1) ? p_10(1) : p_00(1) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_og_b64(argc:int) -> int =
  argc != 3 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let n = len512(2) in
   let ok = (n > 0 && n <= 512 && (n & 3) == 0 && b64_all(n) >= 1) ? 1 : 0 in
   let w = ok == 1 ? p_10(1) : p_01(1) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_og_binding(argc:int) -> int =
  argc != 11 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_og(0) == 0 ? (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let r0 = parse_i64_val(2) in let r1 = parse_i64_val(3) in let r2 = parse_i64_val(4) in
    let r3 = parse_i64_val(5) in let r4 = parse_i64_val(6) in let r5 = parse_i64_val(7) in
    let r6 = parse_i64_val(8) in let r7 = parse_i64_val(9) in let r8 = parse_i64_val(10) in
    let w = r0 != 1 ? p_01(1) :
            ((r1 != 1 || r2 != 1) ? p_02(1) :
            ((r3 == 1 || r4 == 1) ? p_03(1) :
            ((r5 != 1 || r8 <= r6) ? p_04(1) :
            (r7 > r8 ? p_05(1) : p_10(1))))) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_ut_san(argc:int) -> int =
  argc != 3 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let n = len512(2) in
   let chk = schk_all(n) in
   ((chk >> 16) & 1) == 1 ? (let w = err_utf8(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let w = san_all(n) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_ut_surr(argc:int) -> int =
  let st = surr_all(argc) in
  st == 3 ? (let w = err_unit(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let w = put_i64(st == 0 ? 0 : 1) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0));

effect(write, exit_group)
fn cmd_ut_trunc(argc:int) -> int =
  argc < 3 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (let mcp_ok = parse_i64_ok(2) in
   let mcp = mcp_ok == 1 ? parse_i64_val(2) : (0 - 1) in
   (mcp_ok == 0 || mcp < 0) ? (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let len = argc - 3 in
    (mcp == 0 || len == 0) ? (let w = put_i64(0) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
    (len <= mcp ? (let w = put_i64(len) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)) :
     (let st = tr_all(argc, mcp) in
      ((st >> 33) & 1) == 1 ? (let w = err_unit(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
      (let w = put_i64(st & 65535) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0))))));

effect(write, exit_group)
fn cmd_sc_media(argc:int) -> int =
  argc != 15 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_sm(0) == 0 ? (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let sub = parse_i64_val(2) in let alen = parse_i64_val(3) in let kind = parse_i64_val(4) in
    let fid_ok = parse_i64_val(5) in let w_ok = parse_i64_val(6) in let wv = sc_clamp_dim(parse_i64_val(7)) in
    let h_ok = parse_i64_val(8) in let hv = sc_clamp_dim(parse_i64_val(9)) in let d_pres = parse_i64_val(10) in
    let d_ok = parse_i64_val(11) in let dur = parse_i64_val(12) in let p_pres = parse_i64_val(13) in
    let p_ok = parse_i64_val(14) in
    let err = (sub == 1 && alen != 1) ? 1 : ((sub == 2 && alen != 1) ? 2 :
              ((kind != 1 && kind != 2) ? 3 : (fid_ok != 1 ? 4 :
              ((w_ok != 1 || wv <= 0) ? 5 : (wv > 16384 ? 6 :
              ((h_ok != 1 || hv <= 0) ? 7 : (hv > 16384 ? 8 :
              ((20 * wv < hv || wv > 20 * hv) ? 9 :
              ((kind == 2 && (d_pres != 1 || d_ok != 1 || dur <= 0)) ? 10 :
              ((kind == 1 && d_pres == 1) ? 11 :
              ((p_pres == 1 && p_ok != 1) ? 12 :
              ((kind == 1 && p_pres == 1) ? 13 :
              ((sub == 1 && kind != 2) ? 14 :
              ((sub == 1 && dur > 180000) ? 15 :
              ((sub == 1 && p_pres != 1) ? 16 :
              ((sub == 2 && kind == 2 && dur > 60000) ? 17 : 0)))))))))))))))) in
    let w = err == 0 ? p_10(1) : (p_0sp(1) + put_i64(err) + put_nl(0)) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_sc_aud(argc:int) -> int =
  argc != 10 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (all_ok_sa(0) == 0 ? (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let aud = parse_i64_val(2) in let o_ok = parse_i64_val(3) in let oid = parse_i64_val(4) in
    let v_ok = parse_i64_val(5) in let vid = parse_i64_val(6) in let f_ok = parse_i64_val(7) in
    let fol = parse_i64_val(8) in let nb = parse_i64_val(9) in
    let ok = (o_ok == 1 && oid > 0 && v_ok == 1 && vid > 0 && (aud == 1 || aud == 2) &&
              f_ok == 1 && nb == 1 && (oid == vid || aud == 1 || fol == 1)) ? 1 : 0 in
    let w = put_i64(ok) + put_nl(0) in sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn cmd_sc_story(argc:int) -> int =
  argc != 6 ? (let w = err_argc(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (parse_i64_ok(2)==0 || parse_i64_ok(3)==0 || parse_i64_ok(4)==0 || parse_i64_ok(5)==0 ?
   (let w = err_int(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
   (let c_ok = parse_i64_val(2) in let c_at = parse_i64_val(3) in
    let n_ok = parse_i64_val(4) in let now = parse_i64_val(5) in
    let valid = (c_ok == 1 && c_at >= 0 && c_at <= 9007199254654591) ? 1 : 0 in
    let exp = valid == 1 ? (c_at + 86400) : 0 in
    let act = (valid == 1 && n_ok == 1 && exp > now) ? 1 : 0 in
    let w = put_i64(valid) + put_sp(0) + put_i64(exp) + put_sp(0) + put_i64(act) + put_nl(0) in
    sys_exit(w < (0 - 1000000) ? 99 : 0)));

effect(write, exit_group)
fn main(d:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? (let w = err_cmd(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)) :
  (is_og_key_id(1)==1 ? cmd_og_key_id(argc) :
  (is_og_b64(1)==1 ? cmd_og_b64(argc) :
  (is_og_binding(1)==1 ? cmd_og_binding(argc) :
  (is_ut_san(1)==1 ? cmd_ut_san(argc) :
  (is_ut_surr(1)==1 ? cmd_ut_surr(argc) :
  (is_ut_trunc(1)==1 ? cmd_ut_trunc(argc) :
  (is_sc_media(1)==1 ? cmd_sc_media(argc) :
  (is_sc_aud(1)==1 ? cmd_sc_aud(argc) :
  (is_sc_story(1)==1 ? cmd_sc_story(argc) :
   (let w = err_cmd(2) in sys_exit(w < (0 - 1000000) ? 99 : 1)))))))))));

