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


// --- server-storage-gc-recovery-retention read-only dry-run port ---

effect(mmap)
fn sh_rr_lit_cid(dst:int) -> int =
  let u0 = sh_wb(dst,0,123)|sh_wb(dst,1,34)|sh_wb(dst,2,99)|sh_wb(dst,3,97)|sh_wb(dst,4,112)|sh_wb(dst,5,115)|sh_wb(dst,6,117)|sh_wb(dst,7,108) in
  let u1 = sh_wb(dst,8,101)|sh_wb(dst,9,95)|sh_wb(dst,10,105)|sh_wb(dst,11,100)|sh_wb(dst,12,34)|sh_wb(dst,13,58) in
  14 + ((u0|u1) & 0);

effect(mmap)
fn sh_rr_lit_rsn(dst:int) -> int =
  let u0 = sh_wb(dst,0,44)|sh_wb(dst,1,34)|sh_wb(dst,2,114)|sh_wb(dst,3,101)|sh_wb(dst,4,97)|sh_wb(dst,5,115)|sh_wb(dst,6,111)|sh_wb(dst,7,110) in
  let u1 = sh_wb(dst,8,34)|sh_wb(dst,9,58)|sh_wb(dst,10,34)|sh_wb(dst,11,115)|sh_wb(dst,12,111)|sh_wb(dst,13,117)|sh_wb(dst,14,114)|sh_wb(dst,15,99) in
  let u2 = sh_wb(dst,16,101)|sh_wb(dst,17,45)|sh_wb(dst,18,97)|sh_wb(dst,19,98)|sh_wb(dst,20,115)|sh_wb(dst,21,101)|sh_wb(dst,22,110)|sh_wb(dst,23,116) in
  let u3 = sh_wb(dst,24,45)|sh_wb(dst,25,119)|sh_wb(dst,26,105)|sh_wb(dst,27,116)|sh_wb(dst,28,104)|sh_wb(dst,29,111)|sh_wb(dst,30,117)|sh_wb(dst,31,116) in
  let u4 = sh_wb(dst,32,45)|sh_wb(dst,33,100)|sh_wb(dst,34,101)|sh_wb(dst,35,108)|sh_wb(dst,36,101)|sh_wb(dst,37,116)|sh_wb(dst,38,105)|sh_wb(dst,39,111) in
  let u5 = sh_wb(dst,40,110)|sh_wb(dst,41,45)|sh_wb(dst,42,97)|sh_wb(dst,43,117)|sh_wb(dst,44,100)|sh_wb(dst,45,105)|sh_wb(dst,46,116)|sh_wb(dst,47,34) in
  let u6 = sh_wb(dst,48,125) in
  49 + ((u0|u1|u2|u3|u4|u5|u6) & 0);

effect(mmap)
fn sh_rr_lit_status(dst:int) -> int =
  let u0 = sh_wb(dst,0,115)|sh_wb(dst,1,116)|sh_wb(dst,2,97)|sh_wb(dst,3,116)|sh_wb(dst,4,117)|sh_wb(dst,5,115) in
  6 + ((u0) & 0);

effect(mmap)
fn sh_rr_lit_manifest(dst:int) -> int =
  let u0 = sh_wb(dst,0,109)|sh_wb(dst,1,97)|sh_wb(dst,2,110)|sh_wb(dst,3,105)|sh_wb(dst,4,102)|sh_wb(dst,5,101)|sh_wb(dst,6,115)|sh_wb(dst,7,116) in
  let u1 = sh_wb(dst,8,46)|sh_wb(dst,9,106)|sh_wb(dst,10,115)|sh_wb(dst,11,111)|sh_wb(dst,12,110) in
  13 + ((u0|u1) & 0);

effect(mmap)
fn sh_rr_lit_hdr(dst:int) -> int =
  let u0 = sh_wb(dst,0,123)|sh_wb(dst,1,34)|sh_wb(dst,2,98)|sh_wb(dst,3,97)|sh_wb(dst,4,99)|sh_wb(dst,5,107)|sh_wb(dst,6,101)|sh_wb(dst,7,110) in
  let u1 = sh_wb(dst,8,100)|sh_wb(dst,9,34)|sh_wb(dst,10,58)|sh_wb(dst,11,34)|sh_wb(dst,12,103)|sh_wb(dst,13,105)|sh_wb(dst,14,116)|sh_wb(dst,15,104) in
  let u2 = sh_wb(dst,16,117)|sh_wb(dst,17,98)|sh_wb(dst,18,34)|sh_wb(dst,19,44)|sh_wb(dst,20,34)|sh_wb(dst,21,109)|sh_wb(dst,22,111)|sh_wb(dst,23,100) in
  let u3 = sh_wb(dst,24,101)|sh_wb(dst,25,34)|sh_wb(dst,26,58)|sh_wb(dst,27,34)|sh_wb(dst,28,100)|sh_wb(dst,29,114)|sh_wb(dst,30,121)|sh_wb(dst,31,45) in
  let u4 = sh_wb(dst,32,114)|sh_wb(dst,33,117)|sh_wb(dst,34,110)|sh_wb(dst,35,34)|sh_wb(dst,36,44)|sh_wb(dst,37,34)|sh_wb(dst,38,101)|sh_wb(dst,39,108) in
  let u5 = sh_wb(dst,40,105)|sh_wb(dst,41,103)|sh_wb(dst,42,105)|sh_wb(dst,43,98)|sh_wb(dst,44,108)|sh_wb(dst,45,101)|sh_wb(dst,46,95)|sh_wb(dst,47,99) in
  let u6 = sh_wb(dst,48,97)|sh_wb(dst,49,112)|sh_wb(dst,50,115)|sh_wb(dst,51,117)|sh_wb(dst,52,108)|sh_wb(dst,53,101)|sh_wb(dst,54,115)|sh_wb(dst,55,34) in
  let u7 = sh_wb(dst,56,58)|sh_wb(dst,57,91) in
  58 + ((u0|u1|u2|u3|u4|u5|u6|u7) & 0);

effect(mmap)
fn sh_rr_lit_mid(dst:int) -> int =
  let u0 = sh_wb(dst,0,93)|sh_wb(dst,1,44)|sh_wb(dst,2,34)|sh_wb(dst,3,100)|sh_wb(dst,4,101)|sh_wb(dst,5,108)|sh_wb(dst,6,101)|sh_wb(dst,7,116) in
  let u1 = sh_wb(dst,8,101)|sh_wb(dst,9,100)|sh_wb(dst,10,95)|sh_wb(dst,11,99)|sh_wb(dst,12,97)|sh_wb(dst,13,112)|sh_wb(dst,14,115)|sh_wb(dst,15,117) in
  let u2 = sh_wb(dst,16,108)|sh_wb(dst,17,101)|sh_wb(dst,18,115)|sh_wb(dst,19,34)|sh_wb(dst,20,58)|sh_wb(dst,21,48)|sh_wb(dst,22,44)|sh_wb(dst,23,34) in
  let u3 = sh_wb(dst,24,98)|sh_wb(dst,25,108)|sh_wb(dst,26,111)|sh_wb(dst,27,99)|sh_wb(dst,28,107)|sh_wb(dst,29,101)|sh_wb(dst,30,100)|sh_wb(dst,31,34) in
  let u4 = sh_wb(dst,32,58)|sh_wb(dst,33,91) in
  34 + ((u0|u1|u2|u3|u4) & 0);

effect(mmap)
fn sh_rr_lit_end(dst:int) -> int =
  let u0 = sh_wb(dst,0,93)|sh_wb(dst,1,125)|sh_wb(dst,2,10) in
  3 + ((u0) & 0);

effect(mmap)
fn sh_rr_lit_t1(dst:int) -> int =
  let u0 = sh_wb(dst,0,50)|sh_wb(dst,1,48)|sh_wb(dst,2,50)|sh_wb(dst,3,48)|sh_wb(dst,4,45)|sh_wb(dst,5,48)|sh_wb(dst,6,49)|sh_wb(dst,7,45) in
  let u1 = sh_wb(dst,8,48)|sh_wb(dst,9,49)|sh_wb(dst,10,84)|sh_wb(dst,11,48)|sh_wb(dst,12,48)|sh_wb(dst,13,58)|sh_wb(dst,14,48)|sh_wb(dst,15,48) in
  let u2 = sh_wb(dst,16,58)|sh_wb(dst,17,48)|sh_wb(dst,18,48)|sh_wb(dst,19,90) in
  20 + ((u0|u1|u2) & 0);

effect(mmap)
fn sh_rr_lit_t2(dst:int) -> int =
  let u0 = sh_wb(dst,0,50)|sh_wb(dst,1,48)|sh_wb(dst,2,50)|sh_wb(dst,3,54)|sh_wb(dst,4,45)|sh_wb(dst,5,49)|sh_wb(dst,6,50)|sh_wb(dst,7,45) in
  let u1 = sh_wb(dst,8,50)|sh_wb(dst,9,55)|sh_wb(dst,10,84)|sh_wb(dst,11,48)|sh_wb(dst,12,48)|sh_wb(dst,13,58)|sh_wb(dst,14,48)|sh_wb(dst,15,48) in
  let u2 = sh_wb(dst,16,58)|sh_wb(dst,17,48)|sh_wb(dst,18,48)|sh_wb(dst,19,90) in
  20 + ((u0|u1|u2) & 0);

effect(mmap)
fn sh_rr_lit_m1(dst:int) -> int =
  let u0 = sh_wb(dst,0,123)|sh_wb(dst,1,34)|sh_wb(dst,2,98)|sh_wb(dst,3,97)|sh_wb(dst,4,99)|sh_wb(dst,5,107)|sh_wb(dst,6,101)|sh_wb(dst,7,110) in
  let u1 = sh_wb(dst,8,100)|sh_wb(dst,9,34)|sh_wb(dst,10,58)|sh_wb(dst,11,34)|sh_wb(dst,12,103)|sh_wb(dst,13,105)|sh_wb(dst,14,116)|sh_wb(dst,15,104) in
  let u2 = sh_wb(dst,16,117)|sh_wb(dst,17,98)|sh_wb(dst,18,34)|sh_wb(dst,19,44)|sh_wb(dst,20,34)|sh_wb(dst,21,99)|sh_wb(dst,22,114)|sh_wb(dst,23,101) in
  let u3 = sh_wb(dst,24,97)|sh_wb(dst,25,116)|sh_wb(dst,26,101)|sh_wb(dst,27,100)|sh_wb(dst,28,95)|sh_wb(dst,29,117)|sh_wb(dst,30,116)|sh_wb(dst,31,99) in
  let u4 = sh_wb(dst,32,34)|sh_wb(dst,33,58)|sh_wb(dst,34,34)|sh_wb(dst,35,50)|sh_wb(dst,36,48)|sh_wb(dst,37,50)|sh_wb(dst,38,48)|sh_wb(dst,39,45) in
  let u5 = sh_wb(dst,40,48)|sh_wb(dst,41,49)|sh_wb(dst,42,45)|sh_wb(dst,43,48)|sh_wb(dst,44,49)|sh_wb(dst,45,84)|sh_wb(dst,46,48)|sh_wb(dst,47,48) in
  let u6 = sh_wb(dst,48,58)|sh_wb(dst,49,48)|sh_wb(dst,50,48)|sh_wb(dst,51,58)|sh_wb(dst,52,48)|sh_wb(dst,53,48)|sh_wb(dst,54,90)|sh_wb(dst,55,34) in
  let u7 = sh_wb(dst,56,44)|sh_wb(dst,57,34)|sh_wb(dst,58,114)|sh_wb(dst,59,101)|sh_wb(dst,60,116)|sh_wb(dst,61,101)|sh_wb(dst,62,110)|sh_wb(dst,63,116) in
  let u8 = sh_wb(dst,64,105)|sh_wb(dst,65,111)|sh_wb(dst,66,110)|sh_wb(dst,67,95)|sh_wb(dst,68,100)|sh_wb(dst,69,97)|sh_wb(dst,70,121)|sh_wb(dst,71,115) in
  let u9 = sh_wb(dst,72,34)|sh_wb(dst,73,58)|sh_wb(dst,74,51)|sh_wb(dst,75,48)|sh_wb(dst,76,44)|sh_wb(dst,77,34)|sh_wb(dst,78,115)|sh_wb(dst,79,111) in
  let u10 = sh_wb(dst,80,117)|sh_wb(dst,81,114)|sh_wb(dst,82,99)|sh_wb(dst,83,101)|sh_wb(dst,84,34)|sh_wb(dst,85,58)|sh_wb(dst,86,34)|sh_wb(dst,87,47) in
  let u11 = sh_wb(dst,88,116)|sh_wb(dst,89,109)|sh_wb(dst,90,112)|sh_wb(dst,91,47)|sh_wb(dst,92,120)|sh_wb(dst,93,34)|sh_wb(dst,94,125) in
  95 + ((u0|u1|u2|u3|u4|u5|u6|u7|u8|u9|u10|u11) & 0);

effect(mmap)
fn sh_rr_lit_st_ok(dst:int) -> int =
  let u0 = sh_wb(dst,0,99)|sh_wb(dst,1,97)|sh_wb(dst,2,110)|sh_wb(dst,3,97)|sh_wb(dst,4,114)|sh_wb(dst,5,121)|sh_wb(dst,6,45)|sh_wb(dst,7,118) in
  let u1 = sh_wb(dst,8,101)|sh_wb(dst,9,114)|sh_wb(dst,10,105)|sh_wb(dst,11,102)|sh_wb(dst,12,105)|sh_wb(dst,13,101)|sh_wb(dst,14,100)|sh_wb(dst,15,10) in
  16 + ((u0|u1) & 0);

effect(mmap)
fn sh_rr_lit_st_bad(dst:int) -> int =
  let u0 = sh_wb(dst,0,112)|sh_wb(dst,1,101)|sh_wb(dst,2,110)|sh_wb(dst,3,100)|sh_wb(dst,4,105)|sh_wb(dst,5,110)|sh_wb(dst,6,103)|sh_wb(dst,7,10) in
  8 + ((u0) & 0);

effect(mmap)
fn sh_rr_lit_f1(dst:int) -> int =
  let u0 = sh_wb(dst,0,45)|sh_wb(dst,1,45)|sh_wb(dst,2,114)|sh_wb(dst,3,101)|sh_wb(dst,4,99)|sh_wb(dst,5,111)|sh_wb(dst,6,118)|sh_wb(dst,7,101) in
  let u1 = sh_wb(dst,8,114)|sh_wb(dst,9,121)|sh_wb(dst,10,45)|sh_wb(dst,11,114)|sh_wb(dst,12,101)|sh_wb(dst,13,116)|sh_wb(dst,14,101)|sh_wb(dst,15,110) in
  let u2 = sh_wb(dst,16,116)|sh_wb(dst,17,105)|sh_wb(dst,18,111)|sh_wb(dst,19,110)|sh_wb(dst,20,120) in
  21 + ((u0|u1|u2) & 0);

effect(mmap)
fn sh_rr_lit_f2(dst:int) -> int =
  let u0 = sh_wb(dst,0,45)|sh_wb(dst,1,45)|sh_wb(dst,2,114)|sh_wb(dst,3,101)|sh_wb(dst,4,99)|sh_wb(dst,5,111)|sh_wb(dst,6,118)|sh_wb(dst,7,101) in
  let u1 = sh_wb(dst,8,114)|sh_wb(dst,9,121)|sh_wb(dst,10,45)|sh_wb(dst,11,114)|sh_wb(dst,12,101)|sh_wb(dst,13,116)|sh_wb(dst,14,101)|sh_wb(dst,15,110) in
  let u2 = sh_wb(dst,16,116)|sh_wb(dst,17,105)|sh_wb(dst,18,111)|sh_wb(dst,19,110)|sh_wb(dst,20,45)|sh_wb(dst,21,115)|sh_wb(dst,22,101)|sh_wb(dst,23,108) in
  let u3 = sh_wb(dst,24,102)|sh_wb(dst,25,116)|sh_wb(dst,26,101)|sh_wb(dst,27,115)|sh_wb(dst,28,116)|sh_wb(dst,29,120) in
  30 + ((u0|u1|u2|u3) & 0);


effect(mmap)
/// Checks exact NUL-bounded byte-for-byte match against "--recovery-retention" (len 20).
fn sh_rr_is_flag(b:int, n:int) -> int =
  n == 20 &&
  sh_cb(b, 0) == 45 && sh_cb(b, 1) == 45 && sh_cb(b, 2) == 114 && sh_cb(b, 3) == 101 &&
  sh_cb(b, 4) == 99 && sh_cb(b, 5) == 111 && sh_cb(b, 6) == 118 && sh_cb(b, 7) == 101 &&
  sh_cb(b, 8) == 114 && sh_cb(b, 9) == 121 && sh_cb(b, 10) == 45 && sh_cb(b, 11) == 114 &&
  sh_cb(b, 12) == 101 && sh_cb(b, 13) == 116 && sh_cb(b, 14) == 101 && sh_cb(b, 15) == 110 &&
  sh_cb(b, 16) == 116 && sh_cb(b, 17) == 105 && sh_cb(b, 18) == 111 && sh_cb(b, 19) == 110 ? 1 : 0;

effect(mmap)
/// Checks exact NUL-bounded match against "--recovery-retention-selftest" (len 29).
fn sh_rr_is_selftest_flag(b:int, n:int) -> int =
  n == 29 && sh_rr_is_flag(b, 20) == 1 &&
  sh_cb(b, 20) == 45 && sh_cb(b, 21) == 115 && sh_cb(b, 22) == 101 && sh_cb(b, 23) == 108 &&
  sh_cb(b, 24) == 102 && sh_cb(b, 25) == 116 && sh_cb(b, 26) == 101 && sh_cb(b, 27) == 115 &&
  sh_cb(b, 28) == 116 ? 1 : 0;

effect(mmap)
/// Checks exact NUL-bounded match against "--check-dir" (len 11).
fn sh_rr_is_check_dir_flag(b:int, n:int) -> int =
  n == 11 &&
  sh_cb(b, 0) == 45 && sh_cb(b, 1) == 45 && sh_cb(b, 2) == 99 && sh_cb(b, 3) == 104 &&
  sh_cb(b, 4) == 101 && sh_cb(b, 5) == 99 && sh_cb(b, 6) == 107 && sh_cb(b, 7) == 45 &&
  sh_cb(b, 8) == 100 && sh_cb(b, 9) == 105 && sh_cb(b, 10) == 114 ? 1 : 0;

effect(write)
/// Emits fail-closed invalid-args diagnostic on stderr and returns rc=64.
fn sh_rr_bad_args() -> int =
  let u = sys_write(2, "ERR recovery-retention: invalid arguments (expected [--dry-run] [--check-dir <dir>])\n", 85) in
  64 + (u & 0);

effect(mmap)
/// Computes days since 1970-01-01 using Gregorian civil calendar (Howard Hinnant algorithm).
fn sh_rr_days_from_civil(y0:int, m:int, d:int) -> int =
  let y = m <= 2 ? (y0 - 1) : y0 in
  let era = y >= 0 ? (y / 400) : ((y - 399) / 400) in
  let yoe = y - era * 400 in
  let mp = m > 2 ? (m - 3) : (m + 9) in
  let doy = (153 * mp + 2) / 5 + d - 1 in
  let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468;

effect(mmap)
/// Reads an ASCII decimal digit at b[i] or returns -1.
fn sh_rr_dig(b:int, i:int, n:int) -> int =
  i >= n ? (0 - 1) : (let c = sh_cb(b, i) in (c >= 48 && c <= 57) ? (c - 48) : (0 - 1));

effect(mmap)
/// Parses 2 ASCII decimal digits at b[i..i+2), returning -1 on error.
fn sh_rr_p2(b:int, i:int, n:int) -> int =
  let a = sh_rr_dig(b, i, n) in
  let c = sh_rr_dig(b, i + 1, n) in
  (a < 0 || c < 0) ? (0 - 1) : (a * 10 + c);

effect(mmap)
/// Parses 4 ASCII decimal digits at b[i..i+4), returning -1 on error.
fn sh_rr_p4(b:int, i:int, n:int) -> int =
  let hi = sh_rr_p2(b, i, n) in
  let lo = sh_rr_p2(b, i + 2, n) in
  (hi < 0 || lo < 0) ? (0 - 1) : (hi * 100 + lo);

effect(mmap)
/// Parses ISO-8601 UTC timestamp "YYYY-MM-DDTHH:MM:SS..." to Unix seconds, or -1 if invalid.
fn sh_rr_parse_iso_utc(b:int, n:int) -> int =
  n < 19 ? (0 - 1) : (
    (sh_cb(b, 4) != 45 || sh_cb(b, 7) != 45 || (sh_cb(b, 10) != 84 && sh_cb(b, 10) != 32) || sh_cb(b, 13) != 58 || sh_cb(b, 16) != 58) ? (0 - 1) : (
      let y = sh_rr_p4(b, 0, n) in
      let mo = sh_rr_p2(b, 5, n) in
      let d = sh_rr_p2(b, 8, n) in
      let hh = sh_rr_p2(b, 11, n) in
      let mm = sh_rr_p2(b, 14, n) in
      let ss = sh_rr_p2(b, 17, n) in
      (y < 1970 || mo < 1 || mo > 12 || d < 1 || d > 31 || hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) ? (0 - 1) : (
        sh_rr_days_from_civil(y, mo, d) * 86400 + hh * 3600 + mm * 60 + ss
      )
    )
  );

effect(mmap)
/// Appends one byte to dst[off] if off < cap, returning new off.
fn sh_rr_append_ch(dst:int, off:int, cap:int, ch:int) -> int =
  off < cap ? (let _u = sh_wb(dst, off, ch) in off + 1 + (_u & 0)) : off;

effect(mmap)
fn sh_rr_copy_step(i:int, k:int, dst:int, src:int, n:int) -> int =
  i >= n ? i : (let _u = sh_wb(dst, i, sh_cb(src, i)) in i + 1 + (_u & 0));

effect(mmap)
/// Copies len bytes from src[0..len) to dst[off..off+len), bounded by cap, returning new off.
fn sh_rr_append_bytes(dst:int, off:int, cap:int, src:int, len:int) -> int =
  let rem = cap - off in
  let n = rem <= 0 ? 0 : (len < rem ? len : rem) in
  off + iterate(sh_rr_copy_step, n + 1, 0, dst + off, src, n);

effect(mmap)
fn sh_rr_json_str_step(acc:int, k:int, dst:int, cap:int, src:int, len:int) -> int =
  let i = acc >> 32 in
  let cur = acc & 4294967295 in
  (i >= len || cur + 2 >= cap) ? acc : (
    let c = sh_cb(src, i) in
    let nc = (c == 34 || c == 92) ? sh_rr_append_ch(dst, sh_rr_append_ch(dst, cur, cap, 92), cap, c) :
             (c < 32 ? cur : sh_rr_append_ch(dst, cur, cap, c)) in
    ((i + 1) << 32) | nc
  );

effect(mmap)
/// Appends a JSON-escaped ASCII string (quotes included) to dst[off..cap).
fn sh_rr_append_json_str(dst:int, off:int, cap:int, src:int, len:int) -> int =
  let c0 = sh_rr_append_ch(dst, off, cap, 34) in
  let acc = iterate(sh_rr_json_str_step, len + 1, c0, dst, cap, src, len) in
  sh_rr_append_ch(dst, acc & 4294967295, cap, 34);

effect(mmap)
fn sh_rr_eq_step(acc:int, k:int, buf:int, pos:int, lit:int, klen:int) -> int =
  let i = acc >> 1 in
  let ok = acc & 1 in
  (ok == 0 || i >= klen) ? acc : (
    let nok = sh_cb(buf, pos + i) == sh_cb(lit, i) ? 1 : 0 in
    ((i + 1) << 1) | nok
  );

effect(mmap)
/// Checks if buf[pos..pos+klen) equals lit[0..klen).
fn sh_rr_eq_at(buf:int, pos:int, n:int, lit:int, klen:int) -> int =
  pos + klen > n ? 0 : (iterate(sh_rr_eq_step, klen + 1, 1, buf, pos, lit, klen) & 1);

effect(mmap)
fn sh_rr_ws_step(i:int, k:int, buf:int, n:int) -> int =
  i >= n ? i : (sh_is_ws(sh_cb(buf, i)) == 1 ? i + 1 : i);

effect(mmap)
/// Skips ASCII JSON whitespace starting at pos in buf[0..n).
fn sh_rr_skip_ws(buf:int, pos:int, n:int) -> int =
  iterate(sh_rr_ws_step, n - pos + 1, pos, buf, n);

effect(mmap)
fn sh_rr_find_key_step(acc:int, k:int, buf:int, n:int, lit:int, klen:int) -> int =
  let found = acc >> 32 in
  let i = acc & 4294967295 in
  (found != 0 || i >= n) ? acc : (
    let m = (sh_cb(buf, i) == 34 && sh_rr_eq_at(buf, i + 1, n, lit, klen) == 1 && i + 1 + klen < n && sh_cb(buf, i + 1 + klen) == 34) ? 1 : 0 in
    let after = m == 1 ? sh_rr_skip_ws(buf, i + 2 + klen, n) : 0 in
    let hc = (m == 1 && after < n && sh_cb(buf, after) == 58) ? 1 : 0 in
    let vp = hc == 1 ? sh_rr_skip_ws(buf, after + 1, n) : 0 in
    hc == 1 ? (((vp + 1) << 32) | i) : (i + 1)
  );

effect(mmap)
/// Finds JSON object key matching lit[0..klen), returns index after ':' and whitespace, or -1.
fn sh_rr_find_json_key(buf:int, n:int, lit:int, klen:int) -> int =
  let res = iterate(sh_rr_find_key_step, n + 1, 0, buf, n, lit, klen) >> 32 in
  res == 0 ? (0 - 1) : (res - 1);

effect(mmap)
fn sh_rr_get_str_step(acc:int, k:int, buf:int, n:int, out:int, out_cap:int) -> int =
  let done = (acc >> 48) & 1 in
  let i = (acc >> 24) & 16777215 in
  let o = acc & 16777215 in
  (done == 1 || i >= n) ? acc : (
    let c = sh_cb(buf, i) in
    c == 34 ? ((1 << 48) | (i << 24) | o) : (
      let is_bs = (c == 92 && i + 1 < n) ? 1 : 0 in
      let ch = is_bs == 1 ? sh_cb(buf, i + 1) : c in
      let o2 = o < out_cap ? (let _u = sh_wb(out, o, ch) in o + 1 + (_u & 0)) : o in
      ((i + (is_bs == 1 ? 2 : 1)) << 24) | o2
    )
  );

effect(mmap)
/// Extracts JSON string value for key lit[0..klen) into out[0..out_cap), returns length or -1.
fn sh_rr_json_get_str(buf:int, n:int, lit:int, klen:int, out:int, out_cap:int) -> int =
  let vp = sh_rr_find_json_key(buf, n, lit, klen) in
  (vp < 0 || vp >= n || sh_cb(buf, vp) != 34) ? (0 - 1) : (
    let acc = iterate(sh_rr_get_str_step, n - vp + 1, (vp + 1) << 24, buf, n, out, out_cap) in
    ((acc >> 48) & 1) == 1 ? (acc & 16777215) : (0 - 1)
  );

effect(mmap)
fn sh_rr_get_int_step(acc:int, k:int, buf:int, n:int) -> int =
  let i = acc >> 48 in
  let dig = (acc >> 40) & 255 in
  let val = acc & 1099511627775 in
  (i >= n || dig >= 12) ? acc : (
    let c = sh_cb(buf, i) in
    (c >= 48 && c <= 57) ? (((i + 1) << 48) | ((dig + 1) << 40) | (val * 10 + (c - 48))) : acc
  );

effect(mmap)
/// Extracts non-negative JSON integer value for key lit[0..klen), or -1 if missing/invalid.
fn sh_rr_json_get_int(buf:int, n:int, lit:int, klen:int) -> int =
  let vp = sh_rr_find_json_key(buf, n, lit, klen) in
  (vp < 0 || vp >= n) ? (0 - 1) : (
    let acc = iterate(sh_rr_get_int_step, 16, vp << 48, buf, n) in
    ((acc >> 40) & 255) > 0 ? (acc & 1099511627775) : (0 - 1)
  );

effect(mmap)
fn sh_rr_trim_step(n:int, k:int, buf:int) -> int =
  n <= 0 ? 0 : (sh_is_ws(sh_cb(buf, n - 1)) == 1 ? n - 1 : n);

effect(mmap)
/// Checks trimmed status string against verified | canary-verified | recovery-only-verified.
fn sh_rr_status_ok(buf:int, n0:int) -> int =
  let n = iterate(sh_rr_trim_step, n0 + 1, n0, buf) in
  let v1 = n == 8 && sh_cb(buf,0)==118 && sh_cb(buf,1)==101 && sh_cb(buf,2)==114 && sh_cb(buf,3)==105 && sh_cb(buf,4)==102 && sh_cb(buf,5)==105 && sh_cb(buf,6)==101 && sh_cb(buf,7)==100 ? 1 : 0 in
  let v2 = n == 15 && sh_cb(buf,0)==99 && sh_cb(buf,1)==97 && sh_cb(buf,2)==110 && sh_cb(buf,3)==97 && sh_cb(buf,4)==114 && sh_cb(buf,5)==121 && sh_cb(buf,6)==45 && sh_cb(buf,7)==118 && sh_cb(buf,8)==101 && sh_cb(buf,9)==114 && sh_cb(buf,10)==105 && sh_cb(buf,11)==102 && sh_cb(buf,12)==105 && sh_cb(buf,13)==101 && sh_cb(buf,14)==100 ? 1 : 0 in
  let v3 = n == 22 && sh_cb(buf,0)==114 && sh_cb(buf,1)==101 && sh_cb(buf,2)==99 && sh_cb(buf,3)==111 && sh_cb(buf,4)==118 && sh_cb(buf,5)==101 && sh_cb(buf,6)==114 && sh_cb(buf,7)==121 && sh_cb(buf,8)==45 && sh_cb(buf,9)==111 && sh_cb(buf,10)==110 && sh_cb(buf,11)==108 && sh_cb(buf,12)==121 && sh_cb(buf,13)==45 && sh_cb(buf,14)==118 && sh_cb(buf,15)==101 && sh_cb(buf,16)==114 && sh_cb(buf,17)==105 && sh_cb(buf,18)==102 && sh_cb(buf,19)==105 && sh_cb(buf,20)==101 && sh_cb(buf,21)==100 ? 1 : 0 in
  (v1 == 1 || v2 == 1 || v3 == 1) ? 1 : 0;

effect(mmap)
/// Checks whether extracted backend string equals "github".
fn sh_rr_is_github(buf:int, n:int) -> int =
  n == 6 && sh_cb(buf,0)==103 && sh_cb(buf,1)==105 && sh_cb(buf,2)==116 && sh_cb(buf,3)==104 && sh_cb(buf,4)==117 && sh_cb(buf,5)==98 ? 1 : 0;

effect(mmap)
/// Writes ASCII literal "backend" (7 B) at dst.
fn sh_rr_put_k_backend(dst:int) -> int =
  let u = sh_wb(dst,0,98)|sh_wb(dst,1,97)|sh_wb(dst,2,99)|sh_wb(dst,3,107)|sh_wb(dst,4,101)|sh_wb(dst,5,110)|sh_wb(dst,6,100) in 7 + (u & 0);

effect(mmap)
/// Writes ASCII literal "created_utc" (11 B) at dst.
fn sh_rr_put_k_created(dst:int) -> int =
  let u = sh_wb(dst,0,99)|sh_wb(dst,1,114)|sh_wb(dst,2,101)|sh_wb(dst,3,97)|sh_wb(dst,4,116)|sh_wb(dst,5,101)|sh_wb(dst,6,100)|sh_wb(dst,7,95)|sh_wb(dst,8,117)|sh_wb(dst,9,116)|sh_wb(dst,10,99) in 11 + (u & 0);

effect(mmap)
/// Writes ASCII literal "retention_days" (14 B) at dst.
fn sh_rr_put_k_retdays(dst:int) -> int =
  let u = sh_wb(dst,0,114)|sh_wb(dst,1,101)|sh_wb(dst,2,116)|sh_wb(dst,3,101)|sh_wb(dst,4,110)|sh_wb(dst,5,116)|sh_wb(dst,6,105)|sh_wb(dst,7,111)|sh_wb(dst,8,110)|sh_wb(dst,9,95)|sh_wb(dst,10,100)|sh_wb(dst,11,97)|sh_wb(dst,12,121)|sh_wb(dst,13,115) in 14 + (u & 0);

effect(mmap)
/// Writes ASCII literal "source" (6 B) at dst.
fn sh_rr_put_k_source(dst:int) -> int =
  let u = sh_wb(dst,0,115)|sh_wb(dst,1,111)|sh_wb(dst,2,117)|sh_wb(dst,3,114)|sh_wb(dst,4,99)|sh_wb(dst,5,101) in 6 + (u & 0);

effect(mmap)
/// Writes default capsules path "/var/lib/server-storage-gc/recovery/capsules" (44 B) + NUL.
fn sh_rr_write_default_dir(dst:int) -> int =
  let u1 = sh_wb(dst,0,47)|sh_wb(dst,1,118)|sh_wb(dst,2,97)|sh_wb(dst,3,114)|sh_wb(dst,4,47)|sh_wb(dst,5,108)|sh_wb(dst,6,105)|sh_wb(dst,7,98)|sh_wb(dst,8,47) in
  let u2 = sh_wb(dst,9,115)|sh_wb(dst,10,101)|sh_wb(dst,11,114)|sh_wb(dst,12,118)|sh_wb(dst,13,101)|sh_wb(dst,14,114)|sh_wb(dst,15,45)|sh_wb(dst,16,115)|sh_wb(dst,17,116)|sh_wb(dst,18,111)|sh_wb(dst,19,114)|sh_wb(dst,20,97)|sh_wb(dst,21,103)|sh_wb(dst,22,101)|sh_wb(dst,23,45)|sh_wb(dst,24,103)|sh_wb(dst,25,99)|sh_wb(dst,26,47) in
  let u3 = sh_wb(dst,27,114)|sh_wb(dst,28,101)|sh_wb(dst,29,99)|sh_wb(dst,30,111)|sh_wb(dst,31,118)|sh_wb(dst,32,101)|sh_wb(dst,33,114)|sh_wb(dst,34,121)|sh_wb(dst,35,47)|sh_wb(dst,36,99)|sh_wb(dst,37,97)|sh_wb(dst,38,112)|sh_wb(dst,39,115)|sh_wb(dst,40,117)|sh_wb(dst,41,108)|sh_wb(dst,42,101)|sh_wb(dst,43,115)|sh_wb(dst,44,0) in
  44 + ((u1 | u2 | u3) & 0);

effect(openat, read, close, mmap)
/// Reads up to cap bytes of file path (NUL-terminated) into buf, returns bytes read or -1.
fn sh_rr_read_file(path:int, buf:int, cap:int) -> int =
  let fd = w27_subh_fx_open_ro(path) in
  fd < 0 ? (0 - 1) : (
    let n = w27_subh_fx_read(fd, buf, cap) in
    let _cl = w27_subh_fx_close(fd) in
    n < 0 ? (0 - 1) : n + (_cl & 0)
  );

effect(mmap)
/// Builds "<dir>/<name>/<suffix>\0" in dst (bounded to 1535 B), returns len or -1.
fn sh_rr_join_path(dst:int, dir:int, dlen:int, name:int, nlen:int, sfx:int, slen:int) -> int =
  dlen + 1 + nlen + 1 + slen >= 1535 ? (0 - 1) : (
    let c1 = sh_rr_append_bytes(dst, 0, 1535, dir, dlen) in
    let c2 = sh_rr_append_ch(dst, c1, 1535, 47) in
    let c3 = sh_rr_append_bytes(dst, c2, 1535, name, nlen) in
    let c4 = sh_rr_append_ch(dst, c3, 1535, 47) in
    let c5 = sh_rr_append_bytes(dst, c4, 1535, sfx, slen) in
    let _z = sh_wb(dst, c5, 0) in
    c5 + (_z & 0)
  );

effect(mmap)
/// Records an eligible capsule id into elig_buf (state+0 len, state+8 count).
fn sh_rr_add_elig(mem:int, id:int, idlen:int) -> int =
  let st = mem + 946464 in
  let eb = mem + 880928 in
  let elen = sh_get(st, 0) in
  let ecnt = sh_get(st, 8) in
  let c1 = ecnt > 0 ? sh_rr_append_ch(eb, elen, 32700, 44) : elen in
  let c2 = sh_rr_append_json_str(eb, c1, 32700, id, idlen) in
  let _a = sh_set(st, 0, c2) in
  let _b = sh_set(st, 8, ecnt + 1) in
  (_a | _b) & 0;

effect(mmap)
/// Records a blocked capsule id with reason "source-absent-without-deletion-audit".
fn sh_rr_add_blocked(mem:int, id:int, idlen:int) -> int =
  let st = mem + 946464 in
  let bb = mem + 913696 in
  let blen = sh_get(st, 16) in
  let bcnt = sh_get(st, 24) in
  let c1 = bcnt > 0 ? sh_rr_append_ch(bb, blen, 32700, 44) : blen in
  let p1 = mem + 946528 in
  let _u1 = sh_rr_lit_cid(p1) in
  let c2 = sh_rr_append_bytes(bb, c1, 32700, p1, 14) in
  let c3 = sh_rr_append_json_str(bb, c2, 32700, id, idlen) in
  let _u2 = sh_rr_lit_rsn(p1) in
  let c4 = sh_rr_append_bytes(bb, c3, 32700, p1, 49) in
  let _a = sh_set(st, 16, c4) in
  let _b = sh_set(st, 24, bcnt + 1) in
  (_a | _b | _u1 | _u2) & 0;

effect(openat, read, close, mmap)
/// Evaluates a single capsule directory entry against retention rules (read-only).
fn sh_rr_eval_entry(mem:int, dlen:int, name:int, nlen:int) -> int =
  let dir = mem + 868352 in
  let p2 = mem + 869376 in
  let sbuf = mem + 870912 in
  let mbuf = mem + 871168 in
  let srcbuf = mem + 879360 in
  let vbuf = mem + 880384 in
  let kbuf = mem + 880512 in
  let statbuf = mem + 880640 in
  let st = mem + 946464 in
  let now_sec = sh_get(st, 32) in
  let _slk = sh_rr_lit_status(kbuf) in
  let sl = sh_rr_join_path(p2, dir, dlen, name, nlen, kbuf, _slk) in
  sl < 0 ? 0 : (
    let sn = sh_rr_read_file(p2, sbuf, 127) in
    (sn <= 0 || sh_rr_status_ok(sbuf, sn) == 0) ? 0 : (
      let _mlk = sh_rr_lit_manifest(kbuf) in
      let ml = sh_rr_join_path(p2, dir, dlen, name, nlen, kbuf, _mlk) in
      ml < 0 ? 0 : (
        let mn = sh_rr_read_file(p2, mbuf, 8191) in
        mn <= 0 ? 0 : (
          let kl1 = sh_rr_put_k_backend(kbuf) in
          let bl = sh_rr_json_get_str(mbuf, mn, kbuf, kl1, vbuf, 64) in
          (bl <= 0 || sh_rr_is_github(vbuf, bl) == 0) ? 0 : (
            let kl2 = sh_rr_put_k_created(kbuf) in
            let cl = sh_rr_json_get_str(mbuf, mn, kbuf, kl2, vbuf, 64) in
            let created = cl > 0 ? sh_rr_parse_iso_utc(vbuf, cl) : (0 - 1) in
            let kl3 = sh_rr_put_k_retdays(kbuf) in
            let rdays = sh_rr_json_get_int(mbuf, mn, kbuf, kl3) in
            (created < 0 || rdays < 0) ? 0 : (
              let expires = created + rdays * 86400 in
              now_sec < expires ? 0 : (
                let kl4 = sh_rr_put_k_source(kbuf) in
                let srcl = sh_rr_json_get_str(mbuf, mn, kbuf, kl4, srcbuf, 1020) in
                let src_ok = (srcl > 0 && sh_cb(srcbuf, 0) == 47) ? 1 : 0 in
                let _z = src_ok == 1 ? sh_wb(srcbuf, srcl, 0) : sh_wb(srcbuf, 0, 0) in
                let lr = src_ok == 1 ? sys_lstat(srcbuf + (_z & 0), statbuf) : (0 - 1) in
                lr == 0 ? sh_rr_add_elig(mem, name, nlen) : sh_rr_add_blocked(mem, name, nlen)
              )
            )
          )
        )
      )
    )
  );

effect(mmap)
fn sh_rr_cstr_step(i:int, k:int, p:int, cap:int) -> int =
  (i >= cap || sh_cb(p, i) == 0) ? i : i + 1;

effect(mmap)
/// Returns NUL-terminated length of C string at p, capped at cap.
fn sh_rr_cstr_len(p:int, cap:int) -> int =
  iterate(sh_rr_cstr_step, cap + 1, 0, p, cap);

effect(openat, read, close, mmap)
fn sh_rr_dent_step(pos:int, k:int, mem:int, dlen:int, dents:int, nr:int) -> int =
  pos + 19 > nr ? nr : (
    let reclen = sh_cb(dents, pos + 16) | (sh_cb(dents, pos + 17) << 8) in
    (reclen < 19 || pos + reclen > nr) ? nr : (
      let np = dents + pos + 19 in
      let nlen = sh_rr_cstr_len(np, reclen - 19) in
      let skip = (nlen == 0 || (nlen == 1 && sh_cb(np, 0) == 46) || (nlen == 2 && sh_cb(np, 0) == 46 && sh_cb(np, 1) == 46)) ? 1 : 0 in
      let _ev = skip == 0 ? sh_rr_eval_entry(mem, dlen, np, nlen) : 0 in
      pos + reclen + (_ev & 0)
    )
  );

effect(openat, read, close, mmap)
fn sh_rr_batch_step(done:int, k:int, mem:int, fd:int, dlen:int) -> int =
  done == 1 ? 1 : (
    let dents = mem + 851968 in
    let nr = sys_getdents64(fd, dents, 16384) in
    nr <= 0 ? 1 : (
      let _p = iterate(sh_rr_dent_step, 512, 0, mem, dlen, dents, nr) in
      (_p & 0)
    )
  );

effect(openat, read, write, close, mmap)
/// Runs read-only recovery retention dry-run scan over <dir> (default /var/lib/server-storage-gc/recovery/capsules).
fn sh_rr_scan_dir(mem:int, dlen:int) -> int =
  let dir = mem + 868352 in
  let tv = mem + 880896 in
  let st = mem + 946464 in
  let out = mem + 946528 in
  let _z0 = sh_set(st, 0, 0) | sh_set(st, 8, 0) | sh_set(st, 16, 0) | sh_set(st, 24, 0) in
  let _ct = sys_clock_gettime(0, tv) in
  let now_sec = sh_get(tv, 0) in
  let _z1 = sh_set(st, 32, now_sec) in
  let fd = w27_subh_fx_open_ro(dir) in
  fd < 0 ? (
    let u = sys_write(2, "ERR recovery-retention: cannot open capsules directory\n", 55) in
    75 + ((u + _z0 + _ct + _z1) & 0)
  ) : (
    let _b = iterate(sh_rr_batch_step, 256, 0, mem, fd, dlen) in
    let _cl = w27_subh_fx_close(fd) in
    let elen = sh_get(st, 0) in
    let blen = sh_get(st, 16) in
    let _hl = sh_rr_lit_hdr(mem + 871168) in
    let o1 = sh_rr_append_bytes(out, 0, 65000, mem + 871168, _hl) in
    let o2 = sh_rr_append_bytes(out, o1, 65000, mem + 880928, elen) in
    let _ml = sh_rr_lit_mid(mem + 871168) in
    let o3 = sh_rr_append_bytes(out, o2, 65000, mem + 871168, _ml) in
    let o4 = sh_rr_append_bytes(out, o3, 65000, mem + 913696, blen) in
    let _el = sh_rr_lit_end(mem + 871168) in
    let o5 = sh_rr_append_bytes(out, o4, 65000, mem + 871168, _el) in
    let uw = sys_write(1, out, o5) in
    (_b + _cl + uw + _z0 + _ct + _z1) & 0
  );

effect(mmap)
fn sh_rr_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 48) & 1 in
  let idx = (acc >> 24) & 65535 in
  let dlen = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let dir = mem + 868352 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (((idx + 1) << 24) | dlen) : (
      sh_rr_is_check_dir_flag(tmp, al) == 1 ? (
        idx + 1 >= argc ? ((1 << 48) | (idx << 24) | dlen) : (
          let pl = sh_argv_copy(idx + 1, dir) in
          (pl <= 0 || pl >= 1020) ? ((1 << 48) | (idx << 24) | dlen) : (
            let _z = sh_wb(dir, pl, 0) in
            ((idx + 2) << 24) | (pl + (_z & 0))
          )
        )
      ) : ((1 << 48) | (idx << 24) | dlen)
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --recovery-retention [--dry-run] [--check-dir <dir>] strictly (fail-closed rc=64).
fn sh_rr_cli(mem:int, argc:int) -> int =
  let dir = mem + 868352 in
  let dlen0 = sh_rr_write_default_dir(dir) in
  let acc = iterate(sh_rr_cli_step, 16, (2 << 24) | dlen0, mem, argc) in
  (((acc >> 48) & 1) == 1 || ((acc >> 24) & 65535) < argc) ? sh_rr_bad_args() : sh_rr_scan_dir(mem, acc & 65535);

effect(mmap, write)
/// Runs 6 offline self-tests for ISO-8601 UTC parsing, JSON extraction, status allowlist, expiry math, and CLI flags.
fn sh_rr_selftest(mem:int) -> int =
  let b = mem + 871168 in
  let k = mem + 880512 in
  let v = mem + 880384 in
  let _u1 = sh_rr_lit_t1(b) in
  let t1 = sh_rr_parse_iso_utc(b, 20) in
  let _u2 = sh_rr_lit_t2(b) in
  let t2 = sh_rr_parse_iso_utc(b, 20) in
  let c1 = (t1 == 1577836800 && t2 == 1798329600) ? 1 : 0 in
  let _u3 = sh_rr_lit_m1(b) in
  let kl1 = sh_rr_put_k_backend(k) in
  let bl = sh_rr_json_get_str(b, 96, k, kl1, v, 64) in
  let c2 = (bl == 6 && sh_rr_is_github(v, bl) == 1) ? 1 : 0 in
  let kl3 = sh_rr_put_k_retdays(k) in
  let rd = sh_rr_json_get_int(b, 96, k, kl3) in
  let c3 = (rd == 30 && t2 >= t1 + rd * 86400 && t1 < t1 + rd * 86400) ? 1 : 0 in
  let _u4 = sh_rr_lit_st_ok(b) in
  let _u5 = sh_rr_lit_st_bad(v) in
  let c4 = (sh_rr_status_ok(b, 16) == 1 && sh_rr_status_ok(v, 8) == 0) ? 1 : 0 in
  let _u6 = sh_rr_lit_f1(b) in
  let c5 = (sh_rr_is_flag(b, 20) == 1 && sh_rr_is_flag(b, 21) == 0) ? 1 : 0 in
  let _u7 = sh_rr_lit_f2(b) in
  let c6 = (sh_rr_is_selftest_flag(b, 29) == 1 && sh_rr_is_selftest_flag(b, 30) == 0) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_RECOVERY_RETENTION_SELFTEST=PASS cases=6/6\n", 46) in uw & 0) :
            (let uw = sys_write(2, "GS_RECOVERY_RETENTION_SELFTEST=FAIL\n", 36) in 2 + (uw & 0));


// --- server-storage-gc-recovery-canary read-only preflight port ---

effect(mmap)
fn sh_rc_lit_def_key(dst:int) -> int =
  let u0 = sh_wb(dst,0,47)|sh_wb(dst,1,101)|sh_wb(dst,2,116)|sh_wb(dst,3,99)|sh_wb(dst,4,47)|sh_wb(dst,5,115)|sh_wb(dst,6,101)|sh_wb(dst,7,114) in
  let u1 = sh_wb(dst,8,118)|sh_wb(dst,9,101)|sh_wb(dst,10,114)|sh_wb(dst,11,45)|sh_wb(dst,12,115)|sh_wb(dst,13,116)|sh_wb(dst,14,111)|sh_wb(dst,15,114) in
  let u2 = sh_wb(dst,16,97)|sh_wb(dst,17,103)|sh_wb(dst,18,101)|sh_wb(dst,19,45)|sh_wb(dst,20,103)|sh_wb(dst,21,99)|sh_wb(dst,22,47)|sh_wb(dst,23,114) in
  let u3 = sh_wb(dst,24,101)|sh_wb(dst,25,99)|sh_wb(dst,26,111)|sh_wb(dst,27,118)|sh_wb(dst,28,101)|sh_wb(dst,29,114)|sh_wb(dst,30,121)|sh_wb(dst,31,46) in
  let u4 = sh_wb(dst,32,107)|sh_wb(dst,33,101)|sh_wb(dst,34,121)|sh_wb(dst,35,0) in
  36 + ((u0|u1|u2|u3|u4) & 0);

effect(mmap)
fn sh_rc_lit_def_lock(dst:int) -> int =
  let u0 = sh_wb(dst,0,47)|sh_wb(dst,1,118)|sh_wb(dst,2,97)|sh_wb(dst,3,114)|sh_wb(dst,4,47)|sh_wb(dst,5,108)|sh_wb(dst,6,111)|sh_wb(dst,7,99) in
  let u1 = sh_wb(dst,8,107)|sh_wb(dst,9,47)|sh_wb(dst,10,115)|sh_wb(dst,11,101)|sh_wb(dst,12,114)|sh_wb(dst,13,118)|sh_wb(dst,14,101)|sh_wb(dst,15,114) in
  let u2 = sh_wb(dst,16,45)|sh_wb(dst,17,115)|sh_wb(dst,18,116)|sh_wb(dst,19,111)|sh_wb(dst,20,114)|sh_wb(dst,21,97)|sh_wb(dst,22,103)|sh_wb(dst,23,101) in
  let u3 = sh_wb(dst,24,45)|sh_wb(dst,25,103)|sh_wb(dst,26,99)|sh_wb(dst,27,45)|sh_wb(dst,28,114)|sh_wb(dst,29,101)|sh_wb(dst,30,99)|sh_wb(dst,31,111) in
  let u4 = sh_wb(dst,32,118)|sh_wb(dst,33,101)|sh_wb(dst,34,114)|sh_wb(dst,35,121)|sh_wb(dst,36,46)|sh_wb(dst,37,108)|sh_wb(dst,38,111)|sh_wb(dst,39,99) in
  let u5 = sh_wb(dst,40,107)|sh_wb(dst,41,0) in
  42 + ((u0|u1|u2|u3|u4|u5) & 0);

effect(mmap)
fn sh_rc_lit_p1(dst:int) -> int =
  let u0 = sh_wb(dst,0,47)|sh_wb(dst,1,117)|sh_wb(dst,2,115)|sh_wb(dst,3,114)|sh_wb(dst,4,47)|sh_wb(dst,5,98)|sh_wb(dst,6,105)|sh_wb(dst,7,110) in
  let u1 = sh_wb(dst,8,47) in
  9 + ((u0|u1) & 0);

effect(mmap)
fn sh_rc_lit_p2(dst:int) -> int =
  let u0 = sh_wb(dst,0,47)|sh_wb(dst,1,98)|sh_wb(dst,2,105)|sh_wb(dst,3,110)|sh_wb(dst,4,47) in
  5 + ((u0) & 0);

effect(mmap)
fn sh_rc_lit_p3(dst:int) -> int =
  let u0 = sh_wb(dst,0,47)|sh_wb(dst,1,117)|sh_wb(dst,2,115)|sh_wb(dst,3,114)|sh_wb(dst,4,47)|sh_wb(dst,5,108)|sh_wb(dst,6,111)|sh_wb(dst,7,99) in
  let u1 = sh_wb(dst,8,97)|sh_wb(dst,9,108)|sh_wb(dst,10,47)|sh_wb(dst,11,98)|sh_wb(dst,12,105)|sh_wb(dst,13,110)|sh_wb(dst,14,47) in
  15 + ((u0|u1) & 0);

effect(mmap)
fn sh_rc_lit_t_tar(dst:int) -> int =
  let u0 = sh_wb(dst,0,116)|sh_wb(dst,1,97)|sh_wb(dst,2,114) in
  3 + ((u0) & 0);

effect(mmap)
fn sh_rc_lit_t_zstd(dst:int) -> int =
  let u0 = sh_wb(dst,0,122)|sh_wb(dst,1,115)|sh_wb(dst,2,116)|sh_wb(dst,3,100) in
  4 + ((u0) & 0);

effect(mmap)
fn sh_rc_lit_t_gpg(dst:int) -> int =
  let u0 = sh_wb(dst,0,103)|sh_wb(dst,1,112)|sh_wb(dst,2,103) in
  3 + ((u0) & 0);

effect(mmap)
fn sh_rc_lit_t_git(dst:int) -> int =
  let u0 = sh_wb(dst,0,103)|sh_wb(dst,1,105)|sh_wb(dst,2,116) in
  3 + ((u0) & 0);

effect(mmap)
fn sh_rc_lit_t_gh(dst:int) -> int =
  let u0 = sh_wb(dst,0,103)|sh_wb(dst,1,104) in
  2 + ((u0) & 0);

effect(mmap)
fn sh_rc_lit_t_diff(dst:int) -> int =
  let u0 = sh_wb(dst,0,100)|sh_wb(dst,1,105)|sh_wb(dst,2,102)|sh_wb(dst,3,102) in
  4 + ((u0) & 0);

effect(mmap)
fn sh_rc_lit_f1(dst:int) -> int =
  let u0 = sh_wb(dst,0,45)|sh_wb(dst,1,45)|sh_wb(dst,2,114)|sh_wb(dst,3,101)|sh_wb(dst,4,99)|sh_wb(dst,5,111)|sh_wb(dst,6,118)|sh_wb(dst,7,101) in
  let u1 = sh_wb(dst,8,114)|sh_wb(dst,9,121)|sh_wb(dst,10,45)|sh_wb(dst,11,99)|sh_wb(dst,12,97)|sh_wb(dst,13,110)|sh_wb(dst,14,97)|sh_wb(dst,15,114) in
  let u2 = sh_wb(dst,16,121)|sh_wb(dst,17,120) in
  18 + ((u0|u1|u2) & 0);

effect(mmap)
fn sh_rc_lit_f2(dst:int) -> int =
  let u0 = sh_wb(dst,0,45)|sh_wb(dst,1,45)|sh_wb(dst,2,114)|sh_wb(dst,3,101)|sh_wb(dst,4,99)|sh_wb(dst,5,111)|sh_wb(dst,6,118)|sh_wb(dst,7,101) in
  let u1 = sh_wb(dst,8,114)|sh_wb(dst,9,121)|sh_wb(dst,10,45)|sh_wb(dst,11,99)|sh_wb(dst,12,97)|sh_wb(dst,13,110)|sh_wb(dst,14,97)|sh_wb(dst,15,114) in
  let u2 = sh_wb(dst,16,121)|sh_wb(dst,17,45)|sh_wb(dst,18,115)|sh_wb(dst,19,101)|sh_wb(dst,20,108)|sh_wb(dst,21,102)|sh_wb(dst,22,116)|sh_wb(dst,23,101) in
  let u3 = sh_wb(dst,24,115)|sh_wb(dst,25,116)|sh_wb(dst,26,120) in
  27 + ((u0|u1|u2|u3) & 0);

effect(mmap)
fn sh_rc_lit_j_hdr(dst:int) -> int =
  let u0 = sh_wb(dst,0,123)|sh_wb(dst,1,34)|sh_wb(dst,2,109)|sh_wb(dst,3,111)|sh_wb(dst,4,100)|sh_wb(dst,5,101)|sh_wb(dst,6,34)|sh_wb(dst,7,58) in
  let u1 = sh_wb(dst,8,34)|sh_wb(dst,9,100)|sh_wb(dst,10,114)|sh_wb(dst,11,121)|sh_wb(dst,12,45)|sh_wb(dst,13,114)|sh_wb(dst,14,117)|sh_wb(dst,15,110) in
  let u2 = sh_wb(dst,16,34)|sh_wb(dst,17,44)|sh_wb(dst,18,34)|sh_wb(dst,19,107)|sh_wb(dst,20,101)|sh_wb(dst,21,121)|sh_wb(dst,22,95)|sh_wb(dst,23,111) in
  let u3 = sh_wb(dst,24,107)|sh_wb(dst,25,34)|sh_wb(dst,26,58) in
  27 + ((u0|u1|u2|u3) & 0);

effect(mmap)
fn sh_rc_lit_j_km(dst:int) -> int =
  let u0 = sh_wb(dst,0,44)|sh_wb(dst,1,34)|sh_wb(dst,2,107)|sh_wb(dst,3,101)|sh_wb(dst,4,121)|sh_wb(dst,5,95)|sh_wb(dst,6,109)|sh_wb(dst,7,111) in
  let u1 = sh_wb(dst,8,100)|sh_wb(dst,9,101)|sh_wb(dst,10,95)|sh_wb(dst,11,111)|sh_wb(dst,12,107)|sh_wb(dst,13,34)|sh_wb(dst,14,58) in
  15 + ((u0|u1) & 0);

effect(mmap)
fn sh_rc_lit_j_ks(dst:int) -> int =
  let u0 = sh_wb(dst,0,44)|sh_wb(dst,1,34)|sh_wb(dst,2,107)|sh_wb(dst,3,101)|sh_wb(dst,4,121)|sh_wb(dst,5,95)|sh_wb(dst,6,115)|sh_wb(dst,7,105) in
  let u1 = sh_wb(dst,8,122)|sh_wb(dst,9,101)|sh_wb(dst,10,95)|sh_wb(dst,11,111)|sh_wb(dst,12,107)|sh_wb(dst,13,34)|sh_wb(dst,14,58) in
  15 + ((u0|u1) & 0);

effect(mmap)
fn sh_rc_lit_j_lf(dst:int) -> int =
  let u0 = sh_wb(dst,0,44)|sh_wb(dst,1,34)|sh_wb(dst,2,108)|sh_wb(dst,3,111)|sh_wb(dst,4,99)|sh_wb(dst,5,107)|sh_wb(dst,6,95)|sh_wb(dst,7,115) in
  let u1 = sh_wb(dst,8,116)|sh_wb(dst,9,97)|sh_wb(dst,10,116)|sh_wb(dst,11,117)|sh_wb(dst,12,115)|sh_wb(dst,13,34)|sh_wb(dst,14,58)|sh_wb(dst,15,34) in
  let u2 = sh_wb(dst,16,102)|sh_wb(dst,17,114)|sh_wb(dst,18,101)|sh_wb(dst,19,101)|sh_wb(dst,20,34) in
  21 + ((u0|u1|u2) & 0);

effect(mmap)
fn sh_rc_lit_j_la(dst:int) -> int =
  let u0 = sh_wb(dst,0,44)|sh_wb(dst,1,34)|sh_wb(dst,2,108)|sh_wb(dst,3,111)|sh_wb(dst,4,99)|sh_wb(dst,5,107)|sh_wb(dst,6,95)|sh_wb(dst,7,115) in
  let u1 = sh_wb(dst,8,116)|sh_wb(dst,9,97)|sh_wb(dst,10,116)|sh_wb(dst,11,117)|sh_wb(dst,12,115)|sh_wb(dst,13,34)|sh_wb(dst,14,58)|sh_wb(dst,15,34) in
  let u2 = sh_wb(dst,16,97)|sh_wb(dst,17,98)|sh_wb(dst,18,115)|sh_wb(dst,19,101)|sh_wb(dst,20,110)|sh_wb(dst,21,116)|sh_wb(dst,22,34) in
  23 + ((u0|u1|u2) & 0);

effect(mmap)
fn sh_rc_lit_j_lb(dst:int) -> int =
  let u0 = sh_wb(dst,0,44)|sh_wb(dst,1,34)|sh_wb(dst,2,108)|sh_wb(dst,3,111)|sh_wb(dst,4,99)|sh_wb(dst,5,107)|sh_wb(dst,6,95)|sh_wb(dst,7,115) in
  let u1 = sh_wb(dst,8,116)|sh_wb(dst,9,97)|sh_wb(dst,10,116)|sh_wb(dst,11,117)|sh_wb(dst,12,115)|sh_wb(dst,13,34)|sh_wb(dst,14,58)|sh_wb(dst,15,34) in
  let u2 = sh_wb(dst,16,98)|sh_wb(dst,17,117)|sh_wb(dst,18,115)|sh_wb(dst,19,121)|sh_wb(dst,20,34) in
  21 + ((u0|u1|u2) & 0);

effect(mmap)
fn sh_rc_lit_j_to(dst:int) -> int =
  let u0 = sh_wb(dst,0,44)|sh_wb(dst,1,34)|sh_wb(dst,2,116)|sh_wb(dst,3,111)|sh_wb(dst,4,111)|sh_wb(dst,5,108)|sh_wb(dst,6,115)|sh_wb(dst,7,95) in
  let u1 = sh_wb(dst,8,111)|sh_wb(dst,9,107)|sh_wb(dst,10,34)|sh_wb(dst,11,58) in
  12 + ((u0|u1) & 0);

effect(mmap)
fn sh_rc_lit_j_tt(dst:int) -> int =
  let u0 = sh_wb(dst,0,44)|sh_wb(dst,1,34)|sh_wb(dst,2,116)|sh_wb(dst,3,111)|sh_wb(dst,4,111)|sh_wb(dst,5,108)|sh_wb(dst,6,115)|sh_wb(dst,7,95) in
  let u1 = sh_wb(dst,8,116)|sh_wb(dst,9,111)|sh_wb(dst,10,116)|sh_wb(dst,11,97)|sh_wb(dst,12,108)|sh_wb(dst,13,34)|sh_wb(dst,14,58)|sh_wb(dst,15,54) in
  let u2 = sh_wb(dst,16,44)|sh_wb(dst,17,34)|sh_wb(dst,18,115)|sh_wb(dst,19,116)|sh_wb(dst,20,97)|sh_wb(dst,21,116)|sh_wb(dst,22,117)|sh_wb(dst,23,115) in
  let u3 = sh_wb(dst,24,34)|sh_wb(dst,25,58)|sh_wb(dst,26,34) in
  27 + ((u0|u1|u2|u3) & 0);

effect(mmap)
fn sh_rc_lit_j_ok(dst:int) -> int =
  let u0 = sh_wb(dst,0,111)|sh_wb(dst,1,107)|sh_wb(dst,2,34)|sh_wb(dst,3,125)|sh_wb(dst,4,10) in
  5 + ((u0) & 0);

effect(mmap)
fn sh_rc_lit_j_fail(dst:int) -> int =
  let u0 = sh_wb(dst,0,102)|sh_wb(dst,1,97)|sh_wb(dst,2,105)|sh_wb(dst,3,108)|sh_wb(dst,4,34)|sh_wb(dst,5,125)|sh_wb(dst,6,10) in
  7 + ((u0) & 0);

effect(mmap)
/// Checks exact NUL-bounded match against "--recovery-canary" (len 17).
fn sh_rc_is_flag(b:int, n:int) -> int =
  (n == 17 && sh_cb(b,0)==45 && sh_cb(b,1)==45 && sh_cb(b,2)==114 && sh_cb(b,3)==101 && sh_cb(b,4)==99 && sh_cb(b,5)==111 && sh_cb(b,6)==118 && sh_cb(b,7)==101 && sh_cb(b,8)==114 && sh_cb(b,9)==121 && sh_cb(b,10)==45 && sh_cb(b,11)==99 && sh_cb(b,12)==97 && sh_cb(b,13)==110 && sh_cb(b,14)==97 && sh_cb(b,15)==114 && sh_cb(b,16)==121) ? 1 : 0;

effect(mmap)
/// Checks exact NUL-bounded match against "--recovery-canary-selftest" (len 26).
fn sh_rc_is_selftest_flag(b:int, n:int) -> int =
  (n == 26 && sh_cb(b,0)==45 && sh_cb(b,1)==45 && sh_cb(b,2)==114 && sh_cb(b,3)==101 && sh_cb(b,4)==99 && sh_cb(b,5)==111 && sh_cb(b,6)==118 && sh_cb(b,7)==101 && sh_cb(b,8)==114 && sh_cb(b,9)==121 && sh_cb(b,10)==45 && sh_cb(b,11)==99 && sh_cb(b,12)==97 && sh_cb(b,13)==110 && sh_cb(b,14)==97 && sh_cb(b,15)==114 && sh_cb(b,16)==121 && sh_cb(b,17)==45 && sh_cb(b,18)==115 && sh_cb(b,19)==101 && sh_cb(b,20)==108 && sh_cb(b,21)==102 && sh_cb(b,22)==116 && sh_cb(b,23)==101 && sh_cb(b,24)==115 && sh_cb(b,25)==116) ? 1 : 0;

effect(mmap)
/// Checks exact NUL-bounded match against "--key" (len 5).
fn sh_rc_is_key_flag(b:int, n:int) -> int =
  (n == 5 && sh_cb(b,0)==45 && sh_cb(b,1)==45 && sh_cb(b,2)==107 && sh_cb(b,3)==101 && sh_cb(b,4)==121) ? 1 : 0;

effect(mmap)
/// Checks exact NUL-bounded match against "--lock" (len 6).
fn sh_rc_is_lock_flag(b:int, n:int) -> int =
  (n == 6 && sh_cb(b,0)==45 && sh_cb(b,1)==45 && sh_cb(b,2)==108 && sh_cb(b,3)==111 && sh_cb(b,4)==99 && sh_cb(b,5)==107) ? 1 : 0;

effect(write)
/// Emits fail-closed invalid-args diagnostic for --recovery-canary and returns rc=64.
fn sh_rc_bad_args() -> int =
  let u = sys_write(2, "ERR recovery-canary: invalid arguments (expected [--dry-run] [--key <p>] [--lock <p>])\n", 87) in
  64 + (u & 0);

effect(mmap)
/// Checks stat mode (regular file + 0600) and size > 0 from x86_64 struct stat.
fn sh_rc_key_mode_ok(mode:int) -> int =
  ((mode & 61440) == 32768 && (mode & 4095) == 384) ? 1 : 0;

effect(mmap)
/// Reads u32 little-endian from buf at off.
fn sh_rc_u32(buf:int, off:int) -> int =
  sh_cb(buf, off) | (sh_cb(buf, off + 1) << 8) | (sh_cb(buf, off + 2) << 16) | (sh_cb(buf, off + 3) << 24);

effect(openat, read, close, mmap)
/// Checks if "<prefix><tool>\0" exists via sys_stat (follows symlinks cleanly).
fn sh_rc_stat_tool_at(pbuf:int, kbuf:int, statbuf:int, plen:int, tlen:int) -> int =
  let c1 = sh_rr_append_bytes(pbuf, plen, 255, kbuf, tlen) in
  let _z = sh_wb(pbuf, c1, 0) in
  sys_stat(pbuf + (_z & 0), statbuf) == 0 ? 1 : 0;

effect(openat, read, close, mmap)
/// Checks whether tool of length tlen (in kbuf) exists in /usr/bin/, /bin/, or /usr/local/bin/.
fn sh_rc_has_tool(pbuf:int, kbuf:int, statbuf:int, tlen:int) -> int =
  let l1 = sh_rc_lit_p1(pbuf) in
  sh_rc_stat_tool_at(pbuf, kbuf, statbuf, l1, tlen) == 1 ? 1 : (
    let l2 = sh_rc_lit_p2(pbuf) in
    sh_rc_stat_tool_at(pbuf, kbuf, statbuf, l2, tlen) == 1 ? 1 : (
      let l3 = sh_rc_lit_p3(pbuf) in
      sh_rc_stat_tool_at(pbuf, kbuf, statbuf, l3, tlen)
    )
  );

effect(openat, read, close, mmap)
/// Counts how many of the 6 required canary tools (tar, zstd, gpg, git, gh, diff) are installed.
fn sh_rc_count_tools(mem:int) -> int =
  let pbuf = mem + 870912 in
  let kbuf = mem + 880512 in
  let sb = mem + 880640 in
  let t1 = sh_rc_has_tool(pbuf, kbuf, sb, sh_rc_lit_t_tar(kbuf)) in
  let t2 = sh_rc_has_tool(pbuf, kbuf, sb, sh_rc_lit_t_zstd(kbuf)) in
  let t3 = sh_rc_has_tool(pbuf, kbuf, sb, sh_rc_lit_t_gpg(kbuf)) in
  let t4 = sh_rc_has_tool(pbuf, kbuf, sb, sh_rc_lit_t_git(kbuf)) in
  let t5 = sh_rc_has_tool(pbuf, kbuf, sb, sh_rc_lit_t_gh(kbuf)) in
  let t6 = sh_rc_has_tool(pbuf, kbuf, sb, sh_rc_lit_t_diff(kbuf)) in
  t1 + t2 + t3 + t4 + t5 + t6;

effect(openat, read, write, close, mmap)
/// Probes lock file non-blockingly via sys_flock(LOCK_EX|LOCK_NB=6): 0=free, 1=absent, 2=busy.
fn sh_rc_probe_lock(lockp:int) -> int =
  let fd = w27_subh_fx_open_ro(lockp) in
  fd < 0 ? 1 : (
    let fl = sys_flock(fd, 6) in
    let _u = fl == 0 ? sys_flock(fd, 8) : 0 in
    let _cl = w27_subh_fx_close(fd) in
    (fl == 0 ? 0 : 2) + ((_u + _cl) & 0)
  );

effect(openat, read, write, close, mmap)
/// Runs read-only canary preflight (key stat 0600, non-blocking flock, 6 tools) with zero secret reads.
fn sh_rc_run_preflight(mem:int) -> int =
  let keyp = mem + 868352 in
  let lockp = mem + 869376 in
  let sb = mem + 880640 in
  let out = mem + 946528 in
  let tmp = mem + 871168 in
  let kr = sys_stat(keyp, sb) in
  let key_ok = kr == 0 ? 1 : 0 in
  let key_mode_ok = kr == 0 ? sh_rc_key_mode_ok(sh_rc_u32(sb, 24)) : 0 in
  let key_size_ok = (kr == 0 && sh_get(sb, 48) > 0) ? 1 : 0 in
  let lk = sh_rc_probe_lock(lockp) in
  let tools_ok = sh_rc_count_tools(mem) in
  let all_ok = (key_ok == 1 && key_mode_ok == 1 && key_size_ok == 1 && lk != 2 && tools_ok == 6) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 512, tmp, sh_rc_lit_j_hdr(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 512, 48 + key_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 512, tmp, sh_rc_lit_j_km(tmp)) in
  let o4 = sh_rr_append_ch(out, o3, 512, 48 + key_mode_ok) in
  let o5 = sh_rr_append_bytes(out, o4, 512, tmp, sh_rc_lit_j_ks(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 512, 48 + key_size_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 512, tmp, lk == 0 ? sh_rc_lit_j_lf(tmp) : (lk == 1 ? sh_rc_lit_j_la(tmp) : sh_rc_lit_j_lb(tmp))) in
  let o8 = sh_rr_append_bytes(out, o7, 512, tmp, sh_rc_lit_j_to(tmp)) in
  let o9 = sh_rr_append_ch(out, o8, 512, 48 + tools_ok) in
  let o10 = sh_rr_append_bytes(out, o9, 512, tmp, sh_rc_lit_j_tt(tmp)) in
  let o11 = sh_rr_append_bytes(out, o10, 512, tmp, all_ok == 1 ? sh_rc_lit_j_ok(tmp) : sh_rc_lit_j_fail(tmp)) in
  let uw = sys_write(1, out, o11) in
  (all_ok == 1 ? 0 : 75) + (uw & 0);

effect(mmap)
fn sh_rc_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (idx + 1) : (
      sh_rc_is_key_flag(tmp, al) == 1 ? (
        idx + 1 >= argc ? ((1 << 32) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 868352) in
          (pl <= 0 || pl >= 1020) ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 868352, pl, 0) in (idx + 2) + (_z & 0))
        )
      ) : (
        sh_rc_is_lock_flag(tmp, al) == 1 ? (
          idx + 1 >= argc ? ((1 << 32) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 869376) in
            (pl <= 0 || pl >= 1020) ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 869376, pl, 0) in (idx + 2) + (_z & 0))
          )
        ) : ((1 << 32) | idx)
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --recovery-canary [--dry-run] [--key <p>] [--lock <p>] strictly (fail-closed rc=64).
fn sh_rc_cli(mem:int, argc:int) -> int =
  let _uk = sh_rc_lit_def_key(mem + 868352) in
  let _ul = sh_rc_lit_def_lock(mem + 869376) in
  let acc = iterate(sh_rc_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_rc_run_preflight(mem) + ((_uk + _ul) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --recovery-canary flags, 0600 mode validation, and key/tool invariants.
fn sh_rc_selftest(mem:int) -> int =
  let b = mem + 871168 in
  let _u1 = sh_rc_lit_f1(b) in
  let c1 = (sh_rc_is_flag(b, 17) == 1 && sh_rc_is_flag(b, 18) == 0) ? 1 : 0 in
  let _u2 = sh_rc_lit_f2(b) in
  let c2 = (sh_rc_is_selftest_flag(b, 26) == 1 && sh_rc_is_selftest_flag(b, 27) == 0) ? 1 : 0 in
  let c3 = sh_rc_key_mode_ok(33152) == 1 ? 1 : 0 in
  let c4 = sh_rc_key_mode_ok(33188) == 0 ? 1 : 0 in
  let c5 = sh_rc_key_mode_ok(16768) == 0 ? 1 : 0 in
  let c6 = (sh_rc_is_key_flag(b, 5) == 0 && sh_rc_is_lock_flag(b, 6) == 0) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_RECOVERY_CANARY_SELFTEST=PASS cases=6/6\n", 43) in uw & 0) :
            (let uw = sys_write(2, "GS_RECOVERY_CANARY_SELFTEST=FAIL\n", 33) in 2 + (uw & 0));

effect(write)

// --- Priority 3: read-only --offsite-proof-health (globalsystem-mail-offsite-proof-health.timer) ---
fn sh_oph_is_flag(buf:int, n:int) -> int =
  (n == 22 && sh_cb(buf, 0) == 45 && sh_cb(buf, 1) == 45 && sh_cb(buf, 2) == 111 && sh_cb(buf, 3) == 102 && sh_cb(buf, 4) == 102 && sh_cb(buf, 5) == 115 && sh_cb(buf, 6) == 105 && sh_cb(buf, 7) == 116 && sh_cb(buf, 8) == 101 && sh_cb(buf, 9) == 45 && sh_cb(buf, 10) == 112 && sh_cb(buf, 11) == 114 && sh_cb(buf, 12) == 111 && sh_cb(buf, 13) == 111 && sh_cb(buf, 14) == 102 && sh_cb(buf, 15) == 45 && sh_cb(buf, 16) == 104 && sh_cb(buf, 17) == 101 && sh_cb(buf, 18) == 97 && sh_cb(buf, 19) == 108 && sh_cb(buf, 20) == 116 && sh_cb(buf, 21) == 104) ? 1 : 0;
fn sh_oph_is_selftest_flag(buf:int, n:int) -> int =
  (n == 31 && sh_cb(buf, 0) == 45 && sh_cb(buf, 1) == 45 && sh_cb(buf, 2) == 111 && sh_cb(buf, 3) == 102 && sh_cb(buf, 4) == 102 && sh_cb(buf, 5) == 115 && sh_cb(buf, 6) == 105 && sh_cb(buf, 7) == 116 && sh_cb(buf, 8) == 101 && sh_cb(buf, 9) == 45 && sh_cb(buf, 10) == 112 && sh_cb(buf, 11) == 114 && sh_cb(buf, 12) == 111 && sh_cb(buf, 13) == 111 && sh_cb(buf, 14) == 102 && sh_cb(buf, 15) == 45 && sh_cb(buf, 16) == 104 && sh_cb(buf, 17) == 101 && sh_cb(buf, 18) == 97 && sh_cb(buf, 19) == 108 && sh_cb(buf, 20) == 116 && sh_cb(buf, 21) == 104 && sh_cb(buf, 22) == 45 && sh_cb(buf, 23) == 115 && sh_cb(buf, 24) == 101 && sh_cb(buf, 25) == 108 && sh_cb(buf, 26) == 102 && sh_cb(buf, 27) == 116 && sh_cb(buf, 28) == 101 && sh_cb(buf, 29) == 115 && sh_cb(buf, 30) == 116) ? 1 : 0;
fn sh_oph_is_local_flag(buf:int, n:int) -> int =
  (n == 14 && sh_cb(buf, 0) == 45 && sh_cb(buf, 1) == 45 && sh_cb(buf, 2) == 108 && sh_cb(buf, 3) == 111 && sh_cb(buf, 4) == 99 && sh_cb(buf, 5) == 97 && sh_cb(buf, 6) == 108 && sh_cb(buf, 7) == 45 && sh_cb(buf, 8) == 109 && sh_cb(buf, 9) == 97 && sh_cb(buf, 10) == 114 && sh_cb(buf, 11) == 107 && sh_cb(buf, 12) == 101 && sh_cb(buf, 13) == 114) ? 1 : 0;
fn sh_oph_is_offsite_flag(buf:int, n:int) -> int =
  (n == 15 && sh_cb(buf, 0) == 45 && sh_cb(buf, 1) == 45 && sh_cb(buf, 2) == 111 && sh_cb(buf, 3) == 102 && sh_cb(buf, 4) == 102 && sh_cb(buf, 5) == 115 && sh_cb(buf, 6) == 105 && sh_cb(buf, 7) == 116 && sh_cb(buf, 8) == 101 && sh_cb(buf, 9) == 45 && sh_cb(buf, 10) == 112 && sh_cb(buf, 11) == 114 && sh_cb(buf, 12) == 111 && sh_cb(buf, 13) == 111 && sh_cb(buf, 14) == 102) ? 1 : 0;
fn sh_oph_is_tag_ok(buf:int, n:int) -> int =
  (n == 13 && sh_cb(buf, 0) == 109 && sh_cb(buf, 1) == 97 && sh_cb(buf, 2) == 105 && sh_cb(buf, 3) == 108 && sh_cb(buf, 4) == 45 && sh_cb(buf, 5) == 108 && sh_cb(buf, 6) == 111 && sh_cb(buf, 7) == 110 && sh_cb(buf, 8) == 103 && sh_cb(buf, 9) == 116 && sh_cb(buf, 10) == 101 && sh_cb(buf, 11) == 114 && sh_cb(buf, 12) == 109) ? 1 : 0;
fn sh_oph_is_root_ok(buf:int, n:int) -> int =
  (n == 9 && sh_cb(buf, 0) == 47 && sh_cb(buf, 1) == 118 && sh_cb(buf, 2) == 97 && sh_cb(buf, 3) == 114 && sh_cb(buf, 4) == 47 && sh_cb(buf, 5) == 109 && sh_cb(buf, 6) == 97 && sh_cb(buf, 7) == 105 && sh_cb(buf, 8) == 108) ? 1 : 0;
fn sh_oph_is_backend_ok(buf:int, n:int) -> int =
  (n == 27 && sh_cb(buf, 0) == 103 && sh_cb(buf, 1) == 105 && sh_cb(buf, 2) == 116 && sh_cb(buf, 3) == 104 && sh_cb(buf, 4) == 117 && sh_cb(buf, 5) == 98 && sh_cb(buf, 6) == 45 && sh_cb(buf, 7) == 114 && sh_cb(buf, 8) == 101 && sh_cb(buf, 9) == 115 && sh_cb(buf, 10) == 116 && sh_cb(buf, 11) == 105 && sh_cb(buf, 12) == 99 && sh_cb(buf, 13) == 45 && sh_cb(buf, 14) == 111 && sh_cb(buf, 15) == 98 && sh_cb(buf, 16) == 106 && sh_cb(buf, 17) == 101 && sh_cb(buf, 18) == 99 && sh_cb(buf, 19) == 116 && sh_cb(buf, 20) == 45 && sh_cb(buf, 21) == 109 && sh_cb(buf, 22) == 105 && sh_cb(buf, 23) == 114 && sh_cb(buf, 24) == 114 && sh_cb(buf, 25) == 111 && sh_cb(buf, 26) == 114) ? 1 : 0;

fn sh_oph_lit_f1(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 45) in
  let _u1 = sh_wb(dst, 1, 45) in
  let _u2 = sh_wb(dst, 2, 111) in
  let _u3 = sh_wb(dst, 3, 102) in
  let _u4 = sh_wb(dst, 4, 102) in
  let _u5 = sh_wb(dst, 5, 115) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 116) in
  let _u8 = sh_wb(dst, 8, 101) in
  let _u9 = sh_wb(dst, 9, 45) in
  let _u10 = sh_wb(dst, 10, 112) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 111) in
  let _u13 = sh_wb(dst, 13, 111) in
  let _u14 = sh_wb(dst, 14, 102) in
  let _u15 = sh_wb(dst, 15, 45) in
  let _u16 = sh_wb(dst, 16, 104) in
  let _u17 = sh_wb(dst, 17, 101) in
  let _u18 = sh_wb(dst, 18, 97) in
  let _u19 = sh_wb(dst, 19, 108) in
  let _u20 = sh_wb(dst, 20, 116) in
  let _u21 = sh_wb(dst, 21, 104) in
  let _uz = sh_wb(dst, 22, 0) in
  22 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _uz) & 0);
fn sh_oph_lit_f2(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 45) in
  let _u1 = sh_wb(dst, 1, 45) in
  let _u2 = sh_wb(dst, 2, 111) in
  let _u3 = sh_wb(dst, 3, 102) in
  let _u4 = sh_wb(dst, 4, 102) in
  let _u5 = sh_wb(dst, 5, 115) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 116) in
  let _u8 = sh_wb(dst, 8, 101) in
  let _u9 = sh_wb(dst, 9, 45) in
  let _u10 = sh_wb(dst, 10, 112) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 111) in
  let _u13 = sh_wb(dst, 13, 111) in
  let _u14 = sh_wb(dst, 14, 102) in
  let _u15 = sh_wb(dst, 15, 45) in
  let _u16 = sh_wb(dst, 16, 104) in
  let _u17 = sh_wb(dst, 17, 101) in
  let _u18 = sh_wb(dst, 18, 97) in
  let _u19 = sh_wb(dst, 19, 108) in
  let _u20 = sh_wb(dst, 20, 116) in
  let _u21 = sh_wb(dst, 21, 104) in
  let _u22 = sh_wb(dst, 22, 45) in
  let _u23 = sh_wb(dst, 23, 115) in
  let _u24 = sh_wb(dst, 24, 101) in
  let _u25 = sh_wb(dst, 25, 108) in
  let _u26 = sh_wb(dst, 26, 102) in
  let _u27 = sh_wb(dst, 27, 116) in
  let _u28 = sh_wb(dst, 28, 101) in
  let _u29 = sh_wb(dst, 29, 115) in
  let _u30 = sh_wb(dst, 30, 116) in
  let _uz = sh_wb(dst, 31, 0) in
  31 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _uz) & 0);
fn sh_oph_lit_def_local(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 118) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 114) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 108) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 98) in
  let _u8 = sh_wb(dst, 8, 47) in
  let _u9 = sh_wb(dst, 9, 115) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 118) in
  let _u13 = sh_wb(dst, 13, 101) in
  let _u14 = sh_wb(dst, 14, 114) in
  let _u15 = sh_wb(dst, 15, 45) in
  let _u16 = sh_wb(dst, 16, 115) in
  let _u17 = sh_wb(dst, 17, 116) in
  let _u18 = sh_wb(dst, 18, 111) in
  let _u19 = sh_wb(dst, 19, 114) in
  let _u20 = sh_wb(dst, 20, 97) in
  let _u21 = sh_wb(dst, 21, 103) in
  let _u22 = sh_wb(dst, 22, 101) in
  let _u23 = sh_wb(dst, 23, 45) in
  let _u24 = sh_wb(dst, 24, 103) in
  let _u25 = sh_wb(dst, 25, 99) in
  let _u26 = sh_wb(dst, 26, 47) in
  let _u27 = sh_wb(dst, 27, 103) in
  let _u28 = sh_wb(dst, 28, 97) in
  let _u29 = sh_wb(dst, 29, 116) in
  let _u30 = sh_wb(dst, 30, 101) in
  let _u31 = sh_wb(dst, 31, 115) in
  let _u32 = sh_wb(dst, 32, 47) in
  let _u33 = sh_wb(dst, 33, 109) in
  let _u34 = sh_wb(dst, 34, 97) in
  let _u35 = sh_wb(dst, 35, 105) in
  let _u36 = sh_wb(dst, 36, 108) in
  let _u37 = sh_wb(dst, 37, 98) in
  let _u38 = sh_wb(dst, 38, 111) in
  let _u39 = sh_wb(dst, 39, 120) in
  let _u40 = sh_wb(dst, 40, 45) in
  let _u41 = sh_wb(dst, 41, 108) in
  let _u42 = sh_wb(dst, 42, 111) in
  let _u43 = sh_wb(dst, 43, 110) in
  let _u44 = sh_wb(dst, 44, 103) in
  let _u45 = sh_wb(dst, 45, 116) in
  let _u46 = sh_wb(dst, 46, 101) in
  let _u47 = sh_wb(dst, 47, 114) in
  let _u48 = sh_wb(dst, 48, 109) in
  let _u49 = sh_wb(dst, 49, 45) in
  let _u50 = sh_wb(dst, 50, 98) in
  let _u51 = sh_wb(dst, 51, 97) in
  let _u52 = sh_wb(dst, 52, 99) in
  let _u53 = sh_wb(dst, 53, 107) in
  let _u54 = sh_wb(dst, 54, 117) in
  let _u55 = sh_wb(dst, 55, 112) in
  let _u56 = sh_wb(dst, 56, 45) in
  let _u57 = sh_wb(dst, 57, 115) in
  let _u58 = sh_wb(dst, 58, 117) in
  let _u59 = sh_wb(dst, 59, 99) in
  let _u60 = sh_wb(dst, 60, 99) in
  let _u61 = sh_wb(dst, 61, 101) in
  let _u62 = sh_wb(dst, 62, 115) in
  let _u63 = sh_wb(dst, 63, 115) in
  let _u64 = sh_wb(dst, 64, 46) in
  let _u65 = sh_wb(dst, 65, 106) in
  let _u66 = sh_wb(dst, 66, 115) in
  let _u67 = sh_wb(dst, 67, 111) in
  let _u68 = sh_wb(dst, 68, 110) in
  let _uz = sh_wb(dst, 69, 0) in
  69 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _u56 + _u57 + _u58 + _u59 + _u60 + _u61 + _u62 + _u63 + _u64 + _u65 + _u66 + _u67 + _u68 + _uz) & 0);
fn sh_oph_lit_def_offsite(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 118) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 114) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 108) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 98) in
  let _u8 = sh_wb(dst, 8, 47) in
  let _u9 = sh_wb(dst, 9, 115) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 118) in
  let _u13 = sh_wb(dst, 13, 101) in
  let _u14 = sh_wb(dst, 14, 114) in
  let _u15 = sh_wb(dst, 15, 45) in
  let _u16 = sh_wb(dst, 16, 115) in
  let _u17 = sh_wb(dst, 17, 116) in
  let _u18 = sh_wb(dst, 18, 111) in
  let _u19 = sh_wb(dst, 19, 114) in
  let _u20 = sh_wb(dst, 20, 97) in
  let _u21 = sh_wb(dst, 21, 103) in
  let _u22 = sh_wb(dst, 22, 101) in
  let _u23 = sh_wb(dst, 23, 45) in
  let _u24 = sh_wb(dst, 24, 103) in
  let _u25 = sh_wb(dst, 25, 99) in
  let _u26 = sh_wb(dst, 26, 47) in
  let _u27 = sh_wb(dst, 27, 103) in
  let _u28 = sh_wb(dst, 28, 97) in
  let _u29 = sh_wb(dst, 29, 116) in
  let _u30 = sh_wb(dst, 30, 101) in
  let _u31 = sh_wb(dst, 31, 115) in
  let _u32 = sh_wb(dst, 32, 47) in
  let _u33 = sh_wb(dst, 33, 109) in
  let _u34 = sh_wb(dst, 34, 97) in
  let _u35 = sh_wb(dst, 35, 105) in
  let _u36 = sh_wb(dst, 36, 108) in
  let _u37 = sh_wb(dst, 37, 98) in
  let _u38 = sh_wb(dst, 38, 111) in
  let _u39 = sh_wb(dst, 39, 120) in
  let _u40 = sh_wb(dst, 40, 45) in
  let _u41 = sh_wb(dst, 41, 103) in
  let _u42 = sh_wb(dst, 42, 105) in
  let _u43 = sh_wb(dst, 43, 116) in
  let _u44 = sh_wb(dst, 44, 104) in
  let _u45 = sh_wb(dst, 45, 117) in
  let _u46 = sh_wb(dst, 46, 98) in
  let _u47 = sh_wb(dst, 47, 45) in
  let _u48 = sh_wb(dst, 48, 111) in
  let _u49 = sh_wb(dst, 49, 102) in
  let _u50 = sh_wb(dst, 50, 102) in
  let _u51 = sh_wb(dst, 51, 115) in
  let _u52 = sh_wb(dst, 52, 105) in
  let _u53 = sh_wb(dst, 53, 116) in
  let _u54 = sh_wb(dst, 54, 101) in
  let _u55 = sh_wb(dst, 55, 45) in
  let _u56 = sh_wb(dst, 56, 118) in
  let _u57 = sh_wb(dst, 57, 101) in
  let _u58 = sh_wb(dst, 58, 114) in
  let _u59 = sh_wb(dst, 59, 105) in
  let _u60 = sh_wb(dst, 60, 102) in
  let _u61 = sh_wb(dst, 61, 105) in
  let _u62 = sh_wb(dst, 62, 101) in
  let _u63 = sh_wb(dst, 63, 100) in
  let _u64 = sh_wb(dst, 64, 46) in
  let _u65 = sh_wb(dst, 65, 106) in
  let _u66 = sh_wb(dst, 66, 115) in
  let _u67 = sh_wb(dst, 67, 111) in
  let _u68 = sh_wb(dst, 68, 110) in
  let _uz = sh_wb(dst, 69, 0) in
  69 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _u56 + _u57 + _u58 + _u59 + _u60 + _u61 + _u62 + _u63 + _u64 + _u65 + _u66 + _u67 + _u68 + _uz) & 0);
fn sh_oph_lit_k_schema(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 115) in
  let _u1 = sh_wb(dst, 1, 99) in
  let _u2 = sh_wb(dst, 2, 104) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 109) in
  let _u5 = sh_wb(dst, 5, 97) in
  let _uz = sh_wb(dst, 6, 0) in
  6 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _uz) & 0);
fn sh_oph_lit_k_tag(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 116) in
  let _u1 = sh_wb(dst, 1, 97) in
  let _u2 = sh_wb(dst, 2, 103) in
  let _uz = sh_wb(dst, 3, 0) in
  3 + ((_u0 + _u1 + _u2 + _uz) & 0);
fn sh_oph_lit_k_root(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 109) in
  let _u1 = sh_wb(dst, 1, 97) in
  let _u2 = sh_wb(dst, 2, 105) in
  let _u3 = sh_wb(dst, 3, 108) in
  let _u4 = sh_wb(dst, 4, 95) in
  let _u5 = sh_wb(dst, 5, 114) in
  let _u6 = sh_wb(dst, 6, 111) in
  let _u7 = sh_wb(dst, 7, 111) in
  let _u8 = sh_wb(dst, 8, 116) in
  let _uz = sh_wb(dst, 9, 0) in
  9 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _uz) & 0);
fn sh_oph_lit_k_backend(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 98) in
  let _u1 = sh_wb(dst, 1, 97) in
  let _u2 = sh_wb(dst, 2, 99) in
  let _u3 = sh_wb(dst, 3, 107) in
  let _u4 = sh_wb(dst, 4, 101) in
  let _u5 = sh_wb(dst, 5, 110) in
  let _u6 = sh_wb(dst, 6, 100) in
  let _uz = sh_wb(dst, 7, 0) in
  7 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _uz) & 0);
fn sh_oph_lit_k_gen(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 103) in
  let _u1 = sh_wb(dst, 1, 101) in
  let _u2 = sh_wb(dst, 2, 110) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 114) in
  let _u5 = sh_wb(dst, 5, 97) in
  let _u6 = sh_wb(dst, 6, 116) in
  let _u7 = sh_wb(dst, 7, 101) in
  let _u8 = sh_wb(dst, 8, 100) in
  let _u9 = sh_wb(dst, 9, 95) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 112) in
  let _u12 = sh_wb(dst, 12, 111) in
  let _u13 = sh_wb(dst, 13, 99) in
  let _u14 = sh_wb(dst, 14, 104) in
  let _uz = sh_wb(dst, 15, 0) in
  15 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _uz) & 0);
fn sh_oph_lit_j_ok_hdr(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 123) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 115) in
  let _u3 = sh_wb(dst, 3, 99) in
  let _u4 = sh_wb(dst, 4, 104) in
  let _u5 = sh_wb(dst, 5, 101) in
  let _u6 = sh_wb(dst, 6, 109) in
  let _u7 = sh_wb(dst, 7, 97) in
  let _u8 = sh_wb(dst, 8, 34) in
  let _u9 = sh_wb(dst, 9, 58) in
  let _u10 = sh_wb(dst, 10, 49) in
  let _u11 = sh_wb(dst, 11, 44) in
  let _u12 = sh_wb(dst, 12, 34) in
  let _u13 = sh_wb(dst, 13, 115) in
  let _u14 = sh_wb(dst, 14, 116) in
  let _u15 = sh_wb(dst, 15, 97) in
  let _u16 = sh_wb(dst, 16, 116) in
  let _u17 = sh_wb(dst, 17, 117) in
  let _u18 = sh_wb(dst, 18, 115) in
  let _u19 = sh_wb(dst, 19, 34) in
  let _u20 = sh_wb(dst, 20, 58) in
  let _u21 = sh_wb(dst, 21, 34) in
  let _u22 = sh_wb(dst, 22, 79) in
  let _u23 = sh_wb(dst, 23, 75) in
  let _u24 = sh_wb(dst, 24, 34) in
  let _u25 = sh_wb(dst, 25, 44) in
  let _u26 = sh_wb(dst, 26, 34) in
  let _u27 = sh_wb(dst, 27, 111) in
  let _u28 = sh_wb(dst, 28, 98) in
  let _u29 = sh_wb(dst, 29, 115) in
  let _u30 = sh_wb(dst, 30, 101) in
  let _u31 = sh_wb(dst, 31, 114) in
  let _u32 = sh_wb(dst, 32, 118) in
  let _u33 = sh_wb(dst, 33, 101) in
  let _u34 = sh_wb(dst, 34, 100) in
  let _u35 = sh_wb(dst, 35, 95) in
  let _u36 = sh_wb(dst, 36, 97) in
  let _u37 = sh_wb(dst, 37, 116) in
  let _u38 = sh_wb(dst, 38, 95) in
  let _u39 = sh_wb(dst, 39, 101) in
  let _u40 = sh_wb(dst, 40, 112) in
  let _u41 = sh_wb(dst, 41, 111) in
  let _u42 = sh_wb(dst, 42, 99) in
  let _u43 = sh_wb(dst, 43, 104) in
  let _u44 = sh_wb(dst, 44, 34) in
  let _u45 = sh_wb(dst, 45, 58) in
  let _uz = sh_wb(dst, 46, 0) in
  46 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _uz) & 0);
fn sh_oph_lit_j_ng_hdr(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 123) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 115) in
  let _u3 = sh_wb(dst, 3, 99) in
  let _u4 = sh_wb(dst, 4, 104) in
  let _u5 = sh_wb(dst, 5, 101) in
  let _u6 = sh_wb(dst, 6, 109) in
  let _u7 = sh_wb(dst, 7, 97) in
  let _u8 = sh_wb(dst, 8, 34) in
  let _u9 = sh_wb(dst, 9, 58) in
  let _u10 = sh_wb(dst, 10, 49) in
  let _u11 = sh_wb(dst, 11, 44) in
  let _u12 = sh_wb(dst, 12, 34) in
  let _u13 = sh_wb(dst, 13, 115) in
  let _u14 = sh_wb(dst, 14, 116) in
  let _u15 = sh_wb(dst, 15, 97) in
  let _u16 = sh_wb(dst, 16, 116) in
  let _u17 = sh_wb(dst, 17, 117) in
  let _u18 = sh_wb(dst, 18, 115) in
  let _u19 = sh_wb(dst, 19, 34) in
  let _u20 = sh_wb(dst, 20, 58) in
  let _u21 = sh_wb(dst, 21, 34) in
  let _u22 = sh_wb(dst, 22, 78) in
  let _u23 = sh_wb(dst, 23, 79) in
  let _u24 = sh_wb(dst, 24, 95) in
  let _u25 = sh_wb(dst, 25, 71) in
  let _u26 = sh_wb(dst, 26, 79) in
  let _u27 = sh_wb(dst, 27, 34) in
  let _u28 = sh_wb(dst, 28, 44) in
  let _u29 = sh_wb(dst, 29, 34) in
  let _u30 = sh_wb(dst, 30, 111) in
  let _u31 = sh_wb(dst, 31, 98) in
  let _u32 = sh_wb(dst, 32, 115) in
  let _u33 = sh_wb(dst, 33, 101) in
  let _u34 = sh_wb(dst, 34, 114) in
  let _u35 = sh_wb(dst, 35, 118) in
  let _u36 = sh_wb(dst, 36, 101) in
  let _u37 = sh_wb(dst, 37, 100) in
  let _u38 = sh_wb(dst, 38, 95) in
  let _u39 = sh_wb(dst, 39, 97) in
  let _u40 = sh_wb(dst, 40, 116) in
  let _u41 = sh_wb(dst, 41, 95) in
  let _u42 = sh_wb(dst, 42, 101) in
  let _u43 = sh_wb(dst, 43, 112) in
  let _u44 = sh_wb(dst, 44, 111) in
  let _u45 = sh_wb(dst, 45, 99) in
  let _u46 = sh_wb(dst, 46, 104) in
  let _u47 = sh_wb(dst, 47, 34) in
  let _u48 = sh_wb(dst, 48, 58) in
  let _uz = sh_wb(dst, 49, 0) in
  49 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _uz) & 0);
fn sh_oph_lit_j_lo(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 108) in
  let _u3 = sh_wb(dst, 3, 111) in
  let _u4 = sh_wb(dst, 4, 99) in
  let _u5 = sh_wb(dst, 5, 97) in
  let _u6 = sh_wb(dst, 6, 108) in
  let _u7 = sh_wb(dst, 7, 95) in
  let _u8 = sh_wb(dst, 8, 111) in
  let _u9 = sh_wb(dst, 9, 107) in
  let _u10 = sh_wb(dst, 10, 34) in
  let _u11 = sh_wb(dst, 11, 58) in
  let _uz = sh_wb(dst, 12, 0) in
  12 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _uz) & 0);
fn sh_oph_lit_j_oo(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 111) in
  let _u3 = sh_wb(dst, 3, 102) in
  let _u4 = sh_wb(dst, 4, 102) in
  let _u5 = sh_wb(dst, 5, 115) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 116) in
  let _u8 = sh_wb(dst, 8, 101) in
  let _u9 = sh_wb(dst, 9, 95) in
  let _u10 = sh_wb(dst, 10, 111) in
  let _u11 = sh_wb(dst, 11, 107) in
  let _u12 = sh_wb(dst, 12, 34) in
  let _u13 = sh_wb(dst, 13, 58) in
  let _uz = sh_wb(dst, 14, 0) in
  14 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _uz) & 0);
fn sh_oph_lit_j_la(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 108) in
  let _u3 = sh_wb(dst, 3, 111) in
  let _u4 = sh_wb(dst, 4, 99) in
  let _u5 = sh_wb(dst, 5, 97) in
  let _u6 = sh_wb(dst, 6, 108) in
  let _u7 = sh_wb(dst, 7, 95) in
  let _u8 = sh_wb(dst, 8, 97) in
  let _u9 = sh_wb(dst, 9, 103) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 34) in
  let _u12 = sh_wb(dst, 12, 58) in
  let _uz = sh_wb(dst, 13, 0) in
  13 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _uz) & 0);
fn sh_oph_lit_j_oa(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 111) in
  let _u3 = sh_wb(dst, 3, 102) in
  let _u4 = sh_wb(dst, 4, 102) in
  let _u5 = sh_wb(dst, 5, 115) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 116) in
  let _u8 = sh_wb(dst, 8, 101) in
  let _u9 = sh_wb(dst, 9, 95) in
  let _u10 = sh_wb(dst, 10, 97) in
  let _u11 = sh_wb(dst, 11, 103) in
  let _u12 = sh_wb(dst, 12, 101) in
  let _u13 = sh_wb(dst, 13, 34) in
  let _u14 = sh_wb(dst, 14, 58) in
  let _uz = sh_wb(dst, 15, 0) in
  15 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _uz) & 0);
fn sh_oph_lit_j_t(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 114) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 109) in
  let _u5 = sh_wb(dst, 5, 111) in
  let _u6 = sh_wb(dst, 6, 116) in
  let _u7 = sh_wb(dst, 7, 101) in
  let _u8 = sh_wb(dst, 8, 95) in
  let _u9 = sh_wb(dst, 9, 109) in
  let _u10 = sh_wb(dst, 10, 97) in
  let _u11 = sh_wb(dst, 11, 110) in
  let _u12 = sh_wb(dst, 12, 105) in
  let _u13 = sh_wb(dst, 13, 102) in
  let _u14 = sh_wb(dst, 14, 101) in
  let _u15 = sh_wb(dst, 15, 115) in
  let _u16 = sh_wb(dst, 16, 116) in
  let _u17 = sh_wb(dst, 17, 95) in
  let _u18 = sh_wb(dst, 18, 97) in
  let _u19 = sh_wb(dst, 19, 110) in
  let _u20 = sh_wb(dst, 20, 100) in
  let _u21 = sh_wb(dst, 21, 95) in
  let _u22 = sh_wb(dst, 22, 99) in
  let _u23 = sh_wb(dst, 23, 97) in
  let _u24 = sh_wb(dst, 24, 110) in
  let _u25 = sh_wb(dst, 25, 97) in
  let _u26 = sh_wb(dst, 26, 114) in
  let _u27 = sh_wb(dst, 27, 121) in
  let _u28 = sh_wb(dst, 28, 95) in
  let _u29 = sh_wb(dst, 29, 97) in
  let _u30 = sh_wb(dst, 30, 116) in
  let _u31 = sh_wb(dst, 31, 116) in
  let _u32 = sh_wb(dst, 32, 101) in
  let _u33 = sh_wb(dst, 33, 115) in
  let _u34 = sh_wb(dst, 34, 116) in
  let _u35 = sh_wb(dst, 35, 101) in
  let _u36 = sh_wb(dst, 36, 100) in
  let _u37 = sh_wb(dst, 37, 34) in
  let _u38 = sh_wb(dst, 38, 58) in
  let _u39 = sh_wb(dst, 39, 116) in
  let _u40 = sh_wb(dst, 40, 114) in
  let _u41 = sh_wb(dst, 41, 117) in
  let _u42 = sh_wb(dst, 42, 101) in
  let _u43 = sh_wb(dst, 43, 125) in
  let _u44 = sh_wb(dst, 44, 10) in
  let _uz = sh_wb(dst, 45, 0) in
  45 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _uz) & 0);
fn sh_oph_lit_j_f(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 114) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 109) in
  let _u5 = sh_wb(dst, 5, 111) in
  let _u6 = sh_wb(dst, 6, 116) in
  let _u7 = sh_wb(dst, 7, 101) in
  let _u8 = sh_wb(dst, 8, 95) in
  let _u9 = sh_wb(dst, 9, 109) in
  let _u10 = sh_wb(dst, 10, 97) in
  let _u11 = sh_wb(dst, 11, 110) in
  let _u12 = sh_wb(dst, 12, 105) in
  let _u13 = sh_wb(dst, 13, 102) in
  let _u14 = sh_wb(dst, 14, 101) in
  let _u15 = sh_wb(dst, 15, 115) in
  let _u16 = sh_wb(dst, 16, 116) in
  let _u17 = sh_wb(dst, 17, 95) in
  let _u18 = sh_wb(dst, 18, 97) in
  let _u19 = sh_wb(dst, 19, 110) in
  let _u20 = sh_wb(dst, 20, 100) in
  let _u21 = sh_wb(dst, 21, 95) in
  let _u22 = sh_wb(dst, 22, 99) in
  let _u23 = sh_wb(dst, 23, 97) in
  let _u24 = sh_wb(dst, 24, 110) in
  let _u25 = sh_wb(dst, 25, 97) in
  let _u26 = sh_wb(dst, 26, 114) in
  let _u27 = sh_wb(dst, 27, 121) in
  let _u28 = sh_wb(dst, 28, 95) in
  let _u29 = sh_wb(dst, 29, 97) in
  let _u30 = sh_wb(dst, 30, 116) in
  let _u31 = sh_wb(dst, 31, 116) in
  let _u32 = sh_wb(dst, 32, 101) in
  let _u33 = sh_wb(dst, 33, 115) in
  let _u34 = sh_wb(dst, 34, 116) in
  let _u35 = sh_wb(dst, 35, 101) in
  let _u36 = sh_wb(dst, 36, 100) in
  let _u37 = sh_wb(dst, 37, 34) in
  let _u38 = sh_wb(dst, 38, 58) in
  let _u39 = sh_wb(dst, 39, 102) in
  let _u40 = sh_wb(dst, 40, 97) in
  let _u41 = sh_wb(dst, 41, 108) in
  let _u42 = sh_wb(dst, 42, 115) in
  let _u43 = sh_wb(dst, 43, 101) in
  let _u44 = sh_wb(dst, 44, 125) in
  let _u45 = sh_wb(dst, 45, 10) in
  let _uz = sh_wb(dst, 46, 0) in
  46 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _uz) & 0);

fn sh_oph_path_step(acc:int, i:int, buf:int, n:int) -> int =
  let bad = (acc >> 32) & 1 in
  (bad == 1 || i >= n) ? acc : (
    let c = sh_cb(buf, i) in
    (i + 1 < n && c == 46 && sh_cb(buf, i + 1) == 46) ? ((1 << 32) | i) : acc
  );

/// Validates that a marker path is non-empty, absolute, bounded, and free of '..'.
fn sh_oph_path_safe(buf:int, n:int) -> int =
  (n <= 0 || n >= 1020 || sh_cb(buf, 0) != 47) ? 0 : (
    let acc = iterate(sh_oph_path_step, 1024, 0, buf, n) in
    ((acc >> 32) & 1) == 1 ? 0 : 1
  );

fn sh_oph_u64_rev_step(acc:int, i:int, tmp:int) -> int =
  let v = acc >> 16 in
  let n = acc & 65535 in
  v == 0 ? acc : (
    let d = v % 10 in
    let _w = sh_wb(tmp, n, 48 + d) in
    ((v / 10) << 16) | ((n + 1) + (_w & 0))
  );

fn sh_oph_u64_copy_step(off:int, i:int, out:int, tmp:int, n:int) -> int =
  (i >= n || off >= 1000) ? off : (
    let _w = sh_wb(out, off, sh_cb(tmp, n - 1 - i)) in
    (off + 1) + (_w & 0)
  );

fn sh_oph_append_i64(out:int, off:int, cap:int, tmp:int, v:int) -> int =
  v == 0 ? sh_rr_append_ch(out, off, cap, 48) : (
    let neg = v < 0 ? 1 : 0 in
    let av = neg == 1 ? (0 - v) : v in
    let o1 = neg == 1 ? sh_rr_append_ch(out, off, cap, 45) : off in
    let acc = iterate(sh_oph_u64_rev_step, 24, av << 16, tmp) in
    let n = acc & 65535 in
    iterate(sh_oph_u64_copy_step, 24, o1, out, tmp, n)
  );

/// Checks freshness window [-300, max_age] seconds.
fn sh_oph_age_fresh(age:int, max_age:int) -> int =
  (age >= -300 && age <= max_age) ? 1 : 0;

/// Reads a 0600 root-owned regular marker file (O_NOFOLLOW); returns byte count or -1.
effect(openat, read, close, mmap)
fn sh_oph_read_secure(pathp:int, sb:int, dst:int) -> int =
  let lr = sys_lstat(pathp, sb) in
  lr != 0 ? -1 : (
    let mode = sh_rc_u32(sb, 24) in
    let uid = sh_rc_u32(sb, 28) in
    let sz = sh_get(sb, 48) in
    (sh_rc_key_mode_ok(mode) == 0 || uid != 0 || sz <= 0 || sz >= 16380) ? -1 : (
      let fd = w27_subh_fx_open_ro(pathp) in
      fd < 0 ? -1 : (
        let nr = w27_subh_fx_read(fd, dst, 16380) in
        let _cl = w27_subh_fx_close(fd) in
        nr <= 0 ? -1 : (let _z = sh_wb(dst, nr, 0) in nr + ((_cl + _z) & 0))
      )
    )
  );

/// Runs read-only attestation freshness check on both mail offsite proof markers.
effect(openat, read, write, close, mmap)
fn sh_oph_run(mem:int) -> int =
  let lp = mem + 960000 in
  let op = mem + 961024 in
  let sb = mem + 962048 in
  let tv = mem + 962304 in
  let kbuf = mem + 962368 in
  let vbuf = mem + 964416 in
  let out = mem + 966464 in
  let lbuf = mem + 967488 in
  let obuf = mem + 983872 in
  let _ct = sys_clock_gettime(0, tv) in
  let now = sh_get(tv, 0) in
  let ln = sh_oph_read_secure(lp, sb, lbuf) in
  let on = sh_oph_read_secure(op, sb, obuf) in
  let l_schema = ln > 0 ? sh_rr_json_get_int(lbuf, ln, kbuf, sh_oph_lit_k_schema(kbuf)) : 0 in
  let l_tag_l = ln > 0 ? sh_rr_json_get_str(lbuf, ln, kbuf, sh_oph_lit_k_tag(kbuf), vbuf, 200) : 0 in
  let l_tag_ok = sh_oph_is_tag_ok(vbuf, l_tag_l) in
  let l_root_l = ln > 0 ? sh_rr_json_get_str(lbuf, ln, kbuf, sh_oph_lit_k_root(kbuf), vbuf, 200) : 0 in
  let l_root_ok = sh_oph_is_root_ok(vbuf, l_root_l) in
  let l_gen = ln > 0 ? sh_rr_json_get_int(lbuf, ln, kbuf, sh_oph_lit_k_gen(kbuf)) : 0 in
  let l_age = l_gen > 0 ? (now - l_gen) : -999999 in
  let l_ok = (ln > 0 && l_schema == 2 && l_tag_ok == 1 && l_root_ok == 1 && sh_oph_age_fresh(l_age, 28800) == 1) ? 1 : 0 in
  let o_schema = on > 0 ? sh_rr_json_get_int(obuf, on, kbuf, sh_oph_lit_k_schema(kbuf)) : 0 in
  let o_tag_l = on > 0 ? sh_rr_json_get_str(obuf, on, kbuf, sh_oph_lit_k_tag(kbuf), vbuf, 200) : 0 in
  let o_tag_ok = sh_oph_is_tag_ok(vbuf, o_tag_l) in
  let o_root_l = on > 0 ? sh_rr_json_get_str(obuf, on, kbuf, sh_oph_lit_k_root(kbuf), vbuf, 200) : 0 in
  let o_root_ok = sh_oph_is_root_ok(vbuf, o_root_l) in
  let o_be_l = on > 0 ? sh_rr_json_get_str(obuf, on, kbuf, sh_oph_lit_k_backend(kbuf), vbuf, 200) : 0 in
  let o_be_ok = sh_oph_is_backend_ok(vbuf, o_be_l) in
  let o_gen = on > 0 ? sh_rr_json_get_int(obuf, on, kbuf, sh_oph_lit_k_gen(kbuf)) : 0 in
  let o_age = o_gen > 0 ? (now - o_gen) : -999999 in
  let o_ok = (on > 0 && o_schema == 1 && o_tag_ok == 1 && o_root_ok == 1 && o_be_ok == 1 && sh_oph_age_fresh(o_age, 21600) == 1) ? 1 : 0 in
  let all_ok = (l_ok == 1 && o_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1000, kbuf, all_ok == 1 ? sh_oph_lit_j_ok_hdr(kbuf) : sh_oph_lit_j_ng_hdr(kbuf)) in
  let o2 = sh_oph_append_i64(out, o1, 1000, kbuf, now) in
  let o3 = sh_rr_append_bytes(out, o2, 1000, kbuf, sh_oph_lit_j_lo(kbuf)) in
  let o4 = sh_rr_append_ch(out, o3, 1000, 48 + l_ok) in
  let o5 = sh_rr_append_bytes(out, o4, 1000, kbuf, sh_oph_lit_j_oo(kbuf)) in
  let o6 = sh_rr_append_ch(out, o5, 1000, 48 + o_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1000, kbuf, sh_oph_lit_j_la(kbuf)) in
  let o8 = sh_oph_append_i64(out, o7, 1000, kbuf, l_age) in
  let o9 = sh_rr_append_bytes(out, o8, 1000, kbuf, sh_oph_lit_j_oa(kbuf)) in
  let o10 = sh_oph_append_i64(out, o9, 1000, kbuf, o_age) in
  let o11 = sh_rr_append_bytes(out, o10, 1000, kbuf, o_ok == 1 ? sh_oph_lit_j_t(kbuf) : sh_oph_lit_j_f(kbuf)) in
  let uw = sys_write(1, out, o11) in
  (all_ok == 1 ? 0 : 2) + ((_ct + uw) & 0);

effect(mmap)
fn sh_oph_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (idx + 1) : (
      sh_oph_is_local_flag(tmp, al) == 1 ? (
        idx + 1 >= argc ? ((1 << 32) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (idx + 2) + (_z & 0))
        )
      ) : (
        sh_oph_is_offsite_flag(tmp, al) == 1 ? (
          idx + 1 >= argc ? ((1 << 32) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (idx + 2) + (_z & 0))
          )
        ) : ((1 << 32) | idx)
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --offsite-proof-health [--dry-run] [--local-marker <p>] [--offsite-proof <p>] (fail-closed rc=64).
fn sh_oph_cli(mem:int, argc:int) -> int =
  let _ul = sh_oph_lit_def_local(mem + 960000) in
  let _uo = sh_oph_lit_def_offsite(mem + 961024) in
  let acc = iterate(sh_oph_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_oph_run(mem) + ((_ul + _uo) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --offsite-proof-health flags, path safety, and freshness bounds.
fn sh_oph_selftest(mem:int) -> int =
  let b = mem + 962368 in
  let _u1 = sh_oph_lit_f1(b) in
  let c1 = (sh_oph_is_flag(b, 22) == 1 && sh_oph_is_flag(b, 23) == 0) ? 1 : 0 in
  let _u2 = sh_oph_lit_f2(b) in
  let c2 = (sh_oph_is_selftest_flag(b, 31) == 1 && sh_oph_is_selftest_flag(b, 32) == 0) ? 1 : 0 in
  let _u3 = sh_oph_lit_def_local(b) in
  let c3 = sh_oph_path_safe(b, 69) == 1 ? 1 : 0 in
  let _w1 = sh_wb(b, 0, 47) in let _w2 = sh_wb(b, 1, 97) in let _w3 = sh_wb(b, 2, 47) in
  let _w4 = sh_wb(b, 3, 46) in let _w5 = sh_wb(b, 4, 46) in let _w6 = sh_wb(b, 5, 47) in
  let c4 = sh_oph_path_safe(b, 6) == 0 ? 1 : 0 in
  let c5 = (sh_oph_age_fresh(100, 21600) == 1 && sh_oph_age_fresh(21601, 21600) == 0) ? 1 : 0 in
  let c6 = (sh_oph_age_fresh(-300, 21600) == 1 && sh_oph_age_fresh(-301, 21600) == 0) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_OFFSITE_PROOF_HEALTH_SELFTEST=PASS cases=6/6\n", 48) in uw & 0) :
            (let uw = sys_write(2, "GS_OFFSITE_PROOF_HEALTH_SELFTEST=FAIL\n", 38) in 2 + (uw & 0));

// --- Priority 4: read-only --trading-provenance (server-storage-gc-trading-provenance.timer) ---
fn sh_tp_is_flag(buf:int, n:int) -> int =
  (n == 20 && sh_cb(buf, 0) == 45 && sh_cb(buf, 1) == 45 && sh_cb(buf, 2) == 116 && sh_cb(buf, 3) == 114 && sh_cb(buf, 4) == 97 && sh_cb(buf, 5) == 100 && sh_cb(buf, 6) == 105 && sh_cb(buf, 7) == 110 && sh_cb(buf, 8) == 103 && sh_cb(buf, 9) == 45 && sh_cb(buf, 10) == 112 && sh_cb(buf, 11) == 114 && sh_cb(buf, 12) == 111 && sh_cb(buf, 13) == 118 && sh_cb(buf, 14) == 101 && sh_cb(buf, 15) == 110 && sh_cb(buf, 16) == 97 && sh_cb(buf, 17) == 110 && sh_cb(buf, 18) == 99 && sh_cb(buf, 19) == 101) ? 1 : 0;
fn sh_tp_is_selftest_flag(buf:int, n:int) -> int =
  (n == 29 && sh_cb(buf, 0) == 45 && sh_cb(buf, 1) == 45 && sh_cb(buf, 2) == 116 && sh_cb(buf, 3) == 114 && sh_cb(buf, 4) == 97 && sh_cb(buf, 5) == 100 && sh_cb(buf, 6) == 105 && sh_cb(buf, 7) == 110 && sh_cb(buf, 8) == 103 && sh_cb(buf, 9) == 45 && sh_cb(buf, 10) == 112 && sh_cb(buf, 11) == 114 && sh_cb(buf, 12) == 111 && sh_cb(buf, 13) == 118 && sh_cb(buf, 14) == 101 && sh_cb(buf, 15) == 110 && sh_cb(buf, 16) == 97 && sh_cb(buf, 17) == 110 && sh_cb(buf, 18) == 99 && sh_cb(buf, 19) == 101 && sh_cb(buf, 20) == 45 && sh_cb(buf, 21) == 115 && sh_cb(buf, 22) == 101 && sh_cb(buf, 23) == 108 && sh_cb(buf, 24) == 102 && sh_cb(buf, 25) == 116 && sh_cb(buf, 26) == 101 && sh_cb(buf, 27) == 115 && sh_cb(buf, 28) == 116) ? 1 : 0;
fn sh_tp_is_root_flag(buf:int, n:int) -> int =
  (n == 6 && sh_cb(buf, 0) == 45 && sh_cb(buf, 1) == 45 && sh_cb(buf, 2) == 114 && sh_cb(buf, 3) == 111 && sh_cb(buf, 4) == 111 && sh_cb(buf, 5) == 116) ? 1 : 0;

fn sh_tp_lit_f1(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 45) in
  let _u1 = sh_wb(dst, 1, 45) in
  let _u2 = sh_wb(dst, 2, 116) in
  let _u3 = sh_wb(dst, 3, 114) in
  let _u4 = sh_wb(dst, 4, 97) in
  let _u5 = sh_wb(dst, 5, 100) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 110) in
  let _u8 = sh_wb(dst, 8, 103) in
  let _u9 = sh_wb(dst, 9, 45) in
  let _u10 = sh_wb(dst, 10, 112) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 111) in
  let _u13 = sh_wb(dst, 13, 118) in
  let _u14 = sh_wb(dst, 14, 101) in
  let _u15 = sh_wb(dst, 15, 110) in
  let _u16 = sh_wb(dst, 16, 97) in
  let _u17 = sh_wb(dst, 17, 110) in
  let _u18 = sh_wb(dst, 18, 99) in
  let _u19 = sh_wb(dst, 19, 101) in
  let _uz = sh_wb(dst, 20, 0) in
  20 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _uz) & 0);
fn sh_tp_lit_f2(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 45) in
  let _u1 = sh_wb(dst, 1, 45) in
  let _u2 = sh_wb(dst, 2, 116) in
  let _u3 = sh_wb(dst, 3, 114) in
  let _u4 = sh_wb(dst, 4, 97) in
  let _u5 = sh_wb(dst, 5, 100) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 110) in
  let _u8 = sh_wb(dst, 8, 103) in
  let _u9 = sh_wb(dst, 9, 45) in
  let _u10 = sh_wb(dst, 10, 112) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 111) in
  let _u13 = sh_wb(dst, 13, 118) in
  let _u14 = sh_wb(dst, 14, 101) in
  let _u15 = sh_wb(dst, 15, 110) in
  let _u16 = sh_wb(dst, 16, 97) in
  let _u17 = sh_wb(dst, 17, 110) in
  let _u18 = sh_wb(dst, 18, 99) in
  let _u19 = sh_wb(dst, 19, 101) in
  let _u20 = sh_wb(dst, 20, 45) in
  let _u21 = sh_wb(dst, 21, 115) in
  let _u22 = sh_wb(dst, 22, 101) in
  let _u23 = sh_wb(dst, 23, 108) in
  let _u24 = sh_wb(dst, 24, 102) in
  let _u25 = sh_wb(dst, 25, 116) in
  let _u26 = sh_wb(dst, 26, 101) in
  let _u27 = sh_wb(dst, 27, 115) in
  let _u28 = sh_wb(dst, 28, 116) in
  let _uz = sh_wb(dst, 29, 0) in
  29 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _uz) & 0);
fn sh_tp_lit_def_root(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 115) in
  let _u2 = sh_wb(dst, 2, 114) in
  let _u3 = sh_wb(dst, 3, 118) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 112) in
  let _u6 = sh_wb(dst, 6, 114) in
  let _u7 = sh_wb(dst, 7, 111) in
  let _u8 = sh_wb(dst, 8, 106) in
  let _u9 = sh_wb(dst, 9, 101) in
  let _u10 = sh_wb(dst, 10, 99) in
  let _u11 = sh_wb(dst, 11, 116) in
  let _u12 = sh_wb(dst, 12, 115) in
  let _u13 = sh_wb(dst, 13, 47) in
  let _u14 = sh_wb(dst, 14, 116) in
  let _u15 = sh_wb(dst, 15, 114) in
  let _u16 = sh_wb(dst, 16, 97) in
  let _u17 = sh_wb(dst, 17, 100) in
  let _u18 = sh_wb(dst, 18, 105) in
  let _u19 = sh_wb(dst, 19, 110) in
  let _u20 = sh_wb(dst, 20, 103) in
  let _u21 = sh_wb(dst, 21, 95) in
  let _u22 = sh_wb(dst, 22, 108) in
  let _u23 = sh_wb(dst, 23, 97) in
  let _u24 = sh_wb(dst, 24, 98) in
  let _uz = sh_wb(dst, 25, 0) in
  25 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _uz) & 0);
fn sh_tp_lit_s_auth(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 111) in
  let _u2 = sh_wb(dst, 2, 112) in
  let _u3 = sh_wb(dst, 3, 115) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 103) in
  let _u6 = sh_wb(dst, 6, 100) in
  let _u7 = sh_wb(dst, 7, 114) in
  let _u8 = sh_wb(dst, 8, 105) in
  let _u9 = sh_wb(dst, 9, 118) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 95) in
  let _u12 = sh_wb(dst, 12, 111) in
  let _u13 = sh_wb(dst, 13, 102) in
  let _u14 = sh_wb(dst, 14, 102) in
  let _u15 = sh_wb(dst, 15, 108) in
  let _u16 = sh_wb(dst, 16, 111) in
  let _u17 = sh_wb(dst, 17, 97) in
  let _u18 = sh_wb(dst, 18, 100) in
  let _u19 = sh_wb(dst, 19, 46) in
  let _u20 = sh_wb(dst, 20, 115) in
  let _u21 = sh_wb(dst, 21, 104) in
  let _uz = sh_wb(dst, 22, 0) in
  22 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _uz) & 0);
fn sh_tp_lit_s_keep(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 111) in
  let _u2 = sh_wb(dst, 2, 112) in
  let _u3 = sh_wb(dst, 3, 115) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 114) in
  let _u6 = sh_wb(dst, 6, 101) in
  let _u7 = sh_wb(dst, 7, 112) in
  let _u8 = sh_wb(dst, 8, 111) in
  let _u9 = sh_wb(dst, 9, 114) in
  let _u10 = sh_wb(dst, 10, 116) in
  let _u11 = sh_wb(dst, 11, 95) in
  let _u12 = sh_wb(dst, 12, 112) in
  let _u13 = sh_wb(dst, 13, 114) in
  let _u14 = sh_wb(dst, 14, 117) in
  let _u15 = sh_wb(dst, 15, 110) in
  let _u16 = sh_wb(dst, 16, 101) in
  let _u17 = sh_wb(dst, 17, 95) in
  let _u18 = sh_wb(dst, 18, 107) in
  let _u19 = sh_wb(dst, 19, 101) in
  let _u20 = sh_wb(dst, 20, 101) in
  let _u21 = sh_wb(dst, 21, 112) in
  let _u22 = sh_wb(dst, 22, 95) in
  let _u23 = sh_wb(dst, 23, 112) in
  let _u24 = sh_wb(dst, 24, 97) in
  let _u25 = sh_wb(dst, 25, 116) in
  let _u26 = sh_wb(dst, 26, 116) in
  let _u27 = sh_wb(dst, 27, 101) in
  let _u28 = sh_wb(dst, 28, 114) in
  let _u29 = sh_wb(dst, 29, 110) in
  let _u30 = sh_wb(dst, 30, 115) in
  let _u31 = sh_wb(dst, 31, 46) in
  let _u32 = sh_wb(dst, 32, 116) in
  let _u33 = sh_wb(dst, 33, 120) in
  let _u34 = sh_wb(dst, 34, 116) in
  let _uz = sh_wb(dst, 35, 0) in
  35 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _uz) & 0);
fn sh_tp_lit_s_rb(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 111) in
  let _u2 = sh_wb(dst, 2, 112) in
  let _u3 = sh_wb(dst, 3, 115) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 114) in
  let _u6 = sh_wb(dst, 6, 111) in
  let _u7 = sh_wb(dst, 7, 108) in
  let _u8 = sh_wb(dst, 8, 108) in
  let _u9 = sh_wb(dst, 9, 98) in
  let _u10 = sh_wb(dst, 10, 97) in
  let _u11 = sh_wb(dst, 11, 99) in
  let _u12 = sh_wb(dst, 12, 107) in
  let _u13 = sh_wb(dst, 13, 95) in
  let _u14 = sh_wb(dst, 14, 99) in
  let _u15 = sh_wb(dst, 15, 114) in
  let _u16 = sh_wb(dst, 16, 105) in
  let _u17 = sh_wb(dst, 17, 116) in
  let _u18 = sh_wb(dst, 18, 101) in
  let _u19 = sh_wb(dst, 19, 114) in
  let _u20 = sh_wb(dst, 20, 105) in
  let _u21 = sh_wb(dst, 21, 97) in
  let _u22 = sh_wb(dst, 22, 46) in
  let _u23 = sh_wb(dst, 23, 106) in
  let _u24 = sh_wb(dst, 24, 115) in
  let _u25 = sh_wb(dst, 25, 111) in
  let _u26 = sh_wb(dst, 26, 110) in
  let _uz = sh_wb(dst, 27, 0) in
  27 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _uz) & 0);
fn sh_tp_lit_s_c1(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 100) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 116) in
  let _u4 = sh_wb(dst, 4, 97) in
  let _u5 = sh_wb(dst, 5, 47) in
  let _u6 = sh_wb(dst, 6, 115) in
  let _u7 = sh_wb(dst, 7, 116) in
  let _u8 = sh_wb(dst, 8, 114) in
  let _u9 = sh_wb(dst, 9, 101) in
  let _u10 = sh_wb(dst, 10, 97) in
  let _u11 = sh_wb(dst, 11, 109) in
  let _uz = sh_wb(dst, 12, 0) in
  12 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _uz) & 0);
fn sh_tp_lit_s_c2(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 114) in
  let _u2 = sh_wb(dst, 2, 101) in
  let _u3 = sh_wb(dst, 3, 112) in
  let _u4 = sh_wb(dst, 4, 111) in
  let _u5 = sh_wb(dst, 5, 114) in
  let _u6 = sh_wb(dst, 6, 116) in
  let _u7 = sh_wb(dst, 7, 115) in
  let _uz = sh_wb(dst, 8, 0) in
  8 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _uz) & 0);
fn sh_tp_lit_s_c3(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 100) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 116) in
  let _u4 = sh_wb(dst, 4, 97) in
  let _u5 = sh_wb(dst, 5, 47) in
  let _u6 = sh_wb(dst, 6, 101) in
  let _u7 = sh_wb(dst, 7, 118) in
  let _u8 = sh_wb(dst, 8, 101) in
  let _u9 = sh_wb(dst, 9, 110) in
  let _u10 = sh_wb(dst, 10, 116) in
  let _u11 = sh_wb(dst, 11, 115) in
  let _u12 = sh_wb(dst, 12, 47) in
  let _u13 = sh_wb(dst, 13, 114) in
  let _u14 = sh_wb(dst, 14, 97) in
  let _u15 = sh_wb(dst, 15, 119) in
  let _uz = sh_wb(dst, 16, 0) in
  16 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _uz) & 0);
fn sh_tp_lit_j_ok(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 123) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 115) in
  let _u3 = sh_wb(dst, 3, 99) in
  let _u4 = sh_wb(dst, 4, 104) in
  let _u5 = sh_wb(dst, 5, 101) in
  let _u6 = sh_wb(dst, 6, 109) in
  let _u7 = sh_wb(dst, 7, 97) in
  let _u8 = sh_wb(dst, 8, 34) in
  let _u9 = sh_wb(dst, 9, 58) in
  let _u10 = sh_wb(dst, 10, 49) in
  let _u11 = sh_wb(dst, 11, 44) in
  let _u12 = sh_wb(dst, 12, 34) in
  let _u13 = sh_wb(dst, 13, 109) in
  let _u14 = sh_wb(dst, 14, 111) in
  let _u15 = sh_wb(dst, 15, 100) in
  let _u16 = sh_wb(dst, 16, 101) in
  let _u17 = sh_wb(dst, 17, 34) in
  let _u18 = sh_wb(dst, 18, 58) in
  let _u19 = sh_wb(dst, 19, 34) in
  let _u20 = sh_wb(dst, 20, 100) in
  let _u21 = sh_wb(dst, 21, 114) in
  let _u22 = sh_wb(dst, 22, 121) in
  let _u23 = sh_wb(dst, 23, 45) in
  let _u24 = sh_wb(dst, 24, 114) in
  let _u25 = sh_wb(dst, 25, 117) in
  let _u26 = sh_wb(dst, 26, 110) in
  let _u27 = sh_wb(dst, 27, 34) in
  let _u28 = sh_wb(dst, 28, 44) in
  let _u29 = sh_wb(dst, 29, 34) in
  let _u30 = sh_wb(dst, 30, 115) in
  let _u31 = sh_wb(dst, 31, 116) in
  let _u32 = sh_wb(dst, 32, 97) in
  let _u33 = sh_wb(dst, 33, 116) in
  let _u34 = sh_wb(dst, 34, 101) in
  let _u35 = sh_wb(dst, 35, 34) in
  let _u36 = sh_wb(dst, 36, 58) in
  let _u37 = sh_wb(dst, 37, 34) in
  let _u38 = sh_wb(dst, 38, 118) in
  let _u39 = sh_wb(dst, 39, 101) in
  let _u40 = sh_wb(dst, 40, 114) in
  let _u41 = sh_wb(dst, 41, 105) in
  let _u42 = sh_wb(dst, 42, 102) in
  let _u43 = sh_wb(dst, 43, 105) in
  let _u44 = sh_wb(dst, 44, 101) in
  let _u45 = sh_wb(dst, 45, 100) in
  let _u46 = sh_wb(dst, 46, 45) in
  let _u47 = sh_wb(dst, 47, 112) in
  let _u48 = sh_wb(dst, 48, 114) in
  let _u49 = sh_wb(dst, 49, 111) in
  let _u50 = sh_wb(dst, 50, 116) in
  let _u51 = sh_wb(dst, 51, 101) in
  let _u52 = sh_wb(dst, 52, 99) in
  let _u53 = sh_wb(dst, 53, 116) in
  let _u54 = sh_wb(dst, 54, 101) in
  let _u55 = sh_wb(dst, 55, 100) in
  let _u56 = sh_wb(dst, 56, 45) in
  let _u57 = sh_wb(dst, 57, 110) in
  let _u58 = sh_wb(dst, 58, 97) in
  let _u59 = sh_wb(dst, 59, 116) in
  let _u60 = sh_wb(dst, 60, 105) in
  let _u61 = sh_wb(dst, 61, 118) in
  let _u62 = sh_wb(dst, 62, 101) in
  let _u63 = sh_wb(dst, 63, 45) in
  let _u64 = sh_wb(dst, 64, 97) in
  let _u65 = sh_wb(dst, 65, 117) in
  let _u66 = sh_wb(dst, 66, 116) in
  let _u67 = sh_wb(dst, 67, 104) in
  let _u68 = sh_wb(dst, 68, 111) in
  let _u69 = sh_wb(dst, 69, 114) in
  let _u70 = sh_wb(dst, 70, 105) in
  let _u71 = sh_wb(dst, 71, 116) in
  let _u72 = sh_wb(dst, 72, 121) in
  let _u73 = sh_wb(dst, 73, 34) in
  let _u74 = sh_wb(dst, 74, 44) in
  let _u75 = sh_wb(dst, 75, 34) in
  let _u76 = sh_wb(dst, 76, 114) in
  let _u77 = sh_wb(dst, 77, 111) in
  let _u78 = sh_wb(dst, 78, 111) in
  let _u79 = sh_wb(dst, 79, 116) in
  let _u80 = sh_wb(dst, 80, 95) in
  let _u81 = sh_wb(dst, 81, 111) in
  let _u82 = sh_wb(dst, 82, 107) in
  let _u83 = sh_wb(dst, 83, 34) in
  let _u84 = sh_wb(dst, 84, 58) in
  let _uz = sh_wb(dst, 85, 0) in
  85 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _u56 + _u57 + _u58 + _u59 + _u60 + _u61 + _u62 + _u63 + _u64 + _u65 + _u66 + _u67 + _u68 + _u69 + _u70 + _u71 + _u72 + _u73 + _u74 + _u75 + _u76 + _u77 + _u78 + _u79 + _u80 + _u81 + _u82 + _u83 + _u84 + _uz) & 0);
fn sh_tp_lit_j_fc(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 123) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 115) in
  let _u3 = sh_wb(dst, 3, 99) in
  let _u4 = sh_wb(dst, 4, 104) in
  let _u5 = sh_wb(dst, 5, 101) in
  let _u6 = sh_wb(dst, 6, 109) in
  let _u7 = sh_wb(dst, 7, 97) in
  let _u8 = sh_wb(dst, 8, 34) in
  let _u9 = sh_wb(dst, 9, 58) in
  let _u10 = sh_wb(dst, 10, 49) in
  let _u11 = sh_wb(dst, 11, 44) in
  let _u12 = sh_wb(dst, 12, 34) in
  let _u13 = sh_wb(dst, 13, 109) in
  let _u14 = sh_wb(dst, 14, 111) in
  let _u15 = sh_wb(dst, 15, 100) in
  let _u16 = sh_wb(dst, 16, 101) in
  let _u17 = sh_wb(dst, 17, 34) in
  let _u18 = sh_wb(dst, 18, 58) in
  let _u19 = sh_wb(dst, 19, 34) in
  let _u20 = sh_wb(dst, 20, 100) in
  let _u21 = sh_wb(dst, 21, 114) in
  let _u22 = sh_wb(dst, 22, 121) in
  let _u23 = sh_wb(dst, 23, 45) in
  let _u24 = sh_wb(dst, 24, 114) in
  let _u25 = sh_wb(dst, 25, 117) in
  let _u26 = sh_wb(dst, 26, 110) in
  let _u27 = sh_wb(dst, 27, 34) in
  let _u28 = sh_wb(dst, 28, 44) in
  let _u29 = sh_wb(dst, 29, 34) in
  let _u30 = sh_wb(dst, 30, 115) in
  let _u31 = sh_wb(dst, 31, 116) in
  let _u32 = sh_wb(dst, 32, 97) in
  let _u33 = sh_wb(dst, 33, 116) in
  let _u34 = sh_wb(dst, 34, 101) in
  let _u35 = sh_wb(dst, 35, 34) in
  let _u36 = sh_wb(dst, 36, 58) in
  let _u37 = sh_wb(dst, 37, 34) in
  let _u38 = sh_wb(dst, 38, 102) in
  let _u39 = sh_wb(dst, 39, 97) in
  let _u40 = sh_wb(dst, 40, 105) in
  let _u41 = sh_wb(dst, 41, 108) in
  let _u42 = sh_wb(dst, 42, 45) in
  let _u43 = sh_wb(dst, 43, 99) in
  let _u44 = sh_wb(dst, 44, 108) in
  let _u45 = sh_wb(dst, 45, 111) in
  let _u46 = sh_wb(dst, 46, 115) in
  let _u47 = sh_wb(dst, 47, 101) in
  let _u48 = sh_wb(dst, 48, 100) in
  let _u49 = sh_wb(dst, 49, 34) in
  let _u50 = sh_wb(dst, 50, 44) in
  let _u51 = sh_wb(dst, 51, 34) in
  let _u52 = sh_wb(dst, 52, 114) in
  let _u53 = sh_wb(dst, 53, 111) in
  let _u54 = sh_wb(dst, 54, 111) in
  let _u55 = sh_wb(dst, 55, 116) in
  let _u56 = sh_wb(dst, 56, 95) in
  let _u57 = sh_wb(dst, 57, 111) in
  let _u58 = sh_wb(dst, 58, 107) in
  let _u59 = sh_wb(dst, 59, 34) in
  let _u60 = sh_wb(dst, 60, 58) in
  let _uz = sh_wb(dst, 61, 0) in
  61 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _u56 + _u57 + _u58 + _u59 + _u60 + _uz) & 0);
fn sh_tp_lit_j_au(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 117) in
  let _u4 = sh_wb(dst, 4, 116) in
  let _u5 = sh_wb(dst, 5, 104) in
  let _u6 = sh_wb(dst, 6, 111) in
  let _u7 = sh_wb(dst, 7, 114) in
  let _u8 = sh_wb(dst, 8, 105) in
  let _u9 = sh_wb(dst, 9, 116) in
  let _u10 = sh_wb(dst, 10, 121) in
  let _u11 = sh_wb(dst, 11, 95) in
  let _u12 = sh_wb(dst, 12, 111) in
  let _u13 = sh_wb(dst, 13, 107) in
  let _u14 = sh_wb(dst, 14, 34) in
  let _u15 = sh_wb(dst, 15, 58) in
  let _uz = sh_wb(dst, 16, 0) in
  16 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _uz) & 0);
fn sh_tp_lit_j_kp(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 107) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 101) in
  let _u5 = sh_wb(dst, 5, 112) in
  let _u6 = sh_wb(dst, 6, 95) in
  let _u7 = sh_wb(dst, 7, 111) in
  let _u8 = sh_wb(dst, 8, 107) in
  let _u9 = sh_wb(dst, 9, 34) in
  let _u10 = sh_wb(dst, 10, 58) in
  let _uz = sh_wb(dst, 11, 0) in
  11 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _uz) & 0);
fn sh_tp_lit_j_rb(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 114) in
  let _u3 = sh_wb(dst, 3, 111) in
  let _u4 = sh_wb(dst, 4, 108) in
  let _u5 = sh_wb(dst, 5, 108) in
  let _u6 = sh_wb(dst, 6, 98) in
  let _u7 = sh_wb(dst, 7, 97) in
  let _u8 = sh_wb(dst, 8, 99) in
  let _u9 = sh_wb(dst, 9, 107) in
  let _u10 = sh_wb(dst, 10, 95) in
  let _u11 = sh_wb(dst, 11, 111) in
  let _u12 = sh_wb(dst, 12, 107) in
  let _u13 = sh_wb(dst, 13, 34) in
  let _u14 = sh_wb(dst, 14, 58) in
  let _uz = sh_wb(dst, 15, 0) in
  15 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _uz) & 0);
fn sh_tp_lit_j_co(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 99) in
  let _u3 = sh_wb(dst, 3, 111) in
  let _u4 = sh_wb(dst, 4, 110) in
  let _u5 = sh_wb(dst, 5, 100) in
  let _u6 = sh_wb(dst, 6, 95) in
  let _u7 = sh_wb(dst, 7, 111) in
  let _u8 = sh_wb(dst, 8, 107) in
  let _u9 = sh_wb(dst, 9, 34) in
  let _u10 = sh_wb(dst, 10, 58) in
  let _uz = sh_wb(dst, 11, 0) in
  11 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _uz) & 0);
fn sh_tp_lit_j_end(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 44) in
  let _u1 = sh_wb(dst, 1, 34) in
  let _u2 = sh_wb(dst, 2, 99) in
  let _u3 = sh_wb(dst, 3, 111) in
  let _u4 = sh_wb(dst, 4, 110) in
  let _u5 = sh_wb(dst, 5, 100) in
  let _u6 = sh_wb(dst, 6, 95) in
  let _u7 = sh_wb(dst, 7, 116) in
  let _u8 = sh_wb(dst, 8, 111) in
  let _u9 = sh_wb(dst, 9, 116) in
  let _u10 = sh_wb(dst, 10, 97) in
  let _u11 = sh_wb(dst, 11, 108) in
  let _u12 = sh_wb(dst, 12, 34) in
  let _u13 = sh_wb(dst, 13, 58) in
  let _u14 = sh_wb(dst, 14, 51) in
  let _u15 = sh_wb(dst, 15, 125) in
  let _u16 = sh_wb(dst, 16, 10) in
  let _uz = sh_wb(dst, 17, 0) in
  17 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _uz) & 0);

/// Appends suffix[0..slen] onto root[0..rlen] in dst (\0-terminated).
fn sh_tp_copy_step(off:int, i:int, dst:int, src:int, len:int) -> int =
  (i >= len || off >= 1020) ? off : (let _w = sh_wb(dst, off, sh_cb(src, i)) in (off + 1) + (_w & 0));

fn sh_tp_join(dst:int, root:int, rlen:int, suf:int, slen:int) -> int =
  let o1 = iterate(sh_tp_copy_step, 760, 0, dst, root, rlen) in
  let o2 = iterate(sh_tp_copy_step, 250, o1, dst, suf, slen) in
  let _z = sh_wb(dst, o2, 0) in
  o2 + (_z & 0);

/// Returns 1 if st_mode is a directory (S_IFDIR).
fn sh_tp_is_dir_mode(mode:int) -> int =
  (mode & 61440) == 16384 ? 1 : 0;

/// Returns 1 if st_mode is a regular file (S_IFREG).
fn sh_tp_is_reg_mode(mode:int) -> int =
  (mode & 61440) == 32768 ? 1 : 0;

/// Returns 1 if first non-whitespace byte of JSON buffer is '{' (123) or '[' (91).
fn sh_tp_json_head_step(acc:int, i:int, buf:int, n:int) -> int =
  let st = acc >> 32 in
  (st != 0 || i >= n) ? acc : (
    let ch = sh_cb(buf, i) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? acc : (
      (ch == 123 || ch == 91) ? ((1 << 32) | i) : ((2 << 32) | i)
    )
  );

fn sh_tp_json_head_ok(buf:int, n:int) -> int =
  n <= 0 ? 0 : (
    let acc = iterate(sh_tp_json_head_step, 256, 0, buf, n) in
    ((acc >> 32) == 1) ? 1 : 0
  );

effect(openat, close, mmap)
fn sh_tp_stat_dir(pathp:int, sb:int) -> int =
  sys_stat(pathp, sb) == 0 ? sh_tp_is_dir_mode(sh_rc_u32(sb, 24)) : 0;

effect(openat, close, mmap)
fn sh_tp_stat_reg_nonempty(pathp:int, sb:int) -> int =
  sys_stat(pathp, sb) == 0 ? ((sh_tp_is_reg_mode(sh_rc_u32(sb, 24)) == 1 && sh_get(sb, 48) > 0) ? 1 : 0) : 0;

effect(openat, read, close, mmap)
fn sh_tp_check_rollback_json(pathp:int, sb:int, rbuf:int) -> int =
  sh_tp_stat_reg_nonempty(pathp, sb) == 0 ? 0 : (
    let fd = w27_subh_fx_open_ro(pathp) in
    fd < 0 ? 0 : (
      let nr = w27_subh_fx_read(fd, rbuf, 512) in
      let _cl = w27_subh_fx_close(fd) in
      sh_tp_json_head_ok(rbuf, nr) + (_cl & 0)
    )
  );

/// Measures C-string length up to max 1020 bytes.
fn sh_tp_cslen_step(acc:int, i:int, buf:int) -> int =
  let done = (acc >> 32) & 1 in
  done == 1 ? acc : (sh_cb(buf, i) == 0 ? ((1 << 32) | i) : (i + 1));

fn sh_tp_cslen(buf:int) -> int =
  let acc = iterate(sh_tp_cslen_step, 1020, 0, buf) in
  acc & 65535;

/// Runs read-only trading-lab provenance invariant checks (no writes, no deletes).
effect(openat, read, write, close, mmap)
fn sh_tp_run(mem:int) -> int =
  let rootp = mem + 960000 in
  let rlen = sh_tp_cslen(rootp) in
  let pbuf = mem + 961024 in
  let suf = mem + 962048 in
  let sb = mem + 962560 in
  let rbuf = mem + 962816 in
  let out = mem + 964096 in
  let tmp = mem + 965120 in
  let root_ok = sh_tp_stat_dir(rootp, sb) in
  let _j1 = sh_tp_join(pbuf, rootp, rlen, suf, sh_tp_lit_s_auth(suf)) in
  let auth_ok = sh_tp_stat_reg_nonempty(pbuf, sb) in
  let _j2 = sh_tp_join(pbuf, rootp, rlen, suf, sh_tp_lit_s_keep(suf)) in
  let keep_ok = sh_tp_stat_reg_nonempty(pbuf, sb) in
  let _j3 = sh_tp_join(pbuf, rootp, rlen, suf, sh_tp_lit_s_rb(suf)) in
  let rb_ok = sh_tp_check_rollback_json(pbuf, sb, rbuf) in
  let _j4 = sh_tp_join(pbuf, rootp, rlen, suf, sh_tp_lit_s_c1(suf)) in
  let c1 = sh_tp_stat_dir(pbuf, sb) in
  let _j5 = sh_tp_join(pbuf, rootp, rlen, suf, sh_tp_lit_s_c2(suf)) in
  let c2 = sh_tp_stat_dir(pbuf, sb) in
  let _j6 = sh_tp_join(pbuf, rootp, rlen, suf, sh_tp_lit_s_c3(suf)) in
  let c3 = sh_tp_stat_dir(pbuf, sb) in
  let cond_ok = c1 + c2 + c3 in
  let all_ok = (root_ok == 1 && auth_ok == 1 && keep_ok == 1 && rb_ok == 1 && cond_ok == 3) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1000, tmp, all_ok == 1 ? sh_tp_lit_j_ok(tmp) : sh_tp_lit_j_fc(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1000, 48 + root_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1000, tmp, sh_tp_lit_j_au(tmp)) in
  let o4 = sh_rr_append_ch(out, o3, 1000, 48 + auth_ok) in
  let o5 = sh_rr_append_bytes(out, o4, 1000, tmp, sh_tp_lit_j_kp(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1000, 48 + keep_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1000, tmp, sh_tp_lit_j_rb(tmp)) in
  let o8 = sh_rr_append_ch(out, o7, 1000, 48 + rb_ok) in
  let o9 = sh_rr_append_bytes(out, o8, 1000, tmp, sh_tp_lit_j_co(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1000, 48 + cond_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1000, tmp, sh_tp_lit_j_end(tmp)) in
  let uw = sys_write(1, out, o11) in
  (all_ok == 1 ? 0 : 2) + ((_j1 + _j2 + _j3 + _j4 + _j5 + _j6 + uw) & 0);

effect(mmap)
fn sh_tp_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (idx + 1) : (
      sh_tp_is_root_flag(tmp, al) == 1 ? (
        idx + 1 >= argc ? ((1 << 32) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (idx + 2) + (_z & 0))
        )
      ) : ((1 << 32) | idx)
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --trading-provenance [--dry-run] [--root <dir>] strictly (fail-closed rc=64).
fn sh_tp_cli(mem:int, argc:int) -> int =
  let _ur = sh_tp_lit_def_root(mem + 960000) in
  let acc = iterate(sh_tp_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_tp_run(mem) + (_ur & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --trading-provenance flags, mode checks, and JSON head validation.
fn sh_tp_selftest(mem:int) -> int =
  let b = mem + 965120 in
  let _u1 = sh_tp_lit_f1(b) in
  let c1 = (sh_tp_is_flag(b, 20) == 1 && sh_tp_is_flag(b, 21) == 0) ? 1 : 0 in
  let _u2 = sh_tp_lit_f2(b) in
  let c2 = (sh_tp_is_selftest_flag(b, 29) == 1 && sh_tp_is_selftest_flag(b, 30) == 0) ? 1 : 0 in
  let c3 = (sh_tp_is_dir_mode(16877) == 1 && sh_tp_is_dir_mode(33188) == 0) ? 1 : 0 in
  let c4 = (sh_tp_is_reg_mode(33188) == 1 && sh_tp_is_reg_mode(16877) == 0) ? 1 : 0 in
  let _w1 = sh_wb(b, 0, 32) in let _w2 = sh_wb(b, 1, 123) in
  let c5 = sh_tp_json_head_ok(b, 2) == 1 ? 1 : 0 in
  let _w3 = sh_wb(b, 1, 120) in
  let c6 = sh_tp_json_head_ok(b, 2) == 0 ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_TRADING_PROVENANCE_SELFTEST=PASS cases=6/6\n", 46) in uw & 0) :
            (let uw = sys_write(2, "GS_TRADING_PROVENANCE_SELFTEST=FAIL\n", 36) in 2 + (uw & 0));

// --- read-only --recovery-pending-converge slice (zero-libc, no recursion) ---
fn sh_rpc_is_flag(p:int, n:int) -> int =
  (n == 27 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 114 && sh_cb(p, 3) == 101 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 111 && sh_cb(p, 6) == 118 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 114 && sh_cb(p, 9) == 121 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 112 && sh_cb(p, 12) == 101 && sh_cb(p, 13) == 110 && sh_cb(p, 14) == 100 && sh_cb(p, 15) == 105 && sh_cb(p, 16) == 110 && sh_cb(p, 17) == 103 && sh_cb(p, 18) == 45 && sh_cb(p, 19) == 99 && sh_cb(p, 20) == 111 && sh_cb(p, 21) == 110 && sh_cb(p, 22) == 118 && sh_cb(p, 23) == 101 && sh_cb(p, 24) == 114 && sh_cb(p, 25) == 103 && sh_cb(p, 26) == 101) ? 1 : 0;
fn sh_rpc_is_selftest_flag(p:int, n:int) -> int =
  (n == 36 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 114 && sh_cb(p, 3) == 101 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 111 && sh_cb(p, 6) == 118 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 114 && sh_cb(p, 9) == 121 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 112 && sh_cb(p, 12) == 101 && sh_cb(p, 13) == 110 && sh_cb(p, 14) == 100 && sh_cb(p, 15) == 105 && sh_cb(p, 16) == 110 && sh_cb(p, 17) == 103 && sh_cb(p, 18) == 45 && sh_cb(p, 19) == 99 && sh_cb(p, 20) == 111 && sh_cb(p, 21) == 110 && sh_cb(p, 22) == 118 && sh_cb(p, 23) == 101 && sh_cb(p, 24) == 114 && sh_cb(p, 25) == 103 && sh_cb(p, 26) == 101 && sh_cb(p, 27) == 45 && sh_cb(p, 28) == 115 && sh_cb(p, 29) == 101 && sh_cb(p, 30) == 108 && sh_cb(p, 31) == 102 && sh_cb(p, 32) == 116 && sh_cb(p, 33) == 101 && sh_cb(p, 34) == 115 && sh_cb(p, 35) == 116) ? 1 : 0;
fn sh_rpc_is_caps_flag(p:int, n:int) -> int =
  (n == 10 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 99 && sh_cb(p, 3) == 97 && sh_cb(p, 4) == 112 && sh_cb(p, 5) == 115 && sh_cb(p, 6) == 45 && sh_cb(p, 7) == 100 && sh_cb(p, 8) == 105 && sh_cb(p, 9) == 114) ? 1 : 0;
fn sh_rpc_is_staging_flag(p:int, n:int) -> int =
  (n == 13 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 116 && sh_cb(p, 4) == 97 && sh_cb(p, 5) == 103 && sh_cb(p, 6) == 105 && sh_cb(p, 7) == 110 && sh_cb(p, 8) == 103 && sh_cb(p, 9) == 45 && sh_cb(p, 10) == 100 && sh_cb(p, 11) == 105 && sh_cb(p, 12) == 114) ? 1 : 0;
fn sh_rpc_is_lock_flag(p:int, n:int) -> int =
  (n == 6 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107) ? 1 : 0;
fn sh_rpc_lit_def_caps(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 118) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 114) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 108) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 98) in
  let _u8 = sh_wb(dst, 8, 47) in
  let _u9 = sh_wb(dst, 9, 115) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 118) in
  let _u13 = sh_wb(dst, 13, 101) in
  let _u14 = sh_wb(dst, 14, 114) in
  let _u15 = sh_wb(dst, 15, 45) in
  let _u16 = sh_wb(dst, 16, 115) in
  let _u17 = sh_wb(dst, 17, 116) in
  let _u18 = sh_wb(dst, 18, 111) in
  let _u19 = sh_wb(dst, 19, 114) in
  let _u20 = sh_wb(dst, 20, 97) in
  let _u21 = sh_wb(dst, 21, 103) in
  let _u22 = sh_wb(dst, 22, 101) in
  let _u23 = sh_wb(dst, 23, 45) in
  let _u24 = sh_wb(dst, 24, 103) in
  let _u25 = sh_wb(dst, 25, 99) in
  let _u26 = sh_wb(dst, 26, 47) in
  let _u27 = sh_wb(dst, 27, 114) in
  let _u28 = sh_wb(dst, 28, 101) in
  let _u29 = sh_wb(dst, 29, 99) in
  let _u30 = sh_wb(dst, 30, 111) in
  let _u31 = sh_wb(dst, 31, 118) in
  let _u32 = sh_wb(dst, 32, 101) in
  let _u33 = sh_wb(dst, 33, 114) in
  let _u34 = sh_wb(dst, 34, 121) in
  let _u35 = sh_wb(dst, 35, 47) in
  let _u36 = sh_wb(dst, 36, 99) in
  let _u37 = sh_wb(dst, 37, 97) in
  let _u38 = sh_wb(dst, 38, 112) in
  let _u39 = sh_wb(dst, 39, 115) in
  let _u40 = sh_wb(dst, 40, 117) in
  let _u41 = sh_wb(dst, 41, 108) in
  let _u42 = sh_wb(dst, 42, 101) in
  let _u43 = sh_wb(dst, 43, 115) in
  let _uz = sh_wb(dst, 44, 0) in
  44 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _uz) & 0);
fn sh_rpc_lit_def_staging(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 118) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 114) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 108) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 98) in
  let _u8 = sh_wb(dst, 8, 47) in
  let _u9 = sh_wb(dst, 9, 115) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 118) in
  let _u13 = sh_wb(dst, 13, 101) in
  let _u14 = sh_wb(dst, 14, 114) in
  let _u15 = sh_wb(dst, 15, 45) in
  let _u16 = sh_wb(dst, 16, 115) in
  let _u17 = sh_wb(dst, 17, 116) in
  let _u18 = sh_wb(dst, 18, 111) in
  let _u19 = sh_wb(dst, 19, 114) in
  let _u20 = sh_wb(dst, 20, 97) in
  let _u21 = sh_wb(dst, 21, 103) in
  let _u22 = sh_wb(dst, 22, 101) in
  let _u23 = sh_wb(dst, 23, 45) in
  let _u24 = sh_wb(dst, 24, 103) in
  let _u25 = sh_wb(dst, 25, 99) in
  let _u26 = sh_wb(dst, 26, 47) in
  let _u27 = sh_wb(dst, 27, 114) in
  let _u28 = sh_wb(dst, 28, 101) in
  let _u29 = sh_wb(dst, 29, 99) in
  let _u30 = sh_wb(dst, 30, 111) in
  let _u31 = sh_wb(dst, 31, 118) in
  let _u32 = sh_wb(dst, 32, 101) in
  let _u33 = sh_wb(dst, 33, 114) in
  let _u34 = sh_wb(dst, 34, 121) in
  let _u35 = sh_wb(dst, 35, 47) in
  let _u36 = sh_wb(dst, 36, 115) in
  let _u37 = sh_wb(dst, 37, 116) in
  let _u38 = sh_wb(dst, 38, 97) in
  let _u39 = sh_wb(dst, 39, 103) in
  let _u40 = sh_wb(dst, 40, 105) in
  let _u41 = sh_wb(dst, 41, 110) in
  let _u42 = sh_wb(dst, 42, 103) in
  let _uz = sh_wb(dst, 43, 0) in
  43 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _uz) & 0);
fn sh_rpc_lit_def_lock(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 118) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 114) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 108) in
  let _u6 = sh_wb(dst, 6, 111) in
  let _u7 = sh_wb(dst, 7, 99) in
  let _u8 = sh_wb(dst, 8, 107) in
  let _u9 = sh_wb(dst, 9, 47) in
  let _u10 = sh_wb(dst, 10, 115) in
  let _u11 = sh_wb(dst, 11, 101) in
  let _u12 = sh_wb(dst, 12, 114) in
  let _u13 = sh_wb(dst, 13, 118) in
  let _u14 = sh_wb(dst, 14, 101) in
  let _u15 = sh_wb(dst, 15, 114) in
  let _u16 = sh_wb(dst, 16, 45) in
  let _u17 = sh_wb(dst, 17, 115) in
  let _u18 = sh_wb(dst, 18, 116) in
  let _u19 = sh_wb(dst, 19, 111) in
  let _u20 = sh_wb(dst, 20, 114) in
  let _u21 = sh_wb(dst, 21, 97) in
  let _u22 = sh_wb(dst, 22, 103) in
  let _u23 = sh_wb(dst, 23, 101) in
  let _u24 = sh_wb(dst, 24, 45) in
  let _u25 = sh_wb(dst, 25, 103) in
  let _u26 = sh_wb(dst, 26, 99) in
  let _u27 = sh_wb(dst, 27, 45) in
  let _u28 = sh_wb(dst, 28, 114) in
  let _u29 = sh_wb(dst, 29, 101) in
  let _u30 = sh_wb(dst, 30, 99) in
  let _u31 = sh_wb(dst, 31, 111) in
  let _u32 = sh_wb(dst, 32, 118) in
  let _u33 = sh_wb(dst, 33, 101) in
  let _u34 = sh_wb(dst, 34, 114) in
  let _u35 = sh_wb(dst, 35, 121) in
  let _u36 = sh_wb(dst, 36, 46) in
  let _u37 = sh_wb(dst, 37, 108) in
  let _u38 = sh_wb(dst, 38, 111) in
  let _u39 = sh_wb(dst, 39, 99) in
  let _u40 = sh_wb(dst, 40, 107) in
  let _uz = sh_wb(dst, 41, 0) in
  41 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _uz) & 0);
fn sh_rpc_lit_f1(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 45) in
  let _u1 = sh_wb(dst, 1, 45) in
  let _u2 = sh_wb(dst, 2, 114) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 99) in
  let _u5 = sh_wb(dst, 5, 111) in
  let _u6 = sh_wb(dst, 6, 118) in
  let _u7 = sh_wb(dst, 7, 101) in
  let _u8 = sh_wb(dst, 8, 114) in
  let _u9 = sh_wb(dst, 9, 121) in
  let _u10 = sh_wb(dst, 10, 45) in
  let _u11 = sh_wb(dst, 11, 112) in
  let _u12 = sh_wb(dst, 12, 101) in
  let _u13 = sh_wb(dst, 13, 110) in
  let _u14 = sh_wb(dst, 14, 100) in
  let _u15 = sh_wb(dst, 15, 105) in
  let _u16 = sh_wb(dst, 16, 110) in
  let _u17 = sh_wb(dst, 17, 103) in
  let _u18 = sh_wb(dst, 18, 45) in
  let _u19 = sh_wb(dst, 19, 99) in
  let _u20 = sh_wb(dst, 20, 111) in
  let _u21 = sh_wb(dst, 21, 110) in
  let _u22 = sh_wb(dst, 22, 118) in
  let _u23 = sh_wb(dst, 23, 101) in
  let _u24 = sh_wb(dst, 24, 114) in
  let _u25 = sh_wb(dst, 25, 103) in
  let _u26 = sh_wb(dst, 26, 101) in
  let _uz = sh_wb(dst, 27, 0) in
  27 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _uz) & 0);
fn sh_rpc_lit_f2(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 45) in
  let _u1 = sh_wb(dst, 1, 45) in
  let _u2 = sh_wb(dst, 2, 114) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 99) in
  let _u5 = sh_wb(dst, 5, 111) in
  let _u6 = sh_wb(dst, 6, 118) in
  let _u7 = sh_wb(dst, 7, 101) in
  let _u8 = sh_wb(dst, 8, 114) in
  let _u9 = sh_wb(dst, 9, 121) in
  let _u10 = sh_wb(dst, 10, 45) in
  let _u11 = sh_wb(dst, 11, 112) in
  let _u12 = sh_wb(dst, 12, 101) in
  let _u13 = sh_wb(dst, 13, 110) in
  let _u14 = sh_wb(dst, 14, 100) in
  let _u15 = sh_wb(dst, 15, 105) in
  let _u16 = sh_wb(dst, 16, 110) in
  let _u17 = sh_wb(dst, 17, 103) in
  let _u18 = sh_wb(dst, 18, 45) in
  let _u19 = sh_wb(dst, 19, 99) in
  let _u20 = sh_wb(dst, 20, 111) in
  let _u21 = sh_wb(dst, 21, 110) in
  let _u22 = sh_wb(dst, 22, 118) in
  let _u23 = sh_wb(dst, 23, 101) in
  let _u24 = sh_wb(dst, 24, 114) in
  let _u25 = sh_wb(dst, 25, 103) in
  let _u26 = sh_wb(dst, 26, 101) in
  let _u27 = sh_wb(dst, 27, 45) in
  let _u28 = sh_wb(dst, 28, 115) in
  let _u29 = sh_wb(dst, 29, 101) in
  let _u30 = sh_wb(dst, 30, 108) in
  let _u31 = sh_wb(dst, 31, 102) in
  let _u32 = sh_wb(dst, 32, 116) in
  let _u33 = sh_wb(dst, 33, 101) in
  let _u34 = sh_wb(dst, 34, 115) in
  let _u35 = sh_wb(dst, 35, 116) in
  let _uz = sh_wb(dst, 36, 0) in
  36 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _uz) & 0);
fn sh_rpc_lit_p1(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 71) in
  let _u1 = sh_wb(dst, 1, 83) in
  let _u2 = sh_wb(dst, 2, 95) in
  let _u3 = sh_wb(dst, 3, 82) in
  let _u4 = sh_wb(dst, 4, 69) in
  let _u5 = sh_wb(dst, 5, 67) in
  let _u6 = sh_wb(dst, 6, 79) in
  let _u7 = sh_wb(dst, 7, 86) in
  let _u8 = sh_wb(dst, 8, 69) in
  let _u9 = sh_wb(dst, 9, 82) in
  let _u10 = sh_wb(dst, 10, 89) in
  let _u11 = sh_wb(dst, 11, 95) in
  let _u12 = sh_wb(dst, 12, 80) in
  let _u13 = sh_wb(dst, 13, 69) in
  let _u14 = sh_wb(dst, 14, 78) in
  let _u15 = sh_wb(dst, 15, 68) in
  let _u16 = sh_wb(dst, 16, 73) in
  let _u17 = sh_wb(dst, 17, 78) in
  let _u18 = sh_wb(dst, 18, 71) in
  let _u19 = sh_wb(dst, 19, 95) in
  let _u20 = sh_wb(dst, 20, 67) in
  let _u21 = sh_wb(dst, 21, 79) in
  let _u22 = sh_wb(dst, 22, 78) in
  let _u23 = sh_wb(dst, 23, 86) in
  let _u24 = sh_wb(dst, 24, 69) in
  let _u25 = sh_wb(dst, 25, 82) in
  let _u26 = sh_wb(dst, 26, 71) in
  let _u27 = sh_wb(dst, 27, 69) in
  let _u28 = sh_wb(dst, 28, 61) in
  let _u29 = sh_wb(dst, 29, 80) in
  let _u30 = sh_wb(dst, 30, 65) in
  let _u31 = sh_wb(dst, 31, 83) in
  let _u32 = sh_wb(dst, 32, 83) in
  let _u33 = sh_wb(dst, 33, 32) in
  let _u34 = sh_wb(dst, 34, 109) in
  let _u35 = sh_wb(dst, 35, 111) in
  let _u36 = sh_wb(dst, 36, 100) in
  let _u37 = sh_wb(dst, 37, 101) in
  let _u38 = sh_wb(dst, 38, 61) in
  let _u39 = sh_wb(dst, 39, 100) in
  let _u40 = sh_wb(dst, 40, 114) in
  let _u41 = sh_wb(dst, 41, 121) in
  let _u42 = sh_wb(dst, 42, 45) in
  let _u43 = sh_wb(dst, 43, 114) in
  let _u44 = sh_wb(dst, 44, 117) in
  let _u45 = sh_wb(dst, 45, 110) in
  let _u46 = sh_wb(dst, 46, 32) in
  let _u47 = sh_wb(dst, 47, 99) in
  let _u48 = sh_wb(dst, 48, 97) in
  let _u49 = sh_wb(dst, 49, 112) in
  let _u50 = sh_wb(dst, 50, 115) in
  let _u51 = sh_wb(dst, 51, 117) in
  let _u52 = sh_wb(dst, 52, 108) in
  let _u53 = sh_wb(dst, 53, 101) in
  let _u54 = sh_wb(dst, 54, 115) in
  let _u55 = sh_wb(dst, 55, 61) in
  let _uz = sh_wb(dst, 56, 0) in
  56 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _uz) & 0);
fn sh_rpc_lit_p2(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 71) in
  let _u1 = sh_wb(dst, 1, 83) in
  let _u2 = sh_wb(dst, 2, 95) in
  let _u3 = sh_wb(dst, 3, 82) in
  let _u4 = sh_wb(dst, 4, 69) in
  let _u5 = sh_wb(dst, 5, 67) in
  let _u6 = sh_wb(dst, 6, 79) in
  let _u7 = sh_wb(dst, 7, 86) in
  let _u8 = sh_wb(dst, 8, 69) in
  let _u9 = sh_wb(dst, 9, 82) in
  let _u10 = sh_wb(dst, 10, 89) in
  let _u11 = sh_wb(dst, 11, 95) in
  let _u12 = sh_wb(dst, 12, 80) in
  let _u13 = sh_wb(dst, 13, 69) in
  let _u14 = sh_wb(dst, 14, 78) in
  let _u15 = sh_wb(dst, 15, 68) in
  let _u16 = sh_wb(dst, 16, 73) in
  let _u17 = sh_wb(dst, 17, 78) in
  let _u18 = sh_wb(dst, 18, 71) in
  let _u19 = sh_wb(dst, 19, 95) in
  let _u20 = sh_wb(dst, 20, 67) in
  let _u21 = sh_wb(dst, 21, 79) in
  let _u22 = sh_wb(dst, 22, 78) in
  let _u23 = sh_wb(dst, 23, 86) in
  let _u24 = sh_wb(dst, 24, 69) in
  let _u25 = sh_wb(dst, 25, 82) in
  let _u26 = sh_wb(dst, 26, 71) in
  let _u27 = sh_wb(dst, 27, 69) in
  let _u28 = sh_wb(dst, 28, 61) in
  let _u29 = sh_wb(dst, 29, 70) in
  let _u30 = sh_wb(dst, 30, 65) in
  let _u31 = sh_wb(dst, 31, 73) in
  let _u32 = sh_wb(dst, 32, 76) in
  let _u33 = sh_wb(dst, 33, 32) in
  let _u34 = sh_wb(dst, 34, 109) in
  let _u35 = sh_wb(dst, 35, 111) in
  let _u36 = sh_wb(dst, 36, 100) in
  let _u37 = sh_wb(dst, 37, 101) in
  let _u38 = sh_wb(dst, 38, 61) in
  let _u39 = sh_wb(dst, 39, 100) in
  let _u40 = sh_wb(dst, 40, 114) in
  let _u41 = sh_wb(dst, 41, 121) in
  let _u42 = sh_wb(dst, 42, 45) in
  let _u43 = sh_wb(dst, 43, 114) in
  let _u44 = sh_wb(dst, 44, 117) in
  let _u45 = sh_wb(dst, 45, 110) in
  let _u46 = sh_wb(dst, 46, 32) in
  let _u47 = sh_wb(dst, 47, 99) in
  let _u48 = sh_wb(dst, 48, 97) in
  let _u49 = sh_wb(dst, 49, 112) in
  let _u50 = sh_wb(dst, 50, 115) in
  let _u51 = sh_wb(dst, 51, 117) in
  let _u52 = sh_wb(dst, 52, 108) in
  let _u53 = sh_wb(dst, 53, 101) in
  let _u54 = sh_wb(dst, 54, 115) in
  let _u55 = sh_wb(dst, 55, 61) in
  let _uz = sh_wb(dst, 56, 0) in
  56 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _uz) & 0);
fn sh_rpc_lit_sf(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 32) in
  let _u1 = sh_wb(dst, 1, 115) in
  let _u2 = sh_wb(dst, 2, 116) in
  let _u3 = sh_wb(dst, 3, 97) in
  let _u4 = sh_wb(dst, 4, 103) in
  let _u5 = sh_wb(dst, 5, 105) in
  let _u6 = sh_wb(dst, 6, 110) in
  let _u7 = sh_wb(dst, 7, 103) in
  let _u8 = sh_wb(dst, 8, 95) in
  let _u9 = sh_wb(dst, 9, 102) in
  let _u10 = sh_wb(dst, 10, 105) in
  let _u11 = sh_wb(dst, 11, 108) in
  let _u12 = sh_wb(dst, 12, 101) in
  let _u13 = sh_wb(dst, 13, 115) in
  let _u14 = sh_wb(dst, 14, 61) in
  let _uz = sh_wb(dst, 15, 0) in
  15 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _uz) & 0);
fn sh_rpc_lit_sb(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 32) in
  let _u1 = sh_wb(dst, 1, 115) in
  let _u2 = sh_wb(dst, 2, 116) in
  let _u3 = sh_wb(dst, 3, 97) in
  let _u4 = sh_wb(dst, 4, 103) in
  let _u5 = sh_wb(dst, 5, 105) in
  let _u6 = sh_wb(dst, 6, 110) in
  let _u7 = sh_wb(dst, 7, 103) in
  let _u8 = sh_wb(dst, 8, 95) in
  let _u9 = sh_wb(dst, 9, 98) in
  let _u10 = sh_wb(dst, 10, 121) in
  let _u11 = sh_wb(dst, 11, 116) in
  let _u12 = sh_wb(dst, 12, 101) in
  let _u13 = sh_wb(dst, 13, 115) in
  let _u14 = sh_wb(dst, 14, 61) in
  let _uz = sh_wb(dst, 15, 0) in
  15 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _uz) & 0);
fn sh_rpc_lit_ls(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 32) in
  let _u1 = sh_wb(dst, 1, 108) in
  let _u2 = sh_wb(dst, 2, 111) in
  let _u3 = sh_wb(dst, 3, 99) in
  let _u4 = sh_wb(dst, 4, 107) in
  let _u5 = sh_wb(dst, 5, 95) in
  let _u6 = sh_wb(dst, 6, 115) in
  let _u7 = sh_wb(dst, 7, 116) in
  let _u8 = sh_wb(dst, 8, 97) in
  let _u9 = sh_wb(dst, 9, 116) in
  let _u10 = sh_wb(dst, 10, 117) in
  let _u11 = sh_wb(dst, 11, 115) in
  let _u12 = sh_wb(dst, 12, 61) in
  let _uz = sh_wb(dst, 13, 0) in
  13 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _uz) & 0);
fn sh_rpc_lit_free(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 102) in
  let _u1 = sh_wb(dst, 1, 114) in
  let _u2 = sh_wb(dst, 2, 101) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 10) in
  let _uz = sh_wb(dst, 5, 0) in
  5 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _uz) & 0);
fn sh_rpc_lit_abs(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 97) in
  let _u1 = sh_wb(dst, 1, 98) in
  let _u2 = sh_wb(dst, 2, 115) in
  let _u3 = sh_wb(dst, 3, 101) in
  let _u4 = sh_wb(dst, 4, 110) in
  let _u5 = sh_wb(dst, 5, 116) in
  let _u6 = sh_wb(dst, 6, 10) in
  let _uz = sh_wb(dst, 7, 0) in
  7 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _uz) & 0);
fn sh_rpc_lit_busy(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 98) in
  let _u1 = sh_wb(dst, 1, 117) in
  let _u2 = sh_wb(dst, 2, 115) in
  let _u3 = sh_wb(dst, 3, 121) in
  let _u4 = sh_wb(dst, 4, 10) in
  let _uz = sh_wb(dst, 5, 0) in
  5 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _uz) & 0);

fn sh_rpc_u64_rev_step(acc:int, i:int, tmp:int) -> int =
  let v = acc >> 8 in
  let n = acc & 255 in
  (v == 0 || n >= 24) ? acc : (
    let d = v % 10 in
    let _w = sh_wb(tmp, n, 48 + d) in
    ((v / 10) << 8) | ((n + 1) + (_w & 0))
  );

fn sh_rpc_u64_copy_step(off:int, i:int, out:int, tmp:int, n:int) -> int =
  (i >= n || off >= 1900) ? off : (
    let _w = sh_wb(out, off, sh_cb(tmp, (n - 1) - i)) in
    (off + 1) + (_w & 0)
  );

/// Appends decimal non-negative integer v onto out[off..1900].
fn sh_rpc_append_u64(out:int, off:int, tmp:int, v:int) -> int =
  v <= 0 ? sh_rr_append_ch(out, off, 1900, 48) : (
    let acc = iterate(sh_rpc_u64_rev_step, 24, v << 8, tmp) in
    let n = acc & 255 in
    iterate(sh_rpc_u64_copy_step, 24, off, out, tmp, n)
  );

/// Joins dir[0..dlen] + '/' + name[0..nlen] into dst (NUL-terminated).
fn sh_rpc_join_name(dst:int, dirp:int, dlen:int, np:int, nlen:int) -> int =
  let o1 = iterate(sh_tp_copy_step, 700, 0, dst, dirp, dlen) in
  let _sl = sh_wb(dst, o1, 47) in
  let o2 = iterate(sh_tp_copy_step, 255, o1 + 1, dst, np, nlen) in
  let _z = sh_wb(dst, o2, 0) in
  o2 + ((_sl + _z) & 0);

effect(openat, close, mmap)
/// Mode in mem+964376: 0=capsules (count dirs), 1=staging (count reg files & sum bytes).
fn sh_rpc_eval_entry(mem:int, np:int, nlen:int) -> int =
  let cnt = mem + 964352 in
  let mode = sh_get(cnt, 24) in
  let dirp = mode == 0 ? (mem + 960000) : (mem + 961024) in
  let dlen = sh_get(cnt, 32) in
  let pbuf = mem + 963072 in
  let sb = mem + 964096 in
  let _jl = sh_rpc_join_name(pbuf, dirp, dlen, np, nlen) in
  let lr = sys_lstat(pbuf, sb) in
  lr != 0 ? 0 : (
    let st_mode = sh_rc_u32(sb, 24) in
    mode == 0 ? (
      sh_tp_is_dir_mode(st_mode) == 1 ? (let _w = sh_set(cnt, 0, sh_get(cnt, 0) + 1) in (_w & 0)) : 0
    ) : (
      sh_tp_is_reg_mode(st_mode) == 1 ? (
        let sz = sh_get(sb, 48) in
        let _w1 = sh_set(cnt, 8, sh_get(cnt, 8) + 1) in
        let _w2 = sh_set(cnt, 16, sh_get(cnt, 16) + (sz > 0 ? sz : 0)) in
        (_w1 + _w2) & 0
      ) : 0
    )
  );

effect(openat, close, mmap)
fn sh_rpc_dent_step(pos:int, k:int, mem:int, dents:int, nr:int) -> int =
  pos + 19 > nr ? nr : (
    let reclen = sh_cb(dents, pos + 16) | (sh_cb(dents, pos + 17) << 8) in
    (reclen < 19 || pos + reclen > nr) ? nr : (
      let np = dents + pos + 19 in
      let nlen = sh_rr_cstr_len(np, reclen - 19) in
      let skip = (nlen == 0 || (nlen == 1 && sh_cb(np, 0) == 46) || (nlen == 2 && sh_cb(np, 0) == 46 && sh_cb(np, 1) == 46)) ? 1 : 0 in
      let _ev = skip == 0 ? sh_rpc_eval_entry(mem, np, nlen) : 0 in
      pos + reclen + (_ev & 0)
    )
  );

effect(openat, read, close, mmap)
fn sh_rpc_batch_step(done:int, k:int, mem:int, fd:int) -> int =
  done == 1 ? 1 : (
    let dents = mem + 851968 in
    let nr = sys_getdents64(fd, dents, 16384) in
    nr <= 0 ? 1 : (
      let _p = iterate(sh_rpc_dent_step, 512, 0, mem, dents, nr) in
      (_p & 0)
    )
  );

effect(openat, read, close, mmap)
/// Opens directory with O_RDONLY|O_DIRECTORY|O_NOFOLLOW and counts entries non-recursively.
fn sh_rpc_scan_dir(mem:int, mode:int) -> int =
  let cnt = mem + 964352 in
  let dirp = mode == 0 ? (mem + 960000) : (mem + 961024) in
  let dlen = sh_tp_cslen(dirp) in
  let _sm = sh_set(cnt, 24, mode) in
  let _sd = sh_set(cnt, 32, dlen) in
  let sb = mem + 964096 in
  let lr = sys_lstat(dirp, sb) in
  (lr != 0 || sh_tp_is_dir_mode(sh_rc_u32(sb, 24)) == 0) ? 0 : (
    let fd = sys_openat(0 - 100, dirp, 196608, 0) in
    fd < 0 ? 0 : (
      let _b = iterate(sh_rpc_batch_step, 64, 0, mem, fd) in
      let _cl = w27_subh_fx_close(fd) in
      1 + ((_sm + _sd + _b + _cl) & 0)
    )
  );

effect(openat, read, write, close, mmap)
/// Runs read-only recovery-pending-converge audit (zero writes, zero deletes, non-blocking lock probe).
fn sh_rpc_run(mem:int) -> int =
  let lockp = mem + 962048 in
  let cnt = mem + 964352 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _z0 = sh_set(cnt, 0, 0) in
  let _z1 = sh_set(cnt, 8, 0) in
  let _z2 = sh_set(cnt, 16, 0) in
  let lk = sh_rc_probe_lock(lockp) in
  let c_ok = sh_rpc_scan_dir(mem, 0) in
  let s_ok = sh_rpc_scan_dir(mem, 1) in
  let ok = (c_ok == 1 && s_ok == 1 && lk != 2) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, ok == 1 ? sh_rpc_lit_p1(tmp) : sh_rpc_lit_p2(tmp)) in
  let o2 = sh_rpc_append_u64(out, o1, tmp, sh_get(cnt, 0)) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_rpc_lit_sf(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, sh_get(cnt, 8)) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_rpc_lit_sb(tmp)) in
  let o6 = sh_rpc_append_u64(out, o5, tmp, sh_get(cnt, 16)) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_rpc_lit_ls(tmp)) in
  let o8 = sh_rr_append_bytes(out, o7, 1900, tmp, lk == 0 ? sh_rpc_lit_free(tmp) : (lk == 1 ? sh_rpc_lit_abs(tmp) : sh_rpc_lit_busy(tmp))) in
  let uw = sys_write(1, out, o8) in
  let rc = lk == 2 ? 75 : (ok == 1 ? 0 : 2) in
  rc + ((_z0 + _z1 + _z2 + uw) & 0);

effect(mmap)
fn sh_rpc_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (idx + 1) : (
      sh_rpc_is_caps_flag(tmp, al) == 1 ? (
        idx + 1 >= argc ? ((1 << 32) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (idx + 2) + (_z & 0))
        )
      ) : (
        sh_rpc_is_staging_flag(tmp, al) == 1 ? (
          idx + 1 >= argc ? ((1 << 32) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (idx + 2) + (_z & 0))
          )
        ) : (
          sh_rpc_is_lock_flag(tmp, al) == 1 ? (
            idx + 1 >= argc ? ((1 << 32) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (idx + 2) + (_z & 0))
            )
          ) : ((1 << 32) | idx)
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --recovery-pending-converge [--dry-run] [--caps-dir <d>] [--staging-dir <d>] [--lock <p>] strictly (rc=64).
fn sh_rpc_cli(mem:int, argc:int) -> int =
  let _u1 = sh_rpc_lit_def_caps(mem + 960000) in
  let _u2 = sh_rpc_lit_def_staging(mem + 961024) in
  let _u3 = sh_rpc_lit_def_lock(mem + 962048) in
  let acc = iterate(sh_rpc_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_rpc_run(mem) + ((_u1 + _u2 + _u3) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --recovery-pending-converge flags, path safety, and u64 formatting.
fn sh_rpc_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let o = mem + 965120 in
  let _u1 = sh_rpc_lit_f1(b) in
  let c1 = (sh_rpc_is_flag(b, 27) == 1 && sh_rpc_is_flag(b, 28) == 0) ? 1 : 0 in
  let _u2 = sh_rpc_lit_f2(b) in
  let c2 = (sh_rpc_is_selftest_flag(b, 36) == 1 && sh_rpc_is_selftest_flag(b, 37) == 0) ? 1 : 0 in
  let _u3 = sh_rpc_lit_def_caps(b) in
  let c3 = sh_oph_path_safe(b, 42) == 1 ? 1 : 0 in
  let _w1 = sh_wb(b, 0, 114) in let _w2 = sh_wb(b, 1, 101) in
  let c4 = sh_oph_path_safe(b, 2) == 0 ? 1 : 0 in
  let l0 = sh_rpc_append_u64(o, 0, b, 0) in
  let c5 = (l0 == 1 && sh_cb(o, 0) == 48) ? 1 : 0 in
  let l1 = sh_rpc_append_u64(o, 0, b, 320) in
  let c6 = (l1 == 3 && sh_cb(o, 0) == 51 && sh_cb(o, 1) == 50 && sh_cb(o, 2) == 48) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_RECOVERY_PENDING_CONVERGE_SELFTEST=PASS cases=6/6\n", 53) in uw & 0) :
            (let uw = sys_write(2, "GS_RECOVERY_PENDING_CONVERGE_SELFTEST=FAIL\n", 43) in 2 + (uw & 0));


// --- read-only --tmpfs-emergency-preflight slice (zero-libc, no recursion) ---
fn sh_te_is_flag(p:int, n:int) -> int =
  (n == 27 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 116 && sh_cb(p, 3) == 109 && sh_cb(p, 4) == 112 && sh_cb(p, 5) == 102 && sh_cb(p, 6) == 115 && sh_cb(p, 7) == 45 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 109 && sh_cb(p, 10) == 101 && sh_cb(p, 11) == 114 && sh_cb(p, 12) == 103 && sh_cb(p, 13) == 101 && sh_cb(p, 14) == 110 && sh_cb(p, 15) == 99 && sh_cb(p, 16) == 121 && sh_cb(p, 17) == 45 && sh_cb(p, 18) == 112 && sh_cb(p, 19) == 114 && sh_cb(p, 20) == 101 && sh_cb(p, 21) == 102 && sh_cb(p, 22) == 108 && sh_cb(p, 23) == 105 && sh_cb(p, 24) == 103 && sh_cb(p, 25) == 104 && sh_cb(p, 26) == 116) ? 1 : 0;
fn sh_te_is_selftest_flag(p:int, n:int) -> int =
  (n == 36 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 116 && sh_cb(p, 3) == 109 && sh_cb(p, 4) == 112 && sh_cb(p, 5) == 102 && sh_cb(p, 6) == 115 && sh_cb(p, 7) == 45 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 109 && sh_cb(p, 10) == 101 && sh_cb(p, 11) == 114 && sh_cb(p, 12) == 103 && sh_cb(p, 13) == 101 && sh_cb(p, 14) == 110 && sh_cb(p, 15) == 99 && sh_cb(p, 16) == 121 && sh_cb(p, 17) == 45 && sh_cb(p, 18) == 112 && sh_cb(p, 19) == 114 && sh_cb(p, 20) == 101 && sh_cb(p, 21) == 102 && sh_cb(p, 22) == 108 && sh_cb(p, 23) == 105 && sh_cb(p, 24) == 103 && sh_cb(p, 25) == 104 && sh_cb(p, 26) == 116 && sh_cb(p, 27) == 45 && sh_cb(p, 28) == 115 && sh_cb(p, 29) == 101 && sh_cb(p, 30) == 108 && sh_cb(p, 31) == 102 && sh_cb(p, 32) == 116 && sh_cb(p, 33) == 101 && sh_cb(p, 34) == 115 && sh_cb(p, 35) == 116) ? 1 : 0;
fn sh_te_is_tmp_flag(p:int, n:int) -> int =
  (n == 9 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 116 && sh_cb(p, 3) == 109 && sh_cb(p, 4) == 112 && sh_cb(p, 5) == 45 && sh_cb(p, 6) == 100 && sh_cb(p, 7) == 105 && sh_cb(p, 8) == 114) ? 1 : 0;
fn sh_te_is_lock_flag(p:int, n:int) -> int =
  (n == 6 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107) ? 1 : 0;
fn sh_te_is_policy_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 108 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 121) ? 1 : 0;
fn sh_te_is_loadavg_flag(p:int, n:int) -> int =
  (n == 9 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 97 && sh_cb(p, 5) == 100 && sh_cb(p, 6) == 97 && sh_cb(p, 7) == 118 && sh_cb(p, 8) == 103) ? 1 : 0;
fn sh_te_lit_def_tmp(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 116) in
  let _u2 = sh_wb(dst, 2, 109) in
  let _u3 = sh_wb(dst, 3, 112) in
  let _uz = sh_wb(dst, 4, 0) in
  4 + ((_u0 + _u1 + _u2 + _u3 + _uz) & 0);
fn sh_te_lit_def_lock(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 118) in
  let _u2 = sh_wb(dst, 2, 97) in
  let _u3 = sh_wb(dst, 3, 114) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 108) in
  let _u6 = sh_wb(dst, 6, 111) in
  let _u7 = sh_wb(dst, 7, 99) in
  let _u8 = sh_wb(dst, 8, 107) in
  let _u9 = sh_wb(dst, 9, 47) in
  let _u10 = sh_wb(dst, 10, 115) in
  let _u11 = sh_wb(dst, 11, 101) in
  let _u12 = sh_wb(dst, 12, 114) in
  let _u13 = sh_wb(dst, 13, 118) in
  let _u14 = sh_wb(dst, 14, 101) in
  let _u15 = sh_wb(dst, 15, 114) in
  let _u16 = sh_wb(dst, 16, 45) in
  let _u17 = sh_wb(dst, 17, 115) in
  let _u18 = sh_wb(dst, 18, 116) in
  let _u19 = sh_wb(dst, 19, 111) in
  let _u20 = sh_wb(dst, 20, 114) in
  let _u21 = sh_wb(dst, 21, 97) in
  let _u22 = sh_wb(dst, 22, 103) in
  let _u23 = sh_wb(dst, 23, 101) in
  let _u24 = sh_wb(dst, 24, 45) in
  let _u25 = sh_wb(dst, 25, 103) in
  let _u26 = sh_wb(dst, 26, 99) in
  let _u27 = sh_wb(dst, 27, 45) in
  let _u28 = sh_wb(dst, 28, 116) in
  let _u29 = sh_wb(dst, 29, 109) in
  let _u30 = sh_wb(dst, 30, 112) in
  let _u31 = sh_wb(dst, 31, 46) in
  let _u32 = sh_wb(dst, 32, 108) in
  let _u33 = sh_wb(dst, 33, 111) in
  let _u34 = sh_wb(dst, 34, 99) in
  let _u35 = sh_wb(dst, 35, 107) in
  let _uz = sh_wb(dst, 36, 0) in
  36 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _uz) & 0);
fn sh_te_lit_def_policy(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 111) in
  let _u2 = sh_wb(dst, 2, 112) in
  let _u3 = sh_wb(dst, 3, 116) in
  let _u4 = sh_wb(dst, 4, 47) in
  let _u5 = sh_wb(dst, 5, 115) in
  let _u6 = sh_wb(dst, 6, 101) in
  let _u7 = sh_wb(dst, 7, 114) in
  let _u8 = sh_wb(dst, 8, 118) in
  let _u9 = sh_wb(dst, 9, 101) in
  let _u10 = sh_wb(dst, 10, 114) in
  let _u11 = sh_wb(dst, 11, 45) in
  let _u12 = sh_wb(dst, 12, 115) in
  let _u13 = sh_wb(dst, 13, 116) in
  let _u14 = sh_wb(dst, 14, 111) in
  let _u15 = sh_wb(dst, 15, 114) in
  let _u16 = sh_wb(dst, 16, 97) in
  let _u17 = sh_wb(dst, 17, 103) in
  let _u18 = sh_wb(dst, 18, 101) in
  let _u19 = sh_wb(dst, 19, 45) in
  let _u20 = sh_wb(dst, 20, 103) in
  let _u21 = sh_wb(dst, 21, 99) in
  let _u22 = sh_wb(dst, 22, 47) in
  let _u23 = sh_wb(dst, 23, 112) in
  let _u24 = sh_wb(dst, 24, 111) in
  let _u25 = sh_wb(dst, 25, 108) in
  let _u26 = sh_wb(dst, 26, 105) in
  let _u27 = sh_wb(dst, 27, 99) in
  let _u28 = sh_wb(dst, 28, 121) in
  let _u29 = sh_wb(dst, 29, 46) in
  let _u30 = sh_wb(dst, 30, 121) in
  let _u31 = sh_wb(dst, 31, 97) in
  let _u32 = sh_wb(dst, 32, 109) in
  let _u33 = sh_wb(dst, 33, 108) in
  let _uz = sh_wb(dst, 34, 0) in
  34 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _uz) & 0);
fn sh_te_lit_def_loadavg(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 47) in
  let _u1 = sh_wb(dst, 1, 112) in
  let _u2 = sh_wb(dst, 2, 114) in
  let _u3 = sh_wb(dst, 3, 111) in
  let _u4 = sh_wb(dst, 4, 99) in
  let _u5 = sh_wb(dst, 5, 47) in
  let _u6 = sh_wb(dst, 6, 108) in
  let _u7 = sh_wb(dst, 7, 111) in
  let _u8 = sh_wb(dst, 8, 97) in
  let _u9 = sh_wb(dst, 9, 100) in
  let _u10 = sh_wb(dst, 10, 97) in
  let _u11 = sh_wb(dst, 11, 118) in
  let _u12 = sh_wb(dst, 12, 103) in
  let _uz = sh_wb(dst, 13, 0) in
  13 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _uz) & 0);
fn sh_te_lit_f1(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 45) in
  let _u1 = sh_wb(dst, 1, 45) in
  let _u2 = sh_wb(dst, 2, 116) in
  let _u3 = sh_wb(dst, 3, 109) in
  let _u4 = sh_wb(dst, 4, 112) in
  let _u5 = sh_wb(dst, 5, 102) in
  let _u6 = sh_wb(dst, 6, 115) in
  let _u7 = sh_wb(dst, 7, 45) in
  let _u8 = sh_wb(dst, 8, 101) in
  let _u9 = sh_wb(dst, 9, 109) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 103) in
  let _u13 = sh_wb(dst, 13, 101) in
  let _u14 = sh_wb(dst, 14, 110) in
  let _u15 = sh_wb(dst, 15, 99) in
  let _u16 = sh_wb(dst, 16, 121) in
  let _u17 = sh_wb(dst, 17, 45) in
  let _u18 = sh_wb(dst, 18, 112) in
  let _u19 = sh_wb(dst, 19, 114) in
  let _u20 = sh_wb(dst, 20, 101) in
  let _u21 = sh_wb(dst, 21, 102) in
  let _u22 = sh_wb(dst, 22, 108) in
  let _u23 = sh_wb(dst, 23, 105) in
  let _u24 = sh_wb(dst, 24, 103) in
  let _u25 = sh_wb(dst, 25, 104) in
  let _u26 = sh_wb(dst, 26, 116) in
  let _uz = sh_wb(dst, 27, 0) in
  27 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _uz) & 0);
fn sh_te_lit_f2(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 45) in
  let _u1 = sh_wb(dst, 1, 45) in
  let _u2 = sh_wb(dst, 2, 116) in
  let _u3 = sh_wb(dst, 3, 109) in
  let _u4 = sh_wb(dst, 4, 112) in
  let _u5 = sh_wb(dst, 5, 102) in
  let _u6 = sh_wb(dst, 6, 115) in
  let _u7 = sh_wb(dst, 7, 45) in
  let _u8 = sh_wb(dst, 8, 101) in
  let _u9 = sh_wb(dst, 9, 109) in
  let _u10 = sh_wb(dst, 10, 101) in
  let _u11 = sh_wb(dst, 11, 114) in
  let _u12 = sh_wb(dst, 12, 103) in
  let _u13 = sh_wb(dst, 13, 101) in
  let _u14 = sh_wb(dst, 14, 110) in
  let _u15 = sh_wb(dst, 15, 99) in
  let _u16 = sh_wb(dst, 16, 121) in
  let _u17 = sh_wb(dst, 17, 45) in
  let _u18 = sh_wb(dst, 18, 112) in
  let _u19 = sh_wb(dst, 19, 114) in
  let _u20 = sh_wb(dst, 20, 101) in
  let _u21 = sh_wb(dst, 21, 102) in
  let _u22 = sh_wb(dst, 22, 108) in
  let _u23 = sh_wb(dst, 23, 105) in
  let _u24 = sh_wb(dst, 24, 103) in
  let _u25 = sh_wb(dst, 25, 104) in
  let _u26 = sh_wb(dst, 26, 116) in
  let _u27 = sh_wb(dst, 27, 45) in
  let _u28 = sh_wb(dst, 28, 115) in
  let _u29 = sh_wb(dst, 29, 101) in
  let _u30 = sh_wb(dst, 30, 108) in
  let _u31 = sh_wb(dst, 31, 102) in
  let _u32 = sh_wb(dst, 32, 116) in
  let _u33 = sh_wb(dst, 33, 101) in
  let _u34 = sh_wb(dst, 34, 115) in
  let _u35 = sh_wb(dst, 35, 116) in
  let _uz = sh_wb(dst, 36, 0) in
  36 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _uz) & 0);
fn sh_te_lit_p1(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 71) in
  let _u1 = sh_wb(dst, 1, 83) in
  let _u2 = sh_wb(dst, 2, 95) in
  let _u3 = sh_wb(dst, 3, 84) in
  let _u4 = sh_wb(dst, 4, 77) in
  let _u5 = sh_wb(dst, 5, 80) in
  let _u6 = sh_wb(dst, 6, 70) in
  let _u7 = sh_wb(dst, 7, 83) in
  let _u8 = sh_wb(dst, 8, 95) in
  let _u9 = sh_wb(dst, 9, 69) in
  let _u10 = sh_wb(dst, 10, 77) in
  let _u11 = sh_wb(dst, 11, 69) in
  let _u12 = sh_wb(dst, 12, 82) in
  let _u13 = sh_wb(dst, 13, 71) in
  let _u14 = sh_wb(dst, 14, 69) in
  let _u15 = sh_wb(dst, 15, 78) in
  let _u16 = sh_wb(dst, 16, 67) in
  let _u17 = sh_wb(dst, 17, 89) in
  let _u18 = sh_wb(dst, 18, 95) in
  let _u19 = sh_wb(dst, 19, 80) in
  let _u20 = sh_wb(dst, 20, 82) in
  let _u21 = sh_wb(dst, 21, 69) in
  let _u22 = sh_wb(dst, 22, 70) in
  let _u23 = sh_wb(dst, 23, 76) in
  let _u24 = sh_wb(dst, 24, 73) in
  let _u25 = sh_wb(dst, 25, 71) in
  let _u26 = sh_wb(dst, 26, 72) in
  let _u27 = sh_wb(dst, 27, 84) in
  let _u28 = sh_wb(dst, 28, 61) in
  let _u29 = sh_wb(dst, 29, 80) in
  let _u30 = sh_wb(dst, 30, 65) in
  let _u31 = sh_wb(dst, 31, 83) in
  let _u32 = sh_wb(dst, 32, 83) in
  let _u33 = sh_wb(dst, 33, 32) in
  let _u34 = sh_wb(dst, 34, 109) in
  let _u35 = sh_wb(dst, 35, 111) in
  let _u36 = sh_wb(dst, 36, 100) in
  let _u37 = sh_wb(dst, 37, 101) in
  let _u38 = sh_wb(dst, 38, 61) in
  let _u39 = sh_wb(dst, 39, 100) in
  let _u40 = sh_wb(dst, 40, 114) in
  let _u41 = sh_wb(dst, 41, 121) in
  let _u42 = sh_wb(dst, 42, 45) in
  let _u43 = sh_wb(dst, 43, 114) in
  let _u44 = sh_wb(dst, 44, 117) in
  let _u45 = sh_wb(dst, 45, 110) in
  let _u46 = sh_wb(dst, 46, 32) in
  let _u47 = sh_wb(dst, 47, 112) in
  let _u48 = sh_wb(dst, 48, 111) in
  let _u49 = sh_wb(dst, 49, 108) in
  let _u50 = sh_wb(dst, 50, 105) in
  let _u51 = sh_wb(dst, 51, 99) in
  let _u52 = sh_wb(dst, 52, 121) in
  let _u53 = sh_wb(dst, 53, 95) in
  let _u54 = sh_wb(dst, 54, 111) in
  let _u55 = sh_wb(dst, 55, 107) in
  let _u56 = sh_wb(dst, 56, 61) in
  let _uz = sh_wb(dst, 57, 0) in
  57 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _u56 + _uz) & 0);
fn sh_te_lit_p2(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 71) in
  let _u1 = sh_wb(dst, 1, 83) in
  let _u2 = sh_wb(dst, 2, 95) in
  let _u3 = sh_wb(dst, 3, 84) in
  let _u4 = sh_wb(dst, 4, 77) in
  let _u5 = sh_wb(dst, 5, 80) in
  let _u6 = sh_wb(dst, 6, 70) in
  let _u7 = sh_wb(dst, 7, 83) in
  let _u8 = sh_wb(dst, 8, 95) in
  let _u9 = sh_wb(dst, 9, 69) in
  let _u10 = sh_wb(dst, 10, 77) in
  let _u11 = sh_wb(dst, 11, 69) in
  let _u12 = sh_wb(dst, 12, 82) in
  let _u13 = sh_wb(dst, 13, 71) in
  let _u14 = sh_wb(dst, 14, 69) in
  let _u15 = sh_wb(dst, 15, 78) in
  let _u16 = sh_wb(dst, 16, 67) in
  let _u17 = sh_wb(dst, 17, 89) in
  let _u18 = sh_wb(dst, 18, 95) in
  let _u19 = sh_wb(dst, 19, 80) in
  let _u20 = sh_wb(dst, 20, 82) in
  let _u21 = sh_wb(dst, 21, 69) in
  let _u22 = sh_wb(dst, 22, 70) in
  let _u23 = sh_wb(dst, 23, 76) in
  let _u24 = sh_wb(dst, 24, 73) in
  let _u25 = sh_wb(dst, 25, 71) in
  let _u26 = sh_wb(dst, 26, 72) in
  let _u27 = sh_wb(dst, 27, 84) in
  let _u28 = sh_wb(dst, 28, 61) in
  let _u29 = sh_wb(dst, 29, 70) in
  let _u30 = sh_wb(dst, 30, 65) in
  let _u31 = sh_wb(dst, 31, 73) in
  let _u32 = sh_wb(dst, 32, 76) in
  let _u33 = sh_wb(dst, 33, 32) in
  let _u34 = sh_wb(dst, 34, 109) in
  let _u35 = sh_wb(dst, 35, 111) in
  let _u36 = sh_wb(dst, 36, 100) in
  let _u37 = sh_wb(dst, 37, 101) in
  let _u38 = sh_wb(dst, 38, 61) in
  let _u39 = sh_wb(dst, 39, 100) in
  let _u40 = sh_wb(dst, 40, 114) in
  let _u41 = sh_wb(dst, 41, 121) in
  let _u42 = sh_wb(dst, 42, 45) in
  let _u43 = sh_wb(dst, 43, 114) in
  let _u44 = sh_wb(dst, 44, 117) in
  let _u45 = sh_wb(dst, 45, 110) in
  let _u46 = sh_wb(dst, 46, 32) in
  let _u47 = sh_wb(dst, 47, 112) in
  let _u48 = sh_wb(dst, 48, 111) in
  let _u49 = sh_wb(dst, 49, 108) in
  let _u50 = sh_wb(dst, 50, 105) in
  let _u51 = sh_wb(dst, 51, 99) in
  let _u52 = sh_wb(dst, 52, 121) in
  let _u53 = sh_wb(dst, 53, 95) in
  let _u54 = sh_wb(dst, 54, 111) in
  let _u55 = sh_wb(dst, 55, 107) in
  let _u56 = sh_wb(dst, 56, 61) in
  let _uz = sh_wb(dst, 57, 0) in
  57 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _u56 + _uz) & 0);
fn sh_te_lit_td(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 32) in
  let _u1 = sh_wb(dst, 1, 116) in
  let _u2 = sh_wb(dst, 2, 109) in
  let _u3 = sh_wb(dst, 3, 112) in
  let _u4 = sh_wb(dst, 4, 95) in
  let _u5 = sh_wb(dst, 5, 100) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 114) in
  let _u8 = sh_wb(dst, 8, 115) in
  let _u9 = sh_wb(dst, 9, 61) in
  let _uz = sh_wb(dst, 10, 0) in
  10 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _uz) & 0);
fn sh_te_lit_tf(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 32) in
  let _u1 = sh_wb(dst, 1, 116) in
  let _u2 = sh_wb(dst, 2, 109) in
  let _u3 = sh_wb(dst, 3, 112) in
  let _u4 = sh_wb(dst, 4, 95) in
  let _u5 = sh_wb(dst, 5, 102) in
  let _u6 = sh_wb(dst, 6, 105) in
  let _u7 = sh_wb(dst, 7, 108) in
  let _u8 = sh_wb(dst, 8, 101) in
  let _u9 = sh_wb(dst, 9, 115) in
  let _u10 = sh_wb(dst, 10, 61) in
  let _uz = sh_wb(dst, 11, 0) in
  11 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _uz) & 0);
fn sh_te_lit_lm(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 32) in
  let _u1 = sh_wb(dst, 1, 108) in
  let _u2 = sh_wb(dst, 2, 111) in
  let _u3 = sh_wb(dst, 3, 97) in
  let _u4 = sh_wb(dst, 4, 100) in
  let _u5 = sh_wb(dst, 5, 49) in
  let _u6 = sh_wb(dst, 6, 95) in
  let _u7 = sh_wb(dst, 7, 109) in
  let _u8 = sh_wb(dst, 8, 105) in
  let _u9 = sh_wb(dst, 9, 108) in
  let _u10 = sh_wb(dst, 10, 108) in
  let _u11 = sh_wb(dst, 11, 105) in
  let _u12 = sh_wb(dst, 12, 61) in
  let _uz = sh_wb(dst, 13, 0) in
  13 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _uz) & 0);
fn sh_te_lit_ls(dst:int) -> int =
  let _u0 = sh_wb(dst, 0, 32) in
  let _u1 = sh_wb(dst, 1, 108) in
  let _u2 = sh_wb(dst, 2, 111) in
  let _u3 = sh_wb(dst, 3, 99) in
  let _u4 = sh_wb(dst, 4, 107) in
  let _u5 = sh_wb(dst, 5, 95) in
  let _u6 = sh_wb(dst, 6, 115) in
  let _u7 = sh_wb(dst, 7, 116) in
  let _u8 = sh_wb(dst, 8, 97) in
  let _u9 = sh_wb(dst, 9, 116) in
  let _u10 = sh_wb(dst, 10, 117) in
  let _u11 = sh_wb(dst, 11, 115) in
  let _u12 = sh_wb(dst, 12, 61) in
  let _uz = sh_wb(dst, 13, 0) in
  13 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _uz) & 0);

/// Parses fixed-point load1 (e.g. "7.05 8.42 ...") into integer milli-units (7050), or -1 on error.
fn sh_te_load1_step(acc:int, i:int, buf:int, n:int) -> int =
  let state = acc >> 56 in
  let frac = (acc >> 48) & 255 in
  let val = acc & 281474976710655 in
  (state >= 2 || i >= n) ? acc : (
    let ch = sh_cb(buf, i) in
    (ch == 32 || ch == 9 || ch == 10 || ch == 13) ? (
      state == 0 ? acc : ((2 << 56) | (frac << 48) | val)
    ) : (
      ch == 46 ? (
        state == 0 ? ((1 << 56) | val) : ((3 << 56) | val)
      ) : (
        (ch >= 48 && ch <= 57) ? (
          let d = ch - 48 in
          state == 0 ? (
            (val * 10 + d)
          ) : (
            frac >= 3 ? acc : ((1 << 56) | ((frac + 1) << 48) | (val * 10 + d))
          )
        ) : ((3 << 56) | val)
      )
    )
  );

fn sh_te_parse_load1_milli(buf:int, n:int) -> int =
  n <= 0 ? (0 - 1) : (
    let acc = iterate(sh_te_load1_step, 32, 0, buf, n) in
    let state = acc >> 56 in
    let frac = (acc >> 48) & 255 in
    let val = acc & 281474976710655 in
    state == 3 ? (0 - 1) : (
      frac == 0 ? (val * 1000) : (frac == 1 ? (val * 100) : (frac == 2 ? (val * 10) : val))
    )
  );

effect(openat, read, close, mmap)
fn sh_te_read_load1(pathp:int, rbuf:int) -> int =
  let fd = w27_subh_fx_open_ro(pathp) in
  fd < 0 ? (0 - 1) : (
    let nr = w27_subh_fx_read(fd, rbuf, 64) in
    let _cl = w27_subh_fx_close(fd) in
    sh_te_parse_load1_milli(rbuf, nr) + (_cl & 0)
  );

effect(openat, close, mmap)
fn sh_te_eval_entry(mem:int, np:int, nlen:int) -> int =
  let dirp = mem + 960000 in
  let cnt = mem + 964352 in
  let dlen = sh_get(cnt, 32) in
  let pbuf = mem + 963072 in
  let sb = mem + 964096 in
  let _jl = sh_rpc_join_name(pbuf, dirp, dlen, np, nlen) in
  let lr = sys_lstat(pbuf, sb) in
  lr != 0 ? 0 : (
    let st_mode = sh_rc_u32(sb, 24) in
    sh_tp_is_dir_mode(st_mode) == 1 ? (let _w = sh_set(cnt, 0, sh_get(cnt, 0) + 1) in (_w & 0)) : (
      sh_tp_is_reg_mode(st_mode) == 1 ? (let _w = sh_set(cnt, 8, sh_get(cnt, 8) + 1) in (_w & 0)) : 0
    )
  );

effect(openat, close, mmap)
fn sh_te_dent_step(pos:int, k:int, mem:int, dents:int, nr:int) -> int =
  pos + 19 > nr ? nr : (
    let reclen = sh_cb(dents, pos + 16) | (sh_cb(dents, pos + 17) << 8) in
    (reclen < 19 || pos + reclen > nr) ? nr : (
      let np = dents + pos + 19 in
      let nlen = sh_rr_cstr_len(np, reclen - 19) in
      let skip = (nlen == 0 || (nlen == 1 && sh_cb(np, 0) == 46) || (nlen == 2 && sh_cb(np, 0) == 46 && sh_cb(np, 1) == 46)) ? 1 : 0 in
      let _ev = skip == 0 ? sh_te_eval_entry(mem, np, nlen) : 0 in
      pos + reclen + (_ev & 0)
    )
  );

effect(openat, read, close, mmap)
fn sh_te_batch_step(done:int, k:int, mem:int, fd:int) -> int =
  done == 1 ? 1 : (
    let dents = mem + 851968 in
    let nr = sys_getdents64(fd, dents, 16384) in
    nr <= 0 ? 1 : (
      let _p = iterate(sh_te_dent_step, 512, 0, mem, dents, nr) in
      (_p & 0)
    )
  );

effect(openat, read, close, mmap)
/// Scans tmp_dir non-recursively with O_RDONLY|O_DIRECTORY|O_NOFOLLOW counting dirs and regular files.
fn sh_te_scan_tmp(mem:int) -> int =
  let dirp = mem + 960000 in
  let cnt = mem + 964352 in
  let dlen = sh_tp_cslen(dirp) in
  let _sd = sh_set(cnt, 32, dlen) in
  let sb = mem + 964096 in
  let lr = sys_lstat(dirp, sb) in
  (lr != 0 || sh_tp_is_dir_mode(sh_rc_u32(sb, 24)) == 0) ? 0 : (
    let fd = sys_openat(0 - 100, dirp, 196608, 0) in
    fd < 0 ? 0 : (
      let _b = iterate(sh_te_batch_step, 128, 0, mem, fd) in
      let _cl = w27_subh_fx_close(fd) in
      1 + ((_sd + _b + _cl) & 0)
    )
  );

effect(openat, read, write, close, mmap)
/// Runs read-only tmpfs-emergency-gc preflight (policy lstat, /tmp counts, /proc/loadavg, non-blocking lock).
fn sh_te_run(mem:int) -> int =
  let lockp = mem + 961024 in
  let polp = mem + 962048 in
  let loadp = mem + 968192 in
  let cnt = mem + 964352 in
  let sb = mem + 964096 in
  let rbuf = mem + 964608 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _z0 = sh_set(cnt, 0, 0) in
  let _z1 = sh_set(cnt, 8, 0) in
  let pol_ok = (sys_lstat(polp, sb) == 0 && sh_tp_is_reg_mode(sh_rc_u32(sb, 24)) == 1 && sh_get(sb, 48) > 0) ? 1 : 0 in
  let lk = sh_rc_probe_lock(lockp) in
  let tmp_ok = sh_te_scan_tmp(mem) in
  let lm = sh_te_read_load1(loadp, rbuf) in
  let lm_show = lm >= 0 ? lm : 0 in
  let ok = (pol_ok == 1 && tmp_ok == 1 && lm >= 0 && lk != 2) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, ok == 1 ? sh_te_lit_p1(tmp) : sh_te_lit_p2(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + pol_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_te_lit_td(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, sh_get(cnt, 0)) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_te_lit_tf(tmp)) in
  let o6 = sh_rpc_append_u64(out, o5, tmp, sh_get(cnt, 8)) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_te_lit_lm(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, lm_show) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_te_lit_ls(tmp)) in
  let o10 = sh_rr_append_bytes(out, o9, 1900, tmp, lk == 0 ? sh_rpc_lit_free(tmp) : (lk == 1 ? sh_rpc_lit_abs(tmp) : sh_rpc_lit_busy(tmp))) in
  let uw = sys_write(1, out, o10) in
  let rc = lk == 2 ? 75 : (ok == 1 ? 0 : 2) in
  rc + ((_z0 + _z1 + uw) & 0);

effect(mmap)
fn sh_te_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (idx + 1) : (
      sh_te_is_tmp_flag(tmp, al) == 1 ? (
        idx + 1 >= argc ? ((1 << 32) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (idx + 2) + (_z & 0))
        )
      ) : (
        sh_te_is_lock_flag(tmp, al) == 1 ? (
          idx + 1 >= argc ? ((1 << 32) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (idx + 2) + (_z & 0))
          )
        ) : (
          sh_te_is_policy_flag(tmp, al) == 1 ? (
            idx + 1 >= argc ? ((1 << 32) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (idx + 2) + (_z & 0))
            )
          ) : (
            sh_te_is_loadavg_flag(tmp, al) == 1 ? (
              idx + 1 >= argc ? ((1 << 32) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (idx + 2) + (_z & 0))
              )
            ) : ((1 << 32) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --tmpfs-emergency-preflight [--dry-run] [--tmp-dir <d>] [--lock <p>] [--policy <p>] [--loadavg <p>] (rc=64).
fn sh_te_cli(mem:int, argc:int) -> int =
  let _u1 = sh_te_lit_def_tmp(mem + 960000) in
  let _u2 = sh_te_lit_def_lock(mem + 961024) in
  let _u3 = sh_te_lit_def_policy(mem + 962048) in
  let _u4 = sh_te_lit_def_loadavg(mem + 968192) in
  let acc = iterate(sh_te_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_te_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --tmpfs-emergency-preflight flags, path safety, and load1 fixed-point parsing.
fn sh_te_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_te_lit_f1(b) in
  let c1 = (sh_te_is_flag(b, 27) == 1 && sh_te_is_flag(b, 28) == 0) ? 1 : 0 in
  let _u2 = sh_te_lit_f2(b) in
  let c2 = (sh_te_is_selftest_flag(b, 36) == 1 && sh_te_is_selftest_flag(b, 37) == 0) ? 1 : 0 in
  let _u3 = sh_te_lit_def_policy(b) in
  let c3 = sh_oph_path_safe(b, 33) == 1 ? 1 : 0 in
  let _w1 = sh_wb(b, 0, 55) in let _w2 = sh_wb(b, 1, 46) in let _w3 = sh_wb(b, 2, 48) in let _w4 = sh_wb(b, 3, 53) in let _w5 = sh_wb(b, 4, 32) in
  let c4 = sh_te_parse_load1_milli(b, 5) == 7050 ? 1 : 0 in
  let _w6 = sh_wb(b, 0, 49) in let _w7 = sh_wb(b, 1, 48) in let _w8 = sh_wb(b, 2, 32) in
  let c5 = sh_te_parse_load1_milli(b, 3) == 10000 ? 1 : 0 in
  let _w9 = sh_wb(b, 0, 120) in
  let c6 = sh_te_parse_load1_milli(b, 1) < 0 ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_TMPFS_EMERGENCY_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 53) in uw & 0) :
            (let uw = sys_write(2, "GS_TMPFS_EMERGENCY_PREFLIGHT_SELFTEST=FAIL\n", 43) in 2 + (uw & 0));


// =========================================================================
// Source-reconcile read-only preflight (--source-reconcile-preflight)
// Zero-libc, O_NOFOLLOW, fail-closed rc=64 on bad args, rc=75 on busy lock.
// =========================================================================

effect(mmap)
fn sh_sr_is_flag(p:int, n:int) -> int =
  (n == 28 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 117 && sh_cb(p, 5) == 114 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 45 && sh_cb(p, 9) == 114 && sh_cb(p, 10) == 101 && sh_cb(p, 11) == 99 && sh_cb(p, 12) == 111 && sh_cb(p, 13) == 110 && sh_cb(p, 14) == 99 && sh_cb(p, 15) == 105 && sh_cb(p, 16) == 108 && sh_cb(p, 17) == 101 && sh_cb(p, 18) == 45 && sh_cb(p, 19) == 112 && sh_cb(p, 20) == 114 && sh_cb(p, 21) == 101 && sh_cb(p, 22) == 102 && sh_cb(p, 23) == 108 && sh_cb(p, 24) == 105 && sh_cb(p, 25) == 103 && sh_cb(p, 26) == 104 && sh_cb(p, 27) == 116) ? 1 : 0;
effect(mmap)
fn sh_sr_is_selftest_flag(p:int, n:int) -> int =
  (n == 37 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 117 && sh_cb(p, 5) == 114 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 45 && sh_cb(p, 9) == 114 && sh_cb(p, 10) == 101 && sh_cb(p, 11) == 99 && sh_cb(p, 12) == 111 && sh_cb(p, 13) == 110 && sh_cb(p, 14) == 99 && sh_cb(p, 15) == 105 && sh_cb(p, 16) == 108 && sh_cb(p, 17) == 101 && sh_cb(p, 18) == 45 && sh_cb(p, 19) == 112 && sh_cb(p, 20) == 114 && sh_cb(p, 21) == 101 && sh_cb(p, 22) == 102 && sh_cb(p, 23) == 108 && sh_cb(p, 24) == 105 && sh_cb(p, 25) == 103 && sh_cb(p, 26) == 104 && sh_cb(p, 27) == 116 && sh_cb(p, 28) == 45 && sh_cb(p, 29) == 115 && sh_cb(p, 30) == 101 && sh_cb(p, 31) == 108 && sh_cb(p, 32) == 102 && sh_cb(p, 33) == 116 && sh_cb(p, 34) == 101 && sh_cb(p, 35) == 115 && sh_cb(p, 36) == 116) ? 1 : 0;
effect(mmap)
fn sh_sr_is_rec_flag(p:int, n:int) -> int =
  (n == 11 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 114 && sh_cb(p, 3) == 101 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 111 && sh_cb(p, 6) == 110 && sh_cb(p, 7) == 99 && sh_cb(p, 8) == 105 && sh_cb(p, 9) == 108 && sh_cb(p, 10) == 101) ? 1 : 0;
effect(mmap)
fn sh_sr_is_dep_flag(p:int, n:int) -> int =
  (n == 12 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 100 && sh_cb(p, 3) == 101 && sh_cb(p, 4) == 112 && sh_cb(p, 5) == 108 && sh_cb(p, 6) == 111 && sh_cb(p, 7) == 121 && sh_cb(p, 8) == 109 && sh_cb(p, 9) == 101 && sh_cb(p, 10) == 110 && sh_cb(p, 11) == 116) ? 1 : 0;
effect(mmap)
fn sh_sr_is_sys_flag(p:int, n:int) -> int =
  (n == 13 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 121 && sh_cb(p, 4) == 115 && sh_cb(p, 5) == 116 && sh_cb(p, 6) == 101 && sh_cb(p, 7) == 109 && sh_cb(p, 8) == 100 && sh_cb(p, 9) == 45 && sh_cb(p, 10) == 100 && sh_cb(p, 11) == 105 && sh_cb(p, 12) == 114) ? 1 : 0;
effect(mmap)
fn sh_sr_is_lock_flag(p:int, n:int) -> int =
  (n == 6 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107) ? 1 : 0;
effect(mmap)
fn sh_sr_lit_def_rec(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 115) in let _w17 = sh_wb(d, 17, 116) in let _w18 = sh_wb(d, 18, 111) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 97) in let _w21 = sh_wb(d, 21, 103) in let _w22 = sh_wb(d, 22, 101) in let _w23 = sh_wb(d, 23, 45) in let _w24 = sh_wb(d, 24, 103) in let _w25 = sh_wb(d, 25, 99) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 115) in let _w28 = sh_wb(d, 28, 111) in let _w29 = sh_wb(d, 29, 117) in let _w30 = sh_wb(d, 30, 114) in let _w31 = sh_wb(d, 31, 99) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 45) in let _w34 = sh_wb(d, 34, 114) in let _w35 = sh_wb(d, 35, 101) in let _w36 = sh_wb(d, 36, 99) in let _w37 = sh_wb(d, 37, 111) in let _w38 = sh_wb(d, 38, 110) in let _w39 = sh_wb(d, 39, 99) in let _w40 = sh_wb(d, 40, 105) in let _w41 = sh_wb(d, 41, 108) in let _w42 = sh_wb(d, 42, 101) in let _w43 = sh_wb(d, 43, 46) in let _w44 = sh_wb(d, 44, 106) in let _w45 = sh_wb(d, 45, 115) in let _w46 = sh_wb(d, 46, 111) in let _w47 = sh_wb(d, 47, 110) in let _w48 = sh_wb(d, 48, 0) in 48 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48) & 0);
effect(mmap)
fn sh_sr_lit_def_dep(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 115) in let _w17 = sh_wb(d, 17, 116) in let _w18 = sh_wb(d, 18, 111) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 97) in let _w21 = sh_wb(d, 21, 103) in let _w22 = sh_wb(d, 22, 101) in let _w23 = sh_wb(d, 23, 45) in let _w24 = sh_wb(d, 24, 103) in let _w25 = sh_wb(d, 25, 99) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 115) in let _w28 = sh_wb(d, 28, 111) in let _w29 = sh_wb(d, 29, 117) in let _w30 = sh_wb(d, 30, 114) in let _w31 = sh_wb(d, 31, 99) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 45) in let _w34 = sh_wb(d, 34, 100) in let _w35 = sh_wb(d, 35, 101) in let _w36 = sh_wb(d, 36, 112) in let _w37 = sh_wb(d, 37, 108) in let _w38 = sh_wb(d, 38, 111) in let _w39 = sh_wb(d, 39, 121) in let _w40 = sh_wb(d, 40, 109) in let _w41 = sh_wb(d, 41, 101) in let _w42 = sh_wb(d, 42, 110) in let _w43 = sh_wb(d, 43, 116) in let _w44 = sh_wb(d, 44, 46) in let _w45 = sh_wb(d, 45, 106) in let _w46 = sh_wb(d, 46, 115) in let _w47 = sh_wb(d, 47, 111) in let _w48 = sh_wb(d, 48, 110) in let _w49 = sh_wb(d, 49, 0) in 49 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49) & 0);
effect(mmap)
fn sh_sr_lit_def_sys(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 115) in let _w24 = sh_wb(d, 24, 121) in let _w25 = sh_wb(d, 25, 115) in let _w26 = sh_wb(d, 26, 116) in let _w27 = sh_wb(d, 27, 101) in let _w28 = sh_wb(d, 28, 109) in let _w29 = sh_wb(d, 29, 100) in let _w30 = sh_wb(d, 30, 0) in 30 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30) & 0);
effect(mmap)
fn sh_sr_lit_def_lock(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 111) in let _w7 = sh_wb(d, 7, 99) in let _w8 = sh_wb(d, 8, 107) in let _w9 = sh_wb(d, 9, 47) in let _w10 = sh_wb(d, 10, 115) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 114) in let _w13 = sh_wb(d, 13, 118) in let _w14 = sh_wb(d, 14, 101) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 45) in let _w17 = sh_wb(d, 17, 115) in let _w18 = sh_wb(d, 18, 116) in let _w19 = sh_wb(d, 19, 111) in let _w20 = sh_wb(d, 20, 114) in let _w21 = sh_wb(d, 21, 97) in let _w22 = sh_wb(d, 22, 103) in let _w23 = sh_wb(d, 23, 101) in let _w24 = sh_wb(d, 24, 45) in let _w25 = sh_wb(d, 25, 103) in let _w26 = sh_wb(d, 26, 99) in let _w27 = sh_wb(d, 27, 45) in let _w28 = sh_wb(d, 28, 115) in let _w29 = sh_wb(d, 29, 111) in let _w30 = sh_wb(d, 30, 117) in let _w31 = sh_wb(d, 31, 114) in let _w32 = sh_wb(d, 32, 99) in let _w33 = sh_wb(d, 33, 101) in let _w34 = sh_wb(d, 34, 45) in let _w35 = sh_wb(d, 35, 114) in let _w36 = sh_wb(d, 36, 101) in let _w37 = sh_wb(d, 37, 108) in let _w38 = sh_wb(d, 38, 101) in let _w39 = sh_wb(d, 39, 97) in let _w40 = sh_wb(d, 40, 115) in let _w41 = sh_wb(d, 41, 101) in let _w42 = sh_wb(d, 42, 46) in let _w43 = sh_wb(d, 43, 108) in let _w44 = sh_wb(d, 44, 111) in let _w45 = sh_wb(d, 45, 99) in let _w46 = sh_wb(d, 46, 107) in let _w47 = sh_wb(d, 47, 0) in 47 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) & 0);
effect(mmap)
fn sh_sr_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71) in let _w1 = sh_wb(d, 1, 83) in let _w2 = sh_wb(d, 2, 95) in let _w3 = sh_wb(d, 3, 83) in let _w4 = sh_wb(d, 4, 79) in let _w5 = sh_wb(d, 5, 85) in let _w6 = sh_wb(d, 6, 82) in let _w7 = sh_wb(d, 7, 67) in let _w8 = sh_wb(d, 8, 69) in let _w9 = sh_wb(d, 9, 95) in let _w10 = sh_wb(d, 10, 82) in let _w11 = sh_wb(d, 11, 69) in let _w12 = sh_wb(d, 12, 67) in let _w13 = sh_wb(d, 13, 79) in let _w14 = sh_wb(d, 14, 78) in let _w15 = sh_wb(d, 15, 67) in let _w16 = sh_wb(d, 16, 73) in let _w17 = sh_wb(d, 17, 76) in let _w18 = sh_wb(d, 18, 69) in let _w19 = sh_wb(d, 19, 95) in let _w20 = sh_wb(d, 20, 80) in let _w21 = sh_wb(d, 21, 82) in let _w22 = sh_wb(d, 22, 69) in let _w23 = sh_wb(d, 23, 70) in let _w24 = sh_wb(d, 24, 76) in let _w25 = sh_wb(d, 25, 73) in let _w26 = sh_wb(d, 26, 71) in let _w27 = sh_wb(d, 27, 72) in let _w28 = sh_wb(d, 28, 84) in let _w29 = sh_wb(d, 29, 32) in let _w30 = sh_wb(d, 30, 109) in let _w31 = sh_wb(d, 31, 111) in let _w32 = sh_wb(d, 32, 100) in let _w33 = sh_wb(d, 33, 101) in let _w34 = sh_wb(d, 34, 61) in let _w35 = sh_wb(d, 35, 100) in let _w36 = sh_wb(d, 36, 114) in let _w37 = sh_wb(d, 37, 121) in let _w38 = sh_wb(d, 38, 45) in let _w39 = sh_wb(d, 39, 114) in let _w40 = sh_wb(d, 40, 117) in let _w41 = sh_wb(d, 41, 110) in let _w42 = sh_wb(d, 42, 32) in let _w43 = sh_wb(d, 43, 114) in let _w44 = sh_wb(d, 44, 101) in let _w45 = sh_wb(d, 45, 99) in let _w46 = sh_wb(d, 46, 111) in let _w47 = sh_wb(d, 47, 110) in let _w48 = sh_wb(d, 48, 99) in let _w49 = sh_wb(d, 49, 105) in let _w50 = sh_wb(d, 50, 108) in let _w51 = sh_wb(d, 51, 101) in let _w52 = sh_wb(d, 52, 95) in let _w53 = sh_wb(d, 53, 111) in let _w54 = sh_wb(d, 54, 107) in let _w55 = sh_wb(d, 55, 61) in 56 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51 + _w52 + _w53 + _w54 + _w55) & 0);
effect(mmap)
fn sh_sr_lit_rb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 114) in let _w2 = sh_wb(d, 2, 101) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 110) in let _w6 = sh_wb(d, 6, 99) in let _w7 = sh_wb(d, 7, 105) in let _w8 = sh_wb(d, 8, 108) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 95) in let _w11 = sh_wb(d, 11, 98) in let _w12 = sh_wb(d, 12, 121) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 101) in let _w15 = sh_wb(d, 15, 115) in let _w16 = sh_wb(d, 16, 61) in 17 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16) & 0);
effect(mmap)
fn sh_sr_lit_do(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 100) in let _w2 = sh_wb(d, 2, 101) in let _w3 = sh_wb(d, 3, 112) in let _w4 = sh_wb(d, 4, 108) in let _w5 = sh_wb(d, 5, 111) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 109) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 110) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 95) in let _w12 = sh_wb(d, 12, 111) in let _w13 = sh_wb(d, 13, 107) in let _w14 = sh_wb(d, 14, 61) in 15 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14) & 0);
effect(mmap)
fn sh_sr_lit_db(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 100) in let _w2 = sh_wb(d, 2, 101) in let _w3 = sh_wb(d, 3, 112) in let _w4 = sh_wb(d, 4, 108) in let _w5 = sh_wb(d, 5, 111) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 109) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 110) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 95) in let _w12 = sh_wb(d, 12, 98) in let _w13 = sh_wb(d, 13, 121) in let _w14 = sh_wb(d, 14, 116) in let _w15 = sh_wb(d, 15, 101) in let _w16 = sh_wb(d, 16, 115) in let _w17 = sh_wb(d, 17, 61) in 18 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17) & 0);
effect(mmap)
fn sh_sr_lit_so(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 121) in let _w3 = sh_wb(d, 3, 115) in let _w4 = sh_wb(d, 4, 116) in let _w5 = sh_wb(d, 5, 101) in let _w6 = sh_wb(d, 6, 109) in let _w7 = sh_wb(d, 7, 100) in let _w8 = sh_wb(d, 8, 95) in let _w9 = sh_wb(d, 9, 111) in let _w10 = sh_wb(d, 10, 107) in let _w11 = sh_wb(d, 11, 61) in 12 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0);
effect(mmap)
fn sh_sr_lit_se(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 121) in let _w3 = sh_wb(d, 3, 115) in let _w4 = sh_wb(d, 4, 116) in let _w5 = sh_wb(d, 5, 101) in let _w6 = sh_wb(d, 6, 109) in let _w7 = sh_wb(d, 7, 100) in let _w8 = sh_wb(d, 8, 95) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 110) in let _w11 = sh_wb(d, 11, 116) in let _w12 = sh_wb(d, 12, 114) in let _w13 = sh_wb(d, 13, 105) in let _w14 = sh_wb(d, 14, 101) in let _w15 = sh_wb(d, 15, 115) in let _w16 = sh_wb(d, 16, 61) in 17 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16) & 0);
effect(mmap)
fn sh_sr_lit_ls(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 107) in let _w5 = sh_wb(d, 5, 95) in let _w6 = sh_wb(d, 6, 115) in let _w7 = sh_wb(d, 7, 116) in let _w8 = sh_wb(d, 8, 97) in let _w9 = sh_wb(d, 9, 116) in let _w10 = sh_wb(d, 10, 117) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 61) in 13 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12) & 0);
effect(mmap)
fn sh_sr_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 107) in let _w3 = sh_wb(d, 3, 61) in 4 + ((_w0 + _w1 + _w2 + _w3) & 0);
effect(mmap)
fn sh_sr_lit_free(d:int) -> int =
  let _w0 = sh_wb(d, 0, 102) in let _w1 = sh_wb(d, 1, 114) in let _w2 = sh_wb(d, 2, 101) in let _w3 = sh_wb(d, 3, 101) in 4 + ((_w0 + _w1 + _w2 + _w3) & 0);
effect(mmap)
fn sh_sr_lit_abs(d:int) -> int =
  let _w0 = sh_wb(d, 0, 97) in let _w1 = sh_wb(d, 1, 98) in let _w2 = sh_wb(d, 2, 115) in let _w3 = sh_wb(d, 3, 101) in let _w4 = sh_wb(d, 4, 110) in let _w5 = sh_wb(d, 5, 116) in 6 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0);
effect(mmap)
fn sh_sr_lit_busy(d:int) -> int =
  let _w0 = sh_wb(d, 0, 98) in let _w1 = sh_wb(d, 1, 117) in let _w2 = sh_wb(d, 2, 115) in let _w3 = sh_wb(d, 3, 121) in 4 + ((_w0 + _w1 + _w2 + _w3) & 0);
effect(mmap)
fn sh_sr_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 115) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 117) in let _w5 = sh_wb(d, 5, 114) in let _w6 = sh_wb(d, 6, 99) in let _w7 = sh_wb(d, 7, 101) in let _w8 = sh_wb(d, 8, 45) in let _w9 = sh_wb(d, 9, 114) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 99) in let _w12 = sh_wb(d, 12, 111) in let _w13 = sh_wb(d, 13, 110) in let _w14 = sh_wb(d, 14, 99) in let _w15 = sh_wb(d, 15, 105) in let _w16 = sh_wb(d, 16, 108) in let _w17 = sh_wb(d, 17, 101) in let _w18 = sh_wb(d, 18, 45) in let _w19 = sh_wb(d, 19, 112) in let _w20 = sh_wb(d, 20, 114) in let _w21 = sh_wb(d, 21, 101) in let _w22 = sh_wb(d, 22, 102) in let _w23 = sh_wb(d, 23, 108) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 103) in let _w26 = sh_wb(d, 26, 104) in let _w27 = sh_wb(d, 27, 116) in 28 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27) & 0);
effect(mmap)
fn sh_sr_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 115) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 117) in let _w5 = sh_wb(d, 5, 114) in let _w6 = sh_wb(d, 6, 99) in let _w7 = sh_wb(d, 7, 101) in let _w8 = sh_wb(d, 8, 45) in let _w9 = sh_wb(d, 9, 114) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 99) in let _w12 = sh_wb(d, 12, 111) in let _w13 = sh_wb(d, 13, 110) in let _w14 = sh_wb(d, 14, 99) in let _w15 = sh_wb(d, 15, 105) in let _w16 = sh_wb(d, 16, 108) in let _w17 = sh_wb(d, 17, 101) in let _w18 = sh_wb(d, 18, 45) in let _w19 = sh_wb(d, 19, 112) in let _w20 = sh_wb(d, 20, 114) in let _w21 = sh_wb(d, 21, 101) in let _w22 = sh_wb(d, 22, 102) in let _w23 = sh_wb(d, 23, 108) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 103) in let _w26 = sh_wb(d, 26, 104) in let _w27 = sh_wb(d, 27, 116) in let _w28 = sh_wb(d, 28, 45) in let _w29 = sh_wb(d, 29, 115) in let _w30 = sh_wb(d, 30, 101) in let _w31 = sh_wb(d, 31, 108) in let _w32 = sh_wb(d, 32, 102) in let _w33 = sh_wb(d, 33, 116) in let _w34 = sh_wb(d, 34, 101) in let _w35 = sh_wb(d, 35, 115) in let _w36 = sh_wb(d, 36, 116) in 37 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36) & 0);

effect(openat, read, close, mmap)
/// Probes a regular JSON file with lstat+O_NOFOLLOW; writes [ok, size] into out_cnt.
fn sh_sr_probe_json(mem:int, pathp:int, out_cnt:int) -> int =
  let sb = mem + 964096 in
  let rbuf = mem + 964608 in
  let _z0 = sh_set(out_cnt, 0, 0) in
  let _z1 = sh_set(out_cnt, 8, 0) in
  let lr = sys_lstat(pathp, sb) in
  (lr != 0 || sh_tp_is_reg_mode(sh_rc_u32(sb, 24)) == 0) ? ((_z0 + _z1) & 0) : (
    let sz = sh_get(sb, 48) in
    let _zs = sh_set(out_cnt, 8, sz) in
    let fd = w27_subh_fx_open_ro(pathp) in
    fd < 0 ? ((_z0 + _z1 + _zs) & 0) : (
      let nr = w27_subh_fx_read(fd, rbuf, 256) in
      let _cl = w27_subh_fx_close(fd) in
      let ok = (nr > 0 && sh_tp_json_head_ok(rbuf, nr) == 1) ? 1 : 0 in
      let _zo = sh_set(out_cnt, 0, ok) in
      ok + ((_z0 + _z1 + _zs + _cl + _zo) & 0)
    )
  );

effect(mmap)
fn sh_sr_dent_step(pos:int, k:int, dents:int, nread:int, cnt:int) -> int =
  pos >= nread ? nread : (
    let reclen = sh_cb(dents + pos, 16) + sh_cb(dents + pos, 17) * 256 in
    reclen < 20 ? nread : (
      let np = dents + pos + 19 in
      let nlen = sh_rr_cstr_len(np, reclen - 19) in
      let skip = (nlen == 0 || (nlen == 1 && sh_cb(np, 0) == 46) || (nlen == 2 && sh_cb(np, 0) == 46 && sh_cb(np, 1) == 46)) ? 1 : 0 in
      let _ev = skip == 0 ? sh_set(cnt, 0, sh_get(cnt, 0) + 1) : 0 in
      pos + reclen + (_ev & 0)
    )
  );

effect(openat, read, close, mmap)
fn sh_sr_batch_step(done:int, k:int, dents:int, fd:int, cnt:int) -> int =
  done == 1 ? 1 : (
    let nr = sys_getdents64(fd, dents, 16384) in
    nr <= 0 ? 1 : (
      let _p = iterate(sh_sr_dent_step, 512, 0, dents, nr, cnt) in
      (_p & 0)
    )
  );

effect(openat, read, close, mmap)
/// Probes systemd dir non-recursively with lstat+openat(O_DIRECTORY|O_NOFOLLOW)+getdents64; writes [ok, count].
fn sh_sr_probe_dir(mem:int, dirp:int, out_cnt:int) -> int =
  let sb = mem + 964096 in
  let dents = mem + 851968 in
  let _z0 = sh_set(out_cnt, 0, 0) in
  let _z1 = sh_set(out_cnt, 8, 0) in
  let lr = sys_lstat(dirp, sb) in
  (lr != 0 || sh_tp_is_dir_mode(sh_rc_u32(sb, 24)) == 0) ? ((_z0 + _z1) & 0) : (
    let fd = sys_openat(0 - 100, dirp, 196608, 0) in
    fd < 0 ? ((_z0 + _z1) & 0) : (
      let _b = iterate(sh_sr_batch_step, 128, 0, dents, fd, out_cnt + 8) in
      let _cl = w27_subh_fx_close(fd) in
      let _zo = sh_set(out_cnt, 0, 1) in
      1 + ((_z0 + _z1 + _b + _cl + _zo) & 0)
    )
  );

effect(mmap)
fn sh_sr_fmt_line(out:int, tmp:int, rec_info:int, dep_info:int, dir_info:int) -> int =
  let rec_ok = sh_get(rec_info, 0) in
  let rec_sz = sh_get(rec_info, 8) in
  let dep_ok = sh_get(dep_info, 0) in
  let dep_sz = sh_get(dep_info, 8) in
  let dir_ok = sh_get(dir_info, 0) in
  let dir_n = sh_get(dir_info, 8) in
  let lk = sh_get(dir_info, 16) in
  let ok = (rec_ok == 1 && dep_ok == 1 && dir_ok == 1 && lk != 2) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_sr_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + rec_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_sr_lit_rb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, rec_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_sr_lit_do(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + dep_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_sr_lit_db(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, dep_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_sr_lit_so(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + dir_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_sr_lit_se(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, dir_n) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_sr_lit_ls(tmp)) in
  let o14 = sh_rr_append_bytes(out, o13, 1900, tmp, lk == 0 ? sh_sr_lit_free(tmp) : (lk == 1 ? sh_sr_lit_abs(tmp) : sh_sr_lit_busy(tmp))) in
  let o15 = sh_rr_append_bytes(out, o14, 1900, tmp, sh_sr_lit_ok(tmp)) in
  let o16 = sh_rr_append_ch(out, o15, 1900, 48 + ok) in
  sh_rr_append_ch(out, o16, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only source-reconcile preflight (JSON heads, systemd dir count, non-blocking lock).
fn sh_sr_run(mem:int) -> int =
  let recp = mem + 960000 in
  let depp = mem + 961024 in
  let dirp = mem + 962048 in
  let lockp = mem + 968192 in
  let rec_info = mem + 964352 in
  let dep_info = mem + 964384 in
  let dir_info = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let lk = sh_rc_probe_lock(lockp) in
  let _r1 = sh_sr_probe_json(mem, recp, rec_info) in
  let _r2 = sh_sr_probe_json(mem, depp, dep_info) in
  let _r3 = sh_sr_probe_dir(mem, dirp, dir_info) in
  let _r4 = sh_set(dir_info, 16, lk) in
  let n = sh_sr_fmt_line(out, tmp, rec_info, dep_info, dir_info) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(rec_info, 0) == 1 && sh_get(dep_info, 0) == 1 && sh_get(dir_info, 0) == 1) ? 1 : 0 in
  let rc = lk == 2 ? 75 : (ok == 1 ? 0 : 2) in
  rc + ((_r1 + _r2 + _r3 + _r4 + uw) & 0);

effect(mmap)
fn sh_sr_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 31 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_sr_is_rec_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_sr_is_dep_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_sr_is_sys_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : (
            sh_sr_is_lock_flag(tmp, al) == 1 ? (
              (idx + 1 >= argc || (seen & 16) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (((seen | 16) << 16) | (idx + 2)) + (_z & 0))
              )
            ) : ((1 << 32) | (seen << 16) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --source-reconcile-preflight [--dry-run] [--reconcile <p>] [--deployment <p>] [--systemd-dir <d>] [--lock <p>] (rc=64).
fn sh_sr_cli(mem:int, argc:int) -> int =
  let _u1 = sh_sr_lit_def_rec(mem + 960000) in
  let _u2 = sh_sr_lit_def_dep(mem + 961024) in
  let _u3 = sh_sr_lit_def_sys(mem + 962048) in
  let _u4 = sh_sr_lit_def_lock(mem + 968192) in
  let acc = iterate(sh_sr_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_sr_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --source-reconcile-preflight flags, path safety, JSON head check, and formatter.
fn sh_sr_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_sr_lit_f1(b) in
  let c1 = (sh_sr_is_flag(b, 28) == 1 && sh_sr_is_flag(b, 27) == 0 && sh_sr_is_flag(b, 29) == 0) ? 1 : 0 in
  let _u2 = sh_sr_lit_f2(b) in
  let c2 = (sh_sr_is_selftest_flag(b, 37) == 1 && sh_sr_is_selftest_flag(b, 36) == 0) ? 1 : 0 in
  let _u3 = sh_sr_lit_def_rec(b) in
  let c3 = sh_oph_path_safe(b, 48) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c4 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let _j0 = sh_wb(b, 0, 32) in let _j1 = sh_wb(b, 1, 123) in let _j2 = sh_wb(b, 2, 125) in
  let _j3 = sh_wb(b, 3, 120) in
  let c5 = (sh_tp_json_head_ok(b, 3) == 1 && sh_tp_json_head_ok(b + 3, 1) == 0) ? 1 : 0 in
  let r0 = mem + 964352 in
  let d0 = mem + 964384 in
  let s0 = mem + 964416 in
  let _s1 = sh_set(r0, 0, 1) in let _s2 = sh_set(r0, 8, 2536) in
  let _s3 = sh_set(d0, 0, 1) in let _s4 = sh_set(d0, 8, 1083) in
  let _s5 = sh_set(s0, 0, 1) in let _s6 = sh_set(s0, 8, 220) in let _s7 = sh_set(s0, 16, 0) in
  let out = mem + 965120 in
  let fnl = sh_sr_fmt_line(out, b, r0, d0, s0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 83 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_SOURCE_RECONCILE_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 54) in uw & 0) :
            (let uw = sys_write(2, "GS_SOURCE_RECONCILE_PREFLIGHT_SELFTEST=FAIL\n", 44) in 2 + (uw & 0));


// =========================================================================
// Provider-recovery read-only preflight (--provider-recovery-preflight)
// Zero-libc, O_NOFOLLOW, no secrets/network, fail-closed rc=64 / rc=75 busy.
// =========================================================================

effect(mmap)
fn sh_pr_is_flag(p:int, n:int) -> int =
  (n == 29 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 114 && sh_cb(p, 4) == 111 && sh_cb(p, 5) == 118 && sh_cb(p, 6) == 105 && sh_cb(p, 7) == 100 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 114 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 114 && sh_cb(p, 12) == 101 && sh_cb(p, 13) == 99 && sh_cb(p, 14) == 111 && sh_cb(p, 15) == 118 && sh_cb(p, 16) == 101 && sh_cb(p, 17) == 114 && sh_cb(p, 18) == 121 && sh_cb(p, 19) == 45 && sh_cb(p, 20) == 112 && sh_cb(p, 21) == 114 && sh_cb(p, 22) == 101 && sh_cb(p, 23) == 102 && sh_cb(p, 24) == 108 && sh_cb(p, 25) == 105 && sh_cb(p, 26) == 103 && sh_cb(p, 27) == 104 && sh_cb(p, 28) == 116) ? 1 : 0;
effect(mmap)
fn sh_pr_is_selftest_flag(p:int, n:int) -> int =
  (n == 38 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 114 && sh_cb(p, 4) == 111 && sh_cb(p, 5) == 118 && sh_cb(p, 6) == 105 && sh_cb(p, 7) == 100 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 114 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 114 && sh_cb(p, 12) == 101 && sh_cb(p, 13) == 99 && sh_cb(p, 14) == 111 && sh_cb(p, 15) == 118 && sh_cb(p, 16) == 101 && sh_cb(p, 17) == 114 && sh_cb(p, 18) == 121 && sh_cb(p, 19) == 45 && sh_cb(p, 20) == 112 && sh_cb(p, 21) == 114 && sh_cb(p, 22) == 101 && sh_cb(p, 23) == 102 && sh_cb(p, 24) == 108 && sh_cb(p, 25) == 105 && sh_cb(p, 26) == 103 && sh_cb(p, 27) == 104 && sh_cb(p, 28) == 116 && sh_cb(p, 29) == 45 && sh_cb(p, 30) == 115 && sh_cb(p, 31) == 101 && sh_cb(p, 32) == 108 && sh_cb(p, 33) == 102 && sh_cb(p, 34) == 116 && sh_cb(p, 35) == 101 && sh_cb(p, 36) == 115 && sh_cb(p, 37) == 116) ? 1 : 0;
effect(mmap)
fn sh_pr_is_mon_flag(p:int, n:int) -> int =
  (n == 15 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 109 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 110 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 116 && sh_cb(p, 7) == 111 && sh_cb(p, 8) == 114 && sh_cb(p, 9) == 45 && sh_cb(p, 10) == 115 && sh_cb(p, 11) == 116 && sh_cb(p, 12) == 97 && sh_cb(p, 13) == 116 && sh_cb(p, 14) == 101) ? 1 : 0;
effect(mmap)
fn sh_pr_is_rec_flag(p:int, n:int) -> int =
  (n == 16 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 114 && sh_cb(p, 3) == 101 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 111 && sh_cb(p, 6) == 118 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 114 && sh_cb(p, 9) == 121 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 115 && sh_cb(p, 12) == 116 && sh_cb(p, 13) == 97 && sh_cb(p, 14) == 116 && sh_cb(p, 15) == 101) ? 1 : 0;
effect(mmap)
fn sh_pr_is_aud_flag(p:int, n:int) -> int =
  (n == 7 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 97 && sh_cb(p, 3) == 117 && sh_cb(p, 4) == 100 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 116) ? 1 : 0;
effect(mmap)
fn sh_pr_is_lock_flag(p:int, n:int) -> int =
  (n == 6 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107) ? 1 : 0;
effect(mmap)
fn sh_pr_lit_def_mon(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 103) in let _w17 = sh_wb(d, 17, 117) in let _w18 = sh_wb(d, 18, 97) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 100) in let _w21 = sh_wb(d, 21, 47) in let _w22 = sh_wb(d, 22, 115) in let _w23 = sh_wb(d, 23, 116) in let _w24 = sh_wb(d, 24, 97) in let _w25 = sh_wb(d, 25, 116) in let _w26 = sh_wb(d, 26, 101) in let _w27 = sh_wb(d, 27, 46) in let _w28 = sh_wb(d, 28, 106) in let _w29 = sh_wb(d, 29, 115) in let _w30 = sh_wb(d, 30, 111) in let _w31 = sh_wb(d, 31, 110) in let _w32 = sh_wb(d, 32, 0) in 32 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32) & 0);
effect(mmap)
fn sh_pr_lit_def_rec(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 103) in let _w17 = sh_wb(d, 17, 117) in let _w18 = sh_wb(d, 18, 97) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 100) in let _w21 = sh_wb(d, 21, 47) in let _w22 = sh_wb(d, 22, 112) in let _w23 = sh_wb(d, 23, 114) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 118) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 100) in let _w28 = sh_wb(d, 28, 101) in let _w29 = sh_wb(d, 29, 114) in let _w30 = sh_wb(d, 30, 45) in let _w31 = sh_wb(d, 31, 114) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 99) in let _w34 = sh_wb(d, 34, 111) in let _w35 = sh_wb(d, 35, 118) in let _w36 = sh_wb(d, 36, 101) in let _w37 = sh_wb(d, 37, 114) in let _w38 = sh_wb(d, 38, 121) in let _w39 = sh_wb(d, 39, 45) in let _w40 = sh_wb(d, 40, 100) in let _w41 = sh_wb(d, 41, 101) in let _w42 = sh_wb(d, 42, 46) in let _w43 = sh_wb(d, 43, 106) in let _w44 = sh_wb(d, 44, 115) in let _w45 = sh_wb(d, 45, 111) in let _w46 = sh_wb(d, 46, 110) in let _w47 = sh_wb(d, 47, 0) in 47 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) & 0);
effect(mmap)
fn sh_pr_lit_def_aud(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 103) in let _w17 = sh_wb(d, 17, 117) in let _w18 = sh_wb(d, 18, 97) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 100) in let _w21 = sh_wb(d, 21, 47) in let _w22 = sh_wb(d, 22, 112) in let _w23 = sh_wb(d, 23, 114) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 118) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 100) in let _w28 = sh_wb(d, 28, 101) in let _w29 = sh_wb(d, 29, 114) in let _w30 = sh_wb(d, 30, 45) in let _w31 = sh_wb(d, 31, 114) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 99) in let _w34 = sh_wb(d, 34, 111) in let _w35 = sh_wb(d, 35, 118) in let _w36 = sh_wb(d, 36, 101) in let _w37 = sh_wb(d, 37, 114) in let _w38 = sh_wb(d, 38, 121) in let _w39 = sh_wb(d, 39, 45) in let _w40 = sh_wb(d, 40, 97) in let _w41 = sh_wb(d, 41, 117) in let _w42 = sh_wb(d, 42, 100) in let _w43 = sh_wb(d, 43, 105) in let _w44 = sh_wb(d, 44, 116) in let _w45 = sh_wb(d, 45, 46) in let _w46 = sh_wb(d, 46, 106) in let _w47 = sh_wb(d, 47, 115) in let _w48 = sh_wb(d, 48, 111) in let _w49 = sh_wb(d, 49, 110) in let _w50 = sh_wb(d, 50, 108) in let _w51 = sh_wb(d, 51, 0) in 51 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51) & 0);
effect(mmap)
fn sh_pr_lit_def_lock(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 114) in let _w2 = sh_wb(d, 2, 117) in let _w3 = sh_wb(d, 3, 110) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 112) in let _w13 = sh_wb(d, 13, 114) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 118) in let _w16 = sh_wb(d, 16, 105) in let _w17 = sh_wb(d, 17, 100) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 45) in let _w21 = sh_wb(d, 21, 114) in let _w22 = sh_wb(d, 22, 101) in let _w23 = sh_wb(d, 23, 99) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 118) in let _w26 = sh_wb(d, 26, 101) in let _w27 = sh_wb(d, 27, 114) in let _w28 = sh_wb(d, 28, 121) in let _w29 = sh_wb(d, 29, 47) in let _w30 = sh_wb(d, 30, 114) in let _w31 = sh_wb(d, 31, 101) in let _w32 = sh_wb(d, 32, 99) in let _w33 = sh_wb(d, 33, 111) in let _w34 = sh_wb(d, 34, 118) in let _w35 = sh_wb(d, 35, 101) in let _w36 = sh_wb(d, 36, 114) in let _w37 = sh_wb(d, 37, 121) in let _w38 = sh_wb(d, 38, 46) in let _w39 = sh_wb(d, 39, 108) in let _w40 = sh_wb(d, 40, 111) in let _w41 = sh_wb(d, 41, 99) in let _w42 = sh_wb(d, 42, 107) in let _w43 = sh_wb(d, 43, 0) in 43 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43) & 0);
effect(mmap)
fn sh_pr_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71) in let _w1 = sh_wb(d, 1, 83) in let _w2 = sh_wb(d, 2, 95) in let _w3 = sh_wb(d, 3, 80) in let _w4 = sh_wb(d, 4, 82) in let _w5 = sh_wb(d, 5, 79) in let _w6 = sh_wb(d, 6, 86) in let _w7 = sh_wb(d, 7, 73) in let _w8 = sh_wb(d, 8, 68) in let _w9 = sh_wb(d, 9, 69) in let _w10 = sh_wb(d, 10, 82) in let _w11 = sh_wb(d, 11, 95) in let _w12 = sh_wb(d, 12, 82) in let _w13 = sh_wb(d, 13, 69) in let _w14 = sh_wb(d, 14, 67) in let _w15 = sh_wb(d, 15, 79) in let _w16 = sh_wb(d, 16, 86) in let _w17 = sh_wb(d, 17, 69) in let _w18 = sh_wb(d, 18, 82) in let _w19 = sh_wb(d, 19, 89) in let _w20 = sh_wb(d, 20, 95) in let _w21 = sh_wb(d, 21, 80) in let _w22 = sh_wb(d, 22, 82) in let _w23 = sh_wb(d, 23, 69) in let _w24 = sh_wb(d, 24, 70) in let _w25 = sh_wb(d, 25, 76) in let _w26 = sh_wb(d, 26, 73) in let _w27 = sh_wb(d, 27, 71) in let _w28 = sh_wb(d, 28, 72) in let _w29 = sh_wb(d, 29, 84) in let _w30 = sh_wb(d, 30, 32) in let _w31 = sh_wb(d, 31, 109) in let _w32 = sh_wb(d, 32, 111) in let _w33 = sh_wb(d, 33, 100) in let _w34 = sh_wb(d, 34, 101) in let _w35 = sh_wb(d, 35, 61) in let _w36 = sh_wb(d, 36, 100) in let _w37 = sh_wb(d, 37, 114) in let _w38 = sh_wb(d, 38, 121) in let _w39 = sh_wb(d, 39, 45) in let _w40 = sh_wb(d, 40, 114) in let _w41 = sh_wb(d, 41, 117) in let _w42 = sh_wb(d, 42, 110) in let _w43 = sh_wb(d, 43, 32) in let _w44 = sh_wb(d, 44, 109) in let _w45 = sh_wb(d, 45, 111) in let _w46 = sh_wb(d, 46, 110) in let _w47 = sh_wb(d, 47, 105) in let _w48 = sh_wb(d, 48, 116) in let _w49 = sh_wb(d, 49, 111) in let _w50 = sh_wb(d, 50, 114) in let _w51 = sh_wb(d, 51, 95) in let _w52 = sh_wb(d, 52, 111) in let _w53 = sh_wb(d, 53, 107) in let _w54 = sh_wb(d, 54, 61) in 55 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51 + _w52 + _w53 + _w54) & 0);
effect(mmap)
fn sh_pr_lit_mb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 109) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 110) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 116) in let _w6 = sh_wb(d, 6, 111) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 95) in let _w9 = sh_wb(d, 9, 98) in let _w10 = sh_wb(d, 10, 121) in let _w11 = sh_wb(d, 11, 116) in let _w12 = sh_wb(d, 12, 101) in let _w13 = sh_wb(d, 13, 115) in let _w14 = sh_wb(d, 14, 61) in 15 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14) & 0);
effect(mmap)
fn sh_pr_lit_ro(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 114) in let _w2 = sh_wb(d, 2, 101) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 118) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 121) in let _w9 = sh_wb(d, 9, 95) in let _w10 = sh_wb(d, 10, 111) in let _w11 = sh_wb(d, 11, 107) in let _w12 = sh_wb(d, 12, 61) in 13 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12) & 0);
effect(mmap)
fn sh_pr_lit_rb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 114) in let _w2 = sh_wb(d, 2, 101) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 118) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 121) in let _w9 = sh_wb(d, 9, 95) in let _w10 = sh_wb(d, 10, 98) in let _w11 = sh_wb(d, 11, 121) in let _w12 = sh_wb(d, 12, 116) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 115) in let _w15 = sh_wb(d, 15, 61) in 16 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15) & 0);
effect(mmap)
fn sh_pr_lit_ao(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 97) in let _w2 = sh_wb(d, 2, 117) in let _w3 = sh_wb(d, 3, 100) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 116) in let _w6 = sh_wb(d, 6, 95) in let _w7 = sh_wb(d, 7, 111) in let _w8 = sh_wb(d, 8, 107) in let _w9 = sh_wb(d, 9, 61) in 10 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0);
effect(mmap)
fn sh_pr_lit_ab(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 97) in let _w2 = sh_wb(d, 2, 117) in let _w3 = sh_wb(d, 3, 100) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 116) in let _w6 = sh_wb(d, 6, 95) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 121) in let _w9 = sh_wb(d, 9, 116) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 61) in 13 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12) & 0);
effect(mmap)
fn sh_pr_lit_ls(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 107) in let _w5 = sh_wb(d, 5, 95) in let _w6 = sh_wb(d, 6, 115) in let _w7 = sh_wb(d, 7, 116) in let _w8 = sh_wb(d, 8, 97) in let _w9 = sh_wb(d, 9, 116) in let _w10 = sh_wb(d, 10, 117) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 61) in 13 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12) & 0);
effect(mmap)
fn sh_pr_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 107) in let _w3 = sh_wb(d, 3, 61) in 4 + ((_w0 + _w1 + _w2 + _w3) & 0);
effect(mmap)
fn sh_pr_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 118) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 100) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 114) in let _w10 = sh_wb(d, 10, 45) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 101) in let _w13 = sh_wb(d, 13, 99) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 118) in let _w16 = sh_wb(d, 16, 101) in let _w17 = sh_wb(d, 17, 114) in let _w18 = sh_wb(d, 18, 121) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 112) in let _w21 = sh_wb(d, 21, 114) in let _w22 = sh_wb(d, 22, 101) in let _w23 = sh_wb(d, 23, 102) in let _w24 = sh_wb(d, 24, 108) in let _w25 = sh_wb(d, 25, 105) in let _w26 = sh_wb(d, 26, 103) in let _w27 = sh_wb(d, 27, 104) in let _w28 = sh_wb(d, 28, 116) in 29 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28) & 0);
effect(mmap)
fn sh_pr_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 118) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 100) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 114) in let _w10 = sh_wb(d, 10, 45) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 101) in let _w13 = sh_wb(d, 13, 99) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 118) in let _w16 = sh_wb(d, 16, 101) in let _w17 = sh_wb(d, 17, 114) in let _w18 = sh_wb(d, 18, 121) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 112) in let _w21 = sh_wb(d, 21, 114) in let _w22 = sh_wb(d, 22, 101) in let _w23 = sh_wb(d, 23, 102) in let _w24 = sh_wb(d, 24, 108) in let _w25 = sh_wb(d, 25, 105) in let _w26 = sh_wb(d, 26, 103) in let _w27 = sh_wb(d, 27, 104) in let _w28 = sh_wb(d, 28, 116) in let _w29 = sh_wb(d, 29, 45) in let _w30 = sh_wb(d, 30, 115) in let _w31 = sh_wb(d, 31, 101) in let _w32 = sh_wb(d, 32, 108) in let _w33 = sh_wb(d, 33, 102) in let _w34 = sh_wb(d, 34, 116) in let _w35 = sh_wb(d, 35, 101) in let _w36 = sh_wb(d, 36, 115) in let _w37 = sh_wb(d, 37, 116) in 38 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37) & 0);

effect(openat, mmap)
/// Probes a regular file via lstat (no full read); writes [ok, size] into out_cnt.
fn sh_pr_probe_file(mem:int, pathp:int, out_cnt:int) -> int =
  let sb = mem + 964096 in
  let _z0 = sh_set(out_cnt, 0, 0) in
  let _z1 = sh_set(out_cnt, 8, 0) in
  let lr = sys_lstat(pathp, sb) in
  (lr != 0 || sh_tp_is_reg_mode(sh_rc_u32(sb, 24)) == 0) ? ((_z0 + _z1) & 0) : (
    let sz = sh_get(sb, 48) in
    let _zs = sh_set(out_cnt, 8, sz) in
    let ok = sz > 0 ? 1 : 0 in
    let _zo = sh_set(out_cnt, 0, ok) in
    ok + ((_z0 + _z1 + _zs + _zo) & 0)
  );

effect(mmap)
fn sh_pr_fmt_line(out:int, tmp:int, mon_info:int, rec_info:int, aud_info:int) -> int =
  let mon_ok = sh_get(mon_info, 0) in
  let mon_sz = sh_get(mon_info, 8) in
  let rec_ok = sh_get(rec_info, 0) in
  let rec_sz = sh_get(rec_info, 8) in
  let aud_ok = sh_get(aud_info, 0) in
  let aud_sz = sh_get(aud_info, 8) in
  let lk = sh_get(aud_info, 16) in
  let ok = (mon_ok == 1 && rec_ok == 1 && aud_ok == 1 && lk != 2) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_pr_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + mon_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_pr_lit_mb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, mon_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_pr_lit_ro(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + rec_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_pr_lit_rb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, rec_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_pr_lit_ao(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + aud_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_pr_lit_ab(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, aud_sz) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_pr_lit_ls(tmp)) in
  let o14 = sh_rr_append_bytes(out, o13, 1900, tmp, lk == 0 ? sh_sr_lit_free(tmp) : (lk == 1 ? sh_sr_lit_abs(tmp) : sh_sr_lit_busy(tmp))) in
  let o15 = sh_rr_append_bytes(out, o14, 1900, tmp, sh_pr_lit_ok(tmp)) in
  let o16 = sh_rr_append_ch(out, o15, 1900, 48 + ok) in
  sh_rr_append_ch(out, o16, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only provider-recovery preflight (JSON heads, audit lstat, non-blocking lock).
fn sh_pr_run(mem:int) -> int =
  let monp = mem + 960000 in
  let recp = mem + 961024 in
  let audp = mem + 962048 in
  let lockp = mem + 968192 in
  let mon_info = mem + 964352 in
  let rec_info = mem + 964384 in
  let aud_info = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let lk = sh_rc_probe_lock(lockp) in
  let _r1 = sh_sr_probe_json(mem, monp, mon_info) in
  let _r2 = sh_sr_probe_json(mem, recp, rec_info) in
  let _r3 = sh_pr_probe_file(mem, audp, aud_info) in
  let _r4 = sh_set(aud_info, 16, lk) in
  let n = sh_pr_fmt_line(out, tmp, mon_info, rec_info, aud_info) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(mon_info, 0) == 1 && sh_get(rec_info, 0) == 1 && sh_get(aud_info, 0) == 1) ? 1 : 0 in
  let rc = lk == 2 ? 75 : (ok == 1 ? 0 : 2) in
  rc + ((_r1 + _r2 + _r3 + _r4 + uw) & 0);

effect(mmap)
fn sh_pr_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 31 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_pr_is_mon_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_pr_is_rec_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_pr_is_aud_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : (
            sh_pr_is_lock_flag(tmp, al) == 1 ? (
              (idx + 1 >= argc || (seen & 16) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (((seen | 16) << 16) | (idx + 2)) + (_z & 0))
              )
            ) : ((1 << 32) | (seen << 16) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --provider-recovery-preflight [--dry-run] [--monitor-state <p>] [--recovery-state <p>] [--audit <p>] [--lock <p>] (rc=64).
fn sh_pr_cli(mem:int, argc:int) -> int =
  let _u1 = sh_pr_lit_def_mon(mem + 960000) in
  let _u2 = sh_pr_lit_def_rec(mem + 961024) in
  let _u3 = sh_pr_lit_def_aud(mem + 962048) in
  let _u4 = sh_pr_lit_def_lock(mem + 968192) in
  let acc = iterate(sh_pr_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_pr_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --provider-recovery-preflight flags, path safety, JSON head check, and formatter.
fn sh_pr_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_pr_lit_f1(b) in
  let c1 = (sh_pr_is_flag(b, 29) == 1 && sh_pr_is_flag(b, 28) == 0 && sh_pr_is_flag(b, 30) == 0) ? 1 : 0 in
  let _u2 = sh_pr_lit_f2(b) in
  let c2 = (sh_pr_is_selftest_flag(b, 38) == 1 && sh_pr_is_selftest_flag(b, 37) == 0) ? 1 : 0 in
  let _u3 = sh_pr_lit_def_mon(b) in
  let c3 = sh_oph_path_safe(b, 32) == 1 ? 1 : 0 in
  let _u4 = sh_pr_lit_def_aud(b) in
  let c4 = sh_oph_path_safe(b, 51) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let m0 = mem + 964352 in
  let r0 = mem + 964384 in
  let a0 = mem + 964416 in
  let _s1 = sh_set(m0, 0, 1) in let _s2 = sh_set(m0, 8, 428) in
  let _s3 = sh_set(r0, 0, 1) in let _s4 = sh_set(r0, 8, 410) in
  let _s5 = sh_set(a0, 0, 1) in let _s6 = sh_set(a0, 8, 7984731) in let _s7 = sh_set(a0, 16, 1) in
  let out = mem + 965120 in
  let fnl = sh_pr_fmt_line(out, b, m0, r0, a0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 80 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_PROVIDER_RECOVERY_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 55) in uw & 0) :
            (let uw = sys_write(2, "GS_PROVIDER_RECOVERY_PREFLIGHT_SELFTEST=FAIL\n", 45) in 2 + (uw & 0));


// =========================================================================
// Source-verify read-only preflight (--source-verify-preflight)
// Zero-libc, O_NOFOLLOW, fail-closed rc=64 on malformed/unknown args.
// =========================================================================

effect(mmap)
fn sh_sv_is_flag(p:int, n:int) -> int =
  (n == 25 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 117 && sh_cb(p, 5) == 114 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 45 && sh_cb(p, 9) == 118 && sh_cb(p, 10) == 101 && sh_cb(p, 11) == 114 && sh_cb(p, 12) == 105 && sh_cb(p, 13) == 102 && sh_cb(p, 14) == 121 && sh_cb(p, 15) == 45 && sh_cb(p, 16) == 112 && sh_cb(p, 17) == 114 && sh_cb(p, 18) == 101 && sh_cb(p, 19) == 102 && sh_cb(p, 20) == 108 && sh_cb(p, 21) == 105 && sh_cb(p, 22) == 103 && sh_cb(p, 23) == 104 && sh_cb(p, 24) == 116) ? 1 : 0;
effect(mmap)
fn sh_sv_is_selftest_flag(p:int, n:int) -> int =
  (n == 34 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 117 && sh_cb(p, 5) == 114 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 45 && sh_cb(p, 9) == 118 && sh_cb(p, 10) == 101 && sh_cb(p, 11) == 114 && sh_cb(p, 12) == 105 && sh_cb(p, 13) == 102 && sh_cb(p, 14) == 121 && sh_cb(p, 15) == 45 && sh_cb(p, 16) == 112 && sh_cb(p, 17) == 114 && sh_cb(p, 18) == 101 && sh_cb(p, 19) == 102 && sh_cb(p, 20) == 108 && sh_cb(p, 21) == 105 && sh_cb(p, 22) == 103 && sh_cb(p, 23) == 104 && sh_cb(p, 24) == 116 && sh_cb(p, 25) == 45 && sh_cb(p, 26) == 115 && sh_cb(p, 27) == 101 && sh_cb(p, 28) == 108 && sh_cb(p, 29) == 102 && sh_cb(p, 30) == 116 && sh_cb(p, 31) == 101 && sh_cb(p, 32) == 115 && sh_cb(p, 33) == 116) ? 1 : 0;
effect(mmap)
fn sh_sv_is_dep_flag(p:int, n:int) -> int =
  (n == 12 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 100 && sh_cb(p, 3) == 101 && sh_cb(p, 4) == 112 && sh_cb(p, 5) == 108 && sh_cb(p, 6) == 111 && sh_cb(p, 7) == 121 && sh_cb(p, 8) == 109 && sh_cb(p, 9) == 101 && sh_cb(p, 10) == 110 && sh_cb(p, 11) == 116) ? 1 : 0;
effect(mmap)
fn sh_sv_is_prf_flag(p:int, n:int) -> int =
  (n == 7 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 114 && sh_cb(p, 4) == 111 && sh_cb(p, 5) == 111 && sh_cb(p, 6) == 102) ? 1 : 0;
effect(mmap)
fn sh_sv_is_pol_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 108 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 121) ? 1 : 0;
effect(mmap)
fn sh_sv_is_log_flag(p:int, n:int) -> int =
  (n == 5 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 103) ? 1 : 0;
effect(mmap)
fn sh_sv_lit_def_dep(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 115) in let _w17 = sh_wb(d, 17, 116) in let _w18 = sh_wb(d, 18, 111) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 97) in let _w21 = sh_wb(d, 21, 103) in let _w22 = sh_wb(d, 22, 101) in let _w23 = sh_wb(d, 23, 45) in let _w24 = sh_wb(d, 24, 103) in let _w25 = sh_wb(d, 25, 99) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 115) in let _w28 = sh_wb(d, 28, 111) in let _w29 = sh_wb(d, 29, 117) in let _w30 = sh_wb(d, 30, 114) in let _w31 = sh_wb(d, 31, 99) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 45) in let _w34 = sh_wb(d, 34, 100) in let _w35 = sh_wb(d, 35, 101) in let _w36 = sh_wb(d, 36, 112) in let _w37 = sh_wb(d, 37, 108) in let _w38 = sh_wb(d, 38, 111) in let _w39 = sh_wb(d, 39, 121) in let _w40 = sh_wb(d, 40, 109) in let _w41 = sh_wb(d, 41, 101) in let _w42 = sh_wb(d, 42, 110) in let _w43 = sh_wb(d, 43, 116) in let _w44 = sh_wb(d, 44, 46) in let _w45 = sh_wb(d, 45, 106) in let _w46 = sh_wb(d, 46, 115) in let _w47 = sh_wb(d, 47, 111) in let _w48 = sh_wb(d, 48, 110) in let _w49 = sh_wb(d, 49, 0) in 49 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49) & 0);
effect(mmap)
fn sh_sv_lit_def_prf(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 115) in let _w17 = sh_wb(d, 17, 116) in let _w18 = sh_wb(d, 18, 111) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 97) in let _w21 = sh_wb(d, 21, 103) in let _w22 = sh_wb(d, 22, 101) in let _w23 = sh_wb(d, 23, 45) in let _w24 = sh_wb(d, 24, 103) in let _w25 = sh_wb(d, 25, 99) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 115) in let _w28 = sh_wb(d, 28, 111) in let _w29 = sh_wb(d, 29, 117) in let _w30 = sh_wb(d, 30, 114) in let _w31 = sh_wb(d, 31, 99) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 45) in let _w34 = sh_wb(d, 34, 108) in let _w35 = sh_wb(d, 35, 111) in let _w36 = sh_wb(d, 36, 99) in let _w37 = sh_wb(d, 37, 97) in let _w38 = sh_wb(d, 38, 108) in let _w39 = sh_wb(d, 39, 45) in let _w40 = sh_wb(d, 40, 114) in let _w41 = sh_wb(d, 41, 101) in let _w42 = sh_wb(d, 42, 115) in let _w43 = sh_wb(d, 43, 116) in let _w44 = sh_wb(d, 44, 111) in let _w45 = sh_wb(d, 45, 114) in let _w46 = sh_wb(d, 46, 101) in let _w47 = sh_wb(d, 47, 45) in let _w48 = sh_wb(d, 48, 112) in let _w49 = sh_wb(d, 49, 114) in let _w50 = sh_wb(d, 50, 111) in let _w51 = sh_wb(d, 51, 111) in let _w52 = sh_wb(d, 52, 102) in let _w53 = sh_wb(d, 53, 46) in let _w54 = sh_wb(d, 54, 106) in let _w55 = sh_wb(d, 55, 115) in let _w56 = sh_wb(d, 56, 111) in let _w57 = sh_wb(d, 57, 110) in let _w58 = sh_wb(d, 58, 0) in 58 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51 + _w52 + _w53 + _w54 + _w55 + _w56 + _w57 + _w58) & 0);
effect(mmap)
fn sh_sv_lit_def_pol(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 112) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 99) in let _w28 = sh_wb(d, 28, 121) in let _w29 = sh_wb(d, 29, 46) in let _w30 = sh_wb(d, 30, 121) in let _w31 = sh_wb(d, 31, 97) in let _w32 = sh_wb(d, 32, 109) in let _w33 = sh_wb(d, 33, 108) in let _w34 = sh_wb(d, 34, 0) in 34 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34) & 0);
effect(mmap)
fn sh_sv_lit_def_log(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 111) in let _w7 = sh_wb(d, 7, 103) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 111) in let _w10 = sh_wb(d, 10, 112) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 47) in let _w13 = sh_wb(d, 13, 115) in let _w14 = sh_wb(d, 14, 101) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 118) in let _w17 = sh_wb(d, 17, 101) in let _w18 = sh_wb(d, 18, 114) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 115) in let _w21 = sh_wb(d, 21, 116) in let _w22 = sh_wb(d, 22, 111) in let _w23 = sh_wb(d, 23, 114) in let _w24 = sh_wb(d, 24, 97) in let _w25 = sh_wb(d, 25, 103) in let _w26 = sh_wb(d, 26, 101) in let _w27 = sh_wb(d, 27, 45) in let _w28 = sh_wb(d, 28, 103) in let _w29 = sh_wb(d, 29, 99) in let _w30 = sh_wb(d, 30, 47) in let _w31 = sh_wb(d, 31, 115) in let _w32 = sh_wb(d, 32, 111) in let _w33 = sh_wb(d, 33, 117) in let _w34 = sh_wb(d, 34, 114) in let _w35 = sh_wb(d, 35, 99) in let _w36 = sh_wb(d, 36, 101) in let _w37 = sh_wb(d, 37, 45) in let _w38 = sh_wb(d, 38, 105) in let _w39 = sh_wb(d, 39, 110) in let _w40 = sh_wb(d, 40, 116) in let _w41 = sh_wb(d, 41, 101) in let _w42 = sh_wb(d, 42, 103) in let _w43 = sh_wb(d, 43, 114) in let _w44 = sh_wb(d, 44, 105) in let _w45 = sh_wb(d, 45, 116) in let _w46 = sh_wb(d, 46, 121) in let _w47 = sh_wb(d, 47, 46) in let _w48 = sh_wb(d, 48, 108) in let _w49 = sh_wb(d, 49, 111) in let _w50 = sh_wb(d, 50, 103) in let _w51 = sh_wb(d, 51, 0) in 51 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51) & 0);
effect(mmap)
fn sh_sv_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71) in let _w1 = sh_wb(d, 1, 83) in let _w2 = sh_wb(d, 2, 95) in let _w3 = sh_wb(d, 3, 83) in let _w4 = sh_wb(d, 4, 79) in let _w5 = sh_wb(d, 5, 85) in let _w6 = sh_wb(d, 6, 82) in let _w7 = sh_wb(d, 7, 67) in let _w8 = sh_wb(d, 8, 69) in let _w9 = sh_wb(d, 9, 95) in let _w10 = sh_wb(d, 10, 86) in let _w11 = sh_wb(d, 11, 69) in let _w12 = sh_wb(d, 12, 82) in let _w13 = sh_wb(d, 13, 73) in let _w14 = sh_wb(d, 14, 70) in let _w15 = sh_wb(d, 15, 89) in let _w16 = sh_wb(d, 16, 95) in let _w17 = sh_wb(d, 17, 80) in let _w18 = sh_wb(d, 18, 82) in let _w19 = sh_wb(d, 19, 69) in let _w20 = sh_wb(d, 20, 70) in let _w21 = sh_wb(d, 21, 76) in let _w22 = sh_wb(d, 22, 73) in let _w23 = sh_wb(d, 23, 71) in let _w24 = sh_wb(d, 24, 72) in let _w25 = sh_wb(d, 25, 84) in let _w26 = sh_wb(d, 26, 32) in let _w27 = sh_wb(d, 27, 109) in let _w28 = sh_wb(d, 28, 111) in let _w29 = sh_wb(d, 29, 100) in let _w30 = sh_wb(d, 30, 101) in let _w31 = sh_wb(d, 31, 61) in let _w32 = sh_wb(d, 32, 100) in let _w33 = sh_wb(d, 33, 114) in let _w34 = sh_wb(d, 34, 121) in let _w35 = sh_wb(d, 35, 45) in let _w36 = sh_wb(d, 36, 114) in let _w37 = sh_wb(d, 37, 117) in let _w38 = sh_wb(d, 38, 110) in let _w39 = sh_wb(d, 39, 32) in let _w40 = sh_wb(d, 40, 100) in let _w41 = sh_wb(d, 41, 101) in let _w42 = sh_wb(d, 42, 112) in let _w43 = sh_wb(d, 43, 108) in let _w44 = sh_wb(d, 44, 111) in let _w45 = sh_wb(d, 45, 121) in let _w46 = sh_wb(d, 46, 109) in let _w47 = sh_wb(d, 47, 101) in let _w48 = sh_wb(d, 48, 110) in let _w49 = sh_wb(d, 49, 116) in let _w50 = sh_wb(d, 50, 95) in let _w51 = sh_wb(d, 51, 111) in let _w52 = sh_wb(d, 52, 107) in let _w53 = sh_wb(d, 53, 61) in 54 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47 + _w48 + _w49 + _w50 + _w51 + _w52 + _w53) & 0);
effect(mmap)
fn sh_sv_lit_db(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 100) in let _w2 = sh_wb(d, 2, 101) in let _w3 = sh_wb(d, 3, 112) in let _w4 = sh_wb(d, 4, 108) in let _w5 = sh_wb(d, 5, 111) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 109) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 110) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 95) in let _w12 = sh_wb(d, 12, 98) in let _w13 = sh_wb(d, 13, 121) in let _w14 = sh_wb(d, 14, 116) in let _w15 = sh_wb(d, 15, 101) in let _w16 = sh_wb(d, 16, 115) in let _w17 = sh_wb(d, 17, 61) in 18 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17) & 0);
effect(mmap)
fn sh_sv_lit_po(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 114) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 102) in let _w6 = sh_wb(d, 6, 95) in let _w7 = sh_wb(d, 7, 111) in let _w8 = sh_wb(d, 8, 107) in let _w9 = sh_wb(d, 9, 61) in 10 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0);
effect(mmap)
fn sh_sv_lit_pb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 114) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 102) in let _w6 = sh_wb(d, 6, 95) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 121) in let _w9 = sh_wb(d, 9, 116) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 61) in 13 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12) & 0);
effect(mmap)
fn sh_sv_lit_lo(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 108) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 99) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 111) in let _w9 = sh_wb(d, 9, 107) in let _w10 = sh_wb(d, 10, 61) in 11 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10) & 0);
effect(mmap)
fn sh_sv_lit_lb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 108) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 99) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13) & 0);
effect(mmap)
fn sh_sv_lit_go(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 103) in let _w4 = sh_wb(d, 4, 95) in let _w5 = sh_wb(d, 5, 111) in let _w6 = sh_wb(d, 6, 107) in let _w7 = sh_wb(d, 7, 61) in 8 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7) & 0);
effect(mmap)
fn sh_sv_lit_gb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 103) in let _w4 = sh_wb(d, 4, 95) in let _w5 = sh_wb(d, 5, 98) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 116) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 61) in 11 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10) & 0);
effect(mmap)
fn sh_sv_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 107) in let _w3 = sh_wb(d, 3, 61) in 4 + ((_w0 + _w1 + _w2 + _w3) & 0);
effect(mmap)
fn sh_sv_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 115) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 117) in let _w5 = sh_wb(d, 5, 114) in let _w6 = sh_wb(d, 6, 99) in let _w7 = sh_wb(d, 7, 101) in let _w8 = sh_wb(d, 8, 45) in let _w9 = sh_wb(d, 9, 118) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 105) in let _w13 = sh_wb(d, 13, 102) in let _w14 = sh_wb(d, 14, 121) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 112) in let _w17 = sh_wb(d, 17, 114) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 102) in let _w20 = sh_wb(d, 20, 108) in let _w21 = sh_wb(d, 21, 105) in let _w22 = sh_wb(d, 22, 103) in let _w23 = sh_wb(d, 23, 104) in let _w24 = sh_wb(d, 24, 116) in 25 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24) & 0);
effect(mmap)
fn sh_sv_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 115) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 117) in let _w5 = sh_wb(d, 5, 114) in let _w6 = sh_wb(d, 6, 99) in let _w7 = sh_wb(d, 7, 101) in let _w8 = sh_wb(d, 8, 45) in let _w9 = sh_wb(d, 9, 118) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 105) in let _w13 = sh_wb(d, 13, 102) in let _w14 = sh_wb(d, 14, 121) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 112) in let _w17 = sh_wb(d, 17, 114) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 102) in let _w20 = sh_wb(d, 20, 108) in let _w21 = sh_wb(d, 21, 105) in let _w22 = sh_wb(d, 22, 103) in let _w23 = sh_wb(d, 23, 104) in let _w24 = sh_wb(d, 24, 116) in let _w25 = sh_wb(d, 25, 45) in let _w26 = sh_wb(d, 26, 115) in let _w27 = sh_wb(d, 27, 101) in let _w28 = sh_wb(d, 28, 108) in let _w29 = sh_wb(d, 29, 102) in let _w30 = sh_wb(d, 30, 116) in let _w31 = sh_wb(d, 31, 101) in let _w32 = sh_wb(d, 32, 115) in let _w33 = sh_wb(d, 33, 116) in 34 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33) & 0);

effect(mmap)
fn sh_sv_fmt_line(out:int, tmp:int, d_i:int, p_i:int, l_i:int) -> int =
  let d_ok = sh_get(d_i, 0) in
  let d_sz = sh_get(d_i, 8) in
  let p_ok = sh_get(p_i, 0) in
  let p_sz = sh_get(p_i, 8) in
  let pol_ok = sh_get(l_i, 0) in
  let pol_sz = sh_get(l_i, 8) in
  let log_ok = sh_get(l_i, 16) in
  let log_sz = sh_get(l_i, 24) in
  let ok = (d_ok == 1 && p_ok == 1 && pol_ok == 1 && log_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_sv_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + d_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_sv_lit_db(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, d_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_sv_lit_po(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + p_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_sv_lit_pb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, p_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_sv_lit_lo(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + pol_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_sv_lit_lb(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, pol_sz) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_sv_lit_go(tmp)) in
  let o14 = sh_rr_append_ch(out, o13, 1900, 48 + log_ok) in
  let o15 = sh_rr_append_bytes(out, o14, 1900, tmp, sh_sv_lit_gb(tmp)) in
  let o16 = sh_rpc_append_u64(out, o15, tmp, log_sz) in
  let o17 = sh_rr_append_bytes(out, o16, 1900, tmp, sh_sv_lit_ok(tmp)) in
  let o18 = sh_rr_append_ch(out, o17, 1900, 48 + ok) in
  sh_rr_append_ch(out, o18, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only source-verify preflight (JSON heads for deployment/proof, lstat for policy/log).
fn sh_sv_run(mem:int) -> int =
  let depp = mem + 960000 in
  let prfp = mem + 961024 in
  let polp = mem + 962048 in
  let logp = mem + 968192 in
  let d_i = mem + 964352 in
  let p_i = mem + 964384 in
  let l_i = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_sr_probe_json(mem, depp, d_i) in
  let _r2 = sh_sr_probe_json(mem, prfp, p_i) in
  let _r3 = sh_pr_probe_file(mem, polp, l_i) in
  let _r4 = sh_pr_probe_file(mem, logp, l_i + 16) in
  let n = sh_sv_fmt_line(out, tmp, d_i, p_i, l_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(d_i, 0) == 1 && sh_get(p_i, 0) == 1 && sh_get(l_i, 0) == 1 && sh_get(l_i, 16) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + _r3 + _r4 + uw) & 0);

effect(mmap)
fn sh_sv_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 31 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 4096 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_sv_is_dep_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_sv_is_prf_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_sv_is_pol_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : (
            sh_sv_is_log_flag(tmp, al) == 1 ? (
              (idx + 1 >= argc || (seen & 16) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (((seen | 16) << 16) | (idx + 2)) + (_z & 0))
              )
            ) : ((1 << 32) | (seen << 16) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --source-verify-preflight [--dry-run] [--deployment <p>] [--proof <p>] [--policy <p>] [--log <p>] (rc=64).
fn sh_sv_cli(mem:int, argc:int) -> int =
  let _u1 = sh_sv_lit_def_dep(mem + 960000) in
  let _u2 = sh_sv_lit_def_prf(mem + 961024) in
  let _u3 = sh_sv_lit_def_pol(mem + 962048) in
  let _u4 = sh_sv_lit_def_log(mem + 968192) in
  let acc = iterate(sh_sv_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_sv_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --source-verify-preflight flags, path safety, and formatter.
fn sh_sv_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_sv_lit_f1(b) in
  let c1 = (sh_sv_is_flag(b, 25) == 1 && sh_sv_is_flag(b, 24) == 0 && sh_sv_is_flag(b, 26) == 0) ? 1 : 0 in
  let _u2 = sh_sv_lit_f2(b) in
  let c2 = (sh_sv_is_selftest_flag(b, 34) == 1 && sh_sv_is_selftest_flag(b, 33) == 0) ? 1 : 0 in
  let _u3 = sh_sv_lit_def_prf(b) in
  let c3 = sh_oph_path_safe(b, 58) == 1 ? 1 : 0 in
  let _u4 = sh_sv_lit_def_pol(b) in
  let c4 = sh_oph_path_safe(b, 34) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 1083) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 694) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 22657) in
  let _s7 = sh_set(l0, 16, 1) in let _s8 = sh_set(l0, 24, 120519) in
  let out = mem + 965120 in
  let fnl = sh_sv_fmt_line(out, b, d0, p0, l0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 83 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_SOURCE_VERIFY_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 51) in uw & 0) :
            (let uw = sys_write(2, "GS_SOURCE_VERIFY_PREFLIGHT_SELFTEST=FAIL\n", 41) in 2 + (uw & 0));


effect(mmap)
fn sh_vh_is_flag(p:int, n:int) -> int =
  (n == 22 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 118 && sh_cb(p, 3) == 112 && sh_cb(p, 4) == 110 && sh_cb(p, 5) == 45 && sh_cb(p, 6) == 104 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 97 && sh_cb(p, 9) == 108 && sh_cb(p, 10) == 116 && sh_cb(p, 11) == 104 && sh_cb(p, 12) == 45 && sh_cb(p, 13) == 112 && sh_cb(p, 14) == 114 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 102 && sh_cb(p, 17) == 108 && sh_cb(p, 18) == 105 && sh_cb(p, 19) == 103 && sh_cb(p, 20) == 104 && sh_cb(p, 21) == 116) ? 1 : 0;

effect(mmap)
fn sh_vh_is_selftest_flag(p:int, n:int) -> int =
  (n == 31 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 118 && sh_cb(p, 3) == 112 && sh_cb(p, 4) == 110 && sh_cb(p, 5) == 45 && sh_cb(p, 6) == 104 && sh_cb(p, 7) == 101 && sh_cb(p, 8) == 97 && sh_cb(p, 9) == 108 && sh_cb(p, 10) == 116 && sh_cb(p, 11) == 104 && sh_cb(p, 12) == 45 && sh_cb(p, 13) == 112 && sh_cb(p, 14) == 114 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 102 && sh_cb(p, 17) == 108 && sh_cb(p, 18) == 105 && sh_cb(p, 19) == 103 && sh_cb(p, 20) == 104 && sh_cb(p, 21) == 116 && sh_cb(p, 22) == 45 && sh_cb(p, 23) == 115 && sh_cb(p, 24) == 101 && sh_cb(p, 25) == 108 && sh_cb(p, 26) == 102 && sh_cb(p, 27) == 116 && sh_cb(p, 28) == 101 && sh_cb(p, 29) == 115 && sh_cb(p, 30) == 116) ? 1 : 0;

effect(mmap)
fn sh_vh_is_live_flag(p:int, n:int) -> int =
  (n == 6 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 105 && sh_cb(p, 4) == 118 && sh_cb(p, 5) == 101) ? 1 : 0;

effect(mmap)
fn sh_vh_is_state_flag(p:int, n:int) -> int =
  (n == 7 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 116 && sh_cb(p, 4) == 97 && sh_cb(p, 5) == 116 && sh_cb(p, 6) == 101) ? 1 : 0;

effect(mmap)
fn sh_vh_is_exits_flag(p:int, n:int) -> int =
  (n == 7 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 101 && sh_cb(p, 3) == 120 && sh_cb(p, 4) == 105 && sh_cb(p, 5) == 116 && sh_cb(p, 6) == 115) ? 1 : 0;

effect(mmap)
fn sh_vh_is_script_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 99 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 112 && sh_cb(p, 7) == 116) ? 1 : 0;

effect(mmap)
fn sh_vh_lit_def_live(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 114)  in let _w2 = sh_wb(d, 2, 117)  in let _w3 = sh_wb(d, 3, 110)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 105)  in let _w6 = sh_wb(d, 6, 112)  in let _w7 = sh_wb(d, 7, 112)  in let _w8 = sh_wb(d, 8, 111)  in let _w9 = sh_wb(d, 9, 111)  in let _w10 = sh_wb(d, 10, 108)  in let _w11 = sh_wb(d, 11, 47)  in let _w12 = sh_wb(d, 12, 109)  in let _w13 = sh_wb(d, 13, 121)  in let _w14 = sh_wb(d, 14, 118)  in let _w15 = sh_wb(d, 15, 112)  in let _w16 = sh_wb(d, 16, 110)  in let _w17 = sh_wb(d, 17, 45)  in let _w18 = sh_wb(d, 18, 118)  in let _w19 = sh_wb(d, 19, 112)  in let _w20 = sh_wb(d, 20, 110)  in let _w21 = sh_wb(d, 21, 45)  in let _w22 = sh_wb(d, 22, 108)  in let _w23 = sh_wb(d, 23, 105)  in let _w24 = sh_wb(d, 24, 118)  in let _w25 = sh_wb(d, 25, 101)  in let _w26 = sh_wb(d, 26, 46)  in let _w27 = sh_wb(d, 27, 106)  in let _w28 = sh_wb(d, 28, 115)  in let _w29 = sh_wb(d, 29, 111)  in let _w30 = sh_wb(d, 30, 110) in 31 + (_w30 & 0);

effect(mmap)
fn sh_vh_lit_def_state(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 118)  in let _w2 = sh_wb(d, 2, 97)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 108)  in let _w6 = sh_wb(d, 6, 105)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 47)  in let _w9 = sh_wb(d, 9, 105)  in let _w10 = sh_wb(d, 10, 112)  in let _w11 = sh_wb(d, 11, 112)  in let _w12 = sh_wb(d, 12, 111)  in let _w13 = sh_wb(d, 13, 111)  in let _w14 = sh_wb(d, 14, 108)  in let _w15 = sh_wb(d, 15, 47)  in let _w16 = sh_wb(d, 16, 109)  in let _w17 = sh_wb(d, 17, 121)  in let _w18 = sh_wb(d, 18, 118)  in let _w19 = sh_wb(d, 19, 112)  in let _w20 = sh_wb(d, 20, 110)  in let _w21 = sh_wb(d, 21, 45)  in let _w22 = sh_wb(d, 22, 118)  in let _w23 = sh_wb(d, 23, 112)  in let _w24 = sh_wb(d, 24, 110)  in let _w25 = sh_wb(d, 25, 45)  in let _w26 = sh_wb(d, 26, 104)  in let _w27 = sh_wb(d, 27, 101)  in let _w28 = sh_wb(d, 28, 97)  in let _w29 = sh_wb(d, 29, 108)  in let _w30 = sh_wb(d, 30, 116)  in let _w31 = sh_wb(d, 31, 104)  in let _w32 = sh_wb(d, 32, 45)  in let _w33 = sh_wb(d, 33, 115)  in let _w34 = sh_wb(d, 34, 116)  in let _w35 = sh_wb(d, 35, 97)  in let _w36 = sh_wb(d, 36, 116)  in let _w37 = sh_wb(d, 37, 101)  in let _w38 = sh_wb(d, 38, 46)  in let _w39 = sh_wb(d, 39, 106)  in let _w40 = sh_wb(d, 40, 115)  in let _w41 = sh_wb(d, 41, 111)  in let _w42 = sh_wb(d, 42, 110) in 43 + (_w42 & 0);

effect(mmap)
fn sh_vh_lit_def_exits(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 114)  in let _w2 = sh_wb(d, 2, 117)  in let _w3 = sh_wb(d, 3, 110)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 105)  in let _w6 = sh_wb(d, 6, 112)  in let _w7 = sh_wb(d, 7, 112)  in let _w8 = sh_wb(d, 8, 111)  in let _w9 = sh_wb(d, 9, 111)  in let _w10 = sh_wb(d, 10, 108)  in let _w11 = sh_wb(d, 11, 47)  in let _w12 = sh_wb(d, 12, 109)  in let _w13 = sh_wb(d, 13, 121)  in let _w14 = sh_wb(d, 14, 118)  in let _w15 = sh_wb(d, 15, 112)  in let _w16 = sh_wb(d, 16, 110)  in let _w17 = sh_wb(d, 17, 45)  in let _w18 = sh_wb(d, 18, 101)  in let _w19 = sh_wb(d, 19, 120)  in let _w20 = sh_wb(d, 20, 105)  in let _w21 = sh_wb(d, 21, 116)  in let _w22 = sh_wb(d, 22, 115)  in let _w23 = sh_wb(d, 23, 45)  in let _w24 = sh_wb(d, 24, 118)  in let _w25 = sh_wb(d, 25, 50)  in let _w26 = sh_wb(d, 26, 46)  in let _w27 = sh_wb(d, 27, 106)  in let _w28 = sh_wb(d, 28, 115)  in let _w29 = sh_wb(d, 29, 111)  in let _w30 = sh_wb(d, 30, 110) in 31 + (_w30 & 0);

effect(mmap)
fn sh_vh_lit_def_script(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 111)  in let _w2 = sh_wb(d, 2, 112)  in let _w3 = sh_wb(d, 3, 116)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 105)  in let _w6 = sh_wb(d, 6, 112)  in let _w7 = sh_wb(d, 7, 45)  in let _w8 = sh_wb(d, 8, 112)  in let _w9 = sh_wb(d, 9, 114)  in let _w10 = sh_wb(d, 10, 111)  in let _w11 = sh_wb(d, 11, 120)  in let _w12 = sh_wb(d, 12, 121)  in let _w13 = sh_wb(d, 13, 45)  in let _w14 = sh_wb(d, 14, 112)  in let _w15 = sh_wb(d, 15, 111)  in let _w16 = sh_wb(d, 16, 111)  in let _w17 = sh_wb(d, 17, 108)  in let _w18 = sh_wb(d, 18, 47)  in let _w19 = sh_wb(d, 19, 99)  in let _w20 = sh_wb(d, 20, 117)  in let _w21 = sh_wb(d, 21, 114)  in let _w22 = sh_wb(d, 22, 114)  in let _w23 = sh_wb(d, 23, 101)  in let _w24 = sh_wb(d, 24, 110)  in let _w25 = sh_wb(d, 25, 116)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 115)  in let _w28 = sh_wb(d, 28, 99)  in let _w29 = sh_wb(d, 29, 114)  in let _w30 = sh_wb(d, 30, 105)  in let _w31 = sh_wb(d, 31, 112)  in let _w32 = sh_wb(d, 32, 116)  in let _w33 = sh_wb(d, 33, 115)  in let _w34 = sh_wb(d, 34, 47)  in let _w35 = sh_wb(d, 35, 109)  in let _w36 = sh_wb(d, 36, 121)  in let _w37 = sh_wb(d, 37, 118)  in let _w38 = sh_wb(d, 38, 112)  in let _w39 = sh_wb(d, 39, 110)  in let _w40 = sh_wb(d, 40, 95)  in let _w41 = sh_wb(d, 41, 118)  in let _w42 = sh_wb(d, 42, 112)  in let _w43 = sh_wb(d, 43, 110)  in let _w44 = sh_wb(d, 44, 95)  in let _w45 = sh_wb(d, 45, 104)  in let _w46 = sh_wb(d, 46, 101)  in let _w47 = sh_wb(d, 47, 97)  in let _w48 = sh_wb(d, 48, 108)  in let _w49 = sh_wb(d, 49, 116)  in let _w50 = sh_wb(d, 50, 104)  in let _w51 = sh_wb(d, 51, 46)  in let _w52 = sh_wb(d, 52, 112)  in let _w53 = sh_wb(d, 53, 121) in 54 + (_w53 & 0);

effect(mmap)
fn sh_vh_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71)  in let _w1 = sh_wb(d, 1, 83)  in let _w2 = sh_wb(d, 2, 95)  in let _w3 = sh_wb(d, 3, 86)  in let _w4 = sh_wb(d, 4, 80)  in let _w5 = sh_wb(d, 5, 78)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 72)  in let _w8 = sh_wb(d, 8, 69)  in let _w9 = sh_wb(d, 9, 65)  in let _w10 = sh_wb(d, 10, 76)  in let _w11 = sh_wb(d, 11, 84)  in let _w12 = sh_wb(d, 12, 72)  in let _w13 = sh_wb(d, 13, 95)  in let _w14 = sh_wb(d, 14, 80)  in let _w15 = sh_wb(d, 15, 82)  in let _w16 = sh_wb(d, 16, 69)  in let _w17 = sh_wb(d, 17, 70)  in let _w18 = sh_wb(d, 18, 76)  in let _w19 = sh_wb(d, 19, 73)  in let _w20 = sh_wb(d, 20, 71)  in let _w21 = sh_wb(d, 21, 72)  in let _w22 = sh_wb(d, 22, 84)  in let _w23 = sh_wb(d, 23, 32)  in let _w24 = sh_wb(d, 24, 109)  in let _w25 = sh_wb(d, 25, 111)  in let _w26 = sh_wb(d, 26, 100)  in let _w27 = sh_wb(d, 27, 101)  in let _w28 = sh_wb(d, 28, 61)  in let _w29 = sh_wb(d, 29, 100)  in let _w30 = sh_wb(d, 30, 114)  in let _w31 = sh_wb(d, 31, 121)  in let _w32 = sh_wb(d, 32, 45)  in let _w33 = sh_wb(d, 33, 114)  in let _w34 = sh_wb(d, 34, 117)  in let _w35 = sh_wb(d, 35, 110)  in let _w36 = sh_wb(d, 36, 32)  in let _w37 = sh_wb(d, 37, 108)  in let _w38 = sh_wb(d, 38, 105)  in let _w39 = sh_wb(d, 39, 118)  in let _w40 = sh_wb(d, 40, 101)  in let _w41 = sh_wb(d, 41, 95)  in let _w42 = sh_wb(d, 42, 111)  in let _w43 = sh_wb(d, 43, 107)  in let _w44 = sh_wb(d, 44, 61) in 45 + (_w44 & 0);

effect(mmap)
fn sh_vh_lit_lb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 108)  in let _w2 = sh_wb(d, 2, 105)  in let _w3 = sh_wb(d, 3, 118)  in let _w4 = sh_wb(d, 4, 101)  in let _w5 = sh_wb(d, 5, 95)  in let _w6 = sh_wb(d, 6, 98)  in let _w7 = sh_wb(d, 7, 121)  in let _w8 = sh_wb(d, 8, 116)  in let _w9 = sh_wb(d, 9, 101)  in let _w10 = sh_wb(d, 10, 115)  in let _w11 = sh_wb(d, 11, 61) in 12 + (_w11 & 0);

effect(mmap)
fn sh_vh_lit_so(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 115)  in let _w2 = sh_wb(d, 2, 116)  in let _w3 = sh_wb(d, 3, 97)  in let _w4 = sh_wb(d, 4, 116)  in let _w5 = sh_wb(d, 5, 101)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 111)  in let _w8 = sh_wb(d, 8, 107)  in let _w9 = sh_wb(d, 9, 61) in 10 + (_w9 & 0);

effect(mmap)
fn sh_vh_lit_sb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 115)  in let _w2 = sh_wb(d, 2, 116)  in let _w3 = sh_wb(d, 3, 97)  in let _w4 = sh_wb(d, 4, 116)  in let _w5 = sh_wb(d, 5, 101)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 121)  in let _w9 = sh_wb(d, 9, 116)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 115)  in let _w12 = sh_wb(d, 12, 61) in 13 + (_w12 & 0);

effect(mmap)
fn sh_vh_lit_eo(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 101)  in let _w2 = sh_wb(d, 2, 120)  in let _w3 = sh_wb(d, 3, 105)  in let _w4 = sh_wb(d, 4, 116)  in let _w5 = sh_wb(d, 5, 115)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 111)  in let _w8 = sh_wb(d, 8, 107)  in let _w9 = sh_wb(d, 9, 61) in 10 + (_w9 & 0);

effect(mmap)
fn sh_vh_lit_eb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 101)  in let _w2 = sh_wb(d, 2, 120)  in let _w3 = sh_wb(d, 3, 105)  in let _w4 = sh_wb(d, 4, 116)  in let _w5 = sh_wb(d, 5, 115)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 121)  in let _w9 = sh_wb(d, 9, 116)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 115)  in let _w12 = sh_wb(d, 12, 61) in 13 + (_w12 & 0);

effect(mmap)
fn sh_vh_lit_co(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 115)  in let _w2 = sh_wb(d, 2, 99)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 105)  in let _w5 = sh_wb(d, 5, 112)  in let _w6 = sh_wb(d, 6, 116)  in let _w7 = sh_wb(d, 7, 95)  in let _w8 = sh_wb(d, 8, 111)  in let _w9 = sh_wb(d, 9, 107)  in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_vh_lit_cb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 115)  in let _w2 = sh_wb(d, 2, 99)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 105)  in let _w5 = sh_wb(d, 5, 112)  in let _w6 = sh_wb(d, 6, 116)  in let _w7 = sh_wb(d, 7, 95)  in let _w8 = sh_wb(d, 8, 98)  in let _w9 = sh_wb(d, 9, 121)  in let _w10 = sh_wb(d, 10, 116)  in let _w11 = sh_wb(d, 11, 101)  in let _w12 = sh_wb(d, 12, 115)  in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_vh_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 111)  in let _w2 = sh_wb(d, 2, 107)  in let _w3 = sh_wb(d, 3, 61) in 4 + (_w3 & 0);

effect(mmap)
fn sh_vh_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45)  in let _w1 = sh_wb(d, 1, 45)  in let _w2 = sh_wb(d, 2, 118)  in let _w3 = sh_wb(d, 3, 112)  in let _w4 = sh_wb(d, 4, 110)  in let _w5 = sh_wb(d, 5, 45)  in let _w6 = sh_wb(d, 6, 104)  in let _w7 = sh_wb(d, 7, 101)  in let _w8 = sh_wb(d, 8, 97)  in let _w9 = sh_wb(d, 9, 108)  in let _w10 = sh_wb(d, 10, 116)  in let _w11 = sh_wb(d, 11, 104)  in let _w12 = sh_wb(d, 12, 45)  in let _w13 = sh_wb(d, 13, 112)  in let _w14 = sh_wb(d, 14, 114)  in let _w15 = sh_wb(d, 15, 101)  in let _w16 = sh_wb(d, 16, 102)  in let _w17 = sh_wb(d, 17, 108)  in let _w18 = sh_wb(d, 18, 105)  in let _w19 = sh_wb(d, 19, 103)  in let _w20 = sh_wb(d, 20, 104)  in let _w21 = sh_wb(d, 21, 116) in 22 + (_w21 & 0);

effect(mmap)
fn sh_vh_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45)  in let _w1 = sh_wb(d, 1, 45)  in let _w2 = sh_wb(d, 2, 118)  in let _w3 = sh_wb(d, 3, 112)  in let _w4 = sh_wb(d, 4, 110)  in let _w5 = sh_wb(d, 5, 45)  in let _w6 = sh_wb(d, 6, 104)  in let _w7 = sh_wb(d, 7, 101)  in let _w8 = sh_wb(d, 8, 97)  in let _w9 = sh_wb(d, 9, 108)  in let _w10 = sh_wb(d, 10, 116)  in let _w11 = sh_wb(d, 11, 104)  in let _w12 = sh_wb(d, 12, 45)  in let _w13 = sh_wb(d, 13, 112)  in let _w14 = sh_wb(d, 14, 114)  in let _w15 = sh_wb(d, 15, 101)  in let _w16 = sh_wb(d, 16, 102)  in let _w17 = sh_wb(d, 17, 108)  in let _w18 = sh_wb(d, 18, 105)  in let _w19 = sh_wb(d, 19, 103)  in let _w20 = sh_wb(d, 20, 104)  in let _w21 = sh_wb(d, 21, 116)  in let _w22 = sh_wb(d, 22, 45)  in let _w23 = sh_wb(d, 23, 115)  in let _w24 = sh_wb(d, 24, 101)  in let _w25 = sh_wb(d, 25, 108)  in let _w26 = sh_wb(d, 26, 102)  in let _w27 = sh_wb(d, 27, 116)  in let _w28 = sh_wb(d, 28, 101)  in let _w29 = sh_wb(d, 29, 115)  in let _w30 = sh_wb(d, 30, 116) in 31 + (_w30 & 0);

effect(mmap)
fn sh_vh_fmt_line(out:int, tmp:int, d_i:int, p_i:int, l_i:int) -> int =
  let d_ok = sh_get(d_i, 0) in
  let d_sz = sh_get(d_i, 8) in
  let p_ok = sh_get(p_i, 0) in
  let p_sz = sh_get(p_i, 8) in
  let e_ok = sh_get(l_i, 0) in
  let e_sz = sh_get(l_i, 8) in
  let c_ok = sh_get(l_i, 16) in
  let c_sz = sh_get(l_i, 24) in
  let ok = (d_ok == 1 && p_ok == 1 && e_ok == 1 && c_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_vh_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + d_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_vh_lit_lb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, d_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_vh_lit_so(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + p_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_vh_lit_sb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, p_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_vh_lit_eo(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + e_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_vh_lit_eb(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, e_sz) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_vh_lit_co(tmp)) in
  let o14 = sh_rr_append_ch(out, o13, 1900, 48 + c_ok) in
  let o15 = sh_rr_append_bytes(out, o14, 1900, tmp, sh_vh_lit_cb(tmp)) in
  let o16 = sh_rpc_append_u64(out, o15, tmp, c_sz) in
  let o17 = sh_rr_append_bytes(out, o16, 1900, tmp, sh_vh_lit_ok(tmp)) in
  let o18 = sh_rr_append_ch(out, o17, 1900, 48 + ok) in
  sh_rr_append_ch(out, o18, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only vpn-health preflight (JSON heads for live/state/exits, O_NOFOLLOW lstat for script).
fn sh_vh_run(mem:int) -> int =
  let livep = mem + 960000 in
  let statep = mem + 961024 in
  let exitsp = mem + 962048 in
  let scriptp = mem + 968192 in
  let d_i = mem + 964352 in
  let p_i = mem + 964384 in
  let l_i = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_sr_probe_json(mem, livep, d_i) in
  let _r2 = sh_sr_probe_json(mem, statep, p_i) in
  let _r3 = sh_sr_probe_json(mem, exitsp, l_i) in
  let _r4 = sh_pr_probe_file(mem, scriptp, l_i + 16) in
  let n = sh_vh_fmt_line(out, tmp, d_i, p_i, l_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(d_i, 0) == 1 && sh_get(p_i, 0) == 1 && sh_get(l_i, 0) == 1 && sh_get(l_i, 16) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + _r3 + _r4 + uw) & 0);

effect(mmap)
fn sh_vh_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 31 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 967168 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_vh_is_live_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_vh_is_state_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_vh_is_exits_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : (
            sh_vh_is_script_flag(tmp, al) == 1 ? (
              (idx + 1 >= argc || (seen & 16) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (((seen | 16) << 16) | (idx + 2)) + (_z & 0))
              )
            ) : ((1 << 32) | (seen << 16) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --vpn-health-preflight [--dry-run] [--live <p>] [--state <p>] [--exits <p>] [--script <p>] (rc=64).
fn sh_vh_cli(mem:int, argc:int) -> int =
  let _u1 = sh_vh_lit_def_live(mem + 960000) in
  let _u2 = sh_vh_lit_def_state(mem + 961024) in
  let _u3 = sh_vh_lit_def_exits(mem + 962048) in
  let _u4 = sh_vh_lit_def_script(mem + 968192) in
  let acc = iterate(sh_vh_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_vh_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --vpn-health-preflight flags, path safety, and formatter.
fn sh_vh_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_vh_lit_f1(b) in
  let c1 = (sh_vh_is_flag(b, 22) == 1 && sh_vh_is_flag(b, 21) == 0 && sh_vh_is_flag(b, 23) == 0) ? 1 : 0 in
  let _u2 = sh_vh_lit_f2(b) in
  let c2 = (sh_vh_is_selftest_flag(b, 31) == 1 && sh_vh_is_selftest_flag(b, 30) == 0) ? 1 : 0 in
  let _u3 = sh_vh_lit_def_live(b) in
  let c3 = sh_oph_path_safe(b, 31) == 1 ? 1 : 0 in
  let _u4 = sh_vh_lit_def_script(b) in
  let c4 = sh_oph_path_safe(b, 54) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 178442) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 188139) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 345480) in
  let _s7 = sh_set(l0, 16, 1) in let _s8 = sh_set(l0, 24, 24281) in
  let out = mem + 965120 in
  let fnl = sh_vh_fmt_line(out, b, d0, p0, l0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 86 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_VPN_HEALTH_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 48) in uw & 0) :
            (let uw = sys_write(2, "GS_VPN_HEALTH_PREFLIGHT_SELFTEST=FAIL\n", 38) in 2 + (uw & 0));


effect(mmap)
fn sh_gwc_is_flag(p:int, n:int) -> int =
  (n == 26 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 103 && sh_cb(p, 3) == 104 && sh_cb(p, 4) == 45 && sh_cb(p, 5) == 119 && sh_cb(p, 6) == 115 && sh_cb(p, 7) == 45 && sh_cb(p, 8) == 99 && sh_cb(p, 9) == 111 && sh_cb(p, 10) == 110 && sh_cb(p, 11) == 118 && sh_cb(p, 12) == 101 && sh_cb(p, 13) == 114 && sh_cb(p, 14) == 103 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 45 && sh_cb(p, 17) == 112 && sh_cb(p, 18) == 114 && sh_cb(p, 19) == 101 && sh_cb(p, 20) == 102 && sh_cb(p, 21) == 108 && sh_cb(p, 22) == 105 && sh_cb(p, 23) == 103 && sh_cb(p, 24) == 104 && sh_cb(p, 25) == 116) ? 1 : 0;

effect(mmap)
fn sh_gwc_is_selftest_flag(p:int, n:int) -> int =
  (n == 35 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 103 && sh_cb(p, 3) == 104 && sh_cb(p, 4) == 45 && sh_cb(p, 5) == 119 && sh_cb(p, 6) == 115 && sh_cb(p, 7) == 45 && sh_cb(p, 8) == 99 && sh_cb(p, 9) == 111 && sh_cb(p, 10) == 110 && sh_cb(p, 11) == 118 && sh_cb(p, 12) == 101 && sh_cb(p, 13) == 114 && sh_cb(p, 14) == 103 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 45 && sh_cb(p, 17) == 112 && sh_cb(p, 18) == 114 && sh_cb(p, 19) == 101 && sh_cb(p, 20) == 102 && sh_cb(p, 21) == 108 && sh_cb(p, 22) == 105 && sh_cb(p, 23) == 103 && sh_cb(p, 24) == 104 && sh_cb(p, 25) == 116 && sh_cb(p, 26) == 45 && sh_cb(p, 27) == 115 && sh_cb(p, 28) == 101 && sh_cb(p, 29) == 108 && sh_cb(p, 30) == 102 && sh_cb(p, 31) == 116 && sh_cb(p, 32) == 101 && sh_cb(p, 33) == 115 && sh_cb(p, 34) == 116) ? 1 : 0;

effect(mmap)
fn sh_gwc_is_conv_flag(p:int, n:int) -> int =
  (n == 10 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 99 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 110 && sh_cb(p, 5) == 118 && sh_cb(p, 6) == 101 && sh_cb(p, 7) == 114 && sh_cb(p, 8) == 103 && sh_cb(p, 9) == 101) ? 1 : 0;

effect(mmap)
fn sh_gwc_is_track_flag(p:int, n:int) -> int =
  (n == 7 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 116 && sh_cb(p, 3) == 114 && sh_cb(p, 4) == 97 && sh_cb(p, 5) == 99 && sh_cb(p, 6) == 107) ? 1 : 0;

effect(mmap)
fn sh_gwc_is_cons_flag(p:int, n:int) -> int =
  (n == 9 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 99 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 110 && sh_cb(p, 5) == 115 && sh_cb(p, 6) == 117 && sh_cb(p, 7) == 109 && sh_cb(p, 8) == 101) ? 1 : 0;

effect(mmap)
fn sh_gwc_is_cache_flag(p:int, n:int) -> int =
  (n == 7 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 99 && sh_cb(p, 3) == 97 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 104 && sh_cb(p, 6) == 101) ? 1 : 0;

effect(mmap)
fn sh_gwc_lit_def_conv(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 118)  in let _w2 = sh_wb(d, 2, 97)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 108)  in let _w6 = sh_wb(d, 6, 105)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 47)  in let _w9 = sh_wb(d, 9, 115)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 114)  in let _w12 = sh_wb(d, 12, 118)  in let _w13 = sh_wb(d, 13, 101)  in let _w14 = sh_wb(d, 14, 114)  in let _w15 = sh_wb(d, 15, 45)  in let _w16 = sh_wb(d, 16, 115)  in let _w17 = sh_wb(d, 17, 116)  in let _w18 = sh_wb(d, 18, 111)  in let _w19 = sh_wb(d, 19, 114)  in let _w20 = sh_wb(d, 20, 97)  in let _w21 = sh_wb(d, 21, 103)  in let _w22 = sh_wb(d, 22, 101)  in let _w23 = sh_wb(d, 23, 45)  in let _w24 = sh_wb(d, 24, 103)  in let _w25 = sh_wb(d, 25, 99)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 103)  in let _w28 = sh_wb(d, 28, 105)  in let _w29 = sh_wb(d, 29, 116)  in let _w30 = sh_wb(d, 30, 104)  in let _w31 = sh_wb(d, 31, 117)  in let _w32 = sh_wb(d, 32, 98)  in let _w33 = sh_wb(d, 33, 45)  in let _w34 = sh_wb(d, 34, 119)  in let _w35 = sh_wb(d, 35, 111)  in let _w36 = sh_wb(d, 36, 114)  in let _w37 = sh_wb(d, 37, 107)  in let _w38 = sh_wb(d, 38, 115)  in let _w39 = sh_wb(d, 39, 112)  in let _w40 = sh_wb(d, 40, 97)  in let _w41 = sh_wb(d, 41, 99)  in let _w42 = sh_wb(d, 42, 101)  in let _w43 = sh_wb(d, 43, 45)  in let _w44 = sh_wb(d, 44, 99)  in let _w45 = sh_wb(d, 45, 111)  in let _w46 = sh_wb(d, 46, 110)  in let _w47 = sh_wb(d, 47, 118)  in let _w48 = sh_wb(d, 48, 101)  in let _w49 = sh_wb(d, 49, 114)  in let _w50 = sh_wb(d, 50, 103)  in let _w51 = sh_wb(d, 51, 101)  in let _w52 = sh_wb(d, 52, 46)  in let _w53 = sh_wb(d, 53, 106)  in let _w54 = sh_wb(d, 54, 115)  in let _w55 = sh_wb(d, 55, 111)  in let _w56 = sh_wb(d, 56, 110) in 57 + (_w56 & 0);

effect(mmap)
fn sh_gwc_lit_def_track(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 118)  in let _w2 = sh_wb(d, 2, 97)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 108)  in let _w6 = sh_wb(d, 6, 105)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 47)  in let _w9 = sh_wb(d, 9, 115)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 114)  in let _w12 = sh_wb(d, 12, 118)  in let _w13 = sh_wb(d, 13, 101)  in let _w14 = sh_wb(d, 14, 114)  in let _w15 = sh_wb(d, 15, 45)  in let _w16 = sh_wb(d, 16, 115)  in let _w17 = sh_wb(d, 17, 116)  in let _w18 = sh_wb(d, 18, 111)  in let _w19 = sh_wb(d, 19, 114)  in let _w20 = sh_wb(d, 20, 97)  in let _w21 = sh_wb(d, 21, 103)  in let _w22 = sh_wb(d, 22, 101)  in let _w23 = sh_wb(d, 23, 45)  in let _w24 = sh_wb(d, 24, 103)  in let _w25 = sh_wb(d, 25, 99)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 103)  in let _w28 = sh_wb(d, 28, 105)  in let _w29 = sh_wb(d, 29, 116)  in let _w30 = sh_wb(d, 30, 104)  in let _w31 = sh_wb(d, 31, 117)  in let _w32 = sh_wb(d, 32, 98)  in let _w33 = sh_wb(d, 33, 45)  in let _w34 = sh_wb(d, 34, 119)  in let _w35 = sh_wb(d, 35, 111)  in let _w36 = sh_wb(d, 36, 114)  in let _w37 = sh_wb(d, 37, 107)  in let _w38 = sh_wb(d, 38, 115)  in let _w39 = sh_wb(d, 39, 112)  in let _w40 = sh_wb(d, 40, 97)  in let _w41 = sh_wb(d, 41, 99)  in let _w42 = sh_wb(d, 42, 101)  in let _w43 = sh_wb(d, 43, 45)  in let _w44 = sh_wb(d, 44, 99)  in let _w45 = sh_wb(d, 45, 111)  in let _w46 = sh_wb(d, 46, 110)  in let _w47 = sh_wb(d, 47, 118)  in let _w48 = sh_wb(d, 48, 101)  in let _w49 = sh_wb(d, 49, 114)  in let _w50 = sh_wb(d, 50, 103)  in let _w51 = sh_wb(d, 51, 101)  in let _w52 = sh_wb(d, 52, 45)  in let _w53 = sh_wb(d, 53, 116)  in let _w54 = sh_wb(d, 54, 114)  in let _w55 = sh_wb(d, 55, 97)  in let _w56 = sh_wb(d, 56, 99)  in let _w57 = sh_wb(d, 57, 107)  in let _w58 = sh_wb(d, 58, 46)  in let _w59 = sh_wb(d, 59, 106)  in let _w60 = sh_wb(d, 60, 115)  in let _w61 = sh_wb(d, 61, 111)  in let _w62 = sh_wb(d, 62, 110) in 63 + (_w62 & 0);

effect(mmap)
fn sh_gwc_lit_def_cons(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 118)  in let _w2 = sh_wb(d, 2, 97)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 108)  in let _w6 = sh_wb(d, 6, 105)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 47)  in let _w9 = sh_wb(d, 9, 115)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 114)  in let _w12 = sh_wb(d, 12, 118)  in let _w13 = sh_wb(d, 13, 101)  in let _w14 = sh_wb(d, 14, 114)  in let _w15 = sh_wb(d, 15, 45)  in let _w16 = sh_wb(d, 16, 115)  in let _w17 = sh_wb(d, 17, 116)  in let _w18 = sh_wb(d, 18, 111)  in let _w19 = sh_wb(d, 19, 114)  in let _w20 = sh_wb(d, 20, 97)  in let _w21 = sh_wb(d, 21, 103)  in let _w22 = sh_wb(d, 22, 101)  in let _w23 = sh_wb(d, 23, 45)  in let _w24 = sh_wb(d, 24, 103)  in let _w25 = sh_wb(d, 25, 99)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 103)  in let _w28 = sh_wb(d, 28, 105)  in let _w29 = sh_wb(d, 29, 116)  in let _w30 = sh_wb(d, 30, 104)  in let _w31 = sh_wb(d, 31, 117)  in let _w32 = sh_wb(d, 32, 98)  in let _w33 = sh_wb(d, 33, 45)  in let _w34 = sh_wb(d, 34, 119)  in let _w35 = sh_wb(d, 35, 111)  in let _w36 = sh_wb(d, 36, 114)  in let _w37 = sh_wb(d, 37, 107)  in let _w38 = sh_wb(d, 38, 115)  in let _w39 = sh_wb(d, 39, 112)  in let _w40 = sh_wb(d, 40, 97)  in let _w41 = sh_wb(d, 41, 99)  in let _w42 = sh_wb(d, 42, 101)  in let _w43 = sh_wb(d, 43, 45)  in let _w44 = sh_wb(d, 44, 99)  in let _w45 = sh_wb(d, 45, 111)  in let _w46 = sh_wb(d, 46, 110)  in let _w47 = sh_wb(d, 47, 115)  in let _w48 = sh_wb(d, 48, 117)  in let _w49 = sh_wb(d, 49, 109)  in let _w50 = sh_wb(d, 50, 101)  in let _w51 = sh_wb(d, 51, 46)  in let _w52 = sh_wb(d, 52, 106)  in let _w53 = sh_wb(d, 53, 115)  in let _w54 = sh_wb(d, 54, 111)  in let _w55 = sh_wb(d, 55, 110) in 56 + (_w55 & 0);

effect(mmap)
fn sh_gwc_lit_def_cache(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 118)  in let _w2 = sh_wb(d, 2, 97)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 108)  in let _w6 = sh_wb(d, 6, 105)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 47)  in let _w9 = sh_wb(d, 9, 115)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 114)  in let _w12 = sh_wb(d, 12, 118)  in let _w13 = sh_wb(d, 13, 101)  in let _w14 = sh_wb(d, 14, 114)  in let _w15 = sh_wb(d, 15, 45)  in let _w16 = sh_wb(d, 16, 115)  in let _w17 = sh_wb(d, 17, 116)  in let _w18 = sh_wb(d, 18, 111)  in let _w19 = sh_wb(d, 19, 114)  in let _w20 = sh_wb(d, 20, 97)  in let _w21 = sh_wb(d, 21, 103)  in let _w22 = sh_wb(d, 22, 101)  in let _w23 = sh_wb(d, 23, 45)  in let _w24 = sh_wb(d, 24, 103)  in let _w25 = sh_wb(d, 25, 99)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 103)  in let _w28 = sh_wb(d, 28, 105)  in let _w29 = sh_wb(d, 29, 116)  in let _w30 = sh_wb(d, 30, 104)  in let _w31 = sh_wb(d, 31, 117)  in let _w32 = sh_wb(d, 32, 98)  in let _w33 = sh_wb(d, 33, 45)  in let _w34 = sh_wb(d, 34, 119)  in let _w35 = sh_wb(d, 35, 111)  in let _w36 = sh_wb(d, 36, 114)  in let _w37 = sh_wb(d, 37, 107)  in let _w38 = sh_wb(d, 38, 115)  in let _w39 = sh_wb(d, 39, 112)  in let _w40 = sh_wb(d, 40, 97)  in let _w41 = sh_wb(d, 41, 99)  in let _w42 = sh_wb(d, 42, 101)  in let _w43 = sh_wb(d, 43, 45)  in let _w44 = sh_wb(d, 44, 99)  in let _w45 = sh_wb(d, 45, 111)  in let _w46 = sh_wb(d, 46, 110)  in let _w47 = sh_wb(d, 47, 118)  in let _w48 = sh_wb(d, 48, 101)  in let _w49 = sh_wb(d, 49, 114)  in let _w50 = sh_wb(d, 50, 103)  in let _w51 = sh_wb(d, 51, 101)  in let _w52 = sh_wb(d, 52, 45)  in let _w53 = sh_wb(d, 53, 112)  in let _w54 = sh_wb(d, 54, 114)  in let _w55 = sh_wb(d, 55, 111)  in let _w56 = sh_wb(d, 56, 111)  in let _w57 = sh_wb(d, 57, 102)  in let _w58 = sh_wb(d, 58, 45)  in let _w59 = sh_wb(d, 59, 99)  in let _w60 = sh_wb(d, 60, 97)  in let _w61 = sh_wb(d, 61, 99)  in let _w62 = sh_wb(d, 62, 104)  in let _w63 = sh_wb(d, 63, 101)  in let _w64 = sh_wb(d, 64, 46)  in let _w65 = sh_wb(d, 65, 106)  in let _w66 = sh_wb(d, 66, 115)  in let _w67 = sh_wb(d, 67, 111)  in let _w68 = sh_wb(d, 68, 110) in 69 + (_w68 & 0);

effect(mmap)
fn sh_gwc_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71)  in let _w1 = sh_wb(d, 1, 83)  in let _w2 = sh_wb(d, 2, 95)  in let _w3 = sh_wb(d, 3, 71)  in let _w4 = sh_wb(d, 4, 72)  in let _w5 = sh_wb(d, 5, 95)  in let _w6 = sh_wb(d, 6, 87)  in let _w7 = sh_wb(d, 7, 83)  in let _w8 = sh_wb(d, 8, 95)  in let _w9 = sh_wb(d, 9, 67)  in let _w10 = sh_wb(d, 10, 79)  in let _w11 = sh_wb(d, 11, 78)  in let _w12 = sh_wb(d, 12, 86)  in let _w13 = sh_wb(d, 13, 69)  in let _w14 = sh_wb(d, 14, 82)  in let _w15 = sh_wb(d, 15, 71)  in let _w16 = sh_wb(d, 16, 69)  in let _w17 = sh_wb(d, 17, 95)  in let _w18 = sh_wb(d, 18, 80)  in let _w19 = sh_wb(d, 19, 82)  in let _w20 = sh_wb(d, 20, 69)  in let _w21 = sh_wb(d, 21, 70)  in let _w22 = sh_wb(d, 22, 76)  in let _w23 = sh_wb(d, 23, 73)  in let _w24 = sh_wb(d, 24, 71)  in let _w25 = sh_wb(d, 25, 72)  in let _w26 = sh_wb(d, 26, 84)  in let _w27 = sh_wb(d, 27, 32)  in let _w28 = sh_wb(d, 28, 109)  in let _w29 = sh_wb(d, 29, 111)  in let _w30 = sh_wb(d, 30, 100)  in let _w31 = sh_wb(d, 31, 101)  in let _w32 = sh_wb(d, 32, 61)  in let _w33 = sh_wb(d, 33, 100)  in let _w34 = sh_wb(d, 34, 114)  in let _w35 = sh_wb(d, 35, 121)  in let _w36 = sh_wb(d, 36, 45)  in let _w37 = sh_wb(d, 37, 114)  in let _w38 = sh_wb(d, 38, 117)  in let _w39 = sh_wb(d, 39, 110)  in let _w40 = sh_wb(d, 40, 32)  in let _w41 = sh_wb(d, 41, 99)  in let _w42 = sh_wb(d, 42, 111)  in let _w43 = sh_wb(d, 43, 110)  in let _w44 = sh_wb(d, 44, 118)  in let _w45 = sh_wb(d, 45, 101)  in let _w46 = sh_wb(d, 46, 114)  in let _w47 = sh_wb(d, 47, 103)  in let _w48 = sh_wb(d, 48, 101)  in let _w49 = sh_wb(d, 49, 95)  in let _w50 = sh_wb(d, 50, 111)  in let _w51 = sh_wb(d, 51, 107)  in let _w52 = sh_wb(d, 52, 61) in 53 + (_w52 & 0);

effect(mmap)
fn sh_gwc_lit_cb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 99)  in let _w2 = sh_wb(d, 2, 111)  in let _w3 = sh_wb(d, 3, 110)  in let _w4 = sh_wb(d, 4, 118)  in let _w5 = sh_wb(d, 5, 101)  in let _w6 = sh_wb(d, 6, 114)  in let _w7 = sh_wb(d, 7, 103)  in let _w8 = sh_wb(d, 8, 101)  in let _w9 = sh_wb(d, 9, 95)  in let _w10 = sh_wb(d, 10, 98)  in let _w11 = sh_wb(d, 11, 121)  in let _w12 = sh_wb(d, 12, 116)  in let _w13 = sh_wb(d, 13, 101)  in let _w14 = sh_wb(d, 14, 115)  in let _w15 = sh_wb(d, 15, 61) in 16 + (_w15 & 0);

effect(mmap)
fn sh_gwc_lit_to(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 116)  in let _w2 = sh_wb(d, 2, 114)  in let _w3 = sh_wb(d, 3, 97)  in let _w4 = sh_wb(d, 4, 99)  in let _w5 = sh_wb(d, 5, 107)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 111)  in let _w8 = sh_wb(d, 8, 107)  in let _w9 = sh_wb(d, 9, 61) in 10 + (_w9 & 0);

effect(mmap)
fn sh_gwc_lit_tb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 116)  in let _w2 = sh_wb(d, 2, 114)  in let _w3 = sh_wb(d, 3, 97)  in let _w4 = sh_wb(d, 4, 99)  in let _w5 = sh_wb(d, 5, 107)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 121)  in let _w9 = sh_wb(d, 9, 116)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 115)  in let _w12 = sh_wb(d, 12, 61) in 13 + (_w12 & 0);

effect(mmap)
fn sh_gwc_lit_no(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 99)  in let _w2 = sh_wb(d, 2, 111)  in let _w3 = sh_wb(d, 3, 110)  in let _w4 = sh_wb(d, 4, 115)  in let _w5 = sh_wb(d, 5, 117)  in let _w6 = sh_wb(d, 6, 109)  in let _w7 = sh_wb(d, 7, 101)  in let _w8 = sh_wb(d, 8, 95)  in let _w9 = sh_wb(d, 9, 111)  in let _w10 = sh_wb(d, 10, 107)  in let _w11 = sh_wb(d, 11, 61) in 12 + (_w11 & 0);

effect(mmap)
fn sh_gwc_lit_nb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 99)  in let _w2 = sh_wb(d, 2, 111)  in let _w3 = sh_wb(d, 3, 110)  in let _w4 = sh_wb(d, 4, 115)  in let _w5 = sh_wb(d, 5, 117)  in let _w6 = sh_wb(d, 6, 109)  in let _w7 = sh_wb(d, 7, 101)  in let _w8 = sh_wb(d, 8, 95)  in let _w9 = sh_wb(d, 9, 98)  in let _w10 = sh_wb(d, 10, 121)  in let _w11 = sh_wb(d, 11, 116)  in let _w12 = sh_wb(d, 12, 101)  in let _w13 = sh_wb(d, 13, 115)  in let _w14 = sh_wb(d, 14, 61) in 15 + (_w14 & 0);

effect(mmap)
fn sh_gwc_lit_ao(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 99)  in let _w2 = sh_wb(d, 2, 97)  in let _w3 = sh_wb(d, 3, 99)  in let _w4 = sh_wb(d, 4, 104)  in let _w5 = sh_wb(d, 5, 101)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 111)  in let _w8 = sh_wb(d, 8, 107)  in let _w9 = sh_wb(d, 9, 61) in 10 + (_w9 & 0);

effect(mmap)
fn sh_gwc_lit_ab(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 99)  in let _w2 = sh_wb(d, 2, 97)  in let _w3 = sh_wb(d, 3, 99)  in let _w4 = sh_wb(d, 4, 104)  in let _w5 = sh_wb(d, 5, 101)  in let _w6 = sh_wb(d, 6, 95)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 121)  in let _w9 = sh_wb(d, 9, 116)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 115)  in let _w12 = sh_wb(d, 12, 61) in 13 + (_w12 & 0);

effect(mmap)
fn sh_gwc_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 111)  in let _w2 = sh_wb(d, 2, 107)  in let _w3 = sh_wb(d, 3, 61) in 4 + (_w3 & 0);

effect(mmap)
fn sh_gwc_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45)  in let _w1 = sh_wb(d, 1, 45)  in let _w2 = sh_wb(d, 2, 103)  in let _w3 = sh_wb(d, 3, 104)  in let _w4 = sh_wb(d, 4, 45)  in let _w5 = sh_wb(d, 5, 119)  in let _w6 = sh_wb(d, 6, 115)  in let _w7 = sh_wb(d, 7, 45)  in let _w8 = sh_wb(d, 8, 99)  in let _w9 = sh_wb(d, 9, 111)  in let _w10 = sh_wb(d, 10, 110)  in let _w11 = sh_wb(d, 11, 118)  in let _w12 = sh_wb(d, 12, 101)  in let _w13 = sh_wb(d, 13, 114)  in let _w14 = sh_wb(d, 14, 103)  in let _w15 = sh_wb(d, 15, 101)  in let _w16 = sh_wb(d, 16, 45)  in let _w17 = sh_wb(d, 17, 112)  in let _w18 = sh_wb(d, 18, 114)  in let _w19 = sh_wb(d, 19, 101)  in let _w20 = sh_wb(d, 20, 102)  in let _w21 = sh_wb(d, 21, 108)  in let _w22 = sh_wb(d, 22, 105)  in let _w23 = sh_wb(d, 23, 103)  in let _w24 = sh_wb(d, 24, 104)  in let _w25 = sh_wb(d, 25, 116) in 26 + (_w25 & 0);

effect(mmap)
fn sh_gwc_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45)  in let _w1 = sh_wb(d, 1, 45)  in let _w2 = sh_wb(d, 2, 103)  in let _w3 = sh_wb(d, 3, 104)  in let _w4 = sh_wb(d, 4, 45)  in let _w5 = sh_wb(d, 5, 119)  in let _w6 = sh_wb(d, 6, 115)  in let _w7 = sh_wb(d, 7, 45)  in let _w8 = sh_wb(d, 8, 99)  in let _w9 = sh_wb(d, 9, 111)  in let _w10 = sh_wb(d, 10, 110)  in let _w11 = sh_wb(d, 11, 118)  in let _w12 = sh_wb(d, 12, 101)  in let _w13 = sh_wb(d, 13, 114)  in let _w14 = sh_wb(d, 14, 103)  in let _w15 = sh_wb(d, 15, 101)  in let _w16 = sh_wb(d, 16, 45)  in let _w17 = sh_wb(d, 17, 112)  in let _w18 = sh_wb(d, 18, 114)  in let _w19 = sh_wb(d, 19, 101)  in let _w20 = sh_wb(d, 20, 102)  in let _w21 = sh_wb(d, 21, 108)  in let _w22 = sh_wb(d, 22, 105)  in let _w23 = sh_wb(d, 23, 103)  in let _w24 = sh_wb(d, 24, 104)  in let _w25 = sh_wb(d, 25, 116)  in let _w26 = sh_wb(d, 26, 45)  in let _w27 = sh_wb(d, 27, 115)  in let _w28 = sh_wb(d, 28, 101)  in let _w29 = sh_wb(d, 29, 108)  in let _w30 = sh_wb(d, 30, 102)  in let _w31 = sh_wb(d, 31, 116)  in let _w32 = sh_wb(d, 32, 101)  in let _w33 = sh_wb(d, 33, 115)  in let _w34 = sh_wb(d, 34, 116) in 35 + (_w34 & 0);

effect(mmap)
fn sh_gwc_fmt_line(out:int, tmp:int, d_i:int, p_i:int, l_i:int) -> int =
  let d_ok = sh_get(d_i, 0) in
  let d_sz = sh_get(d_i, 8) in
  let p_ok = sh_get(p_i, 0) in
  let p_sz = sh_get(p_i, 8) in
  let n_ok = sh_get(l_i, 0) in
  let n_sz = sh_get(l_i, 8) in
  let a_ok = sh_get(l_i, 16) in
  let a_sz = sh_get(l_i, 24) in
  let ok = (d_ok == 1 && p_ok == 1 && n_ok == 1 && a_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_gwc_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + d_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_gwc_lit_cb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, d_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_gwc_lit_to(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + p_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_gwc_lit_tb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, p_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_gwc_lit_no(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + n_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_gwc_lit_nb(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, n_sz) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_gwc_lit_ao(tmp)) in
  let o14 = sh_rr_append_ch(out, o13, 1900, 48 + a_ok) in
  let o15 = sh_rr_append_bytes(out, o14, 1900, tmp, sh_gwc_lit_ab(tmp)) in
  let o16 = sh_rpc_append_u64(out, o15, tmp, a_sz) in
  let o17 = sh_rr_append_bytes(out, o16, 1900, tmp, sh_gwc_lit_ok(tmp)) in
  let o18 = sh_rr_append_ch(out, o17, 1900, 48 + ok) in
  sh_rr_append_ch(out, o18, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only github-workspace-converge preflight (O_NOFOLLOW JSON head probes).
fn sh_gwc_run(mem:int) -> int =
  let convp = mem + 960000 in
  let trackp = mem + 961024 in
  let consp = mem + 962048 in
  let cachep = mem + 968192 in
  let d_i = mem + 964352 in
  let p_i = mem + 964384 in
  let l_i = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_sr_probe_json(mem, convp, d_i) in
  let _r2 = sh_sr_probe_json(mem, trackp, p_i) in
  let _r3 = sh_sr_probe_json(mem, consp, l_i) in
  let _r4 = sh_sr_probe_json(mem, cachep, l_i + 16) in
  let n = sh_gwc_fmt_line(out, tmp, d_i, p_i, l_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(d_i, 0) == 1 && sh_get(p_i, 0) == 1 && sh_get(l_i, 0) == 1 && sh_get(l_i, 16) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + _r3 + _r4 + uw) & 0);

effect(mmap)
fn sh_gwc_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 31 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 967168 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_gwc_is_conv_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_gwc_is_track_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_gwc_is_cons_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : (
            sh_gwc_is_cache_flag(tmp, al) == 1 ? (
              (idx + 1 >= argc || (seen & 16) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (((seen | 16) << 16) | (idx + 2)) + (_z & 0))
              )
            ) : ((1 << 32) | (seen << 16) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --gh-ws-converge-preflight [--dry-run] [--converge <p>] [--track <p>] [--consume <p>] [--cache <p>] (rc=64).
fn sh_gwc_cli(mem:int, argc:int) -> int =
  let _u1 = sh_gwc_lit_def_conv(mem + 960000) in
  let _u2 = sh_gwc_lit_def_track(mem + 961024) in
  let _u3 = sh_gwc_lit_def_cons(mem + 962048) in
  let _u4 = sh_gwc_lit_def_cache(mem + 968192) in
  let acc = iterate(sh_gwc_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_gwc_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --gh-ws-converge-preflight flags, path safety, and formatter.
fn sh_gwc_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_gwc_lit_f1(b) in
  let c1 = (sh_gwc_is_flag(b, 26) == 1 && sh_gwc_is_flag(b, 25) == 0 && sh_gwc_is_flag(b, 27) == 0) ? 1 : 0 in
  let _u2 = sh_gwc_lit_f2(b) in
  let c2 = (sh_gwc_is_selftest_flag(b, 35) == 1 && sh_gwc_is_selftest_flag(b, 34) == 0) ? 1 : 0 in
  let _u3 = sh_gwc_lit_def_conv(b) in
  let c3 = sh_oph_path_safe(b, 57) == 1 ? 1 : 0 in
  let _u4 = sh_gwc_lit_def_cache(b) in
  let c4 = sh_oph_path_safe(b, 69) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 1029) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 230) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 246) in
  let _s7 = sh_set(l0, 16, 1) in let _s8 = sh_set(l0, 24, 442) in
  let out = mem + 965120 in
  let fnl = sh_gwc_fmt_line(out, b, d0, p0, l0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 71 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_GH_WS_CONVERGE_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 52) in uw & 0) :
            (let uw = sys_write(2, "GS_GH_WS_CONVERGE_PREFLIGHT_SELFTEST=FAIL\n", 42) in 2 + (uw & 0));


effect(mmap)
fn sh_so_is_flag(p:int, n:int) -> int =
  (n == 27 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 97 && sh_cb(p, 4) == 108 && sh_cb(p, 5) == 118 && sh_cb(p, 6) == 97 && sh_cb(p, 7) == 103 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 45 && sh_cb(p, 10) == 111 && sh_cb(p, 11) == 102 && sh_cb(p, 12) == 102 && sh_cb(p, 13) == 108 && sh_cb(p, 14) == 111 && sh_cb(p, 15) == 97 && sh_cb(p, 16) == 100 && sh_cb(p, 17) == 45 && sh_cb(p, 18) == 112 && sh_cb(p, 19) == 114 && sh_cb(p, 20) == 101 && sh_cb(p, 21) == 102 && sh_cb(p, 22) == 108 && sh_cb(p, 23) == 105 && sh_cb(p, 24) == 103 && sh_cb(p, 25) == 104 && sh_cb(p, 26) == 116) ? 1 : 0;

effect(mmap)
fn sh_so_is_selftest_flag(p:int, n:int) -> int =
  (n == 36 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 97 && sh_cb(p, 4) == 108 && sh_cb(p, 5) == 118 && sh_cb(p, 6) == 97 && sh_cb(p, 7) == 103 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 45 && sh_cb(p, 10) == 111 && sh_cb(p, 11) == 102 && sh_cb(p, 12) == 102 && sh_cb(p, 13) == 108 && sh_cb(p, 14) == 111 && sh_cb(p, 15) == 97 && sh_cb(p, 16) == 100 && sh_cb(p, 17) == 45 && sh_cb(p, 18) == 112 && sh_cb(p, 19) == 114 && sh_cb(p, 20) == 101 && sh_cb(p, 21) == 102 && sh_cb(p, 22) == 108 && sh_cb(p, 23) == 105 && sh_cb(p, 24) == 103 && sh_cb(p, 25) == 104 && sh_cb(p, 26) == 116 && sh_cb(p, 27) == 45 && sh_cb(p, 28) == 115 && sh_cb(p, 29) == 101 && sh_cb(p, 30) == 108 && sh_cb(p, 31) == 102 && sh_cb(p, 32) == 116 && sh_cb(p, 33) == 101 && sh_cb(p, 34) == 115 && sh_cb(p, 35) == 116) ? 1 : 0;

effect(mmap)
fn sh_so_is_sum_flag(p:int, n:int) -> int =
  (n == 9 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 117 && sh_cb(p, 4) == 109 && sh_cb(p, 5) == 109 && sh_cb(p, 6) == 97 && sh_cb(p, 7) == 114 && sh_cb(p, 8) == 121) ? 1 : 0;

effect(mmap)
fn sh_so_is_scr_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 99 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 112 && sh_cb(p, 7) == 116) ? 1 : 0;

effect(mmap)
fn sh_so_is_lck_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107 && sh_cb(p, 6) == 101 && sh_cb(p, 7) == 114) ? 1 : 0;

effect(mmap)
fn sh_so_is_adm_flag(p:int, n:int) -> int =
  (n == 11 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 97 && sh_cb(p, 3) == 100 && sh_cb(p, 4) == 109 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 115 && sh_cb(p, 7) == 115 && sh_cb(p, 8) == 105 && sh_cb(p, 9) == 111 && sh_cb(p, 10) == 110) ? 1 : 0;

effect(mmap)
fn sh_so_lit_def_sum(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 118)  in let _w2 = sh_wb(d, 2, 97)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 108)  in let _w6 = sh_wb(d, 6, 105)  in let _w7 = sh_wb(d, 7, 98)  in let _w8 = sh_wb(d, 8, 47)  in let _w9 = sh_wb(d, 9, 115)  in let _w10 = sh_wb(d, 10, 101)  in let _w11 = sh_wb(d, 11, 114)  in let _w12 = sh_wb(d, 12, 118)  in let _w13 = sh_wb(d, 13, 101)  in let _w14 = sh_wb(d, 14, 114)  in let _w15 = sh_wb(d, 15, 45)  in let _w16 = sh_wb(d, 16, 115)  in let _w17 = sh_wb(d, 17, 116)  in let _w18 = sh_wb(d, 18, 111)  in let _w19 = sh_wb(d, 19, 114)  in let _w20 = sh_wb(d, 20, 97)  in let _w21 = sh_wb(d, 21, 103)  in let _w22 = sh_wb(d, 22, 101)  in let _w23 = sh_wb(d, 23, 45)  in let _w24 = sh_wb(d, 24, 103)  in let _w25 = sh_wb(d, 25, 99)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 103)  in let _w28 = sh_wb(d, 28, 105)  in let _w29 = sh_wb(d, 29, 116)  in let _w30 = sh_wb(d, 30, 104)  in let _w31 = sh_wb(d, 31, 117)  in let _w32 = sh_wb(d, 32, 98)  in let _w33 = sh_wb(d, 33, 45)  in let _w34 = sh_wb(d, 34, 115)  in let _w35 = sh_wb(d, 35, 97)  in let _w36 = sh_wb(d, 36, 108)  in let _w37 = sh_wb(d, 37, 118)  in let _w38 = sh_wb(d, 38, 97)  in let _w39 = sh_wb(d, 39, 103)  in let _w40 = sh_wb(d, 40, 101)  in let _w41 = sh_wb(d, 41, 45)  in let _w42 = sh_wb(d, 42, 111)  in let _w43 = sh_wb(d, 43, 102)  in let _w44 = sh_wb(d, 44, 102)  in let _w45 = sh_wb(d, 45, 108)  in let _w46 = sh_wb(d, 46, 111)  in let _w47 = sh_wb(d, 47, 97)  in let _w48 = sh_wb(d, 48, 100)  in let _w49 = sh_wb(d, 49, 46)  in let _w50 = sh_wb(d, 50, 106)  in let _w51 = sh_wb(d, 51, 115)  in let _w52 = sh_wb(d, 52, 111)  in let _w53 = sh_wb(d, 53, 110) in 54 + (_w53 & 0);

effect(mmap)
fn sh_so_lit_def_scr(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 111)  in let _w2 = sh_wb(d, 2, 112)  in let _w3 = sh_wb(d, 3, 116)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 115)  in let _w6 = sh_wb(d, 6, 101)  in let _w7 = sh_wb(d, 7, 114)  in let _w8 = sh_wb(d, 8, 118)  in let _w9 = sh_wb(d, 9, 101)  in let _w10 = sh_wb(d, 10, 114)  in let _w11 = sh_wb(d, 11, 45)  in let _w12 = sh_wb(d, 12, 115)  in let _w13 = sh_wb(d, 13, 116)  in let _w14 = sh_wb(d, 14, 111)  in let _w15 = sh_wb(d, 15, 114)  in let _w16 = sh_wb(d, 16, 97)  in let _w17 = sh_wb(d, 17, 103)  in let _w18 = sh_wb(d, 18, 101)  in let _w19 = sh_wb(d, 19, 45)  in let _w20 = sh_wb(d, 20, 103)  in let _w21 = sh_wb(d, 21, 99)  in let _w22 = sh_wb(d, 22, 47)  in let _w23 = sh_wb(d, 23, 98)  in let _w24 = sh_wb(d, 24, 105)  in let _w25 = sh_wb(d, 25, 110)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 103)  in let _w28 = sh_wb(d, 28, 105)  in let _w29 = sh_wb(d, 29, 116)  in let _w30 = sh_wb(d, 30, 104)  in let _w31 = sh_wb(d, 31, 117)  in let _w32 = sh_wb(d, 32, 98)  in let _w33 = sh_wb(d, 33, 45)  in let _w34 = sh_wb(d, 34, 115)  in let _w35 = sh_wb(d, 35, 97)  in let _w36 = sh_wb(d, 36, 108)  in let _w37 = sh_wb(d, 37, 118)  in let _w38 = sh_wb(d, 38, 97)  in let _w39 = sh_wb(d, 39, 103)  in let _w40 = sh_wb(d, 40, 101)  in let _w41 = sh_wb(d, 41, 45)  in let _w42 = sh_wb(d, 42, 111)  in let _w43 = sh_wb(d, 43, 102)  in let _w44 = sh_wb(d, 44, 102)  in let _w45 = sh_wb(d, 45, 108)  in let _w46 = sh_wb(d, 46, 111)  in let _w47 = sh_wb(d, 47, 97)  in let _w48 = sh_wb(d, 48, 100)  in let _w49 = sh_wb(d, 49, 46)  in let _w50 = sh_wb(d, 50, 112)  in let _w51 = sh_wb(d, 51, 121) in 52 + (_w51 & 0);

effect(mmap)
fn sh_so_lit_def_lck(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 111)  in let _w2 = sh_wb(d, 2, 112)  in let _w3 = sh_wb(d, 3, 116)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 115)  in let _w6 = sh_wb(d, 6, 101)  in let _w7 = sh_wb(d, 7, 114)  in let _w8 = sh_wb(d, 8, 118)  in let _w9 = sh_wb(d, 9, 101)  in let _w10 = sh_wb(d, 10, 114)  in let _w11 = sh_wb(d, 11, 45)  in let _w12 = sh_wb(d, 12, 115)  in let _w13 = sh_wb(d, 13, 116)  in let _w14 = sh_wb(d, 14, 111)  in let _w15 = sh_wb(d, 15, 114)  in let _w16 = sh_wb(d, 16, 97)  in let _w17 = sh_wb(d, 17, 103)  in let _w18 = sh_wb(d, 18, 101)  in let _w19 = sh_wb(d, 19, 45)  in let _w20 = sh_wb(d, 20, 103)  in let _w21 = sh_wb(d, 21, 99)  in let _w22 = sh_wb(d, 22, 47)  in let _w23 = sh_wb(d, 23, 98)  in let _w24 = sh_wb(d, 24, 105)  in let _w25 = sh_wb(d, 25, 110)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 104)  in let _w28 = sh_wb(d, 28, 101)  in let _w29 = sh_wb(d, 29, 97)  in let _w30 = sh_wb(d, 30, 118)  in let _w31 = sh_wb(d, 31, 121)  in let _w32 = sh_wb(d, 32, 45)  in let _w33 = sh_wb(d, 33, 108)  in let _w34 = sh_wb(d, 34, 111)  in let _w35 = sh_wb(d, 35, 99)  in let _w36 = sh_wb(d, 36, 107)  in let _w37 = sh_wb(d, 37, 45)  in let _w38 = sh_wb(d, 38, 114)  in let _w39 = sh_wb(d, 39, 117)  in let _w40 = sh_wb(d, 40, 110)  in let _w41 = sh_wb(d, 41, 46)  in let _w42 = sh_wb(d, 42, 112)  in let _w43 = sh_wb(d, 43, 121) in 44 + (_w43 & 0);

effect(mmap)
fn sh_so_lit_def_adm(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47)  in let _w1 = sh_wb(d, 1, 111)  in let _w2 = sh_wb(d, 2, 112)  in let _w3 = sh_wb(d, 3, 116)  in let _w4 = sh_wb(d, 4, 47)  in let _w5 = sh_wb(d, 5, 115)  in let _w6 = sh_wb(d, 6, 101)  in let _w7 = sh_wb(d, 7, 114)  in let _w8 = sh_wb(d, 8, 118)  in let _w9 = sh_wb(d, 9, 101)  in let _w10 = sh_wb(d, 10, 114)  in let _w11 = sh_wb(d, 11, 45)  in let _w12 = sh_wb(d, 12, 115)  in let _w13 = sh_wb(d, 13, 116)  in let _w14 = sh_wb(d, 14, 111)  in let _w15 = sh_wb(d, 15, 114)  in let _w16 = sh_wb(d, 16, 97)  in let _w17 = sh_wb(d, 17, 103)  in let _w18 = sh_wb(d, 18, 101)  in let _w19 = sh_wb(d, 19, 45)  in let _w20 = sh_wb(d, 20, 103)  in let _w21 = sh_wb(d, 21, 99)  in let _w22 = sh_wb(d, 22, 47)  in let _w23 = sh_wb(d, 23, 98)  in let _w24 = sh_wb(d, 24, 105)  in let _w25 = sh_wb(d, 25, 110)  in let _w26 = sh_wb(d, 26, 47)  in let _w27 = sh_wb(d, 27, 100)  in let _w28 = sh_wb(d, 28, 105)  in let _w29 = sh_wb(d, 29, 115)  in let _w30 = sh_wb(d, 30, 107)  in let _w31 = sh_wb(d, 31, 45)  in let _w32 = sh_wb(d, 32, 97)  in let _w33 = sh_wb(d, 33, 100)  in let _w34 = sh_wb(d, 34, 109)  in let _w35 = sh_wb(d, 35, 105)  in let _w36 = sh_wb(d, 36, 115)  in let _w37 = sh_wb(d, 37, 115)  in let _w38 = sh_wb(d, 38, 105)  in let _w39 = sh_wb(d, 39, 111)  in let _w40 = sh_wb(d, 40, 110)  in let _w41 = sh_wb(d, 41, 46)  in let _w42 = sh_wb(d, 42, 112)  in let _w43 = sh_wb(d, 43, 121) in 44 + (_w43 & 0);

effect(mmap)
fn sh_so_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71)  in let _w1 = sh_wb(d, 1, 83)  in let _w2 = sh_wb(d, 2, 95)  in let _w3 = sh_wb(d, 3, 83)  in let _w4 = sh_wb(d, 4, 65)  in let _w5 = sh_wb(d, 5, 76)  in let _w6 = sh_wb(d, 6, 86)  in let _w7 = sh_wb(d, 7, 65)  in let _w8 = sh_wb(d, 8, 71)  in let _w9 = sh_wb(d, 9, 69)  in let _w10 = sh_wb(d, 10, 95)  in let _w11 = sh_wb(d, 11, 79)  in let _w12 = sh_wb(d, 12, 70)  in let _w13 = sh_wb(d, 13, 70)  in let _w14 = sh_wb(d, 14, 76)  in let _w15 = sh_wb(d, 15, 79)  in let _w16 = sh_wb(d, 16, 65)  in let _w17 = sh_wb(d, 17, 68)  in let _w18 = sh_wb(d, 18, 95)  in let _w19 = sh_wb(d, 19, 80)  in let _w20 = sh_wb(d, 20, 82)  in let _w21 = sh_wb(d, 21, 69)  in let _w22 = sh_wb(d, 22, 70)  in let _w23 = sh_wb(d, 23, 76)  in let _w24 = sh_wb(d, 24, 73)  in let _w25 = sh_wb(d, 25, 71)  in let _w26 = sh_wb(d, 26, 72)  in let _w27 = sh_wb(d, 27, 84)  in let _w28 = sh_wb(d, 28, 32)  in let _w29 = sh_wb(d, 29, 109)  in let _w30 = sh_wb(d, 30, 111)  in let _w31 = sh_wb(d, 31, 100)  in let _w32 = sh_wb(d, 32, 101)  in let _w33 = sh_wb(d, 33, 61)  in let _w34 = sh_wb(d, 34, 100)  in let _w35 = sh_wb(d, 35, 114)  in let _w36 = sh_wb(d, 36, 121)  in let _w37 = sh_wb(d, 37, 45)  in let _w38 = sh_wb(d, 38, 114)  in let _w39 = sh_wb(d, 39, 117)  in let _w40 = sh_wb(d, 40, 110)  in let _w41 = sh_wb(d, 41, 32)  in let _w42 = sh_wb(d, 42, 115)  in let _w43 = sh_wb(d, 43, 117)  in let _w44 = sh_wb(d, 44, 109)  in let _w45 = sh_wb(d, 45, 109)  in let _w46 = sh_wb(d, 46, 97)  in let _w47 = sh_wb(d, 47, 114)  in let _w48 = sh_wb(d, 48, 121)  in let _w49 = sh_wb(d, 49, 95)  in let _w50 = sh_wb(d, 50, 111)  in let _w51 = sh_wb(d, 51, 107)  in let _w52 = sh_wb(d, 52, 61) in 53 + (_w52 & 0);

effect(mmap)
fn sh_so_lit_sb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 115)  in let _w2 = sh_wb(d, 2, 117)  in let _w3 = sh_wb(d, 3, 109)  in let _w4 = sh_wb(d, 4, 109)  in let _w5 = sh_wb(d, 5, 97)  in let _w6 = sh_wb(d, 6, 114)  in let _w7 = sh_wb(d, 7, 121)  in let _w8 = sh_wb(d, 8, 95)  in let _w9 = sh_wb(d, 9, 98)  in let _w10 = sh_wb(d, 10, 121)  in let _w11 = sh_wb(d, 11, 116)  in let _w12 = sh_wb(d, 12, 101)  in let _w13 = sh_wb(d, 13, 115)  in let _w14 = sh_wb(d, 14, 61) in 15 + (_w14 & 0);

effect(mmap)
fn sh_so_lit_co(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 115)  in let _w2 = sh_wb(d, 2, 99)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 105)  in let _w5 = sh_wb(d, 5, 112)  in let _w6 = sh_wb(d, 6, 116)  in let _w7 = sh_wb(d, 7, 95)  in let _w8 = sh_wb(d, 8, 111)  in let _w9 = sh_wb(d, 9, 107)  in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_so_lit_cb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 115)  in let _w2 = sh_wb(d, 2, 99)  in let _w3 = sh_wb(d, 3, 114)  in let _w4 = sh_wb(d, 4, 105)  in let _w5 = sh_wb(d, 5, 112)  in let _w6 = sh_wb(d, 6, 116)  in let _w7 = sh_wb(d, 7, 95)  in let _w8 = sh_wb(d, 8, 98)  in let _w9 = sh_wb(d, 9, 121)  in let _w10 = sh_wb(d, 10, 116)  in let _w11 = sh_wb(d, 11, 101)  in let _w12 = sh_wb(d, 12, 115)  in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_so_lit_lo(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 108)  in let _w2 = sh_wb(d, 2, 111)  in let _w3 = sh_wb(d, 3, 99)  in let _w4 = sh_wb(d, 4, 107)  in let _w5 = sh_wb(d, 5, 101)  in let _w6 = sh_wb(d, 6, 114)  in let _w7 = sh_wb(d, 7, 95)  in let _w8 = sh_wb(d, 8, 111)  in let _w9 = sh_wb(d, 9, 107)  in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_so_lit_lb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 108)  in let _w2 = sh_wb(d, 2, 111)  in let _w3 = sh_wb(d, 3, 99)  in let _w4 = sh_wb(d, 4, 107)  in let _w5 = sh_wb(d, 5, 101)  in let _w6 = sh_wb(d, 6, 114)  in let _w7 = sh_wb(d, 7, 95)  in let _w8 = sh_wb(d, 8, 98)  in let _w9 = sh_wb(d, 9, 121)  in let _w10 = sh_wb(d, 10, 116)  in let _w11 = sh_wb(d, 11, 101)  in let _w12 = sh_wb(d, 12, 115)  in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_so_lit_ao(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 97)  in let _w2 = sh_wb(d, 2, 100)  in let _w3 = sh_wb(d, 3, 109)  in let _w4 = sh_wb(d, 4, 105)  in let _w5 = sh_wb(d, 5, 115)  in let _w6 = sh_wb(d, 6, 115)  in let _w7 = sh_wb(d, 7, 105)  in let _w8 = sh_wb(d, 8, 111)  in let _w9 = sh_wb(d, 9, 110)  in let _w10 = sh_wb(d, 10, 95)  in let _w11 = sh_wb(d, 11, 111)  in let _w12 = sh_wb(d, 12, 107)  in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_so_lit_ab(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 97)  in let _w2 = sh_wb(d, 2, 100)  in let _w3 = sh_wb(d, 3, 109)  in let _w4 = sh_wb(d, 4, 105)  in let _w5 = sh_wb(d, 5, 115)  in let _w6 = sh_wb(d, 6, 115)  in let _w7 = sh_wb(d, 7, 105)  in let _w8 = sh_wb(d, 8, 111)  in let _w9 = sh_wb(d, 9, 110)  in let _w10 = sh_wb(d, 10, 95)  in let _w11 = sh_wb(d, 11, 98)  in let _w12 = sh_wb(d, 12, 121)  in let _w13 = sh_wb(d, 13, 116)  in let _w14 = sh_wb(d, 14, 101)  in let _w15 = sh_wb(d, 15, 115)  in let _w16 = sh_wb(d, 16, 61) in 17 + (_w16 & 0);

effect(mmap)
fn sh_so_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32)  in let _w1 = sh_wb(d, 1, 111)  in let _w2 = sh_wb(d, 2, 107)  in let _w3 = sh_wb(d, 3, 61) in 4 + (_w3 & 0);

effect(mmap)
fn sh_so_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45)  in let _w1 = sh_wb(d, 1, 45)  in let _w2 = sh_wb(d, 2, 115)  in let _w3 = sh_wb(d, 3, 97)  in let _w4 = sh_wb(d, 4, 108)  in let _w5 = sh_wb(d, 5, 118)  in let _w6 = sh_wb(d, 6, 97)  in let _w7 = sh_wb(d, 7, 103)  in let _w8 = sh_wb(d, 8, 101)  in let _w9 = sh_wb(d, 9, 45)  in let _w10 = sh_wb(d, 10, 111)  in let _w11 = sh_wb(d, 11, 102)  in let _w12 = sh_wb(d, 12, 102)  in let _w13 = sh_wb(d, 13, 108)  in let _w14 = sh_wb(d, 14, 111)  in let _w15 = sh_wb(d, 15, 97)  in let _w16 = sh_wb(d, 16, 100)  in let _w17 = sh_wb(d, 17, 45)  in let _w18 = sh_wb(d, 18, 112)  in let _w19 = sh_wb(d, 19, 114)  in let _w20 = sh_wb(d, 20, 101)  in let _w21 = sh_wb(d, 21, 102)  in let _w22 = sh_wb(d, 22, 108)  in let _w23 = sh_wb(d, 23, 105)  in let _w24 = sh_wb(d, 24, 103)  in let _w25 = sh_wb(d, 25, 104)  in let _w26 = sh_wb(d, 26, 116) in 27 + (_w26 & 0);

effect(mmap)
fn sh_so_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45)  in let _w1 = sh_wb(d, 1, 45)  in let _w2 = sh_wb(d, 2, 115)  in let _w3 = sh_wb(d, 3, 97)  in let _w4 = sh_wb(d, 4, 108)  in let _w5 = sh_wb(d, 5, 118)  in let _w6 = sh_wb(d, 6, 97)  in let _w7 = sh_wb(d, 7, 103)  in let _w8 = sh_wb(d, 8, 101)  in let _w9 = sh_wb(d, 9, 45)  in let _w10 = sh_wb(d, 10, 111)  in let _w11 = sh_wb(d, 11, 102)  in let _w12 = sh_wb(d, 12, 102)  in let _w13 = sh_wb(d, 13, 108)  in let _w14 = sh_wb(d, 14, 111)  in let _w15 = sh_wb(d, 15, 97)  in let _w16 = sh_wb(d, 16, 100)  in let _w17 = sh_wb(d, 17, 45)  in let _w18 = sh_wb(d, 18, 112)  in let _w19 = sh_wb(d, 19, 114)  in let _w20 = sh_wb(d, 20, 101)  in let _w21 = sh_wb(d, 21, 102)  in let _w22 = sh_wb(d, 22, 108)  in let _w23 = sh_wb(d, 23, 105)  in let _w24 = sh_wb(d, 24, 103)  in let _w25 = sh_wb(d, 25, 104)  in let _w26 = sh_wb(d, 26, 116)  in let _w27 = sh_wb(d, 27, 45)  in let _w28 = sh_wb(d, 28, 115)  in let _w29 = sh_wb(d, 29, 101)  in let _w30 = sh_wb(d, 30, 108)  in let _w31 = sh_wb(d, 31, 102)  in let _w32 = sh_wb(d, 32, 116)  in let _w33 = sh_wb(d, 33, 101)  in let _w34 = sh_wb(d, 34, 115)  in let _w35 = sh_wb(d, 35, 116) in 36 + (_w35 & 0);

effect(mmap)
fn sh_so_fmt_line(out:int, tmp:int, d_i:int, p_i:int, l_i:int) -> int =
  let d_ok = sh_get(d_i, 0) in
  let d_sz = sh_get(d_i, 8) in
  let p_ok = sh_get(p_i, 0) in
  let p_sz = sh_get(p_i, 8) in
  let l_ok = sh_get(l_i, 0) in
  let l_sz = sh_get(l_i, 8) in
  let a_ok = sh_get(l_i, 16) in
  let a_sz = sh_get(l_i, 24) in
  let ok = (d_ok == 1 && p_ok == 1 && l_ok == 1 && a_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_so_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + d_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_so_lit_sb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, d_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_so_lit_co(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + p_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_so_lit_cb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, p_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_so_lit_lo(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + l_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_so_lit_lb(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, l_sz) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_so_lit_ao(tmp)) in
  let o14 = sh_rr_append_ch(out, o13, 1900, 48 + a_ok) in
  let o15 = sh_rr_append_bytes(out, o14, 1900, tmp, sh_so_lit_ab(tmp)) in
  let o16 = sh_rpc_append_u64(out, o15, tmp, a_sz) in
  let o17 = sh_rr_append_bytes(out, o16, 1900, tmp, sh_so_lit_ok(tmp)) in
  let o18 = sh_rr_append_ch(out, o17, 1900, 48 + ok) in
  sh_rr_append_ch(out, o18, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only salvage-offload preflight (O_NOFOLLOW JSON head for summary, lstat for non-secret scripts).
fn sh_so_run(mem:int) -> int =
  let sump = mem + 960000 in
  let scrp = mem + 961024 in
  let lckp = mem + 962048 in
  let admp = mem + 968192 in
  let d_i = mem + 964352 in
  let p_i = mem + 964384 in
  let l_i = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_sr_probe_json(mem, sump, d_i) in
  let _r2 = sh_pr_probe_file(mem, scrp, p_i) in
  let _r3 = sh_pr_probe_file(mem, lckp, l_i) in
  let _r4 = sh_pr_probe_file(mem, admp, l_i + 16) in
  let n = sh_so_fmt_line(out, tmp, d_i, p_i, l_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(d_i, 0) == 1 && sh_get(p_i, 0) == 1 && sh_get(l_i, 0) == 1 && sh_get(l_i, 16) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + _r3 + _r4 + uw) & 0);

effect(mmap)
fn sh_so_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 31 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 967168 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_so_is_sum_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_so_is_scr_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_so_is_lck_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : (
            sh_so_is_adm_flag(tmp, al) == 1 ? (
              (idx + 1 >= argc || (seen & 16) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (((seen | 16) << 16) | (idx + 2)) + (_z & 0))
              )
            ) : ((1 << 32) | (seen << 16) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --salvage-offload-preflight [--dry-run] [--summary <p>] [--script <p>] [--locker <p>] [--admission <p>] (rc=64).
fn sh_so_cli(mem:int, argc:int) -> int =
  let _u1 = sh_so_lit_def_sum(mem + 960000) in
  let _u2 = sh_so_lit_def_scr(mem + 961024) in
  let _u3 = sh_so_lit_def_lck(mem + 962048) in
  let _u4 = sh_so_lit_def_adm(mem + 968192) in
  let acc = iterate(sh_so_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_so_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --salvage-offload-preflight flags, path safety, and formatter.
fn sh_so_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_so_lit_f1(b) in
  let c1 = (sh_so_is_flag(b, 27) == 1 && sh_so_is_flag(b, 26) == 0 && sh_so_is_flag(b, 28) == 0) ? 1 : 0 in
  let _u2 = sh_so_lit_f2(b) in
  let c2 = (sh_so_is_selftest_flag(b, 36) == 1 && sh_so_is_selftest_flag(b, 35) == 0) ? 1 : 0 in
  let _u3 = sh_so_lit_def_sum(b) in
  let c3 = sh_oph_path_safe(b, 54) == 1 ? 1 : 0 in
  let _u4 = sh_so_lit_def_adm(b) in
  let c4 = sh_oph_path_safe(b, 44) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 195) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 15555) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 8898) in
  let _s7 = sh_set(l0, 16, 1) in let _s8 = sh_set(l0, 24, 5406) in
  let out = mem + 965120 in
  let fnl = sh_so_fmt_line(out, b, d0, p0, l0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 83 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_SALVAGE_OFFLOAD_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 53) in uw & 0) :
            (let uw = sys_write(2, "GS_SALVAGE_OFFLOAD_PREFLIGHT_SELFTEST=FAIL\n", 43) in 2 + (uw & 0));


effect(mmap)
fn sh_hc2_is_flag(p:int, n:int) -> int =
  (n == 22 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 104 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 115 && sh_cb(p, 5) == 116 && sh_cb(p, 6) == 45 && sh_cb(p, 7) == 99 && sh_cb(p, 8) == 97 && sh_cb(p, 9) == 99 && sh_cb(p, 10) == 104 && sh_cb(p, 11) == 101 && sh_cb(p, 12) == 45 && sh_cb(p, 13) == 112 && sh_cb(p, 14) == 114 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 102 && sh_cb(p, 17) == 108 && sh_cb(p, 18) == 105 && sh_cb(p, 19) == 103 && sh_cb(p, 20) == 104 && sh_cb(p, 21) == 116) ? 1 : 0;

effect(mmap)
fn sh_hc2_is_selftest_flag(p:int, n:int) -> int =
  (n == 31 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 104 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 115 && sh_cb(p, 5) == 116 && sh_cb(p, 6) == 45 && sh_cb(p, 7) == 99 && sh_cb(p, 8) == 97 && sh_cb(p, 9) == 99 && sh_cb(p, 10) == 104 && sh_cb(p, 11) == 101 && sh_cb(p, 12) == 45 && sh_cb(p, 13) == 112 && sh_cb(p, 14) == 114 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 102 && sh_cb(p, 17) == 108 && sh_cb(p, 18) == 105 && sh_cb(p, 19) == 103 && sh_cb(p, 20) == 104 && sh_cb(p, 21) == 116 && sh_cb(p, 22) == 45 && sh_cb(p, 23) == 115 && sh_cb(p, 24) == 101 && sh_cb(p, 25) == 108 && sh_cb(p, 26) == 102 && sh_cb(p, 27) == 116 && sh_cb(p, 28) == 101 && sh_cb(p, 29) == 115 && sh_cb(p, 30) == 116) ? 1 : 0;

effect(mmap)
fn sh_hc2_is_scr_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 99 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 112 && sh_cb(p, 7) == 116) ? 1 : 0;

effect(mmap)
fn sh_hc2_is_pol_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 108 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 121) ? 1 : 0;

effect(mmap)
fn sh_hc2_is_log_flag(p:int, n:int) -> int =
  (n == 5 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 103) ? 1 : 0;

effect(mmap)
fn sh_hc2_is_lck_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107 && sh_cb(p, 6) == 101 && sh_cb(p, 7) == 114) ? 1 : 0;

effect(mmap)
fn sh_hc2_lit_def_scr(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 98) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 110) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 104) in let _w28 = sh_wb(d, 28, 111) in let _w29 = sh_wb(d, 29, 115) in let _w30 = sh_wb(d, 30, 116) in let _w31 = sh_wb(d, 31, 45) in let _w32 = sh_wb(d, 32, 99) in let _w33 = sh_wb(d, 33, 97) in let _w34 = sh_wb(d, 34, 99) in let _w35 = sh_wb(d, 35, 104) in let _w36 = sh_wb(d, 36, 101) in let _w37 = sh_wb(d, 37, 45) in let _w38 = sh_wb(d, 38, 103) in let _w39 = sh_wb(d, 39, 99) in let _w40 = sh_wb(d, 40, 46) in let _w41 = sh_wb(d, 41, 112) in let _w42 = sh_wb(d, 42, 121) in let _w43 = sh_wb(d, 43, 0) in 43 + (_w43 & 0);

effect(mmap)
fn sh_hc2_lit_def_pol(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 112) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 99) in let _w28 = sh_wb(d, 28, 121) in let _w29 = sh_wb(d, 29, 46) in let _w30 = sh_wb(d, 30, 121) in let _w31 = sh_wb(d, 31, 97) in let _w32 = sh_wb(d, 32, 109) in let _w33 = sh_wb(d, 33, 108) in let _w34 = sh_wb(d, 34, 0) in 34 + (_w34 & 0);

effect(mmap)
fn sh_hc2_lit_def_log(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 111) in let _w7 = sh_wb(d, 7, 103) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 111) in let _w10 = sh_wb(d, 10, 112) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 47) in let _w13 = sh_wb(d, 13, 115) in let _w14 = sh_wb(d, 14, 101) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 118) in let _w17 = sh_wb(d, 17, 101) in let _w18 = sh_wb(d, 18, 114) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 115) in let _w21 = sh_wb(d, 21, 116) in let _w22 = sh_wb(d, 22, 111) in let _w23 = sh_wb(d, 23, 114) in let _w24 = sh_wb(d, 24, 97) in let _w25 = sh_wb(d, 25, 103) in let _w26 = sh_wb(d, 26, 101) in let _w27 = sh_wb(d, 27, 45) in let _w28 = sh_wb(d, 28, 103) in let _w29 = sh_wb(d, 29, 99) in let _w30 = sh_wb(d, 30, 47) in let _w31 = sh_wb(d, 31, 104) in let _w32 = sh_wb(d, 32, 111) in let _w33 = sh_wb(d, 33, 115) in let _w34 = sh_wb(d, 34, 116) in let _w35 = sh_wb(d, 35, 45) in let _w36 = sh_wb(d, 36, 99) in let _w37 = sh_wb(d, 37, 97) in let _w38 = sh_wb(d, 38, 99) in let _w39 = sh_wb(d, 39, 104) in let _w40 = sh_wb(d, 40, 101) in let _w41 = sh_wb(d, 41, 45) in let _w42 = sh_wb(d, 42, 103) in let _w43 = sh_wb(d, 43, 99) in let _w44 = sh_wb(d, 44, 46) in let _w45 = sh_wb(d, 45, 108) in let _w46 = sh_wb(d, 46, 111) in let _w47 = sh_wb(d, 47, 103) in let _w48 = sh_wb(d, 48, 0) in 48 + (_w48 & 0);

effect(mmap)
fn sh_hc2_lit_def_lck(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 98) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 110) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 104) in let _w28 = sh_wb(d, 28, 101) in let _w29 = sh_wb(d, 29, 97) in let _w30 = sh_wb(d, 30, 118) in let _w31 = sh_wb(d, 31, 121) in let _w32 = sh_wb(d, 32, 45) in let _w33 = sh_wb(d, 33, 108) in let _w34 = sh_wb(d, 34, 111) in let _w35 = sh_wb(d, 35, 99) in let _w36 = sh_wb(d, 36, 107) in let _w37 = sh_wb(d, 37, 45) in let _w38 = sh_wb(d, 38, 114) in let _w39 = sh_wb(d, 39, 117) in let _w40 = sh_wb(d, 40, 110) in let _w41 = sh_wb(d, 41, 46) in let _w42 = sh_wb(d, 42, 112) in let _w43 = sh_wb(d, 43, 121) in let _w44 = sh_wb(d, 44, 0) in 44 + (_w44 & 0);

effect(mmap)
fn sh_hc2_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71) in let _w1 = sh_wb(d, 1, 83) in let _w2 = sh_wb(d, 2, 95) in let _w3 = sh_wb(d, 3, 72) in let _w4 = sh_wb(d, 4, 79) in let _w5 = sh_wb(d, 5, 83) in let _w6 = sh_wb(d, 6, 84) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 67) in let _w9 = sh_wb(d, 9, 65) in let _w10 = sh_wb(d, 10, 67) in let _w11 = sh_wb(d, 11, 72) in let _w12 = sh_wb(d, 12, 69) in let _w13 = sh_wb(d, 13, 95) in let _w14 = sh_wb(d, 14, 80) in let _w15 = sh_wb(d, 15, 82) in let _w16 = sh_wb(d, 16, 69) in let _w17 = sh_wb(d, 17, 70) in let _w18 = sh_wb(d, 18, 76) in let _w19 = sh_wb(d, 19, 73) in let _w20 = sh_wb(d, 20, 71) in let _w21 = sh_wb(d, 21, 72) in let _w22 = sh_wb(d, 22, 84) in let _w23 = sh_wb(d, 23, 32) in let _w24 = sh_wb(d, 24, 109) in let _w25 = sh_wb(d, 25, 111) in let _w26 = sh_wb(d, 26, 100) in let _w27 = sh_wb(d, 27, 101) in let _w28 = sh_wb(d, 28, 61) in let _w29 = sh_wb(d, 29, 100) in let _w30 = sh_wb(d, 30, 114) in let _w31 = sh_wb(d, 31, 121) in let _w32 = sh_wb(d, 32, 45) in let _w33 = sh_wb(d, 33, 114) in let _w34 = sh_wb(d, 34, 117) in let _w35 = sh_wb(d, 35, 110) in let _w36 = sh_wb(d, 36, 32) in let _w37 = sh_wb(d, 37, 115) in let _w38 = sh_wb(d, 38, 99) in let _w39 = sh_wb(d, 39, 114) in let _w40 = sh_wb(d, 40, 105) in let _w41 = sh_wb(d, 41, 112) in let _w42 = sh_wb(d, 42, 116) in let _w43 = sh_wb(d, 43, 95) in let _w44 = sh_wb(d, 44, 111) in let _w45 = sh_wb(d, 45, 107) in let _w46 = sh_wb(d, 46, 61) in 47 + (_w46 & 0);

effect(mmap)
fn sh_hc2_lit_sb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 99) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 112) in let _w6 = sh_wb(d, 6, 116) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_hc2_lit_po(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 108) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 99) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 111) in let _w9 = sh_wb(d, 9, 107) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_hc2_lit_pb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 108) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 99) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_hc2_lit_lo(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 103) in let _w4 = sh_wb(d, 4, 95) in let _w5 = sh_wb(d, 5, 111) in let _w6 = sh_wb(d, 6, 107) in let _w7 = sh_wb(d, 7, 61) in 8 + (_w7 & 0);

effect(mmap)
fn sh_hc2_lit_lb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 103) in let _w4 = sh_wb(d, 4, 95) in let _w5 = sh_wb(d, 5, 98) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 116) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_hc2_lit_ko(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 107) in let _w5 = sh_wb(d, 5, 101) in let _w6 = sh_wb(d, 6, 114) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 111) in let _w9 = sh_wb(d, 9, 107) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_hc2_lit_kb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 107) in let _w5 = sh_wb(d, 5, 101) in let _w6 = sh_wb(d, 6, 114) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_hc2_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 107) in let _w3 = sh_wb(d, 3, 61) in 4 + (_w3 & 0);

effect(mmap)
fn sh_hc2_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 104) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 115) in let _w5 = sh_wb(d, 5, 116) in let _w6 = sh_wb(d, 6, 45) in let _w7 = sh_wb(d, 7, 99) in let _w8 = sh_wb(d, 8, 97) in let _w9 = sh_wb(d, 9, 99) in let _w10 = sh_wb(d, 10, 104) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 45) in let _w13 = sh_wb(d, 13, 112) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 101) in let _w16 = sh_wb(d, 16, 102) in let _w17 = sh_wb(d, 17, 108) in let _w18 = sh_wb(d, 18, 105) in let _w19 = sh_wb(d, 19, 103) in let _w20 = sh_wb(d, 20, 104) in let _w21 = sh_wb(d, 21, 116) in 22 + (_w21 & 0);

effect(mmap)
fn sh_hc2_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 104) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 115) in let _w5 = sh_wb(d, 5, 116) in let _w6 = sh_wb(d, 6, 45) in let _w7 = sh_wb(d, 7, 99) in let _w8 = sh_wb(d, 8, 97) in let _w9 = sh_wb(d, 9, 99) in let _w10 = sh_wb(d, 10, 104) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 45) in let _w13 = sh_wb(d, 13, 112) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 101) in let _w16 = sh_wb(d, 16, 102) in let _w17 = sh_wb(d, 17, 108) in let _w18 = sh_wb(d, 18, 105) in let _w19 = sh_wb(d, 19, 103) in let _w20 = sh_wb(d, 20, 104) in let _w21 = sh_wb(d, 21, 116) in let _w22 = sh_wb(d, 22, 45) in let _w23 = sh_wb(d, 23, 115) in let _w24 = sh_wb(d, 24, 101) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 102) in let _w27 = sh_wb(d, 27, 116) in let _w28 = sh_wb(d, 28, 101) in let _w29 = sh_wb(d, 29, 115) in let _w30 = sh_wb(d, 30, 116) in 31 + (_w30 & 0);

effect(mmap)
fn sh_hc2_fmt_line(out:int, tmp:int, d_i:int, p_i:int, l_i:int) -> int =
  let s_ok = sh_get(d_i, 0) in
  let s_sz = sh_get(d_i, 8) in
  let p_ok = sh_get(p_i, 0) in
  let p_sz = sh_get(p_i, 8) in
  let g_ok = sh_get(l_i, 0) in
  let g_sz = sh_get(l_i, 8) in
  let k_ok = sh_get(l_i, 16) in
  let k_sz = sh_get(l_i, 24) in
  let ok = (s_ok == 1 && p_ok == 1 && g_ok == 1 && k_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_hc2_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + s_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_hc2_lit_sb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, s_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_hc2_lit_po(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + p_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_hc2_lit_pb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, p_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_hc2_lit_lo(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + g_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_hc2_lit_lb(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, g_sz) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_hc2_lit_ko(tmp)) in
  let o14 = sh_rr_append_ch(out, o13, 1900, 48 + k_ok) in
  let o15 = sh_rr_append_bytes(out, o14, 1900, tmp, sh_hc2_lit_kb(tmp)) in
  let o16 = sh_rpc_append_u64(out, o15, tmp, k_sz) in
  let o17 = sh_rr_append_bytes(out, o16, 1900, tmp, sh_hc2_lit_ok(tmp)) in
  let o18 = sh_rr_append_ch(out, o17, 1900, 48 + ok) in
  sh_rr_append_ch(out, o18, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only host-cache preflight (O_NOFOLLOW regular-file probes on non-secret script, policy, log, and locker).
fn sh_hc2_run(mem:int) -> int =
  let scrp = mem + 960000 in
  let polp = mem + 961024 in
  let logp = mem + 962048 in
  let lckp = mem + 968192 in
  let d_i = mem + 964352 in
  let p_i = mem + 964384 in
  let l_i = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_pr_probe_file(mem, scrp, d_i) in
  let _r2 = sh_pr_probe_file(mem, polp, p_i) in
  let _r3 = sh_pr_probe_file(mem, logp, l_i) in
  let _r4 = sh_pr_probe_file(mem, lckp, l_i + 16) in
  let n = sh_hc2_fmt_line(out, tmp, d_i, p_i, l_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(d_i, 0) == 1 && sh_get(p_i, 0) == 1 && sh_get(l_i, 0) == 1 && sh_get(l_i, 16) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + _r3 + _r4 + uw) & 0);

effect(mmap)
fn sh_hc2_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 31 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 967168 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_hc2_is_scr_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_hc2_is_pol_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_hc2_is_log_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : (
            sh_hc2_is_lck_flag(tmp, al) == 1 ? (
              (idx + 1 >= argc || (seen & 16) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (((seen | 16) << 16) | (idx + 2)) + (_z & 0))
              )
            ) : ((1 << 32) | (seen << 16) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --host-cache-preflight [--dry-run] [--script <p>] [--policy <p>] [--log <p>] [--locker <p>] (rc=64).
fn sh_hc2_cli(mem:int, argc:int) -> int =
  let _u1 = sh_hc2_lit_def_scr(mem + 960000) in
  let _u2 = sh_hc2_lit_def_pol(mem + 961024) in
  let _u3 = sh_hc2_lit_def_log(mem + 962048) in
  let _u4 = sh_hc2_lit_def_lck(mem + 968192) in
  let acc = iterate(sh_hc2_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_hc2_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --host-cache-preflight flags, path safety, and formatter.
fn sh_hc2_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_hc2_lit_f1(b) in
  let c1 = (sh_hc2_is_flag(b, 22) == 1 && sh_hc2_is_flag(b, 21) == 0 && sh_hc2_is_flag(b, 23) == 0) ? 1 : 0 in
  let _u2 = sh_hc2_lit_f2(b) in
  let c2 = (sh_hc2_is_selftest_flag(b, 31) == 1 && sh_hc2_is_selftest_flag(b, 30) == 0) ? 1 : 0 in
  let _u3 = sh_hc2_lit_def_scr(b) in
  let c3 = sh_oph_path_safe(b, 43) == 1 ? 1 : 0 in
  let _u4 = sh_hc2_lit_def_log(b) in
  let c4 = sh_oph_path_safe(b, 48) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 49340) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 22657) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 529024) in
  let _s7 = sh_set(l0, 16, 1) in let _s8 = sh_set(l0, 24, 8898) in
  let out = mem + 965120 in
  let fnl = sh_hc2_fmt_line(out, b, d0, p0, l0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 72 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_HOST_CACHE_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 48) in uw & 0) :
            (let uw = sys_write(2, "GS_HOST_CACHE_PREFLIGHT_SELFTEST=FAIL\n", 38) in 2 + (uw & 0));


effect(mmap)
/// Matches exact --mail-cert-health-preflight flag.
fn sh_mch_is_flag(p:int, n:int) -> int =
  (n == 28 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 109 && sh_cb(p, 3) == 97 && sh_cb(p, 4) == 105 && sh_cb(p, 5) == 108 && sh_cb(p, 6) == 45 && sh_cb(p, 7) == 99 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 114 && sh_cb(p, 10) == 116 && sh_cb(p, 11) == 45 && sh_cb(p, 12) == 104 && sh_cb(p, 13) == 101 && sh_cb(p, 14) == 97 && sh_cb(p, 15) == 108 && sh_cb(p, 16) == 116 && sh_cb(p, 17) == 104 && sh_cb(p, 18) == 45 && sh_cb(p, 19) == 112 && sh_cb(p, 20) == 114 && sh_cb(p, 21) == 101 && sh_cb(p, 22) == 102 && sh_cb(p, 23) == 108 && sh_cb(p, 24) == 105 && sh_cb(p, 25) == 103 && sh_cb(p, 26) == 104 && sh_cb(p, 27) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --mail-cert-health-preflight-selftest flag.
fn sh_mch_is_selftest_flag(p:int, n:int) -> int =
  (n == 37 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 109 && sh_cb(p, 3) == 97 && sh_cb(p, 4) == 105 && sh_cb(p, 5) == 108 && sh_cb(p, 6) == 45 && sh_cb(p, 7) == 99 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 114 && sh_cb(p, 10) == 116 && sh_cb(p, 11) == 45 && sh_cb(p, 12) == 104 && sh_cb(p, 13) == 101 && sh_cb(p, 14) == 97 && sh_cb(p, 15) == 108 && sh_cb(p, 16) == 116 && sh_cb(p, 17) == 104 && sh_cb(p, 18) == 45 && sh_cb(p, 19) == 112 && sh_cb(p, 20) == 114 && sh_cb(p, 21) == 101 && sh_cb(p, 22) == 102 && sh_cb(p, 23) == 108 && sh_cb(p, 24) == 105 && sh_cb(p, 25) == 103 && sh_cb(p, 26) == 104 && sh_cb(p, 27) == 116 && sh_cb(p, 28) == 45 && sh_cb(p, 29) == 115 && sh_cb(p, 30) == 101 && sh_cb(p, 31) == 108 && sh_cb(p, 32) == 102 && sh_cb(p, 33) == 116 && sh_cb(p, 34) == 101 && sh_cb(p, 35) == 115 && sh_cb(p, 36) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --report flag.
fn sh_mch_is_rep_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 114 && sh_cb(p, 3) == 101 && sh_cb(p, 4) == 112 && sh_cb(p, 5) == 111 && sh_cb(p, 6) == 114 && sh_cb(p, 7) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --script flag.
fn sh_mch_is_scr_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 99 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 112 && sh_cb(p, 7) == 116) ? 1 : 0;

effect(mmap)
/// Writes default mail-cert-health report JSON path (NUL-terminated).
fn sh_mch_lit_def_rep(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 103) in let _w10 = sh_wb(d, 10, 108) in let _w11 = sh_wb(d, 11, 111) in let _w12 = sh_wb(d, 12, 98) in let _w13 = sh_wb(d, 13, 97) in let _w14 = sh_wb(d, 14, 108) in let _w15 = sh_wb(d, 15, 115) in let _w16 = sh_wb(d, 16, 121) in let _w17 = sh_wb(d, 17, 115) in let _w18 = sh_wb(d, 18, 116) in let _w19 = sh_wb(d, 19, 101) in let _w20 = sh_wb(d, 20, 109) in let _w21 = sh_wb(d, 21, 45) in let _w22 = sh_wb(d, 22, 109) in let _w23 = sh_wb(d, 23, 97) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 45) in let _w27 = sh_wb(d, 27, 112) in let _w28 = sh_wb(d, 28, 108) in let _w29 = sh_wb(d, 29, 97) in let _w30 = sh_wb(d, 30, 116) in let _w31 = sh_wb(d, 31, 102) in let _w32 = sh_wb(d, 32, 111) in let _w33 = sh_wb(d, 33, 114) in let _w34 = sh_wb(d, 34, 109) in let _w35 = sh_wb(d, 35, 47) in let _w36 = sh_wb(d, 36, 99) in let _w37 = sh_wb(d, 37, 101) in let _w38 = sh_wb(d, 38, 114) in let _w39 = sh_wb(d, 39, 116) in let _w40 = sh_wb(d, 40, 45) in let _w41 = sh_wb(d, 41, 104) in let _w42 = sh_wb(d, 42, 101) in let _w43 = sh_wb(d, 43, 97) in let _w44 = sh_wb(d, 44, 108) in let _w45 = sh_wb(d, 45, 116) in let _w46 = sh_wb(d, 46, 104) in let _w47 = sh_wb(d, 47, 47) in let _w48 = sh_wb(d, 48, 108) in let _w49 = sh_wb(d, 49, 97) in let _w50 = sh_wb(d, 50, 116) in let _w51 = sh_wb(d, 51, 101) in let _w52 = sh_wb(d, 52, 115) in let _w53 = sh_wb(d, 53, 116) in let _w54 = sh_wb(d, 54, 46) in let _w55 = sh_wb(d, 55, 106) in let _w56 = sh_wb(d, 56, 115) in let _w57 = sh_wb(d, 57, 111) in let _w58 = sh_wb(d, 58, 110) in let _w59 = sh_wb(d, 59, 0) in 59 + (_w59 & 0);

effect(mmap)
/// Writes default mail-cert-health.py script path (NUL-terminated).
fn sh_mch_lit_def_scr(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 103) in let _w6 = sh_wb(d, 6, 108) in let _w7 = sh_wb(d, 7, 111) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 97) in let _w10 = sh_wb(d, 10, 108) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 121) in let _w13 = sh_wb(d, 13, 115) in let _w14 = sh_wb(d, 14, 116) in let _w15 = sh_wb(d, 15, 101) in let _w16 = sh_wb(d, 16, 109) in let _w17 = sh_wb(d, 17, 45) in let _w18 = sh_wb(d, 18, 109) in let _w19 = sh_wb(d, 19, 97) in let _w20 = sh_wb(d, 20, 105) in let _w21 = sh_wb(d, 21, 108) in let _w22 = sh_wb(d, 22, 45) in let _w23 = sh_wb(d, 23, 112) in let _w24 = sh_wb(d, 24, 108) in let _w25 = sh_wb(d, 25, 97) in let _w26 = sh_wb(d, 26, 116) in let _w27 = sh_wb(d, 27, 102) in let _w28 = sh_wb(d, 28, 111) in let _w29 = sh_wb(d, 29, 114) in let _w30 = sh_wb(d, 30, 109) in let _w31 = sh_wb(d, 31, 47) in let _w32 = sh_wb(d, 32, 109) in let _w33 = sh_wb(d, 33, 97) in let _w34 = sh_wb(d, 34, 105) in let _w35 = sh_wb(d, 35, 108) in let _w36 = sh_wb(d, 36, 45) in let _w37 = sh_wb(d, 37, 99) in let _w38 = sh_wb(d, 38, 101) in let _w39 = sh_wb(d, 39, 114) in let _w40 = sh_wb(d, 40, 116) in let _w41 = sh_wb(d, 41, 45) in let _w42 = sh_wb(d, 42, 103) in let _w43 = sh_wb(d, 43, 117) in let _w44 = sh_wb(d, 44, 97) in let _w45 = sh_wb(d, 45, 114) in let _w46 = sh_wb(d, 46, 100) in let _w47 = sh_wb(d, 47, 47) in let _w48 = sh_wb(d, 48, 99) in let _w49 = sh_wb(d, 49, 117) in let _w50 = sh_wb(d, 50, 114) in let _w51 = sh_wb(d, 51, 114) in let _w52 = sh_wb(d, 52, 101) in let _w53 = sh_wb(d, 53, 110) in let _w54 = sh_wb(d, 54, 116) in let _w55 = sh_wb(d, 55, 47) in let _w56 = sh_wb(d, 56, 111) in let _w57 = sh_wb(d, 57, 112) in let _w58 = sh_wb(d, 58, 115) in let _w59 = sh_wb(d, 59, 47) in let _w60 = sh_wb(d, 60, 109) in let _w61 = sh_wb(d, 61, 97) in let _w62 = sh_wb(d, 62, 105) in let _w63 = sh_wb(d, 63, 108) in let _w64 = sh_wb(d, 64, 45) in let _w65 = sh_wb(d, 65, 99) in let _w66 = sh_wb(d, 66, 101) in let _w67 = sh_wb(d, 67, 114) in let _w68 = sh_wb(d, 68, 116) in let _w69 = sh_wb(d, 69, 45) in let _w70 = sh_wb(d, 70, 104) in let _w71 = sh_wb(d, 71, 101) in let _w72 = sh_wb(d, 72, 97) in let _w73 = sh_wb(d, 73, 108) in let _w74 = sh_wb(d, 74, 116) in let _w75 = sh_wb(d, 75, 104) in let _w76 = sh_wb(d, 76, 46) in let _w77 = sh_wb(d, 77, 112) in let _w78 = sh_wb(d, 78, 121) in let _w79 = sh_wb(d, 79, 0) in 79 + (_w79 & 0);

effect(mmap)
/// Writes output prefix for mail-cert-health preflight.
fn sh_mch_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71) in let _w1 = sh_wb(d, 1, 83) in let _w2 = sh_wb(d, 2, 95) in let _w3 = sh_wb(d, 3, 77) in let _w4 = sh_wb(d, 4, 65) in let _w5 = sh_wb(d, 5, 73) in let _w6 = sh_wb(d, 6, 76) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 67) in let _w9 = sh_wb(d, 9, 69) in let _w10 = sh_wb(d, 10, 82) in let _w11 = sh_wb(d, 11, 84) in let _w12 = sh_wb(d, 12, 95) in let _w13 = sh_wb(d, 13, 72) in let _w14 = sh_wb(d, 14, 69) in let _w15 = sh_wb(d, 15, 65) in let _w16 = sh_wb(d, 16, 76) in let _w17 = sh_wb(d, 17, 84) in let _w18 = sh_wb(d, 18, 72) in let _w19 = sh_wb(d, 19, 95) in let _w20 = sh_wb(d, 20, 80) in let _w21 = sh_wb(d, 21, 82) in let _w22 = sh_wb(d, 22, 69) in let _w23 = sh_wb(d, 23, 70) in let _w24 = sh_wb(d, 24, 76) in let _w25 = sh_wb(d, 25, 73) in let _w26 = sh_wb(d, 26, 71) in let _w27 = sh_wb(d, 27, 72) in let _w28 = sh_wb(d, 28, 84) in let _w29 = sh_wb(d, 29, 32) in let _w30 = sh_wb(d, 30, 109) in let _w31 = sh_wb(d, 31, 111) in let _w32 = sh_wb(d, 32, 100) in let _w33 = sh_wb(d, 33, 101) in let _w34 = sh_wb(d, 34, 61) in let _w35 = sh_wb(d, 35, 100) in let _w36 = sh_wb(d, 36, 114) in let _w37 = sh_wb(d, 37, 121) in let _w38 = sh_wb(d, 38, 45) in let _w39 = sh_wb(d, 39, 114) in let _w40 = sh_wb(d, 40, 117) in let _w41 = sh_wb(d, 41, 110) in let _w42 = sh_wb(d, 42, 32) in let _w43 = sh_wb(d, 43, 114) in let _w44 = sh_wb(d, 44, 101) in let _w45 = sh_wb(d, 45, 112) in let _w46 = sh_wb(d, 46, 111) in let _w47 = sh_wb(d, 47, 114) in let _w48 = sh_wb(d, 48, 116) in let _w49 = sh_wb(d, 49, 95) in let _w50 = sh_wb(d, 50, 111) in let _w51 = sh_wb(d, 51, 107) in let _w52 = sh_wb(d, 52, 61) in 53 + (_w52 & 0);

effect(mmap)
fn sh_mch_lit_rb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 114) in let _w2 = sh_wb(d, 2, 101) in let _w3 = sh_wb(d, 3, 112) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 114) in let _w6 = sh_wb(d, 6, 116) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_mch_lit_so(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 99) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 112) in let _w6 = sh_wb(d, 6, 116) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 111) in let _w9 = sh_wb(d, 9, 107) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_mch_lit_sb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 99) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 112) in let _w6 = sh_wb(d, 6, 116) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_mch_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 107) in let _w3 = sh_wb(d, 3, 61) in 4 + (_w3 & 0);

effect(mmap)
fn sh_mch_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 109) in let _w3 = sh_wb(d, 3, 97) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 45) in let _w7 = sh_wb(d, 7, 99) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 114) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 104) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 97) in let _w15 = sh_wb(d, 15, 108) in let _w16 = sh_wb(d, 16, 116) in let _w17 = sh_wb(d, 17, 104) in let _w18 = sh_wb(d, 18, 45) in let _w19 = sh_wb(d, 19, 112) in let _w20 = sh_wb(d, 20, 114) in let _w21 = sh_wb(d, 21, 101) in let _w22 = sh_wb(d, 22, 102) in let _w23 = sh_wb(d, 23, 108) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 103) in let _w26 = sh_wb(d, 26, 104) in let _w27 = sh_wb(d, 27, 116) in 28 + (_w27 & 0);

effect(mmap)
fn sh_mch_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 109) in let _w3 = sh_wb(d, 3, 97) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 45) in let _w7 = sh_wb(d, 7, 99) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 114) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 104) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 97) in let _w15 = sh_wb(d, 15, 108) in let _w16 = sh_wb(d, 16, 116) in let _w17 = sh_wb(d, 17, 104) in let _w18 = sh_wb(d, 18, 45) in let _w19 = sh_wb(d, 19, 112) in let _w20 = sh_wb(d, 20, 114) in let _w21 = sh_wb(d, 21, 101) in let _w22 = sh_wb(d, 22, 102) in let _w23 = sh_wb(d, 23, 108) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 103) in let _w26 = sh_wb(d, 26, 104) in let _w27 = sh_wb(d, 27, 116) in let _w28 = sh_wb(d, 28, 45) in let _w29 = sh_wb(d, 29, 115) in let _w30 = sh_wb(d, 30, 101) in let _w31 = sh_wb(d, 31, 108) in let _w32 = sh_wb(d, 32, 102) in let _w33 = sh_wb(d, 33, 116) in let _w34 = sh_wb(d, 34, 101) in let _w35 = sh_wb(d, 35, 115) in let _w36 = sh_wb(d, 36, 116) in 37 + (_w36 & 0);

effect(mmap)
/// Formats single-line GS_MAIL_CERT_HEALTH_PREFLIGHT summary.
fn sh_mch_fmt_line(out:int, tmp:int, r_i:int, s_i:int) -> int =
  let r_ok = sh_get(r_i, 0) in
  let r_sz = sh_get(r_i, 8) in
  let s_ok = sh_get(s_i, 0) in
  let s_sz = sh_get(s_i, 8) in
  let ok = (r_ok == 1 && s_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_mch_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + r_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_mch_lit_rb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, r_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_mch_lit_so(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + s_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_mch_lit_sb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, s_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_mch_lit_ok(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + ok) in
  sh_rr_append_ch(out, o10, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only mail-cert-health preflight (O_NOFOLLOW JSON probe on report + regular-file probe on script).
fn sh_mch_run(mem:int) -> int =
  let repp = mem + 960000 in
  let scrp = mem + 961024 in
  let r_i = mem + 964352 in
  let s_i = mem + 964384 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_sr_probe_json(mem, repp, r_i) in
  let _r2 = sh_pr_probe_file(mem, scrp, s_i) in
  let n = sh_mch_fmt_line(out, tmp, r_i, s_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(r_i, 0) == 1 && sh_get(s_i, 0) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + uw) & 0);

effect(mmap)
/// Steps strict CLI parser for --mail-cert-health-preflight (rejects unknown, duplicate, missing, or unsafe args).
fn sh_mch_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 7 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 967168 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_mch_is_rep_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_mch_is_scr_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : ((1 << 32) | (seen << 16) | idx)
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --mail-cert-health-preflight [--dry-run] [--report <p>] [--script <p>] (fail-closed rc=64).
fn sh_mch_cli(mem:int, argc:int) -> int =
  let _u1 = sh_mch_lit_def_rep(mem + 960000) in
  let _u2 = sh_mch_lit_def_scr(mem + 961024) in
  let acc = iterate(sh_mch_cli_step, 12, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_mch_run(mem) + ((_u1 + _u2) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --mail-cert-health-preflight flags, path safety, and formatter.
fn sh_mch_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_mch_lit_f1(b) in
  let c1 = (sh_mch_is_flag(b, 28) == 1 && sh_mch_is_flag(b, 27) == 0 && sh_mch_is_flag(b, 29) == 0) ? 1 : 0 in
  let _u2 = sh_mch_lit_f2(b) in
  let c2 = (sh_mch_is_selftest_flag(b, 37) == 1 && sh_mch_is_selftest_flag(b, 36) == 0) ? 1 : 0 in
  let _u3 = sh_mch_lit_def_rep(b) in
  let c3 = sh_oph_path_safe(b, 59) == 1 ? 1 : 0 in
  let _u4 = sh_mch_lit_def_scr(b) in
  let c4 = sh_oph_path_safe(b, 79) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let r0 = mem + 964352 in
  let s0 = mem + 964384 in
  let _s1 = sh_set(r0, 0, 1) in let _s2 = sh_set(r0, 8, 705) in
  let _s3 = sh_set(s0, 0, 1) in let _s4 = sh_set(s0, 8, 8469) in
  let out = mem + 965120 in
  let fnl = sh_mch_fmt_line(out, b, r0, s0) in
  let c6 = (fnl > 70 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 77 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_MAIL_CERT_HEALTH_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 54) in uw & 0) :
            (let uw = sys_write(2, "GS_MAIL_CERT_HEALTH_PREFLIGHT_SELFTEST=FAIL\n", 44) in 2 + (uw & 0));


effect(mmap)
/// Matches exact --provider-readiness-preflight flag.
fn sh_prd_is_flag(p:int, n:int) -> int =
  (n == 30 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 114 && sh_cb(p, 4) == 111 && sh_cb(p, 5) == 118 && sh_cb(p, 6) == 105 && sh_cb(p, 7) == 100 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 114 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 114 && sh_cb(p, 12) == 101 && sh_cb(p, 13) == 97 && sh_cb(p, 14) == 100 && sh_cb(p, 15) == 105 && sh_cb(p, 16) == 110 && sh_cb(p, 17) == 101 && sh_cb(p, 18) == 115 && sh_cb(p, 19) == 115 && sh_cb(p, 20) == 45 && sh_cb(p, 21) == 112 && sh_cb(p, 22) == 114 && sh_cb(p, 23) == 101 && sh_cb(p, 24) == 102 && sh_cb(p, 25) == 108 && sh_cb(p, 26) == 105 && sh_cb(p, 27) == 103 && sh_cb(p, 28) == 104 && sh_cb(p, 29) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --provider-readiness-preflight-selftest flag.
fn sh_prd_is_selftest_flag(p:int, n:int) -> int =
  (n == 39 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 114 && sh_cb(p, 4) == 111 && sh_cb(p, 5) == 118 && sh_cb(p, 6) == 105 && sh_cb(p, 7) == 100 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 114 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 114 && sh_cb(p, 12) == 101 && sh_cb(p, 13) == 97 && sh_cb(p, 14) == 100 && sh_cb(p, 15) == 105 && sh_cb(p, 16) == 110 && sh_cb(p, 17) == 101 && sh_cb(p, 18) == 115 && sh_cb(p, 19) == 115 && sh_cb(p, 20) == 45 && sh_cb(p, 21) == 112 && sh_cb(p, 22) == 114 && sh_cb(p, 23) == 101 && sh_cb(p, 24) == 102 && sh_cb(p, 25) == 108 && sh_cb(p, 26) == 105 && sh_cb(p, 27) == 103 && sh_cb(p, 28) == 104 && sh_cb(p, 29) == 116 && sh_cb(p, 30) == 45 && sh_cb(p, 31) == 115 && sh_cb(p, 32) == 101 && sh_cb(p, 33) == 108 && sh_cb(p, 34) == 102 && sh_cb(p, 35) == 116 && sh_cb(p, 36) == 101 && sh_cb(p, 37) == 115 && sh_cb(p, 38) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --state flag.
fn sh_prd_is_sta_flag(p:int, n:int) -> int =
  (n == 7 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 116 && sh_cb(p, 4) == 97 && sh_cb(p, 5) == 116 && sh_cb(p, 6) == 101) ? 1 : 0;

effect(mmap)
/// Matches exact --audit flag.
fn sh_prd_is_aud_flag(p:int, n:int) -> int =
  (n == 7 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 97 && sh_cb(p, 3) == 117 && sh_cb(p, 4) == 100 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --script flag.
fn sh_prd_is_scr_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 99 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 112 && sh_cb(p, 7) == 116) ? 1 : 0;

effect(mmap)
/// Writes default provider-readiness state JSON path (NUL-terminated).
fn sh_prd_lit_def_sta(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 103) in let _w17 = sh_wb(d, 17, 117) in let _w18 = sh_wb(d, 18, 97) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 100) in let _w21 = sh_wb(d, 21, 47) in let _w22 = sh_wb(d, 22, 112) in let _w23 = sh_wb(d, 23, 114) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 118) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 100) in let _w28 = sh_wb(d, 28, 101) in let _w29 = sh_wb(d, 29, 114) in let _w30 = sh_wb(d, 30, 45) in let _w31 = sh_wb(d, 31, 114) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 97) in let _w34 = sh_wb(d, 34, 100) in let _w35 = sh_wb(d, 35, 105) in let _w36 = sh_wb(d, 36, 110) in let _w37 = sh_wb(d, 37, 101) in let _w38 = sh_wb(d, 38, 115) in let _w39 = sh_wb(d, 39, 115) in let _w40 = sh_wb(d, 40, 45) in let _w41 = sh_wb(d, 41, 115) in let _w42 = sh_wb(d, 42, 116) in let _w43 = sh_wb(d, 43, 97) in let _w44 = sh_wb(d, 44, 116) in let _w45 = sh_wb(d, 45, 101) in let _w46 = sh_wb(d, 46, 46) in let _w47 = sh_wb(d, 47, 106) in let _w48 = sh_wb(d, 48, 115) in let _w49 = sh_wb(d, 49, 111) in let _w50 = sh_wb(d, 50, 110) in let _w51 = sh_wb(d, 51, 0) in 51 + (_w51 & 0);

effect(mmap)
/// Writes default provider-readiness audit JSONL path (NUL-terminated).
fn sh_prd_lit_def_aud(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 118) in let _w13 = sh_wb(d, 13, 101) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 45) in let _w16 = sh_wb(d, 16, 103) in let _w17 = sh_wb(d, 17, 117) in let _w18 = sh_wb(d, 18, 97) in let _w19 = sh_wb(d, 19, 114) in let _w20 = sh_wb(d, 20, 100) in let _w21 = sh_wb(d, 21, 47) in let _w22 = sh_wb(d, 22, 112) in let _w23 = sh_wb(d, 23, 114) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 118) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 100) in let _w28 = sh_wb(d, 28, 101) in let _w29 = sh_wb(d, 29, 114) in let _w30 = sh_wb(d, 30, 45) in let _w31 = sh_wb(d, 31, 114) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 97) in let _w34 = sh_wb(d, 34, 100) in let _w35 = sh_wb(d, 35, 105) in let _w36 = sh_wb(d, 36, 110) in let _w37 = sh_wb(d, 37, 101) in let _w38 = sh_wb(d, 38, 115) in let _w39 = sh_wb(d, 39, 115) in let _w40 = sh_wb(d, 40, 45) in let _w41 = sh_wb(d, 41, 97) in let _w42 = sh_wb(d, 42, 117) in let _w43 = sh_wb(d, 43, 100) in let _w44 = sh_wb(d, 44, 105) in let _w45 = sh_wb(d, 45, 116) in let _w46 = sh_wb(d, 46, 46) in let _w47 = sh_wb(d, 47, 106) in let _w48 = sh_wb(d, 48, 115) in let _w49 = sh_wb(d, 49, 111) in let _w50 = sh_wb(d, 50, 110) in let _w51 = sh_wb(d, 51, 108) in let _w52 = sh_wb(d, 52, 0) in 52 + (_w52 & 0);

effect(mmap)
/// Writes default provider_readiness.py script path (NUL-terminated).
fn sh_prd_lit_def_scr(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 103) in let _w13 = sh_wb(d, 13, 117) in let _w14 = sh_wb(d, 14, 97) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 100) in let _w17 = sh_wb(d, 17, 47) in let _w18 = sh_wb(d, 18, 108) in let _w19 = sh_wb(d, 19, 105) in let _w20 = sh_wb(d, 20, 110) in let _w21 = sh_wb(d, 21, 117) in let _w22 = sh_wb(d, 22, 120) in let _w23 = sh_wb(d, 23, 47) in let _w24 = sh_wb(d, 24, 112) in let _w25 = sh_wb(d, 25, 114) in let _w26 = sh_wb(d, 26, 111) in let _w27 = sh_wb(d, 27, 118) in let _w28 = sh_wb(d, 28, 105) in let _w29 = sh_wb(d, 29, 100) in let _w30 = sh_wb(d, 30, 101) in let _w31 = sh_wb(d, 31, 114) in let _w32 = sh_wb(d, 32, 95) in let _w33 = sh_wb(d, 33, 114) in let _w34 = sh_wb(d, 34, 101) in let _w35 = sh_wb(d, 35, 97) in let _w36 = sh_wb(d, 36, 100) in let _w37 = sh_wb(d, 37, 105) in let _w38 = sh_wb(d, 38, 110) in let _w39 = sh_wb(d, 39, 101) in let _w40 = sh_wb(d, 40, 115) in let _w41 = sh_wb(d, 41, 115) in let _w42 = sh_wb(d, 42, 46) in let _w43 = sh_wb(d, 43, 112) in let _w44 = sh_wb(d, 44, 121) in let _w45 = sh_wb(d, 45, 0) in 45 + (_w45 & 0);

effect(mmap)
/// Writes output prefix for provider-readiness preflight.
fn sh_prd_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71) in let _w1 = sh_wb(d, 1, 83) in let _w2 = sh_wb(d, 2, 95) in let _w3 = sh_wb(d, 3, 80) in let _w4 = sh_wb(d, 4, 82) in let _w5 = sh_wb(d, 5, 79) in let _w6 = sh_wb(d, 6, 86) in let _w7 = sh_wb(d, 7, 73) in let _w8 = sh_wb(d, 8, 68) in let _w9 = sh_wb(d, 9, 69) in let _w10 = sh_wb(d, 10, 82) in let _w11 = sh_wb(d, 11, 95) in let _w12 = sh_wb(d, 12, 82) in let _w13 = sh_wb(d, 13, 69) in let _w14 = sh_wb(d, 14, 65) in let _w15 = sh_wb(d, 15, 68) in let _w16 = sh_wb(d, 16, 73) in let _w17 = sh_wb(d, 17, 78) in let _w18 = sh_wb(d, 18, 69) in let _w19 = sh_wb(d, 19, 83) in let _w20 = sh_wb(d, 20, 83) in let _w21 = sh_wb(d, 21, 95) in let _w22 = sh_wb(d, 22, 80) in let _w23 = sh_wb(d, 23, 82) in let _w24 = sh_wb(d, 24, 69) in let _w25 = sh_wb(d, 25, 70) in let _w26 = sh_wb(d, 26, 76) in let _w27 = sh_wb(d, 27, 73) in let _w28 = sh_wb(d, 28, 71) in let _w29 = sh_wb(d, 29, 72) in let _w30 = sh_wb(d, 30, 84) in let _w31 = sh_wb(d, 31, 32) in let _w32 = sh_wb(d, 32, 109) in let _w33 = sh_wb(d, 33, 111) in let _w34 = sh_wb(d, 34, 100) in let _w35 = sh_wb(d, 35, 101) in let _w36 = sh_wb(d, 36, 61) in let _w37 = sh_wb(d, 37, 100) in let _w38 = sh_wb(d, 38, 114) in let _w39 = sh_wb(d, 39, 121) in let _w40 = sh_wb(d, 40, 45) in let _w41 = sh_wb(d, 41, 114) in let _w42 = sh_wb(d, 42, 117) in let _w43 = sh_wb(d, 43, 110) in let _w44 = sh_wb(d, 44, 32) in let _w45 = sh_wb(d, 45, 115) in let _w46 = sh_wb(d, 46, 116) in let _w47 = sh_wb(d, 47, 97) in let _w48 = sh_wb(d, 48, 116) in let _w49 = sh_wb(d, 49, 101) in let _w50 = sh_wb(d, 50, 95) in let _w51 = sh_wb(d, 51, 111) in let _w52 = sh_wb(d, 52, 107) in let _w53 = sh_wb(d, 53, 61) in 54 + (_w53 & 0);

effect(mmap)
fn sh_prd_lit_sb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 116) in let _w3 = sh_wb(d, 3, 97) in let _w4 = sh_wb(d, 4, 116) in let _w5 = sh_wb(d, 5, 101) in let _w6 = sh_wb(d, 6, 95) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 121) in let _w9 = sh_wb(d, 9, 116) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 61) in 13 + (_w12 & 0);

effect(mmap)
fn sh_prd_lit_ao(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 97) in let _w2 = sh_wb(d, 2, 117) in let _w3 = sh_wb(d, 3, 100) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 116) in let _w6 = sh_wb(d, 6, 95) in let _w7 = sh_wb(d, 7, 111) in let _w8 = sh_wb(d, 8, 107) in let _w9 = sh_wb(d, 9, 61) in 10 + (_w9 & 0);

effect(mmap)
fn sh_prd_lit_ab(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 97) in let _w2 = sh_wb(d, 2, 117) in let _w3 = sh_wb(d, 3, 100) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 116) in let _w6 = sh_wb(d, 6, 95) in let _w7 = sh_wb(d, 7, 98) in let _w8 = sh_wb(d, 8, 121) in let _w9 = sh_wb(d, 9, 116) in let _w10 = sh_wb(d, 10, 101) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 61) in 13 + (_w12 & 0);

effect(mmap)
fn sh_prd_lit_co(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 99) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 112) in let _w6 = sh_wb(d, 6, 116) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 111) in let _w9 = sh_wb(d, 9, 107) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_prd_lit_cb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 99) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 112) in let _w6 = sh_wb(d, 6, 116) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_prd_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 107) in let _w3 = sh_wb(d, 3, 61) in 4 + (_w3 & 0);

effect(mmap)
fn sh_prd_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 118) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 100) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 114) in let _w10 = sh_wb(d, 10, 45) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 101) in let _w13 = sh_wb(d, 13, 97) in let _w14 = sh_wb(d, 14, 100) in let _w15 = sh_wb(d, 15, 105) in let _w16 = sh_wb(d, 16, 110) in let _w17 = sh_wb(d, 17, 101) in let _w18 = sh_wb(d, 18, 115) in let _w19 = sh_wb(d, 19, 115) in let _w20 = sh_wb(d, 20, 45) in let _w21 = sh_wb(d, 21, 112) in let _w22 = sh_wb(d, 22, 114) in let _w23 = sh_wb(d, 23, 101) in let _w24 = sh_wb(d, 24, 102) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 103) in let _w28 = sh_wb(d, 28, 104) in let _w29 = sh_wb(d, 29, 116) in 30 + (_w29 & 0);

effect(mmap)
fn sh_prd_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 118) in let _w6 = sh_wb(d, 6, 105) in let _w7 = sh_wb(d, 7, 100) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 114) in let _w10 = sh_wb(d, 10, 45) in let _w11 = sh_wb(d, 11, 114) in let _w12 = sh_wb(d, 12, 101) in let _w13 = sh_wb(d, 13, 97) in let _w14 = sh_wb(d, 14, 100) in let _w15 = sh_wb(d, 15, 105) in let _w16 = sh_wb(d, 16, 110) in let _w17 = sh_wb(d, 17, 101) in let _w18 = sh_wb(d, 18, 115) in let _w19 = sh_wb(d, 19, 115) in let _w20 = sh_wb(d, 20, 45) in let _w21 = sh_wb(d, 21, 112) in let _w22 = sh_wb(d, 22, 114) in let _w23 = sh_wb(d, 23, 101) in let _w24 = sh_wb(d, 24, 102) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 103) in let _w28 = sh_wb(d, 28, 104) in let _w29 = sh_wb(d, 29, 116) in let _w30 = sh_wb(d, 30, 45) in let _w31 = sh_wb(d, 31, 115) in let _w32 = sh_wb(d, 32, 101) in let _w33 = sh_wb(d, 33, 108) in let _w34 = sh_wb(d, 34, 102) in let _w35 = sh_wb(d, 35, 116) in let _w36 = sh_wb(d, 36, 101) in let _w37 = sh_wb(d, 37, 115) in let _w38 = sh_wb(d, 38, 116) in 39 + (_w38 & 0);

effect(mmap)
/// Formats single-line GS_PROVIDER_READINESS_PREFLIGHT summary.
fn sh_prd_fmt_line(out:int, tmp:int, d_i:int, p_i:int, l_i:int) -> int =
  let d_ok = sh_get(d_i, 0) in
  let d_sz = sh_get(d_i, 8) in
  let a_ok = sh_get(p_i, 0) in
  let a_sz = sh_get(p_i, 8) in
  let c_ok = sh_get(l_i, 0) in
  let c_sz = sh_get(l_i, 8) in
  let ok = (d_ok == 1 && a_ok == 1 && c_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_prd_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + d_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_prd_lit_sb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, d_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_prd_lit_ao(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + a_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_prd_lit_ab(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, a_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_prd_lit_co(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + c_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_prd_lit_cb(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, c_sz) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_prd_lit_ok(tmp)) in
  let o14 = sh_rr_append_ch(out, o13, 1900, 48 + ok) in
  sh_rr_append_ch(out, o14, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only provider-readiness preflight (O_NOFOLLOW JSON head probe on state + regular-file probes on audit and script).
fn sh_prd_run(mem:int) -> int =
  let stap = mem + 960000 in
  let audp = mem + 961024 in
  let scrp = mem + 962048 in
  let d_i = mem + 964352 in
  let p_i = mem + 964384 in
  let l_i = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_sr_probe_json(mem, stap, d_i) in
  let _r2 = sh_pr_probe_file(mem, audp, p_i) in
  let _r3 = sh_pr_probe_file(mem, scrp, l_i) in
  let n = sh_prd_fmt_line(out, tmp, d_i, p_i, l_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(d_i, 0) == 1 && sh_get(p_i, 0) == 1 && sh_get(l_i, 0) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + _r3 + uw) & 0);

effect(mmap)
/// Steps strict CLI parser for --provider-readiness-preflight (rejects unknown, duplicate, missing, or unsafe args).
fn sh_prd_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 15 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 967168 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_prd_is_sta_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_prd_is_aud_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_prd_is_scr_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : ((1 << 32) | (seen << 16) | idx)
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --provider-readiness-preflight [--dry-run] [--state <p>] [--audit <p>] [--script <p>] (fail-closed rc=64).
fn sh_prd_cli(mem:int, argc:int) -> int =
  let _u1 = sh_prd_lit_def_sta(mem + 960000) in
  let _u2 = sh_prd_lit_def_aud(mem + 961024) in
  let _u3 = sh_prd_lit_def_scr(mem + 962048) in
  let acc = iterate(sh_prd_cli_step, 14, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_prd_run(mem) + ((_u1 + _u2 + _u3) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --provider-readiness-preflight flags, path safety, and formatter.
fn sh_prd_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_prd_lit_f1(b) in
  let c1 = (sh_prd_is_flag(b, 30) == 1 && sh_prd_is_flag(b, 29) == 0 && sh_prd_is_flag(b, 31) == 0) ? 1 : 0 in
  let _u2 = sh_prd_lit_f2(b) in
  let c2 = (sh_prd_is_selftest_flag(b, 39) == 1 && sh_prd_is_selftest_flag(b, 38) == 0) ? 1 : 0 in
  let _u3 = sh_prd_lit_def_sta(b) in
  let c3 = sh_oph_path_safe(b, 51) == 1 ? 1 : 0 in
  let _u4 = sh_prd_lit_def_aud(b) in
  let c4 = sh_oph_path_safe(b, 52) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 643) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 4348) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 9450) in
  let out = mem + 965120 in
  let fnl = sh_prd_fmt_line(out, b, d0, p0, l0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 80 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_PROVIDER_READINESS_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 56) in uw & 0) :
            (let uw = sys_write(2, "GS_PROVIDER_READINESS_PREFLIGHT_SELFTEST=FAIL\n", 46) in 2 + (uw & 0));


effect(mmap)
/// Matches exact --docker-gc-preflight flag.
fn sh_dgc_is_flag(p:int, n:int) -> int =
  (n == 21 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 100 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107 && sh_cb(p, 6) == 101 && sh_cb(p, 7) == 114 && sh_cb(p, 8) == 45 && sh_cb(p, 9) == 103 && sh_cb(p, 10) == 99 && sh_cb(p, 11) == 45 && sh_cb(p, 12) == 112 && sh_cb(p, 13) == 114 && sh_cb(p, 14) == 101 && sh_cb(p, 15) == 102 && sh_cb(p, 16) == 108 && sh_cb(p, 17) == 105 && sh_cb(p, 18) == 103 && sh_cb(p, 19) == 104 && sh_cb(p, 20) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --docker-gc-preflight-selftest flag.
fn sh_dgc_is_selftest_flag(p:int, n:int) -> int =
  (n == 30 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 100 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107 && sh_cb(p, 6) == 101 && sh_cb(p, 7) == 114 && sh_cb(p, 8) == 45 && sh_cb(p, 9) == 103 && sh_cb(p, 10) == 99 && sh_cb(p, 11) == 45 && sh_cb(p, 12) == 112 && sh_cb(p, 13) == 114 && sh_cb(p, 14) == 101 && sh_cb(p, 15) == 102 && sh_cb(p, 16) == 108 && sh_cb(p, 17) == 105 && sh_cb(p, 18) == 103 && sh_cb(p, 19) == 104 && sh_cb(p, 20) == 116 && sh_cb(p, 21) == 45 && sh_cb(p, 22) == 115 && sh_cb(p, 23) == 101 && sh_cb(p, 24) == 108 && sh_cb(p, 25) == 102 && sh_cb(p, 26) == 116 && sh_cb(p, 27) == 101 && sh_cb(p, 28) == 115 && sh_cb(p, 29) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --script flag.
fn sh_dgc_is_scr_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 99 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 112 && sh_cb(p, 7) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --policy flag.
fn sh_dgc_is_pol_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 108 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 121) ? 1 : 0;

effect(mmap)
/// Matches exact --log flag.
fn sh_dgc_is_log_flag(p:int, n:int) -> int =
  (n == 5 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 103) ? 1 : 0;

effect(mmap)
/// Matches exact --locker flag.
fn sh_dgc_is_lck_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 108 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 99 && sh_cb(p, 5) == 107 && sh_cb(p, 6) == 101 && sh_cb(p, 7) == 114) ? 1 : 0;

effect(mmap)
/// Writes default docker-gc.py script path (NUL-terminated).
fn sh_dgc_lit_def_scr(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 98) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 110) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 100) in let _w28 = sh_wb(d, 28, 111) in let _w29 = sh_wb(d, 29, 99) in let _w30 = sh_wb(d, 30, 107) in let _w31 = sh_wb(d, 31, 101) in let _w32 = sh_wb(d, 32, 114) in let _w33 = sh_wb(d, 33, 45) in let _w34 = sh_wb(d, 34, 103) in let _w35 = sh_wb(d, 35, 99) in let _w36 = sh_wb(d, 36, 46) in let _w37 = sh_wb(d, 37, 112) in let _w38 = sh_wb(d, 38, 121) in let _w39 = sh_wb(d, 39, 0) in 39 + (_w39 & 0);

effect(mmap)
/// Writes default server-storage-gc policy.yaml path (NUL-terminated).
fn sh_dgc_lit_def_pol(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 112) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 99) in let _w28 = sh_wb(d, 28, 121) in let _w29 = sh_wb(d, 29, 46) in let _w30 = sh_wb(d, 30, 121) in let _w31 = sh_wb(d, 31, 97) in let _w32 = sh_wb(d, 32, 109) in let _w33 = sh_wb(d, 33, 108) in let _w34 = sh_wb(d, 34, 0) in 34 + (_w34 & 0);

effect(mmap)
/// Writes default docker-gc.log path (NUL-terminated).
fn sh_dgc_lit_def_log(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 118) in let _w2 = sh_wb(d, 2, 97) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 108) in let _w6 = sh_wb(d, 6, 111) in let _w7 = sh_wb(d, 7, 103) in let _w8 = sh_wb(d, 8, 47) in let _w9 = sh_wb(d, 9, 111) in let _w10 = sh_wb(d, 10, 112) in let _w11 = sh_wb(d, 11, 115) in let _w12 = sh_wb(d, 12, 47) in let _w13 = sh_wb(d, 13, 115) in let _w14 = sh_wb(d, 14, 101) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 118) in let _w17 = sh_wb(d, 17, 101) in let _w18 = sh_wb(d, 18, 114) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 115) in let _w21 = sh_wb(d, 21, 116) in let _w22 = sh_wb(d, 22, 111) in let _w23 = sh_wb(d, 23, 114) in let _w24 = sh_wb(d, 24, 97) in let _w25 = sh_wb(d, 25, 103) in let _w26 = sh_wb(d, 26, 101) in let _w27 = sh_wb(d, 27, 45) in let _w28 = sh_wb(d, 28, 103) in let _w29 = sh_wb(d, 29, 99) in let _w30 = sh_wb(d, 30, 47) in let _w31 = sh_wb(d, 31, 100) in let _w32 = sh_wb(d, 32, 111) in let _w33 = sh_wb(d, 33, 99) in let _w34 = sh_wb(d, 34, 107) in let _w35 = sh_wb(d, 35, 101) in let _w36 = sh_wb(d, 36, 114) in let _w37 = sh_wb(d, 37, 45) in let _w38 = sh_wb(d, 38, 103) in let _w39 = sh_wb(d, 39, 99) in let _w40 = sh_wb(d, 40, 46) in let _w41 = sh_wb(d, 41, 108) in let _w42 = sh_wb(d, 42, 111) in let _w43 = sh_wb(d, 43, 103) in let _w44 = sh_wb(d, 44, 0) in 44 + (_w44 & 0);

effect(mmap)
/// Writes default heavy-lock-run.py path (NUL-terminated).
fn sh_dgc_lit_def_lck(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 98) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 110) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 104) in let _w28 = sh_wb(d, 28, 101) in let _w29 = sh_wb(d, 29, 97) in let _w30 = sh_wb(d, 30, 118) in let _w31 = sh_wb(d, 31, 121) in let _w32 = sh_wb(d, 32, 45) in let _w33 = sh_wb(d, 33, 108) in let _w34 = sh_wb(d, 34, 111) in let _w35 = sh_wb(d, 35, 99) in let _w36 = sh_wb(d, 36, 107) in let _w37 = sh_wb(d, 37, 45) in let _w38 = sh_wb(d, 38, 114) in let _w39 = sh_wb(d, 39, 117) in let _w40 = sh_wb(d, 40, 110) in let _w41 = sh_wb(d, 41, 46) in let _w42 = sh_wb(d, 42, 112) in let _w43 = sh_wb(d, 43, 121) in let _w44 = sh_wb(d, 44, 0) in 44 + (_w44 & 0);

effect(mmap)
/// Writes output prefix for docker-gc preflight.
fn sh_dgc_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71) in let _w1 = sh_wb(d, 1, 83) in let _w2 = sh_wb(d, 2, 95) in let _w3 = sh_wb(d, 3, 68) in let _w4 = sh_wb(d, 4, 79) in let _w5 = sh_wb(d, 5, 67) in let _w6 = sh_wb(d, 6, 75) in let _w7 = sh_wb(d, 7, 69) in let _w8 = sh_wb(d, 8, 82) in let _w9 = sh_wb(d, 9, 95) in let _w10 = sh_wb(d, 10, 71) in let _w11 = sh_wb(d, 11, 67) in let _w12 = sh_wb(d, 12, 95) in let _w13 = sh_wb(d, 13, 80) in let _w14 = sh_wb(d, 14, 82) in let _w15 = sh_wb(d, 15, 69) in let _w16 = sh_wb(d, 16, 70) in let _w17 = sh_wb(d, 17, 76) in let _w18 = sh_wb(d, 18, 73) in let _w19 = sh_wb(d, 19, 71) in let _w20 = sh_wb(d, 20, 72) in let _w21 = sh_wb(d, 21, 84) in let _w22 = sh_wb(d, 22, 32) in let _w23 = sh_wb(d, 23, 109) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 100) in let _w26 = sh_wb(d, 26, 101) in let _w27 = sh_wb(d, 27, 61) in let _w28 = sh_wb(d, 28, 100) in let _w29 = sh_wb(d, 29, 114) in let _w30 = sh_wb(d, 30, 121) in let _w31 = sh_wb(d, 31, 45) in let _w32 = sh_wb(d, 32, 114) in let _w33 = sh_wb(d, 33, 117) in let _w34 = sh_wb(d, 34, 110) in let _w35 = sh_wb(d, 35, 32) in let _w36 = sh_wb(d, 36, 115) in let _w37 = sh_wb(d, 37, 99) in let _w38 = sh_wb(d, 38, 114) in let _w39 = sh_wb(d, 39, 105) in let _w40 = sh_wb(d, 40, 112) in let _w41 = sh_wb(d, 41, 116) in let _w42 = sh_wb(d, 42, 95) in let _w43 = sh_wb(d, 43, 111) in let _w44 = sh_wb(d, 44, 107) in let _w45 = sh_wb(d, 45, 61) in 46 + (_w45 & 0);

effect(mmap)
fn sh_dgc_lit_sb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 99) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 112) in let _w6 = sh_wb(d, 6, 116) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_dgc_lit_po(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 108) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 99) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 111) in let _w9 = sh_wb(d, 9, 107) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_dgc_lit_pb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 108) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 99) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_dgc_lit_lo(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 103) in let _w4 = sh_wb(d, 4, 95) in let _w5 = sh_wb(d, 5, 111) in let _w6 = sh_wb(d, 6, 107) in let _w7 = sh_wb(d, 7, 61) in 8 + (_w7 & 0);

effect(mmap)
fn sh_dgc_lit_lb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 103) in let _w4 = sh_wb(d, 4, 95) in let _w5 = sh_wb(d, 5, 98) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 116) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 115) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_dgc_lit_ko(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 107) in let _w5 = sh_wb(d, 5, 101) in let _w6 = sh_wb(d, 6, 114) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 111) in let _w9 = sh_wb(d, 9, 107) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_dgc_lit_kb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 108) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 99) in let _w4 = sh_wb(d, 4, 107) in let _w5 = sh_wb(d, 5, 101) in let _w6 = sh_wb(d, 6, 114) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_dgc_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 107) in let _w3 = sh_wb(d, 3, 61) in 4 + (_w3 & 0);

effect(mmap)
fn sh_dgc_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 100) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 99) in let _w5 = sh_wb(d, 5, 107) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 45) in let _w9 = sh_wb(d, 9, 103) in let _w10 = sh_wb(d, 10, 99) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 112) in let _w13 = sh_wb(d, 13, 114) in let _w14 = sh_wb(d, 14, 101) in let _w15 = sh_wb(d, 15, 102) in let _w16 = sh_wb(d, 16, 108) in let _w17 = sh_wb(d, 17, 105) in let _w18 = sh_wb(d, 18, 103) in let _w19 = sh_wb(d, 19, 104) in let _w20 = sh_wb(d, 20, 116) in 21 + (_w20 & 0);

effect(mmap)
fn sh_dgc_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 100) in let _w3 = sh_wb(d, 3, 111) in let _w4 = sh_wb(d, 4, 99) in let _w5 = sh_wb(d, 5, 107) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 45) in let _w9 = sh_wb(d, 9, 103) in let _w10 = sh_wb(d, 10, 99) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 112) in let _w13 = sh_wb(d, 13, 114) in let _w14 = sh_wb(d, 14, 101) in let _w15 = sh_wb(d, 15, 102) in let _w16 = sh_wb(d, 16, 108) in let _w17 = sh_wb(d, 17, 105) in let _w18 = sh_wb(d, 18, 103) in let _w19 = sh_wb(d, 19, 104) in let _w20 = sh_wb(d, 20, 116) in let _w21 = sh_wb(d, 21, 45) in let _w22 = sh_wb(d, 22, 115) in let _w23 = sh_wb(d, 23, 101) in let _w24 = sh_wb(d, 24, 108) in let _w25 = sh_wb(d, 25, 102) in let _w26 = sh_wb(d, 26, 116) in let _w27 = sh_wb(d, 27, 101) in let _w28 = sh_wb(d, 28, 115) in let _w29 = sh_wb(d, 29, 116) in 30 + (_w29 & 0);

effect(mmap)
/// Formats single-line GS_DOCKER_GC_PREFLIGHT summary.
fn sh_dgc_fmt_line(out:int, tmp:int, d_i:int, p_i:int, l_i:int) -> int =
  let s_ok = sh_get(d_i, 0) in
  let s_sz = sh_get(d_i, 8) in
  let p_ok = sh_get(p_i, 0) in
  let p_sz = sh_get(p_i, 8) in
  let g_ok = sh_get(l_i, 0) in
  let g_sz = sh_get(l_i, 8) in
  let k_ok = sh_get(l_i, 16) in
  let k_sz = sh_get(l_i, 24) in
  let ok = (s_ok == 1 && p_ok == 1 && g_ok == 1 && k_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_dgc_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + s_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_dgc_lit_sb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, s_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_dgc_lit_po(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + p_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_dgc_lit_pb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, p_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_dgc_lit_lo(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + g_ok) in
  let o11 = sh_rr_append_bytes(out, o10, 1900, tmp, sh_dgc_lit_lb(tmp)) in
  let o12 = sh_rpc_append_u64(out, o11, tmp, g_sz) in
  let o13 = sh_rr_append_bytes(out, o12, 1900, tmp, sh_dgc_lit_ko(tmp)) in
  let o14 = sh_rr_append_ch(out, o13, 1900, 48 + k_ok) in
  let o15 = sh_rr_append_bytes(out, o14, 1900, tmp, sh_dgc_lit_kb(tmp)) in
  let o16 = sh_rpc_append_u64(out, o15, tmp, k_sz) in
  let o17 = sh_rr_append_bytes(out, o16, 1900, tmp, sh_dgc_lit_ok(tmp)) in
  let o18 = sh_rr_append_ch(out, o17, 1900, 48 + ok) in
  sh_rr_append_ch(out, o18, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only docker-gc preflight (O_NOFOLLOW regular-file probes on non-secret script, policy, log, and locker).
fn sh_dgc_run(mem:int) -> int =
  let scrp = mem + 960000 in
  let polp = mem + 961024 in
  let logp = mem + 962048 in
  let lckp = mem + 968192 in
  let d_i = mem + 964352 in
  let p_i = mem + 964384 in
  let l_i = mem + 964416 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_pr_probe_file(mem, scrp, d_i) in
  let _r2 = sh_pr_probe_file(mem, polp, p_i) in
  let _r3 = sh_pr_probe_file(mem, logp, l_i) in
  let _r4 = sh_pr_probe_file(mem, lckp, l_i + 16) in
  let n = sh_dgc_fmt_line(out, tmp, d_i, p_i, l_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(d_i, 0) == 1 && sh_get(p_i, 0) == 1 && sh_get(l_i, 0) == 1 && sh_get(l_i, 16) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + _r3 + _r4 + uw) & 0);

effect(mmap)
/// Steps strict CLI parser for --docker-gc-preflight (rejects unknown, duplicate, missing, or unsafe args).
fn sh_dgc_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 31 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 967168 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_dgc_is_scr_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_dgc_is_pol_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : (
          sh_dgc_is_log_flag(tmp, al) == 1 ? (
            (idx + 1 >= argc || (seen & 8) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
              let pl = sh_argv_copy(idx + 1, mem + 962048) in
              sh_oph_path_safe(mem + 962048, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 962048, pl, 0) in (((seen | 8) << 16) | (idx + 2)) + (_z & 0))
            )
          ) : (
            sh_dgc_is_lck_flag(tmp, al) == 1 ? (
              (idx + 1 >= argc || (seen & 16) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
                let pl = sh_argv_copy(idx + 1, mem + 968192) in
                sh_oph_path_safe(mem + 968192, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 968192, pl, 0) in (((seen | 16) << 16) | (idx + 2)) + (_z & 0))
              )
            ) : ((1 << 32) | (seen << 16) | idx)
          )
        )
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --docker-gc-preflight [--dry-run] [--script <p>] [--policy <p>] [--log <p>] [--locker <p>] (fail-closed rc=64).
fn sh_dgc_cli(mem:int, argc:int) -> int =
  let _u1 = sh_dgc_lit_def_scr(mem + 960000) in
  let _u2 = sh_dgc_lit_def_pol(mem + 961024) in
  let _u3 = sh_dgc_lit_def_log(mem + 962048) in
  let _u4 = sh_dgc_lit_def_lck(mem + 968192) in
  let acc = iterate(sh_dgc_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_dgc_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --docker-gc-preflight flags, path safety, and formatter.
fn sh_dgc_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_dgc_lit_f1(b) in
  let c1 = (sh_dgc_is_flag(b, 21) == 1 && sh_dgc_is_flag(b, 20) == 0 && sh_dgc_is_flag(b, 22) == 0) ? 1 : 0 in
  let _u2 = sh_dgc_lit_f2(b) in
  let c2 = (sh_dgc_is_selftest_flag(b, 30) == 1 && sh_dgc_is_selftest_flag(b, 29) == 0) ? 1 : 0 in
  let _u3 = sh_dgc_lit_def_scr(b) in
  let c3 = sh_oph_path_safe(b, 39) == 1 ? 1 : 0 in
  let _u4 = sh_dgc_lit_def_log(b) in
  let c4 = sh_oph_path_safe(b, 44) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 58549) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 22657) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 2482326) in
  let _s7 = sh_set(l0, 16, 1) in let _s8 = sh_set(l0, 24, 8898) in
  let out = mem + 965120 in
  let fnl = sh_dgc_fmt_line(out, b, d0, p0, l0) in
  let c6 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 68 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_DOCKER_GC_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 47) in uw & 0) :
            (let uw = sys_write(2, "GS_DOCKER_GC_PREFLIGHT_SELFTEST=FAIL\n", 37) in 2 + (uw & 0));


effect(mmap)
/// Matches exact --storage-gc-preflight flag.
fn sh_sgc_is_flag(p:int, n:int) -> int =
  (n == 22 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 116 && sh_cb(p, 4) == 111 && sh_cb(p, 5) == 114 && sh_cb(p, 6) == 97 && sh_cb(p, 7) == 103 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 45 && sh_cb(p, 10) == 103 && sh_cb(p, 11) == 99 && sh_cb(p, 12) == 45 && sh_cb(p, 13) == 112 && sh_cb(p, 14) == 114 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 102 && sh_cb(p, 17) == 108 && sh_cb(p, 18) == 105 && sh_cb(p, 19) == 103 && sh_cb(p, 20) == 104 && sh_cb(p, 21) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --storage-gc-preflight-selftest flag.
fn sh_sgc_is_selftest_flag(p:int, n:int) -> int =
  (n == 31 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 116 && sh_cb(p, 4) == 111 && sh_cb(p, 5) == 114 && sh_cb(p, 6) == 97 && sh_cb(p, 7) == 103 && sh_cb(p, 8) == 101 && sh_cb(p, 9) == 45 && sh_cb(p, 10) == 103 && sh_cb(p, 11) == 99 && sh_cb(p, 12) == 45 && sh_cb(p, 13) == 112 && sh_cb(p, 14) == 114 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 102 && sh_cb(p, 17) == 108 && sh_cb(p, 18) == 105 && sh_cb(p, 19) == 103 && sh_cb(p, 20) == 104 && sh_cb(p, 21) == 116 && sh_cb(p, 22) == 45 && sh_cb(p, 23) == 115 && sh_cb(p, 24) == 101 && sh_cb(p, 25) == 108 && sh_cb(p, 26) == 102 && sh_cb(p, 27) == 116 && sh_cb(p, 28) == 101 && sh_cb(p, 29) == 115 && sh_cb(p, 30) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --script flag.
fn sh_sgc_is_scr_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 115 && sh_cb(p, 3) == 99 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 112 && sh_cb(p, 7) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --policy flag.
fn sh_sgc_is_pol_flag(p:int, n:int) -> int =
  (n == 8 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 112 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 108 && sh_cb(p, 5) == 105 && sh_cb(p, 6) == 99 && sh_cb(p, 7) == 121) ? 1 : 0;

effect(mmap)
/// Writes default gc.py script path (NUL-terminated).
fn sh_sgc_lit_def_scr(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 98) in let _w24 = sh_wb(d, 24, 105) in let _w25 = sh_wb(d, 25, 110) in let _w26 = sh_wb(d, 26, 47) in let _w27 = sh_wb(d, 27, 103) in let _w28 = sh_wb(d, 28, 99) in let _w29 = sh_wb(d, 29, 46) in let _w30 = sh_wb(d, 30, 112) in let _w31 = sh_wb(d, 31, 121) in let _w32 = sh_wb(d, 32, 0) in 32 + (_w32 & 0);

effect(mmap)
/// Writes default server-storage-gc policy.yaml path (NUL-terminated).
fn sh_sgc_lit_def_pol(d:int) -> int =
  let _w0 = sh_wb(d, 0, 47) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 112) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 47) in let _w5 = sh_wb(d, 5, 115) in let _w6 = sh_wb(d, 6, 101) in let _w7 = sh_wb(d, 7, 114) in let _w8 = sh_wb(d, 8, 118) in let _w9 = sh_wb(d, 9, 101) in let _w10 = sh_wb(d, 10, 114) in let _w11 = sh_wb(d, 11, 45) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 116) in let _w14 = sh_wb(d, 14, 111) in let _w15 = sh_wb(d, 15, 114) in let _w16 = sh_wb(d, 16, 97) in let _w17 = sh_wb(d, 17, 103) in let _w18 = sh_wb(d, 18, 101) in let _w19 = sh_wb(d, 19, 45) in let _w20 = sh_wb(d, 20, 103) in let _w21 = sh_wb(d, 21, 99) in let _w22 = sh_wb(d, 22, 47) in let _w23 = sh_wb(d, 23, 112) in let _w24 = sh_wb(d, 24, 111) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 105) in let _w27 = sh_wb(d, 27, 99) in let _w28 = sh_wb(d, 28, 121) in let _w29 = sh_wb(d, 29, 46) in let _w30 = sh_wb(d, 30, 121) in let _w31 = sh_wb(d, 31, 97) in let _w32 = sh_wb(d, 32, 109) in let _w33 = sh_wb(d, 33, 108) in let _w34 = sh_wb(d, 34, 0) in 34 + (_w34 & 0);

effect(mmap)
/// Writes output prefix for storage-gc preflight.
fn sh_sgc_lit_p1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 71) in let _w1 = sh_wb(d, 1, 83) in let _w2 = sh_wb(d, 2, 95) in let _w3 = sh_wb(d, 3, 83) in let _w4 = sh_wb(d, 4, 84) in let _w5 = sh_wb(d, 5, 79) in let _w6 = sh_wb(d, 6, 82) in let _w7 = sh_wb(d, 7, 65) in let _w8 = sh_wb(d, 8, 71) in let _w9 = sh_wb(d, 9, 69) in let _w10 = sh_wb(d, 10, 95) in let _w11 = sh_wb(d, 11, 71) in let _w12 = sh_wb(d, 12, 67) in let _w13 = sh_wb(d, 13, 95) in let _w14 = sh_wb(d, 14, 80) in let _w15 = sh_wb(d, 15, 82) in let _w16 = sh_wb(d, 16, 69) in let _w17 = sh_wb(d, 17, 70) in let _w18 = sh_wb(d, 18, 76) in let _w19 = sh_wb(d, 19, 73) in let _w20 = sh_wb(d, 20, 71) in let _w21 = sh_wb(d, 21, 72) in let _w22 = sh_wb(d, 22, 84) in let _w23 = sh_wb(d, 23, 32) in let _w24 = sh_wb(d, 24, 109) in let _w25 = sh_wb(d, 25, 111) in let _w26 = sh_wb(d, 26, 100) in let _w27 = sh_wb(d, 27, 101) in let _w28 = sh_wb(d, 28, 61) in let _w29 = sh_wb(d, 29, 100) in let _w30 = sh_wb(d, 30, 114) in let _w31 = sh_wb(d, 31, 121) in let _w32 = sh_wb(d, 32, 45) in let _w33 = sh_wb(d, 33, 114) in let _w34 = sh_wb(d, 34, 117) in let _w35 = sh_wb(d, 35, 110) in let _w36 = sh_wb(d, 36, 32) in let _w37 = sh_wb(d, 37, 115) in let _w38 = sh_wb(d, 38, 99) in let _w39 = sh_wb(d, 39, 114) in let _w40 = sh_wb(d, 40, 105) in let _w41 = sh_wb(d, 41, 112) in let _w42 = sh_wb(d, 42, 116) in let _w43 = sh_wb(d, 43, 95) in let _w44 = sh_wb(d, 44, 111) in let _w45 = sh_wb(d, 45, 107) in let _w46 = sh_wb(d, 46, 61) in 47 + (_w46 & 0);

effect(mmap)
fn sh_sgc_lit_sb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 115) in let _w2 = sh_wb(d, 2, 99) in let _w3 = sh_wb(d, 3, 114) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 112) in let _w6 = sh_wb(d, 6, 116) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_sgc_lit_po(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 108) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 99) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 111) in let _w9 = sh_wb(d, 9, 107) in let _w10 = sh_wb(d, 10, 61) in 11 + (_w10 & 0);

effect(mmap)
fn sh_sgc_lit_pb(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 112) in let _w2 = sh_wb(d, 2, 111) in let _w3 = sh_wb(d, 3, 108) in let _w4 = sh_wb(d, 4, 105) in let _w5 = sh_wb(d, 5, 99) in let _w6 = sh_wb(d, 6, 121) in let _w7 = sh_wb(d, 7, 95) in let _w8 = sh_wb(d, 8, 98) in let _w9 = sh_wb(d, 9, 121) in let _w10 = sh_wb(d, 10, 116) in let _w11 = sh_wb(d, 11, 101) in let _w12 = sh_wb(d, 12, 115) in let _w13 = sh_wb(d, 13, 61) in 14 + (_w13 & 0);

effect(mmap)
fn sh_sgc_lit_ok(d:int) -> int =
  let _w0 = sh_wb(d, 0, 32) in let _w1 = sh_wb(d, 1, 111) in let _w2 = sh_wb(d, 2, 107) in let _w3 = sh_wb(d, 3, 61) in 4 + (_w3 & 0);

effect(mmap)
fn sh_sgc_lit_f1(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 115) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 114) in let _w6 = sh_wb(d, 6, 97) in let _w7 = sh_wb(d, 7, 103) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 45) in let _w10 = sh_wb(d, 10, 103) in let _w11 = sh_wb(d, 11, 99) in let _w12 = sh_wb(d, 12, 45) in let _w13 = sh_wb(d, 13, 112) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 101) in let _w16 = sh_wb(d, 16, 102) in let _w17 = sh_wb(d, 17, 108) in let _w18 = sh_wb(d, 18, 105) in let _w19 = sh_wb(d, 19, 103) in let _w20 = sh_wb(d, 20, 104) in let _w21 = sh_wb(d, 21, 116) in 22 + (_w21 & 0);

effect(mmap)
fn sh_sgc_lit_f2(d:int) -> int =
  let _w0 = sh_wb(d, 0, 45) in let _w1 = sh_wb(d, 1, 45) in let _w2 = sh_wb(d, 2, 115) in let _w3 = sh_wb(d, 3, 116) in let _w4 = sh_wb(d, 4, 111) in let _w5 = sh_wb(d, 5, 114) in let _w6 = sh_wb(d, 6, 97) in let _w7 = sh_wb(d, 7, 103) in let _w8 = sh_wb(d, 8, 101) in let _w9 = sh_wb(d, 9, 45) in let _w10 = sh_wb(d, 10, 103) in let _w11 = sh_wb(d, 11, 99) in let _w12 = sh_wb(d, 12, 45) in let _w13 = sh_wb(d, 13, 112) in let _w14 = sh_wb(d, 14, 114) in let _w15 = sh_wb(d, 15, 101) in let _w16 = sh_wb(d, 16, 102) in let _w17 = sh_wb(d, 17, 108) in let _w18 = sh_wb(d, 18, 105) in let _w19 = sh_wb(d, 19, 103) in let _w20 = sh_wb(d, 20, 104) in let _w21 = sh_wb(d, 21, 116) in let _w22 = sh_wb(d, 22, 45) in let _w23 = sh_wb(d, 23, 115) in let _w24 = sh_wb(d, 24, 101) in let _w25 = sh_wb(d, 25, 108) in let _w26 = sh_wb(d, 26, 102) in let _w27 = sh_wb(d, 27, 116) in let _w28 = sh_wb(d, 28, 101) in let _w29 = sh_wb(d, 29, 115) in let _w30 = sh_wb(d, 30, 116) in 31 + (_w30 & 0);

effect(mmap)
/// Formats single-line GS_STORAGE_GC_PREFLIGHT summary.
fn sh_sgc_fmt_line(out:int, tmp:int, s_i:int, p_i:int) -> int =
  let s_ok = sh_get(s_i, 0) in
  let s_sz = sh_get(s_i, 8) in
  let p_ok = sh_get(p_i, 0) in
  let p_sz = sh_get(p_i, 8) in
  let ok = (s_ok == 1 && p_ok == 1) ? 1 : 0 in
  let o1 = sh_rr_append_bytes(out, 0, 1900, tmp, sh_sgc_lit_p1(tmp)) in
  let o2 = sh_rr_append_ch(out, o1, 1900, 48 + s_ok) in
  let o3 = sh_rr_append_bytes(out, o2, 1900, tmp, sh_sgc_lit_sb(tmp)) in
  let o4 = sh_rpc_append_u64(out, o3, tmp, s_sz) in
  let o5 = sh_rr_append_bytes(out, o4, 1900, tmp, sh_sgc_lit_po(tmp)) in
  let o6 = sh_rr_append_ch(out, o5, 1900, 48 + p_ok) in
  let o7 = sh_rr_append_bytes(out, o6, 1900, tmp, sh_sgc_lit_pb(tmp)) in
  let o8 = sh_rpc_append_u64(out, o7, tmp, p_sz) in
  let o9 = sh_rr_append_bytes(out, o8, 1900, tmp, sh_sgc_lit_ok(tmp)) in
  let o10 = sh_rr_append_ch(out, o9, 1900, 48 + ok) in
  sh_rr_append_ch(out, o10, 1900, 10);

effect(openat, read, write, close, mmap)
/// Runs read-only storage-gc preflight (O_NOFOLLOW regular-file probes on non-secret gc.py and policy.yaml).
fn sh_sgc_run(mem:int) -> int =
  let scrp = mem + 960000 in
  let polp = mem + 961024 in
  let s_i = mem + 964352 in
  let p_i = mem + 964384 in
  let out = mem + 965120 in
  let tmp = mem + 967168 in
  let _r1 = sh_pr_probe_file(mem, scrp, s_i) in
  let _r2 = sh_pr_probe_file(mem, polp, p_i) in
  let n = sh_sgc_fmt_line(out, tmp, s_i, p_i) in
  let uw = sys_write(1, out, n) in
  let ok = (sh_get(s_i, 0) == 1 && sh_get(p_i, 0) == 1) ? 1 : 0 in
  let rc = ok == 1 ? 0 : 2 in
  rc + ((_r1 + _r2 + uw) & 0);

effect(mmap)
/// Steps strict CLI parser for --storage-gc-preflight (rejects unknown, duplicate, missing, or unsafe args).
fn sh_sgc_cli_step(acc:int, k:int, mem:int, argc:int) -> int =
  let bad = (acc >> 32) & 1 in
  let seen = (acc >> 16) & 7 in
  let idx = acc & 65535 in
  (bad == 1 || idx >= argc) ? acc : (
    let tmp = mem + 967168 in
    let al = sh_argv_copy(idx, tmp) in
    sh_hc_is_dryrun_flag(tmp, al) == 1 ? (
      (seen & 1) != 0 ? ((1 << 32) | (seen << 16) | idx) : (((seen | 1) << 16) | (idx + 1))
    ) : (
      sh_sgc_is_scr_flag(tmp, al) == 1 ? (
        (idx + 1 >= argc || (seen & 2) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
          let pl = sh_argv_copy(idx + 1, mem + 960000) in
          sh_oph_path_safe(mem + 960000, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 960000, pl, 0) in (((seen | 2) << 16) | (idx + 2)) + (_z & 0))
        )
      ) : (
        sh_sgc_is_pol_flag(tmp, al) == 1 ? (
          (idx + 1 >= argc || (seen & 4) != 0) ? ((1 << 32) | (seen << 16) | idx) : (
            let pl = sh_argv_copy(idx + 1, mem + 961024) in
            sh_oph_path_safe(mem + 961024, pl) == 0 ? ((1 << 32) | (seen << 16) | idx) : (let _z = sh_wb(mem + 961024, pl, 0) in (((seen | 4) << 16) | (idx + 2)) + (_z & 0))
          )
        ) : ((1 << 32) | (seen << 16) | idx)
      )
    )
  );

effect(openat, read, write, close, mmap)
/// Parses --storage-gc-preflight [--dry-run] [--script <p>] [--policy <p>] (fail-closed rc=64).
fn sh_sgc_cli(mem:int, argc:int) -> int =
  let _u1 = sh_sgc_lit_def_scr(mem + 960000) in
  let _u2 = sh_sgc_lit_def_pol(mem + 961024) in
  let acc = iterate(sh_sgc_cli_step, 12, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_sgc_run(mem) + ((_u1 + _u2) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --storage-gc-preflight flags, path safety, and formatter.
fn sh_sgc_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_sgc_lit_f1(b) in
  let c1 = (sh_sgc_is_flag(b, 22) == 1 && sh_sgc_is_flag(b, 21) == 0 && sh_sgc_is_flag(b, 23) == 0) ? 1 : 0 in
  let _u2 = sh_sgc_lit_f2(b) in
  let c2 = (sh_sgc_is_selftest_flag(b, 31) == 1 && sh_sgc_is_selftest_flag(b, 30) == 0) ? 1 : 0 in
  let _u3 = sh_sgc_lit_def_scr(b) in
  let c3 = sh_oph_path_safe(b, 32) == 1 ? 1 : 0 in
  let _u4 = sh_sgc_lit_def_pol(b) in
  let c4 = sh_oph_path_safe(b, 34) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c5 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let s0 = mem + 964352 in
  let p0 = mem + 964384 in
  let _s1 = sh_set(s0, 0, 1) in let _s2 = sh_set(s0, 8, 39747) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 22657) in
  let out = mem + 965120 in
  let fnl = sh_sgc_fmt_line(out, b, s0, p0) in
  let c6 = (fnl > 60 && sh_cb(out, 0) == 71 && sh_cb(out, 1) == 83 && sh_cb(out, 2) == 95 && sh_cb(out, 3) == 83 && sh_cb(out, fnl - 1) == 10 && sh_cb(out, fnl - 6) == 32) ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_STORAGE_GC_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 48) in uw & 0) :
            (let uw = sys_write(2, "GS_STORAGE_GC_PREFLIGHT_SELFTEST=FAIL\n", 38) in 2 + (uw & 0));


effect(mmap)
/// Matches exact --workspace-generated-preflight flag.
fn sh_wgc_is_flag(p:int, n:int) -> int =
  (n == 31 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 119 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 107 && sh_cb(p, 6) == 115 && sh_cb(p, 7) == 112 && sh_cb(p, 8) == 97 && sh_cb(p, 9) == 99 && sh_cb(p, 10) == 101 && sh_cb(p, 11) == 45 && sh_cb(p, 12) == 103 && sh_cb(p, 13) == 101 && sh_cb(p, 14) == 110 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 114 && sh_cb(p, 17) == 97 && sh_cb(p, 18) == 116 && sh_cb(p, 19) == 101 && sh_cb(p, 20) == 100 && sh_cb(p, 21) == 45 && sh_cb(p, 22) == 112 && sh_cb(p, 23) == 114 && sh_cb(p, 24) == 101 && sh_cb(p, 25) == 102 && sh_cb(p, 26) == 108 && sh_cb(p, 27) == 105 && sh_cb(p, 28) == 103 && sh_cb(p, 29) == 104 && sh_cb(p, 30) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --workspace-generated-preflight-selftest flag.
fn sh_wgc_is_selftest_flag(p:int, n:int) -> int =
  (n == 40 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 119 && sh_cb(p, 3) == 111 && sh_cb(p, 4) == 114 && sh_cb(p, 5) == 107 && sh_cb(p, 6) == 115 && sh_cb(p, 7) == 112 && sh_cb(p, 8) == 97 && sh_cb(p, 9) == 99 && sh_cb(p, 10) == 101 && sh_cb(p, 11) == 45 && sh_cb(p, 12) == 103 && sh_cb(p, 13) == 101 && sh_cb(p, 14) == 110 && sh_cb(p, 15) == 101 && sh_cb(p, 16) == 114 && sh_cb(p, 17) == 97 && sh_cb(p, 18) == 116 && sh_cb(p, 19) == 101 && sh_cb(p, 20) == 100 && sh_cb(p, 21) == 45 && sh_cb(p, 22) == 112 && sh_cb(p, 23) == 114 && sh_cb(p, 24) == 101 && sh_cb(p, 25) == 102 && sh_cb(p, 26) == 108 && sh_cb(p, 27) == 105 && sh_cb(p, 28) == 103 && sh_cb(p, 29) == 104 && sh_cb(p, 30) == 116 && sh_cb(p, 31) == 45 && sh_cb(p, 32) == 115 && sh_cb(p, 33) == 101 && sh_cb(p, 34) == 108 && sh_cb(p, 35) == 102 && sh_cb(p, 36) == 116 && sh_cb(p, 37) == 101 && sh_cb(p, 38) == 115 && sh_cb(p, 39) == 116) ? 1 : 0;

effect(mmap)
/// Writes default workspace-generated-gc.py path.
fn sh_wgc_lit_def_scr(d:int) -> int =
  let _u0 = sh_wb(d, 0, 47) in
  let _u1 = sh_wb(d, 1, 111) in
  let _u2 = sh_wb(d, 2, 112) in
  let _u3 = sh_wb(d, 3, 116) in
  let _u4 = sh_wb(d, 4, 47) in
  let _u5 = sh_wb(d, 5, 115) in
  let _u6 = sh_wb(d, 6, 101) in
  let _u7 = sh_wb(d, 7, 114) in
  let _u8 = sh_wb(d, 8, 118) in
  let _u9 = sh_wb(d, 9, 101) in
  let _u10 = sh_wb(d, 10, 114) in
  let _u11 = sh_wb(d, 11, 45) in
  let _u12 = sh_wb(d, 12, 115) in
  let _u13 = sh_wb(d, 13, 116) in
  let _u14 = sh_wb(d, 14, 111) in
  let _u15 = sh_wb(d, 15, 114) in
  let _u16 = sh_wb(d, 16, 97) in
  let _u17 = sh_wb(d, 17, 103) in
  let _u18 = sh_wb(d, 18, 101) in
  let _u19 = sh_wb(d, 19, 45) in
  let _u20 = sh_wb(d, 20, 103) in
  let _u21 = sh_wb(d, 21, 99) in
  let _u22 = sh_wb(d, 22, 47) in
  let _u23 = sh_wb(d, 23, 98) in
  let _u24 = sh_wb(d, 24, 105) in
  let _u25 = sh_wb(d, 25, 110) in
  let _u26 = sh_wb(d, 26, 47) in
  let _u27 = sh_wb(d, 27, 119) in
  let _u28 = sh_wb(d, 28, 111) in
  let _u29 = sh_wb(d, 29, 114) in
  let _u30 = sh_wb(d, 30, 107) in
  let _u31 = sh_wb(d, 31, 115) in
  let _u32 = sh_wb(d, 32, 112) in
  let _u33 = sh_wb(d, 33, 97) in
  let _u34 = sh_wb(d, 34, 99) in
  let _u35 = sh_wb(d, 35, 101) in
  let _u36 = sh_wb(d, 36, 45) in
  let _u37 = sh_wb(d, 37, 103) in
  let _u38 = sh_wb(d, 38, 101) in
  let _u39 = sh_wb(d, 39, 110) in
  let _u40 = sh_wb(d, 40, 101) in
  let _u41 = sh_wb(d, 41, 114) in
  let _u42 = sh_wb(d, 42, 97) in
  let _u43 = sh_wb(d, 43, 116) in
  let _u44 = sh_wb(d, 44, 101) in
  let _u45 = sh_wb(d, 45, 100) in
  let _u46 = sh_wb(d, 46, 45) in
  let _u47 = sh_wb(d, 47, 103) in
  let _u48 = sh_wb(d, 48, 99) in
  let _u49 = sh_wb(d, 49, 46) in
  let _u50 = sh_wb(d, 50, 112) in
  let _u51 = sh_wb(d, 51, 121) in
  let _u52 = sh_wb(d, 52, 0) in
  52 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52) & 0);

effect(mmap)
/// Writes default workspace-generated-gc.log path.
fn sh_wgc_lit_def_log(d:int) -> int =
  let _u0 = sh_wb(d, 0, 47) in
  let _u1 = sh_wb(d, 1, 118) in
  let _u2 = sh_wb(d, 2, 97) in
  let _u3 = sh_wb(d, 3, 114) in
  let _u4 = sh_wb(d, 4, 47) in
  let _u5 = sh_wb(d, 5, 108) in
  let _u6 = sh_wb(d, 6, 111) in
  let _u7 = sh_wb(d, 7, 103) in
  let _u8 = sh_wb(d, 8, 47) in
  let _u9 = sh_wb(d, 9, 111) in
  let _u10 = sh_wb(d, 10, 112) in
  let _u11 = sh_wb(d, 11, 115) in
  let _u12 = sh_wb(d, 12, 47) in
  let _u13 = sh_wb(d, 13, 115) in
  let _u14 = sh_wb(d, 14, 101) in
  let _u15 = sh_wb(d, 15, 114) in
  let _u16 = sh_wb(d, 16, 118) in
  let _u17 = sh_wb(d, 17, 101) in
  let _u18 = sh_wb(d, 18, 114) in
  let _u19 = sh_wb(d, 19, 45) in
  let _u20 = sh_wb(d, 20, 115) in
  let _u21 = sh_wb(d, 21, 116) in
  let _u22 = sh_wb(d, 22, 111) in
  let _u23 = sh_wb(d, 23, 114) in
  let _u24 = sh_wb(d, 24, 97) in
  let _u25 = sh_wb(d, 25, 103) in
  let _u26 = sh_wb(d, 26, 101) in
  let _u27 = sh_wb(d, 27, 45) in
  let _u28 = sh_wb(d, 28, 103) in
  let _u29 = sh_wb(d, 29, 99) in
  let _u30 = sh_wb(d, 30, 47) in
  let _u31 = sh_wb(d, 31, 119) in
  let _u32 = sh_wb(d, 32, 111) in
  let _u33 = sh_wb(d, 33, 114) in
  let _u34 = sh_wb(d, 34, 107) in
  let _u35 = sh_wb(d, 35, 115) in
  let _u36 = sh_wb(d, 36, 112) in
  let _u37 = sh_wb(d, 37, 97) in
  let _u38 = sh_wb(d, 38, 99) in
  let _u39 = sh_wb(d, 39, 101) in
  let _u40 = sh_wb(d, 40, 45) in
  let _u41 = sh_wb(d, 41, 103) in
  let _u42 = sh_wb(d, 42, 101) in
  let _u43 = sh_wb(d, 43, 110) in
  let _u44 = sh_wb(d, 44, 101) in
  let _u45 = sh_wb(d, 45, 114) in
  let _u46 = sh_wb(d, 46, 97) in
  let _u47 = sh_wb(d, 47, 116) in
  let _u48 = sh_wb(d, 48, 101) in
  let _u49 = sh_wb(d, 49, 100) in
  let _u50 = sh_wb(d, 50, 45) in
  let _u51 = sh_wb(d, 51, 103) in
  let _u52 = sh_wb(d, 52, 99) in
  let _u53 = sh_wb(d, 53, 46) in
  let _u54 = sh_wb(d, 54, 108) in
  let _u55 = sh_wb(d, 55, 111) in
  let _u56 = sh_wb(d, 56, 103) in
  let _u57 = sh_wb(d, 57, 0) in
  57 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _u56 + _u57) & 0);

effect(openat, read, write, close, mmap)
/// Parses --workspace-generated-preflight reusing sh_dgc_cli_step and sh_dgc_run (fail-closed rc=64).
fn sh_wgc_cli(mem:int, argc:int) -> int =
  let _u1 = sh_wgc_lit_def_scr(mem + 960000) in
  let _u2 = sh_dgc_lit_def_pol(mem + 961024) in
  let _u3 = sh_wgc_lit_def_log(mem + 962048) in
  let _u4 = sh_dgc_lit_def_lck(mem + 968192) in
  let acc = iterate(sh_dgc_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_dgc_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --workspace-generated-preflight reusing sh_dgc_fmt_line.
fn sh_wgc_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_wgc_lit_def_scr(b) in
  let c1 = sh_oph_path_safe(b, 52) == 1 ? 1 : 0 in
  let _u2 = sh_wgc_lit_def_log(b) in
  let c2 = sh_oph_path_safe(b, 57) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c3 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 24353) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 22657) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 735218) in
  let _s7 = sh_set(l0, 16, 1) in let _s8 = sh_set(l0, 24, 8898) in
  let out = mem + 965120 in
  let fnl = sh_dgc_fmt_line(out, b, d0, p0, l0) in
  let c4 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, fnl - 1) == 10) ? 1 : 0 in
  let c5 = sh_wgc_is_flag(b, 3) == 0 ? 1 : 0 in
  let c6 = sh_wgc_is_selftest_flag(b, 3) == 0 ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_WORKSPACE_GENERATED_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 58) in uw & 0) :
            (let uw = sys_write(2, "GS_WORKSPACE_GENERATED_PREFLIGHT_SELFTEST=FAIL\n", 48) in 2 + (uw & 0));


effect(mmap)
/// Matches exact --critical-github-preflight flag.
fn sh_cgb_is_flag(p:int, n:int) -> int =
  (n == 27 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 99 && sh_cb(p, 3) == 114 && sh_cb(p, 4) == 105 && sh_cb(p, 5) == 116 && sh_cb(p, 6) == 105 && sh_cb(p, 7) == 99 && sh_cb(p, 8) == 97 && sh_cb(p, 9) == 108 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 103 && sh_cb(p, 12) == 105 && sh_cb(p, 13) == 116 && sh_cb(p, 14) == 104 && sh_cb(p, 15) == 117 && sh_cb(p, 16) == 98 && sh_cb(p, 17) == 45 && sh_cb(p, 18) == 112 && sh_cb(p, 19) == 114 && sh_cb(p, 20) == 101 && sh_cb(p, 21) == 102 && sh_cb(p, 22) == 108 && sh_cb(p, 23) == 105 && sh_cb(p, 24) == 103 && sh_cb(p, 25) == 104 && sh_cb(p, 26) == 116) ? 1 : 0;

effect(mmap)
/// Matches exact --critical-github-preflight-selftest flag.
fn sh_cgb_is_selftest_flag(p:int, n:int) -> int =
  (n == 36 && sh_cb(p, 0) == 45 && sh_cb(p, 1) == 45 && sh_cb(p, 2) == 99 && sh_cb(p, 3) == 114 && sh_cb(p, 4) == 105 && sh_cb(p, 5) == 116 && sh_cb(p, 6) == 105 && sh_cb(p, 7) == 99 && sh_cb(p, 8) == 97 && sh_cb(p, 9) == 108 && sh_cb(p, 10) == 45 && sh_cb(p, 11) == 103 && sh_cb(p, 12) == 105 && sh_cb(p, 13) == 116 && sh_cb(p, 14) == 104 && sh_cb(p, 15) == 117 && sh_cb(p, 16) == 98 && sh_cb(p, 17) == 45 && sh_cb(p, 18) == 112 && sh_cb(p, 19) == 114 && sh_cb(p, 20) == 101 && sh_cb(p, 21) == 102 && sh_cb(p, 22) == 108 && sh_cb(p, 23) == 105 && sh_cb(p, 24) == 103 && sh_cb(p, 25) == 104 && sh_cb(p, 26) == 116 && sh_cb(p, 27) == 45 && sh_cb(p, 28) == 115 && sh_cb(p, 29) == 101 && sh_cb(p, 30) == 108 && sh_cb(p, 31) == 102 && sh_cb(p, 32) == 116 && sh_cb(p, 33) == 101 && sh_cb(p, 34) == 115 && sh_cb(p, 35) == 116) ? 1 : 0;

effect(mmap)
/// Writes default de2-github-critical-backup.py path.
fn sh_cgb_lit_def_scr(d:int) -> int =
  let _u0 = sh_wb(d, 0, 47) in
  let _u1 = sh_wb(d, 1, 111) in
  let _u2 = sh_wb(d, 2, 112) in
  let _u3 = sh_wb(d, 3, 116) in
  let _u4 = sh_wb(d, 4, 47) in
  let _u5 = sh_wb(d, 5, 115) in
  let _u6 = sh_wb(d, 6, 101) in
  let _u7 = sh_wb(d, 7, 114) in
  let _u8 = sh_wb(d, 8, 118) in
  let _u9 = sh_wb(d, 9, 101) in
  let _u10 = sh_wb(d, 10, 114) in
  let _u11 = sh_wb(d, 11, 45) in
  let _u12 = sh_wb(d, 12, 115) in
  let _u13 = sh_wb(d, 13, 116) in
  let _u14 = sh_wb(d, 14, 111) in
  let _u15 = sh_wb(d, 15, 114) in
  let _u16 = sh_wb(d, 16, 97) in
  let _u17 = sh_wb(d, 17, 103) in
  let _u18 = sh_wb(d, 18, 101) in
  let _u19 = sh_wb(d, 19, 45) in
  let _u20 = sh_wb(d, 20, 103) in
  let _u21 = sh_wb(d, 21, 99) in
  let _u22 = sh_wb(d, 22, 47) in
  let _u23 = sh_wb(d, 23, 98) in
  let _u24 = sh_wb(d, 24, 105) in
  let _u25 = sh_wb(d, 25, 110) in
  let _u26 = sh_wb(d, 26, 47) in
  let _u27 = sh_wb(d, 27, 100) in
  let _u28 = sh_wb(d, 28, 101) in
  let _u29 = sh_wb(d, 29, 50) in
  let _u30 = sh_wb(d, 30, 45) in
  let _u31 = sh_wb(d, 31, 103) in
  let _u32 = sh_wb(d, 32, 105) in
  let _u33 = sh_wb(d, 33, 116) in
  let _u34 = sh_wb(d, 34, 104) in
  let _u35 = sh_wb(d, 35, 117) in
  let _u36 = sh_wb(d, 36, 98) in
  let _u37 = sh_wb(d, 37, 45) in
  let _u38 = sh_wb(d, 38, 99) in
  let _u39 = sh_wb(d, 39, 114) in
  let _u40 = sh_wb(d, 40, 105) in
  let _u41 = sh_wb(d, 41, 116) in
  let _u42 = sh_wb(d, 42, 105) in
  let _u43 = sh_wb(d, 43, 99) in
  let _u44 = sh_wb(d, 44, 97) in
  let _u45 = sh_wb(d, 45, 108) in
  let _u46 = sh_wb(d, 46, 45) in
  let _u47 = sh_wb(d, 47, 98) in
  let _u48 = sh_wb(d, 48, 97) in
  let _u49 = sh_wb(d, 49, 99) in
  let _u50 = sh_wb(d, 50, 107) in
  let _u51 = sh_wb(d, 51, 117) in
  let _u52 = sh_wb(d, 52, 112) in
  let _u53 = sh_wb(d, 53, 46) in
  let _u54 = sh_wb(d, 54, 112) in
  let _u55 = sh_wb(d, 55, 121) in
  let _u56 = sh_wb(d, 56, 0) in
  56 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50 + _u51 + _u52 + _u53 + _u54 + _u55 + _u56) & 0);

effect(mmap)
/// Writes default critical-github.log path.
fn sh_cgb_lit_def_log(d:int) -> int =
  let _u0 = sh_wb(d, 0, 47) in
  let _u1 = sh_wb(d, 1, 118) in
  let _u2 = sh_wb(d, 2, 97) in
  let _u3 = sh_wb(d, 3, 114) in
  let _u4 = sh_wb(d, 4, 47) in
  let _u5 = sh_wb(d, 5, 108) in
  let _u6 = sh_wb(d, 6, 111) in
  let _u7 = sh_wb(d, 7, 103) in
  let _u8 = sh_wb(d, 8, 47) in
  let _u9 = sh_wb(d, 9, 111) in
  let _u10 = sh_wb(d, 10, 112) in
  let _u11 = sh_wb(d, 11, 115) in
  let _u12 = sh_wb(d, 12, 47) in
  let _u13 = sh_wb(d, 13, 115) in
  let _u14 = sh_wb(d, 14, 101) in
  let _u15 = sh_wb(d, 15, 114) in
  let _u16 = sh_wb(d, 16, 118) in
  let _u17 = sh_wb(d, 17, 101) in
  let _u18 = sh_wb(d, 18, 114) in
  let _u19 = sh_wb(d, 19, 45) in
  let _u20 = sh_wb(d, 20, 115) in
  let _u21 = sh_wb(d, 21, 116) in
  let _u22 = sh_wb(d, 22, 111) in
  let _u23 = sh_wb(d, 23, 114) in
  let _u24 = sh_wb(d, 24, 97) in
  let _u25 = sh_wb(d, 25, 103) in
  let _u26 = sh_wb(d, 26, 101) in
  let _u27 = sh_wb(d, 27, 45) in
  let _u28 = sh_wb(d, 28, 103) in
  let _u29 = sh_wb(d, 29, 99) in
  let _u30 = sh_wb(d, 30, 47) in
  let _u31 = sh_wb(d, 31, 99) in
  let _u32 = sh_wb(d, 32, 114) in
  let _u33 = sh_wb(d, 33, 105) in
  let _u34 = sh_wb(d, 34, 116) in
  let _u35 = sh_wb(d, 35, 105) in
  let _u36 = sh_wb(d, 36, 99) in
  let _u37 = sh_wb(d, 37, 97) in
  let _u38 = sh_wb(d, 38, 108) in
  let _u39 = sh_wb(d, 39, 45) in
  let _u40 = sh_wb(d, 40, 103) in
  let _u41 = sh_wb(d, 41, 105) in
  let _u42 = sh_wb(d, 42, 116) in
  let _u43 = sh_wb(d, 43, 104) in
  let _u44 = sh_wb(d, 44, 117) in
  let _u45 = sh_wb(d, 45, 98) in
  let _u46 = sh_wb(d, 46, 46) in
  let _u47 = sh_wb(d, 47, 108) in
  let _u48 = sh_wb(d, 48, 111) in
  let _u49 = sh_wb(d, 49, 103) in
  let _u50 = sh_wb(d, 50, 0) in
  50 + ((_u0 + _u1 + _u2 + _u3 + _u4 + _u5 + _u6 + _u7 + _u8 + _u9 + _u10 + _u11 + _u12 + _u13 + _u14 + _u15 + _u16 + _u17 + _u18 + _u19 + _u20 + _u21 + _u22 + _u23 + _u24 + _u25 + _u26 + _u27 + _u28 + _u29 + _u30 + _u31 + _u32 + _u33 + _u34 + _u35 + _u36 + _u37 + _u38 + _u39 + _u40 + _u41 + _u42 + _u43 + _u44 + _u45 + _u46 + _u47 + _u48 + _u49 + _u50) & 0);

effect(openat, read, write, close, mmap)
/// Parses --critical-github-preflight reusing sh_dgc_cli_step and sh_dgc_run (fail-closed rc=64).
fn sh_cgb_cli(mem:int, argc:int) -> int =
  let _u1 = sh_cgb_lit_def_scr(mem + 960000) in
  let _u2 = sh_dgc_lit_def_pol(mem + 961024) in
  let _u3 = sh_cgb_lit_def_log(mem + 962048) in
  let _u4 = sh_dgc_lit_def_lck(mem + 968192) in
  let acc = iterate(sh_dgc_cli_step, 16, 2, mem, argc) in
  (((acc >> 32) & 1) == 1 || (acc & 65535) < argc) ? sh_rc_bad_args() : (sh_dgc_run(mem) + ((_u1 + _u2 + _u3 + _u4) & 0));

effect(mmap, write)
/// Runs 6 offline self-tests for --critical-github-preflight reusing sh_dgc_fmt_line.
fn sh_cgb_selftest(mem:int) -> int =
  let b = mem + 967168 in
  let _u1 = sh_cgb_lit_def_scr(b) in
  let c1 = sh_oph_path_safe(b, 56) == 1 ? 1 : 0 in
  let _u2 = sh_cgb_lit_def_log(b) in
  let c2 = sh_oph_path_safe(b, 50) == 1 ? 1 : 0 in
  let _w0 = sh_wb(b, 0, 47) in let _w1 = sh_wb(b, 1, 116) in let _w2 = sh_wb(b, 2, 109) in let _w3 = sh_wb(b, 3, 112) in
  let _w4 = sh_wb(b, 4, 47) in let _w5 = sh_wb(b, 5, 46) in let _w6 = sh_wb(b, 6, 46) in let _w7 = sh_wb(b, 7, 47) in let _w8 = sh_wb(b, 8, 97) in
  let c3 = sh_oph_path_safe(b, 9) == 0 ? 1 : 0 in
  let d0 = mem + 964352 in
  let p0 = mem + 964384 in
  let l0 = mem + 964416 in
  let _s1 = sh_set(d0, 0, 1) in let _s2 = sh_set(d0, 8, 113186) in
  let _s3 = sh_set(p0, 0, 1) in let _s4 = sh_set(p0, 8, 22657) in
  let _s5 = sh_set(l0, 0, 1) in let _s6 = sh_set(l0, 8, 230702) in
  let _s7 = sh_set(l0, 16, 1) in let _s8 = sh_set(l0, 24, 8898) in
  let out = mem + 965120 in
  let fnl = sh_dgc_fmt_line(out, b, d0, p0, l0) in
  let c4 = (fnl > 80 && sh_cb(out, 0) == 71 && sh_cb(out, fnl - 1) == 10) ? 1 : 0 in
  let c5 = sh_cgb_is_flag(b, 3) == 0 ? 1 : 0 in
  let c6 = sh_cgb_is_selftest_flag(b, 3) == 0 ? 1 : 0 in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1) ? 1 : 0 in
  ok == 1 ? (let uw = sys_write(1, "GS_CRITICAL_GITHUB_PREFLIGHT_SELFTEST=PASS cases=6/6\n", 53) in uw & 0) :
            (let uw = sys_write(2, "GS_CRITICAL_GITHUB_PREFLIGHT_SELFTEST=FAIL\n", 43) in 2 + (uw & 0));

fn sh_emit_usage(fd:int, rc:int) -> int =
  let u = sys_write(fd, "Usage: gs_subs_health.elf [--selftest | --help | --healthcheck [--dry-run] | --healthcheck-selftest | --recovery-retention [--dry-run] [--check-dir <dir>] | --recovery-retention-selftest | --recovery-canary [--dry-run] [--key <p>] [--lock <p>] | --recovery-canary-selftest | --file <payload_file> [--min-uris <n>] | <payload_file> [min_uris]]
", 343) in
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
    sh_rr_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_rr_selftest(mem) : sh_rr_bad_args()) :
    sh_rc_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_rc_selftest(mem) : sh_rc_bad_args()) :
    sh_tp_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_tp_selftest(mem) : sh_rc_bad_args()) :
    sh_rpc_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_rpc_selftest(mem) : sh_rc_bad_args()) :
    sh_sv_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_sv_selftest(mem) : sh_rc_bad_args()) :
    sh_vh_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_vh_selftest(mem) : sh_rc_bad_args()) :
    sh_gwc_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_gwc_selftest(mem) : sh_rc_bad_args()) :
    sh_so_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_so_selftest(mem) : sh_rc_bad_args()) :
    sh_hc2_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_hc2_selftest(mem) : sh_rc_bad_args()) :
    sh_mch_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_mch_selftest(mem) : sh_rc_bad_args()) :
    sh_prd_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_prd_selftest(mem) : sh_rc_bad_args()) :
    sh_dgc_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_dgc_selftest(mem) : sh_rc_bad_args()) :
    sh_sgc_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_sgc_selftest(mem) : sh_rc_bad_args()) :
    sh_wgc_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_wgc_selftest(mem) : sh_rc_bad_args()) :
    sh_cgb_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_cgb_selftest(mem) : sh_rc_bad_args()) :
    sh_pr_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_pr_selftest(mem) : sh_rc_bad_args()) :
    sh_sr_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_sr_selftest(mem) : sh_rc_bad_args()) :
    sh_te_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_te_selftest(mem) : sh_rc_bad_args()) :
    sh_sv_is_flag(mem, alen) == 1 ? sh_sv_cli(mem, argc) :
    sh_vh_is_flag(mem, alen) == 1 ? sh_vh_cli(mem, argc) :
    sh_gwc_is_flag(mem, alen) == 1 ? sh_gwc_cli(mem, argc) :
    sh_so_is_flag(mem, alen) == 1 ? sh_so_cli(mem, argc) :
    sh_hc2_is_flag(mem, alen) == 1 ? sh_hc2_cli(mem, argc) :
    sh_mch_is_flag(mem, alen) == 1 ? sh_mch_cli(mem, argc) :
    sh_prd_is_flag(mem, alen) == 1 ? sh_prd_cli(mem, argc) :
    sh_dgc_is_flag(mem, alen) == 1 ? sh_dgc_cli(mem, argc) :
    sh_sgc_is_flag(mem, alen) == 1 ? sh_sgc_cli(mem, argc) :
    sh_wgc_is_flag(mem, alen) == 1 ? sh_wgc_cli(mem, argc) :
    sh_cgb_is_flag(mem, alen) == 1 ? sh_cgb_cli(mem, argc) :
    sh_pr_is_flag(mem, alen) == 1 ? sh_pr_cli(mem, argc) :
    sh_sr_is_flag(mem, alen) == 1 ? sh_sr_cli(mem, argc) :
    sh_te_is_flag(mem, alen) == 1 ? sh_te_cli(mem, argc) :
    sh_rpc_is_flag(mem, alen) == 1 ? sh_rpc_cli(mem, argc) :
    sh_tp_is_flag(mem, alen) == 1 ? sh_tp_cli(mem, argc) :
    sh_oph_is_selftest_flag(mem, alen) == 1 ? (argc == 2 ? sh_oph_selftest(mem) : sh_rc_bad_args()) :
    sh_oph_is_flag(mem, alen) == 1 ? sh_oph_cli(mem, argc) :
    sh_rc_is_flag(mem, alen) == 1 ? sh_rc_cli(mem, argc) :
    sh_rr_is_flag(mem, alen) == 1 ? sh_rr_cli(mem, argc) :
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
