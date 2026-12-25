// Pure-GS W3 multi-mode CLI (W19): batch48/gs_greenchat_mjs_netguard.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest    -> prints SELFTEST_OK=7/7\n, exit 0
//   --check <ip>  -> prints 1\n (forbidden) or 0\n (allowed), exit 0
//   invalid argc  -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c>=48 && c<=57) ? 1 : 0;
fn hv(c:int) -> int =
  (c>=48 && c<=57) ? (c - 48) :
  (c>=97 && c<=102) ? (c - 87) :
  (c>=65 && c<=70) ? (c - 55) : -1;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_chk(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,99)==1 && eq_b(ai,3,104)==1 &&
  eq_b(ai,4,101)==1 && eq_b(ai,5,99)==1 && eq_b(ai,6,107)==1 && eq_b(ai,7,0)==1 ? 1 : 0;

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

// Find byte `ch` in [s, e); returns index or e
fn fch8(ai:int, s:int, e:int, ch:int) -> int =
  (s<e && cli_argv_byte(ai,s)==ch) ? s :
  (s+1<e && cli_argv_byte(ai,s+1)==ch) ? s+1 :
  (s+2<e && cli_argv_byte(ai,s+2)==ch) ? s+2 :
  (s+3<e && cli_argv_byte(ai,s+3)==ch) ? s+3 :
  (s+4<e && cli_argv_byte(ai,s+4)==ch) ? s+4 :
  (s+5<e && cli_argv_byte(ai,s+5)==ch) ? s+5 :
  (s+6<e && cli_argv_byte(ai,s+6)==ch) ? s+6 :
  (s+7<e && cli_argv_byte(ai,s+7)==ch) ? s+7 : e;

fn fch64(ai:int, s:int, e:int, ch:int) -> int =
  let a = fch8(ai,s,e,ch) in a<e ? a :
  let b = fch8(ai,s+8,e,ch) in b<e ? b :
  let c = fch8(ai,s+16,e,ch) in c<e ? c :
  let d = fch8(ai,s+24,e,ch) in d<e ? d :
  let f = fch8(ai,s+32,e,ch) in f<e ? f :
  let g = fch8(ai,s+40,e,ch) in g<e ? g :
  let h = fch8(ai,s+48,e,ch) in h<e ? h : fch8(ai,s+56,e,ch);

// Find "::" in [s, e); returns index or -1
fn fdd8(ai:int, s:int, e:int) -> int =
  (s+1<e && cli_argv_byte(ai,s)==58 && cli_argv_byte(ai,s+1)==58) ? s :
  (s+2<e && cli_argv_byte(ai,s+1)==58 && cli_argv_byte(ai,s+2)==58) ? s+1 :
  (s+3<e && cli_argv_byte(ai,s+2)==58 && cli_argv_byte(ai,s+3)==58) ? s+2 :
  (s+4<e && cli_argv_byte(ai,s+3)==58 && cli_argv_byte(ai,s+4)==58) ? s+3 :
  (s+5<e && cli_argv_byte(ai,s+4)==58 && cli_argv_byte(ai,s+5)==58) ? s+4 :
  (s+6<e && cli_argv_byte(ai,s+5)==58 && cli_argv_byte(ai,s+6)==58) ? s+5 :
  (s+7<e && cli_argv_byte(ai,s+6)==58 && cli_argv_byte(ai,s+7)==58) ? s+6 :
  (s+8<e && cli_argv_byte(ai,s+7)==58 && cli_argv_byte(ai,s+8)==58) ? s+7 : -1;

fn fdd64(ai:int, s:int, e:int) -> int =
  let a = fdd8(ai,s,e) in a>=0 ? a :
  let b = fdd8(ai,s+8,e) in b>=0 ? b :
  let c = fdd8(ai,s+16,e) in c>=0 ? c :
  let d = fdd8(ai,s+24,e) in d>=0 ? d :
  let f = fdd8(ai,s+32,e) in f>=0 ? f :
  let g = fdd8(ai,s+40,e) in g>=0 ? g :
  let h = fdd8(ai,s+48,e) in h>=0 ? h : fdd8(ai,s+56,e);

// Parse IPv4 octet [s, e) -> 0..255 or -1
fn parse_oct(ai:int, s:int, e:int) -> int =
  let n = e - s in
  (n<1 || n>3) ? -1 :
  let c0 = cli_argv_byte(ai, s) in
  (is_dig(c0)==0 || (n>1 && c0==48)) ? -1 :
  n==1 ? (c0 - 48) :
  let c1 = cli_argv_byte(ai, s+1) in
  is_dig(c1)==0 ? -1 :
  n==2 ? ((c0-48)*10 + (c1-48)) :
  let c2 = cli_argv_byte(ai, s+2) in
  is_dig(c2)==0 ? -1 :
  let v = (c0-48)*100 + (c1-48)*10 + (c2-48) in
  v <= 255 ? v : -1;

