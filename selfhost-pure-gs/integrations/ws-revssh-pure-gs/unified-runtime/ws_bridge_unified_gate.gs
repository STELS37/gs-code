// Pure-GS Zero-Libc Unified WS<->TCP Bridge Runtime & Replay Harness
// Subsystem: selfhost-pure-gs/integrations/ws-revssh-pure-gs/unified-runtime/ws_bridge_unified_gate.{gs,elf}
// Links RFC 6455 codec (6f568fdb) + bidirectional bridge state-machine/backpressure (95cf4ec8)
// Target: myvpn-revssh-ws-bridge.service (wss://159-195-219-244.sslip.io/myvpn-revssh-v1 -> 127.0.0.1:20023)
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..2047]    : std/sha1 + std/base64 scratch
//   s[2048]       : magic 1465078067 ("WSU1")
//   s[2049]       : op (1=init, 2=upgrade, 3=ws_wire_in, 4=tcp_in, 5=ws_tx_drain, 6=tcp_tx_drain,
//                       7=tick, 8=tcp_fin, 9=close_ack, 10=ef_net_tcp_check, 11=guard_target,
//                       12=check_bounds, 99=selftest 16/16)
//   s[2050]       : lenA (0..2048)
//   s[2051..2057] : op parameters
//   s[2064..4111] : Input A bytes
//   s[4128..4351] : Codec internal scratch
//   s[4400..4432] : Persistent unified session state block
//   s[4500..5523] : Fragment reassembly buffer (max 1024 B)
//   s[5600..6143] : Selftest wire scratch
//   s[6144..8175] : Output bytes (max 2032 B)
//   s[8176..8183] : ok, err, out_len, aux0(act/pass), aux1(http/cc/tot), aux2(bp), aux3(state), aux4(cc)

import std/base64
import std/sha1

fn u_magic() -> int = 1465078067;
fn u_in() -> int = 2064;
fn u_frag() -> int = 4500;
fn u_out() -> int = 6144;
fn u_loopback_ip() -> int = 2130706433;
fn u_target_port() -> int = 20023;
fn u_low_wm() -> int = 65536;
fn u_high_wm() -> int = 262144;
fn u_max_buf() -> int = 1048576;
fn u_max_frame() -> int = 1048576;
fn u_ping_iv() -> int = 20000;
fn u_pong_to() -> int = 20000;
fn u_req_caps() -> int = 511;

fn st_accept() -> int = 0;
fn st_upgrade_wait() -> int = 1;
fn st_stream() -> int = 2;
fn st_ping_pending() -> int = 3;
fn st_closing() -> int = 4;
fn st_closed() -> int = 5;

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

fn u_bp_flags(s:ints) -> int = u32_or(ints_get(s, 4408, 0), u32_shl(ints_get(s, 4409, 0), 1));

fn u_set_res(s:ints, ok:int, err:int, olen:int, a0:int, a1:int, a2:int, a3:int, a4:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 8176, ok), 8177, err), 8178, olen), 8179, a0) in
  ints_set(ints_set(ints_set(ints_set(s0, 8180, a1), 8181, a2), 8182, a3), 8183, a4);

fn u_res_state(s:ints, ok:int, err:int, olen:int, act:int, aux1:int, cc:int) -> ints =
  u_set_res(s, ok, err, olen, act, aux1, u_bp_flags(s), ints_get(s, 4400, 0), cc);

fn u_fail(s:ints, err:int, cc:int) -> ints = u_res_state(s, 0, err, 0, 0, cc, cc);
fn u_zero_step(s:ints, i:int, base:int) -> ints = ints_set(s, base + i, 0);
fn u_copy_step(s:ints, i:int, src:int, dst:int) -> ints = ints_set(s, dst + i, ints_get(s, src + i, 0));
fn u_to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

fn u_eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : (ints_get(s, a + i, -1) == ints_get(s, b + i, -2) ? 1 : 0);
fn u_eq_slice(s:ints, a:int, b:int, n:int) -> int =
  n < 0 ? 0 : (n == 0 ? 1 : iterate(u_eq_step, n, 1, s, a, b));

fn u_eq_ci_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : (u_to_lower(ints_get(s, a + i, -1)) == u_to_lower(ints_get(s, b + i, -2)) ? 1 : 0);
fn u_eq_ci(s:ints, a:int, b:int, n:int) -> int =
  n < 0 ? 0 : (n == 0 ? 1 : iterate(u_eq_ci_step, n, 1, s, a, b));

fn u_guard_target_err(ip:int, port:int) -> int =
  ip != u_loopback_ip() ? 10 : port != u_target_port() ? 11 : 0;

fn u_guard_target(s:ints, ip:int, port:int) -> ints =
  let err = u_guard_target_err(ip, port) in
  err != 0 ? u_fail(s, err, 0) : u_res_state(s, 1, 0, 0, 0, 0, 0);

fn u_ef_net_tcp_check(s:ints, caps:int, ip:int, port:int) -> ints =
  let terr = u_guard_target_err(ip, port) in
  terr != 0 ? u_fail(s, terr, 0) :
  let missing = u32_and(u_req_caps(), u32_xor(u32_and(caps, u_req_caps()), u_req_caps())) in
  missing != 0 ? u_res_state(s, 0, 30, 0, missing, 0, 0) :
  u_res_state(s, 1, 0, 0, 0, 0, 0);

