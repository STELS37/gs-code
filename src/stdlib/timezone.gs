// Supplied timezone rules; no host calendar, timezone database or current-law assumptions.
// Compose with datetime.gs. Public operations require a 64-cell owned workspace.
// 0 status; 1 offset seconds east of UTC; 2 DST; 3/4 designation byte span;
// 5 UTC second; 6 local epoch second; 7 local candidate count; 8/9 earliest/latest;
// 10..15 civil Y,M,D,h,m,s. 20..63 are admission/search scratch, not reusable authority.
// Status: 1 success, 2 malformed, 3 civil range, 4 capacity, 5 unsupported,
// 6 unspecified rule, 7 ambiguous local time, 8 nonexistent local time.
// Scheduling adds status 9 for an explicitly exhausted interval search budget.
// Every public operation admits the supplied bytes; prepared helpers are internal.
fn tz_zero(s:ints,i:int)->ints = ints_set(s,i,0);
fn tz_init(s:ints)->ints = ints_set(iterate(tz_zero,64,s),0,1);
fn tz_status(s:ints)->int = ints_get(s,0,4);
fn tz_fail(s:ints,status:int)->ints = ints_set(iterate(tz_zero,16,s),0,status);
fn tz_meta(s:ints,i:int)->int = u32(ints_get(s,i,0));
fn tz_width(s:ints)->int = tz_meta(s,21)==4?4:8;
fn tz_byte(b:ints,p:int)->int = u32_and(ints_get(b,p,0),255);
fn tz_u32(b:ints,p:int)->int =
  16777216*tz_byte(b,p)+65536*tz_byte(b,p+1)+256*tz_byte(b,p+2)+tz_byte(b,p+3);
fn tz_signed32(n:int)->int = n>=2147483648?n-4294967296:n;
fn tz_i32(b:ints,p:int)->int = tz_signed32(tz_u32(b,p));
fn tz_bytes_step(ok:bool,i:int,b:ints)->bool = ok && ints_get(b,i,-1)>=0 && ints_get(b,i,-1)<=255;
fn tz_bytes(b:ints)->bool = iterate(tz_bytes_step,ints_len(b),true,b);
fn tz_header(b:ints,p:int)->bool =
  p>=0 && p+44<=ints_len(b) && tz_u32(b,p)==1415211366 &&
  (tz_byte(b,p+4)==0 || tz_byte(b,p+4)==50 || tz_byte(b,p+4)==51 || tz_byte(b,p+4)==52) &&
  tz_u32(b,p+36)>0 && tz_u32(b,p+40)>0 &&
  (tz_u32(b,p+20)==0 || tz_u32(b,p+20)==tz_u32(b,p+36)) &&
  (tz_u32(b,p+24)==0 || tz_u32(b,p+24)==tz_u32(b,p+36));
fn tz_end(b:ints,p:int,width:int)->int =
  p+44+(width+1)*tz_u32(b,p+32)+6*tz_u32(b,p+36)+tz_u32(b,p+40)+
  (width+4)*tz_u32(b,p+28)+tz_u32(b,p+24)+tz_u32(b,p+20);
fn tz_selected_header(b:ints)->int = tz_byte(b,4)==0?0:tz_end(b,0,4);
fn tz_layout(s:ints,b:ints,h:int,w:int)->ints =
  let n=tz_u32(b,h+32) in let types=tz_u32(b,h+36) in let chars=tz_u32(b,h+40) in
  let times=h+44 in let indices=times+w*n in let records=indices+n in
  let names=records+6*types in let end=tz_end(b,h,w) in
  let a=ints_set(ints_set(ints_set(ints_set(s,20,h),21,w),22,n),23,types) in
  let c=ints_set(ints_set(ints_set(ints_set(a,24,chars),25,times),26,indices),27,records) in
  ints_set(ints_set(ints_set(ints_set(c,28,names),29,end+1),30,w==4?0:ints_len(b)-end-2),31,tz_byte(b,h+4));
fn tz_time_high(b:ints,p:int,w:int)->int = w==4?(tz_i32(b,p)<0?-1:0):tz_i32(b,p);
fn tz_time_low(b:ints,p:int,w:int)->int = tz_u32(b,p+(w==4?0:4));
// Full signed-64 ordering is checked as two exact words, not by lossy conversion.
fn tz_before(b:ints,a:int,c:int,w:int)->bool =
  let ah=tz_time_high(b,a,w) in let ch=tz_time_high(b,c,w) in
  ah<ch || (ah==ch && tz_time_low(b,a,w)<tz_time_low(b,c,w));
// Query domain is years 0000..9999. Outlying transitions are clipped only for
// comparisons, after their ORIGINAL signed-64 order has been checked.
fn tz_time_words(hi:int,lo:int)->int =
  hi< -15?-62167219201:hi>58?253402300800:
  let narrow=hi<0?u32_and(hi,15)-16:u32_and(hi,63) in
  let n=narrow*4294967296+lo in
  n< -62167219200?-62167219201:n>253402300799?253402300800:n;
fn tz_time(b:ints,p:int,w:int)->int =
  w==4?tz_i32(b,p):tz_time_words(tz_i32(b,p),tz_u32(b,p+4));
fn tz_transition(s:ints,b:ints,i:int)->int = tz_time(b,tz_meta(s,25)+tz_width(s)*i,tz_width(s));
fn tz_validate_transition(s:ints,i:int,b:ints)->ints =
  tz_status(s)!=1?s:
  let w=tz_width(s) in let p=tz_meta(s,25)+w*i in
  tz_byte(b,tz_meta(s,26)+i)>=tz_meta(s,23) ||
  (i>0 && !tz_before(b,p-w,p,w))?tz_fail(s,2):s;
