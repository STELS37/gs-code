// Pure-GS zero-libc port for 07_phase12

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
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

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

effect(mmap, read)
fn read_all_step(rctx:int, step:int) -> int =
  let done = rd64le(rctx, 24) in
  done != 0 ? rctx :
  let buf = rd64le(rctx, 0) in
  let cap = rd64le(rctx, 8) in
  let tot = rd64le(rctx, 16) in
  tot >= cap ? (let _ = wr64le(rctx, 24, 1) in rctx + (_ & 0)) :
  let n = fx_read(0, buf + tot, cap - tot) in
  n <= 0 ? (let _ = wr64le(rctx, 24, 1) in rctx + (_ & 0)) :
  (let _ = wr64le(rctx, 16, tot + n) in rctx + (_ & 0));

effect(mmap, read)
fn read_all_stdin(rctx:int, buf:int, cap:int) -> int =
  let _0 = wr64le(rctx, 0, buf) + wr64le(rctx, 8, cap) + wr64le(rctx, 16, 0) + wr64le(rctx, 24, 0) in
  let _1 = iterate(read_all_step, 64, rctx + (_0 & 0)) in
  rd64le(rctx + (_1 & 0), 16);

fn u_gt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa > sb ? 1 : 0) : (a > b ? 1 : 0);

fn u_lt(a:int, b:int) -> int = u_gt(b, a);
fn u_ge(a:int, b:int) -> int = u_gt(b, a) == 0 ? 1 : 0;
fn u_le(a:int, b:int) -> int = u_gt(a, b) == 0 ? 1 : 0;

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

fn mix64(x0:int) -> int =
  let x1 = x0 ^ ((x0 >> 30) & 17179869183) in
  let x2 = x1 * (0 - 4658895280553007687) in
  let x3 = x2 ^ ((x2 >> 27) & 137438953471) in
  let x4 = x3 * (0 - 7723592293110705685) in
  x4 ^ ((x4 >> 31) & 8589934591);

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

fn s_0(m:int) -> int = m + 1024;
fn s_1(m:int) -> int = m + 1040;
fn s_2(m:int) -> int = m + 1064;
fn s_3(m:int) -> int = m + 1080;
fn s_4(m:int) -> int = m + 1096;
effect(mmap)
fn init_strs(m:int) -> int =
  ((buf_set_byte(m + 1024, 0, 45) + buf_set_byte(m + 1024, 1, 45) + buf_set_byte(m + 1024, 2, 115) + buf_set_byte(m + 1024, 3, 101) + buf_set_byte(m + 1024, 4, 108) + buf_set_byte(m + 1024, 5, 102) + buf_set_byte(m + 1024, 6, 116) + buf_set_byte(m + 1024, 7, 101) + buf_set_byte(m + 1024, 8, 115) + buf_set_byte(m + 1024, 9, 116) + buf_set_byte(m + 1024, 10, 0)) +
   (buf_set_byte(m + 1040, 0, 83) + buf_set_byte(m + 1040, 1, 69) + buf_set_byte(m + 1040, 2, 76) + buf_set_byte(m + 1040, 3, 70) + buf_set_byte(m + 1040, 4, 84) + buf_set_byte(m + 1040, 5, 69) + buf_set_byte(m + 1040, 6, 83) + buf_set_byte(m + 1040, 7, 84) + buf_set_byte(m + 1040, 8, 95) + buf_set_byte(m + 1040, 9, 80) + buf_set_byte(m + 1040, 10, 65) + buf_set_byte(m + 1040, 11, 83) + buf_set_byte(m + 1040, 12, 83) + buf_set_byte(m + 1040, 13, 61) + buf_set_byte(m + 1040, 14, 56) + buf_set_byte(m + 1040, 15, 47) + buf_set_byte(m + 1040, 16, 56) + buf_set_byte(m + 1040, 17, 10) + buf_set_byte(m + 1040, 18, 0)) +
   (buf_set_byte(m + 1064, 0, 83) + buf_set_byte(m + 1064, 1, 69) + buf_set_byte(m + 1064, 2, 76) + buf_set_byte(m + 1064, 3, 70) + buf_set_byte(m + 1064, 4, 84) + buf_set_byte(m + 1064, 5, 69) + buf_set_byte(m + 1064, 6, 83) + buf_set_byte(m + 1064, 7, 84) + buf_set_byte(m + 1064, 8, 95) + buf_set_byte(m + 1064, 9, 70) + buf_set_byte(m + 1064, 10, 65) + buf_set_byte(m + 1064, 11, 73) + buf_set_byte(m + 1064, 12, 76) + buf_set_byte(m + 1064, 13, 10) + buf_set_byte(m + 1064, 14, 0)) +
   (buf_set_byte(m + 1080, 0, 69) + buf_set_byte(m + 1080, 1, 82) + buf_set_byte(m + 1080, 2, 82) + buf_set_byte(m + 1080, 3, 95) + buf_set_byte(m + 1080, 4, 66) + buf_set_byte(m + 1080, 5, 65) + buf_set_byte(m + 1080, 6, 68) + buf_set_byte(m + 1080, 7, 95) + buf_set_byte(m + 1080, 8, 65) + buf_set_byte(m + 1080, 9, 82) + buf_set_byte(m + 1080, 10, 71) + buf_set_byte(m + 1080, 11, 10) + buf_set_byte(m + 1080, 12, 0)) +
   (buf_set_byte(m + 1096, 0, 69) + buf_set_byte(m + 1096, 1, 82) + buf_set_byte(m + 1096, 2, 82) + buf_set_byte(m + 1096, 3, 95) + buf_set_byte(m + 1096, 4, 66) + buf_set_byte(m + 1096, 5, 65) + buf_set_byte(m + 1096, 6, 68) + buf_set_byte(m + 1096, 7, 95) + buf_set_byte(m + 1096, 8, 76) + buf_set_byte(m + 1096, 9, 69) + buf_set_byte(m + 1096, 10, 78) + buf_set_byte(m + 1096, 11, 10) + buf_set_byte(m + 1096, 12, 0))) & 0;

