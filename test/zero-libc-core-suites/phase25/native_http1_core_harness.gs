// Pure-GS zero-libc port for phase25/native_http1_core_harness

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap)
fn wr16le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  _1 & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

fn sext32(x:int) -> int =
  let v = x & 4294967295 in
  (v & 2147483648) != 0 ? (v - 4294967296) : v;

fn sext8(x:int) -> int =
  let v = x & 255 in
  (v & 128) != 0 ? (v - 256) : v;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _0 = wr64le(box, 8, 1) in let _1 = wr64le(box + (_0 & 0), 16, i) in box + (_1 & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = iterate(strlen_step, 4096, box + (_2 & 0)) in
  rd64le(box + (_3 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 0) in box + (_1 & 0)) :
  ca == 0 ? (let _0 = wr64le(box, 16, 1) in let _1 = wr64le(box + (_0 & 0), 24, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) in
  let _1 = wr64le(box + (_0 & 0), 8, b) in
  let _2 = wr64le(box + (_1 & 0), 16, 0) in
  let _3 = wr64le(box + (_2 & 0), 24, 0) in
  let _4 = iterate(streq_step, 4096, box + (_3 & 0)) in
  rd64le(box + (_4 & 0), 24);

effect(mmap, write)
fn wr_cstr(fd:int, box:int, p:int) -> int =
  let n = c_strlen(box, p) in
  n <= 0 ? 0 : fx_write(fd, p, n);

effect(mmap, read)
fn read_all_step(rctx:int, step:int) -> int =
  let done = rd64le(rctx, 24) in
  done != 0 ? rctx :
  let buf = rd64le(rctx, 0) in
  let cap = rd64le(rctx, 8) in
  let tot = rd64le(rctx, 16) in
  tot >= cap ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  let n = fx_read(0, buf + tot, cap - tot) in
  n <= 0 ? (let _0 = wr64le(rctx, 24, 1) in rctx + (_0 & 0)) :
  (let _0 = wr64le(rctx, 16, tot + n) in rctx + (_0 & 0));

effect(mmap, read)
fn read_all_stdin(rctx:int, buf:int, cap:int) -> int =
  let _0 = wr64le(rctx, 0, buf) in
  let _1 = wr64le(rctx + (_0 & 0), 8, cap) in
  let _2 = wr64le(rctx + (_1 & 0), 16, 0) in
  let _3 = wr64le(rctx + (_2 & 0), 24, 0) in
  let _4 = iterate(read_all_step, 128, rctx + (_3 & 0)) in
  rd64le(rctx + (_4 & 0), 16);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

effect(mmap, write)
fn emit_resp32(out:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  fx_write(1, out + (_3 & 0), 32);

effect(mmap, write)
fn emit_resp40(out:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(out, 0, rc) in
  let _1 = wr64le(out + (_0 & 0), 8, o0) in
  let _2 = wr64le(out + (_1 & 0), 16, o1) in
  let _3 = wr64le(out + (_2 & 0), 24, o2) in
  let _4 = wr64le(out + (_3 & 0), 32, o3) in
  fx_write(1, out + (_4 & 0), 40);

fn fnv64_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv64_u64(h:int, v:int) -> int =
  let h1 = fnv64_byte(h, v) in
  let h2 = fnv64_byte(h1, v >> 8) in
  let h3 = fnv64_byte(h2, v >> 16) in
  let h4 = fnv64_byte(h3, v >> 24) in
  let h5 = fnv64_byte(h4, v >> 32) in
  let h6 = fnv64_byte(h5, v >> 40) in
  let h7 = fnv64_byte(h6, v >> 48) in
  fnv64_byte(h7, v >> 56);

fn fnv32_byte(h:int, b:int) -> int =
  ((h ^ (b & 255)) * 16777619) & 4294967295;

fn mix64(x0:int) -> int =
  let x1 = x0 ^ ((x0 >> 30) & 17179869183) in
  let x2 = x1 * (0 - 4658895280553007687) in
  let x3 = x2 ^ ((x2 >> 27) & 137438953471) in
  let x4 = x3 * (0 - 7723592293110705685) in
  x4 ^ ((x4 >> 31) & 8589934591);

// Layout (mmap 16384):
// 0..31: box, 32..63: rctx, 64..127: out (64 B), 128..4223: g_in (4096)
// 4352..4415: obs[16 x 4B = 64B] (status, consumed, header_end, body_len, method_start, method_len,
//   target_start, target_len, minor, headers, trailers, has_length, content_length, has_transfer, hosts, body_hash)
// 4480..: scratch: +0 buf, +8 len, +16 pos, +24 found, +32 idx, +40 done, +48 rc, +56 acc, +64 ovf, +72 h, +80 body_len, +88 chunk_sz, +96 digits, +104 v0, +112 v1, +120 colon, +128 h_end, +136 sp1, +144 sp2, +152 rl_end

fn is_tchar(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   c == 33 || c == 35 || c == 36 || c == 37 || c == 38 || c == 39 || c == 42 ||
   c == 43 || c == 45 || c == 46 || c == 94 || c == 95 || c == 96 || c == 124 || c == 126) ? 1 : 0;

fn is_ows(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn is_ctl_bad(c:int) -> int = ((c < 32 && c != 9) || c == 127) ? 1 : 0;
fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : (0 - 1);

effect(mmap)
fn eq_ci_step(st:int, i:int) -> int =
  rd64le(st, 4520) != 0 ? st :
  let lit = rd64le(st, 4512) in
  let lc = buf_byte(lit, i) in
  let len = rd64le(st, 4504) in
  lc == 0 ?
    (let _0 = wr64le(st, 4520, 1) in
     let _1 = wr64le(st + (_0 & 0), 4528, i == len ? 1 : 0) in
     st + (_1 & 0)) :
  i >= len ?
    (let _0 = wr64le(st, 4520, 1) in
     let _1 = wr64le(st + (_0 & 0), 4528, 0) in
     st + (_1 & 0)) :
  let s = rd64le(st, 4496) in
  to_lower(buf_byte(s, i)) != lc ?
    (let _0 = wr64le(st, 4520, 1) in
     let _1 = wr64le(st + (_0 & 0), 4528, 0) in
     st + (_1 & 0)) : st;

effect(mmap)
fn eq_ci(st:int, s:int, len:int, lit:int) -> int =
  let _0 = wr64le(st, 4496, s) in
  let _1 = wr64le(st + (_0 & 0), 4504, len) in
  let _2 = wr64le(st + (_1 & 0), 4512, lit) in
  let _3 = wr64le(st + (_2 & 0), 4520, 0) in
  let _4 = wr64le(st + (_3 & 0), 4528, 0) in
  let _5 = iterate(eq_ci_step, 64, st + (_4 & 0)) in
  rd64le(st + (_5 & 0), 4528);

effect(mmap)
fn zero_obs(st:int, status:int) -> int =
  let _0 = wr32le(st, 4352 + 0, status) in
  let _1 = wr32le(st + (_0 & 0), 4352 + 4, 0) in
  let _2 = wr32le(st + (_1 & 0), 4352 + 8, 0) in
  let _3 = wr32le(st + (_2 & 0), 4352 + 12, 0) in
  let _4 = wr32le(st + (_3 & 0), 4352 + 16, 0) in
  let _5 = wr32le(st + (_4 & 0), 4352 + 20, 0) in
  let _6 = wr32le(st + (_5 & 0), 4352 + 24, 0) in
  let _7 = wr32le(st + (_6 & 0), 4352 + 28, 0) in
  let _8 = wr32le(st + (_7 & 0), 4352 + 32, 0) in
  let _9 = wr32le(st + (_8 & 0), 4352 + 36, 0) in
  let _a = wr32le(st + (_9 & 0), 4352 + 40, 0) in
  let _b = wr32le(st + (_a & 0), 4352 + 44, 0) in
  let _c = wr32le(st + (_b & 0), 4352 + 48, 0) in
  let _d = wr32le(st + (_c & 0), 4352 + 52, 0) in
  let _e = wr32le(st + (_d & 0), 4352 + 56, 0) in
  let _f = wr32le(st + (_e & 0), 4352 + 60, 0) in
  _f & 0;

// Find CRLF starting at pos in buf[0..len). Sets 4504=status (0=incomp, 1=found, 2=invalid), 4512=end_idx
effect(mmap)
fn find_crlf_step(st:int, off:int) -> int =
  rd64le(st, 4504) != 0 ? st :
  let i = rd64le(st, 4496) + off in
  let len = rd64le(st, 4488) in
  i >= len ? st :
  let buf = rd64le(st, 4480) in
  let c = buf_byte(buf, i) in
  c == 13 ?
    (i + 1 >= len ? st :
     buf_byte(buf, i + 1) != 10 ? (let _0 = wr64le(st, 4504, 2) in st + (_0 & 0)) :
     (let _0 = wr64le(st, 4504, 1) in
      let _1 = wr64le(st + (_0 & 0), 4512, i) in
      st + (_1 & 0))) :
  c == 10 ? (let _0 = wr64le(st, 4504, 2) in st + (_0 & 0)) : st;

effect(mmap)
fn find_crlf(st:int, start:int, len:int) -> int =
  let _0 = wr64le(st, 4496, start) in
  let _1 = wr64le(st + (_0 & 0), 4504, 0) in
  let _2 = wr64le(st + (_1 & 0), 4512, 0) in
  let _3 = iterate(find_crlf_step, len - start, st + (_2 & 0)) in
  rd64le(st + (_3 & 0), 4504);

effect(mmap)
fn cl_ows_step(st:int, i:int) -> int =
  let p = rd64le(st, 4600) in
  let len = rd64le(st, 4608) in
  let v = rd64le(st, 4592) in
  (p < len && is_ows(buf_byte(v, p)) != 0) ? (let _0 = wr64le(st, 4600, p + 1) in st + (_0 & 0)) : st;

effect(mmap)
fn cl_dig_step(st:int, i:int) -> int =
  let p = rd64le(st, 4600) in
  let len = rd64le(st, 4608) in
  let v = rd64le(st, 4592) in
  p >= len ? st :
  let c = buf_byte(v, p) in
  (c < 48 || c > 57) ? st :
  let acc = rd64le(st, 4616) in
  let ovf = rd64le(st, 4624) in
  let _0 = u_gt(acc, 4294967295) != 0 ? wr64le(st, 4624, 1) :
    (let na = acc * 10 + (c - 48) in
     let _a = wr64le(st, 4616, na) in
     u_gt(na, 4294967295) != 0 ? wr64le(st + (_a & 0), 4624, 1) : _a) in
  let _1 = wr64le(st + (_0 & 0), 4600, p + 1) in
  st + (_1 & 0);

effect(mmap)
fn cl_outer_step(st:int, i:int) -> int =
  rd64le(st, 4632) != 0 ? st :
  let _w1 = iterate(cl_ows_step, rd64le(st, 4608), st) in
  let s = st + (_w1 & 0) in
  let p = rd64le(s, 4600) in
  let len = rd64le(s, 4608) in
  let v = rd64le(s, 4592) in
  p >= len ? (let _0 = wr64le(s, 4632, 2) in s + (_0 & 0)) :
  let c = buf_byte(v, p) in
  (c < 48 || c > 57) ? (let _0 = wr64le(s, 4632, 2) in s + (_0 & 0)) :
  let _d0 = wr64le(s, 4616, 0) in
  let _d1 = wr64le(s + (_d0 & 0), 4624, 0) in
  let _d2 = iterate(cl_dig_step, len - p, s + (_d1 & 0)) in
  let s2 = s + (_d2 & 0) in
  rd64le(s2, 4624) != 0 ? (let _0 = wr64le(s2, 4632, 6) in s2 + (_0 & 0)) :
  let _w2 = iterate(cl_ows_step, len, s2) in
  let s3 = s2 + (_w2 & 0) in
  let acc = rd64le(s3, 4616) & 4294967295 in
  let has_cl = rd32le(s3, 4352 + 44) in
  let cur_cl = rd32le(s3, 4352 + 48) in
  (has_cl != 0 && cur_cl != acc) ? (let _0 = wr64le(s3, 4632, 2) in s3 + (_0 & 0)) :
  let _u0 = wr32le(s3, 4352 + 48, acc) in
  let _u1 = wr32le(s3 + (_u0 & 0), 4352 + 44, 1) in
  let s4 = s3 + (_u1 & 0) in
  let p2 = rd64le(s4, 4600) in
  p2 == len ? (let _0 = wr64le(s4, 4632, 1) in s4 + (_0 & 0)) :
  buf_byte(v, p2) != 44 ? (let _0 = wr64le(s4, 4632, 2) in s4 + (_0 & 0)) :
  (let _0 = wr64le(s4, 4600, p2 + 1) in s4 + (_0 & 0));

effect(mmap)
fn parse_cl_value(st:int, v:int, len:int) -> int =
  let _0 = wr64le(st, 4592, v) in
  let _1 = wr64le(st + (_0 & 0), 4600, 0) in
  let _2 = wr64le(st + (_1 & 0), 4608, len) in
  let _3 = wr64le(st + (_2 & 0), 4632, 0) in
  let _4 = iterate(cl_outer_step, len + 1, st + (_3 & 0)) in
  let rc = rd64le(st + (_4 & 0), 4632) in
  rc == 0 ? 2 : rc;

effect(mmap)
fn skip_empty_crlf_step(st:int, i:int) -> int =
  let pos = rd64le(st, 4496) in
  let len = rd64le(st, 4488) in
  let buf = rd64le(st, 4480) in
  (pos + 1 < len && buf_byte(buf, pos) == 13 && buf_byte(buf, pos + 1) == 10) ?
    (let _0 = wr64le(st, 4496, pos + 2) in st + (_0 & 0)) : st;

effect(mmap)
fn scan_method_step(st:int, i:int) -> int =
  rd64le(st, 4520) != 0 ? st :
  let sp1 = rd64le(st, 4536) in
  let rl_end = rd64le(st, 4552) in
  sp1 >= rl_end ? (let _0 = wr64le(st, 4520, 1) in st + (_0 & 0)) :
  let c = buf_byte(rd64le(st, 4480), sp1) in
  c == 32 ? (let _0 = wr64le(st, 4520, 1) in st + (_0 & 0)) :
  is_tchar(c) == 0 ? (let _0 = wr64le(st, 4520, 2) in st + (_0 & 0)) :
  (let _0 = wr64le(st, 4536, sp1 + 1) in st + (_0 & 0));

effect(mmap)
fn scan_target_step(st:int, i:int) -> int =
  rd64le(st, 4520) != 0 ? st :
  let sp2 = rd64le(st, 4544) in
  let rl_end = rd64le(st, 4552) in
  sp2 >= rl_end ? (let _0 = wr64le(st, 4520, 1) in st + (_0 & 0)) :
  let c = buf_byte(rd64le(st, 4480), sp2) in
  c == 32 ? (let _0 = wr64le(st, 4520, 1) in st + (_0 & 0)) :
  (c < 33 || c == 127) ? (let _0 = wr64le(st, 4520, 2) in st + (_0 & 0)) :
  (let _0 = wr64le(st, 4544, sp2 + 1) in st + (_0 & 0));

effect(mmap)
fn scan_colon_step(st:int, i:int) -> int =
  rd64le(st, 4520) != 0 ? st :
  let col = rd64le(st, 4560) in
  let h_end = rd64le(st, 4568) in
  col >= h_end ? (let _0 = wr64le(st, 4520, 1) in st + (_0 & 0)) :
  let c = buf_byte(rd64le(st, 4480), col) in
  c == 58 ? (let _0 = wr64le(st, 4520, 1) in st + (_0 & 0)) :
  is_tchar(c) == 0 ? (let _0 = wr64le(st, 4520, 2) in st + (_0 & 0)) :
  (let _0 = wr64le(st, 4560, col + 1) in st + (_0 & 0));

effect(mmap)
fn scan_ctl_step(st:int, i:int) -> int =
  rd64le(st, 4520) != 0 ? st :
  let v0 = rd64le(st, 4576) + i in
  let v1 = rd64le(st, 4584) in
  v0 >= v1 ? st :
  is_ctl_bad(buf_byte(rd64le(st, 4480), v0)) != 0 ?
    (let _0 = wr64le(st, 4520, 2) in st + (_0 & 0)) : st;

effect(mmap)
fn trim_l_step(st:int, i:int) -> int =
  let v0 = rd64le(st, 4576) in
  let v1 = rd64le(st, 4584) in
  (v0 < v1 && is_ows(buf_byte(rd64le(st, 4480), v0)) != 0) ?
    (let _0 = wr64le(st, 4576, v0 + 1) in st + (_0 & 0)) : st;

effect(mmap)
fn trim_r_step(st:int, i:int) -> int =
  let v0 = rd64le(st, 4576) in
  let v1 = rd64le(st, 4584) in
  (v1 > v0 && is_ows(buf_byte(rd64le(st, 4480), v1 - 1)) != 0) ?
    (let _0 = wr64le(st, 4584, v1 - 1) in st + (_0 & 0)) : st;

// Header loop: 4640=pos, 4648=done (0=running, 1=headers_done, 2=err_set)
effect(mmap)
fn hdr_step(st:int, i:int) -> int =
  rd64le(st, 4648) != 0 ? st :
  let pos = rd64le(st, 4640) in
  let len = rd64le(st, 4488) in
  let buf = rd64le(st, 4480) in
  pos >= len ? (let _0 = zero_obs(st, 0) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
  let c0 = buf_byte(buf, pos) in
  c0 == 13 ?
    (pos + 1 >= len ? (let _0 = zero_obs(st, 0) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
     buf_byte(buf, pos + 1) != 10 ? (let _0 = zero_obs(st, 2) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
     (let _0 = wr64le(st, 4640, pos + 2) in let _1 = wr64le(st + (_0 & 0), 4648, 1) in st + (_1 & 0))) :
  (c0 == 10 || is_ows(c0) != 0) ?
    (let _0 = zero_obs(st, 2) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
  let fr = find_crlf(st, pos, len) in
  fr != 1 ? (let _0 = zero_obs(st, fr == 2 ? 2 : 0) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
  let h_end = rd64le(st, 4512) in
  let _c0 = wr64le(st, 4560, pos) in
  let _c1 = wr64le(st + (_c0 & 0), 4568, h_end) in
  let _c2 = wr64le(st + (_c1 & 0), 4520, 0) in
  let _c3 = iterate(scan_colon_step, h_end - pos, st + (_c2 & 0)) in
  let col = rd64le(st + (_c3 & 0), 4560) in
  (rd64le(st, 4520) == 2 || col == pos || col >= h_end) ?
    (let _0 = zero_obs(st, 2) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
  let name_len = col - pos in
  let _v0 = wr64le(st, 4576, col + 1) in
  let _v1 = wr64le(st + (_v0 & 0), 4584, h_end) in
  let _v2 = wr64le(st + (_v1 & 0), 4520, 0) in
  let _v3 = iterate(scan_ctl_step, h_end - (col + 1), st + (_v2 & 0)) in
  rd64le(st + (_v3 & 0), 4520) == 2 ?
    (let _0 = zero_obs(st, 2) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
  let _t0 = iterate(trim_l_step, h_end - (col + 1), st) in
  let _t1 = iterate(trim_r_step, h_end - (col + 1), st + (_t0 & 0)) in
  let s = st + (_t1 & 0) in
  let v0 = rd64le(s, 4576) in
  let v1 = rd64le(s, 4584) in
  let val_len = v1 - v0 in
  let _hc = wr32le(s, 4352 + 36, rd32le(s, 4352 + 36) + 1) in
  let s2 = s + (_hc & 0) in
  let _act =
    eq_ci(s2, buf + pos, name_len, (st + 16384)) != 0 ?
      (let hs = rd32le(s2, 4352 + 56) + 1 in
       let _0 = wr32le(s2, 4352 + 56, hs) in
       hs > 1 ? (let _a = zero_obs(s2 + (_0 & 0), 2) in wr64le(s2 + (_a & 0), 4648, 2)) : _0) :
    eq_ci(s2, buf + pos, name_len, (st + 16392)) != 0 ?
      (let rc = parse_cl_value(s2, buf + v0, val_len) in
       rc != 1 ? (let _a = zero_obs(s2, rc) in wr64le(s2 + (_a & 0), 4648, 2)) : 0) :
    eq_ci(s2, buf + pos, name_len, (st + 16408)) != 0 ?
      ((rd32le(s2, 4352 + 52) != 0 || eq_ci(s2, buf + v0, val_len, (st + 16432)) == 0) ?
        (let _a = zero_obs(s2, 2) in wr64le(s2 + (_a & 0), 4648, 2)) :
        wr32le(s2, 4352 + 52, 1)) : 0 in
  let s3 = s2 + (_act & 0) in
  rd64le(s3, 4648) != 0 ? s3 :
  (let _np = wr64le(s3, 4640, h_end + 2) in s3 + (_np & 0));

effect(mmap)
fn fnv_body_step(st:int, i:int) -> int =
  let n = rd64le(st, 4680) in
  i >= n ? st :
  let buf = rd64le(st, 4480) in
  let off = rd64le(st, 4672) + i in
  let h = fnv32_byte(rd64le(st, 4656), buf_byte(buf, off)) in
  let _0 = wr64le(st, 4656, h) in
  st + (_0 & 0);

effect(mmap)
fn chunk_sz_step(st:int, i:int) -> int =
  rd64le(st, 4520) != 0 ? st :
  let p = rd64le(st, 4696) in
  let lend = rd64le(st, 4512) in
  p >= lend ? (let _0 = wr64le(st, 4520, 1) in st + (_0 & 0)) :
  let hv = hex_val(buf_byte(rd64le(st, 4480), p)) in
  hv < 0 ? (let _0 = wr64le(st, 4520, 1) in st + (_0 & 0)) :
  let cs = (rd64le(st, 4688) << 4) | hv in
  u_gt(cs, 4294967295) != 0 ? (let _0 = wr64le(st, 4520, 6) in st + (_0 & 0)) :
  let _0 = wr64le(st, 4688, cs) in
  let _1 = wr64le(st + (_0 & 0), 4704, rd64le(st, 4704) + 1) in
  let _2 = wr64le(st + (_1 & 0), 4696, p + 1) in
  st + (_2 & 0);

effect(mmap)
fn trailer_step(st:int, i:int) -> int =
  rd64le(st, 4648) != 0 ? st :
  let pos = rd64le(st, 4640) in
  let len = rd64le(st, 4488) in
  let buf = rd64le(st, 4480) in
  pos >= len ? (let _0 = zero_obs(st, 0) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
  buf_byte(buf, pos) == 13 ?
    (pos + 1 >= len ? (let _0 = zero_obs(st, 0) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
     buf_byte(buf, pos + 1) != 10 ? (let _0 = zero_obs(st, 2) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
     (let _0 = wr64le(st, 4640, pos + 2) in let _1 = wr64le(st + (_0 & 0), 4648, 1) in st + (_1 & 0))) :
  let fr = find_crlf(st, pos, len) in
  fr != 1 ? (let _0 = zero_obs(st, fr == 2 ? 2 : 0) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
  let t_end = rd64le(st, 4512) in
  let _0 = wr32le(st, 4352 + 40, rd32le(st, 4352 + 40) + 1) in
  let _1 = wr64le(st + (_0 & 0), 4640, t_end + 2) in
  st + (_1 & 0);

effect(mmap)
fn chunk_step(st:int, i:int) -> int =
  rd64le(st, 4648) != 0 ? st :
  let pos = rd64le(st, 4640) in
  let len = rd64le(st, 4488) in
  let buf = rd64le(st, 4480) in
  let fr = find_crlf(st, pos, len) in
  fr != 1 ? (let _0 = zero_obs(st, fr == 2 ? 2 : 0) in let _1 = wr64le(st + (_0 & 0), 4648, 2) in st + (_1 & 0)) :
  let lend = rd64le(st, 4512) in
  let _c0 = wr64le(st, 4696, pos) in
  let _c1 = wr64le(st + (_c0 & 0), 4688, 0) in
  let _c2 = wr64le(st + (_c1 & 0), 4704, 0) in
  let _c3 = wr64le(st + (_c2 & 0), 4520, 0) in
  let _c4 = iterate(chunk_sz_step, lend - pos, st + (_c3 & 0)) in
  let s = st + (_c4 & 0) in
  rd64le(s, 4520) == 6 ? (let _0 = zero_obs(s, 6) in let _1 = wr64le(s + (_0 & 0), 4648, 2) in s + (_1 & 0)) :
  let p = rd64le(s, 4696) in
  let digs = rd64le(s, 4704) in
  digs == 0 ? (let _0 = zero_obs(s, 2) in let _1 = wr64le(s + (_0 & 0), 4648, 2) in s + (_1 & 0)) :
  (p < len && p < lend && buf_byte(buf, p) != 59 && is_ows(buf_byte(buf, p)) == 0) ?
    (let _0 = zero_obs(s, 2) in let _1 = wr64le(s + (_0 & 0), 4648, 2) in s + (_1 & 0)) :
  let npos = lend + 2 in
  let cs = rd64le(s, 4688) in
  cs == 0 ?
    (let _t0 = wr64le(s, 4640, npos) in
     iterate(trailer_step, len - npos + 2, s + (_t0 & 0))) :
  (npos + cs + 2 > len) ?
    (let _0 = zero_obs(s, 0) in let _1 = wr64le(s + (_0 & 0), 4648, 2) in s + (_1 & 0)) :
  let _f0 = wr64le(s, 4672, npos) in
  let _f1 = wr64le(s + (_f0 & 0), 4680, cs) in
  let _f2 = iterate(fnv_body_step, cs, s + (_f1 & 0)) in
  let s2 = s + (_f2 & 0) in
  let ep = npos + cs in
  (buf_byte(buf, ep) != 13 || buf_byte(buf, ep + 1) != 10) ?
    (let _0 = zero_obs(s2, 2) in let _1 = wr64le(s2 + (_0 & 0), 4648, 2) in s2 + (_1 & 0)) :
  let _u0 = wr64le(s2, 4664, rd64le(s2, 4664) + cs) in
  let _u1 = wr64le(s2 + (_u0 & 0), 4640, ep + 2) in
  s2 + (_u1 & 0);

effect(mmap)
fn parse_http1(st:int, buf:int, len:int) -> int =
  let _z = zero_obs(st, 0) in
  let _b0 = wr64le(st + (_z & 0), 4480, buf) in
  let _b1 = wr64le(st + (_b0 & 0), 4488, len) in
  let _b2 = wr64le(st + (_b1 & 0), 4496, 0) in
  let _sk = iterate(skip_empty_crlf_step, len, st + (_b2 & 0)) in
  let s = st + (_sk & 0) in
  let rl_start = rd64le(s, 4496) in
  rl_start >= len ? 0 :
  let fr = find_crlf(s, rl_start, len) in
  fr != 1 ? zero_obs(s, fr == 2 ? 2 : 0) :
  let rl_end = rd64le(s, 4512) in
  let _m0 = wr64le(s, 4552, rl_end) in
  let _m1 = wr64le(s + (_m0 & 0), 4536, rl_start) in
  let _m2 = wr64le(s + (_m1 & 0), 4520, 0) in
  let _m3 = iterate(scan_method_step, rl_end - rl_start, s + (_m2 & 0)) in
  let sp1 = rd64le(s + (_m3 & 0), 4536) in
  (rd64le(s, 4520) == 2 || sp1 == rl_start || sp1 >= rl_end) ? zero_obs(s, 2) :
  let _o0 = wr32le(s, 4352 + 16, rl_start) in
  let _o1 = wr32le(s + (_o0 & 0), 4352 + 20, sp1 - rl_start) in
  let t_start = sp1 + 1 in
  let _t0 = wr64le(s + (_o1 & 0), 4544, t_start) in
  let _t1 = wr64le(s + (_t0 & 0), 4520, 0) in
  let _t2 = iterate(scan_target_step, rl_end - t_start, s + (_t1 & 0)) in
  let sp2 = rd64le(s + (_t2 & 0), 4544) in
  (rd64le(s, 4520) == 2 || sp2 == t_start || sp2 >= rl_end) ? zero_obs(s, 2) :
  let _o2 = wr32le(s, 4352 + 24, t_start) in
  let _o3 = wr32le(s + (_o2 & 0), 4352 + 28, sp2 - t_start) in
  let v_start = sp2 + 1 in
  (rl_end - v_start != 8 ||
   buf_byte(buf, v_start) != 72 || buf_byte(buf, v_start + 1) != 84 ||
   buf_byte(buf, v_start + 2) != 84 || buf_byte(buf, v_start + 3) != 80 ||
   buf_byte(buf, v_start + 4) != 47 || buf_byte(buf, v_start + 5) != 49 ||
   buf_byte(buf, v_start + 6) != 46) ? zero_obs(s, 2) :
  let v7 = buf_byte(buf, v_start + 7) in
  (v7 != 48 && v7 != 49) ? zero_obs(s, 2) :
  let _o4 = wr32le(s + (_o3 & 0), 4352 + 32, v7 == 49 ? 1 : 0) in
  let _h0 = wr64le(s + (_o4 & 0), 4640, rl_end + 2) in
  let _h1 = wr64le(s + (_h0 & 0), 4648, 0) in
  let _h2 = iterate(hdr_step, len, s + (_h1 & 0)) in
  let s2 = s + (_h2 & 0) in
  rd64le(s2, 4648) != 1 ? 0 :
  let minor = rd32le(s2, 4352 + 32) in
  let hosts = rd32le(s2, 4352 + 56) in
  let has_len = rd32le(s2, 4352 + 44) in
  let has_te = rd32le(s2, 4352 + 52) in
  ((minor == 1 && hosts != 1) || (has_len != 0 && has_te != 0)) ? zero_obs(s2, 2) :
  let pos = rd64le(s2, 4640) in
  let _he = wr32le(s2, 4352 + 8, pos) in
  let s3 = s2 + (_he & 0) in
  has_te != 0 ?
    (let _c0 = wr64le(s3, 4656, 2166136261) in
     let _c1 = wr64le(s3 + (_c0 & 0), 4664, 0) in
     let _c2 = wr64le(s3 + (_c1 & 0), 4648, 0) in
     let _c3 = iterate(chunk_step, len, s3 + (_c2 & 0)) in
     let s4 = s3 + (_c3 & 0) in
     rd64le(s4, 4648) != 1 ? 0 :
     let bl = rd64le(s4, 4664) & 4294967295 in
     let _w0 = wr32le(s4, 4352 + 0, 1) in
     let _w1 = wr32le(s4 + (_w0 & 0), 4352 + 4, rd64le(s4, 4640)) in
     let _w2 = wr32le(s4 + (_w1 & 0), 4352 + 12, bl) in
     let _w3 = wr32le(s4 + (_w2 & 0), 4352 + 60, bl > 0 ? (rd64le(s4, 4656) & 4294967295) : 0) in
     _w3 & 0) :
  has_len != 0 ?
    (let cl = rd32le(s3, 4352 + 48) in
     u_gt(pos + cl, len) != 0 ? zero_obs(s3, 0) :
     let _f0 = wr64le(s3, 4656, 2166136261) in
     let _f1 = wr64le(s3 + (_f0 & 0), 4672, pos) in
     let _f2 = wr64le(s3 + (_f1 & 0), 4680, cl) in
     let _f3 = iterate(fnv_body_step, cl, s3 + (_f2 & 0)) in
     let s4 = s3 + (_f3 & 0) in
     let _w0 = wr32le(s4, 4352 + 0, 1) in
     let _w1 = wr32le(s4 + (_w0 & 0), 4352 + 4, pos + cl) in
     let _w2 = wr32le(s4 + (_w1 & 0), 4352 + 12, cl) in
     let _w3 = wr32le(s4 + (_w2 & 0), 4352 + 60, cl > 0 ? (rd64le(s4, 4656) & 4294967295) : 0) in
     _w3 & 0) :
  (let _w0 = wr32le(s3, 4352 + 0, 1) in
   let _w1 = wr32le(s3 + (_w0 & 0), 4352 + 4, pos) in
   let _w2 = wr32le(s3 + (_w1 & 0), 4352 + 12, 0) in
   let _w3 = wr32le(s3 + (_w2 & 0), 4352 + 60, 0) in
   _w3 & 0);

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let r1 = (st + 16440) in
  let l1 = c_strlen(st, r1) in
  let _1 = parse_http1(st, r1, l1) in
  let st = st + (_1 & 0) in
  (rd32le(st, 4352) != 1 || rd32le(st, 4356) != l1 || rd32le(st, 4384) != 1 || rd32le(st, 4408) != 1) ? 1 :
  let r2 = (st + 16472) in
  let _2 = parse_http1(st, r2, c_strlen(st, r2)) in
  let st = st + (_2 & 0) in
  (rd32le(st, 4352) != 1 || rd32le(st, 4364) != 5 || rd32le(st, 4356) != rd32le(st, 4360) + 5) ? 2 :
  let r3 = (st + 16568) in
  let _3 = parse_http1(st, r3, c_strlen(st, r3)) in
  let st = st + (_3 & 0) in
  (rd32le(st, 4352) != 1 || rd32le(st, 4364) != 5 || rd32le(st, 4392) != 1) ? 3 :
  let r4 = (st + 16664) in
  let _4 = parse_http1(st, r4, c_strlen(st, r4)) in
  let st = st + (_4 & 0) in
  (rd32le(st, 4352) != 2 || rd32le(st, 4356) != 0) ? 4 :
  let r5 = (st + 16688) in
  let _5 = parse_http1(st, r5, c_strlen(st, r5)) in
  let st = st + (_5 & 0) in
  (rd32le(st, 4352) != 6 || rd32le(st, 4356) != 0) ? 5 :
  let r6 = (st + 16752) in
  let _6 = parse_http1(st, r6, c_strlen(st, r6)) in
  let st = st + (_6 & 0) in
  (rd32le(st, 4352) != 2 || rd32le(st, 4356) != 0) ? 6 :
  0;

effect(mmap)
fn init_lit_0(st:int) -> int =
  let _b0 = buf_set_byte(st, 16384, 104) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16385, 111) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16386, 115) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16387, 116) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16388, 0) in
  st + (_b4 & 0) & 0;

effect(mmap)
fn init_lit_1(st:int) -> int =
  let _b0 = buf_set_byte(st, 16392, 99) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16393, 111) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16394, 110) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16395, 116) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16396, 101) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16397, 110) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16398, 116) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16399, 45) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16400, 108) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16401, 101) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16402, 110) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16403, 103) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16404, 116) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16405, 104) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16406, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lit_2(st:int) -> int =
  let _b0 = buf_set_byte(st, 16408, 116) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16409, 114) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16410, 97) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16411, 110) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16412, 115) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16413, 102) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16414, 101) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16415, 114) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16416, 45) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16417, 101) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16418, 110) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16419, 99) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16420, 111) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16421, 100) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16422, 105) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16423, 110) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16424, 103) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16425, 0) in
  st + (_b17 & 0) & 0;

