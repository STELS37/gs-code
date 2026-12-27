// GS-owned Boolean decomposition for gs-code/linear-refutation-v2.
// Shares lr_* inference rules from linear-refutation.gs; never searches for a proof.
// Input v1: [1,width,nodes,edges,bools,root,atoms,branches,steps,maxRows,budget,0],
// then 4-cell topological nodes, child indices, affine atoms (coefficients,constant),
// 4-cell branch descriptors [stepStart,stepCount,contradiction,0], and 4-cell steps.
// Node kinds: 0 literal, 1 Boolean name, 2 affine <=0, 3 and, 4 or, 5 not.
// Gate payload [edgeStart,length,0], not payload [child,0,0], leaf [value,0,0].
// The native checker validates the entire frame. Packing is not proof authority.
//
// Workspace starts with the existing six lr_* scratch cells and one row arena.
// Metadata follows at m=6+maxRows*(width+1). All following regions are linear
// in the input DAG, not the number of Boolean branches. Facts and choices use
// reversible trails; only the live path is retained. Repeated negations share
// one normalized signed node and alternatives share predecessor links.
// Status 1 is authority ONLY after the complete traversal and exact certificate
// consumption. Status 2 invalid, 3 range, 4 capacity, 5 budget are not proofs.

/// Implements lf node.
fn lf_node(input:ints,id:int,slot:int)->int = ints_get(input,12+4*id+slot,-1);
/// Implements lf edge base.
fn lf_edge_base(n:int)->int = 12+4*n;
/// Implements lf atom base.
fn lf_atom_base(n:int,e:int)->int = 12+4*n+e;
/// Implements lf branch base.
fn lf_branch_base(n:int,e:int,k:int,w:int)->int = lf_atom_base(n,e)+k*(w+1);
/// Implements lf trace base.
fn lf_trace_base(n:int,e:int,k:int,w:int,c:int)->int = lf_branch_base(n,e,k,w)+4*c;
/// Implements lf norm base.
fn lf_norm_base(m:int)->int = m+32;
/// Implements lf facts base.
fn lf_facts_base(m:int,n:int)->int = m+32+n;
/// Implements lf fact trail.
fn lf_fact_trail(m:int,n:int)->int = m+32+2*n;
/// Implements lf bools base.
fn lf_bools_base(m:int,n:int)->int = m+32+3*n;
/// Implements lf bool trail.
fn lf_bool_trail(m:int,n:int,b:int)->int = m+32+3*n+b;
/// Implements lf pending base.
fn lf_pending_base(m:int,n:int,b:int)->int = m+32+3*n+2*b;
/// Implements lf choices base.
fn lf_choices_base(m:int,n:int,b:int,e:int)->int = lf_pending_base(m,n,b)+e+1;
/// Implements lf undo base.
fn lf_undo_base(m:int,n:int,b:int,e:int)->int = lf_choices_base(m,n,b,e)+n;
/// Implements lf frames base.
fn lf_frames_base(m:int,n:int,b:int,e:int)->int = lf_undo_base(m,n,b,e)+6*n;
/// Implements lf links base.
fn lf_links_base(m:int,n:int,b:int,e:int)->int = lf_frames_base(m,n,b,e)+7*n;
/// Implements lf cells.
fn lf_cells(m:int,n:int,b:int,e:int)->int = lf_links_base(m,n,b,e)+e;
/// Implements lf phase.
fn lf_phase(s:ints,m:int)->int = ints_get(s,m,4);
/// Implements lf active.
fn lf_active(s:ints,m:int)->bool = lr_status(s)==1 && lf_phase(s,m)!=4;
/// Implements lf inc.
fn lf_inc(s:ints,at:int)->ints = ints_set(s,at,ints_get(s,at,0)+1);
/// Implements lf dead.
fn lf_dead(s:ints,m:int)->ints = ints_set(lf_inc(s,m+20),m,3);
/// Implements lf signed.
fn lf_signed(s:ints,id:int,positive:bool,m:int)->int =
  let value=ints_get(s,lf_norm_base(m)+id,0) in positive ? value : -value;