fn node_adj(edges:int, u:int) -> int =
  (edges >> (4 * u)) & 15;

fn popcnt4(x:int) -> int =
  (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1) + ((x >> 3) & 1);

effect(mmap)
fn closure_step(st:int, iter:int) -> int =
  let done = rd64le(st, 32) in
  done != 0 ? st :
  let work = rd64le(st, 16) in
  work == 0 ? (let _ = wr64le(st, 32, 1) in st + (_ & 0)) :
  let defm = rd64le(st, 0) in
  let edges = rd64le(st, 8) in
  let reach = rd64le(st, 24) in
  let a0 = (work & 1) != 0 ? node_adj(edges, 0) : 0 in
  let a1 = (work & 2) != 0 ? node_adj(edges, 1) : 0 in
  let a2 = (work & 4) != 0 ? node_adj(edges, 2) : 0 in
  let a3 = (work & 8) != 0 ? node_adj(edges, 3) : 0 in
  let un0 = a0 & (15 ^ defm) in
  un0 != 0 ? (let _ = wr64le(st, 32, 2) + wr64le(st, 40, un0) in st + (_ & 0)) :
  let un1 = a1 & (15 ^ defm) in
  un1 != 0 ? (let _ = wr64le(st, 32, 2) + wr64le(st, 40, un1) in st + (_ & 0)) :
  let un2 = a2 & (15 ^ defm) in
  un2 != 0 ? (let _ = wr64le(st, 32, 2) + wr64le(st, 40, un2) in st + (_ & 0)) :
  let un3 = a3 & (15 ^ defm) in
  un3 != 0 ? (let _ = wr64le(st, 32, 2) + wr64le(st, 40, un3) in st + (_ & 0)) :
  let all_a = a0 | a1 | a2 | a3 in
  let nxt = all_a & (15 ^ reach) in
  let _ = wr64le(st, 24, reach | nxt) + wr64le(st, 16, nxt) in
  st + (_ & 0);

// 4-node cycle detection via non-recursive bounded DFS (depth <= 4)
effect(mmap)
fn dfs_d4(s:int, edges:int, u:int) -> int = 0;

