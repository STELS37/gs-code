// Module: src/stdlib/http_bundle.gs
// Role: Consolidated domain module: src/stdlib/http_bundle.gs.
// Returns: Deterministic scalar/status result or updated immutable/region state handle.
// Effects: Pure-GS zero-libc computation with no hidden global mutation or libc calls.
// Safety: Zero behavior/ABI changes; comment-only header, zero libc, fail-closed bounds.
// Invariants: fn params <= 6; iterate() nargs <= 6; deterministic W^X-compatible pure GS.

// Consolidated domain module: src/stdlib/http_bundle.gs
// Members: src/stdlib/http-response.gs, src/stdlib/http-server.gs, src/stdlib/http.gs, src/stdlib/http1-json.gs, src/stdlib/http1-text.gs, src/stdlib/http1.gs

// === begin src/stdlib/http-response.gs ===
// HTTP responses compose canonical stdlib/http.gs borrowed request spans.
// The first 16 output words describe a byte span [start,count]; callers
// send it only when status word 0 equals 1. All body bytes are explicit.
/// Mark HTTP/1.x output buffer state as failed.
fn http1_out_fail(out:ints)->ints = ints_set(ints_set(out,0,0),2,0);
/// Initialize HTTP/1.x response output buffer state.
fn http1_out_init(out:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(out,0,1),1,64),2,0),3,0),4,0);
/// Append one byte to the HTTP/1.x response output buffer.
fn http1_out_push(out:ints,c:int)->ints =
  ints_get(out,0,0)!=1 ? out :
  let n=ints_get(out,2,0) in
  let at=64+n in
  c<0 || c>255 || at>=4*ints_len(out) ? http1_out_fail(out) :
  let word=u32_shr(at,2) in
  let shift=8*u32_and(at,3) in
  let mask=u32_xor(4294967295,u32_shl(255,shift)) in
  ints_set(ints_set(out,word,u32_or(u32_and(ints_get(out,word,0),mask),u32_shl(c,shift))),2,n+1);
/// Append one byte of a literal string to the output buffer.
fn http1_out_literal_step(out:ints,i:int,bytes:ints)->ints =
  http1_out_push(out,ints_get(bytes,i,-1));
/// Append a literal byte sequence to the HTTP/1.x output buffer.
fn http1_out_literal(out:ints,bytes:ints)->ints =
  iterate(http1_out_literal_step,ints_len(bytes),out,bytes);
/// Copy one byte from a source slice into the output buffer.
fn http1_out_copy_step(out:ints,i:int,bytes:ints,start:int)->ints =
  http1_out_push(out,wire_byte(bytes,start+i));
/// Copy a bounded byte slice into the HTTP/1.x output buffer.
fn http1_out_copy(out:ints,bytes:ints,start:int,n:int)->ints =
  start<0 || n<0 || start+n>4*ints_len(bytes) ? http1_out_fail(out) :
  iterate(http1_out_copy_step,n,out,bytes,start);
// Decimal formatting is exact over the physical u32 byte-span domain.
// A fixed ten-place traversal avoids a host formatting/runtime dependency.
/// Convert a decimal digit value into its ASCII byte.
fn http1_decimal_digit(n:int,place:int)->int =
  n>=9*place ? 9 : n>=8*place ? 8 : n>=7*place ? 7 :
  n>=6*place ? 6 : n>=5*place ? 5 : n>=4*place ? 4 :
  n>=3*place ? 3 : n>=2*place ? 2 : n>=place ? 1 : 0;
/// Emit one digit during HTTP/1.x decimal integer formatting.
fn http1_decimal_step(out:ints,i:int)->ints =
  let place=ints_get(ints(1000000000,100000000,10000000,1000000,100000,10000,1000,100,10,1),i,1) in
  let n=ints_get(out,3,0) in
  let digit=http1_decimal_digit(n,place) in
  let active=ints_get(out,4,0)!=0 || digit!=0 || i==9 in
  let next=ints_set(ints_set(out,3,n-digit*place),4,active?1:0) in
  active ? http1_out_push(next,48+digit) : next;
/// Format and append an unsigned decimal integer to output.
fn http1_out_decimal(out:ints,n:int)->ints =
  n<0 || n>4294967295 ? http1_out_fail(out) :
  iterate(http1_decimal_step,10,ints_set(ints_set(out,3,n),4,0));
/// Emit one byte of the Content-Type MIME header value.
fn http1_mime_step(ok:bool,i:int,mime:ints)->bool =
  let c=ints_get(mime,i,-1) in ok && c>=32 && c<=126;
/// Emit a standard HTTP/1.x response status line and headers.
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
/// Build a complete HTTP/1.x response with headers and body.
fn http1_reply(out:ints,status:int,mime:ints,body:ints,span:ints)->ints =
  let start=ints_get(span,0,0), n=ints_get(span,1,0), head=ints_get(span,2,0)!=0 in
  let header=http1_reply_header(out,status,mime,n) in
  head || status==204 || status==205 || status==304 ? header : http1_out_copy(header,body,start,n);
/// Build an HTTP/1.x response whose body is a static literal.
fn http1_reply_literal(out:ints,status:int,mime:ints,body:ints,head:bool)->ints =
  let header=http1_reply_header(out,status,mime,ints_len(body)) in
  head || status==204 || status==205 || status==304 ? header : http1_out_literal(header,body);
/// Compare one byte while matching an HTTP token slice.
fn http1_match_step(ok:bool,i:int,wire:ints,start:int,chars:ints)->bool =
  ok && wire_byte(wire,start+i)==ints_get(chars,i,-1);
/// Check whether a slice matches an expected HTTP token.
fn http1_match(wire:ints,start:int,n:int,chars:ints)->bool =
  start>=0 && start+n<=4*ints_len(wire) && n==ints_len(chars) &&
    iterate(http1_match_step,n,true,wire,start,chars);
/// Check whether the parsed HTTP request method matches target.
fn http1_method_is(request:ints,wire:ints,chars:ints)->bool =
  http1_match(wire,ints_get(request,3,0),ints_get(request,4,0),chars);
/// Check whether the parsed HTTP request target matches path.
fn http1_target_is(request:ints,wire:ints,chars:ints)->bool =
  http1_match(wire,ints_get(request,5,0),ints_get(request,6,0),chars);
// Echo/forward a canonical decoded body without a second body allocation.
/// Read reply metadata descriptor from HTTP response state.
fn http1_reply_descriptor(out:ints,i:int,request:ints,wire:ints)->ints =
  let at=32+5*i in
  ints_get(request,at,0)!=2 ? out :
  http1_out_copy(out,wire,ints_get(request,at+1,0),ints_get(request,at+2,0));
/// Return the body byte count recorded in a reply descriptor.
fn http1_reply_body_count(n:int,i:int,request:ints)->int =
  n<0 || n>4294967295 ? 4294967296 :
  let at=32+5*i in
  ints_get(request,at,0)!=2 ? n :
  let size=ints_get(request,at+2,0) in
  size<0 || size>4294967295 ? 4294967296 :
  let total=u32_add(n,size) in total<n ? 4294967296 : total;
/// Format a reply response for a parsed HTTP/1.x request.
fn http1_reply_request(out:ints,status:int,mime:ints,request:ints,wire:ints,head:bool)->ints =
  let count=ints_get(request,25,0) in
  http_status(request)!=1 || count<0 || 5*count>ints_len(request)-32 ||
    iterate(http1_reply_body_count,count,0,request)!=ints_get(request,10,0) ? http1_out_fail(out) :
  let header=http1_reply_header(out,status,mime,ints_get(request,10,0)) in
  head || status==204 || status==205 || status==304 ? header :
  iterate(http1_reply_descriptor,count,header,request,wire);
/// Build a fail-closed HTTP/1.x error response for a status code.
fn http1_error_reply(out:ints,request:ints,wire:ints)->ints =
  let code=ints_get(out,3,500) in
  let head=http1_method_is(request,wire,ints(72,69,65,68)) in
  http1_reply_literal(out,code>=400&&code<=599?code:500,
    ints(116,101,120,116,47,112,108,97,105,110),ints(),head);
// === end src/stdlib/http-response.gs ===

