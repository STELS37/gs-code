// Standalone Pure-GS Zero-Libc Redis RESP2/RESP3 Wire Codec & Client SM Gate
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// All `ints`-returning `let` bindings are strictly linear (single-use) for clean
// AST lowering under gs_driver_p3.elf. All loops use `iterate` (zero recursion).
// Seccomp-BPF contract: EF_NET_TCP | EF_TIME = 64 | 8 = 72 (77 BPF insns, 4f712df7).
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result
//
// Register layout s[0..15]:
//   s[0]  = sm_state (0=DISCONNECTED, 1=CONNECTED, 2=AUTH_OK, 3=RESP3_READY, 4=IN_COMMAND, 5=CLOSED_ERR)
//   s[1]  = resp_version (2 or 3)
//   s[2]  = cursor (byte offset in input buffer)
//   s[3]  = end (end offset of input buffer)
//   s[4]  = ok (1=OK, 0=FAIL-CLOSED)
//   s[5]  = err_code (0=OK, -1..-16=fail-closed)
//   s[6]  = depth (current nesting depth)
//   s[7]  = parsed_type (1=+, 2=-, 3=:, 4=$, 5=$-1, 6=*, 7=_, 8=#, 9=%, 10=>)
//   s[8]  = parsed_val (int value, bool 0/1, bulk/str len, or agg count)
//   s[9]  = parsed_str_off
//   s[10] = parsed_str_len
//   s[11] = frame_nodes
//   s[12] = out_len
//   s[13] = tmp_val
//   s[14] = tmp_flag
//   s[15] = max_depth_seen
//
// Nesting stack: s[32..48] (remaining items per depth level 0..8)
// Input wire buffer: s[1024..2047]
// Output cmd buffer: s[2048..3071]
// Scratch arg buffer: s[3072..4095]
// Gate summary: s[7936..7947]

fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn r_max_bulk() -> int = 512;
fn r_max_agg() -> int = 64;
fn r_max_depth() -> int = 8;
fn r_max_out() -> int = 1024;
fn r_eff_mask() -> int = 72;

// Record gate check result
fn g_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  w(w(w(s, 7938, tot), 7937, pas), 7939, nff);

fn g_mark(s:ints, slot:int, expected_total:int) -> ints =
  let ok = (ints_get(s, 7937, 0) == ints_get(s, 7938, 0) &&
            ints_get(s, 7938, 0) == expected_total) ? 1 : 0 in
  w(s, slot, ok);

// Unified 4f712df7 effect -> seccomp-BPF contract (matches effect_seccomp_plan.gs)
fn eff_has(mask:int, bit:int) -> int =
  ((mask & bit) != 0) ? 1 : 0;

fn eff_allowed(mask:int, nr:int) -> int =
  (nr == 60 || nr == 231 || nr == 0 || nr == 1 || nr == 9) ? 1 :
  (nr == 228 ? eff_has(mask, 8) :
  ((nr == 3 || nr == 257) ? (((mask & 48) != 0) ? 1 : 0) :
  ((nr == 41 || nr == 232) ? eff_has(mask, 64) :
  (nr == 11 ? eff_has(mask, 128) :
  ((nr == 58 || nr == 59 || nr == 61 || nr == 293) ? eff_has(mask, 256) : 0)))));

fn eff_bpf_insns(mask:int) -> int =
  let t  = eff_has(mask, 8) in
  let ro = eff_has(mask, 16) in
  let rw = eff_has(mask, 32) in
  let nt = eff_has(mask, 64) in
  let mm = eff_has(mask, 128) in
  let pr = eff_has(mask, 256) in
  let any_rd = (ro == 1 || rw == 1 || nt == 1) ? 1 : 0 in
  let any_wr = (rw == 1 || nt == 1) ? 1 : 0 in
  let any_fs = (ro == 1 || rw == 1) ? 1 : 0 in
  57 + (2 * any_rd) - (3 * any_wr) + (9 * t) + (6 * any_fs) + (12 * nt) + (2 * mm) + (12 * pr);

fn eff_openat_bad(mask:int, flags:int) -> int =
  let ro_only = ((mask & 16) != 0 && (mask & 32) == 0) ? 1 : 0 in
  ((flags & 131072) == 0) ? 1 :
  ((ro_only == 1 && (flags & 132675) != 131072) ? 1 : 0);

fn eff_seccomp_plan(mask:int, req_nr:int, flags:int) -> int =
  (mask < 0 || mask > 504 || (mask & 7) != 0) ? -103 :
  ((req_nr >= 0 && eff_allowed(mask, req_nr) == 0) ? -101 :
  ((req_nr == 257 && eff_openat_bad(mask, flags) == 1) ? -102 :
  ((req_nr == 293 && (flags & (0 - 526337)) != 0) ? -104 :
  ((req_nr == 41 && flags != 0 && (flags % 256) != 1) ? -105 :
  eff_bpf_insns(mask)))));

// Buffer helpers
fn zero_step(s:ints, i:int, off:int) -> ints = w(s, off + i, 0);
fn zero_range(s:ints, off:int, n:int) -> ints =
  n <= 0 ? s : iterate(zero_step, n, s, off);

