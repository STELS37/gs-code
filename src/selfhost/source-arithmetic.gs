// Source-coordinate bridge from the existing module and expression
// graphs to the arithmetic emitter's exact rows. The output is a
// candidate kernel; semantic proof and executable admission are the
// responsibility of the existing independent compiler boundary.
// Selection: status, selected declaration, ordinal cursor, arity,
// body start/end, reserved, parameter symbol identities at 8..13.
fn sa_int_type(t:ints,u:ints,a:int,b:int) -> bool
  ensures result==(let at=ints_get(t,8+7*a+5,-1),end=ints_get(t,8+7*a+6,-1) in
    b==a+1 && end==at+3 && ints_get(u,at,-1)==105 &&
    ints_get(u,at+1,-1)==110 && ints_get(u,at+2,-1)==116);

fn sa_scalar_type(t:ints,u:ints,a:int,b:int) -> int
  ensures result==(let at=ints_get(t,8+7*a+5,-1),end=ints_get(t,8+7*a+6,-1) in
    b!=a+1 ? (end==at+6 && pg_fact(t,a+1,0)==2 && pg_fact(t,b-1,0)==3 ?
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

fn sa_fail(s:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,0,2),7,at);

fn sa_parameter(s:ints,symbol:int) -> int
  ensures result==(symbol<=1 ? -1 :
    ints_get(s,8,0)==symbol ? 0 : ints_get(s,9,0)==symbol ? 1 :
    ints_get(s,10,0)==symbol ? 2 : ints_get(s,11,0)==symbol ? 3 :
    ints_get(s,12,0)==symbol ? 4 : ints_get(s,13,0)==symbol ? 5 : -1);

fn sa_select_param(s:ints,t:ints,u:ints,symbols:ints,token:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let arity=ints_get(s,3,0),symbol=ints_get(symbols,8+token,0),type=sa_scalar_type(t,u,a,b) in
    arity>=6 || symbol<=1 || sa_parameter(s,symbol)>=0 || type==0 ||
      ints_get(s,23,0)==0 && type!=1 ? sa_fail(s,token) :
      ints_set(ints_set(ints_set(s,8+arity,symbol),16+arity,type),3,arity+1);

// Recognize the canonical direct constructive equation when there is
// no explicit body. Other contract forms still use semantic admission.
fn sa_equation(t:ints,u:ints,a:int,b:int) -> bool
  ensures result==(let at=ints_get(t,8+7*a+5,-1),end=ints_get(t,8+7*a+6,-1),
    eq=ints_get(t,8+7*(a+1)+5,-1),eqend=ints_get(t,8+7*(a+1)+6,-1) in
    b>a+2 && end==at+6 && eqend==eq+2 &&
    ints_get(u,at,-1)==114 && ints_get(u,at+1,-1)==101 &&
    ints_get(u,at+2,-1)==115 && ints_get(u,at+3,-1)==117 &&
    ints_get(u,at+4,-1)==108 && ints_get(u,at+5,-1)==116 &&
    ints_get(u,eq,-1)==61 && ints_get(u,eq+1,-1)==61);

fn sa_select_field(s:ints,t:ints,u:ints,symbols:ints,kind:int,token:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = kind==11 ? sa_select_param(s,t,u,symbols,token,a,b) :
    kind==12 ? (sa_scalar_type(t,u,a,b)==0 ||
      ints_get(s,23,0)==0 && !sa_int_type(t,u,a,b) ? sa_fail(s,token) :
      ints_set(s,6,sa_scalar_type(t,u,a,b))) :
    kind==13 ? ints_set(s,22,1) :
    kind==15 ? (ints_get(s,5,0)!=0 || a>=b ? sa_fail(s,token) :
      ints_set(ints_set(s,4,a),5,b)) :
    kind==14 && ints_get(s,15,0)==0 && sa_equation(t,u,a,b) ?
      ints_set(ints_set(s,14,a+2),15,b) : s;

fn sa_select_step(s:ints,i:int,m:ints,t:ints,u:ints,symbols:ints,n:int,ordinal:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=i+1,at=pg_address(n,id),kind=ints_get(m,at,0),
      seen=ints_get(s,2,0),owner=ints_get(m,at+4,0) in
    ints_get(s,0,2)!=0 ? s :
    kind==10 ? ints_set(ints_set(s,2,seen+1),1,seen==ordinal ? id : ints_get(s,1,0)) :
    owner!=ints_get(s,1,0) || owner==0 ? s :
    sa_select_field(s,t,u,symbols,kind,ints_get(m,at+1,-1),ints_get(m,at+2,-1),ints_get(m,at+3,-1));

fn sa_selection_finish(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,1,0)<1 || ints_get(s,4,0)<0 ||
    ints_get(s,5,0)<=ints_get(s,4,0) || ints_get(s,5,0)>n ?
      sa_fail(s,0) : ints_set(s,0,1);

fn sa_selection_done(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_selection_finish(ints_get(s,5,0)!=0 ? s :
    ints_set(ints_set(s,4,ints_get(s,14,0)),5,ints_get(s,15,0)),n);

fn sa_select(work:ints,module:ints,tokens:ints,units:ints,symbols:ints,n:int,ordinal:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let count=ints_get(module,3,-1) in
    ints_len(work)<24 || n<0 || count<0 || count>2*n ||
    ints_get(module,0,0)!=1 || ints_get(tokens,0,0)!=1 ||
    ints_get(symbols,0,0)!=1 || ordinal<0 || ordinal>=ints_get(module,5,0) ?
      sa_fail(work,0) :
    sa_selection_done(iterate(sa_select_step,count,iterate(xc_zero,24,work),
      module,tokens,units,symbols,n,ordinal),n);

// A declaration window is already indexed by its module identity. Only
// that declaration's fields are inspected for a template specialization.
fn sa_select_owned(s:ints,i:int,m:ints,t:ints,u:ints,symbols:ints,n:int,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=pg_address(n,id+1+i) in
    ints_get(s,0,2)!=0 ? s :
    ints_get(m,at+4,0)!=id ? sa_fail(s,id) :
    sa_select_field(s,t,u,symbols,ints_get(m,at,0),ints_get(m,at+1,-1),
      ints_get(m,at+2,-1),ints_get(m,at+3,-1));

fn sa_select_template(work:ints,module:ints,tokens:ints,units:ints,symbols:ints,n:int,id:int,end:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let count=ints_get(module,3,0) in
    ints_len(work)<24 || ints_get(module,0,0)!=1 || ints_get(tokens,0,0)!=1 ||
    ints_get(symbols,0,0)!=1 || id<1 || end<id || end>count ||
    ints_get(module,pg_address(n,id),0)!=10 ? sa_fail(work,id) :
    sa_selection_done(iterate(sa_select_owned,end-id,
      ints_set(ints_set(iterate(xc_zero,24,work),1,id),23,1),
      module,tokens,units,symbols,n,id),n);

// Scalar projection: status, syntax-node count, machine rows, row
// origin, result row, reserved, decimal carry, diagnostic. Node type
// is intrinsic to the row operation; select stores its result type.
// Parameter identities have at most one live machine row; syntax-node
// identities map directly to machine rows. Literal words are accumulated
// in base 256, so arbitrary decimal magnitudes never overflow a word.
fn sa_row_base(n:int) -> int ensures result==33+2*n;
fn sa_scope_base(n:int) -> int ensures result==24*n+44;
fn sa_symbol_base(n:int) -> int ensures result==26*n+45;
fn sa_graph_words(n:int) -> int ensures result==27*n+47;
fn sa_row(s:ints,id:int) -> int
  ensures result==ints_get(s,3,0)+11*(id-1);
fn sa_node_id(s:ints,id:int) -> int
  ensures result==ints_get(s,32+id,0);

fn sa_row_type(s:ints,row:int) -> int
  ensures result==(let at=ints_get(s,3,0)+11*(row-1),op=ints_get(s,at,0) in
    row<1 || op<1 ? 0 : op>=20 && op<=24 ? 4 :
    op==27 || op==28 || op==30 || op==31 ? 5 : op==32 ? 3 :
    op==35 || op==36 ? 6 :
    op>18 ? 0 : op==16 ? ints_get(s,at+4,0) : op>=7 ? 2 : 1);

fn sa_node_type(s:ints,id:int) -> int
  ensures result==(let row=ints_get(s,32+id,0),at=ints_get(s,3,0)+11*(row-1),op=ints_get(s,at,0) in
    id<1 || row<1 || op<1 || op>18 ? 0 : op==16 ? ints_get(s,at+4,0) :
    op>=7 ? 2 : 1);

fn sa_bind(s:ints,id:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,32+id,row);

fn sa_clear(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+i,0);

fn sa_new_at(s:ints,id:int,row:int,at:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = at<0 || at+11>ints_len(s) || at+11>sa_scope_base(ints_get(s,10,0)) ? sa_fail(s,id) :
    sa_bind(ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,at),
      at,op),at+1,a),at+2,b),2,row),id,row);

fn sa_new(s:ints,id:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1 in
    sa_new_at(s,id,row,sa_row(s,row),op,a,b);

fn sa_variable(s:ints,id:int,param:int,type:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let existing=ints_get(s,16+param,0),row=ints_get(s,2,0)+1,template=ints_get(s,8,0)==1 in
    param<0 || param>=6 || type!=1 && type!=2 && ((type!=4 && type!=5 && type!=6) || !template) ? sa_fail(s,id) :
    existing>0 ? sa_bind(s,id,existing) :
    ints_set(ints_set(sa_new(s,id,1,template ? param : cc_arg_register(param),0),
      sa_row(s,row)+4,template ? type : 0),16+param,row);

fn sa_decimal_byte(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let value=10*ints_get(s,at+i,0)+ints_get(s,6,0),
      carry=xc_digit(value,256) in
    ints_set(ints_set(s,at+i,value-256*carry),6,carry);

fn sa_decimal_digit(s:ints,i:int,u:ints,start:int,at:int,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let digit=ints_get(u,start+i,-1)-48 in
    ints_get(s,0,2)!=0 ? s :
    digit<0 || digit>9 ? sa_fail(s,id) :
    iterate(sa_decimal_byte,8,ints_set(s,6,digit),at);

fn sa_decimal(s:ints,u:ints,id:int,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = start<0 || end<=start || end>ints_len(u) ? sa_fail(s,id) :
    iterate(sa_decimal_digit,end-start,sa_new(s,id,2,0,0),u,start,
      sa_row(s,ints_get(s,2,0)+1)+3,id);

fn sa_boolean(u:ints,start:int,end:int) -> int
  ensures result==(end==start+4 && ints_get(u,start,-1)==116 &&
    ints_get(u,start+1,-1)==114 && ints_get(u,start+2,-1)==117 && ints_get(u,start+3,-1)==101 ? 18 :
    end==start+5 && ints_get(u,start,-1)==102 && ints_get(u,start+1,-1)==97 &&
    ints_get(u,start+2,-1)==108 && ints_get(u,start+3,-1)==115 && ints_get(u,start+4,-1)==101 ? 17 : 0);

fn sa_symbol_seek(node:int,i:int,symbols:ints,n:int,c:int) -> int
  ensures result==(node==0 || si_get(symbols,n,node,2)==c ? node :
    si_get(symbols,n,node,1));

fn sa_symbol_char(symbols:ints,node:int,c:int) -> int
  ensures result==(let n=ints_get(symbols,1,0) in
    node<1 ? 0 : iterate(sa_symbol_seek,64,si_get(symbols,n,node,0),symbols,n,c));

fn sa_symbol_step(node:int,i:int,symbols:ints,u:ints,start:int) -> int
  ensures result==sa_symbol_char(symbols,node,ints_get(u,start+i,-1));

fn sa_text_symbol(symbols:ints,u:ints,start:int,end:int) -> int
  ensures result==(end<=start+2 || ints_get(u,start,-1)!=34 || ints_get(u,end-1,-1)!=34 ? 0 :
    iterate(sa_symbol_step,end-start-2,1,symbols,u,start+1));

fn sa_resolve(s:ints,selection:ints,id:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let bound=ints_get(s,sa_symbol_base(ints_get(s,10,0))+symbol,0),param=sa_parameter(selection,symbol) in
    symbol<=1 ? sa_fail(s,id) :
    bound>0 ? sa_bind(s,id,bound) :
    sa_variable(s,id,param,ints_get(selection,16+param,0));

fn sa_path_flush(s:ints,selection:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let name=ints_get(s,11,0),previous=sa_node_id(s,id) in
    ints_get(s,0,2)!=0 ? s :
    name<=1 ? sa_fail(s,id) :
    ints_get(s,12,0)==0 ? sa_resolve(s,selection,id,name) :
    previous<1 ? sa_fail(s,id) : sa_new(s,id,29,previous,name);

fn sa_path_next(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,11,1),12,1);

fn sa_path_step(s:ints,i:int,symbols:ints,u:ints,selection:ints,id:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let c=ints_get(u,start+i,-1) in
    ints_get(s,0,2)!=0 ? s :
    c==46 ? sa_path_next(sa_path_flush(s,selection,id)) :
    ints_set(s,11,sa_symbol_char(symbols,ints_get(s,11,0),c));

fn sa_atom(s:ints,t:ints,u:ints,symbols:ints,selection:ints,id:int,token:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let symbol=ints_get(symbols,8+token,0),start=pg_fact(t,token,5),end=pg_fact(t,token,6),
      boolean=sa_boolean(u,start,end),bound=ints_get(s,sa_symbol_base(ints_get(s,10,0))+symbol,0),
      param=sa_parameter(selection,symbol),label=sa_text_symbol(symbols,u,start,end),
      type=sa_scalar_type(t,u,token,token+1) in
    boolean!=0 ? sa_new(s,id,boolean,0,0) :
    symbol>1 ? (bound>0 || param>=0 ? sa_resolve(s,selection,id,symbol) :
      ints_get(s,8,0)==1 && type>0 ? sa_new(s,id,33,type,0) :
      ints_get(s,8,0)==1 ?
        sa_path_flush(iterate(sa_path_step,end-start,ints_set(ints_set(s,11,1),12,0),
          symbols,u,selection,id,start),selection,id) : sa_fail(s,id)) :
    ints_get(s,8,0)==1 && label>1 ? sa_new(s,id,32,label,0) :
    sa_decimal(s,u,id,start,end);

fn sa_operator(t:ints,u:ints,token:int,kind:int) -> int
  ensures result==(let at=ints_get(t,8+7*token+5,-1),end=ints_get(t,8+7*token+6,-1),
      c=ints_get(u,at,-1),d=ints_get(u,at+1,-1) in
    kind==7 ? 13 :
    kind==2 ? (end!=at+1 ? 0 : c==45 ? 6 : c==33 ? 15 : 0) :
    kind!=3 ? 0 :
    end==at+1 ? (c==43 ? 3 : c==45 ? 4 : c==42 ? 5 : c==60 ? 7 : c==62 ? 9 : 0) :
    end!=at+2 ? 0 : d==61 ? (c==60 ? 8 : c==62 ? 10 : c==61 ? 11 : c==33 ? 12 : 0) :
    c==38 && d==38 ? 13 : c==124 && d==124 ? 14 : 0);

fn sa_types_ok(op:int,a:int,b:int) -> bool
  ensures result==(op==6 ? a==1 : op==15 ? a==2 :
    op>=3 && op<=10 ? a==1 && b==1 :
    op==11 || op==12 ? a!=0 && a==b :
    op==13 || op==14 ? a==2 && b==2 : false);

fn sa_operation(s:ints,id:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let unary=op==6 || op==15 in
    op<3 || op>15 || a<1 || a>=id || sa_node_id(s,a)<1 ||
    !unary && (b<1 || b>=id || sa_node_id(s,b)<1) ||
    ints_get(s,8,0)==0 && !sa_types_ok(op,sa_node_type(s,a),unary ? 0 : sa_node_type(s,b)) ? sa_fail(s,id) :
    sa_new(s,id,op,sa_node_id(s,a),unary ? 0 : sa_node_id(s,b));

fn sa_conditional(s:ints,id:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let t=sa_node_type(s,b),at=sa_row(s,ints_get(s,2,0)+1),z=sa_node_id(s,c) in
    a<1 || a>=id || b<1 || b>=id || c<1 || c>=id ||
    sa_node_id(s,a)<1 || sa_node_id(s,b)<1 || z<1 ||
    ints_get(s,8,0)==0 && (sa_node_type(s,a)!=2 || t==0 || t!=sa_node_type(s,c)) ? sa_fail(s,id) :
    ints_set(ints_set(sa_new(s,id,16,sa_node_id(s,a),sa_node_id(s,b)),at+3,z),at+4,t);

// The active binding table is indexed by the existing exact symbol ID.
// A binding link saves the previous row for that symbol. Closing a let
// restores its links in reverse order; the body is just a DAG alias.
fn sa_scope_bind(s:ints,symbols:ints,id:int,token:int,value:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let symbol=ints_get(symbols,8+token,0),row=sa_node_id(s,value),
      slot=sa_symbol_base(ints_get(s,10,0))+symbol in
    value<1 || value>=id || row<1 || symbol<=1 || symbol>ints_get(symbols,2,0) ?
      sa_fail(s,id) :
    sa_bind(ints_set(ints_set(s,sa_scope_base(ints_get(s,10,0))+id,ints_get(s,slot,0)),slot,row),id,row);

fn sa_scope_pop(s:ints,i:int,p:ints,symbols:ints,n:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let head=ints_get(s,5,0),at=pg_address(n,head),
      token=ints_get(p,at+1,-1)+start,previous=ints_get(p,at+3,-1),
      symbol=ints_get(symbols,8+token,0) in
    ints_get(s,0,2)!=0 ? s :
    head<1 || head>ints_get(s,1,0) || ints_get(p,at,0)!=8 ||
    previous<0 || previous>=head || token<start || token>=start+n ||
    symbol<=1 || symbol>ints_get(symbols,2,0) ? sa_fail(s,head) :
    ints_set(ints_set(s,sa_symbol_base(ints_get(s,10,0))+symbol,ints_get(s,sa_scope_base(ints_get(s,10,0))+head,0)),5,previous);

fn sa_scope_finish(s:ints,id:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    ints_get(s,5,0)!=0 || row<1 ? sa_fail(s,id) : sa_bind(s,id,row);

fn sa_scope(s:ints,p:ints,symbols:ints,id:int,head:int,body:int,count:int,n:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = head<1 || head>=id || body<1 || body>=id || count<1 || count>=id ||
      sa_node_id(s,body)<1 ? sa_fail(s,id) :
    sa_scope_finish(iterate(sa_scope_pop,count,ints_set(s,5,head),p,symbols,n,start),
      id,sa_node_id(s,body));

// A call template keeps the callee's exact module symbol and the
// already constructed argument rows. Links are read in reverse order.
fn sa_call_argument(s:ints,i:int,p:ints,n:int,id:int,row:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let head=ints_get(s,9,0),at=pg_address(n,head),child=ints_get(p,at+2,0),
      previous=ints_get(p,at+3,-1),value=sa_node_id(s,child) in
    ints_get(s,0,2)!=0 ? s :
    head<1 || head>=id || ints_get(p,at,0)!=6 || ints_get(p,at+4,0)!=0 ||
    child<1 || child>=head || value<1 || previous<0 || previous>=head ?
      sa_fail(s,id) :
    ints_set(ints_set(s,sa_row(s,row)+3+count-1-i,value),9,previous);

fn sa_call_done(s:ints,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,9,0)!=0 ? sa_fail(s,id) : s;

fn sa_call(s:ints,p:ints,symbols:ints,selection:ints,id:int,token:int,head:int,count:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let symbol=ints_get(symbols,8+token,0),row=ints_get(s,2,0)+1 in
    symbol<=1 || count<0 || count>6 || head<0 || head>=id ||
    sa_parameter(selection,symbol)>=0 || ints_get(s,sa_symbol_base(ints_get(s,10,0))+symbol,0)>0 ?
      sa_fail(s,id) :
    sa_call_done(iterate(sa_call_argument,count,
      ints_set(sa_new(s,id,19,symbol,count),9,head),p,n,id,row,count),id);

// Source primitives share the type codes from types.gs. A literal
// collection is represented by its argument-link spine, not by a fixed
// argument vector. This admits arbitrary source literal arity.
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

fn sa_sequence_link(s:ints,id:int,p:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let value=ints_get(p,at+2,0),previous=ints_get(p,at+3,-1),
      item=sa_node_id(s,value),prefix=previous==0 ? 0 : sa_node_id(s,previous) in
    value<1 || value>=id || item<1 || previous<0 || previous>=id ||
    previous>0 && prefix<1 || ints_get(p,at+4,0)!=0 ? sa_fail(s,id) :
    sa_new(s,id,21,prefix,item);

fn sa_sequence_arg(p:ints,n:int,head:int,index:int) -> int
  ensures result==(index==0 ? ints_get(p,pg_address(n,head)+2,0) :
    index==1 ? ints_get(p,pg_address(n,ints_get(p,pg_address(n,head)+3,0))+2,0) :
    ints_get(p,pg_address(n,ints_get(p,pg_address(n,ints_get(p,pg_address(n,head)+3,0))+3,0))+2,0));

fn sa_sequence_call(s:ints,p:ints,n:int,id:int,op:int,head:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let arity=op==25 ? 1 : op==22 ? 2 : 3,
      a=sa_sequence_arg(p,n,head,arity-1),
      b=arity>=2 ? sa_sequence_arg(p,n,head,arity-2) : 0,
      c=arity==3 ? sa_sequence_arg(p,n,head,0) : 0,
      x=sa_node_id(s,a),y=sa_node_id(s,b),z=sa_node_id(s,c),
      at=sa_row(s,ints_get(s,2,0)+1) in
    op==20 ? (count==0 ? sa_new(s,id,20,0,0) :
      sa_node_id(s,head)>0 ? sa_bind(s,id,sa_node_id(s,head)) : sa_fail(s,id)) :
    count!=arity || a<1 || a>=id || x<1 ||
    arity>=2 && (b<1 || b>=id || y<1) ||
    arity==3 && (c<1 || c>=id || z<1) ? sa_fail(s,id) :
    ints_set(sa_new(s,id,op,x,arity>=2 ? y : 0),at+3,arity==3 ? z : 0);

fn sa_primitive_op(t:ints,u:ints,token:int) -> int
  ensures result==(let start=pg_fact(t,token,5),len=pg_fact(t,token,6)-start,
    a=ints_get(u,start,-1),b=ints_get(u,start+1,-1),c=ints_get(u,start+2,-1),
    d=ints_get(u,start+3,-1),e=ints_get(u,start+4,-1),f=ints_get(u,start+5,-1) in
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

fn sa_record_link(s:ints,id:int,p:ints,symbols:ints,at:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let value=ints_get(p,at+2,0),previous=ints_get(p,at+3,-1),
      item=sa_node_id(s,value),prefix=previous==0 ? 0 : sa_node_id(s,previous),
      token=ints_get(p,at+4,0),label=ints_get(symbols,7+start+token,0),
      row=sa_row(s,ints_get(s,2,0)+1) in
    value<1 || value>=id || item<1 || previous<0 || previous>=id ||
    previous>0 && prefix<1 || token<1 || label<=1 ? sa_fail(s,id) :
    ints_set(sa_new(s,id,28,prefix,item),row+3,label);

fn sa_record_call(s:ints,p:ints,n:int,id:int,op:int,head:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=sa_sequence_arg(p,n,head,1),b=sa_sequence_arg(p,n,head,0),
      base=sa_node_id(s,a),label=sa_node_id(s,b),at=sa_row(s,label) in
    op==27 ? (count==0 ? sa_new(s,id,27,0,0) :
      sa_node_id(s,head)>0 ? sa_bind(s,id,sa_node_id(s,head)) : sa_fail(s,id)) :
    count!=2 || a<1 || a>=id || b<1 || b>=id || base<1 || label<1 ||
    ints_get(s,at,0)!=32 ? sa_fail(s,id) :
    sa_new(s,id,29,base,ints_get(s,at+1,0));

// Choice type syntax contributes no runtime coordinate. Its named case
// spine is checked at construction and discarded before specialization.
fn sa_case_search(row:int,i:int,s:ints,label:int) -> int
  ensures result==(row<=0 || ints_get(s,sa_row(s,row)+3,0)==label ? row :
    ints_get(s,sa_row(s,row)+1,0));

fn sa_variant_member(s:ints,type:int,label:int) -> bool
  ensures result==(let at=sa_row(s,type),head=ints_get(s,at+1,0) in
    ints_get(s,at,0)==34 && head>0 &&
    iterate(sa_case_search,ints_get(s,2,0),head,s,label)>0);

fn sa_choice_call(s:ints,p:ints,n:int,id:int,op:int,head:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=sa_sequence_arg(p,n,head,op==37 ? 1 : 2),
      b=sa_sequence_arg(p,n,head,op==37 ? 0 : 1),
      c=op==37 ? 0 : sa_sequence_arg(p,n,head,0),
      x=sa_node_id(s,a),y=sa_node_id(s,b),z=sa_node_id(s,c),
      label=ints_get(s,sa_row(s,y)+1,0),row=sa_row(s,ints_get(s,2,0)+1) in
    op==34 ? (count<1 || sa_node_id(s,head)<1 ? sa_fail(s,id) :
      sa_new(s,id,34,sa_node_id(s,head),0)) :
    count!=(op==37 ? 2 : 3) || x<1 || y<1 ||
    op!=37 && z<1 || ints_get(s,sa_row(s,y),0)!=32 || label<=1 ? sa_fail(s,id) :
    op==35 ? (sa_variant_member(s,x,label) ? sa_new(s,id,35,z,label) : sa_fail(s,id)) :
    ints_set(sa_new(s,id,op,x,op==38 ? z : 0),row+3,label);

fn sa_lower_step(s:ints,i:int,p:ints,t:ints,u:ints,symbols:ints,selection:ints,n:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=i+1,at=pg_address(n,id),kind=ints_get(p,at,0),
      token=ints_get(p,at+1,-1)+start,primitive=sa_primitive_op(t,u,token) in
    ints_get(s,0,2)!=0 ? s :
    token<start || token>=start+n ? sa_fail(s,id) :
    kind==1 ? sa_atom(s,t,u,symbols,selection,id,token,n) :
    kind==2 || kind==3 || kind==7 ? sa_operation(s,id,sa_operator(t,u,token,kind),
      ints_get(p,at+2,0),ints_get(p,at+3,0)) :
    kind==4 ? sa_conditional(s,id,ints_get(p,at+2,0),ints_get(p,at+3,0),ints_get(p,at+4,0)) :
    kind==8 ? sa_scope_bind(s,symbols,id,token,ints_get(p,at+2,0),n) :
    kind==9 ? sa_scope(s,p,symbols,id,ints_get(p,at+2,0),ints_get(p,at+3,0),
      ints_get(p,at+4,0),n,start) :
    ints_get(s,8,0)==1 && kind==6 ? (primitive==20 ? sa_sequence_link(s,id,p,at) :
      (primitive==27 || primitive==34) ? sa_record_link(s,id,p,symbols,at,start) :
      primitive!=0 && ints_get(p,at+4,0)!=0 ? sa_fail(s,id) : s) :
    ints_get(s,8,0)==1 && kind==5 ? (primitive==34 || primitive==35 || primitive==37 || primitive==38 ?
      sa_choice_call(s,p,n,id,primitive,ints_get(p,at+2,0),ints_get(p,at+3,0)) :
      primitive==27 || primitive==29 ?
      sa_record_call(s,p,n,id,primitive,ints_get(p,at+2,0),ints_get(p,at+3,0)) :
      primitive!=0 ? sa_sequence_call(s,p,n,id,primitive,ints_get(p,at+2,0),ints_get(p,at+3,0)) :
      sa_call(s,p,symbols,selection,id,token,ints_get(p,at+2,0),ints_get(p,at+3,0),n)) : sa_fail(s,id);

fn sa_lower_done(s:ints,root:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    root<1 || sa_node_id(s,root)<1 ||
    ints_get(s,8,0)==0 && sa_node_type(s,root)!=1 ? sa_fail(s,root) :
    ints_set(ints_set(s,0,1),4,sa_node_id(s,root));

fn sa_lower_core(work:ints,parsed:ints,tokens:ints,units:ints,symbols:ints,selection:ints,template:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let start=ints_get(selection,4,0),n=ints_get(selection,5,0)-start,
      count=ints_get(parsed,3,0),root=ints_get(parsed,4,0),symbolCount=ints_get(symbols,2,0),
      span=pg_fact(tokens,start+n-1,6)-pg_fact(tokens,start,5),
      q=span>n ? span : n in
    ints_get(selection,0,0)!=1 || ints_get(parsed,0,0)!=1 ||
    n<1 || count<1 || count>2*n || root<1 || root>count ||
    symbolCount<1 || symbolCount>ints_len(units)+1 ||
    q<1 || q>ints_len(units) || ints_len(work)<sa_symbol_base(q)+symbolCount+1 ? sa_fail(work,0) :
    sa_lower_done(iterate(sa_lower_step,count,
      ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,symbolCount+1,iterate(xc_zero,sa_row_base(q),work),
        sa_symbol_base(q)),1,count),3,sa_row_base(q)),8,template),10,q),
      parsed,tokens,units,symbols,selection,n,start),root);

fn sa_lower(work:ints,parsed:ints,tokens:ints,units:ints,symbols:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = sa_lower_core(work,parsed,tokens,units,symbols,selection,0);

// After lexical resolution the syntax map is no longer needed. Reuse
// it as a reachability bitset, so dead calls never enter the inventory.
fn sa_live_operand(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,at+i,0)>0 ? ints_set(s,32+ints_get(s,at+i,0),1) : s;

fn sa_live_step(s:ints,i:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=count-i,at=sa_row(s,id),op=ints_get(s,at,0),
      arity=op==19 ? ints_get(s,at+2,0) : op==20 || op==27 || op==32 || op==33 ? 0 :
        op==21 || op==22 || op==28 || op==38 ? 2 :
        op==25 || op==29 || op==34 || op==35 || op==37 ? 1 :
        op==23 || op==24 || op==26 ? 3 : xc_arity(op) in
    ints_get(s,32+id,0)==0 ? ints_set(s,at,0) :
    iterate(sa_live_operand,arity,s,at+(op==19 ? 3 : 1));

fn sa_template_live(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=ints_get(s,2,0),root=ints_get(s,4,0) in
    ints_get(s,0,0)!=1 ? s :
    iterate(sa_live_step,count,ints_set(iterate(sa_clear,count+1,s,32),32+root,1),count);

fn sa_lower_template(work:ints,parsed:ints,tokens:ints,units:ints,symbols:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = sa_template_live(sa_lower_core(work,parsed,tokens,units,symbols,selection,1));

fn frontend_selection_base(n:int) -> int ensures result==33*n+3260 = frontend_module_total(n);
fn frontend_arithmetic_base(n:int) -> int ensures result==33*n+3284 = frontend_selection_base(n)+24;
fn frontend_code_base(n:int) -> int ensures result==60*n+3331 = frontend_arithmetic_base(n)+sa_graph_words(n);
fn frontend_compiler_total(n:int) -> int ensures result==162*n+3395 = frontend_code_base(n)+xc_scalar_capacity(2*n);
