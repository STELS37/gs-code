// tools/gs-swarm-daemon/gsd_cas_bridge.gs
// Phase 3 Revolution Core: Live AF_UNIX Authenticated GHB3 Bridge + CAS State Attestation & RTT Bench
// Zero libc, zero /bin/sh, DET=2/2, talks directly to live /run/gsd/gsd.sock + /var/lib/gsd/auth.key

effect(mmap) fn ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

effect(mmap) fn rd64(b:int, o:int) -> int =
  ub(b, o) | (ub(b, o + 1) << 8) | (ub(b, o + 2) << 16) | (ub(b, o + 3) << 24) |
  (ub(b, o + 4) << 32) | (ub(b, o + 5) << 40) | (ub(b, o + 6) << 48) | (ub(b, o + 7) << 56);

effect(mmap) fn wr64(b:int, o:int, v:int) -> int =
  (sb(b, o, v & 255) + sb(b, o + 1, (v >> 8) & 255) +
   sb(b, o + 2, (v >> 16) & 255) + sb(b, o + 3, (v >> 24) & 255) +
   sb(b, o + 4, (v >> 32) & 255) + sb(b, o + 5, (v >> 40) & 255) +
   sb(b, o + 6, (v >> 48) & 255) + sb(b, o + 7, (v >> 56) & 255)) & 0;

effect(mmap) fn mix64(x:int) -> int =
  let a = x ^ ((x >> 30) & 17179869183) in
  let b = a * 2654435761 in
  let c = b ^ ((b >> 27) & 137438953471) in
  let d = c * 2246822519 in
  d ^ ((d >> 31) & 8589934591);

effect(mmap) fn auth_tag(key:int, chal:int, val:int) -> int =
  mix64(mix64(key ^ chal) ^ (val + 9973));

effect(mmap) fn write_sock_path(dst:int) -> int =
  let a = sb(dst, 0, 47) + sb(dst, 1, 114) + sb(dst, 2, 117) + sb(dst, 3, 110) in
  let b = sb(dst, 4, 47) + sb(dst, 5, 103) + sb(dst, 6, 115) + sb(dst, 7, 100) in
  let c = sb(dst, 8, 47) + sb(dst, 9, 103) + sb(dst, 10, 115) + sb(dst, 11, 100) in
  let d = sb(dst, 12, 46) + sb(dst, 13, 115) + sb(dst, 14, 111) + sb(dst, 15, 99) in
  let e = sb(dst, 16, 107) + sb(dst, 17, 0) in
  17 + ((a + b + c + d + e) & 0);

effect(mmap) fn write_key_path(dst:int) -> int =
  let a = sb(dst, 0, 47) + sb(dst, 1, 118) + sb(dst, 2, 97) + sb(dst, 3, 114) in
  let b = sb(dst, 4, 47) + sb(dst, 5, 108) + sb(dst, 6, 105) + sb(dst, 7, 98) in
  let c = sb(dst, 8, 47) + sb(dst, 9, 103) + sb(dst, 10, 115) + sb(dst, 11, 100) in
  let d = sb(dst, 12, 47) + sb(dst, 13, 97) + sb(dst, 14, 117) + sb(dst, 15, 116) in
  let e = sb(dst, 16, 104) + sb(dst, 17, 46) + sb(dst, 18, 107) + sb(dst, 19, 101) in
  let f = sb(dst, 20, 121) + sb(dst, 21, 0) in
  21 + ((a + b + c + d + e + f) & 0);

effect(mmap, time, clock_gettime)
fn now_us(ts:int) -> int =
  let r = sys_clock_gettime(1, ts) in
  rd64(ts, 0) * 1000000 + (rd64(ts, 8) / 1000) + (r & 0);

