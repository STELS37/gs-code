// Pure-GS Zero-Libc AI-Cloud PG Dispatcher Network Transport Adapter Gate (ABI v1)
// Bridges pg_boss_pg_wire_dispatcher (72e74df6) with EF_NET_TCP socket/poll SM,
// PG v3 SSLRequest (80877103) TLS 1.3 negotiation & strict downgrade refusal,
// partial read/write framing, read/write/idle timeouts, exponential backoff + jitter,
// EINTR retry recovery, and graceful SIGTERM / Terminate ('X') drain.
// Zero libc, zero heap, zero .sh/.py/.mjs/.c, strictly fail-closed, deterministic.
// All `ints`-returning `let` bindings are strictly single-use (linear) under gs_driver_p3.elf.
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0 --region-result

fn nw(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn n_zero_step(s:ints, i:int, off:int) -> ints =
  ints_set(s, off + i, 0);

fn n_zero(s:ints, off:int, n:int) -> ints =
  n <= 0 ? s : iterate(n_zero_step, n, s, off);

fn n_err(s:ints, code:int) -> ints =
  nw(nw(s, 4000, 99), 4001, code);

fn n_rec(s:ints, id:int, cond:int) -> ints =
  nw(s, 7200 + id, cond == 1 ? 1 : 0);

fn n_sum_latches(s:ints, lo:int, n:int) -> int =
  let a = (n > 0 ? ints_get(s, 7200 + lo, 0) : 0) in
  let b = (n > 1 ? ints_get(s, 7201 + lo, 0) : 0) in
  let c = (n > 2 ? ints_get(s, 7202 + lo, 0) : 0) in
  let d = (n > 3 ? ints_get(s, 7203 + lo, 0) : 0) in
  let e = (n > 4 ? ints_get(s, 7204 + lo, 0) : 0) in
  let f = (n > 5 ? ints_get(s, 7205 + lo, 0) : 0) in
  let g = (n > 6 ? ints_get(s, 7206 + lo, 0) : 0) in
  a + b + c + d + e + f + g;

fn n_first_fail_step(ff:int, i:int, s:ints) -> int =
  (ff != 0) ? ff : (ints_get(s, 7201 + i, 0) == 1 ? 0 : (i + 1));

fn n_range_write(s:ints, lo:int, n:int, slot:int) -> ints =
  nw(s, slot, n_sum_latches(s, lo, n) == n ? 1 : 0);

fn n_finalize_totals(s:ints) -> ints =
  let p = n_sum_latches(s, 1, 7) + n_sum_latches(s, 8, 6) + n_sum_latches(s, 14, 4) +
          n_sum_latches(s, 18, 3) + n_sum_latches(s, 21, 3) + n_sum_latches(s, 24, 3) in
  let ff = iterate(n_first_fail_step, 26, 0, s) in
  nw(nw(nw(nw(s, 7938, 26), 7937, p), 7939, ff), 7936, (p == 26 && ff == 0) ? 1 : 0);

fn n_mark(s:ints, slot:int, expected_tot:int) -> ints =
  nw(s, slot, 1);

// ---- Big-endian u32 helpers ----
fn n_put_be32(s:ints, off:int, v:int) -> ints =
  let s1 = nw(s, off,     (v >> 24) & 255) in
  let s2 = nw(s1, off + 1, (v >> 16) & 255) in
  let s3 = nw(s2, off + 2, (v >> 8)  & 255) in
  nw(s3, off + 3, v & 255);

fn n_get_be32(s:ints, off:int) -> int =
  ((ints_get(s, off, 0) & 255) << 24) |
  ((ints_get(s, off + 1, 0) & 255) << 16) |
  ((ints_get(s, off + 2, 0) & 255) << 8)  |
  (ints_get(s, off + 3, 0) & 255);

// ---- Reset adapter state (strict linear) ----
fn n_reset(s:ints, sslmode:int, eintr_max:int) -> ints =
  let s1 = n_zero(s, 4000, 64) in
  let s2 = n_zero(s1, 4096, 32) in
  let s3 = n_zero(s2, 4352, 32) in
  let s4 = nw(s3, 4002, sslmode) in
  let s5 = nw(s4, 4005, 72) in
  nw(s5, 4010, eintr_max);

// ---- Monotonic clock check ----
fn n_tick(s:ints, new_ms:int) -> ints =
  let prev = ints_get(s, 4006, 0) in
  (new_ms < prev) ? n_err(s, 10) :
    nw(nw(s, 4007, prev), 4006, new_ms);

// ---- Backoff + deterministic jitter (overflow-safe) ----
fn n_bo_step(cur:int, i:int, cap:int) -> int =
  (cur >= cap || cur > 1073741823 || cur > (cap / 2)) ? cap : (cur * 2);

fn n_backoff(base_ms:int, cap_ms:int, attempt:int) -> int =
  (cap_ms <= 0) ? 0 :
  ((base_ms <= 0) ? 0 :
  ((base_ms >= cap_ms) ? cap_ms :
  ((attempt <= 0) ? base_ms :
    iterate(n_bo_step, (attempt > 31) ? 31 : attempt, base_ms, cap_ms))));

fn n_xs32(x:int) -> int =
  let a = (x ^ ((x << 13) & 2147483647)) & 2147483647 in
  let b = (a ^ (a >> 17)) & 2147483647 in
  (b ^ ((b << 5) & 2147483647)) & 2147483647;

fn n_jitter_ms(seed:int, attempt:int, jitter_max:int) -> int =
  (jitter_max <= 0) ? 0 :
  (n_xs32((seed + attempt * 2654435) & 2147483647) % (jitter_max + 1));

fn n_backoff_with_jitter(base_ms:int, cap_ms:int, attempt:int, seed:int, jitter_max:int) -> int =
  let b = n_backoff(base_ms, cap_ms, attempt) in
  let j = n_jitter_ms(seed, attempt, jitter_max) in
  (b >= cap_ms || j > (cap_ms - b)) ? cap_ms : (b + j);

// ---- PG v3 SSLRequest (80877103 = 0x04D2162F) ----
fn n_emit_ssl_request(s:ints) -> ints =
  let s1 = n_put_be32(s, 4096, 8) in
  let s2 = n_put_be32(s1, 4100, 80877103) in
  let s3 = nw(s2, 4011, 8) in
  let s4 = nw(s3, 4012, 8) in
  nw(nw(s4, 4000, 2), 4001, 0);

// Handle server single-byte response to SSLRequest: 'S' (83) or 'N' (78)
fn n_ssl_response(s:ints, resp_byte:int) -> ints =
  let sslmode = ints_get(s, 4002, 1) in
  (resp_byte == 83) ?
    nw(nw(nw(s, 4000, 4), 4001, 0), 4003, 1) :
  ((resp_byte == 78) ?
    ((sslmode == 1) ? n_err(s, 2) :
      nw(nw(nw(nw(s, 4000, 5), 4001, 0), 4003, 0), 4004, 1)) :
    n_err(s, 3));

// Verify TLS 1.3 negotiated version (0x0304 = 772); refuse TLS 1.2 or lower
fn n_tls_verify_version(s:ints, ver:int) -> ints =
  let st = ints_get(s, 4000, 0) in
  (st != 4) ? n_err(s, 14) :
  ((ver == 772) ?
    nw(nw(nw(s, 4024, ver), 4000, 5), 4001, 0) :
    n_err(s, 12));

// ---- Shared EINTR retry helper ----
fn n_handle_eintr(s:ints, next_state:int) -> ints =
  let ec = ints_get(s, 4009, 0) + 1 in
  let mx = ints_get(s, 4010, 3) in
  (ec > mx) ? n_err(s, 9) :
    (next_state >= 0 ? nw(nw(s, 4009, ec), 4000, next_state) : nw(s, 4009, ec));

// ---- Connect with EINTR retry & timeout ----
fn n_connect_step(s:ints, ev:int, now_ms:int) -> ints =
  let st = ints_get(s, 4000, 0) in
  let dl = ints_get(s, 4008, 0) in
  let sig = ints_get(s, 4018, 0) in
  (sig == 1) ? n_err(s, 13) :
  ((now_ms >= dl && dl > 0) ? n_err(s, 4) :
  ((ev == 0 - 4) ? n_handle_eintr(s, 1) :
  ((ev == 0) ?
    nw(nw(nw(s, 4000, 2), 4001, 0), 4009, 0) :
    (st == 99 ? s : n_err(s, 11)))));

// ---- Partial write loop step (ev: >0 bytes written, -11 EAGAIN, -4 EINTR, <=0 fatal) ----
fn n_write_progress(s:ints, ev:int, tot:int, sent:int) -> ints =
  let ns = (sent + ev > tot) ? tot : (sent + ev) in
  let nc = ints_get(s, 4013, 0) + 1 in
  let s1 = nw(nw(s, 4012, ns), 4013, nc) in
  (ns >= tot) ? nw(nw(s1, 4000, 6), 4001, 0) : nw(s1, 4000, 9);

fn n_write_step(s:ints, ev:int, now_ms:int) -> ints =
  let dl = ints_get(s, 4008, 0) in
  let tot = ints_get(s, 4011, 0) in
  let sent = ints_get(s, 4012, 0) in
  (now_ms >= dl && dl > 0) ? n_err(s, 6) :
  ((ev == 0 - 11) ? nw(s, 4000, 9) :
  ((ev == 0 - 4) ? n_handle_eintr(s, 0 - 1) :
  ((ev > 0) ? n_write_progress(s, ev, tot, sent) :
    n_err(s, 11))));

// ---- Partial read PG v3 framing (1B type + 4B BE32 len + body) ----
fn n_rd_copy_step(s:ints, i:int, args:int) -> ints =
  let dst = args & 65535 in
  let src = (args >> 16) & 65535 in
  nw(s, dst + i, ints_get(s, src + i, 0));

fn n_read_valid_header(s:ints, mlen:int, nh:int) -> ints =
  let need = 1 + mlen in
  let s1 = nw(nw(nw(s, 4016, ints_get(s, 4352, 0)), 4017, mlen - 4), 4015, need) in
  (nh >= need) ? nw(nw(s1, 4000, 6), 4001, 0) : nw(s1, 4000, 8);

fn n_read_header_check(s:ints, nh:int) -> ints =
  let mlen = n_get_be32(s, 4353) in
  (mlen < 4 || mlen > 251) ? n_err(s, 1) : n_read_valid_header(s, mlen, nh);

fn n_read_append(s:ints, src_off:int, n:int, have:int) -> ints =
  let args = (4352 + have) | (src_off << 16) in
  let s1 = iterate(n_rd_copy_step, n, s, args) in
  let nh = have + n in
  let s2 = nw(s1, 4014, nh) in
  (nh < 5) ? nw(s2, 4000, 8) : n_read_header_check(s2, nh);

fn n_read_chunk(s:ints, src_off:int, n:int, now_ms:int) -> ints =
  let dl = ints_get(s, 4008, 0) in
  let have = ints_get(s, 4014, 0) in
  (now_ms >= dl && dl > 0) ? n_err(s, 5) :
  ((n == 0) ?
    (have > 0 ? n_err(s, 8) : nw(s, 4000, 12)) :
  ((n < 0) ?
    ((n == 0 - 4) ? n_handle_eintr(s, 0 - 1) : n_err(s, 11)) :
  ((have + n > 256) ? n_err(s, 1) :
    n_read_append(s, src_off, n, have))));

// ---- Poll event handler (revents bitmask: 1=POLLIN, 4=POLLOUT, 8=POLLERR, 16=POLLHUP) ----
fn n_poll_err_backoff(s:ints) -> ints =
  let att = ints_get(s, 4021, 0) + 1 in
  let bms = n_backoff_with_jitter(100, 30000, att, 1337, 250) in
  nw(nw(nw(nw(s, 4000, 10), 4001, 11), 4021, att), 4022, bms);

fn n_poll_event(s:ints, revents:int, now_ms:int, is_idle:int) -> ints =
  let dl = ints_get(s, 4008, 0) in
  ((revents & 24) != 0) ? n_poll_err_backoff(s) :
  ((revents == 0 && is_idle == 1 && now_ms >= dl && dl > 0) ?
    nw(nw(s, 4023, 1), 4001, 7) :
    ((revents & 1) != 0 ? nw(s, 4000, 8) :
      ((revents & 4) != 0 ? nw(s, 4000, 9) : s)));

// ---- Graceful SIGTERM / PG v3 Terminate ('X', 0, 0, 0, 4) drain ----
fn n_sigterm_drain(s:ints) -> ints =
  let s1 = nw(nw(s, 4018, 1), 4000, 11) in
  let s2 = nw(s1, 4096, 88) in
  let s3 = n_put_be32(s2, 4097, 4) in
  let s4 = nw(nw(s3, 4011, 5), 4012, 0) in
  let s5 = n_write_step(s4, 5, 1) in
  let ok = (ints_get(s5, 4012, 0) == 5 && ints_get(s5, 4001, 0) == 0) ? 1 : 0 in
  (ok == 1) ? nw(nw(nw(s5, 4000, 12), 4019, 1), 4020, 0) : n_err(s5, 11);

// ---- Self-test Groups ----

fn t_ssl_a(s:ints) -> ints =
  let a = n_emit_ssl_request(n_reset(s, 1, 3)) in
  let ok1 = (n_get_be32(a, 4096) == 8 && n_get_be32(a, 4100) == 80877103 && ints_get(a, 4000, 0) == 2) ? 1 : 0 in
  let a1 = n_rec(a, 1, ok1) in
  let b = n_ssl_response(a1, 83) in
  let ok2 = (ints_get(b, 4000, 0) == 4 && ints_get(b, 4003, 0) == 1 && ints_get(b, 4001, 0) == 0) ? 1 : 0 in
  let b1 = n_rec(b, 2, ok2) in
  let c = n_tls_verify_version(b1, 772) in
  let ok3 = (ints_get(c, 4000, 0) == 5 && ints_get(c, 4024, 0) == 772) ? 1 : 0 in
  n_rec(c, 3, ok3);

fn t_ssl_b(s:ints) -> ints =
  let d = n_ssl_response(n_emit_ssl_request(n_reset(s, 1, 3)), 78) in
  let ok4 = (ints_get(d, 4000, 0) == 99 && ints_get(d, 4001, 0) == 2 && ints_get(d, 4003, 0) == 0) ? 1 : 0 in
  let d1 = n_rec(d, 4, ok4) in
  let e = n_ssl_response(n_emit_ssl_request(n_reset(d1, 1, 3)), 69) in
  let ok5 = (ints_get(e, 4000, 0) == 99 && ints_get(e, 4001, 0) == 3) ? 1 : 0 in
  n_rec(e, 5, ok5);

fn t_ssl_c(s:ints) -> ints =
  let f = n_ssl_response(n_emit_ssl_request(n_reset(s, 0, 3)), 78) in
  let ok6 = (ints_get(f, 4000, 0) == 5 && ints_get(f, 4004, 0) == 1 && ints_get(f, 4003, 0) == 0) ? 1 : 0 in
  let f1 = n_rec(f, 6, ok6) in
  let g = n_tls_verify_version(n_ssl_response(n_emit_ssl_request(n_reset(f1, 1, 3)), 83), 771) in
  let ok7 = (ints_get(g, 4000, 0) == 99 && ints_get(g, 4001, 0) == 12) ? 1 : 0 in
  n_mark(n_rec(g, 7, ok7), 7940, 7);

fn test_group_ssl_tls(s:ints) -> ints =
  t_ssl_c(t_ssl_b(t_ssl_a(s)));

fn t_pio_a(s:ints) -> ints =
  let a = nw(nw(n_reset(s, 1, 3), 4011, 17), 4008, 1000) in
  let a1 = n_write_step(a, 5, 10) in
  let a2 = n_write_step(a1, 0 - 11, 20) in
  let a3 = n_write_step(a2, 4, 30) in
  let a4 = n_write_step(a3, 0 - 4, 40) in
  let a5 = n_write_step(a4, 8, 50) in
  let ok8 = (ints_get(a5, 4012, 0) == 17 && ints_get(a5, 4013, 0) == 3 && ints_get(a5, 4000, 0) == 6 && ints_get(a5, 4009, 0) == 1) ? 1 : 0 in
  let b = n_rec(a5, 8, ok8) in
  let c = n_write_step(nw(nw(n_reset(b, 1, 3), 4011, 10), 4008, 100), 4, 150) in
  let ok9 = (ints_get(c, 4000, 0) == 99 && ints_get(c, 4001, 0) == 6) ? 1 : 0 in
  n_rec(c, 9, ok9);

fn t_pio_b(s:ints) -> ints =
  let e0 = nw(nw(n_reset(s, 1, 3), 4008, 1000), 4608, 90) in
  let e1 = nw(nw(nw(e0, 4609, 0), 4610, 0), 4611, 0) in
  let e2 = nw(nw(e1, 4612, 5), 4613, 73) in
  let r1 = n_read_chunk(e2, 4608, 2, 10) in
  let r2 = n_read_chunk(r1, 4610, 2, 20) in
  let r3 = n_read_chunk(r2, 4612, 2, 30) in
  let ok10 = (ints_get(r3, 4000, 0) == 6 && ints_get(r3, 4016, 0) == 90 && ints_get(r3, 4017, 0) == 1 && ints_get(r3, 4357, 0) == 73) ? 1 : 0 in
  n_rec(r3, 10, ok10);

fn t_pio_c(s:ints) -> ints =
  let g0 = n_read_chunk(nw(n_reset(s, 1, 3), 4008, 1000), 4608, 2, 10) in
  let g1 = n_read_chunk(g0, 4610, 0, 20) in
  let ok11 = (ints_get(g1, 4000, 0) == 99 && ints_get(g1, 4001, 0) == 8) ? 1 : 0 in
  let h = n_rec(g1, 11, ok11) in
  let j0 = nw(nw(nw(nw(nw(n_reset(h, 1, 3), 4008, 1000), 4608, 90), 4609, 0), 4610, 0), 4611, 0) in
  let j1 = n_read_chunk(nw(j0, 4612, 3), 4608, 5, 10) in
  let ok12 = (ints_get(j1, 4000, 0) == 99 && ints_get(j1, 4001, 0) == 1) ? 1 : 0 in
  let k = n_rec(j1, 12, ok12) in
  let m0 = nw(nw(nw(nw(nw(n_reset(k, 1, 3), 4008, 1000), 4608, 90), 4609, 0), 4610, 0), 4611, 2) in
  let m1 = n_read_chunk(nw(m0, 4612, 0), 4608, 5, 10) in
  let ok13 = (ints_get(m1, 4000, 0) == 99 && ints_get(m1, 4001, 0) == 1) ? 1 : 0 in
  n_mark(n_rec(m1, 13, ok13), 7941, 13);

fn test_group_partial_io(s:ints) -> ints =
  t_pio_c(t_pio_b(t_pio_a(s)));

fn test_group_timeouts_clock(s:ints) -> ints =
  let a = n_connect_step(nw(n_reset(s, 1, 3), 4008, 500), 0, 600) in
  let ok14 = (ints_get(a, 4000, 0) == 99 && ints_get(a, 4001, 0) == 4) ? 1 : 0 in
  let b = n_rec(a, 14, ok14) in
  let c = n_read_chunk(nw(n_reset(b, 1, 3), 4008, 500), 4608, 2, 501) in
  let ok15 = (ints_get(c, 4000, 0) == 99 && ints_get(c, 4001, 0) == 5) ? 1 : 0 in
  let d = n_rec(c, 15, ok15) in
  let e = n_poll_event(nw(n_reset(d, 1, 3), 4008, 1000), 0, 1200, 1) in
  let ok16 = (ints_get(e, 4023, 0) == 1 && ints_get(e, 4001, 0) == 7) ? 1 : 0 in
  let f = n_rec(e, 16, ok16) in
  let g1 = n_tick(n_reset(f, 1, 3), 500) in
  let g2 = n_tick(g1, 499) in
  let ok17 = (ints_get(g2, 4000, 0) == 99 && ints_get(g2, 4001, 0) == 10) ? 1 : 0 in
  n_mark(n_rec(g2, 17, ok17), 7942, 17);

fn test_group_backoff_jitter(s:ints) -> ints =
  let ok18 = (n_backoff(100, 30000, 0) == 100 &&
              n_backoff(100, 30000, 1) == 200 &&
              n_backoff(100, 30000, 2) == 400 &&
              n_backoff(100, 30000, 3) == 800) ? 1 : 0 in
  let a = n_rec(s, 18, ok18) in
  let ok19 = (n_backoff(100, 30000, 30) == 30000 && n_backoff(100, 30000, 50) == 30000) ? 1 : 0 in
  let b = n_rec(a, 19, ok19) in
  let j1 = n_backoff_with_jitter(100, 30000, 1, 1337, 250) in
  let j2 = n_backoff_with_jitter(100, 30000, 1, 1337, 250) in
  let jcap = n_backoff_with_jitter(100, 30000, 30, 1337, 250) in
  let ok20 = (j1 == j2 && j1 >= 200 && j1 <= 450 && jcap == 30000) ? 1 : 0 in
  n_mark(n_rec(b, 20, ok20), 7943, 20);

fn test_group_eintr_poll(s:ints) -> ints =
  let a0 = nw(n_reset(s, 1, 3), 4008, 1000) in
  let a1 = n_connect_step(a0, 0 - 4, 10) in
  let a2 = n_connect_step(a1, 0 - 4, 20) in
  let a3 = n_connect_step(a2, 0, 30) in
  let ok21 = (ints_get(a3, 4000, 0) == 2 && ints_get(a3, 4009, 0) == 0 && ints_get(a3, 4001, 0) == 0) ? 1 : 0 in
  let b = n_rec(a3, 21, ok21) in
  let c0 = nw(n_reset(b, 1, 2), 4008, 1000) in
  let c1 = n_connect_step(c0, 0 - 4, 10) in
  let c2 = n_connect_step(c1, 0 - 4, 20) in
  let c3 = n_connect_step(c2, 0 - 4, 30) in
  let ok22 = (ints_get(c3, 4000, 0) == 99 && ints_get(c3, 4001, 0) == 9) ? 1 : 0 in
  let d = n_rec(c3, 22, ok22) in
  let e = n_poll_event(nw(n_reset(d, 1, 3), 4008, 1000), 24, 50, 0) in
  let ok23 = (ints_get(e, 4000, 0) == 10 && ints_get(e, 4001, 0) == 11 && ints_get(e, 4021, 0) == 1 && ints_get(e, 4022, 0) >= 200) ? 1 : 0 in
  n_mark(n_rec(e, 23, ok23), 7944, 23);

fn test_group_drain_handoff(s:ints) -> ints =
  let a0 = nw(nw(n_reset(s, 1, 3), 4000, 6), 4020, 1) in
  let a1 = n_sigterm_drain(a0) in
  let ok24 = (ints_get(a1, 4096, 0) == 88 &&
              n_get_be32(a1, 4097) == 4 &&
              ints_get(a1, 4012, 0) == 5 &&
              ints_get(a1, 4019, 0) == 1 &&
              ints_get(a1, 4020, 0) == 0 &&
              ints_get(a1, 4000, 0) == 12) ? 1 : 0 in
  let b = n_rec(a1, 24, ok24) in
  let c = n_connect_step(nw(b, 4008, 1000), 0, 10) in
  let ok25 = (ints_get(c, 4000, 0) == 99 && ints_get(c, 4001, 0) == 13) ? 1 : 0 in
  let d = n_rec(c, 25, ok25) in
  let e = nw(nw(n_reset(d, 1, 3), 4025, 14), 4000, 6) in
  let ok26 = (ints_get(e, 4005, 0) == 72 && ints_get(e, 4025, 0) == 14 && ints_get(e, 4000, 0) == 6) ? 1 : 0 in
  n_mark(n_rec(e, 26, ok26), 7945, 26);

fn n_finalize(s:ints) -> ints =
  let s1 = n_range_write(s,  1, 7, 7940) in
  let s2 = n_range_write(s1, 8, 6, 7941) in
  let s3 = n_range_write(s2, 14, 4, 7942) in
  let s4 = n_range_write(s3, 18, 3, 7943) in
  let s5 = n_range_write(s4, 21, 3, 7944) in
  let s6 = n_range_write(s5, 24, 3, 7945) in
  n_finalize_totals(s6);

fn main(s:ints) -> ints =
  let s0 = n_zero(n_zero(s, 7200, 32), 7936, 16) in
  let s1 = test_group_ssl_tls(s0) in
  let s2 = test_group_partial_io(s1) in
  let s3 = test_group_timeouts_clock(s2) in
  let s4 = test_group_backoff_jitter(s3) in
  let s5 = test_group_eintr_poll(s4) in
  let s6 = test_group_drain_handoff(s5) in
  n_finalize(s6);
