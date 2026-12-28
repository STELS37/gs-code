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
/// Quot step (q, i, n, d) -> int.
fn dt_quot_step(q:int,i:int,n:int,d:int)->int =
  let candidate=u32_or(q,u32_shl(1,31-i)) in candidate*d<=n ? candidate : q;
/// Quot (n, d) -> int.
fn dt_quot(n:int,d:int)->int = iterate(dt_quot_step,32,0,n,d);
/// Floor (n, d) -> int.
fn dt_floor(n:int,d:int)->int = n<0 ? -dt_quot(-n+d-1,d) : dt_quot(n,d);
/// Mod (n, d) -> int.
fn dt_mod(n:int,d:int)->int = n-d*dt_floor(n,d);
// Decimal scales used by the nanosecond field, with an explicit finite range.
/// Pow10 (n) -> int.
fn dt_pow10(n:int)->int =
  n<=0?1:n==1?10:n==2?100:n==3?1000:n==4?10000:n==5?100000:
  n==6?1000000:n==7?10000000:n==8?100000000:1000000000;
// For 0 <= n <= 10400, 5243*100 = 2^19+12 and 12*n < 2^19.
// The reciprocal error is < 1/100, so the integer quotient is exact.
// The product fits u32. Preserve the bounded general quotient outside it.
/// Calendar centuries (n) -> int.
fn dt_calendar_centuries(n:int)->int =
  n>=0 && n<=10400 ? u32_shr(5243*n,19) : dt_quot(n,100);
/// Leap year year (y) -> bool.
fn dt_leap_year(y:int)->bool =
  y>=0 && y<=9999 ?
    (u32_and(y,3)==0 &&
      (let c=dt_calendar_centuries(y) in y!=100*c || u32_and(c,3)==0)) :
    dt_mod(y,4)==0 && (dt_mod(y,100)!=0 || dt_mod(y,400)==0);
/// Month days (y, m) -> int.
fn dt_month_days(y:int,m:int)->int =
  m<1 || m>12 ? 0 : m==2 ? (dt_leap_year(y)?29:28) :
  m==4 || m==6 || m==9 || m==11 ? 30 : 31;
/// Month start (m) -> int.
fn dt_month_start(m:int)->int =
  m<=1?0:m==2?31:m==3?59:m==4?90:m==5?120:m==6?151:
  m==7?181:m==8?212:m==9?243:m==10?273:m==11?304:334;
/// Valid date (y, m, d) -> bool.
fn dt_valid_date(y:int,m:int,d:int)->bool =
  y>=0 && y<=9999 && m>=1 && m<=12 && d>=1 && d<=dt_month_days(y,m);
/// Year start (y) -> int.
fn dt_year_start(y:int)->int =
  y>=0 && y<=9999 ?
    365*y+u32_shr(y+3,2)-dt_calendar_centuries(y+99)+u32_shr(dt_calendar_centuries(y+399),2)-719528 :
    365*y+dt_quot(y+3,4)-dt_quot(y+99,100)+dt_quot(y+399,400)-719528;
/// Month offset (m, leap) -> int.
fn dt_month_offset(m:int,leap:int)->int =
  dt_month_start(m)+(m>2?leap:0);
/// Days (y, m, d) -> int.
fn dt_days(y:int,m:int,d:int)->int =
  dt_year_start(y)+dt_month_offset(m,m>2 && dt_leap_year(y)?1:0)+d-1;
/// Year step (y, i, day) -> int.
fn dt_year_step(y:int,i:int,day:int)->int =
  let candidate=u32_or(y,u32_shl(1,13-i)) in
  candidate<=9999 && dt_year_start(candidate)<=day ? candidate : y;
/// Year (day) -> int.
fn dt_year(day:int)->int = iterate(dt_year_step,14,0,day);
// The year origin and leap adjustment are invariant across all 12 candidates.
/// Month step (m, i, year_day, leap) -> int.
fn dt_month_step(m:int,i:int,year_day:int,leap:int)->int =
  dt_month_offset(i+1,leap)<=year_day ? i+1 : m;
/// Month (y, day) -> int.
fn dt_month(y:int,day:int)->int =
  iterate(dt_month_step,12,1,day-dt_year_start(y),dt_leap_year(y)?1:0);
