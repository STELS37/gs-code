// tools/gs-swarm-daemon/gsd_telemetry_sla_consumer.gs — Pure-GS zero-libc GST1 telemetry consumer & SLA alert evaluator
// Reads fixed 48-byte big-endian GST1 ring-buffer export records from gsd_afunix_epoll_transport.gs,
// detects p95/p99 latency spikes, queue saturation, reject bursts, FD-hygiene violations, and corrupt frames,
// and emits deterministic fail-closed health verdicts (0=OK, 1=ALERT, 2=CRITICAL) with zero dynamic allocations.

effect(mmap)
fn gs_wr_u16_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, v & 255) : 0 in
  z1 != 999999999 ? 0 : 0;

effect(mmap)
fn gs_rd_u16_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 8) | (buf_byte(b, off + 1) & 255);

effect(mmap)
fn gs_wr_u32_be(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 16) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 8) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, v & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

effect(mmap)
fn gs_rd_u32_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 24) |
  ((buf_byte(b, off + 1) & 255) << 16) |
  ((buf_byte(b, off + 2) & 255) << 8) |
  (buf_byte(b, off + 3) & 255);

effect(mmap)
fn gs_wr_u64_be(b:int, off:int, v:int) -> int =
  let z0 = gs_wr_u32_be(b, off, (v >> 32) & 4294967295) in
  let z1 = gs_wr_u32_be(b, off + 4, v & 4294967295) in
  (z0 + z1) * 0;

effect(mmap)
fn gs_rd_u64_be(b:int, off:int) -> int =
  (gs_rd_u32_be(b, off) << 32) | gs_rd_u32_be(b, off + 4);

effect(mmap)
fn gs_encode_gst1(b:int, slot:int, seq:int, flags:int, qd:int, rej:int, p50:int, p95:int) -> int =
  let off = (slot & 7) * 48 in
  let m0 = buf_set_byte(b, off, 71) in
  let m1 = buf_set_byte(b, off + 1, 83) in
  let m2 = buf_set_byte(b, off + 2, 84) in
  let m3 = buf_set_byte(b, off + 3, 49) in
  let w0 = gs_wr_u16_be(b, off + 4, 1) + gs_wr_u16_be(b, off + 6, flags) in
  let w1 = gs_wr_u32_be(b, off + 8, seq) + gs_wr_u32_be(b, off + 12, 28) + gs_wr_u32_be(b, off + 16, rej) in
  let w2 = gs_wr_u16_be(b, off + 20, qd) + gs_wr_u16_be(b, off + 22, 30) in
  let w3 = gs_wr_u64_be(b, off + 24, p50) + gs_wr_u64_be(b, off + 32, p95) in
  off + (m0 + m1 + m2 + m3 + w0 + w1 + w2 + w3) * 0;

effect(mmap)
fn gs_set_p99(b:int, off:int, p99:int) -> int =
  gs_wr_u64_be(b, off + 40, p99);

// SLA thresholds: p95 <= 25000 ns, p99 <= 50000 ns, qd < 48, rej <= 5, fd_hygiene == 1
effect(mmap)
fn gs_eval_sla(b:int, off:int) -> int =
  let mok = ((buf_byte(b, off) & 255) == 71 && (buf_byte(b, off + 1) & 255) == 83 &&
             (buf_byte(b, off + 2) & 255) == 84 && (buf_byte(b, off + 3) & 255) == 49) ? 1 : 0 in
  let ver = gs_rd_u16_be(b, off + 4) in
  let flags = gs_rd_u16_be(b, off + 6) in
  let rej = gs_rd_u32_be(b, off + 16) in
  let qd = gs_rd_u16_be(b, off + 20) in
  let p50 = gs_rd_u64_be(b, off + 24) in
  let p95 = gs_rd_u64_be(b, off + 32) in
  let p99 = gs_rd_u64_be(b, off + 40) in
  (mok == 0 || ver != 1 || p50 < 0 || p95 < p50 || p99 < p95) ? 1 : (
    let b1 = p95 > 25000 ? 2 : 0 in
    let b2 = p99 > 50000 ? 4 : 0 in
    let b3 = qd >= 48 ? 8 : 0 in
    let b4 = rej > 5 ? 16 : 0 in
    let b5 = (flags & 1) == 0 ? 32 : 0 in
    b1 | b2 | b3 | b4 | b5
  );

fn gs_verdict(mask:int) -> int =
  mask == 0 ? 0 : (((mask & 33) != 0) ? 2 : 1);

effect(mmap)
fn put_ch(b:int, pos:int, ch:int) -> int =
  let z = buf_set_byte(b, 4096 + pos, ch) in
  pos + 1 + z * 0;

effect(mmap)
fn put_2d(b:int, pos:int, v:int) -> int =
  let p1 = put_ch(b, pos, 48 + (v / 10)) in
  put_ch(b, p1, 48 + (v % 10));

