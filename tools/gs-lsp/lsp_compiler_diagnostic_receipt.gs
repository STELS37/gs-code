import "tools/gs-lsp/lsp_action_wire.gs"

// Local exact compiler diagnostic receipt projection. Current seed driver
// sm_format_loc exports 1-based LF line and raw byte column, POINT only.
// No inferred token extent or fallback URI/disk reads. 0:0, missing provenance,
// unfamiliar code/stage, stale or split-scalar coordinate have NO range.
// Ticket4096 bytes binds exact authorized URI/version/session/generation/epoch,
// raw source SHA, explicit compiler source path, compiler identity SHA and compile id.
// Receipt512 bytes binds exact ticket seal and raw stderr SHA, one GS_ERR and
// at most one exact stage tag. Caller supplies trusted local invocation log and
// identity (not an authentication token and not actual live compiler integration).
// Work600000 bytes: UTF16 map + scratch, ticket-copy and receipt staging.
// All ticket/receipt/log/input/result/work buffers are distinct caller-owned.
// Result status17 mapped point,18 unmapped,19 stale,20 invalid,
// 21 path mismatch,201 args/capacity. Range ready only status17.
// No live LSP/compile/editor writes or executable edit/command; projection only.

/// Read one fixed local diagnostic receipt metadata word.
fn ldp_get(p:int,i:int)->int = buf_u64(p,i*8);
/// Store one fixed metadata word and preserve pointer for sequencing.
fn ldp_put(p:int,i:int,v:int)->int = p+(buf_set_u64(p,i*8,v)&0);
/// Clear one fixed word in caller-owned unpublished staging.
fn ldp_zero_step(z:int,i:int,p:int)->int = z+(buf_set_u64(p,i*8,0)&0);
/// Return required caller-owned diagnostic projection scratch size.
fn ldp_work_bytes()->int = 600000;
/// Verify one nonzero compiler identity digest byte exists.
fn ldp_nonzero_step(ok:int,i:int,p:int)->int = ok!=0 || (buf_byte(p,i)&255)!=0 ? 1 : 0;
/// Require exact nonempty opaque UTF8 path/URI with no control/NUL bytes.
effect(mmap) fn ldp_text_valid(p:int,n:int,s:int)->int =
  p<=0 || n<=0 || n>1024 || iterate(lsc_uri_byte_step,n,1,p)!=1 ? 0 : lsm_validate_utf8(p,n,s);
/// Recompute complete ticket identity seal with the seal slot zeroed.
effect(mmap) fn ldp_ticket_digest(t:int,w:int,out:int)->int =
  let tmp=w+524544,copied=buf_copy(tmp,t,4096) in
  let z=iterate(ldp_zero_step,4,0,tmp+192+(copied&0)) in
  s256f_digest_buf(tmp+(z&0),4096,out)==0 ? 1 : 0;
/// Validate exact typed source and compiler receipt identity before any lookup.
effect(mmap) fn ldp_ticket_valid(t:int,w:int)->int =
  t<=0 || w<=0 ? 0 :
  ldp_get(t,0)!=1 || ldp_get(t,1)<=0 || ldp_get(t,2)<=0 || ldp_get(t,3)<=0 ||
  ldp_get(t,4)<0-2147483648 || ldp_get(t,4)>2147483647 ||
  ldp_get(t,5)<0 || ldp_get(t,5)>65536 || ldp_get(t,8)<=0 ||
  iterate(ldp_nonzero_step,32,0,t+160)!=1 ? 0 :
  ldp_text_valid(t+256,ldp_get(t,6),w+524320)!=1 ||
  ldp_text_valid(t+1280,ldp_get(t,7),w+524320)!=1 ? 0 :
  ldp_ticket_digest(t,w,w+528640)!=1 || lsc_equal(t+192,w+528640,32)!=1 ? 0 : 1;
/// Check current exact authoritative source including recomputed raw bytes.
effect(mmap) fn ldp_current(bar:int,cache:int,t:int,w:int)->int =
  ldp_ticket_valid(t,w)!=1 ? 0 :
  let u=ldp_get(t,6),slot=lsb_authorized(bar,cache,t+256,u) in
  slot<=0 || lsc_get(slot,5)!=ldp_get(t,5) ||
  lsb_ticket_matches(bar,cache,t+256,u,ldp_get(t,4),ldp_get(t,3),ldp_get(t,1),ldp_get(t,2),t+128)!=1 ? 0 :
  s256f_digest_buf(slot+2048,ldp_get(t,5),w+528672)!=0 ||
  lsc_equal(t+128,w+528672,32)!=1 ? 0 : 1;
