import "tools/gs-lsp/lsp_root_correlation.gs"

// Inert same-first-owner request lifecycle, exact raw idempotence receipts.
// Owner >=917000 words, base785000 header32, sixteen rows stride8224.
// Raw request/terminal response each <=4096 byte words, exact no normalization.
// Header schema,phase(1 active,2 closed),monotonic session high-water,last seq,
// last outcome,row,serial,terminal seq,replay length. Per-row state:
// 1 pending,2 cancel-marked,3 terminal replayable,4 terminal no replay,5 closed.
// Rows retain request/response lengths, admission/terminal sequence, method,
// cancellation sequence and correlation outcome. Raw spans +32,+4128.
// Strict exact next arrival sequence per local session; malformed/unknown
// complete event consumes sequence but no dispatch. No gaps/duplicates.
// Same exact raw request can yield a nonexecuting replay receipt, never send.
// Unknown methods never dispatch; only exact MethodNotFound or cancelled
// terminal error can become replayable. No automatic editor edit/command.
// Session teardown clears ALL raw payload and decoded ID words, disables the
// underlying correlation schema and clears staged typed projection, retains
// only bounded ordinal/audit tombstones. Every ingested projection is single-use.
// New session strictly greater, no wrap or active reset.
// Outcome codes 1/2 admitted known/unsupported,3 exact pending duplicate,
// 4 same ID different request,5 replay receipt,6 terminal no replay,
// 7 request capacity,8 cancel marked,9 cancel duplicate,10 cancel no-op,
// 11/12 normal/cancel terminal replayable,13 suppressed terminal,
// 14 duplicate exact response,15 terminal response conflict,16 unknown response,
// 17 null response,18 unrelated/unsupported notification,19 invalid envelope,
// 20 session mismatch,21 sequence reject,22 closed session,23 opened,
// 24 open refused,25 closed,26 close refused,27 oversized terminal no replay,
// 28 terminal response unverifiable. No live dispatch or actual cancellation.

/// Read one local lifecycle header word from the same first owner.
fn lrx_get(w:ints,i:int)->int = ints_get(w,785000+i,0);
/// Store one local lifecycle header word.
fn lrx_put(w:ints,i:int,v:int)->ints = ints_set(w,785000+i,v);
/// Return one bounded lifecycle row offset.
fn lrx_row(i:int)->int = 785032+i*8224;
/// Read a lifecycle row field in the original owner.
fn lrx_row_get(w:ints,i:int,k:int)->int = ints_get(w,lrx_row(i)+k,0);
/// Write a lifecycle row field without changing region identity.
fn lrx_row_put(w:ints,i:int,k:int,v:int)->ints = ints_set(w,lrx_row(i)+k,v);
/// Recognize the only locally known authoring request methods.
fn lrx_supported(k:int)->int = k==1 || k==2 ? 1 : 0;
/// Set exact local outcome and expose replay metadata only for eligible receipt.
fn lrx_outcome(w:ints,rc:int,row:int)->ints =
  let valid=row>=0 && row<lrc_get(w,2) in
  let serial=valid ? lrc_row_get(w,row,3) : 0 in
  let terminal=valid ? lrx_row_get(w,row,4) : 0 in
  let replay=rc==5 && valid && lrx_row_get(w,row,0)==3 ? lrx_row_get(w,row,2) : 0 in
  lrx_put(lrx_put(lrx_put(lrx_put(lrx_put(w,4,rc),5,row),6,serial),7,terminal),8,replay);
/// Consume typed projection header after each local event; no stale ready token.
fn lrx_consume_projection(w:ints)->ints = iterate(lre_clear_step,32,w);
/// Zero one staged decoded token/projection word during session teardown.
fn lrx_projection_clear_step(w:ints,i:int)->ints = ints_set(w,700000+i,0);
/// Zero one fixed lifecycle row word for explicit fresh-session preparation.
fn lrx_clear_step(w:ints,i:int)->ints = ints_set(w,785032+i,0);
/// Clear only raw request/response payload storage across all finite rows.
fn lrx_payload_clear_step(w:ints,i:int)->ints =
  ints_set(w,lrx_row(i/8192)+32+i%8192,0);
/// Zero one decoded ID payload word in the underlying inactive ledger.
fn lrx_id_clear_step(w:ints,i:int)->ints =
  ints_set(w,lrc_row(i/1024)+16+i%1024,0);
/// Remove typed ID kind and value from one closed ordinal tombstone.
fn lrx_id_meta_clear_step(w:ints,i:int)->ints =
  lrc_row_put(lrc_row_put(w,i,1,0),i,2,0);
