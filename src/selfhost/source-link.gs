// Native interprocedural composition over the same scalar row format.
// Reachable declarations are collected once. Exact call applications and
// structurally identical machine rows share their already computed identity.
// All state is owned in the compiler arena; no source or graph copies
// cross the process boundary.
//
// Template inventory: header, symbol-indexed declaration records,
// pending symbol queue, concatenated local scalar rows.
/// Source-link helper for meta.
fn sl_meta(symbol:int) -> int ensures result==32+14*symbol;
/// Source-link helper for queue.
fn sl_queue(n:int) -> int ensures result==14*n+60;
/// Source-link helper for templates.
fn sl_templates(n:int) -> int ensures result==15*n+62;
/// Source-link helper for inventory words.
fn sl_inventory_words(n:int) -> int ensures result==37*n+73;

/// Source-link helper for queue add.
fn sl_queue_add(s:ints,n:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sl_meta(symbol),count=ints_get(s,2,0) in
    symbol<=1 || symbol>n+1 || ints_get(s,at,0)<1 || count>=n+2 ? arena_set2(s,0,2,7,symbol) :
    ints_get(s,at+2,0)>0 ? s :
    ints_set(ints_set(ints_set(s,at+2,1),sl_queue(n)+count,symbol),2,count+1);

/// Source-link helper for index step.
fn sl_index_step(s:ints,i:int,m:ints,symbols:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let ordinal=ints_get(s,8,0),id=i+1,at=pg_address(ints_get(symbols,1,0),id),
      symbol=ints_get(symbols,8+ints_get(m,at+2,-1),0),
      previous=ints_get(s,5,0),seen=ints_get(s,6,0) in
    ints_get(s,0,2)!=0 || ints_get(m,at,0)!=10 ? s :
    symbol<=1 || symbol>n+1 || ints_get(s,sl_meta(symbol),0)!=0 ? arena_set2(s,0,2,7,id) :
    ints_set(ints_set(ints_set(ints_set(
      previous>0 ? ints_set(s,sl_meta(previous)+1,id-1) : s,
      sl_meta(symbol),id),4,seen==ordinal ? symbol : ints_get(s,4,0)),5,symbol),6,seen+1);

/// Source-link helper for index done.
fn sl_index_done(s:ints,n:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,5,0)<=1 || ints_get(s,4,0)<=1 ? arena_set2(s,0,2,7,0) :
    sl_queue_add(ints_set(ints_set(s,8,0),sl_meta(ints_get(s,5,0))+1,count),n,ints_get(s,4,0));

/// Source-link helper for init.
fn sl_init(work:ints,module:ints,symbols:ints,n:int,ordinal:int,observation:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let count=ints_get(module,3,0) in
    n<0 || count<1 || count>2*n || ordinal<0 || ordinal>=ints_get(module,5,0) ||
    observation< -3 || observation>n ||
    ints_get(module,0,0)!=1 || ints_get(symbols,0,0)!=1 ||
    ints_len(work)<sl_inventory_words(n) ? arena_set2(work,0,2,7,0) :
    sl_index_done(iterate(sl_index_step,count,ints_set(ints_set(iterate(arena_zero,sl_templates(n),work),7,observation),8,ordinal),
      module,symbols,n),n,count);

/// Source-link helper for current.
fn sl_current(s:ints,n:int) -> int
  ensures result==ints_get(s,sl_queue(n)+ints_get(s,1,0),0);

/// Source-link helper for select (reads n from packed inventory[8] slot).
fn sl_select(work:ints,inventory:ints,module:ints,tokens:ints,units:ints,symbols:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = let n=ints_get(inventory,8,0),symbol=sl_current(inventory,n),at=sl_meta(symbol),
      project=ints_get(inventory,7,-1)!= -3 && symbol==ints_get(inventory,4,0) in
    ints_get(inventory,0,2)!=0 || symbol<=1 || symbol>n+1 ||
    ints_get(inventory,at+2,0)!=1 ? arena_set2(work,0,2,7,symbol) :
    ints_set(ints_set(ints_set(sa_select_template(ints_set(ints_set(ints_set(work,24,ints_get(symbols,1,0)),
      25,ints_get(inventory,at,0)),26,ints_get(inventory,at+1,0)),module,tokens,units,symbols),36,project ? 1 : 0),
      39,project ? ints_get(inventory,7,-1) : -1),7,ints_get(inventory,7,-1)== -3 ? 1 : 0);

// A compact native inventory owns its own row coordinates. The retired
// parse/lowering arena receives only live declaration blocks, in demand
// order; the original inventory stays immutable until publication.
/// Source-link helper for export call ok.
fn sl_export_call_ok(ok:int,i:int,inventory:ints,n:int,from:int) -> int
  ensures result==(let at=from+11*i,op=ints_get(inventory,at,0),
      symbol=ints_get(inventory,at+1,0),arity=ints_get(inventory,at+2,-1) in
    ok!=1 ? 0 : op!=19 && op!=61 ? 1 :
    symbol<=1 || symbol>n+1 || arity<0 || arity>6 ||
    op==61 && arity<2 || ints_get(inventory,sl_meta(symbol)+2,0)!=2 ||
    ints_get(inventory,sl_meta(symbol)+6,-1)!=arity ? 0 : 1);

/// Source-link helper for export one.
fn sl_export_one(work:ints,i:int,inventory:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let symbol=ints_get(inventory,sl_queue(n)+i,0),at=sl_meta(symbol),
      from=ints_get(inventory,at+3,-1),rows=ints_get(inventory,at+4,0),
      root=ints_get(inventory,at+5,0),arity=ints_get(inventory,at+6,-1),
      to=ints_get(work,5,0),end=to+15+11*rows in
    ints_get(work,1,0)!=1 ? work :
    symbol<=1 || symbol>n+1 || ints_get(inventory,at+2,0)!=2 ||
    rows<1 || rows>ints_get(inventory,3,0) || root<1 || root>rows ||
    arity<0 || arity>6 || from<sl_templates(n) || from+11*rows>ints_len(inventory) ||
    to<8 || end>ints_len(work) || iterate(sl_export_call_ok,rows,1,inventory,n,from)!=1 ? ints_set(work,1,0) :
    ints_set(ints_set(ints_set(
      iterate(sl_copy,11*rows,
        iterate(sl_copy,14,ints_set(work,to,symbol),inventory,at,to+1),
        inventory,from,to+15),to+4,to+15),5,end),7,ints_get(work,7,0)+rows);

/// Source-link helper for export finish.
fn sl_export_finish(work:ints,expected:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = ints_get(work,1,0)!=1 || ints_get(work,5,0)!=expected ||
    ints_get(work,7,0)!=ints_get(work,3,0) ? ints_set(work,1,0) : ints_set(work,7,0);

/// Source-link helper for inventory export.
fn sl_inventory_export(work:ints,inventory:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let rows=ints_get(inventory,3,0),count=ints_get(inventory,2,0),
      root=ints_get(inventory,4,0),used=8+15*count+11*rows in
    n<1 || ints_len(inventory)<sl_inventory_words(n) ||
    ints_get(inventory,0,0)!=1 || ints_get(inventory,7,0)!= -3 ||
    count<1 || count>n+2 || ints_get(inventory,1,0)!=count ||
    root<=1 || root>n+1 || rows<1 || rows>2*n ||
    used>ints_len(work) || ints_get(inventory,sl_meta(root)+2,0)!=2 ?
      ints_set(work,1,0) :
      sl_export_finish(iterate(sl_export_one,count,
        ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(work,
          0,61423),1,1),2,count),3,rows),4,root),5,8),6,n),7,0),
        inventory,n),used);

/// Source-link helper for copy.
fn sl_copy(s:ints,i:int,t:ints,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,to+i,ints_get(t,from+i,0));

/// Source-link helper for queue call.
fn sl_queue_call(s:ints,i:int,t:ints,from:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 || (ints_get(t,from+11*i,0)!=19 && ints_get(t,from+11*i,0)!=61) ? s :
    sl_queue_add(s,n,ints_get(t,from+11*i+1,0));

/// Source-link helper for collect done.
fn sl_collect_done(s:ints,template:ints,selection:ints,at:int,to:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let next=ints_get(s,1,0)+1 in
    ints_get(s,0,2)!=0 ? s :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      at+2,2),at+3,to),at+4,count),at+5,ints_get(template,4,0)),
      at+6,ints_get(selection,36,0)==1 ? ints_get(template,23,0) : ints_get(selection,3,0)),at+7,ints_get(selection,39,-1)>=0 ? 1 : ints_get(selection,6,0)),
      3,ints_get(s,3,0)+count),1,next);

/// Source-link helper for collect status.
fn sl_collect_status(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,1,0)==ints_get(s,2,0) ? ints_set(s,0,1) : s;

/// Source-link helper for collect arg type.
fn sl_collect_arg_type(s:ints,i:int,selection:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+8+i,ints_get(selection,36,0)==1 ? 1 : ints_get(selection,16+i,0));

