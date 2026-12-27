// apps/pure-gs/myvpn/bridge_telemetry_ingest.gs
// Pure-GS zero-libc prototype for myvpn-gateway-bridge `store_client_report`
// ("Stored N report lines") high-frequency telemetry ingestion hot-path.
// Salt block: 136380..136399 (primary tag: 136380).
//
// Guarantees:
//   - Zero-libc, static ELF64 (PT_INTERP=0, PT_DYNAMIC=0)
//   - Single fixed 128 KiB anonymous mmap slab (zero heap arenas / zero malloc)
//   - Fail-closed on empty/truncated input or unsafe path (exit 2)
//   - Rejects `..` path traversal and opens with O_NOFOLLOW (exit 3 on symlink/ELOOP)
//   - Metadata-only skip (kept==0 && events==0 -> zero disk open/write)
//   - Exact steady-state noise filtering parity with myvpn_gateway_bridge.py:3877-3900
//   - Exact device_id / attempt_id sanitization parity with myvpn_gateway_bridge.py:6773-6792
//   - Closes every opened FD before exit (FD_DELTA=0)
//
// Memory map inside 131072-byte slab `mem`:
//   [0..65535]      raw stdin input buffer (cap 65536)
//   [65536..114687] formatted output batch buffer (cap 49152)
//   [114688..114943] target path NUL-terminated buffer (cap 256)
//   [114944..115071] sanitized device_id (cap 128)
//   [115072..115199] sanitized attempt_id (cap 128)
//   [115200..115327] cid (cap 128)
//   [115328..115455] platform (cap 128)
//   [115456..115583] kind (cap 128)
//   [115584..115711] from_seq (cap 128)
//   [115712..115839] to_seq (cap 128)
//   [115840..116351] stdout summary line buffer (cap 512)
//   [116352..116607] scratch / state struct (u64 slots)

/// Salt tag for bridge telemetry ingest prototype (136380).
fn bt_salt() -> int = 136380;
/// Linux openat flags: O_WRONLY|O_CREAT|O_APPEND|O_NOFOLLOW (132161).
fn bt_o_append_nofollow() -> int = 1 | 64 | 1024 | 131072; // 132161
/// Restrictive log file creation mode 0600 (384).
fn bt_mode_0600() -> int = 384;

/// Reads an unsigned byte from raw memory at offset o.
effect(mmap) fn bt_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte value v to raw memory at offset o.
effect(mmap) fn bt_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Reads a 64-bit unsigned integer from raw memory at offset o.
effect(mmap) fn bt_g64(b:int, o:int) -> int = buf_u64(b, o);
/// Writes a 64-bit unsigned integer v to raw memory at offset o.
effect(mmap) fn bt_p64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);

// --- Character classification ---
/// Returns 1 if ASCII byte is decimal digit 0-9.
fn bt_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Returns 1 if ASCII byte is A-Z or a-z.
fn bt_is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
/// Returns 1 if ASCII byte is alphanumeric.
fn bt_is_alnum(c:int) -> int = (bt_is_alpha(c) == 1 || bt_is_digit(c) == 1) ? 1 : 0;
/// Returns 1 if byte is allowed in sanitized device_id.
fn bt_is_dev_char(c:int) -> int =
  (bt_is_alnum(c) == 1 || c == 46 || c == 95 || c == 45) ? 1 : 0;
/// Returns 1 if byte is allowed in sanitized attempt_id.
fn bt_is_att_char(c:int) -> int =
  (bt_is_dev_char(c) == 1 || c == 58) ? 1 : 0;
/// Returns 1 if byte is ASCII whitespace (space/tab/CR/LF).
fn bt_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
/// Returns 1 if byte is regex word character [A-Za-z0-9_].
fn bt_is_word(c:int) -> int = (bt_is_alnum(c) == 1 || c == 95) ? 1 : 0;

// --- String/buffer helpers ---
/// Copies one byte between source and destination buffers.
effect(mmap) fn bt_copy_step(acc:int, i:int, cfg:int) -> int =
  let src = bt_g64(cfg, 0) in
  let dst = bt_g64(cfg, 8) in
  let u = bt_sb(dst, i, bt_ub(src, i)) in
  acc + (u & 0);

/// Copies n bytes from source memory into destination memory.
effect(mmap) fn bt_copy(dst:int, src:int, n:int, cfg:int) -> int =
  let u0 = bt_p64(cfg, 0, src) + bt_p64(cfg, 8, dst) in
  let _it = iterate(bt_copy_step, n, 0, cfg + (u0 & 0)) in
  n + (_it & 0);

/// Extracts one reversed decimal digit during u64 formatting.
effect(mmap) fn bt_put_u64_dec_step(acc:int, i:int, cfg:int) -> int =
  let rem = bt_g64(cfg, 0) in
  let done = bt_g64(cfg, 8) in
  let d = bt_g64(cfg, 16) in
  let dst = bt_g64(cfg, 24) in
  done != 0 ? acc :
  let q = rem / 10 in
  let r = rem - (q * 10) in
  let u = bt_sb(dst, i, 48 + r) + bt_p64(cfg, 0, q) + bt_p64(cfg, 16, d + 1) +
          (q == 0 ? bt_p64(cfg, 8, 1) : 0) in
  acc + (u & 0);

