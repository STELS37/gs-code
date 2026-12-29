// Additive ordinary local Reading Log report; reuses the established data and bounded I/O contract.
import "examples/pure-gs/local_reading_log_io.gs"

/// Return floor mean minutes for a validated nonempty bounded summary, or -1 for empty/invalid shape.
/// Only base metrics are needed; optional v2 maximum/distinct fields are not reconstructed.
fn rl_mean_floor_v1(entries:int,total:int)->int =
  entries<1 || entries>64 || total<0 || total>entries*1440 ? -1 : total/entries;

/// Render the separate mean report from the validated state into the existing reserved display buffer.
/// Empty entries have explicit UNKNOWN; a nonempty zero-minute summary has numeric zero.
effect(mmap) fn rl_mean_display(p:int)->int =
  let s=p+2176 in let o=p+3072 in
  let entries=buf_u64(s,0) in let total=buf_u64(s,8) in
  let a=rl_label(o,0,6874584755139077490,8) in
  let b=rl_label(o,a,7953749937339461484,8) in
  let c=rl_label(o,b,8247338198233085535,8) in
  let q=rl_label(o,c,1030972777,4) in
  let e=rl_number(o,q,entries) in
  let f=rl_label_total(o,e) in let g=rl_number(o,f,total) in
  let h=rl_label(o,g,7596833074128973088,8) in
  let j=rl_label(o,h,7811035552948712814,8) in
  let k=rl_label(o,j,1030909807,4) in
  let mean=rl_mean_floor_v1(entries,total) in
  let z=mean<0?rl_label_unknown(o,k):rl_number(o,k,mean) in
  let w=buf_set_byte(o,z,10) in z+1+(w&0);

/// Read a complete bounded caller-supplied v1 or v2 data record and emit the separate opt-in report.
/// Reuse the legacy reader's cap, parser, write and status semantics; no input is rewritten.
effect(mmap,read,write) fn rl_mean_run()->int =
  cli_argc()>1 ? 11 :
  let p=sys_mmap_rw(8192) in p<=0 ? 8 :
  let n=iterate(rl_read_step,2049,0,p) in
  n==-5000 ? 6 : n==-5001 ? 5 : n>=0 ? 8 :
  let r=rl_parse_data(p,-n-1,2) in r!=0 ? r :
  let len=rl_mean_display(p) in rl_write(p+3072+(len&0),len);