effect(mmap, read)
fn read_exact_step(got:int, i:int, ctx:int) -> int =
  let fd = rd64(ctx, 0) in
  let buf = rd64(ctx, 8) in
  let want = rd64(ctx, 16) in
  let done = ub(ctx, 24) in
  (done == 1 || got >= want) ? got : (
    let n = sys_read(fd, buf + got, want - got) in
    n <= 0 ? (let u = sb(ctx, 24, 1) in got + (u & 0)) : (got + n)
  );

effect(mmap, net_unix, socket, connect, read, write, close, time, clock_gettime)
fn probe_once(mem:int, key:int, slen:int, term:int) -> int =
  let sa = mem + 128 in
  let req = mem + 512 in
  let ack = mem + 560 in
  let ctx = mem in
  let t0 = now_us(mem + 64) in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? (0 - 3) : (
    let cr = sys_connect(fd, sa, 2 + slen + 1) in
    cr != 0 ? (let cl = sys_close(fd) in (0 - 3) + (cl & 0)) : (
      let kep = 1 in
      let meta = 1 | (kep << 16) in
      let tag = auth_tag(key, term ^ kep, meta) in
      let r0 = wr64(req, 0, 1212697417) + wr64(req, 8, meta) + wr64(req, 16, term) + wr64(req, 24, tag) in
      let wn = sys_write(fd, req + (r0 & 0), 32) in
      wn != 32 ? (let cl = sys_close(fd) in (0 - 4) + (cl & 0)) : (
        let c0 = wr64(ctx, 0, fd) + wr64(ctx, 8, ack) + wr64(ctx, 16, 32) + sb(ctx, 24, 0) in
        let rn = iterate(read_exact_step, 32, 0 + (c0 & 0), ctx) in
        let cl = sys_close(fd) in
        rn != 32 ? ((0 - 4) + (cl & 0)) : (
          let am = rd64(ack, 0) in
          let aseq = rd64(ack, 8) in
          let ath = rd64(ack, 16) in
          let atag = rd64(ack, 24) in
          let exp = auth_tag(key, term ^ kep, aseq ^ ath) in
          (am != 1212697417 || atag != exp) ? ((0 - 5) + (cl & 0)) : (
            let t1 = now_us(mem + 80) in
            let dt = t1 - t0 in
            let d = dt < 0 ? 0 : dt in
            let u1 = wr64(mem, 800, aseq) + wr64(mem, 808, ath) in
            d + ((u1 + cl) & 0)
          )
        )
      )
    )
  );

// Negative fail-closed probe: send corrupted MAC tag, expect daemon to reject (no valid GHB3 reply)
effect(mmap, net_unix, socket, connect, read, write, close)
fn probe_bad_mac(mem:int, key:int, slen:int) -> int =
  let sa = mem + 128 in
  let req = mem + 512 in
  let ack = mem + 560 in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? 0 : (
    let cr = sys_connect(fd, sa, 2 + slen + 1) in
    cr != 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let meta = 1 | (1 << 16) in
      let bad_tag = auth_tag(key, 0, meta) ^ 1 in
      let r0 = wr64(req, 0, 1212697417) + wr64(req, 8, meta) + wr64(req, 16, 1) + wr64(req, 24, bad_tag) in
      let wn = sys_write(fd, req + (r0 & 0), 32) in
      let rn = sys_read(fd, ack, 32) in
      let cl = sys_close(fd) in
      let ok_rej = (rn != 32 || rd64(ack, 0) != 1212697417) ? 1 : 0 in
      ok_rej + ((wn + cl) & 0)
    )
  );

effect(mmap, net_unix, socket, connect, read, write, close, time, clock_gettime)
fn bench_step(acc:int, i:int, mem:int) -> int =
  acc < 0 ? acc : (
    let key = rd64(mem, 816) in
    let slen = rd64(mem, 824) in
    let dt = probe_once(mem, key, slen, 1 + i) in
    dt < 0 ? dt : (
      let mn = rd64(mem, 832) in
      let mx = rd64(mem, 840) in
      let u1 = dt < mn ? wr64(mem, 832, dt) : 0 in
      let u2 = dt > mx ? wr64(mem, 840, dt) : 0 in
      acc + dt + ((u1 + u2) & 0)
    )
  );