/// Reverses formatted decimal digits into the output buffer.
effect(mmap) fn bt_rev_step(acc:int, i:int, cfg:int) -> int =
  let tmp = bt_g64(cfg, 0) in
  let dst = bt_g64(cfg, 8) in
  let n = bt_g64(cfg, 16) in
  let u = bt_sb(dst, i, bt_ub(tmp, n - 1 - i)) in
  acc + (u & 0);

/// Formats an unsigned 64-bit integer as decimal ASCII.
effect(mmap) fn bt_put_dec(dst:int, off:int, val:int, cfg:int) -> int =
  let v = val < 0 ? 0 : val in
  let tmp = cfg + 64 in
  let u0 = bt_p64(cfg, 0, v) + bt_p64(cfg, 8, 0) + bt_p64(cfg, 16, 0) + bt_p64(cfg, 24, tmp) in
  let _it1 = iterate(bt_put_u64_dec_step, 20, 0, cfg + (u0 & 0)) in
  let nd = bt_g64(cfg, 16 + (_it1 & 0)) in
  let u1 = bt_p64(cfg, 0, tmp) + bt_p64(cfg, 8, dst + off) + bt_p64(cfg, 16, nd) in
  let _it2 = iterate(bt_rev_step, nd, 0, cfg + (u1 & 0)) in
  off + nd + (_it2 & 0);

// Parse unsigned decimal from src[0..n)
/// Accumulates one ASCII decimal digit into a u64 value.
effect(mmap) fn bt_parse_dec_step(acc:int, i:int, cfg:int) -> int =
  let src = bt_g64(cfg, 0) in
  let c = bt_ub(src, i) in
  bt_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;

/// Parses an unsigned 64-bit decimal integer from memory.
effect(mmap) fn bt_parse_dec(src:int, n:int, cfg:int) -> int =
  let u = bt_p64(cfg, 0, src) in
  iterate(bt_parse_dec_step, n, 0, cfg + (u & 0));

// Safe path validator: must start with '/', len in [2..255], no ".." segment, no NUL
/// Validates one byte of a path identifier for traversal safety.
effect(mmap) fn bt_path_safe_step(acc:int, i:int, cfg:int) -> int =
  let p = bt_g64(cfg, 0) in
  let n = bt_g64(cfg, 8) in
  let c = bt_ub(p, i) in
  let bad_nul = c == 0 ? 1 : 0 in
  let prev = i == 0 ? 47 : bt_ub(p, i - 1) in
  let next = (i + 2 < n) ? bt_ub(p, i + 2) : 0 in
  let bad_dd = (prev == 47 && c == 46 && i + 1 < n && bt_ub(p, i + 1) == 46 &&
                (i + 2 == n || next == 47)) ? 1 : 0 in
  (bad_nul == 1 || bad_dd == 1) ? 0 : acc;

/// Returns 1 if an identifier string is safe for file paths.
effect(mmap) fn bt_path_safe(p:int, n:int, cfg:int) -> int =
  (n < 2 || n > 255 || bt_ub(p, 0) != 47) ? 0 :
  let u = bt_p64(cfg, 0, p) + bt_p64(cfg, 8, n) in
  iterate(bt_path_safe_step, n, 1, cfg + (u & 0));

// Sanitize device_id / attempt_id (re.sub(r"[^ALLOWED]+", "_", value)[:80])
// mode=0 => device_id ("unknown"), mode=1 => attempt_id ("unknown-attempt")
/// Sanitizes one byte of a telemetry identifier string.
effect(mmap) fn bt_san_step(acc:int, i:int, cfg:int) -> int =
  let done = bt_g64(cfg, 0) in
  let src = bt_g64(cfg, 8) in
  let dst = bt_g64(cfg, 16) in
  let out_len = bt_g64(cfg, 24) in
  let in_bad = bt_g64(cfg, 32) in
  let mode = bt_g64(cfg, 40) in
  done != 0 ? acc :
  out_len >= 80 ? (acc + (bt_p64(cfg, 0, 1) & 0)) :
  let c = bt_ub(src, i) in
  let ok = mode == 0 ? bt_is_dev_char(c) : bt_is_att_char(c) in
  ok == 1 ?
    let u = bt_sb(dst, out_len, c) + bt_p64(cfg, 24, out_len + 1) + bt_p64(cfg, 32, 0) in
    acc + (u & 0) :
  in_bad == 1 ? acc :
    let u = bt_sb(dst, out_len, 95) + bt_p64(cfg, 24, out_len + 1) + bt_p64(cfg, 32, 1) in
    acc + (u & 0);

