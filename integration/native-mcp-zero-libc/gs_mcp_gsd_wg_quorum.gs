// Live cross-server WireGuard quorum crash-restart & Encrypt-then-MAC catch-up
// Pure GS, zero-libc, strict seccomp-BPF compatible.
// Modes:
//   (no args)                           -> loopback crash-restart selftest
//   replica <ip> <port> <state_file>    -> persistent TCP replica with WQS1 fsynced state
//   phase-a <ip> <port>                 -> term=1, kep=1 commits + verify TREE_HEAD
//   phase-b <ip> <port>                 -> verify ECONNREFUSED during replica crash
//   phase-c <ip> <port>                 -> neg probes (94/93/96) + term=2,kep=2 catch-up + shutdown

effect(mmap)
fn wq_get_u8(buf:int, off:int) -> int =
  buf_byte(buf, off) & 255;

effect(mmap)
fn wq_put_u8(buf:int, off:int, v:int) -> int =
  buf_set_byte(buf, off, v & 255);

effect(mmap)
fn wq_put_u32_le(buf:int, off:int, v:int) -> int =
  let a1 = wq_put_u8(buf, off, v & 255) in
  let a2 = wq_put_u8(buf, off + 1, (v >> 8) & 255) in
  let a3 = wq_put_u8(buf, off + 2, (v >> 16) & 255) in
  let a4 = wq_put_u8(buf, off + 3, (v >> 24) & 255) in 0;

effect(mmap)
fn wq_get_u32_le(buf:int, off:int) -> int =
  wq_get_u8(buf, off)
  | (wq_get_u8(buf, off + 1) << 8)
  | (wq_get_u8(buf, off + 2) << 16)
  | (wq_get_u8(buf, off + 3) << 24);

effect(mmap)
fn wq_put_u64_le(buf:int, off:int, v:int) -> int =
  let a1 = wq_put_u32_le(buf, off, v & 4294967295) in
  let a2 = wq_put_u32_le(buf, off + 4, (v >> 32) & 4294967295) in 0;

effect(mmap)
fn wq_get_u64_le(buf:int, off:int) -> int =
  wq_get_u32_le(buf, off) | (wq_get_u32_le(buf, off + 4) << 32);

effect(mmap)
fn wq_put_u16_be(buf:int, off:int, v:int) -> int =
  let a1 = wq_put_u8(buf, off, (v >> 8) & 255) in
  let a2 = wq_put_u8(buf, off + 1, v & 255) in 0;

effect(mmap)
fn wq_zero_step(base:int, i:int, dummy:int) -> int =
  let a1 = wq_put_u8(dummy, i, 0) in base;

effect(mmap)
fn wq_zero(buf:int, n:int) -> int =
  let a1 = iterate(wq_zero_step, n, 0, buf) in 0;

fn wq_fnv_step(h:int, b:int) -> int =
  (h ^ (b & 255)) * 1099511628211;

fn wq_epoch_key(ep:int) -> int =
  ep == 1 ? 73915472819374651 :
  ep == 2 ? 91827364556473829 : 0;

fn wq_auth_mac(nonce:int, key:int) -> int =
  let h0 = wq_fnv_step(1469598103934665603, nonce) in
  let h1 = wq_fnv_step(h0, key) in
  let h2 = wq_fnv_step(h1, nonce >> 17) in
  let h3 = wq_fnv_step(h2, key >> 29) in
  h3 ^ (key * 11400714819323198485);

effect(mmap)
fn wq_mac_step(acc:int, i:int, buf:int) -> int =
  wq_fnv_step(acc, wq_get_u8(buf, i));

effect(mmap)
fn wq_frame_mac(buf:int, len:int, key:int) -> int =
  let h = iterate(wq_mac_step, len, 1469598103934665603 ^ key, buf) in
  h ^ (key * 11400714819323198485);

effect(mmap)
fn wq_xcrypt_step(ks:int, i:int, buf:int) -> int =
  let nks = (ks * 6364136223846793005) + 1442695040888963407 in
  let b = wq_get_u8(buf, i) in
  let a1 = wq_put_u8(buf, i, b ^ ((nks >> 33) & 255)) in nks;

effect(mmap)
fn wq_xcrypt(buf:int, off:int, len:int, key:int, nonce:int) -> int =
  let a1 = iterate(wq_xcrypt_step, len, key ^ (nonce * 11400714819323198485), buf + off) in 0;

