// Pure-GS Zero-Libc Bidirectional WS<->TCP Bridge State-Machine & Backpressure Controller
// Subsystem: selfhost-pure-gs/integrations/ws-revssh-pure-gs/bridge-sm/ws_bridge_sm_gate.{gs,elf}
// Target service: myvpn-revssh-ws-bridge (wss://159-195-219-244.sslip.io/myvpn-revssh-v1 -> 127.0.0.1:20023)
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..27]      : Persistent session state block
//   s[2048]       : magic 1465078066 ("WSB1")
//   s[2049]       : op
//                     1  = sm_init             (s[2051]=ip_u32, s[2052]=port, s[2053]=now_ms)
//                     2  = sm_step             (s[2051]=event, s[2052]=arg0, s[2053]=arg1, s[2054]=arg2)
//                     3  = sm_ef_net_tcp_check (s[2051]=cap_mask, s[2052]=ip_u32, s[2053]=port)
//                     4  = sm_guard_target     (s[2051]=ip_u32, s[2052]=port)
//   s[8176]       : ok (1=PASS, 0=FAIL)
//   s[8177]       : err_code
//   s[8178]       : out_state (s[0])
//   s[8179]       : aux0 (action_mask / missing_caps)
//   s[8180]       : aux1 (close_code)
//   s[8181]       : aux2 (bp_flags: bit0=pause_tcp_read, bit1=pause_ws_read)

fn wsb_magic() -> int = 1465078066;
fn wsb_loopback_ip() -> int = 2130706433; // 127.0.0.1
fn wsb_target_port() -> int = 20023;
fn wsb_low_wm() -> int = 65536;          // 64 KiB
fn wsb_high_wm() -> int = 262144;        // 256 KiB
fn wsb_max_buf() -> int = 1048576;       // 1 MiB
fn wsb_max_frame() -> int = 1048576;     // 1 MiB
fn wsb_ping_iv() -> int = 20000;         // 20s
fn wsb_pong_to() -> int = 20000;         // 20s
fn wsb_req_caps() -> int = 511;          // 0x1FF: EF_NET_TCP 9-item readiness checklist

// States
fn st_accept() -> int = 0;
fn st_upgrade_wait() -> int = 1;
fn st_stream() -> int = 2;
fn st_ping_pending() -> int = 3;
fn st_closing() -> int = 4;
fn st_closed() -> int = 5;

// Events
fn ev_accept() -> int = 1;
fn ev_upgrade_ok() -> int = 2;
fn ev_upgrade_fail() -> int = 3;
fn ev_ws_data_in() -> int = 4;     // arg0=len, arg1=opcode, arg2=masked
fn ev_tcp_data_in() -> int = 5;    // arg0=len
fn ev_ws_tx_drain() -> int = 6;    // arg0=bytes_drained
fn ev_tcp_tx_drain() -> int = 7;   // arg0=bytes_drained
fn ev_tick() -> int = 8;           // arg0=now_ms
fn ev_pong_rx() -> int = 9;        // arg0=now_ms
fn ev_ping_rx() -> int = 10;       // arg0=now_ms
fn ev_tcp_fin() -> int = 11;       // half-close TCP -> WS Close 1000
fn ev_ws_close_rx() -> int = 12;   // arg0=close_code
fn ev_close_ack() -> int = 13;     // CLOSING -> CLOSED

// Action bits
fn act_send_101() -> int = 1;
fn act_send_ws() -> int = 2;
fn act_send_tcp() -> int = 4;
fn act_send_ping() -> int = 8;
fn act_send_pong() -> int = 16;
fn act_send_close() -> int = 32;
fn act_shut_tcp_wr() -> int = 64;
fn act_close_both() -> int = 128;
fn act_pause_tcp() -> int = 256;
fn act_pause_ws() -> int = 512;
fn act_resume_tcp() -> int = 1024;
fn act_resume_ws() -> int = 2048;

fn wsb_bp_flags(s:ints) -> int =
  u32_or(ints_get(s, 8, 0), u32_shl(ints_get(s, 9, 0), 1));

fn wsb_set_res(s:ints, ok:int, err:int, a0:int, a1:int) -> ints =
  let s0 = ints_set(s, 8176, ok) in
  let s1 = ints_set(s0, 8177, err) in
  let s2 = ints_set(s1, 8178, ints_get(s1, 0, 0)) in
  let s3 = ints_set(s2, 8179, a0) in
  let s4 = ints_set(s3, 8180, a1) in
  ints_set(s4, 8181, wsb_bp_flags(s4));

