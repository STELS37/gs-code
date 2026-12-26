// Persistent multi-client GSD1 TCP loopback event loop (zero-libc pure-GS).
// Single listening socket on 127.0.0.1:19476 exercising real kernel:
//   socket -> bind -> listen -> (connect -> accept -> read GSD1 -> dispatch -> write GSD1 -> close)*
// Covers:
//   - 64 disjoint-shard gs mcp commits (Fibonacci routing, monotonic queue_seq, 0 false retries)
//   - GCRA bulk burst throttling (429 + retry_after) vs P0 contract-bump bypass over live TCP
//   - Same-symbol OCC conflict reject (12) preserving exact TREE_HEAD
//   - GSSR0001 compute-worker forwarding (op=9: valid=0, BAD_MAGIC=1, HASH_MISMATCH=6)
//   - Deterministic TREE_HEAD query (op=7)
//   - Graceful shutdown (op=8) with exact fd balance (opened == closed)

effect(mmap)
fn gl_put_u16_be(b:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(b, off, (v >> 8) & 255) in
  let b1 = buf_set_byte(b, off + 1, v & 255) in
  (b0 + b1) & 0;

effect(mmap)
fn gl_get_u16_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 8) | (buf_byte(b, off + 1) & 255);

effect(mmap)
fn gl_put_u32_be(b:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(b, off, (v >> 24) & 255) in
  let b1 = buf_set_byte(b, off + 1, (v >> 16) & 255) in
  let b2 = buf_set_byte(b, off + 2, (v >> 8) & 255) in
  let b3 = buf_set_byte(b, off + 3, v & 255) in
  (b0 + b1 + b2 + b3) & 0;

effect(mmap)
fn gl_get_u32_be(b:int, off:int) -> int =
  ((buf_byte(b, off) & 255) << 24) |
  ((buf_byte(b, off + 1) & 255) << 16) |
  ((buf_byte(b, off + 2) & 255) << 8) |
  (buf_byte(b, off + 3) & 255);

effect(mmap)
fn gl_put_u32_le(b:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(b, off, v & 255) in
  let b1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (b0 + b1 + b2 + b3) & 0;

effect(mmap)
fn gl_get_u32_le(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) |
  ((buf_byte(b, off + 1) & 255) << 8) |
  ((buf_byte(b, off + 2) & 255) << 16) |
  ((buf_byte(b, off + 3) & 255) << 24);

effect(mmap)
fn gl_put_u64_le(b:int, off:int, v:int) -> int =
  let l0 = gl_put_u32_le(b, off, v) in
  let l1 = gl_put_u32_le(b, off + 4, v >> 32) in
  (l0 + l1) & 0;

effect(mmap)
fn gl_get_u64_le(b:int, off:int) -> int =
  let lo = gl_get_u32_le(b, off) in
  let hi = gl_get_u32_le(b, off + 4) in
  lo | (hi << 32);

fn gl_fib_shard(sym:int) -> int =
  ((sym * 11400714819323198485) >> 56) & 63;

fn gl_hash_step(h:int, x:int) -> int =
  ((h ^ x) * 1099511628211) & 9223372036854775807;

effect(mmap)
fn gl_gssr_hash_step(h:int, i:int, base:int) -> int =
  gl_hash_step(h, buf_byte(base, i) & 255);

effect(mmap)
fn gl_gssr_hash(b:int, off:int, len:int) -> int =
  iterate(gl_gssr_hash_step, len, 1469598103934665603, b + off);

effect(mmap)
fn gl_st_inc(st:int, off:int) -> int =
  let v = gl_get_u64_le(st, off) + 1 in
  let w = gl_put_u64_le(st, off, v) in
  v + (w & 0);

effect(mmap)
fn gl_th_step(h:int, i:int, st:int) -> int =
  let ver = gl_get_u64_le(st, i * 8) in
  let seq = gl_get_u64_le(st, 512 + i * 8) in
  let sym = gl_get_u64_le(st, 1024 + i * 8) in
  gl_hash_step(h, ver ^ (seq << 1) ^ (sym << 3));

effect(mmap)
fn gl_recompute_th(st:int) -> int =
  let h = iterate(gl_th_step, 64, 1469598103934665603, st) in
  let w = gl_put_u64_le(st, 1536, h) in
  h + (w & 0);

effect(mmap)
fn gl_encode_hdr(b:int, op:int, lane:int, plen:int) -> int =
  let b0 = buf_set_byte(b, 0, 71) in
  let b1 = buf_set_byte(b, 1, 83) in
  let b2 = buf_set_byte(b, 2, 68) in
  let b3 = buf_set_byte(b, 3, 49) in
  let b4 = buf_set_byte(b, 4, op & 255) in
  let b5 = buf_set_byte(b, 5, lane & 255) in
  let b6 = gl_put_u16_be(b, 6, plen) in
  (8 + plen) + ((b0 + b1 + b2 + b3 + b4 + b5 + b6) & 0);

effect(mmap)
fn gl_magic_ok(b:int) -> int =
  ((buf_byte(b, 0) & 255) == 71 &&
   (buf_byte(b, 1) & 255) == 83 &&
   (buf_byte(b, 2) & 255) == 68 &&
   (buf_byte(b, 3) & 255) == 49) ? 1 : 0;

effect(mmap)
fn gl_dispatch_occ(st:int, req:int, resp:int, lane:int, plen:int) -> int =
  plen != 16 ? (
    let w0 = gl_put_u32_be(resp, 8, 22) in
    let w1 = gl_put_u32_be(resp, 12, 0) in
    let w2 = gl_put_u64_le(resp, 16, gl_get_u64_le(st, 1536)) in
    gl_encode_hdr(resp, 5, lane, 16) + ((w0 + w1 + w2) & 0)
  ) : (
    let now = gl_get_u64_le(st, 1552) in
    let tat = gl_get_u64_le(st, 1544) in
    let base = tat > now ? tat : now in
    let next_tat = base + 10 in
    let throttled = (lane == 0 && next_tat > (now + 20)) ? 1 : 0 in
    throttled == 1 ? (
      let inc = gl_st_inc(st, 1576) in
      let w0 = gl_put_u32_be(resp, 8, 429) in
      let w1 = gl_put_u32_be(resp, 12, next_tat - (now + 20)) in
      let w2 = gl_put_u64_le(resp, 16, gl_get_u64_le(st, 1536)) in
      gl_encode_hdr(resp, 5, lane, 16) + ((inc + w0 + w1 + w2) & 0)
    ) : (
      let adm = lane == 1 ? gl_st_inc(st, 1584) : gl_put_u64_le(st, 1544, next_tat) in
      let sym = gl_get_u64_le(req, 8) in
      let exp_ver = gl_get_u64_le(req, 16) in
      let sh = gl_fib_shard(sym) in
      let cur_ver = gl_get_u64_le(st, sh * 8) in
      exp_ver != cur_ver ? (
        let ic = gl_st_inc(st, 1568) in
        let w0 = gl_put_u32_be(resp, 8, 12) in
        let w1 = gl_put_u32_be(resp, 12, cur_ver) in
        let w2 = gl_put_u64_le(resp, 16, gl_get_u64_le(st, 1536)) in
        gl_encode_hdr(resp, 5, lane, 16) + ((adm + ic + w0 + w1 + w2) & 0)
      ) : (
        let wv = gl_put_u64_le(st, sh * 8, cur_ver + 1) in
        let ws = gl_put_u64_le(st, 512 + sh * 8, gl_get_u64_le(st, 512 + sh * 8) + 1) in
        let wy = gl_put_u64_le(st, 1024 + sh * 8, sym) in
        let io = gl_st_inc(st, 1560) in
        let th = gl_recompute_th(st + ((adm + wv + ws + wy + io) & 0)) in
        let w0 = gl_put_u32_be(resp, 8, 0) in
        let w1 = gl_put_u32_be(resp, 12, sh) in
        let w2 = gl_put_u64_le(resp, 16, th) in
        gl_encode_hdr(resp, 5, lane, 16) + ((w0 + w1 + w2) & 0)
      )
    )
  );

effect(mmap)
fn gl_dispatch_gssr(st:int, req:int, resp:int, plen:int) -> int =
  plen != 24 ? (
    let ir = gl_st_inc(st, 1600) in
    let w0 = gl_put_u32_be(resp, 8, 22) in
    let w1 = gl_put_u32_be(resp, 12, 0) in
    let w2 = gl_put_u64_le(resp, 16, 0) in
    gl_encode_hdr(resp, 9, 0, 16) + ((ir + w0 + w1 + w2) & 0)
  ) : (
    let gssr_ok = ((buf_byte(req, 8) & 255) == 71 &&
                   (buf_byte(req, 9) & 255) == 83 &&
                   (buf_byte(req, 10) & 255) == 83 &&
                   (buf_byte(req, 11) & 255) == 82) ? 1 : 0 in
    gssr_ok == 0 ? (
      let ir = gl_st_inc(st, 1600) in
      let w0 = gl_put_u32_be(resp, 8, 1) in
      let w1 = gl_put_u32_be(resp, 12, 0) in
      let w2 = gl_put_u64_le(resp, 16, 0) in
      gl_encode_hdr(resp, 9, 0, 16) + ((ir + w0 + w1 + w2) & 0)
    ) : (
      let claimed = gl_get_u64_le(req, 16) in
      let computed = gl_gssr_hash(req, 24, 8) in
      claimed != computed ? (
        let ir = gl_st_inc(st, 1600) in
        let w0 = gl_put_u32_be(resp, 8, 6) in
        let w1 = gl_put_u32_be(resp, 12, 0) in
        let w2 = gl_put_u64_le(resp, 16, computed) in
        gl_encode_hdr(resp, 9, 0, 16) + ((ir + w0 + w1 + w2) & 0)
      ) : (
        let io = gl_st_inc(st, 1592) in
        let w0 = gl_put_u32_be(resp, 8, 0) in
        let w1 = gl_put_u32_be(resp, 12, 0) in
        let w2 = gl_put_u64_le(resp, 16, computed) in
        gl_encode_hdr(resp, 9, 0, 16) + ((io + w0 + w1 + w2) & 0)
      )
    )
  );

effect(mmap)
fn gl_dispatch(st:int, req:int, resp:int) -> int =
  gl_magic_ok(req) == 0 ? (
    let w0 = gl_put_u32_be(resp, 8, 99) in
    let w1 = gl_put_u32_be(resp, 12, 0) in
    let w2 = gl_put_u64_le(resp, 16, 0) in
    gl_encode_hdr(resp, 0, 0, 16) + ((w0 + w1 + w2) & 0)
  ) : (
    let op = buf_byte(req, 4) & 255 in
    let lane = buf_byte(req, 5) & 255 in
    let plen = gl_get_u16_be(req, 6) in
    let rc = gl_st_inc(st, 1632) in
    op == 5 ? gl_dispatch_occ(st, req, resp, lane, plen) :
    op == 7 ? (
      let w0 = gl_put_u32_be(resp, 8, 0) in
      let w1 = gl_put_u32_be(resp, 12, gl_get_u64_le(st, 1560)) in
      let w2 = gl_put_u64_le(resp, 16, gl_get_u64_le(st, 1536)) in
      gl_encode_hdr(resp, 7, 0, 16) + ((rc + w0 + w1 + w2) & 0)
    ) :
    op == 8 ? (
      let sf = gl_put_u64_le(st, 1624, 1) in
      let w0 = gl_put_u32_be(resp, 8, 0) in
      let w1 = gl_put_u32_be(resp, 12, rc) in
      let w2 = gl_put_u64_le(resp, 16, gl_get_u64_le(st, 1536)) in
      gl_encode_hdr(resp, 8, 0, 16) + ((sf + w0 + w1 + w2) & 0)
    ) :
    op == 9 ? gl_dispatch_gssr(st, req, resp, plen) : (
      let w0 = gl_put_u32_be(resp, 8, 95) in
      let w1 = gl_put_u32_be(resp, 12, op) in
      let w2 = gl_put_u64_le(resp, 16, gl_get_u64_le(st, 1536)) in
      gl_encode_hdr(resp, op, lane, 16) + ((rc + w0 + w1 + w2) & 0)
    )
  );

effect(mmap)
fn gl_make_sockaddr(sa:int, port:int) -> int =
  let b0 = buf_set_byte(sa, 0, 2) in
  let b1 = buf_set_byte(sa, 1, 0) in
  let b2 = buf_set_byte(sa, 2, (port >> 8) & 255) in
  let b3 = buf_set_byte(sa, 3, port & 255) in
  let b4 = buf_set_byte(sa, 4, 127) in
  let b5 = buf_set_byte(sa, 5, 0) in
  let b6 = buf_set_byte(sa, 6, 0) in
  let b7 = buf_set_byte(sa, 7, 1) in
  let b8 = gl_put_u64_le(sa, 8, 0) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7 + b8) & 0;

effect(mmap, net_tcp, read, write, close)
fn gl_srv_serve_one(lfd:int, st:int, sreq:int, sresp:int) -> int =
  let afd = sys_accept(lfd, 0, 0) in
  afd < 0 ? (0 - 1) : (
    let i0 = gl_st_inc(st, 1608) in
    let hok = sys_read(afd, sreq, 8) in
    hok != 8 ? (
      let cl = sys_close(afd) in
      let ic = gl_st_inc(st, 1616) in
      (0 - 2) + ((i0 + cl + ic) & 0)
    ) : (
      let plen = gl_get_u16_be(sreq, 6) in
      let pok = plen == 0 ? 0 : (plen > 4088 ? (0 - 3) : sys_read(afd, sreq + 8, plen)) in
      pok != plen ? (
        let cl = sys_close(afd) in
        let ic = gl_st_inc(st, 1616) in
        (0 - 4) + ((i0 + cl + ic) & 0)
      ) : (
        let rlen = gl_dispatch(st, sreq, sresp) in
        let wok = sys_write(afd, sresp, rlen) in
        let cl = sys_close(afd) in
        let ic = gl_st_inc(st, 1616) in
        wok == rlen ? ((i0 + cl + ic) & 0) : (0 - 5)
      )
    )
  );

effect(mmap, net_tcp, read, write, close)
fn gl_rpc_rt(mem:int, lfd:int, req_len:int) -> int =
  let sa = mem + 4096 in
  let creq = mem + 8192 in
  let cresp = mem + 12288 in
  let sreq = mem + 16384 in
  let sresp = mem + 20480 in
  let cfd = sys_socket(2, 1, 0) in
  cfd < 0 ? (0 - 10) : (
    let i0 = gl_st_inc(mem, 1608) in
    let cr = sys_connect(cfd, sa, 16) in
    cr < 0 ? (
      let cl = sys_close(cfd) in
      let ic = gl_st_inc(mem, 1616) in
      (0 - 11) + ((i0 + cl + ic) & 0)
    ) : (
      let wr = sys_write(cfd, creq, req_len) in
      wr != req_len ? (
        let cl = sys_close(cfd) in
        let ic = gl_st_inc(mem, 1616) in
        (0 - 12) + ((i0 + cl + ic) & 0)
      ) : (
        let sv = gl_srv_serve_one(lfd, mem, sreq, sresp) in
        sv != 0 ? (
          let cl = sys_close(cfd) in
          let ic = gl_st_inc(mem, 1616) in
          sv + ((i0 + cl + ic) & 0)
        ) : (
          let rh = sys_read(cfd, cresp, 8) in
          let plen = rh == 8 ? gl_get_u16_be(cresp, 6) : 0 in
          let rp = (rh == 8 && plen > 0) ? sys_read(cfd, cresp + 8, plen) : 0 in
          let cl = sys_close(cfd) in
          let ic = gl_st_inc(mem, 1616) in
          (rh == 8 && rp == plen) ? (gl_get_u32_be(cresp, 8) + ((i0 + cl + ic) & 0)) : (0 - 13)
        )
      )
    )
  );

effect(mmap)
fn gl_find_sym_step(found:int, s:int, mem:int) -> int =
  found >= 0 ? found : (
    let target = gl_get_u64_le(mem, 1648) in
    gl_fib_shard(s + 1) == target ? (s + 1) : (0 - 1)
  );

effect(mmap)
fn gl_find_sym(mem:int, target:int) -> int =
  let wt = gl_put_u64_le(mem, 1648, target) in
  iterate(gl_find_sym_step, 4096, 0 - 1, mem + (wt & 0));

effect(mmap, net_tcp, read, write, close)
fn gl_agent_64_step(errs:int, sh:int, ctx:int) -> int =
  let mem = gl_get_u64_le(ctx, 0) in
  let lfd = gl_get_u64_le(ctx, 8) in
  let creq = mem + 8192 in
  let cresp = mem + 12288 in
  let sym = gl_find_sym(mem, sh) in
  let ws = gl_put_u64_le(creq, 8, sym) in
  let wv = gl_put_u64_le(creq, 16, 0) in
  let rlen = gl_encode_hdr(creq, 5, 1, 16) in
  let rc = gl_rpc_rt(mem, lfd, rlen + ((ws + wv) & 0)) in
  let got_sh = gl_get_u32_be(cresp, 12) in
  (rc == 0 && got_sh == sh && sym > 0) ? errs : (errs + 1);

effect(mmap, write)
fn gl_emit_ok(msg:int) -> int =
  let b0 = buf_set_byte(msg, 0, 71) in
  let b1 = buf_set_byte(msg, 1, 83) in
  let b2 = buf_set_byte(msg, 2, 68) in
  let b3 = buf_set_byte(msg, 3, 95) in
  let b4 = buf_set_byte(msg, 4, 76) in
  let b5 = buf_set_byte(msg, 5, 79) in
  let b6 = buf_set_byte(msg, 6, 79) in
  let b7 = buf_set_byte(msg, 7, 80) in
  let b8 = buf_set_byte(msg, 8, 95) in
  let b9 = buf_set_byte(msg, 9, 79) in
  let b10 = buf_set_byte(msg, 10, 75) in
  let b11 = buf_set_byte(msg, 11, 10) in
  let w = sys_write(1, msg, 12) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7 + b8 + b9 + b10 + b11 + w) & 0;