fn eq_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  acc == 0 ? 0 : ((ints_get(s, a + i, -1) == ints_get(s, b + i, -2)) ? 1 : 0);
fn bytes_eq(s:ints, a:int, b:int, n:int) -> int =
  n <= 0 ? 1 : iterate(eq_step, n, 1, s, a, b);

fn copy_step(s:ints, i:int, dst:int, src:int) -> ints =
  w(s, dst + i, ints_get(s, src + i, 0));
fn copy_bytes(s:ints, dst:int, src:int, n:int) -> ints =
  n <= 0 ? s : iterate(copy_step, n, s, dst, src);

// CRLF injection defense: returns 1 if buffer [off, off+len) contains \r (13) or \n (10)
fn crlf_scan_step(acc:int, i:int, s:ints, off:int) -> int =
  acc == 1 ? 1 :
  let b = ints_get(s, off + i, 0) in
  (b == 10 || b == 13) ? 1 : 0;
fn has_crlf_or_lf(s:ints, off:int, len:int) -> int =
  len <= 0 ? 0 : iterate(crlf_scan_step, len, 0, s, off);

// Fail-closed error setter
fn set_err(s:ints, code:int) -> ints =
  w(w(s, 4, 0), 5, code);

// Initialize parser state on buffer [start, start+len)
fn parse_init(s:ints, start:int, len:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    2, start),
    3, start + len),
    4, 1),
    5, 0),
    6, 0),
    7, 0),
    8, 0),
    9, 0),
    10, 0),
    11, 0),
    13, 0),
    14, 0),
    15, 0);

// Scan forward from cursor for CRLF. Stores line end in s[13] and found flag in s[14].
// If a bare CR or bare LF appears, s[14] stays 0 (or -2 for bare CR/LF).
fn find_crlf_step(s:ints, i:int, limit:int) -> ints =
  let done = ints_get(s, 14, 0) in
  done != 0 ? s :
  let pos = ints_get(s, 2, 0) + i in
  pos >= limit ? s :
  let b = ints_get(s, pos, -1) in
  b == 10 ? w(s, 14, -2) :
  b == 13 ?
    (pos + 1 >= limit ? s :
    (ints_get(s, pos + 1, -1) == 10
      ? w(w(s, 13, pos), 14, 1)
      : w(s, 14, -2))) :
  s;

fn find_crlf(s:ints) -> ints =
  let cur = ints_get(s, 2, 0) in
  let end = ints_get(s, 3, 0) in
  let rem = end - cur in
  rem < 2 ? w(s, 14, 0) :
  iterate(find_crlf_step, rem, w(w(s, 13, cur), 14, 0), end);

// Parse decimal integer on [off, end_off). Writes value to s[8], ok=1/-4 to s[14].
// Supports optional leading '-' (1 char). Rejects empty or non-digit or overflow.
fn dec_step(s:ints, i:int, off:int, neg:int) -> ints =
  ints_get(s, 14, 0) != 1 ? s :
  let c = ints_get(s, off + i, -1) in
  (c < 48 || c > 57) ? w(s, 14, 0) :
  let d = c - 48 in
  let acc = ints_get(s, 8, 0) in
  (acc > 214748364 || (acc == 214748364 && d > 7 + neg)) ? w(s, 14, 0) :
  w(s, 8, acc * 10 + d);

fn parse_dec(s:ints, off:int, end_off:int) -> ints =
  let len = end_off - off in
  len <= 0 ? w(s, 14, 0) :
  let first = ints_get(s, off, -1) in
  let neg = (first == 45) ? 1 : 0 in
  let start = off + neg in
  let n = end_off - start in
  n <= 0 ? w(s, 14, 0) :
  let r = iterate(dec_step, n, w(w(s, 8, 0), 14, 1), start, neg) in
  (ints_get(r, 14, 0) == 1 && neg == 1) ? w(r, 8, 0 - ints_get(r, 8, 0)) : r;

// Stack helpers for iterative nested RESP2/RESP3 parsing
// s[14]=1 means carry a consume to parent frame
fn stack_consume_step(s:ints, i:int) -> ints =
  ints_get(s, 14, 0) == 0 ? s :
  let d = ints_get(s, 6, 0) in
  d <= 0 ? w(s, 14, 0) :
  let rem = ints_get(s, 32 + d - 1, 0) - 1 in
  rem > 0 ? w(w(s, 32 + d - 1, rem), 14, 0) :
  w(w(s, 32 + d - 1, 0), 6, d - 1);

fn stack_consume(s:ints) -> ints =
  iterate(stack_consume_step, r_max_depth() + 1, w(s, 14, 1));

// Push an aggregate frame of `count` elements (already validated >= 0 and <= r_max_agg())
fn stack_push_agg(s:ints, count:int) -> ints =
  let d = ints_get(s, 6, 0) in
  let next_d = d + 1 in
  next_d > r_max_depth() ? set_err(s, -8) :
  let mds = ints_get(s, 15, 0) in
  let new_mds = (next_d > mds) ? next_d : mds in
  count == 0 ? w(s, 15, new_mds) :
  w(w(w(s, 32 + d, count), 6, next_d), 15, new_mds);

