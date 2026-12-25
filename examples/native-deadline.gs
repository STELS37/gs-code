// Compile after src/stdlib/datetime.gs through the ordinary GS source frontend.
// This slice owns timestamp parsing and deadline decisions, not wall clocks.
// Parsed cells 0..15 keep the datetime ABI. Additional output cells:
// 16 = valid POSIX instant; 17 = due at the supplied millisecond; 18 = exact ms.
// A submillisecond deadline does not become due at the beginning of its ms.
import std/datetime

fn deadline_decide(s:ints,now:int)->ints =
  let valid=dt_status(s)==1 && ints_get(s,9,0)==0 in
  let millis=dt_unix_millis_floor(s) in let exact=dt_millis_exact(s) in
  ints_set(ints_set(ints_set(s,16,valid?1:0),17,
    valid && (now>millis || (now==millis && exact))?1:0),18,exact?1:0);
fn deadline_evaluate(s:ints,input:ints,now:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<19 ? dt_fail(s,4) : deadline_decide(dt_parse(s,input),now);
// A real scheduler can reuse this scalar decision with its monotonic sample.
fn deadline_lease(s:ints,now:int,acquired:int,ttl:int)->int =
  dt_lease_expired(now,acquired,ttl)?1:0;
fn deadline_daily(s:ints,now:int,offset:int,h:int,m:int,second:int)->int =
  dt_next_daily(now,offset,h,m,second);
