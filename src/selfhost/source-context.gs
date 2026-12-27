// Demand-driven source context over the canonical lexer/module/parser ABI.
// This is a syntactic dependency projection, NOT type checking or a proof.
// Every producer buffer is private to the native pipeline. No host-created
// call graph, regex scanner, reconstructed source or second grammar is used.
//
// Header (32 words): status, diagnostic token, queue count, queue cursor,
// module cursor, clause start/end, current declaration/depth, clauses, calls,
// token count, source units, function/unit limits, root, indexed declarations,
// output rows/units, row/text bases, action (0 advance, 1 parse, 2 finished).
// Status: 0 working, 1 complete, 2 request, 3 lexical, 4 module, 5 names,
// 6 expression, 7 unresolved callee, 8 budget. Errors never publish source.
// Marks and ordinals are declaration-record indexed. A declaration is
// enqueued once; BFS establishes its shortest static dependency distance.
/// Computes source-context ord base offset.
fn context_ord_base(n:int)->int ensures result==33+2*n;
/// Computes source-context queue base offset.
fn context_queue_base(n:int)->int ensures result==34+4*n;
/// Computes source-context rows base offset.
fn context_rows_base(n:int)->int ensures result==35+5*n;
/// Computes source-context text base offset.
fn context_text_base(n:int)->int ensures result==43+13*n;
/// Computes source-context word count.
fn context_words(n:int,u:int)->int ensures result==45+15*n+u;
// Arena coordinates are source-owned affine laws. The bootstrap transport
// derives their exact coefficients with the existing native linear algebra.
/// Computes source-context grammar base offset.
fn context_grammar_base(u:int)->int = u;
/// Computes source-context token base offset.
fn context_token_base(u:int)->int = context_grammar_base(u)+frontend_grammar_words();
/// Computes source-context module base offset.
fn context_module_base(u:int)->int = context_token_base(u)+pg_token_capacity(u);
/// Computes source-context symbol base offset.
fn context_symbol_base(u:int)->int = context_module_base(u)+pg_workspace(u);
/// Computes source-context lookup base offset.
fn context_lookup_base(u:int)->int = context_symbol_base(u)+si_capacity(u,u);
/// Computes source-context parse base offset.
fn context_parse_base(u:int)->int = context_lookup_base(u)+si_lookup_capacity(u);
/// Computes source-context state base offset.
fn context_state_base(u:int)->int = context_parse_base(u)+pg_workspace(u);
/// Runs iteration for source-context name base offset.
fn context_name_base(u:int)->int = context_state_base(u)+context_words(u,u);
/// Updates state for source-context error.
fn context_error(w:ints,code:int,token:int)->ints =
  ints_set(context_fail(iterate(arena_zero,32,w),code,token),31,1);
/// Returns whether source-context unit step.
fn context_unit_step(ok:bool,i:int,u:ints)->bool =
  ok && ints_get(u,i,-1)>=0 && ints_get(u,i,-1)<=65535;
/// Returns whether source-context units valid.
fn context_units_valid(u:ints)->bool = iterate(context_unit_step,ints_len(u),true,u);
// Finite stdin framing: read one byte, retry EINTR, require EOF. Typed
// relative holes use the existing native template linker (-2). No shell.
/// Computes updated state for source-context transport eof.
fn context_transport_eof()->ints ensures result==ints(
  49,255,72,137,230,186,1,0,0,0,49,192,15,5,
  72,131,248,252,15,132,-2,72,133,192,15,133,-2);
/// Updates state for source-context mark error status.
fn context_fail(s:ints,code:int,token:int)->ints = ints_set(ints_set(s,0,code),1,token);
/// Computes source-context equal step.
fn context_equal_step(ok:int,i:int,u:ints,name:ints,start:int)->int =
  ok==1 && ints_get(u,start+i,-1)==ints_get(name,i,-2)?1:0;