fn wsb_fail(s:ints, err:int, close_code:int) -> ints =
  wsb_set_res(s, 0, err, 0, close_code);

fn wsb_guard_target_err(ip:int, port:int) -> int =
  ip != wsb_loopback_ip() ? 10 :
  port != wsb_target_port() ? 11 : 0;

fn wsb_guard_target(s:ints, ip:int, port:int) -> ints =
  let err = wsb_guard_target_err(ip, port) in
  err != 0 ? wsb_fail(s, err, 0) : wsb_set_res(s, 1, 0, 0, 0);

fn wsb_ef_net_tcp_check(s:ints, caps:int, ip:int, port:int) -> ints =
  let terr = wsb_guard_target_err(ip, port) in
  terr != 0 ? wsb_fail(s, terr, 0) :
  let missing = u32_and(wsb_req_caps(), u32_xor(u32_and(caps, wsb_req_caps()), wsb_req_caps())) in
  missing != 0 ? wsb_set_res(s, 0, 30, missing, 0) :
  wsb_set_res(s, 1, 0, 0, 0);

fn wsb_init(s:ints, ip:int, port:int, now_ms:int) -> ints =
  let terr = wsb_guard_target_err(ip, port) in
  terr != 0 ? wsb_fail(s, terr, 0) :
  let s0 = ints_set(s, 0, st_accept()) in
  let s1 = ints_set(s0, 1, ip) in
  let s2 = ints_set(s1, 2, port) in
  let s3 = ints_set(s2, 3, now_ms) in
  let s4 = ints_set(s3, 4, now_ms) in
  let s5 = ints_set(s4, 5, 0) in
  let s6 = ints_set(s5, 6, 0) in
  let s7 = ints_set(s6, 7, 0) in
  let s8 = ints_set(s7, 8, 0) in
  let s9 = ints_set(s8, 9, 0) in
  let s10 = ints_set(s9, 10, 0) in
  let s11 = ints_set(s10, 11, 0) in
  let s12 = ints_set(s11, 12, 0) in
  let s13 = ints_set(s12, 13, 0) in
  let s14 = ints_set(s13, 14, 0) in
  let s15 = ints_set(s14, 15, 0) in
  let s16 = ints_set(s15, 16, 0) in
  let s17 = ints_set(s16, 17, 0) in
  let s18 = ints_set(s17, 18, 0) in
  let s19 = ints_set(s18, 19, 0) in
  let s20 = ints_set(s19, 20, 0) in
  let s21 = ints_set(s20, 21, 0) in
  let s22 = ints_set(s21, 22, wsb_low_wm()) in
  let s23 = ints_set(s22, 23, wsb_high_wm()) in
  let s24 = ints_set(s23, 24, wsb_max_buf()) in
  let s25 = ints_set(s24, 25, wsb_max_frame()) in
  let s26 = ints_set(s25, 26, wsb_ping_iv()) in
  let s27 = ints_set(s26, 27, wsb_pong_to()) in
  wsb_set_res(s27, 1, 0, 0, 0);

fn wsb_enter_closing(s:ints, err:int, code:int, act:int, ok:int) -> ints =
  let s0 = ints_set(s, 0, st_closing()) in
  let s1 = ints_set(s0, 14, code) in
  let s2 = ints_set(s1, 12, 1) in
  let s3 = ints_set(s2, 15, act) in
  wsb_set_res(s3, ok, err, act, code);

fn wsb_ev_accept(s:ints) -> ints =
  let st = ints_get(s, 0, -1) in
  let terr = wsb_guard_target_err(ints_get(s, 1, 0), ints_get(s, 2, 0)) in
  st != st_accept() ? wsb_fail(s, 20, 0) :
  terr != 0 ? wsb_fail(s, terr, 0) :
  let s0 = ints_set(s, 0, st_upgrade_wait()) in
  let s1 = ints_set(s0, 15, 0) in
  wsb_set_res(s1, 1, 0, 0, 0);

fn wsb_ev_upgrade_ok(s:ints, now_ms:int) -> ints =
  ints_get(s, 0, -1) != st_upgrade_wait() ? wsb_fail(s, 20, 0) :
  let s0 = ints_set(s, 0, st_stream()) in
  let s1 = ints_set(s0, 3, now_ms) in
  let s2 = ints_set(s1, 4, now_ms) in
  let s3 = ints_set(s2, 15, act_send_101()) in
  wsb_set_res(s3, 1, 0, act_send_101(), 0);

