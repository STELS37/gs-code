// Pure-GS zero-libc port for phase30/native_active_goals_core_harness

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
// 0..31: box, 32..63: rctx, 64..103: out, 128..4223: g_in (4096)
// 4352..: scalars: +0 g_rev, +8 g_task_count
// 4400..: g_val[3] (8B each: 0=base, 1=obs, 2=ind)
// 4424..: g_sem[3] (8B each)
// 4480..: g_tasks[16] (each 56B: +0 baseline_rev, +8 verified_rev, +16 baseline_val, +24 expected_delta, +32 target_fn, +40 active, +48 retired)
// 5600..: out: +0 rc, +8 o0, +16 o1, +24 o2, +32 o3, +40 n, +48 loop_c, +56 checked, +64 reused, +72 sem_reused, +80 err, +88 fn_id, +96 cand_base, +104 cand_ind, +112 new_sem, +120 ret_id, +128 act_id

fn task_off(i:int) -> int = 4480 + i * 56;
fn eval_fn_with(fn_id:int, base_v:int, ind_v:int) -> int = fn_id == 2 ? ind_v : base_v;

effect(mmap)
fn exec_hash_of(st:int, fn_id:int) -> int =
  let sem = fn_id == 1 ? rd64le(st, 4424) : rd64le(st, 4424 + fn_id * 8) in
  let h0 = (0 - 7046029254386353131) ^ (fn_id * (0 - 4658895280553007687)) ^ sem in
  mix64(h0);

effect(mmap)
fn rst_task(st:int, i:int) -> int =
  let o = task_off(i) in
  let _0 = wr64le(st, o, 0) in
  let _1 = wr64le(st + (_0 & 0), o + 8, 0) in
  let _2 = wr64le(st + (_1 & 0), o + 16, 0) in
  let _3 = wr64le(st + (_2 & 0), o + 24, 0) in
  let _4 = wr64le(st + (_3 & 0), o + 32, 0) in
  let _5 = wr64le(st + (_4 & 0), o + 40, 0) in
  let _6 = wr64le(st + (_5 & 0), o + 48, 0) in
  st + (_6 & 0);

effect(mmap)
fn state_reset(st:int) -> int =
  let _0 = wr64le(st, 4352, 0) in
  let _1 = wr64le(st + (_0 & 0), 4360, 0) in
  let _2 = wr64le(st + (_1 & 0), 4400, 1) in
  let _3 = wr64le(st + (_2 & 0), 4408, 1) in
  let _4 = wr64le(st + (_3 & 0), 4416, 0) in
  let _5 = wr64le(st + (_4 & 0), 4424, 4097) in
  let _6 = wr64le(st + (_5 & 0), 4432, 8193) in
  let _7 = wr64le(st + (_6 & 0), 4440, 12288) in
  let _8 = iterate(rst_task, 16, st + (_7 & 0)) in
  _8 & 0;

effect(mmap)
fn cnt_act_step(st:int, i:int) -> int =
  i >= rd64le(st, 4360) ? st :
  let o = task_off(i) in
  (rd64le(st, o + 40) != 0 && rd64le(st, o + 48) == 0) ?
    (let _0 = wr64le(st, 5648, rd64le(st, 5648) + 1) in st + (_0 & 0)) : st;

effect(mmap)
fn count_active(st:int) -> int =
  let _0 = wr64le(st, 5648, 0) in
  let _1 = iterate(cnt_act_step, 16, st + (_0 & 0)) in
  rd64le(st + (_1 & 0), 5648);

effect(mmap)
fn goal_holds(st:int, tid:int, base_v:int, ind_v:int) -> int =
  let o = task_off(tid) in
  let got = eval_fn_with(rd64le(st, o + 32), base_v, ind_v) in
  let want = rd64le(st, o + 16) + rd64le(st, o + 24) in
  got == want ? 1 : 0;

