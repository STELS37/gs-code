// Module: de3-gs-webscreen-http-p2-297930.gs
// Role: Phase 2 pure zero-libc GS HTTP/1.1 server core for gs-gemini-webscreen read-only routes.
// Returns: Exit code 0 after serving max_reqs connections cleanly; non-zero on bind/listen/arg error.
// Effects: Uses mmap, TCP loopback socket syscalls, read, write, and close only. Zero libc or heap.
// Safety: Bounded request buffer (4096 B), strict method check, explicit Content-Length, Connection: close.
// Invariants: DET=2/2 strict W^X zero-libc ELF64, fn params <= 6, iterate() nargs <= 6.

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

/// Return 1 when request starts with "GET ".
fn ws_is_get(b:int, rlen:int) -> int =
  (rlen >= 5 &&
   buf_byte(b, 0) == 71 && buf_byte(b, 1) == 69 &&
   buf_byte(b, 2) == 84 && buf_byte(b, 3) == 32) ? 1 : 0;

/// Match request path slice against exact ASCII bytes of `/health` (len 7).
fn ws_is_health(b:int, st:int, ln:int) -> int =
  (ln == 7 && buf_byte(b, st) == 47 && buf_byte(b, st + 1) == 104 &&
   buf_byte(b, st + 2) == 101 && buf_byte(b, st + 3) == 97 &&
   buf_byte(b, st + 4) == 108 && buf_byte(b, st + 5) == 116 &&
   buf_byte(b, st + 6) == 104) ? 1 : 0;

/// Match request path slice against `/tabs` (len 5).
fn ws_is_tabs(b:int, st:int, ln:int) -> int =
  (ln == 5 && buf_byte(b, st) == 47 && buf_byte(b, st + 1) == 116 &&
   buf_byte(b, st + 2) == 97 && buf_byte(b, st + 3) == 98 &&
   buf_byte(b, st + 4) == 115) ? 1 : 0;

/// Match request path slice against `/ctl-status` (len 11).
fn ws_is_ctl_status(b:int, st:int, ln:int) -> int =
  (ln == 11 && buf_byte(b, st) == 47 && buf_byte(b, st + 1) == 99 &&
   buf_byte(b, st + 2) == 116 && buf_byte(b, st + 3) == 108 &&
   buf_byte(b, st + 4) == 45 && buf_byte(b, st + 5) == 115 &&
   buf_byte(b, st + 6) == 116 && buf_byte(b, st + 7) == 97 &&
   buf_byte(b, st + 8) == 116 && buf_byte(b, st + 9) == 117 &&
   buf_byte(b, st + 10) == 115) ? 1 : 0;

/// Match request path slice against `/ctl-audit` (len 10).
fn ws_is_ctl_audit(b:int, st:int, ln:int) -> int =
  (ln == 10 && buf_byte(b, st) == 47 && buf_byte(b, st + 1) == 99 &&
   buf_byte(b, st + 2) == 116 && buf_byte(b, st + 3) == 108 &&
   buf_byte(b, st + 4) == 45 && buf_byte(b, st + 5) == 97 &&
   buf_byte(b, st + 6) == 117 && buf_byte(b, st + 7) == 100 &&
   buf_byte(b, st + 8) == 105 && buf_byte(b, st + 9) == 116) ? 1 : 0;

/// Match request path slice against `/clipboard` (len 10).
fn ws_is_clipboard(b:int, st:int, ln:int) -> int =
  (ln == 10 && buf_byte(b, st) == 47 && buf_byte(b, st + 1) == 99 &&
   buf_byte(b, st + 2) == 108 && buf_byte(b, st + 3) == 105 &&
   buf_byte(b, st + 4) == 112 && buf_byte(b, st + 5) == 98 &&
   buf_byte(b, st + 6) == 111 && buf_byte(b, st + 7) == 97 &&
   buf_byte(b, st + 8) == 114 && buf_byte(b, st + 9) == 100) ? 1 : 0;