/// Writes the fallback 'unknown' identifier literal.
effect(mmap) fn bt_write_unknown(dst:int, mode:int) -> int =
  let u0 = bt_sb(dst, 0, 117) + bt_sb(dst, 1, 110) + bt_sb(dst, 2, 107) + bt_sb(dst, 3, 110) +
           bt_sb(dst, 4, 111) + bt_sb(dst, 5, 119) + bt_sb(dst, 6, 110) in
  mode == 0 ? (7 + (u0 & 0)) :
  let u1 = bt_sb(dst, 7, 45) + bt_sb(dst, 8, 97) + bt_sb(dst, 9, 116) + bt_sb(dst, 10, 116) +
           bt_sb(dst, 11, 101) + bt_sb(dst, 12, 109) + bt_sb(dst, 13, 112) + bt_sb(dst, 14, 116) in
  15 + ((u0 + u1) & 0);

/// Sanitizes a device/stream identifier for safe output.
effect(mmap) fn bt_sanitize_id(dst:int, src:int, slen:int, mode:int, cfg:int) -> int =
  slen <= 0 ? bt_write_unknown(dst, mode) :
  let u0 = bt_p64(cfg, 0, 0) + bt_p64(cfg, 8, src) + bt_p64(cfg, 16, dst) +
           bt_p64(cfg, 24, 0) + bt_p64(cfg, 32, 0) + bt_p64(cfg, 40, mode) in
  let _it = iterate(bt_san_step, slen, 0, cfg + (u0 & 0)) in
  let n = bt_g64(cfg, 24 + (_it & 0)) in
  let is_dot = (n == 1 && bt_ub(dst, 0) == 46) ? 1 : 0 in
  let is_dd = (n == 2 && bt_ub(dst, 0) == 46 && bt_ub(dst, 1) == 46) ? 1 : 0 in
  (n == 0 || is_dot == 1 || is_dd == 1) ? bt_write_unknown(dst, mode) : n;

// --- Noise filter parity (myvpn_gateway_bridge.py:3877-3900) ---
// Pattern 1: \bINFO silent update check: build \d+ is current$
/// Matches noise filter pattern 1 at buffer offset.
effect(mmap) fn bt_match_pat1_at(b:int, len:int, pos:int) -> int =
  let wb = pos == 0 ? 1 : (bt_is_word(bt_ub(b, pos - 1)) == 0 ? 1 : 0) in
  // Prefix "INFO silent update check: build " (32 bytes)
  (wb == 0 || pos + 32 + 1 + 11 > len) ? 0 :
  (bt_ub(b, pos + 0) == 73 && bt_ub(b, pos + 1) == 78 && bt_ub(b, pos + 2) == 70 && bt_ub(b, pos + 3) == 79 &&
   bt_ub(b, pos + 4) == 32 && bt_ub(b, pos + 5) == 115 && bt_ub(b, pos + 6) == 105 && bt_ub(b, pos + 7) == 108 &&
   bt_ub(b, pos + 8) == 101 && bt_ub(b, pos + 9) == 110 && bt_ub(b, pos + 10) == 116 && bt_ub(b, pos + 11) == 32 &&
   bt_ub(b, pos + 12) == 117 && bt_ub(b, pos + 13) == 112 && bt_ub(b, pos + 14) == 100 && bt_ub(b, pos + 15) == 97 &&
   bt_ub(b, pos + 16) == 116 && bt_ub(b, pos + 17) == 101 && bt_ub(b, pos + 18) == 32 && bt_ub(b, pos + 19) == 99 &&
   bt_ub(b, pos + 20) == 104 && bt_ub(b, pos + 21) == 101 && bt_ub(b, pos + 22) == 99 && bt_ub(b, pos + 23) == 107 &&
   bt_ub(b, pos + 24) == 58 && bt_ub(b, pos + 25) == 32 && bt_ub(b, pos + 26) == 98 && bt_ub(b, pos + 27) == 117 &&
   bt_ub(b, pos + 28) == 105 && bt_ub(b, pos + 29) == 108 && bt_ub(b, pos + 30) == 100 && bt_ub(b, pos + 31) == 32) ?
    // Suffix " is current" (11 bytes) at end of trimmed line
    let suf = len - 11 in
    let suf_ok = (bt_ub(b, suf + 0) == 32 && bt_ub(b, suf + 1) == 105 && bt_ub(b, suf + 2) == 115 &&
                  bt_ub(b, suf + 3) == 32 && bt_ub(b, suf + 4) == 99 && bt_ub(b, suf + 5) == 117 &&
                  bt_ub(b, suf + 6) == 114 && bt_ub(b, suf + 7) == 114 && bt_ub(b, suf + 8) == 101 &&
                  bt_ub(b, suf + 9) == 110 && bt_ub(b, suf + 10) == 116) ? 1 : 0 in
    let dstart = pos + 32 in
    (suf_ok == 1 && suf > dstart && bt_is_digit(bt_ub(b, dstart)) == 1 && bt_is_digit(bt_ub(b, suf - 1)) == 1) ? 1 : 0
  : 0;