fn u_init(s:ints, ip:int, port:int, now_ms:int) -> ints =
  let terr = u_guard_target_err(ip, port) in
  terr != 0 ? u_fail(s, terr, 0) :
  let s0 = iterate(u_zero_step, 33, s, 4400) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 4401, ip), 4402, port), 4403, now_ms), 4404, now_ms) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 4422, u_low_wm()), 4423, u_high_wm()), 4424, u_max_buf()), 4425, u_max_frame()) in
  let s3 = ints_set(ints_set(s2, 4426, u_ping_iv()), 4427, u_pong_to()) in
  u_res_state(s3, 1, 0, 0, 0, 0, 0);

fn u_is_streaming(st:int) -> int = (st == st_stream() || st == st_ping_pending()) ? 1 : 0;

fn u_enter_closing(s:ints, err:int, cc:int, act:int, http_st:int, ok:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 4400, st_closing()), 4414, cc), 4412, 1), 4415, act) in
  let s1 = ints_set(s0, 4430, http_st) in
  u_res_state(s1, ok, err, 0, act, http_st != 0 ? http_st : cc, cc);

// ---- RFC 6455 GUID & Sec-WebSocket-Accept ----

fn u_put_guid(s:ints, off:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, off, 50), off+1, 53), off+2, 56), off+3, 69) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, off+4, 65), off+5, 70), off+6, 65), off+7, 53) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, off+8, 45), off+9, 69), off+10, 57), off+11, 49) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, off+12, 52), off+13, 45), off+14, 52), off+15, 55) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, off+16, 68), off+17, 65), off+18, 45), off+19, 57) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, off+20, 53), off+21, 67), off+22, 65), off+23, 45) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, off+24, 67), off+25, 53), off+26, 65), off+27, 66) in
  let s7 = ints_set(ints_set(ints_set(ints_set(s6, off+28, 48), off+29, 68), off+30, 67), off+31, 56) in
  ints_set(ints_set(ints_set(ints_set(s7, off+32, 53), off+33, 66), off+34, 49), off+35, 49);

fn u_compute_accept(s:ints, key_off:int, key_len:int, now_ms:int) -> ints =
  (key_len < 1 || key_len > 64) ? u_enter_closing(s, 15, 1002, act_send_close(), 400, 0) :
  let s0 = iterate(u_copy_step, key_len, s, key_off, 256) in
  let s1 = u_put_guid(s0, 256 + key_len) in
  let s2 = std_sha1_run(s1, 256, key_len + 36) in
  let s3 = iterate(u_copy_step, 20, s2, 32, 0) in
  let s4 = std_base64_run(s3, 0, 20, 0) in
  ints_get(s4, 2040, 0) != 1 ? u_enter_closing(s4, 15, 1002, act_send_close(), 400, 0) :
  let olen = ints_get(s4, 2041, 0) in
  let s5 = iterate(u_copy_step, olen, s4, 1024, u_out()) in
  let s6 = ints_set(ints_set(ints_set(ints_set(ints_set(s5, 4400, st_stream()), 4403, now_ms), 4404, now_ms), 4415, act_send_101()), 4430, 101) in
  u_res_state(s6, 1, 0, olen, act_send_101(), 101, 0);

// ---- HTTP/1.1 Upgrade Parser ----

fn u_put_reqline(s:ints, off:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, off, 71), off+1, 69), off+2, 84), off+3, 32) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, off+4, 47), off+5, 109), off+6, 121), off+7, 118) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, off+8, 112), off+9, 110), off+10, 45), off+11, 114) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, off+12, 101), off+13, 118), off+14, 115), off+15, 115) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, off+16, 104), off+17, 45), off+18, 118), off+19, 49) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, off+20, 32), off+21, 72), off+22, 84), off+23, 84) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, off+24, 80), off+25, 47), off+26, 49), off+27, 46) in
  ints_set(ints_set(ints_set(s6, off+28, 49), off+29, 13), off+30, 10);

fn u_put_hdr_names(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 4128, 117), 4129, 112), 4130, 103), 4131, 114) in
  let s1 = ints_set(ints_set(ints_set(s0, 4132, 97), 4133, 100), 4134, 101) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 4144, 119), 4145, 101), 4146, 98), 4147, 115) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, 4148, 111), 4149, 99), 4150, 107), 4151, 101) in
  let s4 = ints_set(s3, 4152, 116) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, 4160, 99), 4161, 111), 4162, 110), 4163, 110) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, 4164, 101), 4165, 99), 4166, 116), 4167, 105) in
  let s7 = ints_set(ints_set(s6, 4168, 111), 4169, 110) in
  let s8 = ints_set(ints_set(ints_set(ints_set(s7, 4176, 115), 4177, 101), 4178, 99), 4179, 45) in
  let s9 = ints_set(ints_set(ints_set(ints_set(s8, 4180, 119), 4181, 101), 4182, 98), 4183, 115) in
  let s10 = ints_set(ints_set(ints_set(ints_set(s9, 4184, 111), 4185, 99), 4186, 107), 4187, 101) in
  let s11 = ints_set(ints_set(ints_set(ints_set(s10, 4188, 116), 4189, 45), 4190, 118), 4191, 101) in
  let s12 = ints_set(ints_set(ints_set(ints_set(s11, 4192, 114), 4193, 115), 4194, 105), 4195, 111) in
  let s13 = ints_set(s12, 4196, 110) in
  let s14 = ints_set(ints_set(ints_set(ints_set(s13, 4208, 115), 4209, 101), 4210, 99), 4211, 45) in
  let s15 = ints_set(ints_set(ints_set(ints_set(s14, 4212, 119), 4213, 101), 4214, 98), 4215, 115) in
  let s16 = ints_set(ints_set(ints_set(ints_set(s15, 4216, 111), 4217, 99), 4218, 107), 4219, 101) in
  let s17 = ints_set(ints_set(ints_set(ints_set(s16, 4220, 116), 4221, 45), 4222, 107), 4223, 101) in
  ints_set(s17, 4224, 121);