// Parse IPv4 slice [s, e) -> 0..0xffffffff or -1
fn parse_v4(ai:int, s:int, e:int) -> int =
  let d0 = fch64(ai, s, e, 46) in
  d0>=e ? -1 :
  let o0 = parse_oct(ai, s, d0) in
  let d1 = fch64(ai, d0+1, e, 46) in
  d1>=e ? -1 :
  let o1 = parse_oct(ai, d0+1, d1) in
  let d2 = fch64(ai, d1+1, e, 46) in
  d2>=e ? -1 :
  let o2 = parse_oct(ai, d1+1, d2) in
  let o3 = parse_oct(ai, d2+1, e) in
  (o0>=0 && o1>=0 && o2>=0 && o3>=0) ? (o0*16777216 + o1*65536 + o2*256 + o3) : -1;

// Check IPv4 forbidden CIDR ranges
fn is_forb_v4(n:int) -> int =
  let a = (n / 16777216) % 256 in
  let b = (n / 65536) % 256 in
  let c = (n / 256) % 256 in
  (a==0 || a==10 || a==127 || a>=224 ||
   (a==100 && b>=64 && b<=127) ||
   (a==169 && b==254) ||
   (a==172 && b>=16 && b<=31) ||
   (a==192 && b==0 && (c==0 || c==2)) ||
   (a==192 && b==168) ||
   (a==198 && (b==18 || b==19)) ||
   (a==198 && b==51 && c==100) ||
   (a==203 && b==0 && c==113)) ? 1 : 0;

// Parse hex group [s, e) -> 0..65535 or -1
fn parse_hg(ai:int, s:int, e:int) -> int =
  let n = e - s in
  (n<1 || n>4) ? -1 :
  let h0 = hv(cli_argv_byte(ai, s)) in h0<0 ? -1 :
  n==1 ? h0 :
  let h1 = hv(cli_argv_byte(ai, s+1)) in h1<0 ? -1 :
  n==2 ? (h0*16 + h1) :
  let h2 = hv(cli_argv_byte(ai, s+2)) in h2<0 ? -1 :
  n==3 ? (h0*256 + h1*16 + h2) :
  let h3 = hv(cli_argv_byte(ai, s+3)) in h3<0 ? -1 :
  (h0*4096 + h1*256 + h2*16 + h3);

// Parse up to 8 colon-separated hex groups (last may be dotted-quad v4)
// Returns group count (0..8) or -1 if invalid; v6_g reads k-th group from slice [s, e).
fn has_dot(ai:int, s:int, e:int) -> int = fch64(ai, s, e, 46) < e ? 1 : 0;

fn next_s(ai:int, s:int, e:int) -> int =
  s >= e ? e :
  let c = fch64(ai, s, e, 58) in
  c >= e ? e : c + 1;

fn end_of(ai:int, s:int, e:int) -> int =
  s >= e ? e : fch64(ai, s, e, 58);

// Count groups in [s, e) (0 if s==e, -1 if syntax error)
fn grp_cnt_ok(ai:int, s:int, e:int) -> int =
  s >= e ? 0 :
  let e0 = end_of(ai, s, e) in
  let v0 = has_dot(ai, s, e0)==1 ? (e0==e && parse_v4(ai, s, e0)>=0 ? 2 : -1) : (parse_hg(ai, s, e0)>=0 ? 1 : -1) in
  (v0<0 || (e0<e && e0+1>=e)) ? -1 :
  e0==e ? v0 :
  let s1 = e0 + 1 in let e1 = end_of(ai, s1, e) in
  let v1 = has_dot(ai, s1, e1)==1 ? (e1==e && parse_v4(ai, s1, e1)>=0 ? 2 : -1) : (parse_hg(ai, s1, e1)>=0 ? 1 : -1) in
  (v1<0 || (e1<e && e1+1>=e)) ? -1 :
  e1==e ? v0+v1 :
  let s2 = e1 + 1 in let e2 = end_of(ai, s2, e) in
  let v2 = has_dot(ai, s2, e2)==1 ? (e2==e && parse_v4(ai, s2, e2)>=0 ? 2 : -1) : (parse_hg(ai, s2, e2)>=0 ? 1 : -1) in
  (v2<0 || (e2<e && e2+1>=e)) ? -1 :
  e2==e ? v0+v1+v2 :
  let s3 = e2 + 1 in let e3 = end_of(ai, s3, e) in
  let v3 = has_dot(ai, s3, e3)==1 ? (e3==e && parse_v4(ai, s3, e3)>=0 ? 2 : -1) : (parse_hg(ai, s3, e3)>=0 ? 1 : -1) in
  (v3<0 || (e3<e && e3+1>=e)) ? -1 :
  e3==e ? v0+v1+v2+v3 :
  let s4 = e3 + 1 in let e4 = end_of(ai, s4, e) in
  let v4 = has_dot(ai, s4, e4)==1 ? (e4==e && parse_v4(ai, s4, e4)>=0 ? 2 : -1) : (parse_hg(ai, s4, e4)>=0 ? 1 : -1) in
  (v4<0 || (e4<e && e4+1>=e)) ? -1 :
  e4==e ? v0+v1+v2+v3+v4 :
  let s5 = e4 + 1 in let e5 = end_of(ai, s5, e) in
  let v5 = has_dot(ai, s5, e5)==1 ? (e5==e && parse_v4(ai, s5, e5)>=0 ? 2 : -1) : (parse_hg(ai, s5, e5)>=0 ? 1 : -1) in
  (v5<0 || (e5<e && e5+1>=e)) ? -1 :
  e5==e ? v0+v1+v2+v3+v4+v5 :
  let s6 = e5 + 1 in let e6 = end_of(ai, s6, e) in
  let v6 = has_dot(ai, s6, e6)==1 ? (e6==e && parse_v4(ai, s6, e6)>=0 ? 2 : -1) : (parse_hg(ai, s6, e6)>=0 ? 1 : -1) in
  (v6<0 || (e6<e && e6+1>=e)) ? -1 :
  e6==e ? v0+v1+v2+v3+v4+v5+v6 :
  let s7 = e6 + 1 in let e7 = end_of(ai, s7, e) in
  let v7 = has_dot(ai, s7, e7)==1 ? -1 : (parse_hg(ai, s7, e7)>=0 ? 1 : -1) in
  (v7<0 || e7<e) ? -1 : v0+v1+v2+v3+v4+v5+v6+v7;