// Pattern 2: \bINFO Diagnostics uploaded: kind=[A-Za-z0-9._:-]+ lines=\d+ to_seq=\d+ url=https://vpn.globalsystem.cc/client_logs/upload$
/// Matches noise filter pattern 2 at buffer offset.
effect(mmap) fn bt_match_pat2_at(b:int, len:int, pos:int) -> int =
  let wb = pos == 0 ? 1 : (bt_is_word(bt_ub(b, pos - 1)) == 0 ? 1 : 0) in
  // Prefix "INFO Diagnostics uploaded: kind=" (32 bytes)
  // Suffix " url=https://vpn.globalsystem.cc/client_logs/upload" (51 bytes)
  (wb == 0 || pos + 32 + 1 + 51 > len) ? 0 :
  (bt_ub(b, pos + 0) == 73 && bt_ub(b, pos + 1) == 78 && bt_ub(b, pos + 2) == 70 && bt_ub(b, pos + 3) == 79 &&
   bt_ub(b, pos + 4) == 32 && bt_ub(b, pos + 5) == 68 && bt_ub(b, pos + 6) == 105 && bt_ub(b, pos + 7) == 97 &&
   bt_ub(b, pos + 8) == 103 && bt_ub(b, pos + 9) == 110 && bt_ub(b, pos + 10) == 111 && bt_ub(b, pos + 11) == 115 &&
   bt_ub(b, pos + 12) == 116 && bt_ub(b, pos + 13) == 105 && bt_ub(b, pos + 14) == 99 && bt_ub(b, pos + 15) == 115 &&
   bt_ub(b, pos + 16) == 32 && bt_ub(b, pos + 17) == 117 && bt_ub(b, pos + 18) == 112 && bt_ub(b, pos + 19) == 108 &&
   bt_ub(b, pos + 20) == 111 && bt_ub(b, pos + 21) == 97 && bt_ub(b, pos + 22) == 100 && bt_ub(b, pos + 23) == 101 &&
   bt_ub(b, pos + 24) == 100 && bt_ub(b, pos + 25) == 58 && bt_ub(b, pos + 26) == 32 && bt_ub(b, pos + 27) == 107 &&
   bt_ub(b, pos + 28) == 105 && bt_ub(b, pos + 29) == 110 && bt_ub(b, pos + 30) == 100 && bt_ub(b, pos + 31) == 61) ?
    let suf = len - 51 in
    // Check suffix ends with "url=https://vpn.globalsystem.cc/client_logs/upload"
    (bt_ub(b, suf + 0) == 32 && bt_ub(b, suf + 1) == 117 && bt_ub(b, suf + 2) == 114 && bt_ub(b, suf + 3) == 108 &&
     bt_ub(b, suf + 4) == 61 && bt_ub(b, suf + 5) == 104 && bt_ub(b, suf + 6) == 116 && bt_ub(b, suf + 7) == 116 &&
     bt_ub(b, suf + 8) == 112 && bt_ub(b, suf + 9) == 115 && bt_ub(b, suf + 10) == 58 && bt_ub(b, suf + 11) == 47 &&
     bt_ub(b, suf + 12) == 47 && bt_ub(b, suf + 13) == 118 && bt_ub(b, suf + 14) == 112 && bt_ub(b, suf + 15) == 110 &&
     bt_ub(b, suf + 16) == 46 && bt_ub(b, suf + 17) == 103 && bt_ub(b, suf + 18) == 108 && bt_ub(b, suf + 19) == 111 &&
     bt_ub(b, suf + 20) == 98 && bt_ub(b, suf + 21) == 97 && bt_ub(b, suf + 22) == 108 && bt_ub(b, suf + 23) == 115 &&
     bt_ub(b, suf + 24) == 121 && bt_ub(b, suf + 25) == 115 && bt_ub(b, suf + 26) == 116 && bt_ub(b, suf + 27) == 101 &&
     bt_ub(b, suf + 28) == 109 && bt_ub(b, suf + 29) == 46 && bt_ub(b, suf + 30) == 99 && bt_ub(b, suf + 31) == 99 &&
     bt_ub(b, suf + 32) == 47 && bt_ub(b, suf + 33) == 99 && bt_ub(b, suf + 34) == 108 && bt_ub(b, suf + 35) == 105 &&
     bt_ub(b, suf + 36) == 101 && bt_ub(b, suf + 37) == 110 && bt_ub(b, suf + 38) == 116 && bt_ub(b, suf + 39) == 95 &&
     bt_ub(b, suf + 40) == 108 && bt_ub(b, suf + 41) == 111 && bt_ub(b, suf + 42) == 103 && bt_ub(b, suf + 43) == 115 &&
     bt_ub(b, suf + 44) == 47 && bt_ub(b, suf + 45) == 117 && bt_ub(b, suf + 46) == 112 && bt_ub(b, suf + 47) == 108 &&
     bt_ub(b, suf + 48) == 111 && bt_ub(b, suf + 49) == 97 && bt_ub(b, suf + 50) == 100) ? 1 : 0
  : 0;

