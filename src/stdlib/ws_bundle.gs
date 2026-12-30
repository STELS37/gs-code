// Module: src/stdlib/ws_bundle.gs
// Role: Consolidated pure-GS WebSocket domain module (websocket-http.gs, websocket.gs).
// Returns: Status tuple/slots (on upgrade success: 0=1, 1=key byte start, 2=key length).
// Effects: Pure in-memory consumption of canonical HTTP field descriptors; zero I/O, zero libc.
// Safety: Does not re-parse HTTP; composes with http-server/http-response using bounded index lookups.
// Invariants: DET=2/2 pure-GS zero-libc, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
// Consolidated domain module: src/stdlib/ws_bundle.gs
// Members: src/stdlib/websocket-http.gs, src/stdlib/websocket.gs

// === begin src/stdlib/websocket-http.gs ===
// WebSocket upgrade admission consumes canonical HTTP field descriptors.
// It does not parse HTTP again. Compose with http-server, http-response and
// websocket modules. Output on success: 0=1, 1=key byte start, 2=key length.
/// Http target byte (kind, i) -> int.
fn ws_http_target_byte(kind:int,i:int)->int =
  kind==1 ? ints_get(ints(119,101,98,115,111,99,107,101,116),i,-1) :
    ints_get(ints(117,112,103,114,97,100,101),i,-1);
// Token-list state: phase bits 0..1; matching prefix bits 2..5;
// matched-token flag bit 6; nonempty protocol-version flag bit 7.
/// Http list step (state, i, input, ...) -> int.
fn ws_http_list_step(state:int,i:int,input:ints,meta:ints)->int =
  let start=ints_get(meta,0,0), n=ints_get(meta,1,0), kind=ints_get(meta,2,0) in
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
/// Http list (input, start, n, kind) -> int.
fn ws_http_list(input:ints,start:int,n:int,kind:int)->int =
  iterate(ws_http_list_step,n+1,0,input,ints(start,n,kind));
/// Http header end (s) -> ints.
fn ws_http_header_end(s:ints)->ints =
  ints_get(s,0,0)>=400 ? s :
  ints_get(s,3,0)==0 || ints_get(s,4,0)==0 || ints_get(s,5,0)!=1 || ints_get(s,6,0)!=1 ? ws_frame_fail(s,400) :
  ints_get(s,7,0)==0 ? ws_frame_fail(s,426) : ints_set(s,0,1);
