// Pure-GS zero-libc port for phase9/evolution_learned_core_harness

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

// State layout (mmap 16384):
// 0..31: box, 32..63: rctx, 64..103: out, 128..1151: g_in (1024)
// 2048..2111: scalar state:
//   +0: count, +8: neg_cache_count, +16: bundle_id, +24: bundle_kind,
//   +32: bundle_form, +40: bundle_coord, +48: bundle_k, +56: bundle_valid
// 2112..: rules[32], each 56 B:
//   +0: id, +8: kind, +16: form_id, +24: coord_id, +32: coeff_k, +40: epoch, +48: state
// 4096..4127: find_box, 4128..4159: loop_box, 4160..4191: out_box

fn rule_off(i:int) -> int = 2112 + i * 56;
fn eval_parametric(x:int, k:int) -> int = (x + k) * k;
fn portable_kind(kind:int) -> int = kind == 1 ? 1 : 0;

effect(mmap)
fn reset_rule_step(st:int, i:int) -> int =
  let o = rule_off(i) in
  let _0 = wr64le(st, o + 0, 0) in
  let _1 = wr64le(st + (_0 & 0), o + 8, 0) in
  let _2 = wr64le(st + (_1 & 0), o + 16, 0) in
  let _3 = wr64le(st + (_2 & 0), o + 24, 0) in
  let _4 = wr64le(st + (_3 & 0), o + 32, 0) in
  let _5 = wr64le(st + (_4 & 0), o + 40, 0) in
  let _6 = wr64le(st + (_5 & 0), o + 48, 0) in
  st + (_6 & 0);

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = wr64le(st, 2048, 0) in
  let _1 = wr64le(st + (_0 & 0), 2056, 0) in
  let _2 = wr64le(st + (_1 & 0), 2064, 0) in
  let _3 = wr64le(st + (_2 & 0), 2072, 0) in
  let _4 = wr64le(st + (_3 & 0), 2080, 0) in
  let _5 = wr64le(st + (_4 & 0), 2088, 0) in
  let _6 = wr64le(st + (_5 & 0), 2096, 0) in
  let _7 = wr64le(st + (_6 & 0), 2104, 0) in
  let _8 = iterate(reset_rule_step, 32, st + (_7 & 0)) in
  _8 & 0;

