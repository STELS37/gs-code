// tools/gs-swarm-daemon/gsd_sock_status.gs
// Minimal pure-GS zero-libc authenticated GHB3 health/status client for /run/gsd/gsd.sock.
// Usage:
//   gsd_sock_status [sock_path] [key_path]
// Defaults: /run/gsd/gsd.sock and /var/lib/gsd/auth.key
// Exit codes:
//   0 = valid GHB3 reply (prints GSD_STATUS_OK seq=<dec> th=<hex>)
//   2 = missing or short key file
//   3 = socket/connect/io error
//   4 = short/EOF reply or timeout
//   5 = invalid GHB3 magic or reply MAC mismatch

/// Store masked low byte into buffer at offset.
effect(mmap) fn gs_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Load masked unsigned byte from buffer at offset.
effect(mmap) fn gs_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Read little-endian 64-bit value from buffer at offset.
effect(mmap) fn gs_get_u64_le(b:int, o:int) -> int = buf_u64(b, o);

/// Write little-endian 64-bit value into buffer at offset.
effect(mmap) fn gs_put_u64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Apply 64-bit avalanche mixing function to input word.
effect(mmap) fn gs_mix64(x:int) -> int =
  let a = (x ^ ((x >> 30) & 17179869183)) in
  let b = a * 2654435761 in
  let c = (b ^ ((b >> 27) & 137438953471)) in
  let d = c * 2246822519 in
  (d ^ ((d >> 31) & 8589934591));

/// Derive authentication tag from key, challenge, and value.
effect(mmap) fn gs_auth_tag(key:int, chal:int, val:int) -> int =
  gs_mix64(gs_mix64(key ^ chal) ^ (val + 9973));

/// Write default gsd Unix socket path into buffer.
effect(mmap) fn gs_write_default_sock(dst:int) -> int =
  // "/run/gsd/gsd.sock\0"
  let a = buf_set_u64(dst, 0, 7238242479528833583) + buf_set_u64(dst, 8, 7165072175260722991) in
  let e = gs_sb(dst, 16, 107) + gs_sb(dst, 17, 0) in
  17 + ((a + e) & 0);

/// Write default gsd auth key file path into buffer.
effect(mmap) fn gs_write_default_key(dst:int) -> int =
  // "/var/lib/gsd/auth.key\0"
  let a = buf_set_u64(dst, 0, 7091318039309809199) + buf_set_u64(dst, 8, 8391720336851429167) in
  let e = gs_sb(dst, 16, 104) + gs_sb(dst, 17, 46) + gs_sb(dst, 18, 107) + gs_sb(dst, 19, 101) in
  let f = gs_sb(dst, 20, 121) + gs_sb(dst, 21, 0) in
  21 + ((a + e + f) & 0);

import "std/slice.gs"

/// Copy NUL-terminated C string into destination buffer offset.
effect(mmap) fn gs_copy_cstr(ctx:int, dst:int, src:int) -> int =
  let n = bslice_cstr_len(src, 107) in
  let _c = n > 0 ? bslice_copy_n(dst, 0, src, 0, n) : 0 in
  let _z = (n < 107 && gs_ub(src, n) == 0) ? gs_sb(dst, n, 0) : 0 in
  n + ((_c + _z + (ctx & 0)) & 0);

/// Iteration step extracting reversed decimal digits of u64.
effect(mmap) fn gs_put_u64_dec_step(pos:int, i:int, ctx:int) -> int =
  let v = gs_get_u64_le(ctx, 0) in
  let buf = gs_get_u64_le(ctx, 8) in
  let done = gs_ub(ctx, 16) in
  done == 1 ? pos : (
    let d = v % 10 in
    let nv = v / 10 in
    let u0 = gs_sb(buf, pos, 48 + d) in
    let u1 = gs_put_u64_le(ctx, 0, nv) in
    let u2 = nv == 0 ? gs_sb(ctx, 16, 1) : 0 in
    pos + 1 + ((u0 + u1 + u2) & 0)
  );

/// Iteration step reversing formatted decimal digits in place.
effect(mmap) fn gs_rev_step(k:int, i:int, ctx:int) -> int =
  let dst = gs_get_u64_le(ctx, 0) in
  let src = gs_get_u64_le(ctx, 8) in
  let n = gs_get_u64_le(ctx, 16) in
  let pos = gs_get_u64_le(ctx, 24) in
  i >= n ? k : (
    let u = gs_sb(dst, pos + i, gs_ub(src, n - 1 - i)) in
    k + 1 + (u & 0)
  );

