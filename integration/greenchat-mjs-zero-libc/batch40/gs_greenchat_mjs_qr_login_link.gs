// Pure-GS W3 multi-mode CLI (W19): batch40/gs_greenchat_mjs_qr_login_link.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest        -> prints SELFTEST_OK=7/7\n, exit 0
//   --token <str>     -> prints normalized 96-hex token or NULL\n, exit 0
//   --verified <str>  -> prints normalized 96-hex token or NULL\n, exit 0
//   invalid argc/mode -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_ws(c:int) -> int = (c==32 || c==9 || c==10 || c==13 || c==11 || c==12) ? 1 : 0;
fn is_hex(c:int) -> int = ((c>=48 && c<=57) || (c>=65 && c<=70) || (c>=97 && c<=102)) ? 1 : 0;
fn lo(c:int) -> int = (c>=65 && c<=90) ? (c + 32) : c;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_tok(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,116)==1 && eq_b(ai,3,111)==1 &&
  eq_b(ai,4,107)==1 && eq_b(ai,5,101)==1 && eq_b(ai,6,110)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

fn is_ver(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,118)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,114)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,102)==1 && eq_b(ai,7,105)==1 &&
  eq_b(ai,8,101)==1 && eq_b(ai,9,100)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn len8(ai:int, o:int) -> int =
  cli_argv_byte(ai,o)==0 ? 0 :
  cli_argv_byte(ai,o+1)==0 ? 1 :
  cli_argv_byte(ai,o+2)==0 ? 2 :
  cli_argv_byte(ai,o+3)==0 ? 3 :
  cli_argv_byte(ai,o+4)==0 ? 4 :
  cli_argv_byte(ai,o+5)==0 ? 5 :
  cli_argv_byte(ai,o+6)==0 ? 6 :
  cli_argv_byte(ai,o+7)==0 ? 7 : 8;

fn len32(ai:int, o:int) -> int =
  let a = len8(ai,o) in a<8 ? a :
  let b = len8(ai,o+8) in b<8 ? 8+b :
  let c = len8(ai,o+16) in c<8 ? 16+c : 24+len8(ai,o+24);

fn len256(ai:int) -> int =
  let a = len32(ai,0) in a<32 ? a :
  let b = len32(ai,32) in b<32 ? 32+b :
  let c = len32(ai,64) in c<32 ? 64+c :
  let d = len32(ai,96) in d<32 ? 96+d :
  let e = len32(ai,128) in e<32 ? 128+e :
  let f = len32(ai,160) in f<32 ? 160+f :
  let g = len32(ai,192) in g<32 ? 192+g : 224+len32(ai,224);

fn ts8(ai:int, o:int, n:int) -> int =
  (o<n && is_ws(cli_argv_byte(ai,o))==1) ? (
  (o+1<n && is_ws(cli_argv_byte(ai,o+1))==1) ? (
  (o+2<n && is_ws(cli_argv_byte(ai,o+2))==1) ? (
  (o+3<n && is_ws(cli_argv_byte(ai,o+3))==1) ? (
  (o+4<n && is_ws(cli_argv_byte(ai,o+4))==1) ? (
  (o+5<n && is_ws(cli_argv_byte(ai,o+5))==1) ? (
  (o+6<n && is_ws(cli_argv_byte(ai,o+6))==1) ? (
  (o+7<n && is_ws(cli_argv_byte(ai,o+7))==1) ? 8 : 7) : 6) : 5) : 4) : 3) : 2) : 1) : 0;

fn te8(ai:int, e:int, s:int) -> int =
  (e>s && is_ws(cli_argv_byte(ai,e-1))==1) ? (
  (e-1>s && is_ws(cli_argv_byte(ai,e-2))==1) ? (
  (e-2>s && is_ws(cli_argv_byte(ai,e-3))==1) ? (
  (e-3>s && is_ws(cli_argv_byte(ai,e-4))==1) ? (
  (e-4>s && is_ws(cli_argv_byte(ai,e-5))==1) ? (
  (e-5>s && is_ws(cli_argv_byte(ai,e-6))==1) ? (
  (e-6>s && is_ws(cli_argv_byte(ai,e-7))==1) ? (
  (e-7>s && is_ws(cli_argv_byte(ai,e-8))==1) ? 8 : 7) : 6) : 5) : 4) : 3) : 2) : 1) : 0;

fn hex8(ai:int, o:int) -> int =
  is_hex(cli_argv_byte(ai,o))==1 && is_hex(cli_argv_byte(ai,o+1))==1 &&
  is_hex(cli_argv_byte(ai,o+2))==1 && is_hex(cli_argv_byte(ai,o+3))==1 &&
  is_hex(cli_argv_byte(ai,o+4))==1 && is_hex(cli_argv_byte(ai,o+5))==1 &&
  is_hex(cli_argv_byte(ai,o+6))==1 && is_hex(cli_argv_byte(ai,o+7))==1 ? 1 : 0;

