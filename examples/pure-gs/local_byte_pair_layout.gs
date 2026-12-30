// Standalone native equal-half/alternating-byte layout transformation, stdin/stdout only.
import "examples/pure-gs/local_byte_pair_layout_core.gs"

/// Read one bounded raw chunk; negative -n-1 means actual EOF after exactly n bytes.
effect(read) fn bl_read_step(n:int,i:int,p:int)->int =
  n<0 ? n :
  let remain=4096-n in let want=remain>=64 ? 64 : remain+1 in
  let got=sys_read(0,p+n,want) in
  got<0 ? -5000 : got==0 ? 0-n-1 : got>remain ? -5001 : n+got;

/// Validate the sole mode argument before allocation or reading; then capture all bounded stdin.
/// Publish the complete prepared byte layout with one exact success write.
effect(mmap,read,write) fn bl_run()->int =
  cli_argc()!=2 ? 9 :
  let mode=bl_arg(cli_argv_ptr(1)) in mode==0 ? 9 :
  let p=sys_mmap_rw(12288) in p<=0 ? 8 :
  let n=iterate(bl_read_step,4097,0,p) in
  n==-5000 ? 6 : n==-5001 ? 3 : n>=0 ? 8 :
  let len=bl_prepare(p,0-n-1,mode) in len<0 ? 0-len :
  sys_write(1,p+8192,len)==len ? 0 : 7;

/// Return the stderr file descriptor (2) for structured failure diagnostics.
effect(pure) fn bl_stderr_fd()->int = 2;

/// Emit one precise normal error diagnostic if possible, preserving the process status.
effect(write) fn bl_report(rc:int)->int =
  rc==0 ? 0 :
  let w=rc==3 ? sys_write(bl_stderr_fd(),"input limit\n",12) :
    rc==4 ? sys_write(bl_stderr_fd(),"odd byte count\n",15) :
    rc==6 ? sys_write(bl_stderr_fd(),"read error\n",11) :
    rc==7 ? sys_write(bl_stderr_fd(),"write error\n",12) :
    rc==9 ? sys_write(bl_stderr_fd(),"invalid layout argument\n",24) :
    sys_write(bl_stderr_fd(),"internal error\n",15) in rc+(w&0);

/// Dispatch the exact chosen bounded byte permutation, with explicit process exit.
effect(mmap,read,write,exit) fn main()->int = sys_exit(bl_report(bl_run()));
