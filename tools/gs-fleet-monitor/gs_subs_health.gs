// tools/gs-fleet-monitor/gs_subs_health.gs
// Canonical pure-GS zero-libc proxy subscription health diagnostics.
// Salt: 131991 (GS-SUBS-HEALTH-RUNTIME-CLI-V1; prior 131291)
// Reuses std/policy-eval.gs (scalar range validation) and RFC 4648 base64 checks.
//
// Structured reason codes (fail-closed, zero URL/secret logging):
//   0   = ok                 (uri_count >= min_uris)
//   410 = empty_body         (0 bytes, whitespace-only, or open_failed)
//   411 = invalid_base64     (illegal char, bad length, bad padding)
//   412 = insufficient_uris  (got < min)
//
// Usage:
//   gs_subs_health.elf --selftest
//   gs_subs_health.elf --help | -h
//   gs_subs_health.elf --file <payload_file> [--min-uris <n>]
//   gs_subs_health.elf <payload_file> [min_uris]   (default min_uris=5)
//   gs_subs_health.elf --healthcheck [--dry-run]   (loopback 127.0.0.1:18080/api/livez)
//   gs_subs_health.elf --healthcheck-selftest

import "std/policy-eval.gs"
import "std/arena.gs"

// Scalar RFC 4648 helpers mirroring std/codec_base.gs (avoids pulling ints/7 transitive std/*.gs in zero-libc CLI)
fn sh_b64_sextet(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  ((c >= 97 && c <= 122) ? (c - 71) :
  ((c >= 48 && c <= 57) ? (c + 4) :
  (c == 43 ? 62 : (c == 47 ? 63 : 0 - 1))));

fn sh_b64_pad2_ok(s1:int) -> int = (s1 >= 0 && (s1 % 16) == 0) ? 1 : 0;
fn sh_b64_pad1_ok(s2:int) -> int = (s2 >= 0 && (s2 % 4) == 0) ? 1 : 0;

effect(openat) fn w27_subh_fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(read)   fn w27_subh_fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write)  fn w27_subh_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close)  fn w27_subh_fx_close(fd:int) -> int = sys_close(fd);
effect(mmap)   fn w27_subh_fx_mmap_rw(n:int) -> int = sys_mmap_rw(n);

effect(mmap) fn sh_cb(p:int, i:int) -> int = buf_byte(p, i) & 255;
effect(mmap) fn sh_wb(p:int, i:int, v:int) -> int = let r = buf_set_byte(p, i, v & 255) in r & 0;

effect(mmap)
fn sh_get(st:int, off:int) -> int =
  sh_cb(st, off) | (sh_cb(st, off + 1) << 8) | (sh_cb(st, off + 2) << 16) | (sh_cb(st, off + 3) << 24) |
  (sh_cb(st, off + 4) << 32) | (sh_cb(st, off + 5) << 40) | (sh_cb(st, off + 6) << 48) | (sh_cb(st, off + 7) << 56);

effect(mmap)
fn sh_set(st:int, off:int, v:int) -> int =
  let a = sh_wb(st, off, v & 255) | sh_wb(st, off + 1, (v >> 8) & 255) in
  let b = sh_wb(st, off + 2, (v >> 16) & 255) | sh_wb(st, off + 3, (v >> 24) & 255) in
  let c = sh_wb(st, off + 4, (v >> 32) & 255) | sh_wb(st, off + 5, (v >> 40) & 255) in
  let d = sh_wb(st, off + 6, (v >> 48) & 255) | sh_wb(st, off + 7, (v >> 56) & 255) in
  (a | b | c | d) & 0;

effect(mmap) fn sh_inc(st:int, off:int) -> int = sh_set(st, off, sh_get(st, off) + 1);

effect(mmap)
fn sh_argv_step(i:int, k:int, idx:int, dst:int) -> int =
  let c = cli_argv_byte(idx, i) & 255 in
  let u = sh_wb(dst, i, c) in
  c == 0 ? i : i + 1 + u;
effect(mmap) fn sh_argv_copy(idx:int, dst:int) -> int = iterate(sh_argv_step, 4096, 0, idx, dst);