/// Http field (s, i, request, input) -> ints.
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
/// Http headers (s, request, input) -> ints.
fn ws_http_headers(s:ints,request:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 || ints_len(request)<32 || http_status(request)!=1 ||
    5*ints_get(request,25,0)>ints_len(request)-32 ||
    ints_get(request,7,0)!=1 || !http1_method_is(request,input,ints(71,69,84)) ||
    http_server_status(request,input,4294967295)!=1 ? ws_frame_fail(s,400) :
    iterate(ws_http_field,ints_get(request,25,0)+1,iterate(ws_clear,32,s),request,input);
/// Http error (s, request, input) -> ints.
fn ws_http_error(s:ints,request:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let status=ints_get(s,3,500) in
    let a=http1_out_decimal(http1_out_literal(http1_out_init(s),ints(72,84,84,80,47,49,46,49,32)),
      status>=400 && status<=599?status:500) in
    http1_out_literal(a,ints(32,13,10,67,111,110,110,101,99,116,105,111,110,58,32,99,108,111,115,101,
      13,10,67,111,110,116,101,110,116,45,76,101,110,103,116,104,58,32,48,13,10,
      83,101,99,45,87,101,98,83,111,99,107,101,116,45,86,101,114,115,105,111,110,58,32,49,51,13,10,13,10));
/// Server close (s, code) -> ints.
fn ws_server_close(s:ints,code:int)->ints =
  ints_len(s)<17 ? ws_frame_fail(s,1009) :
  let valid=code==1002 || code==1007 || code==1009 ? code : 1011 in
  let out=ws_put(ws_put(ws_put(ws_put(s,64,136),65,2),66,u32_shr(valid,8)),67,u32_and(valid,255)) in
  ws_send_commit(ints_set(ints_set(ints_set(out,0,1),1,64),2,4),0,0,0,1);
/// Server control (s, request) -> ints.
fn ws_server_control(s:ints,request:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let event=ints_get(request,0,0) in
    event==8 || event==9 ? ws_send_range(s,request,ints(ints_get(request,23,0),ints_get(request,24,0),event==9?10:8,1,0,0)) :
    event==0 || event==10 ? ws_frame_fail(s,204) : ws_server_close(s,event);
// === end src/stdlib/websocket-http.gs ===

// === begin src/stdlib/websocket.gs ===
// RFC 6455 base framing and message assembly over packed little-endian u32.
// The caller owns storage and may supply arbitrarily split network chunks.
// Receive arena: 32 metadata words, 32 control words, then message bytes.
// 0 event/status; 1 consumed bytes in this call; 2 phase; 3 FIN; 4 opcode;
// 5 mask flag; 6 length tag; 7 header position; 8/9 length low/high;
// 10 payload position; 11 mask key; 12 message opcode; 13 message length;
// 14 fragmented; 15 text UTF-8 state; 18 close UTF-8 state;
// 21 control length; 22 close code; 23 event byte start; 24 event byte count;
// 26 receive role (0 server, 1 client); 31 arena identity.
// Events: 0 need input, 1 text, 2 binary, 8 close, 9 ping, 10 pong.
// Errors: 1002 protocol, 1007 UTF-8, 1009 capacity; 2001 call geometry,
// 2002 arena identity. Error events publish no payload. 1006 is local EOF.
// The next receive call acknowledges a text/binary/ping/pong event.
// Close and error events are terminal. Remaining input stays with the caller.
/// Metadata words -> int ensures result.
fn ws_metadata_words()->int ensures result==64 = 64;
/// Byte (b, i) -> int.
fn ws_byte(b:ints,i:int)->int =
  u32_and(u32_shr(ints_get(b,u32_shr(i,2),0),8*u32_and(i,3)),255);
/// Put (s, i, c) -> ints.
fn ws_put(s:ints,i:int,c:int)->ints =
  let word=u32_shr(i,2) in let shift=8*u32_and(i,3) in
  let mask=u32_xor(4294967295,u32_shl(255,shift)) in
  ints_set(s,word,u32_or(u32_and(ints_get(s,word,0),mask),u32_shl(c,shift)));
/// Clear (s, i) -> ints.
fn ws_clear(s:ints,i:int)->ints = ints_set(s,i,0);
/// Fail (s, code) -> ints.
fn ws_fail(s:ints,code:int)->ints = ints_set(ints_set(ints_set(s,0,code),23,0),24,0);
/// Phase (s, p) -> ints.
fn ws_phase(s:ints,p:int)->ints = ints_set(s,2,p);
/// Initialize (s, role) -> ints.
fn ws_init(s:ints,role:int)->ints =
  ints_set(ints_set(iterate(ws_clear,32,s),26,role),31,1196644179);
/// Opcode (op) -> bool.
fn ws_opcode(op:int)->bool = op==0 || op==1 || op==2 || op==8 || op==9 || op==10;
/// Close code (code) -> bool.
fn ws_close_code(code:int)->bool =
  code>=1000 && code<=1014 && code!=1004 && code!=1005 && code!=1006 ||
  code>=3000 && code<=4999;
// A small incremental UTF-8 automaton: pending count, next minimum, maximum.
// Zero accepts a complete sequence; 0xffffffff is an invalid sequence.
/// Utf8 more (n, lo, hi) -> int.
fn ws_utf8_more(n:int,lo:int,hi:int)->int = n+256*lo+65536*hi;
/// Utf8 byte (state, c) -> int.
fn ws_utf8_byte(state:int,c:int)->int =
  state==4294967295 ? state :
  state==0 ?
    (c<128 ? 0 : c>=194 && c<=223 ? ws_utf8_more(1,128,191) :
     c>=224 && c<=239 ? ws_utf8_more(2,c==224?160:128,c==237?159:191) :
     c>=240 && c<=244 ? ws_utf8_more(3,c==240?144:128,c==244?143:191) : 4294967295) :
  let n=u32_and(state,255) in let lo=u32_and(u32_shr(state,8),255) in
  let hi=u32_and(u32_shr(state,16),255) in
  c<lo || c>hi || n==0 || n>3 ? 4294967295 : n==1 ? 0 : ws_utf8_more(n-1,128,191);
/// Utf8 step (state, i, b, start) -> int.
fn ws_utf8_step(state:int,i:int,b:ints,start:int)->int = ws_utf8_byte(state,ws_byte(b,start+i));
/// Utf8 valid (b, start, n) -> bool.
fn ws_utf8_valid(b:ints,start:int,n:int)->bool = iterate(ws_utf8_step,n,0,b,start)==0;
/// Text byte (s, c, slot) -> ints.
fn ws_text_byte(s:ints,c:int,slot:int)->ints =
  let state=ws_utf8_byte(ints_get(s,slot,0),c) in
  state==4294967295 ? ws_fail(s,1007) : ints_set(s,slot,state);
/// Event (s, event, start, n) -> ints.
fn ws_event(s:ints,event:int,start:int,n:int)->ints =
  ints_set(ints_set(ints_set(ws_phase(s,0),0,event),23,start),24,n);
/// Complete (s) -> ints.
fn ws_complete(s:ints)->ints =
  let op=ints_get(s,4,0) in
  op>=8 ?
    (op==8 && ints_get(s,18,0)!=0 ? ws_fail(s,1007) :
      ws_event(s,op,128,ints_get(s,21,0))) :
  ints_get(s,3,0)==0 ? ints_set(ws_phase(s,0),14,1) :
  ints_get(s,12,0)==1 && ints_get(s,15,0)!=0 ? ws_fail(s,1007) :
  ws_event(ints_set(s,14,0),ints_get(s,12,0),256,ints_get(s,13,0));
/// Payload ready (s) -> ints.
fn ws_payload_ready(s:ints)->ints =
  let n=ints_get(s,8,0) in let high=ints_get(s,9,0) in
  let tag=ints_get(s,6,0) in let op=ints_get(s,4,0) in
  tag==126 && n<126 || tag==127 && high==0 && n<65536 ? ws_fail(s,1002) :
  high!=0 ? ws_fail(s,1009) :
  op==8 && n==1 ? ws_fail(s,1002) :
  op<8 && n>4*(ints_len(s)-64)-ints_get(s,13,0) ? ws_fail(s,1009) :
  let next=ints_set(ws_phase(s,ints_get(s,5,0)==1?3:4),7,0) in
  ints_get(s,5,0)==0 && n==0 ? ws_complete(next) : next;
/// First (s, c) -> ints.
fn ws_first(s:ints,c:int)->ints =
  let op=u32_and(c,15) in let fin=u32_shr(c,7) in
  u32_and(c,112)!=0 || !ws_opcode(op) || op>=8 && fin==0 ||
  op==0 && ints_get(s,14,0)==0 || (op==1 || op==2) && ints_get(s,14,0)!=0 ? ws_fail(s,1002) :
  let a=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    ws_phase(s,1),3,fin),4,op),7,0),8,0),9,0),10,0),11,0),21,0) in
  let b=ints_set(ints_set(a,18,0),22,0) in
  op==1 || op==2 ? ints_set(ints_set(ints_set(b,12,op),13,0),15,0) : b;