fn tz_validate_type(s:ints,i:int,b:ints)->ints =
  tz_status(s)!=1?s:
  let p=tz_meta(s,27)+6*i in let std=tz_meta(s,28)+tz_meta(s,24) in
  let stdcount=tz_u32(b,tz_meta(s,20)+24) in let utcount=tz_u32(b,tz_meta(s,20)+20) in
  tz_i32(b,p)== -2147483648 || tz_byte(b,p+4)>1 || tz_byte(b,p+5)>=tz_meta(s,24) ||
  (stdcount>0 && tz_byte(b,std+i)>1) ||
  (utcount>0 && (tz_byte(b,std+stdcount+i)>1 ||
    (tz_byte(b,std+stdcount+i)==1 && (stdcount==0 || tz_byte(b,std+i)!=1))))?tz_fail(s,2):s;
fn tz_footer_byte(ok:bool,i:int,b:ints,start:int)->bool =
  ok && tz_byte(b,start+i)>=33 && tz_byte(b,start+i)<=126;
fn tz_admit_selected(s:ints,b:ints,h:int,w:int)->ints =
  !tz_header(b,h) || tz_byte(b,h+4)!=tz_byte(b,4) || tz_end(b,h,w)>ints_len(b)?tz_fail(s,2):
  tz_u32(b,h+28)!=0?tz_fail(s,5):
  let end=tz_end(b,h,w) in
  (w==4 && end!=ints_len(b)) ||
  (w==8 && (end+2>ints_len(b) || tz_byte(b,end)!=10 || tz_byte(b,ints_len(b)-1)!=10))?tz_fail(s,2):
  let a=tz_layout(s,b,h,w) in
  tz_byte(b,tz_meta(a,28)+tz_meta(a,24)-1)!=0 ||
  !iterate(tz_footer_byte,tz_meta(a,30),true,b,tz_meta(a,29))?tz_fail(a,2):
  iterate(tz_validate_type,tz_meta(a,23),iterate(tz_validate_transition,tz_meta(a,22),a,b),b);
fn tz_admit(s:ints,b:ints)->ints =
  ints_len(s)<64?tz_fail(s,4):
  let a=tz_init(s) in
  !tz_bytes(b) || !tz_header(b,0) || tz_end(b,0,4)>ints_len(b)?tz_fail(a,2):
  tz_admit_selected(a,b,tz_selected_header(b),tz_byte(b,4)==0?4:8);
fn tz_name_step(n:int,i:int,b:ints,p:int)->int =
  n==i && tz_byte(b,p+i)!=0?i+1:n;
fn tz_name_length(b:ints,p:int,limit:int)->int = iterate(tz_name_step,limit,0,b,p);
fn tz_unspecified(b:ints,p:int,n:int)->bool =
  n==3 && tz_byte(b,p)==45 && tz_byte(b,p+1)==48 && tz_byte(b,p+2)==48;
fn tz_result(s:ints,b:ints,utc:int,offset:int,dst:int,p:int,n:int)->ints =
  tz_unspecified(b,p,n)?tz_fail(s,6):
  let local=utc+offset in
  local< -62167219200 || local>253402300799?tz_fail(s,3):
  let day=dt_floor(local,86400) in let y=dt_year(day) in let m=dt_month(y,day) in
  let seconds=local-86400*day in let hour=dt_quot(seconds,3600) in
  let minute=dt_quot(seconds-hour*3600,60) in
  let a=ints_set(ints_set(ints_set(ints_set(s,1,offset),2,dst),3,p),4,n) in
  let c=ints_set(ints_set(ints_set(ints_set(a,5,utc),6,local),10,y),11,m) in
  let d=ints_set(ints_set(ints_set(c,12,dt_day_of_month(y,m,day)),13,hour),14,minute) in
  ints_set(ints_set(d,15,seconds-hour*3600-minute*60),0,1);
fn tz_result_type(s:ints,b:ints,utc:int,type:int)->ints =
  let p=tz_meta(s,27)+6*type in let index=tz_byte(b,p+5) in let name=tz_meta(s,28)+index in
  tz_result(s,b,utc,tz_i32(b,p),tz_byte(b,p+4),name,tz_name_length(b,name,tz_meta(s,24)-index));
fn tz_search_step(count:int,i:int,s:ints,b:ints,utc:int)->int =
  let candidate=u32_or(count,u32_shl(1,31-i)) in
  candidate<=tz_meta(s,22) && tz_transition(s,b,candidate-1)<=utc?candidate:count;
fn tz_search(s:ints,b:ints,utc:int)->int = iterate(tz_search_step,32,0,s,b,utc);
// Footer semantics are filled by timezone-posix.gs, sharing this admitted layout.
fn tz_lookup_prepared(s:ints,b:ints,utc:int)->ints =
  tz_status(s)!=1?s:utc< -62167219200 || utc>253402300799?tz_fail(s,3):
  let n=tz_meta(s,22) in let count=tz_search(s,b,utc) in
  (n==0 || count==n) && tz_meta(s,30)>0?tz_posix_result(s,b,utc):
  n>0 && count==n?tz_fail(s,6):
  tz_result_type(s,b,utc,count==0?0:tz_byte(b,tz_meta(s,26)+count-1));
fn tz_lookup(s:ints,b:ints,utc:int)->ints
  ensures ints_len(result)==ints_len(s)
  = tz_lookup_prepared(tz_prepare(s,b),b,utc);