// Commutative revision-tagged TREE_HEAD (64 shards, 8 bytes each)
effect(mmap)
fn wq_apply_shard(shards:int, sym:int, rev:int) -> int =
  let idx = sym & 63 in
  let off = idx * 8 in
  let cur = wq_get_u64_le(shards, off) in
  let tag = (sym * 11400714819323198485) ^ (rev * 1099511628211) in
  let a1 = wq_put_u64_le(shards, off, cur + tag) in 0;

effect(mmap)
fn wq_th_step(acc:int, i:int, shards:int) -> int =
  let v = wq_get_u64_le(shards, i * 8) in
  wq_fnv_step(acc, v ^ (i * 2654435761));

effect(mmap)
fn wq_tree_head(shards:int) -> int =
  iterate(wq_th_step, 64, 1469598103934665603, shards);

// Iterative exact read/write helpers (matches gs_mcp_gsd_epoll_e2e.gs signature)
effect(mmap, read)
fn wq_read_exact_step(done:int, k:int, ctx:int) -> int =
  let fd = wq_get_u64_le(ctx, 0) in
  let dst = wq_get_u64_le(ctx, 8) in
  let need = wq_get_u64_le(ctx, 16) in
  done >= need || done < 0 ? done : (
    let rn = sys_read(fd, dst + done, need - done) in
    rn <= 0 ? (0 - 1) : (done + rn)
  );

effect(mmap, read)
fn wq_read_exact(fd:int, dst:int, need:int, ctx:int) -> int =
  let c0 = wq_put_u64_le(ctx, 0, fd) in
  let c1 = wq_put_u64_le(ctx, 8, dst) in
  let c2 = wq_put_u64_le(ctx, 16, need) in
  iterate(wq_read_exact_step, 16, 0, ctx + ((c0 + c1 + c2) & 0));

effect(mmap, write)
fn wq_write_all_step(done:int, k:int, ctx:int) -> int =
  let fd = wq_get_u64_le(ctx, 0) in
  let src = wq_get_u64_le(ctx, 8) in
  let need = wq_get_u64_le(ctx, 16) in
  done >= need || done < 0 ? done : (
    let wn = sys_write(fd, src + done, need - done) in
    wn <= 0 ? (0 - 1) : (done + wn)
  );

effect(mmap, write)
fn wq_write_all(fd:int, src:int, need:int, ctx:int) -> int =
  let c0 = wq_put_u64_le(ctx, 0, fd) in
  let c1 = wq_put_u64_le(ctx, 8, src) in
  let c2 = wq_put_u64_le(ctx, 16, need) in
  iterate(wq_write_all_step, 16, 0, ctx + ((c0 + c1 + c2) & 0));

// Parse dotted-quad IPv4 into sockaddr_in at sa (family=2, port=port)
effect(mmap)
fn wq_parse_ip_step(acc:int, i:int, st:int) -> int =
  let p = wq_get_u64_le(st, 0) in
  let pos = wq_get_u64_le(st, 8) in
  let oct = wq_get_u64_le(st, 16) in
  let cur = wq_get_u64_le(st, 24) in
  let done = wq_get_u64_le(st, 32) in
  let sa = wq_get_u64_le(st, 40) in
  done != 0 ? acc : (
    let ch = wq_get_u8(p, pos) in
    ch == 0 ? (
      let a1 = wq_put_u8(sa, 4 + oct, cur) in
      let a2 = wq_put_u64_le(st, 32, 1) in acc
    ) :
    ch == 46 ? (
      let a1 = wq_put_u8(sa, 4 + oct, cur) in
      let a2 = wq_put_u64_le(st, 8, pos + 1) in
      let a3 = wq_put_u64_le(st, 16, oct + 1) in
      let a4 = wq_put_u64_le(st, 24, 0) in acc
    ) : (
      let d = ch - 48 in
      let a1 = wq_put_u64_le(st, 8, pos + 1) in
      let a2 = wq_put_u64_le(st, 24, cur * 10 + d) in acc
    )
  );

effect(mmap)
fn wq_fill_sa(sa:int, ip_ptr:int, port:int, st:int) -> int =
  let a1 = wq_zero(sa, 16) in
  let a2 = wq_put_u8(sa, 0, 2) in
  let a3 = wq_put_u8(sa, 1, 0) in
  let a4 = wq_put_u16_be(sa, 2, port) in
  let a5 = wq_put_u64_le(st, 0, ip_ptr) in
  let a6 = wq_put_u64_le(st, 8, 0) in
  let a7 = wq_put_u64_le(st, 16, 0) in
  let a8 = wq_put_u64_le(st, 24, 0) in
  let a9 = wq_put_u64_le(st, 32, 0) in
  let a10 = wq_put_u64_le(st, 40, sa) in
  let a11 = iterate(wq_parse_ip_step, 32, 0, st) in 0;

