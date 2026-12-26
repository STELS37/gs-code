// Native interprocedural composition over the same scalar row format.
// Reachable declarations are collected once. Exact call applications and
// structurally identical machine rows share their already computed identity.
// All state is owned in the compiler arena; no source or graph copies
// cross the process boundary.
//
// Template inventory: header, symbol-indexed declaration records,
// pending symbol queue, concatenated local scalar rows.
fn sl_meta(symbol:int) -> int ensures result==32+14*symbol;
fn sl_queue(n:int) -> int ensures result==14*n+60;
fn sl_templates(n:int) -> int ensures result==15*n+62;
fn sl_inventory_words(n:int) -> int ensures result==37*n+73;

fn sl_queue_add(s:ints,n:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sl_meta(symbol),count=ints_get(s,2,0) in
    symbol<=1 || symbol>n+1 || ints_get(s,at,0)<1 || count>=n+2 ? arena_set2(s,0,2,7,symbol) :
    ints_get(s,at+2,0)>0 ? s :
    ints_set(ints_set(ints_set(s,at+2,1),sl_queue(n)+count,symbol),2,count+1);

fn sl_index_step(s:ints,i:int,m:ints,symbols:ints,n:int,ordinal:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=i+1,at=pg_address(ints_get(symbols,1,0),id),
      symbol=ints_get(symbols,8+ints_get(m,at+2,-1),0),
      previous=ints_get(s,5,0),seen=ints_get(s,6,0) in
    ints_get(s,0,2)!=0 || ints_get(m,at,0)!=10 ? s :
    symbol<=1 || symbol>n+1 || ints_get(s,sl_meta(symbol),0)!=0 ? arena_set2(s,0,2,7,id) :
    ints_set(ints_set(ints_set(ints_set(
      previous>0 ? ints_set(s,sl_meta(previous)+1,id-1) : s,
      sl_meta(symbol),id),4,seen==ordinal ? symbol : ints_get(s,4,0)),5,symbol),6,seen+1);

fn sl_index_done(s:ints,n:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,5,0)<=1 || ints_get(s,4,0)<=1 ? arena_set2(s,0,2,7,0) :
    sl_queue_add(ints_set(s,sl_meta(ints_get(s,5,0))+1,count),n,ints_get(s,4,0));

fn sl_init(work:ints,module:ints,symbols:ints,n:int,ordinal:int,observation:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let count=ints_get(module,3,0) in
    n<0 || count<1 || count>2*n || ordinal<0 || ordinal>=ints_get(module,5,0) ||
    observation< -3 || observation>n ||
    ints_get(module,0,0)!=1 || ints_get(symbols,0,0)!=1 ||
    ints_len(work)<sl_inventory_words(n) ? arena_set2(work,0,2,7,0) :
    sl_index_done(iterate(sl_index_step,count,ints_set(iterate(arena_zero,sl_templates(n),work),7,observation),
      module,symbols,n,ordinal),n,count);

fn sl_current(s:ints,n:int) -> int
  ensures result==ints_get(s,sl_queue(n)+ints_get(s,1,0),0);

fn sl_select(work:ints,inventory:ints,module:ints,tokens:ints,units:ints,symbols:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let symbol=sl_current(inventory,n),at=sl_meta(symbol),
      project=ints_get(inventory,7,-1)!= -3 && symbol==ints_get(inventory,4,0) in
    ints_get(inventory,0,2)!=0 || symbol<=1 || symbol>n+1 ||
    ints_get(inventory,at+2,0)!=1 ? arena_set2(work,0,2,7,symbol) :
    ints_set(ints_set(ints_set(sa_select_template(work,module,tokens,units,symbols,ints_get(symbols,1,0),
      ints_get(inventory,at,0),ints_get(inventory,at+1,0)),36,project ? 1 : 0),
      39,project ? ints_get(inventory,7,-1) : -1),7,ints_get(inventory,7,-1)== -3 ? 1 : 0);

// A compact native inventory owns its own row coordinates. The retired
// parse/lowering arena receives only live declaration blocks, in demand
// order; the original inventory stays immutable until publication.
fn sl_export_call_ok(ok:int,i:int,inventory:ints,n:int,from:int) -> int
  ensures result==(let at=from+11*i,op=ints_get(inventory,at,0),
      symbol=ints_get(inventory,at+1,0),arity=ints_get(inventory,at+2,-1) in
    ok!=1 ? 0 : op!=19 && op!=61 ? 1 :
    symbol<=1 || symbol>n+1 || arity<0 || arity>6 ||
    op==61 && arity<2 || ints_get(inventory,sl_meta(symbol)+2,0)!=2 ||
    ints_get(inventory,sl_meta(symbol)+6,-1)!=arity ? 0 : 1);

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

fn sl_export_finish(work:ints,expected:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = ints_get(work,1,0)!=1 || ints_get(work,5,0)!=expected ||
    ints_get(work,7,0)!=ints_get(work,3,0) ? ints_set(work,1,0) : ints_set(work,7,0);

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

fn sl_copy(s:ints,i:int,t:ints,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,to+i,ints_get(t,from+i,0));

fn sl_queue_call(s:ints,i:int,t:ints,from:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 || (ints_get(t,from+11*i,0)!=19 && ints_get(t,from+11*i,0)!=61) ? s :
    sl_queue_add(s,n,ints_get(t,from+11*i+1,0));

fn sl_collect_done(s:ints,template:ints,selection:ints,n:int,at:int,from:int,to:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let next=ints_get(s,1,0)+1 in
    ints_get(s,0,2)!=0 ? s :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      at+2,2),at+3,to),at+4,count),at+5,ints_get(template,4,0)),
      at+6,ints_get(selection,36,0)==1 ? ints_get(template,23,0) : ints_get(selection,3,0)),at+7,ints_get(selection,39,-1)>=0 ? 1 : ints_get(selection,6,0)),
      3,ints_get(s,3,0)+count),1,next);

