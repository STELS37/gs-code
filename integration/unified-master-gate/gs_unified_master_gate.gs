// Pure-GS zero-libc gs_unified_master_gate.gs (replaces gs_unified_master_gate.c)
// Zero recursion, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0, O_NOFOLLOW, envp=[NULL].

effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_wo(p:int) -> int = sys_openat(0 - 100, p, 1, 0);
effect(read)   fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(write)  fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(fstat)  fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(proc)   fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_chdir(p:int) -> int = sys_chdir(p);
effect(proc)   fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(clock_gettime) fn fx_clock_mono(ts:int) -> int = sys_clock_gettime(1, ts);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd32be(b:int, off:int) -> int =
  (buf_byte(b, off) << 24) |
  (buf_byte(b, off + 1) << 16) |
  (buf_byte(b, off + 2) << 8) |
  buf_byte(b, off + 3);

fn wr32be(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, (v >> 24) & 255) +
  buf_set_byte(b, off + 1, (v >> 16) & 255) +
  buf_set_byte(b, off + 2, (v >> 8) & 255) +
  buf_set_byte(b, off + 3, v & 255);

fn rd64(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);

fn rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

// --- Iterative string / memory helpers (SCR = 38176) ---
fn step_slen(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    buf_byte(b, rd64(b, 38176) + i) == 0 ? (wr64(b, 38176 + 24, i) + wr64(b, 38176 + 16, 1)) : 0
  ) in _r != 999999999 ? b : b;

fn s_len(b:int, off:int) -> int =
  let z = wr64(b, 38176, off) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, 511) in
  let z1 = z != 999999999 ? iterate(step_slen, 512, b) : 0 in
  z1 != 999999999 ? rd64(b, 38176 + 24) : 0;

fn step_seq(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    let ba = buf_byte(b, rd64(b, 38176) + i) in
    let bc = buf_byte(b, rd64(b, 38176 + 8) + i) in
    ba != bc ? (wr64(b, 38176 + 24, 0) + wr64(b, 38176 + 16, 1)) : (
      ba == 0 ? (wr64(b, 38176 + 24, 1) + wr64(b, 38176 + 16, 1)) : 0
    )
  ) in _r != 999999999 ? b : b;

fn s_eq(b:int, a:int, c:int) -> int =
  let z = wr64(b, 38176, a) + wr64(b, 38176 + 8, c) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, 0) in
  let z1 = z != 999999999 ? iterate(step_seq, 512, b) : 0 in
  z1 != 999999999 ? rd64(b, 38176 + 24) : 0;

fn step_copy_s(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    let c = buf_byte(b, rd64(b, 38176 + 8) + i) in
    let w = buf_set_byte(b, rd64(b, 38176) + i, c) in
    c == 0 ? (w + wr64(b, 38176 + 24, i) + wr64(b, 38176 + 16, 1)) : w
  ) in _r != 999999999 ? b : b;

fn copy_s(b:int, dst:int, src:int) -> int =
  let z = wr64(b, 38176, dst) + wr64(b, 38176 + 8, src) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, 0) in
  let z1 = z != 999999999 ? iterate(step_copy_s, 510, b) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, dst + 510, 0) : 0 in
  z2 != 999999999 ? rd64(b, 38176 + 24) : 0;

fn step_copy_argv(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    let c = cli_argv_byte(rd64(b, 38176 + 8), i) in
    let w = buf_set_byte(b, rd64(b, 38176) + i, c) in
    c == 0 ? (w + wr64(b, 38176 + 24, i) + wr64(b, 38176 + 16, 1)) : w
  ) in _r != 999999999 ? b : b;

fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 38176, dst) + wr64(b, 38176 + 8, idx) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, 0) in
  let z1 = z != 999999999 ? iterate(step_copy_argv, 510, b) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, dst + 510, 0) : 0 in
  z2 != 999999999 ? rd64(b, 38176 + 24) : 0;

fn step_zero(b:int, i:int) -> int =
  let _w = buf_set_byte(b, rd64(b, 38176) + i, 0) in
  _w != 999999999 ? b : b;

fn zero_range(b:int, off:int, n:int) -> int =
  let z = wr64(b, 38176, off) in
  z != 999999999 ? iterate(step_zero, n, b) : 0;

fn put_s(b:int, off:int) -> int =
  let n = s_len(b, off) in
  n > 0 ? fx_write(1, b + off, n) : 0;

fn step_fmt_u64(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    let v = rd64(b, 38176) in
    let d = v % 10 in
    let q = v / 10 in
    let _w = buf_set_byte(b, 37312 + i, 48 + d) in
    let _s = wr64(b, 38176, q) + wr64(b, 38176 + 24, i + 1) in
    (q == 0 ? wr64(b, 38176 + 16, 1) : 0) + _w + _s
  ) in _r != 999999999 ? b : b;

fn step_rev_u64(b:int, i:int) -> int =
  let n = rd64(b, 38176 + 24) in
  let _w = i < n ? buf_set_byte(b, 37312 + 16 + i, buf_byte(b, 37312 + n - 1 - i)) : 0 in
  _w != 999999999 ? b : b;

fn put_u64(b:int, v:int) -> int =
  let z = wr64(b, 38176, v <= 0 ? 0 : v) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, 0) in
  let z1 = z != 999999999 ? iterate(step_fmt_u64, 16, b) : 0 in
  let z2 = z1 != 999999999 ? iterate(step_rev_u64, 16, b) : 0 in
  z2 != 999999999 ? fx_write(1, b + 37312 + 16, rd64(b, 38176 + 24)) : 0;

fn now_us(b:int, tsoff:int) -> int =
  let _z = wr64(b, tsoff, 0) + wr64(b, tsoff + 8, 0) in
  let _r = _z != 999999999 ? fx_clock_mono(b + tsoff) : 0 in
  _r != 999999999 ? (rd64(b, tsoff) * 1000000 + rd64(b, tsoff + 8) / 1000) : 0;

fn step_join_a(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    let c = buf_byte(b, rd64(b, 38176 + 8) + i) in
    c == 0 ? wr64(b, 38176 + 16, 1) : (
      buf_set_byte(b, rd64(b, 38176) + i, c) + wr64(b, 38176 + 24, i + 1)
    )
  ) in _r != 999999999 ? b : b;

fn step_join_b(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    let pos = rd64(b, 38176 + 24) in
    let c = buf_byte(b, rd64(b, 38176 + 8) + i) in
    (pos >= 510 || c == 0) ? (
      buf_set_byte(b, rd64(b, 38176) + pos, 0) + wr64(b, 38176 + 16, 1)
    ) : (
      buf_set_byte(b, rd64(b, 38176) + pos, c) + wr64(b, 38176 + 24, pos + 1)
    )
  ) in _r != 999999999 ? b : b;

fn join_path(b:int, dst:int, a:int, c_off:int) -> int =
  let z0 = wr64(b, 38176, dst) + wr64(b, 38176 + 8, a) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, 0) in
  let z1 = z0 != 999999999 ? iterate(step_join_a, 500, b) : 0 in
  let i0 = z1 != 999999999 ? rd64(b, 38176 + 24) : 0 in
  let i1 = (i0 > 0 && buf_byte(b, dst + i0 - 1) != 47 && i0 < 510) ? (
    buf_set_byte(b, dst + i0, 47) != 999999999 ? (i0 + 1) : i0
  ) : i0 in
  let z2 = wr64(b, 38176 + 8, c_off) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, i1) in
  let z3 = z2 != 999999999 ? iterate(step_join_b, 500, b) : 0 in
  z3 != 999999999 ? buf_set_byte(b, dst + 510, 0) : 0;

fn step_dotdot(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    let off = rd64(b, 38176) in
    let c0 = buf_byte(b, off + i) in
    c0 == 0 ? wr64(b, 38176 + 16, 1) : (
      let at_s = (i == 0 || buf_byte(b, off + i - 1) == 47) ? 1 : 0 in
      let c1 = buf_byte(b, off + i + 1) in
      let c2 = buf_byte(b, off + i + 2) in
      (at_s == 1 && c0 == 46 && c1 == 46 && (c2 == 47 || c2 == 0)) ? (
        wr64(b, 38176 + 24, 1) + wr64(b, 38176 + 16, 1)
      ) : 0
    )
  ) in _r != 999999999 ? b : b;

fn has_dotdot(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 1 : (
    let z = wr64(b, 38176, off) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, 0) in
    let z1 = z != 999999999 ? iterate(step_dotdot, 510, b) : 0 in
    z1 != 999999999 ? rd64(b, 38176 + 24) : 1
  );

// --- SHA-256 streaming (zero recursion) ---
fn sha_init(b:int) -> int =
  wr64(b, 37344 + 0, 1779033703) +
  wr64(b, 37344 + 8, 3144134277) +
  wr64(b, 37344 + 16, 1013904242) +
  wr64(b, 37344 + 24, 2773480762) +
  wr64(b, 37344 + 32, 1359893119) +
  wr64(b, 37344 + 40, 2600822924) +
  wr64(b, 37344 + 48, 528734635) +
  wr64(b, 37344 + 56, 1541459225) +
  wr64(b, 38048, 0) +
  wr64(b, 38048 + 8, 0);

fn sha_load_step(b:int, i:int) -> int =
  let blk = rd64(b, 38048 + 16) in
  let _w = wr64(b, 37472 + i * 8, rd32be(b, blk + i * 4)) in
  _w != 999999999 ? b : b;

fn sha_ext_step(b:int, i:int) -> int =
  let k = i + 16 in
  let w15 = rd64(b, 37472 + (k - 15) * 8) in
  let w2  = rd64(b, 37472 + (k - 2) * 8) in
  let w16 = rd64(b, 37472 + (k - 16) * 8) in
  let w7  = rd64(b, 37472 + (k - 7) * 8) in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10) in
  let _w = wr64(b, 37472 + k * 8, (w16 + s0 + w7 + s1) & 4294967295) in
  _w != 999999999 ? b : b;