effect(mmap)
fn wq_fill_sa_loopback(sa:int, port:int) -> int =
  let a1 = wq_zero(sa, 16) in
  let a2 = wq_put_u8(sa, 0, 2) in
  let a3 = wq_put_u16_be(sa, 2, port) in
  let a4 = wq_put_u8(sa, 4, 127) in
  let a5 = wq_put_u8(sa, 7, 1) in 0;

effect(mmap)
fn wq_parse_int_step(acc:int, i:int, st:int) -> int =
  let p = wq_get_u64_le(st, 0) in
  let pos = wq_get_u64_le(st, 8) in
  let val = wq_get_u64_le(st, 16) in
  let done = wq_get_u64_le(st, 24) in
  done != 0 ? acc : (
    let ch = wq_get_u8(p, pos) in
    (ch < 48 || ch > 57) ? (
      let a1 = wq_put_u64_le(st, 24, 1) in acc
    ) : (
      let a1 = wq_put_u64_le(st, 8, pos + 1) in
      let a2 = wq_put_u64_le(st, 16, val * 10 + (ch - 48)) in acc
    )
  );

effect(mmap)
fn wq_parse_int(p:int, st:int) -> int =
  let a1 = wq_put_u64_le(st, 0, p) in
  let a2 = wq_put_u64_le(st, 8, 0) in
  let a3 = wq_put_u64_le(st, 16, 0) in
  let a4 = wq_put_u64_le(st, 24, 0) in
  let a5 = iterate(wq_parse_int_step, 16, 0, st) in
  wq_get_u64_le(st, 16);

effect(mmap)
fn wq_mode_is(p:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int) -> int =
  (wq_get_u8(p, 0) == c0 && wq_get_u8(p, 1) == c1 && wq_get_u8(p, 2) == c2 &&
   wq_get_u8(p, 3) == c3 && wq_get_u8(p, 4) == c4 && wq_get_u8(p, 5) == c5 &&
   wq_get_u8(p, 6) == c6) ? 1 : 0;

effect(mmap)
fn wq_copy_step(acc:int, i:int, st:int) -> int =
  let dst = wq_get_u64_le(st, 0) in
  let src = wq_get_u64_le(st, 8) in
  let a1 = wq_put_u8(dst, i, wq_get_u8(src, i)) in acc;

effect(mmap)
fn wq_copy_buf(dst:int, src:int, n:int, st:int) -> int =
  let a1 = wq_put_u64_le(st, 0, dst) in
  let a2 = wq_put_u64_le(st, 8, src) in
  let a3 = iterate(wq_copy_step, n, 0, st) in 0;

// Persist WQS1 state: magic(4) + ver(4) + term(8) + kep(8) + cnt(8) + shards(512) = 544 bytes
effect(mmap, openat, read, write, fsync, close)
fn wq_state_save(path:int, buf:int, term:int, kep:int, cnt:int, shards:int, st:int) -> int =
  let a1 = wq_put_u8(buf, 0, 87) in
  let a2 = wq_put_u8(buf, 1, 81) in
  let a3 = wq_put_u8(buf, 2, 83) in
  let a4 = wq_put_u8(buf, 3, 49) in
  let a5 = wq_put_u32_le(buf, 4, 1) in
  let a6 = wq_put_u64_le(buf, 8, term) in
  let a7 = wq_put_u64_le(buf, 16, kep) in
  let a8 = wq_put_u64_le(buf, 24, cnt) in
  let a9 = wq_copy_buf(buf + 32, shards, 512, st) in
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) : (
    let w = sys_write(fd, buf, 544) in
    let f = sys_fsync(fd) in
    let c = sys_close(fd) in
    (w == 544 && f == 0) ? 0 : (0 - 2)
  );