// Record a node parsed (set root parsed_type on first node)
fn record_node(s:ints, ptype:int, pval:int, soff:int, slen:int) -> ints =
  let nodes = ints_get(s, 11, 0) in
  nodes == 0
    ? w(w(w(w(w(w(s, 7, ptype), 8, pval), 16, pval), 9, soff), 10, slen), 11, 1)
    : w(s, 11, nodes + 1);

// Parse one RESP2/RESP3 wire item at cursor s[2]
fn parse_simple_or_err(s:ints, ptype:int, cur:int) -> ints =
  let r = find_crlf(w(s, 2, cur + 1)) in
  let st = ints_get(r, 14, 0) in
  st == 0 ? set_err(r, -1) :
  st != 1 ? set_err(r, -2) :
  let le = ints_get(r, 13, 0) in
  let slen = le - (cur + 1) in
  stack_consume(record_node(w(r, 2, le + 2), ptype, slen, cur + 1, slen));

fn parse_int(s:ints, cur:int) -> ints =
  let r = find_crlf(w(s, 2, cur + 1)) in
  let st = ints_get(r, 14, 0) in
  st == 0 ? set_err(r, -1) :
  st != 1 ? set_err(r, -2) :
  let le = ints_get(r, 13, 0) in
  let r2 = parse_dec(r, cur + 1, le) in
  ints_get(r2, 14, 0) != 1 ? set_err(r2, -4) :
  let v = ints_get(r2, 8, 0) in
  stack_consume(record_node(w(r2, 2, le + 2), 3, v, cur + 1, le - (cur + 1)));

fn parse_bulk(s:ints, cur:int) -> ints =
  let r = find_crlf(w(s, 2, cur + 1)) in
  let st = ints_get(r, 14, 0) in
  st == 0 ? set_err(r, -1) :
  st != 1 ? set_err(r, -2) :
  let le = ints_get(r, 13, 0) in
  let r2 = parse_dec(r, cur + 1, le) in
  ints_get(r2, 14, 0) != 1 ? set_err(r2, -4) :
  let blen = ints_get(r2, 8, 0) in
  blen < -1 ? set_err(r2, -5) :
  blen > r_max_bulk() ? set_err(r2, -6) :
  blen == -1 ? stack_consume(record_node(w(r2, 2, le + 2), 5, -1, 0, 0)) :
  let body = le + 2 in
  let end = ints_get(r2, 3, 0) in
  (body + blen + 2 > end) ? set_err(r2, -1) :
  (ints_get(r2, body + blen, -1) != 13 || ints_get(r2, body + blen + 1, -1) != 10)
    ? set_err(r2, -2) :
  let r3 = w(r2, 2, body + blen + 2) in
  stack_consume(record_node(r3, 4, blen, body, blen));

fn parse_agg(s:ints, ptype:int, mult:int, cur:int) -> ints =
  let r = find_crlf(w(s, 2, cur + 1)) in
  let st = ints_get(r, 14, 0) in
  st == 0 ? set_err(r, -1) :
  st != 1 ? set_err(r, -2) :
  let le = ints_get(r, 13, 0) in
  let r2 = parse_dec(r, cur + 1, le) in
  ints_get(r2, 14, 0) != 1 ? set_err(r2, -4) :
  let cnt = ints_get(r2, 8, 0) in
  cnt < -1 ? set_err(r2, -5) :
  cnt > r_max_agg() ? set_err(r2, -7) :
  let r3 = record_node(w(r2, 2, le + 2), ptype, cnt, 0, 0) in
  cnt == -1 ? stack_consume(r3) :
  cnt == 0 ? stack_consume(r3) :
  stack_push_agg(r3, cnt * mult);

fn parse_null3(s:ints, cur:int) -> ints =
  let end = ints_get(s, 3, 0) in
  cur + 3 > end ? set_err(s, -1) :
  (ints_get(s, cur + 1, -1) != 13 || ints_get(s, cur + 2, -1) != 10)
    ? set_err(s, -12) :
  stack_consume(record_node(w(s, 2, cur + 3), 7, 0, 0, 0));

fn parse_bool3(s:ints, cur:int) -> ints =
  let end = ints_get(s, 3, 0) in
  cur + 4 > end ? set_err(s, -1) :
  let ch = ints_get(s, cur + 1, -1) in
  (ch != 116 && ch != 102) ? set_err(s, -11) :
  (ints_get(s, cur + 2, -1) != 13 || ints_get(s, cur + 3, -1) != 10)
    ? set_err(s, -2) :
  let bv = (ch == 116) ? 1 : 0 in
  stack_consume(record_node(w(s, 2, cur + 4), 8, bv, 0, 0));