effect(mmap)
fn dfs_d3(s:int, edges:int, u:int) -> int =
  let _0 = wr64le(s, u * 8, 1) in
  let adj = node_adj(edges, u) in
  let sb = s + (_0 & 0) in
  let c0 = ((adj & 1) != 0 && (rd64le(sb, 0) == 1 || (rd64le(sb, 0) == 0 && dfs_d4(sb, edges, 0) != 0))) ? 1 : 0 in
  c0 != 0 ? 1 :
  let c1 = ((adj & 2) != 0 && (rd64le(sb, 8) == 1 || (rd64le(sb, 8) == 0 && dfs_d4(sb, edges, 1) != 0))) ? 1 : 0 in
  c1 != 0 ? 1 :
  let c2 = ((adj & 4) != 0 && (rd64le(sb, 16) == 1 || (rd64le(sb, 16) == 0 && dfs_d4(sb, edges, 2) != 0))) ? 1 : 0 in
  c2 != 0 ? 1 :
  let c3 = ((adj & 8) != 0 && (rd64le(sb, 24) == 1 || (rd64le(sb, 24) == 0 && dfs_d4(sb, edges, 3) != 0))) ? 1 : 0 in
  c3 != 0 ? 1 :
  let _1 = wr64le(sb, u * 8, 2) in
  _1 & 0;

effect(mmap)
fn dfs_d2(s:int, edges:int, u:int) -> int =
  let _0 = wr64le(s, u * 8, 1) in
  let adj = node_adj(edges, u) in
  let sb = s + (_0 & 0) in
  let c0 = ((adj & 1) != 0 && (rd64le(sb, 0) == 1 || (rd64le(sb, 0) == 0 && dfs_d3(sb, edges, 0) != 0))) ? 1 : 0 in
  c0 != 0 ? 1 :
  let c1 = ((adj & 2) != 0 && (rd64le(sb, 8) == 1 || (rd64le(sb, 8) == 0 && dfs_d3(sb, edges, 1) != 0))) ? 1 : 0 in
  c1 != 0 ? 1 :
  let c2 = ((adj & 4) != 0 && (rd64le(sb, 16) == 1 || (rd64le(sb, 16) == 0 && dfs_d3(sb, edges, 2) != 0))) ? 1 : 0 in
  c2 != 0 ? 1 :
  let c3 = ((adj & 8) != 0 && (rd64le(sb, 24) == 1 || (rd64le(sb, 24) == 0 && dfs_d3(sb, edges, 3) != 0))) ? 1 : 0 in
  c3 != 0 ? 1 :
  let _1 = wr64le(sb, u * 8, 2) in
  _1 & 0;

effect(mmap)
fn dfs_d1(s:int, edges:int, u:int) -> int =
  let _0 = wr64le(s, u * 8, 1) in
  let adj = node_adj(edges, u) in
  let sb = s + (_0 & 0) in
  let c0 = ((adj & 1) != 0 && (rd64le(sb, 0) == 1 || (rd64le(sb, 0) == 0 && dfs_d2(sb, edges, 0) != 0))) ? 1 : 0 in
  c0 != 0 ? 1 :
  let c1 = ((adj & 2) != 0 && (rd64le(sb, 8) == 1 || (rd64le(sb, 8) == 0 && dfs_d2(sb, edges, 1) != 0))) ? 1 : 0 in
  c1 != 0 ? 1 :
  let c2 = ((adj & 4) != 0 && (rd64le(sb, 16) == 1 || (rd64le(sb, 16) == 0 && dfs_d2(sb, edges, 2) != 0))) ? 1 : 0 in
  c2 != 0 ? 1 :
  let c3 = ((adj & 8) != 0 && (rd64le(sb, 24) == 1 || (rd64le(sb, 24) == 0 && dfs_d2(sb, edges, 3) != 0))) ? 1 : 0 in
  c3 != 0 ? 1 :
  let _1 = wr64le(sb, u * 8, 2) in
  _1 & 0;

