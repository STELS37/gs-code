// Fixture-local GSLP envelope v1/v2. Exact little-endian bytes, never host casts.
import "examples/pure-gs/local_app_gslp_envelope.gs"

/// Read one exact unsigned 32-bit little-endian word from a validated region.
effect(mmap) fn tm_u32(p:int,o:int)->int =
  las_gslp_u32(p,o);

/// Store precisely four little-endian bytes.
effect(mmap) fn tm_put32(p:int,o:int,v:int)->int =
  las_gslp_put32(p,o,v);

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

/// Copy validated byte, scalar, token, and line counts into summary state.
effect(mmap) fn tm_load_base(s:int,bytes:int,scalars:int,tokens:int,lines:int)->int =
  let a=buf_set_u64(s,0,bytes) in let b=buf_set_u64(s,8,scalars) in
  let c=buf_set_u64(s,16,tokens) in let d=buf_set_u64(s,24,lines) in
  (a+b+c+d)&0;

/// Copy validated separators, widest, version, and flags into summary state.
effect(mmap) fn tm_load_meta(s:int,version:int,flags:int,separators:int,widest:int)->int =
  let e=buf_set_u64(s,32,separators) in let f=buf_set_u64(s,40,widest) in
  let g=buf_set_u64(s,72,version) in let h=buf_set_u64(s,80,flags) in
  (e+f+g+h)&0;

/// Validate an exact supplied envelope; max_version=1 for legacy inspector.
effect(mmap) fn tm_parse_data(p:int,n:int,max_version:int)->int =
  let status=las_gslp_header_status(p,n,1,max_version) in status!=0 ? status :
  let v=buf_byte(p,5)&255 in
  let flags=(buf_byte(p,6)&255)+((buf_byte(p,7)&255)<<8) in
  let bytes=las_gslp_u32(p,8) in let scalars=las_gslp_u32(p,12) in
  let tokens=las_gslp_u32(p,16) in let lines=las_gslp_u32(p,20) in
  tm_base_ok(bytes,scalars,tokens,lines)==false ? 5 :
  let separators=v==2 ? las_gslp_u32(p,24) : 0 in let widest=v==2 ? las_gslp_u32(p,28) : 0 in
  las_gslp_presence_ok(flags,separators,widest)==false ? 5 :
  (flags==3 && tm_extra_ok(scalars,tokens,separators,widest)==false) ? 5 :
  (tm_load_base(p+5760,bytes,scalars,tokens,lines)+tm_load_meta(p+5760,v,flags,separators,widest))&0;

/// Encode the selected schema; flags0 stores zero placeholders for UNKNOWN.
effect(mmap) fn tm_encode(p:int,version:int,flags:int)->int =
  let s=p+5760 in let out=p+5888 in
  let header=las_gslp_write_header(out,1,version,flags) in
  let j=las_gslp_put32(out,8,buf_u64(s,0)) in let k=las_gslp_put32(out,12,buf_u64(s,8)) in
  let l=las_gslp_put32(out,16,buf_u64(s,16)) in let m=las_gslp_put32(out,20,buf_u64(s,24)) in
  let q=version==2 ? las_gslp_put32(out,24,flags==3 ? buf_u64(s,32) : 0) : 0 in
  let r=version==2 ? las_gslp_put32(out,28,flags==3 ? buf_u64(s,40) : 0) : 0 in
  (version==1 ? 24 : 32)+((header+j+k+l+m+q+r)&0);
