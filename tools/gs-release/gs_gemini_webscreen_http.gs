// Module: gs_gemini_webscreen_http.gs
// Role: Phase 3 pure zero-libc GS HTTP/1.1 loopback server core for gs-gemini-webscreen.
// Returns: Exit code 0 after serving max_reqs connections cleanly; non-zero on arg/bind/listen error.
// Effects: Uses mmap, TCP loopback socket syscalls, read, write, and close only. Zero libc or heap.
// Safety: Bounded 4096 B request buffer, constant-time ?t= auth check, Cache-Control: no-store, Connection: close.
// Invariants: DET=2/2 strict W^X zero-libc ELF64, fn params <= 6, iterate() nargs <= 6, doc_cov=100%.

// Memory layout in 65536 B arena `b`:
//   0..4095     request read buffer
//   4096..8191  response write buffer
//   8192..8207  sockaddr_in (16 B)
//   8208..8215  setsockopt int one (1)
//   8216..8223  listen fd (lfd)
//   8224..8231  req_len
//   8232..8239  path_start
//   8240..8247  path_len
//   8248..8255  out_len
//   8256..8263  serve_ok_count
//   8264..8271  require_auth (0 or 1)
//   8272..8279  auth_tok_argv_idx (0 if none)
//   8280..8287  auth_tok_len
//   8288..8295  query_t_start
//   8296..8303  query_t_len
//   8304..8311  query_t_found
//   8312..8319  ct_xor_diff

/// Append a single byte `c` to response buffer at `b+4096+off`, advancing `out_len` at `b+8248`.
fn ws_put_b(b:int, c:int) -> int =
  let off = buf_u64(b, 8248) in
  let _s = buf_set_byte(b, 4096 + off, c) in
  let _u = buf_set_u64(b, 8248, off + 1) in
  b;

/// Append up to 8 bytes from little-endian qword `q` (length `n`) to response buffer.
fn ws_put_q(b:int, q:int, n:int) -> int =
  let b1 = n > 0 ? ws_put_b(b, q & 255) : b in
  let b2 = n > 1 ? ws_put_b(b1, (q >> 8) & 255) : b1 in
  let b3 = n > 2 ? ws_put_b(b2, (q >> 16) & 255) : b2 in
  let b4 = n > 3 ? ws_put_b(b3, (q >> 24) & 255) : b3 in
  let b5 = n > 4 ? ws_put_b(b4, (q >> 32) & 255) : b4 in
  let b6 = n > 5 ? ws_put_b(b5, (q >> 40) & 255) : b5 in
  let b7 = n > 6 ? ws_put_b(b6, (q >> 48) & 255) : b6 in
  n > 7 ? ws_put_b(b7, (q >> 56) & 255) : b7;

/// Read unsigned decimal CLI argument `idx` byte step.
fn ws_parse_arg_step(acc:int, i:int, idx:int) -> int =
  let ch = cli_argv_byte(idx, i) in
  (ch >= 48 && ch <= 57) ? ((acc * 10) + (ch - 48)) : acc;

/// Count decimal digits in CLI argument `idx` up to 8 chars.
fn ws_arg_len_step(acc:int, i:int, idx:int) -> int =
  let ch = cli_argv_byte(idx, i) in
  (ch >= 48 && ch <= 57 && acc == i) ? (acc + 1) : acc;

/// Parse non-negative decimal integer from CLI arg `idx`.
fn ws_parse_arg_u64(idx:int) -> int =
  let ln = iterate(ws_arg_len_step, 8, 0, idx) in
  iterate(ws_parse_arg_step, ln, 0, idx);

/// Count non-NUL bytes in CLI arg `idx` up to 64 bytes.
fn ws_argv_len_step(acc:int, i:int, idx:int) -> int =
  let ch = cli_argv_byte(idx, i) in
  (ch != 0 && acc == i) ? (acc + 1) : acc;

/// Return length of CLI arg `idx` (bounded to 64 bytes).
fn ws_argv_len(idx:int) -> int =
  iterate(ws_argv_len_step, 64, 0, idx);