/// Day of month (y, m, day) -> int.
fn dt_day_of_month(y:int,m:int,day:int)->int = day-dt_days(y,m,1)+1;
/// Weekday (day) -> int.
fn dt_weekday(day:int)->int = dt_mod(day+4,7);
/// ISO-8601 weekday (day) -> int.
fn dt_iso_weekday(day:int)->int = dt_mod(day+3,7)+1;
/// Zero (s, i) -> ints.
fn dt_zero(s:ints,i:int)->ints = ints_set(s,i,0);
/// Initialize (s) -> ints.
fn dt_init(s:ints)->ints = ints_set(iterate(dt_zero,16,s),0,1);
/// Fail (s, code) -> ints.
fn dt_fail(s:ints,code:int)->ints = ints_set(iterate(dt_zero,16,s),0,code);
/// Status (s) -> int.
fn dt_status(s:ints)->int = ints_get(s,0,4);
/// Digit (c) -> bool.
fn dt_digit(c:int)->bool = c>=48 && c<=57;
/// Read2 (input, i) -> int.
fn dt_read2(input:ints,i:int)->int =
  let a=ints_get(input,i,-1) in let b=ints_get(input,i+1,-1) in
  dt_digit(a) && dt_digit(b) ? (a-48)*10+b-48 : -1;
/// Read4 (input, i) -> int.
fn dt_read4(input:ints,i:int)->int =
  let a=dt_read2(input,i) in let b=dt_read2(input,i+2) in
  a>=0 && b>=0 ? 100*a+b : -1;
/// Fraction step (s, i, input) -> ints.
fn dt_fraction_step(s:ints,i:int,input:ints)->ints =
  dt_status(s)!=1 ? s :
  let c=ints_get(input,20+i,-1) in
  !dt_digit(c) ? dt_fail(s,2) :
  i<9 ? ints_set(s,3,10*ints_get(s,3,0)+c-48) :
  c!=48 ? ints_set(s,8,1) : s;
/// Fraction finish (s, n) -> ints.
fn dt_fraction_finish(s:ints,n:int)->ints =
  dt_status(s)!=1 ? s :
  ints_set(ints_set(ints_set(s,3,ints_get(s,3,0)*dt_pow10(n<9?9-n:0)),6,20),7,n);
/// Fraction (s, input, z) -> ints.
fn dt_fraction(s:ints,input:ints,z:int)->ints =
  z==19 ? s :
  z<21 || ints_get(input,19,-1)!=46 ? dt_fail(s,2) :
  dt_fraction_finish(iterate(dt_fraction_step,z-20,s,input),z-20);
/// Parsed fields (s, y, m, ...) -> ints.
fn dt_parsed_fields(s:ints,y:int,m:int,d:int,h:int,minute:int,second:int,offset:int,spelling:int)->ints =
  let local=3600*h+60*minute+(second==60?59:second)-60*offset in
  let carry=local<0?-1:local>=86400?1:0 in
  let utcday=dt_days(y,m,d)+carry in let utcsecond=local-86400*carry in
  second==60 && utcsecond!=86399 ? dt_fail(s,3) :
  let a=ints_set(ints_set(ints_set(ints_set(s,1,utcday),2,utcsecond),4,offset),5,spelling) in
  let b=ints_set(ints_set(ints_set(ints_set(a,10,y),11,m),12,d),13,h) in
  ints_set(ints_set(ints_set(ints_set(b,14,minute),15,second),9,second==60?1:0),0,second==60?5:1);
/// Parse finish (s, y, m, ...) -> ints.
fn dt_parse_finish(s:ints,y:int,m:int,d:int,h:int,minute:int,second:int,offset:int,spelling:int)->ints =
  dt_status(s)!=1 ? s : dt_parsed_fields(s,y,m,d,h,minute,second,offset,spelling);
/// Parse fields (s, input, z, ...) -> ints.
fn dt_parse_fields(s:ints,input:ints,z:int,offset:int,spelling:int)->ints =
  let y=dt_read4(input,0) in let m=dt_read2(input,5) in let d=dt_read2(input,8) in
  let h=dt_read2(input,11) in let minute=dt_read2(input,14) in let second=dt_read2(input,17) in
  y<0 || m<0 || d<0 || h<0 || minute<0 || second<0 ? dt_fail(s,2) :
  !dt_valid_date(y,m,d) || h>23 || minute>59 || second>60 ? dt_fail(s,3) :
  dt_parse_finish(dt_fraction(s,input,z),y,m,d,h,minute,second,offset,spelling);