/// Source-link helper for collect.
fn sl_collect(work:ints,template:ints,selection:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let symbol=sl_current(work,n),at=sl_meta(symbol),count=ints_get(template,2,0),
      from=ints_get(template,3,0),to=sl_templates(n)+11*ints_get(work,3,0),
      root=ints_get(template,4,0),arity=ints_get(selection,3,-1) in
    ints_get(work,0,2)!=0 || ints_get(template,0,0)!=1 || ints_get(selection,0,0)!=1 ||
    symbol<=1 || symbol>n+1 || ints_get(work,at+2,0)!=1 ||
    ints_get(work,at,0)!=ints_get(selection,1,0) ||
    // The raw scalar graph is a candidate. The independent source
    // verifier establishes call admission before an executable is accepted.
    count<1 || root<1 || root>count || arity<0 || arity>6 ||
    count+ints_get(work,3,0)>2*n || from<0 || from+11*count>ints_len(template) ||
    to+11*count>ints_len(work) ? arena_set2(work,0,2,7,symbol) :
    sl_collect_status(sl_collect_done(iterate(sl_queue_call,count,
      iterate(sl_collect_arg_type,6,iterate(sl_copy,11*count,work,template,from,to),selection,at),
      template,from,n),template,selection,at,to,count));

// Expansion workspace: compact header, up to the existing physical
// machine row bound, active frames, local-to-global row maps, application
// cache and an exact chained row interner. Cache exhaustion merely
// forgoes additional memoization; it does not change evaluation.
/// Source-link helper for row limit.
fn sl_row_limit() -> int ensures result==65536;
/// Source-link helper for frame base.
fn sl_frame_base() -> int ensures result==720960;
/// Source-link helper for map base.
fn sl_map_base(n:int) -> int ensures result==720984+12*n;
/// Source-link helper for cache base.
fn sl_cache_base(n:int) -> int ensures result==720985+14*n;
/// Source-link helper for memo base.
fn sl_memo_base(n:int) -> int ensures result==720991+17*n;
/// Source-link helper for bucket base.
fn sl_bucket_base(n:int) -> int ensures result==1310815+17*n;
/// Source-link helper for next base.
fn sl_next_base(n:int) -> int ensures result==1572959+17*n;
/// Source-link helper for demand base.
fn sl_demand_base(n:int) -> int ensures result==1638495+17*n;
/// Source-link helper for expansion words.
fn sl_expansion_words(n:int) -> int ensures result==2293855+17*n;
/// Source-link helper for frame.
fn sl_frame(s:ints) -> int ensures result==720960+12*(ints_get(s,5,0)-1);
/// Source-link helper for active.
fn sl_active(s:ints) -> int ensures result==ints_get(s,720960+12*(ints_get(s,5,0)-1),0);
/// Source-link helper for local.
fn sl_local(s:ints,frame:int,id:int) -> int
  ensures result==ints_get(s,ints_get(s,frame+2,0)+id-1,0);
/// Source-link helper for cache.
fn sl_cache(n:int,symbol:int) -> int ensures result==720985+14*n+3*symbol;
/// Source-link helper for memo.
fn sl_memo(n:int,id:int) -> int ensures result==720991+17*n+9*(id-1);

/// Source-link helper for frame arg.
fn sl_frame_arg(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+4+i,ints_get(s,16+i,0));

/// Source-link helper for push.
fn sl_push(s:ints,t:ints,n:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sl_meta(symbol),count=ints_get(t,at+4,0),depth=ints_get(s,5,0)+1,
      map=ints_get(s,6,0),frame=sl_frame_base()+12*(depth-1),cache=sl_cache(n,symbol) in
    symbol<=1 || symbol>n+1 || ints_get(t,at+2,0)!=2 ||
    count<1 || depth>n+2 || map<sl_map_base(n) || map+count>sl_cache_base(n) ||
    ints_get(s,cache+2,0)!=0 ? arena_set2(s,0,2,7,symbol) :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      iterate(sl_frame_arg,6,s,frame),frame,symbol),frame+1,1),frame+2,map),
      cache+2,1),5,depth),6,map+count);

/// Source-link helper for bind.
fn sl_bind(s:ints,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let frame=sl_frame(s),cursor=ints_get(s,frame+1,0) in
    row<1 || row>ints_get(s,2,0) || cursor<1 ? arena_set2(s,0,2,7,cursor) :
    ints_set(ints_set(s,ints_get(s,frame+2,0)+cursor-1,row),frame+1,cursor+1);

/// Source-link helper for root arg.
fn sl_root_arg(s:ints,i:int,t:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1,dst=sa_row(s,row) in
    ints_get(s,0,2)!=0 ? s :
    ints_get(t,at+8+i,0)!=1 ? arena_set2(s,0,2,7,i) :
    ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,dst),
      dst,1),dst+1,cc_arg_register(i)),2,row),16+i,row);

/// Source-link helper for expand init.
fn sl_expand_init(work:ints,inventory:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let symbol=ints_get(inventory,4,0),at=sl_meta(symbol),
      arity=ints_get(inventory,at+6,-1),type=ints_get(inventory,at+7,0) in
    ints_get(inventory,0,0)!=1 || n<0 || ints_len(work)<sl_expansion_words(n) ||
    symbol<=1 || symbol>n+1 || arity<0 || arity>6 || type!=0 && type!=1 ?
      arena_set2(work,0,2,7,symbol) :
    sl_push(iterate(sl_root_arg,arity,ints_set(ints_set(iterate(arena_zero,64,work),
      3,64),6,sl_map_base(n)),inventory,at),inventory,n,symbol);

/// Source-link helper for same pending.
fn sl_same_pending(s:ints,at:int) -> bool
  ensures result==(ints_get(s,at+1,-1)==ints_get(s,16,0) &&
    ints_get(s,at+2,-1)==ints_get(s,17,0) && ints_get(s,at+3,-1)==ints_get(s,18,0) &&
    ints_get(s,at+4,-1)==ints_get(s,19,0) && ints_get(s,at+5,-1)==ints_get(s,20,0) &&
    ints_get(s,at+6,-1)==ints_get(s,21,0));

// One exact interner for both computations and applications. Positive
// chain links name machine rows, negative links name cached applications.
// Hash collisions never establish identity; the full keys are compared.
/// Source-link helper for hash reduce.
fn sl_hash_reduce(v:int) -> int
  ensures result==v-131072*xc_digit(v,131072);

/// Source-link helper for application hash step.
fn sl_application_hash_step(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,12,sl_hash_reduce(31*ints_get(s,12,0)+ints_get(s,16+i,0)));

/// Source-link helper for application hash.
fn sl_application_hash(s:ints,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = iterate(sl_application_hash_step,6,ints_set(s,12,sl_hash_reduce(symbol+19)));

/// Source-link helper for memo probe.
fn sl_memo_probe(s:ints,i:int,n:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,9,0),at=sl_memo(n,-id) in
    id==0 || ints_get(s,10,0)>0 ? s :
    id>0 ? ints_set(s,9,ints_get(s,sl_next_base(n)+id-1,0)) :
    ints_get(s,at+8,0)==symbol && sl_same_pending(s,at) ?
      ints_set(s,10,ints_get(s,at+7,0)) : ints_set(s,9,ints_get(s,at,0));

/// Source-link helper for pending word.
fn sl_pending_word(s:ints,i:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,16+i,ints_get(s,frame+4+i,0));

/// Source-link helper for memo word.
fn sl_memo_word(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+1+i,ints_get(s,16+i,0));

/// Source-link helper for memo publish.
fn sl_memo_publish(s:ints,n:int,symbol:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,8,0)+1,at=sl_memo(n,id),
      bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    id>65536 ? s :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      iterate(sl_memo_word,6,s,at),at,ints_get(s,bucket,0)),at+7,row),at+8,symbol),
      bucket,-id),bucket+1,ints_get(s,bucket+1,0)+1),8,id);

/// Source-link helper for memo store.
fn sl_memo_store(s:ints,n:int,symbol:int,frame:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,8,0)>=65536 ? s :
    sl_memo_publish(sl_application_hash(iterate(sl_pending_word,6,s,frame),symbol),n,symbol,row);