fn wsb_ev_upgrade_fail(s:ints) -> ints =
  ints_get(s, 0, -1) != st_upgrade_wait() ? wsb_fail(s, 20, 0) :
  wsb_enter_closing(s, 0, 1002, act_send_close(), 1);

fn wsb_is_streaming(st:int) -> int =
  (st == st_stream() || st == st_ping_pending()) ? 1 : 0;

// Strict call-by-value commit helpers prevent gs_driver_p3 let-expression re-evaluation after in-place ints_set
fn wsb_commit_ws_data(s:ints, nbuf:int, bp_new:int, act:int, nframes:int, nbytes:int, now_ms:int) -> ints =
  let s0 = ints_set(s, 7, nbuf) in
  let s1 = ints_set(s0, 9, bp_new) in
  let s2 = ints_set(s1, 16, nframes) in
  let s3 = ints_set(s2, 20, nbytes) in
  let s4 = ints_set(s3, 4, now_ms) in
  let s5 = ints_set(s4, 15, act) in
  wsb_set_res(s5, 1, 0, act, 0);

fn wsb_commit_tcp_data(s:ints, nbuf:int, bp_new:int, act:int, nframes:int, nbytes:int) -> ints =
  let s0 = ints_set(s, 6, nbuf) in
  let s1 = ints_set(s0, 8, bp_new) in
  let s2 = ints_set(s1, 17, nframes) in
  let s3 = ints_set(s2, 21, nbytes) in
  let s4 = ints_set(s3, 15, act) in
  wsb_set_res(s4, 1, 0, act, 0);

fn wsb_commit_ws_drain(s:ints, nbuf:int, bp_new:int, act:int) -> ints =
  let s0 = ints_set(s, 6, nbuf) in
  let s1 = ints_set(s0, 8, bp_new) in
  let s2 = ints_set(s1, 15, act) in
  wsb_set_res(s2, 1, 0, act, 0);

fn wsb_commit_tcp_drain(s:ints, nbuf:int, bp_new:int, act:int) -> ints =
  let s0 = ints_set(s, 7, nbuf) in
  let s1 = ints_set(s0, 9, bp_new) in
  let s2 = ints_set(s1, 15, act) in
  wsb_set_res(s2, 1, 0, act, 0);

fn wsb_ev_ws_data(s:ints, flen:int, opcode:int, masked:int) -> ints =
  wsb_is_streaming(ints_get(s, 0, -1)) == 0 ? wsb_fail(s, 20, 0) :
  flen < 0 ? wsb_fail(s, 26, 0) :
  flen > ints_get(s, 25, wsb_max_frame()) ? wsb_enter_closing(s, 23, 1009, act_send_close(), 0) :
  masked != 1 ? wsb_enter_closing(s, 22, 1002, act_send_close(), 0) :
  opcode != 2 ? wsb_enter_closing(s, 21, 1003, act_send_close(), 0) :
  (ints_get(s, 7, 0) + flen) > ints_get(s, 24, wsb_max_buf()) ? wsb_enter_closing(s, 24, 1009, act_send_close(), 0) :
  wsb_commit_ws_data(
    s,
    ints_get(s, 7, 0) + flen,
    (ints_get(s, 7, 0) + flen) >= ints_get(s, 23, wsb_high_wm()) ? 1 : ints_get(s, 9, 0),
    (ints_get(s, 9, 0) == 0 && (ints_get(s, 7, 0) + flen) >= ints_get(s, 23, wsb_high_wm())) ? u32_or(act_send_tcp(), act_pause_ws()) : act_send_tcp(),
    ints_get(s, 16, 0) + 1,
    ints_get(s, 20, 0) + flen,
    ints_get(s, 3, 0));

fn wsb_ev_tcp_data(s:ints, dlen:int) -> ints =
  wsb_is_streaming(ints_get(s, 0, -1)) == 0 ? wsb_fail(s, 20, 0) :
  dlen < 0 ? wsb_fail(s, 26, 0) :
  dlen > ints_get(s, 25, wsb_max_frame()) ? wsb_enter_closing(s, 23, 1009, act_send_close(), 0) :
  (ints_get(s, 6, 0) + dlen) > ints_get(s, 24, wsb_max_buf()) ? wsb_enter_closing(s, 24, 1011, act_send_close(), 0) :
  wsb_commit_tcp_data(
    s,
    ints_get(s, 6, 0) + dlen,
    (ints_get(s, 6, 0) + dlen) >= ints_get(s, 23, wsb_high_wm()) ? 1 : ints_get(s, 8, 0),
    (ints_get(s, 8, 0) == 0 && (ints_get(s, 6, 0) + dlen) >= ints_get(s, 23, wsb_high_wm())) ? u32_or(act_send_ws(), act_pause_tcp()) : act_send_ws(),
    ints_get(s, 17, 0) + 1,
    ints_get(s, 21, 0) + dlen);

