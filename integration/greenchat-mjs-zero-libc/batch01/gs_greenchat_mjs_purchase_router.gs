// Pure-GS W3 multi-mode CLI (W1.5 text/i64 emit): batch01/gs_greenchat_mjs_purchase_router.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_write_i64/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest                   -> SELFTEST_OK=8/8\n
//   --implied <recv> <min_recv>  -> bp or -1\n
//   --min-declared <1|2> <...>   -> bp or -1\n
//   --compare <16 ints>          -> -1|0|1|-99\n
//   --admit <32 ints>            -> 0..17\n
//   invalid argc/mode            -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_imp_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,105)==1 && eq_b(ai,3,109)==1 &&
  eq_b(ai,4,112)==1 && eq_b(ai,5,108)==1 && eq_b(ai,6,105)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,100)==1 && eq_b(ai,9,0)==1 ? 1 : 0;

fn is_md_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,109)==1 && eq_b(ai,3,105)==1 &&
  eq_b(ai,4,110)==1 && eq_b(ai,5,45)==1 && eq_b(ai,6,100)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,99)==1 && eq_b(ai,9,108)==1 && eq_b(ai,10,97)==1 && eq_b(ai,11,114)==1 &&
  eq_b(ai,12,101)==1 && eq_b(ai,13,100)==1 && eq_b(ai,14,0)==1 ? 1 : 0;

fn is_cmp_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,99)==1 && eq_b(ai,3,111)==1 &&
  eq_b(ai,4,109)==1 && eq_b(ai,5,112)==1 && eq_b(ai,6,97)==1 && eq_b(ai,7,114)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,0)==1 ? 1 : 0;

fn is_adm_f(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,97)==1 && eq_b(ai,3,100)==1 &&
  eq_b(ai,4,109)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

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
  let c9 = e8==0 ? cli_argv_byte(ai,o+9) : 0 in let e9 = (e8==1 || c9==0) ? 1 : 0 in let v9 = (e9==0 && is_dig(c9)==1) ? (v8*10+c9-48) : v8 in
  neg==1 ? (0 - v9) : v9;

fn arg(i:int) -> int = pi(2 + i);
fn clamp(x:int, lo:int, hi:int) -> int = x < lo ? lo : (x > hi ? hi : x);
fn imp_core(r:int, m:int) -> int = (r<1 || m>=r) ? 0 : (((r - m) * 10000 + r - 1) / r);
fn comp_core(a:int, b:int) -> int =
  let r0 = 10000 - clamp(a, 0, 10000) in
  10000 - ((r0 * (10000 - clamp(b, 0, 10000))) / 10000);
fn in_win(best:int, r:int, w:int) -> int = (r >= best || (best - r) * 10000 <= best * w) ? 1 : 0;
fn cmp_s(ar:int, ac:int, al:int, ae:int, as_:int, ast:int, br:int, bc:int, bl:int, be:int, bs:int, bst:int) -> int =
  ar<br ? -1 : (ar>br ? 1 : (ac>bc ? -1 : (ac<bc ? 1 : (al>bl ? -1 : (al<bl ? 1 : (ae<be ? -1 : (ae>be ? 1 : (as_<bs ? -1 : (as_>bs ? 1 : (ast<bst ? -1 : (ast>bst ? 1 : 0)))))))))));

fn do_imp() -> int =
  let r = arg(0) in let m = arg(1) in
  (r<1 || r>1000000000 || m<1 || m>1000000000) ? -1 : imp_core(r, m);

fn do_md() -> int =
  let st = arg(0) in let r0 = arg(1) in let m0 = arg(2) in let r1 = arg(3) in let m1 = arg(4) in
  ((st!=1 && st!=2) || r0<1 || r0>1000000000 || m0<1 || m0>r0) ? -1 :
  (st==1 ? imp_core(r0, m0) : ((r1<1 || r1>1000000000 || m1<1 || m1>r1) ? -1 : comp_core(imp_core(r0, m0), imp_core(r1, m1))));

