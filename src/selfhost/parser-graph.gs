// Portable continuation machine for the canonical expression grammar.
// Token buffer: eight header words (status, count, active row, mode,
// error offset, reserved...) followed by seven-word token facts: kind,
// prefix binding, following binding (-1 absent), right binding, relation
// chain flag, UTF-16 start, exclusive end. Existing GS syntax rules own these
// facts; the executor is independent of token spelling and host type values.
// Kinds: EOF 0, atom 1, '(' 2, ')' 3, ',' 4, ':' 5, operator 6,
// conditional 7, unsupported 8, callable spelling 9.
//
// Workspace header: status, cursor, depth, node count, root, returned child,
// error cursor, highest depth. Status: 0 active, 1 complete, 2 syntax error,
// 3 insufficient/invalid workspace. Ten words per continuation frame:
// phase, minimum, left, origin, chain right, chain prefix, first, second,
// unused, chain flag. Five words per node: kind, token, a, b, c.
// Node kinds: 1 atom, 2 prefix, 3 binary, 4 conditional, 5 call,
// 6 reversed argument link (c is label token + 1, or 0 for positional),
// 7 conjunction of adjacent ordered relations.
// 8 binding link: name token, value node, previous binding, 0.
// 9 lexical scope: let token, newest binding, body node, binding count.
// Exact let/in/= token markers occupy the otherwise unused negative
// prefix binding values -10/-11/-12. Identifiers retain their token kind.
// Node ids are one-based; zero is absent. All references point backward.

/// Computes parser-graph pg workspace.
fn pg_workspace(n:int) -> int
  ensures result == 23+20*n
  = 8+10*(n+1)+5*(2*n+1);

/// Computes parser-graph pg frame.
fn pg_frame(d:int) -> int
  ensures result == 8+10*d
  = 8+10*d;

/// Computes parser-graph pg address.
fn pg_address(n:int,id:int) -> int
  ensures result == 18+10*n+5*id
  = 8+10*(n+1)+5*id;

/// Computes parser-graph pg field.
fn pg_field(s:ints,slot:int) -> int
  ensures result==ints_get(s,8+10*ints_get(s,2,0)+slot,0);

/// Computes parser-graph pg fact.
fn pg_fact(t:ints,cursor:int,slot:int) -> int
  ensures result==ints_get(t,8+7*cursor+slot,-1);

// A continuation uses relative token coordinates. Its root frame's
// unused slot 8 carries the absolute window origin, so a complete source
// buffer can be shared by every expression without copying token rows.
/// Computes parser-graph pg peek.
fn pg_peek(s:ints,t:ints,n:int,cursor:int,slot:int) -> int
  ensures result==(cursor==n ? (slot==0 ? 0 : -1) :
    cursor<0 || cursor>n ? -1 :
    ints_get(t,8+7*(ints_get(s,16,0)+cursor)+slot,-1));

/// Updates state for parser-graph pg mark error status.
fn pg_fail(s:ints,status:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(s,0,status),6,ints_get(s,1,0));

/// Updates state for parser-graph pg phase.
fn pg_phase(s:ints,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(s,pg_frame(ints_get(s,2,0)),phase);

/// Computes updated state for parser-graph pg create frame.
fn pg_new_frame(s:ints,d:int,minimum:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f=pg_frame(d) in
    ints_set(ints_set(ints_set(ints_set(s,f,0),f+1,minimum),f+2,0),f+4,0);

/// Computes updated state for parser-graph pg push.
fn pg_push(s:ints,n:int,minimum:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d=ints_get(s,2,0)+1 in
    d>n ? pg_fail(s,3) :
    ints_set(ints_set(pg_new_frame(s,d,minimum),2,d),7,
      d>ints_get(s,7,0) ? d : ints_get(s,7,0));

/// Computes updated state for parser-graph pg node.
fn pg_node(s:ints,n:int,kt:int,a:int,b:int,c:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let kind=u32_and(kt,255), token=kt/256, id=ints_get(s,3,0)+1, at=pg_address(n,id) in
    id>2*n ? pg_fail(s,3) :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,at,kind),
      at+1,token),at+2,a),at+3,b),at+4,c),3,id);

