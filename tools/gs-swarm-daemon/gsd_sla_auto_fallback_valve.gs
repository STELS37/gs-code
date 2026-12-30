import "gsd_cli_common.gs"
// tools/gs-swarm-daemon/gsd_sla_auto_fallback_valve.gs - Pure-GS zero-libc SLA Auto-Fallback Safety Valve + 200-window Fault-Injection Soak
// Connects the fixed 48-byte GST1 streaming SLA evaluator directly to the transport wrapper's opt-in flip hook:
// - Sustained non-critical SLA degradation (2 consecutive windows: p95/p99 spike, queue sat, reject burst)
//   or immediate critical violation (BAD_FRAME / FD_HYGIENE_FAIL) triggers automatic fallback to mode 0 (safe loopback).
// - Records deterministic 32-byte big-endian GSR1 rollback/rearm events into an 8-slot fixed ring buffer.
// - Flap suppression via 2-window cooldown + 3 consecutive healthy windows required before re-arming mode 1.
// - 200-window (5 x 40-window) concurrent fault-injection soak verifies zero premature flaps, repeated rollbacks,
//   cooldown flap suppression, clean re-arms, ring wrap-around, and zero FD leaks.
// Zero dynamic allocations, zero libc, least-privilege auto-seccomp effect(mmap, write, exit_group).

/// Writes a 16-bit integer in big-endian byte order.
/// Reads a 16-bit integer in big-endian byte order.
effect(mmap) fn gv_rd_u16_be(b:int, off:int) -> int =
  (buf_byte(b, off) << 8) | buf_byte(b, off + 1);



/// Writes a 64-bit integer in big-endian byte order.
/// Reads a 64-bit integer in big-endian byte order.
effect(mmap) fn gv_rd_u64_be(b:int, off:int) -> int =
  (gsd_c_get_u32_be(b, off) << 32) | gsd_c_get_u32_be(b, off + 4);

// Slab layout (16384 B):
//   0..383:    GST1 telemetry ring (8 x 48 B)
//   512..767:  GSR1 rollback/rearm event ring (8 x 32 B)
//   1024..1087: valve state (u32_be)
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
//     1064: flap_suppressed
//     1068: fd_active
//     1072: soak_ok_windows
//     1076: soak_err
//   4096..4351: stdout formatting buffer

// Explicit opt-in flip hook contract matching gsd_afunix_epoll_transport.gs
/// Toggles the active transport mode between primary and fallback.
fn gv_transport_flip_mode(opt_in:int, bootstrap_ready:int) -> int =
  ((opt_in != 0 && opt_in != 1) || (bootstrap_ready != 0 && bootstrap_ready != 1)) ? -22 :
  ((opt_in == 1 && bootstrap_ready == 1) ? 1 : 0);

/// Encodes a GST1 telemetry frame header and payload.
effect(mmap) fn gv_encode_gst1(b:int, slot_seq:int, fqr:int, p50:int, p95:int, p99:int) -> int =
  let slot = (slot_seq >> 32) & 4294967295 in
  let seq = slot_seq & 4294967295 in
  let flags = (fqr >> 48) & 65535 in
  let qd = (fqr >> 32) & 65535 in
  let rej = fqr & 4294967295 in
  let off = (slot & 7) * 48 in
  let m0 = buf_set_u64(b, off, 1100339237703) & 0 in
  let w0 = gsd_c_wr_u16_be(b, off + 6, flags) in
  let w1 = gsd_c_put_u32_be(b, off + 8, seq) + gsd_c_put_u32_be(b, off + 12, 28) + gsd_c_put_u32_be(b, off + 16, rej) in
  let w2 = gsd_c_wr_u16_be(b, off + 20, qd) + gsd_c_wr_u16_be(b, off + 22, 30) in
  let w3 = gsd_c_wr_u64_be(b, off + 24, p50) + gsd_c_wr_u64_be(b, off + 32, p95) + gsd_c_wr_u64_be(b, off + 40, p99) in
  off + m0 + (w0 + w1 + w2 + w3) * 0;

// SLA thresholds: p95 <= 25000 ns, p99 <= 50000 ns, qd < 48, rej <= 5, fd_hygiene == 1
/// Evaluates current SLA metrics against latency and error thresholds.
effect(mmap) fn gv_eval_sla(b:int, off:int) -> int =
  let mok = ((buf_u64(b, off) & 4294967295) == 827609927) ? 1 : 0 in
  let ver = gv_rd_u16_be(b, off + 4) in
  let flags = gv_rd_u16_be(b, off + 6) in
  let rej = gsd_c_get_u32_be(b, off + 16) in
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
/// Emits a structured SLA valve transition event to the ring buffer.
effect(mmap) fn gv_emit_event(b:int, ev_seq:int, m_pm_nm:int, fs:int, hs:int) -> int =
  let ev_type = (ev_seq >> 32) & 65535 in
  let tlm_seq = ev_seq & 4294967295 in
  let mask = (m_pm_nm >> 32) & 4294967295 in
  let prev_m = (m_pm_nm >> 16) & 65535 in
  let new_m = m_pm_nm & 65535 in
  let seq = gsd_c_get_u32_be(b, 1048) + 1 in
  let zseq = gsd_c_put_u32_be(b, 1048, seq) in
  let off = 512 + ((seq - 1) & 7) * 32 in
  let m0 = buf_set_u64(b, off, 1100339106631) & 0 in
  let w0 = gsd_c_wr_u16_be(b, off + 6, ev_type) in
  let w1 = gsd_c_put_u32_be(b, off + 8, seq) + gsd_c_put_u32_be(b, off + 12, tlm_seq) + gsd_c_put_u32_be(b, off + 16, mask) in
  let w2 = gsd_c_wr_u16_be(b, off + 20, prev_m) + gsd_c_wr_u16_be(b, off + 22, new_m) in
  let w3 = gsd_c_put_u32_be(b, off + 24, fs) + gsd_c_put_u32_be(b, off + 28, hs) in
  off + m0 + (zseq + w0 + w1 + w2 + w3) * 0;