effect(mmap)
fn init_lit_3(st:int) -> int =
  let _b0 = buf_set_byte(st, 16432, 99) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16433, 104) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16434, 117) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16435, 110) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16436, 107) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16437, 101) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16438, 100) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16439, 0) in
  st + (_b7 & 0) & 0;

effect(mmap)
fn init_lit_4(st:int) -> int =
  let _b0 = buf_set_byte(st, 16440, 71) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16441, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16442, 84) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16443, 32) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16444, 47) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16445, 32) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16446, 72) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16447, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16448, 84) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16449, 80) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16450, 47) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16451, 49) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16452, 46) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16453, 49) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16454, 13) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16455, 10) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16456, 72) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16457, 111) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16458, 115) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16459, 116) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16460, 58) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16461, 32) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16462, 108) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16463, 111) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16464, 99) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16465, 97) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16466, 108) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16467, 13) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16468, 10) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16469, 13) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16470, 10) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16471, 0) in
  st + (_b31 & 0) & 0;

effect(mmap)
fn init_lit_5(st:int) -> int =
  let _b0 = buf_set_byte(st, 16472, 80) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16473, 79) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16474, 83) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16475, 84) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16476, 32) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16477, 47) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16478, 101) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16479, 99) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16480, 104) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16481, 111) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16482, 32) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16483, 72) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16484, 84) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16485, 84) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16486, 80) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16487, 47) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16488, 49) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16489, 46) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16490, 49) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16491, 13) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16492, 10) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16493, 72) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16494, 111) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16495, 115) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16496, 116) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16497, 58) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16498, 32) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16499, 108) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16500, 111) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16501, 99) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16502, 97) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16503, 108) in
  let _b32 = buf_set_byte(st + (_b31 & 0), 16504, 13) in
  let _b33 = buf_set_byte(st + (_b32 & 0), 16505, 10) in
  let _b34 = buf_set_byte(st + (_b33 & 0), 16506, 67) in
  let _b35 = buf_set_byte(st + (_b34 & 0), 16507, 111) in
  let _b36 = buf_set_byte(st + (_b35 & 0), 16508, 110) in
  let _b37 = buf_set_byte(st + (_b36 & 0), 16509, 116) in
  let _b38 = buf_set_byte(st + (_b37 & 0), 16510, 101) in
  let _b39 = buf_set_byte(st + (_b38 & 0), 16511, 110) in
  let _b40 = buf_set_byte(st + (_b39 & 0), 16512, 116) in
  let _b41 = buf_set_byte(st + (_b40 & 0), 16513, 45) in
  let _b42 = buf_set_byte(st + (_b41 & 0), 16514, 76) in
  let _b43 = buf_set_byte(st + (_b42 & 0), 16515, 101) in
  let _b44 = buf_set_byte(st + (_b43 & 0), 16516, 110) in
  let _b45 = buf_set_byte(st + (_b44 & 0), 16517, 103) in
  let _b46 = buf_set_byte(st + (_b45 & 0), 16518, 116) in
  let _b47 = buf_set_byte(st + (_b46 & 0), 16519, 104) in
  let _b48 = buf_set_byte(st + (_b47 & 0), 16520, 58) in
  let _b49 = buf_set_byte(st + (_b48 & 0), 16521, 32) in
  let _b50 = buf_set_byte(st + (_b49 & 0), 16522, 53) in
  let _b51 = buf_set_byte(st + (_b50 & 0), 16523, 44) in
  let _b52 = buf_set_byte(st + (_b51 & 0), 16524, 32) in
  let _b53 = buf_set_byte(st + (_b52 & 0), 16525, 48) in
  let _b54 = buf_set_byte(st + (_b53 & 0), 16526, 53) in
  let _b55 = buf_set_byte(st + (_b54 & 0), 16527, 13) in
  let _b56 = buf_set_byte(st + (_b55 & 0), 16528, 10) in
  let _b57 = buf_set_byte(st + (_b56 & 0), 16529, 13) in
  let _b58 = buf_set_byte(st + (_b57 & 0), 16530, 10) in
  let _b59 = buf_set_byte(st + (_b58 & 0), 16531, 104) in
  let _b60 = buf_set_byte(st + (_b59 & 0), 16532, 101) in
  let _b61 = buf_set_byte(st + (_b60 & 0), 16533, 108) in
  let _b62 = buf_set_byte(st + (_b61 & 0), 16534, 108) in
  let _b63 = buf_set_byte(st + (_b62 & 0), 16535, 111) in
  let _b64 = buf_set_byte(st + (_b63 & 0), 16536, 71) in
  let _b65 = buf_set_byte(st + (_b64 & 0), 16537, 69) in
  let _b66 = buf_set_byte(st + (_b65 & 0), 16538, 84) in
  let _b67 = buf_set_byte(st + (_b66 & 0), 16539, 32) in
  let _b68 = buf_set_byte(st + (_b67 & 0), 16540, 47) in
  let _b69 = buf_set_byte(st + (_b68 & 0), 16541, 110) in
  let _b70 = buf_set_byte(st + (_b69 & 0), 16542, 101) in
  let _b71 = buf_set_byte(st + (_b70 & 0), 16543, 120) in
  let _b72 = buf_set_byte(st + (_b71 & 0), 16544, 116) in
  let _b73 = buf_set_byte(st + (_b72 & 0), 16545, 32) in
  let _b74 = buf_set_byte(st + (_b73 & 0), 16546, 72) in
  let _b75 = buf_set_byte(st + (_b74 & 0), 16547, 84) in
  let _b76 = buf_set_byte(st + (_b75 & 0), 16548, 84) in
  let _b77 = buf_set_byte(st + (_b76 & 0), 16549, 80) in
  let _b78 = buf_set_byte(st + (_b77 & 0), 16550, 47) in
  let _b79 = buf_set_byte(st + (_b78 & 0), 16551, 49) in
  let _b80 = buf_set_byte(st + (_b79 & 0), 16552, 46) in
  let _b81 = buf_set_byte(st + (_b80 & 0), 16553, 49) in
  let _b82 = buf_set_byte(st + (_b81 & 0), 16554, 13) in
  let _b83 = buf_set_byte(st + (_b82 & 0), 16555, 10) in
  let _b84 = buf_set_byte(st + (_b83 & 0), 16556, 72) in
  let _b85 = buf_set_byte(st + (_b84 & 0), 16557, 111) in
  let _b86 = buf_set_byte(st + (_b85 & 0), 16558, 115) in
  let _b87 = buf_set_byte(st + (_b86 & 0), 16559, 116) in
  let _b88 = buf_set_byte(st + (_b87 & 0), 16560, 58) in
  let _b89 = buf_set_byte(st + (_b88 & 0), 16561, 32) in
  let _b90 = buf_set_byte(st + (_b89 & 0), 16562, 120) in
  let _b91 = buf_set_byte(st + (_b90 & 0), 16563, 13) in
  let _b92 = buf_set_byte(st + (_b91 & 0), 16564, 10) in
  let _b93 = buf_set_byte(st + (_b92 & 0), 16565, 13) in
  let _b94 = buf_set_byte(st + (_b93 & 0), 16566, 10) in
  let _b95 = buf_set_byte(st + (_b94 & 0), 16567, 0) in
  st + (_b95 & 0) & 0;

