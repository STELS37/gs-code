// Standalone stdin-only stable first-occurrence opaque LF-record deduplication.
import "examples/pure-gs/local_lf_record_dedup_core.gs"

/// Read one bounded raw chunk; negative -n-1 means actual EOF after n bytes.
effect(read) fn ld_read_step(n:int,i:int,p:int)->int =
  n<0 ? n :
  let remain=4096-n in let want=remain>=64 ? 64 : remain+1 in
  let got=sys_read(0,p+n,want) in
  got<0 ? -5000 : got==0 ? 0-n-1 : got>remain ? -5001 : n+got;

/// Capture raw stdin completely before the pure record transformation; publish once on success.
effect(mmap,read,write) fn ld_run()->int =
  cli_argc()>1 ? 9 :
  let p=sys_mmap_rw(12288) in p<=0 ? 8 :
  let n=iterate(ld_read_step,4097,0,p) in
  n==-5000 ? 6 : n==-5001 ? 3 : n>=0 ? 8 :
  let count=ld_prepare(p,0-n-1) in count<0 ? 0-count :
  sys_write(1,p+8192,count)==count ? 0 : 7;

/// Return canonical stderr file descriptor (2) for diagnostic writes.
fn ld_stderr_fd()->int = 2;

/// Emit one explicit normal status diagnostic when possible.
effect(write) fn ld_report(rc:int)->int =
  rc==0 ? 0 :
  let w=rc==3 ? sys_write(ld_stderr_fd(),"input limit\n",12) :
    rc==4 ? sys_write(ld_stderr_fd(),"record length limit\n",20) :
    rc==5 ? sys_write(ld_stderr_fd(),"record count limit\n",19) :
    rc==6 ? sys_write(ld_stderr_fd(),"read error\n",11) :
    rc==7 ? sys_write(ld_stderr_fd(),"write error\n",12) :
    rc==9 ? sys_write(ld_stderr_fd(),"unexpected argument; use stdin\n",31) :
    sys_write(ld_stderr_fd(),"internal error\n",15) in rc+(w&0);

/// Dispatch the local no-argument transformation, with explicit process exit.
effect(mmap,read,write,exit) fn main()->int = sys_exit(ld_report(ld_run()));