/// Capture exact caller-authorized source path and current snapshot before local compile.
/// Input slots: URI pointer/len, path pointer/len, compiler SHA pointer, compile id.
effect(mmap) fn ldp_bind(bar:int,cache:int,input:int,t:int,w:int)->int =
  t<=0 || w<=0 ? 201 :
  let cleared=iterate(ldp_zero_step,512,0,t) in input<=0 ? 201+(cleared&0) :
  let uri=ldp_get(input,0),u=ldp_get(input,1),path=ldp_get(input,2),p=ldp_get(input,3),compiler=ldp_get(input,4),cid=ldp_get(input,5) in
  compiler<=0 || cid<=0 || ldp_text_valid(uri,u,w+524320)!=1 || ldp_text_valid(path,p,w+524320)!=1 ||
  iterate(ldp_nonzero_step,32,0,compiler)!=1 ? 20+(cleared&0) :
  let slot=lsb_authorized(bar,cache,uri,u) in
  slot<=0 ? 19+(cleared&0) :
  let n=lsc_get(slot,5) in n<0 || n>65536 ? 20 :
  s256f_digest_buf(slot+2048,n,w+528672)!=0 || lsc_equal(slot+64,w+528672,32)!=1 ? 19 :
  let z=buf_set_u64(t,0,1)+buf_set_u64(t,8,lsb_get(bar,0))+buf_set_u64(t,16,lsb_get(bar,1))+
    buf_set_u64(t,24,lsc_get(slot,4))+buf_set_u64(t,32,lsc_get(slot,2))+buf_set_u64(t,40,n)+
    buf_set_u64(t,48,u)+buf_set_u64(t,56,p)+buf_set_u64(t,64,cid)+
    buf_copy(t+128,slot+64,32)+buf_copy(t+160,compiler,32)+buf_copy(t+256,uri,u)+buf_copy(t+1280,path,p) in
  ldp_ticket_digest(t+(z&0),w,w+528640)!=1 ? 201+(buf_set_u64(t,0,0)&0) :
  let done=buf_copy(t+192,w+528640,32) in ldp_current(bar,cache,t+(done&0),w)==1 ? 0 : 19+(buf_set_u64(t,0,0)&0);
/// Scan bounded raw bytes until an exact delimiter.
fn ldp_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter position or exclusive end.
fn ldp_find(b:int,lo:int,hi:int,d:int)->int =
  lo<0 || lo>hi ? hi : iterate(ldp_find_step,hi-lo,lo,b,hi,d);
/// Parse one canonical nonnegative decimal mapping-coordinate digit.
fn ldp_decimal_step(v:int,i:int,b:int)->int =
  let x=buf_byte(b,i)&255 in v<0 || x<48 || x>57 ? -1 : v*10+x-48;
/// Decode exact emitted source-map line or column, never clamp or coerce.
fn ldp_decimal(b:int,lo:int,hi:int,cap:int)->int =
  hi<=lo || hi-lo>8 || (hi-lo>1 && buf_byte(b,lo)==48) ? -1 :
  let v=iterate(ldp_decimal_step,hi-lo,0,b+lo) in v<0 || v>cap ? -1 : v;
/// Validate a bounded compiler diagnostic code byte.
fn ldp_code_step(ok:int,i:int,b:int)->int =
  let x=buf_byte(b,i)&255 in ok!=0 && ((x>=65 && x<=90) || (x>=48 && x<=57) || x==95) ? 1 : 0;
