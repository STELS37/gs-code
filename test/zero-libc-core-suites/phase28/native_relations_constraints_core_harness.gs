// Pure-GS zero-libc port: phase28/native_relations_constraints_core_harness

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, v & 255) +
   buf_set_byte(b, off + 1, (v >> 8) & 255) +
   buf_set_byte(b, off + 2, (v >> 16) & 255) +
   buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b, off + 4, v >> 32) in
  (_0 + _1) & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  rd32le(b, off) | (rd32le(b, off + 4) << 32);

fn sext32(v:int) -> int =
  let x = v & 4294967295 in
  (x & 2147483648) != 0 ? (x - 4294967296) : x;

fn sext8(v:int) -> int =
  let x = v & 255 in
  (x & 128) != 0 ? (x - 256) : x;

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

fn abs64(x:int) -> int = x < 0 ? (0 - x) : x;

effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _ = wr64le(box, 8, 1) + wr64le(box, 16, i) in box + (_ & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
  let _1 = iterate(strlen_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 0) in box + (_ & 0)) :
  ca == 0 ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 1) in box + (_ & 0)) : box;

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) + wr64le(box, 8, b) + wr64le(box, 16, 0) + wr64le(box, 24, 0) in
  let _1 = iterate(streq_step, 1024, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 24);

effect(mmap, write)
fn wr_cstr(fd:int, box:int, p:int) -> int =
  let n = c_strlen(box, p) in
  n <= 0 ? 0 : fx_write(fd, p, n);

effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _ = wr64le(box, 0, i) + wr64le(box, 8, 1) in box + (_ & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 0) + wr64le(box, 8, 0) in
  let _1 = iterate(argc_step, 64, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 0);

effect(mmap, read)
fn read_stdin_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let in_buf = rd64le(box, 0) in
  let max_in = rd64le(box, 8) in
  let total = rd64le(box, 16) in
  total >= max_in ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 3) in box + (_ & 0)) :
  let r = fx_read(0, in_buf + total, max_in - total) in
  r < 0 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 2) in box + (_ & 0)) :
  r == 0 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 32, 0) in box + (_ & 0)) :
  (let _ = wr64le(box, 16, total + r) in box + (_ & 0));

effect(mmap, read)
fn read_all_stdin(box:int, in_buf:int, max_in:int, err_out:int) -> int =
  let _0 = wr64le(box, 0, in_buf) + wr64le(box, 8, max_in) + wr64le(box, 16, 0) + wr64le(box, 24, 0) + wr64le(box, 32, 0) in
  let _1 = iterate(read_stdin_step, 4096, box + (_0 & 0)) in
  let err = rd64le(box + (_1 & 0), 32) in
  let _2 = wr64le(err_out, 0, err) in
  rd64le(box + ((_1 + _2) & 0), 16);

effect(mmap, write)
fn emit_resp32(out:int, rc:int, o0:int, o1:int, o2:int) -> int =
  let _0 = wr64le(out, 0, rc & 4294967295) + wr64le(out, 8, o0) + wr64le(out, 16, o1) + wr64le(out, 24, o2) in
  fx_write(1, out + (_0 & 0), 32);

effect(mmap, write)
fn emit_resp40(out:int, rc:int, o0:int, o1:int, o2:int, o3:int) -> int =
  let _0 = wr64le(out, 0, rc) + wr64le(out, 8, o0) + wr64le(out, 16, o1) + wr64le(out, 24, o2) + wr64le(out, 32, o3) in
  fx_write(1, out + (_0 & 0), 40);