/// Mark one admitted row closed while retaining bounded audit metadata.
fn lrx_closed_row_step(w:ints,i:int)->ints =
  lrx_row_put(lrx_row_put(lrx_row_put(w,i,0,5),i,1,0),i,2,0);
/// Finish explicit new local session after existing exact ID ledger reset.
fn lrx_open_after(w:ints,session:int)->ints =
  lrc_get(w,4)!=0 || lrc_get(w,1)!=session ? lrx_outcome(lrx_consume_projection(w),24,-1) :
  let q=iterate(lrx_clear_step,131584,w) in
  lrx_outcome(lrx_put(lrx_put(lrx_put(lrx_put(lrx_consume_projection(q),0,1),1,1),2,session),3,0),23,-1);
/// Open only a fresh monotonically higher session; never reset active work.
fn lrx_open(w:ints,session:int)->ints =
  ints_len(w)<917000 ? w :
  session<=0 || session>2147483647 || lrx_get(w,1)==1 || session<=lrx_get(w,2) ?
    lrx_outcome(lrx_consume_projection(w),24,-1) : lrx_open_after(lrc_init(w,session),session);
/// Require exact next positive local arrival sequence with no overflow.
fn lrx_next(w:ints,seq:int)->int =
  seq>0 && seq<=2147483647 && lrx_get(w,3)<2147483647 && seq==lrx_get(w,3)+1 ? 1 : 0;
/// Close exactly the active session; zero all raw payloads and forbid replay.
fn lrx_close(w:ints,session:int,seq:int)->ints =
  ints_len(w)<917000 ? w :
  lrx_get(w,0)!=1 || lrx_get(w,1)!=1 || lrx_get(w,2)!=session || lrx_next(w,seq)!=1 ?
    lrx_outcome(lrx_consume_projection(w),26,-1) :
  let q=iterate(lrx_payload_clear_step,131072,w) in
  let a=iterate(lrx_closed_row_step,lrc_get(q,2),q) in
  let z=iterate(lrx_id_clear_step,16384,a) in
  let cleared=iterate(lrx_id_meta_clear_step,16,z) in
  let scrubbed=iterate(lrx_projection_clear_step,67584,cleared) in
  lrx_outcome(lrx_put(lrx_put(lrc_put(scrubbed,0,0),1,2),3,seq),25,-1);
/// Compare one exact original raw request or response byte with current input.
fn lrx_equal_step(ok:int,i:int,w:ints,b:ints,stored:int,start:int)->int =
  ok!=0 && ints_get(w,stored+i,-1)==ints_get(b,start+i,-2) ? 1 : 0;
/// Require complete exact byte identity before duplicate/replay classification.
fn lrx_equal(w:ints,b:ints,start:int,n:int,row:int,response:int)->int =
  row<0 || row>=lrc_get(w,2) || n<=0 || n>4096 ||
  n!=lrx_row_get(w,row,response!=0 ? 2 : 1) ? 0 :
  iterate(lrx_equal_step,n,1,w,b,lrx_row(row)+(response!=0 ? 4128 : 32),start);
/// Copy one exact input body byte into bounded local raw receipt storage.
fn lrx_copy_step(w:ints,i:int,b:ints,stored:int,start:int)->ints =
  ints_set(w,stored+i,ints_get(b,start+i,-1));
/// Record a newly admitted request and immutable local raw identity.
fn lrx_admit_after(w:ints,b:ints,start:int,n:int)->ints =
  lrc_get(w,4)!=1 ? lrx_outcome(w,7,-1) :
  let row=lrc_get(w,6),method=lre_get(w,2),seq=lrx_get(w,3) in
  let q=lrx_row_put(lrx_row_put(lrx_row_put(lrx_row_put(lrx_row_put(w,row,0,1),row,1,n),row,2,0),row,3,seq),row,5,method) in
  let a=iterate(lrx_copy_step,n,q,b,lrx_row(row)+32,start) in
  lrx_outcome(a,lrx_supported(method)==1 ? 1 : 2,row);
/// Compare exact duplicate ID body and expose only a previously eligible response receipt.
fn lrx_existing_request(w:ints,b:ints,start:int,n:int,row:int)->ints =
  lrx_equal(w,b,start,n,row,0)!=1 ? lrx_outcome(w,4,row) :
  let state=lrx_row_get(w,row,0) in
  lrx_outcome(w,state==1 || state==2 ? 3 : state==3 ? 5 : 6,row);
/// Admit only a new bounded request, never reexecute a duplicate or unknown method.
fn lrx_request(w:ints,b:ints,start:int,n:int)->ints =
  let row=lrc_find(w) in row>=0 ? lrx_existing_request(w,b,start,n,row) :
  n<=0 || n>4096 || lrc_get(w,2)>=16 ? lrx_outcome(w,7,-1) :
  lrx_admit_after(lrc_apply(w,lrx_get(w,2)),b,start,n);
