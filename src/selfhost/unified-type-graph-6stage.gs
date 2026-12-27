// Unified 6-stage native typed graph & value constructor (zero host logic, zero duplicate registries).
// Preserves 100% compatibility with src/selfhost/types.gs and src/selfhost/type-graph.gs (ops 1..19),
// and extends the single unified graph with ops 20..25:
//   Stage 1 (Types): primitive 1..4 + structural struct tags 100..999 in the same type-ID space.
//   Stage 2 (Parameters): op=20 PARAM(type_lit, param_idx, 0)
//   Stage 3 (LET):        op=21 LET_BIND(bound_node, body_node, 0)
//   Stage 4 (MATCH):      op=22 MATCH_ARM(scrutinee_node, arm1_node, arm2_node)
//   Stage 5 (CALL/INLINE):op=23 CALL_INLINE(arg_node, param_node, ret_node)
//   Stage 6 (Struct):     op=24 STRUCT_CTOR(struct_tag_lit, field0_node, field1_node)
//                         op=25 STRUCT_FIELD(struct_node, field_idx_lit, field_type_node)
//
// State layout (same as stock type-graph.gs, zero duplicate registries):
//   s[0]=status (1=ok, 2=inconsistent, 3=cyclic, 4=invalid_geometry)
//   s[1]=next_root, s[2]=depth, s[3]=completed, s[4]=error_node
//   s[5]=constructed_values_count, s[6]=graph_digest, s[7]=reserved
//   s[8 + 2*(id-1)] = colour (0=unvisited, 1=visiting, 2=done)
//   s[9 + 2*(id-1)] = inferred_type
//   s[8 + 2*n + 2*(depth-1)] = stack frame (node_id, phase)

/// Returns whether unified-type-graph-6stage tg valid prim.
fn tg_valid_prim(t:int) -> bool = t>=1 && t<=4;
/// Returns whether unified-type-graph-6stage tg valid struct.
fn tg_valid_struct(t:int) -> bool = t>=100 && t<=999;
/// Returns whether unified-type-graph-6stage tg6 valid.
fn tg6_valid(t:int) -> bool = tg_valid_prim(t) || tg_valid_struct(t);

/// Computes unified-type-graph-6stage type6 conditional.
fn type6_conditional(a:int,b:int,c:int) -> int = a==2 && b==c && tg6_valid(b) ? b : 0;
/// Computes unified-type-graph-6stage type6 not.
fn type6_not(a:int) -> int = a==2 ? 2 : 0;
/// Computes unified-type-graph-6stage type6 neg.
fn type6_neg(a:int) -> int = a==1 ? 1 : 0;
/// Computes unified-type-graph-6stage type6 logical.
fn type6_logical(a:int,b:int) -> int = a==2 && b==2 ? 2 : 0;
/// Computes unified-type-graph-6stage type6 equality.
fn type6_equality(a:int,b:int) -> int = a==b && tg6_valid(a) ? 2 : 0;
/// Computes unified-type-graph-6stage type6 arithmetic.
fn type6_arithmetic(a:int,b:int) -> int = a==1 && b==1 ? 1 : 0;
/// Computes unified-type-graph-6stage type6 order.
fn type6_order(a:int,b:int) -> int = a==1 && b==1 ? 2 : 0;
/// Computes unified-type-graph-6stage type6 text length.
fn type6_text_len(a:int) -> int = a==3 ? 1 : 0;
/// Computes unified-type-graph-6stage type6 text at.
fn type6_text_at(a:int,b:int) -> int = a==3 && b==1 ? 1 : 0;
/// Computes unified-type-graph-6stage type6 text slice.
fn type6_text_slice(a:int,b:int,c:int) -> int = a==3 && b==1 && c==1 ? 3 : 0;
/// Computes unified-type-graph-6stage type6 text concat.
fn type6_text_concat(a:int,b:int) -> int = a==3 && b==3 ? 3 : 0;
/// Computes unified-type-graph-6stage type6 ints length.
fn type6_ints_len(a:int) -> int = a==4 ? 1 : 0;
/// Computes unified-type-graph-6stage type6 ints get.
fn type6_ints_get(a:int,b:int,c:int) -> int = a==4 && b==1 && c==1 ? 1 : 0;
/// Computes unified-type-graph-6stage type6 ints concat.
fn type6_ints_concat(a:int,b:int) -> int = a==4 && b==4 ? 4 : 0;
/// Computes unified-type-graph-6stage type6 ints set.
fn type6_ints_set(a:int,b:int,c:int) -> int = a==4 && b==1 && c==1 ? 4 : 0;