fn u_find_byte_step(acc:int, i:int, s:ints, start:int, target:int) -> int =
  acc >= 0 ? acc : (ints_get(s, start + i, -1) == target ? (start + i) : -1);
fn u_find_byte(s:ints, start:int, stop:int, target:int) -> int =
  stop <= start ? -1 : iterate(u_find_byte_step, stop - start, -1, s, start, target);

fn u_skip_lws_step(acc:int, i:int, s:ints, start:int) -> int =
  acc >= 0 ? acc : let c = ints_get(s, start + i, -1) in (c == 32 || c == 9) ? -1 : (start + i);
fn u_trim_right_step(acc:int, i:int, s:ints, stop:int) -> int =
  let p = stop - 1 - i in acc != stop - i ? acc : let c = ints_get(s, p, -1) in (c == 32 || c == 9) ? p : acc;
fn u_contains_ci_step(acc:int, i:int, s:ints, v_off:int, n_off:int, n_len:int) -> int =
  acc == 1 ? 1 : (u_eq_ci(s, v_off + i, n_off, n_len) == 1 ? 1 : 0);
fn u_contains_ci(s:ints, v_off:int, v_len:int, n_off:int, n_len:int) -> int =
  v_len < n_len ? 0 : iterate(u_contains_ci_step, v_len - n_len + 1, 0, s, v_off, n_off, n_len);

fn u_parse_hdr_line(s:ints, idx:int) -> ints =
  ints_get(s, 4242, 0) != 0 ? s :
  let pos = ints_get(s, 4240, 0) in
  let stop = ints_get(s, 4241, 0) in
  pos + 1 >= stop ? s :
  (ints_get(s, pos, 0) == 13 && ints_get(s, pos + 1, 0) == 10) ? ints_set(s, 4242, 1) :
  let cr = u_find_byte(s, pos, stop, 13) in
  (cr < 0 || cr + 1 >= stop || ints_get(s, cr + 1, 0) != 10) ? ints_set(s, 4242, 2) :
  let colon = u_find_byte(s, pos, cr, 58) in
  colon <= pos ? ints_set(s, 4240, cr + 2) :
  let n_len = colon - pos in
  let raw_v = colon + 1 in
  let v_start = (cr - raw_v) <= 0 ? raw_v : (let fs = iterate(u_skip_lws_step, cr - raw_v, -1, s, raw_v) in fs < 0 ? cr : fs) in
  let v_end = iterate(u_trim_right_step, cr - v_start, cr, s, cr) in
  let v_len = v_end - v_start in
  let s1 = (n_len == 7 && u_eq_ci(s, pos, 4128, 7) == 1) ?
    ((v_len == 9 && u_eq_ci(s, v_start, 4144, 9) == 1) ? ints_set(s, 4243, 1) : ints_set(s, 4243, 2)) :
  ((n_len == 10 && u_eq_ci(s, pos, 4160, 10) == 1) ?
    (u_contains_ci(s, v_start, v_len, 4128, 7) == 1 ? ints_set(s, 4244, 1) : ints_set(s, 4244, 2)) :
  ((n_len == 21 && u_eq_ci(s, pos, 4176, 21) == 1) ?
    ((v_len == 2 && ints_get(s, v_start, 0) == 49 && ints_get(s, v_start + 1, 0) == 51) ?
      ints_set(s, 4245, 1) : ints_set(s, 4245, 2)) :
  ((n_len == 17 && u_eq_ci(s, pos, 4208, 17) == 1) ?
    ints_set(ints_set(s, 4246, v_start), 4247, v_len) : s))) in
  ints_set(s1, 4240, cr + 2);

fn u_upgrade(s:ints, base:int, len:int, now_ms:int) -> ints =
  let st = ints_get(s, 4400, -1) in
  (st != st_accept() && st != st_upgrade_wait()) ? u_fail(s, 20, 0) :
  let terr = u_guard_target_err(ints_get(s, 4401, 0), ints_get(s, 4402, 0)) in
  terr != 0 ? u_fail(s, terr, 0) :
  let sw = ints_set(s, 4400, st_upgrade_wait()) in
  len < 33 ? u_enter_closing(sw, 10, 1002, act_send_close(), 400, 0) :
  let s0 = u_put_reqline(sw, 4256) in
  u_eq_slice(s0, base, 4256, 31) != 1 ? u_enter_closing(s0, 11, 1002, act_send_close(), 404, 0) :
  let s1 = u_put_hdr_names(s0) in
  let s2 = iterate(u_zero_step, 8, s1, 4240) in
  let s3 = ints_set(ints_set(s2, 4240, base + 31), 4241, base + len) in
  let s4 = iterate(u_parse_hdr_line, 32, s3) in
  ints_get(s4, 4242, 0) != 1 ? u_enter_closing(s4, 16, 1002, act_send_close(), 400, 0) :
  ints_get(s4, 4243, 0) != 1 ? u_enter_closing(s4, 12, 1002, act_send_close(), 426, 0) :
  ints_get(s4, 4244, 0) != 1 ? u_enter_closing(s4, 13, 1002, act_send_close(), 426, 0) :
  ints_get(s4, 4245, 0) != 1 ? u_enter_closing(s4, 14, 1002, act_send_close(), 426, 0) :
  let k_off = ints_get(s4, 4246, 0) in
  let k_len = ints_get(s4, 4247, 0) in
  k_len != 24 ? u_enter_closing(s4, 15, 1002, act_send_close(), 400, 0) :
  let s5 = iterate(u_copy_step, k_len, s4, k_off, 4300) in
  u_compute_accept(s5, 4300, k_len, now_ms);