/// Return 1 when CLI arg `idx` equals `--port`.
fn ws_flag_is_port(idx:int) -> int =
  (ws_argv_len(idx) == 6 &&
   cli_argv_byte(idx, 0) == 45 && cli_argv_byte(idx, 1) == 45 &&
   cli_argv_byte(idx, 2) == 112 && cli_argv_byte(idx, 3) == 111 &&
   cli_argv_byte(idx, 4) == 114 && cli_argv_byte(idx, 5) == 116) ? 1 : 0;

/// Return 1 when CLI arg `idx` equals `--max-reqs`.
fn ws_flag_is_max_reqs(idx:int) -> int =
  (ws_argv_len(idx) == 10 &&
   cli_argv_byte(idx, 0) == 45 && cli_argv_byte(idx, 1) == 45 &&
   cli_argv_byte(idx, 2) == 109 && cli_argv_byte(idx, 3) == 97 &&
   cli_argv_byte(idx, 4) == 120 && cli_argv_byte(idx, 5) == 45 &&
   cli_argv_byte(idx, 6) == 114 && cli_argv_byte(idx, 7) == 101 &&
   cli_argv_byte(idx, 8) == 113 && cli_argv_byte(idx, 9) == 115) ? 1 : 0;

/// Return 1 when CLI arg `idx` equals `--require-auth`.
fn ws_flag_is_req_auth(idx:int) -> int =
  (ws_argv_len(idx) == 14 &&
   cli_argv_byte(idx, 0) == 45 && cli_argv_byte(idx, 1) == 45 &&
   cli_argv_byte(idx, 2) == 114 && cli_argv_byte(idx, 3) == 101 &&
   cli_argv_byte(idx, 4) == 113 && cli_argv_byte(idx, 5) == 117 &&
   cli_argv_byte(idx, 6) == 105 && cli_argv_byte(idx, 7) == 114 &&
   cli_argv_byte(idx, 8) == 101 && cli_argv_byte(idx, 9) == 45 &&
   cli_argv_byte(idx, 10) == 97 && cli_argv_byte(idx, 11) == 117 &&
   cli_argv_byte(idx, 12) == 116 && cli_argv_byte(idx, 13) == 104) ? 1 : 0;

/// Return 1 when CLI arg `idx` equals `--auth-token`.
fn ws_flag_is_auth_tok(idx:int) -> int =
  (ws_argv_len(idx) == 12 &&
   cli_argv_byte(idx, 0) == 45 && cli_argv_byte(idx, 1) == 45 &&
   cli_argv_byte(idx, 2) == 97 && cli_argv_byte(idx, 3) == 117 &&
   cli_argv_byte(idx, 4) == 116 && cli_argv_byte(idx, 5) == 104 &&
   cli_argv_byte(idx, 6) == 45 && cli_argv_byte(idx, 7) == 116 &&
   cli_argv_byte(idx, 8) == 111 && cli_argv_byte(idx, 9) == 107 &&
   cli_argv_byte(idx, 10) == 101 && cli_argv_byte(idx, 11) == 110) ? 1 : 0;

/// Scan CLI flags at position `i+1` and store port/max_reqs/auth config into arena `b`.
fn ws_parse_flags_step(b:int, i:int, argc:int) -> int =
  let idx = i + 1 in
  idx >= argc ? b :
  (ws_flag_is_port(idx) == 1 && idx + 1 < argc ?
     (let _p = buf_set_u64(b, 8320, ws_parse_arg_u64(idx + 1)) in b) :
  (ws_flag_is_max_reqs(idx) == 1 && idx + 1 < argc ?
     (let _m = buf_set_u64(b, 8328, ws_parse_arg_u64(idx + 1)) in b) :
  (ws_flag_is_req_auth(idx) == 1 ?
     (let _r = buf_set_u64(b, 8264, 1) in b) :
  (ws_flag_is_auth_tok(idx) == 1 && idx + 1 < argc ?
     (let _a = buf_set_u64(b, 8272, idx + 1) in
      let _l = buf_set_u64(b, 8280, ws_argv_len(idx + 1)) in b) : b))));

