// HTTP responses compose canonical stdlib/http.gs borrowed request spans.
// The first 16 output words describe a byte span [start,count]; callers
// send it only when status word 0 equals 1. All body bytes are explicit.
fn http1_out_fail(out:ints)->ints = ints_set(ints_set(out,0,0),2,0);
fn http1_out_init(out:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(out,0,1),1,64),2,0),3,0),4,0);
fn http1_out_push(out:ints,c:int)->ints =
  ints_get(out,0,0)!=1 ? out :
  let n=ints_get(out,2,0) in
  let at=64+n in
  c<0 || c>255 || at>=4*ints_len(out) ? http1_out_fail(out) :
  let word=u32_shr(at,2) in
  let shift=8*u32_and(at,3) in
  let mask=u32_xor(4294967295,u32_shl(255,shift)) in
  ints_set(ints_set(out,word,u32_or(u32_and(ints_get(out,word,0),mask),u32_shl(c,shift))),2,n+1);
fn http1_out_literal_step(out:ints,i:int,bytes:ints)->ints =
  http1_out_push(out,ints_get(bytes,i,-1));
fn http1_out_literal(out:ints,bytes:ints)->ints =
  iterate(http1_out_literal_step,ints_len(bytes),out,bytes);
fn http1_out_copy_step(out:ints,i:int,bytes:ints,start:int)->ints =
  http1_out_push(out,wire_byte(bytes,start+i));
fn http1_out_copy(out:ints,bytes:ints,start:int,n:int)->ints =
  start<0 || n<0 || start+n>4*ints_len(bytes) ? http1_out_fail(out) :
  iterate(http1_out_copy_step,n,out,bytes,start);
// Decimal formatting is exact over the physical u32 byte-span domain.
// A fixed ten-place traversal avoids a host formatting/runtime dependency.
fn http1_decimal_digit(n:int,place:int)->int =
  n>=9*place ? 9 : n>=8*place ? 8 : n>=7*place ? 7 :
  n>=6*place ? 6 : n>=5*place ? 5 : n>=4*place ? 4 :
  n>=3*place ? 3 : n>=2*place ? 2 : n>=place ? 1 : 0;
fn http1_decimal_step(out:ints,i:int)->ints =
  let place=ints_get(ints(1000000000,100000000,10000000,1000000,100000,10000,1000,100,10,1),i,1) in
  let n=ints_get(out,3,0) in
  let digit=http1_decimal_digit(n,place) in
  let active=ints_get(out,4,0)!=0 || digit!=0 || i==9 in
  let next=ints_set(ints_set(out,3,n-digit*place),4,active?1:0) in
  active ? http1_out_push(next,48+digit) : next;
fn http1_out_decimal(out:ints,n:int)->ints =
  n<0 || n>4294967295 ? http1_out_fail(out) :
  iterate(http1_decimal_step,10,ints_set(ints_set(out,3,n),4,0));
fn http1_mime_step(ok:bool,i:int,mime:ints)->bool =
  let c=ints_get(mime,i,-1) in ok && c>=32 && c<=126;
fn http1_reply_header(out:ints,status:int,mime:ints,n:int)->ints =
  status<200 || status>599 || n<0 || n>4294967295 || ints_len(out)<16 ||
    ints_len(mime)==0 || !iterate(http1_mime_step,ints_len(mime),true,mime) ? http1_out_fail(out) :
  let a=http1_out_decimal(http1_out_literal(http1_out_init(out),ints(72,84,84,80,47,49,46,49,32)),status) in
  let b=http1_out_literal(a,ints(32,13,10,67,111,110,116,101,110,116,45,84,121,112,101,58,32)) in
  let c=http1_out_literal(b,mime) in
  let d=status==204 ? c : http1_out_decimal(http1_out_literal(c,ints(13,10,67,111,110,116,101,110,116,45,76,101,110,103,116,104,58,32)),status==205?0:n) in
  ints_get(out,5,0)==1 ?
    http1_out_literal(d,ints(13,10,67,111,110,110,101,99,116,105,111,110,58,32,107,101,101,112,45,97,108,105,118,101,13,10,13,10)) :
    http1_out_literal(d,ints(13,10,67,111,110,110,101,99,116,105,111,110,58,32,99,108,111,115,101,13,10,13,10));
fn http1_reply(out:ints,status:int,mime:ints,body:ints,start:int,n:int,head:bool)->ints =
  let header=http1_reply_header(out,status,mime,n) in
  head || status==204 || status==205 || status==304 ? header : http1_out_copy(header,body,start,n);
fn http1_reply_literal(out:ints,status:int,mime:ints,body:ints,head:bool)->ints =
  let header=http1_reply_header(out,status,mime,ints_len(body)) in
  head || status==204 || status==205 || status==304 ? header : http1_out_literal(header,body);
fn http1_match_step(ok:bool,i:int,wire:ints,start:int,chars:ints)->bool =
  ok && wire_byte(wire,start+i)==ints_get(chars,i,-1);
fn http1_match(wire:ints,start:int,n:int,chars:ints)->bool =
  start>=0 && start+n<=4*ints_len(wire) && n==ints_len(chars) &&
    iterate(http1_match_step,n,true,wire,start,chars);
fn http1_method_is(request:ints,wire:ints,chars:ints)->bool =
  http1_match(wire,ints_get(request,3,0),ints_get(request,4,0),chars);
fn http1_target_is(request:ints,wire:ints,chars:ints)->bool =
  http1_match(wire,ints_get(request,5,0),ints_get(request,6,0),chars);
// Echo/forward a canonical decoded body without a second body allocation.
fn http1_reply_descriptor(out:ints,i:int,request:ints,wire:ints)->ints =
  let at=32+5*i in
  ints_get(request,at,0)!=2 ? out :
  http1_out_copy(out,wire,ints_get(request,at+1,0),ints_get(request,at+2,0));
fn http1_reply_body_count(n:int,i:int,request:ints)->int =
  n<0 || n>4294967295 ? 4294967296 :
  let at=32+5*i in
  ints_get(request,at,0)!=2 ? n :
  let size=ints_get(request,at+2,0) in
  size<0 || size>4294967295 ? 4294967296 :
  let total=u32_add(n,size) in total<n ? 4294967296 : total;
fn http1_reply_request(out:ints,status:int,mime:ints,request:ints,wire:ints,head:bool)->ints =
  let count=ints_get(request,25,0) in
  http_status(request)!=1 || count<0 || 5*count>ints_len(request)-32 ||
    iterate(http1_reply_body_count,count,0,request)!=ints_get(request,10,0) ? http1_out_fail(out) :
  let header=http1_reply_header(out,status,mime,ints_get(request,10,0)) in
  head || status==204 || status==205 || status==304 ? header :
  iterate(http1_reply_descriptor,count,header,request,wire);
fn http1_error_reply(out:ints,request:ints,wire:ints)->ints =
  let code=ints_get(out,3,500) in
  let head=http1_method_is(request,wire,ints(72,69,65,68)) in
  http1_reply_literal(out,code>=400&&code<=599?code:500,
    ints(116,101,120,116,47,112,108,97,105,110),ints(),head);