fn sl_collect_status(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,1,0)==ints_get(s,2,0) ? ints_set(s,0,1) : s;

fn sl_collect_arg_type(s:ints,i:int,selection:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+8+i,ints_get(selection,36,0)==1 ? 1 : ints_get(selection,16+i,0));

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
      template,from,n),template,selection,n,at,from,to,count));

// Expansion workspace: compact header, up to the existing physical
// machine row bound, active frames, local-to-global row maps, application
// cache and an exact chained row interner. Cache exhaustion merely
// forgoes additional memoization; it does not change evaluation.
fn sl_row_limit() -> int ensures result==65536;
fn sl_frame_base() -> int ensures result==720960;
fn sl_map_base(n:int) -> int ensures result==720984+12*n;
fn sl_cache_base(n:int) -> int ensures result==720985+14*n;
fn sl_memo_base(n:int) -> int ensures result==720991+17*n;
fn sl_bucket_base(n:int) -> int ensures result==1310815+17*n;
fn sl_next_base(n:int) -> int ensures result==1572959+17*n;
fn sl_demand_base(n:int) -> int ensures result==1638495+17*n;
fn sl_expansion_words(n:int) -> int ensures result==2293855+17*n;
fn sl_frame(s:ints) -> int ensures result==720960+12*(ints_get(s,5,0)-1);
fn sl_active(s:ints) -> int ensures result==ints_get(s,720960+12*(ints_get(s,5,0)-1),0);
fn sl_local(s:ints,frame:int,id:int) -> int
  ensures result==ints_get(s,ints_get(s,frame+2,0)+id-1,0);
fn sl_cache(n:int,symbol:int) -> int ensures result==720985+14*n+3*symbol;
fn sl_memo(n:int,id:int) -> int ensures result==720991+17*n+9*(id-1);

fn sl_frame_arg(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+4+i,ints_get(s,16+i,0));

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

fn sl_bind(s:ints,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let frame=sl_frame(s),cursor=ints_get(s,frame+1,0) in
    row<1 || row>ints_get(s,2,0) || cursor<1 ? arena_set2(s,0,2,7,cursor) :
    ints_set(ints_set(s,ints_get(s,frame+2,0)+cursor-1,row),frame+1,cursor+1);

fn sl_root_arg(s:ints,i:int,t:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1,dst=sa_row(s,row) in
    ints_get(s,0,2)!=0 ? s :
    ints_get(t,at+8+i,0)!=1 ? arena_set2(s,0,2,7,i) :
    ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,dst),
      dst,1),dst+1,cc_arg_register(i)),2,row),16+i,row);