effect(mmap)
/// Returns parsed integer in [1..10000] via canonical std/arena.gs:k_parse_i64, or 0 on invalid/non-numeric/out-of-range (fail-closed).
fn sh_parse_min_uris_strict(p:int, n:int) -> int =
  (n <= 0 || sh_cb(p, 0) == 45) ? 0 : (
    let v = k_parse_i64(p, 0, n, p + 4096) in
    (k_get_u32_le(p + 4096, 12) == 0 && std_in_range(v, 1, 10000) == 1) ? v : 0
  );

effect(mmap)
fn sh_fmt_rev(acc:int, k:int, tmp:int) -> int =
  let cur = acc >> 16 in
  let len = acc & 65535 in
  (cur == 0 && len > 0) ? acc :
  let u = sh_wb(tmp, len, 48 + (cur % 10)) in
  (((cur / 10) << 16) | (len + 1)) + u;

effect(mmap)
fn sh_rev_copy(i:int, k:int, dst:int, tmp:int, n:int) -> int =
  i >= n ? i : (let u = sh_wb(dst, i, sh_cb(tmp, n - 1 - i)) in i + 1 + u);

effect(write, mmap)
fn sh_write_u64(fd:int, v:int, tmp:int, out:int) -> int =
  v == 0 ? (let u = sh_wb(out, 0, 48) in w27_subh_fx_write(fd, out, 1) + u) :
  let acc = iterate(sh_fmt_rev, 24, v << 16, tmp) in
  let n = acc & 65535 in
  let u = iterate(sh_rev_copy, n + 1, 0, out, tmp, n) in
  w27_subh_fx_write(fd, out, n) + (u & 0);

effect(mmap)
fn sh_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

// Strip ASCII whitespace from raw buffer -> clean buffer
effect(mmap)
fn sh_strip_step(i:int, k:int, mem:int, raw:int, raw_len:int) -> int =
  let st = mem + 5120 in
  i >= raw_len ? i :
  let c = sh_cb(raw, i) in
  sh_is_ws(c) == 1 ? i + 1 :
  let cl = sh_get(st, 8) in
  let u = sh_wb(mem + 270336, cl, c) + sh_set(st, 8, cl + 1) in
  i + 1 + (u & 0);

// Validate & decode one 4-char RFC 4648 base64 quartet
effect(mmap)
fn sh_dec_quartet(mem:int, g:int) -> int =
  let st = mem + 5120 in
  let cl = sh_get(st, 8) in
  let in_b = mem + 270336 in
  let out_b = mem + 532480 in
  let c0 = sh_cb(in_b, g * 4) in
  let c1 = sh_cb(in_b, g * 4 + 1) in
  let c2 = sh_cb(in_b, g * 4 + 2) in
  let c3 = sh_cb(in_b, g * 4 + 3) in
  let is_last = (g * 4 + 4 == cl) ? 1 : 0 in
  let s0 = sh_b64_sextet(c0) in
  let s1 = sh_b64_sextet(c1) in
  (s0 < 0 || s1 < 0) ? sh_set(st, 32, 411) :
  let p2 = (c2 == 61) ? 1 : 0 in
  let p3 = (c3 == 61) ? 1 : 0 in
  (p2 == 1 && p3 == 0) ? sh_set(st, 32, 411) :
  ((p2 == 1 || p3 == 1) && is_last == 0) ? sh_set(st, 32, 411) :
  let op = sh_get(st, 16) in
  (p2 == 1 && p3 == 1) ? (
    sh_b64_pad2_ok(s1) == 0 ? sh_set(st, 32, 411) :
    (sh_wb(out_b, op, (s0 << 2) | (s1 >> 4)) + sh_set(st, 16, op + 1)) & 0
  ) :
  (p3 == 1) ? (
    let s2 = sh_b64_sextet(c2) in
    (s2 < 0 || sh_b64_pad1_ok(s2) == 0) ? sh_set(st, 32, 411) :
    (sh_wb(out_b, op, (s0 << 2) | (s1 >> 4)) +
     sh_wb(out_b, op + 1, ((s1 & 15) << 4) | (s2 >> 2)) +
     sh_set(st, 16, op + 2)) & 0
  ) :
  (let s2 = sh_b64_sextet(c2) in
   let s3 = sh_b64_sextet(c3) in
   (s2 < 0 || s3 < 0) ? sh_set(st, 32, 411) :
   (sh_wb(out_b, op, (s0 << 2) | (s1 >> 4)) +
    sh_wb(out_b, op + 1, ((s1 & 15) << 4) | (s2 >> 2)) +
    sh_wb(out_b, op + 2, ((s2 & 3) << 6) | s3) +
    sh_set(st, 16, op + 3)) & 0);