/// Second (s, c) -> ints.
fn ws_second(s:ints,c:int)->ints =
  let masked=u32_shr(c,7) in let n=u32_and(c,127) in
  masked!=(ints_get(s,26,0)==0?1:0) || ints_get(s,4,0)>=8 && n>=126 ? ws_fail(s,1002) :
  let next=ints_set(ints_set(s,5,masked),6,n) in
  n<126 ? ws_payload_ready(ints_set(next,8,n)) : ws_phase(next,2);
/// Length byte (s, c) -> ints.
fn ws_length_byte(s:ints,c:int)->ints =
  let i=ints_get(s,7,0) in let tag=ints_get(s,6,0) in
  tag==127 && i==0 && c>=128 ? ws_fail(s,1002) :
  let lo=ints_get(s,8,0) in let hi=ints_get(s,9,0) in
  let next=ints_set(ints_set(ints_set(s,8,u32_or(u32_shl(lo,8),c)),
    9,u32_or(u32_shl(hi,8),u32_shr(lo,24))),7,i+1) in
  i+1==(tag==126?2:8) ? ws_payload_ready(next) : next;
/// Mask byte (s, c) -> ints.
fn ws_mask_byte(s:ints,c:int)->ints =
  let i=ints_get(s,7,0) in
  let next=ints_set(ints_set(s,11,u32_or(ints_get(s,11,0),u32_shl(c,8*i))),7,i+1) in
  i<3 ? next : ints_get(s,8,0)==0 ? ws_complete(next) : ws_phase(next,4);