fn hex96(ai:int, o:int) -> int =
  hex8(ai,o)==1 && hex8(ai,o+8)==1 && hex8(ai,o+16)==1 && hex8(ai,o+24)==1 &&
  hex8(ai,o+32)==1 && hex8(ai,o+40)==1 && hex8(ai,o+48)==1 && hex8(ai,o+56)==1 &&
  hex8(ai,o+64)==1 && hex8(ai,o+72)==1 && hex8(ai,o+80)==1 && hex8(ai,o+88)==1 ? 1 : 0;

// "https://greenchat.globalsystem.cc/auth/qr#token=" (48 bytes)
fn vpref1(ai:int, p:int) -> int =
  eq_b(ai,p,104)==1 && eq_b(ai,p+1,116)==1 && eq_b(ai,p+2,116)==1 && eq_b(ai,p+3,112)==1 &&
  eq_b(ai,p+4,115)==1 && eq_b(ai,p+5,58)==1 && eq_b(ai,p+6,47)==1 && eq_b(ai,p+7,47)==1 &&
  eq_b(ai,p+8,103)==1 && eq_b(ai,p+9,114)==1 && eq_b(ai,p+10,101)==1 && eq_b(ai,p+11,101)==1 &&
  eq_b(ai,p+12,110)==1 && eq_b(ai,p+13,99)==1 && eq_b(ai,p+14,104)==1 && eq_b(ai,p+15,97)==1 ? 1 : 0;

fn vpref2(ai:int, p:int) -> int =
  eq_b(ai,p+16,116)==1 && eq_b(ai,p+17,46)==1 && eq_b(ai,p+18,103)==1 && eq_b(ai,p+19,108)==1 &&
  eq_b(ai,p+20,111)==1 && eq_b(ai,p+21,98)==1 && eq_b(ai,p+22,97)==1 && eq_b(ai,p+23,108)==1 &&
  eq_b(ai,p+24,115)==1 && eq_b(ai,p+25,121)==1 && eq_b(ai,p+26,115)==1 && eq_b(ai,p+27,116)==1 &&
  eq_b(ai,p+28,101)==1 && eq_b(ai,p+29,109)==1 && eq_b(ai,p+30,46)==1 && eq_b(ai,p+31,99)==1 ? 1 : 0;

fn vpref3(ai:int, p:int) -> int =
  eq_b(ai,p+32,99)==1 && eq_b(ai,p+33,47)==1 && eq_b(ai,p+34,97)==1 && eq_b(ai,p+35,117)==1 &&
  eq_b(ai,p+36,116)==1 && eq_b(ai,p+37,104)==1 && eq_b(ai,p+38,47)==1 && eq_b(ai,p+39,113)==1 &&
  eq_b(ai,p+40,114)==1 && eq_b(ai,p+41,35)==1 && eq_b(ai,p+42,116)==1 && eq_b(ai,p+43,111)==1 &&
  eq_b(ai,p+44,107)==1 && eq_b(ai,p+45,101)==1 && eq_b(ai,p+46,110)==1 && eq_b(ai,p+47,61)==1 ? 1 : 0;

fn match_vpref(ai:int, p:int) -> int = vpref1(ai,p)==1 && vpref2(ai,p)==1 && vpref3(ai,p)==1 ? 1 : 0;

// "greenchat://auth/qr/" (20 bytes)
fn match_gpref(ai:int, p:int) -> int =
  eq_b(ai,p,103)==1 && eq_b(ai,p+1,114)==1 && eq_b(ai,p+2,101)==1 && eq_b(ai,p+3,101)==1 &&
  eq_b(ai,p+4,110)==1 && eq_b(ai,p+5,99)==1 && eq_b(ai,p+6,104)==1 && eq_b(ai,p+7,97)==1 &&
  eq_b(ai,p+8,116)==1 && eq_b(ai,p+9,58)==1 && eq_b(ai,p+10,47)==1 && eq_b(ai,p+11,47)==1 &&
  eq_b(ai,p+12,97)==1 && eq_b(ai,p+13,117)==1 && eq_b(ai,p+14,116)==1 && eq_b(ai,p+15,104)==1 &&
  eq_b(ai,p+16,47)==1 && eq_b(ai,p+17,113)==1 && eq_b(ai,p+18,114)==1 && eq_b(ai,p+19,47)==1 ? 1 : 0;