fn sha_round_step(b:int, i:int) -> int =
  let a  = rd64(b, 37344 + 64) in
  let bv = rd64(b, 37344 + 72) in
  let c  = rd64(b, 37344 + 80) in
  let d  = rd64(b, 37344 + 88) in
  let e  = rd64(b, 37344 + 96) in
  let f  = rd64(b, 37344 + 104) in
  let g  = rd64(b, 37344 + 112) in
  let h  = rd64(b, 37344 + 120) in
  let s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ (((e ^ 4294967295) & 4294967295) & g) in
  let ki = rd32(b, 37040 + i * 4) in
  let wi = rd64(b, 37472 + i * 8) in
  let t1 = (h + s1 + ch + ki + wi) & 4294967295 in
  let s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & bv) ^ (a & c) ^ (bv & c) in
  let t2 = (s0 + maj) & 4294967295 in
  let _w =
    wr64(b, 37344 + 64,  (t1 + t2) & 4294967295) +
    wr64(b, 37344 + 72,  a) +
    wr64(b, 37344 + 80,  bv) +
    wr64(b, 37344 + 88,  c) +
    wr64(b, 37344 + 96,  (d + t1) & 4294967295) +
    wr64(b, 37344 + 104, e) +
    wr64(b, 37344 + 112, f) +
    wr64(b, 37344 + 120, g)
  in _w != 999999999 ? b : b;

fn sha_compress(b:int, blk:int) -> int =
  let _sb = wr64(b, 38048 + 16, blk) in
  let _l = _sb != 999999999 ? iterate(sha_load_step, 16, b) : 0 in
  let _e = _l != 999999999 ? iterate(sha_ext_step, 48, b) : 0 in
  let _cp = _e != 999999999 ? (
    wr64(b, 37344 + 64,  rd64(b, 37344 + 0)) +
    wr64(b, 37344 + 72,  rd64(b, 37344 + 8)) +
    wr64(b, 37344 + 80,  rd64(b, 37344 + 16)) +
    wr64(b, 37344 + 88,  rd64(b, 37344 + 24)) +
    wr64(b, 37344 + 96,  rd64(b, 37344 + 32)) +
    wr64(b, 37344 + 104, rd64(b, 37344 + 40)) +
    wr64(b, 37344 + 112, rd64(b, 37344 + 48)) +
    wr64(b, 37344 + 120, rd64(b, 37344 + 56))
  ) : 0 in
  let _rn = _cp != 999999999 ? iterate(sha_round_step, 64, b) : 0 in
  _rn != 999999999 ? (
    wr64(b, 37344 + 0,  (rd64(b, 37344 + 0)  + rd64(b, 37344 + 64))  & 4294967295) +
    wr64(b, 37344 + 8,  (rd64(b, 37344 + 8)  + rd64(b, 37344 + 72))  & 4294967295) +
    wr64(b, 37344 + 16, (rd64(b, 37344 + 16) + rd64(b, 37344 + 80))  & 4294967295) +
    wr64(b, 37344 + 24, (rd64(b, 37344 + 24) + rd64(b, 37344 + 88))  & 4294967295) +
    wr64(b, 37344 + 32, (rd64(b, 37344 + 32) + rd64(b, 37344 + 96))  & 4294967295) +
    wr64(b, 37344 + 40, (rd64(b, 37344 + 40) + rd64(b, 37344 + 104)) & 4294967295) +
    wr64(b, 37344 + 48, (rd64(b, 37344 + 48) + rd64(b, 37344 + 112)) & 4294967295) +
    wr64(b, 37344 + 56, (rd64(b, 37344 + 56) + rd64(b, 37344 + 120)) & 4294967295)
  ) : 0;

fn step_sha_upd_byte(b:int, i:int) -> int =
  let _r = i >= rd64(b, 38176 + 32) ? 0 : (
    let blen = rd64(b, 38048 + 8) in
    let src = rd64(b, 38176) + i in
    let _w = buf_set_byte(b, 37984 + blen, buf_byte(b, src)) in
    let nblen = blen + 1 in
    let _m = _w != 999999999 ? wr64(b, 38048 + 8, nblen == 64 ? 0 : nblen) : 0 in
    (_m != 999999999 && nblen == 64) ? sha_compress(b, 37984) : _m
  ) in _r != 999999999 ? b : b;

fn sha_update(b:int, src:int, len:int) -> int =
  let _t = wr64(b, 38048, rd64(b, 38048) + len) in
  let _s = _t != 999999999 ? (wr64(b, 38176, src) + wr64(b, 38176 + 32, len)) : 0 in
  _s != 999999999 ? iterate(step_sha_upd_byte, len, b) : 0;

fn step_sha_pad(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 64) != 0 ? 0 : (
    let blen = rd64(b, 38048 + 8) in
    blen == 56 ? wr64(b, 38176 + 64, 1) : (
      let _w = buf_set_byte(b, 37984 + blen, 0) in
      let nblen = blen + 1 in
      let _m = _w != 999999999 ? wr64(b, 38048 + 8, nblen == 64 ? 0 : nblen) : 0 in
      (_m != 999999999 && nblen == 64) ? sha_compress(b, 37984) : _m
    )
  ) in _r != 999999999 ? b : b;

fn step_sha_hex(b:int, i:int) -> int =
  let out = rd64(b, 38176 + 64) in
  let v = buf_byte(b, 38080 + i) in
  let _w = buf_set_byte(b, out + i * 2, buf_byte(b, 299 + ((v >> 4) & 15))) +
           buf_set_byte(b, out + i * 2 + 1, buf_byte(b, 299 + (v & 15))) in
  _w != 999999999 ? b : b;

fn sha_final_hex(b:int, out:int) -> int =
  let bits = rd64(b, 38048) * 8 in
  let blen0 = rd64(b, 38048 + 8) in
  let _w1 = buf_set_byte(b, 37984 + blen0, 128) in
  let nblen1 = blen0 + 1 in
  let _m1 = _w1 != 999999999 ? wr64(b, 38048 + 8, nblen1 == 64 ? 0 : nblen1) : 0 in
  let _c1 = (_m1 != 999999999 && nblen1 == 64) ? sha_compress(b, 37984) : 0 in
  let _sp = _c1 != 999999999 ? wr64(b, 38176 + 64, 0) : 0 in
  let _p = _sp != 999999999 ? iterate(step_sha_pad, 65, b) : 0 in
  let _l = _p != 999999999 ? (
    wr32be(b, 37984 + 56, (bits >> 32) & 4294967295) +
    wr32be(b, 37984 + 60, bits & 4294967295)
  ) : 0 in
  let _cf = _l != 999999999 ? sha_compress(b, 37984) : 0 in
  let _d = _cf != 999999999 ? (
    wr32be(b, 38080 + 0,  rd64(b, 37344 + 0)) +
    wr32be(b, 38080 + 4,  rd64(b, 37344 + 8)) +
    wr32be(b, 38080 + 8,  rd64(b, 37344 + 16)) +
    wr32be(b, 38080 + 12, rd64(b, 37344 + 24)) +
    wr32be(b, 38080 + 16, rd64(b, 37344 + 32)) +
    wr32be(b, 38080 + 20, rd64(b, 37344 + 40)) +
    wr32be(b, 38080 + 24, rd64(b, 37344 + 48)) +
    wr32be(b, 38080 + 28, rd64(b, 37344 + 56))
  ) : 0 in
  let _so = _d != 999999999 ? wr64(b, 38176 + 64, out) : 0 in
  let _hx = _so != 999999999 ? iterate(step_sha_hex, 32, b) : 0 in
  _hx != 999999999 ? buf_set_byte(b, out + 64, 0) : 0;

// Hash file up to 16384 * 512 = 8 MiB per file (uses dedicated OFF_HF so sha_update cannot clobber fd/done)
fn step_hash_read(b:int, i:int) -> int =
  let _r = rd64(b, 38336 + 8) != 0 ? 0 : (
    let fd = rd64(b, 38336 + 0) in
    let n = fx_read(fd, b + 40960, 16384) in
    n < 0 ? (wr64(b, 38336 + 16, 1) + wr64(b, 38336 + 8, 1)) : (
      n == 0 ? wr64(b, 38336 + 8, 1) : sha_update(b, 40960, n)
    )
  ) in _r != 999999999 ? b : b;

fn hash_file_nofollow(b:int, path_off:int, hex_off:int) -> int =
  let fd = fx_open_ro_nf(b + path_off) in
  fd < 0 ? (0 - 1) : (
    let _i = sha_init(b) + wr64(b, 38336 + 0, fd) + wr64(b, 38336 + 8, 0) + wr64(b, 38336 + 16, 0) in
    let _lp = _i != 999999999 ? iterate(step_hash_read, 512, b) : 0 in
    let _c = _lp != 999999999 ? fx_close(fd) : 0 in
    (_c != 999999999 && rd64(b, 38336 + 16) == 0) ? (
      sha_final_hex(b, hex_off) != 999999999 ? 0 : 0
    ) : (0 - 1)
  );

// --- Manifest verifier (zero recursion) ---
fn step_read_mbuf(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 16) != 0 ? 0 : (
    let pos = rd64(b, 38176 + 24) in
    pos >= 65535 ? wr64(b, 38176 + 16, 1) : (
      let n = fx_read(rd64(b, 38176 + 32), b + 65536 + pos, 65535 - pos) in
      n <= 0 ? wr64(b, 38176 + 16, 1) : wr64(b, 38176 + 24, pos + n)
    )
  ) in _r != 999999999 ? b : b;

fn step_find_nl(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 64) != 0 ? 0 : (
    let pos = rd64(b, 38176 + 56) in
    let mlen = rd64(b, 38176 + 48) in
    (pos >= mlen || buf_byte(b, 65536 + pos) == 10) ? wr64(b, 38176 + 64, 1) : wr64(b, 38176 + 56, pos + 1)
  ) in _r != 999999999 ? b : b;

fn step_copy_mbuf(b:int, i:int) -> int =
  let _r = i >= rd64(b, 38176 + 32) ? 0 : (
    buf_set_byte(b, rd64(b, 38176) + i, buf_byte(b, 65536 + rd64(b, 38176 + 8) + i))
  ) in _r != 999999999 ? b : b;