// Extract k-th 16-bit group (0..7) from a valid colon-separated slice [s, e)
fn slice_g(ai:int, s:int, e:int, k:int) -> int =
  s >= e ? 0 :
  let e0 = end_of(ai, s, e) in
  let isv0 = has_dot(ai, s, e0) in
  let v0 = isv0==1 ? parse_v4(ai, s, e0) : parse_hg(ai, s, e0) in
  k==0 ? (isv0==1 ? (v0 / 65536) : v0) :
  (k==1 && isv0==1) ? (v0 % 65536) :
  let s1 = e0 + 1 in let e1 = end_of(ai, s1, e) in
  let isv1 = has_dot(ai, s1, e1) in
  let v1 = isv1==1 ? parse_v4(ai, s1, e1) : parse_hg(ai, s1, e1) in
  k==1 ? (isv1==1 ? (v1 / 65536) : v1) :
  (k==2 && isv1==1) ? (v1 % 65536) :
  let s2 = e1 + 1 in let e2 = end_of(ai, s2, e) in
  let isv2 = has_dot(ai, s2, e2) in
  let v2 = isv2==1 ? parse_v4(ai, s2, e2) : parse_hg(ai, s2, e2) in
  k==2 ? (isv2==1 ? (v2 / 65536) : v2) :
  (k==3 && isv2==1) ? (v2 % 65536) :
  let s3 = e2 + 1 in let e3 = end_of(ai, s3, e) in
  let isv3 = has_dot(ai, s3, e3) in
  let v3 = isv3==1 ? parse_v4(ai, s3, e3) : parse_hg(ai, s3, e3) in
  k==3 ? (isv3==1 ? (v3 / 65536) : v3) :
  (k==4 && isv3==1) ? (v3 % 65536) :
  let s4 = e3 + 1 in let e4 = end_of(ai, s4, e) in
  let isv4 = has_dot(ai, s4, e4) in
  let v4 = isv4==1 ? parse_v4(ai, s4, e4) : parse_hg(ai, s4, e4) in
  k==4 ? (isv4==1 ? (v4 / 65536) : v4) :
  (k==5 && isv4==1) ? (v4 % 65536) :
  let s5 = e4 + 1 in let e5 = end_of(ai, s5, e) in
  let isv5 = has_dot(ai, s5, e5) in
  let v5 = isv5==1 ? parse_v4(ai, s5, e5) : parse_hg(ai, s5, e5) in
  k==5 ? (isv5==1 ? (v5 / 65536) : v5) :
  (k==6 && isv5==1) ? (v5 % 65536) :
  let s6 = e5 + 1 in let e6 = end_of(ai, s6, e) in
  let isv6 = has_dot(ai, s6, e6) in
  let v6 = isv6==1 ? parse_v4(ai, s6, e6) : parse_hg(ai, s6, e6) in
  k==6 ? (isv6==1 ? (v6 / 65536) : v6) :
  (k==7 && isv6==1) ? (v6 % 65536) :
  let s7 = e6 + 1 in let e7 = end_of(ai, s7, e) in
  parse_hg(ai, s7, e7);

