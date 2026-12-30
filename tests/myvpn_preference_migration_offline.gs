// Synthetic offline preference proof, no device or network effects.
/// Read up to one byte beyond the largest exact schema.
effect(read) fn pref_read(n:int,i:int,p:int)->int =
  n<0 ? n : let got=sys_read(0,p+n,11-n) in
  got<0 ? -20 : got==0 ? -n-1 : n+got>10 ? -21 : n+got;

/// Accept only explicit language, theme and zoom values.
effect(mmap) fn pref_valid(p:int,n:int)->bool =
  let v=buf_byte(p,4)&255 in let lang=buf_byte(p,5)&255 in
  let theme=buf_byte(p,6)&255 in let zoom=buf_byte(p,7)&255 in
  buf_byte(p,0)==80 && buf_byte(p,1)==82 && buf_byte(p,2)==69 && buf_byte(p,3)==70 &&
  ((v==1 && n==8) || (v==2 && n==10 && buf_byte(p,8)==7 && buf_byte(p,9)==0)) &&
  (lang==1 || lang==2) && theme<=2 &&
  (zoom==100 || zoom==125 || zoom==150 || zoom==200);

/// Canonical v2 preserves every explicitly present preference.
effect(mmap,write) fn pref_migrate(p:int,n:int)->int =
  pref_valid(p,n)==false ? 5 :
  let a=buf_set_byte(p,4,2) in let b=buf_set_byte(p,8,7) in
  let c=buf_set_byte(p,9,0) in
  sys_write(1,p+((a+b+c)&0),10)==10 ? 0 : 7;

/// Input and output use caller-owned streams, never filesystem paths.
effect(mmap,read,write) fn pref_run()->int =
  cli_argc()>1 ? 11 : let p=sys_mmap_rw(64) in p<=0 ? 8 :
  let n=iterate(pref_read,12,0,p) in
  n==-20 ? 6 : n==-21 ? 5 : n>=0 ? 8 : pref_migrate(p,-n-1);

/// Exit with fail-closed status.
effect(mmap,read,write,exit) fn main()->int = sys_exit(pref_run());