fn copy_mbuf_slice(b:int, dst:int, src:int, n:int) -> int =
  let z = wr64(b, 38176, dst) + wr64(b, 38176 + 8, src) + wr64(b, 38176 + 32, n) in
  let z1 = z != 999999999 ? iterate(step_copy_mbuf, n, b) : 0 in
  z1 != 999999999 ? buf_set_byte(b, dst + n, 0) : 0;

// Use OFF_SCR + 72 (pos), +80 (dir_off), +88 (mlen), +96 (ok), +104 (fl), +112 (done)
fn verify_one_line(b:int) -> int =
  let pos = rd64(b, 38176 + 72) in
  let mlen = rd64(b, 38176 + 88) in
  let dir_off = rd64(b, 38176 + 80) in
  pos >= mlen ? wr64(b, 38176 + 112, 1) : (
    let _f0 = wr64(b, 38176 + 48, mlen) + wr64(b, 38176 + 56, pos) + wr64(b, 38176 + 64, 0) in
    let _f1 = _f0 != 999999999 ? iterate(step_find_nl, 512, b) : 0 in
    let nl = _f1 != 999999999 ? rd64(b, 38176 + 56) : pos in
    let line_ok = (nl - pos >= 67 && buf_byte(b, 65536 + pos + 64) == 32 && buf_byte(b, 65536 + pos + 65) == 32) ? 1 : 0 in
    let _hv = line_ok == 0 ? 0 : (
      let _ce = copy_mbuf_slice(b, 36352, pos, 64) in
      let nlen = (nl - pos - 66) > 255 ? 255 : (nl - pos - 66) in
      let _cn = _ce != 999999999 ? copy_mbuf_slice(b, 36512, pos + 66, nlen) : 0 in
      let _jf = _cn != 999999999 ? join_path(b, 35840, dir_off, 36512) : 0 in
      let hrc = _jf != 999999999 ? hash_file_nofollow(b, 35840, 36432) : (0 - 1) in
      let matched = (hrc == 0 && s_eq(b, 36352, 36432) == 1) ? 1 : 0 in
      let _tp = matched == 0 ? (
        put_s(b, 95) + put_s(b, dir_off) + put_s(b, 149) + put_s(b, 36512) + put_s(b, 147)
      ) : 0 in
      _tp != 999999999 ? (
        wr64(b, 38176 + 96, rd64(b, 38176 + 96) + matched) +
        wr64(b, 38176 + 104, rd64(b, 38176 + 104) + (1 - matched))
      ) : 0
    ) in
    _hv != 999999999 ? wr64(b, 38176 + 72, nl + 1) : 0
  );

fn step_verify_lines(b:int, i:int) -> int =
  let _r = rd64(b, 38176 + 112) != 0 ? 0 : verify_one_line(b) in
  _r != 999999999 ? b : b;

fn verify_manifest_dir(b:int, dir_off:int) -> int =
  let _j = join_path(b, 35328, dir_off, 30) in
  let fd = _j != 999999999 ? fx_open_ro_nf(b + 35328) : (0 - 1) in
  fd < 0 ? (
    let _p = put_s(b, 61) + put_s(b, dir_off) + put_s(b, 147) in
    let _f = _p != 999999999 ? wr64(b, 38112 + 40, rd64(b, 38112 + 40) + 1) : 0 in
    _f != 999999999 ? 2 : 2
  ) : (
    let _z = wr64(b, 38176 + 32, fd) + wr64(b, 38176 + 16, 0) + wr64(b, 38176 + 24, 0) in
    let _rm = _z != 999999999 ? iterate(step_read_mbuf, 64, b) : 0 in
    let mlen = _rm != 999999999 ? rd64(b, 38176 + 24) : 0 in
    let _c = _rm != 999999999 ? fx_close(fd) : 0 in
    let _zb = _c != 999999999 ? buf_set_byte(b, 65536 + mlen, 0) : 0 in
    let _sv = _zb != 999999999 ? (
      wr64(b, 38176 + 72, 0) +
      wr64(b, 38176 + 80, dir_off) +
      wr64(b, 38176 + 88, mlen) +
      wr64(b, 38176 + 96, 0) +
      wr64(b, 38176 + 104, 0) +
      wr64(b, 38176 + 112, 0)
    ) : 0 in
    let _vl = _sv != 999999999 ? iterate(step_verify_lines, 512, b) : 0 in
    let ok = _vl != 999999999 ? rd64(b, 38176 + 96) : 0 in
    let fl = _vl != 999999999 ? rd64(b, 38176 + 104) : 1 in
    let _ac = wr64(b, 38112 + 32, rd64(b, 38112 + 32) + ok) +
              wr64(b, 38112 + 40, rd64(b, 38112 + 40) + fl) in
    let _pr = _ac != 999999999 ? (
      put_s(b, 112) + put_s(b, dir_off) +
      put_s(b, 135) + put_u64(b, ok) +
      put_s(b, 140) + put_u64(b, fl) +
      put_s(b, 147)
    ) : 0 in
    _pr != 999999999 ? ((fl == 0 && ok > 0) ? 0 : 1) : 1
  );

fn verify_one_manifest(b:int, rel_off:int) -> int =
  let _j = join_path(b, 34304, 33792, rel_off) in
  let mrc = _j != 999999999 ? verify_manifest_dir(b, 34304) : 2 in
  mrc == 0 ? wr64(b, 38112 + 16, rd64(b, 38112 + 16) + 1) : (
    let _f = wr64(b, 38112 + 24, rd64(b, 38112 + 24) + 1) in
    let cur_w = _f != 999999999 ? rd64(b, 38112 + 48) : 0 in
    (mrc == 2 || cur_w == 0) ? wr64(b, 38112 + 48, mrc) : 0
  );

// --- Suite runner ---
fn child_exec(b:int, dir_off:int, bin_off:int, arg1_off:int) -> int =
  let cr = fx_chdir(b + dir_off) in
  cr != 0 ? fx_exit(125) : (
    let dn = fx_open_wo(b + 20) in
    let _d1 = dn >= 0 ? (fx_dup2(dn, 1) + fx_dup2(dn, 2) + fx_close(dn)) : 0 in
    let _a0 = _d1 != 999999999 ? wr64(b, 36992 + 0, b + bin_off) : 0 in
    let _a1 = _a0 != 999999999 ? wr64(b, 36992 + 8, arg1_off >= 0 ? (b + arg1_off) : 0) : 0 in
    let _a2 = _a1 != 999999999 ? wr64(b, 36992 + 16, 0) : 0 in
    let _e0 = _a2 != 999999999 ? wr64(b, 37024 + 0, 0) : 0 in
    let _ex = _e0 != 999999999 ? fx_execve(b + bin_off, b + 36992, b + 37024) : 0 in
    _ex != 999999999 ? fx_exit(124) : fx_exit(124)
  );

fn record_suite(b:int, name_off:int, rc:int, ms:int) -> int =
  let _cnt = rc == 0 ? wr64(b, 38112 + 0, rd64(b, 38112 + 0) + 1) : wr64(b, 38112 + 8, rd64(b, 38112 + 8) + 1) in
  let _p1 = _cnt != 999999999 ? put_s(b, rc == 0 ? 151 : 157) : 0 in
  let _p2 = _p1 != 999999999 ? put_s(b, name_off) : 0 in
  let _p3 = _p2 != 999999999 ? put_s(b, 163) : 0 in
  let _p4 = _p3 != 999999999 ? put_u64(b, rc) : 0 in
  let _p5 = _p4 != 999999999 ? put_s(b, 168) : 0 in
  let _p6 = _p5 != 999999999 ? put_u64(b, ms) : 0 in
  _p6 != 999999999 ? put_s(b, 147) : 0;

fn run_one_suite(b:int, name_off:int, cwd_rel_off:int, bin_off:int, bin2_off:int, arg1_off:int) -> int =
  let _j1 = join_path(b, 34304, 33792, cwd_rel_off) in
  let _j2 = _j1 != 999999999 ? join_path(b, 34816, 34304, bin2_off) : 0 in
  let probe = _j2 != 999999999 ? fx_open_ro_nf(b + 34816) : (0 - 1) in
  probe < 0 ? record_suite(b, name_off, 126, 0) : (
    let _zs = zero_range(b, 36832, 144) in
    let fst = _zs != 999999999 ? fx_fstat(probe, b + 36832) : (0 - 1) in
    let mode = fst == 0 ? rd32(b, 36832 + 24) : 0 in
    let _cp = fx_close(probe) in
    (fst != 0 || (mode & 61440) != 32768) ? (
      _cp != 999999999 ? record_suite(b, name_off, 126, 0) : 0
    ) : (
      let t0 = _cp != 999999999 ? now_us(b, 36768) : 0 in
      let pid = t0 != 999999999 ? fx_fork() : (0 - 1) in
      pid < 0 ? record_suite(b, name_off, 127, 0) : (
        pid == 0 ? child_exec(b, 34304, bin_off, arg1_off) : (
          let _zw = wr64(b, 36976, 0) in
          let wr = _zw != 999999999 ? fx_wait4(pid, b + 36976) : (0 - 1) in
          let t1 = wr != 999999999 ? now_us(b, 36784) : 0 in
          let ms = t1 >= t0 ? ((t1 - t0) / 1000) : 0 in
          let st = rd32(b, 36976) in
          let rc = wr < 0 ? 123 : ((st & 127) != 0 ? (128 + (st & 127)) : ((st >> 8) & 255)) in
          record_suite(b, name_off, rc, ms)
        )
      )
    )
  );