/// Parse offset (s, input, z) -> ints.
fn dt_parse_offset(s:ints,input:ints,z:int)->ints =
  let c=ints_get(input,z,-1) in
  c==90 || c==122 ? (z+1==ints_len(input) ? dt_parse_fields(s,input,z,0,1) : dt_fail(s,2)) :
  (c!=43 && c!=45) || ints_get(input,z+3,-1)!=58 ? dt_fail(s,2) :
  let h=dt_read2(input,z+1) in let m=dt_read2(input,z+4) in
  h<0 || m<0 ? dt_fail(s,2) : h>23 || m>59 ? dt_fail(s,3) :
  let offset=(60*h+m)*(c==45?-1:1) in
  dt_parse_fields(s,input,z,offset,c==45 && offset==0?2:0);
/// Parse supplied ASCII civil timestamp cells into a caller-provided 16-cell-or-larger state.
/// Years 0000..9999; T/t separator; optional fractional digits; Z/z or signed HH:MM offset.
/// Status 1 complete, 2 syntax, 3 range, 4 insufficient capacity, 5 leap label needs day data.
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
/// Resolve a parsed state against a caller-supplied UTC-day adjustment of -1, 0, or +1 seconds.
/// Status 1 if consistent; 3 for invalid adjustment, unconfirmed leap label, or negative adjustment's removed final second.
/// Prior parse failures pass through. Resolved leap marker persists; no historical table or clock verification.
fn dt_resolve_leap(s:ints,adjustment:int)->ints =
  (dt_status(s)!=1 && dt_status(s)!=5) ? s :
  adjustment< -1 || adjustment>1 ? dt_fail(s,3) :
  (ints_get(s,9,0)==1 && adjustment!=1) ||
  (adjustment== -1 && ints_get(s,2,0)==86399) ? dt_fail(s,3) : ints_set(s,0,1);
/// Return Unix epoch milliseconds rounded down for a complete non-leap state from this API.
/// Return -9007199254740991 for non-complete status or a leap marker; not a valid epoch result.
fn dt_unix_millis_floor(s:ints)->int =
  dt_status(s)!=1 || ints_get(s,9,0)!=0 ? -9007199254740991 :
  ints_get(s,1,0)*86400000+ints_get(s,2,0)*1000+dt_quot(ints_get(s,3,0),1000000);
/// True for a complete non-leap state whose nanoseconds are a multiple of 1000000 and subnanosecond tail is zero.
fn dt_millis_exact(s:ints)->bool =
  dt_status(s)==1 && ints_get(s,9,0)==0 && ints_get(s,8,0)==0 && dt_mod(ints_get(s,3,0),1000000)==0;
/// Convert signed Unix epoch milliseconds to local civil fields with offset minutes -1439..1439.
/// The local sum millis+offset*60000 must be in -62167219200000..253402300799999 inclusive (years 0000..9999).
/// Require at least 16 state cells; status 1 complete, 3 out of range, 4 insufficient capacity.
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
/// Put2 (s, i, n) -> ints.
fn dt_put2(s:ints,i:int,n:int)->ints =
  let tens=dt_quot(n,10) in ints_set(ints_set(s,i,48+tens),i+1,48+n-10*tens);
/// Put3 (s, i, n) -> ints.
fn dt_put3(s:ints,i:int,n:int)->ints =
  let hundreds=dt_quot(n,100) in dt_put2(ints_set(s,i,48+hundreds),i+1,n-100*hundreds);
/// Put4 (s, i, n) -> ints.
fn dt_put4(s:ints,i:int,n:int)->ints =
  let centuries=dt_quot(n,100) in dt_put2(dt_put2(s,i,centuries),i+2,n-100*centuries);
/// Render UTC (s, y, m, ...) -> ints.
fn dt_render_utc(s:ints,y:int,m:int,d:int,h:int,minute:int,second:int,millis:int)->ints =
  let a=dt_put4(s,8,y) in let b=dt_put2(ints_set(a,12,45),13,m) in
  let c=dt_put2(ints_set(b,15,45),16,d) in let e=dt_put2(ints_set(c,18,84),19,h) in
  let f=dt_put2(ints_set(e,21,58),22,minute) in let g=dt_put2(ints_set(f,24,58),25,second) in
  let v=dt_put3(ints_set(g,27,46),28,millis) in
  ints_set(ints_set(ints_set(ints_set(v,31,90),0,1),1,8),2,24);