/// Classify HTTP request into route ID:
///   1=/health, 2=/tabs, 3=/ctl-status, 4=/ctl-audit, 5=/clipboard, 404=not found, 405=non-GET.
fn ws_classify_req(b:int, rlen:int) -> int =
  ws_is_get(b, rlen) == 0 ? 405 :
  (let _s = buf_set_u64(b, 8232, 4) in
   let _d = buf_set_u64(b, 8240, 0) in
   let b1 = iterate(ws_path_end_step, 64, b) in
   let ln = buf_u64(b1, 8240) in
   ws_is_health(b1, 4, ln) == 1 ? 1 :
   (ws_is_tabs(b1, 4, ln) == 1 ? 2 :
   (ws_is_ctl_status(b1, 4, ln) == 1 ? 3 :
   (ws_is_ctl_audit(b1, 4, ln) == 1 ? 4 :
   (ws_is_clipboard(b1, 4, ln) == 1 ? 5 : 404)))));

/// Write exact HTTP/1.1 response (175 B) for `ws_resp_health`.
fn ws_resp_health(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 967833511424650863, 8) in
  let b_7 = ws_put_q(b_6, 4840636673511473930, 8) in
  let b_8 = ws_put_q(b_7, 2322287783780314735, 8) in
  let b_9 = ws_put_q(b_8, 7310027691114983278, 8) in
  let b_10 = ws_put_q(b_9, 7162252202994764301, 8) in
  let b_11 = ws_put_q(b_10, 7810121614123559284, 8) in
  let b_12 = ws_put_q(b_11, 7957652777040442223, 8) in
  let b_13 = ws_put_q(b_12, 7954848074930480500, 8) in
  let b_14 = ws_put_q(b_13, 950319033421952103, 8) in
  let b_15 = ws_put_q(b_14, 7022364310907784458, 8) in
  let b_16 = ws_put_q(b_15, 7741443917554611572, 8) in
  let b_17 = ws_put_q(b_16, 7599387201283173410, 8) in
  let b_18 = ws_put_q(b_17, 3275074750730364259, 8) in
  let b_19 = ws_put_q(b_18, 8587635987401500007, 8) in
  let b_20 = ws_put_q(b_19, 7954875858789032549, 8) in
  let b_21 = ws_put_q(b_20, 2482735117536209954, 8) in
  ws_put_q(b_21, 35245060819333434, 7);

/// Write exact HTTP/1.1 response (126 B) for `ws_resp_tabs`.
fn ws_resp_tabs(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 967833511424650863, 8) in
  let b_7 = ws_put_q(b_6, 4840636673511473930, 8) in
  let b_8 = ws_put_q(b_7, 2322287783780314735, 8) in
  let b_9 = ws_put_q(b_8, 7310027691114983278, 8) in
  let b_10 = ws_put_q(b_9, 7162252202994764301, 8) in
  let b_11 = ws_put_q(b_10, 7810121614123559284, 8) in
  let b_12 = ws_put_q(b_11, 7957652777040442223, 8) in
  let b_13 = ws_put_q(b_12, 7954848074930480500, 8) in
  let b_14 = ws_put_q(b_13, 950595010840523879, 8) in
  let b_15 = ws_put_q(b_14, 7089074979899837706, 8) in
  ws_put_q(b_15, 137839915967091, 6);

/// Write exact HTTP/1.1 response (143 B) for `ws_resp_ctl_status`.
fn ws_resp_ctl_status(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 967833511424650863, 8) in
  let b_7 = ws_put_q(b_6, 4840636673511473930, 8) in
  let b_8 = ws_put_q(b_7, 2322287783780314735, 8) in
  let b_9 = ws_put_q(b_8, 7310027691114983278, 8) in
  let b_10 = ws_put_q(b_9, 7162252202994764301, 8) in
  let b_11 = ws_put_q(b_10, 7810121614123559284, 8) in
  let b_12 = ws_put_q(b_11, 7957652777040442223, 8) in
  let b_13 = ws_put_q(b_12, 7954848074930480500, 8) in
  let b_14 = ws_put_q(b_13, 952566435189126247, 8) in
  let b_15 = ws_put_q(b_14, 2480198213681417482, 8) in
  let b_16 = ws_put_q(b_15, 8296242277843629114, 8) in
  let b_17 = ws_put_q(b_16, 2466321625225912692, 8) in
  ws_put_q(b_17, 35222276859323762, 7);