/// Recognize only code kinds with actual mapped seed source diagnostics.
fn ldp_code_kind(b:int,n:int)->int =
  n==18 && (buf_byte(b,0)&255)==69 && (buf_byte(b,1)&255)==95 && (buf_byte(b,2)&255)==85 && (buf_byte(b,3)&255)==78 && (buf_byte(b,4)&255)==68 && (buf_byte(b,5)&255)==69 && (buf_byte(b,6)&255)==70 && (buf_byte(b,7)&255)==73 && (buf_byte(b,8)&255)==78 && (buf_byte(b,9)&255)==69 && (buf_byte(b,10)&255)==68 && (buf_byte(b,11)&255)==95 && (buf_byte(b,12)&255)==83 && (buf_byte(b,13)&255)==89 && (buf_byte(b,14)&255)==77 && (buf_byte(b,15)&255)==66 && (buf_byte(b,16)&255)==79 && (buf_byte(b,17)&255)==76 ? 1 :
  n==7 && (buf_byte(b,0)&255)==69 && (buf_byte(b,1)&255)==95 && (buf_byte(b,2)&255)==65 && (buf_byte(b,3)&255)==82 && (buf_byte(b,4)&255)==73 && (buf_byte(b,5)&255)==84 && (buf_byte(b,6)&255)==89 ? 2 :
  n==15 && (buf_byte(b,0)&255)==69 && (buf_byte(b,1)&255)==95 && (buf_byte(b,2)&255)==84 && (buf_byte(b,3)&255)==89 && (buf_byte(b,4)&255)==80 && (buf_byte(b,5)&255)==69 && (buf_byte(b,6)&255)==95 && (buf_byte(b,7)&255)==77 && (buf_byte(b,8)&255)==73 && (buf_byte(b,9)&255)==83 && (buf_byte(b,10)&255)==77 && (buf_byte(b,11)&255)==65 && (buf_byte(b,12)&255)==84 && (buf_byte(b,13)&255)==67 && (buf_byte(b,14)&255)==72 ? 3 :
  n==12 && (buf_byte(b,0)&255)==69 && (buf_byte(b,1)&255)==95 && (buf_byte(b,2)&255)==68 && (buf_byte(b,3)&255)==85 && (buf_byte(b,4)&255)==80 && (buf_byte(b,5)&255)==95 && (buf_byte(b,6)&255)==83 && (buf_byte(b,7)&255)==89 && (buf_byte(b,8)&255)==77 && (buf_byte(b,9)&255)==66 && (buf_byte(b,10)&255)==79 && (buf_byte(b,11)&255)==76 ? 4 :
  0;
/// Recognize structured compiler error line prefix at exact LF boundary.
fn ldp_is_error(b:int,n:int)->int = n>=7 && (buf_byte(b,0)&255)==71 && (buf_byte(b,1)&255)==83 && (buf_byte(b,2)&255)==95 && (buf_byte(b,3)&255)==69 && (buf_byte(b,4)&255)==82 && (buf_byte(b,5)&255)==82 && (buf_byte(b,6)&255)==124 ? 1 : 0;
/// Recognize only actual S1/S2 child diagnostic tag line prefixes.
fn ldp_tag_stage(b:int,n:int)->int =
  n>=11 && (buf_byte(b,0)&255)==71 && (buf_byte(b,1)&255)==83 && (buf_byte(b,2)&255)==95 && (buf_byte(b,3)&255)==83 && (buf_byte(b,4)&255)==49 && (buf_byte(b,5)&255)==95 && (buf_byte(b,6)&255)==68 && (buf_byte(b,7)&255)==73 && (buf_byte(b,8)&255)==65 && (buf_byte(b,9)&255)==71 && (buf_byte(b,10)&255)==124 ? 1 :
  n>=11 && (buf_byte(b,0)&255)==71 && (buf_byte(b,1)&255)==83 && (buf_byte(b,2)&255)==95 && (buf_byte(b,3)&255)==83 && (buf_byte(b,4)&255)==50 && (buf_byte(b,5)&255)==95 && (buf_byte(b,6)&255)==68 && (buf_byte(b,7)&255)==73 && (buf_byte(b,8)&255)==65 && (buf_byte(b,9)&255)==71 && (buf_byte(b,10)&255)==124 ? 2 : 0;
