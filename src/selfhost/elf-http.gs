// Linux x86-64 connected-socket/stdio entry. GS owns every instruction.
// The linker supplies checked region geometry and resolves typed holes:
// -1 u32 immediate, -2 rel32 target, -3 u8 immediate.
// R13 is the arena base, R12 its extent; stack slots hold region vectors.
/// Returns the x86_64 HTTP handler stack frame prologue bytes.
fn http_frame()->ints ensures result==ints(
  72,129,236,192,0,0,0,72,137,231,185,192,0,0,0,49,192,252,243,170);
/// Returns the x86_64 immediate-to-stack-slot store bytes.
fn http_slot()->ints ensures result==ints(184,-1,72,137,132,36,-1);
/// Returns the x86_64 state word immediate store bytes.
fn http_state_word()->ints ensures result==ints(65,199,133,-1,-1);
/// Returns the x86_64 setsockopt timeout setup bytes.
fn http_socket_timeout()->ints ensures result==ints(
  49,255,190,1,0,0,0,186,-1,76,141,148,36,128,0,0,0,65,184,16,0,0,0,
  184,54,0,0,0,15,5,72,133,192,15,136,-2);
/// Returns the x86_64 socket receive syscall stub bytes.
fn http_receive()->ints ensures result==ints(
  72,139,68,36,96,186,-1,72,57,208,15,131,-2,
  73,141,181,-1,72,1,198,72,41,194,49,255,49,192,15,5,
  72,131,248,252,15,132,-2,72,131,248,245,15,132,-2,
  72,133,192,15,132,-2,15,136,-2,
  72,1,68,36,96,72,139,68,36,96,72,137,68,36,32);
/// Returns the x86_64 HTTP request dispatch stub bytes.
fn http_dispatch()->ints ensures result==ints(
  133,192,15,132,-2,131,248,1,15,132,-2,65,137,69,12,233,-2);
/// Returns the x86_64 Expect: 100-continue check stub bytes.
fn http_expect()->ints ensures result==ints(
  72,133,192,15,132,-2,
  72,131,124,36,104,0,15,133,-2,
  72,199,68,36,104,1,0,0,0,
  72,141,53,-2,186,25,0,0,0,232,-2,233,-2);
/// Returns the x86_64 HTTP response buffer setup bytes.
fn http_response()->ints ensures result==ints(
  65,131,125,0,1,15,133,-2,
  65,139,69,4,72,131,248,64,15,130,-2,
  185,-1,72,57,200,15,135,-2,72,41,193,
  65,139,85,8,72,57,202,15,135,-2,
  73,141,116,5,0,232,-2,233,-2);
/// Returns the x86_64 empty-request EOF handling stub bytes.
fn http_empty_eof()->ints ensures result==ints(
  72,131,124,36,96,0,15,132,-2,233,-2);
/// Returns the x86_64 send loop zero-length guard bytes.
fn http_send_start()->ints ensures result==ints(72,133,210,15,132,-2);
/// Returns the x86_64 socket send syscall stub bytes.
fn http_send_socket()->ints ensures result==ints(
  49,255,65,186,0,64,0,0,69,49,192,69,49,201,184,44,0,0,0,15,5);
/// Returns the x86_64 stdout write syscall stub bytes.
fn http_send_stdio()->ints ensures result==ints(191,1,0,0,0,184,1,0,0,0,15,5);
/// Returns the x86_64 send pointer/count advance bytes.
fn http_send_advance()->ints ensures result==ints(
  72,131,248,252,15,132,-2,72,133,192,15,142,-2,
  72,1,198,72,41,194,15,133,-2,195);
/// Returns the x86_64 ret instruction byte.
fn http_return()->ints ensures result==ints(195);
/// Returns the x86_64 socket shutdown syscall stub bytes.
fn http_shutdown()->ints ensures result==ints(
  49,255,190,1,0,0,0,184,48,0,0,0,15,5);
// After the response FIN, discard queued input until EOF or the configured
// receive timeout. Socket activation owns process concurrency and cleanup.
/// Returns the x86_64 socket receive-drain loop bytes.
fn http_drain()->ints ensures result==ints(
  49,255,73,141,181,-1,186,-1,49,192,15,5,
  72,131,248,252,15,132,-2,72,133,192,15,143,-2);
/// Returns the raw ASCII bytes for HTTP/1.1 100 Continue response.
fn http_continue_bytes()->ints ensures result==ints(
  72,84,84,80,47,49,46,49,32,49,48,48,32,67,111,110,116,105,110,117,101,13,10,13,10);
// Persistent standalone TCP listener templates (transport: "listen").
// Stack layout extends http_frame: +192 listen_fd, +200 SO_REUSEADDR(1), +208 sockaddr_in(16B).
/// Returns the x86_64 listener stack frame prologue bytes.
fn http_listen_frame()->ints ensures result==ints(
  72,129,236,0,1,0,0,72,137,231,185,0,1,0,0,49,192,252,243,170);