// Returns 1 if loaded, 0 if missing, <0 on corrupt magic
effect(mmap, openat, read, close)
fn wq_state_load(path:int, buf:int, meta:int, shards:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (
    let r = sys_read(fd, buf, 544) in
    let c = sys_close(fd) in
    r != 544 ? (0 - 1) :
    (wq_get_u8(buf, 0) != 87 || wq_get_u8(buf, 1) != 81 ||
     wq_get_u8(buf, 2) != 83 || wq_get_u8(buf, 3) != 49) ? (0 - 2) : (
      let a1 = wq_put_u64_le(meta, 0, wq_get_u64_le(buf, 8)) in
      let a2 = wq_put_u64_le(meta, 8, wq_get_u64_le(buf, 16)) in
      let a3 = wq_put_u64_le(meta, 16, wq_get_u64_le(buf, 24)) in
      let a4 = wq_copy_buf(shards, buf + 32, 512, st) in
      1
    )
  );

effect(mmap)
fn wq_u64_rev_step(acc:int, i:int, st:int) -> int =
  let v = wq_get_u64_le(st, 0) in
  let pos = wq_get_u64_le(st, 8) in
  let tmp = wq_get_u64_le(st, 16) in
  (v == 0 && pos > 0) ? acc : (
    let d = v % 10 in
    let a1 = wq_put_u8(tmp, pos, 48 + d) in
    let a2 = wq_put_u64_le(st, 0, v / 10) in
    let a3 = wq_put_u64_le(st, 8, pos + 1) in acc
  );

effect(mmap)
fn wq_u64_emit_step(acc:int, i:int, st:int) -> int =
  let pos = wq_get_u64_le(st, 8) in
  let tmp = wq_get_u64_le(st, 16) in
  let out = wq_get_u64_le(st, 24) in
  let opos = wq_get_u64_le(st, 32) in
  i >= pos ? acc : (
    let ch = wq_get_u8(tmp, pos - 1 - i) in
    let a1 = wq_put_u8(out, opos, ch) in
    let a2 = wq_put_u64_le(st, 32, opos + 1) in acc
  );

effect(mmap)
fn wq_put_u64_dec(out:int, opos:int, v:int, tmp:int, st:int) -> int =
  let a1 = wq_put_u64_le(st, 0, v) in
  let a2 = wq_put_u64_le(st, 8, 0) in
  let a3 = wq_put_u64_le(st, 16, tmp) in
  let a4 = wq_put_u64_le(st, 24, out) in
  let a5 = wq_put_u64_le(st, 32, opos) in
  let a6 = iterate(wq_u64_rev_step, 24, 0, st) in
  let a7 = iterate(wq_u64_emit_step, 24, 0, st) in
  wq_get_u64_le(st, 32);

effect(mmap, write)
fn wq_emit_kv_u64(buf:int, c0:int, c1:int, c2:int, v:int) -> int =
  let a1 = wq_put_u8(buf, 0, c0) in
  let a2 = wq_put_u8(buf, 1, c1) in
  let a3 = wq_put_u8(buf, 2, c2) in
  let a4 = wq_put_u8(buf, 3, 61) in
  let end = wq_put_u64_dec(buf, 4, v, buf + 64, buf + 128) in
  let a5 = wq_put_u8(buf, end, 10) in
  sys_write(1, buf, end + 1);

// Wire frame (fixed 64 bytes):
//  0..4  : magic "WGQ1" (87,71,81,49)
//  4..8  : op (1=COMMIT, 2=QUERY_TH, 3=SHUTDOWN)
//  8..16 : term
// 16..24 : kep (key epoch)
// 24..32 : nonce
// 32..48 : encrypted payload (sym:u64, rev:u64) [Encrypt-then-MAC]
// 48..56 : auth_mac(nonce, key(kep))
// 56..64 : frame_mac(0..56, key(kep))
// Response (16 bytes):
//  0..8  : status (0=OK, 93=revoked_kep, 94=stale_term, 95=bad_auth, 96=bad_mac, 99=bad_magic)
//  8..16 : tree_head

effect(mmap)
fn wq_build_req(buf:int, op:int, term:int, kep:int, nonce:int, sym:int, rev:int, key_override:int, tamper_mac:int) -> int =
  let key = key_override > 0 ? key_override : wq_epoch_key(kep) in
  let a1 = wq_put_u8(buf, 0, 87) in
  let a2 = wq_put_u8(buf, 1, 71) in
  let a3 = wq_put_u8(buf, 2, 81) in
  let a4 = wq_put_u8(buf, 3, 49) in
  let a5 = wq_put_u32_le(buf, 4, op) in
  let a6 = wq_put_u64_le(buf, 8, term) in
  let a7 = wq_put_u64_le(buf, 16, kep) in
  let a8 = wq_put_u64_le(buf, 24, nonce) in
  let a9 = wq_put_u64_le(buf, 32, sym) in
  let a10 = wq_put_u64_le(buf, 40, rev) in
  let a11 = wq_xcrypt(buf, 32, 16, key, nonce) in
  let a12 = wq_put_u64_le(buf, 48, wq_auth_mac(nonce, key)) in
  let fm = wq_frame_mac(buf, 56, key) in
  let a13 = wq_put_u64_le(buf, 56, tamper_mac != 0 ? (fm ^ 255) : fm) in 0;

effect(mmap, net_tcp, read, write, close)
fn wq_send_req(sa:int, buf:int, resp:int, op:int, term:int, kep:int, nonce:int, sym:int, rev:int, key_ov:int, tamper:int, ioctx:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? (0 - 10) : (
    let cr = sys_connect(fd, sa, 16) in
    cr != 0 ? (
      let c1 = sys_close(fd) in
      cr
    ) : (
      let b1 = wq_build_req(buf, op, term, kep, nonce, sym, rev, key_ov, tamper) in
      let w = wq_write_all(fd, buf, 64, ioctx) in
      let r = w == 64 ? wq_read_exact(fd, resp, 16, ioctx) : (0 - 20) in
      let c2 = sys_close(fd) in
      r == 16 ? wq_get_u64_le(resp, 0) : (0 - 30)
    )
  );

effect(mmap, net_tcp, openat, read, write, fsync, close)
fn wq_replica_handle(cfd:int, mem:int, state_path:int, has_state:int) -> int =
  let req = mem + 2048 in
  let resp = mem + 2176 in
  let meta = mem + 2304 in
  let shards = mem + 2560 in
  let sbuf = mem + 3200 in
  let st = mem + 4096 in
  let ioctx = mem + 4864 in
  let r = wq_read_exact(cfd, req, 64, ioctx) in
  r != 64 ? 0 : (
    let cur_term = wq_get_u64_le(meta, 0) in
    let cur_kep = wq_get_u64_le(meta, 8) in
    let cur_cnt = wq_get_u64_le(meta, 16) in
    let magic_ok = (wq_get_u8(req, 0) == 87 && wq_get_u8(req, 1) == 71 &&
                    wq_get_u8(req, 2) == 81 && wq_get_u8(req, 3) == 49) ? 1 : 0 in
    let op = wq_get_u32_le(req, 4) in
    let rterm = wq_get_u64_le(req, 8) in
    let rkep = wq_get_u64_le(req, 16) in
    let nonce = wq_get_u64_le(req, 24) in
    let amac = wq_get_u64_le(req, 48) in
    let fmac = wq_get_u64_le(req, 56) in
    let key = wq_epoch_key(rkep) in
    let exp_fm = key > 0 ? wq_frame_mac(req, 56, key) : 0 in
    let exp_am = key > 0 ? wq_auth_mac(nonce, key) : 0 in
    let err =
      magic_ok == 0 ? 99 :
      rterm < cur_term ? 94 :
      (rkep < cur_kep || key == 0) ? 93 :
      amac != exp_am ? 95 :
      fmac != exp_fm ? 96 : 0 in
    err != 0 ? (
      let a1 = wq_put_u64_le(resp, 0, err) in
      let a2 = wq_put_u64_le(resp, 8, wq_tree_head(shards)) in
      let w1 = wq_write_all(cfd, resp, 16, ioctx) in 0
    ) : (
      let a1 = wq_xcrypt(req, 32, 16, key, nonce) in
      let sym = wq_get_u64_le(req, 32) in
      let rev = wq_get_u64_le(req, 40) in
      let a2 = op == 1 ? (
        let b1 = wq_apply_shard(shards, sym, rev) in
        let b2 = wq_put_u64_le(meta, 0, rterm) in
        let b3 = wq_put_u64_le(meta, 8, rkep) in
        let b4 = wq_put_u64_le(meta, 16, cur_cnt + 1) in
        has_state != 0 ? wq_state_save(state_path, sbuf, rterm, rkep, cur_cnt + 1, shards, st) : 0
      ) : 0 in
      let th = wq_tree_head(shards) in
      let a3 = wq_put_u64_le(resp, 0, 0) in
      let a4 = wq_put_u64_le(resp, 8, th) in
      let w2 = wq_write_all(cfd, resp, 16, ioctx) in
      op == 3 ? 1 : 0
    )
  );

effect(mmap, net_tcp, openat, read, write, fsync, close)
fn wq_replica_step(stop:int, k:int, ctx:int) -> int =
  stop != 0 ? stop : (
    let lfd = wq_get_u64_le(ctx, 0) in
    let mem = wq_get_u64_le(ctx, 8) in
    let sp = wq_get_u64_le(ctx, 16) in
    let hs = wq_get_u64_le(ctx, 24) in
    let cfd = sys_accept(lfd, 0, 0) in
    cfd < 0 ? 2 : (
      let s = wq_replica_handle(cfd, mem, sp, hs) in
      let c1 = sys_close(cfd) in s
    )
  );

effect(mmap, net_tcp, openat, read, write, fsync, close)
fn wq_run_replica(mem:int, sa:int, state_path:int, has_state:int) -> int =
  let meta = mem + 2304 in
  let shards = mem + 2560 in
  let sbuf = mem + 3200 in
  let st = mem + 4096 in
  let a1 = wq_put_u64_le(meta, 0, 1) in
  let a2 = wq_put_u64_le(meta, 8, 1) in
  let a3 = wq_put_u64_le(meta, 16, 0) in
  let ld = has_state != 0 ? wq_state_load(state_path, sbuf, meta, shards, st) : 0 in
  ld < 0 ? 11 : (
    let lfd = sys_socket(2, 1, 0) in
    lfd < 0 ? 12 : (
      let one = mem + 4352 in
      let a4 = wq_put_u32_le(one, 0, 1) in
      let so = sys_setsockopt(lfd, 1, 2, one, 4) in
      let br = sys_bind(lfd, sa, 16) in
      let lr = br == 0 ? sys_listen(lfd, 16) : (0 - 1) in
      lr != 0 ? (
        let c1 = sys_close(lfd) in 13
      ) : (
        let rctx = mem + 5120 in
        let p0 = wq_put_u64_le(rctx, 0, lfd) in
        let p1 = wq_put_u64_le(rctx, 8, mem) in
        let p2 = wq_put_u64_le(rctx, 16, state_path) in
        let p3 = wq_put_u64_le(rctx, 24, has_state) in
        let rc = iterate(wq_replica_step, 200, 0, rctx) in
        let c2 = sys_close(lfd) in
        rc == 2 ? 14 : 0
      )
    )
  );

effect(mmap)
fn wq_exp_th_a(shards:int) -> int =
  let a1 = wq_zero(shards, 512) in
  let a2 = wq_apply_shard(shards, 1, 101) in
  let a3 = wq_apply_shard(shards, 2, 102) in
  let a4 = wq_apply_shard(shards, 3, 103) in
  let a5 = wq_apply_shard(shards, 4, 104) in
  wq_tree_head(shards);

effect(mmap)
fn wq_exp_th_c(shards:int) -> int =
  let a1 = wq_zero(shards, 512) in
  let a2 = wq_apply_shard(shards, 1, 101) in
  let a3 = wq_apply_shard(shards, 2, 102) in
  let a4 = wq_apply_shard(shards, 3, 103) in
  let a5 = wq_apply_shard(shards, 4, 104) in
  let a6 = wq_apply_shard(shards, 10, 201) in
  let a7 = wq_apply_shard(shards, 11, 202) in
  let a8 = wq_apply_shard(shards, 12, 203) in
  wq_tree_head(shards);

effect(mmap, net_tcp, read, write, close)
fn wq_phase_a(sa:int, mem:int) -> int =
  let buf = mem + 512 in
  let resp = mem + 640 in
  let shards = mem + 768 in
  let ioctx = mem + 4864 in
  let r1 = wq_send_req(sa, buf, resp, 1, 1, 1, 1001, 1, 101, 0, 0, ioctx) in
  let r2 = wq_send_req(sa, buf, resp, 1, 1, 1, 1002, 2, 102, 0, 0, ioctx) in
  let r3 = wq_send_req(sa, buf, resp, 1, 1, 1, 1003, 3, 103, 0, 0, ioctx) in
  let r4 = wq_send_req(sa, buf, resp, 1, 1, 1, 1004, 4, 104, 0, 0, ioctx) in
  let th_got = wq_get_u64_le(resp, 8) in
  let th_exp = wq_exp_th_a(shards) in
  (r1 == 0 && r2 == 0 && r3 == 0 && r4 == 0 && th_got == th_exp) ? (
    let e1 = wq_emit_kv_u64(mem + 4608, 84, 72, 65, th_got) in 0
  ) : 21;

effect(mmap, net_tcp, read, write, close)
fn wq_phase_b_down(sa:int, mem:int) -> int =
  let buf = mem + 512 in
  let resp = mem + 640 in
  let ioctx = mem + 4864 in
  let r = wq_send_req(sa, buf, resp, 2, 2, 2, 2000, 0, 0, 0, 0, ioctx) in
  r == (0 - 111) ? (
    let e1 = wq_emit_kv_u64(mem + 4608, 69, 82, 82, 111) in 0
  ) : 22;

effect(mmap, net_tcp, read, write, close)
fn wq_phase_c_catchup(sa:int, mem:int) -> int =
  let buf = mem + 512 in
  let resp = mem + 640 in
  let shards = mem + 768 in
  let ioctx = mem + 4864 in
  let r1 = wq_send_req(sa, buf, resp, 1, 2, 2, 3001, 10, 201, 0, 0, ioctx) in
  let r2 = wq_send_req(sa, buf, resp, 1, 2, 2, 3002, 11, 202, 0, 0, ioctx) in
  let r3 = wq_send_req(sa, buf, resp, 1, 2, 2, 3003, 12, 203, 0, 0, ioctx) in
  let th_got = wq_get_u64_le(resp, 8) in
  let th_exp = wq_exp_th_c(shards) in
  let neg_term = wq_send_req(sa, buf, resp, 1, 1, 2, 3010, 99, 999, 0, 0, ioctx) in
  let neg_kep  = wq_send_req(sa, buf, resp, 1, 2, 1, 3011, 99, 999, 0, 0, ioctx) in
  let neg_mac  = wq_send_req(sa, buf, resp, 1, 2, 2, 3012, 99, 999, 0, 1, ioctx) in
  let r_q = wq_send_req(sa, buf, resp, 2, 2, 2, 3020, 0, 0, 0, 0, ioctx) in
  let th_after = wq_get_u64_le(resp, 8) in
  let r_sd = wq_send_req(sa, buf, resp, 3, 2, 2, 3021, 0, 0, 0, 0, ioctx) in
  (r1 == 0 && r2 == 0 && r3 == 0 && th_got == th_exp &&
   neg_term == 94 && neg_kep == 93 && neg_mac == 96 &&
   r_q == 0 && th_after == th_exp && r_sd == 0) ? (
    let e1 = wq_emit_kv_u64(mem + 4608, 84, 72, 67, th_after) in 0
  ) : (
    r1 != 0 ? 31 :
    r2 != 0 ? 32 :
    r3 != 0 ? 33 :
    th_got != th_exp ? 34 :
    neg_term != 94 ? 35 :
    neg_kep != 93 ? 36 :
    neg_mac != 96 ? 37 :
    th_after != th_exp ? 38 : 39
  );

effect(mmap, net_tcp, openat, read, write, fsync, close)
fn wq_run_replica_fd(mem:int, lfd:int, state_path:int, has_state:int) -> int =
  let meta = mem + 2304 in
  let shards = mem + 2560 in
  let sbuf = mem + 3200 in
  let st = mem + 4096 in
  let a1 = wq_put_u64_le(meta, 0, 1) in
  let a2 = wq_put_u64_le(meta, 8, 1) in
  let a3 = wq_put_u64_le(meta, 16, 0) in
  let ld = has_state != 0 ? wq_state_load(state_path, sbuf, meta, shards, st) : 0 in
  ld < 0 ? 11 : (
    let rctx = mem + 5120 in
    let p0 = wq_put_u64_le(rctx, 0, lfd) in
    let p1 = wq_put_u64_le(rctx, 8, mem) in
    let p2 = wq_put_u64_le(rctx, 16, state_path) in
    let p3 = wq_put_u64_le(rctx, 24, has_state) in
    let rc = iterate(wq_replica_step, 200, 0, rctx) in
    let c2 = sys_close(lfd) in
    rc == 2 ? 14 : 0
  );

effect(mmap, net_tcp, openat, read, write, fsync, close, unlinkat, proc, exit_group)
fn wq_selftest(mem:int) -> int =
  let sa = mem + 64 in
  let a1 = wq_fill_sa_loopback(sa, 39422) in
  let p = mem + 128 in
  let b0 = wq_put_u8(p, 0, 47) in let b1 = wq_put_u8(p, 1, 116) in
  let b2 = wq_put_u8(p, 2, 109) in let b3 = wq_put_u8(p, 3, 112) in
  let b4 = wq_put_u8(p, 4, 47) in let b5 = wq_put_u8(p, 5, 103) in
  let b6 = wq_put_u8(p, 6, 115) in let b7 = wq_put_u8(p, 7, 95) in
  let b8 = wq_put_u8(p, 8, 119) in let b9 = wq_put_u8(p, 9, 113) in
  let b10 = wq_put_u8(p, 10, 46) in let b11 = wq_put_u8(p, 11, 98) in
  let b12 = wq_put_u8(p, 12, 105) in let b13 = wq_put_u8(p, 13, 110) in
  let b14 = wq_put_u8(p, 14, 0) in
  let u0 = sys_unlinkat(0 - 100, p, 0) in
  let one = mem + 4352 in
  let o0 = wq_put_u32_le(one, 0, 1) in
  let lfd1 = sys_socket(2, 1, 0) in
  let so1 = sys_setsockopt(lfd1, 1, 2, one, 4) in
  let br1 = sys_bind(lfd1, sa, 16) in
  let lr1 = br1 == 0 ? sys_listen(lfd1, 16) : (0 - 1) in
  let pid1 = lr1 == 0 ? sys_fork() : (0 - 1) in
  let rc1 = lr1 != 0 ? 40 : pid1 == 0 ? (
    let r = wq_run_replica_fd(mem, lfd1, p, 1) in
    sys_exit(r)
  ) : (
    let a2 = wq_phase_a(sa, mem) in
    let sd1 = wq_send_req(sa, mem + 512, mem + 640, 3, 1, 1, 1099, 0, 0, 0, 0, mem + 4864) in
    let c1 = sys_close(lfd1) in
    let w1 = sys_wait4(pid1, mem + 4800, 0, 0) in
    (a2 == 0 && sd1 == 0) ? 0 : 41
  ) in
  let rc2 = rc1 == 0 ? wq_phase_b_down(sa, mem) : rc1 in
  let lfd2 = rc2 == 0 ? sys_socket(2, 1, 0) : (0 - 1) in
  let so2 = lfd2 >= 0 ? sys_setsockopt(lfd2, 1, 2, one, 4) : (0 - 1) in
  let br2 = lfd2 >= 0 ? sys_bind(lfd2, sa, 16) : (0 - 1) in
  let lr2 = br2 == 0 ? sys_listen(lfd2, 16) : (0 - 1) in
  let pid2 = lr2 == 0 ? sys_fork() : (0 - 1) in
  let rc3 = rc2 != 0 ? rc2 : lr2 != 0 ? 42 : (
    pid2 == 0 ? (
      let r = wq_run_replica_fd(mem, lfd2, p, 1) in
      sys_exit(r)
    ) : (
      let c = wq_phase_c_catchup(sa, mem) in
      let c2 = sys_close(lfd2) in
      let w2 = sys_wait4(pid2, mem + 4800, 0, 0) in
      c
    )
  ) in
  let u1 = sys_unlinkat(0 - 100, p, 0) in
  rc3;

effect(mmap, net_tcp, openat, read, write, fsync, close, unlinkat, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? sys_exit(1) : (
    let argc = cli_argc() + (argc_dummy & 0) in
    argc <= 1 ? (
      let rc = wq_selftest(mem) in
      sys_exit(rc)
    ) : (
      let m = cli_argv_ptr(1) in
      let sa = mem + 64 in
      let st = mem + 1536 in
      let ip = argc > 2 ? cli_argv_ptr(2) : 0 in
      let port = argc > 3 ? wq_parse_int(cli_argv_ptr(3), st) : 0 in
      let f1 = wq_fill_sa(sa, ip, port, st) in
      wq_mode_is(m, 114, 101, 112, 108, 105, 99, 97) == 1 ? (
        let sp = argc > 4 ? cli_argv_ptr(4) : 0 in
        let rc = wq_run_replica(mem, sa, sp, argc > 4 ? 1 : 0) in
        sys_exit(rc)
      ) :
      wq_mode_is(m, 112, 104, 97, 115, 101, 45, 97) == 1 ? (
        let rc = wq_phase_a(sa, mem) in
        sys_exit(rc)
      ) :
      wq_mode_is(m, 112, 104, 97, 115, 101, 45, 98) == 1 ? (
        let rc = wq_phase_b_down(sa, mem) in
        sys_exit(rc)
      ) :
      wq_mode_is(m, 112, 104, 97, 115, 101, 45, 99) == 1 ? (
        let rc = wq_phase_c_catchup(sa, mem) in
        sys_exit(rc)
      ) : sys_exit(9)
    )
  );
