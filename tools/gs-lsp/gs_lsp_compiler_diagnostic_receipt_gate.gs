import "tools/gs-lsp/lsp_compiler_diagnostic_receipt.gs"

// Exact compiler diagnostic receipt and UTF16 point projection conformance.
// No stdio server, editor mutation, file edit or executable action.

/// Read one bounded local fixture stream chunk.
effect(read,mmap) fn ldg_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=524289 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=524289-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Read an exact complete bounded fixture file into caller memory.
effect(openat,read,close,mmap) fn ldg_read(path:int,b:int,s:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in fd<0 ? -1 :
  let z=buf_set_u64(s,0,fd)+buf_set_u64(s,8,b)+buf_set_u64(s,16,0) in
  let n=iterate(ldg_read_step,1024,0+(z&0),s) in let closed=sys_close(fd) in
  n>524288 || buf_u64(s,16)!=1 || closed!=0 ? -1 : n;
/// Find exact fixture delimiter within one bounded field.
fn ldg_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter or exclusive end of fixture field.
fn ldg_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(ldg_find_step,hi-lo,lo,b,hi,d);
/// Record exact field spans for the declared fixture column count.
fn ldg_fields_step(pos:int,i:int,b:int,hi:int,t:int,count:int)->int =
  pos<0 ? -1 :
  let end=ldg_find(b,pos,hi,9) in
  (i<count-1 && end>=hi) || (i==count-1 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one complete local hexadecimal byte.
fn ldg_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded exact fixture hex bytes.
fn ldg_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8) in
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(ldg_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Parse exact signed decimal fixture value using overflow-proof positive magnitude.
fn ldg_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>19 ? 0-9223372036854775807 :
  let v=iterate(law_i64_step,hi-p,0,b+p) in v<0 ? 0-9223372036854775807 : neg ? 0-v : v;
/// Read one local probe context pointer.
fn ldg_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Bind an isolated local exact source snapshot and compiler input receipt.
effect(mmap) fn ldg_setup(c:int,u:int,p:int,tn:int,v:int,session:int,cid:int)->int =
  let cache=ldg_ctx(c,0),cw=ldg_ctx(c,1),bar=ldg_ctx(c,2),uri=ldg_ctx(c,8),path=ldg_ctx(c,9),token=ldg_ctx(c,10) in
  let old=buf_set_u64(bar,0,0) in let a=lsc_init(cache,session+(old&0)) in
  lsb_init(bar,cache,session+(a&0))!=0 || lsc_open(cache,uri,u,v,token,tn,cw)!=0 || lsb_mark(bar,cache,uri,u)!=1 ? 0 :
  let input=ldg_ctx(c,15),compiler=ldg_ctx(c,12),t=ldg_ctx(c,3),w=ldg_ctx(c,6) in
  let z=buf_set_u64(input,0,uri)+buf_set_u64(input,8,u)+buf_set_u64(input,16,path)+
    buf_set_u64(input,24,p)+buf_set_u64(input,32,compiler)+buf_set_u64(input,40,cid) in
  ldp_bind(bar,cache,input+(z&0),t,w)==0 ? 1 : 0;
/// Apply only inert local snapshot or receipt drift scenarios for conformance.
effect(mmap) fn ldg_scenario(c:int,s:int,u:int,tn:int,v:int,session:int,cid:int)->int =
  let cache=ldg_ctx(c,0),cw=ldg_ctx(c,1),bar=ldg_ctx(c,2),uri=ldg_ctx(c,8),token=ldg_ctx(c,10) in
  let t=ldg_ctx(c,3),r=ldg_ctx(c,4),log=ldg_ctx(c,11),compiler=ldg_ctx(c,12),input=ldg_ctx(c,15),w=ldg_ctx(c,6) in
  s==0 ? 1 :
  s==1 ? (let e=ldg_ctx(c,18) in let z=buf_set_u64(e,0,0)+buf_set_u64(e,8,token)+buf_set_u64(e,16,tn) in
    lsc_change(cache,uri,u,v+1,e,1,cw+(z&0))==0 && lsb_mark(bar,cache,uri,u)==1 ? 1 : 0) :
  s==2 ? 1+(lsb_uncertain(bar,4)&0) :
  s==3 ? (lsc_close(cache,uri,u)==0 && lsc_open(cache,uri,u,v,token,tn,cw)==0 && lsb_mark(bar,cache,uri,u)==1 ? 1 : 0) :
  s==4 ? (lsc_init(cache,session+1)==0 && lsb_init(bar,cache,session+1)==0 &&
    lsc_open(cache,uri,u,v,token,tn,cw)==0 && lsb_mark(bar,cache,uri,u)==1 ? 1 : 0) :
  s==5 ? (let slot=lsc_trusted(cache,uri,u) in slot<=0 ? 0 :
    1+(buf_set_byte(slot+2048,0,(buf_byte(slot+2048,0)&255)^1)&0)) :
  s==6 ? 1+(buf_set_u64(t,64,cid+1)&0) :
  s==7 ? 1+(buf_set_u64(r,32,ldp_get(r,4)+1)&0) :
  s==8 ? 1+(buf_set_byte(log,0,88)&0) :
  s==9 ? (let z=buf_set_u64(input,40,cid+1) in ldp_bind(bar,cache,input+(z&0),t,w)==0 ? 1 : 0) :
  s==10 ? 1+(lsb_terminal(bar,32)&0) :
  s==11 ? (lsc_close(cache,uri,u)!=0 ? 0 :
    let z=buf_set_byte(uri,u-1,88) in lsc_open(cache,uri+(z&0),u,v,token,tn,cw)==0 &&
    lsb_mark(bar,cache,uri,u)==1 ? 1 : 0) :
  s==12 ? (let z=buf_set_byte(compiler,0,(buf_byte(compiler,0)&255)^1) in
    ldp_bind(bar,cache,input+(z&0),t,w)==0 ? 1 : 0) :
  s==13 ? 1+(buf_set_byte(r+128,0,(buf_byte(r+128,0)&255)^1)&0) :
  s==14 ? 1+(buf_set_byte(t+1280,0,(buf_byte(t+1280,0)&255)^1)&0) :
  s==15 ? 1+(buf_set_byte(r+160,0,(buf_byte(r+160,0)&255)^1)&0) : 0;
/// Verify exact UTF16 point or explicit invalid range sentinels.
fn ldg_range(out:int,status:int,off:int,line:int,col:int)->int =
  ldp_get(out,1)!=status || ldp_get(out,0)!=(status==17 ? 1 : 0) ||
  ldp_get(out,2)!=off || ldp_get(out,3)!=line || ldp_get(out,4)!=col ||
  ldp_get(out,5)!=line || ldp_get(out,6)!=col ? 0 : 1;
/// Render exact local receipt JSON, verify exact-capacity and no partial publication.
effect(mmap) fn ldg_render(c:int,n:int,en:int)->int =
  let bar=ldg_ctx(c,2),cache=ldg_ctx(c,0),t=ldg_ctx(c,3),r=ldg_ctx(c,4),w=ldg_ctx(c,6) in
  let out=ldg_ctx(c,7),exp=ldg_ctx(c,13),ri=ldg_ctx(c,16),log=ldg_ctx(c,11) in
  let z=buf_set_u64(ri,0,log)+buf_set_u64(ri,8,n) in
  ldp_render(bar,cache,t,r,ri+(z&0),w,out,en)!=en || lsc_equal(out,exp,en)!=1 ? 0 :
  ldp_render(bar,cache,t,r,ri,w,out,en-1)!= -1 || law_finish(w+534000)!= -1 ? 0 :
  ldp_render(bar,cache,t,r,ri,w,out,en)==en && lsc_equal(out,exp,en)==1 ? 1 : 0;
/// Replay one exact compiler-captured or synthetic receipt fixture.
effect(mmap) fn ldg_row(c:int,b:int,lo:int,hi:int,id:int)->int =
  let tmp=ldg_ctx(c,14),uri=ldg_ctx(c,8),path=ldg_ctx(c,9),token=ldg_ctx(c,10),log=ldg_ctx(c,11),compiler=ldg_ctx(c,12),exp=ldg_ctx(c,13) in
  let end=iterate(ldg_fields_step,18,lo,b,hi,tmp,18) in
  end!=hi+1 || ldg_num(b,tmp,0)!=id ? 0 :
  let session=ldg_num(b,tmp,2),v=ldg_num(b,tmp,3),cid=ldg_num(b,tmp,4) in
  let u=ldg_field_hex(b,tmp,5,uri,1024),p=ldg_field_hex(b,tmp,6,path,1024),tn=ldg_field_hex(b,tmp,7,token,393218) in
  let ch=ldg_field_hex(b,tmp,8,compiler,32),n=ldg_field_hex(b,tmp,9,log,65536),en=ldg_field_hex(b,tmp,16,exp,262144),sh=ldg_field_hex(b,tmp,17,tmp+1024,32) in
  session<=0 || cid<=0 || u<=0 || p<=0 || tn<2 || ch!=32 || n<=0 || en<=0 || sh!=32 ||
    ldg_setup(c,u,p,tn,v,session,cid)!=1 ? 0 :
  let cache=ldg_ctx(c,0),bar=ldg_ctx(c,2),t=ldg_ctx(c,3),r=ldg_ctx(c,4),out=ldg_ctx(c,5),w=ldg_ctx(c,6) in
  lsc_equal(t+128,tmp+1024,32)!=1 || ldp_receipt(t,log,n,r,w)!=ldg_num(b,tmp,10) || ldp_get(r,0)!=1 ? 0 :
  ldg_scenario(c,ldg_num(b,tmp,11),u,tn,v,session,cid)!=1 ||
    s256f_digest_buf(cache,lsc_cache_bytes(),tmp+1056)!=0 || s256f_digest_buf(bar,4096,tmp+1088)!=0 ? 0 :
  let want=ldg_num(b,tmp,12),off=ldg_num(b,tmp,13),line=ldg_num(b,tmp,14),col=ldg_num(b,tmp,15) in
  let stale=buf_set_u64(out,0,1) in
  ldp_project(bar,cache,t,r,log,n,w,out+(stale&0))!=want || ldg_range(out,want,off,line,col)!=1 ||
    ldg_render(c,n,en)!=1 ? 0 :
  s256f_digest_buf(cache,lsc_cache_bytes(),tmp+1120)!=0 || s256f_digest_buf(bar,4096,tmp+1152)!=0 ? 0 :
  lsc_equal(tmp+1056,tmp+1120,32)==1 && lsc_equal(tmp+1088,tmp+1152,32)==1 ? 1 : 0;
/// Replay exact ordered receipt rows and refuse incomplete corpora.
effect(mmap) fn ldg_rows_step(pos:int,i:int,b:int,n:int,c:int)->int =
  let t=ldg_ctx(c,14) in pos>=n || buf_u64(t,2304)!=0 ? pos :
  let hi=ldg_find(b,pos,n,10) in hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=buf_u64(t,2296) in id>=58 ? pos+(buf_set_u64(t,2304,id+1)&0) :
  let ok=ldg_row(c,b,pos,hi,id) in
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);
/// Run exact local compiler diagnostic receipt native gate, no actual compile or editor.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let cache=sys_mmap_rw(lsc_cache_bytes()),cw=sys_mmap_rw(lsc_work_bytes()),bar=sys_mmap_rw(4096),t=sys_mmap_rw(4096),r=sys_mmap_rw(512),out=sys_mmap_rw(4096) in
  let w=sys_mmap_rw(ldp_work_bytes()),wire=sys_mmap_rw(262144),uri=sys_mmap_rw(1024),path=sys_mmap_rw(1024),token=sys_mmap_rw(393218) in
  let log=sys_mmap_rw(65536),compiler=sys_mmap_rw(32),exp=sys_mmap_rw(262144),tmp=sys_mmap_rw(4096),input=sys_mmap_rw(4096),ri=sys_mmap_rw(4096) in
  let ctx=sys_mmap_rw(4096),e=sys_mmap_rw(4096),b=sys_mmap_rw(524289),rs=sys_mmap_rw(4096) in
  cache<=0 || cw<=0 || bar<=0 || t<=0 || r<=0 || out<=0 || w<=0 || wire<=0 || uri<=0 || path<=0 || token<=0 ||
    log<=0 || compiler<=0 || exp<=0 || tmp<=0 || input<=0 || ri<=0 || ctx<=0 || e<=0 || b<=0 || rs<=0 ? sys_exit(201) :
  let z=buf_set_u64(ctx,0,cache)+buf_set_u64(ctx,8,cw)+buf_set_u64(ctx,16,bar)+buf_set_u64(ctx,24,t)+
    buf_set_u64(ctx,32,r)+buf_set_u64(ctx,40,out)+buf_set_u64(ctx,48,w)+buf_set_u64(ctx,56,wire)+
    buf_set_u64(ctx,64,uri)+buf_set_u64(ctx,72,path)+buf_set_u64(ctx,80,token)+buf_set_u64(ctx,88,log)+
    buf_set_u64(ctx,96,compiler)+buf_set_u64(ctx,104,exp)+buf_set_u64(ctx,112,tmp)+buf_set_u64(ctx,120,input)+
    buf_set_u64(ctx,128,ri)+buf_set_u64(ctx,136,ctx)+buf_set_u64(ctx,144,e) in
  let n=ldg_read(cli_argv_ptr(1),b,rs+(z&0)) in n<0 ? sys_exit(201) :
  let done=iterate(ldg_rows_step,128,0,b,n,ctx) in
  buf_u64(tmp,2304)!=0 ? sys_exit(20+buf_u64(tmp,2304)) : done<n || buf_u64(tmp,2296)!=58 ? sys_exit(11) :
  let q=sys_write(1,"GS_LSP_COMPILER_DIAGNOSTIC_RECEIPT=PASS_ROWS58_ACTUAL11_UTF16_STALE_UNKNOWN\n",76) in sys_exit(q==76 ? 0 : 201);
