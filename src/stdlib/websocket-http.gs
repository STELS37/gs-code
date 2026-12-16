// WebSocket upgrade admission consumes canonical HTTP field descriptors.
// It does not parse HTTP again. Compose with http-server, http-response and
// websocket modules. Output on success: 0=1, 1=key byte start, 2=key length.
fn ws_http_target_byte(kind:int,i:int)->int =
  kind==1 ? ints_get(ints(119,101,98,115,111,99,107,101,116),i,-1) :
    ints_get(ints(117,112,103,114,97,100,101),i,-1);
// Token-list state: phase bits 0..1; matching prefix bits 2..5;
// matched-token flag bit 6; nonempty protocol-version flag bit 7.
fn ws_http_list_step(state:int,i:int,input:ints,start:int,n:int,kind:int)->int =
  state==4294967295 ? state :
  let c=i==n?44:wire_byte(input,start+i) in
  let phase=u32_and(state,3) in let matched=u32_and(u32_shr(state,2),15) in
  let found=u32_and(state,64) in let version=u32_and(state,128) in
  let length=kind==1?9:7 in
  c==44 ?
    (phase==2 && version==0 ? 4294967295 : found+(found==0 && matched==length?64:0)) :
  http_ows(c) ?
    (phase==2 && version==0 ? 4294967295 : phase==1 || phase==2 ? u32_add(u32_sub(state,phase),3) : state) :
  c==47 ? (kind==1 && phase==1 ? found+62 : 4294967295) :
  !http_tchar(c) || phase==3 ? 4294967295 :
  phase==2 ? found+190 :
  let next=matched<length && http_lower(c)==ws_http_target_byte(kind,matched)?matched+1:15 in
  found+4*next+1;
fn ws_http_list(input:ints,start:int,n:int,kind:int)->int =
  iterate(ws_http_list_step,n+1,0,input,start,n,kind);
fn ws_http_header_end(s:ints)->ints =
  ints_get(s,0,0)>=400 ? s :
  ints_get(s,3,0)==0 || ints_get(s,4,0)==0 || ints_get(s,5,0)!=1 || ints_get(s,6,0)!=1 ? ws_frame_fail(s,400) :
  ints_get(s,7,0)==0 ? ws_frame_fail(s,426) : ints_set(s,0,1);
fn ws_http_field(s:ints,i:int,request:ints,input:ints)->ints =
  ints_get(s,0,0)>=400 ? s :
  i==ints_get(request,25,0) ? ws_http_header_end(s) :
  let at=32+5*i in
  ints_get(request,at,0)!=1 ? s :
  let start=ints_get(request,at+1,0) in let n=ints_get(request,at+2,0) in
  let value=ints_get(request,at+3,0) in let count=ints_get(request,at+4,0) in
  start+n>4*ints_len(input) || value+count>4*ints_len(input) ? ws_frame_fail(s,400) :
  http_equal(input,start,n,ints(115,101,99,45,119,101,98,115,111,99,107,101,116,45,107,101,121)) ?
    (ints_get(s,5,0)!=0 || !ws_key_valid(input,value,value+count) ? ws_frame_fail(s,400) :
      ints_set(ints_set(ints_set(s,1,value),2,count),5,1)) :
  http_equal(input,start,n,ints(115,101,99,45,119,101,98,115,111,99,107,101,116,45,118,101,114,115,105,111,110)) ?
    (ints_get(s,6,0)!=0 ? ws_frame_fail(s,400) :
      ints_set(ints_set(s,6,1),7,http1_match(input,value,count,ints(49,51))?1:0)) :
  let kind=http_equal(input,start,n,ints(117,112,103,114,97,100,101))?1:
    http_equal(input,start,n,ints(99,111,110,110,101,99,116,105,111,110))?2:0 in
  kind==0 ? s :
  let state=ws_http_list(input,value,count,kind) in
  state==4294967295 ? ws_frame_fail(s,400) :
  ints_set(s,kind==1?3:4,ints_get(s,kind==1?3:4,0)!=0 || u32_and(state,64)!=0 ? 1 : 0);
fn ws_http_headers(s:ints,request:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 || ints_len(request)<32 || http_status(request)!=1 ||
    5*ints_get(request,25,0)>ints_len(request)-32 ||
    ints_get(request,7,0)!=1 || !http1_method_is(request,input,ints(71,69,84)) ||
    http_server_status(request,input,4294967295)!=1 ? ws_frame_fail(s,400) :
    iterate(ws_http_field,ints_get(request,25,0)+1,iterate(ws_clear,32,s),request,input);
fn ws_http_error(s:ints,request:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let status=ints_get(s,3,500) in
    let a=http1_out_decimal(http1_out_literal(http1_out_init(s),ints(72,84,84,80,47,49,46,49,32)),
      status>=400 && status<=599?status:500) in
    http1_out_literal(a,ints(32,13,10,67,111,110,110,101,99,116,105,111,110,58,32,99,108,111,115,101,
      13,10,67,111,110,116,101,110,116,45,76,101,110,103,116,104,58,32,48,13,10,
      83,101,99,45,87,101,98,83,111,99,107,101,116,45,86,101,114,115,105,111,110,58,32,49,51,13,10,13,10));
fn ws_server_close(s:ints,code:int)->ints =
  ints_len(s)<17 ? ws_frame_fail(s,1009) :
  let valid=code==1002 || code==1007 || code==1009 ? code : 1011 in
  let out=ws_put(ws_put(ws_put(ws_put(s,64,136),65,2),66,u32_shr(valid,8)),67,u32_and(valid,255)) in
  ws_send_commit(ints_set(ints_set(ints_set(out,0,1),1,64),2,4),0,0,0,1);
fn ws_server_control(s:ints,request:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let event=ints_get(request,0,0) in
    event==8 || event==9 ? ws_send_range(s,request,ints_get(request,23,0),ints_get(request,24,0),
      event==9?10:8,1,0,0) :
    event==0 || event==10 ? ws_frame_fail(s,204) : ws_server_close(s,event);