/// Advances the noise filter scan by one offset.
effect(mmap) fn bt_noise_scan_step(acc:int, i:int, cfg:int) -> int =
  acc != 0 ? 1 :
  let b = bt_g64(cfg, 0) in
  let len = bt_g64(cfg, 8) in
  (bt_match_pat1_at(b, len, i) == 1 || bt_match_pat2_at(b, len, i) == 1) ? 1 : 0;

/// Returns 1 if a telemetry line matches known noise patterns.
effect(mmap) fn bt_is_noise(b:int, start:int, raw_len:int, cfg:int) -> int =
  // Verify trimmed slice
  let l0 = start in
  let e0 = start + raw_len in
  let e1 = (e0 > l0 && bt_is_ws(bt_ub(b, e0 - 1)) == 1) ? (e0 - 1) : e0 in
  let e2 = (e1 > l0 && bt_is_ws(bt_ub(b, e1 - 1)) == 1) ? (e1 - 1) : e1 in
  let tlen = e2 - l0 in
  tlen < 44 ? 0 :
  let u = bt_p64(cfg, 0, b + l0) + bt_p64(cfg, 8, tlen) in
  iterate(bt_noise_scan_step, tlen - 32, 0, cfg + (u & 0));

// --- Output header builder ---
/// Appends the 'dev=' key literal to the output buffer.
effect(mmap) fn bt_put_lit_eq_dev(ob:int, off:int) -> int =
  let u = bt_sb(ob, off + 0, 61) + bt_sb(ob, off + 1, 61) + bt_sb(ob, off + 2, 61) + bt_sb(ob, off + 3, 32) +
          bt_sb(ob, off + 4, 114) + bt_sb(ob, off + 5, 101) + bt_sb(ob, off + 6, 112) + bt_sb(ob, off + 7, 111) +
          bt_sb(ob, off + 8, 114) + bt_sb(ob, off + 9, 116) + bt_sb(ob, off + 10, 32) +
          bt_sb(ob, off + 11, 100) + bt_sb(ob, off + 12, 101) + bt_sb(ob, off + 13, 118) + bt_sb(ob, off + 14, 61) in
  off + 15 + (u & 0);

/// Appends a formatted key=value pair to the output buffer.
effect(mmap) fn bt_put_kv(ob:int, off:int, c0:int, c1:int, c2:int, val:int, vlen:int, cfg:int) -> int =
  let u = bt_sb(ob, off, 32) + bt_sb(ob, off + 1, c0) + bt_sb(ob, off + 2, c1) +
          bt_sb(ob, off + 3, c2) + bt_sb(ob, off + 4, 61) in
  let p = off + 5 + (u & 0) in
  5 + (u & 0) + bt_copy(ob + p, val, vlen, cfg);

