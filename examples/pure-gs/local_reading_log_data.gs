// Fixture-local GSLP kind2 reading summary data schema; no production storage or authenticity claim.
import "examples/pure-gs/local_reading_log_parse.gs"

/// Read four unsigned little-endian bytes from a validated fixed-size envelope.
effect(mmap) fn rl_u32(p:int,o:int)->int =
  (buf_byte(p,o)&255) | ((buf_byte(p,o+1)&255)<<8) |
  ((buf_byte(p,o+2)&255)<<16) | ((buf_byte(p,o+3)&255)<<24);

/// Write exactly four unsigned little-endian bytes.
effect(mmap) fn rl_put32(p:int,o:int,v:int)->int =
  let a=buf_set_byte(p,o,v&255) in let b=buf_set_byte(p,o+1,(v>>8)&255) in
  let c=buf_set_byte(p,o+2,(v>>16)&255) in let d=buf_set_byte(p,o+3,(v>>24)&255) in
  (a+b+c+d)&0;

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

/// Load the validated metrics and data-version/flag identity into the common state.
effect(mmap) fn rl_load(s:int,version:int,flags:int,entries:int,total:int,earliest:int,latest:int,maximum:int,distinct:int)->int =
  let a=buf_set_u64(s,0,entries) in let b=buf_set_u64(s,8,total) in
  let c=buf_set_u64(s,16,earliest) in let d=buf_set_u64(s,24,latest) in
  let e=buf_set_u64(s,32,maximum) in let f=buf_set_u64(s,40,distinct) in
  let g=buf_set_u64(s,56,version) in let h=buf_set_u64(s,64,flags) in
  (a+b+c+d+e+f+g+h)&0;

/// Reject wrong magic/kind/version, nonexact length, flags and invalid bounded metrics in that order.
effect(mmap) fn rl_parse_data(p:int,n:int,max_version:int)->int =
  n<8 ? 5 :
  (buf_byte(p,0)!=71 || buf_byte(p,1)!=83 || buf_byte(p,2)!=76 || buf_byte(p,3)!=80) ? 5 :
  buf_byte(p,4)!=2 ? 10 :
  let version=buf_byte(p,5)&255 in
  (version!=1 && version!=2) || version>max_version ? 9 :
  n!=(version==1 ? 24 : 32) ? 5 :
  let flags=(buf_byte(p,6)&255)+((buf_byte(p,7)&255)<<8) in
  (version==1 ? flags!=0 : flags!=0 && flags!=3) ? 5 :
  let entries=rl_u32(p,8) in let total=rl_u32(p,12) in
  let earliest=rl_u32(p,16) in let latest=rl_u32(p,20) in
  rl_base_ok(entries,total,earliest,latest)==false ? 5 :
  let maximum=version==2 ? rl_u32(p,24) : 0 in let distinct=version==2 ? rl_u32(p,28) : 0 in
  (flags==0 ? maximum!=0 || distinct!=0 : rl_extra_ok(entries,total,earliest,latest,maximum,distinct)==false) ? 5 :
  rl_load(p+2176,version,flags,entries,total,earliest,latest,maximum,distinct);

/// Encode selected version and canonical flags; unknown extras are zero placeholders.
effect(mmap) fn rl_encode(p:int,version:int,flags:int)->int =
  let s=p+2176 in let out=p+2880 in
  let a=buf_set_byte(out,0,71) in let b=buf_set_byte(out,1,83) in
  let c=buf_set_byte(out,2,76) in let d=buf_set_byte(out,3,80) in
  let e=buf_set_byte(out,4,2) in let f=buf_set_byte(out,5,version) in
  let g=buf_set_byte(out,6,flags) in let h=buf_set_byte(out,7,0) in
  let j=rl_put32(out,8,buf_u64(s,0)) in let k=rl_put32(out,12,buf_u64(s,8)) in
  let l=rl_put32(out,16,buf_u64(s,16)) in let m=rl_put32(out,20,buf_u64(s,24)) in
  let q=version==2 ? rl_put32(out,24,flags==3 ? buf_u64(s,32) : 0) : 0 in
  let r=version==2 ? rl_put32(out,28,flags==3 ? buf_u64(s,40) : 0) : 0 in
  (version==1 ? 24 : 32)+((a+b+c+d+e+f+g+h+j+k+l+m+q+r)&0);