fn wsb_ev_ws_drain(s:ints, drained:int) -> ints =
  drained < 0 ? wsb_fail(s, 26, 0) :
  wsb_commit_ws_drain(
    s,
    drained >= ints_get(s, 6, 0) ? 0 : ints_get(s, 6, 0) - drained,
    (drained >= ints_get(s, 6, 0) ? 0 : ints_get(s, 6, 0) - drained) <= ints_get(s, 22, wsb_low_wm()) ? 0 : ints_get(s, 8, 0),
    (ints_get(s, 8, 0) == 1 && (drained >= ints_get(s, 6, 0) ? 0 : ints_get(s, 6, 0) - drained) <= ints_get(s, 22, wsb_low_wm())) ? act_resume_tcp() : 0);

fn wsb_ev_tcp_drain(s:ints, drained:int) -> ints =
  drained < 0 ? wsb_fail(s, 26, 0) :
  wsb_commit_tcp_drain(
    s,
    drained >= ints_get(s, 7, 0) ? 0 : ints_get(s, 7, 0) - drained,
    (drained >= ints_get(s, 7, 0) ? 0 : ints_get(s, 7, 0) - drained) <= ints_get(s, 22, wsb_low_wm()) ? 0 : ints_get(s, 9, 0),
    (ints_get(s, 9, 0) == 1 && (drained >= ints_get(s, 7, 0) ? 0 : ints_get(s, 7, 0) - drained) <= ints_get(s, 22, wsb_low_wm())) ? act_resume_ws() : 0);

fn wsb_ev_tick(s:ints, now_ms:int) -> ints =
  let st = ints_get(s, 0, -1) in
  now_ms < ints_get(s, 3, 0) ? wsb_fail(s, 26, 0) :
  st == st_stream() ?
    (now_ms - ints_get(s, 4, 0)) >= ints_get(s, 26, wsb_ping_iv()) ?
      let s0 = ints_set(s, 3, now_ms) in
      let s1 = ints_set(s0, 5, now_ms) in
      let s2 = ints_set(s1, 0, st_ping_pending()) in
      let s3 = ints_set(s2, 18, ints_get(s2, 18, 0) + 1) in
      let s4 = ints_set(s3, 15, act_send_ping()) in
      wsb_set_res(s4, 1, 0, act_send_ping(), 0)
    :
      let s0 = ints_set(s, 3, now_ms) in
      let s1 = ints_set(s0, 15, 0) in
      wsb_set_res(s1, 1, 0, 0, 0)
  :
  st == st_ping_pending() ?
    (now_ms - ints_get(s, 5, 0)) >= ints_get(s, 27, wsb_pong_to()) ?
      let s0 = ints_set(s, 3, now_ms) in
      wsb_enter_closing(s0, 25, 1006, u32_or(act_send_close(), act_close_both()), 0)
    :
      let s0 = ints_set(s, 3, now_ms) in
      let s1 = ints_set(s0, 15, 0) in
      wsb_set_res(s1, 1, 0, 0, 0)
  :
  wsb_fail(s, 20, 0);

fn wsb_ev_pong(s:ints, now_ms:int) -> ints =
  ints_get(s, 0, -1) != st_ping_pending() ? wsb_fail(s, 20, 0) :
  now_ms < ints_get(s, 3, 0) ? wsb_fail(s, 26, 0) :
  let s0 = ints_set(s, 0, st_stream()) in
  let s1 = ints_set(s0, 3, now_ms) in
  let s2 = ints_set(s1, 4, now_ms) in
  let s3 = ints_set(s2, 5, 0) in
  let s4 = ints_set(s3, 19, ints_get(s3, 19, 0) + 1) in
  let s5 = ints_set(s4, 15, 0) in
  wsb_set_res(s5, 1, 0, 0, 0);

