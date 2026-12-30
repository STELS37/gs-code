// Module: src/stdlib/timezone_bundle.gs
// Role: Consolidated pure-GS timezone module (posix, queries, schedule, core TZif projections).
// Returns: Integer TZif offsets, rule bounds, and query/schedule projections from caller-owned bytes.
// Effects: Pure in-memory reads over TZif byte region and state slots 33..54; zero I/O, zero libc.
// Safety: No environment TZ lookup, implicit US rule, or host parser; unsupported kinds marked kind=3.
// Invariants: DET=2/2 pure-GS zero-libc, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
// Consolidated domain module: src/stdlib/timezone_bundle.gs
// Members: src/stdlib/timezone-posix.gs, src/stdlib/timezone-queries.gs, src/stdlib/timezone-schedule.gs, src/stdlib/timezone.gs

// === begin src/stdlib/timezone-posix.gs ===
// POSIX footer projection for timezone.gs. The original TZif byte region owns
// names and rules. No environment TZ lookup, implicit US rule or host parser.
// Slots: 33 cursor, 34/35 standard/DST offsets, 36/37 and 38/39 name spans,
// 40 kind (0 empty, 1 fixed, 2 rules, 3 environment-dependent unsupported),
// 41..45 start rule, 46..50 end rule; 51..54 parser scratch.
/// Pend (s) -> int.
fn tz_pend(s:ints)->int = tz_meta(s,29)+tz_meta(s,30);
/// Pc (s, b) -> int.
fn tz_pc(s:ints,b:ints)->int = tz_meta(s,33)<tz_pend(s)?tz_byte(b,tz_meta(s,33)):0;
/// Padvance (s) -> ints.
fn tz_padvance(s:ints)->ints = ints_set(s,33,tz_meta(s,33)+1);
/// Expect (s, b, c) -> ints.
fn tz_expect(s:ints,b:ints,c:int)->ints = tz_status(s)!=1?s:tz_pc(s,b)==c?tz_padvance(s):tz_fail(s,2);
/// Alpha (c) -> bool.
fn tz_alpha(c:int)->bool = (c>=65 && c<=90) || (c>=97 && c<=122);
/// Pname step (n, i, b, ...) -> int.
fn tz_pname_step(n:int,i:int,b:ints,p:int,quoted:bool)->int =
  let c=tz_byte(b,p+i) in
  n==i && (tz_alpha(c) || (quoted && (dt_digit(c) || c==43 || c==45)))?i+1:n;
/// Pname (s, b, slot) -> ints.
fn tz_pname(s:ints,b:ints,slot:int)->ints =
  tz_status(s)!=1?s:
  let quoted=tz_pc(s,b)==60 in let p=tz_meta(s,33)+(quoted?1:0) in
  let n=iterate(tz_pname_step,tz_pend(s)-p,0,b,p,quoted) in
  n<3 || (quoted && (p+n>=tz_pend(s) || tz_byte(b,p+n)!=62))?tz_fail(s,2):
  ints_set(ints_set(ints_set(s,slot,p),slot+1,n),33,p+n+(quoted?1:0));
/// Pnum step (s, i, b, limit) -> ints.
fn tz_pnum_step(s:ints,i:int,b:ints,limit:int)->ints =
  let c=tz_pc(s,b) in
  !dt_digit(c)?s:
  let value=10*tz_meta(s,51)+c-48 in
  ints_set(ints_set(tz_padvance(s),51,value>limit?limit+1:value),52,tz_meta(s,52)+1);
/// Pnum finish (s, limit) -> ints.
fn tz_pnum_finish(s:ints,limit:int)->ints =
  tz_meta(s,52)==0 || tz_meta(s,51)>limit?tz_fail(s,2):s;
/// Pnum (s, b, limit) -> ints.
fn tz_pnum(s:ints,b:ints,limit:int)->ints =
  tz_status(s)!=1?s:
  tz_pnum_finish(iterate(tz_pnum_step,tz_pend(s)-tz_meta(s,33),ints_set(ints_set(s,51,0),52,0),b,limit),limit);