effect(mmap)
fn sh_dec_step(g:int, k:int, mem:int, groups:int) -> int =
  let st = mem + 5120 in
  (g >= groups || sh_get(st, 32) != 0) ? groups :
  let u = sh_dec_quartet(mem, g) in
  g + 1 + (u & 0);

// Count occurrences of "://" in decoded bytes without printing content
effect(mmap)
fn sh_count_uri_step(i:int, k:int, mem:int, dec_len:int) -> int =
  let st = mem + 5120 in
  i + 3 > dec_len ? dec_len :
  let out_b = mem + 532480 in
  let hit = (sh_cb(out_b, i) == 58 && sh_cb(out_b, i + 1) == 47 && sh_cb(out_b, i + 2) == 47) ? 1 : 0 in
  let u = hit == 1 ? sh_inc(st, 24) : 0 in
  i + (hit == 1 ? 3 : 1) + (u & 0);

// Evaluate raw buffer (raw_ptr, raw_len, min_uris). Writes result into st:
//   st+24 = uri_cnt, st+32 = reason code (0, 410, 411, 412)
effect(mmap)
fn sh_eval_buf(mem:int, raw:int, raw_len:int, min_uris:int) -> int =
  let st = mem + 5120 in
  let uz = sh_set(st, 0, raw_len) + sh_set(st, 8, 0) + sh_set(st, 16, 0) +
           sh_set(st, 24, 0) + sh_set(st, 32, 0) in
  raw_len <= 0 ? (sh_set(st, 32, 410) + 410 + (uz & 0)) :
  let us = iterate(sh_strip_step, raw_len + 1, 0, mem, raw, raw_len) in
  let cl = sh_get(st, 8) in
  cl <= 0 ? (sh_set(st, 32, 410) + 410 + ((uz + us) & 0)) :
  (cl % 4) != 0 ? (sh_set(st, 32, 411) + 411 + ((uz + us) & 0)) :
  let groups = cl / 4 in
  let ud = iterate(sh_dec_step, groups + 1, 0, mem, groups) in
  let derr = sh_get(st, 32) in
  derr != 0 ? (derr + ((uz + us + ud) & 0)) :
  let dec_len = sh_get(st, 16) in
  let uc = iterate(sh_count_uri_step, dec_len + 1, 0, mem, dec_len) in
  let got = sh_get(st, 24) in
  let code = got >= min_uris ? 0 : 412 in
  let ue = sh_set(st, 32, code) in
  code + ((uz + us + ud + uc + ue) & 0);

// Write structured diagnostic line (never logs URLs or payload)
effect(write, mmap)
fn sh_emit_diag(mem:int, code:int, got:int, min_uris:int) -> int =
  let tmp = mem + 6144 in
  let out = mem + 6400 in
  let u1 = code == 0 ? sys_write(1, "status=ok code=0 reason=ok got=", 31) :
           (code == 410 ? sys_write(1, "status=fail code=410 reason=empty_body got=", 43) :
           (code == 411 ? sys_write(1, "status=fail code=411 reason=invalid_base64 got=", 47) :
                          sys_write(1, "status=fail code=412 reason=insufficient_uris got=", 50))) in
  let u2 = sh_write_u64(1, got, tmp, out) in
  let u3 = sys_write(1, " min=", 5) in
  let u4 = sh_write_u64(1, min_uris, tmp, out) in
  let u5 = code == 0 ? sys_write(1, " action=accept\n", 15) :
                       sys_write(1, " action=kept_old\n", 17) in
  (u1 + u2 + u3 + u4 + u5) & 0;