fn run_suites_0_15(b:int) -> int =
  let r0 = run_one_suite(b, 316, 333, 362, 389, 18) in
  let r1 = r0 != 999999999 ? run_one_suite(b, 414, 430, 458, 483, 506) : 0 in
  let r2 = r1 != 999999999 ? run_one_suite(b, 517, 529, 565, 586, 506) : 0 in
  let r3 = r2 != 999999999 ? run_one_suite(b, 605, 625, 657, 686, 506) : 0 in
  let r4 = r3 != 999999999 ? run_one_suite(b, 713, 728, 755, 779, 506) : 0 in
  let r5 = r4 != 999999999 ? run_one_suite(b, 801, 812, 835, 852, 506) : 0 in
  let r6 = r5 != 999999999 ? run_one_suite(b, 867, 897, 944, 974, 506) : 0 in
  let r7 = r6 != 999999999 ? run_one_suite(b, 1002, 1023, 1056, 1083, 506) : 0 in
  let r8 = r7 != 999999999 ? run_one_suite(b, 1108, 1023, 1131, 1160, 506) : 0 in
  let r9 = r8 != 999999999 ? run_one_suite(b, 1187, 1023, 1213, 1245, 506) : 0 in
  let r10 = r9 != 999999999 ? run_one_suite(b, 1275, 1294, 1325, 1361, -1) : 0 in
  let r11 = r10 != 999999999 ? run_one_suite(b, 1395, 1414, 1445, 1481, -1) : 0 in
  let r12 = r11 != 999999999 ? run_one_suite(b, 1515, 1534, 1565, 1601, -1) : 0 in
  let r13 = r12 != 999999999 ? run_one_suite(b, 1635, 1650, 1682, 1704, -1) : 0 in
  let r14 = r13 != 999999999 ? run_one_suite(b, 1724, 1735, 1768, 1799, 18) : 0 in
  let r15 = r14 != 999999999 ? run_one_suite(b, 1828, 1854, 1892, 1925, -1) : 0 in
  r15 != 999999999 ? 0 : 0;

fn run_suites_16_31(b:int) -> int =
  let r0 = run_one_suite(b, 1956, 1980, 2016, 2050, 506) in
  let r1 = r0 != 999999999 ? run_one_suite(b, 2082, 2103, 2136, 2167, 506) : 0 in
  let r2 = r1 != 999999999 ? run_one_suite(b, 2196, 2221, 2258, 2293, 506) : 0 in
  let r3 = r2 != 999999999 ? run_one_suite(b, 2326, 2347, 2380, 2399, 506) : 0 in
  let r4 = r3 != 999999999 ? run_one_suite(b, 2416, 2439, 2479, 2516, 506) : 0 in
  let r5 = r4 != 999999999 ? run_one_suite(b, 2551, 2574, 2614, 2651, 506) : 0 in
  let r6 = r5 != 999999999 ? run_one_suite(b, 2686, 2715, 2761, 2800, 506) : 0 in
  let r7 = r6 != 999999999 ? run_one_suite(b, 2837, 2866, 2912, 2948, 506) : 0 in
  let r8 = r7 != 999999999 ? run_one_suite(b, 2982, 3005, 3045, 3075, 506) : 0 in
  let r9 = r8 != 999999999 ? run_one_suite(b, 3103, 3131, 3176, 3211, 506) : 0 in
  let r10 = r9 != 999999999 ? run_one_suite(b, 3244, 3264, 3301, 3328, 506) : 0 in
  let r11 = r10 != 999999999 ? run_one_suite(b, 3353, 3377, 3418, 3449, 506) : 0 in
  let r12 = r11 != 999999999 ? run_one_suite(b, 3478, 3495, 3524, 3547, 506) : 0 in
  let r13 = r12 != 999999999 ? run_one_suite(b, 3568, 3585, 3619, 3643, -1) : 0 in
  let r14 = r13 != 999999999 ? run_one_suite(b, 3665, 3671, 3694, 3729, -1) : 0 in
  let r15 = r14 != 999999999 ? run_one_suite(b, 3762, 3778, 3811, 3843, -1) : 0 in
  r15 != 999999999 ? 0 : 0;

fn run_suites_32_42(b:int) -> int =
  let r0 = run_one_suite(b, 3873, 3899, 3942, 3979, -1) in
  let r1 = r0 != 999999999 ? run_one_suite(b, 4014, 4034, 4071, 4105, 506) : 0 in
  let r2 = r1 != 999999999 ? run_one_suite(b, 4137, 4157, 4194, 4228, 506) : 0 in
  let r3 = r2 != 999999999 ? run_one_suite(b, 4260, 4280, 4317, 4351, 506) : 0 in
  let r4 = r3 != 999999999 ? run_one_suite(b, 4383, 4403, 4440, 4474, 506) : 0 in
  let r5 = r4 != 999999999 ? run_one_suite(b, 4506, 4526, 4563, 4597, 506) : 0 in
  let r6 = r5 != 999999999 ? run_one_suite(b, 4629, 4654, 4696, 4735, 506) : 0 in
  let r7 = r6 != 999999999 ? run_one_suite(b, 4772, 4802, 4844, 4871, 506) : 0 in
  let r8 = r7 != 999999999 ? run_one_suite(b, 4896, 4920, 4956, 4984, 506) : 0 in
  let r9 = r8 != 999999999 ? run_one_suite(b, 5010, 5027, 5056, 5084, -1) : 0 in
  let r10 = r9 != 999999999 ? run_one_suite(b, 5110, 5128, 5158, 5191, 506) : 0 in
  r10 != 999999999 ? 0 : 0;

fn verify_manifests_0_9(b:int) -> int =
  let r0 = verify_one_manifest(b, 5222) in
  let r1 = r0 != 999999999 ? verify_one_manifest(b, 5248) : 0 in
  let r2 = r1 != 999999999 ? verify_one_manifest(b, 5282) : 0 in
  let r3 = r2 != 999999999 ? verify_one_manifest(b, 5309) : 0 in
  let r4 = r3 != 999999999 ? verify_one_manifest(b, 5326) : 0 in
  let r5 = r4 != 999999999 ? verify_one_manifest(b, 5359) : 0 in
  let r6 = r5 != 999999999 ? verify_one_manifest(b, 5391) : 0 in
  let r7 = r6 != 999999999 ? verify_one_manifest(b, 5426) : 0 in
  let r8 = r7 != 999999999 ? verify_one_manifest(b, 5465) : 0 in
  let r9 = r8 != 999999999 ? verify_one_manifest(b, 5504) : 0 in
  r9 != 999999999 ? 0 : 0;

fn verify_manifests_10_18(b:int) -> int =
  let r0 = verify_one_manifest(b, 5539) in
  let r1 = r0 != 999999999 ? verify_one_manifest(b, 5573) : 0 in
  let r2 = r1 != 999999999 ? verify_one_manifest(b, 4802) : 0 in
  let r3 = r2 != 999999999 ? verify_one_manifest(b, 5607) : 0 in
  let r4 = r3 != 999999999 ? verify_one_manifest(b, 4920) : 0 in
  let r5 = r4 != 999999999 ? verify_one_manifest(b, 5649) : 0 in
  let r6 = r5 != 999999999 ? verify_one_manifest(b, 5027) : 0 in
  let r7 = r6 != 999999999 ? verify_one_manifest(b, 5670) : 0 in
  let r8 = r7 != 999999999 ? verify_one_manifest(b, 5128) : 0 in
  r8 != 999999999 ? 0 : 0;

fn init_pool_0(b:int) -> int =
  wr64(b, 0, 8747795266263199021) + wr64(b, 8, 8315164890018966829) + wr64(b, 16, 8531335222152527988) + wr64(b, 24, 5211509659473899055) + wr64(b, 32, 6002547694234841665) + wr64(b, 40, 5714877021512942848) + wr64(b, 48, 5928239323057250132) + wr64(b, 56, 5638872871012680019) + wr64(b, 64, 4703551676614002249) + wr64(b, 72, 7598543892943752265) + wr64(b, 80, 8751443446010439534) + wr64(b, 88, 5548470386706443373) + wr64(b, 96, 6869206888643907137) + wr64(b, 104, 9097656908202324) + wr64(b, 112, 6076276490432823629) + wr64(b, 120, 4992598942643738207) + wr64(b, 128, 2305910570817429572) + wr64(b, 136, 7593462734352378735) + wr64(b, 144, 5764659200248528236) + wr64(b, 152, 5278577204611208001) + wr64(b, 160, 17279315393650764) + wr64(b, 168, 6868911923026685216) + wr64(b, 176, 6864687913033616981) + wr64(b, 184, 5142919757201359181) + wr64(b, 192, 8388364918277362753) + wr64(b, 200, 4428009720969655141) + wr64(b, 208, 8315180283300356096) + wr64(b, 216, 2305910545047447135) + wr64(b, 224, 2305910544914476916) + wr64(b, 232, 8391162021251277165) + wr64(b, 240, 17296912972537715) + wr64(b, 248, 8315164890018966816) + wr64(b, 256, 4426028400848630644) + wr64(b, 264, 6877952572224053248) + wr64(b, 272, 7811887316279847791) + wr64(b, 280, 4426028400848630629) + wr64(b, 288, 7881137085669122048) + wr64(b, 296, 3761405300624604531) + wr64(b, 304, 7161393255856682549) + wr64(b, 312, 8391162079618688356) + wr64(b, 320, 7599368522239716723) + wr64(b, 328, 8389758606377054831) + wr64(b, 336, 7957695015158966117) + wr64(b, 344, 7074437533658346543) + wr64(b, 352, 7021797267772368997) + wr64(b, 360, 7088511225514819692) + wr64(b, 368, 8314046643878062181) + wr64(b, 376, 7310575191740015988) + wr64(b, 384, 6877954307340920110) + wr64(b, 392, 7020372356185482594) + wr64(b, 400, 8386097640779379827) + wr64(b, 408, 7596447111372418661) + wr64(b, 416, 3271131134107149686) + wr64(b, 424, 7955890716711089505) + wr64(b, 432, 8028075772644648308) + wr64(b, 440, 7939113277373296494) + wr64(b, 448, 7594323931887395951) + wr64(b, 456, 7809087165894099060) + wr64(b, 464, 7306087015339357801) + wr64(b, 472, 7290892842765214047) + wr64(b, 480, 7596551620721141356) + wr64(b, 488, 6874010836006823286) + wr64(b, 496, 7810700206263268705) + wr64(b, 504, 7380385434706968678) + wr64(b, 512, 3274800827284546932) + wr64(b, 520, 7521983764486121828) + wr64(b, 528, 7021788454466775296) + wr64(b, 536, 8386105131135887732) + wr64(b, 544, 8389772289086158441) + wr64(b, 552, 8102936033548922217) + wr64(b, 560, 7435212089098204257) + wr64(b, 568, 8316288548020838259) + wr64(b, 576, 7810700154624041328) + wr64(b, 584, 6877680937185247334) + wr64(b, 592, 7521983764486121828) + wr64(b, 600, 8031718037854643502) + wr64(b, 608, 8371468707141285228) + wr64(b, 616, 8390891584508289394) + wr64(b, 624, 7021788454466775296) + wr64(b, 632, 8031718239852521844) + wr64(b, 640, 8371468707141285228) + wr64(b, 648, 8390891584508289394) + wr64(b, 656, 8531330018380295680) + wr64(b, 664, 6876556179757427823) + wr64(b, 672, 8245933083814097524) + wr64(b, 680, 8315615676868144756) + wr64(b, 688, 7598827579867817311) + wr64(b, 696, 8317692706006462063) + wr64(b, 704, 7380385139549958000) + wr64(b, 712, 7598827579867817216) + wr64(b, 720, 28554795378634351) + wr64(b, 728, 8386109769549901417) + wr64(b, 736, 7813594055470641001) + wr64(b, 744, 8026308913243190389) + wr64(b, 752, 6877954508257781106) + wr64(b, 760, 8028075858443859557) + wr64(b, 768, 7290876388928872302) + wr64(b, 776, 8531330018377229932) + wr64(b, 784, 6876556179757427823) + wr64(b, 792, 7380385139298299747) + wr64(b, 800, 7596555718126956544) + wr64(b, 808, 7310589492387342125) + wr64(b, 816, 3417791665935577703) + wr64(b, 824, 3272265777480690544) + wr64(b, 832, 6877954508257784679) + wr64(b, 840, 3344323372357479280) + wr64(b, 848, 8097317541260979301) + wr64(b, 856, 7290880761003992939) + wr64(b, 864, 7002362338837816940) + wr64(b, 872, 3275087134099267940) + wr64(b, 880, 8803801051508798579) + wr64(b, 888, 7161402270812172901) + buf_set_byte(b, 896, 0) + buf_set_byte(b, 897, 105) + buf_set_byte(b, 898, 110) + buf_set_byte(b, 899, 116);