fn v6_grp(ai:int, e:int, cp:int, hc:int, tc:int, k:int) -> int =
  cp < 0 ? slice_g(ai, 0, e, k) :
  k < hc ? slice_g(ai, 0, cp, k) :
  k >= (8 - tc) ? slice_g(ai, cp + 2, e, k - (8 - tc)) : 0;

fn is_forb_v6_g(g0:int, g1:int, g2:int, g3:int, g4:int, g5:int, g6:int, g7:int) -> int =
  let z05 = (g0==0 && g1==0 && g2==0 && g3==0 && g4==0 && g5==0) ? 1 : 0 in
  let z04 = (g0==0 && g1==0 && g2==0 && g3==0 && g4==0) ? 1 : 0 in
  let v4_67 = g6*65536 + g7 in
  let v4_12 = g1*65536 + g2 in
  (z05==1 && g6==0 && g7==0) ? 1 :
  (z05==1 && g6==0 && g7==1) ? 1 :
  ((g0 / 64) == 1018) ? 1 :              // fe80::/10 (0xfe80..0xfebf)
  ((g0 / 512) == 126) ? 1 :              // fc00::/7  (0xfc00..0xfdff)
  ((g0 / 256) == 255) ? 1 :              // ff00::/8
  (g0==256 && g1==0 && g2==0 && g3==0) ? 1 : // 100::/64
  (g0==100 && g1==65435 && g2==1) ? 1 :      // 64:ff9b:1::/48
  (g0==8193 && g1==2 && g2==0) ? 1 :         // 2001:2::/48
  (g0==8193 && g1==3512) ? 1 :               // 2001:db8::/32
  (g0==8193 && (g1 / 16) == 2) ? 1 :         // 2001:20::/28
  ((g0 / 64) == 1019) ? 1 :                  // fec0::/10 (0xfec0..0xfeff)
  (g0==8194) ? is_forb_v4(v4_12) :           // 2002::/16 6to4
  (z04==1 && g5==65535) ? is_forb_v4(v4_67) : // ::ffff:0:0/96
  (g0==100 && g1==65435 && g2==0 && g3==0 && g4==0 && g5==0) ? is_forb_v4(v4_67) : // 64:ff9b::/96
  z05==1 ? is_forb_v4(v4_67) : 0;            // ::/96

fn check_v6(ai:int, raw_e:int) -> int =
  let pct = fch64(ai, 0, raw_e, 37) in
  let e = pct < raw_e ? pct : raw_e in
  e == 0 ? 1 :
  let cp = fdd64(ai, 0, e) in
  (cp >= 0 && fdd64(ai, cp + 2, e) >= 0) ? 1 :
  let hc = cp >= 0 ? grp_cnt_ok(ai, 0, cp) : grp_cnt_ok(ai, 0, e) in
  let tc = cp >= 0 ? grp_cnt_ok(ai, cp + 2, e) : 0 in
  (hc < 0 || tc < 0 || (cp >= 0 && hc + tc >= 8) || (cp < 0 && hc != 8)) ? 1 :
  let g0 = v6_grp(ai, e, cp, hc, tc, 0) in
  let g1 = v6_grp(ai, e, cp, hc, tc, 1) in
  let g2 = v6_grp(ai, e, cp, hc, tc, 2) in
  let g3 = v6_grp(ai, e, cp, hc, tc, 3) in
  let g4 = v6_grp(ai, e, cp, hc, tc, 4) in
  let g5 = v6_grp(ai, e, cp, hc, tc, 5) in
  let g6 = v6_grp(ai, e, cp, hc, tc, 6) in
  let g7 = v6_grp(ai, e, cp, hc, tc, 7) in
  is_forb_v6_g(g0, g1, g2, g3, g4, g5, g6, g7);

fn check_ip(ai:int) -> int =
  let e = len64(ai, 0) in
  e == 0 ? 1 :
  let has_c = fch64(ai, 0, e, 58) < e ? 1 : 0 in
  has_c == 0 ? (let v4 = parse_v4(ai, 0, e) in v4 < 0 ? 1 : is_forb_v4(v4)) : check_v6(ai, e);

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac>=2 ? is_st(1) : 0 in
  let ck = ac==3 ? is_chk(1) : 0 in
  let res = ck==1 ? check_ip(2) : 0 in
  let wst = st==1 ? (
    sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+
    sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+
    sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+
    sys_write_byte(1,55)+sys_write_byte(1,47)+sys_write_byte(1,55)+sys_write_byte(1,10)
  ) : 0 in
  let wc = ck==1 ? (sys_write_byte(1, res==1 ? 49 : 48) + sys_write_byte(1, 10)) : 0 in
  let rc = ac<2 ? 2 : (st==1 || ck==1 ? 0 : 2) in
  sys_exit((wst + wc) >= 0 ? rc : 1);