/// Reflect exact cancellation marking without running or interrupting any work.
fn lrx_cancel_after(w:ints)->ints =
  let rc=lrc_get(w,4),row=lrc_get(w,6) in
  rc==4 && row>=0 ?
    lrx_outcome(lrx_row_put(lrx_row_put(w,row,0,2),row,8,lrx_get(w,3)),8,row) :
  lrx_outcome(w,rc==5 ? 9 : 10,row);
/// Route one exact parsed cancellation notification through existing local ledger.
fn lrx_cancel(w:ints)->ints = lrx_cancel_after(lrc_apply(w,lrx_get(w,2)));
/// Suppress duplicate/conflicting/unverifiable responses after terminal receipt.
fn lrx_existing_response(w:ints,b:ints,start:int,n:int,row:int)->ints =
  lrx_outcome(w,lrx_row_get(w,row,2)<=0 ? 28 :
    lrx_equal(w,b,start,n,row,1)==1 ? 14 : 15,row);
/// Record one correlated terminal response and independent replay eligibility.
fn lrx_terminal_after(w:ints,b:ints,start:int,n:int,row:int)->ints =
  let corr=lrc_get(w,4),seq=lrx_get(w,3),method=lrx_row_get(w,row,5) in
  corr!=7 && corr!=8 && corr!=9 ? lrx_outcome(w,16,row) :
  let allowed=corr!=9 && (lrx_supported(method)==1 || corr==8 || (lre_get(w,1)==4 && lre_get(w,10)== -32601)) in
  let cap=n>0 && n<=4096 in
  let state=allowed && cap ? 3 : 4,code=cap ? (allowed ? (corr==8 ? 12 : 11) : 13) : 27 in
  let q=lrx_row_put(lrx_row_put(lrx_row_put(lrx_row_put(w,row,0,state),row,2,cap ? n : 0),row,4,seq),row,9,corr) in
  let a=cap ? iterate(lrx_copy_step,n,q,b,lrx_row(row)+4128,start) : q in
  lrx_outcome(a,code,row);
/// Correlate actual typed response order by exact ID, never admission order.
fn lrx_response(w:ints,b:ints,start:int,n:int)->ints =
  lre_get(w,3)==3 ? lrx_outcome(w,17,-1) :
  let row=lrc_find(w) in row<0 ? lrx_outcome(w,16,-1) :
  let state=lrx_row_get(w,row,0) in state==3 || state==4 ? lrx_existing_response(w,b,start,n,row) :
  state!=1 && state!=2 ? lrx_outcome(w,16,row) :
  lrx_terminal_after(lrc_apply(w,lrx_get(w,2)),b,start,n,row);
/// Route only generic classified local fixture events; no actual dispatch.
fn lrx_process(w:ints,b:ints,start:int,n:int)->ints =
  lre_get(w,0)!=1 ? lrx_outcome(w,19,-1) :
  let k=lre_get(w,1) in
  k==1 ? lrx_request(w,b,start,n) :
  k==5 ? lrx_cancel(w) :
  k==3 || k==4 ? lrx_response(w,b,start,n) : lrx_outcome(w,18,-1);
/// Classify and route only one exact ordered local event after authority checks.
fn lrx_ingest_once(w:ints,b:ints,start:int,n:int,session:int,seq:int)->ints =
  ints_len(w)<917000 ? w :
  lrx_get(w,0)!=1 || lrx_get(w,2)!=session ? lrx_outcome(w,20,-1) :
  lrx_get(w,1)!=1 ? lrx_outcome(w,22,-1) :
  lrx_next(w,seq)!=1 ? lrx_outcome(w,21,-1) :
  lrx_process(lre_classify_slice(lrx_put(w,3,seq),b,start,n),b,start,n);
/// Consume one local ordered event and invalidate its transient generic projection.
fn lrx_ingest(w:ints,b:ints,start:int,n:int,session:int,seq:int)->ints =
  ints_len(w)<917000 ? w : lrx_consume_projection(lrx_ingest_once(w,b,start,n,session,seq));
/// Inspect one exact stored replay byte only for a current eligible local receipt.
fn lrx_replay_byte(w:ints,i:int)->int =
  let row=lrx_get(w,5),n=lrx_get(w,8) in
  lrx_get(w,0)!=1 || lrx_get(w,1)!=1 || lrx_get(w,4)!=5 || row<0 || row>=lrc_get(w,2) ||
  lrx_row_get(w,row,0)!=3 || n<=0 || n!=lrx_row_get(w,row,2) || i<0 || i>=n ? -1 :
  ints_get(w,lrx_row(row)+4128+i,-1);
