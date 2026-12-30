// A pure AVL algorithm over a logical vector of six-field records.
// The physical record projection retains value semantics but updates a
// uniquely owned region. Record zero is null; record one is scratch.
// The following 64 records hold the ancestor path. A uint32-sized AVL
// cannot have a height of 64: its minimum node count grows as Fibonacci.

/// Computes storage-tree avl reserved.
fn avl_reserved()->int ensures result==66 = 66;
/// Computes storage-tree avl offset.
fn avl_offset(s:ints,n:int)->int = ints_get(s,6*n,0);
/// Computes storage-tree avl length.
fn avl_length(s:ints,n:int)->int = ints_get(s,6*n+1,0);
/// Computes storage-tree avl maximum.
fn avl_maximum(s:ints,n:int)->int = ints_get(s,6*n+2,0);
/// Computes storage-tree avl left.
fn avl_left(s:ints,n:int)->int = ints_get(s,6*n+3,0);
/// Computes storage-tree avl right.
fn avl_right(s:ints,n:int)->int = ints_get(s,6*n+4,0);
/// Computes storage-tree avl height.
fn avl_height(s:ints,n:int)->int = ints_get(s,6*n+5,0);

/// Updates state for storage-tree avl set left.
fn avl_set_left(s:ints,n:int,x:int)->ints
  ensures ints_len(result)==ints_len(s) = ints_set(s,6*n+3,x);
/// Updates state for storage-tree avl set right.
fn avl_set_right(s:ints,n:int,x:int)->ints
  ensures ints_len(result)==ints_len(s) = ints_set(s,6*n+4,x);
/// Computes storage-tree avl max.
fn avl_max(a:int,b:int)->int
  ensures result>=a && result>=b && (result==a || result==b)
  = a>=b ? a : b;
/// Computes storage-tree avl child.
fn avl_child(s:ints,n:int,right:bool)->int =
  right ? avl_right(s,n) : avl_left(s,n);
/// Computes updated state for storage-tree avl attach.
fn avl_attach(s:ints,n:int,right:bool,child:int)->ints =
  right ? avl_set_right(s,n,child) : avl_set_left(s,n,child);
/// Computes storage-tree avl balance.
fn avl_balance(s:ints,n:int)->int =
  avl_height(s,avl_left(s,n))-avl_height(s,avl_right(s,n));
/// Updates state for storage-tree avl refresh.
fn avl_refresh(s:ints,n:int)->ints =
  ints_set(ints_set(s,6*n+2,
    avl_max(avl_length(s,n),avl_max(avl_maximum(s,avl_left(s,n)),avl_maximum(s,avl_right(s,n))))),
    6*n+5,1+avl_max(avl_height(s,avl_left(s,n)),avl_height(s,avl_right(s,n))));
/// Computes updated state for storage-tree avl rotate left.
fn avl_rotate_left(s:ints,n:int,p:int)->ints =
  avl_refresh(avl_refresh(avl_set_left(avl_set_right(s,n,avl_left(s,p)),p,n),n),p);
/// Computes updated state for storage-tree avl rotate right.
fn avl_rotate_right(s:ints,n:int,p:int)->ints =
  avl_refresh(avl_refresh(avl_set_right(avl_set_left(s,n,avl_right(s,p)),p,n),n),p);

// Scratch record: cursor=left, replacement=right, depth=height,
// split depth=length, successor=offset. The rest of the records are data.
/// Computes storage-tree avl result.
fn avl_result(s:ints)->int = ints_get(s,10,0);
/// Computes storage-tree avl depth.
fn avl_depth(s:ints)->int = ints_get(s,11,0);
/// Computes storage-tree avl split.
fn avl_split(s:ints)->int = ints_get(s,7,0);
/// Updates state for storage-tree avl set result.
fn avl_set_result(s:ints,x:int)->ints
  ensures ints_len(result)==ints_len(s) = ints_set(s,10,x);
/// Updates state for storage-tree avl set depth.
fn avl_set_depth(s:ints,x:int)->ints
  ensures ints_len(result)==ints_len(s) = ints_set(s,11,x);
/// Updates state for storage-tree avl begin.
fn avl_begin(s:ints,root:int)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s,9,root),10,0),11,0),7,0),6,0);

/// Computes updated state for storage-tree avl left heavy.
fn avl_left_heavy(s:ints,n:int,l:int)->ints =
  avl_balance(s,l)<0 ?
    avl_set_result(avl_rotate_right(
      avl_set_left(avl_rotate_left(s,l,avl_right(s,l)),n,avl_right(s,l)),
      n,avl_right(s,l)),avl_right(s,l))
    : avl_set_result(avl_rotate_right(s,n,l),l);
/// Computes updated state for storage-tree avl right heavy.
fn avl_right_heavy(s:ints,n:int,r:int)->ints =
  avl_balance(s,r)>0 ?
    avl_set_result(avl_rotate_left(
      avl_set_right(avl_rotate_right(s,r,avl_left(s,r)),n,avl_left(s,r)),
      n,avl_left(s,r)),avl_left(s,r))
    : avl_set_result(avl_rotate_left(s,n,r),r);