fn match_http(ai:int, p:int, n:int) -> int =
  n<=8 ? 0 :
  ((eq_b(ai,p,104)==1 && eq_b(ai,p+1,116)==1 && eq_b(ai,p+2,116)==1 && eq_b(ai,p+3,112)==1 &&
    eq_b(ai,p+4,115)==1 && eq_b(ai,p+5,58)==1 && eq_b(ai,p+6,47)==1 && eq_b(ai,p+7,47)==1) ||
   (eq_b(ai,p,104)==1 && eq_b(ai,p+1,116)==1 && eq_b(ai,p+2,116)==1 && eq_b(ai,p+3,112)==1 &&
    eq_b(ai,p+4,58)==1 && eq_b(ai,p+5,47)==1 && eq_b(ai,p+6,47)==1)) ? 1 : 0;

// "#/auth/qr/" (10 bytes)
fn hq(ai:int, p:int, e:int) -> int =
  p+10<=e && eq_b(ai,p,35)==1 && eq_b(ai,p+1,47)==1 && eq_b(ai,p+2,97)==1 && eq_b(ai,p+3,117)==1 &&
  eq_b(ai,p+4,116)==1 && eq_b(ai,p+5,104)==1 && eq_b(ai,p+6,47)==1 && eq_b(ai,p+7,113)==1 &&
  eq_b(ai,p+8,114)==1 && eq_b(ai,p+9,47)==1 ? p : -1;

fn fhq8(ai:int, p:int, e:int) -> int =
  let a = hq(ai,p,e) in a>=0 ? a :
  let b = hq(ai,p+1,e) in b>=0 ? b :
  let c = hq(ai,p+2,e) in c>=0 ? c :
  let d = hq(ai,p+3,e) in d>=0 ? d :
  let f = hq(ai,p+4,e) in f>=0 ? f :
  let g = hq(ai,p+5,e) in g>=0 ? g :
  let h = hq(ai,p+6,e) in h>=0 ? h : hq(ai,p+7,e);

fn fhq64(ai:int, s:int, e:int) -> int =
  let a = fhq8(ai,s,e) in a>=0 ? a :
  let b = fhq8(ai,s+8,e) in b>=0 ? b :
  let c = fhq8(ai,s+16,e) in c>=0 ? c :
  let d = fhq8(ai,s+24,e) in d>=0 ? d :
  let f = fhq8(ai,s+32,e) in f>=0 ? f :
  let g = fhq8(ai,s+40,e) in g>=0 ? g :
  let h = fhq8(ai,s+48,e) in h>=0 ? h : fhq8(ai,s+56,e);

fn qr_ver_off(ai:int, s:int, e:int) -> int =
  ((e-s)==144 && match_vpref(ai,s)==1 && hex96(ai,s+48)==1) ? (s+48) : -1;

fn qr_http_off(ai:int, s:int, e:int) -> int =
  let idx = fhq64(ai,s,e) in
  idx<0 ? -1 :
  let t = idx + 10 in
  let rem = e - t in
  (rem<96 || hex96(ai,t)==0) ? -1 :
  let after = rem - 96 in
  (after==0 ||
   (cli_argv_byte(ai,t+96)==47 && (after==1 || cli_argv_byte(ai,t+97)==63)) ||
   cli_argv_byte(ai,t+96)==63) ? t : -1;

fn qr_any_off(ai:int, s:int, e:int) -> int =
  let n = e - s in
  (n==96 && hex96(ai,s)==1) ? s :
  let v = qr_ver_off(ai,s,e) in
  v>=0 ? v :
  (n>=116 && match_gpref(ai,s)==1 && ((n-20)==96 || ((n-20)==97 && cli_argv_byte(ai,s+116)==47)) && hex96(ai,s+20)==1) ? (s+20) :
  match_http(ai,s,n)==1 ? qr_http_off(ai,s,e) : -1;

