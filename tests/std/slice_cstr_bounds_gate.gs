import "std/slice.gs"

/// Two independent bounded length expectations and symmetric C-string equality.
effect(mmap) fn ct_check(p:int,q:int,cap:int,al:int,bl:int,eq:int)->bool =
  bslice_cstr_len(p,cap)==al && bslice_cstr_len(q,cap)==bl &&
  bslice_cstr_eq(p,q,cap)==eq && bslice_cstr_eq(q,p,cap)==eq;

/// Exhaust all unsigned byte pairs at cap=1, including NUL and high bytes.
effect(mmap) fn ct_pair(ok:int,i:int,mem:int)->int =
  ok!=1 ? 0 :
  let p=mem+16 in let q=mem+48 in let a=i/256 in let b=i%256 in
  let x=buf_set_byte(p,0,a) in let y=buf_set_byte(q,0,b) in
  ct_check(p+(x&0)+(y&0),q,1,a==0 ? 0 : 1,b==0 ? 0 : 1,a==b ? 1 : 0) &&
  buf_byte(p,0)==a && buf_byte(q,0)==b ? 1 : 0;

/// Independent two-byte alphabet with NUL, nonzero low/high boundaries.
fn ct_symbol(i:int)->int = i==0 ? 0 : i==1 ? 1 : i==2 ? 127 : i==3 ? 128 : 255;
/// Return independent first NUL index in two bytes, or 2 when neither is NUL.
fn ct_len2(a:int,b:int)->int = a==0 ? 0 : b==0 ? 1 : 2;
/// Return 1 when the first bytes agree and are paired NUL, or both byte pairs agree; otherwise 0.
fn ct_eq2(a:int,b:int,c:int,d:int)->int =
  a!=c ? 0 : a==0 || b==d ? 1 : 0;

/// All 25x25 two-byte sequences at caps 0,1,2. A paired NUL ends equality.
effect(mmap) fn ct_pair2(ok:int,i:int,mem:int)->int =
  ok!=1 ? 0 :
  let p=mem+16 in let q=mem+48 in let ia=i/25 in let ib=i%25 in
  let a=ct_symbol(ia/5) in let b=ct_symbol(ia%5) in
  let c=ct_symbol(ib/5) in let d=ct_symbol(ib%5) in
  let x=buf_set_byte(p,0,a) in let y=buf_set_byte(p,1,b) in
  let z=buf_set_byte(q,0,c) in let w=buf_set_byte(q,1,d) in
  ct_check(p+(x&0)+(y&0)+(z&0)+(w&0),q,0,0,0,1) &&
  ct_check(p,q,1,a==0 ? 0 : 1,c==0 ? 0 : 1,a==c ? 1 : 0) &&
  ct_check(p,q,2,ct_len2(a,b),ct_len2(c,d),ct_eq2(a,b,c,d)) &&
  buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(q,0)==c && buf_byte(q,1)==d ? 1 : 0;

/// Nonzero deterministic bytes, including values above 127.
fn ct_value(i:int)->int = ((i*37+(i/7)*13+11)%255)+1;
/// Return a distinct nonzero byte from the deterministic dense pattern at i.
fn ct_other(i:int)->int = ct_value(i)==255 ? 1 : ct_value(i)+1;
/// Write the independent nonzero pattern byte into both valid test buffers; return p for iteration.
effect(mmap) fn ct_fill(p:int,i:int,q:int)->int =
  let x=buf_set_byte(p,i,ct_value(i)) in let y=buf_set_byte(q,i,ct_value(i)) in p+((x+y)&0);
/// Return 1 only when prior checks pass and both source bytes still match the independent pattern.
effect(mmap) fn ct_same(ok:int,i:int,p:int,q:int)->int =
  ok==1 && buf_byte(p,i)==ct_value(i) && buf_byte(q,i)==ct_value(i) ? 1 : 0;

