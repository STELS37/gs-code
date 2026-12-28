import "tools/gs-lsp/lsp_local_dispatch_profile.gs"

// Inert local multiplexing/order/capability and typed error conformance.
// No stdio server, editor mutation, file edit or executable action.

/// Read one bounded local fixture stream chunk.
effect(read,mmap) fn lmxg_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=131073 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=131073-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Read an exact complete bounded fixture file into caller memory.
effect(openat,read,close,mmap) fn lmxg_read(path:int,b:int,s:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in fd<0 ? -1 :
  let z=buf_set_u64(s,0,fd)+buf_set_u64(s,8,b)+buf_set_u64(s,16,0) in
  let n=iterate(lmxg_read_step,1024,0+(z&0),s) in let closed=sys_close(fd) in
  n>131072 || buf_u64(s,16)!=1 || closed!=0 ? -1 : n;
/// Find exact fixture delimiter within one bounded field.
fn lmxg_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter or exclusive end of fixture field.
fn lmxg_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lmxg_find_step,hi-lo,lo,b,hi,d);
/// Record exact field spans for the declared fixture column count.
fn lmxg_fields_step(pos:int,i:int,b:int,hi:int,t:int,count:int)->int =
  pos<0 ? -1 :
  let end=lmxg_find(b,pos,hi,9) in
  (i<count-1 && end>=hi) || (i==count-1 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one complete local hexadecimal byte.
fn lmxg_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded exact fixture hex bytes.
fn lmxg_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8) in
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(lmxg_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Parse exact signed decimal fixture value using overflow-proof positive magnitude.
fn lmxg_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>19 ? 0-9223372036854775807 :
  let v=iterate(law_i64_step,hi-p,0,b+p) in v<0 ? 0-9223372036854775807 : neg ? 0-v : v;
/// Read one local probe context pointer.
fn lmxg_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Assemble exact concatenated fixture frames once, with retained tail bytes.
fn lmxg_assemble_step(off:int,i:int,b:int,n:int,c:int)->int =
  let tmp=lmxg_ctx(c,6),stream=lmxg_ctx(c,8) in
  off>=n || buf_u64(tmp,2304)!=0 ? off :
  let hi=lmxg_find(b,off,n,10) in hi==off || buf_byte(b,off)==35 ? hi+1 :
  let id=buf_u64(tmp,2296),total=buf_u64(tmp,2288) in
  let end=iterate(lmxg_fields_step,20,off,b,hi,tmp,20) in
  end!=hi+1 || id>=33 || lmxg_num(b,tmp,0)!=id ? off+(buf_set_u64(tmp,2304,id+1)&0) :
  let size=lmxg_field_hex(b,tmp,2,stream+total,262144-total) in
  size<=0 ? off+(buf_set_u64(tmp,2304,id+1)&0) :
  let z=buf_set_u64(tmp,2296,id+1)+buf_set_u64(tmp,2288,total+size) in hi+1+(z&0);
/// Initialize a distinct inert replay session, reader and synchronization barrier.
fn lmxg_init(c:int)->int =
  let cache=lmxg_ctx(c,0),bar=lmxg_ctx(c,1),reader=lmxg_ctx(c,2),frame=lmxg_ctx(c,9) in
  let z=buf_set_u64(bar,0,0) in let q=lsc_init(cache,9223372036854775806+(z&0)) in
  lsb_init(bar,cache,9223372036854775806+(q&0))==0 && lsr_init(reader,frame)==0 ? 1 : 0;
/// Feed a bounded prefix under one deterministic chunk schedule.
effect(mmap) fn lmxg_feed_step(pos:int,i:int,c:int,mode:int)->int =
  let reader=lmxg_ctx(c,2),bar=lmxg_ctx(c,1),stream=lmxg_ctx(c,8),n=lmxg_ctx(c,10) in
  lsr_get(reader,1)>=2 || pos>=n ? pos :
  let chunk=mode==0 ? 1 : mode==1 ? 1+(i%7) : mode==2 ? 2048 : 65536 in
  let want=n-pos<chunk ? n-pos : chunk in let got=lsb_feed(bar,reader,stream+pos,want) in
  got<=0 || got>want ? pos : pos+got;
/// Check exact committed slot identity, authority and body bytes against fixture.
effect(mmap) fn lmxg_snapshot(c:int,b:int,tmp:int)->int =
  let cache=lmxg_ctx(c,0),bar=lmxg_ctx(c,1),uri=lmxg_ctx(c,7) in
  let u=lmxg_field_hex(b,tmp,18,uri,1024),h=lmxg_field_hex(b,tmp,19,tmp+512,32) in
  u<=0 || h!=32 ? 0 :
  let id=lsc_find(cache,uri,u),state=lmxg_num(b,tmp,12),auth=lmxg_num(b,tmp,16) in
  (lsb_authorized(bar,cache,uri,u)>0 ? 1 : 0)!=auth ? 0 :
  state==0 ? (id<0 ? 1 : 0) :
  id<0 ? 0 : let slot=lsc_slot(cache,id) in
  lsc_get(slot,0)!=state || lsc_get(slot,2)!=lmxg_num(b,tmp,13) || lsc_get(slot,3)!=lmxg_num(b,tmp,14) ||
  lsc_get(slot,4)!=lmxg_num(b,tmp,15) || lsc_equal(slot+64,tmp+512,32)!=1 ||
  s256f_digest_buf(slot+2048,lsc_get(slot,5),tmp+544)!=0 || lsc_equal(tmp+512,tmp+544,32)!=1 ? 0 : 1;
/// Replay one exact ordered frame with verified boundary, response and nonmutation.
effect(mmap) fn lmxg_replay_row(c:int,b:int,lo:int,hi:int,id:int,mode:int)->int =
  let tmp=lmxg_ctx(c,6),reader=lmxg_ctx(c,2),bar=lmxg_ctx(c,1),cache=lmxg_ctx(c,0),x=lmxg_ctx(c,3),prof=lmxg_ctx(c,4) in
  let end=iterate(lmxg_fields_step,20,lo,b,hi,tmp,20) in
  end!=hi+1 || lmxg_num(b,tmp,0)!=id || lsr_get(reader,6)!=id ? 0 :
  let start=buf_u64(tmp,2280),fbytes=(buf_u64(tmp,40)-buf_u64(tmp,32))/2 in
  let next=iterate(lmxg_feed_step,fbytes+1,start,c,mode) in
  next!=start+fbytes || lsr_get(reader,1)!=2 || lsr_get(reader,7)!=next ? 0 :
  let z=buf_set_u64(tmp,2280,next) in
  let status=lmxg_num(b,tmp,7),expected=lmxg_ctx(c,11),out=lmxg_ctx(c,12),cap=lmxg_num(b,tmp,6) in
  let en=status==2 || status==3 ? lmxg_field_hex(b,tmp,17,expected,262144) : 0 in
  let ss=lmxg_num(b,tmp,3),encoding=lmxg_num(b,tmp,4),flags=lmxg_num(b,tmp,5) in
  let policy=lmx_profile(prof,ss,encoding,flags) in
  let set=buf_set_u64(out,0,123456789)+buf_set_u64(out,8,987654321) in
  let req=status==2 || status==3 || status==6 in
  (req && (s256f_digest_buf(cache,lsc_cache_bytes(),tmp+576)!=0 || s256f_digest_buf(bar,4096,tmp+608)!=0)) ? 0 :
  let rc=lmx_dispatch(x,bar,reader,cache,prof,out,cap+((z+policy+set)&0)) in
  lmx_get(x,0)!=status || lmx_get(x,1)!=en || lmx_get(x,2)!=lmxg_num(b,tmp,8) ||
  lmx_get(x,3)!=lmxg_num(b,tmp,9) || lmx_get(x,4)!=id+1 || lmx_get(x,6)!=lmxg_num(b,tmp,11) ||
  lsb_get(bar,1)!=lmxg_num(b,tmp,10) || lsr_get(reader,6)!=id+1 || lsr_get(reader,1)!=0 ? 0 :
  (status==6 ? rc!= -1 : rc!=en) || (en>0 ? lsc_equal(out,expected,en)!=1 : buf_u64(out,0)!=123456789 || buf_u64(out,8)!=987654321) ? 0 :
  (req && (s256f_digest_buf(cache,lsc_cache_bytes(),tmp+640)!=0 || s256f_digest_buf(bar,4096,tmp+672)!=0 ||
    lsc_equal(tmp+576,tmp+640,32)!=1 || lsc_equal(tmp+608,tmp+672,32)!=1)) ? 0 :
  lmxg_snapshot(c,b,tmp)!=1 ? 0 :
  status!=2 && (lar_get(lmx_get(x,22),0)!=0 || buf_u64(lmx_get(x,21)+786432,0)!=0) ? 0 : 1;
/// Iterate the exact ordered corpus once under one chunk partition schedule.
effect(mmap) fn lmxg_replay_step(off:int,i:int,b:int,n:int,c:int,mode:int)->int =
  let tmp=lmxg_ctx(c,6) in off>=n || buf_u64(tmp,2304)!=0 ? off :
  let hi=lmxg_find(b,off,n,10) in hi==off || buf_byte(b,off)==35 ? hi+1 :
  let id=buf_u64(tmp,2296) in id>=33 ? off+(buf_set_u64(tmp,2304,id+1)&0) :
  let ok=lmxg_replay_row(c,b,off,hi,id,mode) in
  let z=buf_set_u64(tmp,2296,id+1)+buf_set_u64(tmp,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);
/// Reset ordered replay counters and verify exact stream finish.
effect(mmap) fn lmxg_replay(c:int,b:int,n:int,mode:int)->int =
  let tmp=lmxg_ctx(c,6),bar=lmxg_ctx(c,1),reader=lmxg_ctx(c,2) in
  let q=buf_set_u64(tmp,2280,0)+buf_set_u64(tmp,2296,0)+buf_set_u64(tmp,2304,0) in
  lmxg_init(c+(q&0))!=1 ? 99 :
  let done=iterate(lmxg_replay_step,128,0,b,n,c,mode) in
  buf_u64(tmp,2304)!=0 ? buf_u64(tmp,2304) :
  done<n || buf_u64(tmp,2296)!=33 || buf_u64(tmp,2280)!=lmxg_ctx(c,10) ||
    lsb_finish(bar,reader)!=0 || lsr_get(reader,1)!=4 ? 98 : 0;
/// Validate the complete explicit profile flag matrix for both typed methods.
fn lmxg_profile_step(ok:int,i:int,c:int)->int =
  ok==0 ? 0 : let p=lmxg_ctx(c,4),b=lmxg_ctx(c,1),cache=lmxg_ctx(c,0) in
  lmx_profile(p,9223372036854775806,16,i)!=0 ? 0 :
  lmx_policy(p,b,cache,1)!=((i&7)==7 ? 0 : 5) || lmx_policy(p,b,cache,2)!=(i==15 ? 0 : 5) ? 0 : 1;
/// Prove no default profile, wrong session or non-UTF16 encoding can authorize preview.
fn lmxg_profiles(c:int)->int =
  let p=lmxg_ctx(c,4),b=lmxg_ctx(c,1),cache=lmxg_ctx(c,0),s=9223372036854775806 in
  iterate(lmxg_profile_step,16,1,c)!=1 ||
  lmx_profile(p,s,8,15)!=0 || lmx_policy(p,b,cache,1)!=5 ||
  lmx_profile(p,s,32,15)!=0 || lmx_policy(p,b,cache,2)!=5 ||
  lmx_profile(p,s,16,16)!=1 || lmx_policy(p,b,cache,1)!=6 ||
  lmx_profile(p,s-1,16,15)!=0 || lmx_policy(p,b,cache,2)!=6 ||
  lmx_profile(p,s,7,15)!=1 || lmx_policy(p,b,cache,1)!=6 ? 0 : 1;
/// Exercise sticky terminal framing and ready-frame identity failures without resync.
effect(mmap) fn lmxg_terminal_cases(c:int)->int =
  let cache=lmxg_ctx(c,0),bar=lmxg_ctx(c,1),reader=lmxg_ctx(c,2),x=lmxg_ctx(c,3),prof=lmxg_ctx(c,4) in
  let stream=lmxg_ctx(c,8),frame=lmxg_ctx(c,9),out=lmxg_ctx(c,12),n=lmxg_ctx(c,10) in
  lmxg_init(c)!=1 || lsb_feed(bar,reader,stream,10)!=10 || lsb_finish(bar,reader)!=32 ||
  lsb_get(bar,2)!=1 || lsb_feed(bar,reader,stream,n)!=0 || lmx_dispatch(x,bar,reader,cache,prof,out,262144)!= -2 ||
  lmx_get(x,0)!=5 || lmx_get(x,1)!=0 || lsr_get(reader,6)!=0 ? 0 :
  lmxg_init(c)!=1 ? 0 :
  let used=lsb_feed(bar,reader,stream,n) in
  used<=0 || lsr_get(reader,1)!=2 ? 0 :
  let changed=buf_set_byte(frame,lsr_get(reader,2)+1,32) in
  lmx_dispatch(x,bar,reader,cache,prof,out,262144+(changed&0))!= -2 || lmx_get(x,0)!=5 ||
    lmx_get(x,1)!=0 || lsb_get(bar,2)!=1 || lsr_get(reader,6)!=0 ||
    lsb_feed(bar,reader,stream,n)!=0 ? 0 :
  lmxg_init(c)!=1 || lmx_dispatch(x,bar,reader,cache,prof,out,262144)!= -2 ||
    lmx_get(x,0)!=0 || lsb_get(bar,2)!=0 || lsr_get(reader,6)!=0 ? 0 :
  let corrupt=buf_set_byte(stream,0,88) in let used=lsb_feed(bar,reader,stream+(corrupt&0),n) in
  let restored=buf_set_byte(stream,0,67) in
  used<=0 || lsr_get(reader,1)!=3 || lsb_get(bar,2)!=1 ||
    lmx_dispatch(x,bar,reader,cache,prof,out,262144+(restored&0))!= -2 ||
    lmx_get(x,0)!=5 || lmx_get(x,1)!=0 || lsr_get(reader,6)!=0 ||
    lsb_feed(bar,reader,stream,n)!=0 ? 0 : 1;
/// Replay one independent exact typed error response golden or refusal.
effect(mmap) fn lmxg_error_row(c:int,b:int,lo:int,hi:int,id:int)->int =
  let tmp=lmxg_ctx(c,6),x=lmxg_ctx(c,3),r=lmx_get(x,16),parser=lmx_get(x,17),w=lmx_get(x,23),body=lmxg_ctx(c,9),out=lmxg_ctx(c,12),expected=lmxg_ctx(c,11) in
  let end=iterate(lmxg_fields_step,4,lo,b,hi,tmp,4) in
  end!=hi+1 || lmxg_num(b,tmp,0)!=id ? 0 :
  let missing=buf_u64(tmp,40)-buf_u64(tmp,32)==1 && buf_byte(b,buf_u64(tmp,32))==45 in
  let n=missing ? 0 : lmxg_field_hex(b,tmp,2,body,266240) in
  (missing ? 0 : (n<=0 || lrr_parse(parser,r,body,n)!=0 ? 1 : 0))!=0 ? 0 :
  let rp=missing ? 0 : r,kind=lmxg_num(b,tmp,1) in
  let none=buf_u64(tmp,56)-buf_u64(tmp,48)==1 && buf_byte(b,buf_u64(tmp,48))==45 in
  none ? (lmx_encode_error(rp,kind,out,262144,w)== -1 && law_finish(w)== -1 ? 1 : 0) :
  let en=lmxg_field_hex(b,tmp,3,expected,262144) in
  en<=0 || lmx_encode_error(rp,kind,out,en,w)!=en || lsc_equal(out,expected,en)!=1 ? 0 :
  lmx_encode_error(rp,kind,out,en-1,w)== -1 && law_finish(w)== -1 ? 1 : 0;
/// Iterate exact ordered error response fixtures.
effect(mmap) fn lmxg_errors_step(off:int,i:int,b:int,n:int,c:int)->int =
  let tmp=lmxg_ctx(c,6) in off>=n || buf_u64(tmp,2304)!=0 ? off :
  let hi=lmxg_find(b,off,n,10) in hi==off || buf_byte(b,off)==35 ? hi+1 :
  let id=buf_u64(tmp,2296) in id>=10 ? off+(buf_set_u64(tmp,2304,id+1)&0) :
  let ok=lmxg_error_row(c,b,off,hi,id) in
  let z=buf_set_u64(tmp,2296,id+1)+buf_set_u64(tmp,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);
/// Run inert local ordered dispatch, typed error and profile fixture gate.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=3 ? sys_exit(201) :
  let cache=sys_mmap_rw(lsc_cache_bytes()),bar=sys_mmap_rw(4096),reader=sys_mmap_rw(4096),x=sys_mmap_rw(4096),prof=sys_mmap_rw(4096),c=sys_mmap_rw(4096) in
  let tmp=sys_mmap_rw(4096),uri=sys_mmap_rw(1024),stream=sys_mmap_rw(262144),frame=sys_mmap_rw(1049600),expected=sys_mmap_rw(262144),out=sys_mmap_rw(262144) in
  let req=sys_mmap_rw(8192),rp=sys_mmap_rw(98304),dp=sys_mmap_rw(98304),f=sys_mmap_rw(4096),cw=sys_mmap_rw(lsc_work_bytes()),p=sys_mmap_rw(lar_work_bytes()) in
  let t=sys_mmap_rw(2048),rw=sys_mmap_rw(270336),stage=sys_mmap_rw(262144),b=sys_mmap_rw(131073),rs=sys_mmap_rw(4096) in
  cache<=0 || bar<=0 || reader<=0 || x<=0 || prof<=0 || c<=0 || tmp<=0 || uri<=0 || stream<=0 || frame<=0 || expected<=0 || out<=0 ||
    req<=0 || rp<=0 || dp<=0 || f<=0 || cw<=0 || p<=0 || t<=0 || rw<=0 || stage<=0 || b<=0 || rs<=0 ? sys_exit(201) :
  let a=buf_set_u64(c,0,cache)+buf_set_u64(c,8,bar)+buf_set_u64(c,16,reader)+buf_set_u64(c,24,x)+buf_set_u64(c,32,prof)+
    buf_set_u64(c,40,c)+buf_set_u64(c,48,tmp)+buf_set_u64(c,56,uri)+buf_set_u64(c,64,stream)+buf_set_u64(c,72,frame)+
    buf_set_u64(c,88,expected)+buf_set_u64(c,96,out) in
  let z=buf_set_u64(x,128,req)+buf_set_u64(x,136,rp)+buf_set_u64(x,144,dp)+buf_set_u64(x,152,f)+buf_set_u64(x,160,cw)+
    buf_set_u64(x,168,p)+buf_set_u64(x,176,t)+buf_set_u64(x,184,rw)+buf_set_u64(x,192,stage) in
  let n=lmxg_read(cli_argv_ptr(1),b,rs+((a+z)&0)) in n<0 ? sys_exit(201) :
  let done=iterate(lmxg_assemble_step,128,0,b,n,c) in
  buf_u64(tmp,2304)!=0 ? sys_exit(90+buf_u64(tmp,2304)) : done<n || buf_u64(tmp,2296)!=33 ? sys_exit(11) :
  let set=buf_set_u64(c,80,buf_u64(tmp,2288)) in
  let k0=lmxg_replay(c+(set&0),b,n,0) in k0!=0 ? sys_exit(20+k0) :
  let k1=lmxg_replay(c,b,n,1) in k1!=0 ? sys_exit(20+k1) :
  let k2=lmxg_replay(c,b,n,2) in k2!=0 ? sys_exit(20+k2) :
  let k3=lmxg_replay(c,b,n,3) in k3!=0 ? sys_exit(20+k3) :
  lmxg_profiles(c)!=1 ? sys_exit(60) : lmxg_terminal_cases(c)!=1 ? sys_exit(61) :
  let reset=buf_set_u64(tmp,2296,0)+buf_set_u64(tmp,2304,0) in
  let m=lmxg_read(cli_argv_ptr(2),b,rs+(reset&0)) in m<0 ? sys_exit(201) :
  let fin=iterate(lmxg_errors_step,32,0,b,m,c) in
  buf_u64(tmp,2304)!=0 ? sys_exit(70+buf_u64(tmp,2304)) : fin<m || buf_u64(tmp,2296)!=10 ? sys_exit(12) :
  let outn=sys_write(1,"GS_LSP_LOCAL_DISPATCH=PASS_ORDER33_PARTITIONS4_PROFILE16_ERROR10_TERMINAL3_PENDING\n",83) in sys_exit(outn==83 ? 0 : 201);