fn fnv1a_byte(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn fnv1a_u64(h:int, v:int) -> int =
  let h0 = fnv1a_byte(h, v) in
  let h1 = fnv1a_byte(h0, v >> 8) in
  let h2 = fnv1a_byte(h1, v >> 16) in
  let h3 = fnv1a_byte(h2, v >> 24) in
  let h4 = fnv1a_byte(h3, v >> 32) in
  let h5 = fnv1a_byte(h4, v >> 40) in
  let h6 = fnv1a_byte(h5, v >> 48) in
  fnv1a_byte(h6, v >> 56);

fn mix64(x:int) -> int =
  let a = (x ^ ((x >> 30) & 17179869183)) * (0 - 4658895280553007687) in
  let b = (a ^ ((a >> 27) & 137438953471)) * (0 - 7723592293110705685) in
  b ^ ((b >> 31) & 8589934591);

effect(mmap) fn s_selftest(m:int) -> int = let p = m + 24576 in let _ = (buf_set_byte(p, 0, 45) + buf_set_byte(p, 1, 45) + buf_set_byte(p, 2, 115) + buf_set_byte(p, 3, 101) + buf_set_byte(p, 4, 108) + buf_set_byte(p, 5, 102) + buf_set_byte(p, 6, 116) + buf_set_byte(p, 7, 101) + buf_set_byte(p, 8, 115) + buf_set_byte(p, 9, 116) + buf_set_byte(p, 10, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_pass(m:int) -> int = let p = m + 24592 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 80) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 83) + buf_set_byte(p, 12, 83) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);
effect(mmap) fn s_fail(m:int) -> int = let p = m + 24608 in let _ = (buf_set_byte(p, 0, 83) + buf_set_byte(p, 1, 69) + buf_set_byte(p, 2, 76) + buf_set_byte(p, 3, 70) + buf_set_byte(p, 4, 84) + buf_set_byte(p, 5, 69) + buf_set_byte(p, 6, 83) + buf_set_byte(p, 7, 84) + buf_set_byte(p, 8, 95) + buf_set_byte(p, 9, 70) + buf_set_byte(p, 10, 65) + buf_set_byte(p, 11, 73) + buf_set_byte(p, 12, 76) + buf_set_byte(p, 13, 10) + buf_set_byte(p, 14, 0)) & 0 in p + (_ & 0);

effect(mmap)
fn cp_cases_step(ctx:int, i:int) -> int =
  let src = rd64le(ctx, 0) + i * 24 in
  let dst = rd64le(ctx, 8) + i * 24 in
  let _ = wr64le(dst, 0, rd64le(src, 0)) + wr64le(dst, 8, rd64le(src, 8)) + wr64le(dst, 16, rd64le(src, 16)) in
  ctx + (_ & 0);

effect(mmap)
fn cp_jobs_step(ctx:int, i:int) -> int =
  let src = rd64le(ctx, 0) + i * 32 in
  let dst = rd64le(ctx, 8) + i * 32 in
  let _ = wr64le(dst, 0, rd64le(src, 0)) + wr64le(dst, 8, rd64le(src, 8)) + wr64le(dst, 16, rd64le(src, 16)) + wr64le(dst, 24, rd64le(src, 24)) in
  ctx + (_ & 0);

effect(mmap)
fn copy_to_stage(ctx:int, st:int) -> int =
  let _0 = wr64le(ctx, 0, st + 64) + wr64le(ctx, 8, st + 832) in
  let _1 = iterate(cp_cases_step, 32, ctx + (_0 & 0)) in
  let _2 = wr64le(ctx, 0, st + 1600) + wr64le(ctx, 8, st + 3648) in
  let _3 = iterate(cp_jobs_step, 64, ctx + ((_1 + _2) & 0)) in
  wr64le(st, 8, 1) + (_3 & 0);

effect(mmap)
fn commit_stage(ctx:int, st:int) -> int =
  let _0 = wr64le(ctx, 0, st + 832) + wr64le(ctx, 8, st + 64) in
  let _1 = iterate(cp_cases_step, 32, ctx + (_0 & 0)) in
  let _2 = wr64le(ctx, 0, st + 3648) + wr64le(ctx, 8, st + 1600) in
  let _3 = iterate(cp_jobs_step, 64, ctx + ((_1 + _2) & 0)) in
  wr64le(st, 8, 0) + wr64le(st, 0, rd64le(st, 0) + 1) + (_3 & 0);

effect(mmap)
fn rst_c_step(st:int, i:int) -> int =
  let _ = wr64le(st + 64 + i * 24, 16, 0) + wr64le(st + 832 + i * 24, 16, 0) in st + (_ & 0);

effect(mmap)
fn rst_j_step(st:int, i:int) -> int =
  let _ = wr64le(st + 1600 + i * 32, 24, 0) + wr64le(st + 3648 + i * 32, 24, 0) in st + (_ & 0);

effect(mmap)
fn reset_state(st:int) -> int =
  let _0 = wr64le(st, 0, 0) + wr64le(st, 8, 0) in
  let _1 = iterate(rst_c_step, 32, st + (_0 & 0)) in
  let _2 = iterate(rst_j_step, 64, st + (_1 & 0)) in
  (_1 + _2) & 0;