/// Returns the x86_64 IPv4 listening socket syscall stub bytes.
fn http_listen_socket()->ints ensures result==ints(
  191,2,0,0,0,190,1,0,0,0,49,210,184,41,0,0,0,15,5,
  72,133,192,15,136,-2,
  117,36,49,255,49,246,186,3,0,0,0,184,72,0,0,0,15,5,
  72,133,192,15,136,-2,80,49,255,184,3,0,0,0,15,5,88,
  72,137,132,36,192,0,0,0,
  199,132,36,200,0,0,0,1,0,0,0,
  72,139,188,36,192,0,0,0,190,1,0,0,0,186,2,0,0,0,
  76,141,148,36,200,0,0,0,65,184,4,0,0,0,184,54,0,0,0,15,5,
  72,133,192,15,136,-2);
/// Returns the x86_64 SO_REUSEPORT setsockopt stub bytes.
fn http_listen_reuseport()->ints ensures result==ints(
  72,139,188,36,192,0,0,0,190,1,0,0,0,186,15,0,0,0,
  76,141,148,36,200,0,0,0,65,184,4,0,0,0,184,54,0,0,0,15,5,
  72,133,192,15,136,-2);
/// Returns the x86_64 IPv4 bind and listen syscall stub bytes.
fn http_listen_bind()->ints ensures result==ints(
  199,132,36,208,0,0,0,-1,
  199,132,36,212,0,0,0,-1,
  72,139,188,36,192,0,0,0,72,141,180,36,208,0,0,0,186,16,0,0,0,184,49,0,0,0,15,5,
  72,133,192,15,136,-2,
  72,139,188,36,192,0,0,0,190,-1,184,50,0,0,0,15,5,
  72,133,192,15,136,-2);
/// Returns the x86_64 accept loop syscall stub bytes.
fn http_listen_accept()->ints ensures result==ints(
  72,199,68,36,32,0,0,0,0,
  72,199,68,36,96,0,0,0,0,
  72,199,68,36,104,0,0,0,0,
  72,139,188,36,192,0,0,0,49,246,49,210,184,43,0,0,0,15,5,
  72,133,192,15,136,-2,
  72,137,199,49,246,184,33,0,0,0,15,5,
  72,133,255,116,7,184,3,0,0,0,15,5);
/// Returns the x86_64 client socket close syscall stub bytes.
fn http_close_client()->ints ensures result==ints(
  49,255,184,3,0,0,0,15,5,233,-2);
/// Returns the x86_64 per-request state reset bytes.
fn http_reset_request()->ints ensures result==ints(
  72,199,68,36,32,0,0,0,0,
  72,199,68,36,96,0,0,0,0,
  72,199,68,36,104,0,0,0,0);
/// Returns the x86_64 keep-alive flag store instruction bytes.
fn http_keepalive_store()->ints ensures result==ints(
  65,137,69,20);
/// Returns the x86_64 keep-alive conditional branch bytes.
fn http_keepalive_branch()->ints ensures result==ints(
  65,131,125,20,1,15,132,-2);
// Persistent standalone IPv6 (AF_INET6=10) TCP listener templates.
// Reuses http_listen_frame stack layout: +192 listen_fd, +200 SO_REUSEADDR(1),
// +208 sockaddr_in6(28B, fits within +208..+235 inside the 256B frame).
/// Returns the x86_64 IPv6 listening socket syscall stub bytes.
fn http_listen_socket6()->ints ensures result==ints(
  191,10,0,0,0,190,1,0,0,0,49,210,184,41,0,0,0,15,5,
  72,133,192,15,136,-2,
  117,36,49,255,49,246,186,3,0,0,0,184,72,0,0,0,15,5,
  72,133,192,15,136,-2,80,49,255,184,3,0,0,0,15,5,88,
  72,137,132,36,192,0,0,0,
  199,132,36,200,0,0,0,1,0,0,0,
  72,139,188,36,192,0,0,0,190,1,0,0,0,186,2,0,0,0,
  76,141,148,36,200,0,0,0,65,184,4,0,0,0,184,54,0,0,0,15,5,
  72,133,192,15,136,-2);
/// Returns the x86_64 IPv6 bind and listen syscall stub bytes.
fn http_listen_bind6()->ints ensures result==ints(
  199,132,36,208,0,0,0,-1,
  199,132,36,212,0,0,0,0,0,0,0,
  199,132,36,216,0,0,0,-1,
  199,132,36,220,0,0,0,-1,
  199,132,36,224,0,0,0,-1,
  199,132,36,228,0,0,0,-1,
  199,132,36,232,0,0,0,0,0,0,0,
  72,139,188,36,192,0,0,0,72,141,180,36,208,0,0,0,186,28,0,0,0,184,49,0,0,0,15,5,
  72,133,192,15,136,-2,
  72,139,188,36,192,0,0,0,190,-1,184,50,0,0,0,15,5,
  72,133,192,15,136,-2);