/// Control byte (s, c, i) -> ints.
fn ws_control_byte(s:ints,c:int,i:int)->ints =
  let next=ints_set(ws_put(s,128+i,c),21,i+1) in
  ints_get(s,4,0)!=8 ? next :
  i==0 ? ints_set(next,22,256*c) :
  i==1 ? (let code=ints_get(s,22,0)+c in
    ws_close_code(code) ? ints_set(next,22,code) : ws_fail(next,1002)) :
  ws_text_byte(next,c,18);
/// Message byte (s, c) -> ints.
fn ws_message_byte(s:ints,c:int)->ints =
  let n=ints_get(s,13,0) in let next=ints_set(ws_put(s,256+n,c),13,n+1) in
  ints_get(s,12,0)==1 ? ws_text_byte(next,c,15) : next;
/// Payload byte (s, c) -> ints.
fn ws_payload_byte(s:ints,c:int)->ints =
  let i=ints_get(s,10,0) in
  let byte=ints_get(s,5,0)==1 ?
    u32_xor(c,u32_and(u32_shr(ints_get(s,11,0),8*u32_and(i,3)),255)) : c in
  let next=ints_set(ints_get(s,4,0)>=8 ? ws_control_byte(s,byte,i) : ws_message_byte(s,byte),10,i+1) in
  ints_get(next,0,0)!=0 || i+1<ints_get(s,8,0) ? next : ws_complete(next);
/// Receive step (s, i, b) -> ints.
fn ws_receive_step(s:ints,i:int,b:ints)->ints =
  ints_get(s,0,0)!=0 ? s :
  let c=ws_byte(b,i) in let phase=ints_get(s,2,0) in
  let next=phase==0 ? ws_first(s,c) : phase==1 ? ws_second(s,c) :
    phase==2 ? ws_length_byte(s,c) : phase==3 ? ws_mask_byte(s,c) :
    phase==4 ? ws_payload_byte(s,c) : ws_fail(s,2002) in
  ints_set(next,1,i+1);
/// Ack (s) -> ints.
fn ws_ack(s:ints)->ints =
  let event=ints_get(s,0,0) in
  event==1 || event==2 ?
    ints_set(ints_set(ints_set(ints_set(ints_set(s,0,0),12,0),13,0),23,0),24,0) :
  event==9 || event==10 ? ints_set(ints_set(ints_set(s,0,0),23,0),24,0) : s;