effect(mmap)
fn set_res(st:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(st, 5600, rc) in
  let _1 = wr64le(st + (_0 & 0), 5608, o0) in
  let _2 = wr64le(st + (_1 & 0), 5616, o1) in
  let _3 = wr64le(st + (_2 & 0), 5624, o2) in
  let _4 = wr64le(st + (_3 & 0), 5632, o3) in
  rc + (_4 & 0);

effect(mmap)
fn edit_check_step(st:int, i:int) -> int =
  (rd64le(st, 5680) != 0 || i >= rd64le(st, 4360)) ? st :
  let o = task_off(i) in
  (rd64le(st, o + 40) == 0 || rd64le(st, o + 48) != 0) ? st :
  let fn_id = rd64le(st, 5688) in
  let tfn = rd64le(st, o + 32) in
  let aff = ((fn_id == 2 && tfn == 2) || (fn_id != 2 && tfn != 2)) ? 1 : 0 in
  aff == 0 ? (let _0 = wr64le(st, 5664, rd64le(st, 5664) + 1) in st + (_0 & 0)) :
  let nsem = rd64le(st, 5712) in
  nsem == rd64le(st, 4424 + fn_id * 8) ? (let _0 = wr64le(st, 5672, rd64le(st, 5672) + 1) in st + (_0 & 0)) :
  let _c = wr64le(st, 5656, rd64le(st, 5656) + 1) in
  goal_holds(st + (_c & 0), i, rd64le(st, 5696), rd64le(st, 5704)) == 0 ?
    (let _e = wr64le(st + (_c & 0), 5680, 1) in st + (_e & 0)) : st + (_c & 0);

effect(mmap)
fn edit_bump_step(st:int, i:int) -> int =
  i >= rd64le(st, 4360) ? st :
  let o = task_off(i) in
  (rd64le(st, o + 40) != 0 && rd64le(st, o + 48) == 0 && (rd64le(st, 5672) > 0 || rd64le(st, 5656) > 0)) ?
    (let _0 = wr64le(st, o + 8, rd64le(st, 4352)) in st + (_0 & 0)) : st;

effect(mmap)
fn atom_check_step(st:int, i:int) -> int =
  (rd64le(st, 5680) != 0 || i >= rd64le(st, 4360)) ? st :
  (i == rd64le(st, 5720) || i == rd64le(st, 5728)) ? st :
  let o = task_off(i) in
  (rd64le(st, o + 40) == 0 || rd64le(st, o + 48) != 0) ? st :
  goal_holds(st, i, rd64le(st, 5696), rd64le(st, 4416)) == 0 ?
    (let _0 = wr64le(st, 5680, 1) in st + (_0 & 0)) : st;

effect(mmap)
fn exec_cmd(st:int, cmd:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _z = set_res(st, 0, 0, 0, 0, 0) in
  let s = st + (_z & 0) in
  cmd == 1 ? (let _r = state_reset(s) in _r & 0) :
  cmd == 2 ?
    (u_ge(a0, 3) != 0 ? set_res(s, 5, 0, 0, 0, 0) :
     let tc = rd64le(s, 4360) in
     tc >= 16 ? set_res(s, 8, 0, 0, 0, 0) :
     let o = task_off(tc) in
     let rev = rd64le(s, 4352) in
     let bv = eval_fn_with(a0, rd64le(s, 4400), rd64le(s, 4416)) in
     let _0 = wr64le(s, 4360, tc + 1) in
     let _1 = wr64le(s + (_0 & 0), o + 0, rev) in
     let _2 = wr64le(s + (_1 & 0), o + 8, rev) in
     let _3 = wr64le(s + (_2 & 0), o + 16, bv) in
     let _4 = wr64le(s + (_3 & 0), o + 24, a1) in
     let _5 = wr64le(s + (_4 & 0), o + 32, a0) in
     let _6 = wr64le(s + (_5 & 0), o + 40, 0) in
     let _7 = wr64le(s + (_6 & 0), o + 48, 0) in
     set_res(s + (_7 & 0), 0, tc, 0, 0, 0)) :
  cmd == 3 ?
    (let rev = rd64le(s, 4352) in
     a1 != rev ? set_res(s, 3, 0, rev, 0, 0) :
     (u_ge(a0, rd64le(s, 4360)) != 0 || rd64le(s, task_off(a0) + 48) != 0) ? set_res(s, 4, 0, 0, 0, 0) :
     rd64le(s, task_off(a0) + 40) != 0 ? set_res(s, 1, 0, rev, 0, 0) :
     goal_holds(s, a0, rd64le(s, 4400), rd64le(s, 4416)) == 0 ? set_res(s, 2, 1, rev, 0, 0) :
     a2 != 0 ? set_res(s, 0, 1, rev, 0, 0) :
     let nrev = rev + 1 in
     let _0 = wr64le(s, 4352, nrev) in
     let _1 = wr64le(s + (_0 & 0), task_off(a0) + 40, 1) in
     let _2 = wr64le(s + (_1 & 0), task_off(a0) + 8, nrev) in
     set_res(s + (_2 & 0), 0, 1, nrev, 0, 0)) :
  cmd == 4 ?
    (u_ge(a0, 3) != 0 ? set_res(s, 5, 0, 0, 0, 0) :
     let rev = rd64le(s, 4352) in
     a3 != rev ? set_res(s, 3, 0, 0, 0, rev) :
     let cbase = a0 == 2 ? rd64le(s, 4400) : a1 in
     let cind = a0 == 2 ? a1 : rd64le(s, 4416) in
     let _0 = wr64le(s, 5656, 0) in
     let _1 = wr64le(s + (_0 & 0), 5664, 0) in
     let _2 = wr64le(s + (_1 & 0), 5672, 0) in
     let _3 = wr64le(s + (_2 & 0), 5680, 0) in
     let _4 = wr64le(s + (_3 & 0), 5688, a0) in
     let _5 = wr64le(s + (_4 & 0), 5696, cbase) in
     let _6 = wr64le(s + (_5 & 0), 5704, cind) in
     let _7 = wr64le(s + (_6 & 0), 5712, a2) in
     let _8 = iterate(edit_check_step, 16, s + (_7 & 0)) in
     let chk = rd64le(s + (_8 & 0), 5656) in
     let reu = rd64le(s, 5664) in
     let sreu = rd64le(s, 5672) in
     rd64le(s, 5680) != 0 ? set_res(s, 2, chk, reu, sreu, rev) :
     let nrev = rev + 1 in
     let _w0 = wr64le(s, 4400, cbase) in
     let _w1 = wr64le(s + (_w0 & 0), 4408, cbase) in
     let _w2 = wr64le(s + (_w1 & 0), 4416, cind) in
     let _w3 = wr64le(s + (_w2 & 0), 4424 + a0 * 8, a2) in
     let _w4 = wr64le(s + (_w3 & 0), 4352, nrev) in
     let _w5 = iterate(edit_bump_step, 16, s + (_w4 & 0)) in
     set_res(s + (_w5 & 0), 0, chk, reu, sreu, nrev)) :
  cmd == 5 ?
    (let tc = rd64le(s, 4360) in
     (u_ge(a0, tc) != 0 || u_ge(a1, tc) != 0 || rd64le(s, task_off(a0) + 48) != 0 || rd64le(s, task_off(a1) + 48) != 0) ?
       set_res(s, 4, 0, 0, 0, 0) :
     goal_holds(s, a1, a2, rd64le(s, 4416)) == 0 ?
       set_res(s, 2, rd64le(s, 4352), count_active(s), 0, 0) :
     let _0 = wr64le(s, 5680, 0) in
     let _1 = wr64le(s + (_0 & 0), 5696, a2) in
     let _2 = wr64le(s + (_1 & 0), 5720, a0) in
     let _3 = wr64le(s + (_2 & 0), 5728, a1) in
     let _4 = iterate(atom_check_step, 16, s + (_3 & 0)) in
     rd64le(s + (_4 & 0), 5680) != 0 ? set_res(s, 2, rd64le(s, 4352), count_active(s), 0, 0) :
     let nrev = rd64le(s, 4352) + 1 in
     let _w0 = wr64le(s, 4400, a2) in
     let _w1 = wr64le(s + (_w0 & 0), 4408, a2) in
     let _w2 = wr64le(s + (_w1 & 0), 4424, a3) in
     let _w3 = wr64le(s + (_w2 & 0), task_off(a0) + 40, 0) in
     let _w4 = wr64le(s + (_w3 & 0), task_off(a0) + 48, 1) in
     let _w5 = wr64le(s + (_w4 & 0), task_off(a1) + 40, 1) in
     let _w6 = wr64le(s + (_w5 & 0), 4352, nrev) in
     let _w7 = wr64le(s + (_w6 & 0), task_off(a1) + 8, nrev) in
     set_res(s + (_w7 & 0), 0, nrev, count_active(s + (_w7 & 0)), 0, 0)) :
  cmd == 6 ?
    (u_ge(a0, rd64le(s, 4360)) != 0 ? set_res(s, 4, 0, 0, 0, 0) :
     let h = exec_hash_of(s, rd64le(s, task_off(a0) + 32)) in
     h != a1 ? set_res(s, 6, h, 0, 0, 0) : set_res(s, 0, h, 0, 0, 0)) :
  cmd == 7 ?
    (let rev = rd64le(s, 4352) in
     let act = count_active(s) in
     u_ge(a0, rd64le(s, 4360)) != 0 ? set_res(s, 4, rev, act, 0, 0) :
     let o = task_off(a0) in
     set_res(s, 0, rev, act, rd64le(s, o + 8), (rd64le(s, o + 40) & 1) | ((rd64le(s, o + 48) & 1) << 1))) :
  set_res(s, 7, 0, 0, 0, 0);

effect(mmap, write)
fn run_selftest(st:int) -> int =
  let _r = state_reset(st) in
  let s = st + (_r & 0) in
  let _1 = exec_cmd(s, 2, 1, 0, 0, 0) in
  let s = s + (_1 & 0) in
  (rd64le(s, 5600) != 0 || rd64le(s, 5608) != 0) ? 1 :
  let _2 = exec_cmd(s, 3, 0, 0, 1, 0) in
  let s = s + (_2 & 0) in
  (rd64le(s, 5600) != 0 || rd64le(s, 5608) != 1 || rd64le(s, 5616) != 0) ? 2 :
  let _3 = exec_cmd(s, 3, 0, 0, 0, 0) in
  let s = s + (_3 & 0) in
  (rd64le(s, 5600) != 0 || rd64le(s, 5616) != 1) ? 3 :
  let _4 = exec_cmd(s, 3, 0, 1, 0, 0) in
  let s = s + (_4 & 0) in
  rd64le(s, 5600) != 1 ? 4 :
  let _5 = exec_cmd(s, 4, 2, 7, 12295, 1) in
  let s = s + (_5 & 0) in
  (rd64le(s, 5600) != 0 || rd64le(s, 5608) != 0 || rd64le(s, 5616) != 1 || rd64le(s, 5632) != 2) ? 5 :
  let _6 = exec_cmd(s, 4, 0, 2, 4098, 2) in
  let s = s + (_6 & 0) in
  (rd64le(s, 5600) != 2 || rd64le(s, 5608) != 1 || rd64le(s, 5632) != 2) ? 6 :
  let _7 = exec_cmd(s, 4, 0, 1, 4097, 2) in
  let s = s + (_7 & 0) in
  (rd64le(s, 5600) != 0 || rd64le(s, 5608) != 0 || rd64le(s, 5624) != 1 || rd64le(s, 5632) != 3) ? 7 :
  let _8 = exec_cmd(s, 2, 1, 1, 0, 0) in
  let s = s + (_8 & 0) in
  (rd64le(s, 5600) != 0 || rd64le(s, 5608) != 1) ? 8 :
  let _9 = exec_cmd(s, 3, 1, 3, 0, 0) in
  let s = s + (_9 & 0) in
  rd64le(s, 5600) != 2 ? 9 :
  let _10 = exec_cmd(s, 5, 0, 1, 2, 4098) in
  let s = s + (_10 & 0) in
  (rd64le(s, 5600) != 0 || rd64le(s, 5608) != 4 || rd64le(s, 5616) != 1) ? 10 :
  let _11 = exec_cmd(s, 4, 2, 9, 12297, 3) in
  let s = s + (_11 & 0) in
  rd64le(s, 5600) != 3 ? 11 :
  let _12 = exec_cmd(s, 6, 1, 3735928559, 0, 0) in
  let s = s + (_12 & 0) in
  rd64le(s, 5600) != 6 ? 12 :
  let _w = wr_cstr(1, s, (st + 16384)) in
  _w & 0;

effect(mmap, write)
fn frame_step(st:int, i:int) -> int =
  let n = rd64le(st, 5640) in
  let off = i * 40 in
  off >= n ? st :
  let cmd = rd64le(st, 128 + off) in
  let a0 = rd64le(st, 128 + off + 8) in
  let a1 = rd64le(st, 128 + off + 16) in
  let a2 = rd64le(st, 128 + off + 24) in
  let a3 = rd64le(st, 128 + off + 32) in
  let _e = exec_cmd(st, cmd, a0, a1, a2, a3) in
  let s = st + (_e & 0) in
  let _w = emit_resp40(s + 64, rd64le(s, 5600), rd64le(s, 5608), rd64le(s, 5616), rd64le(s, 5624), rd64le(s, 5632)) in
  s + (_w & 0);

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
  let _b13 = buf_set_byte(st + (_b12 & 0), 16397, 32) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16398, 97) in
  let _b15 = buf_set_byte(st + (_b14 & 0), 16399, 99) in
  let _b16 = buf_set_byte(st + (_b15 & 0), 16400, 116) in
  let _b17 = buf_set_byte(st + (_b16 & 0), 16401, 105) in
  let _b18 = buf_set_byte(st + (_b17 & 0), 16402, 118) in
  let _b19 = buf_set_byte(st + (_b18 & 0), 16403, 101) in
  let _b20 = buf_set_byte(st + (_b19 & 0), 16404, 95) in
  let _b21 = buf_set_byte(st + (_b20 & 0), 16405, 103) in
  let _b22 = buf_set_byte(st + (_b21 & 0), 16406, 111) in
  let _b23 = buf_set_byte(st + (_b22 & 0), 16407, 97) in
  let _b24 = buf_set_byte(st + (_b23 & 0), 16408, 108) in
  let _b25 = buf_set_byte(st + (_b24 & 0), 16409, 115) in
  let _b26 = buf_set_byte(st + (_b25 & 0), 16410, 61) in
  let _b27 = buf_set_byte(st + (_b26 & 0), 16411, 55) in
  let _b28 = buf_set_byte(st + (_b27 & 0), 16412, 47) in
  let _b29 = buf_set_byte(st + (_b28 & 0), 16413, 55) in
  let _b30 = buf_set_byte(st + (_b29 & 0), 16414, 10) in
  let _b31 = buf_set_byte(st + (_b30 & 0), 16415, 0) in
  st + (_b31 & 0) & 0;

effect(mmap)
fn init_lit_1(st:int) -> int =
  let _b0 = buf_set_byte(st, 16416, 45) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16417, 45) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16418, 115) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16419, 101) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16420, 108) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16421, 102) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16422, 116) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16423, 101) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16424, 115) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16425, 116) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16426, 0) in
  st + (_b10 & 0) & 0;