fn parse_one(s:ints) -> ints =
  let cur = ints_get(s, 2, 0) in
  let end = ints_get(s, 3, 0) in
  cur >= end ? set_err(s, -1) :
  let p = ints_get(s, cur, -1) in
  p == 43 ? parse_simple_or_err(s, 1, cur) :   // '+'
  p == 45 ? parse_simple_or_err(s, 2, cur) :   // '-'
  p == 58 ? parse_int(s, cur) :                // ':'
  p == 36 ? parse_bulk(s, cur) :               // '$'
  p == 42 ? parse_agg(s, 6, 1, cur) :          // '*'
  p == 95 ? parse_null3(s, cur) :              // '_'
  p == 35 ? parse_bool3(s, cur) :              // '#'
  p == 37 ? parse_agg(s, 9, 2, cur) :          // '%'
  p == 62 ? parse_agg(s, 10, 1, cur) :         // '>'
  set_err(s, -3);

fn parse_loop_step(s:ints, i:int) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  (ints_get(s, 11, 0) > 0 && ints_get(s, 6, 0) == 0) ? s :
  parse_one(s);

// Full frame parser: parses root value + nested elements iteratively, then checks no trailing garbage.
fn parse_frame(s:ints, start:int, len:int) -> ints =
  let r0 = parse_init(s, start, len) in
  let r1 = iterate(parse_loop_step, 128, r0) in
  ints_get(r1, 4, 0) == 0 ? r1 :
  ints_get(r1, 6, 0) != 0 ? set_err(r1, -1) :
  ints_get(r1, 2, 0) != ints_get(r1, 3, 0) ? set_err(r1, -9) :
  r1;

// Emit helpers for command framing (writes into output buffer starting at 2048)
fn out_byte(s:ints, b:int) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  let n = ints_get(s, 12, 0) in
  n >= r_max_out() ? set_err(s, -14) :
  w(w(s, 2048 + n, b), 12, n + 1);

fn out_crlf(s:ints) -> ints =
  out_byte(out_byte(s, 13), 10);

fn out_uint(s:ints, v:int) -> ints =
  v < 0 ? set_err(s, -14) :
  v < 10 ? out_byte(s, 48 + v) :
  v < 100 ? out_byte(out_byte(s, 48 + (v / 10)), 48 + (v % 10)) :
  out_byte(out_byte(out_byte(s, 48 + (v / 100)), 48 + ((v / 10) % 10)), 48 + (v % 10));

fn out_copy_step(s:ints, i:int, src:int) -> ints =
  out_byte(s, ints_get(s, src + i, 0));

fn out_bulk_from(s:ints, src:int, len:int) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  (len < 0 || len > r_max_bulk()) ? set_err(s, -6) :
  has_crlf_or_lf(s, src, len) == 1 ? set_err(s, -10) :
  let r1 = out_crlf(out_uint(out_byte(s, 36), len)) in
  let r2 = len == 0 ? r1 : iterate(out_copy_step, len, r1, src) in
  out_crlf(r2);

fn cmd_begin(s:ints, argc:int) -> ints =
  out_crlf(out_uint(out_byte(w(w(w(s, 4, 1), 5, 0), 12, 0), 42), argc));

// Static command name emitters
fn emit_PING(s:ints) -> ints =
  out_crlf(out_byte(out_byte(out_byte(out_byte(out_crlf(out_uint(out_byte(s, 36), 4)), 80), 73), 78), 71));
fn emit_AUTH(s:ints) -> ints =
  out_crlf(out_byte(out_byte(out_byte(out_byte(out_crlf(out_uint(out_byte(s, 36), 4)), 65), 85), 84), 72));
fn emit_HELLO(s:ints) -> ints =
  out_crlf(out_byte(out_byte(out_byte(out_byte(out_byte(out_crlf(out_uint(out_byte(s, 36), 5)), 72), 69), 76), 76), 79));
fn emit_GET(s:ints) -> ints =
  out_crlf(out_byte(out_byte(out_byte(out_crlf(out_uint(out_byte(s, 36), 3)), 71), 69), 84));
fn emit_SET(s:ints) -> ints =
  out_crlf(out_byte(out_byte(out_byte(out_crlf(out_uint(out_byte(s, 36), 3)), 83), 69), 84));
fn emit_DEL(s:ints) -> ints =
  out_crlf(out_byte(out_byte(out_byte(out_crlf(out_uint(out_byte(s, 36), 3)), 68), 69), 76));
fn emit_LPUSH(s:ints) -> ints =
  out_crlf(out_byte(out_byte(out_byte(out_byte(out_byte(out_crlf(out_uint(out_byte(s, 36), 5)), 76), 80), 85), 83), 72));
fn emit_BRPOP(s:ints) -> ints =
  out_crlf(out_byte(out_byte(out_byte(out_byte(out_byte(out_crlf(out_uint(out_byte(s, 36), 5)), 66), 82), 80), 79), 80));

// Command framers (with CRLF-injection defense on all arguments)
fn frame_ping(s:ints) -> ints =
  emit_PING(cmd_begin(s, 1));
fn frame_auth(s:ints, uoff:int, ulen:int, poff:int, plen:int) -> ints =
  out_bulk_from(out_bulk_from(emit_AUTH(cmd_begin(s, 3)), uoff, ulen), poff, plen);
fn frame_hello3(s:ints) -> ints =
  out_crlf(out_byte(out_crlf(out_uint(out_byte(emit_HELLO(cmd_begin(s, 2)), 36), 1)), 51));
