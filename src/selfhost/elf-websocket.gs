// Persistent WebSocket entry transitions. The canonical HTTP templates own
// read/write socket effects; these instructions bind region views and dispatch
// GS-observed events. R13 arena, R12 extent, 192-byte shared HTTP stack frame.
// Stack 96: buffered bytes; 104: consumed prefix; 112: close after output.
// Typed holes: -1 u32 immediate, -2 PC-relative branch destination.
// wse_authorize operands: bad
/// Returns transition descriptor for WebSocket authorization state.
fn wse_authorize()->ints ensures result==ints(
  72,133,192,116,9,65,137,69,12,233,-2);
// wse_admit operands: bad
/// Returns transition descriptor for WebSocket admission state.
fn wse_admit()->ints ensures result==ints(
  65,139,69,0,131,248,1,116,9,65,137,69,12,233,-2,65,139,69,4,72,137,68,36,32,
  65,139,69,8,72,137,68,36,40);
// wse_begin operands: cursor
/// Returns transition descriptor for WebSocket stream begin state.
fn wse_begin()->ints ensures result==ints(
  65,139,133,-1,72,137,68,36,104,72,199,68,36,112,0,0,0,0);
// wse_window operands: invalid, receive, wire
/// Returns transition descriptor for WebSocket flow-control window state.
fn wse_window()->ints ensures result==ints(
  72,139,68,36,96,72,139,76,36,104,72,57,200,15,130,-2,15,132,-2,72,41,200,72,137,
  68,36,32,72,141,80,3,72,193,234,2,72,137,84,36,16,129,193,-1,72,137,76,36,24);
// wse_advance operands: consumed, invalid, event, application, application, control, invalid, control, invalid, again
/// Returns transition descriptor for WebSocket frame advance state.
fn wse_advance()->ints ensures result==ints(
  65,139,133,-1,72,59,68,36,32,15,135,-2,72,1,68,36,104,137,194,65,139,133,-1,133,
  192,116,62,131,248,10,116,57,131,248,1,15,132,-2,131,248,2,15,132,-2,131,248,9,15,
  132,-2,131,248,8,116,11,61,232,3,0,0,15,130,-2,72,199,68,36,112,1,0,0,0,
  233,-2,133,210,15,132,-2,233,-2);
// wse_read operands: wire, capacity, retry, failed
/// Returns transition descriptor for WebSocket payload read state.
fn wse_read()->ints ensures result==ints(
  49,255,73,141,181,-1,186,-1,49,192,15,5,72,131,248,252,15,132,-2,72,133,192,15,142,
  -2,72,137,68,36,96,72,199,68,36,104,0,0,0,0);
// wse_no_output operands: again
/// Returns transition descriptor when WebSocket step produces no output.
fn wse_no_output()->ints ensures result==ints(
  65,129,125,0,204,0,0,0,15,132,-2);
// wse_continue operands: finished, again
/// Returns transition descriptor to continue WebSocket processing.
fn wse_continue()->ints ensures result==ints(
  72,131,124,36,112,0,15,133,-2,233,-2);
// wse_application_status operands: ready, again, capacity, invalid
/// Returns transition descriptor for WebSocket application status.
fn wse_application_status()->ints ensures result==ints(
  65,139,69,0,131,248,1,15,132,-2,61,204,0,0,0,15,132,-2,61,241,3,0,0,15,
  132,-2,233,-2);