/// Populate IPv4 sockaddr_in at `b+8192` for `127.0.0.1:port`.
fn ws_init_sockaddr(b:int, port:int) -> int =
  let _z0 = buf_set_u64(b, 8192, 0) in
  let _z1 = buf_set_u64(b, 8200, 0) in
  let _af = buf_set_byte(b, 8192, 2) in
  let _af1 = buf_set_byte(b, 8193, 0) in
  let _ph = buf_set_byte(b, 8194, (port >> 8) & 255) in
  let _pl = buf_set_byte(b, 8195, port & 255) in
  let _ip0 = buf_set_byte(b, 8196, 127) in
  let _ip1 = buf_set_byte(b, 8197, 0) in
  let _ip2 = buf_set_byte(b, 8198, 0) in
  let _ip3 = buf_set_byte(b, 8199, 1) in
  let _one = buf_set_u64(b, 8208, 1) in
  b;

/// Scan for path end (SP, ?, CR, LF) starting from `b+8232`.
fn ws_path_end_step(b:int, i:int) -> int =
  let st = buf_u64(b, 8232) in
  let rlen = buf_u64(b, 8224) in
  let done = buf_u64(b, 8240) in
  let pos = st + i in
  done != 0 ? b :
  (pos >= rlen ? (let _u = buf_set_u64(b, 8240, i) in b) :
   (let ch = buf_byte(b, pos) in
    (ch == 32 || ch == 63 || ch == 13 || ch == 10) ?
      (let _u = buf_set_u64(b, 8240, i) in b) : b));

/// Scan request line query string for `t=` parameter start.
fn ws_find_t_step(b:int, i:int) -> int =
  let qst = buf_u64(b, 8232) + buf_u64(b, 8240) in
  let rlen = buf_u64(b, 8224) in
  let found = buf_u64(b, 8304) in
  let pos = qst + i in
  (found != 0 || pos + 2 >= rlen) ? b :
  (let c0 = buf_byte(b, pos) in
   (c0 == 32 || c0 == 13 || c0 == 10) ? b :
   (((c0 == 63 || c0 == 38) && buf_byte(b, pos + 1) == 116 && buf_byte(b, pos + 2) == 61) ?
     (let _f = buf_set_u64(b, 8304, 1) in
      let _s = buf_set_u64(b, 8288, pos + 3) in b) : b));

/// Scan query parameter `t=` value end (`&`, SP, CR, LF).
fn ws_t_end_step(b:int, i:int) -> int =
  let st = buf_u64(b, 8288) in
  let rlen = buf_u64(b, 8224) in
  let done = buf_u64(b, 8296) in
  let pos = st + i in
  done != 0 ? b :
  (pos >= rlen ? (let _u = buf_set_u64(b, 8296, i) in b) :
   (let ch = buf_byte(b, pos) in
    (ch == 38 || ch == 32 || ch == 13 || ch == 10) ?
      (let _u = buf_set_u64(b, 8296, i) in b) : b));

/// Accumulate constant-time XOR diff between query `t=` and configured CLI auth token.
fn ws_ct_cmp_step(b:int, i:int) -> int =
  let aidx = buf_u64(b, 8272) in
  let tlen = buf_u64(b, 8280) in
  let qst = buf_u64(b, 8288) in
  let qln = buf_u64(b, 8296) in
  let a = i < tlen ? cli_argv_byte(aidx, i) : 0 in
  let c = i < qln ? buf_byte(b, qst + i) : 0 in
  let d = buf_u64(b, 8312) | (a ^ c) in
  let _w = buf_set_u64(b, 8312, d) in
  b;

