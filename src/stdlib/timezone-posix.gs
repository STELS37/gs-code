// POSIX footer projection for timezone.gs. The original TZif byte region owns
// names and rules. No environment TZ lookup, implicit US rule or host parser.
// Slots: 33 cursor, 34/35 standard/DST offsets, 36/37 and 38/39 name spans,
// 40 kind (0 empty, 1 fixed, 2 rules, 3 environment-dependent unsupported),
// 41..45 start rule, 46..50 end rule; 51..54 parser scratch.
fn tz_pend(s:ints)->int = tz_meta(s,29)+tz_meta(s,30);
fn tz_pc(s:ints,b:ints)->int = tz_meta(s,33)<tz_pend(s)?tz_byte(b,tz_meta(s,33)):0;
fn tz_padvance(s:ints)->ints = ints_set(s,33,tz_meta(s,33)+1);
fn tz_expect(s:ints,b:ints,c:int)->ints = tz_status(s)!=1?s:tz_pc(s,b)==c?tz_padvance(s):tz_fail(s,2);
fn tz_alpha(c:int)->bool = (c>=65 && c<=90) || (c>=97 && c<=122);
fn tz_pname_step(n:int,i:int,b:ints,p:int,quoted:bool)->int =
  let c=tz_byte(b,p+i) in
  n==i && (tz_alpha(c) || (quoted && (dt_digit(c) || c==43 || c==45)))?i+1:n;
fn tz_pname(s:ints,b:ints,slot:int)->ints =
  tz_status(s)!=1?s:
  let quoted=tz_pc(s,b)==60 in let p=tz_meta(s,33)+(quoted?1:0) in
  let n=iterate(tz_pname_step,tz_pend(s)-p,0,b,p,quoted) in
  n<3 || (quoted && (p+n>=tz_pend(s) || tz_byte(b,p+n)!=62))?tz_fail(s,2):
  ints_set(ints_set(ints_set(s,slot,p),slot+1,n),33,p+n+(quoted?1:0));
fn tz_pnum_step(s:ints,i:int,b:ints,limit:int)->ints =
  let c=tz_pc(s,b) in
  !dt_digit(c)?s:
  let value=10*tz_meta(s,51)+c-48 in
  ints_set(ints_set(tz_padvance(s),51,value>limit?limit+1:value),52,tz_meta(s,52)+1);
fn tz_pnum_finish(s:ints,limit:int)->ints =
  tz_meta(s,52)==0 || tz_meta(s,51)>limit?tz_fail(s,2):s;
fn tz_pnum(s:ints,b:ints,limit:int)->ints =
  tz_status(s)!=1?s:
  tz_pnum_finish(iterate(tz_pnum_step,tz_pend(s)-tz_meta(s,33),ints_set(ints_set(s,51,0),52,0),b,limit),limit);