/// Computes updated state for storage-tree avl fix fresh.
fn avl_fix_fresh(s:ints,n:int)->ints =
  avl_balance(s,n)>1 ? avl_left_heavy(s,n,avl_left(s,n)) :
  avl_balance(s,n)<-1 ? avl_right_heavy(s,n,avl_right(s,n)) :
  avl_set_result(s,n);
/// Computes updated state for storage-tree avl fix.
fn avl_fix(s:ints,n:int)->ints = avl_fix_fresh(avl_refresh(s,n),n);

/// Returns whether storage-tree avl after.
fn avl_after(s:ints,a:int,b:int,by_size:bool)->bool =
  by_size && avl_length(s,a)!=avl_length(s,b) ?
  avl_length(s,a)>avl_length(s,b) : avl_offset(s,a)>avl_offset(s,b);
/// Updates state for storage-tree avl push at.
fn avl_push_at(s:ints,n:int,right:bool,d:int)->ints =
  ints_set(ints_set(ints_set(ints_set(s,6*(2+d)+3,n),6*(2+d)+5,right?1:0),
    9,avl_child(s,n,right)),11,d+1);
/// Computes updated state for storage-tree avl push.
fn avl_push(s:ints,n:int,right:bool)->ints = avl_push_at(s,n,right,avl_depth(s));
/// Computes updated state for storage-tree avl walk.
fn avl_walk(s:ints,i:int,id:int,by_size:bool)->ints =
  arena_get(s,9)==0 || arena_get(s,9)==id ? s :
  avl_push(s,arena_get(s,9),avl_after(s,id,arena_get(s,9),by_size));
/// Computes updated state for storage-tree avl pop at.
fn avl_pop_at(s:ints,d:int,n:int,right:bool)->ints =
  avl_fix(avl_set_depth(avl_attach(s,n,right,avl_result(s)),d),n);
/// Computes updated state for storage-tree avl pop.
fn avl_pop(s:ints)->ints =
  avl_pop_at(s,avl_depth(s)-1,avl_left(s,1+avl_depth(s)),avl_height(s,1+avl_depth(s))!=0);
/// Computes updated state for storage-tree avl pop root.
fn avl_pop_root(s:ints,i:int)->ints =
  avl_depth(s)==0 ? s : avl_pop(s);

/// Computes updated state for storage-tree avl insert.
fn avl_insert(s:ints,root:int,id:int,by_size:bool,limit:int)->ints =
  iterate(avl_pop_root,limit,
    avl_set_result(iterate(avl_walk,limit,avl_begin(s,root),id,by_size),id));

/// Updates state for storage-tree avl prepare remove.
fn avl_prepare_remove(s:ints,id:int)->ints =
  avl_left(s,id)!=0 && avl_right(s,id)!=0 ?
    ints_set(ints_set(s,7,avl_depth(s)),9,avl_right(s,id)) :
    ints_set(ints_set(ints_set(s,7,avl_depth(s)),9,0),
      10,avl_left(s,id)!=0?avl_left(s,id):avl_right(s,id));
/// Computes updated state for storage-tree avl min step.
fn avl_min_step(s:ints,i:int)->ints =
  arena_get(s,9)==0 ? s :
  avl_left(s,arena_get(s,9))!=0 ? avl_push(s,arena_get(s,9),false) :
    ints_set(ints_set(ints_set(s,6,arena_get(s,9)),10,avl_right(s,arena_get(s,9))),9,0);
/// Computes updated state for storage-tree avl pop min.
fn avl_pop_min(s:ints,i:int)->ints =
  avl_depth(s)<=avl_split(s) ? s : avl_pop(s);
/// Computes updated state for storage-tree avl finalize remove.
fn avl_finish_remove(s:ints,id:int)->ints =
  arena_get(s,6)==0 ? s :
    avl_fix(avl_set_right(avl_set_left(s,arena_get(s,6),avl_left(s,id)),
      arena_get(s,6),avl_result(s)),arena_get(s,6));
/// Computes updated state for storage-tree avl remove.
fn avl_remove(s:ints,root:int,id:int,by_size:bool,limit:int)->ints =
  iterate(avl_pop_root,limit,avl_finish_remove(
    iterate(avl_pop_min,limit,iterate(avl_min_step,limit,
      avl_prepare_remove(iterate(avl_walk,limit,avl_begin(s,root),id,by_size),id))),id));

// Negative cursor encodes a selected node, zero means no fit.
/// Computes storage-tree avl find step.
fn avl_find_step(n:int,i:int,s:ints,need:int)->int =
  n<=0 ? n :
  avl_maximum(s,avl_left(s,n))>=need ? avl_left(s,n) :
  avl_length(s,n)>=need ? -n :
  avl_maximum(s,avl_right(s,n))>=need ? avl_right(s,n) : 0;
/// Runs iteration for storage-tree avl find.
fn avl_find(s:ints,root:int,need:int,limit:int)->int =
  -iterate(avl_find_step,limit,root,s,need);

