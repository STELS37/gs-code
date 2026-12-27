// Source-coordinate module index. This is a projection of complete
// declarations, not a second typed language. The lexer and expression
// parser retain the same token buffer, and each expression is a window.
//
// Header: status, cursor, 0, record count, first declaration id,
// declaration count, error cursor, 0. Root frame slots are scratch.
// Records (kind, token, a, b, c):
// 10 declaration: fn token, name token, signature end, semicolon
// 11 parameter: name token, type start, type end, declaration id
// 12 result type: arrow token, type start, type end, declaration id
// 13 requires / 14 ensures / 15 body: introducer, expression start,
// expression end, declaration id. End coordinates are exclusive.

/// Compute hash/slot table capacity for module-index entry count.
fn dm_capacity(n:int) -> int
  ensures result==23+20*n
  = pg_workspace(n);

/// Classify token kind tag at index in module-index stream.
fn dm_tag(t:ints,u:ints,i:int) -> int
  ensures result==(let k=ints_get(t,8+7*i,-1),
    start=ints_get(t,8+7*i+5,-1),len=ints_get(t,8+7*i+6,-1)-start,
    a=ints_get(u,start,-1),b=ints_get(u,start+1,-1),
    c=ints_get(u,start+2,-1),d=ints_get(u,start+3,-1),
    e=ints_get(u,start+4,-1),f=ints_get(u,start+5,-1),
    g=ints_get(u,start+6,-1),h=ints_get(u,start+7,-1) in
    k==0 ? 0 : k>=2 && k<=5 ? k :
    len==1 && a==61 ? 13 : len==1 && a==59 ? 15 :
    len==2 && a==102 && b==110 ? 10 :
    len==2 && a==105 && b==110 ? 17 :
    len==2 && a==45 && b==62 ? 14 :
    len==3 && a==108 && b==101 && c==116 ? 16 :
    len==8 && a==114 && b==101 && c==113 && d==117 && e==105 && f==114 && g==101 && h==115 ? 11 :
    len==7 && a==101 && b==110 && c==115 && d==117 && e==114 && f==101 && g==115 ? 12 :
    k==9 ? 1 : 6);

/// Transition module-index parser state to new phase at token index.
fn dm_phase(s:ints,phase:int,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,8,phase),1,i);

/// Return owning declaration slot for token index.
fn dm_owner(s:ints,n:int,slot:int) -> int
  ensures result==ints_get(s,18+10*n+5*ints_get(s,9,0)+slot,0);

/// Record declaration header end index in module-index state.
fn dm_header(s:ints,n:int,end:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,pg_address(n,ints_get(s,9,0))+3,end);

/// Open a new declaration entry at current token index.
fn dm_open(s:ints,t:ints,u:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),tag=dm_tag(t,u,i),id=ints_get(s,3,0)+1 in
    tag==0 ? ints_set(s,0,1) :
    tag!=10 || i+2>=n || pg_fact(t,i+1,0)!=9 || dm_tag(t,u,i+2)!=2 ? pg_fail(s,2) :
    ints_set(ints_set(ints_set(dm_phase(pg_node(s,n,10,i,i+1,0,0),1,i+3),
      9,id),4,ints_get(s,4,0)==0 ? id : ints_get(s,4,0)),5,ints_get(s,5,0)+1);

/// Begin type-expression scan phase from origin token.
fn dm_type_start(s:ints,phase:int,origin:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(dm_phase(s,phase,start),10,start),11,0),12,origin);

/// Advance module-index parameter list scan.
fn dm_param(s:ints,t:ints,u:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),tag=dm_tag(t,u,i) in
    tag==3 ? dm_phase(s,3,i+1) :
    i+2>=n || pg_fact(t,i,0)!=9 || dm_tag(t,u,i+1)!=5 ? pg_fail(s,2) :
    dm_type_start(s,2,i,i+2);

/// Advance module-index return-type scan.
fn dm_result(s:ints,t:ints,u:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),tag=dm_tag(t,u,i) in
    tag==14 ? dm_type_start(s,4,i,i+1) :
    dm_phase(dm_header(s,n,i),5,i);

/// Finalize type-expression scan phase and emit tag.
fn dm_type_end(s:ints,n:int,phase:int,tag:int,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let start=ints_get(s,10,0),origin=ints_get(s,12,0),owner=ints_get(s,9,0) in
    i<=start ? pg_fail(s,2) :
    phase==2 ? dm_phase(pg_node(s,n,11,origin,start,i,owner),tag==3 ? 3 : 1,i+1) :
    dm_phase(dm_header(pg_node(s,n,12,origin,start,i,owner),n,i),5,i);

/// Scan type annotation tokens for current phase.
fn dm_type_scan(s:ints,t:ints,u:ints,n:int,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),tag=dm_tag(t,u,i),d=ints_get(s,11,0) in
    d==0 && (phase==2 ? tag==3 || tag==4 : tag>=11 && tag<=15) ?
      dm_type_end(s,n,phase,tag,i) :
    tag==0 || tag==15 || d<0 || tag==3 && d==0 ? pg_fail(s,2) :
    ints_set(ints_set(s,11,tag==2 ? d+1 : tag==3 ? d-1 : d),1,i+1);

/// Begin contract/effect clause scan at token index.
fn dm_clause_start(s:ints,kind:int,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(dm_phase(s,6,i+1),
    11,0),13,i),14,kind),15,0),16,1),17,kind==15 ? 1 : ints_get(s,17,0));

