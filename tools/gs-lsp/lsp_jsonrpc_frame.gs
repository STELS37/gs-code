// Exact local LSP Content-Length framing; no sockets, live editor or filesystem access.
// Caller-owned 128-byte frame context. Status 0 success; 31 malformed header,
// 32 incomplete header/body; 33 capacity or invalid args. Header<=1024;
// body 1..1048576; caller stream<=4194304. Next offset is exact, no truncation.

/// Read frame context slot.
fn lrf_get(c:int,i:int)->int = buf_u64(c,i*8);
/// Store frame context slot and sequence caller-owned state.
fn lrf_put(c:int,i:int,v:int)->int = c+(buf_set_u64(c,i*8,v)&0);
/// Preserve first framing failure.
fn lrf_fail(c:int,e:int)->int = 0+(lrf_put(c,3,lrf_get(c,3)==0 ? e : lrf_get(c,3))&0);
/// Lowercase ASCII header bytes only; JSON body bytes are untouched.
fn lrf_lower(x:int)->int = x>=65 && x<=90 ? x+32 : x;
/// Return ASCII optional header whitespace predicate.
fn lrf_ows(x:int)->int = x==32 || x==9 ? 1 : 0;
/// Locate first exact CRLF within bounded header bytes.
fn lrf_crlf_step(p:int,i:int,b:int,hi:int)->int =
  p+1<hi && !(buf_byte(b,p)==13 && buf_byte(b,p+1)==10) ? p+1 : p;
/// Find one delimiter within a complete header line.
fn lrf_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && buf_byte(b,p)!=d ? p+1 : p;
/// Skip leading optional horizontal header whitespace.
fn lrf_left_step(p:int,i:int,b:int,hi:int)->int =
  p<hi && lrf_ows(buf_byte(b,p))!=0 ? p+1 : p;
/// Trim trailing optional horizontal header whitespace.
fn lrf_right_step(p:int,i:int,b:int,lo:int)->int =
  p>lo && lrf_ows(buf_byte(b,p-1))!=0 ? p-1 : p;
/// Match one exact case-insensitive ASCII header name.
fn lrf_name(b:int,lo:int,n:int)->int =
  n==14 && lrf_lower(buf_byte(b,lo))==99 && lrf_lower(buf_byte(b,lo+1))==111 &&
  lrf_lower(buf_byte(b,lo+2))==110 && lrf_lower(buf_byte(b,lo+3))==116 &&
  lrf_lower(buf_byte(b,lo+4))==101 && lrf_lower(buf_byte(b,lo+5))==110 && lrf_lower(buf_byte(b,lo+6))==116 &&
  buf_byte(b,lo+7)==45 && lrf_lower(buf_byte(b,lo+8))==108 && lrf_lower(buf_byte(b,lo+9))==101 &&
  lrf_lower(buf_byte(b,lo+10))==110 && lrf_lower(buf_byte(b,lo+11))==103 &&
  lrf_lower(buf_byte(b,lo+12))==116 && lrf_lower(buf_byte(b,lo+13))==104 ? 1 :
  n==12 && lrf_lower(buf_byte(b,lo))==99 && lrf_lower(buf_byte(b,lo+1))==111 &&
  lrf_lower(buf_byte(b,lo+2))==110 && lrf_lower(buf_byte(b,lo+3))==116 &&
  lrf_lower(buf_byte(b,lo+4))==101 && lrf_lower(buf_byte(b,lo+5))==110 && lrf_lower(buf_byte(b,lo+6))==116 &&
  buf_byte(b,lo+7)==45 && lrf_lower(buf_byte(b,lo+8))==116 && lrf_lower(buf_byte(b,lo+9))==121 &&
  lrf_lower(buf_byte(b,lo+10))==112 && lrf_lower(buf_byte(b,lo+11))==101 ? 2 : 0;
/// Decode one bounded Content-Length digit without coercion.
fn lrf_length_step(v:int,i:int,b:int)->int =
  v<0 ? -1 : let x=buf_byte(b,i)&255 in x<48 || x>57 ? -1 : v*10+x-48;
/// Require exact positive decimal Content-Length within 1MiB.
fn lrf_length(b:int,lo:int,hi:int)->int =
  hi<=lo || hi-lo>7 ? -1 : iterate(lrf_length_step,hi-lo,0,b+lo);
