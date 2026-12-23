// Connected HTTP server policy composes the canonical stdlib/http.gs codec.
// No second framing parser lives in the transport. Request metadata and
// borrowed body descriptors are shared with HTTP and WebSocket consumers.
fn http_server_feed(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = http_feed(ints_get(s,30,0)==1?s:http_begin(s),input,n);
fn http_server_host_char(ok:bool,i:int,input:ints,start:int)->bool =
  let c=wire_byte(input,start+i) in ok && c>=33 && c<=126;
// 0 no expectation, 100 valid continue, otherwise an HTTP error response.
fn http_server_field_status(code:int,i:int,request:ints,input:ints)->int =
  code>=400 ? code :
  let at=32+5*i in let kind=ints_get(request,at,0) in
  let start=ints_get(request,at+1,0) in let n=ints_get(request,at+2,0) in
  let value=ints_get(request,at+3,0) in let count=ints_get(request,at+4,0) in
  kind!=1 && kind!=3 ? code :
  http_equal(input,start,n,ints(104,111,115,116)) ?
    (count==0 || !iterate(http_server_host_char,count,true,input,value) ? 400 : code) :
  http_equal(input,start,n,ints(101,120,112,101,99,116)) ?
    (kind==3 ? 400 : http_equal(input,value,count,ints(49,48,48,45,99,111,110,116,105,110,117,101)) ? 100 : 417) : code;
fn http_server_fields(request:ints,input:ints)->int =
  iterate(http_server_field_status,ints_get(request,25,0),0,request,input);
fn http_server_status(request:ints,input:ints,bodyLimit:int)->int =
  let code=http_status(request) in
  code==2 ? 400 : code==3 ? (ints_get(request,8,0)==0?431:413) :
  code==4 ? 500 : code==5 ? 501 : code==6 ? 413 :
  ints_get(request,10,0)>bodyLimit ||
    (ints_get(request,12,0)!=0 && ints_get(request,13,0)>bodyLimit) ||
    (ints_get(request,8,0)!=0 && ints_get(request,14,0)==1 &&
      ints_get(request,10,0)+ints_get(request,21,0)>bodyLimit) ? 413 :
  let fields=http_server_fields(request,input) in fields>=400 ? fields : code;
fn http_server_continue(request:ints,input:ints)->bool =
  ints_get(request,7,0)==1 && ints_get(request,8,0)!=0 && http_server_fields(request,input)==100;
fn http_server_close_step(closed:bool,i:int,request:ints,input:ints)->bool =
  closed ? true :
  let at=32+5*i in
  ints_get(request,at,0)!=1 ? false :
  http_equal(input,ints_get(request,at+1,0),ints_get(request,at+2,0),ints(99,111,110,110,101,99,116,105,111,110)) &&
  http_equal(input,ints_get(request,at+3,0),ints_get(request,at+4,0),ints(99,108,111,115,101));
fn http_server_keep_alive(request:ints,input:ints)->bool =
  ints_get(request,7,0)==1 && !iterate(http_server_close_step,ints_get(request,25,0),false,request,input);