effect(mmap) fn hex_ch(n:int) -> int =
  let d = n & 15 in d < 10 ? (48 + d) : (87 + d);

effect(mmap) fn fmt_hex16_step(pos:int, i:int, ctx:int) -> int =
  let dst = rd64(ctx, 0) in
  let v = rd64(ctx, 8) in
  let u = sb(dst, pos, hex_ch(v >> ((15 - i) * 4))) in
  pos + 1 + (u & 0);

effect(mmap) fn append_hex16(ctx:int, dst:int, pos:int, v:int) -> int =
  let u = wr64(ctx, 0, dst) + wr64(ctx, 8, v) in
  iterate(fmt_hex16_step, 16, pos + (u & 0), ctx);

effect(mmap) fn dec_step(st:int, i:int, mem:int) -> int =
  let v = st >> 8 in
  let c = st & 255 in
  (v == 0 && c > 0) ? st : (
    let d = v - (v / 10) * 10 in
    let u = sb(mem + 960, c, 48 + d) in
    ((v / 10) << 8) | (c + 1) + (u & 0)
  );

effect(mmap) fn rev_step(acc:int, i:int, mem:int) -> int =
  let dst = rd64(mem, 928) in
  let cnt = rd64(mem, 936) in
  acc + sb(dst, i, ub(mem + 960, cnt - 1 - i));

effect(mmap) fn append_dec(mem:int, dst:int, pos:int, val:int) -> int =
  let v = val < 0 ? 0 : val in
  let st = iterate(dec_step, 18, v << 8, mem) in
  let cnt = st & 255 in
  let u = wr64(mem, 928, dst + pos) + wr64(mem, 936, cnt) in
  let r = iterate(rev_step, cnt, 0 + (u & 0), mem) in
  pos + cnt + (r & 0);

effect(mmap) fn put_lit_hdr(o:int) -> int =
  // "GSD_CAS_BRIDGE_OK probes=100 seq="
  let a = sb(o, 0, 71) + sb(o, 1, 83) + sb(o, 2, 68) + sb(o, 3, 95) +
          sb(o, 4, 67) + sb(o, 5, 65) + sb(o, 6, 83) + sb(o, 7, 95) +
          sb(o, 8, 66) + sb(o, 9, 82) + sb(o, 10, 73) + sb(o, 11, 68) +
          sb(o, 12, 71) + sb(o, 13, 69) + sb(o, 14, 95) + sb(o, 15, 79) +
          sb(o, 16, 75) + sb(o, 17, 32) + sb(o, 18, 112) + sb(o, 19, 114) +
          sb(o, 20, 111) + sb(o, 21, 98) + sb(o, 22, 101) + sb(o, 23, 115) +
          sb(o, 24, 61) + sb(o, 25, 49) + sb(o, 26, 48) + sb(o, 27, 48) +
          sb(o, 28, 32) + sb(o, 29, 115) + sb(o, 30, 101) + sb(o, 31, 113) +
          sb(o, 32, 61) in
  33 + (a & 0);

