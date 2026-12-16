// Civil time and deterministic scheduling, implemented entirely in GS.
// Calendar: proleptic Gregorian, astronomical year zero; epoch: 1970-01-01.
// A parsed value occupies 16 integer cells:
// status, UTC day, UTC second, nanoseconds, offset minutes, offset spelling,
// fraction start/count, nonzero subnanosecond tail, leap marker, Y,M,D,h,m,s.
// Offset spelling: 0 numeric, 1 Z/z, 2 -00:00. Preserve spelling separately
// from offset arithmetic (RFC 3339, updated by RFC 9557).
// Status: 1 complete, 2 syntax, 3 range, 4 capacity, 5 needs leap-day data.
// Fractions retain their source span; nanoseconds are the first nine digits.
// A leap-second label is never silently collapsed onto a POSIX second.

// Internal bounded quotient: every caller has a quotient below 2^32 and
// a positive divisor at most 10^9. Products fit signed 64-bit arithmetic.
fn dt_quot_step(q:int,i:int,n:int,d:int)->int =
  let candidate=u32_or(q,u32_shl(1,31-i)) in candidate*d<=n ? candidate : q;
fn dt_quot(n:int,d:int)->int = iterate(dt_quot_step,32,0,n,d);
fn dt_floor(n:int,d:int)->int = n<0 ? -dt_quot(-n+d-1,d) : dt_quot(n,d);
fn dt_mod(n:int,d:int)->int = n-d*dt_floor(n,d);
// Decimal scales used by the nanosecond field, with an explicit finite range.
fn dt_pow10(n:int)->int =
  n<=0?1:n==1?10:n==2?100:n==3?1000:n==4?10000:n==5?100000:
  n==6?1000000:n==7?10000000:n==8?100000000:1000000000;
fn dt_leap_year(y:int)->bool =
  dt_mod(y,4)==0 && (dt_mod(y,100)!=0 || dt_mod(y,400)==0);
fn dt_month_days(y:int,m:int)->int =
  m<1 || m>12 ? 0 : m==2 ? (dt_leap_year(y)?29:28) :
  m==4 || m==6 || m==9 || m==11 ? 30 : 31;
fn dt_month_start(m:int)->int =
  m<=1?0:m==2?31:m==3?59:m==4?90:m==5?120:m==6?151:
  m==7?181:m==8?212:m==9?243:m==10?273:m==11?304:334;
fn dt_valid_date(y:int,m:int,d:int)->bool =
  y>=0 && y<=9999 && m>=1 && m<=12 && d>=1 && d<=dt_month_days(y,m);
fn dt_year_start(y:int)->int =
  365*y+dt_quot(y+3,4)-dt_quot(y+99,100)+dt_quot(y+399,400)-719528;
fn dt_days(y:int,m:int,d:int)->int =
  dt_year_start(y)+dt_month_start(m)+(m>2 && dt_leap_year(y)?1:0)+d-1;
fn dt_year_step(y:int,i:int,day:int)->int =
  let candidate=u32_or(y,u32_shl(1,13-i)) in
  candidate<=9999 && dt_year_start(candidate)<=day ? candidate : y;
fn dt_year(day:int)->int = iterate(dt_year_step,14,0,day);
fn dt_month_step(m:int,i:int,y:int,day:int)->int =
  dt_days(y,i+1,1)<=day ? i+1 : m;
fn dt_month(y:int,day:int)->int = iterate(dt_month_step,12,1,y,day);
fn dt_day_of_month(y:int,m:int,day:int)->int = day-dt_days(y,m,1)+1;
fn dt_weekday(day:int)->int = dt_mod(day+4,7);
fn dt_iso_weekday(day:int)->int = dt_mod(day+3,7)+1;
fn dt_zero(s:ints,i:int)->ints = ints_set(s,i,0);
fn dt_init(s:ints)->ints = ints_set(iterate(dt_zero,16,s),0,1);
fn dt_fail(s:ints,code:int)->ints = ints_set(iterate(dt_zero,16,s),0,code);
fn dt_status(s:ints)->int = ints_get(s,0,4);
fn dt_digit(c:int)->bool = c>=48 && c<=57;
fn dt_read2(input:ints,i:int)->int =
  let a=ints_get(input,i,-1) in let b=ints_get(input,i+1,-1) in
  dt_digit(a) && dt_digit(b) ? (a-48)*10+b-48 : -1;