/// Accept only the two documented UTF8 Content-Type spellings.
fn lrf_type(b:int,n:int)->int =
 (n==41 && lrf_lower(buf_byte(b,0)&255)==97 && lrf_lower(buf_byte(b,1)&255)==112 && lrf_lower(buf_byte(b,2)&255)==112 && lrf_lower(buf_byte(b,3)&255)==108 && lrf_lower(buf_byte(b,4)&255)==105 && lrf_lower(buf_byte(b,5)&255)==99 && lrf_lower(buf_byte(b,6)&255)==97 && lrf_lower(buf_byte(b,7)&255)==116 && lrf_lower(buf_byte(b,8)&255)==105 && lrf_lower(buf_byte(b,9)&255)==111 && lrf_lower(buf_byte(b,10)&255)==110 && lrf_lower(buf_byte(b,11)&255)==47 && lrf_lower(buf_byte(b,12)&255)==118 && lrf_lower(buf_byte(b,13)&255)==115 && lrf_lower(buf_byte(b,14)&255)==99 && lrf_lower(buf_byte(b,15)&255)==111 && lrf_lower(buf_byte(b,16)&255)==100 && lrf_lower(buf_byte(b,17)&255)==101 && lrf_lower(buf_byte(b,18)&255)==45 && lrf_lower(buf_byte(b,19)&255)==106 && lrf_lower(buf_byte(b,20)&255)==115 && lrf_lower(buf_byte(b,21)&255)==111 && lrf_lower(buf_byte(b,22)&255)==110 && lrf_lower(buf_byte(b,23)&255)==114 && lrf_lower(buf_byte(b,24)&255)==112 && lrf_lower(buf_byte(b,25)&255)==99 && lrf_lower(buf_byte(b,26)&255)==59 && lrf_lower(buf_byte(b,27)&255)==32 && lrf_lower(buf_byte(b,28)&255)==99 && lrf_lower(buf_byte(b,29)&255)==104 && lrf_lower(buf_byte(b,30)&255)==97 && lrf_lower(buf_byte(b,31)&255)==114 && lrf_lower(buf_byte(b,32)&255)==115 && lrf_lower(buf_byte(b,33)&255)==101 && lrf_lower(buf_byte(b,34)&255)==116 && lrf_lower(buf_byte(b,35)&255)==61 && lrf_lower(buf_byte(b,36)&255)==117 && lrf_lower(buf_byte(b,37)&255)==116 && lrf_lower(buf_byte(b,38)&255)==102 && lrf_lower(buf_byte(b,39)&255)==45 && lrf_lower(buf_byte(b,40)&255)==56) ||
 (n==40 && lrf_lower(buf_byte(b,0)&255)==97 && lrf_lower(buf_byte(b,1)&255)==112 && lrf_lower(buf_byte(b,2)&255)==112 && lrf_lower(buf_byte(b,3)&255)==108 && lrf_lower(buf_byte(b,4)&255)==105 && lrf_lower(buf_byte(b,5)&255)==99 && lrf_lower(buf_byte(b,6)&255)==97 && lrf_lower(buf_byte(b,7)&255)==116 && lrf_lower(buf_byte(b,8)&255)==105 && lrf_lower(buf_byte(b,9)&255)==111 && lrf_lower(buf_byte(b,10)&255)==110 && lrf_lower(buf_byte(b,11)&255)==47 && lrf_lower(buf_byte(b,12)&255)==118 && lrf_lower(buf_byte(b,13)&255)==115 && lrf_lower(buf_byte(b,14)&255)==99 && lrf_lower(buf_byte(b,15)&255)==111 && lrf_lower(buf_byte(b,16)&255)==100 && lrf_lower(buf_byte(b,17)&255)==101 && lrf_lower(buf_byte(b,18)&255)==45 && lrf_lower(buf_byte(b,19)&255)==106 && lrf_lower(buf_byte(b,20)&255)==115 && lrf_lower(buf_byte(b,21)&255)==111 && lrf_lower(buf_byte(b,22)&255)==110 && lrf_lower(buf_byte(b,23)&255)==114 && lrf_lower(buf_byte(b,24)&255)==112 && lrf_lower(buf_byte(b,25)&255)==99 && lrf_lower(buf_byte(b,26)&255)==59 && lrf_lower(buf_byte(b,27)&255)==32 && lrf_lower(buf_byte(b,28)&255)==99 && lrf_lower(buf_byte(b,29)&255)==104 && lrf_lower(buf_byte(b,30)&255)==97 && lrf_lower(buf_byte(b,31)&255)==114 && lrf_lower(buf_byte(b,32)&255)==115 && lrf_lower(buf_byte(b,33)&255)==101 && lrf_lower(buf_byte(b,34)&255)==116 && lrf_lower(buf_byte(b,35)&255)==61 && lrf_lower(buf_byte(b,36)&255)==117 && lrf_lower(buf_byte(b,37)&255)==116 && lrf_lower(buf_byte(b,38)&255)==102 && lrf_lower(buf_byte(b,39)&255)==56) ? 1 : 0;
