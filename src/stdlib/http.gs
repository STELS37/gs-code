// HTTP/1 request framing over packed bytes. Depends on stdlib/wire.gs.
// The owned state retains offsets, never copies header or body strings.
// http_feed borrows an append-only cumulative input and resumes at word 1.
// Status: 0 incomplete, 1 complete, 2 syntax/framing, 3 descriptor capacity,
// 4 argument geometry, 5 unsupported transfer coding, 6 u32 wire extent.
// Header words and five-word descriptor layout are described in NATIVE_WIRE.
fn http_header_words()->int ensures result==32 = 32;
fn http_status(s:ints)->int = ints_get(s,0,3);
fn http_pos(s:ints)->int = ints_get(s,1,0);
fn http_phase(s:ints)->int = ints_get(s,2,0);
fn http_error_at(s:ints,status:int,p:int)->ints = ints_set(ints_set(s,0,status),28,p);
fn http_error(s:ints,status:int)->ints = http_error_at(s,status,http_pos(s));
fn http_phase_set(s:ints,phase:int)->ints = ints_set(s,2,phase);
fn http_begin(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? http_error(s,3) :
    ints_set(ints_set(iterate(wire_zero,32,s),30,1),31,128);
fn http_lower(c:int)->int = c>=65 && c<=90 ? c+32 : c;
fn http_ows(c:int)->bool = c==32 || c==9;
fn http_tchar(c:int)->bool = wire_alnum(c) || c==33 || c==35 || c==36 || c==37 || c==38 || c==39 ||
  c==42 || c==43 || c==45 || c==46 || c==94 || c==95 || c==96 || c==124 || c==126;
fn http_value_char(c:int)->bool = c==9 || (c>=32 && c<=255 && c!=127);
fn http_eq_step(ok:bool,i:int,input:ints,start:int,expected:ints)->bool =
  ok && http_lower(wire_byte(input,start+i))==ints_get(expected,i,-1);
fn http_equal(input:ints,start:int,n:int,expected:ints)->bool =
  n==ints_len(expected) && iterate(http_eq_step,n,true,input,start,expected);
fn http_field_kind(input:ints,start:int,n:int)->int =
  http_equal(input,start,n,ints(99,111,110,116,101,110,116,45,108,101,110,103,116,104)) ? 1 :
  http_equal(input,start,n,ints(116,114,97,110,115,102,101,114,45,101,110,99,111,100,105,110,103)) ? 2 :
  http_equal(input,start,n,ints(104,111,115,116)) ? 3 :
  http_equal(input,start,n,ints(99,111,110,110,101,99,116,105,111,110)) ? 4 : 0;
fn http_add(s:ints,kind:int,a:int,b:int,c:int,d:int)->ints =
  http_status(s)!=0 ? s :
  let count=ints_get(s,25,0) in let at=32+5*count in
  at>ints_len(s)-5 || at>1073741818 ? http_error(s,3) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    at,kind),at+1,a),at+2,b),at+3,c),at+4,d),25,count+1),31,4*(at+5));
fn http_done(s:ints)->ints =
  let end=http_pos(s)+1 in ints_set(ints_set(s,0,1),9,end);
fn http_decimal_commit(s:ints)->ints =
  http_status(s)!=0 ? s :
  ints_get(s,22,0)==0 ? http_error(s,2) :
  let value=ints_get(s,21,0) in
  ints_get(s,12,0)!=0 && ints_get(s,13,0)!=value ? http_error(s,2) :
  ints_set(ints_set(s,12,1),13,value);
fn http_decimal_reset(s:ints)->ints = ints_set(ints_set(ints_set(s,21,0),22,0),26,0);
fn http_decimal_step(s:ints,i:int,input:ints)->ints =
  http_status(s)!=0 ? s :
  let p=ints_get(s,19,0)+i in let c=wire_byte(input,p) in
  let value=ints_get(s,21,0) in
  c>=48 && c<=57 ?
    (ints_get(s,26,0)==2 ? http_error_at(s,2,p) :
      value>429496729 || (value==429496729 && c>53) ? http_error_at(s,6,p) :
      ints_set(ints_set(ints_set(s,21,10*value+c-48),22,1),26,1)) :
  http_ows(c) ? (ints_get(s,22,0)==0 ? s : ints_set(s,26,2)) :
  c==44 ? http_decimal_reset(http_decimal_commit(s)) : http_error_at(s,2,p);