effect(mmap)
fn init_lit_6(st:int) -> int =
  let _b0 = buf_set_byte(st, 16568, 80) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16569, 79) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16570, 83) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16571, 84) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16572, 32) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16573, 47) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16574, 99) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16575, 32) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16576, 72) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16577, 84) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16578, 84) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16579, 80) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16580, 47) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16581, 49) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16582, 46) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16583, 49) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16584, 13) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16585, 10) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16586, 72) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16587, 111) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16588, 115) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16589, 116) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16590, 58) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16591, 32) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16592, 108) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16593, 111) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16594, 99) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16595, 97) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16596, 108) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16597, 13) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16598, 10) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16599, 84) in
  let _b32 = buf_set_byte(st + (_b31 & 0), 16600, 114) in
  let _b33 = buf_set_byte(st + (_b32 & 0), 16601, 97) in
  let _b34 = buf_set_byte(st + (_b33 & 0), 16602, 110) in
  let _b35 = buf_set_byte(st + (_b34 & 0), 16603, 115) in
  let _b36 = buf_set_byte(st + (_b35 & 0), 16604, 102) in
  let _b37 = buf_set_byte(st + (_b36 & 0), 16605, 101) in
  let _b38 = buf_set_byte(st + (_b37 & 0), 16606, 114) in
  let _b39 = buf_set_byte(st + (_b38 & 0), 16607, 45) in
  let _b40 = buf_set_byte(st + (_b39 & 0), 16608, 69) in
  let _b41 = buf_set_byte(st + (_b40 & 0), 16609, 110) in
  let _b42 = buf_set_byte(st + (_b41 & 0), 16610, 99) in
  let _b43 = buf_set_byte(st + (_b42 & 0), 16611, 111) in
  let _b44 = buf_set_byte(st + (_b43 & 0), 16612, 100) in
  let _b45 = buf_set_byte(st + (_b44 & 0), 16613, 105) in
  let _b46 = buf_set_byte(st + (_b45 & 0), 16614, 110) in
  let _b47 = buf_set_byte(st + (_b46 & 0), 16615, 103) in
  let _b48 = buf_set_byte(st + (_b47 & 0), 16616, 58) in
  let _b49 = buf_set_byte(st + (_b48 & 0), 16617, 32) in
  let _b50 = buf_set_byte(st + (_b49 & 0), 16618, 67) in
  let _b51 = buf_set_byte(st + (_b50 & 0), 16619, 104) in
  let _b52 = buf_set_byte(st + (_b51 & 0), 16620, 85) in
  let _b53 = buf_set_byte(st + (_b52 & 0), 16621, 110) in
  let _b54 = buf_set_byte(st + (_b53 & 0), 16622, 75) in
  let _b55 = buf_set_byte(st + (_b54 & 0), 16623, 101) in
  let _b56 = buf_set_byte(st + (_b55 & 0), 16624, 68) in
  let _b57 = buf_set_byte(st + (_b56 & 0), 16625, 13) in
  let _b58 = buf_set_byte(st + (_b57 & 0), 16626, 10) in
  let _b59 = buf_set_byte(st + (_b58 & 0), 16627, 13) in
  let _b60 = buf_set_byte(st + (_b59 & 0), 16628, 10) in
  let _b61 = buf_set_byte(st + (_b60 & 0), 16629, 50) in
  let _b62 = buf_set_byte(st + (_b61 & 0), 16630, 13) in
  let _b63 = buf_set_byte(st + (_b62 & 0), 16631, 10) in
  let _b64 = buf_set_byte(st + (_b63 & 0), 16632, 104) in
  let _b65 = buf_set_byte(st + (_b64 & 0), 16633, 101) in
  let _b66 = buf_set_byte(st + (_b65 & 0), 16634, 13) in
  let _b67 = buf_set_byte(st + (_b66 & 0), 16635, 10) in
  let _b68 = buf_set_byte(st + (_b67 & 0), 16636, 51) in
  let _b69 = buf_set_byte(st + (_b68 & 0), 16637, 59) in
  let _b70 = buf_set_byte(st + (_b69 & 0), 16638, 101) in
  let _b71 = buf_set_byte(st + (_b70 & 0), 16639, 120) in
  let _b72 = buf_set_byte(st + (_b71 & 0), 16640, 116) in
  let _b73 = buf_set_byte(st + (_b72 & 0), 16641, 61) in
  let _b74 = buf_set_byte(st + (_b73 & 0), 16642, 49) in
  let _b75 = buf_set_byte(st + (_b74 & 0), 16643, 13) in
  let _b76 = buf_set_byte(st + (_b75 & 0), 16644, 10) in
  let _b77 = buf_set_byte(st + (_b76 & 0), 16645, 108) in
  let _b78 = buf_set_byte(st + (_b77 & 0), 16646, 108) in
  let _b79 = buf_set_byte(st + (_b78 & 0), 16647, 111) in
  let _b80 = buf_set_byte(st + (_b79 & 0), 16648, 13) in
  let _b81 = buf_set_byte(st + (_b80 & 0), 16649, 10) in
  let _b82 = buf_set_byte(st + (_b81 & 0), 16650, 48) in
  let _b83 = buf_set_byte(st + (_b82 & 0), 16651, 13) in
  let _b84 = buf_set_byte(st + (_b83 & 0), 16652, 10) in
  let _b85 = buf_set_byte(st + (_b84 & 0), 16653, 88) in
  let _b86 = buf_set_byte(st + (_b85 & 0), 16654, 45) in
  let _b87 = buf_set_byte(st + (_b86 & 0), 16655, 84) in
  let _b88 = buf_set_byte(st + (_b87 & 0), 16656, 58) in
  let _b89 = buf_set_byte(st + (_b88 & 0), 16657, 32) in
  let _b90 = buf_set_byte(st + (_b89 & 0), 16658, 49) in
  let _b91 = buf_set_byte(st + (_b90 & 0), 16659, 13) in
  let _b92 = buf_set_byte(st + (_b91 & 0), 16660, 10) in
  let _b93 = buf_set_byte(st + (_b92 & 0), 16661, 13) in
  let _b94 = buf_set_byte(st + (_b93 & 0), 16662, 10) in
  let _b95 = buf_set_byte(st + (_b94 & 0), 16663, 0) in
  st + (_b95 & 0) & 0;