fn init_pool_1(b:int) -> int =
  wr64(b, 900, 7957695015158966117) + wr64(b, 908, 7017840966919942959) + wr64(b, 916, 8391100504585106544) + wr64(b, 924, 8243129028314754148) + wr64(b, 932, 7435270784138620271) + wr64(b, 940, 8246987217267160161) + wr64(b, 948, 7310591658727399267) + wr64(b, 956, 7310584048296883058) + wr64(b, 964, 7810700142023108447) + wr64(b, 972, 7233167357260267622) + wr64(b, 980, 8313490372314820705) + wr64(b, 988, 8386097640562256245) + wr64(b, 996, 8243558082830216805) + wr64(b, 1004, 3275349929977865573) + wr64(b, 1012, 7598819921986678633) + wr64(b, 1020, 7450489176111211885) + wr64(b, 1028, 7435282934601638258) + wr64(b, 1036, 8386098757403764082) + wr64(b, 1044, 8389772289086810413) + wr64(b, 1052, 8243609517546630505) + wr64(b, 1060, 6878229631874262373) + wr64(b, 1068, 7598819921989955433) + wr64(b, 1076, 7422044801646617965) + wr64(b, 1084, 8386098757403764082) + wr64(b, 1092, 8389772289925671263) + wr64(b, 1100, 28829629450382697) + wr64(b, 1108, 7018969345055617639) + wr64(b, 1116, 7164771184035638644) + wr64(b, 1124, 3314760867914132837) + wr64(b, 1132, 7521977184411608879) + wr64(b, 1140, 7953759815881159777) + wr64(b, 1148, 3343204121126593891) + wr64(b, 1156, 7306371757192408165) + wr64(b, 1164, 7594862775061996398) + wr64(b, 1172, 8026363849968869742) + wr64(b, 1180, 7422044801646617970) + wr64(b, 1188, 8386098757403764082) + wr64(b, 1196, 8391184067201430317) + wr64(b, 1204, 7310027616930721125) + wr64(b, 1212, 7954875858851671552) + wr64(b, 1220, 7094703641803712611) + wr64(b, 1228, 6877961338437728627) + wr64(b, 1236, 7380385139298299747) + wr64(b, 1244, 7521977184411608832) + wr64(b, 1252, 8751446757497336929) + wr64(b, 1260, 8026363910265599091) + wr64(b, 1268, 7422044801646617970) + wr64(b, 1276, 8386098757403764082) + wr64(b, 1284, 7311138209573857581) + wr64(b, 1292, 8243669193667969073) + wr64(b, 1300, 8243609794287072353) + wr64(b, 1308, 3275349929977865573) + wr64(b, 1316, 3559381241489616745) + wr64(b, 1324, 7954875858851671552) + wr64(b, 1332, 6876831014713387107) + wr64(b, 1340, 8463212790519587191) + wr64(b, 1348, 7310575191739167849) + wr64(b, 1356, 7310018396591777070) + wr64(b, 1364, 7592915458481942117) + wr64(b, 1372, 6859375266577735535) + wr64(b, 1380, 7018683433629611379) + wr64(b, 1388, 7422044801646617972) + wr64(b, 1396, 8386098757403764082) + wr64(b, 1404, 7311138209573857581) + wr64(b, 1412, 8243669193667969074) + wr64(b, 1420, 8243609794287072353) + wr64(b, 1428, 3275349929977865573) + wr64(b, 1436, 3631438835527544681) + wr64(b, 1444, 7954875858851671552) + wr64(b, 1452, 6876831014713387107) + wr64(b, 1460, 8463212794814554487) + wr64(b, 1468, 7310575191739167849) + wr64(b, 1476, 7310018396591777070) + wr64(b, 1484, 7592915458481942117) + wr64(b, 1492, 6859656741554446191) + wr64(b, 1500, 7018683433629611379) + wr64(b, 1508, 7422044801646617972) + wr64(b, 1516, 8386098757403764082) + wr64(b, 1524, 7311138209573857581) + wr64(b, 1532, 8243669193667969075) + wr64(b, 1540, 8243609794287072353) + wr64(b, 1548, 3275349929977865573) + wr64(b, 1556, 3703496429565472617) + wr64(b, 1564, 7954875858851671552) + wr64(b, 1572, 6876831014713387107) + wr64(b, 1580, 8463212799109521783) + wr64(b, 1588, 7310575191739167849) + wr64(b, 1596, 7310018396591777070) + wr64(b, 1604, 7592915458481942117) + wr64(b, 1612, 6859938216531156847) + wr64(b, 1620, 7018683433629611379) + wr64(b, 1628, 7494102395684545908) + wr64(b, 1636, 8030592660977775732) + wr64(b, 1644, 7955890643579530285) + wr64(b, 1652, 8028075772644648308) + wr64(b, 1660, 8803816492050689902) + wr64(b, 1668, 7161402270812172901) + wr64(b, 1676, 3399655204455540527) + wr64(b, 1684, 7599106800003347560) + wr64(b, 1692, 3343206260087416180) + wr64(b, 1700, 8103229619578498149) + wr64(b, 1708, 7448783859354006367) + wr64(b, 1716, 28829629450384481) + wr64(b, 1724, 7002364554880770414) + wr64(b, 1732, 7450489176111214704) + wr64(b, 1740, 7939686092867133810) + wr64(b, 1748, 8097803518790431841) + wr64(b, 1756, 7795009067167657840) + wr64(b, 1764, 7020600743738696297) + wr64(b, 1772, 8102082791991568756) + wr64(b, 1780, 8315164890018966879) + wr64(b, 1788, 7290876397284188020) + buf_set_byte(b, 1796, 108) + buf_set_byte(b, 1797, 102) + buf_set_byte(b, 1798, 0) + buf_set_byte(b, 1799, 110);