/// Ptime seconds (s, b) -> ints.
fn tz_ptime_seconds(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:tz_pc(s,b)!=58?s:
  let a=tz_pnum(tz_padvance(s),b,59) in
  tz_status(a)!=1?a:ints_set(a,54,tz_meta(a,54)+tz_meta(a,51));
/// Ptime minutes (s, b) -> ints.
fn tz_ptime_minutes(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:tz_pc(s,b)!=58?s:
  let a=tz_pnum(tz_padvance(s),b,59) in
  tz_status(a)!=1?a:tz_ptime_seconds(ints_set(a,54,tz_meta(a,54)+60*tz_meta(a,51)),b);
/// Ptime finish (s, b) -> ints.
fn tz_ptime_finish(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:
  let a=tz_ptime_minutes(ints_set(s,54,3600*tz_meta(s,51)),b) in
  tz_status(a)!=1?a:ints_set(a,51,(ints_get(a,53,1)<0?-1:1)*tz_meta(a,54));
/// Ptime (s, b, limit, signed) -> ints.
fn tz_ptime(s:ints,b:ints,limit:int,signed:bool)->ints =
  tz_status(s)!=1?s:
  let c=tz_pc(s,b) in
  !signed && (c==43 || c==45)?tz_fail(s,2):
  let a=ints_set(s,53,c==45?-1:1) in
  tz_ptime_finish(tz_pnum(c==43 || c==45?tz_padvance(a):a,b,limit),b);
/// Pmonth day (s, b, base) -> ints.
fn tz_pmonth_day(s:ints,b:ints,base:int)->ints =
  tz_status(s)!=1?s:
  let a=tz_pnum(tz_expect(s,b,46),b,6) in
  tz_status(a)!=1?a:ints_set(a,base+3,tz_meta(a,51));
/// Pmonth week (s, b, base) -> ints.
fn tz_pmonth_week(s:ints,b:ints,base:int)->ints =
  tz_status(s)!=1?s:
  let a=tz_pnum(tz_expect(s,b,46),b,5) in
  tz_status(a)!=1?a:tz_meta(a,51)<1?tz_fail(a,2):tz_pmonth_day(ints_set(a,base+2,tz_meta(a,51)),b,base);
/// Pmonth (s, b, base) -> ints.
fn tz_pmonth(s:ints,b:ints,base:int)->ints =
  let a=tz_pnum(tz_padvance(s),b,12) in
  tz_status(a)!=1?a:tz_meta(a,51)<1?tz_fail(a,2):
  tz_pmonth_week(ints_set(ints_set(a,base,2),base+1,tz_meta(a,51)),b,base);
/// Prule date (s, b, base) -> ints.
fn tz_prule_date(s:ints,b:ints,base:int)->ints =
  tz_status(s)!=1?s:tz_pc(s,b)==77?tz_pmonth(s,b,base):
  let julian=tz_pc(s,b)==74 in let a=tz_pnum(julian?tz_padvance(s):s,b,365) in
  tz_status(a)!=1?a:julian && tz_meta(a,51)<1?tz_fail(a,2):
  ints_set(ints_set(a,base,julian?1:0),base+1,tz_meta(a,51));
/// Prule (s, b, base) -> ints.
fn tz_prule(s:ints,b:ints,base:int)->ints =
  let a=tz_prule_date(s,b,base) in
  tz_status(a)!=1?a:tz_pc(a,b)!=47?ints_set(a,base+4,7200):
  let extended=tz_meta(a,31)>=51 in let c=tz_ptime(tz_padvance(a),b,extended?167:24,extended) in
  tz_status(c)!=1?c:ints_set(c,base+4,ints_get(c,51,0));
/// Prules (s, b) -> ints.
fn tz_prules(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:
  let a=tz_prule(tz_expect(s,b,44),b,41) in
  let c=tz_prule(tz_expect(a,b,44),b,46) in
  tz_status(c)!=1?c:tz_meta(c,33)!=tz_pend(c)?tz_fail(c,2):ints_set(c,40,2);
/// Pdst rules (s, b) -> ints.
fn tz_pdst_rules(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:
  tz_meta(s,33)==tz_pend(s)?ints_set(s,40,3):
  tz_pc(s,b)==44?tz_prules(s,b):
  let a=tz_ptime(s,b,24,true) in
  tz_status(a)!=1?a:
  let c=ints_set(a,35,-ints_get(a,51,0)) in
  tz_meta(c,33)==tz_pend(c)?ints_set(c,40,3):tz_prules(c,b);
/// Pdst (s, b) -> ints.
fn tz_pdst(s:ints,b:ints)->ints =
  tz_status(s)!=1?s:
  tz_meta(s,33)==tz_pend(s)?ints_set(s,40,1):
  tz_pdst_rules(tz_pname(ints_set(s,35,ints_get(s,34,0)+3600),b,38),b);
/// Parse posix (s, b) -> ints.
fn tz_parse_posix(s:ints,b:ints)->ints =
  tz_status(s)!=1 || tz_meta(s,30)==0?s:
  let a=ints_set(s,33,tz_meta(s,29)) in
  tz_pc(a,b)==58?ints_set(a,40,3):
  let c=tz_ptime(tz_pname(a,b,36),b,24,true) in
  tz_status(c)!=1?c:tz_pdst(ints_set(c,34,-ints_get(c,51,0)),b);
// Narrow reads express bounds of admitted footer scalars to every backend.
/// Rule value (s, i) -> int.
fn tz_rule_value(s:ints,i:int)->int =
  let n=u32_and(ints_get(s,i,0),2097151) in n>=1048576?n-2097152:n;
/// Rule month day (y, m, w, d) -> int.
fn tz_rule_month_day(y:int,m:int,w:int,d:int)->int =
  let first=dt_days(y,m,1) in let day=1+dt_mod(d-dt_weekday(first),7)+7*(w-1) in
  first+(day>dt_month_days(y,m)?day-7:day)-1;
/// Rule day (s, base, y) -> int.
fn tz_rule_day(s:ints,base:int,y:int)->int =
  let kind=tz_meta(s,base) in let a=tz_rule_value(s,base+1) in
  kind==2?tz_rule_month_day(y,a,tz_rule_value(s,base+2),tz_rule_value(s,base+3)):
  dt_year_start(y)+(kind==1?a-1+(a>=60 && dt_leap_year(y)?1:0):a);
/// Rule UTC (s, base, y, offset) -> int.
fn tz_rule_utc(s:ints,base:int,y:int,offset:int)->int =
  86400*tz_rule_day(s,base,y)+tz_rule_value(s,base+4)-offset;
/// Prev rule (latest, i, s, ...) -> int.
fn tz_prev_rule(latest:int,i:int,s:ints,ctx:ints)->int =
  let base=ints_get(ctx,0,0), y=ints_get(ctx,1,0), utc=ints_get(ctx,2,0), offset=ints_get(ctx,3,0) in
  let event=tz_rule_utc(s,base,y+i-1,offset) in event<=utc && event>latest?event:latest;
/// Posix destination (s, utc) -> bool.
fn tz_posix_dst(s:ints,utc:int)->bool =
  tz_meta(s,40)!=2?false:
  let y=dt_year(dt_floor(utc,86400)) in
  let start=iterate(tz_prev_rule,3,-1000000000000,s,ints(41,y,utc,tz_rule_value(s,34))) in
  let end=iterate(tz_prev_rule,3,-1000000000000,s,ints(46,y,utc,tz_rule_value(s,35))) in
  start>=end;
/// Posix result (s, b, utc) -> ints.
fn tz_posix_result(s:ints,b:ints,utc:int)->ints =
  tz_meta(s,40)==3?tz_fail(s,5):tz_meta(s,40)==0?tz_fail(s,6):
  let dst=tz_posix_dst(s,utc) in
  tz_result(s,b,utc,ints(tz_rule_value(s,dst?35:34),dst?1:0,tz_meta(s,dst?38:36),tz_meta(s,dst?39:37)));
/// Same name step (ok, i, b, ...) -> bool.
fn tz_same_name_step(ok:bool,i:int,b:ints,a:int,c:int)->bool = ok && tz_byte(b,a+i)==tz_byte(b,c+i);
/// Footer consistent (s, b) -> bool.
fn tz_footer_consistent(s:ints,b:ints)->bool =
  tz_meta(s,22)==0 || tz_meta(s,40)==0 || tz_meta(s,40)==3?true:
  let utc=tz_transition(s,b,tz_meta(s,22)-1) in
  utc< -62167219200 || utc>253402300799?true:
  let p=tz_meta(s,27)+6*tz_byte(b,tz_meta(s,26)+tz_meta(s,22)-1) in
  let dst=tz_posix_dst(s,utc) in let start=tz_meta(s,28)+tz_byte(b,p+5) in
  let n=tz_name_length(b,start,tz_meta(s,24)-tz_byte(b,p+5)) in
  tz_i32(b,p)==tz_rule_value(s,dst?35:34) && tz_byte(b,p+4)==(dst?1:0) &&
  n==tz_meta(s,dst?39:37) && iterate(tz_same_name_step,n,true,b,start,tz_meta(s,dst?38:36));
/// Prepare (s, b) -> ints.
fn tz_prepare(s:ints,b:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let a=tz_parse_posix(tz_admit(s,b),b) in
    tz_status(a)!=1?a:tz_footer_consistent(a,b)?a:tz_fail(a,2);
// === end src/stdlib/timezone-posix.gs ===

// === begin src/stdlib/timezone-queries.gs ===
// Inverse local-time relation and amortized query execution over admitted bytes.
// Local resolution never guesses an offset during a gap, fold or unknown era.
// policy=0 rejects folds, 1 selects the earliest UTC candidate, 2 the latest.
// Slots 55 count, 56/57 extrema, 58 coverage status, 59 range-excluded candidate.
/// Type limit (s) -> int.
fn tz_type_limit(s:ints)->int = tz_meta(s,23)>256?256:tz_meta(s,23);
/// Offset seen step (seen, i, s, ...) -> bool.
fn tz_offset_seen_step(seen:bool,i:int,s:ints,b:ints,offset:int)->bool =
  seen || tz_i32(b,tz_meta(s,27)+6*i)==offset;
/// Offset seen (s, b, count, offset) -> bool.
fn tz_offset_seen(s:ints,b:ints,count:int,offset:int)->bool =
  iterate(tz_offset_seen_step,count,false,s,b,offset);
/// Local accept (s, utc) -> ints.
fn tz_local_accept(s:ints,utc:int)->ints =
  let count=tz_meta(s,55) in let early=ints_get(s,56,0) in let late=ints_get(s,57,0) in
  ints_set(ints_set(ints_set(s,55,count+1),56,count==0 || utc<early?utc:early),57,count==0 || utc>late?utc:late);
/// Local try (s, b, local, offset) -> ints.
fn tz_local_try(s:ints,b:ints,local:int,offset:int)->ints =
  let utc=local-offset in
  utc< -62167219200 || utc>253402300799?ints_set(s,59,1):
  let a=tz_lookup_prepared(ints_set(s,0,1),b,utc) in
  tz_status(a)==1 && ints_get(a,1,0)==offset?tz_local_accept(a,utc):a;
/// Local type (s, i, b, local) -> ints.
fn tz_local_type(s:ints,i:int,b:ints,local:int)->ints =
  let offset=tz_i32(b,tz_meta(s,27)+6*i) in
  tz_offset_seen(s,b,i,offset)?s:tz_local_try(s,b,local,offset);
// Separate immutable candidate parameters from the evolving query result.
// Optional old-state reads remain forbidden by the physical ownership contract.
/// Local footer offsets (s, b, local, ...) -> ints.
fn tz_local_footer_offsets(s:ints,b:ints,local:int,kind:int,std:int,dst:int)->ints =
  let a=tz_offset_seen(s,b,tz_type_limit(s),std)?s:tz_local_try(s,b,local,std) in
  kind!=2 || dst==std || tz_offset_seen(a,b,tz_type_limit(a),dst)?a:tz_local_try(a,b,local,dst);
/// Local footer (s, b, local) -> ints.
fn tz_local_footer(s:ints,b:ints,local:int)->ints =
  let kind=tz_meta(s,40) in kind!=1 && kind!=2?s:
  tz_local_footer_offsets(s,b,local,kind,tz_rule_value(s,34),tz_rule_value(s,35));
/// Type unspecified (s, b, type) -> bool.
fn tz_type_unspecified(s:ints,b:ints,type:int)->bool =
  let index=tz_byte(b,tz_meta(s,27)+6*type+5) in let p=tz_meta(s,28)+index in
  tz_unspecified(b,p,tz_name_length(b,p,tz_meta(s,24)-index));
/// Footer unknown (s, b) -> int.
fn tz_footer_unknown(s:ints,b:ints)->int =
  tz_meta(s,40)==3?5:
  tz_meta(s,40)==0?6:
  tz_unspecified(b,tz_meta(s,36),tz_meta(s,37)) ||
  (tz_meta(s,40)==2 && tz_unspecified(b,tz_meta(s,38),tz_meta(s,39)))?6:0;
// A legal supplied offset can have either sign and magnitude up to 2^31-1.
// Unknown intervals intersecting that complete candidate window prevent a
// unique/gap claim. This is deliberately conservative for truncated rule files.
/// Local coverage (s, i, b, local) -> ints.
fn tz_local_coverage(s:ints,i:int,b:ints,local:int)->ints =
  tz_meta(s,58)!=0?s:
  let n=tz_meta(s,22) in
  let low=i==0?-62167219200:tz_transition(s,b,i-1) in
  let high=i==n?253402300800:tz_transition(s,b,i) in
  high<= -62167219200 || low>=253402300800 || high<=local-2147483647 || low>local+2147483647?s:
  let future=(n>0 && i==n) || (n==0 && tz_meta(s,30)>0) in
  let unknown=future?tz_footer_unknown(s,b):tz_type_unspecified(s,b,i==0?0:tz_byte(b,tz_meta(s,26)+i-1))?6:0 in
  unknown==0?s:ints_set(s,58,unknown);
/// Local report (s, local, count, ...) -> ints.
fn tz_local_report(s:ints,local:int,count:int,early:int,late:int,status:int)->ints =
  let a=tz_fail(s,status) in
  ints_set(ints_set(ints_set(ints_set(a,6,local),7,count),8,early),9,late);
/// Local finish (s, b, local, policy) -> ints.
fn tz_local_finish(s:ints,b:ints,local:int,policy:int)->ints =
  let count=tz_meta(s,55) in let early=ints_get(s,56,0) in let late=ints_get(s,57,0) in
  tz_meta(s,58)!=0?tz_fail(s,tz_meta(s,58)):
  count==0?tz_fail(s,tz_meta(s,59)!=0?3:8):
  count>1 && policy==0?tz_local_report(s,local,count,early,late,7):
  let a=tz_lookup_prepared(ints_set(s,0,1),b,policy==2?late:early) in
  ints_set(ints_set(ints_set(a,7,count),8,early),9,late);
/// Local prepared (s, b, local, policy) -> ints.
fn tz_local_prepared(s:ints,b:ints,local:int,policy:int)->ints =
  tz_status(s)!=1?s:
  local< -62167219200 || local>253402300799 || policy<0 || policy>2?tz_fail(s,3):
  let a=iterate(tz_local_coverage,tz_meta(s,22)+1,s,b,local) in
  tz_meta(a,58)!=0?tz_fail(a,tz_meta(a,58)):
  tz_local_finish(tz_local_footer(iterate(tz_local_type,tz_type_limit(a),a,b,local),b,local),b,local,policy);
/// Local (s, b, local, policy) -> ints.
fn tz_local(s:ints,b:ints,local:int,policy:int)->ints
  ensures ints_len(result)==ints_len(s)
  = tz_local_prepared(tz_prepare(s,b),b,local,policy);

// Each 16-cell row is the public lookup result (status, offset, DST, name span,
// UTC/local seconds, inverse fields, and civil fields). The immutable rule bytes
// are admitted exactly once. Query cells remain untrusted and individually range
// checked; no caller can forge a previously admitted workspace or cached handle.
/// Copy row (s, j, at) -> ints.
fn tz_copy_row(s:ints,j:int,at:int)->ints = ints_set(s,at+j,ints_get(s,j,0));
/// Many step (s, i, b, queries) -> ints.
fn tz_many_step(s:ints,i:int,b:ints,queries:ints)->ints =
  let a=tz_lookup_prepared(ints_set(s,0,1),b,ints_get(queries,i,0)) in
  iterate(tz_copy_row,16,a,64+16*i);
/// Many prepared (s, b, queries) -> ints.
fn tz_many_prepared(s:ints,b:ints,queries:ints)->ints =
  tz_status(s)!=1?s:
  ints_len(s)<64+16*ints_len(queries)?tz_fail(s,4):
  let a=iterate(tz_many_step,ints_len(queries),s,b,queries) in
  ints_set(ints_set(a,0,1),16,ints_len(queries));
/// Look up many (s, b, queries) -> ints.
fn tz_lookup_many(s:ints,b:ints,queries:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = tz_many_prepared(tz_prepare(s,b),b,queries);
// === end src/stdlib/timezone-queries.gs ===

// === begin src/stdlib/timezone-schedule.gs ===
// Earliest future UTC occurrence of a supplied local time-of-day.
// Search constant-offset UTC intervals, not civil dates or 24-hour deadlines.
// This also handles date-line backward jumps and more than two fold candidates.
// budget is an explicit maximum number of intervals to inspect (0..65536).
// Status 9 means search budget exhausted, never 'no future event exists'.
// Gap policy: skip nonexistent occurrences. Fold policy: earliest UTC > now,
// including the second occurrence when the first one is already in the past.
// Public cell 16 reports inspected intervals; scratch 61 is the next UTC cursor.
/// Next rule (next, i, s, ...) -> int.
fn tz_next_rule(next:int,i:int,s:ints,ctx:ints)->int =
  let base=ints_get(ctx,0,0), y=ints_get(ctx,1,0), utc=ints_get(ctx,2,0), offset=ints_get(ctx,3,0) in
  let event=tz_rule_utc(s,base,y+i-1,offset) in
  event>utc && event<next?event:next;
/// Posix next event (s, utc) -> int.
fn tz_posix_next_event(s:ints,utc:int)->int =
  tz_meta(s,40)!=2?253402300800:
  let y=dt_year(dt_floor(utc,86400)) in
  let a=iterate(tz_next_rule,3,253402300800,s,ints(41,y,utc,tz_rule_value(s,34))) in
  iterate(tz_next_rule,3,a,s,ints(46,y,utc,tz_rule_value(s,35)));
/// Interval end (s, b, utc) -> int.
fn tz_interval_end(s:ints,b:ints,utc:int)->int =
  let count=tz_search(s,b,utc) in
  count<tz_meta(s,22)?tz_transition(s,b,count):
  tz_meta(s,30)>0?tz_posix_next_event(s,utc):253402300800;
/// Daily candidate (start, offset, second) -> int.
fn tz_daily_candidate(start:int,offset:int,second:int)->int =
  start+dt_mod(second-dt_mod(start+offset,86400),86400);
/// Daily interval (s, b, start, second) -> ints.
fn tz_daily_interval(s:ints,b:ints,start:int,second:int)->ints =
  tz_status(s)!=1?s:
  let boundary=tz_interval_end(s,b,start) in
  let candidate=tz_daily_candidate(start,ints_get(s,1,0),second) in
  candidate<boundary?tz_lookup_prepared(s,b,candidate):
  boundary>=253402300800?tz_fail(s,3):
  ints_set(tz_fail(s,9),61,boundary);
/// Daily step (s, i, b, second) -> ints.
fn tz_daily_step(s:ints,i:int,b:ints,second:int)->ints =
  tz_status(s)!=9?s:
  let start=ints_get(s,61,0) in
  let a=tz_lookup_prepared(ints_set(s,0,1),b,start) in
  tz_daily_interval(ints_set(a,16,i+1),b,start,second);
/// Daily prepared (s, b, now, ...) -> ints.
fn tz_daily_prepared(s:ints,b:ints,now:int,second:int,budget:int)->ints =
  tz_status(s)!=1?s:
  now< -62167219200 || now>=253402300799 || second<0 || second>=86400 || budget<0 || budget>65536?tz_fail(s,3):
  iterate(tz_daily_step,budget,ints_set(tz_fail(s,9),61,now+1),b,second);
/// Next daily (s, b, now, ...) -> ints.
fn tz_next_daily(s:ints,b:ints,now:int,second:int,budget:int)->ints
  ensures ints_len(result)==ints_len(s)
  = tz_daily_prepared(tz_prepare(s,b),b,now,second,budget);
// === end src/stdlib/timezone-schedule.gs ===

// === begin src/stdlib/timezone.gs ===
// Supplied timezone rules; no host calendar, timezone database or current-law assumptions.
// Compose with datetime.gs. Public operations require a 64-cell owned workspace.
// 0 status; 1 offset seconds east of UTC; 2 DST; 3/4 designation byte span;
// 5 UTC second; 6 local epoch second; 7 local candidate count; 8/9 earliest/latest;
// 10..15 civil Y,M,D,h,m,s. 20..63 are admission/search scratch, not reusable authority.
// Status: 1 success, 2 malformed, 3 civil range, 4 capacity, 5 unsupported,
// 6 unspecified rule, 7 ambiguous local time, 8 nonexistent local time.
// Scheduling adds status 9 for an explicitly exhausted interval search budget.
// Every public operation admits the supplied bytes; prepared helpers are internal.
/// Zero (s, i) -> ints.
fn tz_zero(s:ints,i:int)->ints = ints_set(s,i,0);
/// Initialize (s) -> ints.
fn tz_init(s:ints)->ints = ints_set(iterate(tz_zero,64,s),0,1);
/// Status (s) -> int.
fn tz_status(s:ints)->int = ints_get(s,0,4);
/// Fail (s, status) -> ints.
fn tz_fail(s:ints,status:int)->ints = ints_set(iterate(tz_zero,16,s),0,status);
/// Meta (s, i) -> int.
fn tz_meta(s:ints,i:int)->int = u32(ints_get(s,i,0));
/// Width (s) -> int.
fn tz_width(s:ints)->int = tz_meta(s,21)==4?4:8;
/// Byte (b, p) -> int.
fn tz_byte(b:ints,p:int)->int = u32_and(ints_get(b,p,0),255);
/// U32 (b, p) -> int.
fn tz_u32(b:ints,p:int)->int =
  16777216*tz_byte(b,p)+65536*tz_byte(b,p+1)+256*tz_byte(b,p+2)+tz_byte(b,p+3);
/// Signed32 (n) -> int.
fn tz_signed32(n:int)->int = n>=2147483648?n-4294967296:n;
/// I32 (b, p) -> int.
fn tz_i32(b:ints,p:int)->int = tz_signed32(tz_u32(b,p));
/// Bytes step (ok, i, b) -> bool.
fn tz_bytes_step(ok:bool,i:int,b:ints)->bool = ok && ints_get(b,i,-1)>=0 && ints_get(b,i,-1)<=255;
/// Bytes (b) -> bool.
fn tz_bytes(b:ints)->bool = iterate(tz_bytes_step,ints_len(b),true,b);
/// Header (b, p) -> bool.
fn tz_header(b:ints,p:int)->bool =
  p>=0 && p+44<=ints_len(b) && tz_u32(b,p)==1415211366 &&
  (tz_byte(b,p+4)==0 || tz_byte(b,p+4)==50 || tz_byte(b,p+4)==51 || tz_byte(b,p+4)==52) &&
  tz_u32(b,p+36)>0 && tz_u32(b,p+40)>0 &&
  (tz_u32(b,p+20)==0 || tz_u32(b,p+20)==tz_u32(b,p+36)) &&
  (tz_u32(b,p+24)==0 || tz_u32(b,p+24)==tz_u32(b,p+36));
/// End (b, p, width) -> int.
fn tz_end(b:ints,p:int,width:int)->int =
  p+44+(width+1)*tz_u32(b,p+32)+6*tz_u32(b,p+36)+tz_u32(b,p+40)+
  (width+4)*tz_u32(b,p+28)+tz_u32(b,p+24)+tz_u32(b,p+20);
/// Selected header (b) -> int.
fn tz_selected_header(b:ints)->int = tz_byte(b,4)==0?0:tz_end(b,0,4);
/// Layout (s, b, h, w) -> ints.
fn tz_layout(s:ints,b:ints,h:int,w:int)->ints =
  let n=tz_u32(b,h+32) in let types=tz_u32(b,h+36) in let chars=tz_u32(b,h+40) in
  let times=h+44 in let indices=times+w*n in let records=indices+n in
  let names=records+6*types in let end=tz_end(b,h,w) in
  let a=ints_set(ints_set(ints_set(ints_set(s,20,h),21,w),22,n),23,types) in
  let c=ints_set(ints_set(ints_set(ints_set(a,24,chars),25,times),26,indices),27,records) in
  ints_set(ints_set(ints_set(ints_set(c,28,names),29,end+1),30,w==4?0:ints_len(b)-end-2),31,tz_byte(b,h+4));
/// Time high (b, p, w) -> int.
fn tz_time_high(b:ints,p:int,w:int)->int = w==4?(tz_i32(b,p)<0?-1:0):tz_i32(b,p);
/// Time low (b, p, w) -> int.
fn tz_time_low(b:ints,p:int,w:int)->int = tz_u32(b,p+(w==4?0:4));
// Full signed-64 ordering is checked as two exact words, not by lossy conversion.
/// Before (b, a, c, w) -> bool.
fn tz_before(b:ints,a:int,c:int,w:int)->bool =
  let ah=tz_time_high(b,a,w) in let ch=tz_time_high(b,c,w) in
  ah<ch || (ah==ch && tz_time_low(b,a,w)<tz_time_low(b,c,w));
// Query domain is years 0000..9999. Outlying transitions are clipped only for
// comparisons, after their ORIGINAL signed-64 order has been checked.
/// Time words (hi, lo) -> int.
fn tz_time_words(hi:int,lo:int)->int =
  hi< -15?-62167219201:hi>58?253402300800:
  let narrow=hi<0?u32_and(hi,15)-16:u32_and(hi,63) in
  let n=narrow*4294967296+lo in
  n< -62167219200?-62167219201:n>253402300799?253402300800:n;
/// Time (b, p, w) -> int.
fn tz_time(b:ints,p:int,w:int)->int =
  w==4?tz_i32(b,p):tz_time_words(tz_i32(b,p),tz_u32(b,p+4));
/// Transition (s, b, i) -> int.
fn tz_transition(s:ints,b:ints,i:int)->int = tz_time(b,tz_meta(s,25)+tz_width(s)*i,tz_width(s));
/// Validate transition (s, i, b) -> ints.
fn tz_validate_transition(s:ints,i:int,b:ints)->ints =
  tz_status(s)!=1?s:
  let w=tz_width(s) in let p=tz_meta(s,25)+w*i in
  tz_byte(b,tz_meta(s,26)+i)>=tz_meta(s,23) ||
  (i>0 && !tz_before(b,p-w,p,w))?tz_fail(s,2):s;
/// Validate type (s, i, b) -> ints.
fn tz_validate_type(s:ints,i:int,b:ints)->ints =
  tz_status(s)!=1?s:
  let p=tz_meta(s,27)+6*i in let std=tz_meta(s,28)+tz_meta(s,24) in
  let stdcount=tz_u32(b,tz_meta(s,20)+24) in let utcount=tz_u32(b,tz_meta(s,20)+20) in
  tz_i32(b,p)== -2147483648 || tz_byte(b,p+4)>1 || tz_byte(b,p+5)>=tz_meta(s,24) ||
  (stdcount>0 && tz_byte(b,std+i)>1) ||
  (utcount>0 && (tz_byte(b,std+stdcount+i)>1 ||
    (tz_byte(b,std+stdcount+i)==1 && (stdcount==0 || tz_byte(b,std+i)!=1))))?tz_fail(s,2):s;
/// Footer byte (ok, i, b, start) -> bool.
fn tz_footer_byte(ok:bool,i:int,b:ints,start:int)->bool =
  ok && tz_byte(b,start+i)>=33 && tz_byte(b,start+i)<=126;
/// Admit selected (s, b, h, w) -> ints.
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
/// Admit (s, b) -> ints.
fn tz_admit(s:ints,b:ints)->ints =
  ints_len(s)<64?tz_fail(s,4):
  let a=tz_init(s) in
  !tz_bytes(b) || !tz_header(b,0) || tz_end(b,0,4)>ints_len(b)?tz_fail(a,2):
  tz_admit_selected(a,b,tz_selected_header(b),tz_byte(b,4)==0?4:8);
/// Name step (n, i, b, p) -> int.
fn tz_name_step(n:int,i:int,b:ints,p:int)->int =
  n==i && tz_byte(b,p+i)!=0?i+1:n;
/// Name length (b, p, limit) -> int.
fn tz_name_length(b:ints,p:int,limit:int)->int = iterate(tz_name_step,limit,0,b,p);
/// Unspecified (b, p, n) -> bool.
fn tz_unspecified(b:ints,p:int,n:int)->bool =
  n==3 && tz_byte(b,p)==45 && tz_byte(b,p+1)==48 && tz_byte(b,p+2)==48;
/// Result (s, b, utc, ...) -> ints.
fn tz_result(s:ints,b:ints,utc:int,info:ints)->ints =
  let offset=ints_get(info,0,0), dst=ints_get(info,1,0), p=ints_get(info,2,0), n=ints_get(info,3,0) in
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
/// Result type (s, b, utc, type) -> ints.
fn tz_result_type(s:ints,b:ints,utc:int,type:int)->ints =
  let p=tz_meta(s,27)+6*type in let index=tz_byte(b,p+5) in let name=tz_meta(s,28)+index in
  tz_result(s,b,utc,ints(tz_i32(b,p),tz_byte(b,p+4),name,tz_name_length(b,name,tz_meta(s,24)-index)));
/// Search step (count, i, s, ...) -> int.
fn tz_search_step(count:int,i:int,s:ints,b:ints,utc:int)->int =
  let candidate=u32_or(count,u32_shl(1,31-i)) in
  candidate<=tz_meta(s,22) && tz_transition(s,b,candidate-1)<=utc?candidate:count;
/// Search (s, b, utc) -> int.
fn tz_search(s:ints,b:ints,utc:int)->int = iterate(tz_search_step,32,0,s,b,utc);
// Footer semantics are filled by timezone-posix.gs, sharing this admitted layout.
/// Look up prepared (s, b, utc) -> ints.
fn tz_lookup_prepared(s:ints,b:ints,utc:int)->ints =
  tz_status(s)!=1?s:utc< -62167219200 || utc>253402300799?tz_fail(s,3):
  let n=tz_meta(s,22) in let count=tz_search(s,b,utc) in
  (n==0 || count==n) && tz_meta(s,30)>0?tz_posix_result(s,b,utc):
  n>0 && count==n?tz_fail(s,6):
  tz_result_type(s,b,utc,count==0?0:tz_byte(b,tz_meta(s,26)+count-1));
/// Look up (s, b, utc) -> ints.
fn tz_lookup(s:ints,b:ints,utc:int)->ints
  ensures ints_len(result)==ints_len(s)
  = tz_lookup_prepared(tz_prepare(s,b),b,utc);
// === end src/stdlib/timezone.gs ===

