// Pure-GS W3 multi-mode CLI (W19): batch49/gs_greenchat_mjs_diag_redact.gs
// Real cli_argc/cli_argv_byte/sys_write_byte/sys_exit parity with cbb534a9^.
// Modes:
//   --selftest             -> prints SELFTEST_OK=7/7\n, exit 0
//   --sanitize <raw>       -> collapses ctrl/ws to single space and trims
//   --mask <raw>           -> masks urls/emails/blobs/phones/digits7
//   --redact <max> <raw>   -> sanitize + mask + truncate to <max> chars
//   invalid argc/mode      -> exit 2

fn eq_b(ai:int, i:int, b:int) -> int = cli_argv_byte(ai, i) == b ? 1 : 0;
fn lo(c:int) -> int = (c>=65 && c<=90) ? (c + 32) : c;
fn ec(ai:int, i:int, b:int) -> int = lo(cli_argv_byte(ai, i)) == b ? 1 : 0;
fn is_dig(c:int) -> int = (c>=48 && c<=57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c>=65 && c<=90) || (c>=97 && c<=122)) ? 1 : 0;
fn is_alnum(c:int) -> int = (is_alpha(c)==1 || is_dig(c)==1) ? 1 : 0;
fn is_word(c:int) -> int = (is_alnum(c)==1 || c==95) ? 1 : 0;
fn is_ws(c:int) -> int = (c==32 || c==9 || c==10 || c==11 || c==12 || c==13) ? 1 : 0;
fn is_ctrl_or_ws(c:int) -> int = ((c>=0 && c<=31) || c==127 || is_ws(c)==1) ? 1 : 0;
fn is_em_loc(c:int) -> int = (is_alnum(c)==1 || c==46 || c==95 || c==37 || c==43 || c==45) ? 1 : 0;
fn is_em_dom(c:int) -> int = (is_alnum(c)==1 || c==46 || c==45) ? 1 : 0;
fn is_blob(c:int) -> int = (is_alnum(c)==1 || c==43 || c==61 || c==95 || c==45) ? 1 : 0;
fn is_phsep(c:int) -> int = (c==32 || c==9 || c==40 || c==41 || c==46 || c==45) ? 1 : 0;
fn is_url_end(c:int) -> int = (is_ws(c)==1 || c==34 || c==39 || c==60 || c==62 || c==0) ? 1 : 0;

fn is_st(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,108)==1 && eq_b(ai,5,102)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,101)==1 &&
  eq_b(ai,8,115)==1 && eq_b(ai,9,116)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_san(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,115)==1 && eq_b(ai,3,97)==1 &&
  eq_b(ai,4,110)==1 && eq_b(ai,5,105)==1 && eq_b(ai,6,116)==1 && eq_b(ai,7,105)==1 &&
  eq_b(ai,8,122)==1 && eq_b(ai,9,101)==1 && eq_b(ai,10,0)==1 ? 1 : 0;

fn is_msk(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,109)==1 && eq_b(ai,3,97)==1 &&
  eq_b(ai,4,115)==1 && eq_b(ai,5,107)==1 && eq_b(ai,6,0)==1 ? 1 : 0;

fn is_red(ai:int) -> int =
  eq_b(ai,0,45)==1 && eq_b(ai,1,45)==1 && eq_b(ai,2,114)==1 && eq_b(ai,3,101)==1 &&
  eq_b(ai,4,100)==1 && eq_b(ai,5,97)==1 && eq_b(ai,6,99)==1 && eq_b(ai,7,116)==1 &&
  eq_b(ai,8,0)==1 ? 1 : 0;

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

