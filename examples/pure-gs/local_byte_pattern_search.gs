// Standalone native literal byte-pattern search: lowercase HEX argument, opaque stdin, offset lines.
import "examples/pure-gs/local_byte_pattern_search_core.gs"

/// Read one bounded raw chunk; negative -n-1 means actual EOF after exactly n bytes.
effect(read) fn ps_read_step(n:int,i:int,p:int)->int =
  n<0 ? n :
  let remain=4096-n in let want=remain>=64 ? 64 : remain+1 in
  let got=sys_read(0,p+n,want) in
  got<0 ? -5000 : got==0 ? 0-n-1 : got>remain ? -5001 : n+got;

/// Validate the sole pattern argument before allocation or reading; then capture all bounded stdin.
/// Publish the complete prepared offset display with one exact success write.
effect(mmap,read,write) fn ps_run()->int =
  cli_argc()!=2 ? 9 :
  let arg=cli_argv_ptr(1) in let width=ps_arg_width(arg) in width<0 ? 9 :
  let p=sys_mmap_rw(32768) in p<=0 ? 8 :
  let ready=ps_decode(arg,p+4160,width) in ready!=0 ? 8 :
  let n=iterate(ps_read_step,4097,0,p) in
  n==-5000 ? 6 : n==-5001 ? 3 : n>=0 ? 8 :
  let len=ps_prepare(p,0-n-1,width) in len<0 ? 0-len :
  sys_write(1,p+8192,len)==len ? 0 : 7;

/// Return the stderr file descriptor (2) for structured failure diagnostics.
effect(pure) fn ps_stderr_fd()->int = 2;

/// Emit one precise normal error diagnostic if possible, preserving the process status.
effect(write) fn ps_report(rc:int)->int =
  rc==0 ? 0 :
  let w=rc==3 ? sys_write(ps_stderr_fd(),"input limit\n",12) :
    rc==6 ? sys_write(ps_stderr_fd(),"read error\n",11) :
    rc==7 ? sys_write(ps_stderr_fd(),"write error\n",12) :
    rc==9 ? sys_write(ps_stderr_fd(),"invalid pattern argument\n",25) :
    sys_write(ps_stderr_fd(),"internal error\n",15) in rc+(w&0);

/// Find all exact overlapping opaque-byte occurrences, with explicit process exit.
effect(mmap,read,write,exit) fn main()->int = sys_exit(ps_report(ps_run()));
