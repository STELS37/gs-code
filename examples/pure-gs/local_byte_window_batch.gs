// Standalone ordered byte-window selection; bounded stdin/stdout only, no filename arguments.
import "examples/pure-gs/local_byte_window_batch_core.gs"

/// Validate each canonical decimal argv value before allocation or reading.
effect(mmap) fn bwb_arg_step(ok:int,i:int)->int =
  ok==1 && bw_arg(cli_argv_ptr(i+1))>=0 ? 1 : 0;

/// Materialize one previously validated offset/length pair in caller-owned scratch.
effect(mmap) fn bwb_argv_pair(p:int,i:int)->int =
  p<=0 ? p :
  let off=bw_arg(cli_argv_ptr(2*i+1)) in let len=bw_arg(cli_argv_ptr(2*i+2)) in
  off<0 || len<0 ? -1 :
  let row=p+4160+i*16 in let a=buf_set_u64(row,0,off) in let b=buf_set_u64(row,8,len) in
  p+((a+b)&0);

/// Read one bounded raw chunk; negative -n-1 means actual EOF after exactly n bytes.
effect(read) fn bwb_read_step(n:int,i:int,p:int)->int =
  n<0 ? n :
  let remain=4096-n in let want=remain>=64 ? 64 : remain+1 in
  let got=sys_read(0,p+n,want) in
  got<0 ? -5000 : got==0 ? 0-n-1 : got>remain ? -5001 : n+got;

/// Publish one validated window directly from the raw input, as the original app does.
/// For a larger plan, validate and prepare its complete disjoint output before publishing.
effect(mmap,write) fn bwb_publish(p:int,n:int,count:int)->int =
  count==1 ?
    let off=buf_u64(p+4160,0) in let want=buf_u64(p+4160,8) in
    let len=bw_range(n,off,want) in len<0 ? 0-len :
    sys_write(1,p+off,len)==len ? 0 : 7 :
  let len=bwb_prepare(p,n,count) in len<0 ? 0-len :
  sys_write(1,p+8192,len)==len ? 0 : 7;

/// Validate the complete plan, capture the complete bounded raw input, then publish once.
effect(mmap,read,write) fn bwb_run()->int =
  let count=bwb_pair_count(cli_argc()) in
  count<0 || iterate(bwb_arg_step,2*count,1)!=1 ? 9 :
  let p=sys_mmap_rw(12288) in p<=0 ? 8 :
  let ready=iterate(bwb_argv_pair,count,p) in ready!=p ? 8 :
  let n=iterate(bwb_read_step,4097,0,ready) in
  n==-5000 ? 6 : n==-5001 ? 3 : n>=0 ? 8 :
  bwb_publish(ready,0-n-1,count);

/// Return canonical stderr file descriptor (2) for diagnostic writes.
fn bwb_stderr_fd()->int = 2;

/// Preserve the single-window normal diagnostics; add one precise bounded-output rejection.
effect(write) fn bwb_report(rc:int)->int =
  rc==0 ? 0 :
  let w=rc==3 ? sys_write(bwb_stderr_fd(),"input limit\n",12) :
    rc==4 ? sys_write(bwb_stderr_fd(),"window outside input\n",21) :
    rc==5 ? sys_write(bwb_stderr_fd(),"output limit\n",13) :
    rc==6 ? sys_write(bwb_stderr_fd(),"read error\n",11) :
    rc==7 ? sys_write(bwb_stderr_fd(),"write error\n",12) :
    rc==9 ? sys_write(bwb_stderr_fd(),"invalid window arguments\n",25) :
    sys_write(bwb_stderr_fd(),"internal error\n",15) in rc+(w&0);

/// Dispatch the exact bounded ordered selection with explicit process exit.
effect(mmap,read,write,exit) fn main()->int = sys_exit(bwb_report(bwb_run()));