// Base64 of "a://x\n" (6 bytes) is "YTovL3gK" (8 bytes, exact 2 quartets, no padding)
effect(mmap)
fn sh_put_b64_uri(buf:int, i:int) -> int =
  let o = i * 8 in
  (sh_wb(buf, o, 89) + sh_wb(buf, o + 1, 84) + sh_wb(buf, o + 2, 111) + sh_wb(buf, o + 3, 118) +
   sh_wb(buf, o + 4, 76) + sh_wb(buf, o + 5, 51) + sh_wb(buf, o + 6, 103) + sh_wb(buf, o + 7, 75)) & 0;

effect(write, mmap)
fn sh_selftest(mem:int) -> int =
  let tb = mem + 794624 in
  let st = mem + 5120 in
  // Case 1: empty (whitespace-only) -> 410
  let u1 = sh_wb(tb, 0, 32) + sh_wb(tb, 1, 10) in
  let c1 = sh_eval_buf(mem, tb, 2, 5) + (u1 & 0) in
  // Case 2: garbage (invalid base64) -> 411
  let u2 = sh_wb(tb, 0, 33) + sh_wb(tb, 1, 64) + sh_wb(tb, 2, 35) + sh_wb(tb, 3, 36) in
  let c2 = sh_eval_buf(mem, tb, 4, 5) + (u2 & 0) in
  // Case 3: 1_uri (min=5) -> 412, got=1
  let u3 = sh_put_b64_uri(tb, 0) in
  let c3 = sh_eval_buf(mem, tb, 8, 5) + (u3 & 0) in
  let g3 = sh_get(st, 24) in
  // Case 4: 3_uris (min=5) -> 412, got=3
  let u4 = sh_put_b64_uri(tb, 0) + sh_put_b64_uri(tb, 1) + sh_put_b64_uri(tb, 2) in
  let c4 = sh_eval_buf(mem, tb, 24, 5) + (u4 & 0) in
  let g4 = sh_get(st, 24) in
  // Case 5: 5_uris (min=5) -> 0, got=5
  let u5 = sh_put_b64_uri(tb, 0) + sh_put_b64_uri(tb, 1) + sh_put_b64_uri(tb, 2) +
           sh_put_b64_uri(tb, 3) + sh_put_b64_uri(tb, 4) in
  let c5 = sh_eval_buf(mem, tb, 40, 5) + (u5 & 0) in
  let g5 = sh_get(st, 24) in
  let ok = (c1 == 410 && c2 == 411 && c3 == 412 && g3 == 1 &&
            c4 == 412 && g4 == 3 && c5 == 0 && g5 == 5) ? 1 : 0 in
  ok == 1 ? (
    let uw = sys_write(1, "GS_SUBS_HEALTH_SELFTEST=PASS cases=5/5 salt=131991\n", 51) in uw & 0
  ) : (
    let uw = sys_write(2, "GS_SUBS_HEALTH_SELFTEST=FAIL salt=131991\n", 41) in 2 + (uw & 0)
  );

effect(mmap)
fn sh_is_selftest_arg(p:int, n:int) -> int =
  (n == 10 && sh_cb(p,0)==45 && sh_cb(p,1)==45 && sh_cb(p,2)==115 && sh_cb(p,3)==101 &&
   sh_cb(p,4)==108 && sh_cb(p,5)==102 && sh_cb(p,6)==116 && sh_cb(p,7)==101 &&
   sh_cb(p,8)==115 && sh_cb(p,9)==116) ? 1 : 0;

effect(mmap)
fn sh_is_help_arg(p:int, n:int) -> int =
  ((n == 2 && sh_cb(p,0)==45 && sh_cb(p,1)==104) ||
   (n == 6 && sh_cb(p,0)==45 && sh_cb(p,1)==45 && sh_cb(p,2)==104 &&
    sh_cb(p,3)==101 && sh_cb(p,4)==108 && sh_cb(p,5)==112)) ? 1 : 0;

effect(mmap)
fn sh_is_file_flag(p:int, n:int) -> int =
  (n == 6 && sh_cb(p,0)==45 && sh_cb(p,1)==45 && sh_cb(p,2)==102 &&
   sh_cb(p,3)==105 && sh_cb(p,4)==108 && sh_cb(p,5)==101) ? 1 : 0;