fn http_content_length(s:ints,input:ints)->ints =
  http_decimal_commit(iterate(http_decimal_step,ints_get(s,20,0)-ints_get(s,19,0),http_decimal_reset(s),input));
fn http_transfer_encoding(s:ints,input:ints)->ints =
  let start=ints_get(s,19,0) in let n=ints_get(s,20,0)-start in
  let old=ints_get(s,14,0) in
  http_equal(input,start,n,ints(99,104,117,110,107,101,100)) ?
    (old==1 ? http_error(s,2) : ints_set(s,14,old==0 ? 1 : 2)) : ints_set(s,14,2);
fn http_connection_token(s:ints,input:ints)->ints =
  let start=ints_get(s,21,0) in let n=ints_get(s,22,0)-start in
  let flags=ints_get(s,16,0) in
  http_equal(input,start,n,ints(99,108,111,115,101)) ? ints_set(s,16,u32_or(flags,1)) :
  http_equal(input,start,n,ints(107,101,101,112,45,97,108,105,118,101)) ? ints_set(s,16,u32_or(flags,2)) : s;
fn http_connection_step(s:ints,i:int,input:ints)->ints =
  http_status(s)!=0 ? s :
  let p=ints_get(s,19,0)+i in let end=ints_get(s,20,0) in
  let c=p==end ? 44 : wire_byte(input,p) in
  c==44 ? ints_set(ints_set(ints_set(http_connection_token(s,input),21,p+1),22,p+1),26,0) :
  http_ows(c) ? (ints_get(s,26,0)==0 ? ints_set(ints_set(s,21,p+1),22,p+1) : ints_set(s,26,2)) :
  !http_tchar(c) || ints_get(s,26,0)==2 ? http_error_at(s,2,p) : ints_set(ints_set(s,22,p+1),26,1);
fn http_connection(s:ints,input:ints)->ints =
  let start=ints_get(s,19,0) in
  iterate(http_connection_step,ints_get(s,20,0)-start+1,ints_set(ints_set(ints_set(s,21,start),22,start),26,0),input);
fn http_field_semantics(s:ints,input:ints,kind:int)->ints =
  kind==1 ? http_content_length(s,input) :
  kind==2 ? http_transfer_encoding(s,input) :
  kind==3 ? (ints_get(s,15,0)!=0 ? http_error(s,2) : ints_set(s,15,1)) :
  kind==4 ? http_connection(s,input) : s;
fn http_field_registered(s:ints,trailer:bool)->ints =
  http_status(s)!=0 ? s :
    http_phase_set(ints_set(s,trailer ? 23 : 11,ints_get(s,trailer ? 23 : 11,0)+1),trailer ? 17 : 5);
fn http_field_finish(s:ints,input:ints)->ints =
  let start=ints_get(s,17,0) in let count=ints_get(s,18,0) in
  let value=ints_get(s,19,0) in let length=ints_get(s,20,0)-value in
  let kind=http_field_kind(input,start,count) in let trailer=ints_get(s,27,0)==1 in
  let checked=trailer ? (kind!=0 ? http_error(s,2) : s) : http_field_semantics(s,input,kind) in
  http_field_registered(http_add(checked,trailer ? 3 : 1,start,count,value,length),trailer);
fn http_body_registered(s:ints)->ints =
  http_status(s)!=0 ? s : ints_set(s,24,ints_get(s,24,0)+1);
fn http_body_descriptor(s:ints,start:int,count:int)->ints =
  http_body_registered(http_add(s,2,start,count,0,0));
fn http_headers_finish(s:ints)->ints =
  let start=http_pos(s)+1 in
  let transfer=ints_get(s,14,0) in let length=ints_get(s,13,0) in
  let bad=(ints_get(s,7,0)==1 && ints_get(s,15,0)!=1) ||
    (transfer!=0 && (ints_get(s,12,0)!=0 || ints_get(s,7,0)==0)) in
  let t=ints_set(s,8,start) in
  bad ? http_error(t,2) :
  transfer==2 ? http_error(t,5) :
  transfer==1 ? http_phase_set(http_decimal_reset(t),10) :
  length==0 ? http_done(t) :
  length>4294967295-start ? http_error(t,6) :
  http_phase_set(ints_set(http_body_descriptor(t,start,length),21,length),16);
