import "tools/gs-lsp/lsp_diagnostic_publication_plan.gs"

// Exact local atomic versioned diagnostic publication plan conformance.
// No stdio server, editor mutation, file edit or executable action.

/// Read one bounded local fixture stream chunk.
effect(read,mmap) fn lpg_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=524289 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=524289-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Read an exact complete bounded fixture file into caller memory.
effect(openat,read,close,mmap) fn lpg_read(path:int,b:int,s:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in fd<0 ? -1 :
  let z=buf_set_u64(s,0,fd)+buf_set_u64(s,8,b)+buf_set_u64(s,16,0) in
  let n=iterate(lpg_read_step,1024,0+(z&0),s) in let closed=sys_close(fd) in
  n>524288 || buf_u64(s,16)!=1 || closed!=0 ? -1 : n;
/// Find exact fixture delimiter within one bounded field.
fn lpg_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter or exclusive end of fixture field.
fn lpg_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lpg_find_step,hi-lo,lo,b,hi,d);
/// Record exact field spans for the declared fixture column count.
fn lpg_fields_step(pos:int,i:int,b:int,hi:int,t:int,count:int)->int =
  pos<0 ? -1 :
  let end=lpg_find(b,pos,hi,9) in
  (i<count-1 && end>=hi) || (i==count-1 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one complete local hexadecimal byte.
fn lpg_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded exact fixture hex bytes.
fn lpg_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8) in
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(lpg_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Parse exact signed decimal fixture value using overflow-proof positive magnitude.
fn lpg_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>19 ? 0-9223372036854775807 :
  let v=iterate(law_i64_step,hi-p,0,b+p) in v<0 ? 0-9223372036854775807 : neg ? 0-v : v;
/// Read one local probe context pointer.
fn lpg_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Decode one exact bounded raw stderr or compiler success stdout fixture.
fn lpg_asset_log_step(ok:int,i:int,b:int,tmp:int,c:int,mode:int)->int =
  ok==0 ? 0 :
  let base=lpg_ctx(c,mode==0 ? 16 : 18),sizes=lpg_ctx(c,mode==0 ? 17 : 19),cap=mode==0 ? 65536 : 4096 in
  let n=lpg_field_hex(b,tmp,(mode==0 ? 11 : 17)+i,base+i*cap,cap) in
  n<=0 ? 0 : 1+(buf_set_u64(sizes,i*8,n)&0);
/// Read exact source/log/artifact assets and initialize one local ordered session.
effect(mmap) fn lpg_assets(c:int,b:int,n:int)->int =
  let tmp=lpg_ctx(c,27),meta=lpg_ctx(c,28),lo=lpg_find(b,0,n,10)+1,hi=lpg_find(b,lo,n,10) in
  lo>=n || hi!=n-1 || iterate(lpg_fields_step,26,lo,b,hi,tmp,26)!=hi+1 ? 0 :
  let session=lpg_num(b,tmp,0),v0=lpg_num(b,tmp,2),v1=lpg_num(b,tmp,3) in
  let ch=lpg_field_hex(b,tmp,1,lpg_ctx(c,15),32),u0=lpg_field_hex(b,tmp,4,lpg_ctx(c,8),1024),p0=lpg_field_hex(b,tmp,5,lpg_ctx(c,9),1024) in
  let t0=lpg_field_hex(b,tmp,6,lpg_ctx(c,10),393218),u1=lpg_field_hex(b,tmp,7,lpg_ctx(c,11),1024),p1=lpg_field_hex(b,tmp,8,lpg_ctx(c,12),1024) in
  let t1=lpg_field_hex(b,tmp,9,lpg_ctx(c,13),393218),t2=lpg_field_hex(b,tmp,10,lpg_ctx(c,14),393218),art=lpg_field_hex(b,tmp,25,lpg_ctx(c,20),1048576) in
  session<=0 || ch!=32 || u0<=0 || p0<=0 || t0<2 || u1<=0 || p1<=0 || t1<2 || t2<2 || art<64 ||
  iterate(lpg_asset_log_step,6,1,b,tmp,c,0)!=1 || iterate(lpg_asset_log_step,8,1,b,tmp,c,1)!=1 ? 0 :
  let z=buf_set_u64(meta,0,session)+buf_set_u64(meta,8,v0)+buf_set_u64(meta,16,v1)+
    buf_set_u64(meta,24,u0)+buf_set_u64(meta,32,p0)+buf_set_u64(meta,40,t0)+
    buf_set_u64(meta,48,u1)+buf_set_u64(meta,56,p1)+buf_set_u64(meta,64,t1)+
    buf_set_u64(meta,72,t2)+buf_set_u64(meta,80,art) in
  let cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),cw=lpg_ctx(c,1),state=lpg_ctx(c,5) in
  lsc_init(cache,session+(z&0))!=0 || lsb_init(bar,cache,session)!=0 ||
  lsc_open(cache,lpg_ctx(c,8),u0,v0,lpg_ctx(c,10),t0,cw)!=0 || lsb_mark(bar,cache,lpg_ctx(c,8),u0)!=1 ||
  lsc_open(cache,lpg_ctx(c,11),u1,v1,lpg_ctx(c,13),t1,cw)!=0 || lsb_mark(bar,cache,lpg_ctx(c,11),u1)!=1 ||
  ldq_init(state,session,lpg_ctx(c,6))!=0 || ldq_init(state,session,lpg_ctx(c,6))!=1 || ldq_init(state,session-1,lpg_ctx(c,6))!=1 ? 0 : 1;