/// Write exact HTTP/1.1 response (128 B) for `ws_resp_ctl_audit`.
fn ws_resp_ctl_audit(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 967833511424650863, 8) in
  let b_7 = ws_put_q(b_6, 4840636673511473930, 8) in
  let b_8 = ws_put_q(b_7, 2322287783780314735, 8) in
  let b_9 = ws_put_q(b_8, 7310027691114983278, 8) in
  let b_10 = ws_put_q(b_9, 7162252202994764301, 8) in
  let b_11 = ws_put_q(b_10, 7810121614123559284, 8) in
  let b_12 = ws_put_q(b_11, 7957652777040442223, 8) in
  let b_13 = ws_put_q(b_12, 7954848074930480500, 8) in
  let b_14 = ws_put_q(b_13, 951157960793945191, 8) in
  let b_15 = ws_put_q(b_14, 7311142243850128650, 8) in
  ws_put_q(b_15, 9033476732819305582, 8);

/// Write exact HTTP/1.1 response (126 B) for `ws_resp_clipboard`.
fn ws_resp_clipboard(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 957946345412375072, 8) in
  let b_3 = ws_put_q(b_2, 8389754706581209866, 8) in
  let b_4 = ws_put_q(b_3, 6998658028286858285, 8) in
  let b_5 = ws_put_q(b_4, 7598805550879240304, 8) in
  let b_6 = ws_put_q(b_5, 967833511424650863, 8) in
  let b_7 = ws_put_q(b_6, 4840636673511473930, 8) in
  let b_8 = ws_put_q(b_7, 2322287783780314735, 8) in
  let b_9 = ws_put_q(b_8, 7310027691114983278, 8) in
  let b_10 = ws_put_q(b_9, 7162252202994764301, 8) in
  let b_11 = ws_put_q(b_10, 7810121614123559284, 8) in
  let b_12 = ws_put_q(b_11, 7957652777040442223, 8) in
  let b_13 = ws_put_q(b_12, 7954848074930480500, 8) in
  let b_14 = ws_put_q(b_13, 950595010840523879, 8) in
  let b_15 = ws_put_q(b_14, 8675467948641094922, 8) in
  ws_put_q(b_15, 137585556595316, 6);

/// Write exact HTTP/1.1 response (143 B) for `ws_resp_404`.
fn ws_resp_404(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 8390010531036017696, 8) in
  let b_3 = ws_put_q(b_2, 724345540655924768, 8) in
  let b_4 = ws_put_q(b_3, 3275364211029339971, 8) in
  let b_5 = ws_put_q(b_4, 8097789040170924372, 8) in
  let b_6 = ws_put_q(b_5, 8028075772393122928, 8) in
  let b_7 = ws_put_q(b_6, 724356540033281902, 8) in
  let b_8 = ws_put_q(b_7, 8017301675215905091, 8) in
  let b_9 = ws_put_q(b_8, 7935406780827464814, 8) in
  let b_10 = ws_put_q(b_9, 965303518161481071, 8) in
  let b_11 = ws_put_q(b_10, 8386658456067588874, 8) in
  let b_12 = ws_put_q(b_11, 8028901225765171049, 8) in
  let b_13 = ws_put_q(b_12, 8389765489559954803, 8) in
  let b_14 = ws_put_q(b_13, 7453005811199274597, 8) in
  let b_15 = ws_put_q(b_14, 724289206435342452, 8) in
  let b_16 = ws_put_q(b_15, 8030606864250767885, 8) in
  let b_17 = ws_put_q(b_16, 6878245049712910962, 8) in
  ws_put_q(b_17, 35222186834095974, 7);