/// Returns whether source-context equal.
fn context_equal(u:ints,name:ints,start:int,end:int)->bool =
  start>=0 && end>=start && end<=ints_len(u) && end-start==ints_len(name) &&
    iterate(context_equal_step,ints_len(name),1,u,name,start)==1;
/// Computes updated state for source-context index.
fn context_index(s:ints,i:int,m:ints,t:ints,u:ints,name:ints,n:int)->ints =
  let id=i+1,at=pg_address(n,id),token=ints_get(m,at+2,-1),seen=ints_get(s,16,0) in
  ints_get(m,at,0)!=10?s:
  ints_set(ints_set(ints_set(s,context_ord_base(n)+id,seen),16,seen+1),15,
    context_equal(u,name,pg_fact(t,token,5),pg_fact(t,token,6))?id:ints_get(s,15,0));
/// Computes updated state for source-context enqueue.
fn context_enqueue(s:ints,id:int,depth:int,m:ints)->ints =
  let n=ints_get(s,11,0),count=ints_get(s,2,0) in
  ints_get(s,0,2)!=0?s:
  id<1 || id>ints_get(m,3,0) || ints_get(m,pg_address(n,id),0)!=10?
    context_fail(s,7,ints_get(s,1,0)):
  ints_get(s,32+id,0)>0?s:
  count>=ints_get(s,13,0)?context_fail(s,8,ints_get(s,1,0)):
  count>=ints_get(m,5,0) || count>n?context_fail(s,4,0):
  ints_set(ints_set(ints_set(s,32+id,depth+1),context_queue_base(n)+count,id),2,count+1);
/// Computes updated state for source-context initialize finalize.
fn context_init_finish(s:ints,m:ints)->ints =
  ints_get(s,15,0)==0?context_fail(s,2,0):context_enqueue(s,ints_get(s,15,0),0,m);
/// Computes updated state for source-context initialize.
fn context_init(w:ints,m:ints,t:ints,u:ints,name:ints,max_functions:int,max_units:int)->ints
  ensures ints_len(result)==ints_len(w)
  = let n=ints_get(t,1,-1),count=ints_get(m,3,-1),units=ints_len(u) in
  n<0 || n>units || count<0 || count>2*n || ints_get(t,0,0)!=1 || ints_get(m,0,0)!=1 ||
    ints_len(m)<pg_workspace(n) || ints_len(t)<pg_token_capacity(n) ||
    ints_len(w)<context_words(n,units) || ints_len(name)==0 ||
    max_functions<0 || max_units<0?context_fail(w,2,0):
  context_init_finish(iterate(context_index,count,
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      iterate(arena_zero,context_rows_base(n),w),11,n),12,units),13,max_functions),14,max_units),
      19,context_rows_base(n)),20,context_text_base(n)),31,1),m,t,u,name,n),m);

// Each selected declaration visits its own module records exactly once.
// Chunking bounds one native invocation without rescanning the inventory.
/// Computes updated state for source-context next step.
fn context_next_step(s:ints,i:int,m:ints)->ints =
  let n=ints_get(s,11,0),cursor=ints_get(s,4,0),q=ints_get(s,3,0),
      id=ints_get(s,context_queue_base(n)+q,0),at=pg_address(n,cursor),kind=ints_get(m,at,0) in
  ints_get(s,0,2)!=0 || ints_get(s,21,0)!=0?s:
  ints_get(s,7,0)==0?(q>=ints_get(s,2,0)?ints_set(s,21,2):
    ints_set(ints_set(ints_set(ints_set(s,7,id),8,ints_get(s,32+id,0)-1),4,id+1),3,q+1)):
  cursor>ints_get(m,3,0) || kind==10?ints_set(s,7,0):
  kind>=13 && kind<=15?
    ints_set(ints_set(ints_set(ints_set(s,4,cursor+1),5,ints_get(m,at+2,0)),6,ints_get(m,at+3,0)),21,1):
  kind==11 || kind==12?ints_set(s,4,cursor+1):context_fail(s,4,cursor);
