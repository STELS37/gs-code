// Inverse local-time relation and amortized query execution over admitted bytes.
// Local resolution never guesses an offset during a gap, fold or unknown era.
// policy=0 rejects folds, 1 selects the earliest UTC candidate, 2 the latest.
// Slots 55 count, 56/57 extrema, 58 coverage status, 59 range-excluded candidate.
fn tz_type_limit(s:ints)->int = tz_meta(s,23)>256?256:tz_meta(s,23);
fn tz_offset_seen_step(seen:bool,i:int,s:ints,b:ints,offset:int)->bool =
  seen || tz_i32(b,tz_meta(s,27)+6*i)==offset;
fn tz_offset_seen(s:ints,b:ints,count:int,offset:int)->bool =
  iterate(tz_offset_seen_step,count,false,s,b,offset);
fn tz_local_accept(s:ints,utc:int)->ints =
  let count=tz_meta(s,55) in let early=ints_get(s,56,0) in let late=ints_get(s,57,0) in
  ints_set(ints_set(ints_set(s,55,count+1),56,count==0 || utc<early?utc:early),57,count==0 || utc>late?utc:late);
fn tz_local_try(s:ints,b:ints,local:int,offset:int)->ints =
  let utc=local-offset in
  utc< -62167219200 || utc>253402300799?ints_set(s,59,1):
  let a=tz_lookup_prepared(ints_set(s,0,1),b,utc) in
  tz_status(a)==1 && ints_get(a,1,0)==offset?tz_local_accept(a,utc):a;
fn tz_local_type(s:ints,i:int,b:ints,local:int)->ints =
  let offset=tz_i32(b,tz_meta(s,27)+6*i) in
  tz_offset_seen(s,b,i,offset)?s:tz_local_try(s,b,local,offset);
// Separate immutable candidate parameters from the evolving query result.
// Optional old-state reads remain forbidden by the physical ownership contract.
fn tz_local_footer_offsets(s:ints,b:ints,local:int,kind:int,std:int,dst:int)->ints =
  let a=tz_offset_seen(s,b,tz_type_limit(s),std)?s:tz_local_try(s,b,local,std) in
  kind!=2 || dst==std || tz_offset_seen(a,b,tz_type_limit(a),dst)?a:tz_local_try(a,b,local,dst);
fn tz_local_footer(s:ints,b:ints,local:int)->ints =
  let kind=tz_meta(s,40) in kind!=1 && kind!=2?s:
  tz_local_footer_offsets(s,b,local,kind,tz_rule_value(s,34),tz_rule_value(s,35));
fn tz_type_unspecified(s:ints,b:ints,type:int)->bool =
  let index=tz_byte(b,tz_meta(s,27)+6*type+5) in let p=tz_meta(s,28)+index in
  tz_unspecified(b,p,tz_name_length(b,p,tz_meta(s,24)-index));
fn tz_footer_unknown(s:ints,b:ints)->int =
  tz_meta(s,40)==3?5:
  tz_meta(s,40)==0?6:
  tz_unspecified(b,tz_meta(s,36),tz_meta(s,37)) ||
  (tz_meta(s,40)==2 && tz_unspecified(b,tz_meta(s,38),tz_meta(s,39)))?6:0;
// A legal supplied offset can have either sign and magnitude up to 2^31-1.
// Unknown intervals intersecting that complete candidate window prevent a
// unique/gap claim. This is deliberately conservative for truncated rule files.
fn tz_local_coverage(s:ints,i:int,b:ints,local:int)->ints =
  tz_meta(s,58)!=0?s:
  let n=tz_meta(s,22) in
  let low=i==0?-62167219200:tz_transition(s,b,i-1) in
  let high=i==n?253402300800:tz_transition(s,b,i) in
  high<= -62167219200 || low>=253402300800 || high<=local-2147483647 || low>local+2147483647?s:
  let future=(n>0 && i==n) || (n==0 && tz_meta(s,30)>0) in
  let unknown=future?tz_footer_unknown(s,b):tz_type_unspecified(s,b,i==0?0:tz_byte(b,tz_meta(s,26)+i-1))?6:0 in
  unknown==0?s:ints_set(s,58,unknown);
fn tz_local_report(s:ints,local:int,count:int,early:int,late:int,status:int)->ints =
  let a=tz_fail(s,status) in
  ints_set(ints_set(ints_set(ints_set(a,6,local),7,count),8,early),9,late);
fn tz_local_finish(s:ints,b:ints,local:int,policy:int)->ints =
  let count=tz_meta(s,55) in let early=ints_get(s,56,0) in let late=ints_get(s,57,0) in
  tz_meta(s,58)!=0?tz_fail(s,tz_meta(s,58)):
  count==0?tz_fail(s,tz_meta(s,59)!=0?3:8):
  count>1 && policy==0?tz_local_report(s,local,count,early,late,7):
  let a=tz_lookup_prepared(ints_set(s,0,1),b,policy==2?late:early) in
  ints_set(ints_set(ints_set(a,7,count),8,early),9,late);
fn tz_local_prepared(s:ints,b:ints,local:int,policy:int)->ints =
  tz_status(s)!=1?s:
  local< -62167219200 || local>253402300799 || policy<0 || policy>2?tz_fail(s,3):
  let a=iterate(tz_local_coverage,tz_meta(s,22)+1,s,b,local) in
  tz_meta(a,58)!=0?tz_fail(a,tz_meta(a,58)):
  tz_local_finish(tz_local_footer(iterate(tz_local_type,tz_type_limit(a),a,b,local),b,local),b,local,policy);
fn tz_local(s:ints,b:ints,local:int,policy:int)->ints
  ensures ints_len(result)==ints_len(s)
  = tz_local_prepared(tz_prepare(s,b),b,local,policy);

// Each 16-cell row is the public lookup result (status, offset, DST, name span,
// UTC/local seconds, inverse fields, and civil fields). The immutable rule bytes
// are admitted exactly once. Query cells remain untrusted and individually range
// checked; no caller can forge a previously admitted workspace or cached handle.
fn tz_copy_row(s:ints,j:int,at:int)->ints = ints_set(s,at+j,ints_get(s,j,0));
fn tz_many_step(s:ints,i:int,b:ints,queries:ints)->ints =
  let a=tz_lookup_prepared(ints_set(s,0,1),b,ints_get(queries,i,0)) in
  iterate(tz_copy_row,16,a,64+16*i);
fn tz_many_prepared(s:ints,b:ints,queries:ints)->ints =
  tz_status(s)!=1?s:
  ints_len(s)<64+16*ints_len(queries)?tz_fail(s,4):
  let a=iterate(tz_many_step,ints_len(queries),s,b,queries) in
  ints_set(ints_set(a,0,1),16,ints_len(queries));
fn tz_lookup_many(s:ints,b:ints,queries:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = tz_many_prepared(tz_prepare(s,b),b,queries);