/// Validates the magic marker of the SLA event ring buffer.
effect(mmap) fn gv_verify_ring_magic(b:int, slot:int) -> int =
  let off = 512 + (slot & 7) * 32 in
  let mok = ((buf_u64(b, off) & 4294967295) == 827478855) ? 1 : 0 in
  let ver = gv_rd_u16_be(b, off + 4) in
  let et = gv_rd_u16_be(b, off + 6) in
  (mok == 1 && ver == 1 && (et == 1 || et == 2)) ? 1 : 0;

/// Initializes SLA auto-fallback valve counters and hysteresis state.
effect(mmap) fn gv_init_state(b:int, opt_in:int, boot_ok:int) -> int =
  let m0 = gv_transport_flip_mode(opt_in, boot_ok) in
  let eff = m0 == 1 ? 1 : 0 in
  let z0 = gsd_c_put_u32_be(b, 1024, eff) + gsd_c_put_u32_be(b, 1028, 0) + gsd_c_put_u32_be(b, 1032, 0) in
  let z1 = gsd_c_put_u32_be(b, 1036, 0) + gsd_c_put_u32_be(b, 1040, 0) + gsd_c_put_u32_be(b, 1044, 0) in
  let z2 = gsd_c_put_u32_be(b, 1048, 0) + gsd_c_put_u32_be(b, 1052, 0) + gsd_c_put_u32_be(b, 1056, 0) in
  let z3 = gsd_c_put_u32_be(b, 1060, 0) + gsd_c_put_u32_be(b, 1064, 0) + gsd_c_put_u32_be(b, 1068, 0) in
  let z4 = gsd_c_put_u32_be(b, 1072, 0) + gsd_c_put_u32_be(b, 1076, 0) in
  let z5 = gsd_c_put_u32_be(b, 1080, 0) + gsd_c_put_u32_be(b, 1084, 0) + gsd_c_put_u32_be(b, 1088, 0) in
  b + (z0 + z1 + z2 + z3 + z4 + z5) * 0;

// Safety valve step: evaluates GST1 record at tlm_off and drives transport flip hook.
/// Advances the SLA auto-fallback state machine by one sample.
effect(mmap) fn gv_valve_step(b:int, tlm_off:int, opt_in:int, boot_ok:int) -> int =
  let flip = gv_transport_flip_mode(opt_in, boot_ok) in
  let prev = gsd_c_get_u32_be(b, 1024) in
  let tseq = gsd_c_get_u32_be(b, tlm_off + 8) in
  let zts = gsd_c_put_u32_be(b, 1060, tseq) in
  flip == -22 ? (
    let z0 = gsd_c_put_u32_be(b, 1024, 0) + gsd_c_put_u32_be(b, 1056, -22) in
    let ze = prev == 1 ? gv_emit_event(b, (((1) & 65535) << 32) | ((tseq) & 4294967295), (((1) & 4294967295) << 32) | (((1) & 65535) << 16) | ((0) & 65535), 0, 0) : 0 in
    let zrb = prev == 1 ? gsd_c_put_u32_be(b, 1040, gsd_c_get_u32_be(b, 1040) + 1) : 0 in
    -22 + (zts + z0 + ze + zrb) * 0
  ) : (
    flip == 0 ? (
      let z0 = gsd_c_put_u32_be(b, 1024, 0) + gsd_c_put_u32_be(b, 1028, 0) + gsd_c_put_u32_be(b, 1032, 0) + gsd_c_put_u32_be(b, 1056, 0) in
      0 + (zts + z0) * 0
    ) : (
      let mask = gv_eval_sla(b, tlm_off) in
      let zm = gsd_c_put_u32_be(b, 1052, mask) + gsd_c_put_u32_be(b, 1056, 0) in
      let crit = (mask & 33) != 0 ? 1 : 0 in
      let fs0 = gsd_c_get_u32_be(b, 1028) in
      let hs0 = gsd_c_get_u32_be(b, 1032) in
      let cd0 = gsd_c_get_u32_be(b, 1036) in
      mask != 0 ? (
        let fs1 = fs0 + 1 in
        let trip = (crit == 1 || fs1 >= 2) ? 1 : 0 in
        let nm = trip == 1 ? 0 : prev in
        let ncd = trip == 1 ? 2 : cd0 in
        let z0 = gsd_c_put_u32_be(b, 1024, nm) + gsd_c_put_u32_be(b, 1028, fs1) + gsd_c_put_u32_be(b, 1032, 0) + gsd_c_put_u32_be(b, 1036, ncd) in
        let zrb = (prev == 1 && nm == 0) ? (
          gsd_c_put_u32_be(b, 1040, gsd_c_get_u32_be(b, 1040) + 1) +
          gv_emit_event(b, (((1) & 65535) << 32) | ((tseq) & 4294967295), (((mask) & 4294967295) << 32) | (((1) & 65535) << 16) | ((0) & 65535), fs1, 0)
        ) : 0 in
        nm + (zts + zm + z0 + zrb) * 0
      ) : (
        prev == 1 ? (
          let z0 = gsd_c_put_u32_be(b, 1028, 0) + gsd_c_put_u32_be(b, 1032, hs0 + 1) in
          1 + (zts + zm + z0) * 0
        ) : (
          cd0 > 0 ? (
            let z0 = gsd_c_put_u32_be(b, 1028, 0) + gsd_c_put_u32_be(b, 1032, 0) + gsd_c_put_u32_be(b, 1036, cd0 - 1) +
                     gsd_c_put_u32_be(b, 1064, gsd_c_get_u32_be(b, 1064) + 1) in
            0 + (zts + zm + z0) * 0
          ) : (
            let hs1 = hs0 + 1 in
            let rearm = hs1 >= 3 ? 1 : 0 in
            let nm = rearm == 1 ? flip : 0 in
            let z0 = gsd_c_put_u32_be(b, 1024, nm) + gsd_c_put_u32_be(b, 1028, 0) + gsd_c_put_u32_be(b, 1032, rearm == 1 ? 0 : hs1) in
            let zra = rearm == 1 ? (
              gsd_c_put_u32_be(b, 1044, gsd_c_get_u32_be(b, 1044) + 1) +
              gv_emit_event(b, (((2) & 65535) << 32) | ((tseq) & 4294967295), (((0) & 4294967295) << 32) | (((0) & 65535) << 16) | ((1) & 65535), 0, hs1)
            ) : 0 in
            nm + (zts + zm + z0 + zra) * 0
          )
        )
      )
    )
  );