/// Computes updated state for parser-graph pg value.
fn pg_value(s:ints,value:int,chain:int,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let f=pg_frame(ints_get(s,2,0)) in
    ints_set(ints_set(ints_set(s,f+2,value),f+4,chain),f,phase);

/// Computes updated state for parser-graph pg start.
fn pg_start(s:ints,pt:int,a:int,b:int,pc:int,advance:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let phase=u32_and(pt,255), token=pt/256, prefix=u32_and(pc,65535), chain=pc/65536, f=pg_frame(ints_get(s,2,0)) in
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      f,phase),f+3,token),f+6,a),f+7,b),f+5,prefix),f+9,chain),1,advance);

/// Computes updated state for parser-graph pg let begin.
fn pg_let_begin(s:ints,n:int,ta:int,head:int,count:int,name:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let token=u32_and(ta,65535), advance=ta/65536 in
    pg_push(pg_start(s,10+(token)*256,head,count,name,advance),n,0);

/// Computes updated state for parser-graph pg atom.
fn pg_atom(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0), k=pg_peek(s,t,n,i,0), binding=pg_peek(s,t,n,i,1) in
    k==9 && binding==-10 && pg_peek(s,t,n,i+1,0)==9 && pg_peek(s,t,n,i+2,1)==-12 ?
      pg_let_begin(s,n,(i)+(i+3)*65536,0,0,i+1) :
    k==2 ? pg_push(pg_start(s,(2)+(i)*256,0,0,(0)+(0)*65536,i+1),n,0) :
    binding>0 ? pg_push(pg_start(s,(3)+(i)*256,0,0,(0)+(0)*65536,i+1),n,binding) :
    k==9 && binding==-13 && pg_peek(s,t,n,i+1,0)==2 ?
      pg_push(pg_start(s,(12)+(i)*256,0,0,(0)+(0)*65536,i+2),n,0) :
    k==9 && pg_peek(s,t,n,i+1,0)==2 ?
      pg_start(s,(7)+(i)*256,0,0,(0)+(0)*65536,i+2) :
    k==1 || k==9 ?
      ints_set(pg_value(pg_node(s,n,(1)+(i)*256,0,0,0),ints_get(s,3,0)+1,0,1),1,i+1) :
    pg_fail(s,2);

/// Computes updated state for parser-graph pg return.
fn pg_return(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let d=ints_get(s,2,0), value=pg_field(s,2) in
    d==0 ? (ints_get(s,1,0)==n ?
      ints_set(ints_set(s,4,value),0,1) : pg_fail(s,2)) :
    ints_set(ints_set(s,5,value),2,d-1);

/// Computes updated state for parser-graph pg follow.
fn pg_follow(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0), k=pg_peek(s,t,n,i,0), binding=pg_peek(s,t,n,i,2),
      right=pg_peek(s,t,n,i,3), chain=pg_peek(s,t,n,i,4), left=pg_field(s,2),
      shared=pg_field(s,4), continuing=chain==1 && shared!=0 in
    binding<0 || binding<pg_field(s,1) ? pg_return(s,n) :
    k==7 ? pg_push(pg_start(s,(5)+(i)*256,left,0,(0)+(0)*65536,i+1),n,right) :
    k==6 ? pg_push(pg_start(s,(4)+(i)*256,continuing ? shared : left,0,(continuing ? left : 0)+(chain)*65536,i+1),n,right) :
    pg_fail(s,2);

/// Computes updated state for parser-graph pg binary.
fn pg_binary(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let id=ints_get(s,3,0)+1, token=pg_field(s,3), rhs=ints_get(s,5,0),
      prefix=pg_field(s,5), chain=pg_field(s,9)==1 ? rhs : 0 in
    prefix==0 ?
      pg_value(pg_node(s,n,(3)+(token)*256,pg_field(s,6),rhs,0),id,chain,1) :
      pg_value(pg_node(pg_node(s,n,(3)+(token)*256,pg_field(s,6),rhs,0),n,(7)+(token)*256,prefix,id,0),id+1,chain,1);

/// Computes updated state for parser-graph pg child.
fn pg_child(s:ints,t:ints,n:int,phase:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0), rhs=ints_get(s,5,0), token=pg_field(s,3),
      id=ints_get(s,3,0)+1 in
    phase==2 ? (pg_peek(s,t,n,i,0)==3 ?
      ints_set(pg_value(s,rhs,0,1),1,i+1) : pg_fail(s,2)) :
    phase==3 ? pg_value(pg_node(s,n,(2)+(token)*256,rhs,0,0),id,0,1) :
    phase==4 ? pg_binary(s,n) :
    phase==5 ? (pg_peek(s,t,n,i,0)==5 ?
      pg_push(pg_start(s,(6)+(token)*256,pg_field(s,6),rhs,(0)+(0)*65536,i+1),n,
        pg_peek(s,t,n,token,3)) : pg_fail(s,2)) :
    pg_value(pg_node(s,n,(4)+(token)*256,pg_field(s,6),pg_field(s,7),rhs),id,0,9);

/// Computes updated state for parser-graph pg call argument.
fn pg_call_argument(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0), f=pg_frame(ints_get(s,2,0)),
      named=pg_peek(s,t,n,i,0)==9 && pg_peek(s,t,n,i+1,0)==5 in
    pg_push(ints_set(ints_set(pg_phase(s,8),f+5,named?i+1:0),1,named?i+2:i),n,0);

/// Computes updated state for parser-graph pg call next.
fn pg_call_next(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0), token=pg_field(s,3) in
    pg_peek(s,t,n,i,0)==3 ?
      ints_set(pg_value(pg_node(s,n,(5)+(token)*256,0,0,0),ints_get(s,3,0)+1,0,1),1,i+1) :
      pg_call_argument(s,t,n);

/// Computes updated state for parser-graph pg call child.
fn pg_call_child(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0), token=pg_field(s,3), rhs=ints_get(s,5,0),
      id=ints_get(s,3,0)+1, count=pg_field(s,7)+1, head=pg_field(s,6),
      label=pg_field(s,5), k=pg_peek(s,t,n,i,0) in
    k==3 ?
      ints_set(pg_value(pg_node(pg_node(s,n,(6)+(token)*256,rhs,head,label),n,(5)+(token)*256,id,count,0),id+1,0,1),1,i+1) :
    k==4 ?
      pg_call_argument(pg_start(pg_node(s,n,(6)+(token)*256,rhs,head,label),(8)+(token)*256,id,count,(0)+(0)*65536,i+1),t,n) :
    pg_fail(s,2);

/// Computes updated state for parser-graph pg let value.
fn pg_let_value(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),id=ints_get(s,3,0)+1,
      token=pg_field(s,3),name=pg_field(s,5),head=pg_field(s,6),
      count=pg_field(s,7)+1,rhs=ints_get(s,5,0) in
    pg_peek(s,t,n,i,0)==4 ?
      (pg_peek(s,t,n,i+1,0)==9 && pg_peek(s,t,n,i+2,1)==-12 ?
        pg_let_begin(pg_node(s,n,(8)+(name)*256,rhs,head,0),n,(token)+(i+3)*65536,id,count,i+1) :
        pg_fail(s,2)) :
    pg_peek(s,t,n,i,1)==-11 ?
      pg_push(pg_start(pg_node(s,n,(8)+(name)*256,rhs,head,0),(11)+(token)*256,id,count,(0)+(0)*65536,i+1),n,0) :
    pg_fail(s,2);

/// Computes updated state for parser-graph pg let body.
fn pg_let_body(s:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = pg_value(pg_node(s,n,(9)+(pg_field(s,3))*256,pg_field(s,6),ints_get(s,5,0),pg_field(s,7)),ints_get(s,3,0)+1,0,9);

// Match has a lexical binder before each arm body, so the same
// postorder graph can specialize a case without copying its subject.
// 10: case binder (binder token, subject, case token, 0)
// 11: arm (case token, body, previous arm, binder node)
// 12: match (match token, subject, last arm, arm count)
/// Computes updated state for parser-graph pg match subject.
fn pg_match_subject(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0) in
    pg_peek(s,t,n,i,0)!=4 ? pg_fail(s,2) :
    pg_start(s,(13)+(pg_field(s,3))*256,ints_get(s,5,0),0,(0)+(0)*65536,i+1);

/// Computes updated state for parser-graph pg match arm.
fn pg_match_arm(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),f=pg_frame(ints_get(s,2,0)),id=ints_get(s,3,0)+1 in
    pg_peek(s,t,n,i,0)!=9 || pg_peek(s,t,n,i+1,0)!=2 ||
    pg_peek(s,t,n,i+2,0)!=9 || pg_peek(s,t,n,i+3,0)!=3 ||
    pg_peek(s,t,n,i+4,0)!=5 ? pg_fail(s,2) :
    pg_push(ints_set(ints_set(pg_phase(pg_node(s,n,(10)+(i+2)*256,pg_field(s,6),i,0),14),
      f+9,id),1,i+5),n,0);

/// Computes updated state for parser-graph pg match body.
fn pg_match_body(s:ints,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let i=ints_get(s,1,0),id=ints_get(s,3,0)+1,binder=pg_field(s,9),
      count=pg_field(s,5)+1,subject=pg_field(s,6),token=pg_field(s,3),
      label=ints_get(s,pg_address(n,binder)+3,-1),kind=pg_peek(s,t,n,i,0) in
    kind==4 ? pg_start(pg_node(s,n,(11)+(label)*256,ints_get(s,5,0),pg_field(s,7),binder),(13)+(token)*256,subject,id,(count)+(0)*65536,i+1) :
    kind==3 ? ints_set(pg_value(pg_node(pg_node(s,n,(11)+(label)*256,ints_get(s,5,0),pg_field(s,7),binder),n,(12)+(token)*256,subject,id,count),id+1,0,1),1,i+1) : pg_fail(s,2);

/// Computes updated state for parser-graph pg step.
fn pg_step(s:ints,index:int,t:ints,n:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let status=ints_get(s,0,3), phase=pg_field(s,0),
      i=ints_get(s,1,0), depth=ints_get(s,2,0) in
    status!=0 ? s :
    i<0 || i>n || depth<0 || depth>n ? pg_fail(s,3) :
    phase==0 ? pg_atom(s,t,n) :
    phase==1 ? pg_follow(s,t,n) :
    phase>=2 && phase<=6 ? pg_child(s,t,n,phase) :
    phase==7 ? pg_call_next(s,t,n) :
    phase==8 ? pg_call_child(s,t,n) :
    phase==9 ? pg_return(s,n) :
    phase==10 ? pg_let_value(s,t,n) :
    phase==11 ? pg_let_body(s,n) :
    phase==12 ? pg_match_subject(s,t,n) :
    phase==13 ? pg_match_arm(s,t,n) :
    phase==14 ? pg_match_body(s,t,n) : pg_fail(s,3);

/// Updates state for parser-graph pg initialize.
fn pg_init(s:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = pg_new_frame(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    0,0),1,0),2,0),3,0),4,0),5,0),6,0),7,0),0,0);