// ---- RFC 6455 Codec & SM Commit Helpers ----

fn u_is_ctrl(op:int) -> int = (op == 8 || op == 9 || op == 10) ? 1 : 0;
fn u_is_allowed_op(op:int) -> int = (op == 0 || op == 2 || op == 8 || op == 9 || op == 10) ? 1 : 0;

fn u_xor_copy_step(s:ints, i:int, src:int, dst:int, m0:int, m1:int, m2:int, m3:int) -> ints =
  let k = (i % 4) == 0 ? m0 : ((i % 4) == 1 ? m1 : ((i % 4) == 2 ? m2 : m3)) in
  ints_set(s, dst + i, u32_xor(u32_and(ints_get(s, src + i, 0), 255), u32_and(k, 255)));

fn u_check_bounds(s:ints, len_hi:int, len_lo:int, opcode:int, from_client:int, masked:int, rsv:int, fin:int) -> ints =
  rsv != 0 ? u_fail(s, 20, 1002) :
  opcode == 1 ? u_fail(s, 21, 1003) :
  u_is_allowed_op(opcode) == 0 ? u_fail(s, 24, 1002) :
  (from_client == 1 && masked == 0) ? u_fail(s, 25, 1002) :
  (from_client == 0 && masked != 0) ? u_fail(s, 25, 1002) :
  (u_is_ctrl(opcode) == 1 && (fin == 0 || len_hi != 0 || len_lo > 125)) ? u_fail(s, 22, 1002) :
  (len_hi != 0 || len_lo < 0 || len_lo > u_max_frame()) ? u_fail(s, 23, 1009) :
  u_res_state(s, 1, 0, 0, fin, opcode, 0);

fn u_encode_frame(s:ints, base:int, plen:int, opcode:int, fin:int, masked:int, m0:int, m1:int, m2:int, m3:int, dst:int) -> ints =
  (plen < 0 || plen > 2018) ? u_fail(s, 2, 1009) :
  let hdr_len = (plen <= 125 ? 2 : 4) + (masked != 0 ? 4 : 0) in
  let s0 = ints_set(s, dst, (fin != 0 ? 128 : 0) + opcode) in
  let mb = masked != 0 ? 128 : 0 in
  let s1 = plen <= 125 ? ints_set(s0, dst + 1, mb + plen) :
    ints_set(ints_set(ints_set(s0, dst + 1, mb + 126), dst + 2, u32_and(u32_shr(plen, 8), 255)), dst + 3, u32_and(plen, 255)) in
  let mp = plen <= 125 ? (dst + 2) : (dst + 4) in
  let s2 = masked != 0 ?
    ints_set(ints_set(ints_set(ints_set(s1, mp, u32_and(m0, 255)), mp+1, u32_and(m1, 255)), mp+2, u32_and(m2, 255)), mp+3, u32_and(m3, 255)) : s1 in
  let s3 = masked != 0 ?
    iterate(u_xor_copy_step, plen, s2, base, dst + hdr_len, m0, m1, m2, m3) :
    iterate(u_copy_step, plen, s2, base, dst + hdr_len) in
  u_res_state(s3, 1, 0, hdr_len + plen, hdr_len + plen, opcode, 0);

fn u_commit_ws(s:ints, nbuf:int, bp:int, stinc:int, act:int, nf:int, nb:int, now:int, olen:int, fa:int, fl:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 4407, nbuf), 4409, bp), 4416, nf), 4420, nb) in
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s0, 4403, now), 4404, now), 4415, act), 4428, fa), 4429, fl) in
  let s2 = stinc != 0 ? ints_set(s1, 4431, ints_get(s1, 4431, 0) + 1) : s1 in
  u_res_state(s2, 1, 0, olen, act, 0, 0);

fn u_commit_tcp(s:ints, nbuf:int, bp:int, stinc:int, act:int, nf:int, nb:int, wlen:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 4406, nbuf), 4408, bp), 4417, nf), 4421, nb), 4415, act) in
  let s1 = stinc != 0 ? ints_set(s0, 4431, ints_get(s0, 4431, 0) + 1) : s0 in
  u_res_state(s1, 1, 0, wlen, act, 0, 0);

fn u_commit_drain(s:ints, buf_i:int, bp_i:int, nbuf:int, bp:int, rinc:int, act:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(s, buf_i, nbuf), bp_i, bp), 4415, act) in
  let s1 = rinc != 0 ? ints_set(s0, 4432, ints_get(s0, 4432, 0) + 1) : s0 in
  u_res_state(s1, 1, 0, 0, act, 0, 0);

fn u_apply_ws_data(s:ints, flen:int, now_ms:int, out_len:int, fa:int, fl:int) -> ints =
  let cb = ints_get(s, 4407, 0) in
  let cbp = ints_get(s, 4409, 0) in
  let nb = cb + flen in
  nb > ints_get(s, 4424, u_max_buf()) ? u_enter_closing(s, 24, 1009, act_send_close(), 0, 0) :
  let hit = nb >= ints_get(s, 4423, u_high_wm()) ? 1 : 0 in
  let act = (cbp == 0 && hit == 1) ? u32_or(act_send_tcp(), act_pause_ws()) : (out_len > 0 ? act_send_tcp() : 0) in
  u_commit_ws(s, nb, hit == 1 ? 1 : cbp, (cbp == 0 && hit == 1) ? 1 : 0, act, ints_get(s, 4416, 0) + 1, ints_get(s, 4420, 0) + flen, now_ms, out_len, fa, fl);