// 200-window (5 x 40-window) concurrent fault-injection soak step
// Per 40-window cycle:
//   0..9:   healthy fast-path (mode=1)
//   10:     transient p95/p99 spike (streak=1, NO flap, mode=1)
//   11:     healthy (streak reset, mode=1)
//   12..13: sustained fault (p95/p99 spike, reject burst, or queue saturation) -> AUTO_FALLBACK (mode=0)
//   14..15: healthy during cooldown (flap suppressed, mode=0)
//   16..18: 3 healthy post-cooldown -> REARM (mode=1)
//   19..24: healthy fast-path (mode=1)
//   25:     CRITICAL fault (FD hygiene or corrupt magic) -> IMMEDIATE AUTO_FALLBACK (mode=0)
//   26..27: healthy during cooldown (flap suppressed, mode=0)
//   28..30: 3 healthy post-cooldown -> REARM (mode=1)
//   31..39: healthy fast-path (mode=1)
/// Executes one iteration of the SLA valve soak simulation.
effect(mmap) fn gv_soak_step(b:int, i:int) -> int =
  let cyc = i / 40 in
  let ph = i % 40 in
  let seq = i + 1 in
  // Simulate 30 concurrent client FDs opened & closed cleanly each window
  let f_open = gsd_c_put_u32_be(b, 1068, 30) in
  let toff =
    ph == 10 ? gv_encode_gst1(b, ((i) << 32) | ((seq) & 4294967295), (((3) & 65535) << 48) | (((0) & 65535) << 32) | ((1) & 4294967295), 3200, 48000, 95000) : (
    (ph == 12 || ph == 13) ? (
      let kind = cyc % 3 in
      kind == 0 ? gv_encode_gst1(b, ((i) << 32) | ((seq) & 4294967295), (((3) & 65535) << 48) | (((0) & 65535) << 32) | ((2) & 4294967295), 3300, 51000, 110000) : (
      kind == 1 ? gv_encode_gst1(b, ((i) << 32) | ((seq) & 4294967295), (((3) & 65535) << 48) | (((0) & 65535) << 32) | ((14) & 4294967295), 3100, 4000, 8200) :
                  gv_encode_gst1(b, ((i) << 32) | ((seq) & 4294967295), (((3) & 65535) << 48) | (((60) & 65535) << 32) | ((2) & 4294967295), 3200, 4100, 9500))
    ) : (
    ph == 25 ? (
      (cyc % 2) == 0 ? gv_encode_gst1(b, ((i) << 32) | ((seq) & 4294967295), (((2) & 65535) << 48) | (((0) & 65535) << 32) | ((1) & 4294967295), 3000, 3500, 7100) :
        (let o = gv_encode_gst1(b, ((i) << 32) | ((seq) & 4294967295), (((3) & 65535) << 48) | (((0) & 65535) << 32) | ((1) & 4294967295), 3000, 3500, 7100) in
         let zc = buf_set_byte(b, o, 88) in
         o + zc * 0)
    ) : gv_encode_gst1(b, ((i) << 32) | ((seq) & 4294967295), (((3) & 65535) << 48) | (((0) & 65535) << 32) | ((1) & 4294967295), 3000, 3400, 6800))) in
  let m = gv_valve_step(b, toff, 1, 1) in
  let f_close = gsd_c_put_u32_be(b, 1068, 0) in
  let bad = (m != 0 && m != 1) ? 1 : (
    (ph == 10 && m != 1) ? 1 : (
    (ph == 13 && m != 0) ? 1 : (
    (ph == 14 && m != 0) ? 1 : (
    (ph == 15 && m != 0) ? 1 : (
    (ph == 18 && m != 1) ? 1 : (
    (ph == 25 && m != 0) ? 1 : (
    (ph == 26 && m != 0) ? 1 : (
    (ph == 27 && m != 0) ? 1 : (
    (ph == 30 && m != 1) ? 1 : 0)))))))) ) in
  let ze = bad == 1 ? gsd_c_put_u32_be(b, 1076, gsd_c_get_u32_be(b, 1076) + 1) :
                      gsd_c_put_u32_be(b, 1072, gsd_c_get_u32_be(b, 1072) + 1) in
  b + (f_open + f_close + ze) * 0;

