// Source-coordinate bridge from the existing module and expression
// graphs to the arithmetic emitter's exact rows. The output is a
// candidate kernel; semantic proof and executable admission are the
// responsibility of the existing independent compiler boundary.
// Selection: status, selected declaration, ordinal cursor, arity,
// body start/end, reserved, parameter symbol identities at 8..13.
/// Returns whether source-arithmetic integer type.
fn sa_int_type(t:ints,u:ints,a:int,b:int) -> bool
  ensures result==(let at=ints_get(t,8+7*a+5,-1),end=ints_get(t,8+7*a+6,-1) in
    b==a+1 && end==at+3 && ints_get(u,at,-1)==105 &&
    ints_get(u,at+1,-1)==110 && ints_get(u,at+2,-1)==116);

/// Computes source-arithmetic scalar type.
fn sa_scalar_type(t:ints,u:ints,a:int,b:int) -> int
  ensures result==(let at=ints_get(t,8+7*a+5,-1),end=ints_get(t,8+7*a+6,-1) in
    b!=a+1 ? (end==at+3 && ints_get(u,at,-1)==115 &&
      ints_get(u,at+1,-1)==101 && ints_get(u,at+2,-1)==113 &&
      pg_fact(t,a+1,0)==2 && pg_fact(t,b-1,0)==3 ? 4 :
      end==at+6 && pg_fact(t,a+1,0)==2 && pg_fact(t,b-1,0)==3 ?
      ints_get(u,at,-1)==114 && ints_get(u,at+1,-1)==101 && ints_get(u,at+2,-1)==99 &&
      ints_get(u,at+3,-1)==111 && ints_get(u,at+4,-1)==114 && ints_get(u,at+5,-1)==100 ? 5 :
      ints_get(u,at,-1)==99 && ints_get(u,at+1,-1)==104 && ints_get(u,at+2,-1)==111 &&
      ints_get(u,at+3,-1)==105 && ints_get(u,at+4,-1)==99 && ints_get(u,at+5,-1)==101 ? 6 : 0 : 0) :
    end==at+3 && ints_get(u,at,-1)==105 && ints_get(u,at+1,-1)==110 && ints_get(u,at+2,-1)==116 ? 1 :
    end==at+4 && ints_get(u,at,-1)==98 && ints_get(u,at+1,-1)==111 &&
      ints_get(u,at+2,-1)==111 && ints_get(u,at+3,-1)==108 ? 2 :
    end==at+4 && ints_get(u,at,-1)==105 && ints_get(u,at+1,-1)==110 &&
      ints_get(u,at+2,-1)==116 && ints_get(u,at+3,-1)==115 ? 4 :
    end==at+4 && ints_get(u,at,-1)==116 && ints_get(u,at+1,-1)==101 &&
      ints_get(u,at+2,-1)==120 && ints_get(u,at+3,-1)==116 ? 3 : 0);


/// Computes source-arithmetic parameter.
fn sa_parameter(s:ints,symbol:int) -> int
  ensures result==(symbol<=1 ? -1 :
    ints_get(s,8,0)==symbol ? 0 : ints_get(s,9,0)==symbol ? 1 :
    ints_get(s,10,0)==symbol ? 2 : ints_get(s,11,0)==symbol ? 3 :
    ints_get(s,12,0)==symbol ? 4 : ints_get(s,13,0)==symbol ? 5 : -1);

