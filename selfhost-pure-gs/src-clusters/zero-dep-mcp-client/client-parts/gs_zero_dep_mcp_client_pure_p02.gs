fn j_skip_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let cur = rd64(c, 0) in
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let stk = o_jstk(m) in
  let sp = rd64(c, 8) in
  let wv = rd64(c, 16) in
  let cur = j_skip_ws(cur) in
  let pos = rd64(cur, 16) in
  (wv != 0) ?
    (sp > 32) ? (let _e = j_set_err(cur, (m + 2191424), 18) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
    (pos >= len) ? (let _e = j_set_err(cur, (m + 2191680), 14) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
    let ch = buf_byte(s, pos) in
    (ch == 34) ?
      let o0 = o_tmp(m) + 704 in
      let o1 = o_tmp(m) + 712 in
      (j_parse_string_span(cur, o0, o1) == 0) ? wr64(wr64(c, 24, 0), 32, 1) :
      (sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) :
      wr64(c, 16, 0)
    : (ch == 123) ?
      let cur = wr64(cur, 16, pos + 1) in
      let cur = j_skip_ws(cur) in
      let p2 = rd64(cur, 16) in
      (p2 < len && buf_byte(s, p2) == 125) ?
        let cur = wr64(cur, 16, p2 + 1) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      :
        let _s = wr64(stk, sp * 8, 1) in
        wr64(wr64(c, 8, sp + 1), 16, 0) + (_s & 0)
    : (ch == 91) ?
      let cur = wr64(cur, 16, pos + 1) in
      let cur = j_skip_ws(cur) in
      let p2 = rd64(cur, 16) in
      (p2 < len && buf_byte(s, p2) == 93) ?
        let cur = wr64(cur, 16, p2 + 1) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      :
        let _s = wr64(stk, sp * 8, 3) in
        wr64(wr64(c, 8, sp + 1), 16, 1) + (_s & 0)
    : (ch == 116) ?
      (pos + 4 <= len && sn_eq(s + pos, 4, (m + 2191936), 4, m) != 0) ?
        let cur = wr64(cur, 16, pos + 4) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      : (let _e = j_set_err(cur, (m + 2192192), 15) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
    : (ch == 102) ?
      (pos + 5 <= len && sn_eq(s + pos, 5, (m + 2192448), 5, m) != 0) ?
        let cur = wr64(cur, 16, pos + 5) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      : (let _e = j_set_err(cur, (m + 2192192), 15) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
    : (ch == 110) ?
      (pos + 4 <= len && sn_eq(s + pos, 4, (m + 2192704), 4, m) != 0) ?
        let cur = wr64(cur, 16, pos + 4) in
        ((sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)) + (cur & 0)
      : (let _e = j_set_err(cur, (m + 2192192), 15) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
    : (ch == 45 || (ch >= 48 && ch <= 57)) ?
      (j_parse_number_i64(cur, 0, 0) == 0) ? wr64(wr64(c, 24, 0), 32, 1) :
      (sp == 0) ? wr64(wr64(c, 24, 1), 32, 1) : wr64(c, 16, 0)
    : (let _e = j_set_err(cur, (m + 2192960), 16) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  :
  // wv == 0: check stack top
  (sp <= 0) ? wr64(wr64(c, 24, 1), 32, 1) :
  let top = rd64(stk, (sp - 1) * 8) in
  (top == 1) ?
    // expect object key + ':' + value
    let o0 = o_tmp(m) + 704 in
    let o1 = o_tmp(m) + 712 in
    (j_parse_string_span(cur, o0, o1) == 0) ? wr64(wr64(c, 24, 0), 32, 1) :
    let cur = j_skip_ws(cur) in
    let p2 = rd64(cur, 16) in
    (p2 >= len || buf_byte(s, p2) != 58) ?
      (let _e = j_set_err(cur, (m + 2193216), 14) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
    :
      let cur = wr64(cur, 16, p2 + 1) in
      let _s = wr64(stk, (sp - 1) * 8, 2) in
      wr64(c, 16, 1) + ((cur + _s) & 0)
  : (top == 2) ?
    // expect ',' or '}'
    (pos >= len) ? (let _e = j_set_err(cur, (m + 2193472), 19) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
    let ch = buf_byte(s, pos) in
    (ch == 125) ?
      let cur = wr64(cur, 16, pos + 1) in
      ((sp - 1 == 0) ? wr64(wr64(c, 24, 1), 32, 1) :
      wr64(wr64(c, 8, sp - 1), 16, 0)) + (cur & 0)
    : (ch == 44) ?
      let cur = wr64(cur, 16, pos + 1) in
      let stk = wr64(stk, (sp - 1) * 8, 1) in
      wr64(c, 16, 0) + ((cur + stk) & 0)
    : (let _e = j_set_err(cur, (m + 2193728), 23) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  : (top == 3) ?
    // array: just finished an element -> expect ',' or ']'
    (pos >= len) ? (let _e = j_set_err(cur, (m + 2193984), 18) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
    let ch = buf_byte(s, pos) in
    (ch == 93) ?
      let cur = wr64(cur, 16, pos + 1) in
      ((sp - 1 == 0) ? wr64(wr64(c, 24, 1), 32, 1) :
      wr64(wr64(c, 8, sp - 1), 16, 0)) + (cur & 0)
    : (ch == 44) ?
      let cur = wr64(cur, 16, pos + 1) in
      wr64(c, 16, 1) + (cur & 0)
    : (let _e = j_set_err(cur, (m + 2194240), 25) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  : wr64(wr64(c, 24, 0), 32, 1);

effect(mmap)
fn j_skip_value(cur:int, init_depth:int) -> int =
  let m = rd64(cur, 40) in
  let c = o_tmp(m) + 640 in
  let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, cur), 8, 0), 16, 1), 24, 0), 32, 0) in
  let cf = iterate(j_skip_step, 1024, c0) in
  (rd64(cf, 32) == 0) ? 0 : rd64(cf, 24) + (init_depth & 0);

effect(mmap)
fn validate_raw_json_obj(s:int, m:int) -> int =
  let len = slen(s, 262144, m) in
  let cur0 = o_cur(m) in
  let cur1 = wr64(wr64(wr64(wr64(wr64(wr64(cur0, 0, s), 8, len), 16, 0), 24, 0), 32, 0), 40, m) in
  let cur2 = j_skip_ws(cur1) in
  let pos = rd64(cur2, 16) in
  (pos >= len || buf_byte(s, pos) != 123) ? 0 :
  let sv = j_skip_value(cur2, 0) in
  (sv == 0) ? 0 :
  let cur3 = j_skip_ws(cur2 + (sv & 0)) in
  (rd64(cur3, 16) == len) ? 1 : 0;

// ---- parse_error_obj ----
// ctx at o_tmp(m)+768: +0=cur, +8=got_code, +16=code, +24=has_msg, +32=ok, +40=done
effect(mmap)
fn parse_err_step(c:int, _it_i:int) -> int =
  (rd64(c, 40) != 0) ? c :
  let cur = rd64(c, 0) in
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let cur = j_skip_ws(cur) in
  let o0 = o_tmp(m) + 704 in
  let o1 = o_tmp(m) + 712 in
  (j_parse_string_span(cur, o0, o1) == 0) ? wr64(wr64(c, 32, 0), 40, 1) :
  let k0 = rd64(o0, 0) in
  let kl = rd64(o1, 0) in
  let cur = j_skip_ws(cur) in
  let p2 = rd64(cur, 16) in
  (p2 >= len || buf_byte(s, p2) != 58) ?
    (let _e = j_set_err(cur, (m + 2193216), 14) in wr64(wr64(c, 32, 0), 40, 1) + (_e & 0))
  :
  let cur = wr64(cur, 16, p2 + 1) in
  let cur = j_skip_ws(cur) in
  let ok_field =
    (sn_eq(s + k0, kl, (m + 2194496), 4, m) != 0) ?
      let p3 = rd64(cur, 16) in
      (p3 >= len || (buf_byte(s, p3) != 45 && (buf_byte(s, p3) < 48 || buf_byte(s, p3) > 57))) ?
        (let _e = j_set_err(cur, (m + 2194752), 18) in (_e & 0))
      :
      let ii = o_tmp(m) + 720 in
      let iv = o_tmp(m) + 728 in
      (j_parse_number_i64(cur, ii, iv) == 0 || rd64(ii, 0) == 0) ?
        (let _e = j_set_err(cur, (m + 2194752), 18) in (_e & 0))
      :
        let _gc = wr64(wr64(c, 8, 1), 16, rd64(iv, 0)) in 1 + (_gc & 0)
    : (sn_eq(s + k0, kl, (m + 2195008), 7, m) != 0) ?
      let m0 = o_tmp(m) + 736 in
      let m1 = o_tmp(m) + 744 in
      (j_parse_string_span(cur, m0, m1) == 0) ?
        (let _e = j_set_err(cur, (m + 2195264), 24) in (_e & 0))
      :
        let _hm = wr64(c, 24, 1) in 1 + (_hm & 0)
    : j_skip_value(cur, 2) in
  (ok_field == 0) ? wr64(wr64(c, 32, 0), 40, 1) :
  let cur = j_skip_ws(cur) in
  let p4 = rd64(cur, 16) in
  (p4 >= len) ? (let _e = j_set_err(cur, (m + 2193472), 19) in wr64(wr64(c, 32, 0), 40, 1) + (_e & 0)) :
  let ch4 = buf_byte(s, p4) in
  (ch4 == 125) ?
    let cur = wr64(cur, 16, p4 + 1) in
    wr64(wr64(c, 32, 1), 40, 1) + (cur & 0)
  : (ch4 == 44) ?
    let cur = wr64(cur, 16, p4 + 1) in c + (cur & 0)
  : (let _e = j_set_err(cur, (m + 2193728), 23) in wr64(wr64(c, 32, 0), 40, 1) + (_e & 0));

effect(mmap)
fn parse_error_obj(cur:int, code_out:int, has_msg_out:int) -> int =
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let code_out = wr64(code_out, 0, 0) in
  let has_msg_out = wr64(has_msg_out, 0, 0) in
  let cur = j_skip_ws(cur) in
  let pos = rd64(cur, 16) in
  (pos >= len || buf_byte(s, pos) != 123) ? (let _e = j_set_err(cur, (m + 2195520), 16) in (_e & 0)) :
  let cur = wr64(cur, 16, pos + 1) in
  let cur = j_skip_ws(cur) in
  let p2 = rd64(cur, 16) in
  (p2 < len && buf_byte(s, p2) == 125) ? (let _e = j_set_err(cur, (m + 2195776), 18) in (_e & 0)) :
  let c = o_tmp(m) + 768 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(c, 0, cur), 8, 0), 16, 0), 24, 0), 32, 0), 40, 0) in
  let cf = iterate(parse_err_step, 1024, c0) in
  (rd64(cf, 32) == 0) ? 0 :
  (rd64(cf, 8) == 0) ? (let _e = j_set_err(cur, (m + 2195776), 18) in (_e & 0)) :
  let _a = wr64(code_out, 0, rd64(cf, 16)) in
  let _b = wr64(has_msg_out, 0, rd64(cf, 24)) in
  1 + ((_a + _b) & 0);

// ---- validate_jsonrpc_line ----
// ctx at o_tmp(m)+832: +0=cur, +8=ri, +16=flags, +24=ok, +32=done
// flags bits: 1=has_jsonrpc, 2=jsonrpc_ok, 4=has_id, 8=has_method, 16=has_result, 32=has_error
effect(mmap)
fn ri_set_err(ri:int, p:int, n:int) -> int =
  wr64(wr64(ri, 72, p), 80, n);

effect(mmap)
fn rpc_field_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let cur = rd64(c, 0) in
  let ri = rd64(c, 8) in
  let s = rd64(cur, 0) in
  let len = rd64(cur, 8) in
  let m = rd64(cur, 40) in
  let fl = rd64(c, 16) in
  let cur = j_skip_ws(cur) in
  let o0 = o_tmp(m) + 704 in
  let o1 = o_tmp(m) + 712 in
  (j_parse_string_span(cur, o0, o1) == 0) ?
    (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  :
  let k0 = rd64(o0, 0) in
  let kl = rd64(o1, 0) in
  let cur = j_skip_ws(cur) in
  let p2 = rd64(cur, 16) in
  (p2 >= len || buf_byte(s, p2) != 58) ?
    (let _e = ri_set_err(ri, (m + 2193216), 14) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0))
  :
  let cur = wr64(cur, 16, p2 + 1) in
  let cur = j_skip_ws(cur) in
  let nfl =
    (sn_eq(s + k0, kl, (m + 2196032), 7, m) != 0) ?
      let v0 = o_tmp(m) + 720 in
      let v1 = o_tmp(m) + 728 in
      (j_parse_string_span(cur, v0, v1) == 0) ?
        (let _e = ri_set_err(ri, (m + 2196288), 23) in (0 - 1) + (_e & 0))
      :
        let is2 = sn_eq(s + rd64(v0, 0), rd64(v1, 0), (m + 2196544), 3, m) in
        (fl | 1 | ((is2 != 0) ? 2 : 0))
    : (sn_eq(s + k0, kl, (m + 2196800), 2, m) != 0) ?
      let p3 = rd64(cur, 16) in
      (p3 >= len) ? (let _e = ri_set_err(ri, (m + 2197056), 10) in (0 - 1) + (_e & 0)) :
      let ch3 = buf_byte(s, p3) in
      (ch3 == 34) ?
        (j_parse_string_span(cur, ri + 24, ri + 32) == 0) ?
          (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in (0 - 1) + (_e & 0))
        : (let _is = wr64(ri, 8, 1) in (fl | 4) + (_is & 0))
      : (ch3 == 45 || (ch3 >= 48 && ch3 <= 57)) ?
        let ii = o_tmp(m) + 720 in
        (j_parse_number_i64(cur, ii, ri + 16) == 0 || rd64(ii, 0) == 0) ?
          (let _e = ri_set_err(ri, (m + 2197056), 10) in (0 - 1) + (_e & 0))
        : (let _is = wr64(ri, 8, 0) in (fl | 4) + (_is & 0))
      : (let _e = ri_set_err(ri, (m + 2197056), 10) in (0 - 1) + (_e & 0))
    : (sn_eq(s + k0, kl, (m + 2197312), 6, m) != 0) ?
      (j_parse_string_span(cur, ri + 40, ri + 48) == 0 || rd64(ri, 48) == 0) ?
        (let _e = ri_set_err(ri, (m + 2197568), 14) in (0 - 1) + (_e & 0))
      : (fl | 8)
    : (sn_eq(s + k0, kl, (m + 2197824), 6, m) != 0) ?
      (j_skip_value(cur, 1) == 0) ?
        (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in (0 - 1) + (_e & 0))
      : (fl | 16)
    : (sn_eq(s + k0, kl, (m + 2198080), 5, m) != 0) ?
      (parse_error_obj(cur, ri + 56, ri + 64) == 0) ?
        (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in (0 - 1) + (_e & 0))
      : (fl | 32)
    :
      (j_skip_value(cur, 1) == 0) ?
        (let _e = ri_set_err(ri, rd64(cur, 24), rd64(cur, 32)) in (0 - 1) + (_e & 0))
      : fl in
  (nfl < 0) ? wr64(wr64(c, 24, 0), 32, 1) :
  let _fl = wr64(c, 16, nfl) in
  let cur = j_skip_ws(cur) in
  let p4 = rd64(cur, 16) in
  (p4 >= len) ? (let _e = ri_set_err(ri, (m + 2193472), 19) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0)) :
  let ch4 = buf_byte(s, p4) in
  (ch4 == 125) ?
    let cur = wr64(cur, 16, p4 + 1) in
    wr64(wr64(c, 24, 1), 32, 1) + ((cur + _fl) & 0)
  : (ch4 == 44) ?
    let cur = wr64(cur, 16, p4 + 1) in c + ((cur + _fl) & 0)
  : (let _e = ri_set_err(ri, (m + 2193728), 23) in wr64(wr64(c, 24, 0), 32, 1) + (_e & 0));

