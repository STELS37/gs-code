// Earliest future UTC occurrence of a supplied local time-of-day.
// Search constant-offset UTC intervals, not civil dates or 24-hour deadlines.
// This also handles date-line backward jumps and more than two fold candidates.
// budget is an explicit maximum number of intervals to inspect (0..65536).
// Status 9 means search budget exhausted, never 'no future event exists'.
// Gap policy: skip nonexistent occurrences. Fold policy: earliest UTC > now,
// including the second occurrence when the first one is already in the past.
// Public cell 16 reports inspected intervals; scratch 61 is the next UTC cursor.
fn tz_next_rule(next:int,i:int,s:ints,base:int,y:int,utc:int,offset:int)->int =
  let event=tz_rule_utc(s,base,y+i-1,offset) in
  event>utc && event<next?event:next;
fn tz_posix_next_event(s:ints,utc:int)->int =
  tz_meta(s,40)!=2?253402300800:
  let y=dt_year(dt_floor(utc,86400)) in
  let a=iterate(tz_next_rule,3,253402300800,s,41,y,utc,tz_rule_value(s,34)) in
  iterate(tz_next_rule,3,a,s,46,y,utc,tz_rule_value(s,35));
fn tz_interval_end(s:ints,b:ints,utc:int)->int =
  let count=tz_search(s,b,utc) in
  count<tz_meta(s,22)?tz_transition(s,b,count):
  tz_meta(s,30)>0?tz_posix_next_event(s,utc):253402300800;
fn tz_daily_candidate(start:int,offset:int,second:int)->int =
  start+dt_mod(second-dt_mod(start+offset,86400),86400);
fn tz_daily_interval(s:ints,b:ints,start:int,second:int)->ints =
  tz_status(s)!=1?s:
  let boundary=tz_interval_end(s,b,start) in
  let candidate=tz_daily_candidate(start,ints_get(s,1,0),second) in
  candidate<boundary?tz_lookup_prepared(s,b,candidate):
  boundary>=253402300800?tz_fail(s,3):
  ints_set(tz_fail(s,9),61,boundary);
fn tz_daily_step(s:ints,i:int,b:ints,second:int)->ints =
  tz_status(s)!=9?s:
  let start=ints_get(s,61,0) in
  let a=tz_lookup_prepared(ints_set(s,0,1),b,start) in
  tz_daily_interval(ints_set(a,16,i+1),b,start,second);
fn tz_daily_prepared(s:ints,b:ints,now:int,second:int,budget:int)->ints =
  tz_status(s)!=1?s:
  now< -62167219200 || now>=253402300799 || second<0 || second>=86400 || budget<0 || budget>65536?tz_fail(s,3):
  iterate(tz_daily_step,budget,ints_set(tz_fail(s,9),61,now+1),b,second);
fn tz_next_daily(s:ints,b:ints,now:int,second:int,budget:int)->ints
  ensures ints_len(result)==ints_len(s)
  = tz_daily_prepared(tz_prepare(s,b),b,now,second,budget);