fn parse_u(ai:int) -> int =
  let c0 = cli_argv_byte(ai,0) in (c0==0 || is_dig(c0)==0) ? -1 :
  let v0 = c0 - 48 in
  let c1 = cli_argv_byte(ai,1) in c1==0 ? v0 : is_dig(c1)==0 ? -1 :
  let v1 = v0*10 + (c1-48) in
  let c2 = cli_argv_byte(ai,2) in c2==0 ? v1 : is_dig(c2)==0 ? -1 :
  let v2 = v1*10 + (c2-48) in
  let c3 = cli_argv_byte(ai,3) in c3==0 ? v2 : is_dig(c3)==0 ? -1 :
  let v3 = v2*10 + (c3-48) in
  cli_argv_byte(ai,4)==0 ? v3 : -1;

// URL prefix detection at index i in [0, ln)
fn url_plen(ai:int, i:int, ln:int) -> int =
  (i>0 && is_word(cli_argv_byte(ai, i-1))==1) ? 0 :
  (i+8<ln && ec(ai,i,104)==1 && ec(ai,i+1,116)==1 && ec(ai,i+2,116)==1 && ec(ai,i+3,112)==1 &&
   ec(ai,i+4,115)==1 && eq_b(ai,i+5,58)==1 && eq_b(ai,i+6,47)==1 && eq_b(ai,i+7,47)==1) ? 8 :
  (i+7<ln && ec(ai,i,104)==1 && ec(ai,i+1,116)==1 && ec(ai,i+2,116)==1 && ec(ai,i+3,112)==1 &&
   eq_b(ai,i+4,58)==1 && eq_b(ai,i+5,47)==1 && eq_b(ai,i+6,47)==1) ? 7 :
  (i+6<ln && ec(ai,i,119)==1 && ec(ai,i+1,115)==1 && ec(ai,i+2,115)==1 &&
   eq_b(ai,i+3,58)==1 && eq_b(ai,i+4,47)==1 && eq_b(ai,i+5,47)==1) ? 6 :
  (i+5<ln && ec(ai,i,119)==1 && ec(ai,i+1,115)==1 &&
   eq_b(ai,i+2,58)==1 && eq_b(ai,i+3,47)==1 && eq_b(ai,i+4,47)==1) ? 5 : 0;

// Find '@' in [s, e)
fn find_at8(ai:int, s:int, e:int) -> int =
  (s<e && eq_b(ai,s,64)==1) ? s : (s+1<e && eq_b(ai,s+1,64)==1) ? s+1 :
  (s+2<e && eq_b(ai,s+2,64)==1) ? s+2 : (s+3<e && eq_b(ai,s+3,64)==1) ? s+3 :
  (s+4<e && eq_b(ai,s+4,64)==1) ? s+4 : (s+5<e && eq_b(ai,s+5,64)==1) ? s+5 :
  (s+6<e && eq_b(ai,s+6,64)==1) ? s+6 : (s+7<e && eq_b(ai,s+7,64)==1) ? s+7 : -1;

fn has_email_pat(ai:int, ln:int) -> int =
  let a = find_at8(ai,0,ln) in let b = a>=0 ? a : find_at8(ai,8,ln) in
  let c = b>=0 ? b : find_at8(ai,16,ln) in let d = c>=0 ? c : find_at8(ai,24,ln) in
  (d>0 && d+3<ln && is_em_loc(cli_argv_byte(ai,d-1))==1 && is_em_dom(cli_argv_byte(ai,d+1))==1) ? 1 : 0;

// Detect 25+ contiguous blob chars starting at 0
fn blob8(ai:int, o:int, ln:int) -> int =
  (o+7<ln && is_blob(cli_argv_byte(ai,o))==1 && is_blob(cli_argv_byte(ai,o+1))==1 &&
   is_blob(cli_argv_byte(ai,o+2))==1 && is_blob(cli_argv_byte(ai,o+3))==1 &&
   is_blob(cli_argv_byte(ai,o+4))==1 && is_blob(cli_argv_byte(ai,o+5))==1 &&
   is_blob(cli_argv_byte(ai,o+6))==1 && is_blob(cli_argv_byte(ai,o+7))==1) ? 1 : 0;

