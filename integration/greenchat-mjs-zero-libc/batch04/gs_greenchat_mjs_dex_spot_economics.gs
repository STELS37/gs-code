// Pure-GS W3 multi-mode CLI (W1.5 text/i64 emit): batch04/gs_greenchat_mjs_dex_spot_economics.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_write_i64/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                  -> SELFTEST_OK=6/6\n
//   --reason <19 ints>          -> reason code (-1, 0..6)\n
//   --min-contribution <19 int> -> contrib or -1000000000\n
//   invalid argc/mode           -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_reason_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,114)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,97)==1 && eq_b(ai,5,115)==1 && eq_b(ai,6,111)==1 && eq_b(ai,7,110)==1 && eq_b(ai,8,0)==1 ? 1 : 0;

fn is_mc_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,109)==1 && eq_b(ai,3,105)==1 &&
  eq_b(ai,4,110)==1 && eq_b(ai,5,45)==1 && eq_b(ai,6,99)==1 && eq_b(ai,7,111)==1 &&
  eq_b(ai,8,110)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,114)==1 && eq_b(ai,11,105)==1 &&
  eq_b(ai,12,98)==1 && eq_b(ai,13,117)==1 && eq_b(ai,14,116)==1 && eq_b(ai,15,105)==1 &&
  eq_b(ai,16,111)==1 && eq_b(ai,17,110)==1 && eq_b(ai,18,0)==1 ? 1 : 0;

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
fn vbool(v:int) -> int = (v==0 || v==1) ? 1 : 0;
fn vcap(v:int) -> int = (v>=0 && v<=100000000) ? 1 : 0;
fn ceil_bp(amt:int, bp:int) -> int = (amt<=0 || amt>100000000 || bp<=0 || bp>=10000) ? 0 : ((amt*bp + 9999) / 10000);

fn valid_b() -> int =
  let hb = arg(9) in
  let c_obs = arg(11) in let c_exp = arg(12) in let now = arg(4) in
  hb==0 ? 1 : ((hb==1 && vbool(arg(10))==1 && vcap(c_obs)==1 && c_exp>=1 && c_exp<=100000000 && c_exp>c_obs && c_obs<=now &&
     vcap(arg(13))==1 && vcap(arg(14))==1 && vcap(arg(15))==1 &&
     vcap(arg(16))==1 && vcap(arg(17))==1 && vcap(arg(18))==1) ? 1 : 0);

fn valid_all(n:int) -> int =
  let buy = arg(0) in let min_buy = arg(1) in let q_obs = arg(2) in let q_exp = arg(3) in let now = arg(4) in
  let hmn = arg(7) in let mn = arg(8) in
  (n >= 19 && buy>=1 && buy<=100000000 && min_buy>=1 && min_buy<=buy &&
   vcap(q_obs)==1 && q_exp>=1 && q_exp<=100000000 && q_exp>q_obs &&
   vcap(now)==1 && q_obs<=now && arg(5)>=0 && arg(5)<=9999 && arg(6)>=0 && arg(6)<=9999 &&
   vbool(hmn)==1 && (hmn==0 || (mn>=1 && mn<=100000000)) && valid_b()==1) ? 1 : 0;

fn plat_cost() -> int =
  let nn = arg(16) + arg(17) + arg(18) in
  arg(10)==1 ? nn : (arg(13) + arg(14) + arg(15) + nn);

fn reason(n:int) -> int =
  let ok = valid_all(n) in
  let buy = arg(0) in let min_buy = arg(1) in let q_exp = arg(3) in let now = arg(4) in
  let min_fee = ceil_bp(min_buy, arg(5)) in
  let min_net = min_buy - min_fee in
  let tgt = ceil_bp(buy, arg(6)) in
  let contrib = min_fee - plat_cost() in
  ok==0 ? -1 :
  (q_exp <= now ? 1 :
   (min_net <= 0 ? 2 :
    ((arg(7)==1 && min_net < arg(8)) ? 3 :
     (arg(9)==0 ? 4 :
      (arg(12) <= now ? 5 :
       ((contrib <= 0 || contrib < tgt) ? 6 : 0))))));

fn min_contrib(n:int) -> int =
  (valid_all(n)==0 || arg(9)==0) ? -1000000000 : (ceil_bp(arg(1), arg(5)) - plat_cost());

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let n = ac - 2 in
  let st = ac >= 2 ? is_st(1) : 0 in
  let rf = ac >= 2 ? is_reason_f(1) : 0 in
  let mf = ac >= 2 ? is_mc_f(1) : 0 in
  let rval = rf==1 ? reason(n) : 0 in
  let mval = mf==1 ? min_contrib(n) : 0 in
  let wst = st==1 ? sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+sys_write_byte(1,54)+sys_write_byte(1,47)+sys_write_byte(1,54)+sys_write_byte(1,10) : 0 in
  let wr = rf==1 ? (sys_write_i64(1, rval) + sys_write_byte(1, 10)) : 0 in
  let wm = mf==1 ? (sys_write_i64(1, mval) + sys_write_byte(1, 10)) : 0 in
  let rc = ac < 2 ? 2 : (st==1 || rf==1 || mf==1 ? 0 : 2) in
  sys_exit((wst + wr + wm) >= 0 ? rc : 1);
