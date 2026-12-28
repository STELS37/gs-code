// Fixture-local GSLP envelope v1/v2. Exact little-endian bytes, never host casts.

/// Read one exact unsigned 32-bit little-endian word from a validated region.
effect(mmap) fn tm_u32(p:int,o:int)->int =
  (buf_byte(p,o)&255) | ((buf_byte(p,o+1)&255)<<8) |
  ((buf_byte(p,o+2)&255)<<16) | ((buf_byte(p,o+3)&255)<<24);

/// Store precisely four little-endian bytes.
effect(mmap) fn tm_put32(p:int,o:int,v:int)->int =
  let a=buf_set_byte(p,o,v&255) in let b=buf_set_byte(p,o+1,(v>>8)&255) in
  let c=buf_set_byte(p,o+2,(v>>16)&255) in let d=buf_set_byte(p,o+3,(v>>24)&255) in
  (a+b+c+d)&0;

/// Check necessary bounded base invariants, not complete feasibility or truth of missing raw data.
fn tm_base_ok(bytes:int,scalars:int,tokens:int,lines:int)->bool =
  bytes>=0 && bytes<=4096 && scalars>=0 && scalars<=bytes &&
  ((bytes==0 && scalars==0) || (bytes>0 && scalars>0)) &&
  tokens>=0 && tokens<=scalars && lines>=0 && lines<=scalars &&
  (scalars==0 ? lines==0 && tokens==0 : lines>=1);

/// Known v2 fields constrain separator and maximum run totals.
fn tm_extra_ok(scalars:int,tokens:int,separators:int,widest:int)->bool =
  separators>=0 && separators<=scalars && widest>=0 && widest<=scalars-separators &&
  tokens<=scalars-separators &&
  ((tokens==0 && separators==scalars && widest==0) ||
   (tokens>0 && separators<scalars && widest>=1));

/// Copy validated data metrics into the common summary state.
effect(mmap) fn tm_load_metrics(s:int,version:int,flags:int,bytes:int,scalars:int,tokens:int,lines:int,separators:int,widest:int)->int =
  let a=buf_set_u64(s,0,bytes) in let b=buf_set_u64(s,8,scalars) in
  let c=buf_set_u64(s,16,tokens) in let d=buf_set_u64(s,24,lines) in
  let e=buf_set_u64(s,32,separators) in let f=buf_set_u64(s,40,widest) in
  let g=buf_set_u64(s,72,version) in let h=buf_set_u64(s,80,flags) in
  (a+b+c+d+e+f+g+h)&0;

/// Validate an exact supplied envelope; max_version=1 for legacy inspector.
effect(mmap) fn tm_parse_data(p:int,n:int,max_version:int)->int =
  n<8 ? 5 :
  (buf_byte(p,0)!=71 || buf_byte(p,1)!=83 || buf_byte(p,2)!=76 || buf_byte(p,3)!=80) ? 5 :
  buf_byte(p,4)!=1 ? 10 :
  let v=buf_byte(p,5)&255 in
  (v!=1 && v!=2) || v>max_version ? 9 :
  n!=(v==1 ? 24 : 32) ? 5 :
  let flags=(buf_byte(p,6)&255)+((buf_byte(p,7)&255)<<8) in
  (v==1 ? flags!=0 : flags!=0 && flags!=3) ? 5 :
  let bytes=tm_u32(p,8) in let scalars=tm_u32(p,12) in
  let tokens=tm_u32(p,16) in let lines=tm_u32(p,20) in
  tm_base_ok(bytes,scalars,tokens,lines)==false ? 5 :
  let separators=v==2 ? tm_u32(p,24) : 0 in let widest=v==2 ? tm_u32(p,28) : 0 in
  (flags==0 ? separators!=0 || widest!=0 : tm_extra_ok(scalars,tokens,separators,widest)==false) ? 5 :
  tm_load_metrics(p+5760,v,flags,bytes,scalars,tokens,lines,separators,widest);

/// Encode the selected schema; flags0 stores zero placeholders for UNKNOWN.
effect(mmap) fn tm_encode(p:int,version:int,flags:int)->int =
  let s=p+5760 in let out=p+5888 in
  let a=buf_set_byte(out,0,71) in let b=buf_set_byte(out,1,83) in
  let c=buf_set_byte(out,2,76) in let d=buf_set_byte(out,3,80) in
  let e=buf_set_byte(out,4,1) in let f=buf_set_byte(out,5,version) in
  let g=buf_set_byte(out,6,flags) in let h=buf_set_byte(out,7,0) in
  let j=tm_put32(out,8,buf_u64(s,0)) in let k=tm_put32(out,12,buf_u64(s,8)) in
  let l=tm_put32(out,16,buf_u64(s,16)) in let m=tm_put32(out,20,buf_u64(s,24)) in
  let q=version==2 ? tm_put32(out,24,flags==3 ? buf_u64(s,32) : 0) : 0 in
  let r=version==2 ? tm_put32(out,28,flags==3 ? buf_u64(s,40) : 0) : 0 in
  (version==1 ? 24 : 32)+((a+b+c+d+e+f+g+h+j+k+l+m+q+r)&0);