/// Append formatted unsigned 64-bit decimal integer to buffer.
effect(mmap) fn gs_append_dec(ctx:int, tmp:int, dst:int, pos:int, v:int) -> int =
  let u0 = gs_put_u64_le(ctx, 0, v) in
  let u1 = gs_put_u64_le(ctx, 8, tmp) in
  let u2 = gs_sb(ctx, 16, 0) in
  let n = iterate(gs_put_u64_dec_step, 20, 0 + ((u0 + u1 + u2) & 0), ctx) in
  let r0 = gs_put_u64_le(ctx, 0, dst) in
  let r1 = gs_put_u64_le(ctx, 8, tmp) in
  let r2 = gs_put_u64_le(ctx, 16, n) in
  let r3 = gs_put_u64_le(ctx, 24, pos) in
  pos + iterate(gs_rev_step, 20, 0 + ((r0 + r1 + r2 + r3) & 0), ctx);

/// Convert 4-bit nibble value to lowercase ASCII hex character.
effect(mmap) fn gs_hex_nibble(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

/// Iteration step emitting one hex digit of 64-bit value.
effect(mmap) fn gs_append_hex16_step(pos:int, i:int, ctx:int) -> int =
  let dst = gs_get_u64_le(ctx, 0) in
  let v = gs_get_u64_le(ctx, 8) in
  let shift = (15 - i) * 4 in
  let u = gs_sb(dst, pos, gs_hex_nibble(v >> shift)) in
  pos + 1 + (u & 0);

/// Append 16-digit lowercase hex representation of 64-bit value.
effect(mmap) fn gs_append_hex16(ctx:int, dst:int, pos:int, v:int) -> int =
  let u0 = gs_put_u64_le(ctx, 0, dst) in
  let u1 = gs_put_u64_le(ctx, 8, v) in
  iterate(gs_append_hex16_step, 16, pos + ((u0 + u1) & 0), ctx);

/// Write status response header prefix into output buffer.
effect(mmap) fn gs_emit_hdr(dst:int) -> int =
  // "GSD_STATUS_OK seq="
  let a = buf_set_u64(dst, 0, 6071226489729471303) + buf_set_u64(dst, 8, 7310222127978730325) in
  let e = gs_sb(dst, 16, 113) + gs_sb(dst, 17, 61) in
  18 + ((a + e) & 0);

/// Iteration step writing remaining bytes to socket or stdout.
effect(mmap, write) fn gs_write_all_step(acc:int, i:int, ctx:int) -> int =
  let err = gs_get_u64_le(ctx, 32) in
  let off = gs_get_u64_le(ctx, 24) in
  let total = gs_get_u64_le(ctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = gs_get_u64_le(ctx, 0) in
    let buf = gs_get_u64_le(ctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (let u = gs_put_u64_le(ctx, 24, off + nw) in acc + nw + (u & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let u = gs_put_u64_le(ctx, 32, 1) in acc + (u & 0))
  );

/// Write total bytes from buffer to fd.
effect(mmap, write) fn gs_write_all(ctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let u0 = gs_put_u64_le(ctx, 0, fd) in
    let u1 = gs_put_u64_le(ctx, 8, buf) in
    let u2 = gs_put_u64_le(ctx, 16, total) in
    let u3 = gs_put_u64_le(ctx, 24, 0) in
    let u4 = gs_put_u64_le(ctx, 32, 0) in
    let _n = iterate(gs_write_all_step, 32, 0 + ((u0 + u1 + u2 + u3 + u4) & 0), ctx) in
    let err = gs_get_u64_le(ctx, 32) in
    let off = gs_get_u64_le(ctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Iteration step reading exact byte count from daemon socket.
effect(mmap, read) fn gs_read_exact_step(got:int, i:int, ctx:int) -> int =
  let fd = gs_get_u64_le(ctx, 0) in
  let buf = gs_get_u64_le(ctx, 8) in
  let want = gs_get_u64_le(ctx, 16) in
  let done = gs_ub(ctx, 24) in
  (done == 1 || got >= want) ? got : (
    let n = sys_read(fd, buf + got, want - got) in
    n <= 0 ? (let u = gs_sb(ctx, 24, 1) in got + (u & 0)) : (got + n)
  );

effect(mmap, net_tcp, fs_rw, read, write, close, exit_group)
/// Entry point querying gsd socket status.
fn main() -> int =
  let mem = sys_mmap_rw(4096) in
  let ctx = mem in
  let sa = mem + 128 in
  let key_path = mem + 320 in
  let kbuf = mem + 480 in
  let req_f = mem + 512 in
  let ack_f = mem + 560 in
  let tmp = mem + 640 in
  let out = mem + 768 in
  let ac = cli_argc() in
  let is_st = ac == 2 ? (
    let ap = cli_argv_ptr(1) in
    (gs_ub(ap, 0) == 45 && gs_ub(ap, 1) == 45 && gs_ub(ap, 2) == 115 && gs_ub(ap, 3) == 101 &&
     gs_ub(ap, 4) == 108 && gs_ub(ap, 5) == 102 && gs_ub(ap, 6) == 116 && gs_ub(ap, 7) == 101 &&
     gs_ub(ap, 8) == 115 && gs_ub(ap, 9) == 116 && gs_ub(ap, 10) == 0) ? 1 : 0
  ) : 0 in
  is_st == 1 ? (
    let wa0 = gs_write_all(ctx, 1, out, 0) in
    let wa1 = gs_write_all(ctx, 0 - 1, out, 1) in
    (wa0 == 0 && wa1 == (0 - 1)) ? (
      let w = sys_write(1, "GSD_SOCK_STATUS_SELFTEST=PASS\n", 30) in sys_exit(0 + (w & 0))
    ) : (
      let w = sys_write(2, "GSD_SOCK_STATUS_SELFTEST=FAIL\n", 30) in sys_exit(1 + (w & 0))
    )
  ) : (
  let slen = ac >= 2 ? gs_copy_cstr(ctx, sa + 2, cli_argv_ptr(1)) : gs_write_default_sock(sa + 2) in
  let _klen = ac >= 3 ? gs_copy_cstr(ctx, key_path, cli_argv_ptr(2)) : gs_write_default_key(key_path) in
  let kfd = sys_openat(0 - 100, key_path + ((_klen) & 0), 655360, 0) in
  kfd < 0 ? sys_exit(2) : (
    let kn = sys_read(kfd, kbuf, 8) in
    let _kc = sys_close(kfd) in
    kn != 8 ? sys_exit(2 + (_kc & 0)) : (
      let key = gs_get_u64_le(kbuf, 0) in
      let u0 = gs_sb(sa, 0, 1) + gs_sb(sa, 1, 0) in
      let fd = sys_socket(1, 1, 0) in
      fd < 0 ? sys_exit(3 + (u0 & 0)) : (
        let cr = sys_connect(fd, sa + (u0 & 0), 2 + slen + 1) in
        cr != 0 ? (let _cl = sys_close(fd) in sys_exit(3 + (_cl & 0))) : (
          let term = 1 in
          let kep = 1 in
          let meta = 1 | (kep << 16) in
          let tag = gs_auth_tag(key, term ^ kep, meta) in
          let _r0 = gs_put_u64_le(req_f, 0, 1212697417) in
          let _r1 = gs_put_u64_le(req_f, 8, meta) in
          let _r2 = gs_put_u64_le(req_f, 16, term) in
          let _r3 = gs_put_u64_le(req_f, 24, tag) in
          let wn = gs_write_all(ctx, fd, req_f + ((_r0 + _r1 + _r2 + _r3) & 0), 32) in
          wn != 32 ? (let _cl = sys_close(fd) in sys_exit(3 + (_cl & 0))) : (
            let c0 = gs_put_u64_le(ctx, 0, fd) in
            let c1 = gs_put_u64_le(ctx, 8, ack_f) in
            let c2 = gs_put_u64_le(ctx, 16, 32) in
            let c3 = gs_sb(ctx, 24, 0) in
            let rn = iterate(gs_read_exact_step, 32, 0 + ((c0 + c1 + c2 + c3) & 0), ctx) in
            let _cl = sys_close(fd) in
            rn != 32 ? sys_exit(4 + (_cl & 0)) : (
              let amagic = gs_get_u64_le(ack_f, 0) in
              let aseq = gs_get_u64_le(ack_f, 8) in
              let ath = gs_get_u64_le(ack_f, 16) in
              let atag = gs_get_u64_le(ack_f, 24) in
              let exp_tag = gs_auth_tag(key, term ^ kep, aseq ^ ath) in
              (amagic != 1212697417 || atag != exp_tag) ? sys_exit(5 + (_cl & 0)) : (
                let p0 = gs_emit_hdr(out) in
                let p1 = gs_append_dec(ctx, tmp, out, p0, aseq) in
                let u1 = gs_sb(out, p1, 32) + gs_sb(out, p1 + 1, 116) + gs_sb(out, p1 + 2, 104) + gs_sb(out, p1 + 3, 61) in
                let p2 = gs_append_hex16(ctx, out, p1 + 4 + (u1 & 0), ath) in
                let u2 = gs_sb(out, p2, 10) in
                let _wo = sys_write(1, out, p2 + 1 + (u2 & 0)) in
                sys_exit(0 + ((_wo + _cl) & 0))
              )
            )
          )
        )
      )
    )
  ));
