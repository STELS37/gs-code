// Standalone Pure-GS Zero-Libc OpenVPN Control & Data Framing Guard
// Subsystem: selfhost-pure-gs/integrations/openvpn-ctrl-pure-gs/openvpn_ctrl_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md. Zero bit-31 signed i32 shifts.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn read_be16(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 8) | (r(s, o + 1) & 255);

fn read_be24(s:ints, o:int) -> int =
  ((r(s, o) & 255) << 16) | ((r(s, o + 1) & 255) << 8) | (r(s, o + 2) & 255);

// Signed-safe BE31+ (returns -1 if bit 31 set, else non-negative int)
fn read_be32_pos(s:ints, o:int) -> int =
  let b0 = r(s, o) & 255 in
  (b0 >= 128) ? (0 - 1) :
  ((b0 << 24) | ((r(s, o + 1) & 255) << 16) | ((r(s, o + 2) & 255) << 8) | (r(s, o + 3) & 255));

fn write_be16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v >> 8) & 255), o + 1, v & 255);

fn write_be32(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v >> 24) & 127, (v >> 16) & 255, (v >> 8) & 255, v & 255);

// Result slot: 4096=ok, 4097=err, 4098=opcode_or_peer, 4099=key_id
fn set_res(s:ints, ok:int, err:int, a1:int, a2:int) -> ints =
  put4(s, 4096, ok, err, a1, a2);

// O(1) 64-entry anti-replay ring buffer (zero bit-31 shifts, zero shifting loop):
// 4200 = win_hi (0 if uninitialized)
// 4201 = last_ts (0 if uninitialized)
// 4210..4273 = exact packet_id stored at slot (4210 + (pid & 63))
fn clear_win_step(s:ints, i:int, dummy:int) -> ints = w(s, 4210 + i, 0);
fn reset_replay(s:ints) -> ints =
  iterate(clear_win_step, 64, w(w(s, 4200, 0), 4201, 0), 0);

// Check & update anti-replay state; writes 4190=ar_err (0=ok, 14=bad pid, 15=too old, 16=replay, 17=ts reg)
fn check_replay(s:ints, pid:int, ts:int, strict_mode:int) -> ints =
  let hi = r(s, 4200) in
  let lts = r(s, 4201) in
  let bad_pid = (pid <= 0) ? 1 : 0 in
  let ts_reg = (strict_mode == 1 && lts != 0 && ts != 0 && ts < lts) ? 1 : 0 in
  let diff = (bad_pid == 0 && hi > 0 && pid <= hi) ? (hi - pid) : 0 in
  let too_old = (bad_pid == 0 && hi > 0 && pid <= hi && diff >= 64) ? 1 : 0 in
  let slot = 4210 + (pid & 63) in
  let seen = (bad_pid == 0 && hi > 0 && pid <= hi && diff < 64 && r(s, slot) == pid) ? 1 : 0 in
  let err = (bad_pid == 1) ? 14 :
            (ts_reg == 1) ? 17 :
            (too_old == 1) ? 15 :
            (seen == 1) ? 16 : 0 in
  let nhi = (err == 0 && pid > hi) ? pid : hi in
  let nts = (err == 0 && ts > lts) ? ts : lts in
  let s1 = (err == 0) ? w(w(w(s, slot, pid), 4200, nhi), 4201, nts) : s in
  w(s1, 4190, err);

// Record gate test result (1..44): 7936=overall, 7937=passed, 7938=total, 7939=first_fail
// 7940=g1, 7941=g2, 7942=g3, 7943=magic, 7944..7987=per-test ok
fn __l_rec_write(s:ints, idx:int, ok:int, passed:int, total:int, prev_fail:int, g1:int, g2:int, g3:int) -> ints =
  w(w(w(w(w(w(w(s, 7944 + (idx - 1), ok), 7937, passed + ok), 7938, total + 1),
    7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail),
    7940, (idx <= 15 && ok == 0) ? 0 : g1),
    7941, (idx >= 16 && idx <= 28 && ok == 0) ? 0 : g2),
    7942, (idx >= 29 && ok == 0) ? 0 : g3);