/// Verify constant-time `?t=` auth check; returns 1 if allowed, 0 if 403 Forbidden.
fn ws_check_auth(b:int) -> int =
  buf_u64(b, 8264) == 0 ? 1 :
  (let _z0 = buf_set_u64(b, 8304, 0) in
   let _z1 = buf_set_u64(b, 8288, 0) in
   let _z2 = buf_set_u64(b, 8296, 0) in
   let _z3 = buf_set_u64(b, 8312, 0) in
   let b1 = iterate(ws_find_t_step, 128, b) in
   buf_u64(b1, 8304) == 0 ? 0 :
   (let b2 = iterate(ws_t_end_step, 64, b1) in
    let tlen = buf_u64(b2, 8280) in
    let qln = buf_u64(b2, 8296) in
    let _ld = buf_set_u64(b2, 8312, tlen ^ qln) in
    let b3 = iterate(ws_ct_cmp_step, 64, b2) in
    (tlen > 0 && buf_u64(b3, 8312) == 0) ? 1 : 0));

/// Return 1 when request starts with "GET ".
fn ws_is_get(b:int, rlen:int) -> int =
  (rlen >= 5 &&
   buf_byte(b, 0) == 71 && buf_byte(b, 1) == 69 &&
   buf_byte(b, 2) == 84 && buf_byte(b, 3) == 32) ? 1 : 0;


/// Match slice at `b+st..st+ln` against `/health` (len 7).
fn ws_is_health(b:int, st:int, ln:int) -> int =
  (ln == 7 && buf_byte(b, st + 0) == 47 && buf_byte(b, st + 1) == 104 && buf_byte(b, st + 2) == 101 && buf_byte(b, st + 3) == 97 && buf_byte(b, st + 4) == 108 && buf_byte(b, st + 5) == 116 && buf_byte(b, st + 6) == 104) ? 1 : 0;

/// Match slice at `b+st..st+ln` against `/tabs` (len 5).
fn ws_is_tabs(b:int, st:int, ln:int) -> int =
  (ln == 5 && buf_byte(b, st + 0) == 47 && buf_byte(b, st + 1) == 116 && buf_byte(b, st + 2) == 97 && buf_byte(b, st + 3) == 98 && buf_byte(b, st + 4) == 115) ? 1 : 0;

/// Match slice at `b+st..st+ln` against `/ctl-status` (len 11).
fn ws_is_ctl_status(b:int, st:int, ln:int) -> int =
  (ln == 11 && buf_byte(b, st + 0) == 47 && buf_byte(b, st + 1) == 99 && buf_byte(b, st + 2) == 116 && buf_byte(b, st + 3) == 108 && buf_byte(b, st + 4) == 45 && buf_byte(b, st + 5) == 115 && buf_byte(b, st + 6) == 116 && buf_byte(b, st + 7) == 97 && buf_byte(b, st + 8) == 116 && buf_byte(b, st + 9) == 117 && buf_byte(b, st + 10) == 115) ? 1 : 0;

/// Match slice at `b+st..st+ln` against `/ctl-audit` (len 10).
fn ws_is_ctl_audit(b:int, st:int, ln:int) -> int =
  (ln == 10 && buf_byte(b, st + 0) == 47 && buf_byte(b, st + 1) == 99 && buf_byte(b, st + 2) == 116 && buf_byte(b, st + 3) == 108 && buf_byte(b, st + 4) == 45 && buf_byte(b, st + 5) == 97 && buf_byte(b, st + 6) == 117 && buf_byte(b, st + 7) == 100 && buf_byte(b, st + 8) == 105 && buf_byte(b, st + 9) == 116) ? 1 : 0;

/// Match slice at `b+st..st+ln` against `/clipboard` (len 10).
fn ws_is_clipboard(b:int, st:int, ln:int) -> int =
  (ln == 10 && buf_byte(b, st + 0) == 47 && buf_byte(b, st + 1) == 99 && buf_byte(b, st + 2) == 108 && buf_byte(b, st + 3) == 105 && buf_byte(b, st + 4) == 112 && buf_byte(b, st + 5) == 98 && buf_byte(b, st + 6) == 111 && buf_byte(b, st + 7) == 97 && buf_byte(b, st + 8) == 114 && buf_byte(b, st + 9) == 100) ? 1 : 0;