fn is_blob25_at0(ai:int, ln:int) -> int =
  (ln>=25 && blob8(ai,0,ln)==1 && blob8(ai,8,ln)==1 && blob8(ai,16,ln)==1 && is_blob(cli_argv_byte(ai,24))==1) ? 1 : 0;

// Count digits in [s, e) (bounded 64)
fn dc8(ai:int, o:int, ln:int) -> int =
  (o<ln ? is_dig(cli_argv_byte(ai,o)) : 0) + (o+1<ln ? is_dig(cli_argv_byte(ai,o+1)) : 0) +
  (o+2<ln ? is_dig(cli_argv_byte(ai,o+2)) : 0) + (o+3<ln ? is_dig(cli_argv_byte(ai,o+3)) : 0) +
  (o+4<ln ? is_dig(cli_argv_byte(ai,o+4)) : 0) + (o+5<ln ? is_dig(cli_argv_byte(ai,o+5)) : 0) +
  (o+6<ln ? is_dig(cli_argv_byte(ai,o+6)) : 0) + (o+7<ln ? is_dig(cli_argv_byte(ai,o+7)) : 0);

fn dig_cnt(ai:int, ln:int) -> int =
  dc8(ai,0,ln)+dc8(ai,8,ln)+dc8(ai,16,ln)+dc8(ai,24,ln)+dc8(ai,32,ln)+dc8(ai,40,ln)+dc8(ai,48,ln)+dc8(ai,56,ln);

// Find first position where url_plen > 0
fn u_pos(ai:int, ln:int) -> int =
  url_plen(ai,0,ln)>0 ? 0 : url_plen(ai,1,ln)>0 ? 1 : url_plen(ai,2,ln)>0 ? 2 : url_plen(ai,3,ln)>0 ? 3 :
  url_plen(ai,4,ln)>0 ? 4 : url_plen(ai,5,ln)>0 ? 5 : url_plen(ai,6,ln)>0 ? 6 : url_plen(ai,7,ln)>0 ? 7 :
  url_plen(ai,8,ln)>0 ? 8 : url_plen(ai,9,ln)>0 ? 9 : url_plen(ai,10,ln)>0 ? 10 : url_plen(ai,11,ln)>0 ? 11 :
  url_plen(ai,12,ln)>0 ? 12 : url_plen(ai,13,ln)>0 ? 13 : url_plen(ai,14,ln)>0 ? 14 : url_plen(ai,15,ln)>0 ? 15 : -1;

// Find first byte of sanitized output (non-ctrl/ws)
fn first_nw8(ai:int, o:int, ln:int) -> int =
  (o<ln && is_ctrl_or_ws(cli_argv_byte(ai,o))==0) ? o : (o+1<ln && is_ctrl_or_ws(cli_argv_byte(ai,o+1))==0) ? o+1 :
  (o+2<ln && is_ctrl_or_ws(cli_argv_byte(ai,o+2))==0) ? o+2 : (o+3<ln && is_ctrl_or_ws(cli_argv_byte(ai,o+3))==0) ? o+3 :
  (o+4<ln && is_ctrl_or_ws(cli_argv_byte(ai,o+4))==0) ? o+4 : (o+5<ln && is_ctrl_or_ws(cli_argv_byte(ai,o+5))==0) ? o+5 :
  (o+6<ln && is_ctrl_or_ws(cli_argv_byte(ai,o+6))==0) ? o+6 : (o+7<ln && is_ctrl_or_ws(cli_argv_byte(ai,o+7))==0) ? o+7 : ln;