fn rec_res(s:ints, idx:int, exp_ok:int) -> ints =
  let ok = (r(s, 4096) == exp_ok) ? 1 : 0 in
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let g1 = r(s, 7940) in
  let g2 = r(s, 7941) in
  let g3 = r(s, 7942) in
  __l_rec_write(s, idx, ok, passed, total, prev_fail, g1, g2, g3);

// Session ID non-zero check (8 bytes at pos)
fn sid_nonzero(s:ints, p:int) -> int =
  ((r(s, p) | r(s, p + 1) | r(s, p + 2) | r(s, p + 3) |
    r(s, p + 4) | r(s, p + 5) | r(s, p + 6) | r(s, p + 7)) & 255) != 0 ? 1 : 0;

// ============================================================
// OpenVPN Control & Data Framing Parser / Verifier
// ============================================================
fn __l_ovpn_ctrl_ar(s:ints, opcode:int, key_id:int, pre_err:int, pid:int, ts:int, strict_mode:int, check_ar:int) -> ints =
  let s1 = (pre_err == 0 && check_ar == 1) ? check_replay(s, pid, ts, strict_mode) : w(s, 4190, 0) in
  let ar_err = r(s1, 4190) in
  let err = (pre_err != 0) ? pre_err : ar_err in
  set_res(s1, (err == 0) ? 1 : 0, err, opcode, key_id);

fn __l_ovpn_ctrl(s:ints, p:int, plen:int, opcode:int, key_id:int, strict_mode:int, wrapped:int, check_ar:int) -> ints =
  let tag_len = (wrapped == 1) ? 16 : 0 in
  let wrap_err = (strict_mode == 1 && wrapped == 0) ? 4 : 0 in
  let min_hdr = 1 + 8 + tag_len + 4 + 4 + 1 in
  let trunc_err = (plen < min_hdr) ? 11 : 0 in
  let sid_ok = (plen >= 9) ? sid_nonzero(s, p + 1) : 0 in
  let sid_err = (plen >= 9 && sid_ok == 0) ? 9 : 0 in
  let pid_off = p + 9 + tag_len in
  let pid = (plen >= min_hdr) ? read_be32_pos(s, pid_off) : 0 in
  let ts = (plen >= min_hdr) ? read_be32_pos(s, pid_off + 4) : 0 in
  let ack_off = pid_off + 8 in
  let ack_len = (plen >= min_hdr) ? (r(s, ack_off) & 255) : 0 in
  let ack_err = (plen >= min_hdr && ack_len > 8) ? 10 : 0 in
  let after_acks = min_hdr + ack_len * 4 + ((ack_len > 0) ? 8 : 0) in
  let ack_trunc = (plen >= min_hdr && ack_len <= 8 && plen < after_acks) ? 12 : 0 in
  let ctrl_empty = (opcode == 4 && plen >= after_acks && plen - after_acks < 1) ? 13 : 0 in
  let pre_err = (wrap_err != 0) ? wrap_err :
                (trunc_err != 0) ? trunc_err :
                (sid_err != 0) ? sid_err :
                (ack_err != 0) ? ack_err :
                (ack_trunc != 0) ? ack_trunc :
                (ctrl_empty != 0) ? ctrl_empty : 0 in
  __l_ovpn_ctrl_ar(s, opcode, key_id, pre_err, pid, ts, strict_mode, check_ar);

fn __l_ovpn_data_v2(s:ints, p:int, plen:int, key_id:int, strict_mode:int) -> ints =
  let trunc = (plen < 4) ? 7 : 0 in
  let peer_id = (plen >= 4) ? read_be24(s, p + 1) : 0 in
  let zero_peer = (plen >= 4 && strict_mode == 1 && peer_id == 0) ? 8 : 0 in
  let err = (trunc != 0) ? trunc : zero_peer in
  set_res(s, (err == 0) ? 1 : 0, err, peer_id, key_id);

