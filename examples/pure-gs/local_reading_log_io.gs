// Bounded local stdin and single validated result write; no persistent state or runtime service.
import "examples/pure-gs/local_reading_log_core.gs"
import "examples/pure-gs/local_reading_log_data.gs"

/// Read at most 64 bytes until the 2048-byte cap and one-byte overflow probe.
/// Negative -n-1 means EOF after n bytes; -5000 read error; -5001 input too large.
effect(read) fn rl_read_step(n:int,i:int,p:int)->int =
  n<0 ? n : let remain=2048-n in let want=remain>=64 ? 64 : remain+1 in
  let got=sys_read(0,p+n,want) in
  got<0 ? -5000 : got==0 ? -n-1 : got>remain ? -5001 : n+got;

/// Append an ASCII label fragment encoded in up to eight little-endian bytes.
effect(mmap) fn rl_label(out:int,off:int,word:int,n:int)->int =
  let a=buf_set_u64(out,off,word) in off+n+(a&0);

/// Decimal powers for the bounded eight-digit civil date key and count values.
fn rl_pow10(i:int)->int = i==0?1:i==1?10:i==2?100:i==3?1000:i==4?10000:i==5?100000:i==6?1000000:10000000;

/// Determine canonical decimal width for the bounded nonnegative display fields.
fn rl_digits(n:int)->int = n<10?1:n<100?2:n<1000?3:n<10000?4:n<100000?5:n<1000000?6:n<10000000?7:8;

/// Write one digit in high-to-low order within the reserved display buffer.
effect(mmap) fn rl_emit_digit(off:int,i:int,out:int,n:int,width:int)->int =
  let z=buf_set_byte(out,off,48+(n/rl_pow10(width-i-1))%10) in off+1+(z&0);

/// Append a bounded nonnegative decimal number with no leading zeroes.
effect(mmap) fn rl_number(out:int,off:int,n:int)->int =
  let width=rl_digits(n) in iterate(rl_emit_digit,width,off,out,n,width);

/// Append the fixed ASCII kind display label.
effect(mmap) fn rl_label_kind(out:int,off:int)->int =
  let p0=rl_label(out,off,7018141202330315115,8) in let p1=rl_label(out,p0,7453295065334442340,8) in rl_label(out,p1,4422936591365010208,8);

/// Append the fixed ASCII entries display label.
effect(mmap) fn rl_label_entries(out:int,off:int)->int =
  let p0=rl_label(out,off,8315168227310069024,8) in rl_label(out,p0,61,1);

/// Append the fixed ASCII total display label.
effect(mmap) fn rl_label_total(out:int,off:int)->int =
  let p0=rl_label(out,off,7881137038742746144,8) in rl_label(out,p0,17296853162094185,7);

/// Append the fixed ASCII earliest display label.
effect(mmap) fn rl_label_earliest(out:int,off:int)->int =
  let p0=rl_label(out,off,8315168201505858848,8) in let p1=rl_label(out,p0,7737014235370381172,8) in rl_label(out,p1,4028773,3);

/// Append the fixed ASCII latest display label.
effect(mmap) fn rl_label_latest(out:int,off:int)->int =
  let p0=rl_label(out,off,6878249410483022880,8) in let p1=rl_label(out,p0,8747515908705247588,8) in rl_label(out,p1,61,1);

/// Append the fixed ASCII maximum display label.
effect(mmap) fn rl_label_maximum(out:int,off:int)->int =
  let p0=rl_label(out,off,7956010473535663392,8) in rl_label(out,p0,263929033845,5);

/// Append the fixed ASCII distinct display label.
effect(mmap) fn rl_label_distinct(out:int,off:int)->int =
  let p0=rl_label(out,off,7164780006066447392,8) in rl_label(out,p0,17296938741555060,7);

/// Append the fixed ASCII unknown display label.
effect(mmap) fn rl_label_unknown(out:int,off:int)->int =
  rl_label(out,off,22051046311022165,7);