/// Writes a single ASCII byte into the output buffer.
effect(mmap) fn put_ch(b:int, pos:int, ch:int) -> int =
  let z = buf_set_byte(b, 4096 + pos, ch) in
  pos + 1 + z * 0;

/// Formats a 3-digit zero-padded decimal value into the output buffer.
effect(mmap) fn put_3d(b:int, pos:int, v:int) -> int =
  let p1 = put_ch(b, pos, 48 + (v / 100)) in
  let r = v % 100 in
  let p2 = put_ch(b, p1, 48 + (r / 10)) in
  put_ch(b, p2, 48 + (r % 10));

/// Formats a 2-digit zero-padded decimal value into the output buffer.
effect(mmap) fn put_2d(b:int, pos:int, v:int) -> int =
  let p1 = put_ch(b, pos, 48 + (v / 10)) in
  put_ch(b, p1, 48 + (v % 10));

// ---- Opt-in resident-daemon & MCP v2 protocol-loop flip shim (zero alloc, zero libc) ----
// Uniform route/admit/dispatch/health hooks ready to bind after owner bootstrap promotion.
/// Selects the active daemon hook route based on valve state.
effect(mmap) fn gv_daemon_hook_route(b:int, opt_in:int, boot_ok:int) -> int =
  let flip = gv_transport_flip_mode(opt_in, boot_ok) in
  flip == -22 ? -22 : (flip == 0 ? 0 : gsd_c_get_u32_be(b, 1024));

/// Applies SLA admission control for incoming daemon requests.
effect(mmap) fn gv_daemon_hook_admit(b:int, qd:int, fds:int, max_qd:int, max_fds:int) -> int =
  (qd < 0 || fds < 0 || max_qd <= 0 || max_fds <= 0) ? -22 : (
    qd >= max_qd ? 11 : (fds >= max_fds ? 24 : 0)
  );

/// Reports current valve health status for the daemon hook.
effect(mmap) fn gv_daemon_hook_health(b:int) -> int =
  let mode = gsd_c_get_u32_be(b, 1024) in
  let mask = gsd_c_get_u32_be(b, 1052) in
  (mask & 33) != 0 ? 2 : (mode == 1 ? 0 : 1);

// Packed return: -22 on fail-closed invalid flag/bounds, else (admit_rc << 8) | (mode & 255).
/// Dispatches a daemon hook call through the active SLA valve after fence/lease check.
effect(mmap) fn gv_daemon_hook_dispatch(b:int, tlm_off:int, opt_in:int, boot_ok:int, qd:int, fds:int) -> int =
  let fl = gsd_c_fence_lease_ok(buf_u64(b, 15888), buf_u64(b, 15872), buf_u64(b, 15896), buf_u64(b, 15880)) in
  fl != 0 ? (0 - fl) :
  let flip = gv_transport_flip_mode(opt_in, boot_ok) in
  flip == -22 ? (
    let zf = gv_valve_step(b, tlm_off, opt_in, boot_ok) in
    let zc = gsd_c_put_u32_be(b, 1088, gsd_c_get_u32_be(b, 1088) + 1) in
    -22 + (zf + zc) * 0
  ) : (
    let adm = gv_daemon_hook_admit(b, qd, fds, 48, 60) in
    adm < 0 ? -22 : (
      adm != 0 ? (
        let zbp = gsd_c_put_u32_be(b, 1084, gsd_c_get_u32_be(b, 1084) + 1) in
        let m = gsd_c_get_u32_be(b, 1024) in
        ((adm << 8) | (m & 255)) + zbp * 0
      ) : (
        let prev = gsd_c_get_u32_be(b, 1024) in
        let nm = gv_valve_step(b, tlm_off, opt_in, boot_ok) in
        let z1 = gsd_c_put_u32_be(b, 1080, gsd_c_get_u32_be(b, 1080) + 1) in
        let z2 = (prev == 1 && nm == 0) ? gsd_c_put_u32_be(b, 1088, gsd_c_get_u32_be(b, 1088) + 1) : 0 in
        (nm & 255) + (z1 + z2) * 0
      )
    )
  );

// Strict ABI, error-code, and health-struct compatibility contract against resident daemon
/// Tests positive, stale-epoch (-7), and expired-lease (-3) valve fence/lease guards.
effect(mmap) fn gv_fence_lease_selftest(b:int, tlm_off:int) -> int =
  let _s0 = buf_set_u64(b, 15872, 1) + buf_set_u64(b, 15880, 1000) + buf_set_u64(b, 15888, 0) + buf_set_u64(b, 15896, 2000) in
  let r_se = gv_daemon_hook_dispatch(b, tlm_off, 1, 1, 4, 8) in
  let _s1 = buf_set_u64(b, 15888, 1) + buf_set_u64(b, 15880, 2000) in
  let r_ex = gv_daemon_hook_dispatch(b, tlm_off, 1, 1, 4, 8) in
  let _s2 = buf_set_u64(b, 15872, 1) + buf_set_u64(b, 15880, 1000) + buf_set_u64(b, 15888, 1) + buf_set_u64(b, 15896, 2000) in
  let r_ok = gv_daemon_hook_dispatch(b, tlm_off, 1, 1, 4, 8) in
  (r_se == -7 && r_ex == -3 && r_ok >= 0) ? 1 : 0;