/// Computes unified-type-graph-6stage tg6 capacity.
fn tg6_capacity(n:int) -> int = 8+4*n;
/// Computes unified-type-graph-6stage tg6 address.
fn tg6_address(id:int) -> int = 8+2*(id-1);
/// Computes unified-type-graph-6stage tg6 frame.
fn tg6_frame(n:int,depth:int) -> int = 8+2*n+2*(depth-1);
/// Computes unified-type-graph-6stage tg6 fact.
fn tg6_fact(g:ints,id:int,slot:int) -> int = ints_get(g,4*(id-1)+slot,0);
/// Computes unified-type-graph-6stage tg6 value.
fn tg6_value(s:ints,id:int) -> int = ints_get(s,9+2*(id-1),0);
/// Computes unified-type-graph-6stage tg6 colour.
fn tg6_colour(s:ints,id:int) -> int = ints_get(s,8+2*(id-1),0);

// Number of graph-node dependencies to visit before evaluating op.
// Note: op=20 (PARAM) has 0 node deps (a=type_lit, b=param_idx).
// op=24 (STRUCT_CTOR) has 2 node deps in slots 2 and 3 (slot 1 is struct_tag_lit).
// op=25 (STRUCT_FIELD) has 2 node deps in slots 1 and 3 (slot 2 is field_idx_lit).
/// Computes unified-type-graph-6stage tg6 arity.
fn tg6_arity(op:int) -> int =
  op==1 || op==20 ? 0 :
  op==2 || op==7 || op==8 || op==10 || op==14 ? 1 :
  op==3 || op==4 || op==5 || op==6 || op==11 || op==13 ||
    op==16 || op==18 || op==21 || op==24 || op==25 ? 2 :
  op==9 || op==12 || op==15 || op==17 || op==19 || op==22 || op==23 ? 3 : -1;

/// Computes unified-type-graph-6stage tg dep slot.
fn tg_dep_slot(op:int,phase:int) -> int =
  op==24 ? phase+2 :
  op==25 ? (phase==0 ? 1 : 3) :
  phase+1;

/// Computes unified-type-graph-6stage tg6 same.
fn tg6_same(a:int,b:int) -> int = a==b && tg6_valid(a) ? a : 0;

/// Computes unified-type-graph-6stage tg6 numeric.
fn tg6_numeric(op:int,a:int,b:int) -> int =
  op==1 || op==2 ? (tg6_valid(a) ? a : 0) :
  op==3 ? type6_arithmetic(a,b) :
  op==4 ? type6_order(a,b) :
  op==5 ? type6_equality(a,b) :
  op==6 ? type6_logical(a,b) : 0;

/// Computes unified-type-graph-6stage tg6 branch.
fn tg6_branch(op:int,a:int,b:int,c:int) -> int =
  op==7 ? type6_neg(a) : op==8 ? type6_not(a) :
  op==9 ? type6_conditional(a,b,c) : 0;

/// Computes unified-type-graph-6stage tg6 text.
fn tg6_text(op:int,a:int,b:int,c:int) -> int =
  op==10 ? type6_text_len(a) :
  op==11 ? type6_text_at(a,b) :
  op==12 ? type6_text_slice(a,b,c) :
  op==13 ? type6_text_concat(a,b) : 0;

/// Computes unified-type-graph-6stage tg6 collection.
fn tg6_collection(op:int,a:int,b:int,c:int) -> int =
  op==14 ? type6_ints_len(a) :
  op==15 ? type6_ints_get(a,b,c) :
  op==16 ? type6_ints_concat(a,b) :
  op==17 ? type6_ints_set(a,b,c) : 0;

/// Computes unified-type-graph-6stage tg extended.
fn tg_extended(op:int,a:int,b:int,c:int) -> int =
  op==20 ? (tg6_valid(a) && b>=0 ? a : 0) :
  op==21 ? (tg6_valid(a) && tg6_valid(b) ? b : 0) :
  op==22 ? ((a==1 || a==2 || tg_valid_struct(a)) && b==c && tg6_valid(b) ? b : 0) :
  op==23 ? (tg6_valid(a) && a==b && tg6_valid(c) ? c : 0) :
  op==24 ? (tg_valid_struct(a) && tg6_valid(b) && tg6_valid(c) ? a : 0) :
  op==25 ? (tg_valid_struct(a) && (b==0 || b==1) && tg6_valid(c) ? c : 0) : 0;