/// Computes updated state for source-context next.
fn context_next(w:ints,m:ints)->ints
  ensures ints_len(result)==ints_len(w)
  = iterate(context_next_step,32,w,m);

// Sorted intrinsic spelling transport is derived from the canonical runtime
// registry at bootstrap. Rows are (UTF-16 offset,length,kind), kind 1 ordinary
// intrinsic/type constructor, 2 named-step iteration. Equality is exact.
/// Computes source-context compare step.
fn context_compare_step(order:int,i:int,u:ints,v:ints,a:int,b:int)->int =
  order!=0?order:ints_get(u,a+i,-1)<ints_get(v,b+i,-1)?-1:
    ints_get(u,a+i,-1)>ints_get(v,b+i,-1)?1:0;
/// Computes source-context compare finalize.
fn context_compare_finish(order:int,a:int,b:int)->int = order!=0?order:a<b?-1:a>b?1:0;
/// Runs iteration for source-context compare.
fn context_compare(u:ints,v:ints,start:int,end:int,row:int)->int =
  let at=1+3*row,offset=ints_get(v,at,0),len=ints_get(v,at+1,0),size=end-start in
  context_compare_finish(iterate(context_compare_step,size<len?size:len,0,u,v,start,offset),size,len);
/// Computes source-context vocab step.
fn context_vocab_step(p:int,i:int,u:ints,v:ints,start:int,end:int)->int =
  let next=u32_add(p,u32_shr(2147483648,i)) in
  next>0 && next<=ints_get(v,0,0) && context_compare(u,v,start,end,next-1)>=0?next:p;
/// Computes source-context vocab result.
fn context_vocab_result(p:int,u:ints,v:ints,start:int,end:int)->int =
  p>=0 && context_compare(u,v,start,end,p)==0?ints_get(v,3+3*p,0):0;
/// Runs iteration for source-context vocab.
fn context_vocab(u:ints,v:ints,t:ints,token:int)->int =
  let start=pg_fact(t,token,5),end=pg_fact(t,token,6) in
  context_vocab_result(iterate(context_vocab_step,32,0,u,v,start,end)-1,u,v,start,end);
/// Runs iteration for source-context argument step.
fn context_argument_step(id:int,i:int,p:ints,n:int)->int = ints_get(p,pg_address(n,id)+3,0);
/// Runs iteration for source-context step token.
fn context_step_token(p:ints,n:int,id:int,count:int)->int =
  let first=iterate(context_argument_step,count-1,id,p,n),at=pg_address(n,first),
      value=ints_get(p,at+2,0),atom=pg_address(n,value) in
  count<1 || first<1 || ints_get(p,at,0)!=6 || ints_get(p,at+4,0)!=0 ||
    value<1 || ints_get(p,atom,0)!=1?-1:ints_get(p,atom+1,-1);
/// Computes updated state for source-context dependency.
fn context_dependency(s:ints,token:int,m:ints,t:ints,symbols:ints,lookup:ints)->ints =
  let symbol=ints_get(symbols,8+token,0),id=ints_get(lookup,8+symbol,0) in
  token<0 || pg_fact(t,token,0)!=9?context_fail(s,6,token):
  id<1?context_fail(s,7,token):
  context_enqueue(ints_set(s,1,token),id,ints_get(s,8,0)+1,m);
/// Computes updated state for source-context call.
fn context_call(s:ints,i:int,p:ints,m:ints,t:ints,u:ints,symbols:ints,lookup:ints,vocab:ints)->ints =
  let size=ints_get(s,6,0)-ints_get(s,5,0),at=pg_address(size,i+1),
      token=ints_get(s,5,0)+ints_get(p,at+1,-1) in
  ints_get(s,0,2)!=0 || ints_get(p,at,0)!=5?s:
  let kind=context_vocab(u,vocab,t,token),count=ints_get(p,at+3,0),
      step=kind==2?context_step_token(p,size,ints_get(p,at+2,0),count):0,
      updated=ints_set(s,10,ints_get(s,10,0)+1) in
  kind==1?updated:kind==2?(step<0?context_fail(updated,6,token):
    context_dependency(updated,ints_get(s,5,0)+step,m,t,symbols,lookup)):
    context_dependency(updated,token,m,t,symbols,lookup);
