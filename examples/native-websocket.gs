// Compose with src/stdlib/websocket.gs. One ordinary GS entry exposes the
// shared protocol engine through the existing resident region ABI.
// A transport stores receive and send arenas separately for each connection.
// operation: 0 HTTP upgrade response, 1 receive, 2 stateful send,
// 3 accept token, 4 raw frame, 5 transport EOF, 6 example echo/control reply.
// The reply borrows a receive arena directly. No intermediate payload copy
// or host-language WebSocket codec is needed.
import std/websocket

fn websocket_reply(s:ints,input:ints,role:int,key:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(input)<64 || ints_get(input,31,0)!=1196644179 ? ws_frame_fail(s,2002) :
    let event=ints_get(input,0,0) in
    event==1 || event==2 || event==8 || event==9 ?
      ws_send_range(s,input,ints_get(input,23,0),ints_get(input,24,0),event==9?10:event,1,role,key) :
    event==0 || event==10 ? ws_frame_fail(s,204) : ws_frame_fail(s,event);
fn websocket_endpoint(s:ints,input:ints,n:int,operation:int,role:int,opcode:int,fin:int,key:int)->ints
  ensures ints_len(result)==ints_len(s)
  = operation==0 ? ws_upgrade(s,input,n) :
    operation==1 ? ws_receive(s,input,n,role) :
    operation==2 ? ws_send(s,input,n,opcode,fin,role,key) :
    operation==3 ? ws_accept(s,input,n) :
    operation==4 ? ws_frame(s,input,n,opcode,fin,role,key) :
    operation==5 ? ws_end(s) :
    operation==6 ? websocket_reply(s,input,role,key) : ws_frame_fail(s,2001);
// Application callback for the inherited-socket native service. The runtime
// handles control events; application code receives complete text or binary.
fn websocket_echo(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = websocket_reply(s,input,0,0);