// An address-ordered extent can shrink or coalesce in place when its
// neighbors do not change rank. Only its path summaries need refreshing.
/// Updates state for storage-tree avl change record.
fn avl_change_record(s:ints,id:int,offset:int,length:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,6*id,offset),6*id+1,length);
/// Updates state for storage-tree avl reset record.
fn avl_reset_record(s:ints,id:int,offset:int,length:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,6*id,offset),
    6*id+1,length),6*id+2,length),6*id+3,0),6*id+4,0),6*id+5,1);
/// Computes updated state for storage-tree avl pop refresh.
fn avl_pop_refresh(s:ints,i:int)->ints =
  avl_depth(s)==0 ? s :
    avl_set_depth(avl_refresh(s,avl_left(s,1+avl_depth(s))),avl_depth(s)-1);
/// Computes updated state for storage-tree avl resize.
fn avl_resize(s:ints,root:int,id:int,offset:int,length:int,limit:int)->ints =
  avl_set_result(iterate(avl_pop_refresh,limit,
    avl_refresh(avl_change_record(iterate(avl_walk,limit,avl_begin(s,root),id,false),
      id,offset,length),id)),root);

// A length-ordered extent may change rank. Keep the same physical record
// while removing its old key and inserting the replacement key.
/// Computes updated state for storage-tree avl insert result.
fn avl_insert_result(s:ints,id:int,by_size:bool,limit:int)->ints =
  avl_insert(s,avl_result(s),id,by_size,limit);
/// Computes updated state for storage-tree avl rekey.
fn avl_rekey(s:ints,root:int,id:int,offset:int,length:int,opts:ints)->ints =
  let by_size=ints_get(opts,0,0)!=0 in
  let limit=ints_get(opts,1,0) in
  avl_insert_result(avl_reset_record(avl_remove(s,root,id,by_size,limit),id,offset,length),
    id,by_size,limit);

// The unused coordinate fields and right link of ancestor record 2
// retain the old extent. The path algorithm owns only left and height.
/// Updates state for storage-tree avl take receipt.
fn avl_take_receipt(s:ints,id:int)->ints
  ensures ints_len(result)==ints_len(s) =
  ints_set(ints_set(ints_set(s,12,ints_get(s,6*id,0)),
    13,ints_get(s,6*id+1,0)),16,id);
/// Computes updated state for storage-tree avl take update.
fn avl_take_update(s:ints,root:int,id:int,need:int,by_size:bool,limit:int)->ints =
  avl_length(s,id)==need ? avl_remove(s,root,id,by_size,limit) :
  by_size ? avl_rekey(s,root,id,avl_offset(s,id)+need,avl_length(s,id)-need,ints(1,limit)) :
  avl_resize(s,root,id,avl_offset(s,id)+need,avl_length(s,id)-need,limit);
/// Updates state for storage-tree avl take selected.
fn avl_take_selected(s:ints,root:int,id:int,need:int,by_size:bool,limit:int)->ints =
  id<=0 ? ints_set(avl_set_result(s,root),16,0) :
  avl_take_update(avl_take_receipt(s,id),root,id,need,by_size,limit);
/// Computes updated state for storage-tree avl take.
fn avl_take(s:ints,root:int,need:int,by_size:bool,limit:int)->ints =
  avl_take_selected(s,root,avl_find(s,root,need,limit),need,by_size,limit);

// A region is an ordinary GS recurrence over the same owned vector.
// Disjoint tail records contain request data and results; no host calls
// or precomputed roots are needed between consecutive transitions.
// Height 1 means find, 2 means revise an existing record. For a find,
// length is the request, right is the resulting record handle. For a
// revision, left is the target and offset/length are its replacement.
/// Computes storage-tree avl region limit.
fn avl_region_limit(s:ints)->int = avl_height(s,avl_result(s))+1;
/// Computes updated state for storage-tree avl region find.
fn avl_region_find(s:ints,row:int)->ints =
  avl_set_right(s,row,avl_find(s,avl_result(s),avl_length(s,row),avl_region_limit(s)));
/// Computes updated state for storage-tree avl region revise.
fn avl_region_revise(s:ints,row:int,by_size:bool)->ints =
  by_size ? avl_rekey(s,avl_result(s),avl_left(s,row),avl_offset(s,row),
    avl_length(s,row),true,avl_region_limit(s)) :
  avl_resize(s,avl_result(s),avl_left(s,row),avl_offset(s,row),
    avl_length(s,row),avl_region_limit(s));
/// Computes updated state for storage-tree avl region step at.
fn avl_region_step_at(s:ints,row:int,by_size:bool)->ints =
  avl_height(s,row)==1 ? avl_region_find(s,row) :
  avl_height(s,row)==2 ? avl_region_revise(s,row,by_size) : s;
/// Computes updated state for storage-tree avl region step.
fn avl_region_step(s:ints,i:int,start:int,by_size:bool)->ints =
  avl_region_step_at(s,start+i,by_size);
/// Computes updated state for storage-tree avl region.
fn avl_region(s:ints,root:int,start:int,count:int,by_size:bool)->ints =
  count<=0 || start<avl_reserved() || root<0 || root>=start ||
  6*(start+count)>ints_len(s) ? s :
  iterate(avl_region_step,count,avl_set_result(s,root),start,by_size);