effect(mmap, net_unix, socket, connect, fs_ro, read, write, close, time, clock_gettime, exit_group)
fn main(unused:int) -> int =
  let mem = sys_mmap_rw(4096) in
  mem <= 0 ? sys_exit(1) : (
    let sa = mem + 128 in
    let u_fam = sb(sa, 0, 1) + sb(sa, 1, 0) in
    let slen = write_sock_path(sa + 2) in
    let kp = mem + 320 in
    let klen = write_key_path(kp) in
    let kfd = sys_openat(0 - 100, kp + ((u_fam + klen) & 0), 0, 0) in
    kfd < 0 ? sys_exit(2) : (
      let kn = sys_read(kfd, mem + 480, 8) in
      let kc = sys_close(kfd) in
      kn != 8 ? sys_exit(2 + (kc & 0)) : (
        let key = rd64(mem + 480, 0) in
        let ui = wr64(mem, 816, key) + wr64(mem, 824, slen) + wr64(mem, 832, 999999999) + wr64(mem, 840, 0) in
        let total_us = iterate(bench_step, 100, 0 + (ui & 0), mem) in
        total_us < 0 ? sys_exit(5) : (
          let bad_rej = probe_bad_mac(mem, key, slen) in
          bad_rej != 1 ? sys_exit(6) : (
            let aseq = rd64(mem, 800) in
            let ath = rd64(mem, 808) in
            let mn = rd64(mem, 832) in
            let mx = rd64(mem, 840) in
            let avg = total_us / 100 in
            let stamp = auth_tag(key, aseq ^ ath, 1712194227) in
            let o = mem + 1024 in
            let p0 = put_lit_hdr(o) in
            let p1 = append_dec(mem, o, p0, aseq) in
            let u1 = sb(o, p1, 32) + sb(o, p1 + 1, 116) + sb(o, p1 + 2, 104) + sb(o, p1 + 3, 61) in
            let p2 = append_hex16(mem, o, p1 + 4 + (u1 & 0), ath) in
            let u2 = sb(o, p2, 32) + sb(o, p2 + 1, 97) + sb(o, p2 + 2, 118) + sb(o, p2 + 3, 103) +
                     sb(o, p2 + 4, 95) + sb(o, p2 + 5, 117) + sb(o, p2 + 6, 115) + sb(o, p2 + 7, 61) in
            let p3 = append_dec(mem, o, p2 + 8 + (u2 & 0), avg) in
            let u3 = sb(o, p3, 32) + sb(o, p3 + 1, 109) + sb(o, p3 + 2, 105) + sb(o, p3 + 3, 110) +
                     sb(o, p3 + 4, 95) + sb(o, p3 + 5, 117) + sb(o, p3 + 6, 115) + sb(o, p3 + 7, 61) in
            let p4 = append_dec(mem, o, p3 + 8 + (u3 & 0), mn) in
            let u4 = sb(o, p4, 32) + sb(o, p4 + 1, 109) + sb(o, p4 + 2, 97) + sb(o, p4 + 3, 120) +
                     sb(o, p4 + 4, 95) + sb(o, p4 + 5, 117) + sb(o, p4 + 6, 115) + sb(o, p4 + 7, 61) in
            let p5 = append_dec(mem, o, p4 + 8 + (u4 & 0), mx) in
            let u5 = sb(o, p5, 32) + sb(o, p5 + 1, 115) + sb(o, p5 + 2, 116) + sb(o, p5 + 3, 97) +
                     sb(o, p5 + 4, 109) + sb(o, p5 + 5, 112) + sb(o, p5 + 6, 61) in
            let p6 = append_hex16(mem, o, p5 + 7 + (u5 & 0), stamp) in
            let u6 = sb(o, p6, 32) + sb(o, p6 + 1, 98) + sb(o, p6 + 2, 97) + sb(o, p6 + 3, 100) +
                     sb(o, p6 + 4, 95) + sb(o, p6 + 5, 109) + sb(o, p6 + 6, 97) + sb(o, p6 + 7, 99) +
                     sb(o, p6 + 8, 95) + sb(o, p6 + 9, 114) + sb(o, p6 + 10, 101) + sb(o, p6 + 11, 106) +
                     sb(o, p6 + 12, 61) + sb(o, p6 + 13, 49) + sb(o, p6 + 14, 10) in
            let w = sys_write(1, o, p6 + 15 + (u6 & 0)) in
            sys_exit(w == p6 + 15 ? 0 : 7)
          )
        )
      )
    )
  );
