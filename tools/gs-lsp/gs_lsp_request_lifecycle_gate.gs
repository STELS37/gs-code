import "tools/gs-lsp/lsp_local_request_lifecycle.gs"

// Pure local ordered fixture gate. One original first region owner1080000,
// immutable second corpus. No server/editor or automatic response transport.

/// Read fixture-gate metadata above lifecycle storage.
fn lzg_get(w:ints,i:int)->int = ints_get(w,917000+i,0);
/// Store fixture-gate metadata in the same first owner.
fn lzg_put(w:ints,i:int,v:int)->ints = ints_set(w,917000+i,v);
/// Record exact failed row and reason without passing receipt.
fn lzg_fail(w:ints,row:int,kind:int)->ints = lzg_put(w,1,2000+row*10+kind);
/// Map one snapshot index to the authoritative correlation/lifecycle region.
fn lzg_source(i:int)->int = i<16672 ? 768000+i : 785000+i-16672;
/// Snapshot exact bounded lifecycle and ID ledger words before each event.
fn lzg_snapshot_step(w:ints,i:int)->ints = ints_set(w,920000+i,ints_get(w,lzg_source(i),0));
/// Require unchanged authoritative words except explicit last outcome/order fields.
fn lzg_noop_step(ok:int,i:int,w:ints)->int =
  ok!=0 && ((i>=4 && i<=6) || (i>=16675 && i<=16680) ||
    ints_get(w,lzg_source(i),0)==ints_get(w,920000+i,0)) ? 1 : 0;
/// Identify local outcomes that may consume order but never alter admitted rows.
fn lzg_noop(rc:int)->int =
  rc==3 || rc==4 || rc==5 || rc==6 || rc==7 || rc==9 || rc==10 ||
  (rc>=14 && rc<=22) || rc==24 || rc==26 || rc==28 ? 1 : 0;
/// Compare all other admitted rows exactly across a single-row state change.
fn lzg_other_step(ok:int,i:int,w:ints,row:int)->int =
  ok==0 ? 0 :
  i<32 || (i>=16672 && i<16704) ? 1 :
  i<16672 && (i-32)/1040==row ? 1 :
  i>=16704 && (i-16704)/8224==row ? 1 :
  ints_get(w,lzg_source(i),0)==ints_get(w,920000+i,0) ? 1 : 0;
/// Require original raw request bytes remain unchanged through later transitions.
fn lzg_request_unchanged_step(ok:int,i:int,w:ints,row:int)->int =
  let at=lrx_row(row)+32+i in
  ok!=0 && ints_get(w,at,-1)==ints_get(w,920000+16672+at-785000,-2) ? 1 : 0;
/// Require original response payload remains unchanged through cancellation mark.
fn lzg_response_unchanged_step(ok:int,i:int,w:ints,row:int)->int =
  let at=lrx_row(row)+4128+i in
  ok!=0 && ints_get(w,at,-1)==ints_get(w,920000+16672+at-785000,-2) ? 1 : 0;
/// Compare one local replay byte with independent exact response bytes.
fn lzg_replay_step(ok:int,i:int,w:ints,b:ints,p:int)->int =
  ok!=0 && lrx_replay_byte(w,i)==ints_get(b,p+i,-2) ? 1 : 0;
/// Check zeroized payload across all sixteen finite request/response rows.
fn lzg_zero_payload_step(ok:int,i:int,w:ints)->int =
  ok!=0 && ints_get(w,lrx_row(i/8192)+32+i%8192,-1)==0 ? 1 : 0;
/// Check all staged decoded projection/token words are erased at teardown.
fn lzg_zero_projection_step(ok:int,i:int,w:ints)->int =
  ok!=0 && ints_get(w,700000+i,-1)==0 ? 1 : 0;
/// Check every decoded ID payload word was erased on teardown.
fn lzg_zero_id_step(ok:int,i:int,w:ints)->int =
  ok!=0 && ints_get(w,lrc_row(i/1024)+16+i%1024,-1)==0 ? 1 : 0;