/// At every NUL location, mismatches after paired NUL are ignored; before or at NUL reject.
/// All 521-byte windows are valid readable ranges and input mutations are only test setup.
effect(mmap) fn ct_nul(ok:int,i:int,p:int,q:int)->int =
  ok!=1 ? 0 :
  let a=buf_set_byte(p,i,0) in let b=buf_set_byte(q,i,0) in
  let c=i<520 ? buf_set_byte(q,i+1,ct_other(i+1)) : 0 in
  let both=ct_check(p+(a&0)+(b&0)+(c&0),q,521,i,i,1) in
  let d=i>0 ? buf_set_byte(q,i-1,ct_other(i-1)) : 0 in
  let before=i==0 || ct_check(p+(d&0),q,521,i,i,0) in
  let e=i>0 ? buf_set_byte(q,i-1,ct_value(i-1)) : 0 in
  let f=buf_set_byte(q,i,ct_value(i)) in
  let at=ct_check(p+(e&0)+(f&0),q,521,i,521,0) in
  let good=both && before && at && buf_byte(p,i)==0 && buf_byte(q,i)==ct_value(i) &&
    (i==520 || buf_byte(q,i+1)==ct_other(i+1)) in
  let g=buf_set_byte(p,i,ct_value(i)) in
  let h=i<520 ? buf_set_byte(q,i+1,ct_value(i+1)) : 0 in
  good ? 1+((g+h)&0) : 0;

/// No terminator at any tested capacity; prefix equality at cap does not imply NUL termination.
/// A mismatch exactly past the cap is ignored; extending cap by one detects it.
effect(mmap) fn ct_cap(ok:int,n:int,p:int,q:int)->int =
  ok!=1 ? 0 :
  let equal=ct_check(p,q,n,n,n,1) in
  n==521 ? (equal ? 1 : 0) :
  let x=buf_set_byte(q,n,ct_other(n)) in
  let excluded=ct_check(p+(x&0),q,n,n,n,1) in
  let included=ct_check(p,q,n+1,n+1,n+1,0) in
  let y=buf_set_byte(q,n,ct_value(n)) in
  equal && excluded && included ? 1+(y&0) : 0;

/// A finite bounded C-string oracle (not arbitrary-pointer or unbounded C-string semantics).
effect(mmap,exit) fn main()->int =
  let mem=sys_mmap_rw(8192) in mem<=0 ? sys_exit(9) :
  let a=buf_set_u64(mem+8,0,111111) in let b=buf_set_u64(mem+18,0,222222) in
  let c=buf_set_u64(mem+40,0,333333) in let d=buf_set_u64(mem+50,0,444444) in
  iterate(ct_pair,65536,1,mem+(a&0)+(b&0)+(c&0)+(d&0))!=1 ||
    iterate(ct_pair2,625,1,mem)!=1 ||
    buf_u64(mem+8,0)!=111111 || buf_u64(mem+18,0)!=222222 ||
    buf_u64(mem+40,0)!=333333 || buf_u64(mem+50,0)!=444444 ? sys_exit(1) :
  let p=mem+515 in let q=mem+2053 in
  let e=buf_set_u64(p-8,0,1234567) in let f=buf_set_u64(p,521,7654321) in
  let g=buf_set_u64(q-8,0,2345678) in let h=buf_set_u64(q,521,8765432) in
  let z=iterate(ct_fill,521,p+(e&0)+(f&0)+(g&0)+(h&0),q) in
  iterate(ct_nul,521,1,z,q)!=1 ? sys_exit(2) :
  iterate(ct_cap,522,1,p,q)!=1 ? sys_exit(3) :
  ct_check(p,q,-1,0,0,1)==false ||
    ct_check(p,q,-9223372036854775807-1,0,0,1)==false ? sys_exit(4) :
  iterate(ct_same,521,1,p,q)!=1 ||
    buf_u64(p-8,0)!=1234567 || buf_u64(p,521)!=7654321 ||
    buf_u64(q-8,0)!=2345678 || buf_u64(q,521)!=8765432 ? sys_exit(5) : sys_exit(0);