// === begin src/stdlib/http-server.gs ===
// Connected HTTP server policy composes the canonical stdlib/http.gs codec.
// No second framing parser lives in the transport. Request metadata and
// borrowed body descriptors are shared with HTTP and WebSocket consumers.
/// Feed incoming bytes into the streaming HTTP server parser.
fn http_server_feed(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = http_feed(ints_get(s,30,0)==1?s:http_begin(s),input,n);
/// Validate one character inside an HTTP Host header value.
fn http_server_host_char(ok:bool,i:int,input:ints,start:int)->bool =
  let c=wire_byte(input,start+i) in ok && c>=33 && c<=126;
// 0 no expectation, 100 valid continue, otherwise an HTTP error response.
/// Validate parsed status of an HTTP request header field.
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
/// Validate all parsed HTTP request header fields for server use.
fn http_server_fields(request:ints,input:ints)->int =
  iterate(http_server_field_status,ints_get(request,25,0),0,request,input);
/// Return the current HTTP server parser status code.
fn http_server_status(request:ints,input:ints,bodyLimit:int)->int =
  let code=http_status(request) in
  code==2 ? 400 : code==3 ? (ints_get(request,8,0)==0?431:413) :
  code==4 ? 500 : code==5 ? 501 : code==6 ? 413 :
  ints_get(request,10,0)>bodyLimit ||
    (ints_get(request,12,0)!=0 && ints_get(request,13,0)>bodyLimit) ||
    (ints_get(request,8,0)!=0 && ints_get(request,14,0)==1 &&
      ints_get(request,10,0)+ints_get(request,21,0)>bodyLimit) ? 413 :
  let fields=http_server_fields(request,input) in fields>=400 ? fields : code;
/// Check whether the HTTP server parser expects more bytes.
fn http_server_continue(request:ints,input:ints)->bool =
  ints_get(request,7,0)==1 && ints_get(request,8,0)!=0 && http_server_fields(request,input)==100;
/// Scan one Connection header token for the close directive.
fn http_server_close_step(closed:bool,i:int,request:ints,input:ints)->bool =
  closed ? true :
  let at=32+5*i in
  ints_get(request,at,0)!=1 ? false :
  http_equal(input,ints_get(request,at+1,0),ints_get(request,at+2,0),ints(99,111,110,110,101,99,116,105,111,110)) &&
  http_equal(input,ints_get(request,at+3,0),ints_get(request,at+4,0),ints(99,108,111,115,101));
/// Determine whether an HTTP/1.x connection stays alive.
fn http_server_keep_alive(request:ints,input:ints)->bool =
  ints_get(request,7,0)==1 && !iterate(http_server_close_step,ints_get(request,25,0),false,request,input);
// === end src/stdlib/http-server.gs ===

// === begin src/stdlib/http.gs ===
// HTTP/1 request framing over packed bytes. Depends on stdlib/wire.gs.
// The owned state retains offsets, never copies header or body strings.
// http_feed borrows an append-only cumulative input and resumes at word 1.
// Status: 0 incomplete, 1 complete, 2 syntax/framing, 3 descriptor capacity,
// 4 argument geometry, 5 unsupported transfer coding, 6 u32 wire extent.
// Header words and five-word descriptor layout are described in NATIVE_WIRE.
/// Return header word count for a parsed HTTP header block.
fn http_header_words()->int ensures result==32 = 32;
/// Return the current status code of the HTTP parser state.
fn http_status(s:ints)->int = ints_get(s,0,3);
/// Return the current byte cursor position in the HTTP parser.
fn http_pos(s:ints)->int = ints_get(s,1,0);
/// Return the current parsing phase identifier.
fn http_phase(s:ints)->int = ints_get(s,2,0);
/// Record an HTTP parse error code and failing byte offset.
fn http_error_at(s:ints,status:int,p:int)->ints = ints_set(ints_set(s,0,status),28,p);
/// Return the recorded HTTP parse error code.
fn http_error(s:ints,status:int)->ints = http_error_at(s,status,http_pos(s));
/// Transition the HTTP parser state to a new phase.
fn http_phase_set(s:ints,phase:int)->ints = ints_set(s,2,phase);
/// Reset and initialize streaming HTTP parser state.
fn http_begin(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? http_error(s,3) :
    ints_set(ints_set(iterate(wire_zero,32,s),30,1),31,128);
/// Convert an ASCII uppercase letter byte to lowercase.
fn http_lower(c:int)->int = c>=65 && c<=90 ? c+32 : c;
/// Check whether a byte is HTTP optional whitespace (SP/HTAB).
fn http_ows(c:int)->bool = c==32 || c==9;
/// Check whether a byte is a valid RFC 9110 token character.
fn http_tchar(c:int)->bool = wire_alnum(c) || c==33 || c==35 || c==36 || c==37 || c==38 || c==39 ||
  c==42 || c==43 || c==45 || c==46 || c==94 || c==95 || c==96 || c==124 || c==126;
/// Check whether a byte is valid inside an HTTP field value.
fn http_value_char(c:int)->bool = c==9 || (c>=32 && c<=255 && c!=127);
/// Compare one byte pair during case-insensitive HTTP equality.
fn http_eq_step(ok:bool,i:int,input:ints,start:int,expected:ints)->bool =
  ok && http_lower(wire_byte(input,start+i))==ints_get(expected,i,-1);
/// Check equality of two HTTP byte slices.
fn http_equal(input:ints,start:int,n:int,expected:ints)->bool =
  n==ints_len(expected) && iterate(http_eq_step,n,true,input,start,expected);
/// Classify an HTTP header field name into its semantic kind.
fn http_field_kind(input:ints,start:int,n:int)->int =
  http_equal(input,start,n,ints(99,111,110,116,101,110,116,45,108,101,110,103,116,104)) ? 1 :
  http_equal(input,start,n,ints(116,114,97,110,115,102,101,114,45,101,110,99,111,100,105,110,103)) ? 2 :
  http_equal(input,start,n,ints(104,111,115,116)) ? 3 :
  http_equal(input,start,n,ints(99,111,110,110,101,99,116,105,111,110)) ? 4 : 0;
/// Record a parsed byte or token update in the HTTP parser.
fn http_add(s:ints,kind:int,a:int,b:int,c:int,d:int)->ints =
  http_status(s)!=0 ? s :
  let count=ints_get(s,25,0) in let at=32+5*count in
  at>ints_len(s)-5 || at>1073741818 ? http_error(s,3) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,
    at,kind),at+1,a),at+2,b),at+3,c),at+4,d),25,count+1),31,4*(at+5));
/// Check whether HTTP request parsing has reached completion.
fn http_done(s:ints)->ints =
  let end=http_pos(s)+1 in ints_set(ints_set(s,0,1),9,end);
/// Commit an accumulated decimal header integer value.
fn http_decimal_commit(s:ints)->ints =
  http_status(s)!=0 ? s :
  ints_get(s,22,0)==0 ? http_error(s,2) :
  let value=ints_get(s,21,0) in
  ints_get(s,12,0)!=0 && ints_get(s,13,0)!=value ? http_error(s,2) :
  ints_set(ints_set(s,12,1),13,value);
/// Reset decimal integer parsing accumulator state.
fn http_decimal_reset(s:ints)->ints = ints_set(ints_set(ints_set(s,21,0),22,0),26,0);
/// Fold one ASCII digit into the HTTP decimal accumulator.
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
/// Validate and record the HTTP Content-Length header value.
fn http_content_length(s:ints,input:ints)->ints =
  http_decimal_commit(iterate(http_decimal_step,ints_get(s,20,0)-ints_get(s,19,0),http_decimal_reset(s),input));
/// Validate and record the HTTP Transfer-Encoding header.
fn http_transfer_encoding(s:ints,input:ints)->ints =
  let start=ints_get(s,19,0) in let n=ints_get(s,20,0)-start in
  let old=ints_get(s,14,0) in
  http_equal(input,start,n,ints(99,104,117,110,107,101,100)) ?
    (old==1 ? http_error(s,2) : ints_set(s,14,old==0 ? 1 : 2)) : ints_set(s,14,2);
