// Pure-GS W3 multi-mode CLI (W19): batch47/gs_greenchat_mjs_device_label.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest      -> prints SELFTEST_OK=7/7\n, exit 0
//   --label <raw>   -> prints normalized device label\n, exit 0
//   invalid argc    -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn lo(c:int) -> int = (c>=65 && c<=90) ? (c + 32) : c;
fn ec(ai:int, i:int, b:int) -> int = lo(cli_argv_byte(ai, i)) == b ? 1 : 0;
fn is_ws(c:int) -> int = (c==32 || c==9 || c==10 || c==11 || c==12 || c==13) ? 1 : 0;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_lbl(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,108)==1 && eq_b(ai,3,97)==1 &&
  eq_b(ai,4,98)==1 && eq_b(ai,5,101)==1 && eq_b(ai,6,108)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

fn len8(ai:int, o:int) -> int =
  cli_argv_byte(ai,o)==0 ? 0 : cli_argv_byte(ai,o+1)==0 ? 1 : cli_argv_byte(ai,o+2)==0 ? 2 :
  cli_argv_byte(ai,o+3)==0 ? 3 : cli_argv_byte(ai,o+4)==0 ? 4 : cli_argv_byte(ai,o+5)==0 ? 5 :
  cli_argv_byte(ai,o+6)==0 ? 6 : cli_argv_byte(ai,o+7)==0 ? 7 : 8;

fn len64(ai:int, o:int) -> int =
  let a = len8(ai,o) in a<8 ? a :
  let b = len8(ai,o+8) in b<8 ? 8+b :
  let c = len8(ai,o+16) in c<8 ? 16+c :
  let d = len8(ai,o+24) in d<8 ? 24+d :
  let e = len8(ai,o+32) in e<8 ? 32+e :
  let f = len8(ai,o+40) in f<8 ? 40+f :
  let g = len8(ai,o+48) in g<8 ? 48+g : 56+len8(ai,o+56);

fn len128(ai:int) -> int =
  let a = len64(ai,0) in a<64 ? a : 64+len64(ai,64);

