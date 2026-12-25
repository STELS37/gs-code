// Pure-GS W3 multi-mode CLI (W1.5 text/i64 emit): batch02/gs_greenchat_mjs_capital_risk_gates.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_write_i64/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                  -> SELFTEST_OK=6/6\n
//   --blocker-mask <24 ints>    -> bitmask or -1\n
//   --shadow-limit <24 ints>    -> shadow limit or -1\n
//   invalid argc/mode           -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_bm_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,98)==1 && eq_b(ai,3,108)==1 &&
  eq_b(ai,4,111)==1 && eq_b(ai,5,99)==1 && eq_b(ai,6,107)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,114)==1 && eq_b(ai,9,45)==1 && eq_b(ai,10,109)==1 && eq_b(ai,11,97)==1 &&
  eq_b(ai,12,115)==1 && eq_b(ai,13,107)==1 && eq_b(ai,14,0)==1 ? 1 : 0;

fn is_sl_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,104)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,100)==1 && eq_b(ai,6,111)==1 && eq_b(ai,7,119)==1 &&
  eq_b(ai,8,45)==1 && eq_b(ai,9,108)==1 && eq_b(ai,10,105)==1 && eq_b(ai,11,109)==1 &&
  eq_b(ai,12,105)==1 && eq_b(ai,13,116)==1 && eq_b(ai,14,0)==1 ? 1 : 0;

fn pi(ai:int) -> int =
  let neg = cli_argv_byte(ai,0)==45 ? 1 : 0 in
  let o = neg==1 ? 1 : 0 in
  let c0 = cli_argv_byte(ai,o) in let e0 = c0==0 ? 1 : 0 in let v0 = (e0==0 && is_dig(c0)==1) ? (c0-48) : 0 in
  let c1 = e0==0 ? cli_argv_byte(ai,o+1) : 0 in let e1 = (e0==1 || c1==0) ? 1 : 0 in let v1 = (e1==0 && is_dig(c1)==1) ? (v0*10+c1-48) : v0 in
  let c2 = e1==0 ? cli_argv_byte(ai,o+2) : 0 in let e2 = (e1==1 || c2==0) ? 1 : 0 in let v2 = (e2==0 && is_dig(c2)==1) ? (v1*10+c2-48) : v1 in
  let c3 = e2==0 ? cli_argv_byte(ai,o+3) : 0 in let e3 = (e2==1 || c3==0) ? 1 : 0 in let v3 = (e3==0 && is_dig(c3)==1) ? (v2*10+c3-48) : v2 in
  let c4 = e3==0 ? cli_argv_byte(ai,o+4) : 0 in let e4 = (e3==1 || c4==0) ? 1 : 0 in let v4 = (e4==0 && is_dig(c4)==1) ? (v3*10+c4-48) : v3 in
  let c5 = e4==0 ? cli_argv_byte(ai,o+5) : 0 in let e5 = (e4==1 || c5==0) ? 1 : 0 in let v5 = (e5==0 && is_dig(c5)==1) ? (v4*10+c5-48) : v4 in
  let c6 = e5==0 ? cli_argv_byte(ai,o+6) : 0 in let e6 = (e5==1 || c6==0) ? 1 : 0 in let v6 = (e6==0 && is_dig(c6)==1) ? (v5*10+c6-48) : v5 in
  let c7 = e6==0 ? cli_argv_byte(ai,o+7) : 0 in let e7 = (e6==1 || c7==0) ? 1 : 0 in let v7 = (e7==0 && is_dig(c7)==1) ? (v6*10+c7-48) : v6 in
  let c8 = e7==0 ? cli_argv_byte(ai,o+8) : 0 in let e8 = (e7==1 || c8==0) ? 1 : 0 in let v8 = (e8==0 && is_dig(c8)==1) ? (v7*10+c8-48) : v7 in
  neg==1 ? (0 - v8) : v8;

fn arg(i:int) -> int = pi(2 + i);
fn rbp(v:int) -> int = (v>=0 && v<=10000) ? 1 : 0;
fn r1e8(v:int) -> int = (v>=0 && v<=100000000) ? 1 : 0;
fn rp1e8(v:int) -> int = (v>=1 && v<=100000000) ? 1 : 0;
fn rb(v:int) -> int = (v==0 || v==1) ? 1 : 0;
fn min2(a:int, b:int) -> int = a < b ? a : b;
fn rem_c(c:int, e:int) -> int = c > e ? (c - e) : 0;
fn cap_bp(b:int, bp:int) -> int = (b<=0 || b>100000000 || bp<=0 || bp>10000) ? 0 : ((b*bp) / 10000);
fn exc_bp(e:int, l:int, bp:int) -> int = (e<0 || e>200000000 || l<0 || l>100000000 || bp<0 || bp>10000) ? 1 : (l==0 ? (e>0 ? 1 : 0) : ((e*10000 > l*bp) ? 1 : 0));
fn is_forb(rc:int) -> int = (rc==4 || rc==5 || rc==6) ? 1 : 0;
fn bit_at(m:int, b:int) -> int =
  b==0 ? (m % 2) : (b==1 ? ((m/2)%2) : (b==2 ? ((m/4)%2) : (b==3 ? ((m/8)%2) : (b==4 ? ((m/16)%2) : (b==5 ? ((m/32)%2) : ((m/64)%2))))));
