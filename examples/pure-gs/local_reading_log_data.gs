// Fixture-local GSLP kind2 reading summary data schema; no production storage or authenticity claim.
import "examples/pure-gs/local_app_gslp_envelope.gs"
import "examples/pure-gs/local_reading_log_parse.gs"

/// Read four unsigned little-endian bytes from a validated fixed-size envelope.
effect(mmap) fn rl_u32(p:int,o:int)->int =
  las_gslp_u32(p,o);

/// Write exactly four unsigned little-endian bytes.
effect(mmap) fn rl_put32(p:int,o:int,v:int)->int =
  las_gslp_put32(p,o,v);

/// Validate supported base counter/range bounds, not raw records' authenticity or full feasibility.
fn rl_base_ok(entries:int,total:int,earliest:int,latest:int)->bool =
  entries>=0 && entries<=64 && total>=0 && total<=entries*1440 &&
  (entries==0 ? total==0 && earliest==0 && latest==0 :
    rl_key_valid(earliest) && rl_key_valid(latest) && earliest<=latest);

/// Check known optional maximum and distinct-day bounds; unknown extras are handled separately.
fn rl_extra_ok(entries:int,total:int,earliest:int,latest:int,maximum:int,distinct:int)->bool =
  maximum>=0 && maximum<=1440 && maximum<=total && total<=entries*maximum &&
  (entries==0 ? distinct==0 :
    distinct>=1 && distinct<=entries && (earliest==latest ? distinct==1 : distinct>=2));

/// Load validated entry count, total, and date bounds into common state.
effect(mmap) fn rl_load_counts(s:int,entries:int,total:int,earliest:int,latest:int)->int =
  let a=buf_set_u64(s,0,entries) in let b=buf_set_u64(s,8,total) in
  let c=buf_set_u64(s,16,earliest) in let d=buf_set_u64(s,24,latest) in
  (a+b+c+d)&0;

/// Load validated maximum, distinct count, data version, and flags into common state.
effect(mmap) fn rl_load_meta(s:int,version:int,flags:int,maximum:int,distinct:int)->int =
  let e=buf_set_u64(s,32,maximum) in let f=buf_set_u64(s,40,distinct) in
  let g=buf_set_u64(s,56,version) in let h=buf_set_u64(s,64,flags) in
  (e+f+g+h)&0;

/// Reject wrong magic/kind/version, nonexact length, flags and invalid bounded metrics in that order.
effect(mmap) fn rl_parse_data(p:int,n:int,max_version:int)->int =
  let status=las_gslp_header_status(p,n,2,max_version) in status!=0 ? status :
  let version=buf_byte(p,5)&255 in
  let flags=(buf_byte(p,6)&255)+((buf_byte(p,7)&255)<<8) in
  let entries=las_gslp_u32(p,8) in let total=las_gslp_u32(p,12) in
  let earliest=las_gslp_u32(p,16) in let latest=las_gslp_u32(p,20) in
  rl_base_ok(entries,total,earliest,latest)==false ? 5 :
  let maximum=version==2 ? las_gslp_u32(p,24) : 0 in let distinct=version==2 ? las_gslp_u32(p,28) : 0 in
  las_gslp_presence_ok(flags,maximum,distinct)==false ? 5 :
  (flags==3 && rl_extra_ok(entries,total,earliest,latest,maximum,distinct)==false) ? 5 :
  (rl_load_counts(p+2176,entries,total,earliest,latest)+rl_load_meta(p+2176,version,flags,maximum,distinct))&0;

/// Encode selected version and canonical flags; unknown extras are zero placeholders.
effect(mmap) fn rl_encode(p:int,version:int,flags:int)->int =
  let s=p+2176 in let out=p+2880 in
  let header=las_gslp_write_header(out,2,version,flags) in
  let j=las_gslp_put32(out,8,buf_u64(s,0)) in let k=las_gslp_put32(out,12,buf_u64(s,8)) in
  let l=las_gslp_put32(out,16,buf_u64(s,16)) in let m=las_gslp_put32(out,20,buf_u64(s,24)) in
  let q=version==2 ? las_gslp_put32(out,24,flags==3 ? buf_u64(s,32) : 0) : 0 in
  let r=version==2 ? las_gslp_put32(out,28,flags==3 ? buf_u64(s,40) : 0) : 0 in
  (version==1 ? 24 : 32)+((header+j+k+l+m+q+r)&0);
