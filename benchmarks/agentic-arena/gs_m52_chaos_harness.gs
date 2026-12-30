import "std/slice.gs"

// benchmarks/agentic-arena/gs_m52_chaos_harness.gs
// Pure-GS Zero-Libc Mission 5.2 Blind Agent Arena & 1,000-Agent Chaos Harness Gate
// (DET=2/2, zero_libc=1)
/// Reads an unsigned byte at offset off from buffer p.
fn w31_m52_chaos__1_ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// Writes byte v into buffer p at offset off.
fn w31_m52_chaos__1_wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

/// Returns 1 when byte c is an ASCII decimal digit '0'..'9'.
/// Parses a 4-digit unsigned decimal integer from buffer p.
fn parse_u4(p:int) -> int =
  let c0 = w31_m52_chaos__1_ub(p, 0) in bslice_is_digit(c0) == 0 ? 0 :
  let v0 = c0 - 48 in
  let c1 = w31_m52_chaos__1_ub(p, 1) in bslice_is_digit(c1) == 0 ? v0 :
  let v1 = v0 * 10 + (c1 - 48) in
  let c2 = w31_m52_chaos__1_ub(p, 2) in bslice_is_digit(c2) == 0 ? v1 :
  let v2 = v1 * 10 + (c2 - 48) in
  let c3 = w31_m52_chaos__1_ub(p, 3) in bslice_is_digit(c3) == 0 ? v2 :
  v2 * 10 + (c3 - 48);

/// Evaluates latency SLA thresholds against p95, warm, and CPU milliseconds.
fn eval_lat(p95_ms:int, warm_ms:int, cpu_ms:int) -> int =
  p95_ms > 250 ? 11 :
  warm_ms > 50 ? 12 :
  cpu_ms > 15 ? 13 : 0;

/// Evaluates quality SLA thresholds against retry bps, false calls, and speculative tokens.
fn eval_qual(retry_bps:int, false_c:int, spec_tok:int) -> int =
  retry_bps > 500 ? 14 :
  false_c != 0 ? 15 :
  spec_tok >= 2000 ? 16 : 0;

/// Packs retry bps, false call count, and speculative token count into one integer.
fn pack_q(retry_bps:int, false_c:int, spec_tok:int) -> int =
  (retry_bps & 65535) | ((false_c & 255) << 16) | ((spec_tok & 65535) << 24);

/// Combines latency and quality SLA evaluations for a packed chaos run result.
fn eval_all(p95_ms:int, warm_ms:int, cpu_ms:int, packed_q:int) -> int =
  let e1 = eval_lat(p95_ms, warm_ms, cpu_ms) in
  e1 != 0 ? e1 :
  eval_qual(packed_q & 65535, (packed_q >> 16) & 255, (packed_q >> 24) & 65535);

/// Writes the OK result banner into output buffer outb.
effect(write)
fn w23_gs_m52_chaos_harness_5c2a20_emit_ok(outb:int) -> int =
  let p0 = w31_m52_chaos__1_wr_b(outb, 0, 71) in let p1 = w31_m52_chaos__1_wr_b(p0, 1, 83) in
  let p2 = w31_m52_chaos__1_wr_b(p1, 2, 95) in let p3 = w31_m52_chaos__1_wr_b(p2, 3, 77) in
  let p4 = w31_m52_chaos__1_wr_b(p3, 4, 53) in let p5 = w31_m52_chaos__1_wr_b(p4, 5, 50) in
  let p6 = w31_m52_chaos__1_wr_b(p5, 6, 95) in let p7 = w31_m52_chaos__1_wr_b(p6, 7, 79) in
  let p8 = w31_m52_chaos__1_wr_b(p7, 8, 75) in let p9 = w31_m52_chaos__1_wr_b(p8, 9, 10) in
  sys_write(1, p9, 10);