/// Computes updated state for source-arithmetic select param.
fn sa_select_param(s:ints,t:ints,u:ints,symbols:ints,token:int,a:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let b=ints_get(s,24,0) in  let arity=ints_get(s,3,0),symbol=ints_get(symbols,8+token,0),type=sa_scalar_type(t,u,a,b) in
    arity>=6 || symbol<=1 || sa_parameter(s,symbol)>=0 || type==0 ||
      ints_get(s,23,0)==0 && type!=1 ? arena_set2(s,0,2,7,token) :
      ints_set(ints_set(ints_set(ints_set(ints_set(s,8+arity,symbol),16+arity,type),
        24+2*arity,a),25+2*arity,b),3,arity+1);

// Recognize the canonical direct constructive equation when there is
// no explicit body. Other contract forms still use semantic admission.
/// Returns whether source-arithmetic equation.
fn sa_equation(t:ints,u:ints,a:int,b:int) -> bool
  ensures result==(let at=ints_get(t,8+7*a+5,-1),end=ints_get(t,8+7*a+6,-1),
    eq=ints_get(t,8+7*(a+1)+5,-1),eqend=ints_get(t,8+7*(a+1)+6,-1) in
    b>a+2 && end==at+6 && eqend==eq+2 &&
    ints_get(u,at,-1)==114 && ints_get(u,at+1,-1)==101 &&
    ints_get(u,at+2,-1)==115 && ints_get(u,at+3,-1)==117 &&
    ints_get(u,at+4,-1)==108 && ints_get(u,at+5,-1)==116 &&
    ints_get(u,eq,-1)==61 && ints_get(u,eq+1,-1)==61);

/// Computes updated state for source-arithmetic select field.
fn sa_select_field(s:ints,t:ints,u:ints,symbols:ints,kind:int,token:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=ints_get(s,24,0), b=ints_get(s,25,0) in  kind==11 ? sa_select_param(ints_set(s, 24, b),t,u,symbols,token,a) :
    kind==12 ? (sa_scalar_type(t,u,a,b)==0 ||
      ints_get(s,23,0)==0 && !sa_int_type(t,u,a,b) ? arena_set2(s,0,2,7,token) :
      ints_set(ints_set(ints_set(s,6,sa_scalar_type(t,u,a,b)),37,a),38,b)) :
    kind==13 ? ints_set(s,22,1) :
    kind==15 ? (ints_get(s,5,0)!=0 || a>=b ? arena_set2(s,0,2,7,token) :
      ints_set(ints_set(s,4,a),5,b)) :
    kind==14 && ints_get(s,15,0)==0 && sa_equation(t,u,a,b) ?
      ints_set(ints_set(s,14,a+2),15,b) : s;

/// Appends one word from packed context buffer into accumulator.
fn sa_ctx_push(acc:ints,i:int,ctx:ints,off:int) -> ints =
  ints_concat(acc,ints(ints_get(ctx,off+i,0)));
/// Extracts contiguous slice of length len starting at off from packed context buffer.
fn sa_ctx_slice(ctx:ints,off:int,len:int) -> ints =
  iterate(sa_ctx_push,len,ints(),ctx,off);
/// Packs four read-only arena slices and two scalar values into one context buffer.
fn sa_ctx_pack(a:ints,b:ints,c:ints,d:ints,x:int,y:int) -> ints =
  ints_concat(ints(ints_len(a),ints_len(b),ints_len(c),ints_len(d),x,y),
    ints_concat(a,ints_concat(b,ints_concat(c,d))));

/// Computes updated state for source-arithmetic select step.
fn sa_select_step(s:ints,i:int,ctx:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let nm=ints_get(ctx,0,0),nt=ints_get(ctx,1,0),nu=ints_get(ctx,2,0),ns=ints_get(ctx,3,0),
      n=ints_get(ctx,4,0),ordinal=ints_get(ctx,5,0),
      m=sa_ctx_slice(ctx,6,nm),t=sa_ctx_slice(ctx,6+nm,nt),
      u=sa_ctx_slice(ctx,6+nm+nt,nu),symbols=sa_ctx_slice(ctx,6+nm+nt+nu,ns),
      id=i+1,at=pg_address(n,id),kind=ints_get(m,at,0),
      seen=ints_get(s,2,0),owner=ints_get(m,at+4,0) in
    ints_get(s,0,2)!=0 ? s :
    kind==10 ? ints_set(ints_set(s,2,seen+1),1,seen==ordinal ? id : ints_get(s,1,0)) :
    owner!=ints_get(s,1,0) || owner==0 ? s :
    sa_select_field(ints_set(ints_set(s, 24, ints_get(m,at+2,-1)), 25, ints_get(m,at+3,-1)),t,u,symbols,kind,ints_get(m,at+1,-1));

/// Computes updated state for source-arithmetic selection finalize.
fn sa_selection_finish(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,1,0)<1 || ints_get(s,4,0)<0 ||
    ints_get(s,5,0)<=ints_get(s,4,0) || ints_get(s,5,0)>n ?
      arena_set2(s,0,2,7,0) : ints_set(s,0,1);

/// Computes updated state for source-arithmetic selection done.
fn sa_selection_done(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_selection_finish(ints_get(s,5,0)!=0 ? s :
    ints_set(ints_set(s,4,ints_get(s,14,0)),5,ints_get(s,15,0)),n);

/// Computes updated state for source-arithmetic select.
fn sa_select(work:ints,module:ints,tokens:ints,units:ints,symbols:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let ordinal=ints_get(work,24,0) in  let count=ints_get(module,3,-1) in
    ints_len(work)<24 || n<0 || count<0 || count>2*n ||
    ints_get(module,0,0)!=1 || ints_get(tokens,0,0)!=1 ||
    ints_get(symbols,0,0)!=1 || ordinal<0 || ordinal>=ints_get(module,5,0) ?
      arena_set2(work,0,2,7,0) :
    sa_selection_done(iterate(sa_select_step,count,iterate(arena_zero,24,work),
      sa_ctx_pack(module,tokens,units,symbols,n,ordinal)),n);

// A declaration window is already indexed by its module identity. Only
// that declaration's fields are inspected for a template specialization.
/// Computes updated state for source-arithmetic select owned.
fn sa_select_owned(s:ints,i:int,ctx:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let nm=ints_get(ctx,0,0),nt=ints_get(ctx,1,0),nu=ints_get(ctx,2,0),ns=ints_get(ctx,3,0),
      n=ints_get(ctx,4,0),id=ints_get(ctx,5,0),
      m=sa_ctx_slice(ctx,6,nm),t=sa_ctx_slice(ctx,6+nm,nt),
      u=sa_ctx_slice(ctx,6+nm+nt,nu),symbols=sa_ctx_slice(ctx,6+nm+nt+nu,ns),
      at=pg_address(n,id+1+i) in
    ints_get(s,0,2)!=0 ? s :
    ints_get(m,at+4,0)!=id ? arena_set2(s,0,2,7,id) :
    sa_select_field(ints_set(ints_set(s, 24, ints_get(m,at+2,-1)), 25, ints_get(m,at+3,-1)),t,u,symbols,ints_get(m,at,0),ints_get(m,at+1,-1));

/// Computes updated state for source-arithmetic select template.
fn sa_select_template(work:ints,module:ints,tokens:ints,units:ints,symbols:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = let n=ints_get(work,24,0),id=ints_get(work,25,0),end=ints_get(work,26,0),count=ints_get(module,3,0) in
    ints_len(work)<40 || ints_get(module,0,0)!=1 || ints_get(tokens,0,0)!=1 ||
    ints_get(symbols,0,0)!=1 || id<1 || end<id || end>count ||
    ints_get(module,pg_address(n,id),0)!=10 ? arena_set2(work,0,2,7,id) :
    sa_selection_done(iterate(sa_select_owned,end-id,
      ints_set(ints_set(iterate(arena_zero,40,work),1,id),23,1),
      sa_ctx_pack(module,tokens,units,symbols,n,id)),n);

// Scalar projection: status, syntax-node count, machine rows, row
// origin, result row, reserved, decimal carry, diagnostic. Node type
// is intrinsic to the row operation; select stores its result type.
// Parameter identities have at most one live machine row; syntax-node
// identities map directly to machine rows. Literal words are accumulated
// in base 256, so arbitrary decimal magnitudes never overflow a word.
/// Computes source-arithmetic row base offset.
fn sa_row_base(n:int) -> int ensures result==33+2*n;
/// Computes source-arithmetic scope base offset.
fn sa_scope_base(n:int) -> int ensures result==24*n+44;
/// Computes source-arithmetic symbol base offset.
fn sa_symbol_base(n:int) -> int ensures result==26*n+45;
/// Computes source-arithmetic graph word count.
fn sa_graph_words(n:int) -> int ensures result==36*n+80;
/// Computes source-arithmetic row.
fn sa_row(s:ints,id:int) -> int
  ensures result==ints_get(s,3,0)+11*(id-1);
/// Computes source-arithmetic node id.
fn sa_node_id(s:ints,id:int) -> int
  ensures result==ints_get(s,32+id,0);

/// Computes source-arithmetic row type.
fn sa_row_type(s:ints,row:int) -> int
  ensures result==(let at=ints_get(s,3,0)+11*(row-1),op=ints_get(s,at,0) in
    row<1 || op<1 ? 0 : op>=20 && op<=24 ? (ints_get(s,at+4,0)==3 ? 3 : 4) :
    op==27 || op==28 || op==30 || op==31 ? 5 : op==32 ? 3 :
    op==35 || op==36 ? 6 : op==39 ? 7 :
    op==42 || op==43 ? 1 : op==44 ? 4 : op==45 || op==49 || op==50 ? 3 :
    op==51 || op==52 ? 2 : op>18 ? 0 : op==16 ? ints_get(s,at+4,0) : op>=7 ? 2 : 1);

/// Computes source-arithmetic node type.
fn sa_node_type(s:ints,id:int) -> int
  ensures result==(let row=ints_get(s,32+id,0),at=ints_get(s,3,0)+11*(row-1),op=ints_get(s,at,0) in
    id<1 || row<1 || op<1 || op>18 ? 0 : op==16 ? ints_get(s,at+4,0) :
    op>=7 ? 2 : 1);

/// Updates state for source-arithmetic bind.
fn sa_bind(s:ints,id:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,32+id,row);

/// Updates state for source-arithmetic clear.
fn sa_clear(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+i,0);

/// Computes updated state for source-arithmetic new at.
fn sa_new_at(s:ints,id:int,row:int,at:int,op:int,a:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let b=ints_get(s,24,0) in  at<0 || at+11>ints_len(s) || at+11>sa_scope_base(ints_get(s,10,0)) ? arena_set2(s,0,2,7,id) :
    sa_bind(ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,at),
      at,op),at+1,a),at+2,b),2,row),id,row);

/// Computes updated state for source-arithmetic new.
fn sa_new(s:ints,id:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1 in
    sa_new_at(ints_set(s, 24, b),id,row,sa_row(s,row),op,a);

/// Computes updated state for source-arithmetic variable.
fn sa_variable(s:ints,id:int,param:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let existing=ints_get(s,16+param,0),row=ints_get(s,2,0)+1,template=ints_get(s,8,0)==1 in
    param<0 || param>=6 || type!=1 && type!=2 && ((type!=3 && type!=4 && type!=5 && type!=6) || !template) ? arena_set2(s,0,2,7,id) :
    existing>0 ? sa_bind(s,id,existing) :
    ints_set(ints_set(sa_new(s,id,1,template ? param : cc_arg_register(param),0),
      sa_row(s,row)+4,template ? type : 0),16+param,row);

/// Computes updated state for source-arithmetic decimal byte.
fn sa_decimal_byte(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let value=10*ints_get(s,at+i,0)+ints_get(s,6,0),
      carry=xc_digit(value,256) in
    ints_set(ints_set(s,at+i,value-256*carry),6,carry);

/// Computes updated state for source-arithmetic decimal digit.
fn sa_decimal_digit(s:ints,i:int,u:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let start=ints_get(s,24,0), at=ints_get(s,25,0), id=ints_get(s,26,0) in  let digit=ints_get(u,start+i,-1)-48 in
    ints_get(s,0,2)!=0 ? s :
    digit<0 || digit>9 ? arena_set2(s,0,2,7,id) :
    iterate(sa_decimal_byte,8,ints_set(s,6,digit),at);

/// Computes updated state for source-arithmetic decimal.
fn sa_decimal(s:ints,u:ints,id:int,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = start<0 || end<=start || end>ints_len(u) ? arena_set2(s,0,2,7,id) :
    iterate(sa_decimal_digit,end-start,ints_set(ints_set(ints_set(sa_new(s,id,2,0,0), 24, start), 25, sa_row(s,ints_get(s,2,0)+1)+3), 26, id),u);

/// Computes source-arithmetic boolean.
fn sa_boolean(u:ints,start:int,end:int) -> int
  ensures result==(end==start+4 && ints_get(u,start,-1)==116 &&
    ints_get(u,start+1,-1)==114 && ints_get(u,start+2,-1)==117 && ints_get(u,start+3,-1)==101 ? 18 :
    end==start+5 && ints_get(u,start,-1)==102 && ints_get(u,start+1,-1)==97 &&
    ints_get(u,start+2,-1)==108 && ints_get(u,start+3,-1)==115 && ints_get(u,start+4,-1)==101 ? 17 : 0);

/// Computes source-arithmetic symbol seek.
fn sa_symbol_seek(node:int,i:int,symbols:ints,n:int,c:int) -> int
  ensures result==(node==0 || si_get(symbols,n,node,2)==c ? node :
    si_get(symbols,n,node,1));

/// Runs iteration for source-arithmetic symbol char.
fn sa_symbol_char(symbols:ints,node:int,c:int) -> int
  ensures result==(let n=ints_get(symbols,1,0) in
    node<1 ? 0 : iterate(sa_symbol_seek,64,si_get(symbols,n,node,0),symbols,n,c));

/// Computes source-arithmetic symbol step.
fn sa_symbol_step(node:int,i:int,symbols:ints,u:ints,start:int) -> int
  ensures result==sa_symbol_char(symbols,node,ints_get(u,start+i,-1));

/// Runs iteration for source-arithmetic text symbol.
fn sa_text_symbol(symbols:ints,u:ints,start:int,end:int) -> int
  ensures result==(end<=start+2 || ints_get(u,start,-1)!=34 || ints_get(u,end-1,-1)!=34 ? 0 :
    iterate(sa_symbol_step,end-start-2,1,symbols,u,start+1));

/// Computes updated state for source-arithmetic resolve.
fn sa_resolve(s:ints,selection:ints,id:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bound=ints_get(s,sa_symbol_base(ints_get(s,10,0))+symbol,0),param=sa_parameter(selection,symbol) in
    symbol<=1 ? arena_set2(s,0,2,7,id) :
    bound>0 ? sa_bind(s,id,bound) :
    sa_variable(s,id,param,ints_get(selection,16+param,0));

// Text literals use the same immutable prefix/element geometry as other
// finite views. Decode JSON escapes once, retaining exact UTF-16 units;
// structural label lookup is a separate fact over the decoded spelling.
// A literal unit occupies one template row, independent of later demands.
/// Computes source-arithmetic text hex digit.
fn sa_text_hex(c:int) -> int
  ensures result==(c>=48 && c<=57 ? c-48 : c>=65 && c<=70 ? c-55 : c>=97 && c<=102 ? c-87 : -1);

/// Computes source-arithmetic text escape.
fn sa_text_escape(c:int) -> int
  ensures result==(c==34 || c==47 || c==92 ? c :
    c==98 ? 8 : c==102 ? 12 : c==110 ? 10 : c==114 ? 13 : c==116 ? 9 : -1);

/// Computes updated state for source-arithmetic text emit.
fn sa_text_emit(s:ints,symbols:ints,id:int,unit:int,next:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = unit<0 || unit>65535 ? arena_set2(s,0,2,7,id) :
    ints_set(ints_set(sa_new(s,id,50,sa_node_id(s,id),unit),
      13,next),14,sa_symbol_char(symbols,ints_get(s,14,0),unit));

/// Computes updated state for source-arithmetic text unicode.
fn sa_text_unicode(s:ints,u:ints,symbols:ints,id:int,at:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=sa_text_hex(ints_get(u,at+2,-1)),b=sa_text_hex(ints_get(u,at+3,-1)),
      c=sa_text_hex(ints_get(u,at+4,-1)),d=sa_text_hex(ints_get(u,at+5,-1)) in
    at+6>end || a<0 || b<0 || c<0 || d<0 ? arena_set2(s,0,2,7,id) :
    sa_text_emit(s,symbols,id,4096*a+256*b+16*c+d,at+6);

/// Computes updated state for source-arithmetic text step.
fn sa_text_step(s:ints,i:int,u:ints,symbols:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,24,0), start=ints_get(s,25,0), end=ints_get(s,26,0) in  let at=start+i,c=ints_get(u,at,-1),escape=ints_get(u,at+1,-1) in
    ints_get(s,0,2)!=0 || at<ints_get(s,13,0) ? s :
    c==92 ? (at+1>=end ? arena_set2(s,0,2,7,id) :
      escape==117 ? sa_text_unicode(s,u,symbols,id,at,end) :
      sa_text_emit(s,symbols,id,sa_text_escape(escape),at+2)) :
    c<32 || c==34 ? arena_set2(s,0,2,7,id) : sa_text_emit(s,symbols,id,c,at+1);

/// Computes updated state for source-arithmetic text finalize.
fn sa_text_finish(s:ints,id:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,13,0)!=end || sa_node_id(s,id)<1 ? arena_set2(s,0,2,7,id) :
    sa_new(s,id,32,ints_get(s,14,0),sa_node_id(s,id));

/// Computes updated state for source-arithmetic text value.
fn sa_text_value(s:ints,u:ints,symbols:ints,id:int,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = end==start+2 ?
    ints_set(sa_new(s,id,20,0,0),sa_row(s,ints_get(s,2,0)+1)+4,3) :
    sa_text_finish(iterate(sa_text_step,end-start-2,ints_set(ints_set(ints_set(ints_set(ints_set(sa_bind(s,id,0),13,start+1),14,1), 24, id), 25, start+1), 26, end-1),u,symbols),id,end-1);

/// Computes updated state for source-arithmetic path flush.
fn sa_path_flush(s:ints,selection:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let name=ints_get(s,11,0),previous=sa_node_id(s,id) in
    ints_get(s,0,2)!=0 ? s :
    name<=1 ? arena_set2(s,0,2,7,id) :
    ints_get(s,12,0)==0 ? sa_resolve(s,selection,id,name) :
    previous<1 ? arena_set2(s,0,2,7,id) : sa_new(s,id,29,previous,name);

/// Updates state for source-arithmetic path next.
fn sa_path_next(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,11,1),12,1);

/// Computes updated state for source-arithmetic path step.
fn sa_path_step(s:ints,i:int,symbols:ints,u:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,24,0), start=ints_get(s,25,0) in  let c=ints_get(u,start+i,-1) in
    ints_get(s,0,2)!=0 ? s :
    c==46 ? sa_path_next(sa_path_flush(s,selection,id)) :
    ints_set(s,11,sa_symbol_char(symbols,ints_get(s,11,0),c));

/// Computes updated state for source-arithmetic atom.
fn sa_atom(s:ints,t:ints,u:ints,symbols:ints,selection:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let token=ints_get(s,24,0), n=ints_get(s,25,0) in  let symbol=ints_get(symbols,8+token,0),start=pg_fact(t,token,5),end=pg_fact(t,token,6),
      boolean=sa_boolean(u,start,end),bound=ints_get(s,sa_symbol_base(ints_get(s,10,0))+symbol,0),
      param=sa_parameter(selection,symbol),
      type=sa_scalar_type(t,u,token,token+1) in
    boolean!=0 ? sa_new(s,id,boolean,0,0) :
    ints_get(s,8,0)==1 && end>=start+2 && ints_get(u,start,-1)==34 && ints_get(u,end-1,-1)==34 ?
      sa_text_value(s,u,symbols,id,start,end) :
    symbol>1 ? (bound>0 || param>=0 ? sa_resolve(s,selection,id,symbol) :
      ints_get(s,8,0)==1 && type>0 ? sa_new(s,id,33,type,0) :
      ints_get(s,8,0)==1 ?
        sa_path_flush(iterate(sa_path_step,end-start,ints_set(ints_set(ints_set(ints_set(s,11,1),12,0), 24, id), 25, start),symbols,u,selection),selection,id) : arena_set2(s,0,2,7,id)) :
    sa_decimal(s,u,id,start,end);

/// Computes source-arithmetic operator.
fn sa_operator(t:ints,u:ints,token:int,kind:int) -> int
  ensures result==(let at=ints_get(t,8+7*token+5,-1),end=ints_get(t,8+7*token+6,-1),
      c=ints_get(u,at,-1),d=ints_get(u,at+1,-1) in
    kind==7 ? 13 :
    kind==2 ? (end!=at+1 ? 0 : c==45 ? 6 : c==33 ? 15 : 0) :
    kind!=3 ? 0 :
    end==at+1 ? (c==43 ? 3 : c==45 ? 4 : c==42 ? 5 : c==60 ? 7 : c==62 ? 9 : 0) :
    end!=at+2 ? 0 : d==61 ? (c==60 ? 8 : c==62 ? 10 : c==61 ? 11 : c==33 ? 12 : 0) :
    c==38 && d==38 ? 13 : c==124 && d==124 ? 14 : 0);

/// Returns whether source-arithmetic types check ok status.
fn sa_types_ok(op:int,a:int,b:int) -> bool
  ensures result==(op==6 ? a==1 : op==15 ? a==2 :
    op>=3 && op<=10 ? a==1 && b==1 :
    op==11 || op==12 ? a!=0 && a==b :
    op==13 || op==14 ? a==2 && b==2 : false);

/// Computes updated state for source-arithmetic operation.
fn sa_operation(s:ints,id:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let unary=op==6 || op==15 in
    op<3 || op>15 || a<1 || a>=id || sa_node_id(s,a)<1 ||
    !unary && (b<1 || b>=id || sa_node_id(s,b)<1) ||
    ints_get(s,8,0)==0 && !sa_types_ok(op,sa_node_type(s,a),unary ? 0 : sa_node_type(s,b)) ? arena_set2(s,0,2,7,id) :
    sa_new(s,id,op,sa_node_id(s,a),unary ? 0 : sa_node_id(s,b));

/// Computes updated state for source-arithmetic conditional.
fn sa_conditional(s:ints,id:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let t=sa_node_type(s,b),at=sa_row(s,ints_get(s,2,0)+1),z=sa_node_id(s,c) in
    a<1 || a>=id || b<1 || b>=id || c<1 || c>=id ||
    sa_node_id(s,a)<1 || sa_node_id(s,b)<1 || z<1 ||
    ints_get(s,8,0)==0 && (sa_node_type(s,a)!=2 || t==0 || t!=sa_node_type(s,c)) ? arena_set2(s,0,2,7,id) :
    ints_set(ints_set(sa_new(s,id,16,sa_node_id(s,a),sa_node_id(s,b)),at+3,z),at+4,t);

// The active binding table is indexed by the existing exact symbol ID.
// A binding link saves the previous row for that symbol. Closing a let
// restores its links in reverse order; the body is just a DAG alias.
/// Computes updated state for source-arithmetic scope bind.
fn sa_scope_bind(s:ints,symbols:ints,id:int,token:int,value:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let symbol=ints_get(symbols,8+token,0),row=sa_node_id(s,value),
      slot=sa_symbol_base(ints_get(s,10,0))+symbol in
    value<1 || value>=id || row<1 || symbol<=1 || symbol>ints_get(symbols,2,0) ?
      arena_set2(s,0,2,7,id) :
    sa_bind(ints_set(ints_set(s,sa_scope_base(ints_get(s,10,0))+id,ints_get(s,slot,0)),slot,row),id,row);

/// Computes updated state for source-arithmetic scope pop.
fn sa_scope_pop(s:ints,i:int,p:ints,symbols:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let n=ints_get(s,24,0), start=ints_get(s,25,0) in  let head=ints_get(s,5,0),at=pg_address(n,head),
      token=ints_get(p,at+1,-1)+start,previous=ints_get(p,at+3,-1),
      symbol=ints_get(symbols,8+token,0) in
    ints_get(s,0,2)!=0 ? s :
    head<1 || head>ints_get(s,1,0) || ints_get(p,at,0)!=8 ||
    previous<0 || previous>=head || token<start || token>=start+n ||
    symbol<=1 || symbol>ints_get(symbols,2,0) ? arena_set2(s,0,2,7,head) :
    ints_set(ints_set(s,sa_symbol_base(ints_get(s,10,0))+symbol,ints_get(s,sa_scope_base(ints_get(s,10,0))+head,0)),5,previous);

/// Computes updated state for source-arithmetic scope finalize.
fn sa_scope_finish(s:ints,id:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,5,0)!=0 || row<1 ? arena_set2(s,0,2,7,id) : sa_bind(s,id,row);

/// Computes updated state for source-arithmetic scope.
fn sa_scope(s:ints,p:ints,symbols:ints,id:int,head:int,body:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=ints_get(s,24,0), n=ints_get(s,25,0), start=ints_get(s,26,0) in  head<1 || head>=id || body<1 || body>=id || count<1 || count>=id ||
      sa_node_id(s,body)<1 ? arena_set2(s,0,2,7,id) :
    sa_scope_finish(iterate(sa_scope_pop,count,ints_set(ints_set(ints_set(s,5,head), 24, n), 25, start),p,symbols),
      id,sa_node_id(s,body));

// A call template keeps the callee's exact module symbol and the
// already constructed argument rows. Links are read in reverse order.
/// Computes updated state for source-arithmetic call argument.
fn sa_call_argument(s:ints,i:int,p:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let n=ints_get(s,24,0), id=ints_get(s,25,0), row=ints_get(s,26,0), count=ints_get(s,27,0) in  let head=ints_get(s,9,0),at=pg_address(n,head),child=ints_get(p,at+2,0),
      previous=ints_get(p,at+3,-1),value=sa_node_id(s,child) in
    ints_get(s,0,2)!=0 ? s :
    head<1 || head>=id || ints_get(p,at,0)!=6 || ints_get(p,at+4,0)!=0 ||
    child<1 || child>=head || value<1 || previous<0 || previous>=head ?
      arena_set2(s,0,2,7,id) :
    ints_set(ints_set(s,sa_row(s,row)+3+count-1-i,value),9,previous);

/// Computes updated state for source-arithmetic call done.
fn sa_call_done(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,9,0)!=0 ? arena_set2(s,0,2,7,id) : s;

/// Computes updated state for source-arithmetic call.
fn sa_call(s:ints,p:ints,symbols:ints,selection:ints,id:int,token:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let head=ints_get(s,24,0), count=ints_get(s,25,0), n=ints_get(s,26,0) in  let symbol=ints_get(symbols,8+token,0),row=ints_get(s,2,0)+1 in
    symbol<=1 || count<0 || count>6 || head<0 || head>=id ||
    sa_parameter(selection,symbol)>=0 || ints_get(s,sa_symbol_base(ints_get(s,10,0))+symbol,0)>0 ?
      arena_set2(s,0,2,7,id) :
    sa_call_done(iterate(sa_call_argument,count,ints_set(ints_set(ints_set(ints_set(ints_set(sa_new(s,id,19,symbol,count),9,head), 24, n), 25, id), 26, row), 27, count),p),id);

// Source primitives share the type codes from types.gs. A literal
// collection is represented by its argument-link spine, not by a fixed
// argument vector. This admits arbitrary source literal arity.
/// Computes source-arithmetic sequence opcode.
fn sa_sequence_op(t:ints,u:ints,token:int) -> int
  ensures result==(let start=pg_fact(t,token,5),len=pg_fact(t,token,6)-start,
    a=ints_get(u,start+5,-1),b=ints_get(u,start+6,-1),c=ints_get(u,start+7,-1) in
    ints_get(u,start,-1)!=105 || ints_get(u,start+1,-1)!=110 ||
    ints_get(u,start+2,-1)!=116 || ints_get(u,start+3,-1)!=115 ? 0 :
    len==4 ? 20 :
    ints_get(u,start+4,-1)!=95 ? 0 :
    len==8 && a==108 && b==101 && c==110 ? 25 :
    len==8 && a==103 && b==101 && c==116 ? 26 :
    len==8 && a==115 && b==101 && c==116 ? 23 :
    len==11 && a==99 && b==111 && c==110 &&
      ints_get(u,start+8,-1)==99 && ints_get(u,start+9,-1)==97 && ints_get(u,start+10,-1)==116 ? 22 : 0);

/// Computes updated state for source-arithmetic sequence link.
fn sa_sequence_link(s:ints,id:int,p:ints,at:int,integerOnly:bool) -> ints
  ensures ints_len(result)==ints_len(s)
  = let value=ints_get(p,at+2,0),previous=ints_get(p,at+3,-1),
      item=sa_node_id(s,value),prefix=previous==0 ? 0 : sa_node_id(s,previous),
      type=integerOnly ? 1 : prefix<0 ? -prefix : ints_get(s,sa_row(s,prefix)+4,0),
      row=sa_row(s,ints_get(s,2,0)+1) in
    value<1 || value>=id || item<1 || previous<0 || previous>=id ||
    previous>0 && prefix==0 || integerOnly && prefix<0 || type<1 ||
    ints_get(p,at+4,0)!=0 ? arena_set2(s,0,2,7,id) :
    ints_set(sa_new(s,id,21,prefix<0 ? 0 : prefix,item),row+4,type);

// The explicit element type is a compile-time operand, not the first
// element. The checked declaration owns the complete structural type.
// Both ints(...) and seq(int,...) then produce the same value spine.
/// Computes updated state for source-arithmetic generic sequence link.
fn sa_generic_sequence_link(s:ints,id:int,p:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let previous=ints_get(p,at+3,-1),child=ints_get(p,at+2,0),
      row=sa_node_id(s,child),op=ints_get(s,sa_row(s,row),0),
      type=op==33 ? ints_get(s,sa_row(s,row)+1,0) :
        op==27 || op==28 ? 5 : op==34 ? 6 : op==20 ? 4 : 0 in
    previous!=0 ? sa_sequence_link(s,id,p,at,false) :
    child<1 || child>=id || row<1 || ints_get(p,at+4,0)!=0 || type<1 ?
      arena_set2(s,0,2,7,id) : sa_bind(s,id,-type);

/// Computes source-arithmetic sequence arg.
fn sa_sequence_arg(p:ints,n:int,head:int,index:int) -> int
  ensures result==(index==0 ? ints_get(p,pg_address(n,head)+2,0) :
    index==1 ? ints_get(p,pg_address(n,ints_get(p,pg_address(n,head)+3,0))+2,0) :
    ints_get(p,pg_address(n,ints_get(p,pg_address(n,ints_get(p,pg_address(n,head)+3,0))+3,0))+2,0));

/// Computes updated state for source-arithmetic sequence call.
fn sa_sequence_call(s:ints,p:ints,n:int,id:int,op:int,head:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=ints_get(s,24,0), integerOnly=ints_get(s,25,0)!=0 in  let arity=op==25 || op==46 ? 1 : op==22 || op==47 || op==48 ? 2 : 3,
      a=sa_sequence_arg(p,n,head,arity-1),
      b=arity>=2 ? sa_sequence_arg(p,n,head,arity-2) : 0,
      c=arity==3 ? sa_sequence_arg(p,n,head,0) : 0,
      x=sa_node_id(s,a),y=sa_node_id(s,b),z=sa_node_id(s,c),
      at=sa_row(s,ints_get(s,2,0)+1) in
    op==20 || op==42 ? (count==0 ? (op==20 ? sa_new(s,id,20,0,0) : arena_set2(s,0,2,7,id)) :
      op==42 && count==1 && sa_node_id(s,head)<0 ? sa_new(s,id,20,0,0) :
      sa_node_id(s,head)>0 ? sa_bind(s,id,sa_node_id(s,head)) : arena_set2(s,0,2,7,id)) :
    count!=arity || a<1 || a>=id || x<1 ||
    arity>=2 && (b<1 || b>=id || y<1) ||
    arity==3 && (c<1 || c>=id || z<1) ? arena_set2(s,0,2,7,id) :
    ints_set(ints_set(sa_new(s,id,op,x,arity>=2 ? y : 0),at+3,arity==3 ? z : 0),at+4,integerOnly ? 1 : 0);

/// Computes source-arithmetic primitive opcode.
fn sa_primitive_op(t:ints,u:ints,token:int) -> int
  ensures result==(let start=pg_fact(t,token,5),len=pg_fact(t,token,6)-start,
    a=ints_get(u,start,-1),b=ints_get(u,start+1,-1),c=ints_get(u,start+2,-1),
    d=ints_get(u,start+3,-1),e=ints_get(u,start+4,-1),f=ints_get(u,start+5,-1) in
    a==115 && b==101 && c==113 ?
      (len==3 ? 42 : d!=95 ? 0 :
        len==7 && e==108 && f==101 && ints_get(u,start+6,-1)==110 ? 25 :
        len==7 && e==103 && f==101 && ints_get(u,start+6,-1)==116 ? 26 :
        len==7 && e==115 && f==101 && ints_get(u,start+6,-1)==116 ? 23 :
        len==10 && e==99 && f==111 && ints_get(u,start+6,-1)==110 &&
          ints_get(u,start+7,-1)==99 && ints_get(u,start+8,-1)==97 &&
          ints_get(u,start+9,-1)==116 ? 22 : 0) :
    a==116 && b==101 && c==120 && d==116 && e==95 ?
      (len==8 && f==108 && ints_get(u,start+6,-1)==101 && ints_get(u,start+7,-1)==110 ? 46 :
       len==7 && f==97 && ints_get(u,start+6,-1)==116 ? 47 :
       len==11 && f==99 && ints_get(u,start+6,-1)==111 && ints_get(u,start+7,-1)==110 &&
         ints_get(u,start+8,-1)==99 && ints_get(u,start+9,-1)==97 && ints_get(u,start+10,-1)==116 ? 48 :
       len==10 && f==115 && ints_get(u,start+6,-1)==108 && ints_get(u,start+7,-1)==105 &&
         ints_get(u,start+8,-1)==99 && ints_get(u,start+9,-1)==101 ? 49 : 0) :
    len==6 && a==114 && b==101 && c==99 && d==111 && e==114 && f==100 ? 27 :
    len==5 && a==102 && b==105 && c==101 && d==108 && e==100 ? 29 :
    len==6 && a==99 && b==104 && c==111 && d==105 && e==99 && f==101 ? 34 :
    len==7 && a==118 && b==97 && c==114 && d==105 && e==97 && f==110 &&
      ints_get(u,start+6,-1)==116 ? 35 :
    len==7 && a==105 && b==115 && c==95 && d==99 && e==97 && f==115 &&
      ints_get(u,start+6,-1)==101 ? 37 :
    len==8 && a==99 && b==97 && c==115 && d==101 && e==95 && f==103 &&
      ints_get(u,start+6,-1)==101 && ints_get(u,start+7,-1)==116 ? 38 :
    sa_sequence_op(t,u,token));

/// Computes updated state for source-arithmetic record link.
fn sa_record_link(s:ints,id:int,p:ints,symbols:ints,at:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let value=ints_get(p,at+2,0),previous=ints_get(p,at+3,-1),
      item=sa_node_id(s,value),prefix=previous==0 ? 0 : sa_node_id(s,previous),
      token=ints_get(p,at+4,0),label=ints_get(symbols,7+start+token,0),
      row=sa_row(s,ints_get(s,2,0)+1) in
    value<1 || value>=id || item<1 || previous<0 || previous>=id ||
    previous>0 && prefix<1 || token<1 || label<=1 ? arena_set2(s,0,2,7,id) :
    ints_set(sa_new(s,id,28,prefix,item),row+3,label);

/// Computes updated state for source-arithmetic record call.
fn sa_record_call(s:ints,p:ints,n:int,id:int,op:int,head:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=ints_get(s,24,0) in  let a=sa_sequence_arg(p,n,head,1),b=sa_sequence_arg(p,n,head,0),
      base=sa_node_id(s,a),label=sa_node_id(s,b),at=sa_row(s,label) in
    op==27 ? (count==0 ? sa_new(s,id,27,0,0) :
      sa_node_id(s,head)>0 ? sa_bind(s,id,sa_node_id(s,head)) : arena_set2(s,0,2,7,id)) :
    count!=2 || a<1 || a>=id || b<1 || b>=id || base<1 || label<1 ||
    ints_get(s,at,0)!=32 || ints_get(s,at+1,0)<=1 ? arena_set2(s,0,2,7,id) :
    sa_new(s,id,29,base,ints_get(s,at+1,0));

// Choice type syntax contributes no runtime coordinate. Its named case
// spine is checked at construction and discarded before specialization.
/// Computes source-arithmetic case search.
fn sa_case_search(row:int,i:int,s:ints,label:int) -> int
  ensures result==(row<=0 || ints_get(s,sa_row(s,row)+3,0)==label ? row :
    ints_get(s,sa_row(s,row)+1,0));

/// Returns whether source-arithmetic variant member.
fn sa_variant_member(s:ints,type:int,label:int) -> bool
  ensures result==(let at=sa_row(s,type),head=ints_get(s,at+1,0) in
    ints_get(s,at,0)==34 && head>0 &&
    iterate(sa_case_search,ints_get(s,2,0),head,s,label)>0);

/// Computes updated state for source-arithmetic choice call.
fn sa_choice_call(s:ints,p:ints,n:int,id:int,op:int,head:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=ints_get(s,24,0) in  let a=sa_sequence_arg(p,n,head,op==37 ? 1 : 2),
      b=sa_sequence_arg(p,n,head,op==37 ? 0 : 1),
      c=op==37 ? 0 : sa_sequence_arg(p,n,head,0),
      x=sa_node_id(s,a),y=sa_node_id(s,b),z=sa_node_id(s,c),
      label=ints_get(s,sa_row(s,y)+1,0),row=sa_row(s,ints_get(s,2,0)+1) in
    op==34 ? (count<1 || sa_node_id(s,head)<1 ? arena_set2(s,0,2,7,id) :
      sa_new(s,id,34,sa_node_id(s,head),0)) :
    count!=(op==37 ? 2 : 3) || x<1 || y<1 ||
    op!=37 && z<1 || ints_get(s,sa_row(s,y),0)!=32 || label<=1 ? arena_set2(s,0,2,7,id) :
    op==35 ? (sa_variant_member(s,x,label) ? sa_new(s,id,35,z,label) : arena_set2(s,0,2,7,id)) :
    ints_set(sa_new(s,id,op,x,op==38 ? z : 0),row+3,label);

// A match arm is an ordinary lexical scope plus a control boundary
// in the specialization template. Its tag test and subject identities
// are shared; the arm end points at the same template row sequence.
/// Computes updated state for source-arithmetic match binder row.
fn sa_match_binder_row(s:ints,id:int,symbol:int,subject:int,label:int,test:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let slot=sa_symbol_base(ints_get(s,10,0))+symbol,row=ints_get(s,2,0)+1,at=sa_row(s,row) in
    ints_set(ints_set(ints_set(sa_new(s,id,39,subject,label),at+4,test),
      sa_scope_base(ints_get(s,10,0))+id,ints_get(s,slot,0)),slot,row);

/// Computes updated state for source-arithmetic match bind.
fn sa_match_bind(s:ints,p:ints,symbols:ints,id:int,at:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let start=ints_get(s,24,0) in  let subject=sa_node_id(s,ints_get(p,at+2,0)),token=ints_get(p,at+1,-1)+start,
      labelToken=ints_get(p,at+3,-1)+start,
      symbol=ints_get(symbols,8+token,0),label=ints_get(symbols,8+labelToken,0),
      row=ints_get(s,2,0)+1 in
    subject<1 || symbol<=1 || label<=1 || token<start || token>=start+n ||
    labelToken<start || labelToken>=start+n || ints_get(p,at+4,0)!=0 ? arena_set2(s,0,2,7,id) :
    sa_match_binder_row(ints_set(sa_new(s,0,37,subject,0),sa_row(s,row)+3,label),
      id,symbol,subject,label,row);

/// Computes source-arithmetic match seen.
fn sa_match_seen(head:int,i:int,p:ints,symbols:ints,s:ints) -> int
  ensures result==(let n=ints_get(s,24,0),start=ints_get(s,25,0),label=ints_get(s,26,0),at=pg_address(n,head),token=ints_get(p,at+1,-1)+start in
    head<=0 ? head : ints_get(symbols,8+token,0)==label ? -1 :
    ints_get(p,at+3,0));

/// Computes updated state for source-arithmetic match arm row.
fn sa_match_arm_row(s:ints,id:int,binder:int,body:int,previous:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let binderNode=ints_get(s,24,0) in  let at=sa_row(s,ints_get(s,2,0)+1),slot=sa_symbol_base(ints_get(s,10,0))+symbol in
    ints_set(ints_set(ints_set(sa_new(s,id,40,binder,body),at+3,previous),
      sa_row(s,binder)+3,ints_get(s,2,0)+1),slot,
      ints_get(s,sa_scope_base(ints_get(s,10,0))+binderNode,0));

/// Computes updated state for source-arithmetic match arm.
fn sa_match_arm(s:ints,p:ints,symbols:ints,id:int,at:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let start=ints_get(s,24,0) in  let binderNode=ints_get(p,at+4,0),binderAt=pg_address(n,binderNode),
      binder=sa_node_id(s,binderNode),body=sa_node_id(s,ints_get(p,at+2,0)),
      previousNode=ints_get(p,at+3,0),previous=previousNode==0 ? 0 : sa_node_id(s,previousNode),
      symbol=ints_get(symbols,8+start+ints_get(p,binderAt+1,-1),0),
      label=ints_get(symbols,8+start+ints_get(p,at+1,-1),0) in
    binderNode<1 || binderNode>=id || ints_get(p,binderAt,0)!=10 ||
    binder<1 || ints_get(s,sa_row(s,binder),0)!=39 || body<1 ||
    previousNode<0 || previousNode>=id || previousNode>0 && previous<1 ||
    symbol<=1 || label<=1 || iterate(sa_match_seen,id,previousNode,p,symbols,ints_set(ints_set(ints_set(s,24,n),25,start),26,label))!=0 ?
      arena_set2(s,0,2,7,id) :
    sa_match_arm_row(ints_set(s, 24, binderNode),id,binder,body,previous,symbol);

/// Computes updated state for source-arithmetic match result.
fn sa_match_result(s:ints,p:ints,id:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let head=sa_node_id(s,ints_get(p,at+3,0)),subject=sa_node_id(s,ints_get(p,at+2,0)) in
    head<1 || subject<1 || ints_get(p,at+4,0)<1 ? arena_set2(s,0,2,7,id) :
    sa_new(s,id,41,head,0);

// The unprojected source inventory keeps named iteration as a semantic
// operation rather than attempting a finite scalar specialization.
/// Returns whether source-arithmetic iteration name.
fn sa_iteration_name(t:ints,u:ints,token:int) -> bool
  ensures result==(let a=pg_fact(t,token,5),b=pg_fact(t,token,6) in
    token>=0 && b==a+7 && ints_get(u,a,-1)==105 && ints_get(u,a+1,-1)==116 &&
    ints_get(u,a+2,-1)==101 && ints_get(u,a+3,-1)==114 && ints_get(u,a+4,-1)==97 &&
    ints_get(u,a+5,-1)==116 && ints_get(u,a+6,-1)==101);

/// Computes updated state for source-arithmetic iteration reference.
fn sa_iteration_reference(s:ints,selection:ints,id:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = symbol<=1 || sa_parameter(selection,symbol)>=0 ||
    ints_get(s,sa_symbol_base(ints_get(s,10,0))+symbol,0)!=0 ?
    arena_set2(s,0,2,7,id) : sa_new(s,id,60,symbol,0);

/// Computes updated state for source-arithmetic iteration finalize.
fn sa_iteration_finish(s:ints,p:ints,n:int,id:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let ref=ints_get(s,9,0),at=pg_address(n,ref),child=ints_get(p,at+2,0),
      value=sa_node_id(s,child),slot=sa_row(s,value),symbol=ints_get(s,slot+1,0) in
    ints_get(s,0,2)!=0 ? s :
    ref<1 || ref>=id || ints_get(p,at,0)!=6 || ints_get(p,at+3,0)!=0 ||
    ints_get(p,at+4,0)!=0 || child<1 || child>=ref || value<1 ||
    ints_get(s,slot,0)!=60 || symbol<=1 ? arena_set2(s,0,2,7,id) :
    ints_set(ints_set(s,row+1,symbol),9,0);

/// Computes updated state for source-arithmetic iteration call.
fn sa_iteration_call(s:ints,p:ints,n:int,id:int,head:int,argc:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1 in
    argc<3 || argc>7 || head<1 || head>=id ? arena_set2(s,0,2,7,id) :
    sa_iteration_finish(iterate(sa_call_argument,argc-1,ints_set(ints_set(ints_set(ints_set(ints_set(sa_new(s,id,61,0,argc-1),9,head), 24, n), 25, id), 26, row), 27, argc-1),p),p,n,id,sa_row(s,row));

// Split syntax-value lowering and call lowering into independent GS roles.
// The shared recurrence invokes them in order on the same owner.
/// Computes updated state for source-arithmetic lower noncall step.
fn sa_lower_noncall_step(s:ints,i:int,ctx:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let np=ints_get(ctx,0,0),nt=ints_get(ctx,1,0),nu=ints_get(ctx,2,0),ns=ints_get(ctx,3,0),
      n=ints_get(ctx,4,0),start=ints_get(ctx,5,0),
      p=sa_ctx_slice(ctx,6,np),t=sa_ctx_slice(ctx,6+np,nt),
      u=sa_ctx_slice(ctx,6+np+nt,nu),symbols=sa_ctx_slice(ctx,6+np+nt+nu,ns),
      id=i+1,at=pg_address(n,id),kind=ints_get(p,at,0),
      token=ints_get(p,at+1,-1)+start in
    ints_get(s,0,2)!=0 ? s :
    token<start || token>=start+n ? arena_set2(s,0,2,7,id) :
    kind==5 || kind==6 ? s :
    kind==1 && ints_get(selection,7,0)==1 && token>=start+2 && token+1<start+n &&
      pg_fact(t,token-1,0)==2 && pg_fact(t,token+1,0)==4 && sa_iteration_name(t,u,token-2) ?
      sa_iteration_reference(s,selection,id,ints_get(symbols,8+token,0)) :
    kind==1 ? sa_atom(ints_set(ints_set(s, 24, token), 25, n),t,u,symbols,selection,id) :
    kind==2 || kind==3 || kind==7 ? sa_operation(s,id,sa_operator(t,u,token,kind),
      ints_get(p,at+2,0),ints_get(p,at+3,0)) :
    kind==4 ? sa_conditional(s,id,ints_get(p,at+2,0),ints_get(p,at+3,0),ints_get(p,at+4,0)) :
    kind==8 ? sa_scope_bind(s,symbols,id,token,ints_get(p,at+2,0),n) :
    kind==9 ? sa_scope(ints_set(ints_set(ints_set(s, 24, ints_get(p,at+4,0)), 25, n), 26, start),p,symbols,id,ints_get(p,at+2,0),ints_get(p,at+3,0)) :
    ints_get(s,8,0)==1 && kind==10 ? sa_match_bind(ints_set(s, 24, start),p,symbols,id,at,n) :
    ints_get(s,8,0)==1 && kind==11 ? sa_match_arm(ints_set(s, 24, start),p,symbols,id,at,n) :
    ints_get(s,8,0)==1 && kind==12 ? sa_match_result(s,p,id,at) : arena_set2(s,0,2,7,id);

/// Computes updated state for source-arithmetic lower call step.
fn sa_lower_call_step(s:ints,i:int,ctx:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let np=ints_get(ctx,0,0),nt=ints_get(ctx,1,0),nu=ints_get(ctx,2,0),ns=ints_get(ctx,3,0),
      n=ints_get(ctx,4,0),start=ints_get(ctx,5,0),
      p=sa_ctx_slice(ctx,6,np),t=sa_ctx_slice(ctx,6+np,nt),
      u=sa_ctx_slice(ctx,6+np+nt,nu),symbols=sa_ctx_slice(ctx,6+np+nt+nu,ns),
      id=i+1,at=pg_address(n,id),kind=ints_get(p,at,0),
      token=ints_get(p,at+1,-1)+start in
    ints_get(s,0,2)!=0 ? s :
    token<start || token>=start+n ? arena_set2(s,0,2,7,id) :
    kind!=5 && kind!=6 ? s :
    ints_get(s,8,0)!=1 ? arena_set2(s,0,2,7,id) :
    let primitive=sa_primitive_op(t,u,token) in
    kind==6 ? (primitive==42 ? sa_generic_sequence_link(s,id,p,at) :
      primitive==20 ? sa_sequence_link(s,id,p,at,true) :
      (primitive==27 || primitive==34) ? sa_record_link(s,id,p,symbols,at,start) :
      primitive!=0 && ints_get(p,at+4,0)!=0 ? arena_set2(s,0,2,7,id) : s) :
    ints_get(selection,7,0)==1 && sa_iteration_name(t,u,token) ?
      sa_iteration_call(s,p,n,id,ints_get(p,at+2,0),ints_get(p,at+3,0)) :
    primitive==34 || primitive==35 || primitive==37 || primitive==38 ?
      sa_choice_call(ints_set(s, 24, ints_get(p,at+3,0)),p,n,id,primitive,ints_get(p,at+2,0)) :
    primitive==27 || primitive==29 ?
      sa_record_call(ints_set(s, 24, ints_get(p,at+3,0)),p,n,id,primitive,ints_get(p,at+2,0)) :
    primitive!=0 ? sa_sequence_call(ints_set(ints_set(s, 24, ints_get(p,at+3,0)), 25, ((sa_sequence_op(t,u,token)!=0)?1:0)),p,n,id,primitive,ints_get(p,at+2,0)) :
      sa_call(ints_set(ints_set(ints_set(s, 24, ints_get(p,at+2,0)), 25, ints_get(p,at+3,0)), 26, n),p,symbols,selection,id,token);

/// Computes updated state for source-arithmetic lower step.
fn sa_lower_step(s:ints,i:int,ctx:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_lower_call_step(sa_lower_noncall_step(s,i,ctx,selection),
      i,ctx,selection);

/// Computes updated state for source-arithmetic lower done.
fn sa_lower_done(s:ints,root:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    root<1 || sa_node_id(s,root)<1 ||
    ints_get(s,8,0)==0 && sa_node_type(s,root)!=1 ? arena_set2(s,0,2,7,root) :
    ints_set(ints_set(s,0,1),4,sa_node_id(s,root));

// Root signatures are parsed directly into one canonical type tree. The
// tree lives in the temporary source workspace, never in the emitted
// program. Fields and cases are ordered by source code units, just as
// the typed record coordinate ABI orders them. The tree then generates
// ordinary specialization rows; no additional runtime representation
// is introduced for structured register inputs.
/// Computes source-arithmetic shape base offset.
fn sa_shape_base(s:ints) -> int ensures result==ints_get(s,30,0);
/// Computes source-arithmetic shape node.
fn sa_shape_node(s:ints,id:int) -> int ensures result==sa_shape_base(s)+24+9*(id-1);
/// Computes source-arithmetic shape fact.
fn sa_shape_fact(s:ints,id:int,slot:int) -> int
  ensures result==ints_get(s,sa_shape_node(s,id)+slot,0);
/// Updates state for source-arithmetic shape set.
fn sa_shape_set(s:ints,id:int,slot:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,sa_shape_node(s,id)+slot,value);
/// Computes source-arithmetic shape state.
fn sa_shape_state(s:ints,slot:int) -> int
  ensures result==ints_get(s,sa_shape_base(s)+slot,0);
/// Updates state for source-arithmetic shape save.
fn sa_shape_save(s:ints,slot:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,sa_shape_base(s)+slot,value);

/// Computes source-arithmetic type head.
fn sa_type_head(t:ints,u:ints,i:int) -> int
  ensures result==(let scalar=sa_scalar_type(t,u,i,i+1),op=sa_primitive_op(t,u,i) in
    scalar!=0 ? scalar : op==27 ? 5 : op==34 ? 6 : 0);

/// Computes source-arithmetic name order step.
fn sa_name_order_step(order:int,i:int,u:ints,a:int,b:int) -> int
  ensures result==(order!=0 ? order :
    ints_get(u,a+i,-1)<ints_get(u,b+i,-1) ? -1 :
    ints_get(u,a+i,-1)>ints_get(u,b+i,-1) ? 1 : 0);

/// Computes source-arithmetic name order.
fn sa_name_order(t:ints,u:ints,a:int,b:int) -> int
  ensures result==(let x=pg_fact(t,a,5),y=pg_fact(t,b,5),
    m=pg_fact(t,a,6)-x,n=pg_fact(t,b,6)-y,
    order=iterate(sa_name_order_step,m<n ? m : n,0,u,x,y) in
    order!=0 ? order : m<n ? -1 : m>n ? 1 : 0);

/// Computes updated state for source-arithmetic shape seek.
fn sa_shape_seek(s:ints,i:int,t:ints,u:ints,labelToken:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let current=sa_shape_state(s,9) in
    current==0 || sa_name_order(t,u,sa_shape_fact(s,current,2),labelToken)>=0 ? s :
    sa_shape_save(sa_shape_save(s,8,current),9,sa_shape_fact(s,current,5));

/// Computes updated state for source-arithmetic shape link.
fn sa_shape_link(s:ints,t:ints,u:ints,parent:int,id:int,labelToken:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let prior=sa_shape_state(s,8),current=sa_shape_state(s,9) in
    current>0 && sa_name_order(t,u,sa_shape_fact(s,current,2),labelToken)==0 ? arena_set2(s,0,2,7,labelToken) :
    sa_shape_set(prior==0 ? sa_shape_set(s,parent,4,id) : sa_shape_set(s,prior,5,id),id,5,current);

/// Computes updated state for source-arithmetic shape insert.
fn sa_shape_insert(s:ints,t:ints,u:ints,parent:int,id:int,labelToken:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = parent==0 ? sa_shape_save(s,4,id) :
    sa_shape_link(iterate(sa_shape_seek,sa_shape_state(s,0),
      sa_shape_save(sa_shape_save(s,8,0),9,sa_shape_fact(s,parent,4)),t,u,labelToken),
      t,u,parent,id,labelToken);

/// Computes updated state for source-arithmetic shape allocate.
fn sa_shape_alloc(s:ints,t:ints,u:ints,symbols:ints,type:int,parent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let labelToken=ints_get(s,24,0) in  let id=sa_shape_state(s,0)+1,at=sa_shape_node(s,id),
      label=parent==0 ? 0 : ints_get(symbols,8+labelToken,0) in
    at<0 || at+9>ints_len(s) || parent>0 && label<=1 ? arena_set2(s,0,2,7,labelToken) :
    sa_shape_insert(sa_shape_save(ints_set(ints_set(ints_set(ints_set(
      iterate(sa_clear,9,s,at),at,type),at+1,label),at+2,labelToken),at+3,parent),0,id),
      t,u,parent,id,labelToken);

/// Computes updated state for source-arithmetic shape after type.
fn sa_shape_after_type(s:ints,t:ints,cursor:int,type:int,parent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    type==1 || type==2 || type==3 || type==4 ?
      sa_shape_save(sa_shape_save(s,1,cursor+1),6,parent==0 ? 3 : 2) :
    pg_fact(t,cursor+1,0)!=2 ? arena_set2(s,0,2,7,cursor) :
    sa_shape_save(sa_shape_save(sa_shape_save(s,1,cursor+2),3,sa_shape_state(s,0)),6,1);

/// Computes updated state for source-arithmetic shape type step.
fn sa_shape_type_step(s:ints,t:ints,u:ints,symbols:ints,cursor:int,parent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_type_head(t,u,cursor),label=sa_shape_state(s,5) in
    type!=1 && type!=2 && type!=5 && type!=6 &&
      !(ints_get(s,31,0)==1 && parent==0 && (type==3 || type==4)) ? arena_set2(s,0,2,7,cursor) :
    sa_shape_after_type(sa_shape_alloc(ints_set(s, 24, label),t,u,symbols,type,parent),t,cursor,type,parent);

/// Computes updated state for source-arithmetic shape close.
fn sa_shape_close(s:ints,cursor:int,parent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let up=sa_shape_fact(s,parent,3) in
    parent<1 ? arena_set2(s,0,2,7,cursor) :
    sa_shape_save(sa_shape_save(sa_shape_save(s,1,cursor+1),3,up),6,up==0 ? 3 : 2);

/// Computes updated state for source-arithmetic shape parse step.
fn sa_shape_parse_step(s:ints,i:int,t:ints,u:ints,symbols:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let cursor=sa_shape_state(s,1),end=sa_shape_state(s,2),parent=sa_shape_state(s,3),
      mode=sa_shape_state(s,6),kind=pg_fact(t,cursor,0) in
    ints_get(s,0,2)!=0 || mode==3 ? s :
    cursor>=end ? arena_set2(s,0,2,7,cursor) :
    mode==0 ? sa_shape_type_step(s,t,u,symbols,cursor,parent) :
    mode==1 ? (kind==3 && sa_shape_fact(s,parent,0)==5 && sa_shape_fact(s,parent,4)==0 ?
      sa_shape_close(s,cursor,parent) :
      kind==9 && pg_fact(t,cursor+1,0)==5 ?
        sa_shape_save(sa_shape_save(sa_shape_save(s,5,cursor),1,cursor+2),6,0) : arena_set2(s,0,2,7,cursor)) :
    mode==2 ? (kind==4 ? sa_shape_save(sa_shape_save(s,1,cursor+1),6,1) :
      kind==3 ? sa_shape_close(s,cursor,parent) : arena_set2(s,0,2,7,cursor)) : arena_set2(s,0,2,7,cursor);

/// Computes updated state for source-arithmetic shape parse.
fn sa_shape_parse(s:ints,t:ints,u:ints,symbols:ints,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = start<0 || end<=start || end>ints_get(t,1,0) ? arena_set2(s,0,2,7,start) :
    iterate(sa_shape_parse_step,2*(end-start+1),
      sa_shape_save(sa_shape_save(iterate(sa_clear,24,s,sa_shape_base(s)),1,start),2,end),
      t,u,symbols);

// Physical scalar lanes are word integers. Boolean lanes are converted
// to their typed predicate with the same comparison operator used by
// the source; the checked ABI admits only zero and one.
/// Computes updated state for source-arithmetic shape lane.
fn sa_shape_lane(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let index=ints_get(s,23,0),at=sa_row(s,ints_get(s,2,0)+1) in
    index>=6 ? arena_set2(s,0,2,7,index) :
    ints_set(ints_set(sa_new(s,0,1,index,0),at+4,1),23,index+1);

/// Computes updated state for source-arithmetic shape boolean value.
fn sa_shape_bool_value(s:ints,lane:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_new(s,0,12,lane,ints_get(s,2,0));

/// Computes updated state for source-arithmetic shape boolean.
fn sa_shape_bool(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_shape_bool_value(sa_new(s,0,2,0,0),ints_get(s,2,0));

/// Computes updated state for source-arithmetic shape recipe.
fn sa_shape_recipe(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_shape_set(s,id,6,ints_get(s,2,0));

/// Computes updated state for source-arithmetic shape enter child.
fn sa_shape_enter_child(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let child=sa_shape_fact(s,id,4) in
    child>0 ? sa_shape_save(s,10,child) : sa_shape_save(sa_shape_recipe(sa_new(s,0,27,0,0),id),11,1);

/// Computes updated state for source-arithmetic shape enter choice.
fn sa_shape_enter_choice(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_shape_enter_child(sa_shape_set(s,id,7,ints_get(s,2,0)),id);

/// Computes updated state for source-arithmetic shape region done.
fn sa_shape_region_done(s:ints,id:int,type:int,pointer:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_shape_save(sa_shape_recipe(sa_new(s,0,type==4 ? 44 : 45,pointer,ints_get(s,2,0)),id),11,1);

/// Computes updated state for source-arithmetic shape region.
fn sa_shape_region(s:ints,id:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_shape_region_done(sa_shape_lane(sa_shape_lane(s)),id,type,ints_get(s,2,0)+1);

/// Computes updated state for source-arithmetic shape enter.
fn sa_shape_enter(s:ints,id:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = type==1 ? sa_shape_save(sa_shape_recipe(sa_shape_state(s,12)==1 ?
      sa_new(s,0,2,0,0) : sa_shape_lane(s),id),11,1) :
    type==2 ? sa_shape_save(sa_shape_recipe(sa_shape_state(s,12)==1 ?
      sa_new(s,0,17,0,0) : sa_shape_bool(sa_shape_lane(s)),id),11,1) :
    type==3 || type==4 ? sa_shape_region(s,id,type) :
    type==5 ? sa_shape_enter_child(s,id) :
    type==6 ? (sa_shape_state(s,12)==1 ? sa_shape_enter_child(s,id) :
      sa_shape_enter_choice(sa_shape_lane(s),id)) : arena_set2(s,0,2,7,id);

/// Computes updated state for source-arithmetic shape record member.
fn sa_shape_record_member(s:ints,parent:int,label:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sa_row(s,ints_get(s,2,0)+1) in
    sa_shape_recipe(ints_set(sa_new(s,0,28,sa_shape_fact(s,parent,6),item),at+3,label),parent);

/// Computes updated state for source-arithmetic shape small integer bytes.
fn sa_shape_small_int_bytes(s:ints,at:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d=xc_digit(value,16777216),r=value-d*16777216,
      c=xc_digit(r,65536),q=r-c*65536,b=xc_digit(q,256),a=q-b*256 in
    ints_set(ints_set(ints_set(ints_set(s,at,a),at+1,b),at+2,c),at+3,d);

/// Computes updated state for source-arithmetic shape small integer.
fn sa_shape_small_int(s:ints,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_shape_small_int_bytes(sa_new(s,0,2,0,0),sa_row(s,ints_get(s,2,0)+1)+3,value);

/// Computes updated state for source-arithmetic shape variant pick.
fn sa_shape_variant_pick(s:ints,parent:int,item:int,condition:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sa_row(s,ints_get(s,2,0)+1),previous=sa_shape_fact(s,parent,6) in
    sa_shape_recipe(ints_set(sa_new(s,0,16,condition,item),at+3,previous),parent);

/// Computes updated state for source-arithmetic shape variant condition.
fn sa_shape_variant_condition(s:ints,parent:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_shape_variant_pick(sa_new(s,0,11,sa_shape_fact(s,parent,7),ints_get(s,2,0)),
      parent,item,ints_get(s,2,0)+1);

/// Computes updated state for source-arithmetic shape variant member.
fn sa_shape_variant_member(s:ints,parent:int,ordinal:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let item=ints_get(s,2,0) in
    sa_shape_set(ordinal==0 ? sa_shape_recipe(s,parent) :
      sa_shape_state(s,12)==1 ? s :
      sa_shape_variant_condition(sa_shape_small_int(s,ordinal),parent,item),parent,8,ordinal+1);

/// Computes updated state for source-arithmetic shape member.
fn sa_shape_member(s:ints,id:int,parent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let label=sa_shape_fact(s,id,1),item=sa_shape_fact(s,id,6) in
    sa_shape_fact(s,parent,0)==5 ? sa_shape_record_member(s,parent,label,item) :
    sa_shape_variant_member(sa_new(s,0,35,item,label),parent,sa_shape_fact(s,parent,8));

/// Computes updated state for source-arithmetic shape leave next.
fn sa_shape_leave_next(s:ints,id:int,parent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let next=sa_shape_fact(s,id,5) in
    sa_shape_save(sa_shape_save(s,10,next>0 ? next : parent),11,next>0 ? 0 : 1);

/// Computes updated state for source-arithmetic shape leave.
fn sa_shape_leave(s:ints,id:int,parent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = parent==0 ? sa_shape_save(s,10,0) :
    sa_shape_leave_next(sa_shape_member(s,id,parent),id,parent);

/// Computes updated state for source-arithmetic shape build step.
fn sa_shape_build_step(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=sa_shape_state(s,10) in
    ints_get(s,0,2)!=0 || id==0 ? s :
    sa_shape_state(s,11)==0 ? sa_shape_enter(s,id,sa_shape_fact(s,id,0)) :
    sa_shape_leave(s,id,sa_shape_fact(s,id,3));

/// Computes updated state for source-arithmetic shape build.
fn sa_shape_build(s:ints,param:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let root=sa_shape_state(s,4) in
    ints_get(s,0,2)!=0 ? s :
    sa_shape_state(s,6)!=3 || sa_shape_state(s,1)!=sa_shape_state(s,2) || root<1 ? arena_set2(s,0,2,7,param) :
    sa_shape_bind_param(iterate(sa_shape_build_step,2*(sa_shape_state(s,0)+1),
      sa_shape_save(sa_shape_save(s,10,root),11,0)),param,root);

/// Computes updated state for source-arithmetic shape bind param.
fn sa_shape_bind_param(s:ints,param:int,root:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sa_shape_state(s,10)!=0 || sa_shape_fact(s,root,6)<1 ? arena_set2(s,0,2,7,param) :
    ints_set(s,16+param,sa_shape_fact(s,root,6));

/// Computes updated state for source-arithmetic shape param.
fn sa_shape_param(s:ints,i:int,ctx:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let nt=ints_get(ctx,0,0),nu=ints_get(ctx,1,0),ns=ints_get(ctx,2,0),
      t=sa_ctx_slice(ctx,6,nt),u=sa_ctx_slice(ctx,6+nt,nu),
      symbols=sa_ctx_slice(ctx,6+nt+nu,ns) in
    ints_get(s,0,2)!=0 ? s :
    sa_shape_build(sa_shape_parse(s,t,u,symbols,ints_get(selection,24+2*i,0),
      ints_get(selection,25+2*i,0)),i);

/// Computes updated state for source-arithmetic root prepare.
fn sa_root_prepare(s:ints,t:ints,u:ints,symbols:ints,selection:ints,symbolCount:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(selection,36,0)!=1 ? s :
    iterate(sa_shape_param,ints_get(selection,3,0),
      ints_set(ints_set(s,30,sa_symbol_base(ints_get(s,10,0))+symbolCount+1),31,ints_get(selection,39,-1)== -2 ? 1 : 0),
      sa_ctx_pack(t,u,symbols,ints(),0,0),selection);

/// Computes updated state for source-arithmetic lower core.
fn sa_lower_core(work:ints,parsed:ints,tokens:ints,units:ints,symbols:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = let template=ints_get(work,24,0) in  let start=ints_get(selection,4,0),n=ints_get(selection,5,0)-start,
      count=ints_get(parsed,3,0),root=ints_get(parsed,4,0),symbolCount=ints_get(symbols,2,0),
      span=pg_fact(tokens,start+n-1,6)-pg_fact(tokens,start,5),
      q=ints_get(selection,36,0)==1 ? ints_len(units) : span>n ? span : n in
    ints_get(selection,0,0)!=1 || ints_get(parsed,0,0)!=1 ||
    n<1 || count<1 || count>2*n || root<1 || root>count ||
    symbolCount<1 || symbolCount>ints_len(units)+1 ||
    q<1 || q>ints_len(units) || ints_len(work)<sa_symbol_base(q)+symbolCount+1 ? arena_set2(work,0,2,7,0) :
    sa_lower_done(iterate(sa_lower_step,count,
      sa_root_prepare(ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,symbolCount+1,iterate(arena_zero,sa_row_base(q),work),
        sa_symbol_base(q)),1,count),3,sa_row_base(q)),8,template),10,q),
        tokens,units,symbols,selection,symbolCount),
      sa_ctx_pack(parsed,tokens,units,symbols,n,start),selection),root);

/// Computes updated state for source-arithmetic lower.
fn sa_lower(work:ints,parsed:ints,tokens:ints,units:ints,symbols:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = sa_lower_core(ints_set(work, 24, 0),parsed,tokens,units,symbols,selection);

// After lexical resolution the syntax map is no longer needed. Reuse
// it as a reachability bitset, so dead calls never enter the inventory.
/// Updates state for source-arithmetic live operand.
fn sa_live_operand(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,at+i,0)>0 ? ints_set(s,32+ints_get(s,at+i,0),1) : s;

// A guard must stay live even when its arm ignores the bound
// payload. Bit 2 is control-only demand; normal value edges promote
// it to bit 1. Literal tags also remove statically absent body edges
// before the linker collects any named calls.
/// Updates state for source-arithmetic live guard.
fn sa_live_guard(s:ints,binder:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = binder<1 || ints_get(s,32+binder,0)!=0 ? s : ints_set(s,32+binder,2);

/// Computes updated state for source-arithmetic live match arm.
fn sa_live_match_arm(s:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let binder=ints_get(s,at+1,0),bound=sa_row(s,binder),
      subject=sa_row(s,ints_get(s,bound+1,0)),
      absent=ints_get(s,subject,0)==35 && ints_get(s,subject+2,0)!=ints_get(s,bound+2,0) in
    sa_live_guard(sa_live_operand(absent ? s : sa_live_operand(s,0,at+2),0,at+3),binder);

/// Computes updated state for source-arithmetic live step.
fn sa_live_step(s:ints,i:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=count-i,at=sa_row(s,id),op=ints_get(s,at,0),
      arity=op==19 || op==61 ? ints_get(s,at+2,0) : op==60 || op==20 || op==27 || op==32 || op==33 ? 0 :
        op==21 || op==22 || op==28 || op==38 || op==44 || op==45 || op==47 || op==48 ? 2 :
        op==25 || op==29 || op==34 || op==35 || op==37 || op==46 || op==50 ? 1 :
        op==23 || op==24 || op==26 || op==49 ? 3 : xc_arity(op) in
    ints_get(s,32+id,0)==0 ? ints_set(s,at,0) :
    op==39 ? sa_live_operand(sa_live_operand(
      ints_set(s,at+5,ints_get(s,32+id,0)==1 ? 1 : 0),0,at+1),0,at+4) :
    op==40 ? sa_live_match_arm(s,at) :
    op==32 ? sa_live_operand(s,0,at+2) :
    op==41 ? sa_live_operand(s,0,at+1) :
    iterate(sa_live_operand,arity,s,at+(op==19 || op==61 ? 3 : 1));

/// Computes updated state for source-arithmetic template live.
fn sa_template_live(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=ints_get(s,2,0),root=ints_get(s,4,0) in
    ints_get(s,0,0)!=1 ? s :
    iterate(sa_live_step,count,ints_set(iterate(sa_clear,count+1,s,32),32+root,1),count);

// A result observation is selected in canonical type order. Only
// the chosen coordinate is lowered to a scalar root; the subsequent
// native reachability pass removes every other result computation.
/// Computes updated state for source-arithmetic observe next.
fn sa_observe_next(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let next=sa_shape_fact(s,id,5),parent=sa_shape_fact(s,id,3) in
    sa_shape_save(sa_shape_save(s,10,next>0 ? next : parent),11,next>0 ? 0 : 1);

/// Computes updated state for source-arithmetic observe enter.
fn sa_observe_enter(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let child=sa_shape_fact(s,id,4) in
    child>0 ? sa_shape_save(s,10,child) : sa_observe_next(s,id);

/// Computes updated state for source-arithmetic observe find step.
fn sa_observe_find_step(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=sa_shape_state(s,10),type=sa_shape_fact(s,id,0),remaining=sa_shape_state(s,13),
      coordinate=type==1 || type==2 || type==6 in
    ints_get(s,0,2)!=0 || id==0 || sa_shape_state(s,14)>0 ? s :
    sa_shape_state(s,11)==1 ? sa_observe_next(s,id) :
    coordinate && remaining==0 ? sa_shape_save(s,14,id) :
    sa_observe_enter(sa_shape_save(s,13,coordinate ? remaining-1 : remaining),id);

/// Computes updated state for source-arithmetic observe mark step.
fn sa_observe_mark_step(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=sa_shape_state(s,10),parent=sa_shape_fact(s,id,3) in
    id==0 || parent==0 ? s :
    sa_shape_save(sa_shape_set(s,parent,7,id),10,parent);

/// Computes updated state for source-arithmetic observe member.
fn sa_observe_member(s:ints,id:int,child:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let label=sa_shape_fact(s,child,1),root=ints_get(s,4,0),
      at=sa_row(s,ints_get(s,2,0)+1) in
    child<1 ? arena_set2(s,0,2,7,id) :
    ints_set(sa_shape_save(sa_shape_fact(s,id,0)==5 ? sa_new(s,0,29,root,label) :
      ints_set(sa_new(s,0,38,root,sa_shape_fact(s,child,6)),at+3,label),10,child),
      4,ints_get(s,2,0)+1);

/// Computes updated state for source-arithmetic observe walk step.
fn sa_observe_walk_step(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=sa_shape_state(s,10) in
    ints_get(s,0,2)!=0 || id==sa_shape_state(s,14) ? s :
    sa_observe_member(s,id,sa_shape_fact(s,id,7));

/// Updates state for source-arithmetic observe select word.
fn sa_observe_select_word(s:ints,condition:int,yes:int,no:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(sa_new(s,0,16,condition,yes),sa_row(s,ints_get(s,2,0)+1)+3,no);

/// Computes updated state for source-arithmetic observe boolean.
fn sa_observe_boolean(s:ints,condition:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_observe_select_word(sa_shape_small_int(s,1),condition,ints_get(s,2,0)+1,ints_get(s,2,0));

/// Computes updated state for source-arithmetic observe tag value.
fn sa_observe_tag_value(s:ints,child:int,ordinal:int,condition:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_shape_save(sa_shape_save(sa_shape_save(
    sa_observe_select_word(sa_shape_small_int(s,ordinal),condition,
      ints_get(s,2,0)+1,sa_shape_state(s,17)),15,sa_shape_fact(s,child,5)),
      16,ordinal+1),17,ints_get(s,2,0)+2);

/// Computes updated state for source-arithmetic observe tag step.
fn sa_observe_tag_step(s:ints,i:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let child=sa_shape_state(s,15),ordinal=sa_shape_state(s,16),
      at=sa_row(s,ints_get(s,2,0)+1) in
    ints_get(s,0,2)!=0 || child==0 ? s :
    ordinal==0 ? sa_shape_save(sa_shape_save(s,15,sa_shape_fact(s,child,5)),16,1) :
    sa_observe_tag_value(ints_set(sa_new(s,0,37,value,0),at+3,sa_shape_fact(s,child,1)),
      child,ordinal,ints_get(s,2,0)+1);

/// Computes updated state for source-arithmetic observe tag.
fn sa_observe_tag(s:ints,id:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = iterate(sa_observe_tag_step,sa_shape_state(s,0),
    sa_shape_save(sa_shape_save(sa_shape_save(sa_shape_small_int(s,0),
      15,sa_shape_fact(s,id,4)),16,0),17,ints_get(s,2,0)+1),value);

/// Computes updated state for source-arithmetic observe finalize.
fn sa_observe_finish(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=sa_shape_state(s,14),type=sa_shape_fact(s,id,0),value=ints_get(s,4,0) in
    ints_get(s,0,2)!=0 ? s :
    id<1 || sa_shape_state(s,10)!=id ? arena_set2(s,0,2,7,id) :
    type==1 ? s :
    type==2 ? ints_set(sa_observe_boolean(sa_shape_small_int(s,0),value),4,ints_get(s,2,0)+3) :
    type==6 ? sa_observe_tag_done(sa_observe_tag(s,id,value)) : arena_set2(s,0,2,7,id);

/// Updates state for source-arithmetic observe tag done.
fn sa_observe_tag_done(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,4,sa_shape_state(s,17));

/// Computes updated state for source-arithmetic observe path.
fn sa_observe_path(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=sa_shape_state(s,14),count=sa_shape_state(s,0) in
    id<1 ? arena_set2(s,0,2,7,id) :
    sa_observe_finish(iterate(sa_observe_walk_step,count,
      iterate(sa_observe_mark_step,count,sa_shape_save(s,10,id))));

/// Computes updated state for source-arithmetic observe choose.
fn sa_observe_choose(s:ints,ordinal:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_observe_path(iterate(sa_observe_find_step,2*(sa_shape_state(s,0)+1),
      sa_shape_save(sa_shape_save(sa_shape_save(sa_shape_save(s,10,sa_shape_state(s,4)),
        11,0),13,ordinal),14,0)));

/// Computes updated state for source-arithmetic observe defaults.
fn sa_observe_defaults(s:ints,ordinal:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let root=sa_shape_state(s,4) in
    ints_get(s,0,2)!=0 ? s :
    sa_shape_state(s,6)!=3 || sa_shape_state(s,1)!=sa_shape_state(s,2) || root<1 ? arena_set2(s,0,2,7,root) :
    sa_observe_choose(iterate(sa_shape_build_step,2*(sa_shape_state(s,0)+1),
      sa_shape_save(sa_shape_save(sa_shape_save(s,10,root),11,0),12,1)),ordinal);

/// Updates state for source-arithmetic observe complete.
fn sa_observe_complete(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s : ints_set(s,0,1);

/// Computes updated state for source-arithmetic observe result.
fn sa_observe_result(s:ints,t:ints,u:ints,symbols:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=1 || ints_get(selection,36,0)!=1 || ints_get(selection,39,-1)<0 ? s :
    sa_observe_complete(sa_observe_defaults(sa_shape_parse(ints_set(s,0,0),t,u,symbols,
      ints_get(selection,37,0),ints_get(selection,38,0)),ints_get(selection,39,0)));

/// Computes updated state for source-arithmetic lower template.
fn sa_lower_template(work:ints,parsed:ints,tokens:ints,units:ints,symbols:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = sa_template_live(sa_observe_result(sa_lower_core(ints_set(work, 24, 1),parsed,tokens,units,symbols,selection),
      tokens,units,symbols,selection));

// Versioned division/remainder semantic-to-graph operation identity crosswalk (v1).
// Preserves legacy collisions 11/12 (EQ/NE vs module field kinds) and 19/20
// (call/unit nodes vs target scalar DAG quotient/remainder lanes) and legacy row
// geometry; rejects unknown or wrong-domain IDs before emission.

/// Returns the version tag for the div/rem semantic-to-graph ID contract.
fn sa_divrem_contract_version() -> int ensures result==1 = 1;

/// Returns the reserved non-conflicting source graph ID for signed integer division (/).
fn sa_op_div_id() -> int ensures result==62 = 62;

/// Returns the reserved non-conflicting source graph ID for signed integer remainder (%).
fn sa_op_rem_id() -> int ensures result==63 = 63;

/// Returns the target scalar DAG lane ID for signed integer division quotient (19).
fn sa_target_div_lane() -> int ensures result==19 = 19;

/// Returns the target scalar DAG lane ID for signed integer remainder (20).
fn sa_target_rem_lane() -> int ensures result==20 = 20;

/// Returns whether a source graph op ID is a reserved div/rem operation (62 or 63).
fn sa_is_divrem_graph_id(op:int) -> bool ensures result==(op==62 || op==63) = op==62 || op==63;

/// Returns whether an op ID belongs to the preserved legacy collision set (11/12/19/20).
fn sa_is_legacy_collision_id(op:int) -> bool
  ensures result==(op==11 || op==12 || op==19 || op==20)
  = op==11 || op==12 || op==19 || op==20;

/// Maps a reserved div/rem source graph ID (62->19, 63->20) to its target scalar DAG lane; 0 otherwise.
fn sa_divrem_target_lane(op:int) -> int
  ensures result==(op==62 ? 19 : op==63 ? 20 : 0)
  = op==62 ? 19 : op==63 ? 20 : 0;

/// Returns whether operand scalar types (a,b) match the exact div/rem domain (int,int -> int).
fn sa_divrem_domain_ok(op:int,a:int,b:int) -> bool
  ensures result==((op==62 || op==63) && a==1 && b==1)
  = (op==62 || op==63) && a==1 && b==1;

/// Validates a div/rem crosswalk candidate before emission: reserved ID, exact int/int domain, non-zero lane.
fn sa_divrem_emit_allowed(op:int,a:int,b:int) -> bool
  ensures result==(sa_divrem_domain_ok(op,a,b) && sa_divrem_target_lane(op)!=0)
  = sa_divrem_domain_ok(op,a,b) && sa_divrem_target_lane(op)!=0;

/// Computes frontend layout selection base offset.
fn frontend_selection_base(n:int) -> int ensures result==33*n+3260 = frontend_module_total(n);
/// Computes frontend layout selection word count.
fn frontend_selection_words(n:int) -> int ensures result==40;
/// Computes frontend layout arithmetic base offset.
fn frontend_arithmetic_base(n:int) -> int ensures result==33*n+3300 = frontend_selection_base(n)+frontend_selection_words(n);
/// Computes frontend layout code base offset.
fn frontend_code_base(n:int) -> int ensures result==69*n+3380 = frontend_arithmetic_base(n)+sa_graph_words(n);
/// Computes frontend layout compiler total size.
fn frontend_compiler_total(n:int) -> int ensures result==235*n+3444 = frontend_code_base(n)+xc_scalar_capacity(2*n);

/// Returns true iff code point c is an ASCII decimal digit ('0'..'9').
fn sa_dec_is_digit(c:int) -> bool
  = c >= 48 && c <= 57;

/// Returns maximum final digit for 64-bit signed decimal literal magnitude:
/// 8 inside signed_min_unary_context (allowing INT64_MIN), else 7 (INT64_MAX).
fn sa_dec_max_last_digit(neg_unary:bool) -> int
  = neg_unary ? 8 : 7;

/// Overflow-free admission check before accumulating acc*10 + (d-48) for signed 64-bit words.
fn sa_dec_can_append(acc:int,d:int,neg_unary:bool) -> bool
  = acc >= 0 && sa_dec_is_digit(d) &&
    (acc < 922337203685477580 ||
      (acc == 922337203685477580 && (d-48) <= sa_dec_max_last_digit(neg_unary)));

/// Scalar decimal literal admission decision (no_outside_program_execution=1):
/// 1=ADMIT_EXACT_I64, 2=REJECT_MALFORMED, 3=REJECT_OUTSIDE_STRICT, 4=HOLD_LEGACY_OUTSIDE_PROFILE.
fn sa_dec_admit_kind(valid_digits:bool,in_range:bool,legacy_outside:bool) -> int
  = !valid_digits ? 2 :
    in_range ? 1 :
    legacy_outside ? 4 : 3;

/// Confirms exact 64-bit word preservation across source->graph->target literal roles.
fn sa_dec_word_preserve_ok(word:int,neg_unary:bool) -> bool
  = neg_unary ? (word <= 0) : (word >= 0);

/// Self-check for scalar graph decimal literal admission profile and 64-bit boundary preservation.
fn sa_dec_profile_selftest_ok() -> bool
  = sa_dec_can_append(922337203685477580,55,false) &&
    !sa_dec_can_append(922337203685477580,56,false) &&
    sa_dec_can_append(922337203685477580,56,true) &&
    !sa_dec_can_append(922337203685477580,57,true) &&
    !sa_dec_can_append(922337203685477581,48,true) &&
    !sa_dec_can_append(12,47,false) &&
    !sa_dec_can_append(12,58,false) &&
    sa_dec_admit_kind(true,true,false) == 1 &&
    sa_dec_admit_kind(false,true,false) == 2 &&
    sa_dec_admit_kind(true,false,false) == 3 &&
    sa_dec_admit_kind(true,false,true) == 4 &&
    sa_dec_word_preserve_ok(9223372036854775807,false) &&
    sa_dec_word_preserve_ok(-9223372036854775807-1,true) &&
    !sa_dec_word_preserve_ok(1,true) &&
    !sa_dec_word_preserve_ok(-1,false);

/// Maps an exact single-unit binary slash (47) or percent (37) token to reserved source ID 62 or 63.
fn sa_proj_token_to_src_id(tok_len:int,tok_ch:int) -> int
  = tok_len!=1 ? 0 : tok_ch==47 ? 62 : tok_ch==37 ? 63 : 0;

/// Projects reserved div/rem source graph IDs (62->19, 63->20) to checked target scalar DAG lanes.
fn sa_proj_src_to_target_lane(src_id:int) -> int
  = src_id==62 ? 19 : src_id==63 ? 20 : 0;

/// Checks exact int,int->int (type tag 1) and arity-2 contract for a reserved div/rem source node.
fn sa_proj_node_ok(src_id:int,ty_a:int,ty_b:int,ty_out:int,arity:int) -> bool
  = (src_id==62 || src_id==63) && ty_a==1 && ty_b==1 && ty_out==1 && arity==2;

/// Checks backward topological operand references and liveness bounds for a projected div/rem row.
fn sa_proj_row_live_ok(id:int,a:int,b:int,live_a:int,live_b:int) -> bool
  = id>=3 && a>=1 && a<id && b>=1 && b<id && live_a>=id && live_b>=id;

/// Returns whether a legacy EQ/NE/call/unit/sequence/scope/conditional op remains isolated from 62/63.
fn sa_proj_legacy_unchanged(op:int) -> bool
  = op!=62 && op!=63;

/// Self-tests single-unit token lowering, reserved ID projection, type/arity, liveness, and legacy isolation.
fn sa_proj_selftest_ok() -> int
  = let ok_tok=(sa_proj_token_to_src_id(1,47)==62 && sa_proj_token_to_src_id(1,37)==63 &&
        sa_proj_token_to_src_id(2,47)==0 && sa_proj_token_to_src_id(1,43)==0),
      ok_lane=(sa_proj_src_to_target_lane(62)==19 && sa_proj_src_to_target_lane(63)==20 &&
        sa_proj_src_to_target_lane(11)==0 && sa_proj_src_to_target_lane(12)==0 &&
        sa_proj_src_to_target_lane(19)==0 && sa_proj_src_to_target_lane(20)==0),
      ok_node=(sa_proj_node_ok(62,1,1,1,2) && sa_proj_node_ok(63,1,1,1,2) &&
        !sa_proj_node_ok(62,0,1,1,2) && !sa_proj_node_ok(62,1,1,1,1) &&
        !sa_proj_node_ok(19,1,1,1,2)),
      ok_live=(sa_proj_row_live_ok(5,1,4,5,6) && !sa_proj_row_live_ok(2,1,2,2,2) &&
        !sa_proj_row_live_ok(5,5,2,5,5) && !sa_proj_row_live_ok(5,1,4,4,5)),
      ok_leg=(sa_proj_legacy_unchanged(11) && sa_proj_legacy_unchanged(12) &&
        sa_proj_legacy_unchanged(19) && sa_proj_legacy_unchanged(20) &&
        !sa_proj_legacy_unchanged(62) && !sa_proj_legacy_unchanged(63)) in
    (ok_tok && ok_lane && ok_node && ok_live && ok_leg) ? 0 : 1;