/// Validate the complete canonical bundle offset prefix.
fn ldp_tag_prefix(b:int,n:int,stage:int)->int =
  n>=35 && ((stage==1 && (buf_byte(b,0)&255)==71 && (buf_byte(b,1)&255)==83 && (buf_byte(b,2)&255)==95 && (buf_byte(b,3)&255)==83 && (buf_byte(b,4)&255)==49 && (buf_byte(b,5)&255)==95 && (buf_byte(b,6)&255)==68 && (buf_byte(b,7)&255)==73 && (buf_byte(b,8)&255)==65 && (buf_byte(b,9)&255)==71 && (buf_byte(b,10)&255)==124 && (buf_byte(b,11)&255)==98 && (buf_byte(b,12)&255)==117 && (buf_byte(b,13)&255)==110 && (buf_byte(b,14)&255)==100 && (buf_byte(b,15)&255)==108 && (buf_byte(b,16)&255)==101 && (buf_byte(b,17)&255)==95 && (buf_byte(b,18)&255)==98 && (buf_byte(b,19)&255)==121 && (buf_byte(b,20)&255)==116 && (buf_byte(b,21)&255)==101 && (buf_byte(b,22)&255)==95 && (buf_byte(b,23)&255)==104 && (buf_byte(b,24)&255)==101 && (buf_byte(b,25)&255)==120 && (buf_byte(b,26)&255)==61) ||
    (stage==2 && (buf_byte(b,0)&255)==71 && (buf_byte(b,1)&255)==83 && (buf_byte(b,2)&255)==95 && (buf_byte(b,3)&255)==83 && (buf_byte(b,4)&255)==50 && (buf_byte(b,5)&255)==95 && (buf_byte(b,6)&255)==68 && (buf_byte(b,7)&255)==73 && (buf_byte(b,8)&255)==65 && (buf_byte(b,9)&255)==71 && (buf_byte(b,10)&255)==124 && (buf_byte(b,11)&255)==98 && (buf_byte(b,12)&255)==117 && (buf_byte(b,13)&255)==110 && (buf_byte(b,14)&255)==100 && (buf_byte(b,15)&255)==108 && (buf_byte(b,16)&255)==101 && (buf_byte(b,17)&255)==95 && (buf_byte(b,18)&255)==98 && (buf_byte(b,19)&255)==121 && (buf_byte(b,20)&255)==116 && (buf_byte(b,21)&255)==101 && (buf_byte(b,22)&255)==95 && (buf_byte(b,23)&255)==104 && (buf_byte(b,24)&255)==101 && (buf_byte(b,25)&255)==120 && (buf_byte(b,26)&255)==61)) ? 1 : 0;
/// Parse one exact lowercase bundle byte hexadecimal digit.
fn ldp_hex_step(v:int,i:int,b:int)->int =
  let x=buf_byte(b,i)&255,d=x>=48 && x<=57 ? x-48 : x>=97 && x<=102 ? x-87 : -1 in
  v<0 || d<0 ? -1 : v*16+d;
/// Capture one exact child stage tag, refusing ambiguous/malformed duplicates.
fn ldp_tag(r:int,b:int,n:int,stage:int)->int =
  let q=ldp_put(r,11,ldp_get(r,11)+1) in
  ldp_get(q,11)!=1 || ldp_tag_prefix(b,n,stage)!=1 ||
  (n>35 && buf_byte(b,35)!=124) ? ldp_put(q,12,1) :
  let pos=iterate(ldp_hex_step,8,0,b+27) in
  pos<0 ? ldp_put(q,12,1) : ldp_put(ldp_put(q,2,stage),6,pos);
/// Capture exact diagnostic location from the bound path, not a guessed filename.
fn ldp_error_line(r:int,t:int,b:int,n:int)->int =
  let q=ldp_put(r,10,ldp_get(r,10)+1) in
  ldp_get(q,10)!=1 ? ldp_put(q,12,1) :
  let sep=ldp_find(b,7,n,124),cn=sep-7 in
  cn<3 || cn>64 || sep>=n || buf_byte(b,7)!=69 || buf_byte(b,8)!=95 ||
  iterate(ldp_code_step,cn,1,b+7)!=1 ? ldp_put(q,12,1) :
  let z=buf_copy(q+256,b+7,cn) in
  let a=ldp_put(ldp_put(q+(z&0),3,ldp_code_kind(b+7,cn)),9,cn) in
  let p=ldp_get(t,7),start=sep+1 in
  start+p>=n || lsc_equal(b+start,t+1280,p)!=1 || buf_byte(b,start+p)!=58 ? ldp_put(a,1,21) :
  let lo=start+p+1,mid=ldp_find(b,lo,n,58) in
  let end=ldp_find(b,mid+1,n,124) in
  mid>=n || end>=n ? ldp_put(a,12,1) :
  let line=ldp_decimal(b,lo,mid,65535),col=ldp_decimal(b,mid+1,end,16777215) in
  line<0 || col<0 || (line==0 && col!=0) || (line!=0 && col==0) ? ldp_put(a,12,1) :
  ldp_put(ldp_put(ldp_put(a,4,line),5,col),1,line==0 ? 18 : 17);