/// Render exact base metrics; modern reader displays numeric extras or explicit UNKNOWN.
effect(mmap) fn rl_display(p:int,modern:bool)->int =
  let s=p+2176 in let o=p+3072 in
  let a=rl_label_kind(o,0) in let b=rl_number(o,a,buf_u64(s,56)) in
  let c=rl_label_entries(o,b) in let d=rl_number(o,c,buf_u64(s,0)) in
  let e=rl_label_total(o,d) in let f=rl_number(o,e,buf_u64(s,8)) in
  let g=rl_label_earliest(o,f) in let h=rl_number(o,g,buf_u64(s,16)) in
  let j=rl_label_latest(o,h) in let k=rl_number(o,j,buf_u64(s,24)) in
  let z=modern ? rl_display_extras(o,k,s) : k in
  let w=buf_set_byte(o,z,10) in z+1+(w&0);

/// Render known optional counters or explicitly UNKNOWN values, never conflating zero with absent.
effect(mmap) fn rl_display_extras(out:int,off:int,s:int)->int =
  let known=buf_u64(s,64)==3 in
  let a=rl_label_maximum(out,off) in
  let b=known ? rl_number(out,a,buf_u64(s,32)) : rl_label_unknown(out,a) in
  let c=rl_label_distinct(out,b) in
  known ? rl_number(out,c,buf_u64(s,40)) : rl_label_unknown(out,c);

/// Return 0 only for a complete normal output write, otherwise 7.
effect(write) fn rl_write(p:int,n:int)->int = sys_write(1,p,n)==n ? 0 : 7;

/// Analyze complete local reading input then write the requested canonical data schema.
effect(mmap,write) fn rl_run_analyze(p:int,n:int,version:int)->int =
  let r=rl_analyze(p,n) in r!=0 ? r :
  let len=rl_encode(p,version,version==2 ? 3 : 0) in rl_write(p+2880+(len&0),len);

/// Inspect or explicitly migrate only a validated exact supplied data record.
effect(mmap,write) fn rl_run_data(p:int,n:int,mode:int)->int =
  let r=rl_parse_data(p,n,mode==3 ? 1 : 2) in r!=0 ? r :
  mode==5 ? let flags=buf_u64(p+2176,64) in
    let len=rl_encode(p,2,flags) in rl_write(p+2880+(len&0),len) :
  let len=rl_display(p,mode==4) in rl_write(p+3072+(len&0),len);

/// Return canonical stderr file descriptor (2) for diagnostic writes.
fn rl_stderr_fd()->int = 2;

/// Emit one exact normal error diagnostic if possible; return authoritative status.
effect(write) fn rl_report(rc:int)->int =
  rc==0 ? 0 : let n=rc==2 ? sys_write(rl_stderr_fd(),"invalid reading row\n",20) :
    rc==3 ? sys_write(rl_stderr_fd(),"input limit\n",12) :
    rc==4 ? sys_write(rl_stderr_fd(),"record or value limit\n",22) :
    rc==5 ? sys_write(rl_stderr_fd(),"invalid data\n",13) :
    rc==6 ? sys_write(rl_stderr_fd(),"read error\n",11) :
    rc==7 ? sys_write(rl_stderr_fd(),"write error\n",12) :
    rc==9 ? sys_write(rl_stderr_fd(),"unknown schema\n",15) :
    rc==10 ? sys_write(rl_stderr_fd(),"wrong project\n",14) :
    rc==11 ? sys_write(rl_stderr_fd(),"unexpected argument; use stdin\n",31) :
    sys_write(rl_stderr_fd(),"internal error\n",15) in rc+(n&0);

/// Fixed stdin-only mode: 1/2 analyze, 3/4 inspect, 5 migrate; extra arguments reject before reading.
effect(mmap,read,write) fn rl_run(mode:int)->int =
  cli_argc()>1 ? 11 :
  let p=sys_mmap_rw(8192) in p<=0 ? 8 :
  let n=iterate(rl_read_step,2049,0,p) in
  n==-5000 ? 6 : n==-5001 ? (mode<=2 ? 3 : 5) : n>=0 ? 8 :
  mode<=2 ? rl_run_analyze(p,-n-1,mode) : rl_run_data(p,-n-1,mode);