fn sl_expand_init(work:ints,inventory:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let symbol=ints_get(inventory,4,0),at=sl_meta(symbol),
      arity=ints_get(inventory,at+6,-1),type=ints_get(inventory,at+7,0) in
    ints_get(inventory,0,0)!=1 || n<0 || ints_len(work)<sl_expansion_words(n) ||
    symbol<=1 || symbol>n+1 || arity<0 || arity>6 || type!=0 && type!=1 ?
      arena_set2(work,0,2,7,symbol) :
    sl_push(iterate(sl_root_arg,arity,ints_set(ints_set(iterate(arena_zero,64,work),
      3,64),6,sl_map_base(n)),inventory,at),inventory,n,symbol);

fn sl_same_pending(s:ints,at:int) -> bool
  ensures result==(ints_get(s,at+1,-1)==ints_get(s,16,0) &&
    ints_get(s,at+2,-1)==ints_get(s,17,0) && ints_get(s,at+3,-1)==ints_get(s,18,0) &&
    ints_get(s,at+4,-1)==ints_get(s,19,0) && ints_get(s,at+5,-1)==ints_get(s,20,0) &&
    ints_get(s,at+6,-1)==ints_get(s,21,0));

// One exact interner for both computations and applications. Positive
// chain links name machine rows, negative links name cached applications.
// Hash collisions never establish identity; the full keys are compared.
fn sl_hash_reduce(v:int) -> int
  ensures result==v-131072*xc_digit(v,131072);

fn sl_application_hash_step(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,12,sl_hash_reduce(31*ints_get(s,12,0)+ints_get(s,16+i,0)));

fn sl_application_hash(s:ints,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = iterate(sl_application_hash_step,6,ints_set(s,12,sl_hash_reduce(symbol+19)));

fn sl_memo_probe(s:ints,i:int,n:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,9,0),at=sl_memo(n,-id) in
    id==0 || ints_get(s,10,0)>0 ? s :
    id>0 ? ints_set(s,9,ints_get(s,sl_next_base(n)+id-1,0)) :
    ints_get(s,at+8,0)==symbol && sl_same_pending(s,at) ?
      ints_set(s,10,ints_get(s,at+7,0)) : ints_set(s,9,ints_get(s,at,0));

fn sl_pending_word(s:ints,i:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,16+i,ints_get(s,frame+4+i,0));

fn sl_memo_word(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+1+i,ints_get(s,16+i,0));

fn sl_memo_publish(s:ints,n:int,symbol:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,8,0)+1,at=sl_memo(n,id),
      bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    id>65536 ? s :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      iterate(sl_memo_word,6,s,at),at,ints_get(s,bucket,0)),at+7,row),at+8,symbol),
      bucket,-id),bucket+1,ints_get(s,bucket+1,0)+1),8,id);

fn sl_memo_store(s:ints,n:int,symbol:int,frame:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,8,0)>=65536 ? s :
    sl_memo_publish(sl_application_hash(iterate(sl_pending_word,6,s,frame),symbol),n,symbol,row);

