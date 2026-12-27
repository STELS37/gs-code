// Exact type dependency graph for the primitive GS value algebra.
// Input row: operation, a, b, c. Node IDs are one-based. Literal rows
// store the type code in a, other rows store operand node IDs.
// 1 literal, 2 alias, 3 arithmetic, 4 order, 5 equality, 6 logical,
// 7 negation, 8 not, 9 conditional, 10 text_len, 11 text_at,
// 12 text_slice, 13 text_concat, 14 ints_len, 15 ints_get,
// 16 ints_concat, 17 ints_set, 18 equal-type constraint.
// Type decisions use exactly the same selfhost/types.gs laws.
//
// State: status, next root, depth, completed, error node, reserved...
// Two words per node (visit colour, type), then two words per stack
// frame (node, next operand). A dependency is processed once.
// Status 1 complete, 2 inconsistent, 3 cyclic, 4 invalid geometry.

/// Computes type-graph tg capacity.
fn tg_capacity(n:int) -> int ensures result==8+4*n;

/// Computes type-graph tg address.
fn tg_address(id:int) -> int ensures result==8+2*(id-1);

/// Computes type-graph tg frame.
fn tg_frame(n:int,depth:int) -> int ensures result==8+2*n+2*(depth-1);

/// Computes type-graph tg fact.
fn tg_fact(g:ints,id:int,slot:int) -> int
  ensures result==ints_get(g,4*(id-1)+slot,0);

/// Computes type-graph tg value.
fn tg_value(s:ints,id:int) -> int
  ensures result==ints_get(s,9+2*(id-1),0);

/// Computes type-graph tg colour.
fn tg_colour(s:ints,id:int) -> int
  ensures result==ints_get(s,8+2*(id-1),0);

/// Computes type-graph tg arity.
fn tg_arity(op:int) -> int
  ensures result>=-1 && result<=3
  = op==1 ? 0 :
    op==2 || op==7 || op==8 || op==10 || op==14 ? 1 :
    op==3 || op==4 || op==5 || op==6 || op==11 || op==13 ||
      op==16 || op==18 ? 2 :
    op==9 || op==12 || op==15 || op==17 || op==19 ? 3 : -1;

/// Returns whether type-graph tg valid.
fn tg_valid(t:int) -> bool ensures result==(t>=1 && t<=4);

/// Computes type-graph tg same.
fn tg_same(a:int,b:int) -> int
  ensures result==(a==b && a>=1 && a<=4 ? a : 0);

/// Computes type-graph tg numeric.
fn tg_numeric(op:int,a:int,b:int) -> int
  ensures result>=0 && result<=4
  = op==1 || op==2 ? (a>=1 && a<=4 ? a : 0) :
    op==3 ? type_arithmetic(a,b) :
    op==4 ? type_order(a,b) :
    op==5 ? type_equality(a,b) :
    op==6 ? type_logical(a,b) : 0;

/// Computes type-graph tg branch.
fn tg_branch(op:int,a:int,b:int,c:int) -> int
  ensures result>=0 && result<=4
  = op==7 ? type_neg(a) : op==8 ? type_not(a) :
    op==9 ? type_conditional(a,b,c) : 0;

/// Computes type-graph tg text.
fn tg_text(op:int,a:int,b:int,c:int) -> int
  ensures result>=0 && result<=4
  = op==10 ? type_text_len(a) :
    op==11 ? type_text_at(a,b) :
    op==12 ? type_text_slice(a,b,c) :
    op==13 ? type_text_concat(a,b) : 0;

/// Computes type-graph tg collection.
fn tg_collection(op:int,a:int,b:int,c:int) -> int
  ensures result>=0 && result<=4
  = op==14 ? type_ints_len(a) :
    op==15 ? type_ints_get(a,b,c) :
    op==16 ? type_ints_concat(a,b) :
    op==17 ? type_ints_set(a,b,c) : 0;

/// Computes type-graph tg rule.
fn tg_rule(op:int,a:int,b:int,c:int) -> int
  ensures result>=0 && result<=4
  = op<=6 ? tg_numeric(op,a,b) :
    op<=9 ? tg_branch(op,a,b,c) :
    op<=13 ? tg_text(op,a,b,c) :
    op<=17 ? tg_collection(op,a,b,c) :
    op==18 ? tg_same(a,b) :
    op==19 && (a==b || a==c) && a>=1 && a<=4 ? a : 0;


/// Computes updated state for type-graph tg push.
fn tg_push(s:ints,n:int,id:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,2,0)+1,at=tg_frame(n,depth) in
    id<1 || id>n || depth>n ? arena_set2(s,0,4,4,id) :
    ints_set(ints_set(ints_set(ints_set(s,2,depth),tg_address(id),1),at,id),at+1,0);

/// Computes updated state for type-graph tg finalize.
fn tg_finish(s:ints,id:int,value:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = value==0 ? arena_set2(s,0,2,4,id) :
    ints_set(ints_set(ints_set(ints_set(s,tg_address(id),2),tg_address(id)+1,value),
      2,ints_get(s,2,0)-1),3,ints_get(s,3,0)+1);

/// Computes updated state for type-graph tg root.
fn tg_root(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,1) in
    i>n ? ints_set(s,0,1) :
    tg_colour(s,i)==2 ? ints_set(s,1,i+1) : tg_push(s,n,i);

/// Computes updated state for type-graph tg operand.
fn tg_operand(s:ints,n:int,id:int,child:int,at:int,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = child<1 || child>n ? arena_set2(s,0,4,4,id) :
    tg_colour(s,child)==1 ? arena_set2(s,0,3,4,child) :
    tg_colour(s,child)==2 ? ints_set(s,at+1,phase+1) :
    tg_push(s,n,child);

/// Computes updated state for type-graph tg evaluate.
fn tg_evaluate(s:ints,g:ints,id:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = tg_finish(s,id,tg_rule(op,
      op==1 ? tg_fact(g,id,1) : tg_value(s,tg_fact(g,id,1)),
      tg_value(s,tg_fact(g,id,2)),tg_value(s,tg_fact(g,id,3))));

/// Computes updated state for type-graph tg active.
fn tg_active(s:ints,g:ints,n:int,depth:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=tg_frame(n,depth),id=ints_get(s,at,0),phase=ints_get(s,at+1,0),
      op=tg_fact(g,id,0),arity=tg_arity(op) in
    arity<0 || phase<0 || phase>arity ? arena_set2(s,0,4,4,id) :
    phase<arity ? tg_operand(s,n,id,tg_fact(g,id,phase+1),at,phase) :
    tg_evaluate(s,g,id,op);

/// Computes updated state for type-graph tg step.
fn tg_step(s:ints,index:int,g:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d=ints_get(s,2,0) in
    ints_get(s,0,4)!=0 ? s :
    d<0 || d>n ? arena_set2(s,0,4,4,0) :
    d==0 ? tg_root(s,n) : tg_active(s,g,n,d);


/// Computes updated state for type-graph tg solve.
fn tg_solve(work:ints,graph:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = n<0 || ints_len(graph)!=4*n || ints_len(work)<tg_capacity(n) ? arena_set2(work,0,4,4,0) :
    iterate(tg_step,10*(n+1),
      ints_set(iterate(arena_zero,ints_len(work),work),1,1),graph,n);