effect(mmap)
fn find_id_step(st:int, i:int) -> int =
  let found = rd64le(st, 4096) in
  let cnt = rd64le(st, 2048) in
  (found >= 0 || i >= cnt) ? st :
  let target = rd64le(st, 4104) in
  rd64le(st, rule_off(i)) == target ? (let _0 = wr64le(st, 4096, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_by_id(st:int, id:int) -> int =
  let _0 = wr64le(st, 4096, 0 - 1) in
  let _1 = wr64le(st + (_0 & 0), 4104, id) in
  let _2 = iterate(find_id_step, 32, st + (_1 & 0)) in
  rd64le(st + (_2 & 0), 4096);

effect(mmap)
fn find_norm_step(st:int, i:int) -> int =
  let found = rd64le(st, 4096) in
  let cnt = rd64le(st, 2048) in
  (found >= 0 || i >= cnt) ? st :
  let form_id = rd64le(st, 4104) in
  let coord_id = rd64le(st, 4112) in
  let o = rule_off(i) in
  (rd64le(st, o + 16) == form_id && rd64le(st, o + 24) == coord_id) ?
    (let _0 = wr64le(st, 4096, i) in st + (_0 & 0)) : st;

effect(mmap)
fn find_by_norm(st:int, form_id:int, coord_id:int) -> int =
  let _0 = wr64le(st, 4096, 0 - 1) in
  let _1 = wr64le(st + (_0 & 0), 4104, form_id) in
  let _2 = wr64le(st + (_1 & 0), 4112, coord_id) in
  let _3 = iterate(find_norm_step, 32, st + (_2 & 0)) in
  rd64le(st + (_3 & 0), 4096);

effect(mmap)
fn count_active_step(st:int, i:int) -> int =
  let cnt = rd64le(st, 2048) in
  i >= cnt ? st :
  let o = rule_off(i) in
  (rd64le(st, o + 48) == 1 && rd64le(st, o + 8) == 1) ?
    (let _0 = wr64le(st, 4128, rd64le(st, 4128) + 1) in st + (_0 & 0)) : st;

effect(mmap)
fn count_active_learned(st:int) -> int =
  let _0 = wr64le(st, 4128, 0) in
  let _1 = iterate(count_active_step, 32, st + (_0 & 0)) in
  rd64le(st + (_1 & 0), 4128);

effect(mmap)
fn set_out(st:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(st, 4160, o0) in
  let _1 = wr64le(st + (_0 & 0), 4168, o1) in
  let _2 = wr64le(st + (_1 & 0), 4176, o2) in
  rc + (_2 & 0);

effect(mmap)
fn exec_cmd(st:int, op:int, id:int, arg0:int, arg1:int) -> int =
  let _z = set_out(st, 0, 0, 0, 0) in
  let s = st + (_z & 0) in
  op == 1 ?
    set_out(s, 0, eval_parametric(arg0, arg1), rd64le(s, 2048), 0) :
  op == 2 ?
    let form_id = (arg0 >> 32) & 4294967295 in
    let coord_id = (arg0 >> 16) & 65535 in
    let coeff_k = arg0 & 65535 in
    let satisfied = arg1 & 1 in
    let kind = (arg1 >> 1) & 255 in
    satisfied == 0 ? set_out(s, 5, rd64le(s, 2048), 0, 0) :
    let ex = find_by_norm(s, form_id, coord_id) in
    (ex >= 0 && rd64le(s, rule_off(ex) + 48) == 1) ?
      set_out(s, 1, rd64le(s, rule_off(ex)), rd64le(s, 2048), 0) :
    let cnt = rd64le(s, 2048) in
    cnt >= 32 ? 7 :
    let o = rule_off(cnt) in
    let _0 = wr64le(s, 2048, cnt + 1) in
    let _1 = wr64le(s + (_0 & 0), o + 0, id) in
    let _2 = wr64le(s + (_1 & 0), o + 8, kind) in
    let _3 = wr64le(s + (_2 & 0), o + 16, form_id) in
    let _4 = wr64le(s + (_3 & 0), o + 24, coord_id) in
    let _5 = wr64le(s + (_4 & 0), o + 32, coeff_k) in
    let _6 = wr64le(s + (_5 & 0), o + 40, 1) in
    let _7 = wr64le(s + (_6 & 0), o + 48, 1) in
    set_out(s + (_7 & 0), 0, id, cnt + 1, 1) :
  op == 3 ?
    let form_id = (arg0 >> 32) & 4294967295 in
    let coord_id = (arg0 >> 16) & 65535 in
    let budget = arg1 & 65535 in
    let cache_hint = (arg1 >> 16) & 65535 in
    budget == 0 ? set_out(s, 4, 0, rd64le(s, 2056), 0) :
    let idx = find_by_norm(s, form_id, coord_id) in
    idx < 0 ? set_out(s, 2, 0, rd64le(s, 2056), 1) :
    let o = rule_off(idx) in
    rd64le(s, o + 48) == 2 ? set_out(s, 3, rd64le(s, o), cache_hint, 0) :
    set_out(s, 1, rd64le(s, o), 0, 1) :
  op == 4 ?
    let idx = find_by_id(s, id) in
    idx < 0 ? 2 :
    let o = rule_off(idx) in
    let ep = rd64le(s, o + 40) + 1 in
    let _0 = wr64le(s, o + 48, 2) in
    let _1 = wr64le(s + (_0 & 0), o + 40, ep) in
    let act = count_active_learned(s + (_1 & 0)) in
    set_out(s, 0, rd64le(s, o), ep, act) :
  op == 5 ?
    let idx = find_by_id(s, id) in
    idx < 0 ? 2 :
    let o = rule_off(idx) in
    let pk = portable_kind(rd64le(s, o + 8)) in
    (pk == 0 || rd64le(s, o + 48) != 1) ?
      (let _0 = wr64le(s, 2104, 0) in set_out(s + (_0 & 0), 6, 0, pk, 0)) :
      (let bid = rd64le(s, o + 0) in
       let _0 = wr64le(s, 2064, bid) in
       let _1 = wr64le(s + (_0 & 0), 2072, rd64le(s, o + 8)) in
       let _2 = wr64le(s + (_1 & 0), 2080, rd64le(s, o + 16)) in
       let _3 = wr64le(s + (_2 & 0), 2088, rd64le(s, o + 24)) in
       let _4 = wr64le(s + (_3 & 0), 2096, rd64le(s, o + 32)) in
       let _5 = wr64le(s + (_4 & 0), 2104, 1) in
       set_out(s + (_5 & 0), 0, 1, bid, 1)) :
  op == 6 ?
    rd64le(s, 2104) == 0 ? set_out(s, 2, 0, 0, 0) :
    let bf = rd64le(s, 2080) in
    let bc = rd64le(s, 2088) in
    let ex = find_by_norm(s, bf, bc) in
    (ex >= 0 && rd64le(s, rule_off(ex) + 48) == 1) ?
      set_out(s, 1, 1, 0, rd64le(s, rule_off(ex))) :
    let cnt = rd64le(s, 2048) in
    cnt >= 32 ? 7 :
    let o = rule_off(cnt) in
    let nid = id != 0 ? id : rd64le(s, 2064) in
    let _0 = wr64le(s, 2048, cnt + 1) in
    let _1 = wr64le(s + (_0 & 0), o + 0, nid) in
    let _2 = wr64le(s + (_1 & 0), o + 8, rd64le(s, 2072)) in
    let _3 = wr64le(s + (_2 & 0), o + 16, bf) in
    let _4 = wr64le(s + (_3 & 0), o + 24, bc) in
    let _5 = wr64le(s + (_4 & 0), o + 32, rd64le(s, 2096)) in
    let _6 = wr64le(s + (_5 & 0), o + 40, 1) in
    let _7 = wr64le(s + (_6 & 0), o + 48, 1) in
    set_out(s + (_7 & 0), 0, 1, 1, nid) :
  op == 7 ?
    set_out(s, 0, rd64le(s, 2048), count_active_learned(s), rd64le(s, 2056)) :
  7;

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let _r = reset_state(st) in
  let s = st + (_r & 0) in
  let p0 = (1 << 32) | (2 << 16) | 3 in
  let p1 = (1 << 32) | (2 << 16) | 7 in
  let p2 = (1 << 32) | (3 << 16) | 7 in
  let r1 = exec_cmd(s, 1, 0, 10, 7) in
  let ok1 = (r1 == 0 && rd64le(s, 4160) == 119 && rd64le(s, 4168) == 0) ? 1 : 0 in
  let r2 = exec_cmd(s + (ok1 & 0), 2, 101, p0, 2) in
  let ok2 = (r2 == 5 && rd64le(s, 4160) == 0) ? 1 : 0 in
  let r3 = exec_cmd(s + (ok2 & 0), 2, 101, p0, 3) in
  let ok3 = (r3 == 0 && rd64le(s, 4160) == 101 && rd64le(s, 4168) == 1) ? 1 : 0 in
  let r4 = exec_cmd(s + (ok3 & 0), 3, 0, p1, 10) in
  let ok4 = (r4 == 1 && rd64le(s, 4160) == 101 && rd64le(s, 4168) == 0) ? 1 : 0 in
  let r5 = exec_cmd(s + (ok4 & 0), 3, 0, p2, 10) in
  let ok5 = r5 == 2 ? 1 : 0 in
  let r6 = exec_cmd(s + (ok5 & 0), 3, 0, p2, 0) in
  let ok6 = (r6 == 4 && rd64le(s, 4168) == 0) ? 1 : 0 in
  let r7a = exec_cmd(s + (ok6 & 0), 4, 101, 0, 0) in
  let ok7 = (r7a == 0 && rd64le(s, 4176) == 0) ?
    (let r7b = exec_cmd(s, 3, 0, p1, (1 << 16) | 10) in
     (r7b == 3 && rd64le(s, 4160) == 101) ? 1 : 0) : 0 in
  let p_ord = (9 << 32) | (1 << 16) | 5 in
  let p_lrn = (4 << 32) | (5 << 16) | 7 in
  let _a = exec_cmd(s + (ok7 & 0), 2, 200, p_ord, 1) in
  let _b = exec_cmd(s + (_a & 0), 2, 201, p_lrn, 3) in
  let r_ord = exec_cmd(s + (_b & 0), 5, 200, 0, 0) in
  let r_lrn = exec_cmd(s + (r_ord & 0), 5, 201, 0, 0) in
  let bid = rd64le(s + (r_lrn & 0), 2064) in
  let bkind = rd64le(s, 2072) in
  let bform = rd64le(s, 2080) in
  let bcoord = rd64le(s, 2088) in
  let bk = rd64le(s, 2096) in
  let bvalid = rd64le(s, 2104) in
  let _r2 = reset_state(s + (bvalid & 0)) in
  let s2 = s + (_r2 & 0) in
  let _s0 = wr64le(s2, 2064, bid) in
  let _s1 = wr64le(s2 + (_s0 & 0), 2072, bkind) in
  let _s2 = wr64le(s2 + (_s1 & 0), 2080, bform) in
  let _s3 = wr64le(s2 + (_s2 & 0), 2088, bcoord) in
  let _s4 = wr64le(s2 + (_s3 & 0), 2096, bk) in
  let _s5 = wr64le(s2 + (_s4 & 0), 2104, bvalid) in
  let r_imp = exec_cmd(s2 + (_s5 & 0), 6, 301, 0, 0) in
  let ok8 = (r_ord == 6 && r_lrn == 0 && r_imp == 0 && rd64le(s2, 4160) == 1 && rd64le(s2, 4168) == 1 && rd64le(s2, 4176) == 301) ? 1 : 0 in
  let pass = ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 in
  pass == 8 ? (let _w = wr_cstr(1, s2, (st + 16384)) in _w & 0) :
              (let _w = wr_cstr(2, s2, (st + 16408)) in 1 + (_w & 0));

effect(mmap, write)
fn frame_step(st:int, i:int) -> int =
  let n = rd64le(st, 4200) in
  let off = i * 32 in
  off >= n ? st :
  let op = rd64le(st, 128 + off + 0) in
  let id = rd64le(st, 128 + off + 8) in
  let a0 = rd64le(st, 128 + off + 16) in
  let a1 = rd64le(st, 128 + off + 24) in
  let rc = exec_cmd(st, op, id, a0, a1) in
  let _w = emit_resp32(st + 64, rc, rd64le(st, 4160), rd64le(st, 4168), rd64le(st, 4176)) in
  st + (_w & 0);

effect(mmap)
fn init_lit_0(st:int) -> int =
  let _b0 = buf_set_byte(st, 16384, 83) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16385, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16386, 76) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16387, 70) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16388, 84) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16389, 69) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16390, 83) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16391, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16392, 95) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16393, 80) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16394, 65) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16395, 83) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16396, 83) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16397, 61) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16398, 56) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16399, 47) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16400, 56) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16401, 10) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16402, 0) in
  st + (_b18 & 0) & 0;

