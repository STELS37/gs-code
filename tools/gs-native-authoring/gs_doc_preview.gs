import "tools/gs-native-authoring/authoring_doc_contract.gs"
import "std/sha256_fast_stream.gs"

// Read-only machine projection of the shared authoring policy.
// Input <=65536 bytes; <=64 edits and <=16384 replacement bytes; no disk writes.
// A successful preview is not a compiler proof. Apply only to the exact SHA-256
// snapshot, then compile and independently verify the candidate.

/// Read one bounded chunk and distinguish complete EOF from truncation/error.
effect(read,mmap) fn ap_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos :
  pos>=65537 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=65537-pos in
  let want=rem<4096 ? rem : 4096 in
  let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) :
  n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;

/// Write one reverse decimal digit into scratch, with count packed in the low byte.
effect(mmap) fn ap_num_rev(s:int,i:int,b:int)->int =
  let v=s/256,n=s%256 in
  v==0 && n>0 ? s :
  let w=buf_set_byte(b,n,48+v%10) in
  (v/10)*256+n+1+(w&0);
/// Reverse a bounded decimal scratch field into ascending byte order.
effect(mmap) fn ap_num_fwd(acc:int,i:int,s:int)->int =
  let b=buf_u64(s,0),n=buf_u64(s,8) in
  acc+(buf_set_byte(b,32+i,buf_byte(b,n-1-i))&0);
/// Emit a nonnegative bounded decimal metadata value.
effect(write,mmap) fn ap_num(sc:int,v:int)->int =
  let r=iterate(ap_num_rev,16,v*256,sc) in let n=r%256 in
  let u=buf_set_u64(sc+128,0,sc)+buf_set_u64(sc+128,8,n) in
  let z=iterate(ap_num_fwd,n,0,sc+128+(u&0)) in
  let w=sys_write(1,sc+32,n+(z&0)) in w==n ? 0 : 1;

/// Convert a nibble to lowercase hex ASCII.
fn ap_hex_nib(n:int)->int = n<10 ? 48+n : 87+n;
/// Encode each raw source/replacement byte to two exact hexadecimal characters.
effect(mmap) fn ap_hex_step(acc:int,i:int,s:int)->int =
  let src=buf_u64(s,0),dst=buf_u64(s,8),x=buf_byte(src,i)&255 in
  let a=buf_set_byte(dst,i*2,ap_hex_nib(x/16)) in
  let b=buf_set_byte(dst,i*2+1,ap_hex_nib(x%16)) in acc+((a+b)&0);
/// Emit raw bytes as bounded ASCII hex; no JSON string escaping ambiguity.
effect(write,mmap) fn ap_hex(sc:int,src:int,n:int)->int =
  n<0 || n>16384 ? 1 :
  let u=buf_set_u64(sc+256,0,src)+buf_set_u64(sc+256,8,sc+512) in
  let z=iterate(ap_hex_step,n,0,sc+256+(u&0)) in
  let w=sys_write(1,sc+512,n*2+(z&0)) in w==n*2 ? 0 : 1;

/// Emit a canonical static phrase from the shared diagnostic contract.
effect(write,mmap) fn ap_phrase(sc:int,reason:int,field:int)->int =
  let n=ac_doc_diag_phrase(reason,field,sc) in
  let w=sys_write(1,sc,n) in n>0 && w==n ? 0 : 1;

/// Emit one diagnostic with precise raw-byte span and versioned machine identity.
effect(write,mmap) fn ap_diag(sc:int,reason:int,line:int,lo:int,hi:int)->int =
  let a=(sys_write(1,"{\"code\":\"",9)==9 ? 0 : 1) in let x=ap_phrase(sc,reason,0) in
  let b=(sys_write(1,"\",\"id\":",7)==7 ? 0 : 1) in let y=ap_num(sc,ac_doc_diag_id(reason)) in
  let c=(sys_write(1,",\"severity\":",12)==12 ? 0 : 1) in let sev=ap_num(sc,ac_doc_diag_severity(reason)) in
  let d=(sys_write(1,",\"line\":",8)==8 ? 0 : 1) in let ln=ap_num(sc,line) in
  let e=(sys_write(1,",\"start_byte\":",14)==14 ? 0 : 1) in let st=ap_num(sc,lo) in
  let f=(sys_write(1,",\"end_byte\":",12)==12 ? 0 : 1) in let en=ap_num(sc,hi) in
  let g=(sys_write(1,",\"what\":\"",9)==9 ? 0 : 1) in let what=ap_phrase(sc,reason,1) in
  let h=(sys_write(1,"\",\"why\":\"",9)==9 ? 0 : 1) in let why=ap_phrase(sc,reason,2) in
  let j=(sys_write(1,"\",\"fix\":\"",9)==9 ? 0 : 1) in let fix=ap_phrase(sc,reason,3) in
  let k=(sys_write(1,"\"}",2)==2 ? 0 : 1) in (a+b+c+d+e+f+g+h+j+k)+x+y+sev+ln+st+en+what+why+fix;