/// Check one Connection header token against known directives.
fn http_connection_token(s:ints,input:ints)->ints =
  let start=ints_get(s,21,0) in let n=ints_get(s,22,0)-start in
  let flags=ints_get(s,16,0) in
  http_equal(input,start,n,ints(99,108,111,115,101)) ? ints_set(s,16,u32_or(flags,1)) :
  http_equal(input,start,n,ints(107,101,101,112,45,97,108,105,118,101)) ? ints_set(s,16,u32_or(flags,2)) : s;
/// Process one byte while parsing the Connection header.
fn http_connection_step(s:ints,i:int,input:ints)->ints =
  http_status(s)!=0 ? s :
  let p=ints_get(s,19,0)+i in let end=ints_get(s,20,0) in
  let c=p==end ? 44 : wire_byte(input,p) in
  c==44 ? ints_set(ints_set(ints_set(http_connection_token(s,input),21,p+1),22,p+1),26,0) :
  http_ows(c) ? (ints_get(s,26,0)==0 ? ints_set(ints_set(s,21,p+1),22,p+1) : ints_set(s,26,2)) :
  !http_tchar(c) || ints_get(s,26,0)==2 ? http_error_at(s,2,p) : ints_set(ints_set(s,22,p+1),26,1);
/// Parse and validate the HTTP Connection header value.
fn http_connection(s:ints,input:ints)->ints =
  let start=ints_get(s,19,0) in
  iterate(http_connection_step,ints_get(s,20,0)-start+1,ints_set(ints_set(ints_set(s,21,start),22,start),26,0),input);
/// Validate semantic constraints of a completed HTTP header field.
fn http_field_semantics(s:ints,input:ints,kind:int)->ints =
  kind==1 ? http_content_length(s,input) :
  kind==2 ? http_transfer_encoding(s,input) :
  kind==3 ? (ints_get(s,15,0)!=0 ? http_error(s,2) : ints_set(s,15,1)) :
  kind==4 ? http_connection(s,input) : s;
/// Check whether a header field kind is already registered.
fn http_field_registered(s:ints,trailer:bool)->ints =
  http_status(s)!=0 ? s :
    http_phase_set(ints_set(s,trailer ? 23 : 11,ints_get(s,trailer ? 23 : 11,0)+1),trailer ? 17 : 5);
/// Finalize parsing of the current HTTP header field.
fn http_field_finish(s:ints,input:ints)->ints =
  let start=ints_get(s,17,0) in let count=ints_get(s,18,0) in
  let value=ints_get(s,19,0) in let length=ints_get(s,20,0)-value in
  let kind=http_field_kind(input,start,count) in let trailer=ints_get(s,27,0)==1 in
  let checked=trailer ? (kind!=0 ? http_error(s,2) : s) : http_field_semantics(s,input,kind) in
  http_field_registered(http_add(checked,trailer ? 3 : 1,start,count,value,length),trailer);
/// Check whether HTTP body framing mode has been established.
fn http_body_registered(s:ints)->ints =
  http_status(s)!=0 ? s : ints_set(s,24,ints_get(s,24,0)+1);
/// Return the descriptor summarizing HTTP body framing.
fn http_body_descriptor(s:ints,start:int,count:int)->ints =
  http_body_registered(http_add(s,2,start,count,0,0));
/// Finalize HTTP header section and validate framing rules.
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
/// Begin parsing a new HTTP header field line.
fn http_start_field(s:ints,c:int)->ints =
  c==13 ? http_phase_set(s,ints_get(s,27,0)==1 ? 19 : 9) :
  !http_tchar(c) ? http_error(s,2) :
  http_phase_set(ints_set(ints_set(s,17,http_pos(s)),18,1),6);
/// Consume one byte of an HTTP header field name.
fn http_field_name(s:ints,c:int)->ints =
  let next=http_pos(s)+1 in
  http_tchar(c) ? ints_set(s,18,ints_get(s,18,0)+1) :
  c==58 ? http_phase_set(ints_set(ints_set(s,19,next),20,next),7) : http_error(s,2);
/// Consume one byte of an HTTP header field value.
fn http_field_value(s:ints,c:int)->ints =
  let next=http_pos(s)+1 in
  c==13 ? http_phase_set(s,8) : !http_value_char(c) ? http_error(s,2) :
  http_ows(c) ? (next-1==ints_get(s,19,0) ? ints_set(ints_set(s,19,next),20,next) : s) :
  ints_set(s,20,next);
/// Validate one byte of an HTTP-version token.
fn http_version_char(i:int)->int = i==0 ? 72 : i==1 || i==2 ? 84 : i==3 ? 80 : i==4 ? 47 : i==5 ? 49 : 46;
/// Consume one byte of the HTTP request method.
fn http_method(s:ints,c:int)->ints =
  http_tchar(c) ? ints_set(s,4,ints_get(s,4,0)+1) :
  c==32 && ints_get(s,4,0)>0 ? http_phase_set(ints_set(s,5,http_pos(s)+1),1) :
  c==13 && ints_get(s,4,0)==0 ? http_phase_set(s,20) : http_error(s,2);
/// Consume one byte of the HTTP request target URI.
fn http_target(s:ints,c:int)->ints =
  c==32 && ints_get(s,6,0)>0 ? http_phase_set(ints_set(s,22,0),2) :
  c>32 && c<127 && c!=35 ? ints_set(s,6,ints_get(s,6,0)+1) : http_error(s,2);
/// Consume and validate the HTTP-version field.
fn http_version(s:ints,c:int)->ints =
  let p=ints_get(s,22,0) in
  p==7 ? (c==48 || c==49 ? http_phase_set(ints_set(s,7,c-48),3) : http_error(s,2)) :
  c==http_version_char(p) ? ints_set(s,22,p+1) : http_error(s,2);
/// Consume one hex digit of an HTTP chunk-size line.
fn http_chunk_size(s:ints,c:int)->ints =
  let digit=wire_hex_value(c) in let value=ints_get(s,21,0) in
  digit>=0 ? (value>268435455 ? http_error(s,6) : ints_set(ints_set(s,21,16*value+digit),22,1)) :
  ints_get(s,22,0)==0 ? http_error(s,2) :
  c==13 ? http_phase_set(s,12) :
  c==59 ? http_phase_set(ints_set(s,26,1),11) :
  http_ows(c) ? http_phase_set(ints_set(s,26,0),11) : http_error(s,2);
/// Consume and validate an HTTP chunk extension byte.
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
/// Initialize parsing state for a new HTTP chunked body segment.
fn http_chunk_begin(s:ints)->ints =
  let size=ints_get(s,21,0) in let start=http_pos(s)+1 in
  size==0 ? http_phase_set(ints_set(s,27,1),17) :
  size>4294967295-start || size>4294967295-ints_get(s,10,0) ? http_error(s,6) :
  http_phase_set(http_body_descriptor(s,start,size),13);
/// Consume one byte of an HTTP message body.
fn http_body_byte(s:ints,chunked:bool)->ints =
  let remaining=ints_get(s,21,0)-1 in let total=ints_get(s,10,0)+1 in
  let t=ints_set(ints_set(s,21,remaining),10,total) in
  remaining!=0 ? t : chunked ? http_phase_set(t,14) : http_done(t);
/// Dispatch one input byte according to the active HTTP parser phase.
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
/// Advance the streaming HTTP parser by one byte.
fn http_step(s:ints,i:int,input:ints)->ints =
  http_status(s)!=0 ? s :
  let p=http_pos(s) in ints_set(http_dispatch(s,wire_byte(input,p),input),1,p+1);
