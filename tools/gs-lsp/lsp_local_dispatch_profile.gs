import "tools/gs-lsp/lsp_action_request_router.gs"

// Inert ordered local frame dispatch and typed error response projection.
// No syscalls except existing mmap compute; no stdio/server/editor adapters.
// Profile 64 bytes: schema,session,position encoding(8/16/32),feature flags.
// Flags: literal=1,disabled=2,data=4,resolve=8; only UTF16 supported.
// No capability is inferred from missing/unknown values. Profile is supplied
// by trusted local fixture, NOT a live initialize/capability parser.
// Dispatcher context 4096 bytes: kind/status,response length,route rc,error code,
// ack count,parse status,doc cache rc. Caller-owned distinct pointers at slots
// 16=request token8192,17=request parser98304,18=doc parser98304,
// 19=frame scratch4096,20=cache work,21=preview,22=output ticket2048,
// 23=router work270336,24=stage262144. No partial publication.
// Unclassifiable typed frame remains uncertain (existing document barrier);
// no reliable request id is guessed and no response is emitted. Full generic
// JSON-RPC classification / initialize/cancellation/live ordering remain open.

/// Read one caller-owned local dispatcher context slot.
fn lmx_get(x:int,i:int)->int = buf_u64(x,i*8);
/// Store one dispatcher context slot with pointer-safe sequencing.
fn lmx_put(x:int,i:int,v:int)->int = x+(buf_set_u64(x,i*8,v)&0);
/// Set an explicit local versioned capability profile without inferred defaults.
fn lmx_profile(p:int,session:int,encoding:int,flags:int)->int =
  p<=0 ? 1 : let q=lmx_put(p,0,0) in
  session<=0 || (encoding!=8 && encoding!=16 && encoding!=32) || flags<0 || flags>15 ? 1 :
  0+(lmx_put(lmx_put(lmx_put(lmx_put(q,1,session),2,encoding),3,flags),0,1)&0);
/// Determine local capability policy using exact active session and explicit flags.
fn lmx_policy(p:int,bar:int,cache:int,method:int)->int =
  p<=0 || bar<=0 || cache<=0 || lsb_valid(bar,cache)!=1 || lmx_get(p,0)!=1 || lmx_get(p,1)<=0 || lmx_get(p,1)!=lsb_get(bar,0) ||
    lmx_get(p,1)!=lsc_get(cache,2) ? 6 :
  let flags=lmx_get(p,3),encoding=lmx_get(p,2),required=method==1 ? 7 : 15 in
  (method!=1 && method!=2) || flags<0 || flags>15 || encoding!=16 || (flags&required)!=required ? 5 : 0;
/// Return exact reserved JSON-RPC/LSP error code for local typed outcomes.
fn lmx_error_code(kind:int)->int =
  kind==1 ? 0-32801 : kind==2 || kind==5 ? 0-32602 :
  kind==3 ? 0-32600 : kind==4 ? 0-32603 : kind==6 ? 0-32002 : 0;
/// Append one fixed canonical JSON error envelope literal.
fn lmx_error_prefix(w:int)->int =
  let z=buf_set_u64(w+512,0,8102660104549704315)+buf_set_u64(w+512,8,2463519789029139043)+buf_set_u64(w+512,16,63919387910700) in law_append(w+(z&0),w+512,22);
/// Append one fixed canonical JSON error envelope literal.
fn lmx_error_middle(w:int)->int =
  let z=buf_set_u64(w+512,0,2482168881970749996)+buf_set_u64(w+512,8,2478497599504677690)+buf_set_u64(w+512,16,58) in law_append(w+(z&0),w+512,17);
/// Append one fixed canonical JSON error envelope literal.
fn lmx_error_message(w:int)->int =
  let z=buf_set_u64(w+512,0,7449362198107595308)+buf_set_u64(w+512,8,3809893) in law_append(w+(z&0),w+512,11);
/// Append one fixed canonical JSON error envelope literal.
fn lmx_msg_content(w:int)->int =
  let z=buf_set_u64(w+512,0,8389754706581209890)+buf_set_u64(w+512,8,7307484473227963680)+buf_set_u64(w+512,16,8804) in law_append(w+(z&0),w+512,18);
/// Append one fixed canonical JSON error envelope literal.
fn lmx_msg_params(w:int)->int =
  let z=buf_set_u64(w+512,0,7235433442201979170)+buf_set_u64(w+512,8,2482448084909518880) in law_append(w+(z&0),w+512,16);
/// Append one fixed canonical JSON error envelope literal.
fn lmx_msg_request(w:int)->int =
  let z=buf_set_u64(w+512,0,7235433442201979170)+buf_set_u64(w+512,8,8391162085809410592)+buf_set_u64(w+512,16,34) in law_append(w+(z&0),w+512,17);