/// Classify HTTP request into route ID: 1=/health, 2=/tabs, 3=/ctl-status, 4=/ctl-audit, 5=/clipboard, 403, 404, 405.
fn ws_classify_req(b:int, rlen:int) -> int =
  ws_is_get(b, rlen) == 0 ? 405 :
  (let _s = buf_set_u64(b, 8232, 4) in
   let _l = buf_set_u64(b, 8240, 0) in
   let b1 = iterate(ws_path_end_step, 64, b) in
   let st = buf_u64(b1, 8232) in
   let ln = buf_u64(b1, 8240) in
   ws_check_auth(b1) == 0 ? 403 :
   (ws_is_health(b1, st, ln) == 1 ? 1 :
   (ws_is_tabs(b1, st, ln) == 1 ? 2 :
   (ws_is_ctl_status(b1, st, ln) == 1 ? 3 :
   (ws_is_ctl_audit(b1, st, ln) == 1 ? 4 :
   (ws_is_clipboard(b1, st, ln) == 1 ? 5 : 404))))));


/// Write exact HTTP/1.1 response (190 B) for `ws_resp_health`.
fn ws_resp_health(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 4282482837169335919, 8) in
  let b_7 = ws_put_q(b_6, 8387236816145113888, 8) in
  let b_8 = ws_put_q(b_7, 724296882720109885, 8) in
  let b_9 = ws_put_q(b_8, 8017301675215905091, 8) in
  let b_10 = ws_put_q(b_9, 7935406780827464814, 8) in
  let b_11 = ws_put_q(b_10, 965303518161481071, 8) in
  let b_12 = ws_put_q(b_11, 8389754706581209866, 8) in
  let b_13 = ws_put_q(b_12, 4208741839360314413, 8) in
  let b_14 = ws_put_q(b_13, 7957652777036953120, 8) in
  let b_15 = ws_put_q(b_14, 4210425200352912750, 8) in
  let b_16 = ws_put_q(b_15, 724346661541536544, 8) in
  let b_17 = ws_put_q(b_16, 8386112018989124109, 8) in
  let b_18 = ws_put_q(b_17, 2480198212592497525, 8) in
  let b_19 = ws_put_q(b_18, 7163386916009878060, 8) in
  let b_20 = ws_put_q(b_19, 7434725446651617893, 8) in
  let b_21 = ws_put_q(b_20, 7311362450906508645, 8) in
  let b_22 = ws_put_q(b_21, 2481031931112944482, 8) in
  let b_23 = ws_put_q(b_22, 4189038638252696108, 8) in
  ws_put_q(b_23, 137676018825521, 6);

/// Write exact HTTP/1.1 response (141 B) for `ws_resp_tabs`.
fn ws_resp_tabs(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 4282482837169335919, 8) in
  let b_7 = ws_put_q(b_6, 8387236816145113888, 8) in
  let b_8 = ws_put_q(b_7, 724296882720109885, 8) in
  let b_9 = ws_put_q(b_8, 8017301675215905091, 8) in
  let b_10 = ws_put_q(b_9, 7935406780827464814, 8) in
  let b_11 = ws_put_q(b_10, 965303518161481071, 8) in
  let b_12 = ws_put_q(b_11, 8389754706581209866, 8) in
  let b_13 = ws_put_q(b_12, 4208741839360314413, 8) in
  let b_14 = ws_put_q(b_13, 7957652777037017376, 8) in
  let b_15 = ws_put_q(b_14, 4210425200352912750, 8) in
  let b_16 = ws_put_q(b_15, 724346661541536544, 8) in
  let b_17 = ws_put_q(b_16, 8314315013501946381, 8) in
  ws_put_q(b_17, 538437171746, 5);