/// Scan one complete inert stderr line and exact diagnostic prefixes only.
fn ldp_log_step(pos:int,i:int,log:int,n:int,t:int,r:int)->int =
  pos>=n ? pos : let hi=ldp_find(log,pos,n,10) in
  let stage=ldp_tag_stage(log+pos,hi-pos) in
  let q=ldp_is_error(log+pos,hi-pos)==1 ? ldp_error_line(r,t,log+pos,hi-pos) :
    stage!=0 ? ldp_tag(r,log+pos,hi-pos,stage) : r in hi+1+(q&0);
/// Require actual witnessed stage/code pairs for a positive mapped point.
fn ldp_stage_matches(stage:int,code:int)->int =
  (stage==1 && (code==1 || code==2 || code==4)) || (stage==2 && code==3) ? 1 : 0;
/// Create exact typed diagnostic receipt from complete caller-owned compiler stderr.
effect(mmap) fn ldp_receipt(t:int,log:int,n:int,r:int,w:int)->int =
  r<=0 || w<=0 ? 201 :
  let clear=iterate(ldp_zero_step,64,0,r) in
  log<=0 || n<=0 || n>65536 ? 201+(clear&0) : ldp_ticket_valid(t,w)!=1 ? 20+(clear&0) :
  let pos=iterate(ldp_log_step,4096,0,log,n,t,r+(clear&0)) in
  let status=pos!=n || buf_byte(log,n-1)!=10 || ldp_get(r,10)!=1 || ldp_get(r,11)>1 || ldp_get(r,12)!=0 ? 20 :
    ldp_get(r,1)==17 && (ldp_get(r,11)!=1 || ldp_stage_matches(ldp_get(r,2),ldp_get(r,3))!=1) ? 18 : ldp_get(r,1) in
  let z=buf_set_u64(r,8,status)+buf_set_u64(r,56,n)+buf_set_u64(r,64,ldp_get(t,8))+
    buf_copy(r+128,t+192,32)+buf_copy(r+192,t+160,32) in
  s256f_digest_buf(log,n,r+160+(z&0))!=0 ? 201 :
  status+(buf_set_u64(r,0,1)&0);
/// Locate exact one-based LF source line start (compiler source-map convention).
fn ldp_line_step(found:int,i:int,src:int,s:int,target:int)->int =
  found>=0 || buf_byte(src,i)!=10 ? found :
  let line=ldp_get(s,0)+1 in let q=ldp_put(s,0,line) in line==target ? i+1+(q&0) : found+(q&0);
/// Reject raw NUL source snapshots which invalidate the current compiler source map.
fn ldp_no_nul_step(ok:int,i:int,src:int)->int = ok!=0 && buf_byte(src,i)!=0 ? 1 : 0;
/// Map compiler raw-byte POINT to an actual existing raw byte, no EOF inflation.
fn ldp_offset(src:int,n:int,line:int,col:int,s:int)->int =
  line<=0 || col<=0 || n<=0 || n>65536 || iterate(ldp_no_nul_step,n,1,src)!=1 ? -1 :
  let a=ldp_put(s,0,1) in let start=line==1 ? 0 : iterate(ldp_line_step,n,-1,src,a,line) in
  start<0 || start>=n ? -1 :
  let end=ldp_find(src,start,n,10),off=start+col-1 in off<start || off>end || off>=n ? -1 : off;
/// Mark no authoritative range; invalid coordinates are explicit negative sentinels.
fn ldp_no_range(out:int,status:int)->int =
  out<=0 ? status :
  status+(buf_set_u64(out,0,0)+buf_set_u64(out,8,status)+buf_set_u64(out,16,-1)+
    buf_set_u64(out,24,-1)+buf_set_u64(out,32,-1)+buf_set_u64(out,40,-1)+buf_set_u64(out,48,-1)&0);