fn http_start_field(s:ints,c:int)->ints =
  c==13 ? http_phase_set(s,ints_get(s,27,0)==1 ? 19 : 9) :
  !http_tchar(c) ? http_error(s,2) :
  http_phase_set(ints_set(ints_set(s,17,http_pos(s)),18,1),6);
fn http_field_name(s:ints,c:int)->ints =
  let next=http_pos(s)+1 in
  http_tchar(c) ? ints_set(s,18,ints_get(s,18,0)+1) :
  c==58 ? http_phase_set(ints_set(ints_set(s,19,next),20,next),7) : http_error(s,2);
fn http_field_value(s:ints,c:int)->ints =
  let next=http_pos(s)+1 in
  c==13 ? http_phase_set(s,8) : !http_value_char(c) ? http_error(s,2) :
  http_ows(c) ? (next-1==ints_get(s,19,0) ? ints_set(ints_set(s,19,next),20,next) : s) :
  ints_set(s,20,next);
fn http_version_char(i:int)->int = i==0 ? 72 : i==1 || i==2 ? 84 : i==3 ? 80 : i==4 ? 47 : i==5 ? 49 : 46;
fn http_method(s:ints,c:int)->ints =
  http_tchar(c) ? ints_set(s,4,ints_get(s,4,0)+1) :
  c==32 && ints_get(s,4,0)>0 ? http_phase_set(ints_set(s,5,http_pos(s)+1),1) :
  c==13 && ints_get(s,4,0)==0 ? http_phase_set(s,20) : http_error(s,2);
fn http_target(s:ints,c:int)->ints =
  c==32 && ints_get(s,6,0)>0 ? http_phase_set(ints_set(s,22,0),2) :
  c>32 && c<127 && c!=35 ? ints_set(s,6,ints_get(s,6,0)+1) : http_error(s,2);
fn http_version(s:ints,c:int)->ints =
  let p=ints_get(s,22,0) in
  p==7 ? (c==48 || c==49 ? http_phase_set(ints_set(s,7,c-48),3) : http_error(s,2)) :
  c==http_version_char(p) ? ints_set(s,22,p+1) : http_error(s,2);
fn http_chunk_size(s:ints,c:int)->ints =
  let digit=wire_hex_value(c) in let value=ints_get(s,21,0) in
  digit>=0 ? (value>268435455 ? http_error(s,6) : ints_set(ints_set(s,21,16*value+digit),22,1)) :
  ints_get(s,22,0)==0 ? http_error(s,2) :
  c==13 ? http_phase_set(s,12) :
  c==59 ? http_phase_set(ints_set(s,26,1),11) :
  http_ows(c) ? http_phase_set(ints_set(s,26,0),11) : http_error(s,2);
fn http_chunk_extension(s:ints,c:int)->ints =
  let p=ints_get(s,26,0) in
  p==7 ? (c==34 ? ints_set(s,26,6) : c==92 ? ints_set(s,26,8) : http_value_char(c) ? s : http_error(s,2)) :
  p==8 ? (http_value_char(c) ? ints_set(s,26,7) : http_error(s,2)) :
  p==0 ? (http_ows(c) ? s : c==59 ? ints_set(s,26,1) : http_error(s,2)) :
  p==1 ? (http_ows(c) ? s : http_tchar(c) ? ints_set(s,26,2) : http_error(s,2)) :
  p==4 ? (http_ows(c) ? s : c==34 ? ints_set(s,26,7) : http_tchar(c) ? ints_set(s,26,5) : http_error(s,2)) :
  c==13 ? http_phase_set(s,12) : c==59 ? ints_set(s,26,1) :
  (p==2 || p==3) && c==61 ? ints_set(s,26,4) :
  http_ows(c) ? ints_set(s,26,p==2 || p==3 ? 3 : 6) :
  (p==2 || p==5) && http_tchar(c) ? s : http_error(s,2);