/// Check typed ID metadata is absent from all closed ordinal tombstones.
fn lzg_zero_id_meta_step(ok:int,i:int,w:ints)->int =
  ok!=0 && lrc_row_get(w,i,1)==0 && lrc_row_get(w,i,2)==0 ? 1 : 0;
/// Check every admitted row is an inert closed tombstone with zero raw lengths.
fn lzg_closed_step(ok:int,i:int,w:ints)->int =
  ok!=0 && lrx_row_get(w,i,0)==5 && lrx_row_get(w,i,1)==0 && lrx_row_get(w,i,2)==0 ? 1 : 0;
/// Check an explicit new session cleared all bounded lifecycle row words.
fn lzg_zero_row_step(ok:int,i:int,w:ints)->int =
  ok!=0 && ints_get(w,785032+i,-1)==0 ? 1 : 0;
/// Validate exact selected row metadata independently of response arrival order.
fn lzg_row_meta(w:ints,b:ints,p:int,row:int)->int =
  row<0 ? (ints_get(b,p+20,-1)==0 ? 1 : 0) :
  lrx_row_get(w,row,0)!=ints_get(b,p+20,-1) ||
  lrx_row_get(w,row,5)!=ints_get(b,p+5,-1) ||
  lrx_row_get(w,row,3)!=ints_get(b,p+11,-1) ||
  lrx_row_get(w,row,4)!=ints_get(b,p+12,-1) ||
  lrx_row_get(w,row,8)!=ints_get(b,p+13,-1) ||
  lrx_row_get(w,row,1)!=ints_get(b,p+14,-1) ||
  lrx_row_get(w,row,2)!=ints_get(b,p+15,-1) ||
  lrx_row_get(w,row,9)!=ints_get(b,p+16,-1) ? 0 : 1;
/// Check exact replay availability and bounds, never publish or resend bytes.
fn lzg_replay(w:ints,b:ints,p:int,rc:int,n:int)->int =
  lrx_get(w,8)!=n || lrx_replay_byte(w,-1)!= -1 || lrx_replay_byte(w,n)!= -1 ? 0 :
  rc==5 ? (n>0 && iterate(lzg_replay_step,n,1,w,b,p+22)==1 ? 1 : 0) :
  n!=0 || lrx_replay_byte(w,0)!= -1 ? 0 : 1;
/// Validate finite state transitions and unchanged bytes outside their scope.
fn lzg_transition_ok(w:ints,b:ints,p:int,rc:int,row:int,body:int,size:int)->int =
  lzg_noop(rc)!=0 ? iterate(lzg_noop_step,148288,1,w) :
  rc==23 ? (lrc_get(w,2)==0 && lrx_get(w,2)==ints_get(b,p+2,-1) &&
    iterate(lzg_zero_row_step,131584,1,w)==1 ? 1 : 0) :
  rc==25 ? (lrc_get(w,0)==0 && iterate(lzg_zero_projection_step,67584,1,w)==1 && iterate(lzg_zero_payload_step,131072,1,w)==1 &&
    iterate(lzg_zero_id_step,16384,1,w)==1 && iterate(lzg_zero_id_meta_step,16,1,w)==1 &&
    iterate(lzg_closed_step,lrc_get(w,2),1,w)==1 ? 1 : 0) :
  row<0 || iterate(lzg_other_step,148288,1,w,row)!=1 ? 0 :
  rc==1 || rc==2 ? lrx_equal(w,b,body,size,row,0) :
  iterate(lzg_request_unchanged_step,4096,1,w,row)!=1 ? 0 :
  rc==8 ? iterate(lzg_response_unchanged_step,4096,1,w,row) :
  rc==11 || rc==12 || rc==13 ? lrx_equal(w,b,body,size,row,1) :
  rc==27 ? (lrx_row_get(w,row,2)==0 ? 1 : 0) : 0;