/// Apply only explicit inert local snapshot update: dep fixed or root same bytes newer.
effect(mmap) fn lpg_update(c:int,kind:int)->int =
  kind==0 ? 1 : kind!=1 && kind!=2 ? 0 :
  let meta=lpg_ctx(c,28),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),cw=lpg_ctx(c,1),event=lpg_ctx(c,31) in
  let uri=lpg_ctx(c,kind==1 ? 11 : 8),u=ldp_get(meta,kind==1 ? 6 : 3),
    token=lpg_ctx(c,kind==1 ? 14 : 10),tn=ldp_get(meta,kind==1 ? 9 : 5),slot=kind==1 ? 2 : 1 in
  let v=ldp_get(meta,slot)+1,z=buf_set_u64(event,0,0)+buf_set_u64(event,8,token)+buf_set_u64(event,16,tn) in
  lsc_change(cache,uri,u,v,event,1,cw+(z&0))!=0 || lsb_mark(bar,cache,uri,u)!=1 ? 0 :
  1+(buf_set_u64(meta,slot*8,v)&0);
/// Capture the exact current two-member declared graph for one compile generation.
effect(mmap) fn lpg_manifest(c:int,cid:int)->int =
  let meta=lpg_ctx(c,28),input=lpg_ctx(c,22),r=input+256,d=input+320 in
  let z=buf_set_u64(input,0,2)+buf_set_u64(input,8,0)+buf_set_u64(input,16,lpg_ctx(c,15))+buf_set_u64(input,24,cid)+
    buf_set_u64(r,0,lpg_ctx(c,8))+buf_set_u64(r,8,ldp_get(meta,3))+buf_set_u64(r,16,lpg_ctx(c,9))+
    buf_set_u64(r,24,ldp_get(meta,4))+buf_set_u64(r,32,2)+
    buf_set_u64(d,0,lpg_ctx(c,11))+buf_set_u64(d,8,ldp_get(meta,6))+buf_set_u64(d,16,lpg_ctx(c,12))+
    buf_set_u64(d,24,ldp_get(meta,7))+buf_set_u64(d,32,0) in
  ldm_bind(lpg_ctx(c,2),lpg_ctx(c,0),input+(z&0),lpg_ctx(c,3),lpg_ctx(c,6))==0 ? 1 : 0;
/// Bind one exact local stderr receipt to the current declared manifest.
effect(mmap) fn lpg_log_step(ok:int,i:int,b:int,tmp:int,c:int)->int =
  ok==0 ? 0 : let k=lpg_num(b,tmp,5+i) in k<0 || k>5 ? 0 :
  let log=lpg_ctx(c,16)+k*65536,n=buf_u64(lpg_ctx(c,17),k*8),r=lpg_ctx(c,25)+i*1024 in
  let m=lpg_ctx(c,3),w=lpg_ctx(c,6),input=lpg_ctx(c,23)+256+i*32 in
  let rc=ldm_receipt(m,log,n,r,w) in ldp_get(r,0)!=1 || rc==201 ? 0 :
  1+((buf_set_u64(input,0,r)+buf_set_u64(input,8,log)+buf_set_u64(input,16,n))&0);
