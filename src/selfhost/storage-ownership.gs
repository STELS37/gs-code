// Intrusive immutable ownership graph in one private word region.
// Header: pending dead node, retired node, active edge, error,
// followed by free record head and count, and two reserved words.
// Node records: owner count, first edge, next dead node, reserved.
// Edge records: child word coordinate, next edge, reserved, reserved.
// Record addresses are nonzero word coordinates, not host pointers.
// Only a zero-count node enters the pending list. A processed edge is
// removed from the active cursor before it can be visited again.

/// Return true if node pointer is valid in ownership state.
fn owner_valid(s:ints,p:int)->bool =
  p>=8 && p+3<ints_len(s) && u32_and(p,3)==0;
/// Record error status in ownership tracking state.
fn owner_error(s:ints)->ints = ints_set(s,3,1);
/// Decrement reference count c of node p in ownership state.
fn owner_decrement_at(s:ints,p:int,c:int)->ints =
  c<=0 ? owner_error(s) :
  c==1 ? ints_set(ints_set(ints_set(s,p,0),p+2,ints_get(s,0,0)),0,p)
       : ints_set(s,p,storage_owner_transition(c,false));
/// Decrement reference count of node p and queue drop if zero.
fn owner_decrement(s:ints,p:int)->ints =
  owner_valid(s,p) ? owner_decrement_at(s,p,arena_get(s,p)) : owner_error(s);
/// Increment reference count of node p in ownership state.
fn owner_retain(s:ints,p:int)->ints =
  owner_valid(s,p) ?
    (arena_get(s,p)>0 && arena_get(s,p)<4294967295 ?
       ints_set(s,p,storage_owner_transition(arena_get(s,p),true)) : owner_error(s))
    : owner_error(s);
/// Release outgoing ownership edge e.
fn owner_free_edge(s:ints,e:int)->ints =
  ints_set(ints_set(ints_set(s,e,ints_get(s,4,0)),4,e),5,u32(ints_get(s,5,0)+1));
/// Traverse ownership edge e during cycle/drop walk.
fn owner_visit_edge(s:ints,e:int)->ints =
  owner_valid(s,e) ?
    (let child=ints_get(s,e,0) in
     let next=ints_get(s,e+1,0) in
       owner_decrement(owner_free_edge(ints_set(s,2,next),e),child))
    : owner_error(s);
/// Visit node p during ownership graph traversal.
fn owner_visit_node(s:ints,p:int)->ints =
  owner_valid(s,p) && arena_get(s,p)==0 ?
    ints_set(ints_set(ints_set(ints_set(s,0,ints_get(s,p+2,0)),
      2,ints_get(s,p+1,0)),p+2,ints_get(s,1,0)),1,p)
    : owner_error(s);
/// Push or process frontier node p during ownership traversal.
fn owner_visit_front(s:ints,p:int)->ints =
  let e=ints_get(s,p+1,0) in
    owner_valid(s,p) && arena_get(s,p)==0 && e!=0 ?
      owner_visit_edge(owner_visit_node(s,p),e) : owner_visit_node(s,p);
/// Execute one worklist step of ownership reclamation.
fn owner_work(s:ints,i:int)->ints =
  ints_get(s,3,0)!=0 ? s :
  ints_get(s,2,0)!=0 ? owner_visit_edge(s,ints_get(s,2,0)) :
  ints_get(s,0,0)!=0 ? owner_visit_front(s,ints_get(s,0,0)) : s;
/// Initialize ownership reclamation traversal from root node p.
fn owner_begin(s:ints,p:int)->ints =
  ints_get(s,0,0)!=0 || ints_get(s,1,0)!=0 ||
  ints_get(s,2,0)!=0 || ints_get(s,3,0)!=0 ? owner_error(s) :
  owner_decrement(s,p);
/// Drain up to n pending entries from ownership worklist.
fn owner_drain(s:ints,n:int)->ints =
  iterate(owner_work,n,s);
/// Drop reference to node p and drain up to n reclamation steps.
fn owner_drop(s:ints,p:int,n:int)->ints =
  arena_get(s,p)==1 ? owner_drain(owner_begin(s,p),n) : owner_begin(s,p);
