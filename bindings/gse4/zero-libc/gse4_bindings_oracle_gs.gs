// Pure-GS zero-libc oracle & validation core for bindings/gse4/ (C-FREEZE: zero C):
//   - bindings/gse4/gse4_http_json_client.mjs
//   - bindings/gse4/gse4_unix_sock_client.mjs
//
// Non-recursive Frame ABI v1:
//   --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//   mode=0: gse4_http_status(s) -> (0, http_code)
//   mode=1: gse4_wire_bytes(req_len, auth_len) -> (0, bytes) | (1, -1)
//   mode=2: gse4_json_budget_bytes(req_len, auth_len) -> (0, bytes) | (1, -1)
//   mode=3: gse4_slice_checksum(len, req[0..len-1]) (len<=8) -> (0, i32) | (1, -1)
//   mode=4: gse4_expected_tag(opcode, nonce, pid, role, cap, len, req[0..len-1]) (len<=8)
//           -> (0, i32) | (1, -1)
//   mode=5: gse4_unix_validate_path_len(len) -> (0, len) | (1, -1)
//   mode=6: gse4_unix_validate_frame_len(plen, raw_len) -> (0, words) | (1, -1)
//   mode=7: gse4_http_body_ok(body_bytes) -> (0, body_bytes) | (1, -1)
//   mode=8: gse4_cap_mask_valid(mask) -> (0, mask) | (1, -1)
//   mode=9: selftest() -> (0, 8) | (1, passed)
//   default: (2, -1)

fn gse4_res2(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn gse4_i32(x: int) -> int =
  let m = ((x % 4294967296) + 4294967296) % 4294967296 in
  m >= 2147483648 ? m - 4294967296 : m;

fn gse4_http_status(s: int) -> int =
  s == 0 ? 200 :
  (s == 1 || s == 2 || s == 4 ? 400 :
  (s == 3 ? 413 :
  (s == 5 ? 403 :
  (s == 6 ? 408 :
  (s == 7 ? 401 : 500)))));

fn gse4_wire_bytes(req_len: int, auth_len: int) -> int =
  (req_len < 0 || req_len > 64 || auth_len < 5 || auth_len > 16) ? -1 :
  (8 + req_len + auth_len) * 4;

fn gse4_json_budget(req_len: int, auth_len: int) -> int =
  let wb = gse4_wire_bytes(req_len, auth_len) in
  wb < 0 ? -1 : 128 + wb * 4;

fn gse4_step(a: int, v: int, i: int) -> int =
  gse4_i32(a + gse4_i32(v) * (i + 3) + (i + 1));

fn gse4_slice_cs(buf: ints, off: int, n: int) -> int =
  n == 0 ? 0 :
  (let a0 = gse4_step(17, ints_get(buf, off + 0, 0), 0) in
   let a1 = n > 1 ? gse4_step(a0, ints_get(buf, off + 1, 0), 1) : a0 in
   let a2 = n > 2 ? gse4_step(a1, ints_get(buf, off + 2, 0), 2) : a1 in
   let a3 = n > 3 ? gse4_step(a2, ints_get(buf, off + 3, 0), 3) : a2 in
   let a4 = n > 4 ? gse4_step(a3, ints_get(buf, off + 4, 0), 4) : a3 in
   let a5 = n > 5 ? gse4_step(a4, ints_get(buf, off + 5, 0), 5) : a4 in
   let a6 = n > 6 ? gse4_step(a5, ints_get(buf, off + 6, 0), 6) : a5 in
   n > 7 ? gse4_step(a6, ints_get(buf, off + 7, 0), 7) : a6);

fn gse4_tag(opcode: int, nonce: int, pid: int, role: int, cap: int, cs: int) -> int =
  gse4_i32(131 + pid * 17 + role * 29 + cap * 7 + nonce * 13 + opcode * 19 + cs);

fn gse4_unix_frame_words(plen: int, raw_len: int) -> int =
  (plen < 16 || plen > 4096 || (plen % 4) != 0 || raw_len != 4 + plen) ? -1 :
  plen / 4;

fn gse4_bindings_oracle_gs(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    gse4_res2(buf, 0, gse4_http_status(ints_get(buf, 1, -1))) :
  (mode == 1 ?
    (let wb = gse4_wire_bytes(ints_get(buf, 1, -1), ints_get(buf, 2, -1)) in
     wb < 0 ? gse4_res2(buf, 1, -1) : gse4_res2(buf, 0, wb)) :
  (mode == 2 ?
    (let jb = gse4_json_budget(ints_get(buf, 1, -1), ints_get(buf, 2, -1)) in
     jb < 0 ? gse4_res2(buf, 1, -1) : gse4_res2(buf, 0, jb)) :
  (mode == 3 ?
    (let n = ints_get(buf, 1, -1) in
     (n < 0 || n > 8) ? gse4_res2(buf, 1, -1) :
     gse4_res2(buf, 0, gse4_slice_cs(buf, 2, n))) :
  (mode == 4 ?
    (let n = ints_get(buf, 6, -1) in
     (n < 0 || n > 8) ? gse4_res2(buf, 1, -1) :
     gse4_res2(buf, 0, gse4_tag(
       ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
       ints_get(buf, 4, 0), ints_get(buf, 5, 0), gse4_slice_cs(buf, 7, n)))) :
  (mode == 5 ?
    (let n = ints_get(buf, 1, 0) in
     (n >= 1 && n <= 107) ? gse4_res2(buf, 0, n) : gse4_res2(buf, 1, -1)) :
  (mode == 6 ?
    (let w = gse4_unix_frame_words(ints_get(buf, 1, -1), ints_get(buf, 2, -1)) in
     w < 0 ? gse4_res2(buf, 1, -1) : gse4_res2(buf, 0, w)) :
  (mode == 7 ?
    (let n = ints_get(buf, 1, -1) in
     (n >= 0 && n <= 65536) ? gse4_res2(buf, 0, n) : gse4_res2(buf, 1, -1)) :
  (mode == 8 ?
    (let m = ints_get(buf, 1, -1) in
     (m >= 0 && m <= 31) ? gse4_res2(buf, 0, m) : gse4_res2(buf, 1, -1)) :
  (mode == 9 ?
    (let t1 = (gse4_http_status(0) == 200 && gse4_http_status(3) == 413 && gse4_http_status(99) == 500) ? 1 : 0 in
     let t2 = (gse4_wire_bytes(0, 5) == 52 && gse4_wire_bytes(64, 16) == 352 && gse4_wire_bytes(65, 5) == -1) ? 1 : 0 in
     let t3 = (gse4_json_budget(0, 5) == 336 && gse4_json_budget(0, 4) == -1) ? 1 : 0 in
     let t4 = (gse4_step(17, 10, 0) == 48 && gse4_step(48, 20, 1) == 130) ? 1 : 0 in
     let t5 = (gse4_tag(2, 1, 1, 1, 1, 0) == 235) ? 1 : 0 in
     let t6 = (gse4_unix_frame_words(16, 20) == 4 && gse4_unix_frame_words(15, 19) == -1) ? 1 : 0 in
     let t7 = (gse4_unix_frame_words(4096, 4100) == 1024 && gse4_unix_frame_words(16, 21) == -1) ? 1 : 0 in
     let t8 = (gse4_i32(4294967296 + 7) == 7) ? 1 : 0 in
     let p = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 in
     gse4_res2(buf, p == 8 ? 0 : 1, p)) :
  gse4_res2(buf, 2, -1))))))))));