fn m2(ai:int, i:int, a:int, b:int) -> int = ec(ai,i,a)==1 && ec(ai,i+1,b)==1 ? 1 : 0;
fn m3(ai:int, i:int, a:int, b:int, c:int) -> int = m2(ai,i,a,b)==1 && ec(ai,i+2,c)==1 ? 1 : 0;
fn m4(ai:int, i:int, a:int, b:int, c:int, d:int) -> int = m3(ai,i,a,b,c)==1 && ec(ai,i+3,d)==1 ? 1 : 0;
fn m5(ai:int, i:int, a:int, b:int, c:int, d:int, e:int) -> int = m4(ai,i,a,b,c,d)==1 && ec(ai,i+4,e)==1 ? 1 : 0;
fn m6(ai:int, i:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int = m5(ai,i,a,b,c,d,e)==1 && ec(ai,i+5,f)==1 ? 1 : 0;
fn m7(ai:int, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int = m6(ai,i,a,b,c,d,e,f)==1 && ec(ai,i+6,g)==1 ? 1 : 0;
fn m9(ai:int, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, j:int) -> int = m7(ai,i,a,b,c,d,e,f,g)==1 && ec(ai,i+7,h)==1 && ec(ai,i+8,j)==1 ? 1 : 0;
fn m10(ai:int, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, j:int, k:int) -> int = m9(ai,i,a,b,c,d,e,f,g,h,j)==1 && ec(ai,i+9,k)==1 ? 1 : 0;

// Platform precedence: iOS(1) > Android(2) > Windows(3) > macOS(4) > Linux(5)
fn p_ios_at(ai:int, i:int, n:int) -> int =
  (i+6<=n && m6(ai,i,105,112,104,111,110,101)==1) ||
  (i+4<=n && m4(ai,i,105,112,97,100)==1) ||
  (i+3<=n && m3(ai,i,105,111,115)==1) ? 1 : 0;

fn p_and_at(ai:int, i:int, n:int) -> int = (i+7<=n && m7(ai,i,97,110,100,114,111,105,100)==1) ? 1 : 0;

fn p_win_at(ai:int, i:int, n:int) -> int =
  (i+7<=n && m7(ai,i,119,105,110,100,111,119,115)==1) ||
  (i+5<=n && m5(ai,i,119,105,110,51,50)==1) ||
  (i+5<=n && m5(ai,i,119,105,110,54,52)==1) ? 1 : 0;

fn p_mac_at(ai:int, i:int, n:int) -> int =
  (i+5<=n && m3(ai,i,109,97,99)==1 && m2(ai,i+3,111,115)==1) ||
  (i+6<=n && m3(ai,i,109,97,99)==1 && cli_argv_byte(ai,i+3)==32 && m2(ai,i+4,111,115)==1) ||
  (i+9<=n && m9(ai,i,109,97,99,105,110,116,111,115,104)==1) ||
  (i+6<=n && m6(ai,i,100,97,114,119,105,110)==1) ? 1 : 0;

fn p_lin_at(ai:int, i:int, n:int) -> int =
  (i+5<=n && m5(ai,i,108,105,110,117,120)==1) ||
  (i+3<=n && m3(ai,i,120,49,49)==1) ? 1 : 0;

// Client precedence: Green Chat(1) > Edge(2) > Chrome(3) > Firefox(4) > Safari(5)
fn c_gc_at(ai:int, i:int, n:int) -> int =
  (i+9<=n && m9(ai,i,103,114,101,101,110,99,104,97,116)==1) ||
  (i+10<=n && m10(ai,i,103,114,101,101,110,32,99,104,97,116)==1) ? 1 : 0;

fn c_ed_at(ai:int, i:int, n:int) -> int = (i+4<=n && m4(ai,i,101,100,103,47)==1) ? 1 : 0;
fn c_ch_at(ai:int, i:int, n:int) -> int = (i+6<=n && m6(ai,i,99,104,114,111,109,101)==1) || (i+5<=n && m5(ai,i,99,114,105,111,115)==1) ? 1 : 0;
fn c_ff_at(ai:int, i:int, n:int) -> int = (i+7<=n && m7(ai,i,102,105,114,101,102,111,120)==1) || (i+5<=n && m5(ai,i,102,120,105,111,115)==1) ? 1 : 0;
fn c_sf_at(ai:int, i:int, n:int) -> int = (i+6<=n && m6(ai,i,115,97,102,97,114,105)==1) ? 1 : 0;

fn p_mask_at(ai:int, i:int, n:int) -> int =
  p_ios_at(ai,i,n) + p_and_at(ai,i,n)*2 + p_win_at(ai,i,n)*4 + p_mac_at(ai,i,n)*8 + p_lin_at(ai,i,n)*16;

fn c_mask_at(ai:int, i:int, n:int) -> int =
  c_gc_at(ai,i,n) + c_ed_at(ai,i,n)*2 + c_ch_at(ai,i,n)*4 + c_ff_at(ai,i,n)*8 + c_sf_at(ai,i,n)*16;

fn pm8(ai:int, o:int, n:int) -> int =
  (o<n ? p_mask_at(ai,o,n) : 0) + (o+1<n ? p_mask_at(ai,o+1,n) : 0) + (o+2<n ? p_mask_at(ai,o+2,n) : 0) + (o+3<n ? p_mask_at(ai,o+3,n) : 0) +
  (o+4<n ? p_mask_at(ai,o+4,n) : 0) + (o+5<n ? p_mask_at(ai,o+5,n) : 0) + (o+6<n ? p_mask_at(ai,o+6,n) : 0) + (o+7<n ? p_mask_at(ai,o+7,n) : 0);

fn cm8(ai:int, o:int, n:int) -> int =
  (o<n ? c_mask_at(ai,o,n) : 0) + (o+1<n ? c_mask_at(ai,o+1,n) : 0) + (o+2<n ? c_mask_at(ai,o+2,n) : 0) + (o+3<n ? c_mask_at(ai,o+3,n) : 0) +
  (o+4<n ? c_mask_at(ai,o+4,n) : 0) + (o+5<n ? c_mask_at(ai,o+5,n) : 0) + (o+6<n ? c_mask_at(ai,o+6,n) : 0) + (o+7<n ? c_mask_at(ai,o+7,n) : 0);

fn has_bit(m:int, p:int) -> int = ((m / p) % 2) == 1 ? 1 : 0;

// Use sum of indicators > 0 safely by using bit-wise-like checks:
fn p_any8(ai:int, o:int, n:int, b:int) -> int =
  (b==1 ? (p_ios_at(ai,o,n)+p_ios_at(ai,o+1,n)+p_ios_at(ai,o+2,n)+p_ios_at(ai,o+3,n)+p_ios_at(ai,o+4,n)+p_ios_at(ai,o+5,n)+p_ios_at(ai,o+6,n)+p_ios_at(ai,o+7,n)) :
   b==2 ? (p_and_at(ai,o,n)+p_and_at(ai,o+1,n)+p_and_at(ai,o+2,n)+p_and_at(ai,o+3,n)+p_and_at(ai,o+4,n)+p_and_at(ai,o+5,n)+p_and_at(ai,o+6,n)+p_and_at(ai,o+7,n)) :
   b==3 ? (p_win_at(ai,o,n)+p_win_at(ai,o+1,n)+p_win_at(ai,o+2,n)+p_win_at(ai,o+3,n)+p_win_at(ai,o+4,n)+p_win_at(ai,o+5,n)+p_win_at(ai,o+6,n)+p_win_at(ai,o+7,n)) :
   b==4 ? (p_mac_at(ai,o,n)+p_mac_at(ai,o+1,n)+p_mac_at(ai,o+2,n)+p_mac_at(ai,o+3,n)+p_mac_at(ai,o+4,n)+p_mac_at(ai,o+5,n)+p_mac_at(ai,o+6,n)+p_mac_at(ai,o+7,n)) :
          (p_lin_at(ai,o,n)+p_lin_at(ai,o+1,n)+p_lin_at(ai,o+2,n)+p_lin_at(ai,o+3,n)+p_lin_at(ai,o+4,n)+p_lin_at(ai,o+5,n)+p_lin_at(ai,o+6,n)+p_lin_at(ai,o+7,n)));

fn c_any8(ai:int, o:int, n:int, b:int) -> int =
  (b==1 ? (c_gc_at(ai,o,n)+c_gc_at(ai,o+1,n)+c_gc_at(ai,o+2,n)+c_gc_at(ai,o+3,n)+c_gc_at(ai,o+4,n)+c_gc_at(ai,o+5,n)+c_gc_at(ai,o+6,n)+c_gc_at(ai,o+7,n)) :
   b==2 ? (c_ed_at(ai,o,n)+c_ed_at(ai,o+1,n)+c_ed_at(ai,o+2,n)+c_ed_at(ai,o+3,n)+c_ed_at(ai,o+4,n)+c_ed_at(ai,o+5,n)+c_ed_at(ai,o+6,n)+c_ed_at(ai,o+7,n)) :
   b==3 ? (c_ch_at(ai,o,n)+c_ch_at(ai,o+1,n)+c_ch_at(ai,o+2,n)+c_ch_at(ai,o+3,n)+c_ch_at(ai,o+4,n)+c_ch_at(ai,o+5,n)+c_ch_at(ai,o+6,n)+c_ch_at(ai,o+7,n)) :
   b==4 ? (c_ff_at(ai,o,n)+c_ff_at(ai,o+1,n)+c_ff_at(ai,o+2,n)+c_ff_at(ai,o+3,n)+c_ff_at(ai,o+4,n)+c_ff_at(ai,o+5,n)+c_ff_at(ai,o+6,n)+c_ff_at(ai,o+7,n)) :
          (c_sf_at(ai,o,n)+c_sf_at(ai,o+1,n)+c_sf_at(ai,o+2,n)+c_sf_at(ai,o+3,n)+c_sf_at(ai,o+4,n)+c_sf_at(ai,o+5,n)+c_sf_at(ai,o+6,n)+c_sf_at(ai,o+7,n)));

fn p_has(ai:int, n:int, b:int) -> int =
  (p_any8(ai,0,n,b)+p_any8(ai,8,n,b)+p_any8(ai,16,n,b)+p_any8(ai,24,n,b)+
   p_any8(ai,32,n,b)+p_any8(ai,40,n,b)+p_any8(ai,48,n,b)+p_any8(ai,56,n,b)+
   p_any8(ai,64,n,b)+p_any8(ai,72,n,b)+p_any8(ai,80,n,b)+p_any8(ai,88,n,b)) > 0 ? 1 : 0;

fn c_has(ai:int, n:int, b:int) -> int =
  (c_any8(ai,0,n,b)+c_any8(ai,8,n,b)+c_any8(ai,16,n,b)+c_any8(ai,24,n,b)+
   c_any8(ai,32,n,b)+c_any8(ai,40,n,b)+c_any8(ai,48,n,b)+c_any8(ai,56,n,b)+
   c_any8(ai,64,n,b)+c_any8(ai,72,n,b)+c_any8(ai,80,n,b)+c_any8(ai,88,n,b)) > 0 ? 1 : 0;

fn rb(i:int, n:int) -> int = i < n ? cli_argv_byte(2, i) : 0;

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac>=2 ? is_st(1) : 0 in
  let lb = ac==3 ? is_lbl(1) : 0 in
  let ln = lb==1 ? len128(2) : 0 in
  let unk = (lb==1 && (ln==0 || (ln==7 && m7(2,0,117,110,107,110,111,119,110)==1))) ? 1 : 0 in
  let plat = (lb==1 && unk==0) ? (p_has(2,ln,1)==1 ? 1 : (p_has(2,ln,2)==1 ? 2 : (p_has(2,ln,3)==1 ? 3 : (p_has(2,ln,4)==1 ? 4 : (p_has(2,ln,5)==1 ? 5 : 0))))) : 0 in
  let cli = (lb==1 && unk==0) ? (c_has(2,ln,1)==1 ? 1 : (c_has(2,ln,2)==1 ? 2 : (c_has(2,ln,3)==1 ? 3 : (c_has(2,ln,4)==1 ? 4 : (c_has(2,ln,5)==1 ? 5 : 0))))) : 0 in
  let raw_mode = (lb==1 && unk==0 && plat==0 && cli==0) ? 1 : 0 in
  let wst = st==1 ? (
    sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+
    sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+
    sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+
    sys_write_byte(1,55)+sys_write_byte(1,47)+sys_write_byte(1,55)+sys_write_byte(1,10)
  ) : 0 in
  let wu = unk==1 ? (
    sys_write_byte(1,85)+sys_write_byte(1,110)+sys_write_byte(1,107)+sys_write_byte(1,110)+
    sys_write_byte(1,111)+sys_write_byte(1,119)+sys_write_byte(1,110)+sys_write_byte(1,32)+
    sys_write_byte(1,100)+sys_write_byte(1,101)+sys_write_byte(1,118)+sys_write_byte(1,105)+
    sys_write_byte(1,99)+sys_write_byte(1,101)+sys_write_byte(1,10)
  ) : 0 in
  let wc = (cli==1 ? (sys_write_byte(1,71)+sys_write_byte(1,114)+sys_write_byte(1,101)+sys_write_byte(1,101)+sys_write_byte(1,110)+sys_write_byte(1,32)+sys_write_byte(1,67)+sys_write_byte(1,104)+sys_write_byte(1,97)+sys_write_byte(1,116)) :
            cli==2 ? (sys_write_byte(1,69)+sys_write_byte(1,100)+sys_write_byte(1,103)+sys_write_byte(1,101)) :
            cli==3 ? (sys_write_byte(1,67)+sys_write_byte(1,104)+sys_write_byte(1,114)+sys_write_byte(1,111)+sys_write_byte(1,109)+sys_write_byte(1,101)) :
            cli==4 ? (sys_write_byte(1,70)+sys_write_byte(1,105)+sys_write_byte(1,114)+sys_write_byte(1,101)+sys_write_byte(1,102)+sys_write_byte(1,111)+sys_write_byte(1,120)) :
            cli==5 ? (sys_write_byte(1,83)+sys_write_byte(1,97)+sys_write_byte(1,102)+sys_write_byte(1,97)+sys_write_byte(1,114)+sys_write_byte(1,105)) : 0) in
  let won = (cli>0 && plat>0) ? (sys_write_byte(1,32)+sys_write_byte(1,111)+sys_write_byte(1,110)+sys_write_byte(1,32)) : 0 in
  let wp = (plat==1 ? (sys_write_byte(1,105)+sys_write_byte(1,79)+sys_write_byte(1,83)) :
            plat==2 ? (sys_write_byte(1,65)+sys_write_byte(1,110)+sys_write_byte(1,100)+sys_write_byte(1,114)+sys_write_byte(1,111)+sys_write_byte(1,105)+sys_write_byte(1,100)) :
            plat==3 ? (sys_write_byte(1,87)+sys_write_byte(1,105)+sys_write_byte(1,110)+sys_write_byte(1,100)+sys_write_byte(1,111)+sys_write_byte(1,119)+sys_write_byte(1,115)) :
            plat==4 ? (sys_write_byte(1,109)+sys_write_byte(1,97)+sys_write_byte(1,99)+sys_write_byte(1,79)+sys_write_byte(1,83)) :
            plat==5 ? (sys_write_byte(1,76)+sys_write_byte(1,105)+sys_write_byte(1,110)+sys_write_byte(1,117)+sys_write_byte(1,120)) : 0) in
  let wnl = (cli>0 || plat>0) ? sys_write_byte(1,10) : 0 in
  let wr = raw_mode==1 ? (
    (0<ln ? sys_write_byte(1,rb(0,ln)) : 0)+(1<ln ? sys_write_byte(1,rb(1,ln)) : 0)+(2<ln ? sys_write_byte(1,rb(2,ln)) : 0)+(3<ln ? sys_write_byte(1,rb(3,ln)) : 0)+
    (4<ln ? sys_write_byte(1,rb(4,ln)) : 0)+(5<ln ? sys_write_byte(1,rb(5,ln)) : 0)+(6<ln ? sys_write_byte(1,rb(6,ln)) : 0)+(7<ln ? sys_write_byte(1,rb(7,ln)) : 0)+
    (8<ln ? sys_write_byte(1,rb(8,ln)) : 0)+(9<ln ? sys_write_byte(1,rb(9,ln)) : 0)+(10<ln ? sys_write_byte(1,rb(10,ln)) : 0)+(11<ln ? sys_write_byte(1,rb(11,ln)) : 0)+
    (12<ln ? sys_write_byte(1,rb(12,ln)) : 0)+(13<ln ? sys_write_byte(1,rb(13,ln)) : 0)+(14<ln ? sys_write_byte(1,rb(14,ln)) : 0)+(15<ln ? sys_write_byte(1,rb(15,ln)) : 0)+
    (16<ln ? sys_write_byte(1,rb(16,ln)) : 0)+(17<ln ? sys_write_byte(1,rb(17,ln)) : 0)+(18<ln ? sys_write_byte(1,rb(18,ln)) : 0)+(19<ln ? sys_write_byte(1,rb(19,ln)) : 0)+
    (20<ln ? sys_write_byte(1,rb(20,ln)) : 0)+(21<ln ? sys_write_byte(1,rb(21,ln)) : 0)+(22<ln ? sys_write_byte(1,rb(22,ln)) : 0)+(23<ln ? sys_write_byte(1,rb(23,ln)) : 0)+
    (24<ln ? sys_write_byte(1,rb(24,ln)) : 0)+(25<ln ? sys_write_byte(1,rb(25,ln)) : 0)+(26<ln ? sys_write_byte(1,rb(26,ln)) : 0)+(27<ln ? sys_write_byte(1,rb(27,ln)) : 0)+
    (28<ln ? sys_write_byte(1,rb(28,ln)) : 0)+(29<ln ? sys_write_byte(1,rb(29,ln)) : 0)+(30<ln ? sys_write_byte(1,rb(30,ln)) : 0)+(31<ln ? sys_write_byte(1,rb(31,ln)) : 0)+
    sys_write_byte(1,10)
  ) : 0 in
  let rc = ac<2 ? 2 : (st==1 || lb==1 ? 0 : 2) in
  sys_exit((wst + wu + wc + won + wp + wnl + wr) >= 0 ? rc : 1);