/// Append one fixed canonical JSON error envelope literal.
fn lmx_msg_internal(w:int)->int =
  let z=buf_set_u64(w+512,0,7020674649187830050)+buf_set_u64(w+512,8,2482168881970749548) in law_append(w+(z&0),w+512,16);
/// Append one fixed canonical JSON error envelope literal.
fn lmx_msg_profile(w:int)->int =
  let z=buf_set_u64(w+512,0,8030041785351689506)+buf_set_u64(w+512,8,7165064418548872306)+buf_set_u64(w+512,16,7954880231060302945)+buf_set_u64(w+512,24,7811887657498189940)+buf_set_u64(w+512,32,8805) in law_append(w+(z&0),w+512,34);
/// Append one fixed canonical JSON error envelope literal.
fn lmx_msg_init(w:int)->int =
  let z=buf_set_u64(w+512,0,2338042715958498082)+buf_set_u64(w+512,8,8388357178749382510)+buf_set_u64(w+512,16,2478217271389741417) in law_append(w+(z&0),w+512,24);
/// Select only fixed safe message text for a known typed error code.
fn lmx_error_text(w:int,kind:int)->int =
  kind==1 ? lmx_msg_content(w) : kind==2 ? lmx_msg_params(w) :
  kind==3 ? lmx_msg_request(w) : kind==4 ? lmx_msg_internal(w) :
  kind==5 ? lmx_msg_profile(w) : kind==6 ? lmx_msg_init(w) : law_fail(w);
/// Canonically echo only a typed reliable request ID, otherwise explicit null.
effect(mmap) fn lmx_error_id(w:int,r:int)->int =
  r==0 ? (let z=buf_set_u64(w+512,0,1819047278) in law_append(w+(z&0),w+512,4)) :
  let kind=lrr_get(r,2),value=lrr_get(r,3) in
  kind==1 && value>=0-2147483648 && value<=2147483647 ? law_decimal(w,value) :
  kind==2 && value>=0 && value<=1024 && lsm_validate_utf8(r+512,value,w+1536)==1 ? law_string(w,r+512,value) : law_fail(w);
/// Serialize one complete typed local error response, never result or arbitrary message.
effect(mmap) fn lmx_encode_error(r:int,kind:int,out:int,cap:int,w:int)->int =
  w<=0 ? -1 : let a=law_init(w,out,cap) in let code=lmx_error_code(kind) in
  code==0 || (r==0 && kind!=3 && kind!=4) || r<0 ? -1+(law_fail(a)&0) :
  let b=lmx_error_id(lmx_error_prefix(a),r) in
  let c=law_decimal(lmx_error_middle(b),code) in
  let d=lmx_error_text(lmx_error_message(c),kind) in law_finish(law_byte(law_byte(d,125),125));
/// Invalidate an unpublished request token without routing or exporting an action.
fn lmx_consume(r:int)->int =
  let z=buf_set_u64(r,0,0)+buf_set_u64(r+5120,0,0)+buf_set_u64(r+5120,8,0)+
    buf_set_u64(r+5120,16,0)+buf_set_u64(r+5120,24,0) in z&0;
/// Reset only published local dispatcher outcome, never live reader or cache.
fn lmx_reset(x:int)->int =
  lmx_put(lmx_put(lmx_put(lmx_put(lmx_put(lmx_put(lmx_put(x,0,0),1,0),2,0),3,0),4,0),5,0),6,0);
/// Check exact local context pointer contract before any dispatch.
fn lmx_ptr_step(ok:int,i:int,x:int)->int = ok!=0 && lmx_get(x,16+i)>0 ? 1 : 0;
/// Record reader acknowledgement exactly once at a consumed response boundary.
fn lmx_record_ack(x:int,reader:int)->int = lmx_put(x,4,lsr_get(reader,6));
/// Mark terminal transport outcome and suppress all response publication.
fn lmx_terminal(x:int,bar:int,reader:int,reason:int)->int =
  let z=lsb_sync_reader(bar,reader) in
  let q=lmx_put(lmx_put(lmx_put(lmx_record_ack(x,reader),0,5),1,0),5,reason) in (q+z)&0;