fn frame_get(s:ints, koff:int, klen:int) -> ints =
  out_bulk_from(emit_GET(cmd_begin(s, 2)), koff, klen);
fn frame_set(s:ints, koff:int, klen:int, voff:int, vlen:int) -> ints =
  out_bulk_from(out_bulk_from(emit_SET(cmd_begin(s, 3)), koff, klen), voff, vlen);
fn frame_del(s:ints, koff:int, klen:int) -> ints =
  out_bulk_from(emit_DEL(cmd_begin(s, 2)), koff, klen);
fn frame_lpush(s:ints, koff:int, klen:int, voff:int, vlen:int) -> ints =
  out_bulk_from(out_bulk_from(emit_LPUSH(cmd_begin(s, 3)), koff, klen), voff, vlen);
fn frame_brpop(s:ints, koff:int, klen:int, toff:int, tlen:int) -> ints =
  out_bulk_from(out_bulk_from(emit_BRPOP(cmd_begin(s, 3)), koff, klen), toff, tlen);

// Client state machine transitions:
//   ev 1 = EV_CONNECT   (0 -> 1)
//   ev 2 = EV_AUTH_OK   (1 -> 2)
//   ev 3 = EV_HELLO3_OK (1|2 -> 3)
//   ev 4 = EV_SEND_CMD  (2|3 -> 4)
//   ev 5 = EV_REPLY_OK  (4 -> 3 if resp3 else 2)
//   ev 6 = EV_CLOSE     (any -> 0)
fn sm_step(s:ints, ev:int) -> ints =
  let st = ints_get(s, 0, 0) in
  let rv = ints_get(s, 1, 2) in
  ev == 1 ? (st == 0 ? w(w(w(s, 0, 1), 4, 1), 5, 0) : set_err(s, -15)) :
  ev == 2 ? (st == 1 ? w(w(w(s, 0, 2), 4, 1), 5, 0) : set_err(s, -15)) :
  ev == 3 ? ((st == 1 || st == 2) ? w(w(w(w(s, 0, 3), 1, 3), 4, 1), 5, 0) : set_err(s, -15)) :
  ev == 4 ? ((st == 2 || st == 3) ? w(w(w(s, 0, 4), 4, 1), 5, 0) : set_err(s, -15)) :
  ev == 5 ? (st == 4 ? w(w(w(s, 0, rv == 3 ? 3 : 2), 4, 1), 5, 0) : set_err(s, -15)) :
  ev == 6 ? w(w(w(s, 0, 0), 4, 1), 5, 0) :
  set_err(s, -15);

// Test vector writers
fn write_ok(s:ints) -> ints =
  // "+OK\r\n" (5)
  w(w(w(w(w(s, 1024, 43), 1025, 79), 1026, 75), 1027, 13), 1028, 10);

fn write_err(s:ints) -> ints =
  // "-ERR bad\r\n" (10)
  w(w(w(w(w(w(w(w(w(w(s,
    1024, 45), 1025, 69), 1026, 82), 1027, 82), 1028, 32),
    1029, 98), 1030, 97), 1031, 100), 1032, 13), 1033, 10);

fn write_int42(s:ints) -> ints =
  // ":42\r\n" (5)
  w(w(w(w(w(s, 1024, 58), 1025, 52), 1026, 50), 1027, 13), 1028, 10);

fn write_int_neg7(s:ints) -> ints =
  // ":-7\r\n" (5)
  w(w(w(w(w(s, 1024, 58), 1025, 45), 1026, 55), 1027, 13), 1028, 10);

fn write_bulk5(s:ints) -> ints =
  // "$5\r\nhello\r\n" (11)
  w(w(w(w(w(w(w(w(w(w(w(s,
    1024, 36), 1025, 53), 1026, 13), 1027, 10),
    1028, 104), 1029, 101), 1030, 108), 1031, 108), 1032, 111),
    1033, 13), 1034, 10);

fn write_bulk_null(s:ints) -> ints =
  // "$-1\r\n" (5)
  w(w(w(w(w(s, 1024, 36), 1025, 45), 1026, 49), 1027, 13), 1028, 10);

fn write_bulk_empty(s:ints) -> ints =
  // "$0\r\n\r\n" (6)
  w(w(w(w(w(w(s, 1024, 36), 1025, 48), 1026, 13), 1027, 10), 1028, 13), 1029, 10);

fn write_arr2(s:ints) -> ints =
  // "*2\r\n$3\r\nfoo\r\n:9\r\n" (17)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1024, 42), 1025, 50), 1026, 13), 1027, 10),
    1028, 36), 1029, 51), 1030, 13), 1031, 10),
    1032, 102), 1033, 111), 1034, 111), 1035, 13), 1036, 10),
    1037, 58), 1038, 57), 1039, 13), 1040, 10);

fn write_null3(s:ints) -> ints =
  // "_\r\n" (3)
  w(w(w(s, 1024, 95), 1025, 13), 1026, 10);

fn write_bool_t(s:ints) -> ints =
  // "#t\r\n" (4)
  w(w(w(w(s, 1024, 35), 1025, 116), 1026, 13), 1027, 10);