effect(mmap)
fn sh_is_min_uris_flag(p:int, n:int) -> int =
  (n == 10 && sh_cb(p,0)==45 && sh_cb(p,1)==45 && sh_cb(p,2)==109 &&
   sh_cb(p,3)==105 && sh_cb(p,4)==110 && sh_cb(p,5)==45 &&
   sh_cb(p,6)==117 && sh_cb(p,7)==114 && sh_cb(p,8)==105 && sh_cb(p,9)==115) ? 1 : 0;

effect(openat, read, write, close, mmap)
fn sh_check_file(mem:int, min_uris:int) -> int =
  let fd = w27_subh_fx_open_ro(mem) in
  fd < 0 ? (let u = sys_write(2, "status=fail code=410 reason=open_failed action=kept_old\n", 56) in 2 + (u & 0)) : (
    let n = w27_subh_fx_read(fd, mem + 8192, 262140) in
    let uc = w27_subh_fx_close(fd) in
    let code = sh_eval_buf(mem, mem + 8192, n < 0 ? 0 : n, min_uris) in
    let got = sh_get(mem + 5120, 24) in
    let ue = sh_emit_diag(mem, code, got, min_uris) in
    (code == 0 ? 0 : 2) + ((uc + ue) & 0)
  );

effect(write)
fn sh_emit_invalid_args() -> int =
  let u = sys_write(2, "status=fail code=410 reason=invalid_args action=kept_old\n", 57) in
  2 + (u & 0);


// --- gs-chat-proxy-healthcheck zero-libc port (loopback 127.0.0.1:18080/api/livez) ---
effect(mmap, net_tcp)
/// Sets 2-second SO_RCVTIMEO and SO_SNDTIMEO timeouts on a TCP socket fd.
fn sh_hc_set_timeout_2s(tv:int, fd:int) -> int =
  let u0 = sh_set(tv, 0, 2) in
  let u1 = sh_set(tv, 8, 0) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
  (r1 + r2) & 0;

effect(mmap)
/// Populates a 16-byte sockaddr_in for 127.0.0.1:18080 (AF_INET, BE port).
fn sh_hc_set_loopback_18080(sa:int) -> int =
  let u0 = sh_set(sa, 0, 0) | sh_set(sa, 8, 0) in
  let u1 = sh_wb(sa, 0, 2) | sh_wb(sa, 1, 0) | sh_wb(sa, 2, 70) | sh_wb(sa, 3, 160) in
  let u2 = sh_wb(sa, 4, 127) | sh_wb(sa, 5, 0) | sh_wb(sa, 6, 0) | sh_wb(sa, 7, 1) in
  (u0 | u1 | u2) & 0;

effect(mmap)
/// Checks whether buf[i..i+9] matches the literal JSON fragment `"ok":true`.
fn sh_hc_match_ok_true(buf:int, i:int) -> int =
  (sh_cb(buf, i) == 34 && sh_cb(buf, i + 1) == 111 && sh_cb(buf, i + 2) == 107 &&
   sh_cb(buf, i + 3) == 34 && sh_cb(buf, i + 4) == 58 && sh_cb(buf, i + 5) == 116 &&
   sh_cb(buf, i + 6) == 114 && sh_cb(buf, i + 7) == 117 && sh_cb(buf, i + 8) == 101) ? 1 : 0;

effect(mmap)
/// Iterate step scanning HTTP response bytes up to lim for `"ok":true`.
fn sh_hc_find_ok_true_step(acc:int, i:int, buf:int, lim:int) -> int =
  acc != 0 ? acc : (i > lim ? 0 : sh_hc_match_ok_true(buf, i));

effect(mmap)
/// Evaluates /api/livez HTTP response: returns 0 (200+ok:true), 1 (not_ready), or 3 (empty).
fn sh_hc_eval_livez_http(buf:int, n:int) -> int =
  n <= 0 ? 3 : (
    let is_200 = (n >= 12 &&
      sh_cb(buf, 0) == 72 && sh_cb(buf, 1) == 84 && sh_cb(buf, 2) == 84 && sh_cb(buf, 3) == 80 &&
      sh_cb(buf, 4) == 47 && sh_cb(buf, 5) == 49 && sh_cb(buf, 6) == 46 &&
      sh_cb(buf, 8) == 32 && sh_cb(buf, 9) == 50 && sh_cb(buf, 10) == 48 && sh_cb(buf, 11) == 48) ? 1 : 0 in
    is_200 == 0 ? 1 : (
      let lim = n - 9 in
      lim < 12 ? 1 : (
        let found = iterate(sh_hc_find_ok_true_step, lim + 1, 0, buf, lim) in
        found == 1 ? 0 : 1
      )
    )
  );