effect(mmap)
fn validate_jsonrpc_line(s:int, len:int, ri:int, m:int) -> int =
  let _z = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ri,
    0, 0), 8, 0), 16, 0), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0), 64, 0), 72, 0), 80, 0) in
  let cur0 = o_cur(m) + (_z & 0) in
  let cur1 = wr64(wr64(wr64(wr64(wr64(wr64(cur0, 0, s), 8, len), 16, 0), 24, 0), 32, 0), 40, m) in
  let cur = j_skip_ws(cur1) in
  let pos = rd64(cur, 16) in
  (pos >= len) ? (let _e = ri_set_err(ri, (m + 2198336), 13) in (_e & 0)) :
  (buf_byte(s, pos) != 123) ? (let _e = ri_set_err(ri, (m + 2198592), 15) in (_e & 0)) :
  let cur2 = j_skip_ws(wr64(cur, 16, pos + 1)) in
  let p2 = rd64(cur2, 16) in
  (p2 < len && buf_byte(s, p2) == 125) ? (let _e = ri_set_err(ri, (m + 2198848), 23) in (_e & 0)) :
  let c = o_tmp(m) + 832 in
  let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, cur2), 8, ri), 16, 0), 24, 0), 32, 0) in
  let cf = iterate(rpc_field_step, 1024, c0) in
  (rd64(cf, 24) == 0) ? 0 :
  let cur3 = j_skip_ws(cur2 + (cf & 0)) in
  (rd64(cur3, 16) != len) ? (let _e = ri_set_err(ri, (m + 2199104), 16) in (_e & 0)) :
  let fl = rd64(cf, 16) in
  ((fl & 3) != 3) ? (let _e = ri_set_err(ri, (m + 2196288), 23) in (_e & 0)) :
  ((fl & 48) == 48) ? (let _e = ri_set_err(ri, (m + 2199360), 26) in (_e & 0)) :
  ((fl & 8) != 0 && (fl & 48) != 0) ? (let _e = ri_set_err(ri, (m + 2199616), 29) in (_e & 0)) :
  ((fl & 16) != 0) ?
    ((fl & 4) == 0) ? (let _e = ri_set_err(ri, (m + 2199872), 19) in (_e & 0)) :
    (let _k = wr64(ri, 0, 1) in 1 + (_k & 0))
  : ((fl & 32) != 0) ?
    ((fl & 4) == 0) ? (let _e = ri_set_err(ri, (m + 2199872), 19) in (_e & 0)) :
    (let _k = wr64(ri, 0, 2) in 1 + (_k & 0))
  : ((fl & 8) != 0) ?
    (let _k = wr64(ri, 0, ((fl & 4) != 0) ? 4 : 3) in 1 + (_k & 0))
  : (let _e = ri_set_err(ri, (m + 2200128), 16) in (_e & 0));