fn http_chunk_begin(s:ints)->ints =
  let size=ints_get(s,21,0) in let start=http_pos(s)+1 in
  size==0 ? http_phase_set(ints_set(s,27,1),17) :
  size>4294967295-start || size>4294967295-ints_get(s,10,0) ? http_error(s,6) :
  http_phase_set(http_body_descriptor(s,start,size),13);
fn http_body_byte(s:ints,chunked:bool)->ints =
  let remaining=ints_get(s,21,0)-1 in let total=ints_get(s,10,0)+1 in
  let t=ints_set(ints_set(s,21,remaining),10,total) in
  remaining!=0 ? t : chunked ? http_phase_set(t,14) : http_done(t);
fn http_dispatch(s:ints,c:int,input:ints)->ints =
  let phase=http_phase(s) in
  phase==0 ? http_method(s,c) : phase==1 ? http_target(s,c) : phase==2 ? http_version(s,c) :
  phase==3 ? (c==13 ? http_phase_set(s,4) : http_error(s,2)) :
  phase==4 ? (c==10 ? http_phase_set(s,5) : http_error(s,2)) :
  phase==5 || phase==17 ? http_start_field(s,c) :
  phase==6 ? http_field_name(s,c) : phase==7 ? http_field_value(s,c) :
  phase==8 ? (c==10 ? http_field_finish(s,input) : http_error(s,2)) :
  phase==9 ? (c==10 ? http_headers_finish(s) : http_error(s,2)) :
  phase==10 ? http_chunk_size(s,c) : phase==11 ? http_chunk_extension(s,c) :
  phase==12 ? (c==10 ? http_chunk_begin(s) : http_error(s,2)) :
  phase==13 ? http_body_byte(s,true) :
  phase==14 ? (c==13 ? http_phase_set(s,15) : http_error(s,2)) :
  phase==15 ? (c==10 ? http_phase_set(http_decimal_reset(s),10) : http_error(s,2)) :
  phase==16 ? http_body_byte(s,false) :
  phase==19 ? (c==10 ? http_done(s) : http_error(s,2)) :
  phase==20 ? (c==10 ? http_phase_set(ints_set(s,3,http_pos(s)+1),0) : http_error(s,2)) : http_error(s,2);
fn http_step(s:ints,i:int,input:ints)->ints =
  http_status(s)!=0 ? s :
  let p=http_pos(s) in ints_set(http_dispatch(s,wire_byte(input,p),input),1,p+1);
fn http_feed(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? http_error(s,3) :
    n<http_pos(s) || n>4294967295 || n>4*ints_len(input) || n<0 ? http_error(s,4) :
    iterate(http_step,n-http_pos(s),s,input);
fn http_request(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = http_feed(http_begin(s),input,n);

// Materialize a parsed body only on demand. Other consumers can borrow
// the descriptor spans directly. This kernel also serves chunked bodies.
fn http_copy_byte(s:ints,i:int,input:ints,start:int)->ints = wire_push(s,wire_byte(input,start+i));
fn http_copy_descriptor(s:ints,i:int,input:ints,metadata:ints)->ints =
  wire_status(s)!=1 ? s :
  let at=32+5*i in
  ints_get(metadata,at,0)!=2 ? s :
  let start=ints_get(metadata,at+1,0) in let count=ints_get(metadata,at+2,0) in
  start<0 || count<0 || start>4*ints_len(input) || count>4*ints_len(input)-start ? wire_fail(s,4) :
  iterate(http_copy_byte,count,s,input,start);
fn http_body_finish(s:ints,expected:int)->ints =
  wire_status(s)==1 && wire_count(s)!=expected ? wire_fail(s,4) : s;
fn http_body(s:ints,input:ints,metadata:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<8 ? wire_fail(s,3) :
    let count=ints_get(metadata,25,0) in
    ints_len(metadata)<32 || http_status(metadata)!=1 || count<0 || 5*count>ints_len(metadata)-32 ? wire_fail(wire_init(s),4) :
    http_body_finish(iterate(http_copy_descriptor,count,wire_init(s),input,metadata),ints_get(metadata,10,0));