effect(write, mmap)
fn emit_line(b:int, m1:int, m2:int, m3:int, m4:int, m5:int, m6:int, mc:int) -> int =
  let p = put_ch(b, 0, 71) in   // G
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 84) in   // T
  let p = put_ch(b, p, 95) in   // _
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 76) in   // L
  let p = put_ch(b, p, 65) in   // A
  let p = put_ch(b, p, 58) in   // :
  let p = put_ch(b, p, 80) in   // P
  let p = put_ch(b, p, 65) in   // A
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 83) in   // S
  let p = put_ch(b, p, 32) in
  let p = put_2d(b, p, m1) in
  let p = put_ch(b, p, 47) in
  let p = put_ch(b, p, 48 + gs_verdict(m1)) in
  let p = put_ch(b, p, 32) in
  let p = put_2d(b, p, m2) in
  let p = put_ch(b, p, 47) in
  let p = put_ch(b, p, 48 + gs_verdict(m2)) in
  let p = put_ch(b, p, 32) in
  let p = put_2d(b, p, m3) in
  let p = put_ch(b, p, 47) in
  let p = put_ch(b, p, 48 + gs_verdict(m3)) in
  let p = put_ch(b, p, 32) in
  let p = put_2d(b, p, m4) in
  let p = put_ch(b, p, 47) in
  let p = put_ch(b, p, 48 + gs_verdict(m4)) in
  let p = put_ch(b, p, 32) in
  let p = put_2d(b, p, m5) in
  let p = put_ch(b, p, 47) in
  let p = put_ch(b, p, 48 + gs_verdict(m5)) in
  let p = put_ch(b, p, 32) in
  let p = put_2d(b, p, m6) in
  let p = put_ch(b, p, 47) in
  let p = put_ch(b, p, 48 + gs_verdict(m6)) in
  let p = put_ch(b, p, 32) in
  let p = put_2d(b, p, mc) in
  let p = put_ch(b, p, 47) in
  let p = put_ch(b, p, 48 + gs_verdict(mc)) in
  let p = put_ch(b, p, 10) in
  sys_write(1, b + 4096, p);

effect(mmap, write, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(8192) in
  // 1. Healthy baseline
  let o1 = gs_encode_gst1(b, 0, 1, 3, 0, 2, 3100, 3600) in
  let z1 = gs_set_p99(b, o1, 7200) in
  let m1 = gs_eval_sla(b, o1 + z1 * 0) in
  // 2. Injected p95 + p99 latency spike
  let o2 = gs_encode_gst1(b, 1, 2, 3, 0, 2, 3500, 52000) in
  let z2 = gs_set_p99(b, o2, 120000) in
  let m2 = gs_eval_sla(b, o2 + z2 * 0) in
  // 3. Injected queue saturation
  let o3 = gs_encode_gst1(b, 2, 3, 3, 60, 2, 3200, 4100) in
  let z3 = gs_set_p99(b, o3, 9500) in
  let m3 = gs_eval_sla(b, o3 + z3 * 0) in
  // 4. Injected reject burst
  let o4 = gs_encode_gst1(b, 3, 4, 3, 0, 12, 3100, 3900) in
  let z4 = gs_set_p99(b, o4, 8100) in
  let m4 = gs_eval_sla(b, o4 + z4 * 0) in
  // 5. Injected FD-hygiene violation (CRITICAL)
  let o5 = gs_encode_gst1(b, 4, 5, 2, 0, 2, 3100, 3800) in
  let z5 = gs_set_p99(b, o5, 7900) in
  let m5 = gs_eval_sla(b, o5 + z5 * 0) in
  // 6. Recovery to healthy
  let o6 = gs_encode_gst1(b, 5, 6, 3, 0, 1, 3050, 3400) in
  let z6 = gs_set_p99(b, o6, 6800) in
  let m6 = gs_eval_sla(b, o6 + z6 * 0) in
  // 7. Corrupt frame magic (CRITICAL fail-closed)
  let oc = gs_encode_gst1(b, 6, 7, 3, 0, 0, 3000, 3500) in
  let zc = gs_set_p99(b, oc, 7000) + buf_set_byte(b, oc, 88) in
  let mc = gs_eval_sla(b, oc + zc * 0) in
  let ok = (m1 == 0 && gs_verdict(m1) == 0 &&
            m2 == 6 && gs_verdict(m2) == 1 &&
            m3 == 8 && gs_verdict(m3) == 1 &&
            m4 == 16 && gs_verdict(m4) == 1 &&
            m5 == 32 && gs_verdict(m5) == 2 &&
            m6 == 0 && gs_verdict(m6) == 0 &&
            mc == 1 && gs_verdict(mc) == 2) ? 1 : 0 in
  let w = ok == 1 ? emit_line(b, m1, m2, m3, m4, m5, m6, mc) : 0 in
  ok == 1 ? (0 + w * 0) : (20 + w * 0);