/// Implements lf child.
fn lf_child(s:ints,input:ints,ref:int,j:int,m:int,n:int)->int =
  let id=lr_abs(ref)-1 in let start=lf_node(input,id,1) in
  lf_signed(s,ints_get(input,lf_edge_base(n)+start+j,-1),ref>0,m);
/// Implements lf known.
fn lf_known(s:ints,input:ints,ref:int,m:int,n:int)->int =
  let id=lr_abs(ref)-1 in
  let value=lf_node(input,id,0)==0 ? (lf_node(input,id,1)==1 ? 1 : -1) : ints_get(s,lf_facts_base(m,n)+id,0) in
  ref>0 ? value : -value;

// Admission is topological, so every normalization reads a completed child.
/// Implements lf admit edge.
fn lf_admit_edge(s:ints,j:int,input:ints,id:int,start:int,m:int,n:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  let child=ints_get(input,lf_edge_base(n)+start+j,-1) in
  child<0 || child>=id ? ints_set(s,0,2) : lr_charge(s,1,budget);
/// Implements lf admit gate.
fn lf_admit_gate(s:ints,input:ints,id:int,start:int,length:int,m:int,n:int,e:int,budget:int)->ints =
  start!=ints_get(s,m+27,0) || length<0 || start<0 || start>e || length>e-start ? ints_set(s,0,2) :
  ints_set(iterate(lf_admit_edge,length,s,input,id,start,m,n,budget),m+27,start+length);
/// Implements lf admit leaf.
fn lf_admit_leaf(s:ints,input:ints,id:int,kind:int,a:int,m:int,n:int,b:int,k:int)->ints =
  kind==0 ? (a<0 || a>1 ? ints_set(s,0,2) : s) :
  kind==1 ? (a<0 || a>=b || a>ints_get(s,m+29,0) ? ints_set(s,0,2) :
    a==ints_get(s,m+29,0) ? lf_inc(s,m+29) : s) :
  kind==2 ? (a!=ints_get(s,m+28,0) || a>=k ? ints_set(s,0,2) : lf_inc(s,m+28)) :
  kind==5 ? (a<0 || a>=id ? ints_set(s,0,2) :
    ints_set(s,lf_norm_base(m)+id,-ints_get(s,lf_norm_base(m)+a,0))) : ints_set(s,0,2);
/// Implements lf admit node ready.
fn lf_admit_node_ready(s:ints,input:ints,id:int,kind:int,a:int,length:int,m:int,n:int,b:int,e:int,k:int,budget:int)->ints =
  kind==3 || kind==4 ? lf_admit_gate(s,input,id,a,length,m,n,e,budget) :
  length!=0 ? ints_set(s,0,2) : lf_admit_leaf(s,input,id,kind,a,m,n,b,k);
/// Implements lf admit node.
fn lf_admit_node(s:ints,id:int,input:ints,m:int,n:int,b:int,e:int,k:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  lf_node(input,id,3)!=0 ? ints_set(s,0,2) :
  lf_admit_node_ready(ints_set(lr_charge(s,1,budget),lf_norm_base(m)+id,id+1),input,id,
    lf_node(input,id,0),lf_node(input,id,1),lf_node(input,id,2),m,n,b,e,k,budget);
/// Implements lf admit coefficient.
fn lf_admit_coefficient(s:ints,i:int,input:ints,base:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  !lr_bounded(ints_get(input,base+i,-2147483648)) ? ints_set(s,0,3) : lr_charge(s,1,budget);
/// Implements lf admit branch.
fn lf_admit_branch(s:ints,i:int,input:ints,base:int,total:int,m:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  let at=base+4*i in let offset=ints_get(input,at,-1) in let count=ints_get(input,at+1,-1) in
  let contradiction=ints_get(input,at+2,-1) in
  offset!=ints_get(s,m+30,0) || offset<0 || offset>total || count<0 || count>total-offset ||
  contradiction<0 || contradiction>=65536 || ints_get(input,at+3,-1)!=0 ? ints_set(s,0,2) :
  ints_set(lr_charge(s,1,budget),m+30,offset+count);

/// Implements lf push pending.
fn lf_push_pending(s:ints,ref:int,m:int,n:int,b:int,e:int)->ints =
  lr_status(s)!=1 ? s :
  let count=ints_get(s,m+4,0) in
  count<0 || count>=e+1 || ref==0 || lr_abs(ref)>n ? ints_set(s,0,4) :
  ints_set(ints_set(s,lf_pending_base(m,n,b)+count,ref),m+4,count+1);
/// Implements lf push child.
fn lf_push_child(s:ints,j:int,input:ints,ref:int,m:int,n:int,b:int,e:int)->ints =
  lr_status(s)!=1 ? s : lf_push_pending(s,lf_child(s,input,ref,j,m,n),m,n,b,e);
/// Implements lf push choice.
fn lf_push_choice(s:ints,ref:int,m:int,n:int,b:int,e:int)->ints =
  lr_status(s)!=1 ? s :
  let count=ints_get(s,m+5,0) in let undo=ints_get(s,m+6,0) in
  count<0 || count>=n || undo<0 || undo>=2*n ? ints_set(s,0,4) :
  let at=lf_undo_base(m,n,b,e)+3*undo in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,at,0),at+1,count),at+2,ref),
    lf_choices_base(m,n,b,e)+count,ref),m+5,count+1),m+6,undo+1);