effect(mmap)
/// Exact NUL-terminated match for the `--healthcheck` CLI flag.
fn sh_hc_is_hc_flag(p:int, n:int) -> int =
  (n == 13 && sh_cb(p,0)==45 && sh_cb(p,1)==45 && sh_cb(p,2)==104 && sh_cb(p,3)==101 &&
   sh_cb(p,4)==97 && sh_cb(p,5)==108 && sh_cb(p,6)==116 && sh_cb(p,7)==104 &&
   sh_cb(p,8)==99 && sh_cb(p,9)==104 && sh_cb(p,10)==101 && sh_cb(p,11)==99 && sh_cb(p,12)==107) ? 1 : 0;

effect(mmap)
/// Exact NUL-terminated match for the `--dry-run` CLI flag.
fn sh_hc_is_dryrun_flag(p:int, n:int) -> int =
  (n == 9 && sh_cb(p,0)==45 && sh_cb(p,1)==45 && sh_cb(p,2)==100 && sh_cb(p,3)==114 &&
   sh_cb(p,4)==121 && sh_cb(p,5)==45 && sh_cb(p,6)==114 && sh_cb(p,7)==117 && sh_cb(p,8)==110) ? 1 : 0;

effect(mmap)
/// Exact NUL-terminated match for the `--healthcheck-selftest` CLI flag.
fn sh_hc_is_selftest_flag(p:int, n:int) -> int =
  (n == 22 && sh_cb(p,0)==45 && sh_cb(p,1)==45 && sh_cb(p,2)==104 && sh_cb(p,3)==101 &&
   sh_cb(p,4)==97 && sh_cb(p,5)==108 && sh_cb(p,6)==116 && sh_cb(p,7)==104 &&
   sh_cb(p,8)==99 && sh_cb(p,9)==104 && sh_cb(p,10)==101 && sh_cb(p,11)==99 &&
   sh_cb(p,12)==107 && sh_cb(p,13)==45 && sh_cb(p,14)==115 && sh_cb(p,15)==101 &&
   sh_cb(p,16)==108 && sh_cb(p,17)==102 && sh_cb(p,18)==116 && sh_cb(p,19)==101 &&
   sh_cb(p,20)==115 && sh_cb(p,21)==116) ? 1 : 0;

effect(write, mmap)
/// Writes a synthetic 16-byte `HTTP/1.0 XYZ\r\n\r\n` header into selftest buffer b.
fn sh_hc_write_hdr200(b:int, c9:int, c10:int, c11:int) -> int =
  let u0 = sh_wb(b,0,72)|sh_wb(b,1,84)|sh_wb(b,2,84)|sh_wb(b,3,80)|sh_wb(b,4,47)|sh_wb(b,5,49)|sh_wb(b,6,46)|sh_wb(b,7,48) in
  let u1 = sh_wb(b,8,32)|sh_wb(b,9,c9)|sh_wb(b,10,c10)|sh_wb(b,11,c11)|sh_wb(b,12,13)|sh_wb(b,13,10)|sh_wb(b,14,13)|sh_wb(b,15,10) in
  (u0 | u1) & 0;

effect(write, mmap)
/// Writes a synthetic 11-byte `{"ok":<v0>rue}` JSON body at b+off for selftest cases.
fn sh_hc_write_ok_json(b:int, off:int, v0:int) -> int =
  let u0 = sh_wb(b,off,123)|sh_wb(b,off+1,34)|sh_wb(b,off+2,111)|sh_wb(b,off+3,107)|sh_wb(b,off+4,34)|sh_wb(b,off+5,58) in
  let u1 = sh_wb(b,off+6,v0)|sh_wb(b,off+7,114)|sh_wb(b,off+8,117)|sh_wb(b,off+9,101)|sh_wb(b,off+10,125) in
  (u0 | u1) & 0;