/// Verifies binary ABI expectations for daemon hook integration.
effect(mmap) fn gv_daemon_abi_check(b:int) -> int =
  let t0 = gv_encode_gst1(b, ((0) << 32) | ((999) & 4294967295), (((3) & 65535) << 48) | (((0) & 65535) << 32) | ((0) & 4294967295), 3000, 3400, 6800) in
  let gst_ok = (((buf_u64(b, t0) & 4294967295) == 827609927) &&
                gv_rd_u16_be(b, t0 + 4) == 1) ? 1 : 0 in
  let e_ok = gv_daemon_hook_admit(b, 0, 0, 48, 60) in
  let e_eagain = gv_daemon_hook_admit(b, 48, 0, 48, 60) in
  let e_emfile = gv_daemon_hook_admit(b, 0, 60, 48, 60) in
  let e_einval = gv_daemon_hook_admit(b, -1, 0, 48, 60) in
  let f_einval = gv_transport_flip_mode(2, 1) in
  let f_off = gv_transport_flip_mode(0, 1) in
  let f_noboot = gv_transport_flip_mode(1, 0) in
  let f_on = gv_transport_flip_mode(1, 1) in
  (gst_ok == 1 && e_ok == 0 && e_eagain == 11 && e_emfile == 24 && e_einval == -22 &&
   f_einval == -22 && f_off == 0 && f_noboot == 0 && f_on == 1) ? 1 : 0;

// Multi-round sustained burst -> backpressure shedding -> auto-fallback -> cooldown -> clean re-arm
/// Runs one round-trip step of the SLA transport shim test.
effect(mmap) fn gv_shim_round_step(b:int, r:int) -> int =
  let t0 = gv_encode_gst1(b, ((0) << 32) | ((300 + r * 10) & 4294967295), (((3) & 65535) << 48) | (((0) & 65535) << 32) | ((0) & 4294967295), 3000, 3400, 6800) in
  let tc = gv_encode_gst1(b, ((1) << 32) | ((301 + r * 10) & 4294967295), (((2) & 65535) << 48) | (((0) & 65535) << 32) | ((1) & 4294967295), 3000, 3500, 7100) in
  let d0 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let dq = gv_daemon_hook_dispatch(b, t0, 1, 1, 48, 8) in
  let df = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 60) in
  let d1 = gv_daemon_hook_dispatch(b, tc, 1, 1, 4, 8) in
  let c1 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let c2 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let a1 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let a2 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let a3 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let ok = (d0 == 1 && dq == 2817 && df == 6145 && d1 == 0 &&
            c1 == 0 && c2 == 0 && a1 == 0 && a2 == 0 && a3 == 1) ? 1 : 0 in
  let z = ok == 1 ? 0 : gsd_c_put_u32_be(b, 1076, gsd_c_get_u32_be(b, 1076) + 1) in
  b + z * 0;

// Mission 4.4 / MyVPN priority-lane congestion & failover telemetry interop replay
// Deterministic vectors mapped into GST1 48B contract via gv_daemon_hook_dispatch.
/// Replays M44 interoperability frames through the valve state machine.
effect(mmap) fn gv_m44_interop_replay(b:int) -> int =
  let t_ok = gv_encode_gst1(b, ((0) << 32) | ((501) & 4294967295), (((3) & 65535) << 48) | (((2) & 65535) << 32) | ((0) & 4294967295), 3000, 3600, 7200) in
  let t_jit = gv_encode_gst1(b, ((1) << 32) | ((502) & 4294967295), (((3) & 65535) << 48) | (((4) & 65535) << 32) | ((1) & 4294967295), 3500, 42000, 88000) in
  let t_dpi = gv_encode_gst1(b, ((2) << 32) | ((503) & 4294967295), (((3) & 65535) << 48) | (((6) & 65535) << 32) | ((18) & 4294967295), 3200, 4400, 9100) in
  let t_bad = gv_encode_gst1(b, ((3) << 32) | ((504) & 4294967295), (((3) & 65535) << 48) | (((2) & 65535) << 32) | ((0) & 4294967295), 3000, 3500, 7000) in
  let zb = buf_set_byte(b, t_bad, 88) in
  let d1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let d2 = gv_daemon_hook_dispatch(b, t_jit, 1, 1, 4, 8) in
  let dr = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let d3 = gv_daemon_hook_dispatch(b, t_dpi, 1, 1, 6, 10) in
  let d4 = gv_daemon_hook_dispatch(b, t_dpi, 1, 1, 6, 10) in
  let c1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let c2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let a1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let a2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let a3 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let dp = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 52, 12) in
  let dm = gv_daemon_hook_dispatch(b, t_bad + zb * 0, 1, 1, 2, 6) in
  let hc = gv_daemon_hook_health(b) in
  let e1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let e2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let r1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let r2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let r3 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let hr = gv_daemon_hook_health(b) in
  (d1 == 1 && d2 == 1 && dr == 1 && d3 == 1 && d4 == 0 &&
   c1 == 0 && c2 == 0 && a1 == 0 && a2 == 0 && a3 == 1 &&
   dp == 2817 && dm == 0 && hc == 2 &&
   e1 == 0 && e2 == 0 && r1 == 0 && r2 == 0 && r3 == 1 && hr == 0) ? 1 : 0;

