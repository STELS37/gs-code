import "tools/gs-lsp/lsp_jsonrpc_frame.gs"
import "std/sha256_fast_stream.gs"

// Bounded inert chunk reader using the canonical complete-frame header parser.
// Context 4096 bytes, caller-owned frame buffer 1049600 bytes; no I/O.
// Phases 0 header,1 body,2 ready,3 terminal failure,4 clean EOF.
// Slots: buffer,phase,header bytes,expected body,received body,error,
// acknowledged frames,total consumed,ready frame bytes. SHA+128, verify+160,
// canonical frame scratch +256. feed returns consumed prefix (<=65536);
// retain and replay only the unconsumed tail after explicit ready acknowledgement.
// No byte-pattern resynchronization after an incomplete or malformed header.

/// Read one reader-state word.
fn lsr_get(r:int,i:int)->int = buf_u64(r,i*8);
/// Store one reader-state word and preserve pointer for sequencing.
fn lsr_put(r:int,i:int,v:int)->int = r+(buf_set_u64(r,i*8,v)&0);
/// Initialize reader metadata without touching caller-owned input.
fn lsr_reset_step(acc:int,i:int,r:int)->int = acc+(lsr_put(r,i,0)&0);
/// Establish a fresh reader with its bounded caller-owned frame buffer.
fn lsr_init(r:int,buf:int)->int =
  r<=0 || buf<=0 ? 1 : let z=iterate(lsr_reset_step,16,0,r) in 0+(lsr_put(r+(z&0),0,buf)&0);
/// Transition permanently to terminal framing/identity failure.
fn lsr_fail(r:int,reason:int)->int = lsr_put(lsr_put(r,1,3),5,reason);
/// Detect a complete CRLF-terminated header using only already received bytes.
fn lsr_header_end(b:int,n:int)->int =
  n>=4 && buf_byte(b,n-4)==13 && buf_byte(b,n-3)==10 && buf_byte(b,n-2)==13 && buf_byte(b,n-1)==10 ? 1 : 0;
/// Validate a complete header with the existing exact frame parser, expecting absent body.
fn lsr_header_ready(r:int,n:int)->int =
  let f=r+256,b=lsr_get(r,0) in let rc=lrf_next(f,b,n,0) in
  rc==32 && lrf_get(f,8)==1 && lrf_get(f,4)==n && lrf_get(f,6)>0 && lrf_get(f,6)<=1048576 ?
    lsr_put(lsr_put(r,3,lrf_get(f,6)),1,1) :
    lsr_fail(r,rc==0 || rc==32 ? 31 : rc);
/// Consume one header byte; stop at bound, complete header or terminal error.
fn lsr_header_step(consumed:int,i:int,r:int,input:int)->int =
  lsr_get(r,1)!=0 ? consumed :
  let n=lsr_get(r,2),b=lsr_get(r,0) in
  n>=1024 ? consumed+(lsr_fail(r,33)&0) :
  let w=buf_set_byte(b,n,buf_byte(input,i)&255) in let q=lsr_put(r+(w&0),2,n+1) in
  let z=lsr_header_end(b,n+1)!=0 ? lsr_header_ready(q,n+1) : n+1==1024 ? lsr_fail(q,33) : q in
  consumed+1+(z&0);
/// Bind the exact complete frame bytes before exposing a ready descriptor.
effect(mmap) fn lsr_body_ready(r:int)->int =
  let n=lsr_get(r,2)+lsr_get(r,3),b=lsr_get(r,0) in
  s256f_digest_buf(b,n,r+128)!=0 ? lsr_fail(r,35) : lsr_put(lsr_put(r,8,n),1,2);
