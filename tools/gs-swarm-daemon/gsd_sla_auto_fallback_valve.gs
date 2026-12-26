// tools/gs-swarm-daemon/gsd_sla_auto_fallback_valve.gs - Pure-GS zero-libc SLA Auto-Fallback Safety Valve
// Connects the fixed 48-byte GST1 streaming SLA evaluator directly to the transport wrapper's opt-in flip hook:
// - Sustained non-critical SLA degradation (2 consecutive windows: p95/p99 spike, queue sat, reject burst)
//   or immediate critical violation (BAD_FRAME / FD_HYGIENE_FAIL) triggers automatic fallback to mode 0 (safe loopback).
// - Records deterministic 32-byte big-endian GSR1 rollback/rearm events into an 8-slot fixed ring buffer.
// - Flap suppression via 2-window cooldown + 3 consecutive healthy windows required before re-arming mode 1.
// Zero dynamic allocations, zero libc, least-privilege auto-seccomp effect(mmap, write, exit_group).

effect(mmap)
fn gv_wr_u16_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, v & 255) : 0 in
  z1 != 999999999 ? 0 : 0;

effect(mmap)
fn gv_rd_u16_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 8) | (buf_byte(b, off + 1) & 255);

effect(mmap)
fn gv_wr_u32_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 16) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 8) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, v & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

effect(mmap)
fn gv_rd_u32_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 24) |
  ((buf_byte(b, off + 1) & 255) << 16) |
  ((buf_byte(b, off + 2) & 255) << 8) |
  (buf_byte(b, off + 3) & 255);

effect(mmap)
fn gv_wr_u64_be(b:int, off:int, v:int) -> int =
  let z0 = gv_wr_u32_be(b, off, (v >> 32) & 4294967295) in
  let z1 = gv_wr_u32_be(b, off + 4, v & 4294967295) in
  (z0 + z1) * 0;

effect(mmap)
fn gv_rd_u64_be(b:int, off:int) -> int =
  (gv_rd_u32_be(b, off) << 32) | gv_rd_u32_be(b, off + 4);

// Slab layout (16384 B):
//   0..383:    GST1 telemetry ring (8 x 48 B)
//   512..767:  GSR1 rollback/rearm event ring (8 x 32 B)
//   1024..1079: valve state (14 x 4B u32_be)
//     1024: mode (0=SAFE_LOOPBACK, 1=FAST_AFUNIX)
//     1028: fail_streak
//     1032: healthy_streak
//     1036: cooldown_left
//     1040: rollback_count
//     1044: rearm_count
//     1048: event_seq
//     1052: last_mask
//     1056: last_rc
//     1060: last_tlm_seq
//   4096..4351: stdout formatting buffer

// Explicit opt-in flip hook contract matching gsd_afunix_epoll_transport.gs
fn gv_transport_flip_mode(opt_in:int, bootstrap_ready:int) -> int =
  ((opt_in != 0 && opt_in != 1) || (bootstrap_ready != 0 && bootstrap_ready != 1)) ? -22 :
  ((opt_in == 1 && bootstrap_ready == 1) ? 1 : 0);

effect(mmap)
fn gv_encode_gst1(b:int, slot:int, seq:int, flags:int, qd:int, rej:int, p50:int, p95:int, p99:int) -> int =
  let off = (slot & 7) * 48 in
  let m0 = buf_set_byte(b, off, 71) in
  let m1 = buf_set_byte(b, off + 1, 83) in
  let m2 = buf_set_byte(b, off + 2, 84) in
  let m3 = buf_set_byte(b, off + 3, 49) in
  let w0 = gv_wr_u16_be(b, off + 4, 1) + gv_wr_u16_be(b, off + 6, flags) in
  let w1 = gv_wr_u32_be(b, off + 8, seq) + gv_wr_u32_be(b, off + 12, 28) + gv_wr_u32_be(b, off + 16, rej) in
  let w2 = gv_wr_u16_be(b, off + 20, qd) + gv_wr_u16_be(b, off + 22, 30) in
  let w3 = gv_wr_u64_be(b, off + 24, p50) + gv_wr_u64_be(b, off + 32, p95) + gv_wr_u64_be(b, off + 40, p99) in
  off + (m0 + m1 + m2 + m3 + w0 + w1 + w2 + w3) * 0;