/// Implements lf shift left.
fn lf_shift_left(s:ints,j:int,base:int,index:int)->ints =
  ints_set(s,base+index+j,ints_get(s,base+index+j+1,0));
/// Implements lf shift right.
fn lf_shift_right(s:ints,j:int,base:int,count:int)->ints =
  ints_set(s,base+count-j,ints_get(s,base+count-j-1,0));
/// Implements lf remove done.
fn lf_remove_done(s:ints,index:int,value:int,count:int,undo:int,m:int,n:int,b:int,e:int)->ints =
  let at=lf_undo_base(m,n,b,e)+3*undo in
  ints_set(ints_set(ints_set(ints_set(ints_set(s,at,1),at+1,index),at+2,value),m+5,count-1),m+6,undo+1);
/// Implements lf remove choice.
fn lf_remove_choice(s:ints,index:int,m:int,n:int,b:int,e:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  let count=ints_get(s,m+5,0) in let undo=ints_get(s,m+6,0) in
  index<0 || index>=count || undo>=2*n ? ints_set(s,0,4) :
  lf_remove_done(iterate(lf_shift_left,count-index-1,lr_charge(s,count-index,budget),
    lf_choices_base(m,n,b,e),index),index,ints_get(s,lf_choices_base(m,n,b,e)+index,0),count,undo,m,n,b,e);

/// Implements lf add bool.
fn lf_add_bool(s:ints,key:int,sign:int,m:int,n:int,b:int)->ints =
  let value=ints_get(s,lf_bools_base(m,n)+key,0) in
  value!=0 ? (value==sign ? s : lf_dead(s,m)) :
  let count=ints_get(s,m+2,0) in
  count>=b ? ints_set(s,0,4) :
  ints_set(ints_set(ints_set(s,lf_bools_base(m,n)+key,sign),lf_bool_trail(m,n,b)+count,key),m+2,count+1);
/// Implements lf row cell.
fn lf_row_cell(s:ints,j:int,input:ints,source:int,row:int,w:int,positive:bool)->ints =
  lr_status(s)!=1 ? s :
  let value=ints_get(input,source+j,0) in
  lr_store(s,6+row*(w+1)+j,positive ? (j==w ? -value : value) : (j==w ? value-1 : -value));
/// Implements lf add row.
fn lf_add_row(s:ints,input:ints,atom:int,positive:bool,m:int,n:int,e:int,w:int,maxRows:int,budget:int)->ints =
  let row=ints_get(s,m+3,0) in
  row<0 || row>=maxRows ? ints_set(s,0,4) :
  ints_set(iterate(lf_row_cell,w+1,lr_charge(s,w+1,budget),input,
    lf_atom_base(n,e)+atom*(w+1),row,w,positive),m+3,row+1);
/// Implements lf apply kind.
fn lf_apply_kind(s:ints,input:ints,ref:int,id:int,kind:int,m:int,n:int,b:int,e:int,w:int,maxRows:int,budget:int)->ints =
  kind==0 ? ((lf_node(input,id,1)==1)==(ref>0) ? s : lf_dead(s,m)) :
  kind==1 ? lf_add_bool(s,lf_node(input,id,1),ref>0 ? 1 : -1,m,n,b) :
  kind==2 ? lf_add_row(s,input,lf_node(input,id,1),ref>0,m,n,e,w,maxRows,budget) :
  kind==3 || kind==4 ? ((kind==3)==(ref>0) ?
    iterate(lf_push_child,lf_node(input,id,2),s,input,ref,m,n,b,e) : lf_push_choice(s,ref,m,n,b,e)) : ints_set(s,0,2);
/// Implements lf record fact.
fn lf_record_fact(s:ints,id:int,sign:int,m:int,n:int)->ints =
  let count=ints_get(s,m+1,0) in
  count>=n ? ints_set(s,0,4) :
  ints_set(ints_set(ints_set(lf_inc(s,m+17),lf_facts_base(m,n)+id,sign),lf_fact_trail(m,n)+count,id),m+1,count+1);
/// Implements lf apply.
fn lf_apply(s:ints,input:ints,ref:int,m:int,n:int,b:int,e:int,w:int,maxRows:int,budget:int)->ints =
  let id=lr_abs(ref)-1 in let sign=ref>0 ? 1 : -1 in
  let fact=ints_get(s,lf_facts_base(m,n)+id,0) in
  fact!=0 ? (fact==sign ? s : lf_dead(s,m)) :
  lf_apply_kind(lf_record_fact(s,id,sign,m,n),input,ref,id,lf_node(input,id,0),m,n,b,e,w,maxRows,budget);
/// Implements lf scan start.
fn lf_scan_start(s:ints,m:int)->ints =
  ints_set(ints_set(ints_set(ints_set(s,m,1),m+8,ints_get(s,m+5,0)-1),m+9,-1),m+10,32769);
/// Implements lf pending.
fn lf_pending(s:ints,input:ints,m:int,n:int,b:int,e:int,w:int,maxRows:int,budget:int)->ints =
  let count=ints_get(s,m+4,0) in
  count==0 ? lf_scan_start(s,m) :
  lf_apply(ints_set(s,m+4,count-1),input,ints_get(s,lf_pending_base(m,n,b)+count-1,0),m,n,b,e,w,maxRows,budget);

// Choice inspection deliberately consults node facts, not Boolean-name aliases,
// exactly as canonical linearBranches; aliases are checked when a fact is applied.
/// Implements lf inspect child.
fn lf_inspect_child(s:ints,j:int,input:ints,ref:int,m:int,n:int,budget:int)->ints =
  lr_status(s)!=1 || ints_get(s,m+26,0)==1 ? s :
  let child=lf_child(s,input,ref,j,m,n) in let value=lf_known(s,input,child,m,n) in
  value==1 ? ints_set(lr_charge(s,1,budget),m+26,1) :
  value==0 ? ints_set(lf_inc(lr_charge(s,1,budget),m+24),m+25,child) : lr_charge(s,1,budget);
/// Implements lf inspect.
fn lf_inspect(s:ints,input:ints,ref:int,m:int,n:int,budget:int)->ints =
  iterate(lf_inspect_child,lf_node(input,lr_abs(ref)-1,2),
    ints_set(ints_set(ints_set(s,m+24,0),m+25,0),m+26,0),input,ref,m,n,budget);
/// Implements lf scan satisfied.
fn lf_scan_satisfied(s:ints,index:int,m:int)->ints =
  let selected=ints_get(s,m+9,-1) in
  ints_set(ints_set(s,m+9,selected>index ? selected-1 : selected),m+8,index-1);
/// Implements lf scan unit.
fn lf_scan_unit(s:ints,ref:int,m:int,n:int,b:int,e:int)->ints =
  ints_set(lf_push_pending(lf_inc(s,m+19),ref,m,n,b,e),m,0);
/// Implements lf scan candidate.
fn lf_scan_candidate(s:ints,index:int,count:int,m:int)->ints =
  ints_get(s,m+9,-1)<0 || count<ints_get(s,m+10,32769) ?
    ints_set(ints_set(ints_set(s,m+9,index),m+10,count),m+8,index-1) : ints_set(s,m+8,index-1);
/// Implements lf scan inspected.
fn lf_scan_inspected(s:ints,index:int,m:int,n:int,b:int,e:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  ints_get(s,m+26,0)==1 ? lf_scan_satisfied(lf_remove_choice(s,index,m,n,b,e,budget),index,m) :
  ints_get(s,m+24,0)==0 ? lf_dead(s,m) :
  ints_get(s,m+24,0)==1 ? lf_scan_unit(lf_remove_choice(s,index,m,n,b,e,budget),ints_get(s,m+25,0),m,n,b,e) :
  lf_scan_candidate(s,index,ints_get(s,m+24,0),m);

// Each selected gate owns its original edge interval. A predecessor list is
// computed once against the base facts and reused across all sibling branches.
/// Implements lf link alternative.
fn lf_link_alternative(s:ints,j:int,input:ints,ref:int,start:int,m:int,n:int,b:int,e:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  lf_known(s,input,lf_child(s,input,ref,j,m,n),m,n)!=0 ? lr_charge(s,1,budget) :
  ints_set(ints_set(lr_charge(s,1,budget),lf_links_base(m,n,b,e)+start+j,ints_get(s,m+24,-1)),m+24,j);
/// Implements lf frame ready.
fn lf_frame_ready(s:ints,ref:int,m:int,n:int,b:int,e:int)->ints =
  lr_status(s)!=1 ? s :
  let depth=ints_get(s,m+7,0) in
  depth>=n ? ints_set(s,0,4) :
  let at=lf_frames_base(m,n,b,e)+7*depth in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(lf_inc(s,m+18),
    at,ints_get(s,m+1,0)),at+1,ints_get(s,m+2,0)),at+2,ints_get(s,m+3,0)),at+3,ints_get(s,m+6,0)),
    at+4,ref),at+5,ints_get(s,m+24,-1)),m+7,depth+1),m+16,depth+1>ints_get(s,m+16,0) ? depth+1 : ints_get(s,m+16,0)),m,3);