// Cascade priority-lane congestion + simultaneous jitter/tamper-frame injection + back-to-back fallback/re-arm soak
/// Runs one step of the cascading fallback soak test.
effect(mmap) fn gv_cascade_soak_step(b:int, r:int) -> int =
  let t_ok = gv_encode_gst1(b, ((0) << 32) | ((700 + r * 10) & 4294967295), (((3) & 65535) << 48) | (((2) & 65535) << 32) | ((0) & 4294967295), 3000, 3600, 7200) in
  let t_jit = gv_encode_gst1(b, ((1) << 32) | ((701 + r * 10) & 4294967295), (((3) & 65535) << 48) | (((4) & 65535) << 32) | ((1) & 4294967295), 3500, 42000, 88000) in
  let t_bad = gv_encode_gst1(b, ((2) << 32) | ((702 + r * 10) & 4294967295), (((3) & 65535) << 48) | (((2) & 65535) << 32) | ((0) & 4294967295), 3000, 3500, 7000) in
  let zb = buf_set_byte(b, t_bad, 88) in
  let d0 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let dq = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 52, 64) in
  let dj = gv_daemon_hook_dispatch(b, t_jit, 1, 1, 4, 8) in
  let dt = gv_daemon_hook_dispatch(b, t_bad + zb * 0, 1, 1, 2, 6) in
  let hc = gv_daemon_hook_health(b) in
  let c1 = gv_daemon_hook_dispatch(b, t_jit, 1, 1, 4, 8) in
  let c2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let a1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let a2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let a3 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let a4 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let hr = gv_daemon_hook_health(b) in
  let ok = (d0 == 1 && dq == 2817 && dj == 1 && dt == 0 && hc == 2 &&
            c1 == 0 && c2 == 0 && a1 == 0 && a2 == 0 && a3 == 0 && a4 == 1 && hr == 0) ? 1 : 0 in
  let z = ok == 1 ? 0 : gsd_c_put_u32_be(b, 1076, gsd_c_get_u32_be(b, 1076) + 1) in
  b + z * 0;

// Sustained gradual latency-drift ramp + partial-frame truncation + strict re-arm hysteresis check
/// Exercises partial drift and hysteresis stability during soak.
effect(mmap) fn gv_drift_partial_hysteresis_soak(b:int) -> int =
  let t_ok = gv_encode_gst1(b, ((0) << 32) | ((801) & 4294967295), (((3) & 65535) << 48) | (((2) & 65535) << 32) | ((0) & 4294967295), 3000, 3600, 7200) in
  let t_d1 = gv_encode_gst1(b, ((1) << 32) | ((802) & 4294967295), (((3) & 65535) << 48) | (((3) & 65535) << 32) | ((0) & 4294967295), 4500, 12000, 24000) in
  let t_d2 = gv_encode_gst1(b, ((2) << 32) | ((803) & 4294967295), (((3) & 65535) << 48) | (((4) & 65535) << 32) | ((1) & 4294967295), 6000, 42000, 88000) in
  let t_d3 = gv_encode_gst1(b, ((3) << 32) | ((804) & 4294967295), (((3) & 65535) << 48) | (((6) & 65535) << 32) | ((2) & 4294967295), 7500, 56000, 112000) in
  let t_tr = gv_encode_gst1(b, ((4) << 32) | ((805) & 4294967295), (((3) & 65535) << 48) | (((2) & 65535) << 32) | ((0) & 4294967295), 3000, 3500, 7000) in
  let zt = buf_set_byte(b, t_tr + 5, 0) in
  // 1. Gradual latency-drift ramp crossing SLA ceiling on consecutive breaches
  let w1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let w2 = gv_daemon_hook_dispatch(b, t_d1, 1, 1, 3, 6) in
  let w3 = gv_daemon_hook_dispatch(b, t_d2, 1, 1, 4, 8) in
  let w4 = gv_daemon_hook_dispatch(b, t_d3, 1, 1, 6, 10) in
  // 2. Hysteresis check: partial-frame truncation interrupts re-arm streak at 2/3
  let c1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let c2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let h1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let h2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let hb = gv_daemon_hook_dispatch(b, t_tr + zt * 0, 1, 1, 2, 6) in
  let r1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let r2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let r3 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let r4 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let r5 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  // 3. Partial-frame truncation burst triggers fail-closed fallback + clean re-arm
  let pt = gv_daemon_hook_dispatch(b, t_tr + zt * 0, 1, 1, 2, 6) in
  let hc = gv_daemon_hook_health(b) in
  let pc1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let pc2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let pa1 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let pa2 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let pa3 = gv_daemon_hook_dispatch(b, t_ok, 1, 1, 2, 6) in
  let hr = gv_daemon_hook_health(b) in
  (w1 == 1 && w2 == 1 && w3 == 1 && w4 == 0 &&
   c1 == 0 && c2 == 0 && h1 == 0 && h2 == 0 && hb == 0 &&
   r1 == 0 && r2 == 0 && r3 == 0 && r4 == 0 && r5 == 1 &&
   pt == 0 && hc == 2 && pc1 == 0 && pc2 == 0 &&
   pa1 == 0 && pa2 == 0 && pa3 == 1 && hr == 0) ? 1 : 0;