fn dt_read4(input:ints,i:int)->int =
  let a=dt_read2(input,i) in let b=dt_read2(input,i+2) in
  a>=0 && b>=0 ? 100*a+b : -1;
fn dt_fraction_step(s:ints,i:int,input:ints)->ints =
  dt_status(s)!=1 ? s :
  let c=ints_get(input,20+i,-1) in
  !dt_digit(c) ? dt_fail(s,2) :
  i<9 ? ints_set(s,3,10*ints_get(s,3,0)+c-48) :
  c!=48 ? ints_set(s,8,1) : s;
fn dt_fraction_finish(s:ints,n:int)->ints =
  dt_status(s)!=1 ? s :
  ints_set(ints_set(ints_set(s,3,ints_get(s,3,0)*dt_pow10(n<9?9-n:0)),6,20),7,n);
fn dt_fraction(s:ints,input:ints,z:int)->ints =
  z==19 ? s :
  z<21 || ints_get(input,19,-1)!=46 ? dt_fail(s,2) :
  dt_fraction_finish(iterate(dt_fraction_step,z-20,s,input),z-20);
fn dt_parsed_fields(s:ints,y:int,m:int,d:int,h:int,minute:int,second:int,offset:int,spelling:int)->ints =
  let local=3600*h+60*minute+(second==60?59:second)-60*offset in
  let carry=local<0?-1:local>=86400?1:0 in
  let utcday=dt_days(y,m,d)+carry in let utcsecond=local-86400*carry in
  second==60 && utcsecond!=86399 ? dt_fail(s,3) :
  let a=ints_set(ints_set(ints_set(ints_set(s,1,utcday),2,utcsecond),4,offset),5,spelling) in
  let b=ints_set(ints_set(ints_set(ints_set(a,10,y),11,m),12,d),13,h) in
  ints_set(ints_set(ints_set(ints_set(b,14,minute),15,second),9,second==60?1:0),0,second==60?5:1);
fn dt_parse_finish(s:ints,y:int,m:int,d:int,h:int,minute:int,second:int,offset:int,spelling:int)->ints =
  dt_status(s)!=1 ? s : dt_parsed_fields(s,y,m,d,h,minute,second,offset,spelling);
fn dt_parse_fields(s:ints,input:ints,z:int,offset:int,spelling:int)->ints =
  let y=dt_read4(input,0) in let m=dt_read2(input,5) in let d=dt_read2(input,8) in
  let h=dt_read2(input,11) in let minute=dt_read2(input,14) in let second=dt_read2(input,17) in
  y<0 || m<0 || d<0 || h<0 || minute<0 || second<0 ? dt_fail(s,2) :
  !dt_valid_date(y,m,d) || h>23 || minute>59 || second>60 ? dt_fail(s,3) :
  dt_parse_finish(dt_fraction(s,input,z),y,m,d,h,minute,second,offset,spelling);
fn dt_parse_offset(s:ints,input:ints,z:int)->ints =
  let c=ints_get(input,z,-1) in
  c==90 || c==122 ? (z+1==ints_len(input) ? dt_parse_fields(s,input,z,0,1) : dt_fail(s,2)) :
  (c!=43 && c!=45) || ints_get(input,z+3,-1)!=58 ? dt_fail(s,2) :
  let h=dt_read2(input,z+1) in let m=dt_read2(input,z+4) in
  h<0 || m<0 ? dt_fail(s,2) : h>23 || m>59 ? dt_fail(s,3) :
  let offset=(60*h+m)*(c==45?-1:1) in
  dt_parse_fields(s,input,z,offset,c==45 && offset==0?2:0);