effect(mmap)
fn init_lit_7(st:int) -> int =
  let _b0 = buf_set_byte(st, 16664, 71) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16665, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16666, 84) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16667, 32) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16668, 47) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16669, 32) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16670, 72) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16671, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16672, 84) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16673, 80) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16674, 47) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16675, 49) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16676, 46) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16677, 49) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16678, 13) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16679, 10) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16680, 13) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16681, 10) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16682, 0) in
  st + (_b18 & 0) & 0;

effect(mmap)
fn init_lit_8(st:int) -> int =
  let _b0 = buf_set_byte(st, 16688, 80) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16689, 79) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16690, 83) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16691, 84) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16692, 32) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16693, 47) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16694, 32) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16695, 72) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16696, 84) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16697, 84) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16698, 80) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16699, 47) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16700, 49) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16701, 46) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16702, 49) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16703, 13) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16704, 10) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16705, 72) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16706, 111) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16707, 115) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16708, 116) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16709, 58) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16710, 32) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16711, 108) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16712, 111) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16713, 99) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16714, 97) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16715, 108) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16716, 13) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16717, 10) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16718, 67) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16719, 111) in
  let _b32 = buf_set_byte(st + (_b31 & 0), 16720, 110) in
  let _b33 = buf_set_byte(st + (_b32 & 0), 16721, 116) in
  let _b34 = buf_set_byte(st + (_b33 & 0), 16722, 101) in
  let _b35 = buf_set_byte(st + (_b34 & 0), 16723, 110) in
  let _b36 = buf_set_byte(st + (_b35 & 0), 16724, 116) in
  let _b37 = buf_set_byte(st + (_b36 & 0), 16725, 45) in
  let _b38 = buf_set_byte(st + (_b37 & 0), 16726, 76) in
  let _b39 = buf_set_byte(st + (_b38 & 0), 16727, 101) in
  let _b40 = buf_set_byte(st + (_b39 & 0), 16728, 110) in
  let _b41 = buf_set_byte(st + (_b40 & 0), 16729, 103) in
  let _b42 = buf_set_byte(st + (_b41 & 0), 16730, 116) in
  let _b43 = buf_set_byte(st + (_b42 & 0), 16731, 104) in
  let _b44 = buf_set_byte(st + (_b43 & 0), 16732, 58) in
  let _b45 = buf_set_byte(st + (_b44 & 0), 16733, 32) in
  let _b46 = buf_set_byte(st + (_b45 & 0), 16734, 52) in
  let _b47 = buf_set_byte(st + (_b46 & 0), 16735, 50) in
  let _b48 = buf_set_byte(st + (_b47 & 0), 16736, 57) in
  let _b49 = buf_set_byte(st + (_b48 & 0), 16737, 52) in
  let _b50 = buf_set_byte(st + (_b49 & 0), 16738, 57) in
  let _b51 = buf_set_byte(st + (_b50 & 0), 16739, 54) in
  let _b52 = buf_set_byte(st + (_b51 & 0), 16740, 55) in
  let _b53 = buf_set_byte(st + (_b52 & 0), 16741, 50) in
  let _b54 = buf_set_byte(st + (_b53 & 0), 16742, 57) in
  let _b55 = buf_set_byte(st + (_b54 & 0), 16743, 54) in
  let _b56 = buf_set_byte(st + (_b55 & 0), 16744, 13) in
  let _b57 = buf_set_byte(st + (_b56 & 0), 16745, 10) in
  let _b58 = buf_set_byte(st + (_b57 & 0), 16746, 13) in
  let _b59 = buf_set_byte(st + (_b58 & 0), 16747, 10) in
  let _b60 = buf_set_byte(st + (_b59 & 0), 16748, 0) in
  st + (_b60 & 0) & 0;