/// Write exact HTTP/1.1 response (158 B) for `ws_resp_ctl_status`.
fn ws_resp_ctl_status(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 4282482837169335919, 8) in
  let b_7 = ws_put_q(b_6, 8387236816145113888, 8) in
  let b_8 = ws_put_q(b_7, 724296882720109885, 8) in
  let b_9 = ws_put_q(b_8, 8017301675215905091, 8) in
  let b_10 = ws_put_q(b_9, 7935406780827464814, 8) in
  let b_11 = ws_put_q(b_10, 965303518161481071, 8) in
  let b_12 = ws_put_q(b_11, 8389754706581209866, 8) in
  let b_13 = ws_put_q(b_12, 4208741839360314413, 8) in
  let b_14 = ws_put_q(b_13, 7957652777037476384, 8) in
  let b_15 = ws_put_q(b_14, 4210425200352912750, 8) in
  let b_16 = ws_put_q(b_15, 724346661541536544, 8) in
  let b_17 = ws_put_q(b_16, 4189028728472013325, 8) in
  let b_18 = ws_put_q(b_17, 8391088104797467252, 8) in
  let b_19 = ws_put_q(b_18, 8224199789172323425, 8) in
  ws_put_q(b_19, 137587018981733, 6);

/// Write exact HTTP/1.1 response (143 B) for `ws_resp_ctl_audit`.
fn ws_resp_ctl_audit(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 4282482837169335919, 8) in
  let b_7 = ws_put_q(b_6, 8387236816145113888, 8) in
  let b_8 = ws_put_q(b_7, 724296882720109885, 8) in
  let b_9 = ws_put_q(b_8, 8017301675215905091, 8) in
  let b_10 = ws_put_q(b_9, 7935406780827464814, 8) in
  let b_11 = ws_put_q(b_10, 965303518161481071, 8) in
  let b_12 = ws_put_q(b_11, 8389754706581209866, 8) in
  let b_13 = ws_put_q(b_12, 4208741839360314413, 8) in
  let b_14 = ws_put_q(b_13, 7957652777037148448, 8) in
  let b_15 = ws_put_q(b_14, 4210425200352912750, 8) in
  let b_16 = ws_put_q(b_15, 724346661541536544, 8) in
  let b_17 = ws_put_q(b_16, 7954894493562112525, 8) in
  ws_put_q(b_17, 35287018487575412, 7);

/// Write exact HTTP/1.1 response (141 B) for `ws_resp_clipboard`.
fn ws_resp_clipboard(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 4282482837169335919, 8) in
  let b_7 = ws_put_q(b_6, 8387236816145113888, 8) in
  let b_8 = ws_put_q(b_7, 724296882720109885, 8) in
  let b_9 = ws_put_q(b_8, 8017301675215905091, 8) in
  let b_10 = ws_put_q(b_9, 7935406780827464814, 8) in
  let b_11 = ws_put_q(b_10, 965303518161481071, 8) in
  let b_12 = ws_put_q(b_11, 8389754706581209866, 8) in
  let b_13 = ws_put_q(b_12, 4208741839360314413, 8) in
  let b_14 = ws_put_q(b_13, 7957652777037017376, 8) in
  let b_15 = ws_put_q(b_14, 4210425200352912750, 8) in
  let b_16 = ws_put_q(b_15, 724346661541536544, 8) in
  let b_17 = ws_put_q(b_16, 8392569455074019853, 8) in
  ws_put_q(b_17, 537443580450, 5);

/// Write exact HTTP/1.1 response (114 B) for `ws_resp_403`.
fn ws_resp_403(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 8245886546850362400, 8) in
  let b_3 = ws_put_q(b_2, 724356496831572322, 8) in
  let b_4 = ws_put_q(b_3, 3275364211029339971, 8) in
  let b_5 = ws_put_q(b_4, 7310503530311219540, 8) in
  let b_6 = ws_put_q(b_5, 7955997335093212280, 8) in
  let b_7 = ws_put_q(b_6, 7310312382841167931, 8) in
  let b_8 = ws_put_q(b_7, 952561239252614516, 8) in
  let b_9 = ws_put_q(b_8, 8389754706581209866, 8) in
  let b_10 = ws_put_q(b_9, 4208741839360314413, 8) in
  let b_11 = ws_put_q(b_10, 7957419925332375840, 8) in
  let b_12 = ws_put_q(b_11, 2322289982652572517, 8) in
  let b_13 = ws_put_q(b_12, 939578201639709795, 8) in
  let b_14 = ws_put_q(b_13, 7234022773011473930, 8) in
  ws_put_q(b_14, 28261, 2);