effect(write, mmap)
/// Runs 6 offline self-tests covering HTTP 200/503/empty/garbage livez parsing and CLI flags.
fn sh_hc_selftest(mem:int) -> int =
  let b = mem + 819264 in
  let u1 = sh_hc_write_hdr200(b, 50, 48, 48) | sh_hc_write_ok_json(b, 16, 116) in
  let c1 = sh_hc_eval_livez_http(b, 27 + (u1 & 0)) in
  let u2 = sh_hc_write_hdr200(b, 50, 48, 48) | sh_hc_write_ok_json(b, 16, 120) in
  let c2 = sh_hc_eval_livez_http(b, 27 + (u2 & 0)) in
  let u3 = sh_hc_write_hdr200(b, 53, 48, 51) | sh_hc_write_ok_json(b, 16, 116) in
  let c3 = sh_hc_eval_livez_http(b, 27 + (u3 & 0)) in
  let c4 = sh_hc_eval_livez_http(b, 0) in
  let u5 = sh_wb(b, 0, 106) | sh_wb(b, 1, 117) | sh_wb(b, 2, 110) | sh_wb(b, 3, 107) in
  let c5 = sh_hc_eval_livez_http(b, 4 + (u5 & 0)) in
  let u6 = sh_wb(b,0,45)|sh_wb(b,1,45)|sh_wb(b,2,104)|sh_wb(b,3,101)|sh_wb(b,4,97)|sh_wb(b,5,108)|sh_wb(b,6,116)|sh_wb(b,7,104)|sh_wb(b,8,99)|sh_wb(b,9,104)|sh_wb(b,10,101)|sh_wb(b,11,99)|sh_wb(b,12,107)|sh_wb(b,13,120) in
  let f_ok = sh_hc_is_hc_flag(b + (u6 & 0), 13) in
  let f_bad = sh_hc_is_hc_flag(b + (u6 & 0), 14) in
  let ok = (c1 == 0 && c2 == 1 && c3 == 1 && c4 == 3 && c5 == 1 && f_ok == 1 && f_bad == 0) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_CHAT_PROXY_HEALTHCHECK_SELFTEST=PASS cases=6/6\n", 50) in uw & 0) :
            (let uw = sys_write(2, "GS_CHAT_PROXY_HEALTHCHECK_SELFTEST=FAIL\n", 40) in 2 + (uw & 0));

effect(mmap, write, read, close, net_tcp)
/// Performs loopback TCP GET /api/livez on 127.0.0.1:18080 and returns 0/1/3 without restarting.
fn sh_hc_live(mem:int) -> int =
  let sa = mem + 819200 in
  let tv = mem + 819232 in
  let rx = mem + 819264 in
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? (let u = sys_write(2, "status=fail action=restart reason=socket_failed\n", 48) in 3 + (u & 0)) : (
    let ut = sh_hc_set_timeout_2s(tv, fd) in
    let us = sh_hc_set_loopback_18080(sa) in
    let cr = sys_connect(fd, sa + ((ut + us) & 0), 16) in
    cr != 0 ? (let cl = sys_close(fd) in let u = sys_write(2, "status=fail action=restart reason=connect_failed\n", 49) in 3 + ((cl + u) & 0)) : (
      let wr = sys_write(fd, "GET /api/livez HTTP/1.0\r\nHost: 127.0.0.1:18080\r\nConnection: close\r\n\r\n", 69) in
      wr < 0 ? (let cl = sys_close(fd) in let u = sys_write(2, "status=fail action=restart reason=write_failed\n", 47) in 3 + ((cl + u) & 0)) : (
        let n1 = sys_read(fd, rx, 4096) in
        let n2 = (n1 > 0 && n1 < 4096) ? sys_read(fd, rx + n1, 4096 - n1) : 0 in
        let cl = sys_close(fd) in
        let tot = (n1 > 0 ? n1 : 0) + (n2 > 0 ? n2 : 0) in
        let code = sh_hc_eval_livez_http(rx, tot) in
        code == 0 ? (let u = sys_write(1, "status=ok service=gs-chat-proxy endpoint=127.0.0.1:18080/api/livez\n", 67) in (cl + u) & 0) :
        code == 1 ? (let u = sys_write(2, "status=fail action=not_ready reason=invalid_livez\n", 50) in 1 + ((cl + u) & 0)) :
                    (let u = sys_write(2, "status=fail action=restart reason=empty_response\n", 49) in 3 + ((cl + u) & 0))
      )
    )
  );