fn write_bool_f(s:ints) -> ints =
  // "#f\r\n" (4)
  w(w(w(w(s, 1024, 35), 1025, 102), 1026, 13), 1027, 10);

fn write_map2(s:ints) -> ints =
  // "%2\r\n+a\r\n:1\r\n+b\r\n#t\r\n" (20)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1024, 37), 1025, 50), 1026, 13), 1027, 10),
    1028, 43), 1029, 97), 1030, 13), 1031, 10),
    1032, 58), 1033, 49), 1034, 13), 1035, 10),
    1036, 43), 1037, 98), 1038, 13), 1039, 10),
    1040, 35), 1041, 116), 1042, 13), 1043, 10);

fn write_push2(s:ints) -> ints =
  // ">2\r\n+msg\r\n$2\r\nhi\r\n" (18)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1024, 62), 1025, 50), 1026, 13), 1027, 10),
    1028, 43), 1029, 109), 1030, 115), 1031, 103), 1032, 13), 1033, 10),
    1034, 36), 1035, 50), 1036, 13), 1037, 10),
    1038, 104), 1039, 105), 1040, 13), 1041, 10);

fn write_nested_map(s:ints) -> ints =
  // "%1\r\n+k\r\n*2\r\n+x\r\n+y\r\n" (20)
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1024, 37), 1025, 49), 1026, 13), 1027, 10),
    1028, 43), 1029, 107), 1030, 13), 1031, 10),
    1032, 42), 1033, 50), 1034, 13), 1035, 10),
    1036, 43), 1037, 120), 1038, 13), 1039, 10),
    1040, 43), 1041, 121), 1042, 13), 1043, 10);

fn write_depth_step(s:ints, i:int) -> ints =
  let o = 1024 + i * 4 in
  w(w(w(w(s, o, 42), o + 1, 49), o + 2, 13), o + 3, 10);

fn write_nested_n(s:ints, n:int) -> ints =
  let r = iterate(write_depth_step, n, s) in
  let o = 1024 + n * 4 in
  w(w(w(r, o, 95), o + 1, 13), o + 2, 10);

// Helper: parse output buffer [2048, 2048 + s[12]) without duplicating s
fn parse_out(s:ints) -> ints =
  ints_get(s, 4, 0) == 0 ? s :
  parse_frame(s, 2048, ints_get(s, 12, 0));

// Linear single-use check wrappers (prevent AST duplication under gs_driver_p3.elf)
fn c_ok_t_v(s:ints, id:int, t:int, v:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 7, 0) == t && ints_get(s, 8, 0) == v) ? 1 : 0);

fn c_ok_t_n(s:ints, id:int, t:int, n:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 7, 0) == t && ints_get(s, 11, 0) == n) ? 1 : 0);

fn c_ok_t_l(s:ints, id:int, t:int, l:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 7, 0) == t && ints_get(s, 10, 0) == l) ? 1 : 0);

fn c_ok_t(s:ints, id:int, t:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 7, 0) == t) ? 1 : 0);

fn c_save_t_v(s:ints, slot:int, t:int, v:int) -> ints =
  w(s, slot, (ints_get(s, 4, 0) == 1 && ints_get(s, 7, 0) == t && ints_get(s, 8, 0) == v) ? 1 : 0);

fn c_save_t_n(s:ints, slot:int, t:int, n:int) -> ints =
  w(s, slot, (ints_get(s, 4, 0) == 1 && ints_get(s, 7, 0) == t && ints_get(s, 11, 0) == n) ? 1 : 0);

fn c_ok_slot_t_v(s:ints, id:int, slot:int, t:int, v:int) -> ints =
  g_rec(s, id, (ints_get(s, slot, 0) == 1 && ints_get(s, 4, 0) == 1 && ints_get(s, 7, 0) == t && ints_get(s, 8, 0) == v) ? 1 : 0);

fn c_ok_slot_t_n(s:ints, id:int, slot:int, t:int, n:int) -> ints =
  g_rec(s, id, (ints_get(s, slot, 0) == 1 && ints_get(s, 4, 0) == 1 && ints_get(s, 7, 0) == t && ints_get(s, 11, 0) == n) ? 1 : 0);

fn c_err(s:ints, id:int, code:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == code) ? 1 : 0);

fn c_save_err(s:ints, slot:int, code:int) -> ints =
  w(s, slot, (ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == code) ? 1 : 0);

fn c_ok_slot_err(s:ints, id:int, slot:int, code:int) -> ints =
  g_rec(s, id, (ints_get(s, slot, 0) == 1 && ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == code) ? 1 : 0);

fn c_cmd_rt(s:ints, id:int, exp_nodes:int, exp_argc:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 11, 0) == exp_nodes && ints_get(s, 16, 0) == exp_argc) ? 1 : 0);

fn c_cmd_rt_len(s:ints, id:int, exp_len:int, exp_nodes:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 12, 0) == exp_len && ints_get(s, 11, 0) == exp_nodes) ? 1 : 0);