/// Receive (s, input, n, role) -> ints.
fn ws_receive(s:ints,input:ints,n:int,role:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<64 || n<0 || n>4294967295 || n>4*ints_len(input) || role<0 || role>1 ?
      ws_fail(ints_set(s,1,0),2001) :
    let old=ints_get(s,31,0) in
    old!=0 && (old!=1196644179 || ints_get(s,26,0)!=role ||
      ints_get(s,13,0)>4*(ints_len(s)-64)) ? ws_fail(ints_set(s,1,0),2002) :
    iterate(ws_receive_step,n,old==0?ws_init(s,role):ints_set(ws_ack(s),1,0),input);
// End of transport is not a successful WebSocket closing handshake.
/// End (s) -> ints.
fn ws_end(s:ints)->ints =
  ints_get(s,0,0)==8 || ints_get(s,0,0)>=1000 ? s : ws_fail(s,1006);

// Outgoing frame arena: status, byte start, byte count, then reserved words.
// Bytes start at offset 32. Masking entropy is supplied by the transport.
// This is a frame primitive; the caller owns fragmented send sequencing.
/// Frame fail (s, code) -> ints.
fn ws_frame_fail(s:ints,code:int)->ints = ints_set(ints_set(ints_set(s,0,code),1,0),2,0);
/// Frame length bytes (n) -> int.
fn ws_frame_length_bytes(n:int)->int = n<126 ? 0 : n<=65535 ? 2 : 8;
/// Frame length step (s, i, n, ...) -> ints.
fn ws_frame_length_step(s:ints,i:int,n:int,count:int,start:int)->ints =
  let byte=count==8 && i<4 ? 0 : u32_and(u32_shr(n,8*(count-1-i)),255) in
  ws_put(s,start+2+i,byte);
/// Frame mask step (s, i, key, start) -> ints.
fn ws_frame_mask_step(s:ints,i:int,key:int,start:int)->ints =
  ws_put(s,start+i,u32_and(u32_shr(key,8*i),255));
/// Frame body step (s, i, b, ...) -> ints.
fn ws_frame_body_step(s:ints,i:int,b:ints,meta:ints)->ints =
  let start=ints_get(meta,0,0), masked=ints_get(meta,1,0), key=ints_get(meta,2,0), from=ints_get(meta,3,0) in
  let c=ws_byte(b,from+i) in
  ws_put(s,start+i,masked==1?u32_xor(c,u32_and(u32_shr(key,8*u32_and(i,3)),255)):c);
/// Close payload range (b, from, n) -> int.
fn ws_close_payload_range(b:ints,from:int,n:int)->int =
  n==0 ? 0 : n==1 ? 1002 :
  !ws_close_code(256*ws_byte(b,from)+ws_byte(b,from+1)) ? 1002 :
  ws_utf8_valid(b,from+2,n-2) ? 0 : 1007;
/// Frame at (s, input, from, ...) -> ints.
fn ws_frame_at(s:ints,input:ints,spec:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let from=ints_get(spec,0,0), n=ints_get(spec,1,0), opcode=ints_get(spec,2,0), fin=ints_get(spec,3,0), masked=ints_get(spec,4,0), key=ints_get(spec,5,0), start=ints_get(spec,6,0) in
    ints_len(s)<8 || start<32 ? ws_frame_fail(s,2001) :
    from<0 || from>4294967295 || n<0 || n>4294967295 || from+n>4*ints_len(input) || fin<0 || fin>1 ||
    masked<0 || masked>1 || key<0 || key>4294967295 ? ws_frame_fail(s,2001) :
    !ws_opcode(opcode) || opcode>=8 && (fin==0 || n>125) ? ws_frame_fail(s,1002) :
    let extra=ws_frame_length_bytes(n) in let header=2+extra+4*masked in
    header+n>4*ints_len(s)-start ? ws_frame_fail(s,1009) :
    let error=opcode==8 ? ws_close_payload_range(input,from,n) :
      opcode==1 && fin==1 && !ws_utf8_valid(input,from,n) ? 1007 : 0 in
    error!=0 ? ws_frame_fail(s,error) :
    let init=ints_set(ints_set(ints_set(iterate(ws_clear,8,s),0,1),1,start),2,header+n) in
    let first=ws_put(ws_put(init,start,128*fin+opcode),start+1,128*masked+(extra==0?n:extra==2?126:127)) in
    let length=iterate(ws_frame_length_step,extra,first,n,extra,start) in
    let mask=masked==1 ? iterate(ws_frame_mask_step,4,length,key,start+2+extra) : length in
    iterate(ws_frame_body_step,n,mask,input,ints(start+header,masked,key,from));
/// Frame (s, input, n, ...) -> ints.
fn ws_frame(s:ints,input:ints,spec:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ws_frame_at(s,input,ints(0,ints_get(spec,0,0),ints_get(spec,1,0),ints_get(spec,2,0),ints_get(spec,3,0),ints_get(spec,4,0),32));
/// Frame range (s, input, spec) -> ints.
fn ws_frame_range(s:ints,input:ints,spec:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ws_frame_at(s,input,ints(ints_get(spec,0,0),ints_get(spec,1,0),ints_get(spec,2,0),ints_get(spec,3,0),ints_get(spec,4,0),ints_get(spec,5,0),32));

// RFC 6455 opening handshake. SHA-1 here computes the mandated accept
// token, not application authentication or a replacement for TLS.
// Scratch: digest words 16..20, round registers 21..25, schedule 32..47.
// The 60-byte key+GUID message uses two fixed SHA-1 blocks.
/// Ows (c) -> bool.
fn ws_ows(c:int)->bool = c==32 || c==9;
/// Trim left step (start, i, b, from) -> int.
fn ws_trim_left_step(start:int,i:int,b:ints,from:int)->int =
  start==i && ws_ows(ws_byte(b,from+i)) ? u32_add(start,1) : start;
/// Trim right step (end, i, b, ...) -> int.
fn ws_trim_right_step(end:int,i:int,b:ints,n:int,from:int)->int =
  end==n-i && ws_ows(ws_byte(b,from+n-1-i)) ? u32_sub(end,1) : end;
/// Base64 value (c) -> int.
fn ws_base64_value(c:int)->int =
  c>=65 && c<=90 ? c-65 : c>=97 && c<=122 ? c-71 :
  c>=48 && c<=57 ? c+4 : c==43 ? 62 : c==47 ? 63 : -1;
/// Base64 char (v) -> int.
fn ws_base64_char(v:int)->int =
  v<26 ? 65+v : v<52 ? 71+v : v<62 ? v-4 : v==62 ? 43 : 47;
/// Key step (ok, i, b, start) -> bool.
fn ws_key_step(ok:bool,i:int,b:ints,start:int)->bool = ok && ws_base64_value(ws_byte(b,start+i))>=0;
/// Key valid (b, start, end) -> bool.
fn ws_key_valid(b:ints,start:int,end:int)->bool =
  end-start==24 && ws_byte(b,start+22)==61 && ws_byte(b,start+23)==61 &&
  iterate(ws_key_step,22,true,b,start) && u32_and(ws_base64_value(ws_byte(b,start+21)),15)==0;
/// Guid byte (i) -> int.
fn ws_guid_byte(i:int)->int =
  ints_get(ints(50,53,56,69,65,70,65,53,45,69,57,49,52,45,52,55,68,65,
    45,57,53,67,65,45,67,53,65,66,48,68,67,56,53,66,49,49),i,0);
/// Hash input (b, start, i) -> int.
fn ws_hash_input(b:ints,start:int,i:int)->int =
  i<24 ? ws_byte(b,start+i) : i<60 ? ws_guid_byte(i-24) : i==60 ? 128 : 0;
/// Hash load (s, i, b, ...) -> ints.
fn ws_hash_load(s:ints,i:int,b:ints,start:int,block:int)->ints =
  let at=4*i in
  let word=block==1 ? (i==15?480:0) :
    16777216*ws_hash_input(b,start,at)+65536*ws_hash_input(b,start,at+1)+
    256*ws_hash_input(b,start,at+2)+ws_hash_input(b,start,at+3) in
  ints_set(s,32+i,word);
/// Hash initialize (s) -> ints.
fn ws_hash_init(s:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(iterate(ws_clear,48,s),
    16,1732584193),17,4023233417),18,2562383102),19,271733878),20,3285377520);
/// Hash register (s, i) -> ints.
fn ws_hash_register(s:ints,i:int)->ints = ints_set(s,21+i,ints_get(s,16+i,0));
/// Hash schedule (s, t) -> int.
fn ws_hash_schedule(s:ints,t:int)->int =
  t<16 ? ints_get(s,32+t,0) :
  u32_rotl(u32_xor(u32_xor(ints_get(s,32+u32_and(t-3,15),0),ints_get(s,32+u32_and(t-8,15),0)),
    u32_xor(ints_get(s,32+u32_and(t-14,15),0),ints_get(s,32+u32_and(t-16,15),0))),1);
/// Hash round (s, t) -> ints.
fn ws_hash_round(s:ints,t:int)->ints =
  let a=ints_get(s,21,0) in let b=ints_get(s,22,0) in let c=ints_get(s,23,0) in
  let d=ints_get(s,24,0) in let e=ints_get(s,25,0) in
  let w=ws_hash_schedule(s,t) in
  let f=t<20 ? u32_or(u32_and(b,c),u32_and(u32_xor(b,4294967295),d)) :
    t<40 || t>=60 ? u32_xor(u32_xor(b,c),d) : u32_or(u32_or(u32_and(b,c),u32_and(b,d)),u32_and(c,d)) in
  let k=t<20 ? 1518500249 : t<40 ? 1859775393 : t<60 ? 2400959708 : 3395469782 in
  let next=u32_add(u32_add(u32_add(u32_add(u32_rotl(a,5),f),e),k),w) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,32+u32_and(t,15),w),
    21,next),22,a),23,u32_rotl(b,30)),24,c),25,d);