/// Source-link helper for pop.
fn sl_pop(s:ints,n:int,symbol:int,map:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_bind(ints_set(ints_set(ints_set(s,sl_cache(n,symbol)+2,0),
      6,map),5,ints_get(s,5,0)-1),row);

/// Source-link helper for return.
fn sl_return(s:ints,t:ints,n:int,symbol:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sl_meta(symbol),row=sl_local(s,frame,ints_get(t,at+5,0)),
      type=sa_row_type(s,row),declared=ints_get(t,at+7,0) in
    row<1 || type==0 || declared!=0 && declared!=type ? arena_set2(s,0,2,7,symbol) :
    ints_get(s,5,0)==1 ? (type!=1 ? arena_set2(s,0,2,7,symbol) : ints_set(ints_set(s,4,row),0,1)) :
    sl_pop(sl_memo_store(s,n,symbol,frame,row),n,symbol,ints_get(s,frame+2,0),row);

/// Source-link helper for call argument.
fn sl_call_argument(s:ints,i:int,t:ints,at:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let callee=ints_get(t,at+1,0),argc=ints_get(t,sl_meta(callee)+6,-1),
      local=ints_get(t,at+3+i,0),row=sl_local(s,frame,local) in
    ints_get(s,0,2)!=0 ? s :
    i>=argc ? ints_set(s,16+i,0) :
    local<1 || local>=ints_get(s,frame+1,0) || row<1 ||
      sa_row_type(s,row)!=ints_get(t,sl_meta(callee)+8+i,0) ? arena_set2(s,0,2,7,callee) :
    ints_set(s,16+i,row);

/// Source-link helper for application.
fn sl_application(s:ints,t:ints,n:int,callee:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,10,0)>0 ? sl_bind(s,ints_get(s,10,0)) : sl_push(s,t,n,callee);

/// Source-link helper for call hashed.
fn sl_call_hashed(s:ints,t:ints,n:int,callee:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    sl_application(iterate(sl_memo_probe,ints_get(s,bucket+1,0),
      ints_set(ints_set(s,9,ints_get(s,bucket,0)),10,0),n,callee),t,n,callee);

/// Source-link helper for call cached.
fn sl_call_cached(s:ints,t:ints,n:int,callee:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sl_call_hashed(sl_application_hash(s,callee),t,n,callee);

/// Source-link helper for call.
fn sl_call(s:ints,t:ints,n:int,at:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let callee=ints_get(t,at+1,0),argc=ints_get(t,at+2,-1) in
    callee<=1 || callee>n+1 || ints_get(t,sl_meta(callee)+2,0)!=2 ||
    argc<0 || argc>6 || argc!=ints_get(t,sl_meta(callee)+6,-1) ||
    ints_get(s,sl_cache(n,callee)+2,0)!=0 ?
      arena_set2(s,0,2,7,callee) :
    sl_call_cached(iterate(sl_call_argument,6,s,t,at,frame),t,n,callee);

// Exact machine-row identity. A small bounded arithmetic hash only
// selects a chain; all eleven fields must compare equal before reuse.
/// Source-link helper for hash step.
fn sl_hash_step(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let v=31*ints_get(s,12,0)+ints_get(s,32+i,0) in
    ints_set(s,12,v-131072*xc_digit(v,131072));

/// Source-link helper for same row.
fn sl_same_row(s:ints,at:int) -> bool
  ensures result==(ints_get(s,32,-1)==ints_get(s,at,-2) &&
    ints_get(s,33,-1)==ints_get(s,at+1,-2) && ints_get(s,34,-1)==ints_get(s,at+2,-2) &&
    ints_get(s,35,-1)==ints_get(s,at+3,-2) && ints_get(s,36,-1)==ints_get(s,at+4,-2) &&
    ints_get(s,37,-1)==ints_get(s,at+5,-2) && ints_get(s,38,-1)==ints_get(s,at+6,-2) &&
    ints_get(s,39,-1)==ints_get(s,at+7,-2) && ints_get(s,40,-1)==ints_get(s,at+8,-2) &&
    ints_get(s,41,-1)==ints_get(s,at+9,-2) && ints_get(s,42,-1)==ints_get(s,at+10,-2));

/// Source-link helper for row probe.
fn sl_row_probe(s:ints,i:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,9,0) in
    id==0 || ints_get(s,10,0)>0 ? s :
    id<0 ? ints_set(s,9,ints_get(s,sl_memo(n,-id),0)) :
    sl_same_row(s,sa_row(s,id)) ? ints_set(s,10,id) :
    ints_set(s,9,ints_get(s,sl_next_base(n)+id-1,0));

/// Source-link helper for row word.
fn sl_row_word(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+i,ints_get(s,32+i,0));

/// Source-link helper for publish row.
fn sl_publish_row(s:ints,n:int,bucket:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1,hit=ints_get(s,10,0) in
    hit>0 ? s :
    row>sl_row_limit() ? arena_set2(s,0,2,7,row) :
    ints_set(ints_set(ints_set(ints_set(ints_set(
      iterate(sl_row_word,11,s,sa_row(s,row)),sl_next_base(n)+row-1,ints_get(s,bucket,0)),
      bucket,row),bucket+1,ints_get(s,bucket+1,0)+1),2,row),10,row);

/// Source-link helper for intern hashed.
fn sl_intern_hashed(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    sl_publish_row(iterate(sl_row_probe,ints_get(s,bucket+1,0),
      ints_set(ints_set(s,9,ints_get(s,bucket,0)),10,0),n),n,bucket);

// Intern an immutable row without advancing the active declaration.
// Compound value observations can reuse the same interner for each of
// their scalar subexpressions and bind the final result exactly once.
/// Source-link helper for intern value.
fn sl_intern_value(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sl_intern_hashed(iterate(sl_hash_step,11,ints_set(s,12,0)),n);

/// Source-link helper for bind value.
fn sl_bind_value(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s : sl_bind(s,ints_get(s,10,0));

/// Source-link helper for intern.
fn sl_intern(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_bind_value(sl_intern_value(s,n));

// Structural values are rows in the same exact interner. They have no
// machine instruction: only scalar observations become live at emission.
// For a sequence row, slots 5 and 6 are its length and uniform element
// (zero means that no single uniform element has been established).
/// Symbolic value helper for fact.
fn sv_fact(s:ints,row:int,slot:int) -> int
  ensures result==ints_get(s,sa_row(s,row)+slot,0);

/// Symbolic value helper for op.
fn sv_op(s:ints,row:int) -> int
  ensures result==(row>0 ? sv_fact(s,row,0) : 0);

/// Symbolic value helper for length.
fn sv_length(s:ints,row:int) -> int ensures result==sv_fact(s,row,5);
/// Symbolic value helper for uniform.
fn sv_uniform(s:ints,row:int) -> int ensures result==sv_fact(s,row,6);

/// Symbolic value helper for row head fields (op, a, b, c).
fn sv_row_head(s:ints,op:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(ints_set(
    iterate(sa_clear,11,s,32),32,op),33,a),34,b),35,c);

/// Symbolic value helper for row tail fields (type, length, uniform).
fn sv_row_tail(s:ints,type:int,length:int,uniform:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(s,36,type),37,length),38,uniform);

/// Symbolic value helper for interning a row with default (0, 0, 0) tail fields.
fn sv_row_zero(s:ints,n:int,op:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_intern_value(sv_row_head(s,op,a,b,c),n);

/// Symbolic value helper for setting tail fields and interning a prepared row.
fn sv_row_typed(s:ints,n:int,type:int,length:int,uniform:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_intern_value(sv_row_tail(s,type,length,uniform),n);

/// Symbolic value helper for number.
fn sv_number(s:ints,n:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = value<0 || value>sl_row_limit()+1 ? arena_set2(s,0,2,7,value) :
    value<256 ? sv_row_zero(s,n,2,0,0,value) :
    sl_intern_value(sa_shape_small_int_bytes(sv_row_head(s,2,0,0,0),35,value),n);

/// Symbolic value helper for boolean.
fn sv_boolean(s:ints,n:int,value:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_row_zero(s,n,value ? 18 : 17,0,0,0);

/// Symbolic value helper for pick.
fn sv_pick(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=sv_op(s,condition) in
    ints_get(s,0,2)!=0 ? s :
    op==18 || a==b ? ints_set(s,10,a) :
    op==17 ? ints_set(s,10,b) :
    sv_row_typed(sv_row_head(s,16,condition,a,b),n,sa_row_type(s,a),0,0);

// Constant extent arithmetic uses the exact same eight literal bytes
// as the native scalar emitter. Do not fold a signed overflow into a
// different mathematical integer: leave that expression to refinement.
/// Symbolic value helper for arithmetic byte.
fn sv_arithmetic_byte(s:ints,i:int,a:int,b:int,subtract:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_fact(s,a,3+i),y=sv_fact(s,b,3+i),
      v=x+(subtract ? -y : y)+ints_get(s,13,0),
      carry=v<0 ? -1 : v>=256 ? 1 : 0 in
    ints_set(ints_set(s,35+i,v-256*carry),13,carry);

/// Symbolic value helper for arithmetic done.
fn sv_arithmetic_done(s:ints,n:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_fact(s,a,10)>=128,y=sv_fact(s,b,10)>=128,z=ints_get(s,42,0)>=128,
      overflow=op==3 ? x==y && x!=z : x!=y && x!=z in
    overflow ? sv_row_zero(s,n,op,a,b,0) : sl_intern_value(s,n);

/// Symbolic value helper for arithmetic.
fn sv_arithmetic(s:ints,n:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_op(s,a)==2 && sv_op(s,b)==2 ?
      sv_arithmetic_done(iterate(sv_arithmetic_byte,8,
        ints_set(ints_set(iterate(sa_clear,11,s,32),32,2),13,0),a,b,op==4),n,op,a,b) :
    sv_row_zero(s,n,op,a,b,0);

/// Symbolic value helper for compare byte.
fn sv_compare_byte(value:int,i:int,s:ints,a:int,b:int) -> int
  ensures result==(let x=sv_fact(s,a,3+i),y=sv_fact(s,b,3+i),
    l=i==7 && x>=128 ? x-256 : x,r=i==7 && y>=128 ? y-256 : y in
    l<r ? -1 : l>r ? 1 : value);

/// Symbolic value helper for compare value.
fn sv_compare_value(op:int,order:int) -> bool
  ensures result==(op==7 ? order<0 : op==8 ? order<=0 :
    op==9 ? order>0 : op==10 ? order>=0 : op==11 ? order==0 : order!=0);

/// Symbolic value helper for compare.
fn sv_compare(s:ints,n:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = a==b ? sv_boolean(s,n,sv_compare_value(op,0)) :
    sv_op(s,a)==2 && sv_op(s,b)==2 ?
      sv_boolean(s,n,sv_compare_value(op,iterate(sv_compare_byte,8,0,s,a,b))) :
    sv_row_zero(s,n,op,a,b,0);

/// Symbolic value helper for and.
fn sv_and(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_op(s,a),y=sv_op(s,b) in
    x==17 || y==18 || a==b ? ints_set(s,10,a) :
    y==17 || x==18 ? ints_set(s,10,b) :
    sv_row_zero(s,n,13,a,b,0);

// A sequence records one existing element identity and a saturated
// upper extent. These are derived view facts, not materialized cells.
// The upper extent is only needed by unaligned equality; aligned and
// uniform repeated graphs do not depend on the expanded logical length.
/// Symbolic value helper for sample.
fn sv_sample(s:ints,row:int) -> int
  ensures result==(row<=0 ? 0 : sv_fact(s,row,7));

/// Symbolic value helper for bound.
fn sv_bound(s:ints,row:int) -> int
  ensures result==(row<=0 ? 0 : sv_fact(s,row,8));

/// Symbolic value helper for bound add.
fn sv_bound_add(a:int,b:int) -> int
  ensures result==(a+b>sl_row_limit()+1 ? sl_row_limit()+1 : a+b);

/// Symbolic value helper for first.
fn sv_first(a:int,b:int) -> int ensures result==(a>0 ? a : b);

/// Symbolic value helper for setting view metadata and interning a prepared row.
fn sv_view_commit(s:ints,n:int,sample:int,bound:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_intern_value(ints_set(ints_set(s,39,sample),40,bound),n);

/// Symbolic value helper for length row finishing from prepared head slots 32..35.
fn sv_length_row(s:ints,n:int,uniform:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=ints_get(s,32,0),a=ints_get(s,33,0),b=ints_get(s,34,0),c=ints_get(s,35,0),
      sample=op==20 ? 0 : op==21 ? b :
        op==22 ? sv_first(sv_sample(s,a),sv_sample(s,b)) : sv_first(sv_sample(s,b),sv_sample(s,c)),
      x=sv_bound(s,b),y=sv_bound(s,c),
      bound=op==20 ? 0 : op==21 ? sv_bound_add(sv_bound(s,a),1) :
        op==22 ? sv_bound_add(sv_bound(s,a),x) : x>y ? x : y in
    sv_view_commit(sv_row_tail(s,op==22 ? sa_row_type(s,a) : op==24 ? sa_row_type(s,b) : 4,
      ints_get(s,10,0),uniform),n,sample,bound);

/// Symbolic value helper for empty ready.
fn sv_empty_ready(s:ints,n:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_view_commit(sv_row_tail(sv_row_head(s,20,0,0,0),type,ints_get(s,10,0),0),n,0,0);

/// Symbolic value helper for empty.
fn sv_empty(s:ints,n:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_empty_ready(sv_number(s,n,0),n,type);

/// Symbolic value helper for append view.
fn sv_append_view(s:ints,n:int,prefix:int,item:int,type:int,uniform:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_view_commit(sv_row_tail(sv_row_head(s,21,prefix,item,0),type,ints_get(s,10,0),uniform),n,item,sv_bound_add(sv_bound(s,prefix),1));

/// Symbolic value helper for append length.
fn sv_append_length(s:ints,n:int,prefix:int,item:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let one=ints_get(s,10,0),
      u=prefix==0 || sv_uniform(s,prefix)==item ? item : 0 in
    sv_append_view(prefix==0 ? s : sv_arithmetic(s,n,3,sv_length(s,prefix),one),
      n,prefix,item,type,u);

/// Symbolic value helper for value type.
fn sv_value_type(type:int) -> bool
  ensures result==(type>=1 && type<=6);

/// Symbolic value helper for append.
fn sv_append(s:ints,n:int,prefix:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = !sv_value_type(sa_row_type(s,item)) || prefix!=0 && sa_row_type(s,prefix)!=4 ?
      arena_set2(s,0,2,7,item) : sv_append_length(sv_number(s,n,1),n,
        sv_op(s,prefix)==20 ? 0 : prefix,item,4);

/// Symbolic value helper for text append item.
fn sv_text_append_item(s:ints,n:int,prefix:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_append_length(sv_number(s,n,1),n,prefix,ints_get(s,10,0),3);

/// Symbolic value helper for text append.
fn sv_text_append(s:ints,n:int,prefix:int,unit:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = unit<0 || unit>65535 || prefix!=0 && sa_row_type(s,prefix)!=3 ? arena_set2(s,0,2,7,prefix) :
    sv_text_append_item(sv_number(s,n,unit),n,prefix);

/// Symbolic value helper for concat.
fn sv_concat(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = (sa_row_type(s,a)!=4 && sa_row_type(s,a)!=3) || sa_row_type(s,a)!=sa_row_type(s,b) ? arena_set2(s,0,2,7,a) :
    sv_op(s,a)==20 ? ints_set(s,10,b) :
    sv_op(s,b)==20 ? ints_set(s,10,a) :
    sv_length_row(sv_row_head(sv_arithmetic(s,n,3,sv_length(s,a),sv_length(s,b)),22,a,b,0),n,sv_uniform(s,a)==sv_uniform(s,b) ? sv_uniform(s,a) : 0);

/// Symbolic value helper for update.
fn sv_update(s:ints,n:int,base:int,index:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,base)!=4 || sa_row_type(s,index)!=1 || !sv_value_type(sa_row_type(s,item)) ?
      arena_set2(s,0,2,7,base) :
    sv_op(s,base)==20 || sv_uniform(s,base)==item ? ints_set(s,10,base) :
    sv_view_commit(sv_row_tail(sv_row_head(s,23,base,index,item),4,sv_length(s,base),0),n,item,sv_bound(s,base));

/// Symbolic value helper for choice.
fn sv_choice(s:ints,n:int,c:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,c)!=2 || (sa_row_type(s,a)!=4 && sa_row_type(s,a)!=3) ||
    sa_row_type(s,a)!=sa_row_type(s,b) ? arena_set2(s,0,2,7,a) :
    a==b || sv_op(s,c)==18 ? ints_set(s,10,a) :
    sv_op(s,c)==17 ? ints_set(s,10,b) :
    sv_length_row(sv_row_head(sv_pick(s,n,c,sv_length(s,a),sv_length(s,b)),24,c,a,b),n,sv_uniform(s,a)==sv_uniform(s,b) ? sv_uniform(s,a) : 0);

// An element observation is a memoized continuation over immutable
// views. Its exact key (view,index,fallback) uses the existing application
// table with a separate operation identity, not a second cache.

/// Symbolic value helper for frame.
fn sv_frame(n:int,depth:int) -> int
  ensures result==sl_demand_base(n)+10*(depth-1);

/// Symbolic value helper for read key.
fn sv_read_key(s:ints,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,16,vw),17,index),18,fallback),19,0),20,0),21,0);

// Every structural observation uses one continuation geometry and
// exact memo protocol. The operation kind is part of the memo key.
/// Symbolic value helper for demand push.
fn sv_demand_push(s:ints,n:int,a:int,b:int,c:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,11,0)+1,at=sv_frame(n,depth),
      count=ints_get(s,15,0)+1 in
    depth>sl_row_limit() || count>sl_row_limit() ? arena_set2(s,0,2,7,a) :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      s,at,a),at+1,b),at+2,c),at+3,0),at+8,kind),11,depth),15,count);

/// Symbolic value helper for demand probed.
fn sv_demand_probed(s:ints,n:int,a:int,b:int,c:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,10,0)>0 ? s : sv_demand_push(s,n,a,b,c,kind);

/// Symbolic value helper for demand probe.
fn sv_demand_probe(s:ints,n:int,a:int,b:int,c:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    sv_demand_probed(iterate(sl_memo_probe,ints_get(s,bucket+1,0),
      ints_set(ints_set(s,9,ints_get(s,bucket,0)),10,0),n,-1-kind),n,a,b,c,kind);

/// Symbolic value helper for demand.
fn sv_demand(s:ints,n:int,a:int,b:int,c:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_demand_probe(sl_application_hash(sv_read_key(s,a,b,c),-1-kind),n,a,b,c,kind);

/// Symbolic value helper for demand publish.
fn sv_demand_publish(s:ints,n:int,row:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)) in
    sl_memo_publish(sl_application_hash(sv_read_key(s,ints_get(s,at,0),
      ints_get(s,at+1,0),ints_get(s,at+2,0)),-1-kind),n,-1-kind,row);

/// Symbolic value helper for request.
fn sv_request(s:ints,n:int,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    (sa_row_type(s,vw)!=4 && sa_row_type(s,vw)!=3) || sa_row_type(s,index)!=1 || !sv_value_type(sa_row_type(s,fallback)) ?
      arena_set2(s,0,2,7,vw) :
    sv_demand(s,n,vw,index,fallback,0);

/// Symbolic value helper for read pop.
fn sv_read_pop(s:ints,depth:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = depth==1 ? sl_bind_value(ints_set(ints_set(s,11,0),10,row)) :
    ints_set(ints_set(s,11,depth-1),10,row);

/// Symbolic value helper for finish read.
fn sv_finish_read(s:ints,n:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,11,0) in
    ints_get(s,0,2)!=0 ? s :
    row<1 || depth<1 || sa_row_type(s,row)!=sa_row_type(s,ints_get(s,sv_frame(n,depth)+2,0)) ?
      arena_set2(s,0,2,7,row) :
    sv_read_pop(sv_demand_publish(s,n,row,0),depth,row);

/// Symbolic value helper for finish value.
fn sv_finish_value(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_finish_read(s,n,ints_get(s,10,0));

/// Symbolic value helper for valid end.
fn sv_valid_end(s:ints,n:int,low:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_and(s,n,low,ints_get(s,10,0));

/// Symbolic value helper for valid high.
fn sv_valid_high(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_valid_end(sv_compare(s,n,7,index,sv_length(s,vw)),n,ints_get(s,10,0));

/// Symbolic value helper for is one.
fn sv_is_one(s:ints,row:int) -> bool
  ensures result==(sv_op(s,row)==2 && sv_fact(s,row,3)==1 &&
    sv_fact(s,row,4)==0 && sv_fact(s,row,5)==0 && sv_fact(s,row,6)==0 &&
    sv_fact(s,row,7)==0 && sv_fact(s,row,8)==0 && sv_fact(s,row,9)==0 && sv_fact(s,row,10)==0);

/// Symbolic value helper for valid low.
fn sv_valid_low(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_is_one(s,sv_length(s,vw)) ? sv_compare(s,n,11,index,ints_get(s,10,0)) :
    sv_valid_high(sv_compare(s,n,10,index,ints_get(s,10,0)),n,vw,index);

/// Symbolic value helper for valid index.
fn sv_valid_index(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_valid_low(sv_number(s,n,0),n,vw,index);

/// Symbolic value helper for uniform value.
fn sv_uniform_value(s:ints,n:int,vw:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_finish_value(sr_select_value(s,n,ints_get(s,10,0),sv_uniform(s,vw),fallback),n);

/// Symbolic value helper for read uniform.
fn sv_read_uniform(s:ints,n:int,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_uniform_value(sv_valid_index(s,n,vw,index),n,vw,fallback);

/// Symbolic value helper for read element.
fn sv_read_element(s:ints,n:int,test:int,item:int,base:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let frame=sv_frame(n,ints_get(s,11,0)),fallback=ints_get(s,frame+2,0) in
    sv_op(s,test)==18 ? sv_finish_read(s,n,item) :
    base==0 ? sv_finish_value(sr_select_value(s,n,test,item,fallback),n) :
    sv_request(ints_set(ints_set(ints_set(s,frame+3,1),frame+4,test),frame+5,item),
      n,base,index,fallback);

/// Symbolic value helper for read tested.
fn sv_read_tested(s:ints,n:int,item:int,base:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_element(s,n,ints_get(s,10,0),item,base,index);

/// Symbolic value helper for append test.
fn sv_append_test(s:ints,n:int,prefix:int,item:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_tested(sv_compare(s,n,11,index,ints_get(s,10,0)),n,item,prefix,index);

/// Symbolic value helper for read append.
fn sv_read_append(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let prefix=sv_fact(s,vw,1),item=sv_fact(s,vw,2) in
    sv_append_test(prefix==0 ? sv_number(s,n,0) : ints_set(s,10,sv_length(s,prefix)),
      n,prefix,item,index);

/// Symbolic value helper for update test.
fn sv_update_test(s:ints,n:int,item:int,base:int,index:int,condition:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_tested(sv_and(s,n,condition,ints_get(s,10,0)),n,item,base,index);

/// Symbolic value helper for update equal.
fn sv_update_equal(s:ints,n:int,base:int,at:int,item:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_update_test(sv_compare(s,n,11,index,at),n,item,base,index,ints_get(s,10,0));

/// Symbolic value helper for read update.
fn sv_read_update(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_update_equal(sv_valid_index(s,n,vw,index),n,
      sv_fact(s,vw,1),sv_fact(s,vw,2),sv_fact(s,vw,3),index);

// Branch continuations store only requested coordinates. The single
// repeated-view case needs one transformed index, not two traversals.

/// Symbolic value helper for staging read branch fallback target.
fn sv_rb_set(s:ints,n:int,b:int,bi:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)) in ints_set(ints_set(s,at+6,b),at+7,bi);

/// Symbolic value helper for read branch.
fn sv_read_branch(s:ints,n:int,test:int,a:int,ai:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)),fallback=ints_get(s,at+2,0),
      b=ints_get(s,at+6,0),bi=ints_get(s,at+7,0),
      op=sv_op(s,test) in
    op==18 || a==b && ai==bi ? sv_request(ints_set(s,at+3,4),n,a,ai,fallback) :
    op==17 ? sv_request(ints_set(s,at+3,4),n,b,bi,fallback) :
    sv_request(ints_set(ints_set(s,at+3,2),at+4,test),n,a,ai,fallback);

/// Symbolic value helper for concat safe.
fn sv_concat_safe(s:ints,n:int,a:int,b:int,index:int,test:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let shifted=ints_get(s,10,0) in
    a==b ? sv_read_branch(sv_rb_set(s,n,b,shifted),n,test,a,shifted) :
    sv_read_branch(sv_rb_set(s,n,b,shifted),n,test,a,index);

/// Symbolic value helper for concat shift.
fn sv_concat_shift(s:ints,n:int,a:int,b:int,index:int,test:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_concat_safe(sv_pick(s,n,test,index,ints_get(s,10,0)),n,a,b,index,test);

/// Symbolic value helper for concat test.
fn sv_concat_test(s:ints,n:int,a:int,b:int,index:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let test=ints_get(s,10,0) in
    sv_op(s,test)==18 ? sv_read_branch(sv_rb_set(s,n,b,index),n,test,a,index) :
    sv_concat_shift(sv_arithmetic(s,n,4,index,length),n,a,b,index,test);

/// Symbolic value helper for read concat.
fn sv_read_concat(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=sv_fact(s,vw,1),b=sv_fact(s,vw,2),length=sv_length(s,a) in
    sv_concat_test(sv_compare(s,n,7,index,length),n,a,b,index,length);

/// Symbolic value helper for region.
fn sv_region(s:ints,n:int,op:int,pointer:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==44 ? sv_view_commit(sv_row_tail(sv_row_head(s,44,pointer,count,0),4,count,0),n,0,sl_row_limit()+1) :
    sv_view_commit(sv_row_tail(sv_row_head(s,45,pointer,count,0),3,count,0),n,0,sl_row_limit()+1);

/// Symbolic value helper for region element.
fn sv_region_element(s:ints,n:int,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,fallback)!=1 ? arena_set2(s,0,2,7,vw) :
    sv_finish_value(sv_row_typed(sv_row_head(s,sv_op(s,vw)==44 ? 42 : 43,sv_fact(s,vw,1),sv_length(s,vw),index),n,fallback,0,0),n);

// A text slice is another immutable coordinate view. Clamp both ends
// before subtraction. An invalid demand receives the original fallback;
// the translated index is formed only from a bounded relative index.
/// Symbolic value helper for clamp high.
fn sv_clamp_high(s:ints,n:int,value:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_pick(s,n,ints_get(s,10,0),length,value);

/// Symbolic value helper for clamp value.
fn sv_clamp_value(s:ints,n:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_clamp_high(sv_compare(s,n,9,ints_get(s,10,0),length),n,ints_get(s,10,0),length);

/// Symbolic value helper for clamp low.
fn sv_clamp_low(s:ints,n:int,index:int,zero:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_clamp_value(sv_pick(s,n,ints_get(s,10,0),zero,index),n,length);

/// Symbolic value helper for clamp zero.
fn sv_clamp_zero(s:ints,n:int,index:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_clamp_low(sv_compare(s,n,7,index,ints_get(s,10,0)),n,index,ints_get(s,10,0),length);

/// Symbolic value helper for clamp.
fn sv_clamp(s:ints,n:int,index:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_clamp_zero(sv_number(s,n,0),n,index,length);

/// Symbolic value helper for slice row.
fn sv_slice_row(s:ints,n:int,base:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_view_commit(sv_row_tail(sv_row_head(s,49,base,start,0),3,ints_get(s,10,0),sv_uniform(s,base)),n,sv_sample(s,base),sv_bound(s,base));

/// Symbolic value helper for slice length.
fn sv_slice_length(s:ints,n:int,base:int,start:int,delta:int,zero:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_row(sv_pick(s,n,ints_get(s,10,0),zero,delta),n,base,start);

/// Symbolic value helper for slice zero.
fn sv_slice_zero(s:ints,n:int,base:int,start:int,delta:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_length(sv_compare(s,n,7,delta,ints_get(s,10,0)),n,
    base,start,delta,ints_get(s,10,0));

/// Symbolic value helper for slice delta.
fn sv_slice_delta(s:ints,n:int,base:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_zero(sv_number(s,n,0),n,base,start,ints_get(s,10,0));

/// Symbolic value helper for slice end.
fn sv_slice_end(s:ints,n:int,base:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_delta(sv_arithmetic(s,n,4,ints_get(s,10,0),start),n,base,start);

/// Symbolic value helper for slice start.
fn sv_slice_start(s:ints,n:int,base:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_end(sv_clamp(s,n,to,sv_length(s,base)),n,base,ints_get(s,10,0));

/// Symbolic value helper for slice.
fn sv_slice(s:ints,n:int,base:int,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,base)!=3 || sa_row_type(s,from)!=1 || sa_row_type(s,to)!=1 ?
    arena_set2(s,0,2,7,base) : sv_slice_start(sv_clamp(s,n,from,sv_length(s,base)),n,base,to);

/// Symbolic value helper for slice read shifted.
fn sv_slice_read_shifted(s:ints,n:int,base:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)) in
    sv_request(ints_set(s,at+3,4),n,base,ints_get(s,10,0),ints_get(s,at+2,0));

/// Symbolic value helper for slice read final.
fn sv_slice_read_final(s:ints,n:int,base:int,valid:int,shifted:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_shifted(sv_pick(s,n,valid,shifted,ints_get(s,10,0)),n,base);

/// Symbolic value helper for slice read add.
fn sv_slice_read_add(s:ints,n:int,vw:int,valid:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_final(sv_negative_one(s,n),n,sv_fact(s,vw,1),valid,ints_get(s,10,0));

/// Symbolic value helper for slice read safe.
fn sv_slice_read_safe(s:ints,n:int,vw:int,valid:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_add(sv_arithmetic(s,n,3,sv_fact(s,vw,2),ints_get(s,10,0)),n,vw,valid);

/// Symbolic value helper for slice read zero.
fn sv_slice_read_zero(s:ints,n:int,vw:int,index:int,valid:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_safe(sv_pick(s,n,valid,index,ints_get(s,10,0)),n,vw,valid);

/// Symbolic value helper for slice read valid.
fn sv_slice_read_valid(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_op(s,ints_get(s,10,0))==17 ?
    sv_finish_read(s,n,ints_get(s,sv_frame(n,ints_get(s,11,0))+2,0)) :
    sv_slice_read_zero(sv_number(s,n,0),n,vw,index,ints_get(s,10,0));

/// Symbolic value helper for read slice.
fn sv_read_slice(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_valid(sv_valid_index(s,n,vw,index),n,vw,index);

/// Symbolic value helper for read open.
fn sv_read_open(s:ints,n:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let vw=ints_get(s,frame,0),index=ints_get(s,frame+1,0),
      fallback=ints_get(s,frame+2,0),op=sv_op(s,vw) in
    op==44 || op==45 ? sv_region_element(s,n,vw,index,fallback) :
    op==20 ? sv_finish_read(s,n,fallback) :
    sv_uniform(s,vw)>0 ? sv_read_uniform(s,n,vw,index,fallback) :
    op==21 ? sv_read_append(s,n,vw,index) :
    op==22 ? sv_read_concat(s,n,vw,index) :
    op==23 ? sv_read_update(s,n,vw,index) :
    op==49 ? sv_read_slice(s,n,vw,index) :
    op==24 ? sv_read_branch(sv_rb_set(s,n,sv_fact(s,vw,3),index),n,sv_fact(s,vw,1),
      sv_fact(s,vw,2),index) : arena_set2(s,0,2,7,vw);

/// Symbolic value helper for read step.
fn sv_read_step(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)),phase=ints_get(s,at+3,-1),
      returned=ints_get(s,10,0),condition=ints_get(s,at+4,0) in
    ints_get(s,at+8,0)==2 ? sr_equal_step(s,n,at) :
    ints_get(s,at+8,0)>0 ? sv_struct_step(s,n,at,ints_get(s,at+8,0)) :
    phase==0 ? sv_read_open(s,n,at) :
    phase==1 || phase==3 ?
      sv_finish_value(sr_select_value(s,n,condition,ints_get(s,at+5,0),returned),n) :
    phase==2 ? sv_request(ints_set(ints_set(s,at+3,3),at+5,returned),n,
      ints_get(s,at+6,0),ints_get(s,at+7,0),ints_get(s,at+2,0)) :
    phase==4 ? sv_finish_read(s,n,returned) : arena_set2(s,0,2,7,phase);

/// Symbolic value helper for read started.
fn sv_read_started(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,11,0)==0 ? sl_bind_value(s) : s;

/// Symbolic value helper for read start.
fn sv_read_start(s:ints,n:int,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_started(sv_request(s,n,vw,index,fallback));

// Named products use a compressed persistent binary radix map over
// exact symbol identities. A branch is identified by its dyadic split
// and half extent, not by the order in which its fields were supplied.
// All nodes are ordinary rows in the same immutable exact interner.
/// Symbolic region helper for leaf.
fn sr_leaf(s:ints,n:int,label:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_row_typed(sv_row_head(s,28,label,item,0),n,5,label,0);

/// Symbolic region helper for half power.
fn sr_half_power(p:int) -> int
  ensures result==(p>=33554432 ? 16777216*xc_digit(p,33554432) :
    p>=131072 ? 65536*xc_digit(p,131072) :
    p>=512 ? 256*xc_digit(p,512) : xc_digit(p,2));

/// Symbolic region helper for split step.
fn sr_split_step(s:ints,i:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let mid=ints_get(s,13,0),half=ints_get(s,14,0),next=sr_half_power(half) in
    (a<mid)==(b<mid) && half>1 ?
      ints_set(ints_set(s,13,a<mid ? mid-next : mid+next),14,next) : s;

/// Symbolic region helper for branch.
fn sr_branch(s:ints,n:int,left:int,right:int,mid:int,half:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_row_typed(sv_row_head(s,30,left,right,mid),n,5,mid-half,half);

/// Symbolic region helper for join done.
fn sr_join_done(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let mid=ints_get(s,13,0),half=ints_get(s,14,0),
      x=sv_fact(s,a,5),y=sv_fact(s,b,5) in
    (x<mid)==(y<mid) ? arena_set2(s,0,2,7,a) :
    sr_branch(s,n,x<mid ? a : b,x<mid ? b : a,mid,half);

/// Symbolic region helper for join.
fn sr_join(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_join_done(iterate(sr_split_step,31,
      ints_set(ints_set(s,13,1073741824),14,1073741824),
      sv_fact(s,a,5),sv_fact(s,b,5)),n,a,b);

/// Symbolic region helper for insert down.
fn sr_insert_down(s:ints,n:int,current:int,label:int,depth:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let mid=sv_fact(s,current,3),at=sv_frame(n,depth+1),
      next=sv_fact(s,current,label<mid ? 1 : 2) in
    depth>=31 || next<1 ? arena_set2(s,0,2,7,current) :
    ints_set(ints_set(ints_set(s,at,current),43,next),45,depth+1);

/// Symbolic region helper for insert turn.
fn sr_insert_turn(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,46,1);

/// Symbolic region helper for insert open.
fn sr_insert_open(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let current=ints_get(s,43,0),leaf=ints_get(s,44,0),depth=ints_get(s,45,0),
      label=sv_fact(s,leaf,1),op=sv_op(s,current),
      mid=sv_fact(s,current,3),half=sv_fact(s,current,6) in
    current==0 || op==27 ? sr_insert_turn(ints_set(s,10,leaf)) :
    op==28 && sv_fact(s,current,1)==label ? arena_set2(s,0,2,7,label) :
    op==30 && label>=mid-half && label<mid+half ?
      sr_insert_down(s,n,current,label,depth) :
    op==28 || op==30 ? sr_insert_turn(sr_join(s,n,current,leaf)) : arena_set2(s,0,2,7,current);

/// Symbolic region helper for insert up.
fn sr_insert_up(s:ints,n:int,depth:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let parent=ints_get(s,sv_frame(n,depth),0),row=ints_get(s,10,0),
      mid=sv_fact(s,parent,3),half=sv_fact(s,parent,6),
      label=sv_fact(s,ints_get(s,44,0),1) in
    ints_set(sr_branch(s,n,label<mid ? row : sv_fact(s,parent,1),
      label<mid ? sv_fact(s,parent,2) : row,mid,half),45,depth-1);

/// Symbolic region helper for insert step.
fn sr_insert_step(s:ints,i:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let phase=ints_get(s,46,0),depth=ints_get(s,45,0) in
    ints_get(s,0,2)!=0 || phase==2 ? s :
    phase==0 ? sr_insert_open(s,n) :
    depth==0 ? ints_set(s,46,2) : sr_insert_up(s,n,depth);

/// Symbolic region helper for insert begin.
fn sr_insert_begin(s:ints,n:int,base:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = iterate(sr_insert_step,65,
      ints_set(ints_set(ints_set(ints_set(s,43,base),44,ints_get(s,10,0)),45,0),46,0),n);

/// Symbolic region helper for insert.
fn sr_insert(s:ints,n:int,base:int,label:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_row_type(s,item) in
    label<=1 || label>n+1 || !sv_value_type(type) ||
    base!=0 && sa_row_type(s,base)!=5 ? arena_set2(s,0,2,7,label) :
    sr_insert_begin(sr_leaf(s,n,label,item),n,base);

/// Symbolic region helper for lookup step.
fn sr_lookup_step(row:int,i:int,s:ints,label:int) -> int
  ensures result==(sv_op(s,row)==30 ?
    sv_fact(s,row,label<sv_fact(s,row,3) ? 1 : 2) : row);

/// Symbolic region helper for lookup.
fn sr_lookup(s:ints,root:int,label:int) -> int
  ensures result==(let row=iterate(sr_lookup_step,31,root,s,label) in
    sv_op(s,row)==28 && sv_fact(s,row,1)==label ? sv_fact(s,row,2) : 0);

/// Symbolic region helper for choice.
fn sr_choice(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,condition)!=2 || sa_row_type(s,a)!=5 || sa_row_type(s,b)!=5 ? arena_set2(s,0,2,7,a) :
    a==b || sv_op(s,condition)==18 ? ints_set(s,10,a) :
    sv_op(s,condition)==17 ? ints_set(s,10,b) :
    sv_row_typed(sv_row_head(s,31,condition,a,b),n,5,0,0);

/// Symbolic region helper for select value.
fn sr_select_value(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_row_type(s,a) in
    type==0 || type!=sa_row_type(s,b) ? arena_set2(s,0,2,7,a) :
    type==5 ? sr_choice(s,n,condition,a,b) :
    type==6 ? sc_choice(s,n,condition,a,b) :
    type==4 || type==3 ? sv_choice(s,n,condition,a,b) :
    type==1 || type==2 ? sv_pick(s,n,condition,a,b) : arena_set2(s,0,2,7,a);

// Field selection and typed element selection share the exact
// application memo and demand-frame arena. Field demand is keyed by
// (record identity,label identity), using operation identity -2.
/// Symbolic region helper for read direct.
fn sr_read_direct(s:ints,row:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = row<1 ? arena_set2(s,0,2,7,label) : ints_set(s,10,row);

/// Symbolic region helper for request.
fn sr_request(s:ints,n:int,root:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sa_row_type(s,root)!=5 || label<=1 ? arena_set2(s,0,2,7,label) :
    sv_op(s,root)==31 ?
      sv_demand(s,n,root,label,0,1) :
      sr_read_direct(s,sr_lookup(s,root,label),label);

/// Symbolic region helper for read start.
fn sr_read_start(s:ints,n:int,root:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_started(sr_request(s,n,root,label));

// Equality of two product graphs traverses only distinct pairs of
// canonical subtrees. Conditional products are compared at their
// demanded branches, with the same exact application memo as fields.
/// Symbolic region helper for equal request.
fn sr_equal_request(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_row_type(s,a),x=a<b ? a : b,y=a<b ? b : a in
    ints_get(s,0,2)!=0 ? s :
    type==0 || type!=sa_row_type(s,b) ? arena_set2(s,0,2,7,a) :
    a==b ? sv_boolean(s,n,true) :
    type==1 || type==2 ? sv_compare(s,n,11,x,y) :
    type>=3 && type<=6 ? sv_demand(s,n,x,y,0,2) :
    arena_set2(s,0,2,7,a);

/// Symbolic region helper for negate.
fn sr_negate(s:ints,n:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_op(s,row)==17 || sv_op(s,row)==18 ? sv_boolean(s,n,sv_op(s,row)==17) :
    sv_row_zero(s,n,15,row,0,0);

/// Symbolic region helper for equal output.
fn sr_equal_output(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sl_bind_value(ints_get(s,47,0)==12 ? sr_negate(s,n,ints_get(s,10,0)) : s);

/// Symbolic region helper for equal pop.
fn sr_equal_pop(s:ints,n:int,depth:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = depth==1 ? sr_equal_output(ints_set(ints_set(s,11,0),10,row),n) :
    ints_set(ints_set(s,11,depth-1),10,row);

/// Symbolic region helper for equal finish.
fn sr_equal_finish(s:ints,n:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,11,0) in
    ints_get(s,0,2)!=0 ? s :
    row<1 || sa_row_type(s,row)!=2 || depth<1 ? arena_set2(s,0,2,7,row) :
    sr_equal_pop(sv_demand_publish(s,n,row,2),n,depth,row);

/// Symbolic region helper for equal finish value.
fn sr_equal_finish_value(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_finish(s,n,ints_get(s,10,0));

/// Symbolic region helper for equal branch.
fn sr_equal_branch(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_request(ints_set(ints_set(ints_set(s,frame+3,2),
      frame+6,sv_fact(s,a,2)),frame+7,sv_fact(s,b,2)),n,sv_fact(s,a,1),sv_fact(s,b,1));

/// Symbolic region helper for equal conditional.
fn sr_equal_conditional(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_request(ints_set(ints_set(ints_set(ints_set(s,frame+3,4),
      frame+4,sv_fact(s,a,1)),frame+6,sv_fact(s,a,3)),frame+7,b),
      n,sv_fact(s,a,2),b);

// Equality is an observation on two immutable sequence graphs. The
// ordinary pair memo makes aligned repeated concatenations proportional
// to distinct subgraphs, not logical cell count. For other shapes use
// the common indexed demand continuation over a proven finite extent.
/// Symbolic value helper for equal pair.
fn sv_equal_pair_prep(s:ints,frame:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(s,frame+3,2),frame+6,c),frame+7,d);

/// Symbolic value helper for equal index.
fn sv_equal_index(s:ints,n:int,frame:int,side:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_request(ints_set(s,frame+3,7+side),
      n,ints_get(s,frame+side,0),ints_get(s,10,0),ints_get(s,frame+6,0));

/// Symbolic value helper for equal position.
fn sv_equal_position(s:ints,n:int,frame:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_equal_index(sv_number(ints_set(s,frame+5,index),n,index),n,frame,0);

/// Symbolic value helper for equal unaligned.
fn sv_equal_unaligned(s:ints,n:int,frame:int,a:int,b:int,extent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let sample=sv_first(sv_sample(s,a),sv_sample(s,b)) in
    extent>sl_row_limit() || sample<=0 ? arena_set2(s,0,2,7,a) :
    sv_equal_position(ints_set(ints_set(ints_set(s,frame+4,ints_get(s,10,0)),
      frame+6,sample),frame+9,extent),n,frame,0);

/// Symbolic value helper for equal lengths.
fn sv_equal_lengths(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_bound(s,a),y=sv_bound(s,b),extent=x<y ? x : y,
      l=ints_get(s,10,0),u=sv_uniform(s,a),v=sv_uniform(s,b) in
    sv_op(s,l)==17 || extent==0 ? sr_equal_finish(s,n,l) :
    u>0 && v>0 ? sr_equal_request(ints_set(ints_set(s,frame+3,6),frame+4,l),n,u,v) :
    sv_equal_unaligned(s,n,frame,a,b,extent);

// Persistent point updates preserve the length and every coordinate
// except the named index. With a common origin, equality needs only the
// union of update indices, even when the origin is exponentially shared.
/// Symbolic value helper for update origin step.
fn sv_update_origin_step(row:int,i:int,s:ints) -> int
  ensures result==(sv_op(s,row)==23 ? sv_fact(s,row,1) : row);

/// Symbolic value helper for update origin.
fn sv_update_origin(s:ints,row:int) -> int
  ensures result==iterate(sv_update_origin_step,ints_get(s,2,0),row,s);

/// Symbolic value helper for equal sparse read.
fn sv_equal_sparse_read(s:ints,n:int,frame:int,side:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let cursor=ints_get(s,frame+5,0),index=sv_fact(s,cursor,2) in
    sv_request(ints_set(s,frame+3,10+side),n,ints_get(s,frame+side,0),
      index,ints_get(s,frame+6,0));

/// Symbolic value helper for equal sparse start.
fn sv_equal_sparse_start(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let first=sv_op(s,a)==23,sample=sv_first(sv_sample(s,a),sv_sample(s,b)) in
    sample<1 ? arena_set2(s,0,2,7,a) :
    sv_equal_sparse_read(ints_set(ints_set(ints_set(ints_set(
      s,frame+4,ints_get(s,10,0)),frame+5,first ? a : b),
      frame+6,sample),frame+9,first ? 0 : 1),n,frame,0);

/// Symbolic value helper for equal sparse next.
fn sv_equal_sparse_next(s:ints,n:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,10,0),cursor=sv_fact(s,ints_get(s,frame+5,0),1),
      b=ints_get(s,frame+1,0),side=ints_get(s,frame+9,0) in
    sv_op(s,row)==17 ? sr_equal_finish(s,n,row) :
    sv_op(s,cursor)==23 ?
      sv_equal_sparse_read(ints_set(ints_set(s,frame+4,row),frame+5,cursor),n,frame,0) :
    side==0 && sv_op(s,b)==23 ?
      sv_equal_sparse_read(ints_set(ints_set(ints_set(s,frame+4,row),frame+5,b),frame+9,1),n,frame,0) :
    sr_equal_finish(s,n,row);

/// Symbolic value helper for equal regions.
fn sv_equal_regions(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_finish_value(sv_row_typed(sv_row_head(s,sv_op(s,a)==44 ? 51 : 52,sv_fact(s,a,1),sv_length(s,a),sv_fact(s,b,1)),n,sv_length(s,b),0,0),n);

/// Symbolic value helper for equal open.
fn sv_equal_open(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_op(s,a),y=sv_op(s,b),p=sv_fact(s,a,1),q=sv_fact(s,b,1) in
    (x==44 && y==44 || x==45 && y==45) ? sv_equal_regions(s,n,a,b) :
    (x==23 || y==23) && sv_update_origin(s,a)==sv_update_origin(s,b) ?
      sv_equal_sparse_start(sv_boolean(s,n,true),n,frame,a,b) :
    x==24 ? sr_equal_conditional(s,n,frame,a,b) :
    y==24 ? sr_equal_conditional(s,n,frame,b,a) :
    x==21 && y==21 && p==0 && q==0 ?
      sr_equal_request(ints_set(s,frame+3,1),n,sv_fact(s,a,2),sv_fact(s,b,2)) :
    x==21 && y==21 && p>0 && q>0 ?
      sr_equal_request(sv_equal_pair_prep(s,frame,sv_fact(s,a,2),sv_fact(s,b,2)),n,p,q) :
    x==22 && y==22 && sv_length(s,p)==sv_length(s,q) ?
      sr_equal_request(sv_equal_pair_prep(s,frame,sv_fact(s,a,2),sv_fact(s,b,2)),n,p,q) :
    sv_equal_lengths(sv_compare(s,n,11,sv_length(s,a),sv_length(s,b)),n,frame,a,b);

/// Symbolic value helper for equal next.
fn sv_equal_next(s:ints,n:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,10,0),index=ints_get(s,frame+5,0)+1 in
    sv_op(s,row)==17 || index>=ints_get(s,frame+9,0) ? sr_equal_finish(s,n,row) :
    sv_equal_position(ints_set(s,frame+4,row),n,frame,index);

/// Symbolic value helper for equal resume.
fn sv_equal_resume(s:ints,n:int,frame:int,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,10,0),prior=ints_get(s,frame+4,0) in
    phase==6 ? sr_equal_finish_value(sv_and(s,n,prior,row),n) :
    phase==7 ? sv_equal_index(sv_number(ints_set(s,frame+7,row),n,ints_get(s,frame+5,0)),n,frame,1) :
    phase==8 ? sr_equal_request(ints_set(s,frame+3,9),n,ints_get(s,frame+7,0),row) :
    phase==9 ? sv_equal_next(sv_and(s,n,prior,row),n,frame) :
    phase==10 ? sv_equal_sparse_read(ints_set(s,frame+7,row),n,frame,1) :
    phase==11 ? sr_equal_request(ints_set(s,frame+3,12),n,ints_get(s,frame+7,0),row) :
    phase==12 ? sv_equal_sparse_next(sv_and(s,n,prior,row),n,frame) :
    arena_set2(s,0,2,7,phase);

/// Symbolic region helper for equal open.
fn sr_equal_open(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_op(s,a),y=sv_op(s,b) in
    sa_row_type(s,a)==3 || sa_row_type(s,a)==4 ? sv_equal_open(s,n,frame,a,b) :
    x==31 || x==36 ? sr_equal_conditional(s,n,frame,a,b) :
    y==31 || y==36 ? sr_equal_conditional(s,n,frame,b,a) :
    x!=y ? arena_set2(s,0,2,7,a) :
    x==35 && sv_fact(s,a,1)!=sv_fact(s,b,1) ? sr_equal_finish_value(sv_boolean(s,n,false),n) :
    x==35 ? sr_equal_request(ints_set(s,frame+3,1),n,sv_fact(s,a,2),sv_fact(s,b,2)) :
    x==28 && sv_fact(s,a,1)==sv_fact(s,b,1) ?
      sr_equal_request(ints_set(s,frame+3,1),n,sv_fact(s,a,2),sv_fact(s,b,2)) :
    x==30 && sv_fact(s,a,3)==sv_fact(s,b,3) && sv_fact(s,a,6)==sv_fact(s,b,6) ?
      sr_equal_branch(s,n,frame,a,b) : arena_set2(s,0,2,7,a);

/// Symbolic region helper for equal resume.
fn sr_equal_resume(s:ints,n:int,frame:int,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,10,0),prior=ints_get(s,frame+5,0) in
    phase==1 ? sr_equal_finish(s,n,row) :
    phase==2 && sv_op(s,row)==17 ? sr_equal_finish(s,n,row) :
    phase==2 || phase==4 ?

      sr_equal_request(ints_set(ints_set(s,frame+3,phase+1),frame+5,row),
        n,ints_get(s,frame+6,0),ints_get(s,frame+7,0)) :
    phase==3 ? sr_equal_finish_value(sv_and(s,n,prior,row),n) :
    phase==5 ? sr_equal_finish_value(sv_pick(s,n,ints_get(s,frame+4,0),prior,row),n) :
    sv_equal_resume(s,n,frame,phase);

/// Symbolic region helper for equal step.
fn sr_equal_step(s:ints,n:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let phase=ints_get(s,frame+3,-1) in
    phase==0 ? sr_equal_open(s,n,frame,ints_get(s,frame,0),ints_get(s,frame+1,0)) :
    sr_equal_resume(s,n,frame,phase);

/// Symbolic region helper for equal started.
fn sr_equal_started(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,11,0)==0 ? sr_equal_output(s,n) : s;

/// Symbolic region helper for equal start.
fn sr_equal_start(s:ints,n:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_started(sr_equal_request(ints_set(s,47,op),n,a,b),n);

// A tagged alternative keeps the active payload only. The checked
// source type declares all possible alternatives; inactive payloads
// never acquire runtime coordinates in this scalar projection.
/// Symbolic choice/variant helper for variant.
fn sc_variant(s:ints,n:int,label:int,payload:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_row_type(s,payload) in
    label<=1 || label>n+1 || !sv_value_type(type) ?
      arena_set2(s,0,2,7,label) : sv_row_typed(sv_row_head(s,35,label,payload,0),n,6,0,0);

/// Symbolic choice/variant helper for choice.
fn sc_choice(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,condition)!=2 || sa_row_type(s,a)!=6 || sa_row_type(s,b)!=6 ? arena_set2(s,0,2,7,a) :
    a==b || sv_op(s,condition)==18 ? ints_set(s,10,a) :
    sv_op(s,condition)==17 ? ints_set(s,10,b) :
    sv_row_typed(sv_row_head(s,36,condition,a,b),n,6,0,0);

/// Symbolic choice/variant helper for read direct.
fn sc_read_direct(s:ints,n:int,root:int,label:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let match=sv_fact(s,root,1)==label,payload=sv_fact(s,root,2) in
    fallback==0 ? sv_boolean(s,n,match) :
    !match ? ints_set(s,10,fallback) :
    sa_row_type(s,payload)!=sa_row_type(s,fallback) ? arena_set2(s,0,2,7,label) :
    ints_set(s,10,payload);

/// Symbolic choice/variant helper for request.
fn sc_request(s:ints,n:int,root:int,label:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sa_row_type(s,root)!=6 || label<=1 ? arena_set2(s,0,2,7,label) :
    sv_op(s,root)==36 ?
      sv_demand(s,n,root,label,fallback,3) :
    sv_op(s,root)==35 ? sc_read_direct(s,n,root,label,fallback) : arena_set2(s,0,2,7,root);

// Optional payload demand for match: absence is an explicit internal
// value, never a fabricated default of the wrong payload type. A
// conditional choice with only one matching child borrows that child's
// payload on the other path; the arm's tag guard hides it there.
/// Symbolic match-arm helper for absent.
fn sm_absent(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_row_typed(sv_row_head(s,39,0,0,0),n,7,0,0);

/// Symbolic match-arm helper for request.
fn sm_request(s:ints,n:int,root:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sa_row_type(s,root)!=6 || label<=1 ? arena_set2(s,0,2,7,label) :
    sv_op(s,root)==36 ? sv_demand(s,n,root,label,0,4) :
    sv_op(s,root)!=35 ? arena_set2(s,0,2,7,root) :
    sv_fact(s,root,1)==label ? ints_set(s,10,sv_fact(s,root,2)) : sm_absent(s,n);

/// Symbolic match-arm helper for select.
fn sm_select(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_op(s,a)==39 ? ints_set(s,10,b) :
    sv_op(s,b)==39 ? ints_set(s,10,a) :
    sr_select_value(s,n,condition,a,b);

/// Symbolic match-arm helper for skip arm.
fn sm_skip_arm(s:ints,t:ints,at:int,frame:int,test:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let end=ints_get(t,at+3,0),cursor=ints_get(s,frame+1,0) in
    end<=cursor ? arena_set2(s,0,2,7,cursor) :
    ints_set(sl_bind(s,test),frame+1,end);

/// Symbolic match-arm helper for binder.
fn sm_binder(s:ints,t:ints,n:int,at:int,frame:int,subject:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let label=ints_get(t,at+2,0),test=sl_local(s,frame,ints_get(t,at+4,0)) in
    sa_row_type(s,test)!=2 || sa_row_type(s,subject)!=6 ? arena_set2(s,0,2,7,subject) :
    sv_op(s,test)==17 ? sm_skip_arm(s,t,at,frame,test) :
    ints_get(t,at+5,0)==0 ? sl_bind(s,test) :
    sv_read_started(sm_request(s,n,subject,label));

/// Symbolic match-arm helper for arm select.
fn sm_arm_select(s:ints,n:int,test:int,body:int,prior:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,test)!=2 ? arena_set2(s,0,2,7,test) :
    sv_op(s,test)==17 ? (prior>0 ? sl_bind(s,prior) : sl_bind_value(sm_absent(s,n))) :
    body<1 || sa_row_type(s,body)==0 || sa_row_type(s,body)==7 ? arena_set2(s,0,2,7,body) :
    prior==0 || sv_op(s,prior)==39 || sv_op(s,test)==18 ? sl_bind(s,body) :
    sl_bind_value(sr_select_value(s,n,test,body,prior));

/// Symbolic match-arm helper for arm.
fn sm_arm(s:ints,t:ints,n:int,at:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let binder=ints_get(t,at+1,0),cursor=ints_get(s,frame+1,0),
      origin=at-11*(cursor-1),binderAt=origin+11*(binder-1),
      test=sl_local(s,frame,ints_get(t,binderAt+4,0)),
      body=sl_local(s,frame,ints_get(t,at+2,0)),
      previous=ints_get(t,at+3,0) in
    binder<1 || binder>=cursor || ints_get(t,binderAt,0)!=39 ||
    ints_get(t,binderAt+3,0)!=cursor ? arena_set2(s,0,2,7,cursor) :
    sm_arm_select(s,n,test,body,previous==0 ? 0 : sl_local(s,frame,previous));

/// Symbolic value helper for struct request.
fn sv_struct_request(s:ints,n:int,root:int,label:int,fallback:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = kind==1 ? sr_request(s,n,root,label) :
    kind==4 ? sm_request(s,n,root,label) : sc_request(s,n,root,label,fallback);

/// Symbolic value helper for struct finish.
fn sv_struct_finish(s:ints,n:int,row:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,11,0),at=sv_frame(n,depth),fallback=ints_get(s,at+2,0),
      type=sa_row_type(s,row) in
    ints_get(s,0,2)!=0 ? s :
    row<1 || depth<1 || type==0 ||
    kind==3 && type!=(fallback==0 ? 2 : sa_row_type(s,fallback)) ? arena_set2(s,0,2,7,row) :
    sv_read_pop(sv_demand_publish(s,n,row,kind),depth,row);

/// Symbolic value helper for struct finish value.
fn sv_struct_finish_value(s:ints,n:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_struct_finish(s,n,ints_get(s,10,0),kind);

/// Symbolic value helper for struct step.
fn sv_struct_step(s:ints,n:int,at:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let root=ints_get(s,at,0),label=ints_get(s,at+1,0),fallback=ints_get(s,at+2,0),
      phase=ints_get(s,at+3,-1),returned=ints_get(s,10,0) in
    phase==0 ? sv_struct_request(ints_set(s,at+3,1),n,sv_fact(s,root,2),label,fallback,kind) :
    phase==1 ? sv_struct_request(ints_set(ints_set(s,at+3,2),at+5,returned),
      n,sv_fact(s,root,3),label,fallback,kind) :
    phase==2 ? sv_struct_finish_value(kind==4 ?
      sm_select(s,n,sv_fact(s,root,1),ints_get(s,at+5,0),returned) :
      sr_select_value(s,n,sv_fact(s,root,1),ints_get(s,at+5,0),returned),n,kind) : arena_set2(s,0,2,7,phase);

/// Symbolic choice/variant helper for read.
fn sc_read(s:ints,n:int,root:int,label:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_started(sc_request(s,n,root,label,fallback));

/// Symbolic value helper for int sequence.
fn sv_int_sequence(s:ints,row:int) -> bool
  ensures result==(sa_row_type(s,row)==4 &&
    (sv_sample(s,row)==0 || sa_row_type(s,sv_sample(s,row))==1));

/// Symbolic value helper for negative one byte.
fn sv_negative_one_byte(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,35+i,255);

/// Symbolic value helper for negative one.
fn sv_negative_one(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_intern_value(iterate(sv_negative_one_byte,8,sv_row_head(s,2,0,0,0)),n);

/// Symbolic value helper for text at.
fn sv_text_at(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,vw)!=3 ? arena_set2(s,0,2,7,vw) :
    sv_text_at_ready(sv_negative_one(s,n),n,vw,index);

/// Symbolic value helper for text at ready.
fn sv_text_at_ready(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_start(s,n,vw,index,ints_get(s,10,0));

/// Symbolic value helper for template.
fn sv_template(s:ints,t:ints,n:int,at:int,frame:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=ints_get(t,at+1,0),b=ints_get(t,at+2,0),c=ints_get(t,at+3,0),
      x=a>0 ? sl_local(s,frame,a) : 0,y=b>0 ? sl_local(s,frame,b) : 0,
      z=c>0 ? sl_local(s,frame,c) : 0 in
    ints_get(t,at+4,0)==1 && (op==22 || op==23 || op==25 || op==26) &&
      (!sv_int_sequence(s,x) || op==22 && !sv_int_sequence(s,y) ||
        (op==23 || op==26) && sa_row_type(s,z)!=1) ? arena_set2(s,0,2,7,x) :
    op==20 ? sl_bind_value(sv_empty(s,n,ints_get(t,at+4,0)==3 ? 3 : 4)) :
    op==21 ? (sa_row_type(s,y)!=ints_get(t,at+4,0) ? arena_set2(s,0,2,7,y) : sl_bind_value(sv_append(s,n,x,y))) :
    op==22 && sa_row_type(s,x)==4 && sa_row_type(s,y)==4 ? sl_bind_value(sv_concat(s,n,x,y)) :
    op==23 ? sl_bind_value(sv_update(s,n,x,y,z)) :
    op==25 && sa_row_type(s,x)==4 ? sl_bind(s,sv_length(s,x)) :
    op==26 && sa_row_type(s,x)==4 ? sv_read_start(s,n,x,y,z) :
    op==27 ? sl_bind_value(sv_row_typed(sv_row_head(s,27,0,0,0),n,5,0,0)) :
    op==28 ? sl_bind_value(sr_insert(s,n,x,c,y)) :
    op==29 ? sr_read_start(s,n,x,b) :
    op==32 && sa_row_type(s,y)==3 ? sl_bind(s,y) :
    op==35 ? sl_bind_value(sc_variant(s,n,b,x)) :
    op==37 ? sc_read(s,n,x,c,0) :
    op==38 ? sc_read(s,n,x,c,y) :
    op==39 ? sm_binder(s,t,n,at,frame,x) :
    op==40 ? sm_arm(s,t,n,at,frame) :
    op==41 && sa_row_type(s,x)>0 && sa_row_type(s,x)!=7 ? sl_bind(s,x) :
    op==44 || op==45 ? sl_bind_value(sv_region(s,n,op,x,y)) :
    op==46 && sa_row_type(s,x)==3 ? sl_bind(s,sv_length(s,x)) :
    op==47 ? sv_text_at(s,n,x,y) :
    op==48 && sa_row_type(s,x)==3 && sa_row_type(s,y)==3 ? sl_bind_value(sv_concat(s,n,x,y)) :
    op==49 ? sl_bind_value(sv_slice(s,n,x,y,z)) :
    op==50 ? sl_bind_value(sv_text_append(s,n,x,b)) : arena_set2(s,0,2,7,op);

/// Source-link helper for ordinary.
fn sl_ordinary(s:ints,t:ints,n:int,at:int,frame:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let arity=xc_arity(op),cursor=ints_get(s,frame+1,0),
      a=ints_get(t,at+1,0),b=ints_get(t,at+2,0),c=ints_get(t,at+3,0),
      x=arity>0 ? sl_local(s,frame,a) : 0,y=arity>=2 ? sl_local(s,frame,b) : 0,
      z=arity==3 ? sl_local(s,frame,c) : 0,
      xt=sa_row_type(s,x),yt=sa_row_type(s,y),zt=sa_row_type(s,z),
      commutative=op==3 || op==5 || op==11 || op==12 || op==13 || op==14 in
    arity<0 || arity>0 && (a<1 || a>=cursor || x<1) ||
    arity>=2 && (b<1 || b>=cursor || y<1) ||
    arity==3 && (c<1 || c>=cursor || z<1) ||
    arity==3 && (xt!=2 || yt==0 || yt!=zt) ||
    arity>0 && arity<3 && !sa_types_ok(op,xt,yt) ? arena_set2(s,0,2,7,cursor) :
    (op==11 || op==12) && xt>=3 && xt<=6 ? sr_equal_start(s,n,op,x,y) :
    arity>0 && arity<3 && (xt>2 || yt>2) ? arena_set2(s,0,2,7,cursor) :
    op==16 && (yt==4 || yt==3) ? sl_bind_value(sv_choice(s,n,x,y,z)) :
    op==16 && yt==5 ? sl_bind_value(sr_choice(s,n,x,y,z)) :
    op==16 && yt==6 ? sl_bind_value(sc_choice(s,n,x,y,z)) :
    op==16 ? sl_bind_value(sv_pick(s,n,x,y,z)) :
    sl_intern(op==2 ? iterate(sl_copy,11,s,t,at,32) :
      ints_set(ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,32),
        32,op),33,commutative && y<x ? y : x),34,commutative && y<x ? x : y),
        35,z),36,arity==3 ? yt : 0),n);

/// Source-link helper for formal.
fn sl_formal(s:ints,t:ints,at:int,frame:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let arg=ints_get(t,at+1,-1),row=ints_get(s,frame+4+arg,0) in
    arg<0 || arg>=ints_get(t,sl_meta(symbol)+6,0) || row<1 ||
      sa_row_type(s,row)!=ints_get(t,at+4,0) ? arena_set2(s,0,2,7,symbol) : sl_bind(s,row);

/// Source-link helper for expand step.
fn sl_expand_step(s:ints,i:int,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let frame=sl_frame(s),symbol=sl_active(s),meta=sl_meta(symbol),
      cursor=ints_get(s,frame+1,0),count=ints_get(t,meta+4,0),
      at=ints_get(t,meta+3,0)+11*(cursor-1),op=ints_get(t,at,0) in
    ints_get(s,0,2)!=0 ? s :
    ints_get(s,11,0)>0 ? sv_read_step(s,n) :
    ints_get(s,5,0)<1 || cursor<1 || count<1 ? arena_set2(s,0,2,7,symbol) :
    cursor>count ? sl_return(s,t,n,symbol,frame) :
    op==0 ? ints_set(ints_set(s,ints_get(s,frame+2,0)+cursor-1,0),frame+1,cursor+1) :
    op==1 ? sl_formal(s,t,at,frame,symbol) :
    op==19 ? sl_call(s,t,n,at,frame) :
    op>=20 ? sv_template(s,t,n,at,frame,op) : sl_ordinary(s,t,n,at,frame,op);

/// Source-link helper for expand chunk.
fn sl_expand_chunk(work:ints,inventory:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = iterate(sl_expand_step,256,work,inventory,n);

// Affine layout of the existing one-process source compiler. A fixed
// virtual machine-row arena is demand-paged, and all live traversal
// storage is linear in the original source or reachable graph.
/// Return arena layout offset or size for link inventory base.
fn frontend_link_inventory_base(n:int) -> int ensures result==89*n+3403 = frontend_code_base(n)+pg_workspace(n);
/// Return arena layout offset or size for link expansion base.
fn frontend_link_expansion_base(n:int) -> int ensures result==126*n+3476 = frontend_link_inventory_base(n)+sl_inventory_words(n);
/// Return arena layout offset or size for link code base.
fn frontend_link_code_base(n:int) -> int ensures result==143*n+2297331 = frontend_link_expansion_base(n)+sl_expansion_words(n);
/// Return arena layout offset or size for link code words.
fn frontend_link_code_words(n:int) -> int ensures result==5439552 = xc_scalar_capacity(sl_row_limit());
/// Return arena layout offset or size for link total.
fn frontend_link_total(n:int) -> int ensures result==143*n+7736883 = frontend_link_code_base(n)+frontend_link_code_words(n);