/// Verify exact outcome, sequence, metadata, replay and state nonmutation.
fn lzg_verify(w:ints,b:ints,p:int,id:int,body:int,size:int,next:int)->ints =
  let rc=ints_get(b,p+3,-999),row=ints_get(b,p+19,-999),n=ints_get(b,p+7,-1) in
  lrx_get(w,4)!=rc || lrx_get(w,1)!=ints_get(b,p+4,-1) || lrx_get(w,3)!=ints_get(b,p+10,-1) ||
  lrc_get(w,2)!=ints_get(b,p+17,-1) || lrx_get(w,6)!=ints_get(b,p+18,-1) ||
  lrx_get(w,5)!=row || lrx_get(w,7)!=ints_get(b,p+12,-1) ||
  lre_get(w,0)!=0 || lre_get(w,1)!=0 || lre_get(w,3)!=0 ||
  (lrx_get(w,1)>0 && (lrx_get(w,0)!=1 || lrc_get(w,1)!=lrx_get(w,2) ||
    lrc_get(w,0)!=(lrx_get(w,1)==1 ? 1 : 0))) ||
  lzg_row_meta(w,b,p,row)!=1 ? lzg_fail(w,id,3) :
  lzg_replay(w,b,p,rc,n)!=1 ? lzg_fail(w,id,4) :
  lzg_transition_ok(w,b,p,rc,row,body,size)!=1 ? lzg_fail(w,id,5) :
  lzg_put(w,0,next);
/// Replay one local session open, close, or immutable ordered envelope.
fn lzg_transition(w:ints,b:ints,p:int,id:int,body:int,size:int,next:int,op:int,session:int,seq:int)->ints =
  let q=iterate(lzg_snapshot_step,148288,w) in
  let a=op==1 ? lrx_open(q,session) : op==2 ? lrx_close(q,session,seq) :
    lrx_ingest(q,b,body,size,session,seq) in lzg_verify(a,b,p,id,body,size,next);
/// Consume one exact packed local lifecycle fixture row.
fn lzg_step(w:ints,i:int,b:ints)->ints =
  lzg_get(w,1)!=0 ? w :
  let p=lzg_get(w,0) in p<1 || p+22>ints_len(b) || ints_get(b,p,-1)!=i ? lzg_fail(w,i,1) :
  let op=ints_get(b,p+1,-1),session=ints_get(b,p+2,-1),seq=ints_get(b,p+9,-1) in
  let k=ints_get(b,p+6,-1),n=ints_get(b,p+7,-1),aux=ints_get(b,p+8,-1),size=ints_get(b,p+21,-1) in
  n<0 || n>1024 || aux!=0 || size<0 || size>65536 || (k!=0 && k!=2) ||
  (k==0 && n!=0) || (k==2 && n<=0) || op<0 || op>2 ||
  (op!=0 && (n!=0 || size!=0)) || p+22+n+size>ints_len(b) ? lzg_fail(w,i,2) :
  let body=p+22+n,next=body+size in lzg_transition(w,b,p,i,body,size,next,op,session,seq);
/// Prove sequence overflow cannot wrap to an admissible new event.
fn lzg_sequence_bound(w:ints)->ints =
  let q=lrx_put(w,3,2147483647) in
  lrx_next(q,2147483647)!=0 || lrx_next(q,0)!=0 || lrx_next(q,-1)!=0 ?
    lzg_put(q,1,1995) : lrx_put(q,3,0);
/// Publish only exact complete native fixture result in the original first owner.
fn lzg_finish(w:ints,n:int)->ints =
  let rc=lzg_get(w,1)!=0 ? lzg_get(w,1) : lzg_get(w,0)!=n ? 1997 : 1432567890 in
  lzg_put(w,2,rc);
/// Native pure region entry for local finite idempotence/order/teardown proof.
fn main(w:ints,b:ints)->ints =
  ints_len(w)<1080000 || ints_len(b)<1 || ints_get(b,0,0)!=93 ? lzg_put(w,2,1996) :
  let n=ints_len(b),q=lzg_put(lzg_put(lzg_put(w,0,1),1,0),2,0) in
  let start=lzg_sequence_bound(q) in let a=iterate(lzg_step,93,start,b) in lzg_finish(a,n);