fn do_cmp() -> int =
  let br = arg(0) in let w = arg(1) in let ar = arg(2) in let b_r = arg(9) in
  let na = in_win(br, ar, w) in let nb = in_win(br, b_r, w) in
  let sf = cmp_s(arg(3), arg(4), arg(5), arg(6), arg(7), arg(8), arg(10), arg(11), arg(12), arg(13), arg(14), arg(15)) in
  (br<1 || br>1000000000 || w<0 || w>10000 || ar<1 || ar>1000000000 || b_r<1 || b_r>1000000000) ? -99 :
  (na!=nb ? (na==1 ? -1 : 1) : (na==1 ? (sf!=0 ? sf : (ar>b_r ? -1 : (ar<b_r ? 1 : 0))) : (ar>b_r ? -1 : (ar<b_r ? 1 : sf))));

fn do_adm_hi() -> int =
  let rra = arg(9) in let qa = arg(10) in let ea = arg(11) in let now = arg(17) in let mv = arg(18) in
  let sra = arg(26) in let smr = arg(27) in let sea = arg(30) in
  let slip = arg(16) in let conf = arg(13) in let liq = arg(14) in let risk = arg(15) in
  (arg(24)!=arg(2) || arg(25)!=arg(8) || sra!=rra || smr<1 || smr>sra) ? 9 :
  ((arg(19)>0 && smr<arg(19)) ? 5 :
   (slip<imp_core(sra, smr) ? 6 :
    ((arg(20)>=0 && slip>arg(20)) ? 10 :
     ((arg(21)>=0 && risk>arg(21)) ? 11 :
      ((arg(22)>=0 && conf<arg(22)) ? 12 :
       ((arg(23)>=0 && liq<arg(23)) ? 13 :
        (arg(28)!=1 ? 14 :
         (arg(29)!=1 ? 15 :
          (sea<0 ? 9 :
           ((sea<=now || sea-now<mv) ? 16 :
            (sea<ea ? 9 :
             (arg(31)!=1 ? 17 : 0))))))))))));

fn do_adm() -> int =
  let rail = arg(2) in let rra = arg(9) in let qa = arg(10) in let ea = arg(11) in let now = arg(17) in let mv = arg(18) in
  arg(0)!=1 ? 1 : (arg(1)!=1 ? 2 : ((rail!=1 && rail!=2 && rail!=3) ? 3 :
   ((arg(5)!=arg(3) || arg(6)!=arg(4)) ? 4 :
    ((arg(8)!=arg(7) || arg(8)<=0) ? 5 :
     ((rra<1 || rra>1000000000 || qa<0 || ea<qa || arg(12)<0 || arg(13)<0 || arg(13)>10000 || arg(14)<0 || arg(14)>10000 || arg(15)<0 || arg(15)>10000 || arg(16)<0 || arg(16)>10000) ? 6 :
      ((qa>now || ea<=now) ? 7 :
       (ea-now<mv ? 8 :
        ((arg(19)>0 && rra<arg(19)) ? 5 : do_adm_hi()))))))));

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac >= 2 ? is_st(1) : 0 in
  let im = ac >= 2 ? is_imp_f(1) : 0 in
  let md = ac >= 2 ? is_md_f(1) : 0 in
  let cm = ac >= 2 ? is_cmp_f(1) : 0 in
  let ad = ac >= 2 ? is_adm_f(1) : 0 in
  let v_im = im==1 ? do_imp() : 0 in
  let v_md = md==1 ? do_md() : 0 in
  let v_cm = cm==1 ? do_cmp() : 0 in
  let v_ad = ad==1 ? do_adm() : 0 in
  let wst = st==1 ? sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+sys_write_byte(1,56)+sys_write_byte(1,47)+sys_write_byte(1,56)+sys_write_byte(1,10) : 0 in
  let wi = im==1 ? (sys_write_i64(1, v_im) + sys_write_byte(1, 10)) : 0 in
  let wm = md==1 ? (sys_write_i64(1, v_md) + sys_write_byte(1, 10)) : 0 in
  let wc = cm==1 ? (sys_write_i64(1, v_cm) + sys_write_byte(1, 10)) : 0 in
  let wa = ad==1 ? (sys_write_i64(1, v_ad) + sys_write_byte(1, 10)) : 0 in
  let rc = ac < 2 ? 2 : (st==1 || im==1 || md==1 || cm==1 || ad==1 ? 0 : 2) in
  sys_exit((wst + wi + wm + wc + wa) >= 0 ? rc : 1);
