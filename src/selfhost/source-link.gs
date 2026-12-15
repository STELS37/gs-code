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
    symbol<=1 || symbol>n+1 || ints_get(s,at,0)<1 || count>=n+2 ? sa_fail(s,symbol) :
    ints_get(s,at+2,0)>0 ? s :
    ints_set(ints_set(ints_set(s,at+2,1),sl_queue(n)+count,symbol),2,count+1);

fn sl_index_step(s:ints,i:int,m:ints,symbols:ints,n:int,ordinal:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=i+1,at=pg_address(ints_get(symbols,1,0),id),
      symbol=ints_get(symbols,8+ints_get(m,at+2,-1),0),
      previous=ints_get(s,5,0),seen=ints_get(s,6,0) in
    ints_get(s,0,2)!=0 || ints_get(m,at,0)!=10 ? s :
    symbol<=1 || symbol>n+1 || ints_get(s,sl_meta(symbol),0)!=0 ? sa_fail(s,id) :
    ints_set(ints_set(ints_set(ints_set(
      previous>0 ? ints_set(s,sl_meta(previous)+1,id-1) : s,
      sl_meta(symbol),id),4,seen==ordinal ? symbol : ints_get(s,4,0)),5,symbol),6,seen+1);

fn sl_index_done(s:ints,n:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,5,0)<=1 || ints_get(s,4,0)<=1 ? sa_fail(s,0) :
    sl_queue_add(ints_set(s,sl_meta(ints_get(s,5,0))+1,count),n,ints_get(s,4,0));

fn sl_init(work:ints,module:ints,symbols:ints,n:int,ordinal:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let count=ints_get(module,3,0) in
    n<0 || count<1 || count>2*n || ordinal<0 || ordinal>=ints_get(module,5,0) ||
    ints_get(module,0,0)!=1 || ints_get(symbols,0,0)!=1 ||
    ints_len(work)<sl_inventory_words(n) ? sa_fail(work,0) :
    sl_index_done(iterate(sl_index_step,count,iterate(xc_zero,sl_templates(n),work),
      module,symbols,n,ordinal),n,count);

fn sl_current(s:ints,n:int) -> int
  ensures result==ints_get(s,sl_queue(n)+ints_get(s,1,0),0);

fn sl_select(work:ints,inventory:ints,module:ints,tokens:ints,units:ints,symbols:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let symbol=sl_current(inventory,n),at=sl_meta(symbol) in
    ints_get(inventory,0,2)!=0 || symbol<=1 || symbol>n+1 ||
    ints_get(inventory,at+2,0)!=1 ? sa_fail(work,symbol) :
    sa_select_template(work,module,tokens,units,symbols,ints_get(symbols,1,0),
      ints_get(inventory,at,0),ints_get(inventory,at+1,0));

fn sl_copy(s:ints,i:int,t:ints,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,to+i,ints_get(t,from+i,0));

fn sl_queue_call(s:ints,i:int,t:ints,from:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 || ints_get(t,from+11*i,0)!=19 ? s :
    sl_queue_add(s,n,ints_get(t,from+11*i+1,0));

fn sl_collect_done(s:ints,template:ints,selection:ints,n:int,at:int,from:int,to:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let next=ints_get(s,1,0)+1 in
    ints_get(s,0,2)!=0 ? s :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      at+2,2),at+3,to),at+4,count),at+5,ints_get(template,4,0)),
      at+6,ints_get(selection,3,0)),at+7,ints_get(selection,6,0)),
      3,ints_get(s,3,0)+count),1,next);

fn sl_collect_status(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,1,0)==ints_get(s,2,0) ? ints_set(s,0,1) : s;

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
    to+11*count>ints_len(work) ? sa_fail(work,symbol) :
    sl_collect_status(sl_collect_done(iterate(sl_queue_call,count,
      iterate(sl_copy,6,iterate(sl_copy,11*count,work,template,from,to),selection,16,at+8),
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
fn sl_expansion_words(n:int) -> int ensures result==1638495+17*n;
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
    ints_get(s,cache+2,0)!=0 ? sa_fail(s,symbol) :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      iterate(sl_frame_arg,6,s,frame),frame,symbol),frame+1,1),frame+2,map),
      cache+2,1),5,depth),6,map+count);

fn sl_bind(s:ints,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let frame=sl_frame(s),cursor=ints_get(s,frame+1,0) in
    row<1 || row>ints_get(s,2,0) || cursor<1 ? sa_fail(s,cursor) :
    ints_set(ints_set(s,ints_get(s,frame+2,0)+cursor-1,row),frame+1,cursor+1);

fn sl_root_arg(s:ints,i:int,t:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1,dst=sa_row(s,row) in
    ints_get(s,0,2)!=0 ? s :
    ints_get(t,at+8+i,0)!=1 ? sa_fail(s,i) :
    ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,dst),
      dst,1),dst+1,cc_arg_register(i)),2,row),16+i,row);