/// Publish complete staged response only after exact frame acknowledgement.
effect(mmap) fn lmx_publish(x:int,bar:int,reader:int,cache:int,out:int,cap:int,n:int,status:int)->int =
  let t=lmx_get(x,22),p=lmx_get(x,21),stage=lmx_get(x,24) in
  lsb_ack(bar,reader)!=1 ? -2+(lmx_terminal(x,bar,reader,lsr_get(reader,5))&0)+(lar_drop(p,t)&0) :
  let q=lmx_record_ack(x,reader) in
  n<0 || n>262144 || cap<0 || cap>262144 || n>cap || (n>0 && out<=0) ?
    -1+(lmx_put(lmx_put(q,0,6),1,0)&0)+(lar_drop(p,t)&0) :
  status==2 && lar_get(t,0)==1 && lar_preview_valid(bar,cache,t,p)!=1 ?
    -2+(lmx_put(lmx_put(q,0,6),1,0)&0)+(lar_drop(p,t)&0) :
  let z=n>0 ? buf_copy(out,stage,n) : 0 in
  n+(lmx_put(lmx_put(q+(z&0),0,status),1,n)&0);
/// Map exact router failure to a bounded typed response class.
fn lmx_route_error(rc:int)->int =
  rc== -2 ? 1 : rc== -4 ? 2 : rc== -3 ? 3 : 4;
/// Serialize typed request error and consume its single-use ready record.
effect(mmap) fn lmx_request_error(x:int,bar:int,reader:int,cache:int,out:int,cap:int,kind:int)->int =
  let r=lmx_get(x,16),t=lmx_get(x,22),p=lmx_get(x,21),w=lmx_get(x,23),stage=lmx_get(x,24) in
  let z=lmx_consume(r)+lar_drop(p,t) in
  let n=lmx_encode_error(kind==3 ? 0 : r,kind,stage,262144,w+(z&0)) in
  let q=lmx_put(x,3,lmx_error_code(kind)) in lmx_publish(q,bar,reader,cache,out,cap,n,3);
/// Route one well-typed request without changing document authority generation.
effect(mmap) fn lmx_request(x:int,bar:int,reader:int,cache:int,profile:int,out:int,cap:int)->int =
  let r=lmx_get(x,16),p=lmx_get(x,21),t=lmx_get(x,22),w=lmx_get(x,23),stage=lmx_get(x,24) in
  let kind=lmx_policy(profile,bar,cache,lrr_get(r,1)) in kind!=0 ?
    lmx_request_error(x,bar,reader,cache,out,cap,kind) :
  let n=lrr_route(r,bar,cache,p,t,stage,262144,w) in let q=lmx_put(x,2,n) in
  n<0 ? lmx_request_error(q,bar,reader,cache,out,cap,lmx_route_error(n)) :
  lmx_publish(q,bar,reader,cache,out,cap,n,2);
/// Dispatch nonrequest frames through existing exact document authority barrier.
effect(mmap) fn lmx_document(x:int,bar:int,reader:int,cache:int)->int =
  let ok=lsb_dispatch(bar,reader,lmx_get(x,18),lmx_get(x,19),cache,lmx_get(x,20)) in
  ok!=1 ? -2+(lmx_terminal(x,bar,reader,lsr_get(reader,5))&0) :
  let q=lmx_put(lmx_put(lmx_record_ack(x,reader),5,lsb_get(bar,5)),6,lsb_get(bar,6)) in
  0+(lmx_put(q,0,lsb_get(bar,5)==0 ? 1 : 4)&0);
/// Dispatch one exact complete inert frame in local reader order; no live I/O.
effect(mmap) fn lmx_dispatch(x:int,bar:int,reader:int,cache:int,profile:int,out:int,cap:int)->int =
  x<=0 || bar<=0 || reader<=0 || cache<=0 ? -2 :
  let q=lmx_reset(x) in iterate(lmx_ptr_step,9,1,q)!=1 ? -2 :
  let drop=lar_drop(lmx_get(q,21),lmx_get(q,22)) in
  lsb_valid(bar,cache)!=1 || lsr_get(reader,1)==3 ? -2+(lmx_terminal(q+(drop&0),bar,reader,lsr_get(reader,5))&0) :
  lsr_get(reader,1)!=2 ? -2+(drop&0) :
  lsr_ready_valid(reader)!=1 ? -2+(lmx_terminal(q,bar,reader,lsr_get(reader,5))&0) :
  let f=lmx_get(q,19),fr=lrf_single(f,lsr_get(reader,0),lsr_get(reader,8)) in
  fr!=0 ? -2+(lmx_terminal(q+(lsb_terminal(bar,fr)&0),bar,reader,fr)&0) :
  let r=lmx_get(q,16),pr=lrr_parse(lmx_get(q,17),r,lrf_get(f,0),lrf_get(f,1)) in
  pr==0 ? lmx_request(q,bar,reader,cache,profile,out,cap) :
  lmx_document(lmx_put(q,5,pr),bar,reader,cache);
