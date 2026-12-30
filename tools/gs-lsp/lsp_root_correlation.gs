import "tools/gs-lsp/lsp_root_envelope.gs"

// Local inert correlation ledger in the same first region owner.
// Owner >=785000 words, ledger base768000, 16 rows stride1040.
// Header: schema,positive int32 session,count,next serial,last outcome,
// last serial,last row. Row fields: state(1 active,2 cancel-marked,3 terminal),
// exact ID kind/value,local serial,terminal outcome; string bytes +16.
// No ID reuse within bounded session even after completion (tombstones).
// One explicit local direction/session; no eviction, concurrent/live requests,
// actual cancellation of work, outbound transport or automatic action.
// Outcomes 1 admitted,2 duplicate/reuse,3 full,4 cancel marked,
// 5 duplicate cancel,6 unknown/terminal cancel no-op,7 correlated terminal,
// 8 correlated RequestCancelled after mark,9 late noncancel terminal suppressed,
// 10 unknown response,11 duplicate terminal,12 null response uncorrelated,
// 13 unrelated/unsupported notification/batch,14 invalid envelope,
// 15 session mismatch,16 invalid cancellation params,17 invalid init.

/// Read local ledger header slot in the shared first owner.
fn lrc_get(w:ints,i:int)->int = ints_get(w,768000+i,0);
/// Store one ledger header slot.
fn lrc_put(w:ints,i:int,v:int)->ints = ints_set(w,768000+i,v);
/// Return exact bounded local ledger row offset.
fn lrc_row(i:int)->int = 768032+i*1040;
/// Read one local row field from the same owner.
fn lrc_row_get(w:ints,i:int,k:int)->int = ints_get(w,lrc_row(i)+k,0);
/// Store one local row field without moving owner identity.
fn lrc_row_put(w:ints,i:int,k:int,v:int)->ints = ints_set(w,lrc_row(i)+k,v);
/// Record last outcome independently of authoritative rows.
fn lrc_outcome(w:ints,rc:int,serial:int,row:int)->ints =
  lrc_put(lrc_put(lrc_put(w,4,rc),5,serial),6,row);
/// Clear one ledger row occupancy for a new explicit session.
fn lrc_clear_step(w:ints,i:int)->ints = lrc_row_put(w,i,0,0);
/// Establish new local correlation session; same-session reset is forbidden.
fn lrc_init(w:ints,session:int)->ints =
  ints_len(w)<785000 ? w :
  session<=0 || session>2147483647 || (lrc_get(w,0)==1 && lrc_get(w,1)==session) ?
    lrc_outcome(w,17,0,-1) :
  let q=iterate(lrc_clear_step,16,w) in
  lrc_outcome(lrc_put(lrc_put(lrc_put(lrc_put(q,0,1),1,session),2,0),3,0),0,0,-1);
/// Compare one exact decoded identifier byte, no Unicode normalization.
fn lrc_equal_step(ok:int,i:int,w:ints,row:int)->int =
  ok!=0 && ints_get(w,lrc_row(row)+16+i,-1)==ints_get(w,700128+i,-2) ? 1 : 0;
/// Compare typed numeric/string IDs without coercing number to string.
fn lrc_equal(w:ints,row:int)->int =
  let k=lre_get(w,3),v=lre_get(w,4) in
  row<0 || row>=lrc_get(w,2) || lrc_row_get(w,row,0)<=0 ||
    (k!=1 && k!=2) || k!=lrc_row_get(w,row,1) || v!=lrc_row_get(w,row,2) ? 0 :
  k==1 ? 1 : v<0 || v>1024 ? 0 : iterate(lrc_equal_step,v,1,w,row);
/// Search bounded active and terminal rows; tombstones prevent ambiguous reuse.
fn lrc_find_step(found:int,i:int,w:ints)->int =
  found>=0 ? found : lrc_equal(w,i)==1 ? i : -1;
/// Find exact ID independent of raw JSON key escape spelling.
fn lrc_find(w:ints)->int =
  let n=lrc_get(w,2) in n<0 || n>16 ? -1 : iterate(lrc_find_step,n,-1,w);
/// Copy exact decoded string ID into admitted ledger row.
fn lrc_copy_step(w:ints,i:int,row:int)->ints =
  ints_set(w,lrc_row(row)+16+i,ints_get(w,700128+i,-1));
/// Admit one typed request only once in current bounded session.
fn lrc_admit(w:ints,row:int)->ints =
  row>=0 ? lrc_outcome(w,2,lrc_row_get(w,row,3),row) :
  let n=lrc_get(w,2),serial=lrc_get(w,3)+1,k=lre_get(w,3),v=lre_get(w,4) in
  n<0 || n>=16 || serial<=0 || serial>16 ? lrc_outcome(w,3,0,-1) :
  (k!=1 && k!=2) || (k==2 && (v<0 || v>1024)) ? lrc_outcome(w,14,0,-1) :
  let q=lrc_row_put(lrc_row_put(lrc_row_put(lrc_row_put(lrc_row_put(w,n,0,1),n,1,k),n,2,v),n,3,serial),n,4,0) in
  let a=k==2 ? iterate(lrc_copy_step,v,q,n) : q in
  lrc_outcome(lrc_put(lrc_put(a,2,n+1),3,serial),1,serial,n);
/// Mark only exact active ID for cancellation; duplicates are idempotent.
fn lrc_cancel(w:ints,row:int)->ints =
  row<0 ? lrc_outcome(w,6,0,-1) :
  let state=lrc_row_get(w,row,0),serial=lrc_row_get(w,row,3) in
  state==1 ? lrc_outcome(lrc_row_put(w,row,0,2),4,serial,row) :
  lrc_outcome(w,state==2 ? 5 : 6,serial,row);
/// Complete exact correlated response and suppress a late noncancel result.
fn lrc_response(w:ints,row:int)->ints =
  lre_get(w,3)==3 ? lrc_outcome(w,12,0,-1) :
  row<0 ? lrc_outcome(w,10,0,-1) :
  let state=lrc_row_get(w,row,0),serial=lrc_row_get(w,row,3) in
  state==3 ? lrc_outcome(w,11,serial,row) :
  state!=1 && state!=2 ? lrc_outcome(w,10,0,-1) :
  let rc=state==1 ? 7 : lre_get(w,1)==4 && lre_get(w,10)== -32800 ? 8 : 9 in
  lrc_outcome(lrc_row_put(lrc_row_put(w,row,0,3),row,4,rc),rc,serial,row);
/// Route one classified inert envelope through exact local correlation policy.
fn lrc_apply(w:ints,session:int)->ints =
  ints_len(w)<785000 ? w :
  lrc_get(w,0)!=1 || lrc_get(w,1)!=session ? lrc_outcome(w,15,0,-1) :
  lre_get(w,0)!=1 ? lrc_outcome(w,14,0,-1) :
  let class=lre_get(w,1) in
  class==1 ? lrc_admit(w,lrc_find(w)) :
  class==5 ? lrc_cancel(w,lrc_find(w)) :
  class==3 || class==4 ? lrc_response(w,lrc_find(w)) :
  class==2 && lre_get(w,2)==6 && lre_get(w,11)!=0 ? lrc_outcome(w,16,0,-1) :
  lrc_outcome(w,13,0,-1);