fn sl_expand_init(work:ints,inventory:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let symbol=ints_get(inventory,4,0),at=sl_meta(symbol),
      arity=ints_get(inventory,at+6,-1),type=ints_get(inventory,at+7,0) in
    ints_get(inventory,0,0)!=1 || n<0 || ints_len(work)<sl_expansion_words(n) ||
    symbol<=1 || symbol>n+1 || arity<0 || arity>6 || type==2 ?
      sa_fail(work,symbol) :
    sl_push(iterate(sl_root_arg,arity,ints_set(ints_set(iterate(xc_zero,64,work),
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
    row<1 || type==0 || declared!=0 && declared!=type ? sa_fail(s,symbol) :
    ints_get(s,5,0)==1 ? (type!=1 ? sa_fail(s,symbol) : ints_set(ints_set(s,4,row),0,1)) :
    sl_pop(sl_memo_store(s,n,symbol,frame,row),n,symbol,ints_get(s,frame+2,0),row);

fn sl_call_argument(s:ints,i:int,t:ints,at:int,frame:int,callee:int,argc:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let local=ints_get(t,at+3+i,0),row=sl_local(s,frame,local) in
    ints_get(s,0,2)!=0 ? s :
    i>=argc ? ints_set(s,16+i,0) :
    local<1 || local>=ints_get(s,frame+1,0) || row<1 ||
      sa_row_type(s,row)!=ints_get(t,sl_meta(callee)+8+i,0) ? sa_fail(s,callee) :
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
      sa_fail(s,callee) :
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
    hit>0 ? sl_bind(s,hit) :
    row>sl_row_limit() ? sa_fail(s,row) :
    sl_bind(ints_set(ints_set(ints_set(ints_set(
      iterate(sl_row_word,11,s,sa_row(s,row)),sl_next_base(n)+row-1,ints_get(s,bucket,0)),
      bucket,row),bucket+1,ints_get(s,bucket+1,0)+1),2,row),row);

fn sl_intern_hashed(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bucket=sl_bucket_base(n)+2*ints_get(s,12,0) in
    sl_publish_row(iterate(sl_row_probe,ints_get(s,bucket+1,0),
      ints_set(ints_set(s,9,ints_get(s,bucket,0)),10,0),n),n,bucket);

fn sl_intern(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_intern_hashed(iterate(sl_hash_step,11,ints_set(s,12,0)),n);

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
    arity>0 && arity<3 && !sa_types_ok(op,xt,yt) ? sa_fail(s,cursor) :
    sl_intern(op==2 ? iterate(sl_copy,11,s,t,at,32) :
      ints_set(ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,32),
        32,op),33,commutative && y<x ? y : x),34,commutative && y<x ? x : y),
        35,z),36,arity==3 ? yt : 0),n);

fn sl_formal(s:ints,t:ints,at:int,frame:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let arg=ints_get(t,at+1,-1),row=ints_get(s,frame+4+arg,0) in
    arg<0 || arg>=ints_get(t,sl_meta(symbol)+6,0) || row<1 ||
      sa_row_type(s,row)!=ints_get(t,at+4,0) ? sa_fail(s,symbol) : sl_bind(s,row);

fn sl_expand_step(s:ints,i:int,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let frame=sl_frame(s),symbol=sl_active(s),meta=sl_meta(symbol),
      cursor=ints_get(s,frame+1,0),count=ints_get(t,meta+4,0),
      at=ints_get(t,meta+3,0)+11*(cursor-1),op=ints_get(t,at,0) in
    ints_get(s,0,2)!=0 ? s :
    ints_get(s,5,0)<1 || cursor<1 || count<1 ? sa_fail(s,symbol) :
    cursor>count ? sl_return(s,t,n,symbol,frame) :
    op==0 ? ints_set(ints_set(s,ints_get(s,frame+2,0)+cursor-1,0),frame+1,cursor+1) :
    op==1 ? sl_formal(s,t,at,frame,symbol) :
    op==19 ? sl_call(s,t,n,at,frame) : sl_ordinary(s,t,n,at,frame,op);

fn sl_expand_chunk(work:ints,inventory:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = iterate(sl_expand_step,256,work,inventory,n);

// Affine layout of the existing one-process source compiler. A fixed
// virtual machine-row arena is demand-paged, and all live traversal
// storage is linear in the original source or reachable graph.
fn frontend_link_parse_base(n:int) -> int ensures result==60*n+3331 = frontend_arithmetic_base(n)+sa_graph_words(n);
fn frontend_link_inventory_base(n:int) -> int ensures result==80*n+3354 = frontend_link_parse_base(n)+pg_workspace(n);
fn frontend_link_expansion_base(n:int) -> int ensures result==117*n+3427 = frontend_link_inventory_base(n)+sl_inventory_words(n);
fn frontend_link_code_base(n:int) -> int ensures result==134*n+1641922 = frontend_link_expansion_base(n)+sl_expansion_words(n);
fn frontend_link_code_words(n:int) -> int ensures result==3342400 = xc_scalar_capacity(sl_row_limit());
fn frontend_link_total(n:int) -> int ensures result==134*n+4984322 = frontend_link_code_base(n)+frontend_link_code_words(n);