// ---- validate_buf (used by validate-file & validate-stream) ----
// ctx at o_ctx(m): +0=buf, +8=len, +16=pos, +24=lines, +32=res, +40=err, +48=not, +56=req, +64=fail, +72=done, +80=m
effect(mmap)
fn find_nl_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let buf = rd64(c, 0) in
  let i = rd64(c, 8) in
  let len = rd64(c, 16) in
  (i >= len) ? wr64(c, 24, 1) :
  (buf_byte(buf, i) == 10) ? wr64(c, 24, 1) :
  wr64(c, 8, i + 1);

effect(mmap)
fn trim_r_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let buf = rd64(c, 0) in
  let ls = rd64(c, 8) in
  let le = rd64(c, 16) in
  (le <= ls) ? wr64(c, 24, 1) :
  let ch = buf_byte(buf, le - 1) in
  (ch == 13 || ch == 32 || ch == 9) ? wr64(c, 16, le - 1) : wr64(c, 24, 1);

effect(mmap)
fn trim_l_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let buf = rd64(c, 0) in
  let ls = rd64(c, 8) in
  let le = rd64(c, 16) in
  (ls >= le) ? wr64(c, 24, 1) :
  let ch = buf_byte(buf, ls) in
  (ch == 32 || ch == 9) ? wr64(c, 8, ls + 1) : wr64(c, 24, 1);

effect(write, mmap)
fn vbuf_step(c:int, _it_i:int) -> int =
  (rd64(c, 72) != 0) ? c :
  let buf = rd64(c, 0) in
  let len = rd64(c, 8) in
  let i = rd64(c, 16) in
  let m = rd64(c, 80) in
  (i >= len) ? wr64(c, 72, 1) :
  let ls0 = i in
  let end_l = o_tmp(m) + 900 in
  // find newline
  let _el = wr64(end_l, 0, ls0) in
  let scan = o_tmp(m) + 912 in
  let sc0 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, ls0), 16, len), 24, 0) in
  let le0 = rd64(iterate(find_nl_step, len - ls0 + 1, sc0), 8) in
  let ni = (le0 < len) ? (le0 + 1) : le0 in
  let _ni = wr64(c, 16, ni) in
  // trim trailing ws
  let t1 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, ls0), 16, le0), 24, 0) in
  let le = rd64(iterate(trim_r_step, le0 - ls0 + 1, t1), 16) in
  let t2 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, ls0), 16, le), 24, 0) in
  let ls = rd64(iterate(trim_l_step, le - ls0 + 1, t2), 8) in
  (ls == le) ? c + (_ni & 0) :
  let lines = rd64(c, 24) + 1 in
  let _ln = wr64(c, 24, lines) in
  let ri = o_ri(m) in
  (validate_jsonrpc_line(buf + ls, le - ls, ri, m) == 0) ?
    let _w1 = sys_write(2, "{\"ok\":false,\"line\":", 19) in
    let _w2 = out_u64_fd(2, lines, m) in
    let _w3 = sys_write(2, ",\"error\":", 9) in
    let ep = rd64(ri, 72) in
    let el = rd64(ri, 80) in
    let _w4 = (ep != 0) ? out_json_str_fd(2, ep, el, m) : out_json_str_fd(2, (m + 2200384), 7, m) in
    let _w5 = sys_write(2, "}\n", 2) in
    wr64(wr64(c, 64, 1), 72, 1 + ((_w1 + _w2 + _w3 + _w4 + _w5 + _ln + _ni) & 0))
  :
    let k = rd64(ri, 0) in
    ((k == 1) ? wr64(c, 32, rd64(c, 32) + 1) :
    (k == 2) ? wr64(c, 40, rd64(c, 40) + 1) :
    (k == 3) ? wr64(c, 48, rd64(c, 48) + 1) :
    (k == 4) ? wr64(c, 56, rd64(c, 56) + 1) : c) + ((_ln + _ni) & 0);

effect(write, mmap)
fn run_validate_buf(buf:int, len:int, m:int) -> int =
  let c = o_ctx(m) in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c,
    0, buf), 8, len), 16, 0), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0), 64, 0), 72, 0), 80, m) in
  let cf = iterate(vbuf_step, 16384, c0) in
  (rd64(cf, 64) != 0) ? 1 :
  let _w1 = sys_write(1, "{\"ok\":true,\"lines\":", 19) in
  let _w2 = out_u64_fd(1, rd64(cf, 24), m) in
  let _w3 = sys_write(1, ",\"results\":", 11) in
  let _w4 = out_u64_fd(1, rd64(cf, 32), m) in
  let _w5 = sys_write(1, ",\"errors\":", 10) in
  let _w6 = out_u64_fd(1, rd64(cf, 40), m) in
  let _w7 = sys_write(1, ",\"notifications\":", 17) in
  let _w8 = out_u64_fd(1, rd64(cf, 48), m) in
  let _w9 = sys_write(1, ",\"requests\":", 12) in
  let _w10 = out_u64_fd(1, rd64(cf, 56), m) in
  let _w11 = sys_write(1, "}\n", 2) in
  (_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11) & 0;

// ---- filter-env loop ----
effect(write, mmap)
fn fenv_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let buf = rd64(c, 0) in
  let len = rd64(c, 8) in
  let i = rd64(c, 16) in
  let m = rd64(c, 24) in
  (i >= len) ? wr64(c, 32, 1) :
  let scan = o_tmp(m) + 912 in
  let sc0 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, i), 16, len), 24, 0) in
  let le0 = rd64(iterate(find_nl_step, len - i + 1, sc0), 8) in
  let ni = (le0 < len) ? (le0 + 1) : le0 in
  let le = (le0 > i && buf_byte(buf, le0 - 1) == 13) ? (le0 - 1) : le0 in
  let _w = (is_safe_env_line(buf + i, le - i, m) != 0) ?
    (write_all(1, buf + i, le - i, m) + sys_write(1, "\n", 1)) : 0 in
  wr64(c, 16, ni + (_w & 0));

// ---- Time & buffered line reader ----
// lr struct: +0=fd, +8=buf, +16=head, +24=tail, +32=eof
effect(mmap)
fn lr_init(lr:int, fd:int, buf:int) -> int =
  wr64(wr64(wr64(wr64(wr64(lr, 0, fd), 8, buf), 16, 0), 24, 0), 32, 0);

effect(proc, clock_gettime, mmap)
fn now_ms(m:int) -> int =
  let ts = o_ts(m) in
  let _z = wr64(wr64(ts, 0, 0), 8, 0) in
  let r = sys_clock_gettime(1, ts) in
  (r < 0) ? 0 : (rd64(ts, 0) * 1000 + rd64(ts, 8) / 1000000);

effect(mmap)
fn copy_bytes_step(c:int, _it_i:int) -> int =
  (rd64(c, 32) != 0) ? c :
  let src = rd64(c, 0) in
  let dst = rd64(c, 8) in
  let i = rd64(c, 16) in
  let n = rd64(c, 24) in
  (i >= n) ? wr64(c, 32, 1) :
  let _cb = wr_b(dst, i, buf_byte(src, i)) in
  wr64(c, 16, i + 1 + (_cb & 0));