/// Implements lf split ready.
fn lf_split_ready(s:ints,input:ints,ref:int,m:int,n:int,b:int,e:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  lf_frame_ready(iterate(lf_link_alternative,lf_node(input,lr_abs(ref)-1,2),ints_set(s,m+24,-1),
    input,ref,lf_node(input,lr_abs(ref)-1,1),m,n,b,e,budget),ref,m,n,b,e);
/// Implements lf split.
fn lf_split(s:ints,input:ints,index:int,m:int,n:int,b:int,e:int,budget:int)->ints =
  lf_split_ready(lf_remove_choice(s,index,m,n,b,e,budget),input,ints_get(s,lf_choices_base(m,n,b,e)+index,0),m,n,b,e,budget);
/// Implements lf scan.
fn lf_scan(s:ints,input:ints,m:int,n:int,b:int,e:int,budget:int)->ints =
  let index=ints_get(s,m+8,-1) in
  index>=0 ? lf_scan_inspected(lf_inspect(s,input,ints_get(s,lf_choices_base(m,n,b,e)+index,0),m,n,budget),index,m,n,b,e,budget) :
  ints_get(s,m+9,-1)<0 ? ints_set(s,m,2) : lf_split(s,input,ints_get(s,m+9,-1),m,n,b,e,budget);

/// Implements lf restore fact.
fn lf_restore_fact(s:ints,j:int,count:int,m:int,n:int)->ints =
  ints_set(s,lf_facts_base(m,n)+ints_get(s,lf_fact_trail(m,n)+count-1-j,-1),0);
/// Implements lf restore bool.
fn lf_restore_bool(s:ints,j:int,count:int,m:int,n:int,b:int)->ints =
  ints_set(s,lf_bools_base(m,n)+ints_get(s,lf_bool_trail(m,n,b)+count-1-j,-1),0);
/// Implements lf restore insert done.
fn lf_restore_insert_done(s:ints,index:int,value:int,count:int,undo:int,m:int,n:int,b:int,e:int)->ints =
  ints_set(ints_set(ints_set(s,lf_choices_base(m,n,b,e)+index,value),m+5,count+1),m+6,undo-1);
/// Implements lf restore choice.
fn lf_restore_choice(s:ints,j:int,m:int,n:int,b:int,e:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  let undo=ints_get(s,m+6,0) in let at=lf_undo_base(m,n,b,e)+3*(undo-1) in
  let kind=ints_get(s,at,-1) in let index=ints_get(s,at+1,-1) in let value=ints_get(s,at+2,0) in
  let count=ints_get(s,m+5,0) in
  kind==0 ? ints_set(ints_set(lr_charge(s,1,budget),m+5,count-1),m+6,undo-1) :
  kind!=1 || index<0 || index>count || count>=n ? ints_set(s,0,2) :
  lf_restore_insert_done(iterate(lf_shift_right,count-index,lr_charge(s,count-index+1,budget),
    lf_choices_base(m,n,b,e),count),index,value,count,undo,m,n,b,e);
/// Implements lf restore finish.
fn lf_restore_finish(s:ints,facts:int,bools:int,rows:int,m:int)->ints =
  ints_set(ints_set(ints_set(ints_set(s,m+1,facts),m+2,bools),m+3,rows),m+4,0);
/// Implements lf restore.
fn lf_restore(s:ints,frame:int,m:int,n:int,b:int,e:int,budget:int)->ints =
  let facts=ints_get(s,frame,0) in let bools=ints_get(s,frame+1,0) in
  let rows=ints_get(s,frame+2,0) in let undo=ints_get(s,frame+3,0) in
  lf_restore_finish(iterate(lf_restore_choice,ints_get(s,m+6,0)-undo,
    iterate(lf_restore_bool,ints_get(s,m+2,0)-bools,
      iterate(lf_restore_fact,ints_get(s,m+1,0)-facts,
        lr_charge(s,ints_get(s,m+1,0)-facts+ints_get(s,m+2,0)-bools,budget),ints_get(s,m+1,0),m,n),
      ints_get(s,m+2,0),m,n,b),m,n,b,e,budget),facts,bools,rows,m);
/// Implements lf next branch.
fn lf_next_branch(s:ints,input:ints,frame:int,m:int,n:int,b:int,e:int)->ints =
  lr_status(s)!=1 ? s :
  let ref=ints_get(s,frame+4,0) in let cursor=ints_get(s,frame+5,-1) in
  cursor<0 ? ints_set(s,m+7,ints_get(s,m+7,0)-1) :
  ints_set(lf_push_pending(ints_set(s,frame+5,
    ints_get(s,lf_links_base(m,n,b,e)+lf_node(input,lr_abs(ref)-1,1)+cursor,-1)),
    lf_child(s,input,ref,cursor,m,n),m,n,b,e),m,0);
/// Implements lf backtrack.
fn lf_backtrack(s:ints,input:ints,m:int,n:int,b:int,e:int,budget:int)->ints =
  let depth=ints_get(s,m+7,0) in
  depth==0 ? ints_set(s,m,4) :
  let frame=lf_frames_base(m,n,b,e)+7*(depth-1) in
  lf_next_branch(lf_restore(s,frame,m,n,b,e,budget),input,frame,m,n,b,e);

/// Implements lf derive.
fn lf_derive(s:ints,i:int,input:ints,at:int,w:int,initial:int,budget:int)->ints =
  lr_derive_at(s,i,input,at+4*i,w,initial,budget);
/// Implements lf leaf finish.
fn lf_leaf_finish(s:ints,m:int,steps:int)->ints =
  lr_status(s)!=1 ? s :
  ints_set(ints_set(ints_set(lf_inc(s,m+11),m+12,ints_get(s,m+12,0)+steps),1,0),m,3);
/// Implements lf leaf ready.
fn lf_leaf_ready(s:ints,input:ints,descriptor:int,trace:int,m:int,w:int,maxRows:int,budget:int)->ints =
  let initial=ints_get(s,m+3,0) in let steps=ints_get(input,descriptor+1,0) in
  let contradiction=ints_get(input,descriptor+2,-1) in
  initial+steps>maxRows ? ints_set(s,0,4) :
  contradiction<0 || contradiction>=initial+steps ? ints_set(s,0,2) :
  lf_leaf_finish(lr_contradiction(iterate(lf_derive,steps,ints_set(s,1,0),input,
    trace+4*ints_get(input,descriptor,0),w,initial,budget),contradiction,w,budget),m,steps);
/// Implements lf leaf.
fn lf_leaf(s:ints,input:ints,m:int,n:int,e:int,w:int,k:int,c:int,maxRows:int,budget:int)->ints =
  let branch=ints_get(s,m+11,0) in
  branch>=c ? ints_set(s,0,2) : lf_leaf_ready(s,input,lf_branch_base(n,e,k,w)+4*branch,
    lf_trace_base(n,e,k,w,c),m,w,maxRows,budget);
/// Implements lf step ready.
fn lf_step_ready(s:ints,input:ints,m:int,n:int,b:int,e:int,w:int,k:int,c:int,maxRows:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  lf_phase(s,m)==0 ? lf_pending(s,input,m,n,b,e,w,maxRows,budget) :
  lf_phase(s,m)==1 ? lf_scan(s,input,m,n,b,e,budget) :
  lf_phase(s,m)==2 ? lf_leaf(s,input,m,n,e,w,k,c,maxRows,budget) :
  lf_phase(s,m)==3 ? lf_backtrack(s,input,m,n,b,e,budget) : ints_set(s,0,2);
/// Implements lf step.
fn lf_step(s:ints,i:int,input:ints,m:int,n:int,b:int,e:int,w:int,k:int,c:int,maxRows:int,budget:int)->ints =
  !lf_active(s,m) ? s : lf_step_ready(lr_charge(s,1,budget),input,m,n,b,e,w,k,c,maxRows,budget);
// Hierarchical bounded iteration avoids a full budget of idle steps after a
// verdict without requiring a new while primitive or a compiler optimization.
/// Implements lf block.
fn lf_block(s:ints,i:int,input:ints,m:int,n:int,b:int,e:int,w:int,k:int,c:int,maxRows:int,budget:int)->ints =
  !lf_active(s,m) ? s : iterate(lf_step,32,s,input,m,n,b,e,w,k,c,maxRows,budget);
/// Implements lf page.
fn lf_page(s:ints,i:int,input:ints,m:int,n:int,b:int,e:int,w:int,k:int,c:int,maxRows:int,budget:int)->ints =
  !lf_active(s,m) ? s : iterate(lf_block,32,s,input,m,n,b,e,w,k,c,maxRows,budget);
/// Implements lf chunk.
fn lf_chunk(s:ints,i:int,input:ints,m:int,n:int,b:int,e:int,w:int,k:int,c:int,maxRows:int,budget:int)->ints =
  !lf_active(s,m) ? s : iterate(lf_page,32,s,input,m,n,b,e,w,k,c,maxRows,budget);
/// Implements lf final status.
fn lf_final_status(s:ints,m:int,c:int)->ints =
  lr_status(s)!=1 ? s : lf_phase(s,m)!=4 ? ints_set(s,0,5) :
  ints_get(s,m+11,0)!=c ? ints_set(s,0,2) : s;
/// Implements lf final.
fn lf_final(s:ints,m:int,c:int)->ints =
  ints_set(lf_final_status(s,m,c),1,ints_get(s,m+12,0)+ints_get(s,1,0));
/// Implements lf run.
fn lf_run(s:ints,input:ints,m:int,n:int,b:int,e:int,w:int,k:int,c:int,maxRows:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  lf_final(iterate(lf_chunk,64,lf_push_pending(s,lf_signed(s,ints_get(input,5,-1),true,m),m,n,b,e),
    input,m,n,b,e,w,k,c,maxRows,budget),m,c);
/// Implements lf admission done.
fn lf_admission_done(s:ints,input:ints,m:int,n:int,b:int,e:int,w:int,k:int,c:int,t:int,maxRows:int,budget:int)->ints =
  lr_status(s)!=1 ? s :
  ints_get(s,m+27,0)!=e || ints_get(s,m+28,0)!=k || ints_get(s,m+29,0)!=b || ints_get(s,m+30,0)!=t ? ints_set(s,0,2) :
  lf_run(s,input,m,n,b,e,w,k,c,maxRows,budget);
/// Implements lf initialize.
fn lf_initialize(s:ints,m:int,n:int,b:int,budget:int)->ints =
  lr_charge(iterate(arena_zero_at,b,iterate(arena_zero_at,n,iterate(arena_zero_at,32,lr_init(s),m),lf_facts_base(m,n)),
    lf_bools_base(m,n)),32+n+b,budget);
/// Implements lf admit.
fn lf_admit(s:ints,input:ints,m:int,n:int,b:int,e:int,w:int,k:int,c:int,t:int,maxRows:int,budget:int)->ints =
  lf_admission_done(iterate(lf_admit_branch,c,
    iterate(lf_admit_coefficient,k*(w+1),
      iterate(lf_admit_node,n,lf_initialize(s,m,n,b,budget),input,m,n,b,e,k,budget),
      input,lf_atom_base(n,e),budget),input,lf_branch_base(n,e,k,w),t,m,budget),
    input,m,n,b,e,w,k,c,t,maxRows,budget);
/// Implements lf geometry.
fn lf_geometry(s:ints,input:ints,n:int,b:int,e:int,w:int,k:int,c:int,t:int,maxRows:int,budget:int)->ints =
  let m=6+maxRows*(w+1) in
  k*(w+1)>262144 || maxRows*(w+1)>262144 || ints_len(s)<lf_cells(m,n,b,e) ? ints_set(lr_init(s),0,4) :
  ints_len(input)!=lf_trace_base(n,e,k,w,c)+4*t || ints_get(input,5,-1)!=n-1 || ints_get(input,11,-1)!=0 ? ints_set(lr_init(s),0,2) :
  lf_admit(s,input,m,n,b,e,w,k,c,t,maxRows,budget);
/// Implements lf dimensions.
fn lf_dimensions(s:ints,input:ints,n:int,b:int,e:int,w:int,k:int,c:int,t:int,maxRows:int,budget:int)->ints =
  n<1 || n>4096 || b<0 || b>n || e<0 || e>32768 || w<0 || w>1024 || k<0 || k>n ||
  c<0 || c>65536 || t<0 || t>65536 || maxRows<0 || maxRows>65536 || budget<0 || budget>2000000 ? ints_set(lr_init(s),0,2) :
  lf_geometry(s,input,n,b,e,w,k,c,t,maxRows,budget);
/// Implements linear formula refutation.
fn linear_formula_refutation(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<6 ? ints_set(s,0,4) :
  ints_len(input)<12 || ints_get(input,0,-1)!=1 ? ints_set(lr_init(s),0,2) :
  lf_dimensions(s,input,ints_get(input,2,-1),ints_get(input,4,-1),ints_get(input,3,-1),ints_get(input,1,-1),
    ints_get(input,6,-1),ints_get(input,7,-1),ints_get(input,8,-1),ints_get(input,9,-1),ints_get(input,10,-1));
/// Implements linear formula refutation reply.
fn linear_formula_refutation_reply(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = lr_reply_finish(linear_formula_refutation(s,input));

// Stage 2.2: Overflow-safe expression-inside-comparison (interval-bound / linear-sum rewrite).
/// Implements lf i64 max.
fn lf_i64_max() -> int = 9223372036854775807;
/// Implements lf i64 min.
fn lf_i64_min() -> int = 0 - 9223372036854775807 - 1;
/// Implements lf i64 add safe.
fn lf_i64_add_safe(a:int,b:int) -> bool
  = (b>0 && a>lf_i64_max()-b) ? false :
    (b<0 && a<lf_i64_min()-b) ? false : true;
/// Implements lf i64 sub safe.
fn lf_i64_sub_safe(a:int,b:int) -> bool
  = (b<0 && a>lf_i64_max()+b) ? false :
    (b>0 && a<lf_i64_min()+b) ? false : true;
/// Implements lf rewrite add gt mode.
fn lf_rewrite_add_gt_mode(a:int,b:int,c:int) -> int
  = lf_i64_add_safe(a,b) ? 1 :
    lf_i64_sub_safe(c,a) ? 2 :
    lf_i64_sub_safe(c,b) ? 3 : 0;
/// Implements lf cmp add gt.
fn lf_cmp_add_gt(a:int,b:int,c:int) -> int
  = let m=lf_rewrite_add_gt_mode(a,b,c) in
    m==1 ? (a+b>c ? 1 : 0) :
    m==2 ? (b>c-a ? 1 : 0) :
    m==3 ? (a>c-b ? 1 : 0) : 2;