/// Emit one repair warning using the recorded exact source range.
effect(write,mmap) fn ap_diag_step(err:int,i:int,c:int,sc:int)->int =
  let r=c+512+i*48 in
  let sep=i>0 ? (sys_write(1,",",1)==1 ? 0 : 1) : 0 in
  err+ap_diag(sc,0,buf_u64(r,32),buf_u64(r,0),buf_u64(r,8))+sep;

/// Emit one disjoint edit anchored to the original source byte coordinates.
effect(write,mmap) fn ap_edit_step(err:int,i:int,c:int,sc:int)->int =
  let r=c+512+i*48 in
  let sep=i>0 ? (sys_write(1,",",1)==1 ? 0 : 1) : 0 in
  let a=(sys_write(1,"{\"start_byte\":",14)==14 ? 0 : 1) in let x=ap_num(sc,buf_u64(r,0)) in
  let b=(sys_write(1,",\"end_byte\":",12)==12 ? 0 : 1) in let y=ap_num(sc,buf_u64(r,8)) in
  let d=(sys_write(1,",\"replacement_hex\":\"",20)==20 ? 0 : 1) in
  let z=ap_hex(sc,df_get(c,1)+buf_u64(r,16),buf_u64(r,24)) in
  let e=(sys_write(1,"\"}",2)==2 ? 0 : 1) in err+x+y+z+sep+a+b+d+e;

/// Emit a deterministic report bound to complete source SHA-256.
effect(write,mmap) fn ap_report(c:int,src:int,n:int,sc:int)->int =
  let error=df_get(c,15),count=error==0 ? df_get(c,13) : 0 in
  let rc=error!=0 ? ac_doc_diag_exit(error) : count>0 ? 17 : 0 in
  let digest=sc+49152 in let hash=s256f_digest_buf(src,n,digest) in
  let a=(sys_write(1,"{\"schema\":1,\"source\":\"gs-authoring\",\"kind\":\"doc-effect\",\"status\":\"",66)==66 ? 0 : 1) in
  let b=rc==0 ? (sys_write(1,"ok",2)==2 ? 0 : 1) :
        rc==17 ? (sys_write(1,"repairable",10)==10 ? 0 : 1) :
        rc==18 ? (sys_write(1,"invalid",7)==7 ? 0 : 1) : (sys_write(1,"error",5)==5 ? 0 : 1) in
  let d=(sys_write(1,"\",\"exit_code\":",14)==14 ? 0 : 1) in let x=ap_num(sc,rc) in
  let e=(sys_write(1,",\"source_bytes\":",16)==16 ? 0 : 1) in let y=ap_num(sc,n) in
  let f=(sys_write(1,",\"source_sha256\":\"",18)==18 ? 0 : 1) in let hx=ap_hex(sc,digest,32) in
  let g=(sys_write(1,"\",\"range_units\":\"utf8_bytes\",\"semantic_validation\":\"not_run\",\"requires_recompile\":true,\"diagnostics\":[",102)==102 ? 0 : 1) in
  let dx=error!=0 ? ap_diag(sc,error,df_get(c,16),df_get(c,20),df_get(c,21)) :
           iterate(ap_diag_step,count,0,c,sc) in
  let h=(sys_write(1,"],\"edits\":[",11)==11 ? 0 : 1) in
  let ex=error==0 ? iterate(ap_edit_step,count,0,c,sc) : 0 in
  let j=(sys_write(1,"]}\n",3)==3 ? 0 : 1) in
  hash!=0 || x+y+hx+dx+ex+a+b+d+e+f+g+h+j!=0 ? 201 : rc;