/// Consume a bounded body prefix directly into its exact contiguous frame location.
effect(mmap) fn lsr_body(r:int,input:int,n:int,consumed:int)->int =
  lsr_get(r,1)!=1 ? consumed :
  let have=lsr_get(r,4),want=lsr_get(r,3),remain=n-consumed in
  let take=remain<want-have ? remain : want-have in
  let w=take>0 ? buf_copy(lsr_get(r,0)+lsr_get(r,2)+have,input+consumed,take) : 0 in
  let q=lsr_put(r+(w&0),4,have+take) in
  let z=have+take==want ? lsr_body_ready(q) : q in consumed+take+(z&0);
/// Validate active reader metadata before any buffer write or digest access.
fn lsr_active_valid(r:int)->int =
  let phase=lsr_get(r,1),h=lsr_get(r,2),want=lsr_get(r,3),have=lsr_get(r,4) in
  lsr_get(r,0)<=0 || h<0 || h>1024 || want<0 || want>1048576 || have<0 || have>want ? 0 :
  phase==0 ? (h<1024 && want==0 && have==0 ? 1 : 0) :
  phase==1 ? (h>=4 && want>0 && have<want ? 1 : 0) :
  phase==2 ? (h>=4 && want>0 && have==want && lsr_get(r,8)==h+want ? 1 : 0) : 0;
/// Feed a bounded input chunk without consuming any tail beyond the first ready frame.
effect(mmap) fn lsr_feed(r:int,input:int,n:int)->int =
  r<=0 || n<0 || n>65536 || (n>0 && input<=0) ? -1 :
  lsr_get(r,1)<0 || lsr_get(r,1)>4 ? 0+(lsr_fail(r,35)&0) :
  n==0 || lsr_get(r,1)>=2 ? 0 :
  lsr_active_valid(r)!=1 ? 0+(lsr_fail(r,35)&0) :
  lsr_get(r,7)>9223372036854775807-n ? 0+(lsr_fail(r,33)&0) :
  let head=1024-lsr_get(r,2),steps=n<head ? n : head in
  let c=lsr_get(r,1)==0 ? iterate(lsr_header_step,steps,0,r,input) : 0 in
  let used=lsr_body(r,input,n,c) in
  used+(lsr_put(r,7,lsr_get(r,7)+used)&0);
/// Compare exact frame digest bytes with no prefix shortcut.
fn lsr_eq_step(ok:int,i:int,a:int,b:int)->int = ok!=0 && buf_byte(a,i)==buf_byte(b,i) ? 1 : 0;
/// Revalidate ready frame receipt; changed caller-owned buffer is terminal.
effect(mmap) fn lsr_ready_valid(r:int)->int =
  r<=0 || lsr_get(r,1)!=2 ? 0 :
  lsr_active_valid(r)!=1 ? 0+(lsr_fail(r,35)&0) :
  s256f_digest_buf(lsr_get(r,0),lsr_get(r,8),r+160)!=0 ||
    iterate(lsr_eq_step,32,1,r+128,r+160)!=1 ? 0+(lsr_fail(r,35)&0) : 1;
/// Acknowledge one validated complete frame, retaining only stream counters.
effect(mmap) fn lsr_ack(r:int)->int =
  r<=0 || lsr_get(r,1)!=2 || lsr_ready_valid(r)!=1 ? 1 :
  lsr_get(r,6)>=9223372036854775806 ? 1+(lsr_fail(r,33)&0) :
  let total=lsr_get(r,6)+1 in
  0+(lsr_put(lsr_put(lsr_put(lsr_put(lsr_put(lsr_put(r,1,0),2,0),3,0),4,0),8,0),6,total)&0);
/// Finalize exact EOF; pending ready frame must be dispatched first (status34).
fn lsr_finish(r:int)->int =
  r<=0 ? 33 : lsr_get(r,1)==3 ? lsr_get(r,5) :
  lsr_get(r,1)==4 ? 0 : lsr_get(r,1)==2 ? 34 :
  lsr_get(r,1)==0 && lsr_get(r,2)==0 ? 0+(lsr_put(r,1,4)&0) :
  32+(lsr_fail(r,32)&0);