/// Feed a byte slice into the streaming HTTP parser.
fn http_feed(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? http_error(s,3) :
    n<http_pos(s) || n>4294967295 || n>4*ints_len(input) || n<0 ? http_error(s,4) :
    iterate(http_step,n-http_pos(s),s,input);
/// Parse a complete HTTP/1.x request from a buffer slice.
fn http_request(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = http_feed(http_begin(s),input,n);

// Materialize a parsed body only on demand. Other consumers can borrow
// the descriptor spans directly. This kernel also serves chunked bodies.
/// Copy one decoded HTTP body byte into the output buffer.
fn http_copy_byte(s:ints,i:int,input:ints,start:int)->ints = wire_push(s,wire_byte(input,start+i));
/// Copy HTTP body framing descriptor into output state.
fn http_copy_descriptor(s:ints,i:int,input:ints,metadata:ints)->ints =
  wire_status(s)!=1 ? s :
  let at=32+5*i in
  ints_get(metadata,at,0)!=2 ? s :
  let start=ints_get(metadata,at+1,0) in let count=ints_get(metadata,at+2,0) in
  start<0 || count<0 || start>4*ints_len(input) || count>4*ints_len(input)-start ? wire_fail(s,4) :
  iterate(http_copy_byte,count,s,input,start);
/// Finalize HTTP body decoding and validate exact length.
fn http_body_finish(s:ints,expected:int)->ints =
  wire_status(s)==1 && wire_count(s)!=expected ? wire_fail(s,4) : s;
/// Decode an HTTP request body according to its framing descriptor.
fn http_body(s:ints,input:ints,metadata:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<8 ? wire_fail(s,3) :
    let count=ints_get(metadata,25,0) in
    ints_len(metadata)<32 || http_status(metadata)!=1 || count<0 || 5*count>ints_len(metadata)-32 ? wire_fail(wire_init(s),4) :
    http_body_finish(iterate(http_copy_descriptor,count,wire_init(s),input,metadata),ints_get(metadata,10,0));
// === end src/stdlib/http.gs ===

// === begin src/stdlib/http1-json.gs ===
// Complete HTTP -> JSON ingress, composed from the canonical HTTP framing
// and selfhost/json.gs transition engines. No second grammar, host decoder,
// subprocess or intermediate host object participates in this GS entry.
// A wide integer record ABI retains both packed u32 source words and the
// JSON tape's signed sentinel values exactly. JSON numbers remain lexemes.
// Result header/tape matches json.gs; word 15 identifies packed body start.
// The last 16 arena words preserve the HTTP header. Body bytes are retained
// immediately before them, so tape spans remain meaningful after the call.
// Status: 1 accepted, 2 JSON syntax/UTF-8, 3 workspace, 4 HTTP framing.
/// HTTP/1.x JSON helper: metadata step.
fn h1_json_metadata_step(s:ints,i:int)->ints = ints_set(s,ints_len(s)-16+i,h1_get(s,i));
/// HTTP/1.x JSON helper: metadata.
fn h1_json_metadata(s:ints)->ints = iterate(h1_json_metadata_step,16,s);
/// HTTP/1.x JSON helper: clear step.
fn h1_json_clear_step(s:ints,i:int,start:int)->ints = ints_set(s,start+i,0);
/// HTTP/1.x JSON helper: clear.
fn h1_json_clear(s:ints,start:int,end:int)->ints = iterate(h1_json_clear_step,end-start,s,start);
/// HTTP/1.x JSON helper: reject.
fn h1_json_reject(s:ints,status:int,n:int)->ints =
  h1_json_clear(json_fail(json_init(s,n),status,0),16,ints_len(s)-16);
// Copy backwards: a compact arena can overlap the original body position.
/// HTTP/1.x JSON helper: body step.
fn h1_json_body_step(s:ints,i:int,base:int,count:int)->ints =
  ints_set(s,base+count-1-i,h1_get(s,48+count-1-i));
// json_accept_byte allocates at most one node per byte. One node-width of
// unpublished spill space protects retained bytes before capacity admission;
// this uses the shared transition engine without duplicating JSON grammar.
/// HTTP/1.x JSON helper: admit.
fn h1_json_admit(s:ints,base:int,pos:int)->ints =
  json_status(s)==1&&h1_get(s,13)>base-json_node_words()?json_fail(s,3,pos):s;
/// HTTP/1.x JSON helper: parse step.
fn h1_json_parse_step(s:ints,i:int,base:int)->ints =
  json_status(s)!=1?s:h1_json_admit(json_accept_byte(s,h1_byte(s,4*base+i),i),base,i);
/// HTTP/1.x JSON helper: finish.
fn h1_json_finish(s:ints,base:int)->ints =
  json_status(s)!=1?h1_json_clear(s,16,ints_len(s)-16):
    ints_set(h1_json_clear(s,h1_get(s,13),base),15,base);
/// HTTP/1.x JSON helper: parse.
fn h1_json_parse(s:ints,n:int,base:int)->ints =
  h1_json_finish(json_finish(iterate(h1_json_parse_step,n,json_init(s,n),base),n),base);
/// HTTP/1.x JSON helper: from http.
fn h1_json_from_http(s:ints)->ints =
  let status=h1_get(s,0),n=h1_get(s,3),base=ints_len(s)-16-h1_words(n) in
  status!=1?h1_json_reject(h1_json_metadata(s),4,n):
  base<48?h1_json_reject(h1_json_metadata(s),3,n):
    h1_json_parse(h1_json_metadata(iterate(h1_json_body_step,h1_words(n),s,base,h1_words(n))),n,base);
/// Parse a JSON body from an HTTP/1.x request.
fn http1_json(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_json_from_http(h1_finish(h1_body(h1_head(s,input,n),input,n),n));
// === end src/stdlib/http1-json.gs ===

// === begin src/stdlib/http1-text.gs ===
// HTTP text ingress composes the existing GS UTF-8 state machine with
// the canonical HTTP framing kernel. Chunk boundaries never split a
// logical Unicode stream. There is no host string decoding or helper process.
// The borrowed request remains untouched. Packed body words are moved to a
// disjoint tail in the same owned arena while UTF-16 units grow from word 48.
// Result 0..5 follows utf8.gs; word 26 is a relative body error position;
// words 32..47 retain the original HTTP public header. Status 7 is UTF-8
// failure; HTTP statuses 2..6 retain their original meanings.
/// HTTP/1.x text body helper: metadata step.
fn h1_text_metadata_step(s:ints,i:int)->ints = ints_set(s,32+i,h1_get(s,i));
/// HTTP/1.x text body helper: metadata.
fn h1_text_metadata(s:ints)->ints = iterate(h1_text_metadata_step,16,s);
/// HTTP/1.x text body helper: move.
fn h1_text_move(s:ints,i:int,base:int)->ints = ints_set(s,base+i,h1_get(s,48+i));
/// HTTP/1.x text body helper: zero tail.
fn h1_text_zero_tail(s:ints,i:int,start:int)->ints = ints_set(s,start+i,0);
/// HTTP/1.x text body helper: clear.
fn h1_text_clear(s:ints,start:int)->ints = iterate(h1_text_zero_tail,ints_len(s)-start,s,start);
/// HTTP/1.x text body helper: reject.
fn h1_text_reject(s:ints,code:int)->ints =
  h1_text_clear(ints_set(ints_set(ints_set(ints_set(s,0,code),1,48),2,0),3,0),48);
/// HTTP/1.x text body helper: note.
fn h1_text_note(s:ints,i:int)->ints = utf8_status(s)==1?s:ints_set(s,26,i);
/// HTTP/1.x text body helper: decode step.
fn h1_text_decode_step(s:ints,i:int,base:int)->ints =
  utf8_status(s)!=1?s:
  let c=h1_byte(s,4*base+i) in
    h1_text_note(utf8_pending(s)==0?utf8_decode_lead(s,c):utf8_decode_tail(s,c),i);
/// HTTP/1.x text body helper: finish.
fn h1_text_finish(s:ints)->ints =
  utf8_status(s)==1?h1_text_clear(s,48+utf8_count(s)):
    h1_text_reject(s,utf8_status(s)==3?5:7);
/// HTTP/1.x text body helper: eof.
fn h1_text_eof(s:ints,n:int)->ints =
  h1_text_finish(utf8_status(s)==1?h1_text_note(utf8_finish(s),n):s);
/// HTTP/1.x text body helper: decode.
fn h1_text_decode(s:ints,base:int,n:int)->ints =
  h1_text_eof(iterate(h1_text_decode_step,n,
    ints_set(utf8_init(iterate(h1_zero,32,s)),1,48),base),n);
/// HTTP/1.x text body helper: from request.
fn h1_text_from_request(s:ints)->ints =
  let status=h1_get(s,0),n=h1_get(s,3),base=ints_len(s)-h1_words(n) in
  status!=1?h1_text_reject(h1_text_metadata(s),status):
  ints_len(s)<48+n+h1_words(n)?h1_text_reject(h1_text_metadata(s),5):
    h1_text_decode(h1_text_metadata(iterate(h1_text_move,h1_words(n),s,base)),base,n);
/// HTTP/1.x text body helper: request.
fn h1_text_request(s:ints,input:ints,n:int)->ints =
  h1_text_from_request(h1_finish(h1_body(h1_head(s,input,n),input,n),n));
/// Decode a plain-text body from an HTTP/1.x request.
fn http1_text_body(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_text_request(s,input,n);

// A second projection packs the same exact code units as UTF-16LE. The
// existing outputSpan transport can write these bytes directly to a native
// text consumer. Neither a BOM nor a replacement character is inserted.
/// HTTP/1.x text body helper: pack step.
fn h1_text_pack_step(s:ints,i:int)->ints =
  let c=h1_get(s,48+i),word=48+u32_shr(i,1) in
  ints_set(s,word,u32_and(i,1)==0?c:u32_or(h1_get(s,word),u32_shl(c,16)));
/// HTTP/1.x text body helper: packed words.
fn h1_text_packed_words(n:int)->int = u32_shr(n,1)+u32_and(n,1);
/// HTTP/1.x text body helper: pack done.
fn h1_text_pack_done(s:ints,n:int)->ints =
  ints_set(ints_set(h1_text_clear(s,48+h1_text_packed_words(n)),1,192),3,2*n);
/// HTTP/1.x text body helper: pack.
fn h1_text_pack(s:ints)->ints =
  utf8_status(s)!=1?s:
    h1_text_pack_done(iterate(h1_text_pack_step,utf8_count(s),s),utf8_count(s));
/// Encode a decoded HTTP text body into packed UTF-16LE words.
fn http1_utf16le(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_text_pack(h1_text_request(s,input,n));
// === end src/stdlib/http1-text.gs ===

// === begin src/stdlib/http1.gs ===
// HTTP/1 request framing over borrowed, little-endian packed bytes.
// The same GS program is consumed by the evaluator and record backends.
// Public words 0..15: status, consumed, headerEnd, bodyBytes, methodStart,
// methodBytes, targetStart, targetBytes, minorVersion, headers, trailers,
// hasContentLength, contentLength, hasTransferEncoding, errorAt, hostFields.
// Words 16..47 are parser scratch. Packed body bytes begin at word 48.
// Status: 1 complete, 2 malformed, 3 incomplete, 4 unsupported coding,
// 5 output capacity, 6 numeric representation. No successful partial body.
/// HTTP/1.x parser helper: words.
fn h1_words(n:int)->int = u32_shr(n,2)+(u32_and(n,3)==0?0:1);
/// HTTP/1.x parser helper: get.
fn h1_get(s:ints,k:int)->int = u32(ints_get(s,k,0));
/// HTTP/1.x parser helper: byte.
fn h1_byte(input:ints,i:int)->int =
  u32_and(u32_shr(ints_get(input,u32_shr(i,2),0),8*u32_and(i,3)),255);
/// HTTP/1.x parser helper: lower.
fn h1_lower(c:int)->int = c>=65&&c<=90 ? c+32 : c;
/// HTTP/1.x parser helper: ows.
fn h1_ows(c:int)->bool = c==32||c==9;
/// HTTP/1.x parser helper: token.
fn h1_token(c:int)->bool =
  c>=48&&c<=57 || c>=65&&c<=90 || c>=97&&c<=122 ||
  c==33||c==35||c==36||c==37||c==38||c==39||c==42||c==43||
  c==45||c==46||c==94||c==95||c==96||c==124||c==126;
/// HTTP/1.x parser helper: field char.
fn h1_field_char(c:int)->bool = c==9 || c>=32&&c!=127;
/// HTTP/1.x parser helper: hex.
fn h1_hex(c:int)->int =
  c>=48&&c<=57 ? c-48 : c>=65&&c<=70 ? c-55 : c>=97&&c<=102 ? c-87 : -1;
/// HTTP/1.x parser helper: zero.
fn h1_zero(s:ints,i:int)->ints = ints_set(s,i,0);
/// HTTP/1.x parser helper: payload zero.
fn h1_payload_zero(s:ints,i:int)->ints = ints_set(s,48+i,0);
/// HTTP/1.x parser helper: bad.
fn h1_bad(s:ints,code:int,at:int)->ints =
  ints_set(ints_set(ints_set(s,0,code),1,0),14,at);
/// HTTP/1.x parser helper: finish.
fn h1_finish(s:ints,n:int)->ints =
  h1_get(s,0)==1 ? s :
    let r=h1_get(s,0)==0 ? h1_bad(s,3,n) : s in
    ints_set(iterate(h1_payload_zero,ints_len(r)-48,r),3,0);
/// HTTP/1.x parser helper: push.
fn h1_push(s:ints,c:int,at:int)->ints =
  let p=h1_get(s,3),word=48+u32_shr(p,2) in
  word>=ints_len(s) ? h1_bad(s,5,at) :
    ints_set(ints_set(s,word,u32_or(h1_get(s,word),u32_shl(c,8*u32_and(p,3)))),3,p+1);

// Request-line grammar is separate from URI and application routing.
/// HTTP/1.x parser helper: request char.
fn h1_request_char(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2 ? s :
  let c=h1_byte(input,a+i),phase=h1_get(s,22),k=h1_get(s,23) in
  phase==0 ?
    (c==32&&i>0 ? ints_set(ints_set(ints_set(s,5,i),6,a+i+1),22,1) :
      h1_token(c) ? s : h1_bad(s,2,a+i)) :
  phase==1 ?
    (c==32&&a+i>h1_get(s,6) ? ints_set(ints_set(s,7,a+i-h1_get(s,6)),22,2) :
      c>=33&&c<=126 ? s : h1_bad(s,2,a+i)) :
  k>=8 ? h1_bad(s,2,a+i) :
  k==7 ? (c==48||c==49 ? ints_set(ints_set(s,8,c-48),23,8) : h1_bad(s,2,a+i)) :
  c==h1_version_byte(k) ? ints_set(s,23,k+1) : h1_bad(s,2,a+i);
/// HTTP/1.x parser helper: request line done.
fn h1_request_line_done(s:ints,e:int)->ints =
  h1_get(s,0)>=2 ? s :
  h1_get(s,22)==2&&h1_get(s,23)==8 ? ints_set(ints_set(s,16,1),24,e+2) : h1_bad(s,2,e);
/// HTTP/1.x parser helper: request line.
fn h1_request_line(s:ints,input:ints,a:int,e:int)->ints =
  h1_request_line_done(iterate(h1_request_char,e-a,
    ints_set(ints_set(ints_set(s,4,a),22,0),23,0),input,a),e);

// Protocol literals are scalar ASCII selections, with no text allocation.
/// HTTP/1.x parser helper: version byte.
fn h1_version_byte(k:int)->int = k==0?72:k==1?84:k==2?84:k==3?80:k==4?47:k==5?49:k==6?46:-1;
/// HTTP/1.x parser helper: length byte.
fn h1_length_byte(k:int)->int = k==0?99:k==1?111:k==2?110:k==3?116:k==4?101:k==5?110:k==6?116:k==7?45:k==8?108:k==9?101:k==10?110:k==11?103:k==12?116:k==13?104:-1;
/// HTTP/1.x parser helper: transfer byte.
fn h1_transfer_byte(k:int)->int = k==0?116:k==1?114:k==2?97:k==3?110:k==4?115:k==5?102:k==6?101:k==7?114:k==8?45:k==9?101:k==10?110:k==11?99:k==12?111:k==13?100:k==14?105:k==15?110:k==16?103:-1;
/// HTTP/1.x parser helper: host byte.
fn h1_host_byte(k:int)->int = k==0?104:k==1?111:k==2?115:k==3?116:-1;
/// HTTP/1.x parser helper: chunked byte.
fn h1_chunked_byte(k:int)->int = k==0?99:k==1?104:k==2?117:k==3?110:k==4?107:k==5?101:k==6?100:-1;

// Exact literal matching, not collision-prone header-name hashing.
/// HTTP/1.x parser helper: name mask.
fn h1_name_mask(mask:int,k:int,c:int)->int =
  (u32_and(mask,1)!=0&&c==h1_length_byte(k)?1:0)+
  (u32_and(mask,2)!=0&&c==h1_transfer_byte(k)?2:0)+
  (u32_and(mask,4)!=0&&c==h1_host_byte(k)?4:0);
/// HTTP/1.x parser helper: name end.
fn h1_name_end(mask:int,n:int)->int =
  (n==14?u32_and(mask,1):0)+(n==17?u32_and(mask,2):0)+(n==4?u32_and(mask,4):0);
/// HTTP/1.x parser helper: field scan.
fn h1_field_scan(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2 ? s :
  let c=h1_byte(input,a+i) in
  h1_get(s,21)!=0 ? (h1_field_char(c)?s:h1_bad(s,2,a+i)) :
  c==58&&i>0 ? ints_set(ints_set(s,20,h1_name_end(h1_get(s,20),i)),21,a+i+1) :
  h1_token(c) ? ints_set(s,20,h1_name_mask(h1_get(s,20),i,h1_lower(c))) : h1_bad(s,2,a+i);

// Content-Length lists and repeated fields share one checked exact value.
/// HTTP/1.x parser helper: cl accept.
fn h1_cl_accept(s:ints,at:int)->ints =
  h1_get(s,0)>=2 ? s :
  h1_get(s,22)==0 ? h1_bad(s,2,at) :
  h1_get(s,19)!=0&&h1_get(s,12)!=h1_get(s,23) ? h1_bad(s,2,at) :
  ints_set(ints_set(ints_set(s,12,h1_get(s,23)),19,1),11,1);
/// HTTP/1.x parser helper: cl step.
fn h1_cl_step(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2 ? s :
  let c=h1_byte(input,a+i),phase=h1_get(s,22),v=h1_get(s,23) in
  c>=48&&c<=57&&phase<2 ?
    (v>429496729||v==429496729&&c>53 ? h1_bad(s,6,a+i) :
      ints_set(ints_set(s,23,10*v+c-48),22,1)) :
  h1_ows(c) ? (phase==1?ints_set(s,22,2):s) :
  c==44&&phase!=0 ? ints_set(ints_set(h1_cl_accept(s,a+i),22,0),23,0) : h1_bad(s,2,a+i);
/// HTTP/1.x parser helper: content length.
fn h1_content_length(s:ints,input:ints,a:int,e:int)->ints =
  h1_cl_accept(iterate(h1_cl_step,e-a,ints_set(ints_set(s,22,0),23,0),input,a),e);

// Transfer-coding tokens are combined in wire order. An unknown preceding
// coding is reported explicitly; encoded content is never labelled decoded.
/// HTTP/1.x parser helper: te accept.
fn h1_te_accept(s:ints)->ints =
  let chunked=h1_get(s,26)==1&&h1_get(s,27)==7 in
  ints_set(ints_set(ints_set(ints_set(s,28,h1_get(s,28)+1),
    29,h1_get(s,29)+(chunked?1:0)),30,chunked?1:0),31,chunked?h1_get(s,31):1);
/// HTTP/1.x parser helper: te reset.
fn h1_te_reset(s:ints)->ints = ints_set(ints_set(ints_set(s,22,0),26,1),27,0);
/// HTTP/1.x parser helper: te step.
fn h1_te_step(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2 ? s :
  let c=h1_byte(input,a+i),phase=h1_get(s,22),k=h1_get(s,27) in
  h1_token(c)&&phase<2 ?
    ints_set(ints_set(ints_set(s,22,1),26,
      h1_get(s,26)==1&&h1_lower(c)==h1_chunked_byte(k)?1:0),27,k+1) :
  h1_ows(c) ? (phase==1?ints_set(h1_te_accept(s),22,2):s) :
  c==44 ? h1_te_reset(phase==1?h1_te_accept(s):s) :
  c==59&&phase!=0 ? h1_bad(s,h1_get(s,26)==1&&k==7?2:4,a+i) : h1_bad(s,2,a+i);
/// HTTP/1.x parser helper: te done.
fn h1_te_done(s:ints)->ints = h1_get(s,0)>=2?s:h1_get(s,22)==1?h1_te_accept(s):s;
/// HTTP/1.x parser helper: transfer encoding.
fn h1_transfer_encoding(s:ints,input:ints,a:int,e:int)->ints =
  h1_te_done(iterate(h1_te_step,e-a,h1_te_reset(ints_set(s,13,1)),input,a));

/// HTTP/1.x parser helper: field done.
fn h1_field_done(s:ints,input:ints,a:int,e:int,trailer:bool)->ints =
  h1_get(s,0)>=2 ? s :
  h1_get(s,21)==0 ? h1_bad(s,2,e) :
  let mask=h1_get(s,20),value=h1_get(s,21) in
  trailer ? (mask!=0 ? h1_bad(s,2,a) : ints_set(s,10,h1_get(s,10)+1)) :
  h1_field_apply(ints_set(s,9,h1_get(s,9)+1),input,a,value,e,mask);
/// HTTP/1.x parser helper: field apply.
fn h1_field_apply(s:ints,input:ints,a:int,value:int,e:int,mask:int)->ints =
  mask==1 ? h1_content_length(s,input,value,e) :
  mask==2 ? h1_transfer_encoding(s,input,value,e) :
  mask==4 ? (h1_get(s,15)!=0?h1_bad(s,2,a):ints_set(s,15,1)) : s;
/// HTTP/1.x parser helper: field.
fn h1_field(s:ints,input:ints,a:int,e:int,trailer:bool)->ints =
  h1_field_done(iterate(h1_field_scan,e-a,ints_set(ints_set(s,20,7),21,0),input,a),input,a,e,trailer);
/// HTTP/1.x parser helper: head end.
fn h1_head_end(s:ints,at:int)->ints =
  h1_get(s,8)==1&&h1_get(s,15)!=1 ? h1_bad(s,2,at) :
  h1_get(s,11)!=0&&h1_get(s,13)!=0 ? h1_bad(s,2,at) :
  h1_get(s,13)!=0&&(h1_get(s,8)==0||h1_get(s,29)!=1||h1_get(s,30)!=1) ? h1_bad(s,2,at) :
  h1_get(s,31)!=0 ? h1_bad(s,4,at) :
  ints_set(ints_set(ints_set(s,0,1),1,at),2,at);
/// HTTP/1.x parser helper: head line.
fn h1_head_line(s:ints,input:ints,a:int,e:int,next:int)->ints =
  h1_get(s,16)==0 ? (a==e?s:h1_request_line(s,input,a,e)) :
  a==e ? h1_head_end(s,next) : h1_field(s,input,a,e,false);
/// HTTP/1.x parser helper: head step.
fn h1_head_step(s:ints,i:int,input:ints)->ints =
  h1_get(s,0)!=0 ? s :
  let c=h1_byte(input,i) in
  h1_get(s,18)!=0 ?
    (c==10 ? ints_set(ints_set(h1_head_line(s,input,h1_get(s,17),i-1,i+1),17,i+1),18,0) : h1_bad(s,2,i)) :
  c==13 ? ints_set(s,18,1) : c==10 ? h1_bad(s,2,i) : s;
/// HTTP/1.x parser helper: head finish.
fn h1_head_finish(s:ints,n:int)->ints = h1_get(s,0)==0?h1_bad(s,3,n):s;
/// Parse an HTTP/1.x request line and header block.
fn http1_head(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_head(s,input,n);
/// HTTP/1.x parser helper: head.
fn h1_head(s:ints,input:ints,n:int)->ints =
  h1_head_finish(iterate(h1_head_step,n,iterate(h1_zero,ints_len(s),s),input),n);

// The chunk grammar also validates ignored extension names/values. A quoted
// CR or LF cannot become an alternative chunk boundary. Trailer fields never
// participate in the already established request framing or routing.
/// HTTP/1.x parser helper: chunk size.
fn h1_chunk_size(s:ints,c:int,at:int)->ints =
  let digit=h1_hex(c),v=h1_get(s,33),seen=h1_get(s,34) in
  digit>=0 ? (v>268435455?h1_bad(s,6,at):ints_set(ints_set(s,33,16*v+digit),34,1)) :
  seen==0 ? h1_bad(s,2,at) :
  c==13 ? ints_set(s,32,11) : c==59 ? ints_set(s,32,2) :
  h1_ows(c) ? ints_set(s,32,1) : h1_bad(s,2,at);
/// HTTP/1.x parser helper: chunk extension.
fn h1_chunk_extension(s:ints,c:int,at:int)->ints =
  let phase=h1_get(s,32) in
  phase==1 ? (h1_ows(c)?s:c==59?ints_set(s,32,2):h1_bad(s,2,at)) :
  phase==2 ? (h1_ows(c)?s:h1_token(c)?ints_set(s,32,3):h1_bad(s,2,at)) :
  phase==3 ? (h1_token(c)?s:c==61?ints_set(s,32,5):h1_ows(c)?ints_set(s,32,4):
    c==59?ints_set(s,32,2):c==13?ints_set(s,32,11):h1_bad(s,2,at)) :
  phase==4 ? (h1_ows(c)?s:c==61?ints_set(s,32,5):c==59?ints_set(s,32,2):h1_bad(s,2,at)) :
  phase==5 ? (h1_ows(c)?s:h1_token(c)?ints_set(s,32,6):c==34?ints_set(s,32,8):h1_bad(s,2,at)) :
  phase==6 ? (h1_token(c)?s:h1_ows(c)?ints_set(s,32,7):c==59?ints_set(s,32,2):
    c==13?ints_set(s,32,11):h1_bad(s,2,at)) :
  phase==7 ? (h1_ows(c)?s:c==59?ints_set(s,32,2):h1_bad(s,2,at)) :
  phase==8 ? (c==34?ints_set(s,32,10):c==92?ints_set(s,32,9):
    h1_field_char(c)?s:h1_bad(s,2,at)) :
  phase==9 ? (h1_field_char(c)?ints_set(s,32,8):h1_bad(s,2,at)) :
  phase==10 ? (h1_ows(c)?ints_set(s,32,7):c==59?ints_set(s,32,2):
    c==13?ints_set(s,32,11):h1_bad(s,2,at)) : h1_bad(s,2,at);
/// HTTP/1.x parser helper: trailer line.
fn h1_trailer_line(s:ints,input:ints,a:int,e:int,next:int)->ints =
  a==e ? ints_set(ints_set(ints_set(s,0,1),1,next),32,16) : h1_field(s,input,a,e,true);
/// HTTP/1.x parser helper: trailer step.
fn h1_trailer_step(s:ints,c:int,at:int,input:ints)->ints =
  h1_get(s,18)!=0 ?
    (c==10?ints_set(ints_set(h1_trailer_line(s,input,h1_get(s,17),at-1,at+1),17,at+1),18,0):h1_bad(s,2,at)) :
  c==13 ? ints_set(s,18,1) : c==10 ? h1_bad(s,2,at) : s;
/// HTTP/1.x parser helper: chunk step.
fn h1_chunk_step(s:ints,i:int,input:ints)->ints =
  h1_get(s,0)!=0 ? s :
  let at=h1_get(s,2)+i,c=h1_byte(input,at),phase=h1_get(s,32),remaining=h1_get(s,33) in
  phase==0 ? h1_chunk_size(s,c,at) :
  phase<=10 ? h1_chunk_extension(s,c,at) :
  phase==11 ? (c!=10?h1_bad(s,2,at):remaining==0?
    ints_set(ints_set(ints_set(s,32,15),17,at+1),18,0):ints_set(s,32,12)) :
  phase==12 ? ints_set(ints_set(h1_push(s,c,at),33,remaining-1),32,remaining==1?13:12) :
  phase==13 ? (c==13?ints_set(s,32,14):h1_bad(s,2,at)) :
  phase==14 ? (c==10?ints_set(ints_set(ints_set(ints_set(s,32,0),33,0),34,0),36,h1_get(s,36)+1):h1_bad(s,2,at)) :
  phase==15 ? h1_trailer_step(s,c,at,input) : h1_bad(s,2,at);
/// HTTP/1.x parser helper: chunks.
fn h1_chunks(s:ints,input:ints,n:int)->ints =
  h1_finish(iterate(h1_chunk_step,n-h1_get(s,2),ints_set(ints_set(ints_set(ints_set(s,0,0),32,0),33,0),34,0),input),n);
/// HTTP/1.x parser helper: copy body.
fn h1_copy_body(s:ints,i:int,input:ints,a:int)->ints =
  h1_get(s,0)>=2?s:h1_push(s,h1_byte(input,a+i),a+i);
/// HTTP/1.x parser helper: body.
fn h1_body(s:ints,input:ints,n:int)->ints =
  h1_get(s,0)!=1 ? s :
  h1_get(s,13)!=0 ? h1_chunks(s,input,n) :
  let a=h1_get(s,2),count=h1_get(s,12) in
  count>n-a ? h1_bad(s,3,n) :
  h1_words(count)>ints_len(s)-48 ? h1_bad(s,5,a) :
  ints_set(iterate(h1_copy_body,count,s,input,a),1,a+count);
/// Parse a full HTTP/1.x request including framing and body.
fn http1_request(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_finish(h1_body(h1_head(s,input,n),input,n),n);
/// Decode an HTTP/1.x chunked transfer-encoded payload.
fn http1_chunk_decode(s:ints,input:ints,n:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  ensures ints_len(result)==ints_len(s)
  = h1_chunks(iterate(h1_zero,ints_len(s),s),input,n);

// Header lookup borrows the original value span. All framing is validated
// before a result is selected. Occurrence is zero-based; repeated fields
// remain separate. Words 40..43: matches, value offset, bytes, found.
/// HTTP/1.x parser helper: key step.
fn h1_key_step(valid:bool,i:int,key:ints)->bool = valid&&h1_token(h1_byte(key,i));
/// HTTP/1.x header lookup helper: scan.
fn h1_find_scan(s:ints,i:int,input:ints,key:ints,meta:ints)->ints =
  let keyBytes=ints_get(meta,0,0), a=ints_get(meta,1,0) in
  let c=h1_byte(input,a+i) in
  h1_get(s,21)==0 ?
    (c==58 ? ints_set(ints_set(ints_set(ints_set(s,21,a+i+1),44,a+i+1),45,a+i+1),
      20,h1_get(s,20)==1&&i==keyBytes?1:0) :
      ints_set(s,20,h1_get(s,20)==1&&i<keyBytes&&h1_lower(c)==h1_lower(h1_byte(key,i))?1:0)) :
  h1_ows(c)?s:
    ints_set(ints_set(ints_set(s,44,h1_get(s,46)==0?a+i:h1_get(s,44)),45,a+i+1),46,1);
/// HTTP/1.x header lookup helper: done.
fn h1_find_done(s:ints,occurrence:int)->ints =
  h1_get(s,20)==0 ? s :
  h1_get(s,40)==occurrence ?
    ints_set(ints_set(ints_set(ints_set(s,41,h1_get(s,44)),42,h1_get(s,45)-h1_get(s,44)),43,1),40,h1_get(s,40)+1) :
    ints_set(s,40,h1_get(s,40)+1);
/// HTTP/1.x header lookup helper: line.
fn h1_find_line(s:ints,input:ints,key:ints,meta:ints)->ints =
  let keyBytes=ints_get(meta,0,0), a=ints_get(meta,1,0), e=ints_get(meta,2,0), occurrence=ints_get(meta,3,0) in
  a==e?s:h1_find_done(iterate(h1_find_scan,e-a,
    ints_set(ints_set(ints_set(ints_set(ints_set(s,20,1),21,0),44,0),45,0),46,0),input,key,ints(keyBytes,a)),occurrence);
/// HTTP/1.x header lookup helper: step.
fn h1_find_step(s:ints,i:int,input:ints,key:ints,meta:ints)->ints =
  let keyBytes=ints_get(meta,0,0), occurrence=ints_get(meta,1,0) in
  let at=h1_get(s,24)+i in
  h1_byte(input,at)!=10?s:
    ints_set(h1_find_line(s,input,key,ints(keyBytes,h1_get(s,17),at-1,occurrence)),17,at+1);
/// HTTP/1.x parser helper: find.
fn h1_find(s:ints,input:ints,key:ints,keyBytes:int,occurrence:int)->ints =
  h1_get(s,0)!=1?s:
    iterate(h1_find_step,h1_get(s,2)-h1_get(s,24),ints_set(s,17,h1_get(s,24)),input,key,ints(keyBytes,occurrence));
/// Look up a header value by name in a parsed HTTP/1.x head.
fn http1_header(s:ints,input:ints,key:ints,n:int,keyBytes:int,occurrence:int)->ints
  requires ints_len(s)>=48
  requires 0<=n<=4294967295
  requires n<=4*ints_len(input)
  requires 0<=keyBytes<=4294967295
  requires keyBytes<=4*ints_len(key)
  requires 0<=occurrence<=4294967295
  ensures ints_len(result)==ints_len(s)
  = keyBytes==0||!iterate(h1_key_step,keyBytes,true,key) ? h1_bad(iterate(h1_zero,ints_len(s),s),2,0) :
    h1_find(h1_head(s,input,n),input,key,keyBytes,occurrence);

// A content-length response encoder. Caller fields are complete CRLF
// lines, with framing generated from the exact body length in this GS
// function. A successful compact output span is (status=1,start=192,len).
/// HTTP/1.x response builder helper: prefix.
fn h1_response_prefix(k:int)->int = k==0?72:k==1?84:k==2?84:k==3?80:k==4?47:k==5?49:k==6?46:k==7?49:32;
/// HTTP/1.x response builder helper: length.
fn h1_response_length(k:int)->int = k==0?67:k==1?111:k==2?110:k==3?116:k==4?101:k==5?110:k==6?116:k==7?45:k==8?76:k==9?101:k==10?110:k==11?103:k==12?116:k==13?104:k==14?58:32;
/// HTTP/1.x parser helper: power10.
fn h1_power10(i:int)->int = i==0?1000000000:i==1?100000000:i==2?10000000:i==3?1000000:i==4?100000:i==5?10000:i==6?1000:i==7?100:i==8?10:1;
/// HTTP/1.x parser helper: digit.
fn h1_digit(n:int,p:int)->int = n>=9*p?9:n>=8*p?8:n>=7*p?7:n>=6*p?6:n>=5*p?5:n>=4*p?4:n>=3*p?3:n>=2*p?2:n>=p?1:0;
/// HTTP/1.x parser helper: digits.
fn h1_digits(n:int)->int = n>=1000000000?10:n>=100000000?9:n>=10000000?8:n>=1000000?7:n>=100000?6:n>=10000?5:n>=1000?4:n>=100?3:n>=10?2:1;
/// HTTP/1.x response emitter helper: decimal step.
fn h1_emit_decimal_step(s:ints,i:int)->ints =
  let p=h1_power10(i),n=h1_get(s,35),d=h1_digit(n,p) in
  d!=0||h1_get(s,34)!=0||i==9 ?
    ints_set(ints_set(h1_push(s,48+d,0),35,n-d*p),34,1) : s;
/// HTTP/1.x response emitter helper: decimal.
fn h1_emit_decimal(s:ints,n:int)->ints =
  iterate(h1_emit_decimal_step,10,ints_set(ints_set(s,35,n),34,0));
/// HTTP/1.x response emitter helper: crlf.
fn h1_emit_crlf(s:ints)->ints = h1_push(h1_push(s,13,0),10,0);
/// HTTP/1.x response emitter helper: prefix.
fn h1_emit_prefix(s:ints,i:int)->ints = h1_push(s,h1_response_prefix(i),0);
/// HTTP/1.x response emitter helper: length.
fn h1_emit_length(s:ints,i:int)->ints = h1_push(s,h1_response_length(i),0);
/// HTTP/1.x response builder helper: field done.
fn h1_response_field_done(s:ints,a:int,e:int)->ints =
  h1_get(s,0)>=2?s:
  h1_get(s,21)==0||u32_and(h1_get(s,20),3)!=0?h1_bad(s,2,a):ints_set(s,9,h1_get(s,9)+1);
/// HTTP/1.x response builder helper: field.
fn h1_response_field(s:ints,input:ints,a:int,e:int)->ints =
  a==e?h1_bad(s,2,a):
  h1_response_field_done(iterate(h1_field_scan,e-a,ints_set(ints_set(s,20,7),21,0),input,a),a,e);
/// HTTP/1.x response builder helper: field step.
fn h1_response_field_step(s:ints,i:int,input:ints)->ints =
  h1_get(s,0)>=2?s:
  let c=h1_byte(input,i) in
  h1_get(s,18)!=0 ?
    (c==10?ints_set(ints_set(h1_response_field(s,input,h1_get(s,17),i-1),17,i+1),18,0):h1_bad(s,2,i)) :
  c==13?ints_set(s,18,1):c==10?h1_bad(s,2,i):s;
/// HTTP/1.x response builder helper: fields done.
fn h1_response_fields_done(s:ints,n:int)->ints =
  h1_get(s,0)>=2?s:h1_get(s,17)!=n||h1_get(s,18)!=0?h1_bad(s,2,n):ints_set(s,0,1);
/// HTTP/1.x response builder helper: fields.
fn h1_response_fields(s:ints,input:ints,n:int)->ints =
  h1_response_fields_done(iterate(h1_response_field_step,n,iterate(h1_zero,ints_len(s),s),input),n);
/// HTTP/1.x response builder helper: status.
fn h1_response_status(s:ints,status:int)->ints =
  let a=h1_digit(status,100),b=h1_digit(status-a*100,10),c=status-a*100-b*10 in
    h1_emit_crlf(h1_push(h1_push(h1_push(h1_push(iterate(h1_emit_prefix,9,s),48+a,0),48+b,0),48+c,0),32,0));
/// HTTP/1.x response builder helper: headers.
fn h1_response_headers(s:ints,headers:ints,headerBytes:int,n:int,omitLength:bool)->ints =
  h1_emit_crlf(iterate(h1_copy_body,headerBytes,
    omitLength?s:h1_emit_crlf(h1_emit_decimal(iterate(h1_emit_length,16,s),n)),headers,0));
/// HTTP/1.x response builder helper: body.
fn h1_response_body(s:ints,body:ints,n:int,suppress:bool)->ints =
  ints_set(iterate(h1_copy_body,suppress?0:n,ints_set(s,2,h1_get(s,3)),body,0),1,192);
/// HTTP/1.x response builder helper: build.
fn h1_response_build(s:ints,body:ints,headers:ints,opts:ints)->ints =
  let n=ints_get(opts,0,0), headerBytes=ints_get(opts,1,0), status=ints_get(opts,2,0), head=ints_get(opts,3,0)!=0, connect=ints_get(opts,4,0)!=0 in
  h1_get(s,0)!=1?s:
  let omit=status<200||status==204||connect&&status>=200&&status<300,
    suppress=omit||head||status==304,
    total=17+headerBytes+(omit?0:18+h1_digits(n))+(suppress?0:n) in
  (omit||status==205)&&n!=0?h1_bad(s,2,0):
  total>4294967295?h1_bad(s,6,0):
  h1_words(total)>ints_len(s)-48?h1_bad(s,5,0):
  h1_response_body(h1_response_headers(h1_response_status(ints_set(s,12,n),status),headers,headerBytes,n,omit),body,n,suppress);
/// Build a serialized HTTP/1.x response message.
fn http1_response(s:ints,body:ints,headers:ints,opts:ints)->ints
  requires ints_len(s)>=48
  requires 0<=ints_get(opts,0,0)<=4294967295
  requires ints_get(opts,3,0)!=0||ints_get(opts,2,0)==304||ints_get(opts,0,0)<=4*ints_len(body)
  requires 0<=ints_get(opts,1,0)<=4294967295
  requires ints_get(opts,1,0)<=4*ints_len(headers)
  requires 100<=ints_get(opts,2,0)<=599
  ensures ints_len(result)==ints_len(s)
  = let headerBytes=ints_get(opts,1,0) in
    h1_finish(h1_response_build(h1_response_fields(s,headers,headerBytes),body,headers,opts),headerBytes);
// === end src/stdlib/http1.gs ===