effect(mmap)
fn init_lit_1(st:int) -> int =
  let _b0 = buf_set_byte(st, 16408, 83) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16409, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16410, 76) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16411, 70) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16412, 84) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16413, 69) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16414, 83) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16415, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16416, 95) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16417, 70) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16418, 65) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16419, 73) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16420, 76) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16421, 10) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16422, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lit_2(st:int) -> int =
  let _b0 = buf_set_byte(st, 16424, 45) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16425, 45) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16426, 115) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16427, 101) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16428, 108) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16429, 102) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16430, 116) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16431, 101) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16432, 115) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16433, 116) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16434, 0) in
  st + (_b10 & 0) & 0;

effect(mmap)
fn init_lit_3(st:int) -> int =
  let _b0 = buf_set_byte(st, 16440, 69) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16441, 82) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16442, 82) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16443, 95) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16444, 66) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16445, 65) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16446, 68) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16447, 95) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16448, 65) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16449, 82) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16450, 71) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16451, 10) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16452, 0) in
  st + (_b12 & 0) & 0;

effect(mmap)
fn init_lit_4(st:int) -> int =
  let _b0 = buf_set_byte(st, 16456, 69) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16457, 82) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16458, 82) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16459, 95) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16460, 66) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16461, 65) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16462, 68) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16463, 95) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16464, 76) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16465, 69) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16466, 78) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16467, 10) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16468, 0) in
  st + (_b12 & 0) & 0;