effect(mmap)
fn copy_bytes(src:int, dst:int, n:int, m:int) -> int =
  (n <= 0) ? 0 :
  let c = o_tmp(m) + 960 in
  let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, src), 8, dst), 16, 0), 24, n), 32, 0) in
  let _cb = iterate(copy_bytes_step, n, c0) in (_cb & 0);

// ctx at o_tmp(m)+1024: +0=lr, +8=out, +16=cap, +24=out_len, +32=deadline, +40=rc, +48=done, +56=m
effect(fstat, read, close, proc, clock_gettime, mmap)
fn lr_read_step(c:int, _it_i:int) -> int =
  (rd64(c, 48) != 0) ? c :
  let lr = rd64(c, 0) in
  let out = rd64(c, 8) in
  let cap = rd64(c, 16) in
  let deadline = rd64(c, 32) in
  let m = rd64(c, 56) in
  let buf = rd64(lr, 8) in
  let head = rd64(lr, 16) in
  let tail = rd64(lr, 24) in
  let eof = rd64(lr, 32) in
  let scan = o_tmp(m) + 912 in
  let sc0 = wr64(wr64(wr64(wr64(scan, 0, buf), 8, head), 16, tail), 24, 0) in
  let nlp = rd64(iterate(find_nl_step, tail - head + 1, sc0), 8) in
  (nlp < tail) ?
    let l0 = nlp - head in
    let l = (l0 > 0 && buf_byte(buf, nlp - 1) == 13) ? (l0 - 1) : l0 in
    (l >= cap) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
    let _cp = copy_bytes(buf + head, out, l, m) in
    let _z = wr_b(out, l, 0) in
    let nh = nlp + 1 in
    let _u = (nh == tail) ? wr64(wr64(lr, 16, 0), 24, 0) : wr64(lr, 16, nh) in
    wr64(wr64(wr64(c, 24, l), 40, 1), 48, 1 + ((_cp + _z + _u) & 0))
  : (eof != 0) ?
    (tail > head) ?
      let l0 = tail - head in
      let l = (l0 > 0 && buf_byte(buf, tail - 1) == 13) ? (l0 - 1) : l0 in
      (l >= cap) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
      let _cp = copy_bytes(buf + head, out, l, m) in
      let _z = wr_b(out, l, 0) in
      let _u = wr64(wr64(lr, 16, 0), 24, 0) in
      wr64(wr64(wr64(c, 24, l), 40, 1), 48, 1 + ((_cp + _u) & 0))
    : wr64(wr64(c, 40, 0), 48, 1)
  :
  let rem = tail - head in
  let _mv = (head > 0) ?
    (let _cp = copy_bytes(buf + head, buf, rem, m) in wr64(wr64(lr, 16, 0), 24, rem + (_cp & 0))) : lr in
  let t2 = rd64(lr + (_mv & 0), 24) in
  (t2 >= 262144) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
  let wait_ms = (deadline > 0) ?
    let now = now_ms(m) in
    (now >= deadline) ? (0 - 999) :
    let w = deadline - now in
    (w > 60000) ? 60000 : w
  : (0 - 1) in
  (wait_ms == (0 - 999)) ? wr64(wr64(c, 40, 0 - 1), 48, 1) :
  let pfd = o_pfd(m) in
  let _pf = wr32(wr32(pfd, 0, rd64(lr, 0)), 4, 1) in
  let pr = sys_poll(pfd + (_pf & 0), 1, wait_ms) in
  (pr == 0) ? c + (_pf & 0) :
  (pr < 0) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
  let nr = sys_read(rd64(lr, 0), buf + t2, 262144 - t2) in
  (nr < 0) ? wr64(wr64(c, 40, 0 - 2), 48, 1) :
  (nr == 0) ? (let _ef = wr64(lr, 32, 1) in c + ((_mv + _ef) & 0)) :
  (let _tl = wr64(lr, 24, t2 + nr) in c + ((_mv + _tl) & 0));

// Returns: 1=got line (len written to out_len_ptr), 0=EOF, -1=timeout, -2=err
effect(fstat, read, close, proc, clock_gettime, mmap)
fn lr_read_line(lr:int, out:int, cap:int, out_len_ptr:int, deadline:int, m:int) -> int =
  let c = o_tmp(m) + 1024 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c,
    0, lr), 8, out), 16, cap), 24, 0), 32, deadline), 40, 0 - 2), 48, 0), 56, m) in
  let cf = iterate(lr_read_step, 16384, c0) in
  let _ol = wr64(out_len_ptr, 0, rd64(cf, 24)) in
  rd64(cf, 40) + (_ol & 0);

// ---- Filtered envp builder from /proc/self/environ ----
effect(mmap)
fn envp_scan_step(c:int, _it_i:int) -> int =
  (rd64(c, 40) != 0) ? c :
  let raw = rd64(c, 0) in
  let off = rd64(c, 8) in
  let i = rd64(c, 16) in
  let cnt = rd64(c, 24) in
  let ptrs = rd64(c, 32) in
  let m = rd64(c, 48) in
  (i >= off || cnt >= 255) ? wr64(c, 40, 1) :
  let sl = slen(raw + i, off - i, m) in
  let ncnt = (sl > 0 && is_safe_env_line(raw + i, sl, m) != 0) ?
    (let _ep = wr64(ptrs, cnt * 8, raw + i) in cnt + 1 + (_ep & 0)) : cnt in
  let ni = i + sl + ((i + sl < off) ? 1 : 0) in
  wr64(wr64(c, 16, ni), 24, ncnt);

effect(openat, fstat, read, close, mmap)
fn build_filtered_envp(m:int) -> int =
  let raw = o_env_raw(m) in
  let ptrs = o_env_ptrs(m) in
  let fd = sys_openat(0 - 100, "/proc/self/environ", 131072, 0) in
  let off = (fd < 0) ? 0 :
    let n = read_all_fd(fd, raw, 65535, m) in
    let _c = sys_close(fd) in
    (n < 0) ? 0 : n + (_c & 0) in
  let _z = wr_b(raw, off, 0) in
  let c = o_tmp(m) + 1120 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(c, 0, raw), 8, off), 16, 0), 24, 0), 32, ptrs), 40, 0), 48, m) in
  let cf = iterate(envp_scan_step, 512, c0) in
  let cnt = rd64(cf, 24) in
  let _end = wr64(ptrs, cnt * 8, 0) in
  cnt + (_z & 0) + (_end & 0);

// ---- Child process spawn / close ----
// ch layout: +0=pid, +8=to_child, +16=from_child, +24=alive, +32=exit_status
effect(openat, fstat, read, close, proc, mmap, exit_group)
fn mcp_spawn(ch:int, cwd:int, argv_ptrs:int, m:int) -> int =
  let _i = wr64(wr64(wr64(wr64(wr64(ch, 0, 0 - 1), 8, 0 - 1), 16, 0 - 1), 24, 0), 32, 0 - 1) in
  let in_p = o_in_p(m) in
  let out_p = o_out_p(m) in
  (sys_pipe2(in_p, 524288) < 0) ? (0 - 1) :
  let in0 = rd32(in_p, 0) in
  let in1 = rd32(in_p, 4) in
  (sys_pipe2(out_p, 524288) < 0) ?
    (let _ = sys_close(in0) + sys_close(in1) in (0 - 1))
  :
  let out0 = rd32(out_p, 0) in
  let out1 = rd32(out_p, 4) in
  let _env = build_filtered_envp(m) in
  let pid = (_env >= 0) ? sys_fork() : sys_fork() in
  (pid < 0) ?
    (let _ = sys_close(in0) + sys_close(in1) + sys_close(out0) + sys_close(out1) in (0 - 1))
  : (pid == 0) ?
    let _c1 = sys_close(in1) in
    let _c2 = sys_close(out0) in
    let fd0 = (in0 < 3) ?
      (let _d = sys_dup2(in0, 10) in (_d < 0) ? sys_exit(127) : (let _ = sys_close(in0) in 10))
    : in0 in
    let fd1 = (out1 < 3) ?
      (let _d = sys_dup2(out1, 11) in (_d < 0) ? sys_exit(127) : (let _ = sys_close(out1) in 11))
    : out1 in
    let _d0 = (sys_dup2(fd0, 0) < 0) ? sys_exit(127) : 0 in
    let _d1 = (sys_dup2(fd1, 1) < 0) ? sys_exit(127) : 0 in
    let _c3 = sys_close(fd0) + sys_close(fd1) in
    let _cd = (cwd != 0 && buf_byte(cwd, 0) != 0) ?
      ((sys_chdir(cwd) < 0) ? sys_exit(126) : 0) : 0 in
    let _ex = sys_execve(rd64(argv_ptrs, 0), argv_ptrs, o_env_ptrs(m)) in
    sys_exit(127) + ((_c1 + _c2 + _d0 + _d1 + _c3 + _cd + _ex) & 0)
  :
    let _c1 = sys_close(in0) in
    let _c2 = sys_close(out1) in
    let _u = wr64(wr64(wr64(wr64(ch, 0, pid), 8, in1), 16, out0), 24, 1) in
    let _l = lr_init(o_child_lr(m), out0, o_child_buf(m)) in
    0 + ((_env + _c1 + _c2 + _u + _l + _i) & 0);