fn c_nested_check(s:ints, id:int, exp_nodes:int, exp_depth:int) -> ints =
  g_rec(s, id, (ints_get(s, 4, 0) == 1 && ints_get(s, 11, 0) == exp_nodes && ints_get(s, 15, 0) == exp_depth) ? 1 : 0);

// Tests 1..5
fn g_t1_5(s:ints) -> ints =
  let c1  = c_ok_t_v(parse_frame(write_ok(s), 1024, 5), 1, 1, 2) in
  let c2  = c_ok_t_v(parse_frame(write_err(c1), 1024, 10), 2, 2, 7) in
  let r3a = c_save_t_v(parse_frame(write_int42(c2), 1024, 5), 7200, 3, 42) in
  let c3  = c_ok_slot_t_v(parse_frame(write_int_neg7(r3a), 1024, 5), 3, 7200, 3, -7) in
  let c4  = c_ok_t_l(parse_frame(write_bulk5(c3), 1024, 11), 4, 4, 5) in
  c_ok_t_v(parse_frame(write_bulk_null(c4), 1024, 5), 5, 5, -1);

// Tests 6..10
fn g_t6_10(s:ints) -> ints =
  let c6   = c_ok_t_l(parse_frame(write_bulk_empty(s), 1024, 6), 6, 4, 0) in
  let c7   = c_ok_t_n(parse_frame(write_arr2(c6), 1024, 17), 7, 6, 3) in
  let c8   = c_ok_t(parse_frame(write_null3(c7), 1024, 3), 8, 7) in
  let r9a  = c_save_t_v(parse_frame(write_bool_t(c8), 1024, 4), 7201, 8, 1) in
  let c9   = c_ok_slot_t_v(parse_frame(write_bool_f(r9a), 1024, 4), 9, 7201, 8, 0) in
  let r10a = c_save_t_n(parse_frame(write_map2(c9), 1024, 20), 7202, 9, 5) in
  let c10  = c_ok_slot_t_n(parse_frame(write_push2(r10a), 1024, 18), 10, 7202, 10, 3) in
  g_mark(c10, 7940, 10);

// Tests 11..13: nested frames & empty/null arrays
fn g_t11_13(s:ints) -> ints =
  let c11  = c_nested_check(parse_frame(write_nested_map(s), 1024, 20), 11, 5, 2) in
  let c12  = c_nested_check(parse_frame(write_nested_n(c11, 8), 1024, 35), 12, 9, 8) in
  let b13a = w(w(w(w(c12, 1024, 42), 1025, 48), 1026, 13), 1027, 10) in
  let r13a = c_save_t_v(parse_frame(b13a, 1024, 4), 7203, 6, 0) in
  let b13b = w(w(w(w(w(r13a, 1024, 42), 1025, 45), 1026, 49), 1027, 13), 1028, 10) in
  let c13  = c_ok_slot_t_v(parse_frame(b13b, 1024, 5), 13, 7203, 6, -1) in
  g_mark(c13, 7941, 13);

// Write clean args into s[3072..]: "user" (4), "pw" (2), "k" (1), "val" (3), "1" (1)
fn write_clean_args(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(s,
    3072, 117), 3073, 115), 3074, 101), 3075, 114),
    3076, 112), 3077, 119),
    3078, 107),
    3079, 118), 3080, 97), 3081, 108),
    3082, 49);

// Tests 14..17: PING, AUTH, HELLO 3, GET
fn g_t14_17(s:ints) -> ints =
  let b   = write_clean_args(s) in
  let c14 = c_cmd_rt_len(parse_out(frame_ping(b)), 14, 14, 2) in
  let c15 = c_cmd_rt(parse_out(frame_auth(c14, 3072, 4, 3076, 2)), 15, 4, 3) in
  let c16 = c_cmd_rt_len(parse_out(frame_hello3(c15)), 16, 22, 3) in
  c_cmd_rt(parse_out(frame_get(c16, 3078, 1)), 17, 3, 2);

// Tests 18..21: SET, DEL, LPUSH, BRPOP
fn g_t18_21(s:ints) -> ints =
  let c18 = c_cmd_rt(parse_out(frame_set(s, 3078, 1, 3079, 3)), 18, 4, 3) in
  let c19 = c_cmd_rt(parse_out(frame_del(c18, 3078, 1)), 19, 3, 2) in
  let c20 = c_cmd_rt(parse_out(frame_lpush(c19, 3078, 1, 3079, 3)), 20, 4, 3) in
  let c21 = c_cmd_rt(parse_out(frame_brpop(c20, 3078, 1, 3082, 1)), 21, 4, 3) in
  g_mark(c21, 7942, 21);