fn init_pool_2(b:int) -> int =
  wr64(b, 1800, 8097858494371820641) + wr64(b, 1808, 7306643368257085296) + wr64(b, 1816, 3343206260087420019) + wr64(b, 1824, 7598805596361878629) + wr64(b, 1832, 7738140083767567734) + wr64(b, 1840, 8030592660977971813) + wr64(b, 1848, 7955890643579530285) + wr64(b, 1856, 8028075772644648308) + wr64(b, 1864, 7311146993654312814) + wr64(b, 1872, 8243112767618835245) + wr64(b, 1880, 7795009067167657331) + wr64(b, 1888, 7020600743738696297) + wr64(b, 1896, 7307199656783931764) + wr64(b, 1904, 8463213074204420963) + wr64(b, 1912, 7310575191739167849) + wr64(b, 1920, 8386104929138009390) + wr64(b, 1928, 7162245558414177897) + wr64(b, 1936, 7599106800053544299) + wr64(b, 1944, 3343206260087416180) + wr64(b, 1952, 7598805596361878629) + wr64(b, 1960, 8390339637988386166) + wr64(b, 1968, 7795009067167657327) + wr64(b, 1976, 7310589492386292329) + wr64(b, 1984, 3417791665935577703) + wr64(b, 1992, 7146479742956626286) + wr64(b, 2000, 7312206901707569522) + wr64(b, 2008, 27974227620360050) + wr64(b, 2016, 7311146993654312750) + wr64(b, 2024, 6876843182440735583) + wr64(b, 2032, 8386654075301556067) + wr64(b, 2040, 7810700142023108447) + wr64(b, 2048, 7311146993654300774) + wr64(b, 2056, 6876843182440735583) + wr64(b, 2064, 8386654075301556067) + wr64(b, 2072, 7810700142023108447) + wr64(b, 2080, 7311146993654300774) + wr64(b, 2088, 8243129028600292397) + wr64(b, 2096, 7566156648309075311) + wr64(b, 2104, 7598805615269737582) + wr64(b, 2112, 8532478930839367279) + wr64(b, 2120, 7312206918785969509) + wr64(b, 2128, 27974227620360050) + wr64(b, 2136, 7311146993654312750) + wr64(b, 2144, 7957688328196613215) + wr64(b, 2152, 7018683497768383092) + wr64(b, 2160, 7926447959912113524) + wr64(b, 2168, 7954587731226096737) + wr64(b, 2176, 7021802786688032627) + wr64(b, 2184, 3343206260087420003) + wr64(b, 2192, 7598805596361878629) + wr64(b, 2200, 7021797314963268982) + wr64(b, 2208, 3273961234288698727) + wr64(b, 2216, 8389758606226123116) + wr64(b, 2224, 7957695015158966117) + wr64(b, 2232, 3271150899650719279) + wr64(b, 2240, 3271134372583928947) + wr64(b, 2248, 7091318030670652794) + wr64(b, 2256, 7598805597146710115) + wr64(b, 2264, 7021797314966545782) + wr64(b, 2272, 8247338242309842279) + wr64(b, 2280, 7310575191740146529) + wr64(b, 2288, 8386104929138009390) + wr64(b, 2296, 8245937481609213545) + wr64(b, 2304, 8389765628430739297) + wr64(b, 2312, 8386097640812798322) + wr64(b, 2320, 7020549309022416485) + wr64(b, 2328, 8098436596685498740) + wr64(b, 2336, 7596496628151056941) + wr64(b, 2344, 7450489176111211362) + wr64(b, 2352, 7939686092867133810) + wr64(b, 2360, 7164432496017896545) + wr64(b, 2368, 7795009067167657328) + wr64(b, 2376, 8315667111584424553) + wr64(b, 2384, 7238537140087516461) + wr64(b, 2392, 7422044801646620521) + wr64(b, 2400, 8391100491449052531) + wr64(b, 2408, 28829629451037028) + wr64(b, 2416, 8227343653525545326) + wr64(b, 2424, 7146479704301923957) + wr64(b, 2432, 7566158916253609836) + wr64(b, 2440, 7598805615269737582) + wr64(b, 2448, 8532478930839367279) + wr64(b, 2456, 7883960640454405477) + wr64(b, 2464, 8247625214995934565) + wr64(b, 2472, 3314760876269449061) + wr64(b, 2480, 7598805597956564783) + wr64(b, 2488, 7598819921989952886) + wr64(b, 2496, 8463230636073641325) + wr64(b, 2504, 3343206260087416178) + wr64(b, 2512, 7953202353185123429) + wr64(b, 2520, 8462931539165541473) + wr64(b, 2528, 7810191068022535278) + wr64(b, 2536, 7018683433596842863) + wr64(b, 2544, 7926447959912113524) + wr64(b, 2552, 8462876563584152673) + wr64(b, 2560, 7954814230470423662) + wr64(b, 2568, 7955890712349665639) + wr64(b, 2576, 8028075772644648308) + wr64(b, 2584, 7311146993654312814) + wr64(b, 2592, 7308613719082496557) + wr64(b, 2600, 8315173685995398445) + wr64(b, 2608, 3399655204455540527) + wr64(b, 2616, 8532478930842514279) + wr64(b, 2624, 7883960640454418277) + wr64(b, 2632, 7308895138223578981) + wr64(b, 2640, 7290876397284188019) + wr64(b, 2648, 7020653818371139180) + wr64(b, 2656, 7959393670496938356) + wr64(b, 2664, 7453005893742717300) + wr64(b, 2672, 8386097640796155497) + wr64(b, 2680, 7020549309022416485) + wr64(b, 2688, 7959393455748573556) + buf_set_byte(b, 2696, 116) + buf_set_byte(b, 2697, 105) + buf_set_byte(b, 2698, 109) + buf_set_byte(b, 2699, 101);

fn init_pool_3(b:int) -> int =
  wr64(b, 2700, 8315173685995398445) + wr64(b, 2708, 7566102849699016749) + wr64(b, 2716, 7598805615269737582) + wr64(b, 2724, 8532478930839367279) + wr64(b, 2732, 7883960640454405477) + wr64(b, 2740, 7308895138223566181) + wr64(b, 2748, 3400908703227981171) + wr64(b, 2756, 7435212089048981863) + wr64(b, 2764, 7311146993654325107) + wr64(b, 2772, 7308613719082496607) + wr64(b, 2780, 8315173685995398495) + wr64(b, 2788, 3343206260087404895) + wr64(b, 2796, 7953202353185123429) + wr64(b, 2804, 8462931539165541473) + wr64(b, 2812, 7954869206051812462) + wr64(b, 2820, 6861620456503273831) + wr64(b, 2828, 7380385139298427239) + wr64(b, 2836, 3271150899650719232) + wr64(b, 2844, 3271141004046923122) + wr64(b, 2852, 3275072878917676645) + wr64(b, 2860, 7955890708054307951) + wr64(b, 2868, 8028075772644648308) + wr64(b, 2876, 7311146993654312814) + wr64(b, 2884, 7308613719082496557) + wr64(b, 2892, 8315173685995398445) + wr64(b, 2900, 7435287289681702701) + wr64(b, 2908, 8315667111584560225) + wr64(b, 2916, 6874030601547116127) + wr64(b, 2924, 6874020705943319922) + wr64(b, 2932, 7448730794864700513) + wr64(b, 2940, 28829629450384481) + wr64(b, 2948, 8532478930842514279) + wr64(b, 2956, 7883960640454418277) + wr64(b, 2964, 3832949677148430181) + wr64(b, 2972, 7810700142023108447) + wr64(b, 2980, 7311146993654300774) + wr64(b, 2988, 8803799990787401005) + wr64(b, 2996, 7161402270812172901) + wr64(b, 3004, 7021788454466775296) + wr64(b, 3012, 8386105131135887732) + wr64(b, 3020, 8247349193570874985) + wr64(b, 3028, 7795009067167657313) + wr64(b, 3036, 7310575190933725801) + wr64(b, 3044, 8532478930839350784) + wr64(b, 3052, 6872900350905769829) + wr64(b, 3060, 7018683433629611379) + wr64(b, 3068, 7926447959912113524) + wr64(b, 3076, 8675445146582086753) + wr64(b, 3084, 8388364919336170100) + wr64(b, 3092, 7290876397284188005) + wr64(b, 3100, 8532478930836285036) + wr64(b, 3108, 8320808653258173797) + wr64(b, 3116, 8243129028600227188) + wr64(b, 3124, 7566156648309075311) + wr64(b, 3132, 7598805615269737582) + wr64(b, 3140, 8532478930839367279) + wr64(b, 3148, 8320808653258173797) + wr64(b, 3156, 8243129028600227188) + wr64(b, 3164, 7435270784138620271) + wr64(b, 3172, 7020600743738831969) + wr64(b, 3180, 7094703641553430900) + wr64(b, 3188, 6877961338437728627) + wr64(b, 3196, 7018683433629611379) + wr64(b, 3204, 7926447959912113524) + wr64(b, 3212, 8463213014142252129) + wr64(b, 3220, 8317415637651125090) + wr64(b, 3228, 7448783859354006367) + wr64(b, 3236, 28829629450384481) + wr64(b, 3244, 7018969345055617639) + wr64(b, 3252, 7795009067167657332) + wr64(b, 3260, 7310589492386292329) + wr64(b, 3268, 3417791665935577703) + wr64(b, 3276, 7018969345055617639) + wr64(b, 3284, 7795009067167657332) + wr64(b, 3292, 7310575190933725801) + wr64(b, 3300, 7954875858851671552) + wr64(b, 3308, 7599106800069208163) + wr64(b, 3316, 3343206260087416180) + wr64(b, 3324, 7306371757192408165) + wr64(b, 3332, 8463213078214370158) + wr64(b, 3340, 7310575191739167849) + wr64(b, 3348, 7310018396591777070) + wr64(b, 3356, 7867072085798121061) + wr64(b, 3364, 3273961234288702314) + wr64(b, 3372, 8389758606226123116) + wr64(b, 3380, 7957695015158966117) + wr64(b, 3388, 7521977184411608879) + wr64(b, 3396, 8803819747514610785) + wr64(b, 3404, 7161402270812172901) + wr64(b, 3412, 3399655204455540527) + wr64(b, 3420, 7018969345055617639) + wr64(b, 3428, 8463213074070724468) + wr64(b, 3436, 7310575191739167849) + wr64(b, 3444, 7310018396591777070) + wr64(b, 3452, 7881145834633653861) + wr64(b, 3460, 7310584048296883050) + wr64(b, 3468, 7810700142023108447) + wr64(b, 3476, 7312206850134573158) + wr64(b, 3484, 7018628518173831026) + wr64(b, 3492, 7450489176111211892) + wr64(b, 3500, 8299974063056773490) + wr64(b, 3508, 3273961234288698226) + wr64(b, 3516, 28556934339457908) + wr64(b, 3524, 7312261825715973934) + wr64(b, 3532, 7018683493758496626) + wr64(b, 3540, 8286735930101753204) + wr64(b, 3548, 6876840936188371826) + wr64(b, 3556, 3343206260087419764) + wr64(b, 3564, 8026385911554403429) + wr64(b, 3572, 3273961234288698724) + wr64(b, 3580, 8389758606226123116) + wr64(b, 3588, 7957695015158966117) + buf_set_byte(b, 3596, 47) + buf_set_byte(b, 3597, 118) + buf_set_byte(b, 3598, 115) + buf_set_byte(b, 3599, 99);