// SLA thresholds: p95 <= 25000 ns, p99 <= 50000 ns, qd < 48, rej <= 5, fd_hygiene == 1
effect(mmap)
fn gv_eval_sla(b:int, off:int) -> int =
  let mok = ((buf_byte(b, off) & 255) == 71 && (buf_byte(b, off + 1) & 255) == 83 &&
             (buf_byte(b, off + 2) & 255) == 84 && (buf_byte(b, off + 3) & 255) == 49) ? 1 : 0 in
  let ver = gv_rd_u16_be(b, off + 4) in
  let flags = gv_rd_u16_be(b, off + 6) in
  let rej = gv_rd_u32_be(b, off + 16) in
  let qd = gv_rd_u16_be(b, off + 20) in
  let p50 = gv_rd_u64_be(b, off + 24) in
  let p95 = gv_rd_u64_be(b, off + 32) in
  let p99 = gv_rd_u64_be(b, off + 40) in
  (mok == 0 || ver != 1 || p50 < 0 || p95 < p50 || p99 < p95) ? 1 : (
    let b1 = p95 > 25000 ? 2 : 0 in
    let b2 = p99 > 50000 ? 4 : 0 in
    let b3 = qd >= 48 ? 8 : 0 in
    let b4 = rej > 5 ? 16 : 0 in
    let b5 = (flags & 1) == 0 ? 32 : 0 in
    b1 | b2 | b3 | b4 | b5
  );

// Record deterministic 32-byte big-endian GSR1 rollback/rearm event
effect(mmap)
fn gv_emit_event(b:int, ev_type:int, tlm_seq:int, mask:int, prev_m:int, new_m:int, fs:int, hs:int) -> int =
  let seq = gv_rd_u32_be(b, 1048) + 1 in
  let zseq = gv_wr_u32_be(b, 1048, seq) in
  let off = 512 + ((seq - 1) & 7) * 32 in
  let m0 = buf_set_byte(b, off, 71) in
  let m1 = buf_set_byte(b, off + 1, 83) in
  let m2 = buf_set_byte(b, off + 2, 82) in
  let m3 = buf_set_byte(b, off + 3, 49) in
  let w0 = gv_wr_u16_be(b, off + 4, 1) + gv_wr_u16_be(b, off + 6, ev_type) in
  let w1 = gv_wr_u32_be(b, off + 8, seq) + gv_wr_u32_be(b, off + 12, tlm_seq) + gv_wr_u32_be(b, off + 16, mask) in
  let w2 = gv_wr_u16_be(b, off + 20, prev_m) + gv_wr_u16_be(b, off + 22, new_m) in
  let w3 = gv_wr_u32_be(b, off + 24, fs) + gv_wr_u32_be(b, off + 28, hs) in
  off + (zseq + m0 + m1 + m2 + m3 + w0 + w1 + w2 + w3) * 0;

effect(mmap)
fn gv_verify_event(b:int, slot:int, exp_type:int, exp_prev:int, exp_new:int) -> int =
  let off = 512 + (slot & 7) * 32 in
  let mok = ((buf_byte(b, off) & 255) == 71 && (buf_byte(b, off + 1) & 255) == 83 &&
             (buf_byte(b, off + 2) & 255) == 82 && (buf_byte(b, off + 3) & 255) == 49) ? 1 : 0 in
  let ver = gv_rd_u16_be(b, off + 4) in
  let et = gv_rd_u16_be(b, off + 6) in
  let pm = gv_rd_u16_be(b, off + 20) in
  let nm = gv_rd_u16_be(b, off + 22) in
  (mok == 1 && ver == 1 && et == exp_type && pm == exp_prev && nm == exp_new) ? 1 : 0;