effect(fstat, read, close, proc, clock_gettime, mmap)
fn wait_child_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let ch = rd64(c, 0) in
  let deadline = rd64(c, 8) in
  let m = rd64(c, 16) in
  let wst = o_wst(m) in
  let pid = rd64(ch, 0) in
  let r = sys_wait4(pid, wst, 1, 0) in
  (r == pid || r < 0) ?
    let st = rd32(wst, 0) in
    let code = (r == pid && (st & 127) == 0) ? ((st >> 8) & 255) : (0 - 1) in
    let _u = wr64(wr64(ch, 24, 0), 32, code) in
    wr64(c, 24, 1 + (_u & 0))
  :
  (now_ms(m) >= deadline) ? wr64(c, 24, 1) :
  let pfd = o_pfd(m) in
  let _pf = wr32(wr32(pfd, 0, 0 - 1), 4, 0) in
  let _pl = sys_poll(pfd + (_pf & 0), 1, 10) in
  c + ((_pf + _pl) & 0);

effect(fstat, read, close, proc, clock_gettime, mmap)
fn mcp_close_child(ch:int, m:int) -> int =
  let tc = rd64(ch, 8) in
  let fc = rd64(ch, 16) in
  let _c1 = (tc >= 0) ? (let _sc1 = sys_close(tc) in wr64(ch, 8, 0 - 1) + (_sc1 & 0)) : 0 in
  let _c2 = (fc >= 0) ? (let _sc2 = sys_close(fc) in wr64(ch, 16, 0 - 1) + (_sc2 & 0)) : 0 in
  (rd64(ch + ((_c1 + _c2) & 0), 24) == 0 || rd64(ch, 0) <= 0) ? 0 :
  let c = o_tmp(m) + 1200 in
  let c0 = wr64(wr64(wr64(wr64(c, 0, ch), 8, now_ms(m) + 1000), 16, m), 24, 0) in
  let _wc1 = iterate(wait_child_step, 128, c0) in
  (rd64(ch + (_wc1 & 0), 24) == 0) ? 0 :
  let pid = rd64(ch, 0) in
  let _k1 = sys_kill(pid, 15) in
  let c1 = wr64(wr64(wr64(wr64(c, 0, ch), 8, now_ms(m) + 500), 16, m), 24, 0) in
  let _wc2 = iterate(wait_child_step, 64, c1 + ((_wc1 + _k1) & 0)) in
  (rd64(ch + (_wc2 & 0), 24) == 0) ? 0 :
  let _k2 = sys_kill(pid, 9) in
  let wst = o_wst(m) in
  let _w = sys_wait4(pid, wst, 0, 0) in
  let _u = wr64(wr64(ch, 24, 0), 32, 0 - 1) in
  0 + ((_c1 + _c2 + _k1 + _k2 + _w + _u + _wc2) & 0);

// ---- JSON-RPC frame writers ----
effect(write, mmap)
fn write_frame_init(fd:int, id:int, cname:int, cver:int, m:int) -> int =
  let _1 = sys_write(fd, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _2 = out_u64_fd(fd, id, m) in
  let _3 = sys_write(fd, ",\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2024-11-05\",\"capabilities\":{},\"clientInfo\":{\"name\":", 103) in
  let _4 = out_json_cstr_fd(fd, cname, m) in
  let _5 = sys_write(fd, ",\"version\":", 11) in
  let _6 = out_json_cstr_fd(fd, cver, m) in
  let _7 = sys_write(fd, "}}}\n", 4) in
  (_1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(write, mmap)
fn write_frame_initialized(fd:int, m:int) -> int =
  sys_write(fd, "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}\n", 55);

effect(write, mmap)
fn write_frame_req(fd:int, id:int, method:int, params:int, m:int) -> int =
  let _1 = sys_write(fd, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _2 = out_u64_fd(fd, id, m) in
  let _3 = sys_write(fd, ",\"method\":", 10) in
  let _4 = out_json_cstr_fd(fd, method, m) in
  let _5 = sys_write(fd, ",\"params\":", 10) in
  let _6 = w_s(fd, params, slen(params, 262144, m), m) in
  let _7 = sys_write(fd, "}\n", 2) in
  (_1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- wait_for_rpc_response ----
// ctx at o_tmp(m)+1280: +0=exp_id, +8=exp_is_str, +16=exp_str, +24=exp_sl, +32=out, +40=cap, +48=deadline, +56=rc, +64=done, +72=out_len, +80=m
effect(fstat, read, close, proc, clock_gettime, mmap)
fn wait_rpc_step(c:int, _it_i:int) -> int =
  (rd64(c, 64) != 0) ? c :
  let m = rd64(c, 80) in
  let out = rd64(c, 32) in
  let cap = rd64(c, 40) in
  let dl = rd64(c, 48) in
  let lp = o_tmp(m) + 1400 in
  let rc = lr_read_line(o_child_lr(m), out, cap, lp, dl, m) in
  (rc <= 0) ? wr64(wr64(c, 56, rc), 64, 1) :
  let l0 = rd64(lp, 0) in
  let scan = o_tmp(m) + 912 in
  let t1 = wr64(wr64(wr64(wr64(scan, 0, out), 8, 0), 16, l0), 24, 0) in
  let s0 = rd64(iterate(trim_l_step, l0 + 1, t1), 8) in
  let t2 = wr64(wr64(wr64(wr64(scan, 0, out), 8, s0), 16, l0), 24, 0) in
  let e0 = rd64(iterate(trim_r_step, l0 - s0 + 1, t2), 16) in
  (s0 == e0) ? c :
  let l = e0 - s0 in
  let _mv = (s0 > 0) ? copy_bytes(out + s0, out, l, m) : 0 in
  let _z = wr_b(out, l, 0) in
  let ri = o_ri(m) in
  (validate_jsonrpc_line(out, l, ri, m) == 0) ? wr64(wr64(c, 56, 0 - 2), 64, 1) :
  let kind = rd64(ri, 0) in
  (kind == 3 || kind == 4) ? c + ((_mv + _z) & 0) :
  let exp_is_str = rd64(c, 8) in
  let id_match = (exp_is_str != 0) ?
    ((rd64(ri, 8) != 0 && rd64(ri, 32) == rd64(c, 24) &&
      sn_eq(out + rd64(ri, 24), rd64(ri, 32), rd64(c, 16), rd64(c, 24), m) != 0) ? 1 : 0)
  : ((rd64(ri, 8) == 0 && rd64(ri, 16) == rd64(c, 0)) ? 1 : 0) in
  (id_match == 0) ? c :
  wr64(wr64(wr64(c, 72, l), 56, kind), 64, 1);

effect(fstat, read, close, proc, clock_gettime, mmap)
fn wait_for_rpc_response(exp_id:int, exp_is_str:int, exp_str:int, exp_sl:int, out:int, cap:int, out_len_ptr:int, timeout_ms:int, m:int) -> int =
  let dl = (timeout_ms > 0) ? (now_ms(m) + timeout_ms) : 0 in
  let c = o_tmp(m) + 1280 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c,
    0, exp_id), 8, exp_is_str), 16, exp_str), 24, exp_sl), 32, out), 40, cap),
    48, dl), 56, 0 - 2), 64, 0), 72, 0), 80, m) in
  let cf = iterate(wait_rpc_step, 1024, c0) in
  let _ol = wr64(out_len_ptr, 0, rd64(cf, 72)) in
  rd64(cf, 56) + (_ol & 0);