// Tests 22..25: CRLF/LF/CR injection, negative bulk len, oversized bulk/array
fn g_t22_25(s:ints) -> ints =
  let b22 = w(w(w(w(s, 3100, 97), 3101, 13), 3102, 10), 3103, 66) in
  let c22 = c_err(frame_set(b22, 3078, 1, 3100, 4), 22, -10) in
  let b23a = w(w(c22, 3110, 107), 3111, 10) in
  let r23a = c_save_err(frame_get(b23a, 3110, 2), 7204, -10) in
  let b23b = w(w(r23a, 3110, 107), 3111, 13) in
  let c23 = c_ok_slot_err(frame_get(b23b, 3110, 2), 23, 7204, -10) in
  let b24 = w(w(w(w(w(c23, 1024, 36), 1025, 45), 1026, 50), 1027, 13), 1028, 10) in
  let c24 = c_err(parse_frame(b24, 1024, 5), 24, -5) in
  let b25a = w(w(w(w(w(w(c24, 1024, 36), 1025, 53), 1026, 49), 1027, 51), 1028, 13), 1029, 10) in
  let r25a = c_save_err(parse_frame(b25a, 1024, 6), 7205, -6) in
  let b25b = w(w(w(w(w(r25a, 1024, 42), 1025, 54), 1026, 53), 1027, 13), 1028, 10) in
  c_ok_slot_err(parse_frame(b25b, 1024, 5), 25, 7205, -7);

// Tests 26..29: truncated, trailing garbage, invalid prefix/bool/null, nesting depth guard
fn g_t26_29(s:ints) -> ints =
  let b26a = w(w(w(w(w(w(w(w(s, 1024, 36), 1025, 53), 1026, 13), 1027, 10), 1028, 104), 1029, 105), 1030, 13), 1031, 10) in
  let r26a = c_save_err(parse_frame(b26a, 1024, 8), 7206, -1) in
  let b26b = w(w(w(w(r26a, 1024, 43), 1025, 79), 1026, 75), 1027, 13) in
  let c26 = c_ok_slot_err(parse_frame(b26b, 1024, 4), 26, 7206, -1) in
  let c27 = c_err(parse_frame(w(write_ok(c26), 1029, 88), 1024, 6), 27, -9) in
  let b28a = w(w(w(w(c27, 1024, 63), 1025, 97), 1026, 13), 1027, 10) in
  let r28a = c_save_err(parse_frame(b28a, 1024, 4), 7207, -3) in
  let b28b = w(w(w(w(r28a, 1024, 35), 1025, 120), 1026, 13), 1027, 10) in
  let r28b = c_ok_slot_err_s(parse_frame(b28b, 1024, 4), 7208, 7207, -11) in
  let b28c = w(w(w(w(r28b, 1024, 95), 1025, 97), 1026, 13), 1027, 10) in
  let c28 = c_ok_slot_err(parse_frame(b28c, 1024, 4), 28, 7208, -12) in
  let c29 = c_err(parse_frame(write_nested_n(c28, 9), 1024, 39), 29, -8) in
  g_mark(c29, 7943, 29);

fn c_ok_slot_err_s(s:ints, dst:int, prev:int, code:int) -> ints =
  w(s, dst, (ints_get(s, prev, 0) == 1 && ints_get(s, 4, 0) == 0 && ints_get(s, 5, 0) == code) ? 1 : 0);

// Tests 30..32: Client SM + EF_NET_TCP | EF_TIME (72) seccomp-BPF contract
fn c_sm30(s:ints) -> ints =
  g_rec(s, 30, (ints_get(s, 4, 0) == 1 && ints_get(s, 0, 0) == 0 && ints_get(s, 1, 0) == 3) ? 1 : 0);

fn g_t30_32(s:ints) -> ints =
  let m0 = w(w(s, 0, 0), 1, 2) in
  let c30 = c_sm30(sm_step(sm_step(sm_step(sm_step(sm_step(sm_step(m0, 1), 2), 3), 4), 5), 6)) in
  let c31 = c_err(sm_step(w(c30, 0, 0), 4), 31, -15) in
  let ins = eff_seccomp_plan(72, 41, 1) in
  let ok_allow = (ins == 77 &&
                  eff_seccomp_plan(72, 0, 0) == 77 &&
                  eff_seccomp_plan(72, 1, 0) == 77 &&
                  eff_seccomp_plan(72, 9, 0) == 77 &&
                  eff_seccomp_plan(72, 60, 0) == 77 &&
                  eff_seccomp_plan(72, 228, 0) == 77 &&
                  eff_seccomp_plan(72, 231, 0) == 77 &&
                  eff_seccomp_plan(72, 232, 0) == 77) ? 1 : 0 in
  let ok_deny  = (eff_seccomp_plan(72, 257, 131072) == -101 &&
                  eff_seccomp_plan(72, 59, 0) == -101 &&
                  eff_seccomp_plan(72, 58, 0) == -101 &&
                  eff_seccomp_plan(72, 11, 0) == -101 &&
                  eff_seccomp_plan(72, 41, 2) == -105) ? 1 : 0 in
  let c32 = g_rec(w(w(w(c31, 7945, 72), 7946, ins), 7947, r_max_depth()), 32, (ok_allow & ok_deny)) in
  g_mark(c32, 7944, 32);

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total  = ints_get(s, 7938, 0) in
  let ok     = (passed == total && total == 32) ? 1 : 0 in
  w(s, 7936, ok);

fn main(s:ints) -> ints =
  g_finish(g_t30_32(g_t26_29(g_t22_25(g_t18_21(g_t14_17(g_t11_13(g_t6_10(g_t1_5(
    w(w(w(w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0))))))))));