fn parse_openvpn(s:ints, off:int, len:int, is_tcp:int, strict_mode:int, wrapped:int, check_ar:int) -> ints =
  let tcp_len = (is_tcp == 1 && len >= 2) ? read_be16(s, off) : 0 in
  let p = (is_tcp == 1) ? (off + 2) : off in
  let plen = (is_tcp == 1) ? tcp_len : len in
  let frame_err = (is_tcp == 1 && (len < 2 || tcp_len == 0 || tcp_len > 1500)) ? 5 :
                  (is_tcp == 1 && tcp_len != len - 2) ? 6 :
                  (is_tcp == 0 && (len < 1 || len > 1500)) ? 5 : 0 in
  let b0 = (frame_err == 0 && plen >= 1) ? (r(s, p) & 255) : 0 in
  let opcode = (b0 >> 3) & 31 in
  let key_id = b0 & 7 in
  let op_err = (opcode < 1 || opcode > 10) ? 1 :
               (strict_mode == 1 && opcode == 6) ? 2 :
               (strict_mode == 1 && (opcode == 1 || opcode == 2)) ? 3 : 0 in
  (frame_err != 0) ? set_res(s, 0, frame_err, 0, 0) :
  (op_err != 0) ? set_res(s, 0, op_err, opcode, key_id) :
  (opcode == 9) ? __l_ovpn_data_v2(s, p, plen, key_id, strict_mode) :
  (opcode == 6) ? set_res(s, 1, 0, 6, key_id) :
  __l_ovpn_ctrl(s, p, plen, opcode, key_id, strict_mode, wrapped, check_ar);

// ============================================================
// Packet builders (strict single-use linear s:ints)
// ============================================================
fn mk_ctrl_wrap(s:ints, o:int, opcode:int, key_id:int, pid:int, ts:int, ack_len:int) -> ints =
  let s1 = w(s, o, ((opcode & 31) << 3) | (key_id & 7)) in
  let s2 = put4(put4(s1, o + 1, 17, 34, 51, 68), o + 5, 85, 102, 119, 136) in
  let s3 = put4(put4(put4(put4(s2, o + 9, 170, 170, 170, 170), o + 13, 170, 170, 170, 170), o + 17, 170, 170, 170, 170), o + 21, 170, 170, 170, 170) in
  let s4 = write_be32(write_be32(s3, o + 25, pid), o + 29, ts) in
  w(s4, o + 33, ack_len);

fn mk_ctrl_nowrap(s:ints, o:int, opcode:int, key_id:int, pid:int, ts:int, ack_len:int) -> ints =
  let s1 = w(s, o, ((opcode & 31) << 3) | (key_id & 7)) in
  let s2 = put4(put4(s1, o + 1, 17, 34, 51, 68), o + 5, 85, 102, 119, 136) in
  let s3 = write_be32(write_be32(s2, o + 9, pid), o + 13, ts) in
  w(s3, o + 17, ack_len);

fn mk_data_v2(s:ints, o:int, key_id:int, p0:int, p1:int, p2:int) -> ints =
  put4(s, o, (9 << 3) | (key_id & 7), p0, p1, p2);