effect(mmap)
fn init_lit_2(st:int) -> int =
  let _b0 = buf_set_byte(st, 16432, 83) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16433, 69) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16434, 76) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16435, 70) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16436, 84) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16437, 69) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16438, 83) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16439, 84) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16440, 95) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16441, 70) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16442, 65) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16443, 73) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16444, 76) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16445, 10) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16446, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lit_3(st:int) -> int =
  let _b0 = buf_set_byte(st, 16448, 66) in
  let _b1 = buf_set_byte(st + (_b0 & 0), 16449, 65) in
  let _b2 = buf_set_byte(st + (_b1 & 0), 16450, 68) in
  let _b3 = buf_set_byte(st + (_b2 & 0), 16451, 95) in
  let _b4 = buf_set_byte(st + (_b3 & 0), 16452, 73) in
  let _b5 = buf_set_byte(st + (_b4 & 0), 16453, 78) in
  let _b6 = buf_set_byte(st + (_b5 & 0), 16454, 80) in
  let _b7 = buf_set_byte(st + (_b6 & 0), 16455, 85) in
  let _b8 = buf_set_byte(st + (_b7 & 0), 16456, 84) in
  let _b9 = buf_set_byte(st + (_b8 & 0), 16457, 95) in
  let _b10 = buf_set_byte(st + (_b9 & 0), 16458, 76) in
  let _b11 = buf_set_byte(st + (_b10 & 0), 16459, 69) in
  let _b12 = buf_set_byte(st + (_b11 & 0), 16460, 78) in
  let _b13 = buf_set_byte(st + (_b12 & 0), 16461, 10) in
  let _b14 = buf_set_byte(st + (_b13 & 0), 16462, 0) in
  st + (_b14 & 0) & 0;

effect(mmap)
fn init_lits(st:int) -> int =
  let _l0 = init_lit_0(st) in
  let _l1 = init_lit_1(st + (_l0 & 0)) in
  let _l2 = init_lit_2(st + (_l1 & 0)) in
  let _l3 = init_lit_3(st + (_l2 & 0)) in
  st + (_l3 & 0) & 0;

effect(mmap, read, write)
fn main() -> int =
  let st0 = sys_mmap_rw(24576) in
  let _li = init_lits(st0) in
  let st = st0 + (_li & 0) in
  let argc = count_argc(st) in
  (argc >= 2 && c_streq(st, argv_ptr(st, 1), (st + 16416)) != 0) ?
    (let sr = run_selftest(st) in
     sr != 0 ? (let _w = wr_cstr(2, st, (st + 16432)) in sr + (_w & 0)) : 0) :
  let n = read_all_stdin(st + 32, st + 128, 4096) in
  (n % 40) != 0 ? (let _w = wr_cstr(2, st, (st + 16448)) in 4 + (_w & 0)) :
  let _r = state_reset(st) in
  let _n = wr64le(st + (_r & 0), 5640, n) in
  let _d = iterate(frame_step, 103, st + (_n & 0)) in
  _d & 0;