effect(mmap)
fn init_lit_9(st:int) -> int =
  let _b0 = buf_set_byte(st, 16752, 80) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16753, 79) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16754, 83) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16755, 84) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16756, 32) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16757, 47) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16758, 32) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16759, 72) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16760, 84) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16761, 84) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16762, 80) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16763, 47) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16764, 49) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16765, 46) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16766, 49) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16767, 13) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16768, 10) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16769, 72) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16770, 111) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16771, 115) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16772, 116) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16773, 58) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16774, 32) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16775, 108) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16776, 111) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16777, 99) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16778, 97) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16779, 108) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16780, 13) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16781, 10) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16782, 84) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16783, 114) in
  let _b32 = buf_set_byte(st + (_b31 & 0), 16784, 97) in
  let _b33 = buf_set_byte(st + (_b32 & 0), 16785, 110) in
  let _b34 = buf_set_byte(st + (_b33 & 0), 16786, 115) in
  let _b35 = buf_set_byte(st + (_b34 & 0), 16787, 102) in
  let _b36 = buf_set_byte(st + (_b35 & 0), 16788, 101) in
  let _b37 = buf_set_byte(st + (_b36 & 0), 16789, 114) in
  let _b38 = buf_set_byte(st + (_b37 & 0), 16790, 45) in
  let _b39 = buf_set_byte(st + (_b38 & 0), 16791, 69) in
  let _b40 = buf_set_byte(st + (_b39 & 0), 16792, 110) in
  let _b41 = buf_set_byte(st + (_b40 & 0), 16793, 99) in
  let _b42 = buf_set_byte(st + (_b41 & 0), 16794, 111) in
  let _b43 = buf_set_byte(st + (_b42 & 0), 16795, 100) in
  let _b44 = buf_set_byte(st + (_b43 & 0), 16796, 105) in
  let _b45 = buf_set_byte(st + (_b44 & 0), 16797, 110) in
  let _b46 = buf_set_byte(st + (_b45 & 0), 16798, 103) in
  let _b47 = buf_set_byte(st + (_b46 & 0), 16799, 58) in
  let _b48 = buf_set_byte(st + (_b47 & 0), 16800, 32) in
  let _b49 = buf_set_byte(st + (_b48 & 0), 16801, 99) in
  let _b50 = buf_set_byte(st + (_b49 & 0), 16802, 104) in
  let _b51 = buf_set_byte(st + (_b50 & 0), 16803, 117) in
  let _b52 = buf_set_byte(st + (_b51 & 0), 16804, 110) in
  let _b53 = buf_set_byte(st + (_b52 & 0), 16805, 107) in
  let _b54 = buf_set_byte(st + (_b53 & 0), 16806, 101) in
  let _b55 = buf_set_byte(st + (_b54 & 0), 16807, 100) in
  let _b56 = buf_set_byte(st + (_b55 & 0), 16808, 44) in
  let _b57 = buf_set_byte(st + (_b56 & 0), 16809, 32) in
  let _b58 = buf_set_byte(st + (_b57 & 0), 16810, 103) in
  let _b59 = buf_set_byte(st + (_b58 & 0), 16811, 122) in
  let _b60 = buf_set_byte(st + (_b59 & 0), 16812, 105) in
  let _b61 = buf_set_byte(st + (_b60 & 0), 16813, 112) in
  let _b62 = buf_set_byte(st + (_b61 & 0), 16814, 13) in
  let _b63 = buf_set_byte(st + (_b62 & 0), 16815, 10) in
  let _b64 = buf_set_byte(st + (_b63 & 0), 16816, 13) in
  let _b65 = buf_set_byte(st + (_b64 & 0), 16817, 10) in
  let _b66 = buf_set_byte(st + (_b65 & 0), 16818, 0) in
  st + (_b66 & 0) & 0;