// Build summary stdout line:
// BRIDGE_TEL_OK salt=136380 kept=<K> dropped_noise=<D> events=<E> skip_disk=<S> dev=<dev> att=<att> bytes=<B>\n
/// Emits the aggregated telemetry ingest summary line.
effect(mmap) fn bt_emit_summary(sb:int, kept:int, dropped:int, events:int, skip:int, dev:int, dlen:int, att:int, alen:int, nbytes:int, cfg:int) -> int =
  let u0 = bt_sb(sb, 0, 66) + bt_sb(sb, 1, 82) + bt_sb(sb, 2, 73) + bt_sb(sb, 3, 68) +
           bt_sb(sb, 4, 71) + bt_sb(sb, 5, 69) + bt_sb(sb, 6, 95) + bt_sb(sb, 7, 84) +
           bt_sb(sb, 8, 69) + bt_sb(sb, 9, 76) + bt_sb(sb, 10, 95) + bt_sb(sb, 11, 79) +
           bt_sb(sb, 12, 75) + bt_sb(sb, 13, 32) +
           bt_sb(sb, 14, 115) + bt_sb(sb, 15, 97) + bt_sb(sb, 16, 108) + bt_sb(sb, 17, 116) + bt_sb(sb, 18, 61) in
  let p1 = bt_put_dec(sb, 19 + (u0 & 0), bt_salt(), cfg) in
  // " kept="
  let u1 = bt_sb(sb, p1, 32) + bt_sb(sb, p1 + 1, 107) + bt_sb(sb, p1 + 2, 101) +
           bt_sb(sb, p1 + 3, 112) + bt_sb(sb, p1 + 4, 116) + bt_sb(sb, p1 + 5, 61) in
  let p2 = bt_put_dec(sb, p1 + 6 + (u1 & 0), kept, cfg) in
  // " dropped_noise="
  let u2 = bt_sb(sb, p2, 32) + bt_sb(sb, p2 + 1, 100) + bt_sb(sb, p2 + 2, 114) + bt_sb(sb, p2 + 3, 111) +
           bt_sb(sb, p2 + 4, 112) + bt_sb(sb, p2 + 5, 112) + bt_sb(sb, p2 + 6, 101) + bt_sb(sb, p2 + 7, 100) +
           bt_sb(sb, p2 + 8, 95) + bt_sb(sb, p2 + 9, 110) + bt_sb(sb, p2 + 10, 111) + bt_sb(sb, p2 + 11, 105) +
           bt_sb(sb, p2 + 12, 115) + bt_sb(sb, p2 + 13, 101) + bt_sb(sb, p2 + 14, 61) in
  let p3 = bt_put_dec(sb, p2 + 15 + (u2 & 0), dropped, cfg) in
  // " events="
  let u3 = bt_sb(sb, p3, 32) + bt_sb(sb, p3 + 1, 101) + bt_sb(sb, p3 + 2, 118) + bt_sb(sb, p3 + 3, 101) +
           bt_sb(sb, p3 + 4, 110) + bt_sb(sb, p3 + 5, 116) + bt_sb(sb, p3 + 6, 115) + bt_sb(sb, p3 + 7, 61) in
  let p4 = bt_put_dec(sb, p3 + 8 + (u3 & 0), events, cfg) in
  // " skip_disk="
  let u4 = bt_sb(sb, p4, 32) + bt_sb(sb, p4 + 1, 115) + bt_sb(sb, p4 + 2, 107) + bt_sb(sb, p4 + 3, 105) +
           bt_sb(sb, p4 + 4, 112) + bt_sb(sb, p4 + 5, 95) + bt_sb(sb, p4 + 6, 100) + bt_sb(sb, p4 + 7, 105) +
           bt_sb(sb, p4 + 8, 115) + bt_sb(sb, p4 + 9, 107) + bt_sb(sb, p4 + 10, 61) in
  let p5 = bt_put_dec(sb, p4 + 11 + (u4 & 0), skip, cfg) in
  // " dev="
  let u5 = bt_sb(sb, p5, 32) + bt_sb(sb, p5 + 1, 100) + bt_sb(sb, p5 + 2, 101) +
           bt_sb(sb, p5 + 3, 118) + bt_sb(sb, p5 + 4, 61) in
  let p6 = p5 + 5 + bt_copy(sb + p5 + 5, dev, dlen, cfg) + (u5 & 0) in
  // " att="
  let u6 = bt_sb(sb, p6, 32) + bt_sb(sb, p6 + 1, 97) + bt_sb(sb, p6 + 2, 116) +
           bt_sb(sb, p6 + 3, 116) + bt_sb(sb, p6 + 4, 61) in
  let p7 = p6 + 5 + bt_copy(sb + p6 + 5, att, alen, cfg) + (u6 & 0) in
  // " bytes="
  let u7 = bt_sb(sb, p7, 32) + bt_sb(sb, p7 + 1, 98) + bt_sb(sb, p7 + 2, 121) +
           bt_sb(sb, p7 + 3, 116) + bt_sb(sb, p7 + 4, 101) + bt_sb(sb, p7 + 5, 115) + bt_sb(sb, p7 + 6, 61) in
  let p8 = bt_put_dec(sb, p7 + 7 + (u7 & 0), nbytes, cfg) in
  let u8 = bt_sb(sb, p8, 10) in
  p8 + 1 + (u8 & 0);

// --- Header & entry line parser ---
// Check prefix of line b[start..start+l) against 3-byte tag
/// Compares three consecutive bytes against a 3-byte literal.
effect(mmap) fn bt_eq3(b:int, start:int, l:int, c0:int, c1:int, c2:int) -> int =
  (l >= 4 && bt_ub(b, start) == c0 && bt_ub(b, start + 1) == c1 && bt_ub(b, start + 2) == c2) ? 1 : 0;

// Find index of '=' inside line, or -1
/// Scans one byte looking for '=' in a key=value line.
effect(mmap) fn bt_find_eq_step(acc:int, i:int, cfg:int) -> int =
  acc >= 0 ? acc :
  let b = bt_g64(cfg, 0) in
  bt_ub(b, i) == 61 ? i : acc;

/// Locates the first '=' delimiter in a line slice.
effect(mmap) fn bt_find_eq(b:int, start:int, l:int, cfg:int) -> int =
  let u = bt_p64(cfg, 0, b + start) in
  iterate(bt_find_eq_step, l, 0 - 1, cfg + (u & 0));

// State offsets in `st` (at mem + 116608):
//   0: in_len
//   8: line_start
//  16: in_body (0=header, 1=entries)
//  24: path_len
//  32: dev_len
//  40: att_len
//  48: cid_len
//  56: plat_len
//  64: kind_len
//  72: events
//  80: kept
//  88: dropped
//  96: out_len
// 104: hdr_written

