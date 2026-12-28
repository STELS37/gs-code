import "tools/gs-lsp/lsp_compile_diagnostic_manifest.gs"

// Exact declared transitive compile manifest and diagnostic projection conformance.
// No stdio server, editor mutation, file edit or executable action.

/// Read one bounded local fixture stream chunk.
effect(read,mmap) fn lmg_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=524289 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=524289-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Read an exact complete bounded fixture file into caller memory.
effect(openat,read,close,mmap) fn lmg_read(path:int,b:int,s:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in fd<0 ? -1 :
  let z=buf_set_u64(s,0,fd)+buf_set_u64(s,8,b)+buf_set_u64(s,16,0) in
  let n=iterate(lmg_read_step,1024,0+(z&0),s) in let closed=sys_close(fd) in
  n>524288 || buf_u64(s,16)!=1 || closed!=0 ? -1 : n;
/// Find exact fixture delimiter within one bounded field.
fn lmg_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter or exclusive end of fixture field.
fn lmg_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lmg_find_step,hi-lo,lo,b,hi,d);
/// Record exact field spans for the declared fixture column count.
fn lmg_fields_step(pos:int,i:int,b:int,hi:int,t:int,count:int)->int =
  pos<0 ? -1 :
  let end=lmg_find(b,pos,hi,9) in
  (i<count-1 && end>=hi) || (i==count-1 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one complete local hexadecimal byte.
fn lmg_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded exact fixture hex bytes.
fn lmg_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8) in
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(lmg_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Parse exact signed decimal fixture value using overflow-proof positive magnitude.
fn lmg_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>19 ? 0-9223372036854775807 :
  let v=iterate(law_i64_step,hi-p,0,b+p) in v<0 ? 0-9223372036854775807 : neg ? 0-v : v;
/// Read one local probe context pointer.
fn lmg_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Decode one module row and open its exact local snapshot once.
effect(mmap) fn lmg_module_step(ok:int,i:int,b:int,tmp:int,c:int,scenario:int)->int =
  ok==0 ? 0 :
  let uri=lmg_ctx(c,8)+i*1024,path=lmg_ctx(c,9)+i*1024,token=lmg_ctx(c,10)+i*393224 in
  let v=lmg_num(b,tmp,11+i*4),u=lmg_field_hex(b,tmp,12+i*4,uri,1024),p=lmg_field_hex(b,tmp,13+i*4,path,1024) in
  let tn=lmg_field_hex(b,tmp,14+i*4,token,393218),edge=lmg_num(b,tmp,7+i),row=lmg_ctx(c,15)+256+i*64 in
  u<=0 || p<=0 || tn<2 ? 0 :
  let z=buf_set_u64(row,0,uri)+buf_set_u64(row,8,u)+buf_set_u64(row,16,path)+buf_set_u64(row,24,p)+
    buf_set_u64(row,32,edge)+buf_set_u64(row,40,token)+buf_set_u64(row,48,tn)+buf_set_u64(row,56,v) in
  let cache=lmg_ctx(c,0),bar=lmg_ctx(c,2),cw=lmg_ctx(c,1) in
  scenario==101 && i==1 ? 1+(z&0) :
  lsc_find(cache,uri,u)>=0 ? 1+(z&0) :
  lsc_open(cache,uri,u,v,token,tn,cw+(z&0))==0 && lsb_mark(bar,cache,uri,u)==1 ? 1 : 0;
/// Build complete caller-declared graph input and exact module snapshots.
effect(mmap) fn lmg_setup(c:int,b:int,tmp:int,session:int,cid:int,count:int,root:int,scenario:int)->int =
  let cache=lmg_ctx(c,0),bar=lmg_ctx(c,2),input=lmg_ctx(c,15),compiler=lmg_ctx(c,12) in
  let old=buf_set_u64(bar,0,0) in let q=lsc_init(cache,session+(old&0)) in
  lsb_init(bar,cache,session+(q&0))!=0 ? 0 :
  let z=buf_set_u64(input,0,count)+buf_set_u64(input,8,root)+buf_set_u64(input,16,compiler)+buf_set_u64(input,24,cid) in
  let take=count<0 ? 0 : count>4 ? 4 : count in
  iterate(lmg_module_step,take,1+(z&0),b,tmp,c,scenario);
/// Mutate one inert member snapshot without changing other module identities.
effect(mmap) fn lmg_change(c:int,row:int,kind:int)->int =
  let cache=lmg_ctx(c,0),bar=lmg_ctx(c,2),cw=lmg_ctx(c,1) in
  let uri=ldp_get(row,0),u=ldp_get(row,1),token=ldp_get(row,5),tn=ldp_get(row,6),v=ldp_get(row,7) in
  kind==1 ? (let e=lmg_ctx(c,18) in let z=buf_set_u64(e,0,0)+buf_set_u64(e,8,token)+buf_set_u64(e,16,tn) in
    lsc_change(cache,uri,u,v+1,e,1,cw+(z&0))==0 && lsb_mark(bar,cache,uri,u)==1 ? 1 : 0) :
  kind==2 ? (lsc_close(cache,uri,u)==0 && lsc_open(cache,uri,u,v,token,tn,cw)==0 &&
    lsb_mark(bar,cache,uri,u)==1 ? 1 : 0) :
  kind==3 ? (let p=lsc_trusted(cache,uri,u) in p<=0 ? 0 :
    1+(buf_set_byte(p+2048,0,(buf_byte(p+2048,0)&255)^1)&0)) :
  kind==4 ? (lsc_close(cache,uri,u)==0 ? 1 : 0) : 0;
/// Re-seal an inert mutated manifest for canonical padding failure fixtures.
effect(mmap) fn lmg_reseal(m:int,w:int)->int =
  ldm_digest(m,w,w+620480)!=1 ? 0 : 1+(buf_copy(m+160,w+620480,32)&0);
/// Apply local manifest/receipt drift, including non-target staleness.
effect(mmap) fn lmg_scenario(c:int,s:int,session:int,cid:int)->int =
  let cache=lmg_ctx(c,0),bar=lmg_ctx(c,2),m=lmg_ctx(c,3),r=lmg_ctx(c,4),w=lmg_ctx(c,6),input=lmg_ctx(c,15) in
  let target=ldp_get(r,2),other=target==0 ? 1 : 0 in let row=input+256+other*64,tr=input+256+target*64 in
  s==0 ? 1 :
  s>=1 && s<=4 ? lmg_change(c,row,s) :
  s==5 ? 1+(lsb_uncertain(bar,4)&0) :
  s==6 ? (lsc_init(cache,session+1)==0 && lsb_init(bar,cache,session+1)==0 ? 1 : 0) :
  s==7 ? 1+(lsb_terminal(bar,32)&0) :
  s==8 ? 1+(buf_set_u64(m,64,ldp_get(m,8)^1)&0) :
  s==9 ? 1+(buf_set_u64(ldm_ticket(m,other),64,cid+1)&0) :
  s==10 ? 1+(buf_set_byte(m+160,0,(buf_byte(m+160,0)&255)^1)&0) :
  s==11 ? 1+(buf_set_u64(r,16,other)&0) :
  s==12 ? 1+(buf_set_byte(r+128,0,(buf_byte(r+128,0)&255)^1)&0) :
  s==13 ? 1+(buf_set_byte(lmg_ctx(c,11),0,88)&0) :
  s==14 ? (let z=buf_set_u64(input,24,cid+1) in ldm_bind(bar,cache,input+(z&0),m,w)==0 ? 1 : 0) :
  s==15 ? lmg_change(c,tr,1) :
  s==16 ? lmg_change(c,tr,3) :
  s==17 ? (let p=lmg_ctx(c,12) in let z=buf_set_byte(p,0,(buf_byte(p,0)&255)^1) in
    ldm_bind(bar,cache,input+(z&0),m,w)==0 ? 1 : 0) :
  s==18 ? (let p=ldp_get(row,2),n=ldp_get(row,3) in let z=buf_set_byte(p,n-1,116) in
    ldm_bind(bar,cache,input+(z&0),m,w)==0 ? 1 : 0) :
  s==19 ? (let z=buf_set_byte(ldm_ticket(m,ldp_get(m,1))+256,0,1) in lmg_reseal(m+(z&0),w)==1 && ldm_shape(m,w)==0 ? 1 : 0) :
  s==20 ? (let z=buf_set_byte(m+192,0,1) in lmg_reseal(m+(z&0),w)==1 && ldm_shape(m,w)==0 ? 1 : 0) :
  s==21 ? (let root=input+256 in let z=buf_set_u64(root,32,ldp_get(root,4)|4) in
    ldm_bind(bar,cache,input+(z&0),m,w)==0 ? 1 : 0) : 0;
/// Require no ready individual source ticket after failed complete manifest bind.
fn lmg_drop_step(ok:int,i:int,m:int)->int = ok!=0 && ldp_get(ldm_ticket(m,i),0)==0 ? 1 : 0;
/// Verify exact mapped point or explicit invalid module/range sentinels.
fn lmg_range(out:int,status:int,selected:int,off:int,line:int,col:int)->int =
  ldp_get(out,1)!=status || ldp_get(out,0)!=(status==17 ? 1 : 0) || ldp_get(out,7)!=selected ||
  ldp_get(out,2)!=off || ldp_get(out,3)!=line || ldp_get(out,4)!=col ||
  ldp_get(out,5)!=line || ldp_get(out,6)!=col ? 0 : 1;
/// Verify exact manifest diagnostic JSON and strict writer capacity.
effect(mmap) fn lmg_render(c:int,n:int,en:int)->int =
  let cache=lmg_ctx(c,0),bar=lmg_ctx(c,2),m=lmg_ctx(c,3),r=lmg_ctx(c,4),w=lmg_ctx(c,6) in
  let ri=lmg_ctx(c,16),log=lmg_ctx(c,11),out=lmg_ctx(c,7),exp=lmg_ctx(c,13) in
  let z=buf_set_u64(ri,0,log)+buf_set_u64(ri,8,n) in
  ldm_render(bar,cache,m,r,ri+(z&0),w,out,en)!=en || lsc_equal(out,exp,en)!=1 ? 0 :
  ldm_render(bar,cache,m,r,ri,w,out,en-1)!= -1 || law_finish(w+634000)!= -1 ? 0 :
  ldm_render(bar,cache,m,r,ri,w,out,en)==en && lsc_equal(out,exp,en)==1 ? 1 : 0;
/// Bind and verify one exact complete declared transitive manifest and association.
effect(mmap) fn lmg_prepare(c:int,b:int,tmp:int,bind:int,n:int,session:int,cid:int,scenario:int)->int =
  let cache=lmg_ctx(c,0),bar=lmg_ctx(c,2),m=lmg_ctx(c,3),r=lmg_ctx(c,4),w=lmg_ctx(c,6),input=lmg_ctx(c,15) in
  let rc=ldm_bind(bar,cache,input,m,w) in rc!=bind ? 0 :
  bind!=0 ? (ldp_get(m,0)==0 && iterate(lmg_drop_step,4,1,m)==1 ? 1 : 0) :
  let h=lmg_field_hex(b,tmp,37,tmp+1024,32) in h!=32 || lsc_equal(m+160,tmp+1024,32)!=1 ? 0 :
  let log=lmg_ctx(c,11),rr=ldm_receipt(m,log,n,r,w) in
  rr!=lmg_num(b,tmp,29) || ldp_get(r,0)!=1 || ldp_get(r,2)!=lmg_num(b,tmp,30) ||
  lsc_equal(r+128,m+160,32)!=1 || s256f_digest_buf(log,n,tmp+1200)!=0 ||
  lsc_equal(r+160,tmp+1200,32)!=1 ? 0 : lmg_scenario(c,scenario,session,cid);
/// Replay one independently expected local compile-manifest fixture.
effect(mmap) fn lmg_row(c:int,b:int,lo:int,hi:int,id:int)->int =
  let tmp=lmg_ctx(c,14),compiler=lmg_ctx(c,12),log=lmg_ctx(c,11),exp=lmg_ctx(c,13) in
  let end=iterate(lmg_fields_step,39,lo,b,hi,tmp,39) in
  end!=hi+1 || lmg_num(b,tmp,0)!=id ? 0 :
  let session=lmg_num(b,tmp,2),cid=lmg_num(b,tmp,3),root=lmg_num(b,tmp,4),count=lmg_num(b,tmp,5) in
  let ch=lmg_field_hex(b,tmp,6,compiler,32),n=lmg_field_hex(b,tmp,27,log,65536),en=lmg_field_hex(b,tmp,38,exp,262144) in
  let bind=lmg_num(b,tmp,28),scenario=lmg_num(b,tmp,31) in
  session<=0 || ch!=32 || n<=0 || en<=0 || lmg_setup(c,b,tmp,session,cid,count,root,scenario)!=1 ? 0 :
  let cache=lmg_ctx(c,0),bar=lmg_ctx(c,2),m=lmg_ctx(c,3),r=lmg_ctx(c,4),out=lmg_ctx(c,5),w=lmg_ctx(c,6) in
  let old=buf_set_u64(r,0,1)+buf_set_u64(m,0,1) in
  lmg_prepare(c+(old&0),b,tmp,bind,n,session,cid,scenario)!=1 ? 0 :
  s256f_digest_buf(cache,lsc_cache_bytes(),tmp+1056)!=0 || s256f_digest_buf(bar,4096,tmp+1088)!=0 ? 0 :
  let want=lmg_num(b,tmp,32),i=lmg_num(b,tmp,33),off=lmg_num(b,tmp,34),line=lmg_num(b,tmp,35),col=lmg_num(b,tmp,36) in
  let ready=buf_set_u64(out,0,1) in
  ldm_project(bar,cache,m,r,log,n,w,out+(ready&0))!=want || lmg_range(out,want,i,off,line,col)!=1 ||
    lmg_render(c,n,en)!=1 ? 0 :
  s256f_digest_buf(cache,lsc_cache_bytes(),tmp+1120)!=0 || s256f_digest_buf(bar,4096,tmp+1152)!=0 ? 0 :
  lsc_equal(tmp+1056,tmp+1120,32)==1 && lsc_equal(tmp+1088,tmp+1152,32)==1 ? 1 : 0;
/// Replay exact complete ordered manifest fixture rows.
effect(mmap) fn lmg_rows_step(pos:int,i:int,b:int,n:int,c:int)->int =
  let t=lmg_ctx(c,14) in pos>=n || buf_u64(t,2304)!=0 ? pos :
  let hi=lmg_find(b,pos,n,10) in hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=buf_u64(t,2296) in id>=46 ? pos+(buf_set_u64(t,2304,id+1)&0) :
  let ok=lmg_row(c,b,pos,hi,id) in
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);
/// Run exact local declared transitive manifest diagnostic receipt conformance.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let cache=sys_mmap_rw(lsc_cache_bytes()),cw=sys_mmap_rw(lsc_work_bytes()),bar=sys_mmap_rw(4096),m=sys_mmap_rw(ldm_manifest_bytes()),r=sys_mmap_rw(1024),out=sys_mmap_rw(4096) in
  let w=sys_mmap_rw(ldm_work_bytes()),wire=sys_mmap_rw(262144),uri=sys_mmap_rw(4096),path=sys_mmap_rw(4096),token=sys_mmap_rw(1572896) in
  let log=sys_mmap_rw(65536),compiler=sys_mmap_rw(32),exp=sys_mmap_rw(262144),tmp=sys_mmap_rw(4096),input=sys_mmap_rw(4096),ri=sys_mmap_rw(4096) in
  let ctx=sys_mmap_rw(4096),e=sys_mmap_rw(4096),b=sys_mmap_rw(524289),rs=sys_mmap_rw(4096) in
  cache<=0 || cw<=0 || bar<=0 || m<=0 || r<=0 || out<=0 || w<=0 || wire<=0 || uri<=0 || path<=0 || token<=0 ||
    log<=0 || compiler<=0 || exp<=0 || tmp<=0 || input<=0 || ri<=0 || ctx<=0 || e<=0 || b<=0 || rs<=0 ? sys_exit(201) :
  let z=buf_set_u64(ctx,0,cache)+buf_set_u64(ctx,8,cw)+buf_set_u64(ctx,16,bar)+buf_set_u64(ctx,24,m)+
    buf_set_u64(ctx,32,r)+buf_set_u64(ctx,40,out)+buf_set_u64(ctx,48,w)+buf_set_u64(ctx,56,wire)+
    buf_set_u64(ctx,64,uri)+buf_set_u64(ctx,72,path)+buf_set_u64(ctx,80,token)+buf_set_u64(ctx,88,log)+
    buf_set_u64(ctx,96,compiler)+buf_set_u64(ctx,104,exp)+buf_set_u64(ctx,112,tmp)+buf_set_u64(ctx,120,input)+
    buf_set_u64(ctx,128,ri)+buf_set_u64(ctx,136,ctx)+buf_set_u64(ctx,144,e) in
  let n=lmg_read(cli_argv_ptr(1),b,rs+(z&0)) in n<0 ? sys_exit(201) :
  let done=iterate(lmg_rows_step,128,0,b,n,ctx) in
  buf_u64(tmp,2304)!=0 ? sys_exit(20+buf_u64(tmp,2304)) : done<n || buf_u64(tmp,2296)!=46 ? sys_exit(11) :
  let q=sys_write(1,"GS_LSP_COMPILE_MANIFEST=PASS_ROWS46_TRANSITIVE4_STALE_UNKNOWN_UTF16\n",68) in sys_exit(q==68 ? 0 : 201);