// ============================================================
// Group 1 (1..15): Opcode allowlist, key_id, P_DATA_V2, strict tls-crypt
// ============================================================
fn run_g1_a(s:ints) -> ints =
  let s1 = rec_res(parse_openvpn(mk_ctrl_wrap(s, 256, 7, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 1, 1) in
  let s2 = rec_res(parse_openvpn(mk_ctrl_wrap(s1, 256, 10, 7, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 2, 1) in
  let s3 = rec_res(parse_openvpn(mk_ctrl_wrap(s2, 256, 5, 3, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 3, 1) in
  let s4 = rec_res(parse_openvpn(w(mk_ctrl_wrap(s3, 256, 4, 2, 1, 1000, 0), 290, 99), 256, 35, 0, 1, 1, 0), 4, 1) in
  let s5 = rec_res(parse_openvpn(mk_data_v2(s4, 256, 1, 1, 2, 3), 256, 4, 0, 1, 1, 0), 5, 1) in
  let s6 = rec_res(parse_openvpn(mk_ctrl_wrap(s5, 256, 0, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 6, 0) in
  let s7 = rec_res(parse_openvpn(mk_ctrl_wrap(s6, 256, 11, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 7, 0) in
  rec_res(parse_openvpn(mk_ctrl_wrap(s7, 256, 31, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 8, 0);

fn run_g1_b(s:ints) -> ints =
  let s1 = rec_res(parse_openvpn(w(s, 256, 6 << 3), 256, 16, 0, 1, 1, 0), 9, 0) in
  let s2 = rec_res(parse_openvpn(w(s1, 256, 6 << 3), 256, 16, 0, 0, 1, 0), 10, 1) in
  let s3 = rec_res(parse_openvpn(mk_ctrl_wrap(s2, 256, 1, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 11, 0) in
  let s4 = rec_res(parse_openvpn(mk_ctrl_wrap(s3, 256, 2, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 12, 0) in
  let s5 = rec_res(parse_openvpn(mk_ctrl_nowrap(s4, 256, 7, 0, 1, 1000, 0), 256, 18, 0, 1, 0, 0), 13, 0) in
  let s6 = rec_res(parse_openvpn(mk_ctrl_nowrap(s5, 256, 7, 0, 1, 1000, 0), 256, 18, 0, 0, 0, 0), 14, 1) in
  rec_res(parse_openvpn(mk_data_v2(s6, 256, 0, 0, 0, 0), 256, 4, 0, 1, 1, 0), 15, 0);

// ============================================================
// Group 2 (16..28): TCP framing, MTU, session_id, ACK array bounds
// ============================================================
fn run_g2_a(s:ints) -> ints =
  let s1 = rec_res(parse_openvpn(mk_data_v2(s, 256, 0, 1, 2, 3), 256, 3, 0, 1, 1, 0), 16, 0) in
  let s2 = rec_res(parse_openvpn(mk_ctrl_wrap(write_be16(s1, 256, 34), 258, 7, 0, 1, 1000, 0), 256, 36, 1, 1, 1, 0), 17, 1) in
  let s3 = rec_res(parse_openvpn(mk_ctrl_wrap(write_be16(s2, 256, 33), 258, 7, 0, 1, 1000, 0), 256, 36, 1, 1, 1, 0), 18, 0) in
  let s4 = rec_res(parse_openvpn(write_be16(s3, 256, 0), 256, 2, 1, 1, 1, 0), 19, 0) in
  let s5 = rec_res(parse_openvpn(write_be16(s4, 256, 1501), 256, 1503, 1, 1, 1, 0), 20, 0) in
  let s6 = rec_res(parse_openvpn(mk_data_v2(write_be16(s5, 256, 1500), 258, 0, 1, 2, 3), 256, 1502, 1, 1, 1, 0), 21, 1) in
  rec_res(parse_openvpn(mk_data_v2(s6, 256, 0, 1, 2, 3), 256, 1501, 0, 1, 1, 0), 22, 0);

fn run_g2_b(s:ints) -> ints =
  let s1 = rec_res(parse_openvpn(put4(put4(mk_ctrl_wrap(s, 256, 7, 0, 1, 1000, 0), 257, 0, 0, 0, 0), 261, 0, 0, 0, 0), 256, 34, 0, 1, 1, 0), 23, 0) in
  let s2 = rec_res(parse_openvpn(mk_ctrl_wrap(s1, 256, 5, 0, 1, 1000, 8), 256, 74, 0, 1, 1, 0), 24, 1) in
  let s3 = rec_res(parse_openvpn(mk_ctrl_wrap(s2, 256, 5, 0, 1, 1000, 9), 256, 78, 0, 1, 1, 0), 25, 0) in
  let s4 = rec_res(parse_openvpn(mk_ctrl_wrap(s3, 256, 5, 0, 1, 1000, 2), 256, 40, 0, 1, 1, 0), 26, 0) in
  let s5 = rec_res(parse_openvpn(mk_ctrl_wrap(s4, 256, 5, 0, 1, 1000, 1), 256, 42, 0, 1, 1, 0), 27, 0) in
  rec_res(parse_openvpn(mk_ctrl_wrap(s5, 256, 4, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 0), 28, 0);

// ============================================================
// Group 3 (29..44): O(1) 64-pkt anti-replay ring & timestamp guard
// ============================================================
fn run_g3_a(s:ints) -> ints =
  let s0 = reset_replay(s) in
  let s1 = rec_res(parse_openvpn(mk_ctrl_wrap(s0, 256, 7, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 1), 29, 1) in
  let s2 = rec_res(parse_openvpn(mk_ctrl_wrap(s1, 256, 7, 0, 2, 1000, 0), 256, 34, 0, 1, 1, 1), 30, 1) in
  let s3 = rec_res(parse_openvpn(mk_ctrl_wrap(s2, 256, 7, 0, 1, 1000, 0), 256, 34, 0, 1, 1, 1), 31, 0) in
  let s4 = rec_res(parse_openvpn(mk_ctrl_wrap(s3, 256, 7, 0, 0, 1000, 0), 256, 34, 0, 1, 1, 1), 32, 0) in
  let s5 = rec_res(parse_openvpn(mk_ctrl_wrap(s4, 256, 7, 0, 5, 1001, 0), 256, 34, 0, 1, 1, 1), 33, 1) in
  let s6 = rec_res(parse_openvpn(mk_ctrl_wrap(s5, 256, 7, 0, 3, 1001, 0), 256, 34, 0, 1, 1, 1), 34, 1) in
  let s7 = rec_res(parse_openvpn(mk_ctrl_wrap(s6, 256, 7, 0, 4, 1001, 0), 256, 34, 0, 1, 1, 1), 35, 1) in
  rec_res(parse_openvpn(mk_ctrl_wrap(s7, 256, 7, 0, 3, 1001, 0), 256, 34, 0, 1, 1, 1), 36, 0);

fn run_g3_b(s:ints) -> ints =
  let s1 = rec_res(parse_openvpn(mk_ctrl_wrap(s, 256, 7, 0, 100, 1010, 0), 256, 34, 0, 1, 1, 1), 37, 1) in
  let s2 = rec_res(parse_openvpn(mk_ctrl_wrap(s1, 256, 7, 0, 37, 1010, 0), 256, 34, 0, 1, 1, 1), 38, 1) in
  let s3 = rec_res(parse_openvpn(mk_ctrl_wrap(s2, 256, 7, 0, 36, 1010, 0), 256, 34, 0, 1, 1, 1), 39, 0) in
  let s4 = rec_res(parse_openvpn(mk_ctrl_wrap(s3, 256, 7, 0, 100, 1010, 0), 256, 34, 0, 1, 1, 1), 40, 0) in
  let s5 = rec_res(parse_openvpn(mk_ctrl_wrap(s4, 256, 7, 0, 37, 1010, 0), 256, 34, 0, 1, 1, 1), 41, 0) in
  let s6 = rec_res(parse_openvpn(mk_ctrl_wrap(s5, 256, 7, 0, 101, 1009, 0), 256, 34, 0, 1, 1, 1), 42, 0) in
  let s7 = rec_res(parse_openvpn(mk_ctrl_wrap(s6, 256, 7, 0, 101, 1009, 0), 256, 34, 0, 0, 1, 1), 43, 1) in
  rec_res(parse_openvpn(mk_ctrl_wrap(s7, 256, 7, 0, 102, 1020, 0), 256, 34, 0, 1, 1, 1), 44, 1);

fn finalize(s:ints) -> ints =
  let overall = (r(s, 7937) == 44 && r(s, 7938) == 44) ? 1 : 0 in
  w(w(s, 7936, overall), 7943, 1330992718); // 0x4F56504E ("OVPN")

fn main(s:ints) -> ints =
  let s0 = w(put4(s, 7936, 0, 0, 0, 0), 7940, 1) in
  let s1 = w(w(s0, 7941, 1), 7942, 1) in
  finalize(run_g3_b(run_g3_a(run_g2_b(run_g2_a(run_g1_b(run_g1_a(s1)))))));
