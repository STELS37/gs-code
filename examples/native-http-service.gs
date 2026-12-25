// Compile with the native HTTP runtime. The three regions are the owned
// response, parsed request (including borrowed body spans), and borrowed wire.
// Routing and response construction are GS source, not host callbacks.
import std/http1

fn native_http_service(out:ints,request:ints,wire:ints)->ints =
  let head=http1_method_is(request,wire,ints(72,69,65,68)) in
  let get=http1_method_is(request,wire,ints(71,69,84)) in
  let post=http1_method_is(request,wire,ints(80,79,83,84)) in
  let json=ints(97,112,112,108,105,99,97,116,105,111,110,47,106,115,111,110) in
  let binary=ints(97,112,112,108,105,99,97,116,105,111,110,47,111,99,116,101,116,45,115,116,114,101,97,109) in
  let mimeText=ints(116,101,120,116,47,112,108,97,105,110) in
  (get || head) && http1_target_is(request,wire,ints(47,104,101,97,108,116,104)) ?
    http1_reply_literal(out,200,json,ints(123,34,114,117,110,116,105,109,101,34,58,34,71,83,34,44,34,111,107,34,58,116,114,117,101,125),head) :
  post && http1_target_is(request,wire,ints(47,101,99,104,111)) ?
    http1_reply_request(out,200,binary,request,wire,false) :
  (get || head) && http1_target_is(request,wire,ints(47)) ?
    http1_reply_literal(out,200,mimeText,ints(71,83,32,110,97,116,105,118,101,32,72,84,84,80,10),head) :
  http1_reply_literal(out,404,mimeText,ints(78,111,116,32,102,111,117,110,100,10),head);
