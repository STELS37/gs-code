import "tools/gs-lsp/lsp_utf16_snapshot.gs"

// Strict complete JSON string-token transport to raw UTF8 bytes.
// Caller provides distinct dst (cap<=65536) and 256-byte scratch.
// Return decoded length, -2 malformed, -3 capacity, -4 invalid argument.
// The output buffer is staging only until a nonnegative return is observed.

/// Store a decoder state slot and return the state pointer.
fn ldt_put(s:int,slot:int,v:int)->int = s+(buf_set_u64(s,slot*8,v)&0);
/// Decode a hexadecimal JSON escape digit (both ASCII cases).
fn ldt_hex(x:int)->int = x>=48 && x<=57 ? x-48 : x>=65 && x<=70 ? x-55 : x>=97 && x<=102 ? x-87 : -1;
/// Accumulate exactly four escape digits without accepting invalid characters.
fn ldt_hex_step(v:int,i:int,b:int)->int =
  v<0 ? -1 : let n=ldt_hex(buf_byte(b,i)&255) in n<0 ? -1 : v*16+n;
/// Decode one complete UTF16 code unit from a bounded JSON token.
fn ldt_hex4(src:int,pos:int,hi:int)->int =
  pos<0 || pos+4>hi ? -1 : iterate(ldt_hex_step,4,0,src+pos);
/// Append one staging byte with exact capacity accounting.
fn ldt_byte(s:int,dst:int,cap:int,v:int,next:int)->int =
  let n=buf_u64(s,8) in n>=cap ? ldt_put(s,2,-3) :
  let w=buf_set_byte(dst,n,v) in ldt_put(ldt_put(s+(w&0),0,next),1,n+1);
/// Emit one canonical UTF8 byte of a validated Unicode scalar.
fn ldt_scalar_step(acc:int,i:int,dst:int,cp:int)->int =
  acc+(buf_set_byte(dst,i,std_utf8_scalar_byte(cp,i))&0);
/// Append one Unicode scalar using the canonical scalar encoder.
fn ldt_scalar(s:int,dst:int,cap:int,cp:int,next:int)->int =
  let n=buf_u64(s,8),width=std_utf8_scalar_len(cp) in
  width<=0 ? ldt_put(s,2,-2) : width>cap-n ? ldt_put(s,2,-3) :
  let w=iterate(ldt_scalar_step,width,0,dst+n,cp) in ldt_put(ldt_put(s+(w&0),0,next),1,n+width);
/// Decode escaped UTF16 units, including an adjacent required surrogate pair.
fn ldt_unicode(s:int,src:int,hi:int,dst:int,cap:int,p:int)->int =
  let a=ldt_hex4(src,p+2,hi) in
  a<0 || (a>=56320 && a<=57343) ? ldt_put(s,2,-2) :
  a<55296 || a>56319 ? ldt_scalar(s,dst,cap,a,p+6) :
  p+12>hi || buf_byte(src,p+6)!=92 || buf_byte(src,p+7)!=117 ? ldt_put(s,2,-2) :
  let b=ldt_hex4(src,p+8,hi) in b<56320 || b>57343 ? ldt_put(s,2,-2) :
  ldt_scalar(s,dst,cap,65536+(a-55296)*1024+b-56320,p+12);
/// Decode one JSON escape; reject unknown escapes and incomplete strings.
fn ldt_escape(s:int,src:int,hi:int,dst:int,cap:int,p:int)->int =
  p+1>=hi ? ldt_put(s,2,-2) :
  let q=buf_byte(src,p+1)&255 in
  q==117 ? ldt_unicode(s,src,hi,dst,cap,p) :
  let v=q==34 || q==47 || q==92 ? q : q==98 ? 8 : q==102 ? 12 : q==110 ? 10 : q==114 ? 13 : q==116 ? 9 : -1 in
  v<0 ? ldt_put(s,2,-2) : ldt_byte(s,dst,cap,v,p+2);
/// Decode the next raw or escaped content byte within the complete token.
fn ldt_step(s:int,i:int,src:int,hi:int,dst:int,cap:int)->int =
  buf_u64(s,16)!=0 ? s :
  let p=buf_u64(s,0) in p>=hi ? s :
  let v=buf_byte(src,p)&255 in
  v==34 || v<32 ? ldt_put(s,2,-2) :
  v==92 ? ldt_escape(s,src,hi,dst,cap,p) : ldt_byte(s,dst,cap,v,p+1);
/// Decode one complete JSON string token without any silent truncation.
effect(mmap) fn ldt_decode(dst:int,cap:int,src:int,n:int,s:int)->int =
  dst<=0 || src<=0 || s<=0 || cap<0 || cap>65536 || n<2 || n>393218 ? -4 :
  buf_byte(src,0)!=34 || buf_byte(src,n-1)!=34 ? -2 :
  let z=ldt_put(ldt_put(ldt_put(s,0,1),1,0),2,0) in
  let q=iterate(ldt_step,n-2,z,src,n-1,dst,cap) in
  let err=buf_u64(q,16),written=buf_u64(q,8) in
  err!=0 ? err : buf_u64(q,0)!=n-1 ? -2 :
  lsm_validate_utf8(dst,written,s+64)!=1 ? -2 : written;