/// Writes the selftest OK banner into output buffer outb.
effect(write)
fn w23_gs_m52_chaos_harness_5c2a20_emit_st_ok(outb:int) -> int =
  let p0 = w31_m52_chaos__1_wr_b(outb, 0, 71) in let p1 = w31_m52_chaos__1_wr_b(p0, 1, 83) in
  let p2 = w31_m52_chaos__1_wr_b(p1, 2, 95) in let p3 = w31_m52_chaos__1_wr_b(p2, 3, 77) in
  let p4 = w31_m52_chaos__1_wr_b(p3, 4, 53) in let p5 = w31_m52_chaos__1_wr_b(p4, 5, 50) in
  let p6 = w31_m52_chaos__1_wr_b(p5, 6, 95) in let p7 = w31_m52_chaos__1_wr_b(p6, 7, 83) in
  let p8 = w31_m52_chaos__1_wr_b(p7, 8, 84) in let p9 = w31_m52_chaos__1_wr_b(p8, 9, 32) in
  let pa = w31_m52_chaos__1_wr_b(p9, 10, 54) in let pb = w31_m52_chaos__1_wr_b(pa, 11, 47) in
  let pc = w31_m52_chaos__1_wr_b(pb, 12, 54) in let pd = w31_m52_chaos__1_wr_b(pc, 13, 32) in
  let pe = w31_m52_chaos__1_wr_b(pd, 14, 79) in let pf = w31_m52_chaos__1_wr_b(pe, 15, 75) in
  let pg = w31_m52_chaos__1_wr_b(pf, 16, 10) in
  sys_write(1, pg, 17);

/// Runs M52 chaos harness parser and SLA evaluator self-tests.
effect(write)
fn w31_m52_chaos__1_run_selftest(ws:int) -> int =
  eval_all(180, 24, 9, pack_q(120, 0, 1450)) != 0 ? 21 :
  eval_all(180, 24, 9, pack_q(120, 0, 2000)) != 16 ? 22 :
  eval_all(180, 24, 9, pack_q(120, 1, 1450)) != 15 ? 23 :
  eval_all(251, 24, 9, pack_q(120, 0, 1450)) != 11 ? 24 :
  eval_all(180, 51, 9, pack_q(120, 0, 1450)) != 12 ? 25 :
  eval_all(180, 24, 9, pack_q(501, 0, 1450)) != 14 ? 26 :
  (let e = w23_gs_m52_chaos_harness_5c2a20_emit_st_ok(ws) in (e >= 0 ? 0 : 0));

/// CLI entry point running M52 chaos harness evaluation or self-tests.
effect(openat, read, close, mmap, write)
fn main() -> int =
  let ws = sys_mmap_rw(4096) in
  let argc = cli_argc() in
  ws < 0 ? 1 :
  argc < 2 ? w31_m52_chaos__1_run_selftest(ws) :
  (let a1 = cli_argv_ptr(1) in
   (w31_m52_chaos__1_ub(a1, 0) == 45 && w31_m52_chaos__1_ub(a1, 1) == 45 && w31_m52_chaos__1_ub(a1, 2) == 115 && w31_m52_chaos__1_ub(a1, 3) == 101 && w31_m52_chaos__1_ub(a1, 4) == 108 && w31_m52_chaos__1_ub(a1, 5) == 102 && w31_m52_chaos__1_ub(a1, 6) == 116 && w31_m52_chaos__1_ub(a1, 7) == 101 && w31_m52_chaos__1_ub(a1, 8) == 115 && w31_m52_chaos__1_ub(a1, 9) == 116 && w31_m52_chaos__1_ub(a1, 10) == 0) ? w31_m52_chaos__1_run_selftest(ws) :
   (w31_m52_chaos__1_ub(a1, 0) == 45 && w31_m52_chaos__1_ub(a1, 1) == 45 && w31_m52_chaos__1_ub(a1, 2) == 99 && argc >= 8) ? (
     let p95_ms = parse_u4(cli_argv_ptr(2)) in
     let warm_ms = parse_u4(cli_argv_ptr(3)) in
     let cpu_ms = parse_u4(cli_argv_ptr(4)) in
     let retry_bps = parse_u4(cli_argv_ptr(5)) in
     let false_c = parse_u4(cli_argv_ptr(6)) in
     let spec_tok = parse_u4(cli_argv_ptr(7)) in
     let rc = eval_all(p95_ms, warm_ms, cpu_ms, pack_q(retry_bps, false_c, spec_tok)) in
     rc == 0 ? (let e = w23_gs_m52_chaos_harness_5c2a20_emit_ok(ws) in (e >= 0 ? 0 : 0)) : rc
   ) : 1);