effect(mmap)
fn dfs_cyc(s:int, edges:int, u:int, depth:int) -> int =
  let _0 = wr64le(s, u * 8, 1) in
  let adj = node_adj(edges, u) in
  let sb = s + (_0 & 0) in
  let c0 = ((adj & 1) != 0 && (rd64le(sb, 0) == 1 || (rd64le(sb, 0) == 0 && dfs_d1(sb, edges, 0) != 0))) ? 1 : 0 in
  c0 != 0 ? 1 :
  let c1 = ((adj & 2) != 0 && (rd64le(sb, 8) == 1 || (rd64le(sb, 8) == 0 && dfs_d1(sb, edges, 1) != 0))) ? 1 : 0 in
  c1 != 0 ? 1 :
  let c2 = ((adj & 4) != 0 && (rd64le(sb, 16) == 1 || (rd64le(sb, 16) == 0 && dfs_d1(sb, edges, 2) != 0))) ? 1 : 0 in
  c2 != 0 ? 1 :
  let c3 = ((adj & 8) != 0 && (rd64le(sb, 24) == 1 || (rd64le(sb, 24) == 0 && dfs_d1(sb, edges, 3) != 0))) ? 1 : 0 in
  c3 != 0 ? 1 :
  let _1 = wr64le(sb, u * 8, 2) in
  _1 & 0;

effect(mmap)
fn exec_cmd(out:int, st:int, op:int, a0:int, a1:int, a2:int) -> int =
  let _z = wr64le(out, 0, 0) + wr64le(out, 8, 0) + wr64le(out, 16, 0) + wr64le(out, 24, 0) in
  let b = out + (_z & 0) in
  op == 1 ?
    ((u_gt(a0, 268435455) != 0 || u_gt(a1, 65535) != 0) ? wr64le(b, 0, 1) :
     let expected = 16 + 4 * a0 in
     wr64le(b, 8, expected) + wr64le(b, 16, a1) + (a2 != expected ? wr64le(b, 0, 1) : 0)) :
  op == 2 ?
    ((u_gt(a0, 1114111) != 0 || (u_ge(a0, 55296) != 0 && u_le(a0, 57343) != 0)) ? wr64le(b, 0, 1) :
     let u8 = u_le(a0, 127) != 0 ? 1 : (u_le(a0, 2047) != 0 ? 2 : (u_le(a0, 65535) != 0 ? 3 : 4)) in
     let u16 = u_le(a0, 65535) != 0 ? 1 : 2 in
     wr64le(b, 8, u8) + wr64le(b, 16, u16)) :
  op == 3 ?
    (u_gt(a0, 1) != 0 ? wr64le(b, 0, 1) : wr64le(b, 8, a0)) :
  op == 4 ?
    (let da = (a0 >> 32) & 4294967295 in
     let dt = a0 & 4294967295 in
     let ca = (a1 >> 32) & 4294967295 in
     let ct = a1 & 4294967295 in
     (da != ca || dt != ct) ? wr64le(b, 0, 2) + wr64le(b, 8, da ^ ca) + wr64le(b, 16, dt ^ ct) :
     wr64le(b, 8, da) + wr64le(b, 16, dt)) :
  op == 5 ?
    (u_ge(a2, 4) != 0 ? wr64le(b, 0, 1) :
     let defm = a0 & 15 in
     let edges = a1 & 65535 in
     let bit = 1 << a2 in
     (defm & bit) == 0 ? wr64le(b, 0, 3) + wr64le(b, 8, bit) :
     let _0 = wr64le(st, 0, defm) + wr64le(st, 8, edges) + wr64le(st, 16, bit) + wr64le(st, 24, bit) + wr64le(st, 32, 0) + wr64le(st, 40, 0) in
     let _1 = iterate(closure_step, 8, st + (_0 & 0)) in
     rd64le(_1, 32) == 2 ? wr64le(b, 0, 3) + wr64le(b, 8, rd64le(_1, 40)) + wr64le(b, 16, rd64le(_1, 24)) :
     let r = rd64le(_1, 24) in
     wr64le(b, 8, r) + wr64le(b, 16, popcnt4(r))) :
  op == 6 ?
    (u_ge(a1, 4) != 0 ? wr64le(b, 0, 1) :
     let _0 = wr64le(st, 0, 0) + wr64le(st, 8, 0) + wr64le(st, 16, 0) + wr64le(st, 24, 0) in
     let cyc = dfs_cyc(st + (_0 & 0), a0 & 65535, a1, 0) in
     wr64le(b, 0, cyc != 0 ? 4 : 0) + wr64le(b, 8, cyc)) :
  wr64le(b, 0, 5);

