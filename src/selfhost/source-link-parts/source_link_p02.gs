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