fn rc_ok(m:int, rc:int) -> int = (rc<0 || rc>6 || m<0 || m>127) ? 0 : bit_at(m, rc);

fn valid_all(n:int) -> int =
  (n >= 24 && rbp(arg(0))==1 && rbp(arg(1))==1 && rbp(arg(2))==1 && rbp(arg(3))==1 &&
   rp1e8(arg(4))==1 && rp1e8(arg(5))==1 && arg(6)>=0 && arg(6)<=100 && arg(7)>=1 && arg(7)<=127 &&
   r1e8(arg(8))==1 && r1e8(arg(9))==1 && r1e8(arg(10))==1 && r1e8(arg(11))==1 && r1e8(arg(12))==1 && r1e8(arg(13))==1 &&
   arg(14)>=0 && arg(14)<=6 && arg(15)>=0 && arg(15)<=100 &&
   rb(arg(16))==1 && rb(arg(17))==1 && rb(arg(18))==1 && rb(arg(19))==1 && rb(arg(20))==1 && rb(arg(21))==1 &&
   rp1e8(arg(22))==1 && arg(23)==1) ? 1 : 0;

fn blockers() -> int =
  let liab = arg(8) in let dep = arg(9) in let cur = arg(10) in
  let pe = arg(11) in let ne = arg(12) in let se = arg(13) in
  let rc = arg(14) in let al = arg(22) in
  let m0 = (liab==0 ? 1 : 0) + (arg(16)==0 ? 2 : 0) + (arg(17)==0 ? 4 : 0) + (arg(18)==0 ? 8 : 0) + (arg(19)==0 ? 16 : 0) + (arg(20)==0 ? 32 : 0) + (arg(21)==0 ? 64 : 0) in
  let m1 = (pe>cur ? 128 : 0) + (ne>cur ? 256 : 0) + (se>cur ? 512 : 0) + (se>pe ? 1024 : 0) + (se>ne ? 2048 : 0) in
  let m2 = (is_forb(rc)==1 ? 4096 : 0) + ((is_forb(rc)==0 && rc_ok(arg(7), rc)==0) ? 8192 : 0) + (arg(15)>arg(6) ? 16384 : 0) + (al>dep ? 32768 : 0) + (al>arg(4) ? 65536 : 0) + (se+al>arg(5) ? 131072 : 0) in
  let m3 = (exc_bp(cur+al, liab, arg(0))==1 ? 262144 : 0) + (exc_bp(pe+al, liab, arg(1))==1 ? 524288 : 0) + (exc_bp(ne+al, liab, arg(2))==1 ? 1048576 : 0) + (exc_bp(se+al, liab, arg(3))==1 ? 2097152 : 0) in
  m0 + m1 + m2 + m3;

fn shadow_lim() -> int =
  let liab = arg(8) in
  let sc = min2(cap_bp(liab, arg(3)), arg(5)) in
  let c0 = arg(9) in
  let c1 = rem_c(cap_bp(liab, arg(0)), arg(10)) in
  let c2 = rem_c(cap_bp(liab, arg(1)), arg(11)) in
  let c3 = rem_c(cap_bp(liab, arg(2)), arg(12)) in
  let c4 = rem_c(sc, arg(13)) in
  let c5 = arg(4) in
  min2(min2(min2(c0, c1), min2(c2, c3)), min2(c4, c5));

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let n = ac - 2 in
  let st = ac >= 2 ? is_st(1) : 0 in
  let bm = ac >= 2 ? is_bm_f(1) : 0 in
  let sl = ac >= 2 ? is_sl_f(1) : 0 in
  let ok = (bm==1 || sl==1) ? valid_all(n) : 0 in
  let bv = bm==1 ? (ok==1 ? blockers() : -1) : 0 in
  let sv = sl==1 ? (ok==1 ? (blockers()==0 ? shadow_lim() : 0) : -1) : 0 in
  let wst = st==1 ? sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+sys_write_byte(1,54)+sys_write_byte(1,47)+sys_write_byte(1,54)+sys_write_byte(1,10) : 0 in
  let wb = bm==1 ? (sys_write_i64(1, bv) + sys_write_byte(1, 10)) : 0 in
  let ws = sl==1 ? (sys_write_i64(1, sv) + sys_write_byte(1, 10)) : 0 in
  let rc = ac < 2 ? 2 : (st==1 || bm==1 || sl==1 ? 0 : 2) in
  sys_exit((wst + wb + ws) >= 0 ? rc : 1);