// Text result: status, start cell, ASCII byte count, reserved cells 3..7;
// payload starts at cell 8. The standard Linux outputSlice emits the bytes.
/// Internal renderer of an already-normalized UTC state (at least 32 cells); does not apply offsets.
/// Pass non-complete states through unchanged. Complete state produces 24 ASCII cells at offset 8.
fn dt_format_civil(s:ints)->ints =
  dt_status(s)!=1 ? s :
  dt_render_utc(iterate(dt_zero,8,s),ints_get(s,10,0),ints_get(s,11,0),ints_get(s,12,0),
    ints_get(s,13,0),ints_get(s,14,0),ints_get(s,15,0),dt_quot(ints_get(s,3,0),1000000));
/// Render UTC Unix milliseconds in -62167219200000..253402300799999 inclusive.
/// 32+ cells; status 1: 24 ASCII cells at offset 8; 3 range, 4 capacity.
fn dt_format_utc(s:ints,millis:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? dt_fail(s,4) : dt_format_civil(dt_civil(s,millis,0));

// Exact nanosecond formatting for the Linux timespec boundary. The payload
// is 30 ASCII bytes at cell 8: YYYY-MM-DDTHH:MM:SS.nnnnnnnnnZ.
/// Format timespec finish (s, nanoseconds) -> ints.
fn dt_format_timespec_finish(s:ints,nanoseconds:int)->ints =
  dt_status(s)!=1 ? s :
  let millis=dt_quot(nanoseconds,1000000) in let micros=dt_quot(nanoseconds,1000) in
  let a=dt_put3(s,28,millis) in let b=dt_put3(a,31,micros-1000*millis) in
  ints_set(ints_set(dt_put3(b,34,nanoseconds-1000*micros),37,90),2,30);
/// Render UTC Unix seconds -62167219200..253402300799 and nanoseconds 0..999999999 inclusive.
/// No normalization. Require 38+ cells; status 1: 30 ASCII cells at offset 8; 3 range, 4 capacity.
fn dt_format_timespec(s:ints,seconds:int,nanoseconds:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<38 ? dt_fail(s,4) :
  nanoseconds<0 || nanoseconds>=1000000000 || seconds< -62167219200 || seconds>253402300799 ? dt_fail(s,3) :
  dt_format_timespec_finish(dt_format_utc(s,seconds*1000),nanoseconds);

// Scheduling functions consume caller-supplied clock samples. Wall-clock
// timestamps and monotonic elapsed times remain distinct at the boundary.
/// Due (now, deadline, enabled) -> bool.
fn dt_due(now:int,deadline:int,enabled:bool)->bool = enabled && now>=deadline;
/// Lease expired (now, acquired, ttl) -> bool.
fn dt_lease_expired(now:int,acquired:int,ttl:int)->bool = ttl>=0 && now>=acquired && now-acquired>=ttl;
/// Retry next (delay, cap) -> int.
fn dt_retry_next(delay:int,cap:int)->int = delay>=cap-delay ? cap : delay+delay;
/// Retry step (delay, i, cap) -> int.
fn dt_retry_step(delay:int,i:int,cap:int)->int = dt_retry_next(delay,cap);
/// Retry owned step (s, i, cap) -> ints.
fn dt_retry_owned_step(s:ints,i:int,cap:int)->ints =
  let previous=ints_get(s,1,0) in let next=dt_retry_next(previous,cap) in
  next==previous ? s : ints_set(s,1,next);
// The same transition runs in an owned physical region for native i64 ABI.
// Header cells: 0 status, 1 delay. Remaining cells keep their caller value.
/// Retry into (s, attempt, initial, cap) -> ints.
fn dt_retry_into(s:ints,attempt:int,initial:int,cap:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<2 ? ints_set(s,0,4) :
    attempt<0 || initial<0 || cap<0 ? ints_set(ints_set(s,0,3),1,0) :
    iterate(dt_retry_owned_step,attempt,ints_set(ints_set(s,0,1),1,initial>=cap?cap:initial),cap);
/// Retry delay (attempt, initial, cap) -> int.
fn dt_retry_delay(attempt:int,initial:int,cap:int)->int =
  attempt<0 || initial<0 || cap<0 ? -1 :
  initial>=cap ? cap : initial==0 ? 0 :
  iterate(dt_retry_step,attempt,initial,cap);
/// Next daily (now, offset, h, ...) -> int.
fn dt_next_daily(now:int,offset:int,h:int,m:int,s:int)->int =
  now< -62167219200000 || now>253402300799999 || offset< -1439 || offset>1439 ||
  h<0 || h>23 || m<0 || m>59 || s<0 || s>59 ? -9007199254740991 :
  let day=dt_floor(now+offset*60000,86400000) in
  let candidate=day*86400000+(3600*h+60*m+s)*1000-offset*60000 in
  candidate>now ? candidate : candidate+86400000;

// HTTP-date (RFC 9110 section 5.6.7). Calendar and leap semantics are shared
// with RFC 3339; only the wire spelling and the obsolete-year projection differ.
// Day names use Sunday=0, matching dt_weekday. Three/four byte words are
// exact (including case), with non-ASCII cells rejected before packing.
/// Http word3 (input, i) -> int.
fn dt_http_word3(input:ints,i:int)->int =
  let a=ints_get(input,i,-1) in let b=ints_get(input,i+1,-1) in let c=ints_get(input,i+2,-1) in
  a<0 || a>127 || b<0 || b>127 || c<0 || c>127 ? -1 : 65536*a+256*b+c;
/// Http word4 (input, i) -> int.
fn dt_http_word4(input:ints,i:int)->int =
  let a=dt_http_word3(input,i) in let b=ints_get(input,i+3,-1) in
  a<0 || b<0 || b>127 ? -1 : 256*a+b;
/// Http month code (n) -> int.
fn dt_http_month_code(n:int)->int = n==1?4874606:n==2?4613474:n==3?5071218:n==4?4288626:n==5?5071225:n==6?4879726:n==7?4879724:n==8?4289895:n==9?5465456:n==10?5202804:n==11?5140342:n==12?4482403:0;
/// Http week code (n) -> int.
fn dt_http_week_code(n:int)->int = n==0?5469550:n==1?5074798:n==2?5535077:n==3?5727588:n==4?5531765:n==5?4616809:n==6?5464436:0;
/// Http month (input, i) -> int.
fn dt_http_month(input:ints,i:int)->int =
  let c=dt_http_word3(input,i) in c==dt_http_month_code(1)?1:c==dt_http_month_code(2)?2:c==dt_http_month_code(3)?3:c==dt_http_month_code(4)?4:c==dt_http_month_code(5)?5:c==dt_http_month_code(6)?6:c==dt_http_month_code(7)?7:c==dt_http_month_code(8)?8:c==dt_http_month_code(9)?9:c==dt_http_month_code(10)?10:c==dt_http_month_code(11)?11:c==dt_http_month_code(12)?12:-1;
/// Http week (input) -> int.
fn dt_http_week(input:ints)->int =
  let c=dt_http_word3(input,0) in c==dt_http_week_code(0)?0:c==dt_http_week_code(1)?1:c==dt_http_week_code(2)?2:c==dt_http_week_code(3)?3:c==dt_http_week_code(4)?4:c==dt_http_week_code(5)?5:c==dt_http_week_code(6)?6:-1;
/// Http week long (input, n) -> int.
fn dt_http_week_long(input:ints,n:int)->int =
  let w=dt_http_week(input) in
  w<0 ? -1 :
  w==0 || w==1 || w==5 ? (n==6 && dt_http_word3(input,3)==6578553?w:-1) :
  w==2 ? (n==7 && dt_http_word4(input,3)==1935958393?w:-1) :
  w==3 ? (n==9 && dt_http_word3(input,3)==7234931 && dt_http_word3(input,6)==6578553?w:-1) :
  w==4 ? (n==8 && dt_http_word3(input,3)==7500644 && ints_get(input,6,-1)==97 && ints_get(input,7,-1)==121?w:-1) :
  n==8 && dt_http_word3(input,3)==7696996 && ints_get(input,6,-1)==97 && ints_get(input,7,-1)==121?w:-1;
/// Http time syntax (input, i) -> bool.
fn dt_http_time_syntax(input:ints,i:int)->bool =
  ints_get(input,i+2,-1)==58 && ints_get(input,i+5,-1)==58;
/// Http fields (s, y, m, ...) -> ints.
fn dt_http_fields(s:ints,y:int,m:int,d:int,h:int,minute:int,second:int,w:int)->ints =
  y<0 || m<0 || d<0 || h<0 || minute<0 || second<0 || w<0 ? dt_fail(s,2) :
  y<1900 || !dt_valid_date(y,m,d) || h>23 || minute>59 || second>60 || dt_weekday(dt_days(y,m,d))!=w ? dt_fail(s,3) :
  dt_parsed_fields(dt_init(s),y,m,d,h,minute,second,0,1);
/// Http parse imf (s, input) -> ints.
fn dt_http_parse_imf(s:ints,input:ints)->ints =
  ints_get(input,3,-1)!=44 || ints_get(input,4,-1)!=32 ||
  ints_get(input,7,-1)!=32 || ints_get(input,11,-1)!=32 ||
  ints_get(input,16,-1)!=32 || ints_get(input,25,-1)!=32 ||
  !dt_http_time_syntax(input,17) || dt_http_word3(input,26)!=4672852 ? dt_fail(s,2) :
  dt_http_fields(s,dt_read4(input,12),dt_http_month(input,8),dt_read2(input,5),
    dt_read2(input,17),dt_read2(input,20),dt_read2(input,23),dt_http_week(input));
/// Http parse asctime (s, input) -> ints.
fn dt_http_parse_asctime(s:ints,input:ints)->ints =
  ints_get(input,3,-1)!=32 || ints_get(input,7,-1)!=32 ||
  ints_get(input,10,-1)!=32 || ints_get(input,19,-1)!=32 || !dt_http_time_syntax(input,11) ? dt_fail(s,2) :
  let c=ints_get(input,9,-1) in
  let d=ints_get(input,8,-1)==32 ? (dt_digit(c)?c-48:-1) : dt_read2(input,8) in
  dt_http_fields(s,dt_read4(input,20),dt_http_month(input,4),d,
    dt_read2(input,11),dt_read2(input,14),dt_read2(input,17),dt_http_week(input));
// Select the latest matching two-digit year no more than fifty calendar
// years after the explicit reference instant; no implicit host clock.
/// Http after anniversary (day, y, now, ...) -> bool.
fn dt_http_after_anniversary(day:int,y:int,now:int,m:int,d:int,h:int,minute:int,second:int)->bool =
  let rm=dt_month(y,day) in let rd=dt_day_of_month(y,rm,day) in
  m>rm || (m==rm && (d>rd || (d==rd && (3600*h+60*minute+second)*1000>now-day*86400000)));
/// Http obsolete year (now, yy, m, ...) -> int.
fn dt_http_obsolete_year(now:int,yy:int,m:int,d:int,h:int,minute:int,second:int)->int =
  let day=dt_floor(now,86400000) in let y=dt_year(day) in let limit=y+50 in
  let candidate=100*dt_calendar_centuries(limit)+yy in
  candidate>limit || (candidate==limit && dt_http_after_anniversary(day,y,now,m,d,h,minute,second)) ? candidate-100 : candidate;
/// Http parse obsolete fields (s, input, now, ...) -> ints.
fn dt_http_parse_obsolete_fields(s:ints,input:ints,now:int,c:int,w:int)->ints =
  let yy=dt_read2(input,c+9) in let m=dt_http_month(input,c+5) in let d=dt_read2(input,c+2) in
  let h=dt_read2(input,c+12) in let minute=dt_read2(input,c+15) in let second=dt_read2(input,c+18) in
  yy<0 || m<0 || d<0 || h<0 || minute<0 || second<0 ? dt_fail(s,2) :
  now< -62167219200000 || now>253402300799999 ? dt_fail(s,3) :
  let y=dt_http_obsolete_year(now,yy,m,d,h,minute,second) in
  y<0 ? dt_fail(s,3) : dt_http_fields(s,y,m,d,h,minute,second,w);
/// Http parse obsolete (s, input, now, c) -> ints.
fn dt_http_parse_obsolete(s:ints,input:ints,now:int,c:int)->ints =
  let w=dt_http_week_long(input,c) in
  w<0 || ints_get(input,c,-1)!=44 || ints_get(input,c+1,-1)!=32 ||
  ints_get(input,c+4,-1)!=45 || ints_get(input,c+8,-1)!=45 ||
  ints_get(input,c+11,-1)!=32 || ints_get(input,c+20,-1)!=32 ||
  !dt_http_time_syntax(input,c+12) || dt_http_word3(input,c+21)!=4672852 ? dt_fail(s,2) :
  dt_http_parse_obsolete_fields(s,input,now,c,w);
/// Http parse (s, input, now) -> ints.
fn dt_http_parse(s:ints,input:ints,now:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<16 ? dt_fail(s,4) :
  let n=ints_len(input) in
  n==29 ? dt_http_parse_imf(s,input) :
  n==24 ? dt_http_parse_asctime(s,input) :
  n>=30 && n<=33 ? dt_http_parse_obsolete(s,input,now,n-24) : dt_fail(s,2);
// IMF-fixdate is the only generated spelling. Reuse the existing text span
// ABI and civil projection; input milliseconds are deliberately floored.
/// Http put word3 (s, i, c) -> ints.
fn dt_http_put_word3(s:ints,i:int,c:int)->ints =
  ints_set(ints_set(ints_set(s,i,u32_shr(c,16)),i+1,u32_and(u32_shr(c,8),255)),i+2,u32_and(c,255));
/// Http render (s, w, y, ...) -> ints.
fn dt_http_render(s:ints,w:int,y:int,m:int,d:int,h:int,minute:int,second:int)->ints =
  let a=dt_http_put_word3(s,8,dt_http_week_code(w)) in
  let b=dt_put2(ints_set(ints_set(a,11,44),12,32),13,d) in
  let c=dt_http_put_word3(ints_set(b,15,32),16,dt_http_month_code(m)) in
  let e=dt_put4(ints_set(c,19,32),20,y) in
  let f=dt_put2(ints_set(e,24,32),25,h) in let g=dt_put2(ints_set(f,27,58),28,minute) in
  let v=dt_put2(ints_set(g,30,58),31,second) in
  ints_set(ints_set(ints_set(dt_http_put_word3(ints_set(v,33,32),34,4672852),0,1),1,8),2,29);
/// Http format civil (s) -> ints.
fn dt_http_format_civil(s:ints)->ints =
  dt_status(s)!=1 ? s : ints_get(s,10,0)<1900 ? dt_fail(s,3) :
  let w=dt_weekday(ints_get(s,1,0)) in
  dt_http_render(iterate(dt_zero,8,s),w,ints_get(s,10,0),ints_get(s,11,0),
    ints_get(s,12,0),ints_get(s,13,0),ints_get(s,14,0),ints_get(s,15,0));
/// Http format (s, millis) -> ints.
fn dt_http_format(s:ints,millis:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<37 ? dt_fail(s,4) : dt_http_format_civil(dt_civil(s,millis,0));

// Retry-After (RFC 9110 section 10.2.3): delay-seconds or HTTP-date.
// Saturate each digit at the supplied cap without accepting a malformed
// suffix. The result shares the parsed-date header and adds delay at cell 16.
/// Http delta step (s, i, input, cap) -> ints.
fn dt_http_delta_step(s:ints,i:int,input:ints,cap:int)->ints =
  dt_status(s)!=1 ? s :
  let c=ints_get(input,i,-1) in
  !dt_digit(c) ? dt_fail(ints_set(s,16,0),2) :
  let next=10*ints_get(s,16,0)+1000*(c-48) in
  ints_set(s,16,next>=cap?cap:next);
/// Http retry delta (s, input, cap) -> ints.
fn dt_http_retry_delta(s:ints,input:ints,cap:int)->ints =
  iterate(dt_http_delta_step,ints_len(input),dt_init(s),input,cap);
/// Http retry date (s, now, cap) -> ints.
fn dt_http_retry_date(s:ints,now:int,cap:int)->ints =
  dt_status(s)!=1 || ints_get(s,9,0)!=0 ? s :
  let delay=dt_unix_millis_floor(s)-now in
  ints_set(s,16,delay<=0?0:delay>=cap?cap:delay);
/// Http retry after (s, input, now, cap) -> ints.
fn dt_http_retry_after(s:ints,input:ints,now:int,cap:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<17 ? dt_fail(s,4) :
  let a=ints_set(s,16,0) in
  cap<0 ? dt_fail(a,3) : ints_len(input)==0 ? dt_fail(a,2) :
  dt_digit(ints_get(input,0,-1)) ? dt_http_retry_delta(a,input,cap) :
  now< -62167219200000 || now>253402300799999 ? dt_fail(a,3) :
  dt_http_retry_date(dt_http_parse(a,input,now),now,cap);