/// Prepare exact success report/exit/artifact variants without running any artifact.
fn lpg_success_input(c:int,sel:int)->int =
  sel<0 || sel>9 ? 0 :
  let k=sel==7 || sel==8 ? 0 : sel==9 ? 7 : sel,meta=lpg_ctx(c,28),input=lpg_ctx(c,24) in
  let log=lpg_ctx(c,18)+k*4096,n=buf_u64(lpg_ctx(c,19),k*8),art=lpg_ctx(c,20),size=ldp_get(meta,10) in
  let copied=sel==8 ? buf_copy(lpg_ctx(c,21),art,size) : 0 in
  let changed=sel==8 ? buf_set_byte(lpg_ctx(c,21),64,(buf_byte(lpg_ctx(c,21),64)&255)^1) : 0 in
  let z=buf_set_u64(input,0,log)+buf_set_u64(input,8,n)+buf_set_u64(input,16,sel==8 ? lpg_ctx(c,21) : art)+
    buf_set_u64(input,24,size)+buf_set_u64(input,32,sel==7 ? 1 : 0) in 1+((copied+changed+z)&0);
/// Construct bounded caller-declared batch input for plan build.
effect(mmap) fn lpg_input(c:int,b:int,tmp:int,mode:int,count:int,sel:int,present:int)->int =
  count<0 || count>8 || (present!=0 && present!=1) ? 0 :
  let input=lpg_ctx(c,23),z=buf_set_u64(input,0,mode)+buf_set_u64(input,8,count)+
    buf_set_u64(input,16,present!=0 ? lpg_ctx(c,24) : 0) in
  present!=0 && lpg_success_input(c+(z&0),sel)!=1 ? 0 :
  iterate(lpg_log_step,count,1+(z&0),b,tmp,c);
/// Apply one post-plan test drift: source, seal, borrowed log or re-sealed coordinates.
effect(mmap) fn lpg_post(c:int,kind:int)->int =
  kind==0 ? 1 : kind==1 || kind==2 ? lpg_update(c,kind) :
  let p=lpg_ctx(c,4),w=lpg_ctx(c,6),input=lpg_ctx(c,23),meta=lpg_ctx(c,28) in
  kind==3 ? 1+(buf_set_byte(p+160,0,(buf_byte(p+160,0)&255)^1)&0) :
  kind==4 ? (let log=ldp_get(input+256,1),old=buf_byte(log,0)&255 in
    1+((buf_set_u64(meta,96,old)+buf_set_byte(log,0,88))&0)) :
  kind==5 ? (let r=ldq_record(p,0),z=buf_set_u64(r,16,ldp_get(r,2)+1) in
    ldq_digest(p+(z&0),w,w+757192)!=1 ? 0 : 1+(buf_copy(p+160,w+757192,32)&0)) : 0;
/// Restore inert borrowed log mutation after failed local commit test.
fn lpg_restore(c:int,kind:int)->int =
  kind!=4 ? 0 : buf_set_byte(ldp_get(lpg_ctx(c,23)+256,1),0,ldp_get(lpg_ctx(c,28),12))&0;
/// Verify state double-buffer commit atomicity and exact prior-active preservation.
effect(mmap) fn lpg_commit(c:int,want:int,gen:int,build:int,post:int)->int =
  let cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),m=lpg_ctx(c,3),p=lpg_ctx(c,4),s=lpg_ctx(c,5),w=lpg_ctx(c,6),old=lpg_ctx(c,29) in
  let z=buf_copy(old,s,20480) in
  let rc=build==0 ? ldq_commit(bar,cache,m,lpg_ctx(c,23),p,s+(z&0),w) : -9+(z&0) in
  let restore=lpg_restore(c,post) in
  rc!=want || ldp_get(s,3)!=gen ? 0+(restore&0) :
  rc!=17 ? lsc_equal(s+(restore&0),old,20480) :
  let oi=ldp_get(old,4),i=ldp_get(s,4) in
  i!=(oi==0 ? 1 : 0) || ldq_active(s,m,w)!=ldq_state_slot(s,i) ||
  lsc_equal(ldq_state_slot(s,i),p,8192)!=1 ? 0 :
  oi>=0 && lsc_equal(ldq_state_slot(s,oi),ldq_state_slot(old,oi),8192)!=1 ? 0 : 1;