effect(mmap)
fn init_lit_10(st:int) -> int =
  let _b0 = buf_set_byte(st, 16824, 45) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16825, 45) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16826, 115) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16827, 101) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16828, 108) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16829, 102) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16830, 116) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16831, 101) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16832, 115) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16833, 116) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16834, 0) in
  st + (_b10 & 0) & 0;

effect(mmap)
fn init_lit_11(st:int) -> int =
  let _b0 = buf_set_byte(st, 16840, 83) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16841, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16842, 76) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16843, 70) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16844, 84) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16845, 69) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16846, 83) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16847, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16848, 95) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16849, 70) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16850, 65) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16851, 73) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16852, 76) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16853, 10) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16854, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lit_12(st:int) -> int =
  let _b0 = buf_set_byte(st, 16856, 83) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16857, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16858, 76) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16859, 70) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16860, 84) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16861, 69) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16862, 83) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16863, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16864, 95) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16865, 80) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16866, 65) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16867, 83) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16868, 83) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16869, 10) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16870, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lits(st:int) -> int =
  let _l0 = init_lit_0(st) in
  let _l1 = init_lit_1(st + (_l0 & 0)) in
  let _l2 = init_lit_2(st + (_l1 & 0)) in
  let _l3 = init_lit_3(st + (_l2 & 0)) in
  let _l4 = init_lit_4(st + (_l3 & 0)) in
  let _l5 = init_lit_5(st + (_l4 & 0)) in
  let _l6 = init_lit_6(st + (_l5 & 0)) in
  let _l7 = init_lit_7(st + (_l6 & 0)) in
  let _l8 = init_lit_8(st + (_l7 & 0)) in
  let _l9 = init_lit_9(st + (_l8 & 0)) in
  let _l10 = init_lit_10(st + (_l9 & 0)) in
  let _l11 = init_lit_11(st + (_l10 & 0)) in
  let _l12 = init_lit_12(st + (_l11 & 0)) in
  st + (_l12 & 0) & 0;

effect(mmap, read, write)
fn main() -> int =
  let st0 = sys_mmap_rw(24576) in
  let _li = init_lits(st0) in
  let st = st0 + (_li & 0) in
  let argc = count_argc(st) in
  (argc == 2 && c_streq(st, argv_ptr(st, 1), (st + 16824)) != 0) ?
    (let rc = run_selftest(st) in
     rc != 0 ? (let _w = wr_cstr(2, st, (st + 16840)) in rc + (_w & 0)) :
               (let _w = wr_cstr(1, st, (st + 16856)) in _w & 0)) :
  argc != 1 ? 4 :
  let n = read_all_stdin(st + 32, st + 128, 4096) in
  n == 0 ? 3 :
  let _p = parse_http1(st, st + 128, n) in
  let _w = fx_write(1, st + 4352 + (_p & 0), 64) in
  _w < 0 ? 2 : 0;