effect(write)
fn sh_emit_usage(fd:int, rc:int) -> int =
  let u = sys_write(fd, "Usage: gs_subs_health.elf [--selftest | --help | --healthcheck [--dry-run] | --healthcheck-selftest | --file <payload_file> [--min-uris <n>] | <payload_file> [min_uris]]\n", 170) in
  rc + (u & 0);

effect(openat, read, write, close, mmap)
fn sh_run_flag_cli(mem:int, argc:int) -> int =
  let a1l = sh_argv_copy(1, mem + 4096) in
  (sh_is_file_flag(mem + 4096, a1l) == 1) ? (
    (argc != 3 && argc != 5) ? sh_emit_invalid_args() : (
      let pl = sh_argv_copy(2, mem) in
      pl <= 0 ? sh_emit_invalid_args() : (
        argc == 3 ? sh_check_file(mem, 5) : (
          let a3l = sh_argv_copy(3, mem + 4096) in
          sh_is_min_uris_flag(mem + 4096, a3l) == 0 ? sh_emit_invalid_args() : (
            let ml = sh_argv_copy(4, mem + 4096) in
            let mv = sh_parse_min_uris_strict(mem + 4096, ml) in
            mv <= 0 ? sh_emit_invalid_args() : sh_check_file(mem, mv)
          )
        )
      )
    )
  ) :
  (sh_is_min_uris_flag(mem + 4096, a1l) == 1) ? (
    argc != 5 ? sh_emit_invalid_args() : (
      let ml = sh_argv_copy(2, mem + 4096) in
      let mv = sh_parse_min_uris_strict(mem + 4096, ml) in
      mv <= 0 ? sh_emit_invalid_args() : (
        let a3l = sh_argv_copy(3, mem + 4096) in
        sh_is_file_flag(mem + 4096, a3l) == 0 ? sh_emit_invalid_args() : (
          let pl = sh_argv_copy(4, mem) in
          pl <= 0 ? sh_emit_invalid_args() : sh_check_file(mem, mv)
        )
      )
    )
  ) :
  sh_emit_invalid_args();

effect(openat, read, write, close, mmap, net_tcp, exit_group)
fn main() -> int =
  let mem = w27_subh_fx_mmap_rw(1048576) in
  let argc = cli_argc() in
  argc < 2 ? sh_emit_usage(2, 2) : (
    let alen = sh_argv_copy(1, mem) in
    sh_is_help_arg(mem, alen) == 1 ? sh_emit_usage(1, 0) :
    sh_is_selftest_arg(mem, alen) == 1 ? (argc == 2 ? sh_selftest(mem) : sh_emit_invalid_args()) :
    sh_hc_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_hc_selftest(mem) : sh_emit_invalid_args()) :
    sh_hc_is_hc_flag(mem, alen) == 1 ? (
      argc == 2 ? sh_hc_live(mem) : (
        argc == 3 ? (
          let a2l = sh_argv_copy(2, mem + 4096) in
          sh_hc_is_dryrun_flag(mem + 4096, a2l) == 1 ? (let u = sys_write(1, "GS_CHAT_PROXY_HEALTHCHECK_DRYRUN=OK\n", 36) in u & 0) : sh_emit_invalid_args()
        ) : sh_emit_invalid_args()
      )
    ) :
    (sh_cb(mem, 0) == 45) ? sh_run_flag_cli(mem, argc) : (
      argc > 3 ? sh_emit_invalid_args() : (
        argc == 2 ? sh_check_file(mem, 5) : (
          let ml = sh_argv_copy(2, mem + 4096) in
          let mv = sh_parse_min_uris_strict(mem + 4096, ml) in
          mv <= 0 ? sh_emit_invalid_args() : sh_check_file(mem, mv)
        )
      )
    )
  );
