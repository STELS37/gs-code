// Standalone native OFFSET LENGTH byte extractor, bounded opaque stdin only.
import "examples/pure-gs/local_byte_window_core.gs"

/// Read one bounded raw chunk; negative -n-1 means actual EOF after exactly n bytes.
effect(read) fn bw_read_step(n:int,i:int,p:int)->int =
  n<0 ? n :
  let remain=4096-n in let want=remain>=64 ? 64 : remain+1 in
  let got=sys_read(0,p+n,want) in
  got<0 ? -5000 : got==0 ? 0-n-1 : got>remain ? -5001 : n+got;

/// Require exactly two valid bounded numeric arguments before allocation or reading.
/// After complete raw input and exact range validation, perform a sole output write.
effect(mmap,read,write) fn bw_run()->int =
  cli_argc()!=3 ? 9 :
  let off=bw_arg(cli_argv_ptr(1)) in let count=bw_arg(cli_argv_ptr(2)) in
  off<0 || count<0 ? 9 :
  let p=sys_mmap_rw(8192) in p<=0 ? 8 :
  let n=iterate(bw_read_step,4097,0,p) in
  n==-5000 ? 6 : n==-5001 ? 3 : n>=0 ? 8 :
  let len=bw_range(0-n-1,off,count) in len<0 ? 0-len :
  sys_write(1,p+off,len)==len ? 0 : 7;

/// Return the stderr file descriptor (2) for structured failure diagnostics.
effect(pure) fn bw_stderr_fd()->int = 2;

/// Emit one precise normal error diagnostic if possible, preserving the process status.
effect(write) fn bw_report(rc:int)->int =
  rc==0 ? 0 :
  let w=rc==3 ? sys_write(bw_stderr_fd(),"input limit\n",12) :
    rc==4 ? sys_write(bw_stderr_fd(),"window outside input\n",21) :
    rc==6 ? sys_write(bw_stderr_fd(),"read error\n",11) :
    rc==7 ? sys_write(bw_stderr_fd(),"write error\n",12) :
    rc==9 ? sys_write(bw_stderr_fd(),"invalid window arguments\n",25) :
    sys_write(bw_stderr_fd(),"internal error\n",15) in rc+(w&0);

/// Extract an explicitly bounded byte interval from stdin; no argument ever selects a file.
effect(mmap,read,write,exit) fn main()->int = sys_exit(bw_report(bw_run()));