fn sl_pop(s:ints,n:int,symbol:int,map:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_bind(ints_set(ints_set(ints_set(s,sl_cache(n,symbol)+2,0),
      6,map),5,ints_get(s,5,0)-1),row);

fn sl_return(s:ints,t:ints,n:int,symbol:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sl_meta(symbol),row=sl_local(s,frame,ints_get(t,at+5,0)),
      type=sa_row_type(s,row),declared=ints_get(t,at+7,0) in
    row<1 || type==0 || declared!=0 && declared!=type ? arena_set2(s,0,2,7,symbol) :
    ints_get(s,5,0)==1 ? (type!=1 ? arena_set2(s,0,2,7,symbol) : ints_set(ints_set(s,4,row),0,1)) :
    sl_pop(sl_memo_store(s,n,symbol,frame,row),n,symbol,ints_get(s,frame+2,0),row);

fn sl_call_argument(s:ints,i:int,t:ints,at:int,frame:int,callee:int,argc:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let local=ints_get(t,at+3+i,0),row=sl_local(s,frame,local) in
    ints_get(s,0,2)!=0 ? s :
    i>=argc ? ints_set(s,16+i,0) :
    local<1 || local>=ints_get(s,frame+1,0) || row<1 ||
      sa_row_type(s,row)!=ints_get(t,sl_meta(callee)+8+i,0) ? arena_set2(s,0,2,7,callee) :
    ints_set(s,16+i,row);

fn sl_application(s:ints,t:ints,n:int,callee:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,10,0)>0 ? sl_bind(s,ints_get(s,10,0)) : sl_push(s,t,n,callee);

fn sl_call_hashed(s:ints,t:ints,n:int,callee:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    sl_application(iterate(sl_memo_probe,ints_get(s,bucket+1,0),
      ints_set(ints_set(s,9,ints_get(s,bucket,0)),10,0),n,callee),t,n,callee);

fn sl_call_cached(s:ints,t:ints,n:int,callee:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sl_call_hashed(sl_application_hash(s,callee),t,n,callee);

fn sl_call(s:ints,t:ints,n:int,at:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let callee=ints_get(t,at+1,0),argc=ints_get(t,at+2,-1) in
    callee<=1 || callee>n+1 || ints_get(t,sl_meta(callee)+2,0)!=2 ||
    argc<0 || argc>6 || argc!=ints_get(t,sl_meta(callee)+6,-1) ||
    ints_get(s,sl_cache(n,callee)+2,0)!=0 ?
      arena_set2(s,0,2,7,callee) :
    sl_call_cached(iterate(sl_call_argument,6,s,t,at,frame,callee,argc),t,n,callee);

// Exact machine-row identity. A small bounded arithmetic hash only
// selects a chain; all eleven fields must compare equal before reuse.
fn sl_hash_step(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let v=31*ints_get(s,12,0)+ints_get(s,32+i,0) in
    ints_set(s,12,v-131072*xc_digit(v,131072));

fn sl_same_row(s:ints,at:int) -> bool
  ensures result==(ints_get(s,32,-1)==ints_get(s,at,-2) &&
    ints_get(s,33,-1)==ints_get(s,at+1,-2) && ints_get(s,34,-1)==ints_get(s,at+2,-2) &&
    ints_get(s,35,-1)==ints_get(s,at+3,-2) && ints_get(s,36,-1)==ints_get(s,at+4,-2) &&
    ints_get(s,37,-1)==ints_get(s,at+5,-2) && ints_get(s,38,-1)==ints_get(s,at+6,-2) &&
    ints_get(s,39,-1)==ints_get(s,at+7,-2) && ints_get(s,40,-1)==ints_get(s,at+8,-2) &&
    ints_get(s,41,-1)==ints_get(s,at+9,-2) && ints_get(s,42,-1)==ints_get(s,at+10,-2));

fn sl_row_probe(s:ints,i:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,9,0) in
    id==0 || ints_get(s,10,0)>0 ? s :
    id<0 ? ints_set(s,9,ints_get(s,sl_memo(n,-id),0)) :
    sl_same_row(s,sa_row(s,id)) ? ints_set(s,10,id) :
    ints_set(s,9,ints_get(s,sl_next_base(n)+id-1,0));

fn sl_row_word(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+i,ints_get(s,32+i,0));

fn sl_publish_row(s:ints,n:int,bucket:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1,hit=ints_get(s,10,0) in
    hit>0 ? s :
    row>sl_row_limit() ? arena_set2(s,0,2,7,row) :
    ints_set(ints_set(ints_set(ints_set(ints_set(
      iterate(sl_row_word,11,s,sa_row(s,row)),sl_next_base(n)+row-1,ints_get(s,bucket,0)),
      bucket,row),bucket+1,ints_get(s,bucket+1,0)+1),2,row),10,row);

fn sl_intern_hashed(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    sl_publish_row(iterate(sl_row_probe,ints_get(s,bucket+1,0),
      ints_set(ints_set(s,9,ints_get(s,bucket,0)),10,0),n),n,bucket);

// Intern an immutable row without advancing the active declaration.
// Compound value observations can reuse the same interner for each of
// their scalar subexpressions and bind the final result exactly once.
fn sl_intern_value(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sl_intern_hashed(iterate(sl_hash_step,11,ints_set(s,12,0)),n);

fn sl_bind_value(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s : sl_bind(s,ints_get(s,10,0));

fn sl_intern(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_bind_value(sl_intern_value(s,n));

// Structural values are rows in the same exact interner. They have no
// machine instruction: only scalar observations become live at emission.
// For a sequence row, slots 5 and 6 are its length and uniform element
// (zero means that no single uniform element has been established).
fn sv_fact(s:ints,row:int,slot:int) -> int
  ensures result==ints_get(s,sa_row(s,row)+slot,0);

fn sv_op(s:ints,row:int) -> int
  ensures result==(row>0 ? sv_fact(s,row,0) : 0);

fn sv_length(s:ints,row:int) -> int ensures result==sv_fact(s,row,5);
fn sv_uniform(s:ints,row:int) -> int ensures result==sv_fact(s,row,6);

fn sv_row_prepare(s:ints,op:int,a:int,b:int,c:int,type:int,length:int,uniform:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    iterate(sa_clear,11,s,32),32,op),33,a),34,b),35,c),36,type),37,length),38,uniform);

fn sv_row(s:ints,n:int,op:int,a:int,b:int,c:int,type:int,length:int,uniform:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_intern_value(sv_row_prepare(s,op,a,b,c,type,length,uniform),n);

fn sv_number(s:ints,n:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = value<0 || value>sl_row_limit()+1 ? arena_set2(s,0,2,7,value) :
    value<256 ? sv_row(s,n,2,0,0,value,0,0,0) :
    sl_intern_value(sa_shape_small_int_bytes(sv_row_prepare(s,2,0,0,0,0,0,0),35,value),n);

fn sv_boolean(s:ints,n:int,value:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_row(s,n,value ? 18 : 17,0,0,0,0,0,0);

fn sv_pick(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let op=sv_op(s,condition) in
    ints_get(s,0,2)!=0 ? s :
    op==18 || a==b ? ints_set(s,10,a) :
    op==17 ? ints_set(s,10,b) :
    sv_row(s,n,16,condition,a,b,sa_row_type(s,a),0,0);

// Constant extent arithmetic uses the exact same eight literal bytes
// as the native scalar emitter. Do not fold a signed overflow into a
// different mathematical integer: leave that expression to refinement.
fn sv_arithmetic_byte(s:ints,i:int,a:int,b:int,subtract:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_fact(s,a,3+i),y=sv_fact(s,b,3+i),
      v=x+(subtract ? -y : y)+ints_get(s,13,0),
      carry=v<0 ? -1 : v>=256 ? 1 : 0 in
    ints_set(ints_set(s,35+i,v-256*carry),13,carry);

fn sv_arithmetic_done(s:ints,n:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_fact(s,a,10)>=128,y=sv_fact(s,b,10)>=128,z=ints_get(s,42,0)>=128,
      overflow=op==3 ? x==y && x!=z : x!=y && x!=z in
    overflow ? sv_row(s,n,op,a,b,0,0,0,0) : sl_intern_value(s,n);

fn sv_arithmetic(s:ints,n:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_op(s,a)==2 && sv_op(s,b)==2 ?
      sv_arithmetic_done(iterate(sv_arithmetic_byte,8,
        ints_set(ints_set(iterate(sa_clear,11,s,32),32,2),13,0),a,b,op==4),n,op,a,b) :
    sv_row(s,n,op,a,b,0,0,0,0);

fn sv_compare_byte(value:int,i:int,s:ints,a:int,b:int) -> int
  ensures result==(let x=sv_fact(s,a,3+i),y=sv_fact(s,b,3+i),
    l=i==7 && x>=128 ? x-256 : x,r=i==7 && y>=128 ? y-256 : y in
    l<r ? -1 : l>r ? 1 : value);

fn sv_compare_value(op:int,order:int) -> bool
  ensures result==(op==7 ? order<0 : op==8 ? order<=0 :
    op==9 ? order>0 : op==10 ? order>=0 : op==11 ? order==0 : order!=0);

fn sv_compare(s:ints,n:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = a==b ? sv_boolean(s,n,sv_compare_value(op,0)) :
    sv_op(s,a)==2 && sv_op(s,b)==2 ?
      sv_boolean(s,n,sv_compare_value(op,iterate(sv_compare_byte,8,0,s,a,b))) :
    sv_row(s,n,op,a,b,0,0,0,0);

fn sv_and(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_op(s,a),y=sv_op(s,b) in
    x==17 || y==18 || a==b ? ints_set(s,10,a) :
    y==17 || x==18 ? ints_set(s,10,b) :
    sv_row(s,n,13,a,b,0,0,0,0);

// A sequence records one existing element identity and a saturated
// upper extent. These are derived view facts, not materialized cells.
// The upper extent is only needed by unaligned equality; aligned and
// uniform repeated graphs do not depend on the expanded logical length.
fn sv_sample(s:ints,row:int) -> int
  ensures result==(row<=0 ? 0 : sv_fact(s,row,7));

fn sv_bound(s:ints,row:int) -> int
  ensures result==(row<=0 ? 0 : sv_fact(s,row,8));

fn sv_bound_add(a:int,b:int) -> int
  ensures result==(a+b>sl_row_limit()+1 ? sl_row_limit()+1 : a+b);

fn sv_first(a:int,b:int) -> int ensures result==(a>0 ? a : b);

fn sv_typed_view(s:ints,n:int,op:int,a:int,b:int,c:int,type:int,length:int,uniform:int,sample:int,bound:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_intern_value(ints_set(ints_set(sv_row_prepare(s,op,a,b,c,type,length,uniform),
    39,sample),40,bound),n);

fn sv_sequence_row(s:ints,n:int,op:int,a:int,b:int,c:int,length:int,uniform:int,sample:int,bound:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_typed_view(s,n,op,a,b,c,4,length,uniform,sample,bound);

fn sv_length_row(s:ints,n:int,op:int,a:int,b:int,c:int,uniform:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let sample=op==20 ? 0 : op==21 ? b :
      op==22 ? sv_first(sv_sample(s,a),sv_sample(s,b)) : sv_first(sv_sample(s,b),sv_sample(s,c)),
      x=sv_bound(s,b),y=sv_bound(s,c),
      bound=op==20 ? 0 : op==21 ? sv_bound_add(sv_bound(s,a),1) :
        op==22 ? sv_bound_add(sv_bound(s,a),x) : x>y ? x : y in
    sv_typed_view(s,n,op,a,b,c,op==22 ? sa_row_type(s,a) : op==24 ? sa_row_type(s,b) : 4,
      ints_get(s,10,0),uniform,sample,bound);

fn sv_empty_ready(s:ints,n:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_typed_view(s,n,20,0,0,0,type,ints_get(s,10,0),0,0,0);

fn sv_empty(s:ints,n:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_empty_ready(sv_number(s,n,0),n,type);

fn sv_append_view(s:ints,n:int,prefix:int,item:int,type:int,uniform:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_typed_view(s,n,21,prefix,item,0,type,ints_get(s,10,0),uniform,item,
      sv_bound_add(sv_bound(s,prefix),1));

fn sv_append_length(s:ints,n:int,prefix:int,item:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let one=ints_get(s,10,0),
      u=prefix==0 || sv_uniform(s,prefix)==item ? item : 0 in
    sv_append_view(prefix==0 ? s : sv_arithmetic(s,n,3,sv_length(s,prefix),one),
      n,prefix,item,type,u);

fn sv_value_type(type:int) -> bool
  ensures result==(type>=1 && type<=6);

fn sv_append(s:ints,n:int,prefix:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = !sv_value_type(sa_row_type(s,item)) || prefix!=0 && sa_row_type(s,prefix)!=4 ?
      arena_set2(s,0,2,7,item) : sv_append_length(sv_number(s,n,1),n,
        sv_op(s,prefix)==20 ? 0 : prefix,item,4);

fn sv_text_append_item(s:ints,n:int,prefix:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_append_length(sv_number(s,n,1),n,prefix,ints_get(s,10,0),3);

fn sv_text_append(s:ints,n:int,prefix:int,unit:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = unit<0 || unit>65535 || prefix!=0 && sa_row_type(s,prefix)!=3 ? arena_set2(s,0,2,7,prefix) :
    sv_text_append_item(sv_number(s,n,unit),n,prefix);

fn sv_concat(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = (sa_row_type(s,a)!=4 && sa_row_type(s,a)!=3) || sa_row_type(s,a)!=sa_row_type(s,b) ? arena_set2(s,0,2,7,a) :
    sv_op(s,a)==20 ? ints_set(s,10,b) :
    sv_op(s,b)==20 ? ints_set(s,10,a) :
    sv_length_row(sv_arithmetic(s,n,3,sv_length(s,a),sv_length(s,b)),n,22,a,b,0,
      sv_uniform(s,a)==sv_uniform(s,b) ? sv_uniform(s,a) : 0);

fn sv_update(s:ints,n:int,base:int,index:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,base)!=4 || sa_row_type(s,index)!=1 || !sv_value_type(sa_row_type(s,item)) ?
      arena_set2(s,0,2,7,base) :
    sv_op(s,base)==20 || sv_uniform(s,base)==item ? ints_set(s,10,base) :
    sv_sequence_row(s,n,23,base,index,item,sv_length(s,base),0,item,sv_bound(s,base));

fn sv_choice(s:ints,n:int,c:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,c)!=2 || (sa_row_type(s,a)!=4 && sa_row_type(s,a)!=3) ||
    sa_row_type(s,a)!=sa_row_type(s,b) ? arena_set2(s,0,2,7,a) :
    a==b || sv_op(s,c)==18 ? ints_set(s,10,a) :
    sv_op(s,c)==17 ? ints_set(s,10,b) :
    sv_length_row(sv_pick(s,n,c,sv_length(s,a),sv_length(s,b)),n,24,c,a,b,
      sv_uniform(s,a)==sv_uniform(s,b) ? sv_uniform(s,a) : 0);

// An element observation is a memoized continuation over immutable
// views. Its exact key (view,index,fallback) uses the existing application
// table with a separate operation identity, not a second cache.

fn sv_frame(n:int,depth:int) -> int
  ensures result==sl_demand_base(n)+10*(depth-1);

fn sv_read_key(s:ints,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    s,16,vw),17,index),18,fallback),19,0),20,0),21,0);

// Every structural observation uses one continuation geometry and
// exact memo protocol. The operation kind is part of the memo key.
fn sv_demand_push(s:ints,n:int,a:int,b:int,c:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,11,0)+1,at=sv_frame(n,depth),
      count=ints_get(s,15,0)+1 in
    depth>sl_row_limit() || count>sl_row_limit() ? arena_set2(s,0,2,7,a) :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      s,at,a),at+1,b),at+2,c),at+3,0),at+8,kind),11,depth),15,count);

fn sv_demand_probed(s:ints,n:int,a:int,b:int,c:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,10,0)>0 ? s : sv_demand_push(s,n,a,b,c,kind);

fn sv_demand_probe(s:ints,n:int,a:int,b:int,c:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    sv_demand_probed(iterate(sl_memo_probe,ints_get(s,bucket+1,0),
      ints_set(ints_set(s,9,ints_get(s,bucket,0)),10,0),n,-1-kind),n,a,b,c,kind);

fn sv_demand(s:ints,n:int,a:int,b:int,c:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_demand_probe(sl_application_hash(sv_read_key(s,a,b,c),-1-kind),n,a,b,c,kind);

fn sv_demand_publish(s:ints,n:int,row:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)) in
    sl_memo_publish(sl_application_hash(sv_read_key(s,ints_get(s,at,0),
      ints_get(s,at+1,0),ints_get(s,at+2,0)),-1-kind),n,-1-kind,row);

fn sv_request(s:ints,n:int,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    (sa_row_type(s,vw)!=4 && sa_row_type(s,vw)!=3) || sa_row_type(s,index)!=1 || !sv_value_type(sa_row_type(s,fallback)) ?
      arena_set2(s,0,2,7,vw) :
    sv_demand(s,n,vw,index,fallback,0);

fn sv_read_pop(s:ints,depth:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = depth==1 ? sl_bind_value(ints_set(ints_set(s,11,0),10,row)) :
    ints_set(ints_set(s,11,depth-1),10,row);

fn sv_finish_read(s:ints,n:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,11,0) in
    ints_get(s,0,2)!=0 ? s :
    row<1 || depth<1 || sa_row_type(s,row)!=sa_row_type(s,ints_get(s,sv_frame(n,depth)+2,0)) ?
      arena_set2(s,0,2,7,row) :
    sv_read_pop(sv_demand_publish(s,n,row,0),depth,row);

fn sv_finish_value(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_finish_read(s,n,ints_get(s,10,0));

fn sv_valid_end(s:ints,n:int,low:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_and(s,n,low,ints_get(s,10,0));

fn sv_valid_high(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_valid_end(sv_compare(s,n,7,index,sv_length(s,vw)),n,ints_get(s,10,0));

fn sv_is_one(s:ints,row:int) -> bool
  ensures result==(sv_op(s,row)==2 && sv_fact(s,row,3)==1 &&
    sv_fact(s,row,4)==0 && sv_fact(s,row,5)==0 && sv_fact(s,row,6)==0 &&
    sv_fact(s,row,7)==0 && sv_fact(s,row,8)==0 && sv_fact(s,row,9)==0 && sv_fact(s,row,10)==0);

fn sv_valid_low(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_is_one(s,sv_length(s,vw)) ? sv_compare(s,n,11,index,ints_get(s,10,0)) :
    sv_valid_high(sv_compare(s,n,10,index,ints_get(s,10,0)),n,vw,index);

fn sv_valid_index(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_valid_low(sv_number(s,n,0),n,vw,index);

fn sv_uniform_value(s:ints,n:int,vw:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_finish_value(sr_select_value(s,n,ints_get(s,10,0),sv_uniform(s,vw),fallback),n);

fn sv_read_uniform(s:ints,n:int,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_uniform_value(sv_valid_index(s,n,vw,index),n,vw,fallback);

fn sv_read_element(s:ints,n:int,test:int,item:int,base:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let frame=sv_frame(n,ints_get(s,11,0)),fallback=ints_get(s,frame+2,0) in
    sv_op(s,test)==18 ? sv_finish_read(s,n,item) :
    base==0 ? sv_finish_value(sr_select_value(s,n,test,item,fallback),n) :
    sv_request(ints_set(ints_set(ints_set(s,frame+3,1),frame+4,test),frame+5,item),
      n,base,index,fallback);

fn sv_read_tested(s:ints,n:int,item:int,base:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_element(s,n,ints_get(s,10,0),item,base,index);

fn sv_append_test(s:ints,n:int,prefix:int,item:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_tested(sv_compare(s,n,11,index,ints_get(s,10,0)),n,item,prefix,index);

fn sv_read_append(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let prefix=sv_fact(s,vw,1),item=sv_fact(s,vw,2) in
    sv_append_test(prefix==0 ? sv_number(s,n,0) : ints_set(s,10,sv_length(s,prefix)),
      n,prefix,item,index);

fn sv_update_test(s:ints,n:int,item:int,base:int,index:int,condition:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_tested(sv_and(s,n,condition,ints_get(s,10,0)),n,item,base,index);

fn sv_update_equal(s:ints,n:int,base:int,at:int,item:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_update_test(sv_compare(s,n,11,index,at),n,item,base,index,ints_get(s,10,0));

fn sv_read_update(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_update_equal(sv_valid_index(s,n,vw,index),n,
      sv_fact(s,vw,1),sv_fact(s,vw,2),sv_fact(s,vw,3),index);

// Branch continuations store only requested coordinates. The single
// repeated-view case needs one transformed index, not two traversals.

fn sv_read_branch(s:ints,n:int,test:int,a:int,ai:int,b:int,bi:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)),fallback=ints_get(s,at+2,0),
      op=sv_op(s,test) in
    op==18 || a==b && ai==bi ? sv_request(ints_set(s,at+3,4),n,a,ai,fallback) :
    op==17 ? sv_request(ints_set(s,at+3,4),n,b,bi,fallback) :
    sv_request(ints_set(ints_set(ints_set(ints_set(s,at+3,2),at+4,test),
      at+6,b),at+7,bi),n,a,ai,fallback);

fn sv_concat_safe(s:ints,n:int,a:int,b:int,index:int,test:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let shifted=ints_get(s,10,0) in
    a==b ? sv_read_branch(s,n,test,a,shifted,b,shifted) :
    sv_read_branch(s,n,test,a,index,b,shifted);