/// Render exact committed local plan or reject entire stale/no-active publication.
effect(mmap) fn lpg_render(c:int,b:int,tmp:int,status:int)->int =
  let cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),m=lpg_ctx(c,3),s=lpg_ctx(c,5),w=lpg_ctx(c,6),wire=lpg_ctx(c,7),exp=lpg_ctx(c,26) in
  status== -2 ? (ldq_render(bar,cache,m,s,w,wire,262144)== -2 && law_finish(w+764000)== -1 ? 1 : 0) :
  status!=1 ? 0 : let n=lpg_field_hex(b,tmp,22,exp,262144) in
  n<=0 || ldq_render(bar,cache,m,s,w,wire,n)!=n || lsc_equal(wire,exp,n)!=1 ? 0 :
  ldq_render(bar,cache,m,s,w,wire,n-1)!= -1 || law_finish(w+764000)!= -1 ? 0 :
  ldq_render(bar,cache,m,s,w,wire,n)==n && lsc_equal(wire,exp,n)==1 ? 1 : 0;
/// Execute one independently modeled ordered local plan build/commit/render row.
effect(mmap) fn lpg_row(c:int,b:int,lo:int,hi:int,id:int)->int =
  let tmp=lpg_ctx(c,27) in
  iterate(lpg_fields_step,24,lo,b,hi,tmp,24)!=hi+1 || lpg_num(b,tmp,0)!=id ? 0 :
  let cid=lpg_num(b,tmp,2),mode=lpg_num(b,tmp,3),count=lpg_num(b,tmp,4),sel=lpg_num(b,tmp,13),present=lpg_num(b,tmp,14) in
  let pre=lpg_num(b,tmp,15),postbind=lpg_num(b,tmp,16),post=lpg_num(b,tmp,17),build=lpg_num(b,tmp,18),commit=lpg_num(b,tmp,19) in
  cid<=0 || lpg_update(c,pre)!=1 || lpg_manifest(c,cid)!=1 || lpg_update(c,postbind)!=1 ||
  lpg_input(c,b,tmp,mode,count,sel,present)!=1 ? 0 :
  let cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),m=lpg_ctx(c,3),p=lpg_ctx(c,4),w=lpg_ctx(c,6) in
  s256f_digest_buf(cache,lsc_cache_bytes(),tmp+1024)!=0 || s256f_digest_buf(bar,4096,tmp+1056)!=0 ? 0 :
  let rc=ldq_plan(bar,cache,m,lpg_ctx(c,23),p,w) in rc!=build ? 0 :
  build!=0 && ldp_get(p,0)!=0 ? 0 :
  build==0 && (lpg_field_hex(b,tmp,21,tmp+1088,32)!=32 || lsc_equal(p+160,tmp+1088,32)!=1) ? 0 :
  s256f_digest_buf(cache,lsc_cache_bytes(),tmp+1120)!=0 || s256f_digest_buf(bar,4096,tmp+1152)!=0 ||
  lsc_equal(tmp+1024,tmp+1120,32)!=1 || lsc_equal(tmp+1056,tmp+1152,32)!=1 ? 0 :
  lpg_post(c,post)!=1 || s256f_digest_buf(cache,lsc_cache_bytes(),tmp+1024)!=0 ||
    s256f_digest_buf(bar,4096,tmp+1056)!=0 ? 0 :
  lpg_commit(c,commit,lpg_num(b,tmp,20),build,post)!=1 || lpg_render(c,b,tmp,lpg_num(b,tmp,23))!=1 ? 0 :
  s256f_digest_buf(cache,lsc_cache_bytes(),tmp+1120)!=0 || s256f_digest_buf(bar,4096,tmp+1152)!=0 ? 0 :
  lsc_equal(tmp+1024,tmp+1120,32)==1 && lsc_equal(tmp+1056,tmp+1152,32)==1 ? 1 : 0;
