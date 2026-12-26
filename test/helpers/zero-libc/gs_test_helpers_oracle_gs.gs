// Pure-GS zero-libc oracle & validation core for the last 3 non-suite .mjs files in test/ (C-FREEZE: zero C):
//   - test/fixtures/native-http-date.mjs (calendar/leap-year validity, Retry-After delta clamp, 2-digit year pivot)
//   - test/helpers/raster-png-decode-elf.mjs (outputDepth 8/16, maximumMemoryBytes bounds, RGBA size check)
//   - test/helpers/mcp-elf-client.mjs (timeout bounds, env value safety guard)
//
// Non-recursive Frame ABI v1:
//   --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//   mode=0: http_date_valid(year, month, day, hour, min, sec)
//     -> out[0]=0, out[1]=1 valid / 0 invalid
//   mode=1: http_retry_after_ms(seconds, max_ms)
//     -> out[0]=rc(0 ok, 2 bad_sec, 3 bad_max), out[1]=clamped_ms
//   mode=2: http_year_pivot(yy, now_year)
//     -> out[0]=0 ok / 1 bad_args, out[1]=resolved_year
//   mode=3: png_decode_budget(w, h, depth, max_mem_kib)
//     -> out[0]=rc(0 ok, 1 bad_depth, 2 bad_dims, 3 bad_max, 4 oom), out[1]=est_bytes
//   mode=4: mcp_timeout_valid(timeout_ms)
//     -> out[0]=0, out[1]=1 valid (1..600000) / 0 invalid
//   mode=5: mcp_env_pair_safe(b0, b1)
//     -> out[0]=0, out[1]=1 safe / 0 rejected ("()" shellshock prefix: 40, 41)
//   mode=6: selftest() -> out[0]=0 if 10/10 PASS else 1, out[1]=passed

fn th_res2(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn th_is_leap(y: int) -> int =
  ((y % 4 == 0 && y % 100 != 0) || (y % 400 == 0)) ? 1 : 0;

fn th_dim(y: int, m: int) -> int =
  m == 2 ? (th_is_leap(y) == 1 ? 29 : 28) :
  ((m == 4 || m == 6 || m == 9 || m == 11) ? 30 : 31);

fn th_date_ok(y: int, m: int, d: int, hh: int, mm: int, ss: int) -> int =
  (y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= th_dim(y, m) &&
   hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59) ? 1 : 0;

fn th_retry_ms(sec: int, max_ms: int) -> int =
  let max_sec = max_ms / 1000 in
  sec > max_sec ? max_ms :
  (let ms = sec * 1000 in ms > max_ms ? max_ms : ms);

fn th_year_pivot(yy: int, now_y: int) -> int =
  let base = (now_y / 100) * 100 + yy in
  base > now_y + 50 ? base - 100 :
  (base <= now_y - 50 ? base + 100 : base);

fn th_png_bytes(w: int, h: int, depth: int) -> int =
  w * h * 4 * (depth == 16 ? 2 : 1);

fn th_timeout_ok(ms: int) -> int =
  (ms >= 1 && ms <= 600000) ? 1 : 0;

fn th_env_safe(b0: int, b1: int) -> int =
  (b0 == 40 && b1 == 41) ? 0 : 1;

fn gs_test_helpers_oracle_gs(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    th_res2(buf, 0, th_date_ok(
      ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
      ints_get(buf, 4, -1), ints_get(buf, 5, -1), ints_get(buf, 6, -1))) :
  (mode == 1 ?
    (let sec = ints_get(buf, 1, -1) in
     let max_ms = ints_get(buf, 2, -1) in
     max_ms < 0 ? th_res2(buf, 3, 0) :
     (sec < 0 ? th_res2(buf, 2, 0) :
      th_res2(buf, 0, th_retry_ms(sec, max_ms)))) :
  (mode == 2 ?
    (let yy = ints_get(buf, 1, -1) in
     let ny = ints_get(buf, 2, 0) in
     (yy < 0 || yy > 99 || ny < 1900) ? th_res2(buf, 1, 0) :
     th_res2(buf, 0, th_year_pivot(yy, ny))) :
  (mode == 3 ?
    (let w = ints_get(buf, 1, 0) in
     let h = ints_get(buf, 2, 0) in
     let depth = ints_get(buf, 3, 0) in
     let max_kib = ints_get(buf, 4, 0) in
     (depth != 8 && depth != 16) ? th_res2(buf, 1, 0) :
     ((w <= 0 || h <= 0) ? th_res2(buf, 2, 0) :
      ((max_kib < 64 || max_kib > 4194304) ? th_res2(buf, 3, 0) :
       (let est = th_png_bytes(w, h, depth) in
        est > max_kib * 1024 ? th_res2(buf, 4, est) :
        th_res2(buf, 0, est))))) :
  (mode == 4 ?
    th_res2(buf, 0, th_timeout_ok(ints_get(buf, 1, 0))) :
  (mode == 5 ?
    th_res2(buf, 0, th_env_safe(ints_get(buf, 1, 0), ints_get(buf, 2, 0))) :
  (mode == 6 ?
    (let t1 = (th_date_ok(2026, 12, 20, 12, 34, 56) == 1) ? 1 : 0 in
     let t2 = (th_date_ok(1994, 2, 31, 8, 49, 37) == 0) ? 1 : 0 in
     let t3 = (th_date_ok(2016, 12, 31, 23, 59, 60) == 0) ? 1 : 0 in
     let t4 = (th_date_ok(1899, 12, 31, 0, 0, 0) == 0) ? 1 : 0 in
     let t5 = (th_retry_ms(42, 60000) == 42000 && th_retry_ms(99, 60000) == 60000) ? 1 : 0 in
     let t6 = (th_year_pivot(99, 2050) == 2099 && th_year_pivot(0, 2050) == 2100) ? 1 : 0 in
     let t7 = (th_png_bytes(16, 16, 8) == 1024 && th_png_bytes(16, 16, 16) == 2048) ? 1 : 0 in
     let t8 = (th_timeout_ok(120000) == 1 && th_timeout_ok(0) == 0) ? 1 : 0 in
     let t9 = (th_env_safe(40, 41) == 0 && th_env_safe(47, 117) == 1) ? 1 : 0 in
     let t10 = (th_is_leap(2024) == 1 && th_is_leap(1900) == 0 && th_is_leap(2000) == 1) ? 1 : 0 in
     let p = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 in
     th_res2(buf, p == 10 ? 0 : 1, p)) :
  th_res2(buf, 2, -1)))))));
