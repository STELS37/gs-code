import "tools/gs-lsp/lsp_utf16_snapshot.gs"

// Native fixture replay for exact UTF8 byte/UTF16 position and inverse mapping.
// TSV: id, raw lowercase hex (or @EMPTY@), packed map or INVALID.
// Input file <=131072 bytes, each source <=4096 bytes; exact count pinned.

/// Read an exact bounded fixture stream, without truncating on short read.
effect(read,mmap) fn lug_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos :
  pos>=131073 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=131073-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) :
  n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Advance toward a delimiter within a bounded fixture field.
fn lug_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Find a field boundary or return its exclusive end.
fn lug_find(b:int,lo:int,hi:int,d:int)->int =
  lo<0 || lo>hi ? hi : iterate(lug_find_step,hi-lo,lo,b,hi,d);
/// Decode one canonical lowercase hexadecimal digit.
fn lug_nibble(x:int)->int = x>=48 && x<=57 ? x-48 : x>=97 && x<=102 ? x-87 : -1;
/// Decode one exact source byte, rejecting an invalid hex pair.
fn lug_decode_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 :
  let a=lug_nibble(buf_byte(b,i*2)&255),z=lug_nibble(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded source hex or the explicit empty sentinel.
fn lug_decode(b:int,lo:int,hi:int,out:int)->int =
  hi-lo==7 && buf_byte(b,lo)==64 && buf_byte(b,lo+1)==69 &&
  buf_byte(b,lo+2)==77 && buf_byte(b,lo+3)==80 && buf_byte(b,lo+4)==84 &&
  buf_byte(b,lo+5)==89 && buf_byte(b,lo+6)==64 ? 0 :
  hi<lo || hi-lo>8192 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(lug_decode_step,n,1,b+lo,out)==1 ? n : -1;
/// Decode one nonnegative bounded decimal character for a packed coordinate.
fn lug_decimal_step(v:int,i:int,b:int)->int =
  v<0 ? -2 : let c=buf_byte(b,i)&255 in c<48 || c>57 || v>1000000000 ? -2 : v*10+c-48;
/// Parse a packed coordinate or the explicit invalid-boundary value -1.
fn lug_value(b:int,lo:int,hi:int)->int =
  hi-lo==2 && buf_byte(b,lo)==45 && buf_byte(b,lo+1)==49 ? -1 :
  hi<=lo || hi-lo>10 ? -2 : iterate(lug_decimal_step,hi-lo,0,b+lo);
/// Verify a single fixture map entry, inverse and any UTF16 surrogate gap.
fn lug_expect_step(ok:int,i:int,m:int,n:int,b:int,hi:int,s:int)->int =
  ok==0 ? 0 :
  let p=buf_u64(s,0),prev=buf_u64(s,8),end=lug_find(b,p,hi,44) in
  p>hi || end<=p ? 0 :
  let v=lug_value(b,p,end) in
  v< -1 || lsm_at(m,n,i)!=v ? 0 :
  v>=0 && lsm_offset(m,n,v/131072,v%131072)!=i ? 0 :
  v>=0 && prev>=0 && prev/131072==v/131072 && v-prev==2 &&
      lsm_offset(m,n,v/131072,v%131072-1)!=-1 ? 0 :
  let a=buf_set_u64(s,0,end+1)+buf_set_u64(s,8,v>=0 ? v : prev) in 1+(a&0);
/// Ensure a rejected source publishes no valid coordinate from its prefix.
fn lug_invalid_step(ok:int,i:int,m:int,n:int)->int =
  ok!=0 && lsm_at(m,n,i)==-1 ? 1 : 0;
/// Recognize an explicit malformed-UTF8 witness, not an arbitrary parse error.
fn lug_invalid_word(b:int,lo:int,hi:int)->int =
  hi-lo==7 && buf_byte(b,lo)==73 && buf_byte(b,lo+1)==78 && buf_byte(b,lo+2)==86 &&
  buf_byte(b,lo+3)==65 && buf_byte(b,lo+4)==76 && buf_byte(b,lo+5)==73 && buf_byte(b,lo+6)==68 ? 1 : 0;
/// Replay one exact three-column fixture; return 1 valid, 2 malformed, 0 failure.
effect(mmap) fn lug_row(mem:int,b:int,lo:int,hi:int)->int =
  let a=lug_find(b,lo,hi,9),z=lug_find(b,a+1,hi,9) in
  a>=hi || z>=hi || lug_find(b,z+1,hi,9)!=hi ? 0 :
  let src=mem,map=mem+8192,sc=mem+540672,s=mem+544768 in
  let n=lug_decode(b,a+1,z,src) in n<0 ? 0 :
  let ok=lsm_build(map,src,n,sc) in
  lug_invalid_word(b,z+1,hi)!=0 ?
    (ok==0 && iterate(lug_invalid_step,n+1,1,map,n)==1 && lsm_offset(map,n,0,0)==-1 ? 2 : 0) :
  ok!=1 ? 0 :
  let w=buf_set_u64(s,0,z+1)+buf_set_u64(s,8,-1) in
  let check=iterate(lug_expect_step,n+1,1+(w&0),map,n,b,hi,s) in
  check==1 && buf_u64(s,0)==hi+1 && lsm_at(map,n,-1)==-1 &&
    lsm_at(map,n,n+1)==-1 && lsm_offset(map,n,-1,0)==-1 ? 1 : 0;
/// Replay all bounded rows and accumulate independent valid/malformed counts.
effect(mmap) fn lug_rows_step(pos:int,i:int,b:int,n:int,mem:int)->int =
  let s=mem+544768 in
  pos>=n || buf_u64(s,40)!=0 ? pos :
  let hi=lug_find(b,pos,n,10) in
  hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let ok=lug_row(mem,b,pos,hi) in
  let a=buf_set_u64(s,16,buf_u64(s,16)+(ok==1 ? 1 : 0))+
    buf_set_u64(s,24,buf_u64(s,24)+(ok==2 ? 1 : 0))+
    buf_set_u64(s,40,ok==0 ? 1 : 0) in hi+1+(a&0);
/// Fill the maximum-length ASCII witness without external source mutation.
fn lug_fill_step(acc:int,i:int,b:int)->int = acc+(buf_set_byte(b,i,120)&0);
/// Verify the inclusive 65536-byte bound and strict inverse endpoint.
effect(mmap) fn lug_bounds()->int =
  let b=sys_mmap_rw(65537),m=sys_mmap_rw(524296),s=sys_mmap_rw(4096) in
  b<=0 || m<=0 || s<=0 ? 0 :
  let z=iterate(lug_fill_step,65536,0,b) in
  let ok=lsm_build(m,b,65536+(z&0),s) in
  ok==1 && lsm_at(m,65536,65536)==65536 && lsm_offset(m,65536,0,65536)==65536 &&
    lsm_offset(m,65536,0,65537)==-1 && lsm_at(m,65537,0)==-1 && lsm_build(m,b,65537,s)==0 ? 1 : 0;
/// Run native exact map corpus and capacity witnesses with no source writes.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let b=sys_mmap_rw(131073),mem=sys_mmap_rw(548864),rs=sys_mmap_rw(4096) in
  b<=0 || mem<=0 || rs<=0 ? sys_exit(201) :
  let fd=sys_openat(0-100,cli_argv_ptr(1),655360,0) in fd<0 ? sys_exit(201) :
  let z=buf_set_u64(rs,0,fd)+buf_set_u64(rs,8,b)+buf_set_u64(rs,16,0) in
  let n=iterate(lug_read_step,512,0+(z&0),rs) in let closed=sys_close(fd) in
  n>131072 || buf_u64(rs,16)!=1 || closed!=0 ? sys_exit(201) :
  let p=iterate(lug_rows_step,128,0,b,n,mem) in
  p<n || buf_u64(mem+544768,40)!=0 || buf_u64(mem+544768,16)!=32 ||
    buf_u64(mem+544768,24)!=13 || lug_bounds()!=1 ? sys_exit(1) :
  let w=sys_write(1,"GS_LSP_UTF16_MAP=PASS_VALID32_INVALID13_BOUNDS\n",47) in sys_exit(w==47 ? 0 : 201);
