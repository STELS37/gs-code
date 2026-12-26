fn sv_concat_shift(s:ints,n:int,a:int,b:int,index:int,test:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_concat_safe(sv_pick(s,n,test,index,ints_get(s,10,0)),n,a,b,index,test);

fn sv_concat_test(s:ints,n:int,a:int,b:int,index:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let test=ints_get(s,10,0) in
    sv_op(s,test)==18 ? sv_read_branch(s,n,test,a,index,b,index) :
    sv_concat_shift(sv_arithmetic(s,n,4,index,length),n,a,b,index,test);

fn sv_read_concat(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=sv_fact(s,vw,1),b=sv_fact(s,vw,2),length=sv_length(s,a) in
    sv_concat_test(sv_compare(s,n,7,index,length),n,a,b,index,length);

fn sv_region(s:ints,n:int,op:int,pointer:int,count:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = op==44 ? sv_sequence_row(s,n,44,pointer,count,0,count,0,0,sl_row_limit()+1) :
    sv_typed_view(s,n,45,pointer,count,0,3,count,0,0,sl_row_limit()+1);

fn sv_region_element(s:ints,n:int,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,fallback)!=1 ? arena_set2(s,0,2,7,vw) :
    sv_finish_value(sv_row(s,n,sv_op(s,vw)==44 ? 42 : 43,
      sv_fact(s,vw,1),sv_length(s,vw),index,fallback,0,0),n);

// A text slice is another immutable coordinate view. Clamp both ends
// before subtraction. An invalid demand receives the original fallback;
// the translated index is formed only from a bounded relative index.
fn sv_clamp_high(s:ints,n:int,value:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_pick(s,n,ints_get(s,10,0),length,value);

fn sv_clamp_value(s:ints,n:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_clamp_high(sv_compare(s,n,9,ints_get(s,10,0),length),n,ints_get(s,10,0),length);

fn sv_clamp_low(s:ints,n:int,index:int,zero:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_clamp_value(sv_pick(s,n,ints_get(s,10,0),zero,index),n,length);

fn sv_clamp_zero(s:ints,n:int,index:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_clamp_low(sv_compare(s,n,7,index,ints_get(s,10,0)),n,index,ints_get(s,10,0),length);

fn sv_clamp(s:ints,n:int,index:int,length:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_clamp_zero(sv_number(s,n,0),n,index,length);

fn sv_slice_row(s:ints,n:int,base:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_typed_view(s,n,49,base,start,0,3,ints_get(s,10,0),
    sv_uniform(s,base),sv_sample(s,base),sv_bound(s,base));

fn sv_slice_length(s:ints,n:int,base:int,start:int,delta:int,zero:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_row(sv_pick(s,n,ints_get(s,10,0),zero,delta),n,base,start);

fn sv_slice_zero(s:ints,n:int,base:int,start:int,delta:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_length(sv_compare(s,n,7,delta,ints_get(s,10,0)),n,
    base,start,delta,ints_get(s,10,0));

fn sv_slice_delta(s:ints,n:int,base:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_zero(sv_number(s,n,0),n,base,start,ints_get(s,10,0));

fn sv_slice_end(s:ints,n:int,base:int,start:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_delta(sv_arithmetic(s,n,4,ints_get(s,10,0),start),n,base,start);

fn sv_slice_start(s:ints,n:int,base:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_end(sv_clamp(s,n,to,sv_length(s,base)),n,base,ints_get(s,10,0));

fn sv_slice(s:ints,n:int,base:int,from:int,to:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,base)!=3 || sa_row_type(s,from)!=1 || sa_row_type(s,to)!=1 ?
    arena_set2(s,0,2,7,base) : sv_slice_start(sv_clamp(s,n,from,sv_length(s,base)),n,base,to);

fn sv_slice_read_shifted(s:ints,n:int,base:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)) in
    sv_request(ints_set(s,at+3,4),n,base,ints_get(s,10,0),ints_get(s,at+2,0));

fn sv_slice_read_final(s:ints,n:int,base:int,valid:int,shifted:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_shifted(sv_pick(s,n,valid,shifted,ints_get(s,10,0)),n,base);

fn sv_slice_read_add(s:ints,n:int,vw:int,valid:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_final(sv_negative_one(s,n),n,sv_fact(s,vw,1),valid,ints_get(s,10,0));

fn sv_slice_read_safe(s:ints,n:int,vw:int,valid:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_add(sv_arithmetic(s,n,3,sv_fact(s,vw,2),ints_get(s,10,0)),n,vw,valid);

fn sv_slice_read_zero(s:ints,n:int,vw:int,index:int,valid:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_safe(sv_pick(s,n,valid,index,ints_get(s,10,0)),n,vw,valid);

fn sv_slice_read_valid(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_op(s,ints_get(s,10,0))==17 ?
    sv_finish_read(s,n,ints_get(s,sv_frame(n,ints_get(s,11,0))+2,0)) :
    sv_slice_read_zero(sv_number(s,n,0),n,vw,index,ints_get(s,10,0));

fn sv_read_slice(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_slice_read_valid(sv_valid_index(s,n,vw,index),n,vw,index);

fn sv_read_open(s:ints,n:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let vw=ints_get(s,frame,0),index=ints_get(s,frame+1,0),
      fallback=ints_get(s,frame+2,0),op=sv_op(s,vw) in
    op==44 || op==45 ? sv_region_element(s,n,vw,index,fallback) :
    op==20 ? sv_finish_read(s,n,fallback) :
    sv_uniform(s,vw)>0 ? sv_read_uniform(s,n,vw,index,fallback) :
    op==21 ? sv_read_append(s,n,vw,index) :
    op==22 ? sv_read_concat(s,n,vw,index) :
    op==23 ? sv_read_update(s,n,vw,index) :
    op==49 ? sv_read_slice(s,n,vw,index) :
    op==24 ? sv_read_branch(s,n,sv_fact(s,vw,1),
      sv_fact(s,vw,2),index,sv_fact(s,vw,3),index) : arena_set2(s,0,2,7,vw);

fn sv_read_step(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let at=sv_frame(n,ints_get(s,11,0)),phase=ints_get(s,at+3,-1),
      returned=ints_get(s,10,0),condition=ints_get(s,at+4,0) in
    ints_get(s,at+8,0)==2 ? sr_equal_step(s,n,at) :
    ints_get(s,at+8,0)>0 ? sv_struct_step(s,n,at,ints_get(s,at+8,0)) :
    phase==0 ? sv_read_open(s,n,at) :
    phase==1 || phase==3 ?
      sv_finish_value(sr_select_value(s,n,condition,ints_get(s,at+5,0),returned),n) :
    phase==2 ? sv_request(ints_set(ints_set(s,at+3,3),at+5,returned),n,
      ints_get(s,at+6,0),ints_get(s,at+7,0),ints_get(s,at+2,0)) :
    phase==4 ? sv_finish_read(s,n,returned) : arena_set2(s,0,2,7,phase);

fn sv_read_started(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,11,0)==0 ? sl_bind_value(s) : s;

fn sv_read_start(s:ints,n:int,vw:int,index:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_started(sv_request(s,n,vw,index,fallback));

// Named products use a compressed persistent binary radix map over
// exact symbol identities. A branch is identified by its dyadic split
// and half extent, not by the order in which its fields were supplied.
// All nodes are ordinary rows in the same immutable exact interner.
fn sr_leaf(s:ints,n:int,label:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_row(s,n,28,label,item,0,5,label,0);

fn sr_half_power(p:int) -> int
  ensures result==(p>=33554432 ? 16777216*xc_digit(p,33554432) :
    p>=131072 ? 65536*xc_digit(p,131072) :
    p>=512 ? 256*xc_digit(p,512) : xc_digit(p,2));

fn sr_split_step(s:ints,i:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let mid=ints_get(s,13,0),half=ints_get(s,14,0),next=sr_half_power(half) in
    (a<mid)==(b<mid) && half>1 ?
      ints_set(ints_set(s,13,a<mid ? mid-next : mid+next),14,next) : s;

fn sr_branch(s:ints,n:int,left:int,right:int,mid:int,half:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_row(s,n,30,left,right,mid,5,mid-half,half);

fn sr_join_done(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let mid=ints_get(s,13,0),half=ints_get(s,14,0),
      x=sv_fact(s,a,5),y=sv_fact(s,b,5) in
    (x<mid)==(y<mid) ? arena_set2(s,0,2,7,a) :
    sr_branch(s,n,x<mid ? a : b,x<mid ? b : a,mid,half);

fn sr_join(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_join_done(iterate(sr_split_step,31,
      ints_set(ints_set(s,13,1073741824),14,1073741824),
      sv_fact(s,a,5),sv_fact(s,b,5)),n,a,b);

fn sr_insert_down(s:ints,n:int,current:int,label:int,depth:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let mid=sv_fact(s,current,3),at=sv_frame(n,depth+1),
      next=sv_fact(s,current,label<mid ? 1 : 2) in
    depth>=31 || next<1 ? arena_set2(s,0,2,7,current) :
    ints_set(ints_set(ints_set(s,at,current),43,next),45,depth+1);

fn sr_insert_turn(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,46,1);

fn sr_insert_open(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let current=ints_get(s,43,0),leaf=ints_get(s,44,0),depth=ints_get(s,45,0),
      label=sv_fact(s,leaf,1),op=sv_op(s,current),
      mid=sv_fact(s,current,3),half=sv_fact(s,current,6) in
    current==0 || op==27 ? sr_insert_turn(ints_set(s,10,leaf)) :
    op==28 && sv_fact(s,current,1)==label ? arena_set2(s,0,2,7,label) :
    op==30 && label>=mid-half && label<mid+half ?
      sr_insert_down(s,n,current,label,depth) :
    op==28 || op==30 ? sr_insert_turn(sr_join(s,n,current,leaf)) : arena_set2(s,0,2,7,current);

fn sr_insert_up(s:ints,n:int,depth:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let parent=ints_get(s,sv_frame(n,depth),0),row=ints_get(s,10,0),
      mid=sv_fact(s,parent,3),half=sv_fact(s,parent,6),
      label=sv_fact(s,ints_get(s,44,0),1) in
    ints_set(sr_branch(s,n,label<mid ? row : sv_fact(s,parent,1),
      label<mid ? sv_fact(s,parent,2) : row,mid,half),45,depth-1);

fn sr_insert_step(s:ints,i:int,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let phase=ints_get(s,46,0),depth=ints_get(s,45,0) in
    ints_get(s,0,2)!=0 || phase==2 ? s :
    phase==0 ? sr_insert_open(s,n) :
    depth==0 ? ints_set(s,46,2) : sr_insert_up(s,n,depth);

fn sr_insert_begin(s:ints,n:int,base:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = iterate(sr_insert_step,65,
      ints_set(ints_set(ints_set(ints_set(s,43,base),44,ints_get(s,10,0)),45,0),46,0),n);

fn sr_insert(s:ints,n:int,base:int,label:int,item:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_row_type(s,item) in
    label<=1 || label>n+1 || !sv_value_type(type) ||
    base!=0 && sa_row_type(s,base)!=5 ? arena_set2(s,0,2,7,label) :
    sr_insert_begin(sr_leaf(s,n,label,item),n,base);

fn sr_lookup_step(row:int,i:int,s:ints,label:int) -> int
  ensures result==(sv_op(s,row)==30 ?
    sv_fact(s,row,label<sv_fact(s,row,3) ? 1 : 2) : row);

fn sr_lookup(s:ints,root:int,label:int) -> int
  ensures result==(let row=iterate(sr_lookup_step,31,root,s,label) in
    sv_op(s,row)==28 && sv_fact(s,row,1)==label ? sv_fact(s,row,2) : 0);

fn sr_choice(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,condition)!=2 || sa_row_type(s,a)!=5 || sa_row_type(s,b)!=5 ? arena_set2(s,0,2,7,a) :
    a==b || sv_op(s,condition)==18 ? ints_set(s,10,a) :
    sv_op(s,condition)==17 ? ints_set(s,10,b) :
    sv_row(s,n,31,condition,a,b,5,0,0);

fn sr_select_value(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_row_type(s,a) in
    type==0 || type!=sa_row_type(s,b) ? arena_set2(s,0,2,7,a) :
    type==5 ? sr_choice(s,n,condition,a,b) :
    type==6 ? sc_choice(s,n,condition,a,b) :
    type==4 || type==3 ? sv_choice(s,n,condition,a,b) :
    type==1 || type==2 ? sv_pick(s,n,condition,a,b) : arena_set2(s,0,2,7,a);

// Field selection and typed element selection share the exact
// application memo and demand-frame arena. Field demand is keyed by
// (record identity,label identity), using operation identity -2.
fn sr_read_direct(s:ints,row:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = row<1 ? arena_set2(s,0,2,7,label) : ints_set(s,10,row);

fn sr_request(s:ints,n:int,root:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sa_row_type(s,root)!=5 || label<=1 ? arena_set2(s,0,2,7,label) :
    sv_op(s,root)==31 ?
      sv_demand(s,n,root,label,0,1) :
      sr_read_direct(s,sr_lookup(s,root,label),label);

fn sr_read_start(s:ints,n:int,root:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_started(sr_request(s,n,root,label));

// Equality of two product graphs traverses only distinct pairs of
// canonical subtrees. Conditional products are compared at their
// demanded branches, with the same exact application memo as fields.
fn sr_equal_request(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_row_type(s,a),x=a<b ? a : b,y=a<b ? b : a in
    ints_get(s,0,2)!=0 ? s :
    type==0 || type!=sa_row_type(s,b) ? arena_set2(s,0,2,7,a) :
    a==b ? sv_boolean(s,n,true) :
    type==1 || type==2 ? sv_compare(s,n,11,x,y) :
    type>=3 && type<=6 ? sv_demand(s,n,x,y,0,2) :
    arena_set2(s,0,2,7,a);

fn sr_negate(s:ints,n:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_op(s,row)==17 || sv_op(s,row)==18 ? sv_boolean(s,n,sv_op(s,row)==17) :
    sv_row(s,n,15,row,0,0,0,0,0);

fn sr_equal_output(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sl_bind_value(ints_get(s,47,0)==12 ? sr_negate(s,n,ints_get(s,10,0)) : s);

fn sr_equal_pop(s:ints,n:int,depth:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = depth==1 ? sr_equal_output(ints_set(ints_set(s,11,0),10,row),n) :
    ints_set(ints_set(s,11,depth-1),10,row);

fn sr_equal_finish(s:ints,n:int,row:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,11,0) in
    ints_get(s,0,2)!=0 ? s :
    row<1 || sa_row_type(s,row)!=2 || depth<1 ? arena_set2(s,0,2,7,row) :
    sr_equal_pop(sv_demand_publish(s,n,row,2),n,depth,row);

fn sr_equal_finish_value(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_finish(s,n,ints_get(s,10,0));

fn sr_equal_branch(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_request(ints_set(ints_set(ints_set(s,frame+3,2),
      frame+6,sv_fact(s,a,2)),frame+7,sv_fact(s,b,2)),n,sv_fact(s,a,1),sv_fact(s,b,1));

fn sr_equal_conditional(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_request(ints_set(ints_set(ints_set(ints_set(s,frame+3,4),
      frame+4,sv_fact(s,a,1)),frame+6,sv_fact(s,a,3)),frame+7,b),
      n,sv_fact(s,a,2),b);

// Equality is an observation on two immutable sequence graphs. The
// ordinary pair memo makes aligned repeated concatenations proportional
// to distinct subgraphs, not logical cell count. For other shapes use
// the common indexed demand continuation over a proven finite extent.
fn sv_equal_pair(s:ints,n:int,frame:int,a:int,b:int,c:int,d:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_request(ints_set(ints_set(ints_set(s,frame+3,2),frame+6,c),frame+7,d),n,a,b);

fn sv_equal_index(s:ints,n:int,frame:int,side:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_request(ints_set(s,frame+3,7+side),
      n,ints_get(s,frame+side,0),ints_get(s,10,0),ints_get(s,frame+6,0));

fn sv_equal_position(s:ints,n:int,frame:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_equal_index(sv_number(ints_set(s,frame+5,index),n,index),n,frame,0);

fn sv_equal_unaligned(s:ints,n:int,frame:int,a:int,b:int,extent:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let sample=sv_first(sv_sample(s,a),sv_sample(s,b)) in
    extent>sl_row_limit() || sample<=0 ? arena_set2(s,0,2,7,a) :
    sv_equal_position(ints_set(ints_set(ints_set(s,frame+4,ints_get(s,10,0)),
      frame+6,sample),frame+9,extent),n,frame,0);

fn sv_equal_lengths(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_bound(s,a),y=sv_bound(s,b),extent=x<y ? x : y,
      l=ints_get(s,10,0),u=sv_uniform(s,a),v=sv_uniform(s,b) in
    sv_op(s,l)==17 || extent==0 ? sr_equal_finish(s,n,l) :
    u>0 && v>0 ? sr_equal_request(ints_set(ints_set(s,frame+3,6),frame+4,l),n,u,v) :
    sv_equal_unaligned(s,n,frame,a,b,extent);

// Persistent point updates preserve the length and every coordinate
// except the named index. With a common origin, equality needs only the
// union of update indices, even when the origin is exponentially shared.
fn sv_update_origin_step(row:int,i:int,s:ints) -> int
  ensures result==(sv_op(s,row)==23 ? sv_fact(s,row,1) : row);

fn sv_update_origin(s:ints,row:int) -> int
  ensures result==iterate(sv_update_origin_step,ints_get(s,2,0),row,s);

fn sv_equal_sparse_read(s:ints,n:int,frame:int,side:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let cursor=ints_get(s,frame+5,0),index=sv_fact(s,cursor,2) in
    sv_request(ints_set(s,frame+3,10+side),n,ints_get(s,frame+side,0),
      index,ints_get(s,frame+6,0));

fn sv_equal_sparse_start(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let first=sv_op(s,a)==23,sample=sv_first(sv_sample(s,a),sv_sample(s,b)) in
    sample<1 ? arena_set2(s,0,2,7,a) :
    sv_equal_sparse_read(ints_set(ints_set(ints_set(ints_set(
      s,frame+4,ints_get(s,10,0)),frame+5,first ? a : b),
      frame+6,sample),frame+9,first ? 0 : 1),n,frame,0);

fn sv_equal_sparse_next(s:ints,n:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,10,0),cursor=sv_fact(s,ints_get(s,frame+5,0),1),
      b=ints_get(s,frame+1,0),side=ints_get(s,frame+9,0) in
    sv_op(s,row)==17 ? sr_equal_finish(s,n,row) :
    sv_op(s,cursor)==23 ?
      sv_equal_sparse_read(ints_set(ints_set(s,frame+4,row),frame+5,cursor),n,frame,0) :
    side==0 && sv_op(s,b)==23 ?
      sv_equal_sparse_read(ints_set(ints_set(ints_set(s,frame+4,row),frame+5,b),frame+9,1),n,frame,0) :
    sr_equal_finish(s,n,row);

fn sv_equal_regions(s:ints,n:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_finish_value(sv_row(s,n,sv_op(s,a)==44 ? 51 : 52,
      sv_fact(s,a,1),sv_length(s,a),sv_fact(s,b,1),sv_length(s,b),0,0),n);

fn sv_equal_open(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_op(s,a),y=sv_op(s,b),p=sv_fact(s,a,1),q=sv_fact(s,b,1) in
    (x==44 && y==44 || x==45 && y==45) ? sv_equal_regions(s,n,a,b) :
    (x==23 || y==23) && sv_update_origin(s,a)==sv_update_origin(s,b) ?
      sv_equal_sparse_start(sv_boolean(s,n,true),n,frame,a,b) :
    x==24 ? sr_equal_conditional(s,n,frame,a,b) :
    y==24 ? sr_equal_conditional(s,n,frame,b,a) :
    x==21 && y==21 && p==0 && q==0 ?
      sr_equal_request(ints_set(s,frame+3,1),n,sv_fact(s,a,2),sv_fact(s,b,2)) :
    x==21 && y==21 && p>0 && q>0 ?
      sv_equal_pair(s,n,frame,p,q,sv_fact(s,a,2),sv_fact(s,b,2)) :
    x==22 && y==22 && sv_length(s,p)==sv_length(s,q) ?
      sv_equal_pair(s,n,frame,p,q,sv_fact(s,a,2),sv_fact(s,b,2)) :
    sv_equal_lengths(sv_compare(s,n,11,sv_length(s,a),sv_length(s,b)),n,frame,a,b);

fn sv_equal_next(s:ints,n:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,10,0),index=ints_get(s,frame+5,0)+1 in
    sv_op(s,row)==17 || index>=ints_get(s,frame+9,0) ? sr_equal_finish(s,n,row) :
    sv_equal_position(ints_set(s,frame+4,row),n,frame,index);

fn sv_equal_resume(s:ints,n:int,frame:int,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,10,0),prior=ints_get(s,frame+4,0) in
    phase==6 ? sr_equal_finish_value(sv_and(s,n,prior,row),n) :
    phase==7 ? sv_equal_index(sv_number(ints_set(s,frame+7,row),n,ints_get(s,frame+5,0)),n,frame,1) :
    phase==8 ? sr_equal_request(ints_set(s,frame+3,9),n,ints_get(s,frame+7,0),row) :
    phase==9 ? sv_equal_next(sv_and(s,n,prior,row),n,frame) :
    phase==10 ? sv_equal_sparse_read(ints_set(s,frame+7,row),n,frame,1) :
    phase==11 ? sr_equal_request(ints_set(s,frame+3,12),n,ints_get(s,frame+7,0),row) :
    phase==12 ? sv_equal_sparse_next(sv_and(s,n,prior,row),n,frame) :
    arena_set2(s,0,2,7,phase);

fn sr_equal_open(s:ints,n:int,frame:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let x=sv_op(s,a),y=sv_op(s,b) in
    sa_row_type(s,a)==3 || sa_row_type(s,a)==4 ? sv_equal_open(s,n,frame,a,b) :
    x==31 || x==36 ? sr_equal_conditional(s,n,frame,a,b) :
    y==31 || y==36 ? sr_equal_conditional(s,n,frame,b,a) :
    x!=y ? arena_set2(s,0,2,7,a) :
    x==35 && sv_fact(s,a,1)!=sv_fact(s,b,1) ? sr_equal_finish_value(sv_boolean(s,n,false),n) :
    x==35 ? sr_equal_request(ints_set(s,frame+3,1),n,sv_fact(s,a,2),sv_fact(s,b,2)) :
    x==28 && sv_fact(s,a,1)==sv_fact(s,b,1) ?
      sr_equal_request(ints_set(s,frame+3,1),n,sv_fact(s,a,2),sv_fact(s,b,2)) :
    x==30 && sv_fact(s,a,3)==sv_fact(s,b,3) && sv_fact(s,a,6)==sv_fact(s,b,6) ?
      sr_equal_branch(s,n,frame,a,b) : arena_set2(s,0,2,7,a);

fn sr_equal_resume(s:ints,n:int,frame:int,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let row=ints_get(s,10,0),prior=ints_get(s,frame+5,0) in
    phase==1 ? sr_equal_finish(s,n,row) :
    phase==2 && sv_op(s,row)==17 ? sr_equal_finish(s,n,row) :
    phase==2 || phase==4 ?
      sr_equal_request(ints_set(ints_set(s,frame+3,phase+1),frame+5,row),
        n,ints_get(s,frame+6,0),ints_get(s,frame+7,0)) :
    phase==3 ? sr_equal_finish_value(sv_and(s,n,prior,row),n) :
    phase==5 ? sr_equal_finish_value(sv_pick(s,n,ints_get(s,frame+4,0),prior,row),n) :
    sv_equal_resume(s,n,frame,phase);

fn sr_equal_step(s:ints,n:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let phase=ints_get(s,frame+3,-1) in
    phase==0 ? sr_equal_open(s,n,frame,ints_get(s,frame,0),ints_get(s,frame+1,0)) :
    sr_equal_resume(s,n,frame,phase);

fn sr_equal_started(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,11,0)==0 ? sr_equal_output(s,n) : s;

fn sr_equal_start(s:ints,n:int,op:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sr_equal_started(sr_equal_request(ints_set(s,47,op),n,a,b),n);

// A tagged alternative keeps the active payload only. The checked
// source type declares all possible alternatives; inactive payloads
// never acquire runtime coordinates in this scalar projection.
fn sc_variant(s:ints,n:int,label:int,payload:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let type=sa_row_type(s,payload) in
    label<=1 || label>n+1 || !sv_value_type(type) ?
      arena_set2(s,0,2,7,label) : sv_row(s,n,35,label,payload,0,6,0,0);

fn sc_choice(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,condition)!=2 || sa_row_type(s,a)!=6 || sa_row_type(s,b)!=6 ? arena_set2(s,0,2,7,a) :
    a==b || sv_op(s,condition)==18 ? ints_set(s,10,a) :
    sv_op(s,condition)==17 ? ints_set(s,10,b) :
    sv_row(s,n,36,condition,a,b,6,0,0);

fn sc_read_direct(s:ints,n:int,root:int,label:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let match=sv_fact(s,root,1)==label,payload=sv_fact(s,root,2) in
    fallback==0 ? sv_boolean(s,n,match) :
    !match ? ints_set(s,10,fallback) :
    sa_row_type(s,payload)!=sa_row_type(s,fallback) ? arena_set2(s,0,2,7,label) :
    ints_set(s,10,payload);

fn sc_request(s:ints,n:int,root:int,label:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sa_row_type(s,root)!=6 || label<=1 ? arena_set2(s,0,2,7,label) :
    sv_op(s,root)==36 ?
      sv_demand(s,n,root,label,fallback,3) :
    sv_op(s,root)==35 ? sc_read_direct(s,n,root,label,fallback) : arena_set2(s,0,2,7,root);

// Optional payload demand for match: absence is an explicit internal
// value, never a fabricated default of the wrong payload type. A
// conditional choice with only one matching child borrows that child's
// payload on the other path; the arm's tag guard hides it there.
fn sm_absent(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_row(s,n,39,0,0,0,7,0,0);

fn sm_request(s:ints,n:int,root:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_get(s,0,2)!=0 ? s :
    sa_row_type(s,root)!=6 || label<=1 ? arena_set2(s,0,2,7,label) :
    sv_op(s,root)==36 ? sv_demand(s,n,root,label,0,4) :
    sv_op(s,root)!=35 ? arena_set2(s,0,2,7,root) :
    sv_fact(s,root,1)==label ? ints_set(s,10,sv_fact(s,root,2)) : sm_absent(s,n);

fn sm_select(s:ints,n:int,condition:int,a:int,b:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_op(s,a)==39 ? ints_set(s,10,b) :
    sv_op(s,b)==39 ? ints_set(s,10,a) :
    sr_select_value(s,n,condition,a,b);

fn sm_skip_arm(s:ints,t:ints,at:int,frame:int,test:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let end=ints_get(t,at+3,0),cursor=ints_get(s,frame+1,0) in
    end<=cursor ? arena_set2(s,0,2,7,cursor) :
    ints_set(sl_bind(s,test),frame+1,end);

fn sm_binder(s:ints,t:ints,n:int,at:int,frame:int,subject:int,label:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let test=sl_local(s,frame,ints_get(t,at+4,0)) in
    sa_row_type(s,test)!=2 || sa_row_type(s,subject)!=6 ? arena_set2(s,0,2,7,subject) :
    sv_op(s,test)==17 ? sm_skip_arm(s,t,at,frame,test) :
    ints_get(t,at+5,0)==0 ? sl_bind(s,test) :
    sv_read_started(sm_request(s,n,subject,label));

fn sm_arm_select(s:ints,n:int,test:int,body:int,prior:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,test)!=2 ? arena_set2(s,0,2,7,test) :
    sv_op(s,test)==17 ? (prior>0 ? sl_bind(s,prior) : sl_bind_value(sm_absent(s,n))) :
    body<1 || sa_row_type(s,body)==0 || sa_row_type(s,body)==7 ? arena_set2(s,0,2,7,body) :
    prior==0 || sv_op(s,prior)==39 || sv_op(s,test)==18 ? sl_bind(s,body) :
    sl_bind_value(sr_select_value(s,n,test,body,prior));

fn sm_arm(s:ints,t:ints,n:int,at:int,frame:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let binder=ints_get(t,at+1,0),cursor=ints_get(s,frame+1,0),
      origin=at-11*(cursor-1),binderAt=origin+11*(binder-1),
      test=sl_local(s,frame,ints_get(t,binderAt+4,0)),
      body=sl_local(s,frame,ints_get(t,at+2,0)),
      previous=ints_get(t,at+3,0) in
    binder<1 || binder>=cursor || ints_get(t,binderAt,0)!=39 ||
    ints_get(t,binderAt+3,0)!=cursor ? arena_set2(s,0,2,7,cursor) :
    sm_arm_select(s,n,test,body,previous==0 ? 0 : sl_local(s,frame,previous));

fn sv_struct_request(s:ints,n:int,root:int,label:int,fallback:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = kind==1 ? sr_request(s,n,root,label) :
    kind==4 ? sm_request(s,n,root,label) : sc_request(s,n,root,label,fallback);

fn sv_struct_finish(s:ints,n:int,row:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let depth=ints_get(s,11,0),at=sv_frame(n,depth),fallback=ints_get(s,at+2,0),
      type=sa_row_type(s,row) in
    ints_get(s,0,2)!=0 ? s :
    row<1 || depth<1 || type==0 ||
    kind==3 && type!=(fallback==0 ? 2 : sa_row_type(s,fallback)) ? arena_set2(s,0,2,7,row) :
    sv_read_pop(sv_demand_publish(s,n,row,kind),depth,row);

fn sv_struct_finish_value(s:ints,n:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_struct_finish(s,n,ints_get(s,10,0),kind);

fn sv_struct_step(s:ints,n:int,at:int,kind:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let root=ints_get(s,at,0),label=ints_get(s,at+1,0),fallback=ints_get(s,at+2,0),
      phase=ints_get(s,at+3,-1),returned=ints_get(s,10,0) in
    phase==0 ? sv_struct_request(ints_set(s,at+3,1),n,sv_fact(s,root,2),label,fallback,kind) :
    phase==1 ? sv_struct_request(ints_set(ints_set(s,at+3,2),at+5,returned),
      n,sv_fact(s,root,3),label,fallback,kind) :
    phase==2 ? sv_struct_finish_value(kind==4 ?
      sm_select(s,n,sv_fact(s,root,1),ints_get(s,at+5,0),returned) :
      sr_select_value(s,n,sv_fact(s,root,1),ints_get(s,at+5,0),returned),n,kind) : arena_set2(s,0,2,7,phase);

fn sc_read(s:ints,n:int,root:int,label:int,fallback:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_started(sc_request(s,n,root,label,fallback));

fn sv_int_sequence(s:ints,row:int) -> bool
  ensures result==(sa_row_type(s,row)==4 &&
    (sv_sample(s,row)==0 || sa_row_type(s,sv_sample(s,row))==1));

fn sv_negative_one_byte(s:ints,i:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,35+i,255);

fn sv_negative_one(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sl_intern_value(iterate(sv_negative_one_byte,8,sv_row_prepare(s,2,0,0,0,0,0,0)),n);

fn sv_text_at(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sa_row_type(s,vw)!=3 ? arena_set2(s,0,2,7,vw) :
    sv_text_at_ready(sv_negative_one(s,n),n,vw,index);

fn sv_text_at_ready(s:ints,n:int,vw:int,index:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = sv_read_start(s,n,vw,index,ints_get(s,10,0));

fn sv_template(s:ints,t:ints,n:int,at:int,frame:int,op:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=ints_get(t,at+1,0),b=ints_get(t,at+2,0),c=ints_get(t,at+3,0),
      x=a>0 ? sl_local(s,frame,a) : 0,y=b>0 ? sl_local(s,frame,b) : 0,
      z=c>0 ? sl_local(s,frame,c) : 0 in
    ints_get(t,at+4,0)==1 && (op==22 || op==23 || op==25 || op==26) &&
      (!sv_int_sequence(s,x) || op==22 && !sv_int_sequence(s,y) ||
        (op==23 || op==26) && sa_row_type(s,z)!=1) ? arena_set2(s,0,2,7,x) :
    op==20 ? sl_bind_value(sv_empty(s,n,ints_get(t,at+4,0)==3 ? 3 : 4)) :
    op==21 ? (sa_row_type(s,y)!=ints_get(t,at+4,0) ? arena_set2(s,0,2,7,y) : sl_bind_value(sv_append(s,n,x,y))) :
    op==22 && sa_row_type(s,x)==4 && sa_row_type(s,y)==4 ? sl_bind_value(sv_concat(s,n,x,y)) :
    op==23 ? sl_bind_value(sv_update(s,n,x,y,z)) :
    op==25 && sa_row_type(s,x)==4 ? sl_bind(s,sv_length(s,x)) :
    op==26 && sa_row_type(s,x)==4 ? sv_read_start(s,n,x,y,z) :
    op==27 ? sl_bind_value(sv_row(s,n,27,0,0,0,5,0,0)) :
    op==28 ? sl_bind_value(sr_insert(s,n,x,c,y)) :
    op==29 ? sr_read_start(s,n,x,b) :
    op==32 && sa_row_type(s,y)==3 ? sl_bind(s,y) :
    op==35 ? sl_bind_value(sc_variant(s,n,b,x)) :
    op==37 ? sc_read(s,n,x,c,0) :
    op==38 ? sc_read(s,n,x,c,y) :
    op==39 ? sm_binder(s,t,n,at,frame,x,b) :
    op==40 ? sm_arm(s,t,n,at,frame) :
    op==41 && sa_row_type(s,x)>0 && sa_row_type(s,x)!=7 ? sl_bind(s,x) :
    op==44 || op==45 ? sl_bind_value(sv_region(s,n,op,x,y)) :
    op==46 && sa_row_type(s,x)==3 ? sl_bind(s,sv_length(s,x)) :
    op==47 ? sv_text_at(s,n,x,y) :
    op==48 && sa_row_type(s,x)==3 && sa_row_type(s,y)==3 ? sl_bind_value(sv_concat(s,n,x,y)) :
    op==49 ? sl_bind_value(sv_slice(s,n,x,y,z)) :
    op==50 ? sl_bind_value(sv_text_append(s,n,x,b)) : arena_set2(s,0,2,7,op);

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
    arity>0 && arity<3 && !sa_types_ok(op,xt,yt) ? arena_set2(s,0,2,7,cursor) :
    (op==11 || op==12) && xt>=3 && xt<=6 ? sr_equal_start(s,n,op,x,y) :
    arity>0 && arity<3 && (xt>2 || yt>2) ? arena_set2(s,0,2,7,cursor) :
    op==16 && (yt==4 || yt==3) ? sl_bind_value(sv_choice(s,n,x,y,z)) :
    op==16 && yt==5 ? sl_bind_value(sr_choice(s,n,x,y,z)) :
    op==16 && yt==6 ? sl_bind_value(sc_choice(s,n,x,y,z)) :
    op==16 ? sl_bind_value(sv_pick(s,n,x,y,z)) :
    sl_intern(op==2 ? iterate(sl_copy,11,s,t,at,32) :
      ints_set(ints_set(ints_set(ints_set(ints_set(iterate(sa_clear,11,s,32),
        32,op),33,commutative && y<x ? y : x),34,commutative && y<x ? x : y),
        35,z),36,arity==3 ? yt : 0),n);

fn sl_formal(s:ints,t:ints,at:int,frame:int,symbol:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let arg=ints_get(t,at+1,-1),row=ints_get(s,frame+4+arg,0) in
    arg<0 || arg>=ints_get(t,sl_meta(symbol)+6,0) || row<1 ||
      sa_row_type(s,row)!=ints_get(t,at+4,0) ? arena_set2(s,0,2,7,symbol) : sl_bind(s,row);

fn sl_expand_step(s:ints,i:int,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let frame=sl_frame(s),symbol=sl_active(s),meta=sl_meta(symbol),
      cursor=ints_get(s,frame+1,0),count=ints_get(t,meta+4,0),
      at=ints_get(t,meta+3,0)+11*(cursor-1),op=ints_get(t,at,0) in
    ints_get(s,0,2)!=0 ? s :
    ints_get(s,11,0)>0 ? sv_read_step(s,n) :
    ints_get(s,5,0)<1 || cursor<1 || count<1 ? arena_set2(s,0,2,7,symbol) :
    cursor>count ? sl_return(s,t,n,symbol,frame) :
    op==0 ? ints_set(ints_set(s,ints_get(s,frame+2,0)+cursor-1,0),frame+1,cursor+1) :
    op==1 ? sl_formal(s,t,at,frame,symbol) :
    op==19 ? sl_call(s,t,n,at,frame) :
    op>=20 ? sv_template(s,t,n,at,frame,op) : sl_ordinary(s,t,n,at,frame,op);

fn sl_expand_chunk(work:ints,inventory:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = iterate(sl_expand_step,256,work,inventory,n);

// Affine layout of the existing one-process source compiler. A fixed
// virtual machine-row arena is demand-paged, and all live traversal
// storage is linear in the original source or reachable graph.
fn frontend_link_inventory_base(n:int) -> int ensures result==89*n+3403 = frontend_code_base(n)+pg_workspace(n);
fn frontend_link_expansion_base(n:int) -> int ensures result==126*n+3476 = frontend_link_inventory_base(n)+sl_inventory_words(n);
fn frontend_link_code_base(n:int) -> int ensures result==143*n+2297331 = frontend_link_expansion_base(n)+sl_expansion_words(n);
fn frontend_link_code_words(n:int) -> int ensures result==5439552 = xc_scalar_capacity(sl_row_limit());
fn frontend_link_total(n:int) -> int ensures result==143*n+7736883 = frontend_link_code_base(n)+frontend_link_code_words(n);