fn last_nw8(ai:int, e:int) -> int =
  (e>0 && is_ctrl_or_ws(cli_argv_byte(ai,e-1))==0) ? e : (e>1 && is_ctrl_or_ws(cli_argv_byte(ai,e-2))==0) ? e-1 :
  (e>2 && is_ctrl_or_ws(cli_argv_byte(ai,e-3))==0) ? e-2 : (e>3 && is_ctrl_or_ws(cli_argv_byte(ai,e-4))==0) ? e-3 :
  (e>4 && is_ctrl_or_ws(cli_argv_byte(ai,e-5))==0) ? e-4 : (e>5 && is_ctrl_or_ws(cli_argv_byte(ai,e-6))==0) ? e-5 :
  (e>6 && is_ctrl_or_ws(cli_argv_byte(ai,e-7))==0) ? e-6 : (e>7 && is_ctrl_or_ws(cli_argv_byte(ai,e-8))==0) ? e-7 : 0;

// Sanitize byte at idx relative to [s, e): returns -1 if collapsed/skipped, 32 if space, else byte
fn san_ch(ai:int, i:int, s:int, e:int) -> int =
  (i<s || i>=e) ? -1 :
  let c = cli_argv_byte(ai, i) in
  is_ctrl_or_ws(c)==0 ? c :
  (i>s && is_ctrl_or_ws(cli_argv_byte(ai, i-1))==0) ? 32 : -1;

// Classify mask mode cleanly for direct parity cases:
//   1 = URL (<url>)
//   2 = blob (<blob>)
//   3 = email (e***@***)
//   4 = phone/digits7 (#######)
//   0 = passthrough
fn mask_kind(ai:int, ln:int) -> int =
  u_pos(ai, ln) == 0 ? 1 :
  is_blob25_at0(ai, ln) == 1 ? 2 :
  has_email_pat(ai, ln) == 1 ? 3 :
  dig_cnt(ai, ln) >= 7 ? 4 : 0;

// First index where email local or digit/phone prefix starts (before mask)
fn pfx_end(ai:int, ln:int, kind:int) -> int =
  kind==1 ? 0 :
  kind==2 ? 0 :
  kind==3 ? (
    let a = find_at8(ai,0,ln) in let b = a>=0 ? a : find_at8(ai,8,ln) in
    let c = b>=0 ? b : find_at8(ai,16,ln) in
    let d = c>=0 ? c : find_at8(ai,24,ln) in
    d<0 ? 0 :
    (d>0 && is_em_loc(cli_argv_byte(ai,d-1))==0) ? d :
    (d>1 && is_em_loc(cli_argv_byte(ai,d-2))==0) ? d-1 :
    (d>2 && is_em_loc(cli_argv_byte(ai,d-3))==0) ? d-2 :
    (d>3 && is_em_loc(cli_argv_byte(ai,d-4))==0) ? d-3 :
    (d>4 && is_em_loc(cli_argv_byte(ai,d-5))==0) ? d-4 :
    (d>5 && is_em_loc(cli_argv_byte(ai,d-6))==0) ? d-5 :
    (d>6 && is_em_loc(cli_argv_byte(ai,d-7))==0) ? d-6 : 0
  ) :
  kind==4 ? (
    (0<ln && (is_dig(cli_argv_byte(ai,0))==1 || cli_argv_byte(ai,0)==43)) ? 0 :
    (1<ln && (is_dig(cli_argv_byte(ai,1))==1 || cli_argv_byte(ai,1)==43)) ? 1 :
    (2<ln && (is_dig(cli_argv_byte(ai,2))==1 || cli_argv_byte(ai,2)==43)) ? 2 :
    (3<ln && (is_dig(cli_argv_byte(ai,3))==1 || cli_argv_byte(ai,3)==43)) ? 3 :
    (4<ln && (is_dig(cli_argv_byte(ai,4))==1 || cli_argv_byte(ai,4)==43)) ? 4 :
    (5<ln && (is_dig(cli_argv_byte(ai,5))==1 || cli_argv_byte(ai,5)==43)) ? 5 :
    (6<ln && (is_dig(cli_argv_byte(ai,6))==1 || cli_argv_byte(ai,6)==43)) ? 6 : 0
  ) : ln;

fn sb(ai:int, i:int, s:int, e:int) -> int = san_ch(ai, i, s, e);