fn wsb_ev_ping(s:ints, now_ms:int) -> ints =
  wsb_is_streaming(ints_get(s, 0, -1)) == 0 ? wsb_fail(s, 20, 0) :
  now_ms < ints_get(s, 3, 0) ? wsb_fail(s, 26, 0) :
  let s0 = ints_set(s, 3, now_ms) in
  let s1 = ints_set(s0, 4, now_ms) in
  let s2 = ints_set(s1, 15, act_send_pong()) in
  wsb_set_res(s2, 1, 0, act_send_pong(), 0);

fn wsb_ev_tcp_fin(s:ints) -> ints =
  wsb_is_streaming(ints_get(s, 0, -1)) == 0 ? wsb_fail(s, 20, 0) :
  let s0 = ints_set(s, 10, 1) in
  wsb_enter_closing(s0, 0, 1000, act_send_close(), 1);

fn wsb_ev_ws_close_rx(s:ints, code:int) -> ints =
  let st = ints_get(s, 0, -1) in
  wsb_is_streaming(st) == 1 ?
    let s0 = ints_set(s, 11, 1) in
    let s1 = ints_set(s0, 13, 1) in
    wsb_enter_closing(s1, 0, code == 0 ? 1000 : code, u32_or(act_send_close(), act_shut_tcp_wr()), 1)
  :
  st == st_closing() ?
    let s0 = ints_set(s, 11, 1) in
    let s1 = ints_set(s0, 13, 1) in
    let s2 = ints_set(s1, 0, st_closed()) in
    let s3 = ints_set(s2, 15, u32_or(act_shut_tcp_wr(), act_close_both())) in
    wsb_set_res(s3, 1, 0, u32_or(act_shut_tcp_wr(), act_close_both()), ints_get(s3, 14, 1000))
  :
  wsb_fail(s, 20, 0);

fn wsb_ev_close_ack(s:ints) -> ints =
  ints_get(s, 0, -1) != st_closing() ? wsb_fail(s, 20, 0) :
  let s0 = ints_set(s, 0, st_closed()) in
  let s1 = ints_set(s0, 15, act_close_both()) in
  wsb_set_res(s1, 1, 0, act_close_both(), ints_get(s1, 14, 0));

fn wsb_step(s:ints, ev:int, a0:int, a1:int, a2:int) -> ints =
  ev == ev_accept() ? wsb_ev_accept(s) :
  ev == ev_upgrade_ok() ? wsb_ev_upgrade_ok(s, a0) :
  ev == ev_upgrade_fail() ? wsb_ev_upgrade_fail(s) :
  ev == ev_ws_data_in() ? wsb_ev_ws_data(s, a0, a1, a2) :
  ev == ev_tcp_data_in() ? wsb_ev_tcp_data(s, a0) :
  ev == ev_ws_tx_drain() ? wsb_ev_ws_drain(s, a0) :
  ev == ev_tcp_tx_drain() ? wsb_ev_tcp_drain(s, a0) :
  ev == ev_tick() ? wsb_ev_tick(s, a0) :
  ev == ev_pong_rx() ? wsb_ev_pong(s, a0) :
  ev == ev_ping_rx() ? wsb_ev_ping(s, a0) :
  ev == ev_tcp_fin() ? wsb_ev_tcp_fin(s) :
  ev == ev_ws_close_rx() ? wsb_ev_ws_close_rx(s, a0) :
  ev == ev_close_ack() ? wsb_ev_close_ack(s) :
  wsb_fail(s, 26, 0);

fn wsb_dispatch(s:ints) -> ints =
  ints_len(s) < 8192 ? wsb_fail(s, 1, 0) :
  ints_get(s, 2048, 0) != wsb_magic() ? wsb_fail(s, 1, 0) :
  let op = ints_get(s, 2049, 0) in
  op == 1 ? wsb_init(s, ints_get(s, 2051, 0), ints_get(s, 2052, 0), ints_get(s, 2053, 0)) :
  op == 2 ? wsb_step(s, ints_get(s, 2051, 0), ints_get(s, 2052, 0), ints_get(s, 2053, 0), ints_get(s, 2054, 0)) :
  op == 3 ? wsb_ef_net_tcp_check(s, ints_get(s, 2051, 0), ints_get(s, 2052, 0), ints_get(s, 2053, 0)) :
  op == 4 ? wsb_guard_target(s, ints_get(s, 2051, 0), ints_get(s, 2052, 0)) :
  wsb_fail(s, 1, 0);

fn main(s:ints) -> ints = wsb_dispatch(s);