/// Computes updated state for parser-graph pg parse window.
fn pg_parse_window(work:ints,tokens:ints,start:int,end:int) -> ints
  ensures ints_len(result)==ints_len(work)
  = let count=ints_get(tokens,1,-1), n=end-start in
    ints_get(tokens,0,0)!=1 || start<0 || end<start || end>count ||
      ints_len(tokens)<pg_token_capacity(count) || pg_fact(tokens,count,0)!=0 ||
      ints_len(work)<pg_workspace(n) ? pg_fail(work,3) :
    iterate(pg_step,8*(n+1),ints_set(pg_init(work),16,start),tokens,n);

/// Computes updated state for parser-graph pg parse.
fn pg_parse(work:ints,tokens:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = pg_parse_window(work,tokens,0,ints_get(tokens,1,-1));


// Compact the lexical trace to the exact token buffer consumed by pg_parse.
// The table is serialized from the same canonical syntax module as the
// hosted parser. Only punctuation needs a grammar lookup; names and
// literal spans remain references to the original UTF-16 input.
// Slot 0 is a single punctuation; 1..4 encode the four possible suffixes.
// The dense encoding is a transport representation, not a second grammar.
/// Computes parser-graph pg punctuation.
fn pg_punctuation(a:int,b:int) -> int
  ensures result>=-1 && result<640
  = a<0 || a>=128 ? -1 :
    b<0 ? a*5 :
    b==61 ? a*5+1 :
    b==62 ? a*5+2 :
    b==38 ? a*5+3 :
    b==124 ? a*5+4 : -1;

/// Computes parser-graph pg token capacity.
fn pg_token_capacity(n:int) -> int
  ensures result==8+7*(n+1)
  = 8+7*(n+1);


/// Computes parser-graph pg token marker.
fn pg_token_marker(u:ints,kind:int,start:int,end:int,prefix:int) -> int
  ensures result==(kind==9 && end==start+3 && ints_get(u,start,-1)==108 &&
    ints_get(u,start+1,-1)==101 && ints_get(u,start+2,-1)==116 ? -10 :
    kind==9 && end==start+2 && ints_get(u,start,-1)==105 &&
    ints_get(u,start+1,-1)==110 ? -11 :
    kind==8 && end==start+1 && ints_get(u,start,-1)==61 ? -12 :
    kind==9 && end==start+5 && ints_get(u,start,-1)==109 &&
      ints_get(u,start+1,-1)==97 && ints_get(u,start+2,-1)==116 &&
      ints_get(u,start+3,-1)==99 && ints_get(u,start+4,-1)==104 ? -13 : prefix);

/// Computes updated state for parser-graph pg token finalize.
fn pg_token_finish(s:ints,u:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let active=ints_get(s,2,0),row=8+7*(active-1) in
    active>0 ? ints_set(ints_set(s,row+6,at),row+1,
      pg_token_marker(u,ints_get(s,row,0),ints_get(s,row+5,at),at,ints_get(s,row+1,0))) : s;

/// Computes updated state for parser-graph pg token row.
fn pg_token_row(s:ints,kp:int,binding:int,right:int,chain:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let kind=u32_and(kp,255), prefix=kp/256, count=ints_get(s,1,0), row=8+7*count in
    count<0 || row+6>=ints_len(s) ? arena_set2(s,0,3,4,at) :
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
      row,kind),row+1,prefix),row+2,binding),row+3,right),row+4,chain),
      row+5,at),row+6,at),1,count+1),2,count+1);