fn u_ws_wire_in(s:ints, base:int, wlen:int, now_ms:int, dst:int) -> ints =
  let st = ints_get(s, 4400, -1) in
  (u_is_streaming(st) == 0 && st != st_closing()) ? u_fail(s, 20, 0) :
  wlen < 2 ? u_enter_closing(s, 26, 1002, act_send_close(), 0, 0) :
  let b0 = u32_and(ints_get(s, base, 0), 255) in
  let b1 = u32_and(ints_get(s, base + 1, 0), 255) in
  let fin = u32_shr(b0, 7) in
  let rsv = u32_and(u32_shr(b0, 4), 7) in
  let opcode = u32_and(b0, 15) in
  let masked = u32_shr(b1, 7) in
  let len7 = u32_and(b1, 127) in
  rsv != 0 ? u_enter_closing(s, 20, 1002, act_send_close(), 0, 0) :
  opcode == 1 ? u_enter_closing(s, 21, 1003, act_send_close(), 0, 0) :
  u_is_allowed_op(opcode) == 0 ? u_enter_closing(s, 24, 1002, act_send_close(), 0, 0) :
  masked != 1 ? u_enter_closing(s, 25, 1002, act_send_close(), 0, 0) :
  let ext = len7 == 126 ? 2 : (len7 == 127 ? 8 : 0) in
  let hdr = 6 + ext in
  wlen < hdr ? u_enter_closing(s, 26, 1002, act_send_close(), 0, 0) :
  let plen = len7 <= 125 ? len7 : (len7 == 126 ? (u32_and(ints_get(s, base + 2, 0), 255) * 256 + u32_and(ints_get(s, base + 3, 0), 255)) : 1048577) in
  (u_is_ctrl(opcode) == 1 && (fin == 0 || plen > 125)) ? u_enter_closing(s, 22, 1002, act_send_close(), 0, 0) :
  (plen < 0 || plen > u_max_frame()) ? u_enter_closing(s, 23, 1009, act_send_close(), 0, 0) :
  wlen < hdr + plen ? u_enter_closing(s, 26, 1002, act_send_close(), 0, 0) :
  let mp = base + 2 + ext in
  let m0 = ints_get(s, mp, 0) in let m1 = ints_get(s, mp + 1, 0) in
  let m2 = ints_get(s, mp + 2, 0) in let m3 = ints_get(s, mp + 3, 0) in
  opcode == 8 ?
    let s1 = iterate(u_xor_copy_step, plen, s, base + hdr, dst, m0, m1, m2, m3) in
    let cc = plen >= 2 ? (u32_and(ints_get(s1, dst, 0), 255) * 256 + u32_and(ints_get(s1, dst + 1, 0), 255)) : 1000 in
    let s2 = ints_set(ints_set(s1, 4411, 1), 4413, 1) in
    u_is_streaming(st) == 1 ? u_enter_closing(s2, 0, cc == 0 ? 1000 : cc, u32_or(act_send_close(), act_shut_tcp_wr()), 0, 1) :
    let s3 = ints_set(ints_set(s2, 4400, st_closed()), 4415, u32_or(act_shut_tcp_wr(), act_close_both())) in
    u_res_state(s3, 1, 0, plen, u32_or(act_shut_tcp_wr(), act_close_both()), ints_get(s3, 4414, 1000), ints_get(s3, 4414, 1000))
  :
  opcode == 9 ?
    u_is_streaming(st) == 0 ? u_fail(s, 20, 0) :
    let s1 = iterate(u_xor_copy_step, plen, s, base + hdr, dst, m0, m1, m2, m3) in
    let s2 = ints_set(ints_set(ints_set(s1, 4403, now_ms), 4404, now_ms), 4415, act_send_pong()) in
    u_res_state(s2, 1, 0, plen, act_send_pong(), 9, 0)
  :
  opcode == 10 ?
    st != st_ping_pending() ? u_fail(s, 20, 0) :
    let s1 = iterate(u_xor_copy_step, plen, s, base + hdr, dst, m0, m1, m2, m3) in
    let s2 = ints_set(ints_set(ints_set(ints_set(s1, 4400, st_stream()), 4403, now_ms), 4404, now_ms), 4405, 0) in
    let s3 = ints_set(ints_set(s2, 4419, ints_get(s2, 4419, 0) + 1), 4415, 0) in
    u_res_state(s3, 1, 0, plen, 0, 10, 0)
  :
  u_is_streaming(st) == 0 ? u_fail(s, 20, 0) :
  let fa = ints_get(s, 4428, 0) in
  let fl = ints_get(s, 4429, 0) in
  (opcode == 0 && fa == 0) ? u_enter_closing(s, 27, 1002, act_send_close(), 0, 0) :
  (opcode == 2 && fa == 1) ? u_enter_closing(s, 27, 1002, act_send_close(), 0, 0) :
  (opcode == 2 && fin == 1) ?
    u_apply_ws_data(iterate(u_xor_copy_step, plen, s, base + hdr, dst, m0, m1, m2, m3), plen, now_ms, plen, 0, 0)
  :
  (fl + plen) > 1024 ? u_enter_closing(s, 23, 1009, act_send_close(), 0, 0) :
  let s1 = iterate(u_xor_copy_step, plen, s, base + hdr, u_frag() + fl, m0, m1, m2, m3) in
  fin == 0 ? u_apply_ws_data(s1, plen, now_ms, 0, 1, fl + plen) :
  u_apply_ws_data(iterate(u_copy_step, fl + plen, s1, u_frag(), dst), plen, now_ms, fl + plen, 0, 0);