fn init_pool_4(b:int) -> int =
  wr64(b, 3600, 8030592660977050735) + wr64(b, 3608, 7018630648179551277) + wr64(b, 3616, 7166201377083909492) + wr64(b, 3624, 8388364919336428655) + wr64(b, 3632, 7290876397284188005) + wr64(b, 3640, 7237112473759802988) + wr64(b, 3648, 6874028402541813605) + wr64(b, 3656, 7380385139298427239) + wr64(b, 3664, 7566168803285495040) + wr64(b, 3672, 7598805615269737582) + wr64(b, 3680, 7957990805458611823) + wr64(b, 3688, 3399655204455540527) + wr64(b, 3696, 7955995144664545645) + wr64(b, 3704, 8028075772644648308) + wr64(b, 3712, 6874028402541813614) + wr64(b, 3720, 7380385139298427239) + wr64(b, 3728, 7592908926073007360) + wr64(b, 3736, 7598805615269737582) + wr64(b, 3744, 7310584048296881775) + wr64(b, 3752, 7810700142023108447) + wr64(b, 3760, 7305798909051207782) + wr64(b, 3768, 8243108361132928301) + wr64(b, 3776, 8243669193667969139) + wr64(b, 3784, 7381170465645622369) + wr64(b, 3792, 7953758458654976358) + wr64(b, 3800, 7018630717167200097) + wr64(b, 3808, 6876274454490539380) + wr64(b, 3816, 8386109769549901417) + wr64(b, 3824, 8388364919337021289) + wr64(b, 3832, 7290876397284188005) + wr64(b, 3840, 7955995140345063020) + wr64(b, 3848, 8028075772644648308) + wr64(b, 3856, 6874028402541813614) + wr64(b, 3864, 7380385139298427239) + wr64(b, 3872, 3271130008695238400) + wr64(b, 3880, 8318822956397388141) + wr64(b, 3888, 7596496628151056941) + wr64(b, 3896, 7450489176111211362) + wr64(b, 3904, 8011743686905061746) + wr64(b, 3912, 7020317307623269990) + wr64(b, 3920, 8803819781743927662) + wr64(b, 3928, 7161402270812172901) + wr64(b, 3936, 3399655204455540527) + wr64(b, 3944, 7163375908191956335) + wr64(b, 3952, 7594873761656364921) + wr64(b, 3960, 8388364919337349733) + wr64(b, 3968, 7290876397284188005) + wr64(b, 3976, 8030023059219965548) + wr64(b, 3984, 8243124845402089836) + wr64(b, 3992, 8313490372314097257) + wr64(b, 4000, 8386097640562256245) + wr64(b, 4008, 8026259400809590373) + wr64(b, 4016, 8319401291238172018) + wr64(b, 4024, 3688779259111895085) + wr64(b, 4032, 8243669193667969072) + wr64(b, 4040, 8026311112266445921) + wr64(b, 4048, 8319401291238172018) + wr64(b, 4056, 3688779259111895085) + wr64(b, 4064, 3314760876269449008) + wr64(b, 4072, 7310027617769580335) + wr64(b, 4080, 8097317599024870495) + wr64(b, 4088, 6859038519628739121) + wr64(b, 4096, 7380385139298427239) + wr64(b, 4104, 7310027617769580288) + wr64(b, 4112, 8097317599024870495) + wr64(b, 4120, 6859038519628739121) + wr64(b, 4128, 7380385139298427239) + wr64(b, 4136, 7310518008864006912) + wr64(b, 4144, 3545231689539351667) + wr64(b, 4152, 8389758605367456045) + wr64(b, 4160, 7957695015158966117) + wr64(b, 4168, 7310518008864006959) + wr64(b, 4176, 3545231689539351667) + wr64(b, 4184, 8386097433510424877) + wr64(b, 4192, 7160568819552747621) + wr64(b, 4200, 8391162081212461679) + wr64(b, 4208, 3557616326588522355) + wr64(b, 4216, 3343206260087402548) + wr64(b, 4224, 7160568818767916133) + wr64(b, 4232, 8391162081212461679) + wr64(b, 4240, 3557616326588522355) + wr64(b, 4248, 3343206260087402548) + wr64(b, 4256, 7310027616174894181) + wr64(b, 4264, 8083243850189337645) + wr64(b, 4272, 13569284209980465) + wr64(b, 4280, 8386109769549901417) + wr64(b, 4288, 7310027616963948393) + wr64(b, 4296, 8083243850189337645) + wr64(b, 4304, 3400276203992593457) + wr64(b, 4312, 7435212089048981863) + wr64(b, 4320, 8385532573356613491) + wr64(b, 4328, 3760910719092290405) + wr64(b, 4336, 7018683204935704369) + wr64(b, 4344, 7422044801646617972) + wr64(b, 4352, 8385532573356613491) + wr64(b, 4360, 3760910719092290405) + wr64(b, 4368, 7018683204935704369) + wr64(b, 4376, 7133814425494906228) + wr64(b, 4384, 8391162080373600879) + wr64(b, 4392, 3543542586342911347) + wr64(b, 4400, 7450489176111198262) + wr64(b, 4408, 7147052558449926514) + wr64(b, 4416, 8391162080373600879) + wr64(b, 4424, 3543542586342911347) + wr64(b, 4432, 28556934339571766) + wr64(b, 4440, 8245918704347852590) + wr64(b, 4448, 6877969094897065829) + wr64(b, 4456, 3474018447480140144) + wr64(b, 4464, 7810700142023108447) + wr64(b, 4472, 8245918704347840614) + wr64(b, 4480, 6877969094897065829) + wr64(b, 4488, 3474018447480140144) + buf_set_byte(b, 4496, 95) + buf_set_byte(b, 4497, 103) + buf_set_byte(b, 4498, 97) + buf_set_byte(b, 4499, 116);

fn init_pool_5(b:int) -> int =
  wr64(b, 4500, 8026259400809590373) + wr64(b, 4508, 8319401291238172018) + wr64(b, 4516, 3977009635330715693) + wr64(b, 4524, 8243669193667969072) + wr64(b, 4532, 8026311112266445921) + wr64(b, 4540, 8319401291238172018) + wr64(b, 4548, 3977009635330715693) + wr64(b, 4556, 3314760876269449008) + wr64(b, 4564, 7310027617769580335) + wr64(b, 4572, 8097317599024870495) + wr64(b, 4580, 6859042917675251249) + wr64(b, 4588, 7380385139298427239) + wr64(b, 4596, 7310027617769580288) + wr64(b, 4604, 8097317599024870495) + wr64(b, 4612, 6859042917675251249) + wr64(b, 4620, 7380385139298427239) + wr64(b, 4628, 7310518008864006912) + wr64(b, 4636, 7020664756687303795) + wr64(b, 4644, 8247625214995934572) + wr64(b, 4652, 8243669193667969125) + wr64(b, 4660, 8026311112266445921) + wr64(b, 4668, 8319401291238172018) + wr64(b, 4676, 7146487349426873901) + wr64(b, 4684, 7435273052083154796) + wr64(b, 4692, 8315667111584560225) + wr64(b, 4700, 7310572984445395807) + wr64(b, 4708, 7020664757526164595) + wr64(b, 4716, 8247625214995947372) + wr64(b, 4724, 7290876397284188005) + wr64(b, 4732, 8026363910158313068) + wr64(b, 4740, 8319401291241448818) + wr64(b, 4748, 7160561098262406751) + wr64(b, 4756, 7448783850965266284) + wr64(b, 4764, 28829629450384481) + wr64(b, 4772, 8299401247563473262) + wr64(b, 4780, 8391100474469805433) + wr64(b, 4788, 8030592660977054319) + wr64(b, 4796, 7955890643579530285) + wr64(b, 4804, 8028075772644648308) + wr64(b, 4812, 7311146993654312814) + wr64(b, 4820, 3273113497725661997) + wr64(b, 4828, 7312206858724275315) + wr64(b, 4836, 27974227620360050) + wr64(b, 4844, 7888463076111363886) + wr64(b, 4852, 8245937481609670498) + wr64(b, 4860, 7290876397284188005) + wr64(b, 4868, 8751443450164962924) + wr64(b, 4876, 8031170889186763373) + wr64(b, 4884, 3343206260087416178) + wr64(b, 4892, 7598805596361878629) + wr64(b, 4900, 7022646090745603446) + wr64(b, 4908, 7795009067167657324) + wr64(b, 4916, 7310589492386292329) + wr64(b, 4924, 3417791665935577703) + wr64(b, 4932, 8515574029677257070) + wr64(b, 4940, 7312206888504226665) + wr64(b, 4948, 27974227620360050) + wr64(b, 4956, 8316308339246444334) + wr64(b, 4964, 7598242656592617845) + wr64(b, 4972, 3343206260087421300) + wr64(b, 4980, 8529663105488546917) + wr64(b, 4988, 7021216738166797161) + wr64(b, 4996, 8386097640897800562) + wr64(b, 5004, 8246935782550744677) + wr64(b, 5012, 3273098156034108771) + wr64(b, 5020, 7566162150313372979) + wr64(b, 5028, 7598805615269737582) + wr64(b, 5036, 7362650309030538863) + wr64(b, 5044, 8011115582346849897) + wr64(b, 5052, 8246987217267352434) + wr64(b, 5060, 6875977857930518371) + wr64(b, 5068, 7448787085025042227) + wr64(b, 5076, 28829629450384481) + wr64(b, 5084, 7020664757525115507) + wr64(b, 5092, 7521981625302998892) + wr64(b, 5100, 7810700142023108447) + wr64(b, 5108, 8747795266263187558) + wr64(b, 5116, 8317986209997090861) + wr64(b, 5124, 7310589492386427509) + wr64(b, 5132, 3417791665935577703) + wr64(b, 5140, 8083250386962638198) + wr64(b, 5148, 8247625214995934585) + wr64(b, 5156, 7592914383780315237) + wr64(b, 5164, 7598805615269737582) + wr64(b, 5172, 7379555244526497391) + wr64(b, 5180, 7290876388928872313) + wr64(b, 5188, 7955995165980649068) + wr64(b, 5196, 8028075772644648308) + wr64(b, 5204, 8747795266263211886) + wr64(b, 5212, 7810700141990470495) + wr64(b, 5220, 8243669193667969126) + wr64(b, 5228, 7449287410009601121) + wr64(b, 5236, 8241918698058968677) + wr64(b, 5244, 7310589492386164325) + wr64(b, 5252, 3417791665935577703) + wr64(b, 5260, 7306371813782350945) + wr64(b, 5268, 8243122731876167027) + wr64(b, 5276, 7955890652470929197) + wr64(b, 5284, 8028075772644648308) + wr64(b, 5292, 8803819773338136430) + wr64(b, 5300, 7161402270812172901) + wr64(b, 5308, 7021788454466775296) + wr64(b, 5316, 8386097434554493300) + wr64(b, 5324, 8243669193667969125) + wr64(b, 5332, 8243609794287072353) + wr64(b, 5340, 3275349929977865573) + wr64(b, 5348, 8028899319671256179) + wr64(b, 5356, 7450489176111211886) + wr64(b, 5364, 7435282934601638258) + wr64(b, 5372, 7307199665335529331) + wr64(b, 5380, 7596496628151056941) + wr64(b, 5388, 7450489176111211362) + buf_set_byte(b, 5396, 114) + buf_set_byte(b, 5397, 97) + buf_set_byte(b, 5398, 116) + buf_set_byte(b, 5399, 105);