fn dt_parse(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<16 ? dt_fail(s,4) :
  let a=dt_init(s) in let n=ints_len(input) in
  n<20 || ints_get(input,4,-1)!=45 || ints_get(input,7,-1)!=45 ||
  (ints_get(input,10,-1)!=84 && ints_get(input,10,-1)!=116) ||
  ints_get(input,13,-1)!=58 || ints_get(input,16,-1)!=58 ? dt_fail(a,2) :
  let last=ints_get(input,n-1,-1) in let z=last==90 || last==122?n-1:n-6 in
  z<19 ? dt_fail(a,2) : dt_parse_offset(a,input,z);
// A caller supplies the actual UTC day's announced adjustment (-1,0,+1).
// This keeps changing leap tables outside the calendar's immutable semantics.
fn dt_resolve_leap(s:ints,adjustment:int)->ints =
  (dt_status(s)!=1 && dt_status(s)!=5) ? s :
  adjustment< -1 || adjustment>1 ? dt_fail(s,3) :
  (ints_get(s,9,0)==1 && adjustment!=1) ||
  (adjustment== -1 && ints_get(s,2,0)==86399) ? dt_fail(s,3) : ints_set(s,0,1);
fn dt_unix_millis_floor(s:ints)->int =
  dt_status(s)!=1 || ints_get(s,9,0)!=0 ? -9007199254740991 :
  ints_get(s,1,0)*86400000+ints_get(s,2,0)*1000+dt_quot(ints_get(s,3,0),1000000);
fn dt_millis_exact(s:ints)->bool =
  dt_status(s)==1 && ints_get(s,9,0)==0 && ints_get(s,8,0)==0 && dt_mod(ints_get(s,3,0),1000000)==0;
fn dt_civil(s:ints,millis:int,offset:int)->ints =
  ints_len(s)<16 ? dt_fail(s,4) :
  offset< -1439 || offset>1439 || millis< -62167305600000 || millis>253402387199999 ? dt_fail(s,3) :
  let local=millis+offset*60000 in let day=dt_floor(local,86400000) in
  day< -719528 || day>2932896 ? dt_fail(s,3) :
  let y=dt_year(day) in let m=dt_month(y,day) in let d=dt_day_of_month(y,m,day) in
  // Euclidean day reduction leaves a nonnegative subday value below 86400000.
  let rem=u32(local-day*86400000) in let second=dt_quot(rem,1000) in
  let h=dt_quot(second,3600) in let minute=dt_quot(second-3600*h,60) in
  let a=dt_parsed_fields(dt_init(s),y,m,d,h,minute,second-3600*h-60*minute,offset,offset==0?1:0) in
  ints_set(ints_set(a,3,(rem-second*1000)*1000000),7,3);
fn dt_put2(s:ints,i:int,n:int)->ints =
  let tens=dt_quot(n,10) in ints_set(ints_set(s,i,48+tens),i+1,48+n-10*tens);
fn dt_put3(s:ints,i:int,n:int)->ints =
  let hundreds=dt_quot(n,100) in dt_put2(ints_set(s,i,48+hundreds),i+1,n-100*hundreds);
fn dt_put4(s:ints,i:int,n:int)->ints =
  let centuries=dt_quot(n,100) in dt_put2(dt_put2(s,i,centuries),i+2,n-100*centuries);
fn dt_render_utc(s:ints,y:int,m:int,d:int,h:int,minute:int,second:int,millis:int)->ints =
  let a=dt_put4(s,8,y) in let b=dt_put2(ints_set(a,12,45),13,m) in
  let c=dt_put2(ints_set(b,15,45),16,d) in let e=dt_put2(ints_set(c,18,84),19,h) in
  let f=dt_put2(ints_set(e,21,58),22,minute) in let g=dt_put2(ints_set(f,24,58),25,second) in
  let v=dt_put3(ints_set(g,27,46),28,millis) in
  ints_set(ints_set(ints_set(ints_set(v,31,90),0,1),1,8),2,24);
// Text result: status, start cell, ASCII byte count, reserved cells 3..7;
// payload starts at cell 8. The standard Linux outputSlice emits the bytes.
fn dt_format_civil(s:ints)->ints =
  dt_status(s)!=1 ? s :
  dt_render_utc(iterate(dt_zero,8,s),ints_get(s,10,0),ints_get(s,11,0),ints_get(s,12,0),
    ints_get(s,13,0),ints_get(s,14,0),ints_get(s,15,0),dt_quot(ints_get(s,3,0),1000000));
fn dt_format_utc(s:ints,millis:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? dt_fail(s,4) : dt_format_civil(dt_civil(s,millis,0));

// Exact nanosecond formatting for the Linux timespec boundary. The payload
// is 30 ASCII bytes at cell 8: YYYY-MM-DDTHH:MM:SS.nnnnnnnnnZ.
fn dt_format_timespec_finish(s:ints,nanoseconds:int)->ints =
  dt_status(s)!=1 ? s :
  let millis=dt_quot(nanoseconds,1000000) in let micros=dt_quot(nanoseconds,1000) in
  let a=dt_put3(s,28,millis) in let b=dt_put3(a,31,micros-1000*millis) in
  ints_set(ints_set(dt_put3(b,34,nanoseconds-1000*micros),37,90),2,30);
fn dt_format_timespec(s:ints,seconds:int,nanoseconds:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<38 ? dt_fail(s,4) :
  nanoseconds<0 || nanoseconds>=1000000000 || seconds< -62167219200 || seconds>253402300799 ? dt_fail(s,3) :
  dt_format_timespec_finish(dt_format_utc(s,seconds*1000),nanoseconds);

// Scheduling functions consume caller-supplied clock samples. Wall-clock
// timestamps and monotonic elapsed times remain distinct at the boundary.
fn dt_due(now:int,deadline:int,enabled:bool)->bool = enabled && now>=deadline;
fn dt_lease_expired(now:int,acquired:int,ttl:int)->bool = ttl>=0 && now>=acquired && now-acquired>=ttl;
fn dt_retry_next(delay:int,cap:int)->int = delay>=cap-delay ? cap : delay+delay;
fn dt_retry_step(delay:int,i:int,cap:int)->int = dt_retry_next(delay,cap);
fn dt_retry_owned_step(s:ints,i:int,cap:int)->ints =
  let previous=ints_get(s,1,0) in let next=dt_retry_next(previous,cap) in
  next==previous ? s : ints_set(s,1,next);
// The same transition runs in an owned physical region for native i64 ABI.
// Header cells: 0 status, 1 delay. Remaining cells keep their caller value.
fn dt_retry_into(s:ints,attempt:int,initial:int,cap:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<2 ? ints_set(s,0,4) :
    attempt<0 || initial<0 || cap<0 ? ints_set(ints_set(s,0,3),1,0) :
    iterate(dt_retry_owned_step,attempt,ints_set(ints_set(s,0,1),1,initial>=cap?cap:initial),cap);
fn dt_retry_delay(attempt:int,initial:int,cap:int)->int =
  attempt<0 || initial<0 || cap<0 ? -1 :
  initial>=cap ? cap : initial==0 ? 0 :
  iterate(dt_retry_step,attempt,initial,cap);
fn dt_next_daily(now:int,offset:int,h:int,m:int,s:int)->int =
  now< -62167219200000 || now>253402300799999 || offset< -1439 || offset>1439 ||
  h<0 || h>23 || m<0 || m>59 || s<0 || s>59 ? -9007199254740991 :
  let day=dt_floor(now+offset*60000,86400000) in
  let candidate=day*86400000+(3600*h+60*m+s)*1000-offset*60000 in
  candidate>now ? candidate : candidate+86400000;