/// Write exact HTTP/1.1 response (158 B) for `ws_resp_404`.
fn ws_resp_404(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 8390010531036017696, 8) in
  let b_3 = ws_put_q(b_2, 724345540655924768, 8) in
  let b_4 = ws_put_q(b_3, 3275364211029339971, 8) in
  let b_5 = ws_put_q(b_4, 8097789040170924372, 8) in
  let b_6 = ws_put_q(b_5, 8028075772393122928, 8) in
  let b_7 = ws_put_q(b_6, 2322571457796386670, 8) in
  let b_8 = ws_put_q(b_7, 4428275880126670947, 8) in
  let b_9 = ws_put_q(b_8, 4830688085239297141, 8) in
  let b_10 = ws_put_q(b_9, 7957652928840885089, 8) in
  let b_11 = ws_put_q(b_10, 8029390620947608180, 8) in
  let b_12 = ws_put_q(b_11, 724346657247097645, 8) in
  let b_13 = ws_put_q(b_12, 3275364211029339971, 8) in
  let b_14 = ws_put_q(b_13, 2322283407023695180, 8) in
  let b_15 = ws_put_q(b_14, 7957419925332373810, 8) in
  let b_16 = ws_put_q(b_15, 2322289982652572517, 8) in
  let b_17 = ws_put_q(b_16, 939578201639709795, 8) in
  let b_18 = ws_put_q(b_17, 8245935278387264266, 8) in
  let b_19 = ws_put_q(b_18, 7376742736594090530, 8) in
  ws_put_q(b_19, 137586667320687, 6);

/// Write exact HTTP/1.1 response (176 B) for `ws_resp_405`.
fn ws_resp_405(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 8387194681774060576, 8) in
  let b_3 = ws_put_q(b_2, 2338616487853715304, 8) in
  let b_4 = ws_put_q(b_3, 965007783809018945, 8) in
  let b_5 = ws_put_q(b_4, 8389754706581209866, 8) in
  let b_6 = ws_put_q(b_5, 6998658028286858285, 8) in
  let b_7 = ws_put_q(b_6, 7598805550879240304, 8) in
  let b_8 = ws_put_q(b_7, 4282482837169335919, 8) in
  let b_9 = ws_put_q(b_8, 8387236816145113888, 8) in
  let b_10 = ws_put_q(b_9, 724296882720109885, 8) in
  let b_11 = ws_put_q(b_10, 8017301675215905091, 8) in
  let b_12 = ws_put_q(b_11, 7935406780827464814, 8) in
  let b_13 = ws_put_q(b_12, 965303518161481071, 8) in
  let b_14 = ws_put_q(b_13, 8389754706581209866, 8) in
  let b_15 = ws_put_q(b_14, 4208741839360314413, 8) in
  let b_16 = ws_put_q(b_15, 7957652777036952352, 8) in
  let b_17 = ws_put_q(b_16, 4210425200352912750, 8) in
  let b_18 = ws_put_q(b_17, 724346661541536544, 8) in
  let b_19 = ws_put_q(b_18, 8030606864250767885, 8) in
  let b_20 = ws_put_q(b_19, 7526752396643017330, 8) in
  let b_21 = ws_put_q(b_20, 7016454766408459375, 8) in
  ws_put_q(b_21, 9016879790907419756, 8);

/// Build full HTTP/1.1 response for route ID `rid` into `b+4096`.
fn ws_build_resp(b:int, rid:int) -> int =
  let _z = buf_set_u64(b, 8248, 0) in
  rid == 1 ? ws_resp_health(b) :
  (rid == 2 ? ws_resp_tabs(b) :
  (rid == 3 ? ws_resp_ctl_status(b) :
  (rid == 4 ? ws_resp_ctl_audit(b) :
  (rid == 5 ? ws_resp_clipboard(b) :
  (rid == 403 ? ws_resp_403(b) :
  (rid == 404 ? ws_resp_404(b) : ws_resp_405(b)))))));