/// Hash add (s, i) -> ints.
fn ws_hash_add(s:ints,i:int)->ints = ints_set(s,16+i,u32_add(ints_get(s,16+i,0),ints_get(s,21+i,0)));
/// Hash block (s, i, b, start) -> ints.
fn ws_hash_block(s:ints,i:int,b:ints,start:int)->ints =
  iterate(ws_hash_add,5,iterate(ws_hash_round,80,
    iterate(ws_hash_register,5,iterate(ws_hash_load,16,s,b,start,i))));
/// Digest byte (s, i) -> int.
fn ws_digest_byte(s:ints,i:int)->int =
  i>=20 ? 0 : u32_and(u32_shr(ints_get(s,16+u32_shr(i,2),0),8*(3-u32_and(i,3))),255);
/// Accept char (s, i) -> int.
fn ws_accept_char(s:ints,i:int)->int =
  i==27 ? 61 :
  let at=3*u32_shr(i,2) in let part=u32_and(i,3) in
  let a=ws_digest_byte(s,at) in let b=ws_digest_byte(s,at+1) in let c=ws_digest_byte(s,at+2) in
  ws_base64_char(part==0 ? u32_shr(a,2) : part==1 ? 16*u32_and(a,3)+u32_shr(b,4) :
    part==2 ? 4*u32_and(b,15)+u32_shr(c,6) : u32_and(c,63));