/// Close active declaration entry at token index.
fn dm_close(s:ints,n:int,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(dm_phase(ints_set(s,pg_address(n,ints_get(s,9,0))+4,i),0,i+1),17,0);

/// Advance clause token scan in module-index state.
fn dm_clause(s:ints,t:ints,u:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),tag=dm_tag(t,u,i) in
    tag==15 ? dm_close(s,n,i) :
    tag==11 || tag==12 ? dm_clause_start(s,tag+2,i) :
    tag==13 && ints_get(s,17,0)==0 ? dm_clause_start(s,15,i) :
    pg_fail(s,2);

/// Finalize clause scan and update parser state.
fn dm_clause_end(s:ints,n:int,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let origin=ints_get(s,13,0),kind=ints_get(s,14,0) in
    i<=origin+1 ? pg_fail(s,2) :
    dm_phase(pg_node(s,n,kind,origin,origin+1,i,ints_get(s,9,0)),5,i);

/// Contextual let/in are ordinary identifiers in other positions.
/// Track the operand frontier rather than interpreting every occurrence
/// of "in" as a binder delimiter.
fn dm_binding(t:ints,u:ints,i:int) -> bool
  ensures result==(let at=8+7*(i+2),start=ints_get(t,at+5,-1) in
    ints_get(t,8+7*(i+1),-1)==9 &&
      ints_get(t,at+6,-1)==start+1 && ints_get(u,start,-1)==61);

/// Return expected delimiter token kind for parser state.
fn dm_expect(k:int) -> int
  ensures result==(k==2 || k==4 || k==5 || k==6 || k==7 ? 1 : 0);

/// Begin let-binding expression scan tracking nesting depth.
fn dm_binding_start(s:ints,i:int,lets:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(ints_set(s,1,i+3),15,lets),16,1);

/// Advance expression body scan in module-index state.
fn dm_expr_scan(s:ints,t:ints,u:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),tag=dm_tag(t,u,i),d=ints_get(s,11,0),
      lets=ints_get(s,15,0),expect=ints_get(s,16,0) in
    d==0 && (tag==11 || tag==12 || tag==15 ||
      tag==13 && lets==0 && ints_get(s,17,0)==0) ? dm_clause_end(s,n,i) :
    tag==0 || tag==15 || tag==3 && d==0 ? pg_fail(s,2) :
    d==0 && tag==16 && expect==1 && dm_binding(t,u,i) ? dm_binding_start(s,i,lets+1) :
    d==0 && tag==4 && lets>0 && expect==0 && dm_binding(t,u,i) ? dm_binding_start(s,i,lets) :
    d==0 && tag==17 && lets>0 && expect==0 ?
      ints_set(ints_set(ints_set(s,15,lets-1),16,1),1,i+1) :
    ints_set(ints_set(ints_set(s,11,tag==2 ? d+1 : tag==3 ? d-1 : d),16,
      dm_expect(pg_fact(t,i,0))),1,i+1);

/// Execute one token step of module-index scanner.
fn dm_step(s:ints,index:int,t:ints,u:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let p=ints_get(s,8,0),i=ints_get(s,1,0) in
    ints_get(s,0,3)!=0 ? s : i<0 || i>n ? pg_fail(s,3) :
    p==0 ? dm_open(s,t,u,n) :
    p==1 ? dm_param(s,t,u,n) :
    p==2 || p==4 ? dm_type_scan(s,t,u,n,p) :
    p==3 ? dm_result(s,t,u,n) :
    p==5 ? dm_clause(s,t,u,n) :
    p==6 ? dm_expr_scan(s,t,u,n) : pg_fail(s,3);

/// Build module declaration index from token and unit streams.
fn dm_index(work:ints,tokens:ints,units:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = let n=ints_get(tokens,1,-1) in
    ints_get(tokens,0,0)!=1 || n<0 || ints_len(tokens)<pg_token_capacity(n) ||
      ints_len(work)<dm_capacity(n) || pg_fact(tokens,n,0)!=0 ? pg_fail(work,3) :
    iterate(dm_step,4*(n+1),ints_set(pg_init(work),17,0),tokens,units,n);