// ---- Built-in mock MCP server (--mock-server) ----
effect(fstat, read, close, proc, clock_gettime, mmap, write)
fn mock_step(c:int, _it_i:int) -> int =
  (rd64(c, 8) != 0) ? c :
  let m = rd64(c, 0) in
  let lb = o_line_buf(m) in
  let lp = o_tmp(m) + 1408 in
  let rc = lr_read_line(o_stdin_lr(m), lb, 262144, lp, 0, m) in
  (rc <= 0) ? wr64(c, 8, 1) :
  let l = rd64(lp, 0) in
  (l == 0) ? c :
  let ri = o_ri(m) in
  (validate_jsonrpc_line(lb, l, ri, m) == 0) ?
    let _w = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32700,\"message\":\"Parse error\"}}\n", 76) in
    c + (_w & 0)
  :
  let kind = rd64(ri, 0) in
  (kind != 4) ? c :
  let mp = lb + rd64(ri, 40) in
  let ml = rd64(ri, 48) in
  let _w1 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
  let _w2 = (rd64(ri, 8) != 0) ?
    out_json_str_fd(1, lb + rd64(ri, 24), rd64(ri, 32), m) :
    out_i64_fd(1, rd64(ri, 16), m) in
  let _w3 =
    (sn_eq(mp, ml, (m + 2200640), 10, m) != 0) ?
      sys_write(1, ",\"result\":{\"protocolVersion\":\"2024-11-05\",\"capabilities\":{\"tools\":{}},\"serverInfo\":{\"name\":\"gs-mock-mcp\",\"version\":\"1.0.0\"},\"instructions\":\"mock server\"}}\n", 155)
    : (sn_eq(mp, ml, (m + 2200896), 4, m) != 0) ?
      sys_write(1, ",\"result\":{}}\n", 14)
    : (sn_eq(mp, ml, (m + 2201152), 10, m) != 0) ?
      sys_write(1, ",\"result\":{\"tools\":[{\"name\":\"echo\",\"description\":\"Echo args\",\"inputSchema\":{\"type\":\"object\"}}]}}\n", 97)
    : (sn_eq(mp, ml, (m + 2201408), 10, m) != 0) ?
      sys_write(1, ",\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"ok\"}],\"isError\":false}}\n", 69)
    : sys_write(1, ",\"error\":{\"code\":-32601,\"message\":\"Method not found\"}}\n", 55)
  in c + ((_w1 + _w2 + _w3) & 0);

effect(fstat, read, close, proc, clock_gettime, mmap, write)
fn run_mock_server(m:int) -> int =
  let _l = lr_init(o_stdin_lr(m), 0, o_stdin_buf(m)) in
  let c = o_ctx(m) in
  let c0 = wr64(wr64(c, 0, m), 8, 0) in
  let _mk = iterate(mock_step, 16384, c0) in
  0 + ((_l + _mk) & 0);

// ---- Bidirectional session loop ----
effect(fstat, read, close, proc, clock_gettime, mmap, write)
fn sess_loop_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let m = rd64(c, 0) in
  let timeout_ms = rd64(c, 8) in
  let ch = o_ch(m) in
  let rb = o_req_buf(m) in
  let lb = o_line_buf(m) in
  let qp = o_tmp(m) + 1416 in
  let src = lr_read_line(o_stdin_lr(m), rb, 262144, qp, 0, m) in
  (src == 0) ? wr64(c, 24, 1) :
  (src < 0) ? wr64(wr64(c, 16, 1), 24, 1) :
  let ql = rd64(qp, 0) in
  (ql == 0) ? c :
  let ri2 = o_ri2(m) in
  (validate_jsonrpc_line(rb, ql, ri2, m) == 0) ?
    let _e = sys_write(2, "{\"ok\":false,\"error\":\"invalid_stdin_jsonrpc\"}\n", 45) in
    wr64(wr64(c, 16, 1), 24, 1 + (_e & 0))
  :
  let tc = rd64(ch, 8) in
  let _w1 = write_all(tc, rb, ql, m) in
  let _w2 = sys_write(tc, "\n", 1) in
  let qk = rd64(ri2, 0) in
  (qk == 3) ? c + ((_w1 + _w2) & 0) :
  (qk != 4) ? c + ((_w1 + _w2) & 0) :
  let rl = o_tmp(m) + 1424 in
  let arc = wait_for_rpc_response(
    rd64(ri2, 16), rd64(ri2, 8), rb + rd64(ri2, 24), rd64(ri2, 32),
    lb, 262144, rl, timeout_ms, m) in
  (arc == 1 || arc == 2) ?
    let _o1 = write_all(1, lb, rd64(rl, 0), m) in
    let _o2 = sys_write(1, "\n", 1) in
    c + ((_o1 + _o2) & 0)
  :
    let _e = sys_write(2, "{\"ok\":false,\"error\":\"response_timeout_or_error\"}\n", 49) in
    wr64(wr64(c, 16, 1), 24, 1 + (_e & 0));

effect(mmap)
fn copy_argv_step(c:int, _it_i:int) -> int =
  (rd64(c, 24) != 0) ? c :
  let i = rd64(c, 0) in
  let argc = rd64(c, 8) in
  let k = rd64(c, 16) in
  let dst = rd64(c, 32) in
  (i >= argc || k >= 255) ? wr64(c, 24, 1) :
  let _ca = wr64(dst, k * 8, cli_argv_ptr(i)) in
  wr64(wr64(c, 0, i + 1), 16, k + 1) + (_ca & 0);

// ctx for opt parse at o_tmp(m)+1440: +0=i, +8=argc, +16=is_once, +24=timeout, +32=cwd, +40=cname, +48=cver, +56=om, +64=op, +72=err, +80=done, +88=m
effect(mmap)
fn parse_sess_step(c:int, _it_i:int) -> int =
  (rd64(c, 80) != 0) ? c :
  let i = rd64(c, 0) in
  let argc = rd64(c, 8) in
  let is_once = rd64(c, 16) in
  let m = rd64(c, 88) in
  (i >= argc) ? wr64(c, 80, 1) :
  let a = cli_argv_ptr(i) in
  (cstr_eq(a, (m + 2201664), 2, m) != 0) ? wr64(wr64(c, 0, i + 1), 80, 1) :
  (cstr_eq(a, (m + 2201920), 12, m) != 0 && i + 1 < argc) ?
    let tv = parse_u64_allow_zero(cli_argv_ptr(i + 1), m) in
    (tv < 0) ? wr64(wr64(c, 72, 1), 80, 1) :
    wr64(wr64(c, 24, tv), 0, i + 2)
  : (cstr_eq(a, (m + 2202176), 5, m) != 0 && i + 1 < argc) ?
    wr64(wr64(c, 32, cli_argv_ptr(i + 1)), 0, i + 2)
  : (cstr_eq(a, (m + 2202432), 13, m) != 0 && i + 1 < argc) ?
    wr64(wr64(c, 40, cli_argv_ptr(i + 1)), 0, i + 2)
  : (cstr_eq(a, (m + 2202688), 16, m) != 0 && i + 1 < argc) ?
    wr64(wr64(c, 48, cli_argv_ptr(i + 1)), 0, i + 2)
  : (is_once != 0 && rd64(c, 56) == 0) ?
    wr64(wr64(c, 56, a), 0, i + 1)
  : (is_once != 0 && buf_byte(a, 0) == 123) ?
    wr64(wr64(c, 64, a), 0, i + 1)
  : wr64(c, 80, 1);

effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn run_session_cmd(argc:int, is_once:int, m:int) -> int =
  let c = o_tmp(m) + 1440 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(c,
    0, 2), 8, argc), 16, is_once), 24, 120000), 32, 0),
    40, (m + 2202944)), 48, (m + 2203200)), 56, 0), 64, (m + 2203456)), 72, 0), 80, 0), 88, m) in
  let cf = iterate(parse_sess_step, 128, c0) in
  (rd64(cf, 72) != 0) ? (let _e = sys_write(2, "{\"ok\":false,\"error\":\"invalid_timeout_ms\"}\n", 42) in 1 + (_e & 0)) :
  let start = rd64(cf, 0) in
  (start >= argc) ? (let _e = sys_write(2, "{\"ok\":false,\"error\":\"missing_server_command\"}\n", 46) in 1 + (_e & 0)) :
  let om = rd64(cf, 56) in
  let op = rd64(cf, 64) in
  (is_once != 0 && (om == 0 || buf_byte(om, 0) == 0)) ?
    (let _e = sys_write(2, "{\"ok\":false,\"error\":\"missing_method\"}\n", 38) in 1 + (_e & 0))
  : (is_once != 0 && validate_raw_json_obj(op, m) == 0) ?
    (let _e = sys_write(2, "{\"ok\":false,\"error\":\"invalid_params_json\"}\n", 43) in 1 + (_e & 0))
  :
  let ap = o_argv_ptrs(m) in
  let ac = o_tmp(m) + 1600 in
  let ac0 = wr64(wr64(wr64(wr64(wr64(ac, 0, start), 8, argc), 16, 0), 24, 0), 32, ap) in
  let acf = iterate(copy_argv_step, 256, ac0) in
  let _az = wr64(ap, rd64(acf, 16) * 8, 0) in
  let ch = o_ch(m) in
  let tmo = rd64(cf, 24) in
  (mcp_spawn(ch, rd64(cf, 32), ap + ((acf + _az) & 0), m) < 0) ?
    (let _e = sys_write(2, "{\"ok\":false,\"error\":\"spawn_failed\"}\n", 36) in 1 + (_e & 0))
  :
  let tc = rd64(ch, 8) in
  let lb = o_line_buf(m) in
  let rl = o_tmp(m) + 1664 in
  let _fi = write_frame_init(tc, 1, rd64(cf, 40), rd64(cf, 48), m) in
  let rc1 = wait_for_rpc_response(1 + (_fi & 0), 0, 0, 0, lb, 262144, rl, tmo, m) in
  (rc1 != 1) ?
    let _cl = mcp_close_child(ch, m) in
    let _e = sys_write(2, "{\"ok\":false,\"error\":\"initialize_failed\"}\n", 41) in 1 + ((_cl + _e) & 0)
  :
  let _f2 = write_frame_initialized(tc, m) in
  (is_once != 0) ?
    let _fr = write_frame_req(tc, 2 + (_f2 & 0), om, op, m) in
    let rc2 = wait_for_rpc_response(2 + (_fr & 0), 0, 0, 0, lb, 262144, rl, tmo, m) in
    let _cl = mcp_close_child(ch, m) in
    (rc2 == 1 || rc2 == 2) ?
      let _o = write_all(1, lb, rd64(rl, 0), m) + sys_write(1, "\n", 1) in
      (rc2 == 1) ? (0 + ((_o + _cl) & 0)) : (1 + ((_o + _cl) & 0))
    :
      let _e = sys_write(2, "{\"ok\":false,\"error\":\"request_failed\"}\n", 38) in 1 + ((_cl + _e) & 0)
  :
    let _o1 = write_all(1, lb, rd64(rl, 0), m) + sys_write(1, "\n", 1) in
    let _li = lr_init(o_stdin_lr(m), 0, o_stdin_buf(m)) in
    let sc = o_ctx(m) in
    let sc0 = wr64(wr64(wr64(wr64(sc, 0, m), 8, tmo), 16, 0), 24, 0) in
    let scf = iterate(sess_loop_step, 16384, sc0) in
    let _cl = mcp_close_child(ch, m) in
    rd64(scf, 16) + ((_az + _fi + _f2 + _o1 + _li + _cl) & 0);