/// Upgrade prefix (i) -> int.
fn ws_upgrade_prefix(i:int)->int =
  ints_get(ints(72,84,84,80,47,49,46,49,32,49,48,49,32,83,119,105,116,99,104,105,110,103,32,
    80,114,111,116,111,99,111,108,115,13,10,85,112,103,114,97,100,101,58,32,
    119,101,98,115,111,99,107,101,116,13,10,67,111,110,110,101,99,116,105,111,110,58,32,
    85,112,103,114,97,100,101,13,10,83,101,99,45,87,101,98,83,111,99,107,101,116,45,
    65,99,99,101,112,116,58,32),i,0);
/// Handshake emit (s, i, response) -> ints.
fn ws_handshake_emit(s:ints,i:int,response:int)->ints =
  let c=response==0 ? ws_accept_char(s,i) :
    i<97 ? ws_upgrade_prefix(i) : i<125 ? ws_accept_char(s,i-97) : u32_and(i-125,1)==0 ? 13 : 10 in
  ws_put(s,(response==0?32:256)+i,c);
/// Handshake (s, input, from, ...) -> ints.
fn ws_handshake(s:ints,input:ints,from:int,n:int,response:int)->ints
  ensures ints_len(result)==ints_len(s)
  = from<0 || from>4294967295 || n<0 || n>4294967295 || from+n>4*ints_len(input) ? ws_frame_fail(s,2001) :
    let start=from+iterate(ws_trim_left_step,n,0,input,from) in
    let end=from+iterate(ws_trim_right_step,n,u32(n),input,n,from) in
    !ws_key_valid(input,start,end) ? ws_frame_fail(s,400) :
    ints_len(s)<48 || response!=0 && 4*ints_len(s)<385 ? ws_frame_fail(s,1009) :
    let count=response==0?28:129 in let at=response==0?32:256 in
    let hash=iterate(ws_hash_block,2,ws_hash_init(s),input,start) in
    let out=iterate(ws_handshake_emit,count,hash,response) in
    ints_set(ints_set(ints_set(out,0,1),1,at),2,count);