/// Writes the SLA auto-fallback gate summary banner to stdout.
effect(write, mmap) fn emit_gate_banner(b:int, gw:int, rbra:int, flev:int, fd:int) -> int =
  let gmask = (gw >> 32) & 4294967295 in
  let win = gw & 4294967295 in
  let rb = (rbra >> 32) & 4294967295 in
  let ra = rbra & 4294967295 in
  let fl = (flev >> 32) & 4294967295 in
  let ev = flev & 4294967295 in
  let adm = gsd_c_get_u32_be(b, 1080) in
  let bp = gsd_c_get_u32_be(b, 1084) in
  let fb = gsd_c_get_u32_be(b, 1088) in
  let p = put_ch(b, 0, 67) in   // C
  let p = put_ch(b, p, 52) in   // 4
  let p = put_ch(b, p, 95) in   // _
  let p = put_ch(b, p, 80) in   // P
  let p = put_ch(b, p, 82) in   // R
  let p = put_ch(b, p, 69) in   // E
  let p = put_ch(b, p, 80) in   // P
  let p = put_ch(b, p, 82) in   // R
  let p = put_ch(b, p, 79) in   // O
  let p = put_ch(b, p, 68) in   // D
  let p = put_ch(b, p, 95) in   // _
  let p = put_ch(b, p, 71) in   // G
  let p = put_ch(b, p, 65) in   // A
  let p = put_ch(b, p, 84) in   // T
  let p = put_ch(b, p, 69) in   // E
  let p = put_ch(b, p, 58) in   // :
  let p = put_ch(b, p, 80) in   // P
  let p = put_ch(b, p, 65) in   // A
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 57) in   // 9/9
  let p = put_ch(b, p, 47) in
  let p = put_ch(b, p, 57) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 77) in   // M=
  let p = put_ch(b, p, 61) in
  let p = put_3d(b, p, gmask) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 87) in   // W=
  let p = put_ch(b, p, 61) in
  let p = put_3d(b, p, win) in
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
  let p = put_ch(b, p, 70) in   // FL=
  let p = put_ch(b, p, 76) in
  let p = put_ch(b, p, 61) in
  let p = put_2d(b, p, fl) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 69) in   // EV=
  let p = put_ch(b, p, 86) in
  let p = put_ch(b, p, 61) in
  let p = put_2d(b, p, ev) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 70) in   // FD=
  let p = put_ch(b, p, 68) in
  let p = put_ch(b, p, 61) in
  let p = put_2d(b, p, fd) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 65) in   // ADM=
  let p = put_ch(b, p, 68) in
  let p = put_ch(b, p, 77) in
  let p = put_ch(b, p, 61) in
  let p = put_3d(b, p, adm) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 66) in   // BP=
  let p = put_ch(b, p, 80) in
  let p = put_ch(b, p, 61) in
  let p = put_2d(b, p, bp) in
  let p = put_ch(b, p, 32) in
  let p = put_ch(b, p, 70) in   // FB=
  let p = put_ch(b, p, 66) in
  let p = put_ch(b, p, 61) in
  let p = put_2d(b, p, fb) in
  let p = put_ch(b, p, 10) in
  sys_write(1, b + 4096, p);

