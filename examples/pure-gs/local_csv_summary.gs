// Offline x86-64 native CLI: stdin -> validated CSV stream summary -> stdout.
import "examples/pure-gs/local_csv_summary_core.gs"

/// Read one bounded chunk. Status 0=continue, 1=ready, 2..8=error.
effect(read,mmap) fn csv_summary_read_step(status:int,i:int,p:int)->int =
  status!=0 ? status :
  let total=buf_u64(p+1664,32) in
  let remain=4096-total in
  let want=remain>=64 ? 64 : remain+1 in
  let n=sys_read(0,p,want) in
  n<0 ? 6 : n==0 ? csv_summary_finish(p) :
  n>remain ? 3 : n>want ? 8 : csv_summary_feed(p,n);

/// Store a fixed ASCII label fragment (up to eight little-endian bytes).
/// Stores eight bytes in the reserved output area; the next fragment overwrites padding.
effect(mmap) fn csv_summary_text(out:int,off:int,txt:int,n:int)->int =
  let a=buf_set_u64(out,off,txt) in off+n+(a&0);

/// Append a nonnegative decimal integer <=9999 without leading zeros.
effect(mmap) fn csv_summary_decimal(out:int,off:int,n:int)->int =
  let a=n>=1000 ? buf_set_byte(out,off,48+n/1000) : 0 in
  let p1=off+(n>=1000 ? 1 : 0)+(a&0) in
  let b=n>=100 ? buf_set_byte(out,p1,48+(n/100)%10) : 0 in
  let p2=p1+(n>=100 ? 1 : 0)+(b&0) in
  let c=n>=10 ? buf_set_byte(out,p2,48+(n/10)%10) : 0 in
  let p3=p2+(n>=10 ? 1 : 0)+(c&0) in
  let d=buf_set_byte(out,p3,48+n%10) in p3+1+(d&0);

/// Render one exact summary line only after the whole bounded input validates.
effect(mmap,write) fn csv_summary_output(p:int)->int =
  let s=p+1664 in let out=p+1728 in
  let rows=buf_u64(s,0) in let fields=buf_u64(s,8) in
  let widest=buf_u64(s,16) in let n=buf_u64(s,32) in
  (rows<0 || rows>4096 || fields<0 || fields>4097 ||
   widest<0 || widest>9 || n<0 || n>4096) ? 8 :
  // ASCII labels below: rows=, fields=, max_columns=, bytes=.
  let a=csv_summary_text(out,0,263930212210,5) in
  let b=csv_summary_decimal(out,a,rows) in
  let c=csv_summary_text(out,b,4427993275355981344,8) in
  let d=csv_summary_decimal(out,c,fields) in
  let e1=csv_summary_text(out,d,7813573140203793696,8) in
  let e=csv_summary_text(out,e1,263929621877,5) in
  let f=csv_summary_decimal(out,e,widest) in
  let g=csv_summary_text(out,f,17296853162353184,7) in
  let h=csv_summary_decimal(out,g,n) in
  let w=buf_set_byte(out,h,10) in
  sys_write(1,out+(w&0),h+1)==h+1 ? 0 : 7;

/// Report a nonzero result to stderr; exit status remains authoritative.
effect(write) fn csv_summary_report(status:int)->int =
  status==0 ? 0 :
  let w=status==2 ? sys_write(2,"invalid CSV\n",12) :
    status==3 ? sys_write(2,"input limit\n",12) :
    status==4 ? sys_write(2,"record limit\n",13) :
    status==5 ? sys_write(2,"column limit\n",13) :
    status==6 ? sys_write(2,"read error\n",11) :
    status==7 ? sys_write(2,"write error\n",12) :
    status==9 ? sys_write(2,"unexpected argument; use stdin\n",31) :
    sys_write(2,"internal error\n",15) in status+(w&0);

/// Execute the stdin-only bounded pipeline; reject any extra argument before reading or publishing.
effect(mmap,read,write,exit) fn main()->int =
  cli_argc()>1 ? sys_exit(csv_summary_report(9)) :
  let p=sys_mmap_rw(4096) in
  sys_exit(csv_summary_report(p<=0 ? 8 :
    let a=csv_summary_start(p) in
    let r=iterate(csv_summary_read_step,4097,a,p) in
    r==1 ? csv_summary_output(p) : r==0 ? 8 : r));