// ---- Self-test (mirrors run_selftest + selftest_stdio_session in C) ----
effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn mcp_spawn_self_mock(ch:int, m:int) -> int =
  let _i = wr64(wr64(wr64(wr64(wr64(ch, 0, 0 - 1), 8, 0 - 1), 16, 0 - 1), 24, 0), 32, 0 - 1) in
  let in_p = o_in_p(m) in
  let out_p = o_out_p(m) in
  (sys_pipe2(in_p, 524288) < 0) ? (0 - 1) :
  let in0 = rd32(in_p, 0) in
  let in1 = rd32(in_p, 4) in
  (sys_pipe2(out_p, 524288) < 0) ?
    (let _ = sys_close(in0) + sys_close(in1) in (0 - 1))
  :
  let out0 = rd32(out_p, 0) in
  let out1 = rd32(out_p, 4) in
  let pid = sys_fork() in
  (pid < 0) ?
    (let _ = sys_close(in0) + sys_close(in1) + sys_close(out0) + sys_close(out1) in (0 - 1))
  : (pid == 0) ?
    let _c1 = sys_close(in1) in
    let _c2 = sys_close(out0) in
    let fd0 = (in0 < 3) ?
      (let _d = sys_dup2(in0, 10) in (_d < 0) ? sys_exit(127) : (let _ = sys_close(in0) in 10))
    : in0 in
    let fd1 = (out1 < 3) ?
      (let _d = sys_dup2(out1, 11) in (_d < 0) ? sys_exit(127) : (let _ = sys_close(out1) in 11))
    : out1 in
    let _d0 = (sys_dup2(fd0, 0) < 0) ? sys_exit(127) : 0 in
    let _d1 = (sys_dup2(fd1, 1) < 0) ? sys_exit(127) : 0 in
    let _c3 = sys_close(fd0) + sys_close(fd1) in
    let _mr = run_mock_server(m + ((_c1 + _c2 + _d0 + _d1 + _c3) & 0)) in
    sys_exit(_mr & 255)
  :
    let _c1 = sys_close(in0) in
    let _c2 = sys_close(out1) in
    let _u = wr64(wr64(wr64(wr64(ch, 0, pid), 8, in1), 16, out0), 24, 1) in
    let _l = lr_init(o_child_lr(m), out0, o_child_buf(m)) in
    0 + ((_c1 + _c2 + _u + _l + _i) & 0);

effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn selftest_stdio_session(m:int) -> int =
  let ch = o_ch(m) in
  (mcp_spawn_self_mock(ch, m) < 0) ? 0 :
  let tc = rd64(ch, 8) in
  let lb = o_line_buf(m) in
  let rl = o_tmp(m) + 1672 in
  let _1 = write_frame_init(tc, 1, (m + 2204224), (m + 2204480), m) in
  let c1 = (wait_for_rpc_response(1 + (_1 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) == 1) ? 1 : 0 in
  let _2 = (c1 != 0) ? write_frame_initialized(tc, m) : 0 in
  let _3 = (c1 != 0) ? write_frame_req(tc, 2 + (_2 & 0), (m + 2200896), (m + 2203456), m) : 0 in
  let c2 = (c1 != 0 && wait_for_rpc_response(2 + (_3 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) == 1) ? 1 : 0 in
  let _4 = (c2 != 0) ? write_frame_req(tc, 3, (m + 2201152), (m + 2203456), m) : 0 in
  let c3 = (c2 != 0 && wait_for_rpc_response(3 + (_4 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) == 1) ? 1 : 0 in
  let _5 = (c3 != 0) ? write_frame_req(tc, 4, (m + 2201408), (m + 2204736), m) : 0 in
  let c4 = (c3 != 0 && wait_for_rpc_response(4 + (_5 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) == 1) ? 1 : 0 in
  let _6 = (c4 != 0) ? write_frame_req(tc, 5, (m + 2204992), (m + 2203456), m) : 0 in
  let r5 = (c4 != 0) ? wait_for_rpc_response(5 + (_6 & 0), 0, 0, 0, lb, 262144, rl, 5000, m) : 0 in
  let c5 = (r5 == 2 && rd64(o_ri(m), 56) == (0 - 32601)) ? 1 : 0 in
  let _cl = mcp_close_child(ch, m) in
  let ok_exit = (rd64(ch, 32) == 0) ? 1 : 0 in
  (((c1 + c2 + c3 + c4 + c5 + ok_exit) == 6) ? 1 : 0) + ((_1 + _2 + _3 + _4 + _5 + _6 + _cl) & 0);

effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn run_selftest(m:int) -> int =
  let e1 = is_safe_env_line((m + 2205248), 13, m) in
  let e2 = is_safe_env_line((m + 2205504), 15, m) in
  let e3 = is_safe_env_line((m + 2205760), 21, m) in
  let e4 = (is_safe_env_line((m + 2206016), 16, m) == 0) ? 1 : 0 in
  let e5 = (is_safe_env_line((m + 2206272), 24, m) == 0) ? 1 : 0 in
  let ri = o_ri(m) in
  let m1 = (m + 2206528) in
  let v1 = (validate_jsonrpc_line(m1, 45, ri, m) != 0 && rd64(ri, 0) == 1 && rd64(ri, 16) == 1) ? 1 : 0 in
  let m2 = (m + 2206784) in
  let v2 = (validate_jsonrpc_line(m2, 68, ri, m) != 0 && rd64(ri, 0) == 2 && rd64(ri, 56) == (0 - 32600) && rd64(ri, 64) != 0) ? 1 : 0 in
  let m3 = (m + 2207040) in
  let v3 = (validate_jsonrpc_line(m3, 54, ri, m) != 0 && rd64(ri, 0) == 3) ? 1 : 0 in
  let m4 = (m + 2207296) in
  let v4 = (validate_jsonrpc_line(m4, 36, ri, m) == 0) ? 1 : 0 in
  let m5 = (m + 2207552) in
  let v5 = (validate_jsonrpc_line(m5, 56, ri, m) == 0) ? 1 : 0 in
  let m6 = (m + 2207808) in
  let v6 = (validate_jsonrpc_line(m6, 45, ri, m) == 0) ? 1 : 0 in
  let m7 = (m + 2208064) in
  let v7 = (validate_jsonrpc_line(m7, 29, ri, m) == 0) ? 1 : 0 in
  let st = e1 + e2 + e3 + e4 + e5 + v1 + v2 + v3 + v4 + v5 + v6 + v7 in
  let ok = (st == 12 && selftest_stdio_session(m) != 0) ? 1 : 0 in
  (ok != 0) ?
    (let _w = sys_write(1, "ZERO_DEP_MCP_CLIENT_SELFTEST_OK\n", 32) in 0 + (_w & 0))
  : (let _w = sys_write(2, "ZERO_DEP_MCP_CLIENT_SELFTEST_FAIL\n", 34) in 1 + (_w & 0));

// ---- Subcommand dispatcher ----
effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn dispatch(argc:int, m:int) -> int =
  (argc < 2 || cli_argv_ptr(1) == 0) ?
    (let _w = sys_write(2, "{\"ok\":false,\"error\":\"missing_subcommand\"}\n", 42) in 1 + (_w & 0))
  :
  let sub = cli_argv_ptr(1) in
  (cstr_eq(sub, (m + 2208320), 8, m) != 0 || cstr_eq(sub, (m + 2208576), 10, m) != 0) ?
    run_selftest(m)
  : (cstr_eq(sub, (m + 2203968), 13, m) != 0 || cstr_eq(sub, (m + 2208832), 11, m) != 0) ?
    run_mock_server(m)
  : (cstr_eq(sub, (m + 2209088), 7, m) != 0) ?
    run_session_cmd(argc, 0, m)
  : (cstr_eq(sub, (m + 2209344), 8, m) != 0) ?
    run_session_cmd(argc, 1, m)
  : (cstr_eq(sub, (m + 2209600), 10, m) != 0) ?
    let fbuf = o_fbuf(m) in
    let n = (argc >= 3) ?
      let szp = o_tmp(m) + 1680 in
      let fd = open_regular_nofollow(cli_argv_ptr(2), szp, m) in
      (fd < 0) ? (0 - 10) :
      let sz = rd64(szp, 0) in
      let r = read_all_fd(fd, fbuf, sz, m) in
      let _c = sys_close(fd) in
      (r < 0 || r != sz) ? (0 - 11) : r + (_c & 0)
    :
      let r = read_all_fd(0, fbuf, 1048576, m) in
      (r < 0) ? (0 - 11) : r in
    (n == (0 - 10)) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"open_failed_or_symlink\"}\n", 46) in 1 + (_w & 0)) :
    (n == (0 - 11)) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"read_failed\"}\n", 35) in 1 + (_w & 0)) :
    let c = o_ctx(m) in
    let c0 = wr64(wr64(wr64(wr64(wr64(c, 0, fbuf), 8, n), 16, 0), 24, m), 32, 0) in
    let _fe = iterate(fenv_step, 16384, c0) in (_fe & 0)
  : (cstr_eq(sub, (m + 2209856), 17, m) != 0) ?
    write_frame_initialized(1, m) & 0
  : (cstr_eq(sub, (m + 2210112), 10, m) != 0) ?
    (argc < 5) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"frame-init requires <id> <name> <version>\"}\n", 65) in 1 + (_w & 0)) :
    let id = parse_pos_u64(cli_argv_ptr(2), m) in
    let nm = cli_argv_ptr(3) in
    let vr = cli_argv_ptr(4) in
    (id <= 0 || slen(nm, 65536, m) == 0 || slen(vr, 65536, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_init_args\"}\n", 41) in 1 + (_w & 0))
    : (let _w = write_frame_init(1, id, nm, vr, m) in 0 + (_w & 0))
  : (cstr_eq(sub, (m + 2210368), 9, m) != 0) ?
    (argc < 4) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"frame-req requires <id> <method> [params_json]\"}\n", 70) in 1 + (_w & 0)) :
    let id = parse_pos_u64(cli_argv_ptr(2), m) in
    let md = cli_argv_ptr(3) in
    (id <= 0 || slen(md, 65536, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_req_args\"}\n", 40) in 1 + (_w & 0))
    :
    let pr = (argc >= 5) ? cli_argv_ptr(4) : (m + 2203456) in
    (validate_raw_json_obj(pr, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_params_json\"}\n", 43) in 1 + (_w & 0))
    : (let _w = write_frame_req(1, id, md, pr, m) in 0 + (_w & 0))
  : (cstr_eq(sub, (m + 2210624), 16, m) != 0) ?
    (argc < 4) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"frame-tools-call requires <id> <name> [args_json]\"}\n", 73) in 1 + (_w & 0)) :
    let id = parse_pos_u64(cli_argv_ptr(2), m) in
    let nm = cli_argv_ptr(3) in
    (id <= 0 || slen(nm, 65536, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_tools_call_args\"}\n", 47) in 1 + (_w & 0))
    :
    let ar = (argc >= 5) ? cli_argv_ptr(4) : (m + 2203456) in
    (validate_raw_json_obj(ar, m) == 0) ?
      (let _w = sys_write(2, "{\"ok\":false,\"error\":\"invalid_args_json\"}\n", 41) in 1 + (_w & 0))
    :
      let _1 = sys_write(1, "{\"jsonrpc\":\"2.0\",\"id\":", 22) in
      let _2 = out_u64_fd(1, id, m) in
      let _3 = sys_write(1, ",\"method\":\"tools/call\",\"params\":{\"name\":", 40) in
      let _4 = out_json_cstr_fd(1, nm, m) in
      let _5 = sys_write(1, ",\"arguments\":", 13) in
      let _6 = out_s(ar, slen(ar, 262144, m), m) in
      let _7 = sys_write(1, "}}\n", 3) in
      0 + ((_1 + _2 + _3 + _4 + _5 + _6 + _7) & 0)
  : (cstr_eq(sub, (m + 2210880), 12, m) != 0) ?
    (argc < 3) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"validate-msg requires <json>\"}\n", 52) in 1 + (_w & 0)) :
    let msg = cli_argv_ptr(2) in
    let ri = o_ri(m) in
    (validate_jsonrpc_line(msg, slen(msg, 262144, m), ri, m) == 0) ?
      let _1 = sys_write(1, "{\"ok\":false,\"error\":", 20) in
      let ep = rd64(ri, 72) in
      let el = rd64(ri, 80) in
      let _2 = (ep != 0) ? out_json_str_fd(1, ep, el, m) : out_json_str_fd(1, (m + 2200384), 7, m) in
      let _3 = sys_write(1, "}\n", 2) in
      1 + ((_1 + _2 + _3) & 0)
    :
      let k = rd64(ri, 0) in
      let _1 = sys_write(1, "{\"ok\":true,\"kind\":", 18) in
      let _2 = (k == 1) ? sys_write(1, "\"result\"", 8) :
               (k == 2) ? sys_write(1, "\"error\"", 7) :
               (k == 3) ? sys_write(1, "\"notification\"", 14) : sys_write(1, "\"request\"", 9) in
      let _3 = (k != 3) ?
        (sys_write(1, ",\"id\":", 6) + ((rd64(ri, 8) != 0) ?
          out_json_str_fd(1, msg + rd64(ri, 24), rd64(ri, 32), m) :
          out_i64_fd(1, rd64(ri, 16), m))) : 0 in
      let _4 = (k == 3 || k == 4) ?
        (sys_write(1, ",\"method\":", 10) + out_json_str_fd(1, msg + rd64(ri, 40), rd64(ri, 48), m)) : 0 in
      let _5 = (k == 2) ?
        (sys_write(1, ",\"code\":", 8) + out_i64_fd(1, rd64(ri, 56), m) +
         sys_write(1, ",\"hasMessage\":", 14) +
         ((rd64(ri, 64) != 0) ? sys_write(1, "true", 4) : sys_write(1, "false", 5))) : 0 in
      let _6 = sys_write(1, "}\n", 2) in
      0 + ((_1 + _2 + _3 + _4 + _5 + _6) & 0)
  : (cstr_eq(sub, (m + 2211136), 13, m) != 0) ?
    (argc < 3) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"validate-file requires <path>\"}\n", 53) in 1 + (_w & 0)) :
    let szp = o_tmp(m) + 1680 in
    let fd = open_regular_nofollow(cli_argv_ptr(2), szp, m) in
    (fd < 0) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"open_failed_or_symlink\"}\n", 46) in 1 + (_w & 0)) :
    let sz = rd64(szp, 0) in
    let fbuf = o_fbuf(m) in
    let r = read_all_fd(fd, fbuf, sz, m) in
    let _c = sys_close(fd) in
    (r < 0 || r != sz) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"read_failed\"}\n", 35) in 1 + (_w & 0)) :
    run_validate_buf(fbuf, sz, m) + (_c & 0)
  : (cstr_eq(sub, (m + 2211392), 15, m) != 0) ?
    let fbuf = o_fbuf(m) in
    let r = read_all_fd(0, fbuf, 1048576, m) in
    (r < 0) ? (let _w = sys_write(2, "{\"ok\":false,\"error\":\"read_failed\"}\n", 35) in 1 + (_w & 0)) :
    run_validate_buf(fbuf, r, m)
  : (let _w = sys_write(2, "{\"ok\":false,\"error\":\"unknown_subcommand\"}\n", 42) in 1 + (_w & 0));

effect(openat, fstat, read, close, proc, clock_gettime, mmap, write, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4194304) in
  (m <= 0) ? sys_exit(1) : (let _ip = init_str_pool(m) in sys_exit(dispatch(cli_argc(), m + (_ip & 0))));