/// Computes updated state for source-context accept.
fn context_accept(w:ints,p:ints,m:ints,t:ints,u:ints,symbols:ints,lookup:ints,vocab:ints)->ints
  ensures ints_len(result)==ints_len(w)
  = let size=ints_get(w,6,0)-ints_get(w,5,0),count=ints_get(p,3,0) in
  ints_get(w,0,2)!=0?w:
  ints_get(w,21,0)!=1 || size<1 || ints_get(p,0,0)!=1 || ints_get(p,1,-1)!=size ||
    count<1 || count>2*size || ints_len(p)<pg_workspace(size)?
      context_fail(w,6,ints_get(w,5,0)+ints_get(p,6,0)):
  iterate(context_call,count,ints_set(ints_set(w,9,ints_get(w,9,0)+1),21,0),p,m,t,u,symbols,lookup,vocab);

// Emit original declaration spans in source order. Shared dependencies are
// never repeated. Two newline units separate spans; nothing is reformatted.
/// Updates state for source-context copy.
fn context_copy(s:ints,i:int,u:ints,start:int,to:int)->ints = ints_set(s,to+i,ints_get(u,start+i,0));
/// Computes updated state for source-context emit.
fn context_emit(s:ints,id:int,m:ints,t:ints,u:ints)->ints =
  let n=ints_get(s,11,0),at=pg_address(n,id),token=ints_get(m,at+1,0),
      name=ints_get(m,at+2,0),signature=ints_get(m,at+3,0),end_token=ints_get(m,at+4,0),
      start=pg_fact(t,token,5),end=pg_fact(t,end_token,6),rows=ints_get(s,17,0),
      prior=ints_get(s,18,0),gap=rows==0?0:2,length=end-start,
      row=context_rows_base(n)+8*rows,to=context_text_base(n)+prior+gap in
  start<0 || end<start || end>ints_len(u) || prior+gap+length>ints_get(s,14,0)?
    context_fail(s,8,token):
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    iterate(context_copy,length,rows==0?s:ints_set(ints_set(s,to-2,10),to-1,10),u,start,to),
    row,ints_get(s,context_ord_base(n)+id,0)),row+1,ints_get(s,32+id,0)-1),
    row+2,pg_fact(t,name,5)),row+3,pg_fact(t,name,6)),row+4,start),row+5,end),
    row+6,pg_fact(t,signature-1,6)),row+7,prior+gap),17,rows+1),18,prior+gap+length);
/// Computes updated state for source-context emit step.
fn context_emit_step(s:ints,i:int,m:ints,t:ints,u:ints)->ints =
  ints_get(s,0,2)!=0 || ints_get(s,32+i+1,0)==0?s:context_emit(s,i+1,m,t,u);
/// Updates state for source-context finalize status.
fn context_finish_status(s:ints)->ints =
  ints_get(s,0,2)!=0?s:ints_get(s,17,0)!=ints_get(s,2,0)?context_fail(s,4,0):ints_set(ints_set(s,0,1),1,0);
/// Computes updated state for source-context finalize.
fn context_finish(w:ints,m:ints,t:ints,u:ints)->ints
  ensures ints_len(result)==ints_len(w)
  = ints_get(w,0,2)!=0?w:ints_get(w,21,0)!=2?context_fail(w,4,0):
  context_finish_status(iterate(context_emit_step,ints_get(m,3,0),ints_set(ints_set(w,17,0),18,0),m,t,u));