/// Accept (s, input, n) -> ints.
fn ws_accept(s:ints,input:ints,n:int)->ints = ws_handshake(s,input,0,n,0);
/// Upgrade (s, input, n) -> ints.
fn ws_upgrade(s:ints,input:ints,n:int)->ints = ws_handshake(s,input,0,n,1);
/// Accept range (s, input, from, n) -> ints.
fn ws_accept_range(s:ints,input:ints,from:int,n:int)->ints = ws_handshake(s,input,from,n,0);
/// Upgrade range (s, input, from, n) -> ints.
fn ws_upgrade_range(s:ints,input:ints,from:int,n:int)->ints = ws_handshake(s,input,from,n,1);

// Stateful sending retains only the fragmentation/UTF-8 context, not the
// whole message. Metadata 8 identity, 9 role, 10 message opcode, 11 UTF-8,
// 12 close-sent. The encoded frame starts at byte 64. Failed admission
// leaves this context unchanged, so a capacity retry cannot skip a frame.
// Role 0 sends server frames; role 1 sends client frames with the supplied
// masking key. Application transport publishes the frame before advancing
// to another send request; TCP backpressure does not replay ws_send.
/// Send commit (s, role, message, ...) -> ints.
fn ws_send_commit(s:ints,role:int,message:int,utf8:int,closed:int)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s,8,1196647246),9,role),10,message),11,utf8),12,closed);
/// Send range (s, input, from, ...) -> ints.
fn ws_send_range(s:ints,input:ints,spec:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let from=ints_get(spec,0,0), n=ints_get(spec,1,0), opcode=ints_get(spec,2,0), fin=ints_get(spec,3,0), role=ints_get(spec,4,0), key=ints_get(spec,5,0) in
    ints_len(s)<16 || from<0 || from>4294967295 || n<0 || n>4294967295 || from+n>4*ints_len(input) ||
    fin<0 || fin>1 || role<0 || role>1 || key<0 || key>4294967295 ? ws_frame_fail(s,2001) :
    let identity=ints_get(s,8,0) in
    identity!=0 && (identity!=1196647246 || ints_get(s,9,0)!=role) ? ws_frame_fail(s,2002) :
    let old=identity==0?0:ints_get(s,10,0) in
    let utf8=identity==0?0:ints_get(s,11,0) in
    let closed=identity==0?0:ints_get(s,12,0) in
    !ws_opcode(opcode) || opcode>=8 && (fin==0 || n>125) ||
    opcode==0 && old==0 || (opcode==1 || opcode==2) && old!=0 ||
    closed!=0 && opcode!=9 && opcode!=10 ? ws_frame_fail(s,1002) :
    2+ws_frame_length_bytes(n)+4*role+n>4*ints_len(s)-64 ? ws_frame_fail(s,1009) :
    let message=opcode==1 || opcode==2 ? opcode : old in
    let next=opcode<8 && message==1 ? iterate(ws_utf8_step,n,utf8,input,from) : utf8 in
    next==4294967295 || opcode<8 && message==1 && fin==1 && next!=0 ? ws_frame_fail(s,1007) :
    let error=opcode==8?ws_close_payload_range(input,from,n):0 in
    error!=0 ? ws_frame_fail(s,error) :
    ws_send_commit(ws_frame_at(s,input,ints(from,n,opcode,fin,role,key,64)),role,
      opcode<8?(fin==1?0:message):old,opcode<8?(fin==1?0:next):utf8,opcode==8?1:closed);

/// Send (s, input, n, ...) -> ints.
fn ws_send(s:ints,input:ints,spec:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ws_send_range(s,input,ints(0,ints_get(spec,0,0),ints_get(spec,1,0),ints_get(spec,2,0),ints_get(spec,3,0),ints_get(spec,4,0)));
// === end src/stdlib/websocket.gs ===