fn tz_ptime_seconds(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:tz_pc(s,b)!=58?s:
  let a=tz_pnum(tz_padvance(s),b,59) in
  tz_status(a)!=1?a:ints_set(a,54,tz_meta(a,54)+tz_meta(a,51));
fn tz_ptime_minutes(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:tz_pc(s,b)!=58?s:
  let a=tz_pnum(tz_padvance(s),b,59) in
  tz_status(a)!=1?a:tz_ptime_seconds(ints_set(a,54,tz_meta(a,54)+60*tz_meta(a,51)),b);
fn tz_ptime_finish(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:
  let a=tz_ptime_minutes(ints_set(s,54,3600*tz_meta(s,51)),b) in
  tz_status(a)!=1?a:ints_set(a,51,(ints_get(a,53,1)<0?-1:1)*tz_meta(a,54));
fn tz_ptime(s:ints,b:ints,limit:int,signed:bool)->ints =
  tz_status(s)!=1?s:
  let c=tz_pc(s,b) in
  !signed && (c==43 || c==45)?tz_fail(s,2):
  let a=ints_set(s,53,c==45?-1:1) in
  tz_ptime_finish(tz_pnum(c==43 || c==45?tz_padvance(a):a,b,limit),b);
fn tz_pmonth_day(s:ints,b:ints,base:int)->ints =
  tz_status(s)!=1?s:
  let a=tz_pnum(tz_expect(s,b,46),b,6) in
  tz_status(a)!=1?a:ints_set(a,base+3,tz_meta(a,51));
fn tz_pmonth_week(s:ints,b:ints,base:int)->ints =
  tz_status(s)!=1?s:
  let a=tz_pnum(tz_expect(s,b,46),b,5) in
  tz_status(a)!=1?a:tz_meta(a,51)<1?tz_fail(a,2):tz_pmonth_day(ints_set(a,base+2,tz_meta(a,51)),b,base);
fn tz_pmonth(s:ints,b:ints,base:int)->ints =
  let a=tz_pnum(tz_padvance(s),b,12) in
  tz_status(a)!=1?a:tz_meta(a,51)<1?tz_fail(a,2):
  tz_pmonth_week(ints_set(ints_set(a,base,2),base+1,tz_meta(a,51)),b,base);
fn tz_prule_date(s:ints,b:ints,base:int)->ints =
  tz_status(s)!=1?s:tz_pc(s,b)==77?tz_pmonth(s,b,base):
  let julian=tz_pc(s,b)==74 in let a=tz_pnum(julian?tz_padvance(s):s,b,365) in
  tz_status(a)!=1?a:julian && tz_meta(a,51)<1?tz_fail(a,2):
  ints_set(ints_set(a,base,julian?1:0),base+1,tz_meta(a,51));
fn tz_prule(s:ints,b:ints,base:int)->ints =
  let a=tz_prule_date(s,b,base) in
  tz_status(a)!=1?a:tz_pc(a,b)!=47?ints_set(a,base+4,7200):
  let extended=tz_meta(a,31)>=51 in let c=tz_ptime(tz_padvance(a),b,extended?167:24,extended) in
  tz_status(c)!=1?c:ints_set(c,base+4,ints_get(c,51,0));
fn tz_prules(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:
  let a=tz_prule(tz_expect(s,b,44),b,41) in
  let c=tz_prule(tz_expect(a,b,44),b,46) in
  tz_status(c)!=1?c:tz_meta(c,33)!=tz_pend(c)?tz_fail(c,2):ints_set(c,40,2);
fn tz_pdst_rules(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:
  tz_meta(s,33)==tz_pend(s)?ints_set(s,40,3):
  tz_pc(s,b)==44?tz_prules(s,b):
  let a=tz_ptime(s,b,24,true) in
  tz_status(a)!=1?a:
  let c=ints_set(a,35,-ints_get(a,51,0)) in
  tz_meta(c,33)==tz_pend(c)?ints_set(c,40,3):tz_prules(c,b);
fn tz_pdst(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:
  tz_meta(s,33)==tz_pend(s)?ints_set(s,40,1):
  tz_pdst_rules(tz_pname(ints_set(s,35,ints_get(s,34,0)+3600),b,38),b);
fn tz_parse_posix(s:ints,b:ints)->ints =
  tz_status(s)!=1 || tz_meta(s,30)==0?s:
  let a=ints_set(s,33,tz_meta(s,29)) in
  tz_pc(a,b)==58?ints_set(a,40,3):
  let c=tz_ptime(tz_pname(a,b,36),b,24,true) in
  tz_status(c)!=1?c:tz_pdst(ints_set(c,34,-ints_get(c,51,0)),b);
// Narrow reads express bounds of admitted footer scalars to every backend.
fn tz_rule_value(s:ints,i:int)->int =
  let n=u32_and(ints_get(s,i,0),2097151) in n>=1048576?n-2097152:n;
fn tz_rule_month_day(y:int,m:int,w:int,d:int)->int =
  let first=dt_days(y,m,1) in let day=1+dt_mod(d-dt_weekday(first),7)+7*(w-1) in
  first+(day>dt_month_days(y,m)?day-7:day)-1;
fn tz_rule_day(s:ints,base:int,y:int)->int =
  let kind=tz_meta(s,base) in let a=tz_rule_value(s,base+1) in
  kind==2?tz_rule_month_day(y,a,tz_rule_value(s,base+2),tz_rule_value(s,base+3)):
  dt_year_start(y)+(kind==1?a-1+(a>=60 && dt_leap_year(y)?1:0):a);
fn tz_rule_utc(s:ints,base:int,y:int,offset:int)->int =
  86400*tz_rule_day(s,base,y)+tz_rule_value(s,base+4)-offset;
fn tz_prev_rule(latest:int,i:int,s:ints,base:int,y:int,utc:int,offset:int)->int =
  let event=tz_rule_utc(s,base,y+i-1,offset) in event<=utc && event>latest?event:latest;
fn tz_posix_dst(s:ints,utc:int)->bool =
  tz_meta(s,40)!=2?false:
  let y=dt_year(dt_floor(utc,86400)) in
  let start=iterate(tz_prev_rule,3,-1000000000000,s,41,y,utc,tz_rule_value(s,34)) in
  let end=iterate(tz_prev_rule,3,-1000000000000,s,46,y,utc,tz_rule_value(s,35)) in
  start>=end;
fn tz_posix_result(s:ints,b:ints,utc:int)->ints =
  tz_meta(s,40)==3?tz_fail(s,5):tz_meta(s,40)==0?tz_fail(s,6):
  let dst=tz_posix_dst(s,utc) in
  tz_result(s,b,utc,tz_rule_value(s,dst?35:34),dst?1:0,tz_meta(s,dst?38:36),tz_meta(s,dst?39:37));
fn tz_same_name_step(ok:bool,i:int,b:ints,a:int,c:int)->bool = ok && tz_byte(b,a+i)==tz_byte(b,c+i);
fn tz_footer_consistent(s:ints,b:ints)->bool =
  tz_meta(s,22)==0 || tz_meta(s,40)==0 || tz_meta(s,40)==3?true:
  let utc=tz_transition(s,b,tz_meta(s,22)-1) in
  utc< -62167219200 || utc>253402300799?true:
  let p=tz_meta(s,27)+6*tz_byte(b,tz_meta(s,26)+tz_meta(s,22)-1) in
  let dst=tz_posix_dst(s,utc) in let start=tz_meta(s,28)+tz_byte(b,p+5) in
  let n=tz_name_length(b,start,tz_meta(s,24)-tz_byte(b,p+5)) in
  tz_i32(b,p)==tz_rule_value(s,dst?35:34) && tz_byte(b,p+4)==(dst?1:0) &&
  n==tz_meta(s,dst?39:37) && iterate(tz_same_name_step,n,true,b,start,tz_meta(s,dst?38:36));
fn tz_prepare(s:ints,b:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let a=tz_parse_posix(tz_admit(s,b),b) in
    tz_status(a)!=1?a:tz_footer_consistent(a,b)?a:tz_fail(a,2);