effect(mmap)
fn cnt_c_step(ctx:int, i:int) -> int =
  let t = rd64le(ctx, 0) in
  rd64le(t + i * 24, 16) != 0 ? (let _ = wr64le(ctx, 8, rd64le(ctx, 8) + 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn cnt_cases(ctx:int, t:int) -> int =
  let _0 = wr64le(ctx, 0, t) + wr64le(ctx, 8, 0) in
  let _1 = iterate(cnt_c_step, 32, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 8);

effect(mmap)
fn cnt_j_step(ctx:int, i:int) -> int =
  let t = rd64le(ctx, 0) in
  rd64le(t + i * 32, 24) != 0 ? (let _ = wr64le(ctx, 8, rd64le(ctx, 8) + 1) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn cnt_jobs(ctx:int, t:int) -> int =
  let _0 = wr64le(ctx, 0, t) + wr64le(ctx, 8, 0) in
  let _1 = iterate(cnt_j_step, 64, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 8);

effect(mmap)
fn find_c_step(ctx:int, i:int) -> int =
  rd64le(ctx, 16) >= 0 ? ctx :
  let t = rd64le(ctx, 0) in let id = rd64le(ctx, 8) in
  let r = t + i * 24 in
  (rd64le(r, 16) != 0 && rd64le(r, 0) == id) ? (let _ = wr64le(ctx, 16, i) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn find_case(ctx:int, t:int, id:int) -> int =
  let _0 = wr64le(ctx, 0, t) + wr64le(ctx, 8, id) + wr64le(ctx, 16, 0 - 1) in
  let _1 = iterate(find_c_step, 32, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 16);

effect(mmap)
fn find_j_step(ctx:int, i:int) -> int =
  rd64le(ctx, 16) >= 0 ? ctx :
  let t = rd64le(ctx, 0) in let id = rd64le(ctx, 8) in
  let r = t + i * 32 in
  (rd64le(r, 24) != 0 && rd64le(r, 0) == id) ? (let _ = wr64le(ctx, 16, i) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn find_job(ctx:int, t:int, id:int) -> int =
  let _0 = wr64le(ctx, 0, t) + wr64le(ctx, 8, id) + wr64le(ctx, 16, 0 - 1) in
  let _1 = iterate(find_j_step, 64, ctx + (_0 & 0)) in
  rd64le(ctx + (_1 & 0), 16);

effect(mmap)
fn free_c_step(ctx:int, i:int) -> int =
  rd64le(ctx, 8) >= 0 ? ctx :
  let t = rd64le(ctx, 0) in
  rd64le(t + i * 24, 16) == 0 ? (let _ = wr64le(ctx, 8, i) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn free_j_step(ctx:int, i:int) -> int =
  rd64le(ctx, 8) >= 0 ? ctx :
  let t = rd64le(ctx, 0) in
  rd64le(t + i * 32, 24) == 0 ? (let _ = wr64le(ctx, 8, i) in ctx + (_ & 0)) : ctx;

effect(mmap)
fn val_step(vctx:int, i:int) -> int =
  rd64le(vctx, 16) != 0 ? vctx :
  let st = rd64le(vctx, 0) in
  let fctx = rd64le(vctx, 8) in
  let jr = st + 3648 + i * 32 in
  rd64le(jr, 24) == 0 ? vctx :
  let ci = find_case(fctx, st + 832, rd64le(jr, 8)) in
  ci < 0 ? (let _ = wr64le(vctx, 16, 1) in vctx + (_ & 0)) :
  let cstat = rd64le(st + 832 + ci * 24, 8) in
  let jstat = rd64le(jr, 16) in
  (cstat == 1 && jstat != 1) ? (let _ = wr64le(vctx, 16, 2) in vctx + (_ & 0)) : vctx;

effect(mmap)
fn ensure_stage(ctx:int, st:int) -> int =
  rd64le(st, 8) == 0 ? copy_to_stage(ctx, st) : 0;

effect(mmap)
fn exec_cmd(ctx:int, vctx:int, st:int, out:int, cmd:int, a0:int, a1:int, a2:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) in
  cmd == 1 ? (reset_state(st) + (_z & 0)) :
  cmd == 2 ?
    (let _0 = copy_to_stage(ctx, st) + wr64le(out, 0, rd64le(st, 0)) in 0 + ((_z + _0) & 0)) :
  cmd == 3 ?
    (u_gt(a1, 1) != 0 ? (4 + (_z & 0)) :
     let _0 = ensure_stage(ctx, st) in
     let idx = find_case(ctx, st + 832 + (_0 & 0), a0) in
     idx >= 0 ?
       (let _1 = wr64le(st + 832 + idx * 24, 8, a1) + wr64le(out, 0, idx) in 0 + ((_z + _1) & 0)) :
     let _f = wr64le(ctx, 0, st + 832) + wr64le(ctx, 8, 0 - 1) in
     let _f2 = iterate(free_c_step, 32, ctx + (_f & 0)) in
     let fi = rd64le(ctx + (_f2 & 0), 8) in
     fi < 0 ? (5 + (_z & 0)) :
     let r = st + 832 + fi * 24 in
     let _1 = wr64le(r, 0, a0) + wr64le(r, 8, a1) + wr64le(r, 16, 1) + wr64le(out, 0, fi) in
     0 + ((_z + _1) & 0)) :
  cmd == 4 ?
    (let _0 = ensure_stage(ctx, st) in
     let idx = find_case(ctx, st + 832 + (_0 & 0), a0) in
     idx < 0 ? (6 + (_z & 0)) :
     let _1 = wr64le(st + 832 + idx * 24, 16, 0) + wr64le(out, 0, a0) in 0 + ((_z + _1) & 0)) :
  cmd == 5 ?
    (u_gt(a2, 1) != 0 ? (4 + (_z & 0)) :
     let _0 = ensure_stage(ctx, st) in
     let idx = find_job(ctx, st + 3648 + (_0 & 0), a0) in
     idx >= 0 ?
       (let r = st + 3648 + idx * 32 in
        let _1 = wr64le(r, 8, a1) + wr64le(r, 16, a2) + wr64le(out, 0, idx) in 0 + ((_z + _1) & 0)) :
     let _f = wr64le(ctx, 0, st + 3648) + wr64le(ctx, 8, 0 - 1) in
     let _f2 = iterate(free_j_step, 64, ctx + (_f & 0)) in
     let fi = rd64le(ctx + (_f2 & 0), 8) in
     fi < 0 ? (5 + (_z & 0)) :
     let r = st + 3648 + fi * 32 in
     let _1 = wr64le(r, 0, a0) + wr64le(r, 8, a1) + wr64le(r, 16, a2) + wr64le(r, 24, 1) + wr64le(out, 0, fi) in
     0 + ((_z + _1) & 0)) :
  cmd == 6 ?
    (let _0 = ensure_stage(ctx, st) in
     let idx = find_job(ctx, st + 3648 + (_0 & 0), a0) in
     idx < 0 ? (6 + (_z & 0)) :
     let _1 = wr64le(st + 3648 + idx * 32, 24, 0) + wr64le(out, 0, a0) in 0 + ((_z + _1) & 0)) :
  cmd == 7 ?
    (let _0 = ensure_stage(ctx, st) in
     let s1 = st + (_0 & 0) in
     (a0 != (0 - 1) && a0 != rd64le(s1, 0)) ?
       (let _1 = wr64le(s1, 8, 0) in 3 + ((_z + _1) & 0)) :
     let _v0 = wr64le(vctx, 0, s1) + wr64le(vctx, 8, ctx) + wr64le(vctx, 16, 0) in
     let _v1 = iterate(val_step, 64, vctx + (_v0 & 0)) in
     let v = rd64le(vctx + (_v1 & 0), 16) in
     v != 0 ?
       (let _1 = wr64le(s1, 8, 0) in v + ((_z + _1) & 0)) :
     let _c = commit_stage(ctx, s1) in
     let s2 = s1 + (_c & 0) in
     let _1 = wr64le(out, 0, rd64le(s2, 0)) + wr64le(out, 8, cnt_cases(ctx, s2 + 64)) + wr64le(out, 16, cnt_jobs(ctx, s2 + 1600)) in
     0 + ((_z + _1) & 0)) :
  cmd == 8 ?
    (let idx = find_case(ctx, st + 64, a0) in
     idx < 0 ? (6 + (_z & 0)) :
     let _ = wr64le(out, 0, rd64le(st + 64 + idx * 24, 8)) in 0 + ((_z + _) & 0)) :
  cmd == 9 ?
    (let idx = find_job(ctx, st + 1600, a0) in
     idx < 0 ? (6 + (_z & 0)) :
     let r = st + 1600 + idx * 32 in
     let _ = wr64le(out, 0, rd64le(r, 8)) + wr64le(out, 8, rd64le(r, 16)) in 0 + ((_z + _) & 0)) :
  cmd == 10 ?
    (let _ = wr64le(out, 0, rd64le(st, 0)) + wr64le(out, 8, cnt_cases(ctx, st + 64)) + wr64le(out, 16, cnt_jobs(ctx, st + 1600)) in
     0 + ((_z + _) & 0)) :
  7 + (_z & 0);

effect(mmap, write)
fn run_selftest(m:int, box:int, ctx:int, vctx:int, st:int, out:int) -> int =
  let _r = reset_state(st) in
  let s1 = st + (_r & 0) in
  let _1 = exec_cmd(ctx, vctx, s1, out, 2, 0, 0, 0) +
           exec_cmd(ctx, vctx, s1, out, 3, 1, 0, 0) +
           exec_cmd(ctx, vctx, s1, out, 5, 10, 1, 0) in
  let r1 = exec_cmd(ctx, vctx, s1 + (_1 & 0), out, 7, 0, 0, 0) in
  let p1 = (r1 == 0 && rd64le(out, 0) == 1) ? 1 : 0 in
  let _2 = exec_cmd(ctx, vctx, s1, out, 2, 0, 0, 0) +
           exec_cmd(ctx, vctx, s1, out, 4, 1, 0, 0) in
  let r2 = exec_cmd(ctx, vctx, s1 + (_2 & 0), out, 7, 1, 0, 0) in
  let p2 = r2 == 1 ? 1 : 0 in
  let _3 = exec_cmd(ctx, vctx, s1, out, 2, 0, 0, 0) +
           exec_cmd(ctx, vctx, s1, out, 3, 1, 1, 0) in
  let r3 = exec_cmd(ctx, vctx, s1 + (_3 & 0), out, 7, 1, 0, 0) in
  let p3 = r3 == 2 ? 1 : 0 in
  let _4 = exec_cmd(ctx, vctx, s1, out, 2, 0, 0, 0) +
           exec_cmd(ctx, vctx, s1, out, 3, 1, 1, 0) +
           exec_cmd(ctx, vctx, s1, out, 5, 10, 1, 1) in
  let r4 = exec_cmd(ctx, vctx, s1 + (_4 & 0), out, 7, 1, 0, 0) in
  let p4 = (r4 == 0 && rd64le(out, 0) == 2) ? 1 : 0 in
  let _5 = exec_cmd(ctx, vctx, s1, out, 2, 0, 0, 0) in
  let r5 = exec_cmd(ctx, vctx, s1 + (_5 & 0), out, 7, 1, 0, 0) in
  let p5 = r5 == 3 ? 1 : 0 in
  let p6 = exec_cmd(ctx, vctx, s1, out, 99, 0, 0, 0) == 7 ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6) == 6 ?
    (let _ = wr_cstr(1, box, s_pass(m)) in 0 + (_ & 0)) :
    (let _ = wr_cstr(2, box, s_fail(m)) in 1 + (_ & 0));

effect(mmap, write)
fn loop_step(lctx:int, i:int) -> int =
  let off = i * 32 in
  let in_buf = rd64le(lctx, 0) in
  let ctx = rd64le(lctx, 8) in
  let vctx = rd64le(lctx, 16) in
  let st = rd64le(lctx, 24) in
  let out = rd64le(lctx, 32) in
  let resp = rd64le(lctx, 40) in
  let rc = exec_cmd(ctx, vctx, st, out, rd64le(in_buf, off), rd64le(in_buf, off + 8), rd64le(in_buf, off + 16), rd64le(in_buf, off + 24)) in
  let _ = emit_resp32(resp, rc, rd64le(out, 0), rd64le(out, 8), rd64le(out, 16)) in
  lctx + (_ & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 0 in
  let err_out = m + 512 in
  let ctx = m + 640 in
  let vctx = m + 704 in
  let out = m + 768 in
  let resp = m + 896 in
  let lctx = m + 1024 in
  let in_buf = m + 4096 in
  let st = m + 8192 in
  let ac = count_argc(box) in
  (ac == 2 && c_streq(box, argv_ptr(box, 1), s_selftest(m)) != 0) ?
    run_selftest(m, box, ctx, vctx, st, out) :
  ac != 1 ? 4 :
  (let n = read_all_stdin(box, in_buf, 4096, err_out) in
   let err = rd64le(err_out, 0) in
   err != 0 ? err :
   (n == 0 || (n % 32) != 0) ? 3 :
   let _0 = reset_state(st) in
   let _1 = wr64le(lctx, 0, in_buf) + wr64le(lctx, 8, ctx) + wr64le(lctx, 16, vctx) + wr64le(lctx, 24, st + (_0 & 0)) + wr64le(lctx, 32, out) + wr64le(lctx, 40, resp) in
   let _2 = iterate(loop_step, n / 32, lctx + (_1 & 0)) in
   0 + (_2 & 0));

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(32768) in
  sys_exit(main_impl(m + (x & 0)));
