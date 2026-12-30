// Bounded caller-supplied stdin and single validated result write.
import "examples/pure-gs/local_text_metrics_core.gs"
import "examples/pure-gs/local_text_metrics_data.gs"

/// Read at most 64 bytes, bounded to 4096 plus one overflow probe.
/// Negative -n-1 means EOF after n bytes; -5000 read failure; -5001 size.
effect(read) fn tm_read_step(n:int,i:int,p:int)->int =
  n<0 ? n :
  let remain=4096-n in let want=remain>=64 ? 64 : remain+1 in
  let got=sys_read(0,p+n,want) in
  got<0 ? -5000 : got==0 ? -n-1 : got>remain ? -5001 : n+got;

/// Append an ASCII label fragment encoded as up to eight little-endian bytes.
/// Next fragment overwrites padding inside the reserved display buffer.
effect(mmap) fn tm_label(out:int,off:int,word:int,n:int)->int =
  let a=buf_set_u64(out,off,word) in off+n+(a&0);

/// Append one bounded decimal counter without leading zeros.
effect(mmap) fn tm_decimal(out:int,off:int,n:int)->int =
  let a=n>=1000 ? buf_set_byte(out,off,48+n/1000) : 0 in let p1=off+(n>=1000 ? 1 : 0)+(a&0) in
  let b=n>=100 ? buf_set_byte(out,p1,48+(n/100)%10) : 0 in let p2=p1+(n>=100 ? 1 : 0)+(b&0) in
  let c=n>=10 ? buf_set_byte(out,p2,48+(n/10)%10) : 0 in let p3=p2+(n>=10 ? 1 : 0)+(c&0) in
  let d=buf_set_byte(out,p3,48+n%10) in p3+1+(d&0);

/// Render ASCII display. Legacy inspector emits base only; v2 adds extras.
effect(mmap) fn tm_display(p:int,modern:bool)->int =
  let s=p+5760 in let out=p+6144 in
  // ASCII: kind=text_metrics schema=
  let a=tm_label(out,0,8675468064225913195,8) in
  let b=tm_label(out,a,7163382526552924020,8) in let c=tm_label(out,b,7020378893159964787,8) in
  let d=tm_label(out,c,61,1) in let e=tm_decimal(out,d,buf_u64(s,72)) in
  // ASCII: bytes= scalars= tokens= lines=
  let f=tm_label(out,e,17296853162353184,7) in let g=tm_decimal(out,f,buf_u64(s,0)) in
  let h=tm_label(out,g,8318818579824997152,8) in let j=tm_label(out,h,61,1) in
  let k=tm_decimal(out,j,buf_u64(s,8)) in let l=tm_label(out,k,4428004240508548128,8) in
  let m=tm_decimal(out,l,buf_u64(s,16)) in let q=tm_label(out,m,17296853060643872,7) in
  let r=tm_decimal(out,q,buf_u64(s,24)) in
  let z=modern ? tm_display_extras(out,r,s) : r in
  let w=buf_set_byte(out,z,10) in z+1+(w&0);

/// Render optional metric labels, distinguishing UNKNOWN from numeric zero.
effect(mmap) fn tm_display_extras(out:int,off:int,s:int)->int =
  let flags=buf_u64(s,80) in
  let a=tm_label(out,off,8386109743963665184,8) in let b=tm_label(out,a,1030976111,4) in
  let c=flags==3 ? tm_decimal(out,b,buf_u64(s,32)) : tm_label(out,b,22051046311022165,7) in
  let d=tm_label(out,c,7741534237863537952,8) in let e=tm_label(out,d,4025957,3) in
  flags==3 ? tm_decimal(out,e,buf_u64(s,40)) : tm_label(out,e,22051046311022165,7);

/// Return normal I/O status; do not claim success on short/error return.
effect(write) fn tm_write(p:int,n:int)->int =
  sys_write(1,p,n)==n ? 0 : 7;

/// Analyze raw bytes, then emit the specified exact summary schema.
effect(mmap,write) fn tm_run_analyze(p:int,n:int,version:int)->int =
  let r=tm_analyze(p,n) in r!=0 ? r :
  let len=tm_encode(p,version,version==2 ? 3 : 0) in tm_write(p+5888+(len&0),len);

/// Inspect or explicitly migrate only a validated supplied summary.
effect(mmap,write) fn tm_run_data(p:int,n:int,mode:int)->int =
  let r=tm_parse_data(p,n,mode==3 ? 1 : 2) in
  r!=0 ? r :
  mode==5 ?
    let flags=buf_u64(p+5760,80) in
    let size=tm_encode(p,2,flags) in tm_write(p+5888+(size&0),size) :
  let len=tm_display(p,mode==4) in tm_write(p+6144+(len&0),len);

/// Return canonical stderr file descriptor (2) for diagnostic writes.
fn tm_stderr_fd()->int = 2;

/// Report errors on stderr when possible; return authoritative normal code.
effect(write) fn tm_report(rc:int)->int =
  rc==0 ? 0 :
  let n=rc==2 ? sys_write(tm_stderr_fd(),"invalid UTF-8\n",14) :
    rc==3 ? sys_write(tm_stderr_fd(),"input limit\n",12) :
    rc==5 ? sys_write(tm_stderr_fd(),"invalid data\n",13) :
    rc==6 ? sys_write(tm_stderr_fd(),"read error\n",11) :
    rc==7 ? sys_write(tm_stderr_fd(),"write error\n",12) :
    rc==9 ? sys_write(tm_stderr_fd(),"unknown schema\n",15) :
    rc==10 ? sys_write(tm_stderr_fd(),"wrong project\n",14) :
    rc==11 ? sys_write(tm_stderr_fd(),"unexpected argument; use stdin\n",31) :
    sys_write(tm_stderr_fd(),"internal error\n",15) in rc+(n&0);

/// Fixed stdin-only mode: 1/2 analyze, 3/4 inspect, 5 migrate; extra arguments reject before reading.
effect(mmap,read,write) fn tm_run(mode:int)->int =
  cli_argc()>1 ? 11 :
  let p=sys_mmap_rw(8192) in p<=0 ? 8 :
  let n=iterate(tm_read_step,4097,0,p) in
  n==-5000 ? 6 : n==-5001 ? (mode<=2 ? 3 : 5) : n>=0 ? 8 :
  mode<=2 ? tm_run_analyze(p,-n-1,mode) : tm_run_data(p,-n-1,mode);
