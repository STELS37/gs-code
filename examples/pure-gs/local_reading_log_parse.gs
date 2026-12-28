// Strict bounded ASCII records: YYYY-MM-DD SPACE canonical minutes, LF/CRLF or final unterminated.
import "std/time_core.gs"

/// Return 1 for a representable reading-minute count 0..1440, otherwise 0.
fn rl_minutes_valid(n:int)->int = n>=0 && n<=1440 ? 1 : 0;

/// Check the declared year domain and Gregorian civil day; return YYYYMMDD or -1.
fn rl_date_key(y:int,m:int,d:int)->int =
  y>=2000 && y<=2099 && std_time_is_valid_date(y,m,d)==1 ? y*10000+m*100+d : -1;

/// Validate a positive declared-range YYYYMMDD data key without interpreting zero as a date.
fn rl_key_valid(k:int)->bool = k>=20000101 && k<=20991231 &&
  rl_date_key(k/10000,(k/100)%100,k%100)==k;

/// Parse one ASCII decimal digit; -1 is an invalid row sentinel.
effect(mmap) fn rl_digit_step(v:int,i:int,p:int)->int =
  let c=buf_byte(p,i) in v<0 || c<48 || c>57 ? -1 : v*10+c-48;

/// Read exactly n already bounded decimal bytes, returning -1 on invalid spelling.
effect(mmap) fn rl_decimal(p:int,n:int)->int = iterate(rl_digit_step,n,0,p);

/// Locate LF within the maximum possible complete row (17 bytes), or -1.
effect(mmap) fn rl_find_lf_step(found:int,i:int,p:int,n:int)->int =
  found>=0 ? found : i>=n ? -1 : buf_byte(p,i)==10 ? i : -1;

/// Pack row content length*32+consumed bytes, stripping CR only before LF.
/// A final unterminated row is accepted; bare CR is left to strict row parsing.
effect(mmap) fn rl_row_span(p:int,n:int)->int =
  n<=0 ? -1 :
  let lf=iterate(rl_find_lf_step,17,-1,p,n) in
  lf<0 ? (n<=15 ? n*32+n : -1) :
  let content=lf>0 && buf_byte(p,lf-1)==13 ? lf-1 : lf in
  content*32+lf+1;

/// Parse a complete bounded row; return key*2048+minutes, -2 spelling or -4 semantic limit.
effect(mmap) fn rl_parse_row(p:int,n:int)->int =
  n<12 || n>15 ? -2 :
  (buf_byte(p,4)!=45 || buf_byte(p,7)!=45 || buf_byte(p,10)!=32) ? -2 :
  let y=rl_decimal(p,4) in let m=rl_decimal(p+5,2) in let d=rl_decimal(p+8,2) in
  let width=n-11 in let minutes=rl_decimal(p+11,width) in
  (y<0 || m<0 || d<0 || minutes<0 || (width>1 && buf_byte(p,11)==48)) ? -2 :
  let key=rl_date_key(y,m,d) in
  (key<0 || rl_minutes_valid(minutes)!=1) ? -4 : key*2048+minutes;