effect(mmap, write)
fn run_selftest(m:int) -> int =
  let out = m + 8192 in
  let st = m + 9000 in
  let box = m + 8500 in
  let _1 = exec_cmd(out, st, 1, 10, 0, 56) in
  let p1 = (rd64le(out + (_1 & 0), 0) == 0 && rd64le(out + (_1 & 0), 8) == 56) ? 1 : 0 in
  let _2 = exec_cmd(out, st, 1, 10, 0, 55) in
  let p2 = rd64le(out + (_2 & 0), 0) == 1 ? 1 : 0 in
  let _3 = exec_cmd(out, st, 2, 128512, 0, 0) in
  let p3 = (rd64le(out + (_3 & 0), 0) == 0 && rd64le(out + (_3 & 0), 8) == 4 && rd64le(out + (_3 & 0), 16) == 2) ? 1 : 0 in
  let _4 = exec_cmd(out, st, 2, 55296, 0, 0) in
  let p4 = rd64le(out + (_4 & 0), 0) == 1 ? 1 : 0 in
  let _5 = exec_cmd(out, st, 3, 257, 0, 0) in
  let p5 = rd64le(out + (_5 & 0), 0) == 1 ? 1 : 0 in
  let _6 = exec_cmd(out, st, 4, (2 << 32) | 3, (2 << 32) | 5, 0) in
  let p6 = rd64le(out + (_6 & 0), 0) == 2 ? 1 : 0 in
  let _7 = exec_cmd(out, st, 5, 15, 2 | (4 << 4), 0) in
  let p7 = (rd64le(out + (_7 & 0), 0) == 0 && rd64le(out + (_7 & 0), 8) == 7 && rd64le(out + (_7 & 0), 16) == 3) ? 1 : 0 in
  let _8 = exec_cmd(out, st, 6, 2 | (1 << 4), 0, 0) in
  let p8 = (rd64le(out + (_8 & 0), 0) == 4 && rd64le(out + (_8 & 0), 8) == 1) ? 1 : 0 in
  (p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8) == 8 ?
    (let _ = wr_cstr(1, box, s_1(m)) in _ & 0) :
    (let _ = wr_cstr(2, box, s_2(m)) in 1 + (_ & 0));

effect(mmap, write)
fn loop_step(ctx:int, i:int) -> int =
  let n = rd64le(ctx, 8) in
  let off = i * 32 in
  off >= n ? ctx :
  let gin = rd64le(ctx, 0) in
  let out = rd64le(ctx, 16) in
  let st = rd64le(ctx, 24) in
  let _e = exec_cmd(out, st, rd64le(gin + off, 0), rd64le(gin + off, 8), rd64le(gin + off, 16), rd64le(gin + off, 24)) in
  let _w = fx_write(1, out + (_e & 0), 32) in
  ctx + (_w & 0);

effect(mmap, read, write)
fn main_impl(m:int) -> int =
  let box = m + 8500 in
  let ac = count_argc(box) in
  (ac >= 2 && c_streq(box, argv_ptr(box, 1), s_0(m)) != 0) ? run_selftest(m) :
  ac >= 2 ? (let _ = wr_cstr(2, box, s_3(m)) in 4 + (_ & 0)) :
  let gin = m + 16384 in
  let rctx = m + 8600 in
  let n = read_all_stdin(rctx, gin, 1024) in
  (n == 0 || (n % 32) != 0) ? (let _ = wr_cstr(2, box, s_4(m)) in 3 + (_ & 0)) :
  let ctx = m + 8700 in
  let _0 = wr64le(ctx, 0, gin) + wr64le(ctx, 8, n) + wr64le(ctx, 16, m + 8192) + wr64le(ctx, 24, m + 9000) in
  let _1 = iterate(loop_step, 32, ctx + (_0 & 0)) in
  _1 & 0;

effect(mmap, read, write, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  let _s = init_strs(m + (x & 0)) in
  sys_exit(main_impl(m + (_s & 0)));