/// Write remaining HTTP response bytes to socket fd, retrying short writes, EINTR (-4), and EAGAIN (-11).
effect(write) fn ws_write_all_step(off:int, i:int, fd:int, ptr:int, total:int) -> int =
  (off < 0 || off >= total) ? off :
  (let w = sys_write(fd, ptr + off, total - off) in
   (w == -4 || w == -11) ? off :
   w <= 0 ? -1 :
   off + w);

/// Handle one accepted client socket connection end-to-end.
effect(net_tcp, read, write, close) fn ws_serve_one(b:int, i:int) -> int =
  let lfd = buf_u64(b, 8216) in
  let cfd = sys_accept(lfd, 0, 0) in
  cfd < 0 ? b :
  (let _tv0 = buf_set_u64(b, 9216, 30) in
   let _tv1 = buf_set_u64(b, 9224, 0) in
   let _rto = sys_setsockopt(cfd, 1, 20, b + 9216 + ((_tv0 + _tv1) & 0), 16) in
   let _sto = sys_setsockopt(cfd, 1, 21, b + 9216 + (_rto & 0), 16) in
   let rn = sys_read(cfd, b + (_sto & 0), 4096) in
   let rlen = rn > 0 ? rn : 0 in
   let _rl = buf_set_u64(b, 8224, rlen) in
   let rid = ws_classify_req(b, rlen) in
   let b1 = ws_build_resp(b, rid) in
   let _w = iterate(ws_write_all_step, 64, 0, cfd, b1 + 4096, buf_u64(b1, 8248)) in
   let _cl = sys_close(cfd) in
   let _ok = buf_set_u64(b1, 8256, buf_u64(b1, 8256) + 1) in
   b1);

/// Standalone entrypoint: supports positional `<port> <max_reqs>` or `--port N --max-reqs N [--require-auth --auth-token TOK]`.
effect(mmap, net_tcp, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  argc < 3 ? 1 :
  (let b0 = sys_mmap_rw(65536) in
   let _dp = buf_set_u64(b0, 8320, 0) in
   let _dm = buf_set_u64(b0, 8328, 0) in
   let _da = buf_set_u64(b0, 8264, 0) in
   let _dt = buf_set_u64(b0, 8272, 0) in
   let _dl = buf_set_u64(b0, 8280, 0) in
   let _sa0 = buf_set_u64(b0, 9232, 1) in
   let _sa1 = buf_set_u64(b0, 9240, 0) in
   let _sa2 = buf_set_u64(b0, 9248, 0) in
   let _sa3 = buf_set_u64(b0, 9256, 0) in
   let _sp = sys_rt_sigaction(13, b0 + 9232 + ((_sa0 + _sa1 + _sa2 + _sa3) & 0), 0, 8) in
   let b_cfg = iterate(ws_parse_flags_step, 16, b0 + (_sp & 0), argc) in
   let port = buf_u64(b_cfg, 8320) > 0 ? buf_u64(b_cfg, 8320) : ws_parse_arg_u64(1) in
   let max_reqs = buf_u64(b_cfg, 8328) > 0 ? buf_u64(b_cfg, 8328) : ws_parse_arg_u64(2) in
   (port <= 0 || port > 65535 || max_reqs <= 0) ? 1 :
   (let b1 = ws_init_sockaddr(b_cfg, port) in
    let lfd = sys_socket(2, 1, 0) in
    lfd < 0 ? 2 :
    (let _so = sys_setsockopt(lfd, 1, 2, b1 + 8208, 4) in
     let br = sys_bind(lfd, b1 + 8192, 16) in
     br != 0 ? (let _c = sys_close(lfd) in 3) :
     (let lr = sys_listen(lfd, 16) in
      lr != 0 ? (let _c = sys_close(lfd) in 4) :
      (let _lf = buf_set_u64(b1, 8216, lfd) in
       let b2 = iterate(ws_serve_one, max_reqs, b1) in
       let _cl = sys_close(lfd) in
       buf_u64(b2, 8256) == max_reqs ? 0 : 5)))));