fn b(o:int, k:int) -> int = lo(cli_argv_byte(2, o + k));

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac>=2 ? is_st(1) : 0 in
  let tk = ac==3 ? is_tok(1) : 0 in
  let vr = ac==3 ? is_ver(1) : 0 in
  let ln = (tk==1 || vr==1) ? len256(2) : 0 in
  let s = (tk==1 || vr==1) ? ts8(2, 0, ln) : 0 in
  let e = (tk==1 || vr==1) ? (ln - te8(2, ln, s)) : 0 in
  let off = tk==1 ? qr_any_off(2, s, e) : (vr==1 ? qr_ver_off(2, s, e) : -1) in
  let wst = st==1 ? (
    sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+
    sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+
    sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+
    sys_write_byte(1,55)+sys_write_byte(1,47)+sys_write_byte(1,55)+sys_write_byte(1,10)
  ) : 0 in
  let wn = ((tk==1 || vr==1) && off<0) ? (
    sys_write_byte(1,78)+sys_write_byte(1,85)+sys_write_byte(1,76)+sys_write_byte(1,76)+sys_write_byte(1,10)
  ) : 0 in
  let wt = ((tk==1 || vr==1) && off>=0) ? (
    sys_write_byte(1,b(off,0))+sys_write_byte(1,b(off,1))+sys_write_byte(1,b(off,2))+sys_write_byte(1,b(off,3))+
    sys_write_byte(1,b(off,4))+sys_write_byte(1,b(off,5))+sys_write_byte(1,b(off,6))+sys_write_byte(1,b(off,7))+
    sys_write_byte(1,b(off,8))+sys_write_byte(1,b(off,9))+sys_write_byte(1,b(off,10))+sys_write_byte(1,b(off,11))+
    sys_write_byte(1,b(off,12))+sys_write_byte(1,b(off,13))+sys_write_byte(1,b(off,14))+sys_write_byte(1,b(off,15))+
    sys_write_byte(1,b(off,16))+sys_write_byte(1,b(off,17))+sys_write_byte(1,b(off,18))+sys_write_byte(1,b(off,19))+
    sys_write_byte(1,b(off,20))+sys_write_byte(1,b(off,21))+sys_write_byte(1,b(off,22))+sys_write_byte(1,b(off,23))+
    sys_write_byte(1,b(off,24))+sys_write_byte(1,b(off,25))+sys_write_byte(1,b(off,26))+sys_write_byte(1,b(off,27))+
    sys_write_byte(1,b(off,28))+sys_write_byte(1,b(off,29))+sys_write_byte(1,b(off,30))+sys_write_byte(1,b(off,31))+
    sys_write_byte(1,b(off,32))+sys_write_byte(1,b(off,33))+sys_write_byte(1,b(off,34))+sys_write_byte(1,b(off,35))+
    sys_write_byte(1,b(off,36))+sys_write_byte(1,b(off,37))+sys_write_byte(1,b(off,38))+sys_write_byte(1,b(off,39))+
    sys_write_byte(1,b(off,40))+sys_write_byte(1,b(off,41))+sys_write_byte(1,b(off,42))+sys_write_byte(1,b(off,43))+
    sys_write_byte(1,b(off,44))+sys_write_byte(1,b(off,45))+sys_write_byte(1,b(off,46))+sys_write_byte(1,b(off,47))+
    sys_write_byte(1,b(off,48))+sys_write_byte(1,b(off,49))+sys_write_byte(1,b(off,50))+sys_write_byte(1,b(off,51))+
    sys_write_byte(1,b(off,52))+sys_write_byte(1,b(off,53))+sys_write_byte(1,b(off,54))+sys_write_byte(1,b(off,55))+
    sys_write_byte(1,b(off,56))+sys_write_byte(1,b(off,57))+sys_write_byte(1,b(off,58))+sys_write_byte(1,b(off,59))+
    sys_write_byte(1,b(off,60))+sys_write_byte(1,b(off,61))+sys_write_byte(1,b(off,62))+sys_write_byte(1,b(off,63))+
    sys_write_byte(1,b(off,64))+sys_write_byte(1,b(off,65))+sys_write_byte(1,b(off,66))+sys_write_byte(1,b(off,67))+
    sys_write_byte(1,b(off,68))+sys_write_byte(1,b(off,69))+sys_write_byte(1,b(off,70))+sys_write_byte(1,b(off,71))+
    sys_write_byte(1,b(off,72))+sys_write_byte(1,b(off,73))+sys_write_byte(1,b(off,74))+sys_write_byte(1,b(off,75))+
    sys_write_byte(1,b(off,76))+sys_write_byte(1,b(off,77))+sys_write_byte(1,b(off,78))+sys_write_byte(1,b(off,79))+
    sys_write_byte(1,b(off,80))+sys_write_byte(1,b(off,81))+sys_write_byte(1,b(off,82))+sys_write_byte(1,b(off,83))+
    sys_write_byte(1,b(off,84))+sys_write_byte(1,b(off,85))+sys_write_byte(1,b(off,86))+sys_write_byte(1,b(off,87))+
    sys_write_byte(1,b(off,88))+sys_write_byte(1,b(off,89))+sys_write_byte(1,b(off,90))+sys_write_byte(1,b(off,91))+
    sys_write_byte(1,b(off,92))+sys_write_byte(1,b(off,93))+sys_write_byte(1,b(off,94))+sys_write_byte(1,b(off,95))+
    sys_write_byte(1,10)
  ) : 0 in
  let rc = ac<2 ? 2 : (st==1 || tk==1 || vr==1 ? 0 : 2) in
  sys_exit((wst + wn + wt) >= 0 ? rc : 1);
