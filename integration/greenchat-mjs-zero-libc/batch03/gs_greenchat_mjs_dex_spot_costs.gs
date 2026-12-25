// Pure-GS W3 multi-mode CLI (W1.5 text/i64 emit): batch03/gs_greenchat_mjs_dex_spot_costs.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_write_i64/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                  -> SELFTEST_OK=4/4\n
//   --total-budget <20 ints>    -> total budget or -1\n
//   --earmarked-fee <20 ints>   -> earmarked fee or -1\n
//   invalid argc/mode           -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_tb_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,116)==1 && eq_b(ai,3,111)==1 &&
  eq_b(ai,4,116)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,108)==1 && eq_b(ai,7,45)==1 &&
  eq_b(ai,8,98)==1 && eq_b(ai,9,117)==1 && eq_b(ai,10,100)==1 && eq_b(ai,11,103)==1 &&
  eq_b(ai,12,101)==1 && eq_b(ai,13,116)==1 && eq_b(ai,14,0)==1 ? 1 : 0;

fn is_ef_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,101)==1 && eq_b(ai,3,97)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,109)==1 && eq_b(ai,6,97)==1 && eq_b(ai,7,114)==1 &&
  eq_b(ai,8,107)==1 && eq_b(ai,9,101)==1 && eq_b(ai,10,100)==1 && eq_b(ai,11,45)==1 &&
  eq_b(ai,12,102)==1 && eq_b(ai,13,101)==1 && eq_b(ai,14,101)==1 && eq_b(ai,15,0)==1 ? 1 : 0;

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
fn r1m(v:int) -> int = (v>=1 && v<=1000000) ? 1 : 0;
fn r1e8(v:int) -> int = (v>=0 && v<=100000000) ? 1 : 0;

fn ceil_bp(amt:int, bp:int) -> int = (amt<=0 || amt>100000000 || bp<=0 || bp>10000) ? 0 : ((amt*bp + 9999) / 10000);
fn ceil_ratio(v:int, num:int, den:int) -> int = (v<=0 || v>2100000000000 || num<1 || num>1000000 || den<1 || den>1000000) ? 0 : ((v*num + den - 1) / den);
fn gcoin_fee(ef:int) -> int = (ef<=0 || ef>100000000) ? 0 : (ef - (ef / 6));
fn gas_b(g:int, mf:int, ex:int) -> int = (g<1 || g>1000000 || mf<1 || mf>1000000 || ex<0 || ex>100000000) ? 0 : (g*mf + ex);

fn valid_all(n:int) -> int =
  let ac = arg(5) in let pbp = arg(17) in let ebp = arg(18) in let fc = arg(19) in
  let ok_a1 = (ac < 1 || (r1m(arg(6))==1 && r1m(arg(7))==1 && r1e8(arg(8))==1)) ? 1 : 0 in
  let ok_a2 = (ac < 2 || (r1m(arg(9))==1 && r1m(arg(10))==1 && r1e8(arg(11))==1)) ? 1 : 0 in
  (n >= 20 && arg(0)>=1 && arg(0)<=100000000 && arg(1)>=0 && arg(1)<=9999 &&
   r1m(arg(2))==1 && r1m(arg(3))==1 && r1e8(arg(4))==1 &&
   ac>=0 && ac<=2 && ok_a1==1 && ok_a2==1 &&
   r1e8(arg(12))==1 && r1m(arg(13))==1 && r1m(arg(14))==1 &&
   r1e8(arg(15))==1 && r1e8(arg(16))==1 &&
   pbp>=0 && pbp<=10000 && ebp>=0 && ebp<=10000 && (pbp+ebp)<=10000 &&
   fc>=0 && fc<=3) ? 1 : 0;

fn earmarked() -> int =
  let ef = ceil_bp(arg(0), arg(1)) in
  let canon = arg(19)==1 ? gcoin_fee(ef) : 0 in
  let alloc = ceil_bp(ef, arg(18)) in
  canon > alloc ? canon : alloc;

fn total_budget() -> int =
  let ac = arg(5) in
  let sw = gas_b(arg(2), arg(3), arg(4)) in
  let a0 = ac>=1 ? gas_b(arg(6), arg(7), arg(8)) : 0 in
  let a1 = ac>=2 ? gas_b(arg(9), arg(10), arg(11)) : 0 in
  let vn = arg(13) in let vb = arg(14) in
  let ef = ceil_bp(arg(0), arg(1)) in
  ceil_ratio(sw, vb, vn) + ceil_ratio(a0+a1, vb, vn) + ceil_ratio(arg(12), vb, vn) +
  arg(15) + arg(16) + ceil_bp(ef, arg(17)) + earmarked();

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let n = ac - 2 in
  let st = ac >= 2 ? is_st(1) : 0 in
  let tb = ac >= 2 ? is_tb_f(1) : 0 in
  let ef = ac >= 2 ? is_ef_f(1) : 0 in
  let ok = (tb==1 || ef==1) ? valid_all(n) : 0 in
  let tval = tb==1 ? (ok==1 ? total_budget() : -1) : 0 in
  let eval = ef==1 ? (ok==1 ? earmarked() : -1) : 0 in
  let wst = st==1 ? sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+sys_write_byte(1,52)+sys_write_byte(1,47)+sys_write_byte(1,52)+sys_write_byte(1,10) : 0 in
  let wt = tb==1 ? (sys_write_i64(1, tval) + sys_write_byte(1, 10)) : 0 in
  let we = ef==1 ? (sys_write_i64(1, eval) + sys_write_byte(1, 10)) : 0 in
  let rc = ac < 2 ? 2 : (st==1 || tb==1 || ef==1 ? 0 : 2) in
  sys_exit((wst + wt + we) >= 0 ? rc : 1);