/// Replay exact sequential publication scenarios.
effect(mmap) fn lpg_rows_step(pos:int,i:int,b:int,n:int,c:int)->int =
  let t=lpg_ctx(c,27) in pos>=n || buf_u64(t,2304)!=0 ? pos :
  let hi=lpg_find(b,pos,n,10) in hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=buf_u64(t,2296) in id>=31 ? pos+(buf_set_u64(t,2304,id+1)&0) :
  let ok=lpg_row(c,b,pos,hi,id) in
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);
/// Prove sealed active generation and slot tampering cannot publish a local plan.
effect(mmap) fn lpg_state_tamper(c:int)->int =
  let s=lpg_ctx(c,5),old=lpg_ctx(c,29),w=lpg_ctx(c,6),m=lpg_ctx(c,3),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),out=lpg_ctx(c,7) in
  let copy=buf_copy(old,s,20480) in let z=buf_set_u64(s,24,ldp_get(s,3)+1) in
  ldq_render(bar,cache,m,s+((copy+z)&0),w,out,262144)!= -2 || law_finish(w+764000)!= -1 ? 0 :
  let restore=buf_copy(s,old,20480) in let t=buf_set_u64(s,32,1-ldp_get(s,4)) in
  ldq_render(bar,cache,m,s+((restore+t)&0),w,out,262144)!= -2 || law_finish(w+764000)!= -1 ? 0 :
  let back=buf_copy(s,old,20480) in ldq_state_shape(s+(back&0),w)==1 && lsc_equal(s,old,20480)==1 ? 1 : 0;
/// Allocate one caller-owned buffer and register its exact pointer.
effect(mmap) fn lpg_allocate(c:int,i:int,n:int)->int =
  let p=sys_mmap_rw(n) in p<=0 ? 0 : 1+(buf_set_u64(c,i*8,p)&0);
/// Construct all bounded local gate buffers in one explicit layout.
effect(mmap) fn lpg_alloc_step(ok:int,i:int,c:int)->int =
  ok==0 ? 0 :
  let n=i==0 ? lsc_cache_bytes() : i==1 ? lsc_work_bytes() : i==3 ? ldm_manifest_bytes() :
    i==4 ? ldq_plan_bytes() : i==5 || i==29 ? ldq_state_bytes() : i==6 ? ldq_work_bytes() :
    i==7 || i==26 ? 262144 : i==10 || i==13 || i==14 ? 393218 :
    i==16 ? 393216 : i==18 ? 32768 : i==20 || i==21 ? 1048576 : i==25 ? 8192 : 4096 in
  lpg_allocate(c,i,n);
/// Run local publication plan fixture without any editor or compiler execution.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=3 ? sys_exit(201) :
  let c=sys_mmap_rw(4096),b=sys_mmap_rw(524289),rs=sys_mmap_rw(4096) in
  c<=0 || b<=0 || rs<=0 || iterate(lpg_alloc_step,32,1,c)!=1 ? sys_exit(201) :
  let n=lpg_read(cli_argv_ptr(1),b,rs) in n<0 ? sys_exit(201) :
  lpg_assets(c,b,n)!=1 ? sys_exit(12) :
  let m=lpg_read(cli_argv_ptr(2),b,rs) in m<0 ? sys_exit(201) :
  let t=lpg_ctx(c,27),done=iterate(lpg_rows_step,128,0,b,m,c) in
  buf_u64(t,2304)!=0 ? sys_exit(20+buf_u64(t,2304)) : done<m || buf_u64(t,2296)!=31 ? sys_exit(11) :
  lpg_state_tamper(c)!=1 ? sys_exit(60) :
  let q=sys_write(1,"GS_LSP_DIAGNOSTIC_PUBLICATION=PASS_ROWS31_ATOMIC_PARTIAL_CLEAR_ORDER\n",69) in sys_exit(q==69 ? 0 : 201);
