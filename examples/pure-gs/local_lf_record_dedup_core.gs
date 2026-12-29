// Standalone bounded local opaque LF-record reduction; no Unicode or text-normalization claim.
// Input [0,4097), descriptor table [4160,5184), counters [5184,5216), output [8192,12288).
// Caller owns all scratch storage and only publishes a nonnegative returned output length.

/// Clear the logical record count, retained descriptor count, output bytes and current input start.
effect(mmap) fn ld_init(p:int)->int =
  let s=p+5184 in
  let a=buf_set_u64(s,0,0) in let b=buf_set_u64(s,8,0) in
  let c=buf_set_u64(s,16,0) in let d=buf_set_u64(s,24,0) in
  (a+b+c+d)&0;

/// Observe one opaque byte pair without reading outside the supplied equal-length records.
effect(mmap) fn ld_eq_byte(ok:int,i:int,a:int,b:int)->int =
  ok==1 && buf_byte(a,i)==buf_byte(b,i) ? 1 : 0;

/// Locate a previous identical record among initialized retained descriptors.
/// Return first index, -1 absent, or -2 for inconsistent prior descriptor geometry.
effect(mmap) fn ld_find(found:int,i:int,p:int,start:int,len:int)->int =
  found!=-1 ? found :
  let row=p+4160+i*16 in let a=buf_u64(row,0) in let n=buf_u64(row,8) in
  a<0 || n<1 || n>256 || a>start || n>start-a ? -2 :
  n==len && iterate(ld_eq_byte,len,1,p+a,p+start)==1 ? i : -1;

/// Copy one byte from the immutable caller-provided record into the disjoint output prefix.
effect(mmap) fn ld_copy(out:int,i:int,src:int)->int =
  out+(buf_set_byte(out,i,buf_byte(src,i)&255)&0);

/// Accept one complete bounded record and append it only if its exact raw bytes are new.
effect(mmap) fn ld_record(p:int,start:int,len:int,n:int)->int =
  let s=p+5184 in let rows=buf_u64(s,0) in let kept=buf_u64(s,8) in let out=buf_u64(s,16) in
  rows<0 || rows>=64 || kept<0 || kept>rows || out<0 || out>start ||
  start<0 || start>n || len<1 || len>256 || len>n-start ? 8 :
  let found=iterate(ld_find,kept,-1,p,start,len) in found< -1 ? 8 :
  let add=found<0 ? 1 : 0 in
  let delta=add==1 ? len : 0 in
  out+delta>n || kept+add>64 ? 8 :
  let w=add==1 ?
    let row=p+4160+kept*16 in
    let a=buf_set_u64(row,0,start) in let b=buf_set_u64(row,8,len) in
    iterate(ld_copy,len,p+8192+out+((a+b)&0),p+start)&0 : 0 in
  let a=buf_set_u64(s+(w&0),0,rows+1) in let b=buf_set_u64(s,8,kept+add) in
  let c=buf_set_u64(s,16,out+delta) in let d=buf_set_u64(s,24,start+len) in
  (a+b+c+d)&0;

/// Process one original input byte, closing a record at LF or a final non-LF byte.
/// Preserve first record-count/length rejection; no trailing phantom record.
effect(mmap) fn ld_step(status:int,i:int,p:int,n:int)->int =
  status!=0 ? status :
  let s=p+5184 in let rows=buf_u64(s,0) in let start=buf_u64(s,24) in
  rows>=64 ? 5 :
  start<0 || start>i || i>=n ? 8 :
  let len=i-start+1 in len>256 ? 4 :
  buf_byte(p,i)==10 || i==n-1 ? ld_record(p,start,len,n) : 0;

/// Prepare stable first-occurrence byte records in the output region, without I/O.
/// Accept at most 4096 bytes, 64 records, and 256 bytes per record including LF if present.
/// LF is part of record identity; all other bytes are opaque. Return length or negative status.
effect(mmap) fn ld_prepare(p:int,n:int)->int =
  n<0 || n>4096 ? -8 :
  let z=ld_init(p) in let rc=iterate(ld_step,n,0,p+(z&0),n) in rc!=0 ? 0-rc :
  let s=p+5184 in let rows=buf_u64(s,0) in let kept=buf_u64(s,8) in let out=buf_u64(s,16) in
  (buf_u64(s,24)!=n || rows<0 || rows>64 || kept<0 || kept>rows ||
   out<0 || out>n || (n==0 ? rows!=0 || kept!=0 || out!=0 : rows<1 || kept<1 || out<1)) ? -8 : out;