fn u_tcp_in(s:ints, base:int, dlen:int, now_ms:int, dst:int) -> ints =
  u_is_streaming(ints_get(s, 4400, -1)) == 0 ? u_fail(s, 20, 0) :
  (dlen < 0 || dlen > u_max_frame()) ? u_enter_closing(s, 23, 1009, act_send_close(), 0, 0) :
  let cb = ints_get(s, 4406, 0) in
  let cbp = ints_get(s, 4408, 0) in
  let nb = cb + dlen in
  nb > u_max_buf() ? u_enter_closing(s, 24, 1011, act_send_close(), 0, 0) :
  let hit = nb >= u_high_wm() ? 1 : 0 in
  let act = (cbp == 0 && hit == 1) ? u32_or(act_send_ws(), act_pause_tcp()) : act_send_ws() in
  let se = dlen <= 2018 ? u_encode_frame(s, base, dlen, 2, 1, 0, 0, 0, 0, 0, dst) : u_res_state(s, 1, 0, 0, 0, 0, 0) in
  u_commit_tcp(se, nb, hit == 1 ? 1 : cbp, (cbp == 0 && hit == 1) ? 1 : 0, act, ints_get(se, 4417, 0) + 1, ints_get(se, 4421, 0) + dlen, dlen <= 2018 ? ints_get(se, 8178, 0) : 0);

fn u_drain(s:ints, buf_i:int, bp_i:int, drained:int, ract:int) -> ints =
  drained < 0 ? u_fail(s, 26, 0) :
  let cb = ints_get(s, buf_i, 0) in
  let cbp = ints_get(s, bp_i, 0) in
  let nb = drained >= cb ? 0 : cb - drained in
  let low = nb <= u_low_wm() ? 1 : 0 in
  u_commit_drain(s, buf_i, bp_i, nb, low == 1 ? 0 : cbp, (cbp == 1 && low == 1) ? 1 : 0, (cbp == 1 && low == 1) ? ract : 0);

fn u_tick(s:ints, now_ms:int) -> ints =
  let st = ints_get(s, 4400, -1) in
  now_ms < ints_get(s, 4403, 0) ? u_fail(s, 26, 0) :
  st == st_stream() ?
    (now_ms - ints_get(s, 4404, 0)) >= u_ping_iv() ?
      let s0 = ints_set(ints_set(ints_set(s, 4403, now_ms), 4405, now_ms), 4400, st_ping_pending()) in
      let s1 = ints_set(ints_set(s0, 4418, ints_get(s0, 4418, 0) + 1), 4415, act_send_ping()) in
      u_res_state(s1, 1, 0, 0, act_send_ping(), 0, 0)
    : u_res_state(ints_set(ints_set(s, 4403, now_ms), 4415, 0), 1, 0, 0, 0, 0, 0)
  :
  st == st_ping_pending() ?
    (now_ms - ints_get(s, 4405, 0)) >= u_pong_to() ?
      u_enter_closing(ints_set(s, 4403, now_ms), 25, 1006, u32_or(act_send_close(), act_close_both()), 0, 0)
    : u_res_state(ints_set(ints_set(s, 4403, now_ms), 4415, 0), 1, 0, 0, 0, 0, 0)
  : u_fail(s, 20, 0);

fn u_tcp_fin(s:ints) -> ints =
  u_is_streaming(ints_get(s, 4400, -1)) == 0 ? u_fail(s, 20, 0) :
  u_enter_closing(ints_set(s, 4410, 1), 0, 1000, act_send_close(), 0, 1);

fn u_close_ack(s:ints) -> ints =
  ints_get(s, 4400, -1) != st_closing() ? u_fail(s, 20, 0) :
  let s0 = ints_set(ints_set(s, 4400, st_closed()), 4415, act_close_both()) in
  u_res_state(s0, 1, 0, 0, act_close_both(), ints_get(s0, 4414, 0), ints_get(s0, 4414, 0));

// ---- Fixture builders ----

fn u_put_rfc_key(s:ints, o:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, o, 100), o+1, 71), o+2, 104), o+3, 108) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, o+4, 73), o+5, 72), o+6, 78), o+7, 104) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, o+8, 98), o+9, 88), o+10, 66), o+11, 115) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, o+12, 90), o+13, 83), o+14, 66), o+15, 117) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, o+16, 98), o+17, 50), o+18, 53), o+19, 106) in
  ints_set(ints_set(ints_set(ints_set(s4, o+20, 90), o+21, 81), o+22, 61), o+23, 61);

fn u_put_rfc_accept(s:ints, o:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, o, 115), o+1, 51), o+2, 112), o+3, 80) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, o+4, 76), o+5, 77), o+6, 66), o+7, 105) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, o+8, 84), o+9, 120), o+10, 97), o+11, 81) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, o+12, 57), o+13, 107), o+14, 89), o+15, 71) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, o+16, 122), o+17, 122), o+18, 104), o+19, 90) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, o+20, 82), o+21, 98), o+22, 75), o+23, 43) in
  ints_set(ints_set(ints_set(ints_set(s5, o+24, 120), o+25, 79), o+26, 111), o+27, 61);