effect(mmap)
fn init_lits(st:int) -> int =
  let _l0 = init_lit_0(st) in
  let _l1 = init_lit_1(st + (_l0 & 0)) in
  let _l2 = init_lit_2(st + (_l1 & 0)) in
  let _l3 = init_lit_3(st + (_l2 & 0)) in
  let _l4 = init_lit_4(st + (_l3 & 0)) in
  st + (_l4 & 0) & 0;

effect(mmap, read, write)
fn main() -> int =
  let st0 = sys_mmap_rw(24576) in
  let _li = init_lits(st0) in
  let st = st0 + (_li & 0) in
  let argc = count_argc(st) in
  argc >= 2 ?
    (let a1 = argv_ptr(st, 1) in
     c_streq(st, a1, (st + 16424)) != 0 ? run_selftest(st) :
     (let _w = wr_cstr(2, st, (st + 16440)) in 4 + (_w & 0))) :
  let n = read_all_stdin(st + 32, st + 128, 1024) in
  (n == 0 || (n & 31) != 0) ? (let _w = wr_cstr(2, st, (st + 16456)) in 3 + (_w & 0)) :
  let _r = reset_state(st) in
  let _n = wr64le(st + (_r & 0), 4200, n) in
  let _d = iterate(frame_step, 32, st + (_n & 0)) in
  _d & 0;