/// Fail closed when the source was not read completely; never claim a source digest.
effect(write,mmap) fn ap_input_error(sc:int)->int =
  let a=(sys_write(1,"{\"schema\":1,\"source\":\"gs-authoring\",\"kind\":\"doc-effect\",\"status\":\"error\",\"exit_code\":201,\"source_bytes\":null,\"source_sha256\":null,\"range_units\":\"utf8_bytes\",\"semantic_validation\":\"not_run\",\"requires_recompile\":true,\"diagnostics\":[",230)==230 ? 0 : 1) in
  let b=ap_diag(sc,7,0,0,0) in let d=(sys_write(1,"],\"edits\":[]}\n",14)==14 ? 0 : 1) in 201+((a+b+d)&0);

/// Emit one stable canonical catalog item from the same source contract.
effect(write,mmap) fn ap_catalog_step(err:int,i:int,sc:int)->int =
  let sep=i>0 ? (sys_write(1,",",1)==1 ? 0 : 1) : 0 in err+ap_diag(sc,i,0,0,0)+sep;
/// Emit the machine-readable authoring diagnostic catalog for spec/LSP adapters.
effect(write,mmap) fn ap_catalog(sc:int)->int =
  let a=(sys_write(1,"{\"schema\":1,\"source\":\"gs-authoring\",\"kind\":\"doc-effect\",\"diagnostic_catalog\":[",78)==78 ? 0 : 1) in
  let x=iterate(ap_catalog_step,10,0,sc) in let b=(sys_write(1,"]}\n",3)==3 ? 0 : 1) in x+a+b!=0 ? 201 : 0;

/// Recognize exact bounded CLI modes; no mutation mode exists.
fn ap_mode(p:int)->int =
  buf_u64(p,0)==0 ? 0 :
  buf_byte(p,0)==112 && buf_byte(p,1)==114 && buf_byte(p,2)==101 &&
  buf_byte(p,3)==118 && buf_byte(p,4)==105 && buf_byte(p,5)==101 && buf_byte(p,6)==119 &&
  buf_byte(p,7)==0 ? 1 :
  buf_byte(p,0)==99 && buf_byte(p,1)==97 && buf_byte(p,2)==116 &&
  buf_byte(p,3)==97 && buf_byte(p,4)==108 && buf_byte(p,5)==111 && buf_byte(p,6)==103 &&
  buf_byte(p,7)==0 ? 2 : 0;

/// Read-only authoring preview CLI with explicit input/output bounds.
effect(openat,read,close,write,mmap,exit_group) fn main()->int =
  let argc=cli_argc() in let mode=argc>=2 ? ap_mode(cli_argv_ptr(1)) : 0 in
  let sc=sys_mmap_rw(65536) in
  sc<=0 ? sys_exit(201) :
  mode==2 && argc==2 ? sys_exit(ap_catalog(sc)) :
  mode!=1 || argc!=3 ? sys_exit(ap_input_error(sc)) :
  let src=sys_mmap_rw(65537),out=sys_mmap_rw(65536),c=sys_mmap_rw(8192),rs=sys_mmap_rw(4096) in
  src<=0 || out<=0 || c<=0 || rs<=0 ? sys_exit(ap_input_error(sc)) :
  let path=cli_argv_ptr(2) in let stdin=buf_byte(path,0)==45 && buf_byte(path,1)==0 in
  let fd=stdin ? 0 : sys_openat(0-100,path,655360,0) in
  fd<0 ? sys_exit(ap_input_error(sc)) :
  let u=buf_set_u64(rs,0,fd)+buf_set_u64(rs,8,src)+buf_set_u64(rs,16,0) in
  let n=iterate(ap_read_step,256,0+(u&0),rs) in
  let closed=stdin ? 0 : sys_close(fd) in
  n>65536 || buf_u64(rs,16)!=1 || closed!=0 ? sys_exit(ap_input_error(sc)) :
  let q=ac_doc_scan(c,src,n,out,1) in sys_exit(ap_report(q,src,n,sc));