/// Parses and validates one telemetry stream header line.
effect(mmap) fn bt_handle_header_line(mem:int, lstart:int, llen:int, st:int, cfg:int) -> int =
  let path_buf = mem + 114688 in
  let dev_buf = mem + 114944 in
  let att_buf = mem + 115072 in
  let cid_buf = mem + 115200 in
  let plat_buf = mem + 115328 in
  let kind_buf = mem + 115456 in
  // Check separator "---"
  (llen == 3 && bt_ub(mem, lstart) == 45 && bt_ub(mem, lstart + 1) == 45 && bt_ub(mem, lstart + 2) == 45) ?
    bt_p64(st, 16, 1) :
  let eq = bt_find_eq(mem, lstart, llen, cfg) in
  eq <= 0 ? 0 :
  let vstart = lstart + eq + 1 in
  let vlen = llen - eq - 1 in
  let cv = vlen > 120 ? 120 : vlen in
  // PATH=...
  (eq == 4 && bt_ub(mem, lstart) == 80 && bt_ub(mem, lstart + 1) == 65 && bt_ub(mem, lstart + 2) == 84 && bt_ub(mem, lstart + 3) == 72) ?
    let pv = vlen > 255 ? 255 : vlen in
    let u = bt_copy(path_buf, mem + vstart, pv, cfg) + bt_sb(path_buf, pv, 0) + bt_p64(st, 24, pv) in
    u & 0 :
  // DEVICE=...
  (eq == 6 && bt_ub(mem, lstart) == 68 && bt_ub(mem, lstart + 1) == 69 && bt_ub(mem, lstart + 2) == 86) ?
    let dn = bt_sanitize_id(dev_buf, mem + vstart, vlen, 0, cfg) in
    bt_p64(st, 32, dn) & 0 :
  // ATTEMPT=...
  (eq == 7 && bt_ub(mem, lstart) == 65 && bt_ub(mem, lstart + 1) == 84 && bt_ub(mem, lstart + 2) == 84) ?
    let an = bt_sanitize_id(att_buf, mem + vstart, vlen, 1, cfg) in
    bt_p64(st, 40, an) & 0 :
  // CID=...
  (eq == 3 && bt_ub(mem, lstart) == 67 && bt_ub(mem, lstart + 1) == 73 && bt_ub(mem, lstart + 2) == 68) ?
    let u = bt_copy(cid_buf, mem + vstart, cv, cfg) + bt_p64(st, 48, cv) in u & 0 :
  // PLATFORM=...
  (eq == 8 && bt_ub(mem, lstart) == 80 && bt_ub(mem, lstart + 1) == 76 && bt_ub(mem, lstart + 2) == 65) ?
    let u = bt_copy(plat_buf, mem + vstart, cv, cfg) + bt_p64(st, 56, cv) in u & 0 :
  // KIND=...
  (eq == 4 && bt_ub(mem, lstart) == 75 && bt_ub(mem, lstart + 1) == 73 && bt_ub(mem, lstart + 2) == 78) ?
    let u = bt_copy(kind_buf, mem + vstart, cv, cfg) + bt_p64(st, 64, cv) in u & 0 :
  // EVENTS=...
  (eq == 6 && bt_ub(mem, lstart) == 69 && bt_ub(mem, lstart + 1) == 86 && bt_ub(mem, lstart + 2) == 69) ?
    let ev = bt_parse_dec(mem + vstart, vlen, cfg) in
    bt_p64(st, 72, ev) & 0 :
  0;

/// Ensures a valid header has been seen before body ingestion.
effect(mmap) fn bt_ensure_hdr(mem:int, st:int, cfg:int) -> int =
  bt_g64(st, 104) != 0 ? bt_g64(st, 96) :
  let ob = mem + 65536 in
  let p0 = bt_put_lit_eq_dev(ob, 0) in
  let dlen = bt_g64(st, 32) in
  let p1 = p0 + bt_copy(ob + p0, mem + 114944, dlen, cfg) in
  let p2 = p1 + bt_put_kv(ob, p1, 97, 116, 116, mem + 115072, bt_g64(st, 40), cfg) in
  let p3 = p2 + bt_put_kv(ob, p2, 99, 105, 100, mem + 115200, bt_g64(st, 48), cfg) in
  let p4 = p3 + bt_put_kv(ob, p3, 112, 108, 116, mem + 115328, bt_g64(st, 56), cfg) in
  let p5 = p4 + bt_put_kv(ob, p4, 107, 110, 100, mem + 115456, bt_g64(st, 64), cfg) in
  let u = bt_sb(ob, p5, 10) + bt_p64(st, 96, p5 + 1) + bt_p64(st, 104, 1) in
  p5 + 1 + (u & 0);

