// Pure-GS zero-libc policy & layout logic core for the remaining 5 integration/*.mjs modules (C-FREEZE: zero C):
//   - integration/http/frontend.mjs & verify.mjs (loopback origin match, timeout budget, outcome tagging)
//   - integration/native-http1/build.mjs (HTTP/1 status 100..599, u32 word bounds, zero-libc runtime policy)
//   - integration/native-json/build-stream.mjs (JSON stream depth 0..1000000, stateWords formula)
//   - integration/native-json/runtime.mjs (word padding, aligned inputBase, Wasm memory grow pages)
//
// Non-recursive Frame ABI v1:
//   --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//   mode=0: http_origin_and_timeout(origin_match, elapsed_ms, limit_ms, redirect_flag)
//     -> out[0]=0, out[1]=0 ok / 1 origin_err / 2 timeout / 3 redirect_disallowed
//   mode=1: http1_status_valid(status)
//     -> out[0]=0, out[1]=1 valid (100..599) / 0 invalid
//   mode=2: http1_zero_libc_policy(has_interp, has_dyn, has_libc)
//     -> out[0]=0, out[1]=1 compliant / 0 rejected
//   mode=3: http1_u32_valid(val)
//     -> out[0]=0, out[1]=1 valid (0..4294967295) / 0 invalid
//   mode=4: json_stream_state_words(depth)
//     -> out[0]=0 ok / 1 bad_depth, out[1]=16 + 10*(depth+1)
//   mode=5: json_padded_words(raw_bytes)
//     -> out[0]=0 ok / 1 bad_len, out[1]=ceil(raw_bytes / 4)
//   mode=6: json_wasm_input_base(base, state_len)
//     -> out[0]=0 ok / 1 bad_args, out[1]=ceil((base + state_len*4 + 64)/4)*4
//   mode=7: json_wasm_grow_pages(cur_bytes, need_bytes)
//     -> out[0]=0 ok / 1 bad_args, out[1]=missing > 0 ? ceil(missing / 65536) : 0
//   mode=8: selftest() -> out[0]=0 if 10/10 PASS else 1, out[1]=passed

fn ip_res2(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ip_origin_rc(match: int, elapsed: int, limit: int, redir: int) -> int =
  match == 0 ? 1 :
  ((elapsed < 0 || limit <= 0 || elapsed > limit) ? 2 :
  (redir != 0 ? 3 : 0));

fn ip_status_ok(status: int) -> int =
  (status >= 100 && status <= 599) ? 1 : 0;

fn ip_zlibc_ok(has_i: int, has_d: int, has_l: int) -> int =
  (has_i == 0 && has_d == 0 && has_l == 0) ? 1 : 0;

fn ip_u32_ok(v: int) -> int =
  (v >= 0 && v <= 4294967295) ? 1 : 0;

fn ip_state_words(depth: int) -> int =
  16 + 10 * (depth + 1);

fn ip_padded_words(raw_len: int) -> int =
  (raw_len + 3) / 4;

fn ip_input_base(base: int, st_len: int) -> int =
  let raw = base + st_len * 4 + 64 in
  ((raw + 3) / 4) * 4;

fn ip_grow_pages(cur_b: int, need_b: int) -> int =
  let missing = need_b - cur_b in
  missing <= 0 ? 0 : ((missing + 65535) / 65536);

fn gs_integration_policy_logic_gs(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    ip_res2(buf, 0, ip_origin_rc(
      ints_get(buf, 1, 0), ints_get(buf, 2, -1), ints_get(buf, 3, 0), ints_get(buf, 4, 0))) :
  (mode == 1 ?
    ip_res2(buf, 0, ip_status_ok(ints_get(buf, 1, 0))) :
  (mode == 2 ?
    ip_res2(buf, 0, ip_zlibc_ok(ints_get(buf, 1, 1), ints_get(buf, 2, 1), ints_get(buf, 3, 1))) :
  (mode == 3 ?
    ip_res2(buf, 0, ip_u32_ok(ints_get(buf, 1, -1))) :
  (mode == 4 ?
    (let depth = ints_get(buf, 1, -1) in
     (depth < 0 || depth > 1000000) ? ip_res2(buf, 1, 0) :
     ip_res2(buf, 0, ip_state_words(depth))) :
  (mode == 5 ?
    (let raw = ints_get(buf, 1, -1) in
     raw < 0 ? ip_res2(buf, 1, 0) :
     ip_res2(buf, 0, ip_padded_words(raw))) :
  (mode == 6 ?
    (let base = ints_get(buf, 1, -1) in
     let st = ints_get(buf, 2, -1) in
     (base < 0 || st < 0) ? ip_res2(buf, 1, 0) :
     ip_res2(buf, 0, ip_input_base(base, st))) :
  (mode == 7 ?
    (let cur = ints_get(buf, 1, -1) in
     let need = ints_get(buf, 2, -1) in
     (cur < 0 || need < 0) ? ip_res2(buf, 1, 0) :
     ip_res2(buf, 0, ip_grow_pages(cur, need))) :
  (mode == 8 ?
    (let t1 = (ip_origin_rc(1, 200, 5000, 0) == 0) ? 1 : 0 in
     let t2 = (ip_origin_rc(0, 200, 5000, 0) == 1) ? 1 : 0 in
     let t3 = (ip_origin_rc(1, 6000, 5000, 0) == 2) ? 1 : 0 in
     let t4 = (ip_status_ok(200) == 1 && ip_status_ok(99) == 0 && ip_status_ok(600) == 0) ? 1 : 0 in
     let t5 = (ip_zlibc_ok(0, 0, 0) == 1 && ip_zlibc_ok(1, 0, 0) == 0) ? 1 : 0 in
     let t6 = (ip_u32_ok(0) == 1 && ip_u32_ok(4294967295) == 1 && ip_u32_ok(-1) == 0) ? 1 : 0 in
     let t7 = (ip_state_words(64) == 666) ? 1 : 0 in
     let t8 = (ip_padded_words(0) == 0 && ip_padded_words(1) == 1 && ip_padded_words(5) == 2) ? 1 : 0 in
     let t9 = (ip_input_base(64, 10) == 168) ? 1 : 0 in
     let t10 = (ip_grow_pages(65536, 65536) == 0 && ip_grow_pages(65536, 65537) == 1) ? 1 : 0 in
     let p = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 in
     ip_res2(buf, p == 10 ? 0 : 1, p)) :
  ip_res2(buf, 2, -1)))))))));