/// Recompute exact typed receipt then project only current strict UTF16 point.
effect(mmap) fn ldp_project(bar:int,cache:int,t:int,r:int,log:int,n:int,w:int,out:int)->int =
  out<=0 || w<=0 ? 201 :
  let reset=ldp_no_range(out,20) in
  ldp_ticket_valid(t,w)!=1 ? 20+(reset&0) :
  ldp_current(bar,cache,t,w)!=1 ? ldp_no_range(out,19) :
  r<=0 || ldp_get(r,0)!=1 ? 20 :
  let again=w+529000,rc=ldp_receipt(t,log,n,again,w) in
  ldp_get(again,0)!=1 || lsc_equal(r,again,512)!=1 ? 20 :
  rc!=17 ? ldp_no_range(out,rc) :
  let slot=lsb_authorized(bar,cache,t+256,ldp_get(t,6)) in slot<=0 ? ldp_no_range(out,19) :
  let src=slot+2048,size=ldp_get(t,5),off=ldp_offset(src,size,ldp_get(r,4),ldp_get(r,5),w+524320) in
  off<0 || lsm_build(w,src,size,w+524304)!=1 ? 20 :
  let coord=lsm_at(w,size,off) in coord<0 ? 20 :
  ldp_current(bar,cache,t,w)!=1 ? ldp_no_range(out,19) :
  let z=buf_set_u64(out,8,17)+buf_set_u64(out,16,off)+buf_set_u64(out,24,coord/131072)+
    buf_set_u64(out,32,coord%131072)+buf_set_u64(out,40,coord/131072)+buf_set_u64(out,48,coord%131072) in
  17+(buf_set_u64(out,0,1+(z&0))&0);
/// Append fixed canonical diagnostic receipt JSON literals to shared checked writer.
fn ldp_lit(w:int,id:int)->int =
  id==1 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,8029468853725834608)+buf_set_u64(w+512,24,7162256321669592179)+buf_set_u64(w+512,32,2463880417337436517)+buf_set_u64(w+512,40,8319683848551211564)+buf_set_u64(w+512,48,7309465758967413282)+buf_set_u64(w+512,56,2479638917254226532)+buf_set_u64(w+512,64,58) in law_append(w+(z&0),w+512,65)) :
  id==2 ? (let z=buf_set_u64(w+512,0,8028074745930326572)+buf_set_u64(w+512,8,3809902) in law_append(w+(z&0),w+512,11)) :
  id==3 ? (let z=buf_set_u64(w+512,0,4189022085447885356) in law_append(w+(z&0),w+512,8)) :
  id==4 ? (let z=buf_set_u64(w+512,0,2478500838200517164)+buf_set_u64(w+512,8,58) in law_append(w+(z&0),w+512,9)) :
  id==5 ? (let z=buf_set_u64(w+512,0,2478500893716259372)+buf_set_u64(w+512,8,8390876208520395578)+buf_set_u64(w+512,16,7308895158424779298)+buf_set_u64(w+512,24,14882) in law_append(w+(z&0),w+512,26)) :
  id==6 ? (let z=buf_set_u64(w+512,0,7161130645184520748)+buf_set_u64(w+512,8,249686025588) in law_append(w+(z&0),w+512,13)) :
  id==7 ? (let z=buf_set_u64(w+512,0,4189021028713901181)+buf_set_u64(w+512,8,4189022128297484923) in law_append(w+(z&0),w+512,16)) :
  id==8 ? (let z=buf_set_u64(w+512,0,6879074098659229053)+buf_set_u64(w+512,8,63919405431138) in law_append(w+(z&0),w+512,14)) :
  id==9 ? (let z=buf_set_u64(w+512,0,8316287474279129644)+buf_set_u64(w+512,8,8029955768682704745)+buf_set_u64(w+512,16,8030800133483687529)+buf_set_u64(w+512,24,7018986872817021557)+buf_set_u64(w+512,32,249682081074) in law_append(w+(z&0),w+512,37)) :
  id==10 ? (let z=buf_set_u64(w+512,0,8029468853725831724)+buf_set_u64(w+512,8,7018986872783860851)+buf_set_u64(w+512,16,249682081074) in law_append(w+(z&0),w+512,21)) :
  id==11 ? (let z=buf_set_u64(w+512,0,7811898643973349932)+buf_set_u64(w+512,8,3833233334085841509)+buf_set_u64(w+512,16,3809846) in law_append(w+(z&0),w+512,19)) :
  id==12 ? (let z=buf_set_u64(w+512,0,7811898643973349932)+buf_set_u64(w+512,8,63919387926373) in law_append(w+(z&0),w+512,14)) :
  id==13 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,8029468853725834608)+buf_set_u64(w+512,24,7162256321669592179)+buf_set_u64(w+512,32,2463880417337436517)+buf_set_u64(w+512,40,8319683848551211564)+buf_set_u64(w+512,48,8097873926167869986)+buf_set_u64(w+512,56,7021712341974934896)+buf_set_u64(w+512,64,7815273924335593326)+buf_set_u64(w+512,72,32108) in law_append(w+(z&0),w+512,74)) :
  id==14 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,8029468853725834608)+buf_set_u64(w+512,24,7162256321669592179)+buf_set_u64(w+512,32,2463880417337436517)+buf_set_u64(w+512,40,8319683848551211564)+buf_set_u64(w+512,48,7308323448091195938)+buf_set_u64(w+512,56,7306930285237644322)+buf_set_u64(w+512,64,35303585171257890) in law_append(w+(z&0),w+512,71)) :
  id==15 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,8029468853725834608)+buf_set_u64(w+512,24,7162256321669592179)+buf_set_u64(w+512,32,2463880417337436517)+buf_set_u64(w+512,40,8319683848551211564)+buf_set_u64(w+512,48,7809653445419481634)+buf_set_u64(w+512,56,7953763908007912553)+buf_set_u64(w+512,64,7812748569863152999)+buf_set_u64(w+512,72,125) in law_append(w+(z&0),w+512,73)) :
  id==16 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,8029468853725834608)+buf_set_u64(w+512,24,7162256321669592179)+buf_set_u64(w+512,32,2463880417337436517)+buf_set_u64(w+512,40,8319683848551211564)+buf_set_u64(w+512,48,6874872793023003170)+buf_set_u64(w+512,56,7521983764435790189)+buf_set_u64(w+512,64,7306930285237644322)+buf_set_u64(w+512,72,35303585171257890) in law_append(w+(z&0),w+512,79)) :
  law_fail(w);