/// Write exact HTTP/1.1 response (161 B) for `ws_resp_405`.
fn ws_resp_405(b:int) -> int =
  let b_1 = ws_put_q(b, 3543824036068086856, 8) in
  let b_2 = ws_put_q(b_1, 8387194681774060576, 8) in
  let b_3 = ws_put_q(b_2, 2338616487853715304, 8) in
  let b_4 = ws_put_q(b_3, 965007783809018945, 8) in
  let b_5 = ws_put_q(b_4, 8389754706581209866, 8) in
  let b_6 = ws_put_q(b_5, 6998658028286858285, 8) in
  let b_7 = ws_put_q(b_6, 7598805550879240304, 8) in
  let b_8 = ws_put_q(b_7, 967833511424650863, 8) in
  let b_9 = ws_put_q(b_8, 4840636673511473930, 8) in
  let b_10 = ws_put_q(b_9, 2322287783780314735, 8) in
  let b_11 = ws_put_q(b_10, 7310027691114983278, 8) in
  let b_12 = ws_put_q(b_11, 7162252202994764301, 8) in
  let b_13 = ws_put_q(b_12, 7810121614123559284, 8) in
  let b_14 = ws_put_q(b_13, 7957652777040442223, 8) in
  let b_15 = ws_put_q(b_14, 7954848074930480500, 8) in
  let b_16 = ws_put_q(b_15, 950315734887068775, 8) in
  let b_17 = ws_put_q(b_16, 8246765066436349194, 8) in
  let b_18 = ws_put_q(b_17, 8387229874819068527, 8) in
  let b_19 = ws_put_q(b_18, 6878245050739093352, 8) in
  let b_20 = ws_put_q(b_19, 2478217258605505633, 8) in
  ws_put_q(b_20, 125, 1);

/// Build full HTTP/1.1 response for route ID `rid` into `b+4096`.
fn ws_build_resp(b:int, rid:int) -> int =
  let _z = buf_set_u64(b, 8248, 0) in
  rid == 1 ? ws_resp_health(b) :
  (rid == 2 ? ws_resp_tabs(b) :
  (rid == 3 ? ws_resp_ctl_status(b) :
  (rid == 4 ? ws_resp_ctl_audit(b) :
  (rid == 5 ? ws_resp_clipboard(b) :
  (rid == 404 ? ws_resp_404(b) : ws_resp_405(b))))));

/// Handle one accepted client socket connection end-to-end.
effect(net_tcp, read, write, close) fn ws_serve_one(b:int, i:int) -> int =
  let lfd = buf_u64(b, 8216) in
  let cfd = sys_accept(lfd, 0, 0) in
  cfd < 0 ? b :
  (let rn = sys_read(cfd, b, 4096) in
   let rlen = rn > 0 ? rn : 0 in
   let _rl = buf_set_u64(b, 8224, rlen) in
   let rid = ws_classify_req(b, rlen) in
   let b1 = ws_build_resp(b, rid) in
   let _w = sys_write(cfd, b1 + 4096, buf_u64(b1, 8248)) in
   let _cl = sys_close(cfd) in
   let _ok = buf_set_u64(b1, 8256, buf_u64(b1, 8256) + 1) in
   b1);

/// Standalone entrypoint: <port> <max_reqs>.
effect(mmap, net_tcp, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  argc < 3 ? 1 :
  (let port = ws_parse_arg_u64(1) in
   let max_reqs = ws_parse_arg_u64(2) in
   (port <= 0 || port > 65535 || max_reqs <= 0) ? 1 :
   (let b0 = sys_mmap_rw(65536) in
    let b1 = ws_init_sockaddr(b0, port) in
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