effect(mmap)
fn gv_init_state(b:int, opt_in:int, boot_ok:int) -> int =
  let m0 = gv_transport_flip_mode(opt_in, boot_ok) in
  let eff = m0 == 1 ? 1 : 0 in
  let z0 = gv_wr_u32_be(b, 1024, eff) + gv_wr_u32_be(b, 1028, 0) + gv_wr_u32_be(b, 1032, 0) in
  let z1 = gv_wr_u32_be(b, 1036, 0) + gv_wr_u32_be(b, 1040, 0) + gv_wr_u32_be(b, 1044, 0) in
  let z2 = gv_wr_u32_be(b, 1048, 0) + gv_wr_u32_be(b, 1052, 0) + gv_wr_u32_be(b, 1056, 0) in
  let z3 = gv_wr_u32_be(b, 1060, 0) in
  b + (z0 + z1 + z2 + z3) * 0;

// Safety valve step: evaluates GST1 record at tlm_off and drives transport flip hook.
// Returns new mode (0 or 1), or -22 on invalid opt_in/bootstrap_ready (fail-closed to mode 0).
effect(mmap)
fn gv_valve_step(b:int, tlm_off:int, opt_in:int, boot_ok:int) -> int =
  let flip = gv_transport_flip_mode(opt_in, boot_ok) in
  let prev = gv_rd_u32_be(b, 1024) in
  let tseq = gv_rd_u32_be(b, tlm_off + 8) in
  let zts = gv_wr_u32_be(b, 1060, tseq) in
  flip == -22 ? (
    let z0 = gv_wr_u32_be(b, 1024, 0) + gv_wr_u32_be(b, 1056, -22) in
    let ze = prev == 1 ? gv_emit_event(b, 1, tseq, 1, 1, 0, 0, 0) : 0 in
    let zrb = prev == 1 ? gv_wr_u32_be(b, 1040, gv_rd_u32_be(b, 1040) + 1) : 0 in
    -22 + (zts + z0 + ze + zrb) * 0
  ) : (
    flip == 0 ? (
      let z0 = gv_wr_u32_be(b, 1024, 0) + gv_wr_u32_be(b, 1028, 0) + gv_wr_u32_be(b, 1032, 0) + gv_wr_u32_be(b, 1056, 0) in
      0 + (zts + z0) * 0
    ) : (
      let mask = gv_eval_sla(b, tlm_off) in
      let zm = gv_wr_u32_be(b, 1052, mask) + gv_wr_u32_be(b, 1056, 0) in
      let crit = (mask & 33) != 0 ? 1 : 0 in
      let fs0 = gv_rd_u32_be(b, 1028) in
      let hs0 = gv_rd_u32_be(b, 1032) in
      let cd0 = gv_rd_u32_be(b, 1036) in
      mask != 0 ? (
        let fs1 = fs0 + 1 in
        let trip = (crit == 1 || fs1 >= 2) ? 1 : 0 in
        let nm = trip == 1 ? 0 : prev in
        let ncd = trip == 1 ? 2 : cd0 in
        let z0 = gv_wr_u32_be(b, 1024, nm) + gv_wr_u32_be(b, 1028, fs1) + gv_wr_u32_be(b, 1032, 0) + gv_wr_u32_be(b, 1036, ncd) in
        let zrb = (prev == 1 && nm == 0) ? (
          gv_wr_u32_be(b, 1040, gv_rd_u32_be(b, 1040) + 1) +
          gv_emit_event(b, 1, tseq, mask, 1, 0, fs1, 0)
        ) : 0 in
        nm + (zts + zm + z0 + zrb) * 0
      ) : (
        prev == 1 ? (
          let z0 = gv_wr_u32_be(b, 1028, 0) + gv_wr_u32_be(b, 1032, hs0 + 1) in
          1 + (zts + zm + z0) * 0
        ) : (
          cd0 > 0 ? (
            let z0 = gv_wr_u32_be(b, 1028, 0) + gv_wr_u32_be(b, 1032, 0) + gv_wr_u32_be(b, 1036, cd0 - 1) in
            0 + (zts + zm + z0) * 0
          ) : (
            let hs1 = hs0 + 1 in
            let rearm = hs1 >= 3 ? 1 : 0 in
            let nm = rearm == 1 ? flip : 0 in
            let z0 = gv_wr_u32_be(b, 1024, nm) + gv_wr_u32_be(b, 1028, 0) + gv_wr_u32_be(b, 1032, rearm == 1 ? 0 : hs1) in
            let zra = rearm == 1 ? (
              gv_wr_u32_be(b, 1044, gv_rd_u32_be(b, 1044) + 1) +
              gv_emit_event(b, 2, tseq, 0, 0, 1, 0, hs1)
            ) : 0 in
            nm + (zts + zm + z0 + zra) * 0
          )
        )
      )
    )
  );

