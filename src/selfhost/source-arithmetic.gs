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
  = let arity=ints_get(s,3,0),symbol=ints_get(symbols,8+token,0) in
    arity>=6 || symbol<=1 || sa_parameter(s,symbol)>=0 || !sa_int_type(t,u,a,b) ?
      sa_fail(s,token) : ints_set(ints_set(s,8+arity,symbol),3,arity+1);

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
    kind==12 ? (sa_int_type(t,u,a,b) ? s : sa_fail(s,token)) :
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

// Arithmetic projection: status, syntax-node count, live machine rows,
// row origin, reserved, reserved, decimal carry, diagnostic.
// Parameter identities have at most one live machine row; syntax-node
// identities map directly to machine rows. Literal words are accumulated
// in base 256, so arbitrary decimal magnitudes never overflow a word.
fn sa_row_base(n:int) -> int ensures result==33+2*n;
fn sa_graph_words(n:int) -> int ensures result==24*n+44;
fn sa_row(s:ints,id:int) -> int
  ensures result==ints_get(s,3,0)+11*(id-1);
fn sa_node_id(s:ints,id:int) -> int
  ensures result==ints_get(s,32+id,0);

fn sa_bind(s:ints,id:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,32+id,row);

fn sa_clear(s:ints,i:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,at+i,0);

fn sa_new_at(s:ints,id:int,row:int,at:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = at<0 || at+11>ints_len(s) ? sa_fail(s,id) :
    sa_bind(ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,at),
      at,op),at+1,a),at+2,b),2,row),id,row);

fn sa_new(s:ints,id:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,2,0)+1 in
    sa_new_at(s,id,row,sa_row(s,row),op,a,b);

fn sa_variable(s:ints,id:int,param:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let existing=ints_get(s,16+param,0) in
    param<0 || param>=6 ? sa_fail(s,id) :
    existing>0 ? sa_bind(s,id,existing) :
    ints_set(sa_new(s,id,1,cc_arg_register(param),0),16+param,ints_get(s,2,0)+1);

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

fn sa_atom(s:ints,t:ints,u:ints,symbols:ints,selection:ints,id:int,token:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let symbol=ints_get(symbols,8+token,0) in
    symbol>1 ? sa_variable(s,id,sa_parameter(selection,symbol)) :
    sa_decimal(s,u,id,pg_fact(t,token,5),pg_fact(t,token,6));

fn sa_operator(t:ints,u:ints,token:int,kind:int) -> int
  ensures result==(let at=ints_get(t,8+7*token+5,-1),end=ints_get(t,8+7*token+6,-1),
      c=ints_get(u,at,-1) in
    end!=at+1 ? 0 : kind==2 ? (c==45 ? 6 : 0) :
    kind!=3 ? 0 : c==43 ? 3 : c==45 ? 4 : c==42 ? 5 : 0);

fn sa_operation(s:ints,id:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op<3 || op>6 || a<1 || a>=id || sa_node_id(s,a)<1 ||
    op!=6 && (b<1 || b>=id || sa_node_id(s,b)<1) ? sa_fail(s,id) :
    sa_new(s,id,op,sa_node_id(s,a),op==6 ? 0 : sa_node_id(s,b));

fn sa_lower_step(s:ints,i:int,p:ints,t:ints,u:ints,symbols:ints,selection:ints,n:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=i+1,at=pg_address(n,id),kind=ints_get(p,at,0),
      token=ints_get(p,at+1,-1)+start in
    ints_get(s,0,2)!=0 ? s :
    token<start || token>=start+n ? sa_fail(s,id) :
    kind==1 ? sa_atom(s,t,u,symbols,selection,id,token) :
    kind==2 || kind==3 ? sa_operation(s,id,sa_operator(t,u,token,kind),
      ints_get(p,at+2,0),ints_get(p,at+3,0)) : sa_fail(s,id);

fn sa_lower_done(s:ints,root:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    root<1 || sa_node_id(s,root)!=ints_get(s,2,0) ? sa_fail(s,root) :
    ints_set(s,0,1);

fn sa_lower(work:ints,parsed:ints,tokens:ints,units:ints,symbols:ints,selection:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = let start=ints_get(selection,4,0),n=ints_get(selection,5,0)-start,
      count=ints_get(parsed,3,0),root=ints_get(parsed,4,0) in
    ints_get(selection,0,0)!=1 || ints_get(parsed,0,0)!=1 ||
    n<1 || count<1 || count>2*n || root<1 || root>count ||
    ints_len(work)<sa_graph_words(n) ? sa_fail(work,0) :
    sa_lower_done(iterate(sa_lower_step,count,
      ints_set(ints_set(iterate(xc_zero,sa_row_base(n),work),1,count),3,sa_row_base(n)),
      parsed,tokens,units,symbols,selection,n,start),root);

fn frontend_selection_base(n:int) -> int ensures result==33*n+3260 = frontend_module_total(n);
fn frontend_arithmetic_base(n:int) -> int ensures result==33*n+3284 = frontend_selection_base(n)+24;
fn frontend_code_base(n:int) -> int ensures result==57*n+3328 = frontend_arithmetic_base(n)+sa_graph_words(n);
fn frontend_compiler_total(n:int) -> int ensures result==127*n+3392 = frontend_code_base(n)+xc_capacity(2*n);