fn u_put_ssh_banner(s:ints, o:int) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, o, 83), o+1, 83), o+2, 72), o+3, 45) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, o+4, 50), o+5, 46), o+6, 48), o+7, 45) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, o+8, 79), o+9, 112), o+10, 101), o+11, 110) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, o+12, 83), o+13, 83), o+14, 72), o+15, 95) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, o+16, 49), o+17, 48), o+18, 46), o+19, 48) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, o+20, 112), o+21, 50), o+22, 32), o+23, 68) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, o+24, 101), o+25, 98), o+26, 105), o+27, 97) in
  let s7 = ints_set(ints_set(ints_set(ints_set(s6, o+28, 110), o+29, 45), o+30, 55), o+31, 43) in
  let s8 = ints_set(ints_set(ints_set(ints_set(s7, o+32, 100), o+33, 101), o+34, 98), o+35, 49) in
  ints_set(ints_set(ints_set(ints_set(ints_set(s8, o+36, 51), o+37, 117), o+38, 52), o+39, 13), o+40, 10);



fn u_put_sep(s:ints, o:int) -> ints = ints_set(ints_set(s, o, 58), o + 1, 32);
fn u_put_crlf(s:ints, o:int) -> ints = ints_set(ints_set(s, o, 13), o + 1, 10);
fn u_put_upgrade_req(s:ints, o:int) -> ints =
  let s0 = u_put_hdr_names(u_put_reqline(s, o)) in
  let s1 = u_put_crlf(iterate(u_copy_step, 9, u_put_sep(iterate(u_copy_step, 7, s0, 4128, o+31), o+38), 4144, o+40), o+49) in
  let s2 = u_put_crlf(iterate(u_copy_step, 7, u_put_sep(iterate(u_copy_step, 10, s1, 4160, o+51), o+61), 4128, o+63), o+70) in
  let s3 = u_put_crlf(ints_set(ints_set(u_put_sep(iterate(u_copy_step, 21, s2, 4176, o+72), o+93), o+95, 49), o+96, 51), o+97) in
  u_put_crlf(u_put_crlf(u_put_rfc_key(u_put_sep(iterate(u_copy_step, 17, s3, 4208, o+99), o+116), o+118), o+142), o+144);

fn u_g(s:ints, i:int) -> int = ints_get(s, i, 0);
fn u_up_std(s:ints, o:int, t0:int, t1:int) -> ints =
  u_upgrade(u_init(s, 2130706433, 20023, t0), o, 146, t1);

fn u_st_a(s:ints) -> ints =
  let s0 = u_put_upgrade_req(u_put_rfc_accept(s, 5950), 5800) in
  let r1 = u_up_std(iterate(u_copy_step, 146, s0, 5800, 2064), 2064, 1000, 1005) in
  let p1 = (u_g(r1, 8176) == 1 && u_g(r1, 8180) == 101 && u_eq_slice(r1, 6144, 5950, 28) == 1) ? 1 : 0 in
  let r2 = u_tcp_in(u_put_ssh_banner(r1, 2064), 2064, 41, 1010, 6144) in
  let p2 = (u_g(r2, 8176) == 1 && u_g(r2, 8178) == 43 && u_eq_slice(r2, 2064, 6146, 41) == 1) ? 1 : 0 in
  let r3e = u_encode_frame(r2, 2064, 41, 2, 1, 1, 55, 194, 17, 143, 5600) in
  let r3 = u_ws_wire_in(r3e, 5600, u_g(r3e, 8178), 1020, 6144) in
  let p3 = (u_g(r3, 8176) == 1 && u_g(r3, 8178) == 41 && u_eq_slice(r3, 2064, 6144, 41) == 1) ? 1 : 0 in
  let f1 = u_encode_frame(r3, 2064, 20, 2, 0, 1, 11, 22, 33, 44, 5600) in
  let w1 = u_ws_wire_in(f1, 5600, u_g(f1, 8178), 1030, 6144) in
  let f2 = u_encode_frame(w1, 2084, 10, 0, 0, 1, 55, 66, 77, 88, 5600) in
  let w2 = u_ws_wire_in(f2, 5600, u_g(f2, 8178), 1031, 6144) in
  let f3 = u_encode_frame(w2, 2094, 11, 0, 1, 1, 99, 101, 102, 103, 5600) in
  let r4 = u_ws_wire_in(f3, 5600, u_g(f3, 8178), 1032, 6144) in
  let p4 = (u_g(r4, 8176) == 1 && u_g(r4, 8178) == 41 && u_g(r4, 4428) == 0 && u_eq_slice(r4, 2064, 6144, 41) == 1) ? 1 : 0 in
  let t1 = u_tick(r4, 21032) in
  let pi = u_encode_frame(t1, 2064, 4, 9, 1, 1, 1, 2, 3, 4, 5600) in
  let pr = u_ws_wire_in(pi, 5600, u_g(pi, 8178), 21040, 6144) in
  let t2 = u_tick(pr, 31040) in
  let po = u_encode_frame(t2, 2064, 4, 10, 1, 1, 5, 6, 7, 8, 5600) in
  let r5 = u_ws_wire_in(po, 5600, u_g(po, 8178), 31050, 6144) in
  let p5 = (u_g(r5, 8176) == 1 && u_g(r5, 8182) == 2 && u_g(r5, 4419) == 1) ? 1 : 0 in
  let b2 = u_drain(u_tcp_in(r5, 2064, 262144, 41060, 6144), 4406, 4408, 100000, 1024) in
  let ok6b = u_g(b2, 4408) == 1 ? 1 : 0 in
  let r6 = u_drain(b2, 4406, 4408, 120000, 1024) in
  let p6 = (ok6b == 1 && u_g(r6, 4408) == 0 && u_g(r6, 8179) == 1024) ? 1 : 0 in
  let c2 = u_drain(u_apply_ws_data(r6, 262144, 41070, 0, 0, 0), 4407, 4409, 100000, 2048) in
  let ok7b = u_g(c2, 4409) == 1 ? 1 : 0 in
  let r7 = u_drain(c2, 4407, 4409, 150000, 2048) in
  let p7 = (ok7b == 1 && u_g(r7, 4409) == 0 && u_g(r7, 8179) == 2048) ? 1 : 0 in
  let h2 = u_encode_frame(ints_set(ints_set(u_tcp_fin(r7), 5700, 3), 5701, 232), 5700, 2, 8, 1, 1, 9, 8, 7, 6, 5600) in
  let r8 = u_ws_wire_in(h2, 5600, u_g(h2, 8178), 41080, 6144) in
  let p8 = (u_g(r8, 8176) == 1 && u_g(r8, 8182) == 5 && u_g(r8, 8183) == 1000) ? 1 : 0 in
  ints_set(r8, 5990, p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8);

