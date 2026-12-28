import "tools/gs-lsp/lsp_action_request_router.gs"

// Inert typed request envelope and disabled result router conformance.
// No stdio server, editor mutation, file edit or executable action.

/// Read one bounded local fixture stream chunk.
effect(read,mmap) fn lrrg_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=524289 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=524289-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Read an exact complete bounded fixture file into caller memory.
effect(openat,read,close,mmap) fn lrrg_read(path:int,b:int,s:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in fd<0 ? -1 :
  let z=buf_set_u64(s,0,fd)+buf_set_u64(s,8,b)+buf_set_u64(s,16,0) in
  let n=iterate(lrrg_read_step,1024,0+(z&0),s) in let closed=sys_close(fd) in
  n>524288 || buf_u64(s,16)!=1 || closed!=0 ? -1 : n;
/// Find exact fixture delimiter within one bounded field.
fn lrrg_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter or exclusive end of fixture field.
fn lrrg_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lrrg_find_step,hi-lo,lo,b,hi,d);
/// Record exact field spans for the declared fixture column count.
fn lrrg_fields_step(pos:int,i:int,b:int,hi:int,t:int,count:int)->int =
  pos<0 ? -1 :
  let end=lrrg_find(b,pos,hi,9) in
  (i<count-1 && end>=hi) || (i==count-1 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one complete local hexadecimal byte.
fn lrrg_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded exact fixture hex bytes.
fn lrrg_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8) in
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(lrrg_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Parse exact signed decimal fixture value using overflow-proof positive magnitude.
fn lrrg_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>19 ? 0-9223372036854775807 :
  let v=iterate(law_i64_step,hi-p,0,b+p) in v<0 ? 0-9223372036854775807 : neg ? 0-v : v;
/// Read one local probe context pointer.
fn lrrg_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Bind one isolated exact local document cache and current generation.
effect(mmap) fn lrrg_setup(ctx:int,u:int,tn:int,v:int,session:int)->int =
  let cache=lrrg_ctx(ctx,0),cw=lrrg_ctx(ctx,1),bar=lrrg_ctx(ctx,2),uri=lrrg_ctx(ctx,8),token=lrrg_ctx(ctx,9) in
  let old=buf_set_u64(bar,0,0) in let q=lsc_init(cache,session+(old&0)) in
  lsb_init(bar,cache,session+(q&0))!=0 ? 0 :
  lsc_open(cache,uri,u,v,token,tn,cw)!=0 || lsb_mark(bar,cache,uri,u)!=1 ? 0 : 1;
/// Exercise benign local identity transitions after request parse, not live updates.
effect(mmap) fn lrrg_scenario(ctx:int,s:int,u:int,tn:int,v:int)->int =
  let cache=lrrg_ctx(ctx,0),cw=lrrg_ctx(ctx,1),bar=lrrg_ctx(ctx,2),uri=lrrg_ctx(ctx,8),token=lrrg_ctx(ctx,9),body=lrrg_ctx(ctx,10) in
  s==0 ? 1 : s==1 ? 1+(buf_set_byte(body,1,32)&0) :
  s==2 ? (let e=lrrg_ctx(ctx,14) in let z=buf_set_u64(e,0,0)+buf_set_u64(e,8,token)+buf_set_u64(e,16,tn) in
    lsc_change(cache,uri,u,v+1,e,1,cw+(z&0))==0 && lsb_mark(bar,cache,uri,u)==1 ? 1 : 0) :
  s==3 ? 1+(lsb_uncertain(bar,4)&0) :
  s==4 ? 1+(lsb_terminal(bar,32)&0) :
  s==5 ? (lsc_close(cache,uri,u)!=0 || lsc_open(cache,uri,u,v,token,tn,cw)!=0 || lsb_mark(bar,cache,uri,u)!=1 ? 0 : 1) :
  s==6 ? (let p=lsc_trusted(cache,uri,u) in p<=0 ? 0 : 1+(buf_set_byte(p+2048,0,(buf_byte(p+2048,0)&255)^1)&0)) :
  let r=lrrg_ctx(ctx,5) in
  s==7 ? 1+(lrr_put(r,3,4321)&0) : s==8 ? 1+(buf_set_u64(r+280,0,99)&0) :
  s==9 ? 1+(buf_set_byte(r+3072+128,0,(buf_byte(r+3072+128,0)&255)^1)&0) :
  s==10 ? 1+(buf_set_byte(r+1536,0,88)&0) : s==11 ? 1+(lrr_put(r,6,1)&0) : 0;
/// Invoke bounded router and check exact output or nonpublication status.
effect(mmap) fn lrrg_check(ctx:int,want:int,en:int,cap:int)->int =
  let r=lrrg_ctx(ctx,5),bar=lrrg_ctx(ctx,2),cache=lrrg_ctx(ctx,0),p=lrrg_ctx(ctx,3),t=lrrg_ctx(ctx,4) in
  let out=lrrg_ctx(ctx,12),wk=lrrg_ctx(ctx,7),expected=lrrg_ctx(ctx,11) in
  let rc=lrr_route(r,bar,cache,p,t,out,cap,wk) in
  rc!=want || lrr_get(r,0)!=0 ? 0 :
  rc<0 ? law_finish(wk)== -1 && lar_get(t,0)==0 && buf_u64(p+786432,0)==0 ? 1 : 0 :
  rc==en && law_finish(wk)==rc && lsc_equal(out,expected,en)==1 ? 1 : 0;
/// Check a complete corpus row including exact cache/barrier nonmutation.
effect(mmap) fn lrrg_row(ctx:int,b:int,lo:int,hi:int,id:int)->int =
  let tmp=lrrg_ctx(ctx,13),uri=lrrg_ctx(ctx,8),token=lrrg_ctx(ctx,9),body=lrrg_ctx(ctx,10),exp=lrrg_ctx(ctx,11) in
  let end=iterate(lrrg_fields_step,12,lo,b,hi,tmp,12) in
  end!=hi+1 || lrrg_num(b,tmp,0)!=id ? 0 :
  let session=lrrg_num(b,tmp,2),v=lrrg_num(b,tmp,3),u=lrrg_field_hex(b,tmp,4,uri,1024),tn=lrrg_field_hex(b,tmp,5,token,393218) in
  let n=lrrg_field_hex(b,tmp,6,body,266240),reject=lrrg_num(b,tmp,7),scenario=lrrg_num(b,tmp,8),want=lrrg_num(b,tmp,9) in
  let en=want>=0 ? lrrg_field_hex(b,tmp,10,exp,262144) : -1 in
  let h=lrrg_field_hex(b,tmp,11,tmp+512,32) in
  u<=0 || tn<=0 || n<=0 || h!=32 || session<=0 || (want>=0 && en!=want) || lrrg_setup(ctx,u,tn,v,session)!=1 ? 0 :
  let cache=lrrg_ctx(ctx,0),bar=lrrg_ctx(ctx,2),p=lrrg_ctx(ctx,3),r=lrrg_ctx(ctx,5),c=lrrg_ctx(ctx,6),wk=lrrg_ctx(ctx,7) in
  let slot=lsc_trusted(cache,uri,u) in
  slot<=0 || lsc_equal(slot+64,tmp+512,32)!=1 ? 0 :
  let old=buf_set_u64(r,0,1)+buf_set_u64(r+3072,0,1)+buf_set_u64(lrrg_ctx(ctx,4),0,1)+buf_set_u64(p+786432,0,1) in
  let rc=lrr_parse(c,r+(old&0),body,n) in
  (reject==1 && (rc==0 || lrr_get(r,0)!=0 || lar_get(r+3072,0)!=0)) ||
    (reject==0 && (rc!=0 || lrr_get(r,0)!=1)) ? 0 :
  lrrg_scenario(ctx,scenario,u,tn,v)!=1 ||
  s256f_digest_buf(cache,lsc_cache_bytes(),tmp+544)!=0 || s256f_digest_buf(bar,4096,tmp+576)!=0 ? 0 :
  let actual=reject==1 ? -3 : want in
  lrrg_check(ctx,actual,en,want>=0 ? want : 262144)!=1 ? 0 :
  want>=0 && (lrr_parse(c,r,body,n)!=0 || lrrg_check(ctx,-1,en,want-1)!=1 ||
    lrr_parse(c,r,body,n)!=0 || lrrg_check(ctx,want,en,want)!=1) ? 0 :
  lrrg_check(ctx,-3,en,262144)!=1 ? 0 :
  s256f_digest_buf(cache,lsc_cache_bytes(),tmp+608)!=0 || s256f_digest_buf(bar,4096,tmp+640)!=0 ? 0 :
  lsc_equal(tmp+544,tmp+608,32)==1 && lsc_equal(tmp+576,tmp+640,32)==1 ? 1 : 0;
/// Replay exact ordered fixture rows, fail closed on missing or incorrect rows.
effect(mmap) fn lrrg_rows_step(pos:int,i:int,b:int,n:int,ctx:int)->int =
  let t=lrrg_ctx(ctx,13) in pos>=n || buf_u64(t,2304)!=0 ? pos :
  let hi=lrrg_find(b,pos,n,10) in hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=buf_u64(t,2296) in id>=84 ? pos+(buf_set_u64(t,2304,id+1)&0) :
  let ok=lrrg_row(ctx,b,pos,hi,id) in
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);
/// Run complete local request/router fixture gate without live transport.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let cache=sys_mmap_rw(lsc_cache_bytes()),cw=sys_mmap_rw(lsc_work_bytes()),bar=sys_mmap_rw(4096),preview=sys_mmap_rw(lar_work_bytes()) in
  let t=sys_mmap_rw(2048),r=sys_mmap_rw(8192),c=sys_mmap_rw(98304),w=sys_mmap_rw(270336),uri=sys_mmap_rw(1024),token=sys_mmap_rw(393218) in
  let body=sys_mmap_rw(266240),exp=sys_mmap_rw(262144),out=sys_mmap_rw(262144),tmp=sys_mmap_rw(4096),e=sys_mmap_rw(4096),b=sys_mmap_rw(524289),rs=sys_mmap_rw(4096),ctx=sys_mmap_rw(4096) in
  cache<=0 || cw<=0 || bar<=0 || preview<=0 || t<=0 || r<=0 || c<=0 || w<=0 || uri<=0 || token<=0 || body<=0 || exp<=0 || out<=0 || tmp<=0 || e<=0 || b<=0 || rs<=0 || ctx<=0 ? sys_exit(201) :
  let z=buf_set_u64(ctx,0,cache)+buf_set_u64(ctx,8,cw)+buf_set_u64(ctx,16,bar)+buf_set_u64(ctx,24,preview)+
    buf_set_u64(ctx,32,t)+buf_set_u64(ctx,40,r)+buf_set_u64(ctx,48,c)+buf_set_u64(ctx,56,w)+buf_set_u64(ctx,64,uri)+
    buf_set_u64(ctx,72,token)+buf_set_u64(ctx,80,body)+buf_set_u64(ctx,88,exp)+buf_set_u64(ctx,96,out)+
    buf_set_u64(ctx,104,tmp)+buf_set_u64(ctx,112,e) in
  let n=lrrg_read(cli_argv_ptr(1),b,rs+(z&0)) in n<0 ? sys_exit(201) :
  let done=iterate(lrrg_rows_step,128,0,b,n,ctx) in buf_u64(tmp,2304)!=0 ? sys_exit(20+buf_u64(tmp,2304)) :
  done<n || buf_u64(tmp,2296)!=84 ? sys_exit(11) :
  let q=sys_write(1,"GS_LSP_ACTION_REQUEST_ROUTER=PASS_ROWS84_EXACT17_STALE_TAMPER44_REJECT\n",71) in sys_exit(q==71 ? 0 : 201);