/// Computes unified-type-graph-6stage tg6 rule.
fn tg6_rule(op:int,a:int,b:int,c:int) -> int =
  op<=6 ? tg6_numeric(op,a,b) :
  op<=9 ? tg6_branch(op,a,b,c) :
  op<=13 ? tg6_text(op,a,b,c) :
  op<=17 ? tg6_collection(op,a,b,c) :
  op==18 ? tg6_same(a,b) :
  op==19 ? ((a==b || a==c) && tg6_valid(a) ? a : 0) :
  tg_extended(op,a,b,c);

/// Updates state for unified-type-graph-6stage tg6 push.
fn tg6_push(s:ints,n:int,id:int) -> ints =
  let depth=ints_get(s,2,0)+1,at=tg6_frame(n,depth) in
  id<1 || id>n || depth>n ? ints_set(ints_set(s,0,4),4,id) :
  ints_set(ints_set(ints_set(ints_set(s,2,depth),tg6_address(id),1),at,id),at+1,0);

/// Updates state for unified-type-graph-6stage tg6 finalize.
fn tg6_finish(s:ints,id:int,op:int,value:int) -> ints =
  value==0 ? ints_set(ints_set(s,0,2),4,id) :
  let prev_cnt=ints_get(s,5,0),
      new_cnt=(op==1 || op==20 || op==24) ? prev_cnt+1 : prev_cnt,
      prev_dig=ints_get(s,6,0),
      h1=prev_dig*3 + id*7 + value,
      h2=h1>=1000000000 ? h1-1000000000 : h1,
      new_dig=h2>=500000000 ? h2-500000000 : h2 in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    tg6_address(id),2),tg6_address(id)+1,value),
    2,ints_get(s,2,0)-1),3,ints_get(s,3,0)+1),5,new_cnt),6,new_dig);

/// Updates state for unified-type-graph-6stage tg6 root.
fn tg6_root(s:ints,n:int) -> ints =
  let i=ints_get(s,1,1) in
  i>n ? ints_set(s,0,1) :
  tg6_colour(s,i)==2 ? ints_set(s,1,i+1) : tg6_push(s,n,i);

/// Updates state for unified-type-graph-6stage tg6 operand.
fn tg6_operand(s:ints,n:int,id:int,child:int,at:int,phase:int) -> ints =
  child<1 || child>n ? ints_set(ints_set(s,0,4),4,id) :
  tg6_colour(s,child)==1 ? ints_set(ints_set(s,0,3),4,child) :
  tg6_colour(s,child)==2 ? ints_set(s,at+1,phase+1) :
  tg6_push(s,n,child);

/// Computes updated state for unified-type-graph-6stage tg6 evaluate.
fn tg6_evaluate(s:ints,g:ints,id:int,op:int) -> ints =
  let a = (op==1 || op==20 || op==24) ? tg6_fact(g,id,1) : tg6_value(s,tg6_fact(g,id,1)),
      b = (op==20 || op==25) ? tg6_fact(g,id,2) : tg6_value(s,tg6_fact(g,id,2)),
      c = tg6_value(s,tg6_fact(g,id,3)) in
  tg6_finish(s,id,op,tg6_rule(op,a,b,c));

/// Computes updated state for unified-type-graph-6stage tg6 active.
fn tg6_active(s:ints,g:ints,n:int,depth:int) -> ints =
  let at=tg6_frame(n,depth),id=ints_get(s,at,0),phase=ints_get(s,at+1,0),
      op=tg6_fact(g,id,0),arity=tg6_arity(op) in
  arity<0 || phase<0 || phase>arity ? ints_set(ints_set(s,0,4),4,id) :
  phase<arity ? tg6_operand(s,n,id,tg6_fact(g,id,tg_dep_slot(op,phase)),at,phase) :
  tg6_evaluate(s,g,id,op);

/// Computes updated state for unified-type-graph-6stage tg6 step.
fn tg6_step(s:ints,index:int,g:ints,n:int) -> ints =
  let d=ints_get(s,2,0) in
  ints_get(s,0,4)!=0 ? s :
  d<0 || d>n ? ints_set(ints_set(s,0,4),4,0) :
  d==0 ? tg6_root(s,n) : tg6_active(s,g,n,d);


/// Updates state for unified-type-graph-6stage tg solve unified.
fn tg_solve_unified(work:ints,graph:ints,n:int) -> ints =
  n<0 || ints_len(graph)!=4*n || ints_len(work)<tg6_capacity(n) ? ints_set(ints_set(work,0,4),4,0) :
  iterate(tg6_step,10*(n+1),
    ints_set(iterate(arena_zero,ints_len(work),work),1,1),graph,n);