fn init_pool_6(b:int) -> int =
  wr64(b, 5400, 8532478930839367279) + wr64(b, 5408, 3271974455083150693) + wr64(b, 5416, 7091318030670652794) + wr64(b, 5424, 8243669193667969123) + wr64(b, 5432, 7020601020479272033) + wr64(b, 5440, 8391446549883152756) + wr64(b, 5448, 8803752728899169648) + wr64(b, 5456, 7161402270812172901) + wr64(b, 5464, 7021788454466775296) + wr64(b, 5472, 8386105131135887732) + wr64(b, 5480, 8103229620333409897) + wr64(b, 5488, 7312206858723882797) + wr64(b, 5496, 27974227620360050) + wr64(b, 5504, 8386109769549901417) + wr64(b, 5512, 7598805597150932841) + wr64(b, 5520, 3562475348562896246) + wr64(b, 5528, 7596496628151056943) + wr64(b, 5536, 7450489176111211362) + wr64(b, 5544, 7939686092867133810) + wr64(b, 5552, 8316509575694611553) + wr64(b, 5560, 3273961234288832111) + wr64(b, 5568, 8389758606226123116) + wr64(b, 5576, 7957695015158966117) + wr64(b, 5584, 3271150899650719279) + wr64(b, 5592, 8243129028516475754) + wr64(b, 5600, 7566156648309075311) + wr64(b, 5608, 7598805615269737582) + wr64(b, 5616, 8532478930839367279) + wr64(b, 5624, 8747795266263199077) + wr64(b, 5632, 8803804397239104301) + wr64(b, 5640, 7161402270812172901) + wr64(b, 5648, 7021788454466775296) + wr64(b, 5656, 8389206853437843828) + wr64(b, 5664, 7955890635140526949) + wr64(b, 5672, 8028075772644648308) + wr64(b, 5680, 7307484473396113262) + wr64(b, 5688, 8243122731876167012) + buf_set_byte(b, 5696, 45) + buf_set_byte(b, 5697, 103) + buf_set_byte(b, 5698, 97) + buf_set_byte(b, 5699, 116) + buf_set_byte(b, 5700, 101) + buf_set_byte(b, 5701, 0);

fn init_shak(b:int) -> int =
  wr32(b, 37040, 1116352408) + wr32(b, 37044, 1899447441) + wr32(b, 37048, 3049323471) + wr32(b, 37052, 3921009573) + wr32(b, 37056, 961987163) + wr32(b, 37060, 1508970993) + wr32(b, 37064, 2453635748) + wr32(b, 37068, 2870763221) + wr32(b, 37072, 3624381080) + wr32(b, 37076, 310598401) + wr32(b, 37080, 607225278) + wr32(b, 37084, 1426881987) + wr32(b, 37088, 1925078388) + wr32(b, 37092, 2162078206) + wr32(b, 37096, 2614888103) + wr32(b, 37100, 3248222580) + wr32(b, 37104, 3835390401) + wr32(b, 37108, 4022224774) + wr32(b, 37112, 264347078) + wr32(b, 37116, 604807628) + wr32(b, 37120, 770255983) + wr32(b, 37124, 1249150122) + wr32(b, 37128, 1555081692) + wr32(b, 37132, 1996064986) + wr32(b, 37136, 2554220882) + wr32(b, 37140, 2821834349) + wr32(b, 37144, 2952996808) + wr32(b, 37148, 3210313671) + wr32(b, 37152, 3336571891) + wr32(b, 37156, 3584528711) + wr32(b, 37160, 113926993) + wr32(b, 37164, 338241895) + wr32(b, 37168, 666307205) + wr32(b, 37172, 773529912) + wr32(b, 37176, 1294757372) + wr32(b, 37180, 1396182291) + wr32(b, 37184, 1695183700) + wr32(b, 37188, 1986661051) + wr32(b, 37192, 2177026350) + wr32(b, 37196, 2456956037) + wr32(b, 37200, 2730485921) + wr32(b, 37204, 2820302411) + wr32(b, 37208, 3259730800) + wr32(b, 37212, 3345764771) + wr32(b, 37216, 3516065817) + wr32(b, 37220, 3600352804) + wr32(b, 37224, 4094571909) + wr32(b, 37228, 275423344) + wr32(b, 37232, 430227734) + wr32(b, 37236, 506948616) + wr32(b, 37240, 659060556) + wr32(b, 37244, 883997877) + wr32(b, 37248, 958139571) + wr32(b, 37252, 1322822218) + wr32(b, 37256, 1537002063) + wr32(b, 37260, 1747873779) + wr32(b, 37264, 1955562222) + wr32(b, 37268, 2024104815) + wr32(b, 37272, 2227730452) + wr32(b, 37276, 2361852424) + wr32(b, 37280, 2428436474) + wr32(b, 37284, 2756734187) + wr32(b, 37288, 3204031479) + wr32(b, 37292, 3329325298);

fn print_summary(b:int, wms:int) -> int =
  let sp = rd64(b, 38112 + 0) in
  let sf = rd64(b, 38112 + 8) in
  let mp = rd64(b, 38112 + 16) in
  let mf = rd64(b, 38112 + 24) in
  let fo = rd64(b, 38112 + 32) in
  let ff = rd64(b, 38112 + 40) in
  let wm = rd64(b, 38112 + 48) in
  let _q1 = put_s(b, 173) + put_u64(b, sp) in
  let _q2 = _q1 != 999999999 ? (put_s(b, 209) + put_u64(b, sf)) : 0 in
  let _q3 = _q2 != 999999999 ? (put_s(b, 223) + put_u64(b, 43)) : 0 in
  let _q4 = _q3 != 999999999 ? (put_s(b, 231) + put_u64(b, mp)) : 0 in
  let _q5 = _q4 != 999999999 ? (put_s(b, 248) + put_u64(b, mf)) : 0 in
  let _q6 = _q5 != 999999999 ? (put_s(b, 265) + put_u64(b, fo)) : 0 in
  let _q7 = _q6 != 999999999 ? (put_s(b, 276) + put_u64(b, ff)) : 0 in
  let _q8 = _q7 != 999999999 ? (put_s(b, 289) + put_u64(b, wms) + put_s(b, 147)) : 0 in
  _q8 != 999999999 ? ((sf == 0 && mf == 0) ? 0 : (wm == 2 ? 2 : 1)) : 1;

fn run_all(b:int) -> int =
  let tot0 = now_us(b, 36800) in
  let _s0 = tot0 != 999999999 ? run_suites_0_15(b) : 0 in
  let _s1 = _s0 != 999999999 ? run_suites_16_31(b) : 0 in
  let _s2 = _s1 != 999999999 ? run_suites_32_42(b) : 0 in
  let _m0 = _s2 != 999999999 ? verify_manifests_0_9(b) : 0 in
  let _m1 = _m0 != 999999999 ? verify_manifests_10_18(b) : 0 in
  let tot1 = _m1 != 999999999 ? now_us(b, 36816) : 0 in
  let wms = tot1 >= tot0 ? ((tot1 - tot0) / 1000) : 0 in
  _m1 != 999999999 ? print_summary(b, wms) : 1;

fn run_root_mode(b:int, ac:int) -> int =
  let _cr = ac >= 2 ? copy_argv(b, 1, 33792) : copy_s(b, 33792, 18) in
  let dd = _cr != 999999999 ? has_dotdot(b, 33792) : 1 in
  dd == 1 ? (put_s(b, 41) != 999999999 ? 2 : 2) : run_all(b);

fn do_main(b:int) -> int =
  let p0 = init_pool_0(b) in
  let p1 = p0 != 999999999 ? init_pool_1(b) : 0 in
  let p2 = p1 != 999999999 ? init_pool_2(b) : 0 in
  let p3 = p2 != 999999999 ? init_pool_3(b) : 0 in
  let p4 = p3 != 999999999 ? init_pool_4(b) : 0 in
  let p5 = p4 != 999999999 ? init_pool_5(b) : 0 in
  let p6 = p5 != 999999999 ? init_pool_6(b) : 0 in
  let psk = p6 != 999999999 ? init_shak(b) : 0 in
  let _za = psk != 999999999 ? zero_range(b, 38112, 64) : 0 in
  let ac = _za != 999999999 ? cli_argc() : 0 in
  let _c1 = ac >= 2 ? copy_argv(b, 1, 32768) : 0 in
  let _c2 = (ac >= 3 && _c1 != 999999999) ? copy_argv(b, 2, 33280) : 0 in
  (ac >= 3 && _c2 != 999999999 && s_eq(b, 32768, 0) == 1) ? (
    has_dotdot(b, 33280) == 1 ? (put_s(b, 41) != 999999999 ? 2 : 2) : verify_manifest_dir(b, 33280)
  ) : (
    _za != 999999999 ? run_root_mode(b, ac) : 2
  );

effect(mmap, openat, read, write, close, fstat, proc, clock_gettime, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? fx_exit(127) : fx_exit(do_main(b));