effect(mmap)
fn gl_fill_gssr_data(creq:int) -> int =
  let d0 = buf_set_byte(creq, 24, 65) in
  let d1 = buf_set_byte(creq, 25, 66) in
  let d2 = buf_set_byte(creq, 26, 67) in
  let d3 = buf_set_byte(creq, 27, 68) in
  let d4 = buf_set_byte(creq, 28, 69) in
  let d5 = buf_set_byte(creq, 29, 70) in
  let d6 = buf_set_byte(creq, 30, 71) in
  let d7 = buf_set_byte(creq, 31, 72) in
  (d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7) & 0;

effect(mmap, net_tcp, read, write, close)
fn gl_run_all(mem:int, lfd:int) -> int =
  let creq = mem + 8192 in
  let cresp = mem + 12288 in
  let ctx = mem + 28672 in
  let c0 = gl_put_u64_le(ctx, 0, mem) in
  let c1 = gl_put_u64_le(ctx, 8, lfd) in
  let e64 = iterate(gl_agent_64_step, 64, 0, ctx + ((c0 + c1) & 0)) in
  let th1_rc = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 7, 0, 0)) in
  let th1 = gl_get_u64_le(cresp, 16) in
  let th1_ok = (th1_rc == 0 && gl_get_u32_be(cresp, 12) == 64) ? 1 : 0 in
  let gn = gl_put_u64_le(mem, 1552, 100) in
  let gt = gl_put_u64_le(mem, 1544, 100) in
  let sym0 = gl_find_sym(mem, 0) in
  let sym1 = gl_find_sym(mem, 1) in
  let sym2 = gl_find_sym(mem, 2) in
  let s0a = gl_put_u64_le(creq, 8, sym0) in
  let s0b = gl_put_u64_le(creq, 16, 1) in
  let b1 = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 5, 0, 16) + ((gn + gt + s0a + s0b) & 0)) in
  let s1a = gl_put_u64_le(creq, 8, sym1) in
  let s1b = gl_put_u64_le(creq, 16, 1) in
  let b2 = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 5, 0, 16) + ((s1a + s1b) & 0)) in
  let s2a = gl_put_u64_le(creq, 8, sym2) in
  let s2b = gl_put_u64_le(creq, 16, 1) in
  let b3 = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 5, 0, 16) + ((s2a + s2b) & 0)) in
  let ra = gl_get_u32_be(cresp, 12) in
  let p0 = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 5, 1, 16)) in
  let th_p0 = gl_get_u64_le(cresp, 16) in
  let occ = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 5, 1, 16)) in
  let th_occ = gl_get_u64_le(cresp, 16) in
  let th2_rc = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 7, 0, 0)) in
  let th2 = gl_get_u64_le(cresp, 16) in
  let m0 = buf_set_byte(creq, 8, 71) in
  let m1 = buf_set_byte(creq, 9, 83) in
  let m2 = buf_set_byte(creq, 10, 83) in
  let m3 = buf_set_byte(creq, 11, 82) in
  let mf = gl_put_u32_be(creq, 12, 0) in
  let md = gl_fill_gssr_data(creq) in
  let vh = gl_gssr_hash(creq, 24, 8) in
  let mh = gl_put_u64_le(creq, 16, vh) in
  let g1 = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 9, 0, 24) + ((m0 + m1 + m2 + m3 + mf + md + mh) & 0)) in
  let xm = buf_set_byte(creq, 8, 88) in
  let g2 = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 9, 0, 24) + (xm & 0)) in
  let gm = buf_set_byte(creq, 8, 71) in
  let bh = gl_put_u64_le(creq, 16, vh ^ 1) in
  let g3 = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 9, 0, 24) + ((gm + bh) & 0)) in
  let sd = gl_rpc_rt(mem, lfd, gl_encode_hdr(creq, 8, 0, 0)) in
  (e64 == 0 && th1_ok == 1 &&
   b1 == 0 && b2 == 0 && b3 == 429 && ra == 10 &&
   p0 == 0 && th1 != th_p0 &&
   occ == 12 && th_occ == th_p0 && th2_rc == 0 && th2 == th_p0 &&
   g1 == 0 && g2 == 1 && g3 == 6 &&
   sd == 0 && gl_get_u64_le(mem, 1624) == 1 &&
   gl_get_u64_le(mem, 1560) == 67 &&
   gl_get_u64_le(mem, 1568) == 1 &&
   gl_get_u64_le(mem, 1576) == 1 &&
   gl_get_u64_le(mem, 1584) == 66 &&
   gl_get_u64_le(mem, 1592) == 1 &&
   gl_get_u64_le(mem, 1600) == 2) ? 1 : 0;

effect(mmap, net_tcp, read, write, close, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  mem <= 0 ? sys_exit(10) : (
    let sa = mem + 4096 in
    let sm = gl_make_sockaddr(sa, 19476) in
    let lfd = sys_socket(2, 1, 0) in
    lfd < 0 ? sys_exit(11) : (
      let i0 = gl_st_inc(mem, 1608) in
      let br = sys_bind(lfd, sa, 16) in
      let lr = br == 0 ? sys_listen(lfd, 16) : (0 - 1) in
      lr < 0 ? (
        let cl = sys_close(lfd) in
        sys_exit(12 + ((sm + i0 + cl) & 0))
      ) : (
        let ok = gl_run_all(mem, lfd) in
        let cl = sys_close(lfd) in
        let ic = gl_st_inc(mem, 1616) in
        let fdo = gl_get_u64_le(mem, 1608) in
        let fdc = gl_get_u64_le(mem, 1616) in
        (ok == 1 && fdo == fdc && fdo == 151) ? (
          let em = gl_emit_ok(mem + 24576) in
          sys_exit(0 + ((cl + ic + em) & 0))
        ) : (
          sys_exit(ok == 1 ? 80 : 20)
        )
      )
    )
  );