/// Render exact mapped POINT range and identity, never infer a token extent.
fn ldp_render_mapped(w:int,t:int,r:int,p:int)->int =
  let a=law_string(ldp_lit(w,1),t+256,ldp_get(t,6)) in
  let b=law_decimal(ldp_lit(a,2),ldp_get(t,4)) in
  let c=law_string(ldp_lit(b,3),r+256,ldp_get(r,9)) in
  let d=law_decimal(ldp_lit(c,4),ldp_get(r,2)) in
  let e=law_decimal(ldp_lit(d,5),ldp_get(p,3)) in
  let f=law_decimal(ldp_lit(e,6),ldp_get(p,4)) in
  let g=law_decimal(ldp_lit(f,7),ldp_get(p,5)) in
  let h=law_decimal(ldp_lit(g,6),ldp_get(p,6)) in
  let i=law_decimal(ldp_lit(h,8),ldp_get(p,2)) in
  let j=law_hash(ldp_lit(i,9),t+128) in
  let k=law_hash(ldp_lit(j,10),r+160) in
  let m=law_hash(ldp_lit(k,11),t+160) in
  law_byte(law_identity_number(ldp_lit(m,12),ldp_get(t,8)),125);
/// Render explicit no-location status with null range, never a fabricated 0:0.
fn ldp_render_unknown(w:int,status:int)->int =
  ldp_lit(w,status==18 ? 13 : status==19 ? 14 : status==21 ? 16 : 15);
/// Render one bounded local receipt after exact snapshot/log revalidation.
/// input slots log pointer and length; no publication on capacity/changed authority.
effect(mmap) fn ldp_render(bar:int,cache:int,t:int,r:int,input:int,w:int,out:int,cap:int)->int =
  input<=0 || w<=0 ? -1 :
  let log=ldp_get(input,0),n=ldp_get(input,1),p=w+530000,writer=w+534000 in
  let status=ldp_project(bar,cache,t,r,log,n,w,p) in
  let q=law_init(writer,out,cap) in
  let a=status==17 ? ldp_render_mapped(q,t,r,p) : ldp_render_unknown(q,status) in
  let len=law_finish(a) in len<0 ? -1 :
  status==17 && (ldp_current(bar,cache,t,w)!=1 || s256f_digest_buf(log,n,w+528704)!=0 ||
    lsc_equal(r+160,w+528704,32)!=1) ? -2+(law_fail(a)&0) : len;