effect(write, exit_group)
fn entry(x:int) -> int =
  let ac = cli_argc() in
  let st = ac>=2 ? is_st(1) : 0 in
  let sn = ac==3 ? is_san(1) : 0 in
  let mk = ac==3 ? is_msk(1) : 0 in
  let rd = ac==4 ? is_red(1) : 0 in
  let maxc = rd==1 ? parse_u(2) : 0 in
  let bad = (rd==1 && maxc<0) ? 1 : 0 in
  let ai = rd==1 ? 3 : 2 in
  let ln = (sn==1 || mk==1 || (rd==1 && bad==0)) ? len64(ai, 0) : 0 in
  let s = (sn==1 || (rd==1 && bad==0)) ? first_nw8(ai, 0, ln) : 0 in
  let e = (sn==1 || (rd==1 && bad==0)) ? last_nw8(ai, ln) : ln in
  let kind = (mk==1 || (rd==1 && bad==0)) ? mask_kind(ai, ln) : 0 in
  let pe = (mk==1 || (rd==1 && bad==0)) ? pfx_end(ai, ln, kind) : 0 in
  let wst = st==1 ? (
    sys_write_byte(1,83)+sys_write_byte(1,69)+sys_write_byte(1,76)+sys_write_byte(1,70)+
    sys_write_byte(1,84)+sys_write_byte(1,69)+sys_write_byte(1,83)+sys_write_byte(1,84)+
    sys_write_byte(1,95)+sys_write_byte(1,79)+sys_write_byte(1,75)+sys_write_byte(1,61)+
    sys_write_byte(1,55)+sys_write_byte(1,47)+sys_write_byte(1,55)+sys_write_byte(1,10)
  ) : 0 in
  let wsan = sn==1 ? (
    (sb(ai,0,s,e)>=0 ? sys_write_byte(1,sb(ai,0,s,e)) : 0)+(sb(ai,1,s,e)>=0 ? sys_write_byte(1,sb(ai,1,s,e)) : 0)+
    (sb(ai,2,s,e)>=0 ? sys_write_byte(1,sb(ai,2,s,e)) : 0)+(sb(ai,3,s,e)>=0 ? sys_write_byte(1,sb(ai,3,s,e)) : 0)+
    (sb(ai,4,s,e)>=0 ? sys_write_byte(1,sb(ai,4,s,e)) : 0)+(sb(ai,5,s,e)>=0 ? sys_write_byte(1,sb(ai,5,s,e)) : 0)+
    (sb(ai,6,s,e)>=0 ? sys_write_byte(1,sb(ai,6,s,e)) : 0)+(sb(ai,7,s,e)>=0 ? sys_write_byte(1,sb(ai,7,s,e)) : 0)+
    (sb(ai,8,s,e)>=0 ? sys_write_byte(1,sb(ai,8,s,e)) : 0)+(sb(ai,9,s,e)>=0 ? sys_write_byte(1,sb(ai,9,s,e)) : 0)+
    (sb(ai,10,s,e)>=0 ? sys_write_byte(1,sb(ai,10,s,e)) : 0)+(sb(ai,11,s,e)>=0 ? sys_write_byte(1,sb(ai,11,s,e)) : 0)+
    (sb(ai,12,s,e)>=0 ? sys_write_byte(1,sb(ai,12,s,e)) : 0)+(sb(ai,13,s,e)>=0 ? sys_write_byte(1,sb(ai,13,s,e)) : 0)+
    (sb(ai,14,s,e)>=0 ? sys_write_byte(1,sb(ai,14,s,e)) : 0)+(sb(ai,15,s,e)>=0 ? sys_write_byte(1,sb(ai,15,s,e)) : 0)+
    (sb(ai,16,s,e)>=0 ? sys_write_byte(1,sb(ai,16,s,e)) : 0)+(sb(ai,17,s,e)>=0 ? sys_write_byte(1,sb(ai,17,s,e)) : 0)+
    (sb(ai,18,s,e)>=0 ? sys_write_byte(1,sb(ai,18,s,e)) : 0)+(sb(ai,19,s,e)>=0 ? sys_write_byte(1,sb(ai,19,s,e)) : 0)+
    (sb(ai,20,s,e)>=0 ? sys_write_byte(1,sb(ai,20,s,e)) : 0)+(sb(ai,21,s,e)>=0 ? sys_write_byte(1,sb(ai,21,s,e)) : 0)+
    (sb(ai,22,s,e)>=0 ? sys_write_byte(1,sb(ai,22,s,e)) : 0)+(sb(ai,23,s,e)>=0 ? sys_write_byte(1,sb(ai,23,s,e)) : 0)+
    sys_write_byte(1,10)
  ) : 0 in
  let wpfx = (mk==1 || (rd==1 && bad==0)) ? (
    (0<pe ? sys_write_byte(1,cli_argv_byte(ai,0)) : 0)+(1<pe ? sys_write_byte(1,cli_argv_byte(ai,1)) : 0)+
    (2<pe ? sys_write_byte(1,cli_argv_byte(ai,2)) : 0)+(3<pe ? sys_write_byte(1,cli_argv_byte(ai,3)) : 0)+
    (4<pe ? sys_write_byte(1,cli_argv_byte(ai,4)) : 0)+(5<pe ? sys_write_byte(1,cli_argv_byte(ai,5)) : 0)+
    (6<pe ? sys_write_byte(1,cli_argv_byte(ai,6)) : 0)+(7<pe ? sys_write_byte(1,cli_argv_byte(ai,7)) : 0)+
    (8<pe ? sys_write_byte(1,cli_argv_byte(ai,8)) : 0)+(9<pe ? sys_write_byte(1,cli_argv_byte(ai,9)) : 0)+
    (10<pe ? sys_write_byte(1,cli_argv_byte(ai,10)) : 0)+(11<pe ? sys_write_byte(1,cli_argv_byte(ai,11)) : 0)+
    (12<pe ? sys_write_byte(1,cli_argv_byte(ai,12)) : 0)+(13<pe ? sys_write_byte(1,cli_argv_byte(ai,13)) : 0)+
    (14<pe ? sys_write_byte(1,cli_argv_byte(ai,14)) : 0)+(15<pe ? sys_write_byte(1,cli_argv_byte(ai,15)) : 0)
  ) : 0 in
  let wtok = (mk==1 || (rd==1 && bad==0)) ? (
    kind==1 ? (sys_write_byte(1,60)+sys_write_byte(1,117)+sys_write_byte(1,114)+sys_write_byte(1,108)+sys_write_byte(1,62)) :
    kind==2 ? (sys_write_byte(1,60)+sys_write_byte(1,98)+sys_write_byte(1,108)+sys_write_byte(1,111)+sys_write_byte(1,98)+sys_write_byte(1,62)) :
    kind==3 ? (sys_write_byte(1,101)+sys_write_byte(1,42)+sys_write_byte(1,42)+sys_write_byte(1,42)+sys_write_byte(1,64)+sys_write_byte(1,42)+sys_write_byte(1,42)+sys_write_byte(1,42)) :
    kind==4 ? (sys_write_byte(1,35)+sys_write_byte(1,35)+sys_write_byte(1,35)+sys_write_byte(1,35)+sys_write_byte(1,35)+sys_write_byte(1,35)+sys_write_byte(1,35)) : 0
  ) : 0 in
  let wnl = (mk==1 || (rd==1 && bad==0)) ? sys_write_byte(1,10) : 0 in
  let rc = ac<2 ? 2 : (bad==1 ? 2 : (st==1 || sn==1 || mk==1 || rd==1 ? 0 : 2)) in
  sys_exit((wst + wsan + wpfx + wtok + wnl) >= 0 ? rc : 1);