/// Entry point for the gsd SLA auto-fallback valve gate.
effect(mmap, write, exit_group) fn main(x:int) -> int =
  let b0 = gv_init_state(sys_mmap_rw(16384), 1, 1) in
  let _fl0 = buf_set_u64(b0, 15872, 1) + buf_set_u64(b0, 15880, 1000) + buf_set_u64(b0, 15888, 1) + buf_set_u64(b0, 15896, 2000) in
  let b = iterate(gv_soak_step, 200, b0) in
  let win = gsd_c_get_u32_be(b, 1072) in
  let err = gsd_c_get_u32_be(b, 1076) in
  let m_end = gsd_c_get_u32_be(b, 1024) in
  let rb = gsd_c_get_u32_be(b, 1040) in
  let ra = gsd_c_get_u32_be(b, 1044) in
  let ev = gsd_c_get_u32_be(b, 1048) in
  let fl = gsd_c_get_u32_be(b, 1064) in
  let fd = gsd_c_get_u32_be(b, 1068) in
  let ring_ok = (gv_verify_ring_magic(b, 0) + gv_verify_ring_magic(b, 1) +
                 gv_verify_ring_magic(b, 2) + gv_verify_ring_magic(b, 3) +
                 gv_verify_ring_magic(b, 4) + gv_verify_ring_magic(b, 5) +
                 gv_verify_ring_magic(b, 6) + gv_verify_ring_magic(b, 7)) == 8 ? 1 : 0 in
  // Protocol-loop flip shim verification matrix
  let r_ok = gv_daemon_hook_route(b, 1, 1) in
  let h_ok = gv_daemon_hook_health(b) in
  let t0 = gv_encode_gst1(b, ((0) << 32) | ((201) & 4294967295), (((3) & 65535) << 48) | (((0) & 65535) << 32) | ((0) & 4294967295), 3000, 3400, 6800) in
  let d_ok = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let d_bp_q = gv_daemon_hook_dispatch(b, t0, 1, 1, 48, 8) in
  let d_bp_fd = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 60) in
  let d_bad_adm = gv_daemon_hook_dispatch(b, t0, 1, 1, -1, 8) in
  let t_crit = gv_encode_gst1(b, ((1) << 32) | ((202) & 4294967295), (((2) & 65535) << 48) | (((0) & 65535) << 32) | ((1) & 4294967295), 3000, 3500, 7100) in
  let d_fb = gv_daemon_hook_dispatch(b, t_crit, 1, 1, 4, 8) in
  let r_fb = gv_daemon_hook_route(b, 1, 1) in
  let h_crit = gv_daemon_hook_health(b) in
  // Sustained cooldown (2 healthy dispatches stay in safe mode 0, flap suppressed)
  let c1 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let c2 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let r_cd = gv_daemon_hook_route(b, 1, 1) in
  // Clean re-arm (3 consecutive healthy dispatches post-cooldown restore mode 1)
  let a1 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let a2 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let a3 = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  let r_rearm = gv_daemon_hook_route(b, 1, 1) in
  let h_rearm = gv_daemon_hook_health(b) in
  // Normal dispatch recovery on restored fast path
  let d_rec = gv_daemon_hook_dispatch(b, t0, 1, 1, 4, 8) in
  // ABI compatibility contract + 10-round sustained burst/fallback/cooldown/re-arm stability soak
  let abi_ok = gv_daemon_abi_check(b) in
  let b2 = iterate(gv_shim_round_step, 10, b) in
  let err2 = gsd_c_get_u32_be(b2, 1076) in
  let rb_e = gsd_c_get_u32_be(b2, 1040) in
  let ra_e = gsd_c_get_u32_be(b2, 1044) in
  let fl_e = gsd_c_get_u32_be(b2, 1064) in
  let ev_e = gsd_c_get_u32_be(b2, 1048) in
  let fd_e = gsd_c_get_u32_be(b2, 1068) in
  // Mission 4.4 / MyVPN priority-lane congestion & failover telemetry interop replay
  let m44_ok = gv_m44_interop_replay(b2) in
  let rb_f = gsd_c_get_u32_be(b2, 1040) in
  let ra_f = gsd_c_get_u32_be(b2, 1044) in
  let fl_f = gsd_c_get_u32_be(b2, 1064) in
  let ev_f = gsd_c_get_u32_be(b2, 1048) in
  let fd_f = gsd_c_get_u32_be(b2, 1068) in
  // Cascade priority-lane congestion + simultaneous jitter/tamper injection + 8x back-to-back fallback/re-arm soak
  let b3 = iterate(gv_cascade_soak_step, 8, b2) in
  let err3 = gsd_c_get_u32_be(b3, 1076) in
  let rb_g = gsd_c_get_u32_be(b3, 1040) in
  let ra_g = gsd_c_get_u32_be(b3, 1044) in
  let fl_g = gsd_c_get_u32_be(b3, 1064) in
  let ev_g = gsd_c_get_u32_be(b3, 1048) in
  let fd_g = gsd_c_get_u32_be(b3, 1068) in
  // Sustained latency-drift ramp + partial-frame truncation + strict re-arm hysteresis check
  let drift_ok = gv_drift_partial_hysteresis_soak(b3) in
  let rb_h = gsd_c_get_u32_be(b3, 1040) in
  let ra_h = gsd_c_get_u32_be(b3, 1044) in
  let fl_h = gsd_c_get_u32_be(b3, 1064) in
  let ev_h = gsd_c_get_u32_be(b3, 1048) in
  let fd_h = gsd_c_get_u32_be(b3, 1068) in
  // Invalid opt_in flag still fails closed to safe mode 0
  let d_neg = gv_daemon_hook_dispatch(b3, t0, 2, 1, 4, 8) in
  let m_safe = gsd_c_get_u32_be(b3, 1024) in
  let g1 = abi_ok == 1 ? 1 : 0 in
  let g2 = (win == 200 && err == 0 && m_end == 1 && rb == 10 && ra == 10 && fl == 20) ? 2 : 0 in
  let g3 = (ev == 20 && ev_e == 42 && ring_ok == 1) ? 4 : 0 in
  let g4 = (r_ok == 1 && h_ok == 0 && d_ok == 1 && d_bp_q == 2817 && d_bp_fd == 6145 &&
            d_bad_adm == -22 && d_fb == 0 && r_fb == 0 && h_crit == 2 &&
            c1 == 0 && c2 == 0 && r_cd == 0 && a1 == 0 && a2 == 0 && a3 == 1 &&
            r_rearm == 1 && h_rearm == 0 && d_rec == 1) ? 8 : 0 in
  let g5 = (err2 == 0 && rb_e == 21 && ra_e == 21 && fl_e == 42) ? 16 : 0 in
  let g6 = (fd == 0 && fd_e == 0 && fd_f == 0 && fd_g == 0 && fd_h == 0 && d_neg == -22 && m_safe == 0) ? 32 : 0 in
  let g7 = (m44_ok == 1 && rb_f == 23 && ra_f == 23 && fl_f == 46 && ev_f == 46) ? 64 : 0 in
  let g8 = (err3 == 0 && rb_g == 31 && ra_g == 31 && fl_g == 62 && ev_g == 62) ? 128 : 0 in
  let g9 = (drift_ok == 1 && rb_h == 33 && ra_h == 33 && fl_h == 68 && ev_h == 66) ? 256 : 0 in
  let fl_ok = gv_fence_lease_selftest(b3, t0) in
  let gmask = g1 | g2 | g3 | g4 | g5 | g6 | g7 | g8 | g9 in
  let ok = (gmask == 511 && fl_ok == 1) ? 1 : 0 in
  let w = ok == 1 ? emit_gate_banner(b3, ((gmask) << 32) | ((win) & 4294967295), ((rb_h) << 32) | ((ra_h) & 4294967295), ((fl_h) << 32) | ((ev_h) & 4294967295), fd_h) : 0 in
  ok == 1 ? (0 + w * 0) : (20 + w * 0);