effect(mmap)
fn put_ch(b:int, pos:int, ch:int) -> int =
  let z = buf_set_byte(b, 4096 + pos, ch) in
  pos + 1 + z * 0;

effect(mmap)
fn put_2d(b:int, pos:int, v:int) -> int =
  let p1 = put_ch(b, pos, 48 + (v / 10)) in
  put_ch(b, p1, 48 + (v % 10));

effect(write, mmap)
fn emit_summary(b:int, m_end:int, rb:int, ra:int, ev:int) -> int =
  let p = put_ch(b, 0, 71) in   // G
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 84) in   // T
  let p = put_ch(b, p, 95) in   // _
  let p = put_ch(b, p, 86) in   // V
  let p = put_ch(b, p, 65) in   // A
  let p = put_ch(b, p, 76) in   // L
  let p = put_ch(b, p, 86) in   // V
  let p = put_ch(b, p, 69) in   // E
  let p = put_ch(b, p, 58) in   // :
  let p = put_ch(b, p, 80) in   // P
  let p = put_ch(b, p, 65) in   // A
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 77) in   // M=
  let p = put_ch(b, p, 61) in
  let p = put_ch(b, p, 48 + m_end) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 82) in   // RB=
  let p = put_ch(b, p, 66) in
  let p = put_ch(b, p, 61) in
  let p = put_2d(b, p, rb) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 82) in   // RA=
  let p = put_ch(b, p, 65) in
  let p = put_ch(b, p, 61) in
  let p = put_2d(b, p, ra) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 69) in   // EV=
  let p = put_ch(b, p, 86) in
  let p = put_ch(b, p, 61) in
  let p = put_2d(b, p, ev) in
  let p = put_ch(b, p, 10) in
  sys_write(1, b + 4096, p);

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let b = gv_init_state(sys_mmap_rw(16384), 1, 1) in
  // 1. Healthy fast-path (mode stays 1)
  let t1 = gv_encode_gst1(b, 0, 1, 3, 0, 1, 3000, 3500, 7000) in
  let s1 = gv_valve_step(b, t1, 1, 1) in
  // 2. Single transient p95/p99 spike (streak=1 -> stays 1, no flap)
  let t2 = gv_encode_gst1(b, 1, 2, 3, 0, 1, 3200, 48000, 95000) in
  let s2 = gv_valve_step(b, t2, 1, 1) in
  // 3. Sustained p95/p99 spike (streak=2 -> AUTO_FALLBACK to 0, cooldown=2, RB=1)
  let t3 = gv_encode_gst1(b, 2, 3, 3, 0, 2, 3300, 51000, 110000) in
  let s3 = gv_valve_step(b, t3, 1, 1) in
  // 4-5. Two healthy windows during cooldown (flap suppression -> stays 0)
  let t4 = gv_encode_gst1(b, 3, 4, 3, 0, 1, 3000, 3400, 6800) in
  let s4 = gv_valve_step(b, t4, 1, 1) in
  let t5 = gv_encode_gst1(b, 4, 5, 3, 0, 1, 3000, 3400, 6800) in
  let s5 = gv_valve_step(b, t5, 1, 1) in
  // 6-8. Three consecutive healthy windows post-cooldown -> REARM to 1 on step 8
  let t6 = gv_encode_gst1(b, 5, 6, 3, 0, 0, 2950, 3300, 6500) in
  let s6 = gv_valve_step(b, t6, 1, 1) in
  let t7 = gv_encode_gst1(b, 6, 7, 3, 0, 0, 2950, 3300, 6500) in
  let s7 = gv_valve_step(b, t7, 1, 1) in
  let t8 = gv_encode_gst1(b, 7, 8, 3, 0, 0, 2950, 3300, 6500) in
  let s8 = gv_valve_step(b, t8, 1, 1) in
  // 9-10. Sustained reject burst (2 windows -> AUTO_FALLBACK to 0, RB=2)
  let t9 = gv_encode_gst1(b, 0, 9, 3, 0, 12, 3100, 3900, 8100) in
  let s9 = gv_valve_step(b, t9, 1, 1) in
  let t10 = gv_encode_gst1(b, 1, 10, 3, 0, 14, 3100, 4000, 8200) in
  let s10 = gv_valve_step(b, t10, 1, 1) in
  // 11-15. Cooldown (2) + healthy (3) -> REARM to 1 on step 15 (RA=2)
  let t11 = gv_encode_gst1(b, 2, 11, 3, 0, 1, 3000, 3400, 6900) in
  let s11 = gv_valve_step(b, t11, 1, 1) in
  let s12 = gv_valve_step(b, t11, 1, 1) in
  let s13 = gv_valve_step(b, t11, 1, 1) in
  let s14 = gv_valve_step(b, t11, 1, 1) in
  let s15 = gv_valve_step(b, t11, 1, 1) in
  // 16. Single FD-hygiene violation (CRITICAL -> IMMEDIATE AUTO_FALLBACK to 0, RB=3)
  let t16 = gv_encode_gst1(b, 3, 16, 2, 0, 1, 3000, 3500, 7100) in
  let s16 = gv_valve_step(b, t16, 1, 1) in
  // 17. Invalid opt_in flag -> fail-closed -22, stays safe mode 0
  let s17 = gv_valve_step(b, t11, 2, 1) in
  let m_end = gv_rd_u32_be(b, 1024) in
  let rb = gv_rd_u32_be(b, 1040) in
  let ra = gv_rd_u32_be(b, 1044) in
  let ev = gv_rd_u32_be(b, 1048) in
  let ev_ok = (gv_verify_event(b, 0, 1, 1, 0) == 1 &&
               gv_verify_event(b, 1, 2, 0, 1) == 1 &&
               gv_verify_event(b, 2, 1, 1, 0) == 1 &&
               gv_verify_event(b, 3, 2, 0, 1) == 1 &&
               gv_verify_event(b, 4, 1, 1, 0) == 1) ? 1 : 0 in
  let ok = (s1 == 1 && s2 == 1 && s3 == 0 &&
            s4 == 0 && s5 == 0 &&
            s6 == 0 && s7 == 0 && s8 == 1 &&
            s9 == 1 && s10 == 0 &&
            s11 == 0 && s12 == 0 && s13 == 0 && s14 == 0 && s15 == 1 &&
            s16 == 0 && s17 == -22 &&
            m_end == 0 && rb == 3 && ra == 2 && ev == 5 && ev_ok == 1) ? 1 : 0 in
  let w = ok == 1 ? emit_summary(b, m_end, rb, ra, ev) : 0 in
  ok == 1 ? (0 + w * 0) : (20 + w * 0);
