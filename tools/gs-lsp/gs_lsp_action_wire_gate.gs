import "tools/gs-lsp/lsp_action_wire.gs"

// Exact local disabled action wire conformance with independent JSON goldens.
// Positive tickets include >JS-safe identity strings; negative schema/transport
// fixtures are inert input only. No server/editor writes or executable action.

/// Read one bounded local fixture stream chunk.
effect(read,mmap) fn lwg_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=131073 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=131073-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Read an exact complete bounded fixture file into caller memory.
effect(openat,read,close,mmap) fn lwg_read(path:int,b:int,s:int)->int =
  let fd=sys_openat(0-100,path,655360,0) in fd<0 ? -1 :
  let z=buf_set_u64(s,0,fd)+buf_set_u64(s,8,b)+buf_set_u64(s,16,0) in
  let n=iterate(lwg_read_step,512,0+(z&0),s) in let closed=sys_close(fd) in
  n>131072 || buf_u64(s,16)!=1 || closed!=0 ? -1 : n;
/// Find exact fixture delimiter within one bounded field.
fn lwg_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter or exclusive end of fixture field.
fn lwg_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lwg_find_step,hi-lo,lo,b,hi,d);
/// Record exact field spans for the declared fixture column count.
fn lwg_fields_step(pos:int,i:int,b:int,hi:int,t:int,count:int)->int =
  pos<0 ? -1 :
  let end=lwg_find(b,pos,hi,9) in
  (i<count-1 && end>=hi) || (i==count-1 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one complete local hexadecimal byte.
fn lwg_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded exact fixture hex bytes.
fn lwg_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8) in
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(lwg_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Parse exact signed decimal fixture value using overflow-proof positive magnitude.
fn lwg_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>19 ? 0-9223372036854775807 :
  let v=iterate(law_i64_step,hi-p,0,b+p) in v<0 ? 0-9223372036854775807 : neg ? 0-v : v;
/// Read one local probe context pointer.
fn lwg_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Check exact typed ticket JSON bytes, exact-cap success and cap-minus-one refusal.
effect(mmap) fn lwg_ticket_encode(ctx:int,t:int,n:int,expected:int)->int =
  let out=lwg_ctx(ctx,14),w=lwg_ctx(ctx,7) in
  n<=0 || law_encode_ticket(t,out,n,w)!=n || lsc_equal(out,expected,n)!=1 ? 0 :
  law_encode_ticket(t,out,n-1,w)== -1 && law_finish(w)== -1 ? 1 : 0;
/// Check complete disabled action bytes and no authoritative partial result.
effect(mmap) fn lwg_action_encode(ctx:int,t:int,n:int,expected:int)->int =
  let out=lwg_ctx(ctx,14),w=lwg_ctx(ctx,7),bar=lwg_ctx(ctx,2),cache=lwg_ctx(ctx,0),p=lwg_ctx(ctx,3) in
  n<=0 || law_encode_action(bar,cache,t,p,out,n,w)!=n || lsc_equal(out,expected,n)!=1 ? 0 :
  law_encode_action(bar,cache,t,p,out,n-1,w)!= -1 || law_finish(w)!= -1 ? 0 :
  law_encode_action(bar,cache,t,p,out,n,w)==n && lsc_equal(out,expected,n)==1 ? 1 : 0;
/// Decode exact canonical/alternate ticket and recompute candidate against current authority.
effect(mmap) fn lwg_roundtrip(ctx:int,t:int,canonical:int,n:int,alternate:int,m:int)->int =
  let decoded=lwg_ctx(ctx,5),parser=lwg_ctx(ctx,8),out=lwg_ctx(ctx,6),preview=lwg_ctx(ctx,3) in
  law_decode_ticket(parser,canonical,n,decoded)!=0 || lar_ticket_equal(t,decoded)!=1 ? 0 :
  law_decode_ticket(parser,alternate,m,decoded)!=0 || lar_ticket_equal(t,decoded)!=1 ? 0 :
  let rc=lar_resolve(lwg_ctx(ctx,2),lwg_ctx(ctx,0),decoded,preview,out) in
  rc==17 && lar_ticket_equal(t,out)==1 ? 1 : 0;
/// Prove exact decimal-string fidelity for high epoch/generation and stale wire resolve.
effect(mmap) fn lwg_precision_stale(ctx:int,t:int,token:int,tn:int,uri:int,u:int,v:int)->int =
  let bad=lwg_ctx(ctx,17),decoded=lwg_ctx(ctx,5),out=lwg_ctx(ctx,6),wire=lwg_ctx(ctx,14),writer=lwg_ctx(ctx,7),parser=lwg_ctx(ctx,8) in
  let cache=lwg_ctx(ctx,0),bar=lwg_ctx(ctx,2),preview=lwg_ctx(ctx,3),cw=lwg_ctx(ctx,1) in
  let broken=buf_copy(bad,t,2048) in let nul=buf_set_byte(bad+256+(broken&0),0,0) in
  law_encode_ticket(bad+(nul&0),wire,16384,writer)!= -1 || law_finish(writer)!= -1 ? 0 :
  let copy=buf_copy(bad,t,2048) in let z=buf_set_u64(bad,16,9223372036854775807)+buf_set_u64(bad,24,9007199254740995) in
  let n=law_encode_ticket(bad+(copy&0)+(z&0),wire,16384,writer) in
  n<=0 || law_decode_ticket(parser,wire,n,decoded)!=0 || lar_ticket_equal(bad,decoded)!=1 ||
    lar_resolve(bar,cache,decoded,preview,out)!=19 || lar_get(out,0)!=0 ? 0 :
  let restored=lar_resolve(bar,cache,t,preview,out) in restored!=17 ? 0 :
  let e=lwg_ctx(ctx,18) in
  let event=buf_set_u64(e,0,0)+buf_set_u64(e,8,token)+buf_set_u64(e,16,tn) in
  let changed=lsc_change(cache,uri,u,v+1,e,1,cw+(event&0)) in
  changed!=0 || lsb_mark(bar,cache,uri,u)!=1 ? 0 :
  law_encode_action(bar,cache,t,preview,wire,262144,writer)!= -2 || law_finish(writer)!= -1 ? 0 :
  lar_resolve(bar,cache,t,preview,out)!=19 || lar_get(out,0)!=0 || buf_u64(preview+786432,0)!=0 ? 0 :
  let latest=lar_offer(bar,cache,uri,u,v+1,lwg_ctx(ctx,15),preview,t) in
  latest!=17 ? 0 :
  let wire_n=law_encode_ticket(t,wire,16384,writer) in
  wire_n<=0 || law_decode_ticket(parser,wire,wire_n,decoded)!=0 || lar_ticket_equal(t,decoded)!=1 ? 0 :
  let lost=lsb_uncertain(bar,4) in
  law_encode_action(bar+(lost&0),cache,t,preview,wire,262144,writer)!= -2 || law_finish(writer)!= -1 ? 0 :
  lar_resolve(bar,cache,decoded,preview,out)==19 && lar_get(out,0)==0 ? 1 : 0;
/// Replay one exact positive ticket/action fixture and prove source unchanged.
effect(mmap) fn lwg_positive(ctx:int,b:int,lo:int,hi:int,id:int)->int =
  let tmp=lwg_ctx(ctx,16),uri=lwg_ctx(ctx,9),token=lwg_ctx(ctx,10),sel=lwg_ctx(ctx,15),ticket=lwg_ctx(ctx,4) in
  let end=iterate(lwg_fields_step,13,lo,b,hi,tmp,13) in
  end!=hi+1 || lwg_num(b,tmp,0)!=id ? 0 :
  let session=lwg_num(b,tmp,2),v=lwg_num(b,tmp,3),u=lwg_field_hex(b,tmp,4,uri,1024),tn=lwg_field_hex(b,tmp,5,token,393218) in
  let tj=lwg_field_hex(b,tmp,10,lwg_ctx(ctx,11),16384),alt=lwg_field_hex(b,tmp,11,lwg_ctx(ctx,12),16384) in
  let act=lwg_field_hex(b,tmp,12,lwg_ctx(ctx,13),262144) in
  session<=0 || u<=0 || tn<2 || tj<=0 || alt<=0 || act<=0 ? 0 :
  let c=lwg_ctx(ctx,0),bar=lwg_ctx(ctx,2),cw=lwg_ctx(ctx,1),preview=lwg_ctx(ctx,3) in
  let init=lsc_init(c,session) in let bs=lsb_init(bar,c,session+(init&0)) in
  let opened=lsc_open(c,uri,u,v,token,tn,cw+(bs&0)) in
  opened!=0 || lsb_mark(bar,c,uri,u)!=1 ? 0 :
  let z=buf_set_u64(sel,0,lwg_num(b,tmp,6))+buf_set_u64(sel,8,lwg_num(b,tmp,7))+
    buf_set_u64(sel,16,lwg_num(b,tmp,8))+buf_set_u64(sel,24,lwg_num(b,tmp,9)) in
  let offer=lar_offer(bar,c,uri,u,v,sel,preview,ticket+(z&0)) in
  offer!=17 || lwg_ticket_encode(ctx,ticket,tj,lwg_ctx(ctx,11))!=1 ||
    lwg_roundtrip(ctx,ticket,lwg_ctx(ctx,11),tj,lwg_ctx(ctx,12),alt)!=1 ||
    lwg_action_encode(ctx,lwg_ctx(ctx,6),act,lwg_ctx(ctx,13))!=1 ? 0 :
  let slot=lsc_trusted(c,uri,u) in
  slot<=0 || s256f_digest_buf(slot+2048,lsc_get(slot,5),tmp+1024)!=0 || lsc_equal(tmp+1024,ticket+128,32)!=1 ? 0 :
  id==0 ? lwg_precision_stale(ctx,ticket,token,tn,uri,u,v) : 1;
/// Replay one exact negative ticket fixture and ensure no stale schema publication.
effect(mmap) fn lwg_negative(ctx:int,b:int,lo:int,hi:int,id:int)->int =
  let tmp=lwg_ctx(ctx,16),wire=lwg_ctx(ctx,14),decoded=lwg_ctx(ctx,5) in
  let end=iterate(lwg_fields_step,4,lo,b,hi,tmp,4) in
  end!=hi+1 || lwg_num(b,tmp,0)!=id ? 0 :
  let n=lwg_field_hex(b,tmp,2,wire,262144),want=lwg_num(b,tmp,3) in
  n<=0 ? 0 :
  let old=buf_set_u64(decoded,0,1) in let rc=law_decode_ticket(lwg_ctx(ctx,8),wire,n,decoded+(old&0)) in
  rc==want && lar_get(decoded,0)==0 ? 1 : 0;
/// Replay bounded fixture rows of one declared positive/negative corpus.
effect(mmap) fn lwg_rows_step(pos:int,i:int,b:int,n:int,ctx:int,mode:int)->int =
  let t=lwg_ctx(ctx,16) in
  pos>=n || buf_u64(t,2304)!=0 ? pos :
  let hi=lwg_find(b,pos,n,10) in hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=buf_u64(t,2296),max=mode==0 ? 13 : 34 in
  id>=max ? pos+(buf_set_u64(t,2304,id+1)&0) :
  let ok=mode==0 ? lwg_positive(ctx,b,pos,hi,id) : lwg_negative(ctx,b,pos,hi,id) in
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);
/// Run exact local disabled result/ticket wire fixture gate.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=3 ? sys_exit(201) :
  let cache=sys_mmap_rw(lsc_cache_bytes()),cw=sys_mmap_rw(lsc_work_bytes()),bar=sys_mmap_rw(4096),p=sys_mmap_rw(lar_work_bytes()) in
  let t=sys_mmap_rw(2048),decode=sys_mmap_rw(2048),resolved=sys_mmap_rw(2048),writer=sys_mmap_rw(4096),parser=sys_mmap_rw(98304) in
  let uri=sys_mmap_rw(4096),token=sys_mmap_rw(393218),tj=sys_mmap_rw(16384),alt=sys_mmap_rw(16384),action=sys_mmap_rw(262144),wire=sys_mmap_rw(262144) in
  let sel=sys_mmap_rw(4096),tmp=sys_mmap_rw(4096),bad=sys_mmap_rw(2048),e=sys_mmap_rw(4096),ctx=sys_mmap_rw(4096),b=sys_mmap_rw(131073),rs=sys_mmap_rw(4096) in
  cache<=0 || cw<=0 || bar<=0 || p<=0 || t<=0 || decode<=0 || resolved<=0 || writer<=0 || parser<=0 || uri<=0 ||
    token<=0 || tj<=0 || alt<=0 || action<=0 || wire<=0 || sel<=0 || tmp<=0 || bad<=0 || e<=0 || ctx<=0 || b<=0 || rs<=0 ? sys_exit(201) :
  let z=buf_set_u64(ctx,0,cache)+buf_set_u64(ctx,8,cw)+buf_set_u64(ctx,16,bar)+buf_set_u64(ctx,24,p)+
    buf_set_u64(ctx,32,t)+buf_set_u64(ctx,40,decode)+buf_set_u64(ctx,48,resolved)+buf_set_u64(ctx,56,writer)+
    buf_set_u64(ctx,64,parser)+buf_set_u64(ctx,72,uri)+buf_set_u64(ctx,80,token)+buf_set_u64(ctx,88,tj)+
    buf_set_u64(ctx,96,alt)+buf_set_u64(ctx,104,action)+buf_set_u64(ctx,112,wire)+buf_set_u64(ctx,120,sel)+
    buf_set_u64(ctx,128,tmp)+buf_set_u64(ctx,136,bad)+buf_set_u64(ctx,144,e) in
  let n=lwg_read(cli_argv_ptr(1),b,rs+(z&0)) in n<0 ? sys_exit(201) :
  let a=iterate(lwg_rows_step,128,0,b,n,ctx,0) in
  buf_u64(tmp,2304)!=0 ? sys_exit(20+buf_u64(tmp,2304)) :
  a<n || buf_u64(tmp,2296)!=13 ? sys_exit(11) :
  let clear=buf_set_u64(tmp,2296,0)+buf_set_u64(tmp,2304,0) in
  let m=lwg_read(cli_argv_ptr(2),b,rs+(clear&0)) in m<0 ? sys_exit(201) :
  let q=iterate(lwg_rows_step,128,0,b,m,ctx,1) in
  buf_u64(tmp,2304)!=0 ? sys_exit(60+buf_u64(tmp,2304)) :
  q<m || buf_u64(tmp,2296)!=34 ? sys_exit(12) :
  let out=sys_write(1,"GS_LSP_ACTION_WIRE=PASS_GOLDEN13_NEGATIVE34_I64_CAPACITY_STALE_DISABLED\n",72) in sys_exit(out==72 ? 0 : 201);