fn u_st_b(s:ints) -> ints =
  let r9t = u_tick(u_tick(u_up_std(s, 5800, 50000, 50010), 70010), 90010) in
  let ok9a = (u_g(r9t, 8176) == 0 && u_g(r9t, 8183) == 1006) ? 1 : 0 in
  let r9 = u_close_ack(r9t) in
  let p9 = (ok9a == 1 && u_g(r9, 8182) == 5) ? 1 : 0 in
  let r10 = u_up_std(ints_set(r9, 2082, 50), 2064, 60000, 60001) in
  let p10 = (u_g(r10, 8176) == 0 && u_g(r10, 8180) == 404) ? 1 : 0 in
  let r11 = u_up_std(ints_set(iterate(u_copy_step, 146, r10, 5800, 2064), 2104, 120), 2064, 61000, 61001) in
  let p11 = (u_g(r11, 8176) == 0 && u_g(r11, 8180) == 426) ? 1 : 0 in
  let r12e = u_encode_frame(ints_set(r11, 4400, 2), 5800, 4, 2, 1, 0, 0, 0, 0, 0, 5600) in
  let r12 = u_ws_wire_in(r12e, 5600, u_g(r12e, 8178), 62002, 6144) in
  let p12 = (u_g(r12, 8176) == 0 && u_g(r12, 8183) == 1002) ? 1 : 0 in
  let s13 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(r12, 4400, 2), 5600, 129), 5601, 128), 5602, 1), 5603, 2), 5604, 3), 5605, 4) in
  let r13 = u_ws_wire_in(s13, 5600, 6, 63002, 6144) in
  let p13 = (u_g(r13, 8176) == 0 && u_g(r13, 8183) == 1003) ? 1 : 0 in
  let r14a = u_check_bounds(r13, 0, 1048577, 2, 1, 1, 0, 1) in
  let r14 = u_check_bounds(r14a, 0, 1048576, 2, 1, 1, 0, 1) in
  let p14 = (u_g(r14a, 8183) == 1009 && u_g(r14, 8176) == 1) ? 1 : 0 in
  let g1 = u_guard_target(r14, 167772161, 20023) in
  let g2 = u_guard_target(g1, 2130706433, 22) in
  let g3 = u_ef_net_tcp_check(g2, 511, 2130706433, 20023) in
  let r15 = u_ef_net_tcp_check(g3, 510, 2130706433, 20023) in
  let p15 = (u_g(g1, 8177) == 10 && u_g(g2, 8177) == 11 && u_g(g3, 8176) == 1 && u_g(r15, 8177) == 30) ? 1 : 0 in
  let tot = u_g(r15, 5990) + p9 + p10 + p11 + p12 + p13 + p14 + p15 in
  u_set_res(r15, tot == 15 ? 1 : 0, tot == 15 ? 0 : 1, 0, tot, 15, 0, u_g(r15, 4400), 0);

fn u_selftest(s:ints) -> ints = u_st_b(u_st_a(s));

fn u_dispatch(s:ints) -> ints =
  ints_len(s) < 8192 ? u_fail(s, 1, 0) :
  ints_get(s, 2048, 0) != u_magic() ? u_fail(s, 1, 0) :
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  (la < 0 || la > 2048) ? u_fail(s, 2, 1009) :
  op == 1 ? u_init(s, ints_get(s, 2051, 0), ints_get(s, 2052, 0), ints_get(s, 2053, 0)) :
  op == 2 ? u_upgrade(s, u_in(), la, ints_get(s, 2051, 0)) :
  op == 3 ? u_ws_wire_in(s, u_in(), la, ints_get(s, 2051, 0), u_out()) :
  op == 4 ? u_tcp_in(s, u_in(), la, ints_get(s, 2051, 0), u_out()) :
  op == 5 ? u_drain(s, 4406, 4408, ints_get(s, 2051, 0), act_resume_tcp()) :
  op == 6 ? u_drain(s, 4407, 4409, ints_get(s, 2051, 0), act_resume_ws()) :
  op == 7 ? u_tick(s, ints_get(s, 2051, 0)) :
  op == 8 ? u_tcp_fin(s) :
  op == 9 ? u_close_ack(s) :
  op == 10 ? u_ef_net_tcp_check(s, ints_get(s, 2051, 0), ints_get(s, 2052, 0), ints_get(s, 2053, 0)) :
  op == 11 ? u_guard_target(s, ints_get(s, 2051, 0), ints_get(s, 2052, 0)) :
  op == 12 ? u_check_bounds(s, ints_get(s, 2051, 0), ints_get(s, 2052, 0), ints_get(s, 2053, 2),
                            ints_get(s, 2054, 1), ints_get(s, 2055, 1), ints_get(s, 2056, 0), ints_get(s, 2057, 1)) :
  op == 99 ? u_selftest(s) :
  u_fail(s, 1, 0);

fn main(s:ints) -> ints = u_dispatch(s);