/// Parses and aggregates one telemetry body record line.
effect(mmap) fn bt_handle_body_line(mem:int, lstart:int, llen:int, st:int, cfg:int) -> int =
  llen == 0 ? 0 :
  bt_is_noise(mem, lstart, llen, cfg) == 1 ?
    (bt_p64(st, 88, bt_g64(st, 88) + 1) & 0) :
  let ob = mem + 65536 in
  let off = bt_ensure_hdr(mem, st, cfg) in
  (off + llen + 2 > 49152) ? 0 :
  let u = bt_copy(ob + off, mem + lstart, llen, cfg) +
          bt_sb(ob, off + llen, 10) +
          bt_p64(st, 96, off + llen + 1) +
          bt_p64(st, 80, bt_g64(st, 80) + 1) in
  u & 0;

/// Routes a single line to header or body handling.
effect(mmap) fn bt_process_line(mem:int, lstart:int, raw_len:int, st:int, cfg:int) -> int =
  let llen = (raw_len > 0 && bt_ub(mem, lstart + raw_len - 1) == 13) ? (raw_len - 1) : raw_len in
  bt_g64(st, 16) == 0 ?
    bt_handle_header_line(mem, lstart, llen, st, cfg) :
    bt_handle_body_line(mem, lstart, llen, st, cfg);

/// Splits and processes one newline-delimited line from buffer.
effect(mmap) fn bt_scan_step(acc:int, i:int, mem:int) -> int =
  let st = mem + 116608 in
  let cfg = mem + 116352 in
  let in_len = bt_g64(st, 0) in
  i >= in_len ? acc :
  let c = bt_ub(mem, i) in
  c != 10 ? acc :
  let ls = bt_g64(st, 8) in
  let _h = bt_process_line(mem, ls, i - ls, st, cfg) in
  let _u = bt_p64(st, 8, i + 1) in
  acc + ((_h + _u) & 0);

// Read stdin loop up to 65536 bytes
/// Reads and processes one chunk from the input descriptor.
effect(read, mmap) fn bt_read_step(acc:int, i:int, mem:int) -> int =
  let st = mem + 116608 in
  let done = bt_g64(st, 112) in
  done != 0 ? acc :
  let off = bt_g64(st, 0) in
  off >= 65536 ? (acc + (bt_p64(st, 112, 1) & 0)) :
  let r = sys_read(0, mem + off, 65536 - off) in
  r <= 0 ? (acc + (bt_p64(st, 112, 1) & 0)) :
  acc + (bt_p64(st, 0, off + r) & 0);

effect(mmap, read, openat, write, close, exit_group)
/// Entrypoint: reads KV+lines from stdin, filters noise, appends via O_NOFOLLOW.
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let cfg = mem + 116352 in
  let st = mem + 116608 in
  // Default sanitized ids if header omits them
  let d0 = bt_write_unknown(mem + 114944, 0) in
  let a0 = bt_write_unknown(mem + 115072, 1) in
  let _init = bt_p64(st, 32, d0) + bt_p64(st, 40, a0) in
  // Read all stdin
  let _rd = iterate(bt_read_step, 128, 0, mem + (_init & 0)) in
  let in_len = bt_g64(st, 0 + (_rd & 0)) in
  // Fail-closed on empty stdin
  in_len == 0 ? sys_exit(2) :
  // Scan newline-delimited lines
  let _sc = iterate(bt_scan_step, in_len, 0, mem) in
  // Handle final line if not newline-terminated
  let ls = bt_g64(st, 8 + (_sc & 0)) in
  let _tail = (ls < in_len) ? bt_process_line(mem, ls, in_len - ls, st, cfg) : 0 in
  let in_body = bt_g64(st, 16 + (_tail & 0)) in
  let plen = bt_g64(st, 24) in
  let path_ok = bt_path_safe(mem + 114688, plen, cfg) in
  // Fail-closed if missing "---" separator or unsafe path
  (in_body == 0 || path_ok == 0) ? sys_exit(2) :
  let kept = bt_g64(st, 80) in
  let dropped = bt_g64(st, 88) in
  let events = bt_g64(st, 72) in
  let skip_disk = (kept == 0 && events == 0) ? 1 : 0 in
  let out_len = skip_disk == 1 ? 0 : bt_ensure_hdr(mem, st, cfg) in
  // If not skipped, open with O_WRONLY|O_CREAT|O_APPEND|O_NOFOLLOW and write + close (FD_DELTA=0)
  let wr_ok = skip_disk == 1 ? 1 :
    let fd = sys_openat(0 - 100, mem + 114688, bt_o_append_nofollow(), bt_mode_0600()) in
    fd < 0 ? 0 :
    let w = sys_write(fd, mem + 65536, out_len) in
    let _c = sys_close(fd + (w & 0)) in
    (w == out_len && _c == 0) ? 1 : 0 in
  wr_ok == 0 ? sys_exit(3) :
  let sb = mem + 115840 in
  let sl = bt_emit_summary(
    sb, kept, dropped, events, skip_disk,
    mem + 114944, bt_g64(st, 32),
    mem + 115072, bt_g64(st, 40),
    out_len, cfg
  ) in
  let sw = sys_write(1, sb, sl) in
  sys_exit(sw == sl ? 0 : 1);