/// Parse one complete recognized header line and reject duplicate fields.
fn lrf_header(c:int,b:int,lo:int,hi:int)->int =
  let colon=iterate(lrf_find_step,hi-lo,lo,b,hi,58) in
  colon>=hi ? lrf_fail(c,31) :
  let name=lrf_name(b,lo,colon-lo) in
  let a=iterate(lrf_left_step,hi-colon-1,colon+1,b,hi) in
  let z=iterate(lrf_right_step,hi-a,hi,b,a) in
  name==1 ?
    (lrf_get(c,6)>=0 ? lrf_fail(c,31) :
     let n=lrf_length(b,a,z) in n<=0 ? lrf_fail(c,31) : n>1048576 ? lrf_fail(c,33) : 1+(lrf_put(c,6,n)&0)) :
  name==2 ?
    (lrf_get(c,7)!=0 || lrf_type(b+a,z-a)!=1 ? lrf_fail(c,31) : 1+(lrf_put(c,7,1)&0)) :
    lrf_fail(c,31);
/// Process one bounded header line; blank CRLF terminates the header.
fn lrf_header_step(state:int,i:int,c:int,b:int,n:int)->int =
  lrf_get(c,3)!=0 || lrf_get(c,8)!=0 ? state :
  let pos=lrf_get(c,4),start=lrf_get(c,5),limit=n<start+1024 ? n : start+1024 in
  pos+1>=limit ? state+(lrf_fail(c,n>=start+1024 ? 33 : 32)&0) :
  let end=iterate(lrf_crlf_step,limit-pos,pos,b,limit) in
  end+1>=limit ? state+(lrf_fail(c,n>=start+1024 ? 33 : 32)&0) :
  let step=lrf_put(c,4,end+2) in
  end==pos ? state+(lrf_put(step,8,1)&0) :
  state+(lrf_header(step,b,pos,end)&0);
/// Clear only frame descriptor metadata before examining a new buffer.
fn lrf_reset_step(acc:int,i:int,c:int)->int = acc+(lrf_put(c,i,0)&0);
/// Parse next exact frame at a caller-supplied stream offset.
fn lrf_next(c:int,b:int,n:int,off:int)->int =
  c<=0 ? 33 :
  let z=iterate(lrf_reset_step,16,0,c) in
  b<=0 || n<=0 || n>4194304 || off<0 || off>=n ? 33+(lrf_fail(c+(z&0),33)&0) :
  let q=lrf_put(lrf_put(lrf_put(c+(z&0),4,off),5,off),6,-1) in
  let a=iterate(lrf_header_step,4,0,q,b,n) in
  let err=lrf_get(q+(a&0),3),pos=lrf_get(q,4),len=lrf_get(q,6) in
  err!=0 ? err : lrf_get(q,8)!=1 || len<=0 ? 31+(lrf_fail(q,31)&0) :
  len>n-pos ? 32+(lrf_fail(q,32)&0) :
  0+(lrf_put(lrf_put(lrf_put(q,0,b+pos),1,len),2,pos+len)&0);
/// Require exactly one complete frame, never silently ignore trailing bytes.
fn lrf_single(c:int,b:int,n:int)->int =
  let rc=lrf_next(c,b,n,0) in rc!=0 ? rc :
  lrf_get(c,2)!=n ? 31+(lrf_fail(c,31)&0) : 0;