/// Computes updated state for parser-graph pg token begin.
fn pg_token_begin(s:ints,u:ints,g:ints,mode:int,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let a=ints_get(u,at,-1),
      b=mode==7 ? ints_get(u,at+1,-1) : -1,
      slot=5*pg_punctuation(a,b) in
    mode==1 || mode==4 ? ints_set(ints_set(pg_token_finish(s,u,at),2,0),3,mode) :
    ints_set(
      mode==2 || mode==3 || mode==5 ?
        pg_token_row(pg_token_finish(s,u,at),(mode==2 ? 9 : 1)+(0)*256,-1,0,0,at) :
        pg_token_row(pg_token_finish(s,u,at),(ints_get(g,slot,8))+(ints_get(g,slot+1,0))*256,ints_get(g,slot+2,-1),ints_get(g,slot+3,0),ints_get(g,slot+4,0),at),
      3,mode);

/// Computes updated state for parser-graph pg token eof.
fn pg_token_eof(s:ints,u:ints,at:int) -> ints
  ensures ints_len(result)==ints_len(s)
  = let count=ints_get(s,1,0) in
    count<0 || 8+7*count+6>=ints_len(s) ? arena_set2(s,0,3,4,at) :
    ints_set(ints_set(pg_token_row(pg_token_finish(s,u,at),(0)+(0)*256,-1,0,0,at),1,count),0,1);

// Shared token transition. The mark may come from a trace region or
// directly from the current lexer state without allocating that region.
/// Computes updated state for parser-graph pg token apply.
fn pg_token_apply(s:ints,i:int,m:int,u:ints,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = let active=ints_get(s,2,0),
      mode=ints_get(s,3,0), c=ints_get(u,i,-1) in
    ints_get(s,0,3)!=0 ? s :
    m==200 ? arena_set2(s,0,2,4,i) :
    m==201 ? arena_set2(s,0,2,4,ints_get(s,8+7*(active-1)+5,i)) :
    i==ints_len(u) ? (m==0 ? pg_token_eof(s,u,i) : arena_set2(s,0,3,4,i)) :
    c<0 || c>65535 ? arena_set2(s,0,3,4,i) :
    m>=101 && m<=107 ? pg_token_begin(s,u,g,m-100,i) :
    m>=0 && m<=5 || m>=10 && m<=15 ?
      (active>0 && mode==2 && c==46 ? ints_set(s,8+7*(active-1),1) : s) :
    arena_set2(s,0,3,4,i);

/// Computes updated state for parser-graph pg token step.
fn pg_token_step(s:ints,i:int,marks:ints,u:ints,g:ints) -> ints
  ensures ints_len(result)==ints_len(s)
  = pg_token_apply(s,i,ints_get(marks,i,-1),u,g);

/// Computes updated state for parser-graph pg tokens.
fn pg_tokens(work:ints,marks:ints,units:ints,grammar:ints) -> ints
  ensures ints_len(result)==ints_len(work)
  = ints_len(work)<8 || ints_len(marks)!=ints_len(units)+1 || ints_len(grammar)!=3200 ?
      arena_set2(work,0,3,4,0) :
    iterate(pg_token_step,ints_len(marks),
      ints_set(ints_set(ints_set(ints_set(ints_set(work,0,0),1,0),2,0),3,0),4,0),
      marks,units,grammar);
