// Pure-GS zero-libc replacement for /opt/server-guard/linux/mesh_heartbeat.py
// Location: tools/gs-fleet-monitor/mesh_heartbeat.gs (outside std/ moratorium).
// Exact CLI & JSON contract:
//   mesh_heartbeat.elf --selftest
//   mesh_heartbeat.elf --config /etc/server-guard/mesh-heartbeat-<node>.json
// Single fixed 64 KiB mmap arena, zero heap, zero libc, strict validation.

effect(mmap) fn mh_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn mh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn mh_rd32(b:int, o:int) -> int =
  mh_gb(b, o) | (mh_gb(b, o + 1) << 8) | (mh_gb(b, o + 2) << 16) | (mh_gb(b, o + 3) << 24);

effect(mmap)
fn mh_wr64(b:int, o:int, v:int) -> int =
  let z0 = mh_sb(b, o, v & 255) in
  let z1 = mh_sb(b, o + 1, (v >> 8) & 255) in
  let z2 = mh_sb(b, o + 2, (v >> 16) & 255) in
  let z3 = mh_sb(b, o + 3, (v >> 24) & 255) in
  let z4 = mh_sb(b, o + 4, (v >> 32) & 255) in
  let z5 = mh_sb(b, o + 5, (v >> 40) & 255) in
  let z6 = mh_sb(b, o + 6, (v >> 48) & 255) in
  let z7 = mh_sb(b, o + 7, (v >> 56) & 255) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

effect(mmap)
fn mh_rd64(b:int, o:int) -> int =
  mh_gb(b, o) | (mh_gb(b, o + 1) << 8) | (mh_gb(b, o + 2) << 16) | (mh_gb(b, o + 3) << 24)
  | (mh_gb(b, o + 4) << 32) | (mh_gb(b, o + 5) << 40) | (mh_gb(b, o + 6) << 48) | (mh_gb(b, o + 7) << 56);

effect(mmap)
fn mh_copy_argv_step(b:int, i:int) -> int =
  let aidx = mh_rd64(b, 13328) in
  let dst = mh_rd64(b, 13336) in
  let cur = mh_rd64(b, 13352) in
  let done = mh_rd64(b, 13432) in
  done != 0 ? b : (
    let c = cli_argv_byte(aidx, cur) & 255 in
    c == 0 ? (let z1 = mh_sb(b, dst + cur, 0) in let z2 = mh_wr64(b, 13432, 1) in b + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(b, dst + cur, c) in let z2 = mh_wr64(b, 13352, cur + 1) in b + ((z1 + z2) & 0)));

effect(mmap)
fn mh_copy_argv(b:int, aidx:int, dst:int, max_len:int) -> int =
  let z0 = mh_wr64(b, 13328, aidx) in
  let z1 = mh_wr64(b, 13336, dst) in
  let z2 = mh_wr64(b, 13344, max_len) in
  let z3 = mh_wr64(b, 13352, 0) in
  let z4 = mh_wr64(b, 13432, 0) in
  let z5 = iterate(mh_copy_argv_step, max_len, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  let len = mh_rd64(z5, 13352) in
  let z6 = mh_sb(z5, dst + len, 0) in
  len + (z6 & 0);

effect(mmap)
fn mh_cstr_len_step(b:int, i:int) -> int =
  let src = mh_rd64(b, 13368) in
  let cur = mh_rd64(b, 13352) in
  let done = mh_rd64(b, 13432) in
  done != 0 ? b : (
    mh_gb(b, src + cur) == 0 ? (let z1 = mh_wr64(b, 13432, 1) in b + (z1 & 0)) :
                               (let z1 = mh_wr64(b, 13352, cur + 1) in b + (z1 & 0)));

effect(mmap)
fn mh_cstr_len(b:int, src:int, max_len:int) -> int =
  let z0 = mh_wr64(b, 13368, src) in
  let z1 = mh_wr64(b, 13352, 0) in
  let z2 = mh_wr64(b, 13432, 0) in
  let z3 = iterate(mh_cstr_len_step, max_len, b + ((z0 + z1 + z2) & 0)) in
  mh_rd64(z3, 13352);

effect(mmap)
fn mh_eq_step(b:int, i:int) -> int =
  let a = mh_rd64(b, 13368) in
  let c = mh_rd64(b, 13336) in
  let ok = mh_rd64(b, 13360) in
  let idx = mh_rd64(b, 13352) in
  ok == 0 ? b : (
    let ba = mh_gb(b, a + idx) in
    let bc = mh_gb(b, c + idx) in
    let z0 = ba != bc ? mh_wr64(b, 13360, 0) : 0 in
    let z1 = mh_wr64(b, 13352, idx + 1) in
    b + ((z0 + z1) & 0));

effect(mmap)
fn mh_cstr_eq(b:int, a:int, c:int, max_len:int) -> int =
  let la = mh_cstr_len(b, a, max_len) in
  let lc = mh_cstr_len(b, c, max_len) in
  la != lc ? 0 : (
    let z0 = mh_wr64(b, 13368, a) in
    let z1 = mh_wr64(b, 13336, c) in
    let z2 = mh_wr64(b, 13360, 1) in
    let z3 = mh_wr64(b, 13352, 0) in
    let z4 = iterate(mh_eq_step, la, b + ((z0 + z1 + z2 + z3) & 0)) in
    mh_rd64(z4, 13360));

effect(mmap)
fn mh_copy_step(b:int, i:int) -> int =
  let src = mh_rd64(b, 13368) in
  let dst = mh_rd64(b, 13336) in
  let idx = mh_rd64(b, 13352) in
  let z0 = mh_sb(b, dst + idx, mh_gb(b, src + idx)) in
  let z1 = mh_wr64(b, 13352, idx + 1) in
  b + ((z0 + z1) & 0);

effect(mmap)
fn mh_copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  let z0 = mh_wr64(b, 13368, src) in
  let z1 = mh_wr64(b, 13336, dst) in
  let z2 = mh_wr64(b, 13352, 0) in
  let z3 = iterate(mh_copy_step, n, b + ((z0 + z1 + z2) & 0)) in
  z3 & 0;

effect(mmap) fn mh_out_reset(b:int) -> int = mh_wr64(b, 13376, 0);

effect(mmap)
fn mh_out_cstr(b:int, src:int, max_len:int) -> int =
  let n = mh_rd64(b, 13376) in
  let l = mh_cstr_len(b, src, max_len) in
  n + l >= 1000 ? 0 : (let z0 = mh_copy_bytes(b, src, 12288 + n, l) in let z1 = mh_wr64(b, 13376, n + l) in (z0 + z1) & 0);

effect(mmap, write)
fn mh_out_flush(b:int, fd:int) -> int =
  let n = mh_rd64(b, 13376) in
  sys_write(fd, b + 12288, n);

effect(mmap)
fn mh_match_at(b:int, pos:int, key_off:int, key_len:int) -> int =
  let z0 = mh_wr64(b, 13368, pos) in
  let z1 = mh_wr64(b, 13336, key_off) in
  let z2 = mh_wr64(b, 13360, 1) in
  let z3 = mh_wr64(b, 13352, 0) in
  let z4 = iterate(mh_eq_step, key_len, b + ((z0 + z1 + z2 + z3) & 0)) in
  mh_rd64(z4, 13360);

effect(mmap)
fn mh_find_key_step(b:int, i:int) -> int =
  let fp = mh_rd64(b, 13416) in
  fp >= 0 ? b : (
    let pos = mh_rd64(b, 13384) in
    let endp = mh_rd64(b, 13392) in
    let koff = mh_rd64(b, 13400) in
    let klen = mh_rd64(b, 13408) in
    pos + klen + 2 >= endp ? b : (
      let q0 = mh_gb(b, pos) in
      let q1 = mh_gb(b, pos + klen + 1) in
      let hit = (q0 == 34 && q1 == 34) ? mh_match_at(b, pos + 1, koff, klen) : 0 in
      hit == 1 ? (
        let z0 = mh_wr64(b, 13416, pos + klen + 2) in b + (z0 & 0)
      ) : (
        let z0 = mh_wr64(b, 13384, pos + 1) in b + (z0 & 0)
      )));

effect(mmap)
fn mh_skip_ws_colon_step(b:int, i:int) -> int =
  let pos = mh_rd64(b, 13384) in
  let endp = mh_rd64(b, 13392) in
  pos >= endp ? b : (
    let c = mh_gb(b, pos) in
    (c == 32 || c == 9 || c == 10 || c == 13 || c == 58) ?
      (let z0 = mh_wr64(b, 13384, pos + 1) in b + (z0 & 0)) : b);

effect(mmap)
fn mh_copy_jstr_step(b:int, i:int) -> int =
  let done = mh_rd64(b, 13432) in
  done != 0 ? b : (
    let pos = mh_rd64(b, 13384) in
    let endp = mh_rd64(b, 13392) in
    let dst = mh_rd64(b, 13336) in
    let cur = mh_rd64(b, 13352) in
    let mx = mh_rd64(b, 13344) in
    pos >= endp ? (let z0 = mh_wr64(b, 13432, 2) in b + (z0 & 0)) : (
      let c = mh_gb(b, pos) in
      c == 34 ? (
        let z0 = mh_sb(b, dst + cur, 0) in
        let z1 = mh_wr64(b, 13432, 1) in
        b + ((z0 + z1) & 0)
      ) : (
        (c == 92 || cur + 1 >= mx) ? (
          let z0 = mh_wr64(b, 13432, 2) in b + (z0 & 0)
        ) : (
          let z0 = mh_sb(b, dst + cur, c) in
          let z1 = mh_wr64(b, 13352, cur + 1) in
          let z2 = mh_wr64(b, 13384, pos + 1) in
          b + ((z0 + z1 + z2) & 0)
        ))));

effect(mmap)
fn mh_json_get_str(b:int, joff:int, jlen:int, koff:int, dst:int, max_len:int) -> int =
  let klen = mh_cstr_len(b, koff, 64) in
  let z0 = mh_wr64(b, 13384, joff) in
  let z1 = mh_wr64(b, 13392, joff + jlen) in
  let z2 = mh_wr64(b, 13400, koff) in
  let z3 = mh_wr64(b, 13408, klen) in
  let z4 = mh_wr64(b, 13416, -1) in
  let z5 = iterate(mh_find_key_step, jlen, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  let fp = mh_rd64(z5, 13416) in
  fp < 0 ? 0 : (
    let z6 = mh_wr64(z5, 13384, fp) in
    let z7 = iterate(mh_skip_ws_colon_step, 32, z5 + (z6 & 0)) in
    let p = mh_rd64(z7, 13384) in
    (p >= joff + jlen || mh_gb(z7, p) != 34) ? 0 : (
      let z8 = mh_wr64(z7, 13384, p + 1) in
      let z9 = mh_wr64(z7, 13336, dst) in
      let z10 = mh_wr64(z7, 13344, max_len) in
      let z11 = mh_wr64(z7, 13352, 0) in
      let z12 = mh_wr64(z7, 13432, 0) in
      let z13 = iterate(mh_copy_jstr_step, max_len, z7 + ((z8 + z9 + z10 + z11 + z12) & 0)) in
      let st = mh_rd64(z13, 13432) in
      st == 1 ? 1 : 0));

effect(mmap)
fn mh_parse_int_step(b:int, i:int) -> int =
  let done = mh_rd64(b, 13432) in
  done != 0 ? b : (
    let pos = mh_rd64(b, 13384) in
    let endp = mh_rd64(b, 13392) in
    pos >= endp ? (let z0 = mh_wr64(b, 13432, 1) in b + (z0 & 0)) : (
      let c = mh_gb(b, pos) in
      (c >= 48 && c <= 57) ? (
        let v = mh_rd64(b, 13424) * 10 + (c - 48) in
        let z0 = mh_wr64(b, 13424, v) in
        let z1 = mh_wr64(b, 13352, mh_rd64(b, 13352) + 1) in
        let z2 = mh_wr64(b, 13384, pos + 1) in
        b + ((z0 + z1 + z2) & 0)
      ) : (let z0 = mh_wr64(b, 13432, 1) in b + (z0 & 0))));

effect(mmap)
fn mh_json_get_int(b:int, joff:int, jlen:int, koff:int) -> int =
  let klen = mh_cstr_len(b, koff, 64) in
  let z0 = mh_wr64(b, 13384, joff) in
  let z1 = mh_wr64(b, 13392, joff + jlen) in
  let z2 = mh_wr64(b, 13400, koff) in
  let z3 = mh_wr64(b, 13408, klen) in
  let z4 = mh_wr64(b, 13416, -1) in
  let z5 = iterate(mh_find_key_step, jlen, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  let fp = mh_rd64(z5, 13416) in
  fp < 0 ? -1 : (
    let z6 = mh_wr64(z5, 13384, fp) in
    let z7 = iterate(mh_skip_ws_colon_step, 32, z5 + (z6 & 0)) in
    let z8 = mh_wr64(z7, 13424, 0) in
    let z9 = mh_wr64(z7, 13352, 0) in
    let z10 = mh_wr64(z7, 13432, 0) in
    let z11 = iterate(mh_parse_int_step, 16, z7 + ((z8 + z9 + z10) & 0)) in
    mh_rd64(z11, 13352) == 0 ? -1 : mh_rd64(z11, 13424));

effect(mmap)
fn mh_valid_ip_step(b:int, i:int) -> int =
  let ok = mh_rd64(b, 13432) in
  ok == 0 ? b : (
    let src = mh_rd64(b, 13368) in
    let idx = mh_rd64(b, 13352) in
    let c = mh_gb(b, src + idx) in
    let is_d = (c >= 48 && c <= 57) ? 1 : 0 in
    let is_h = ((c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0 in
    let is_s = (c == 46 || c == 58) ? 1 : 0 in
    let z0 = (is_d + is_h + is_s == 0) ? mh_wr64(b, 13432, 0) : 0 in
    let zs = is_s == 1 ? mh_wr64(b, 13424, mh_rd64(b, 13424) + 1) : 0 in
    let z1 = mh_wr64(b, 13352, idx + 1) in
    b + ((z0 + zs + z1) & 0));

effect(mmap)
fn mh_valid_ip(b:int, off:int) -> int =
  let l = mh_cstr_len(b, off, 65) in
  (l == 0 || l > 64) ? 0 : (
    let z0 = mh_wr64(b, 13368, off) in
    let z1 = mh_wr64(b, 13352, 0) in
    let z2 = mh_wr64(b, 13432, 1) in
    let zs = mh_wr64(b, 13424, 0) in
    let z3 = iterate(mh_valid_ip_step, l, b + ((z0 + z1 + z2 + zs) & 0)) in
    (mh_rd64(z3, 13432) == 1 && mh_rd64(z3, 13424) >= 1) ? 1 : 0);

effect(mmap, write)
fn mh_emit_err(b:int, err_off:int, msg_off:int) -> int =
  let z0 = mh_out_reset(b) in
  let z1 = mh_out_cstr(b, 14800, 32) in
  let z2 = mh_out_cstr(b, err_off, 64) in
  let z3 = mh_out_cstr(b, 14832, 32) in
  let z4 = mh_out_cstr(b, msg_off, 128) in
  let z5 = mh_out_cstr(b, 14864, 16) in
  let z6 = mh_out_flush(b, 1) in
  1 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

effect(mmap, write)
fn mh_emit_ok(b:int, node_off:int, host_off:int, seen_off:int) -> int =
  let z0 = mh_out_reset(b) in
  let z1 = mh_out_cstr(b, 14896, 32) in
  let z2 = mh_out_cstr(b, node_off, 16) in
  let z3 = mh_out_cstr(b, 14928, 32) in
  let z4 = mh_out_cstr(b, host_off, 64) in
  let z5 = mh_out_cstr(b, 14960, 32) in
  let z6 = mh_out_cstr(b, seen_off, 64) in
  let z7 = mh_out_cstr(b, 14864, 16) in
  let z8 = mh_out_flush(b, 1) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;

effect(mmap)
fn mh_valid_node(b:int, off:int) -> int =
  (mh_cstr_eq(b, off, 14336, 16) == 1 ||
   mh_cstr_eq(b, off, 14344, 16) == 1 ||
   mh_cstr_eq(b, off, 14352, 16) == 1 ||
   mh_cstr_eq(b, off, 14360, 16) == 1) ? 1 : 0;

effect(mmap, openat, read, close)
fn mh_read_file(b:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, b + path_off, 0, 0) in
  fd < 0 ? -1 : (
    let nr = sys_read(fd, b + dst_off, max_len - 1) in
    let zc = sys_close(fd) in
    nr < 0 ? -1 : (let zz = mh_sb(b, dst_off + nr, 0) in nr + ((zc + zz) & 0)));

effect(mmap, openat, close)
fn mh_file_exists(b:int, path_off:int) -> int =
  let fd = sys_openat(-100, b + path_off, 0, 0) in
  fd < 0 ? 0 : (let zc = sys_close(fd) in 1 + (zc & 0));

effect(mmap)
fn mh_cat2(b:int, a:int, c:int, dst:int) -> int =
  let la = mh_cstr_len(b, a, 256) in
  let lc = mh_cstr_len(b, c, 256) in
  let z0 = mh_copy_bytes(b, a, dst, la) in
  let z1 = mh_copy_bytes(b, c, dst + la, lc) in
  let z2 = mh_sb(b, dst + la + lc, 0) in
  la + lc + ((z0 + z1 + z2) & 0);

effect(mmap)
fn mh_cat3(b:int, a:int, sep:int, c:int, dst:int) -> int =
  let la = mh_cstr_len(b, a, 128) in
  let lc = mh_cstr_len(b, c, 128) in
  let z0 = mh_copy_bytes(b, a, dst, la) in
  let z1 = mh_sb(b, dst + la, sep) in
  let z2 = mh_copy_bytes(b, c, dst + la + 1, lc) in
  let z3 = mh_sb(b, dst + la + 1 + lc, 0) in
  la + 1 + lc + ((z0 + z1 + z2 + z3) & 0);

effect(mmap, openat, read, write, close, proc, exit_group)
fn mh_run_ssh(b:int) -> int =
  let c0 = mh_cat3(b, 9728, 64, 9472, 11520) in
  let c1 = mh_cat2(b, 15264, 10496, 11648) in
  let c2 = mh_cat3(b, 15360, 32, 9216, 12032) in
  let a0 = mh_wr64(b, 13568 + 0, b + 15040) in
  let a1 = mh_wr64(b, 13568 + 8, b + 15072) in
  let a2 = mh_wr64(b, 13568 + 16, b + 9984) in
  let a3 = mh_wr64(b, 13568 + 24, b + 15080) in
  let a4 = mh_wr64(b, 13568 + 32, b + 15088) in
  let a5 = mh_wr64(b, 13568 + 40, b + 15080) in
  let a6 = mh_wr64(b, 13568 + 48, b + 15120) in
  let a7 = mh_wr64(b, 13568 + 56, b + 15080) in
  let a8 = mh_wr64(b, 13568 + 64, b + 15152) in
  let a9 = mh_wr64(b, 13568 + 72, b + 15080) in
  let a10 = mh_wr64(b, 13568 + 80, b + 15200) in
  let a11 = mh_wr64(b, 13568 + 88, b + 15080) in
  let a12 = mh_wr64(b, 13568 + 96, b + 11648) in
  let a13 = mh_wr64(b, 13568 + 104, b + 15080) in
  let a14 = mh_wr64(b, 13568 + 112, b + 15296) in
  let a15 = mh_wr64(b, 13568 + 120, b + 15080) in
  let a16 = mh_wr64(b, 13568 + 128, b + 15328) in
  let a17 = mh_wr64(b, 13568 + 136, b + 11520) in
  let a18 = mh_wr64(b, 13568 + 144, b + 12032) in
  let a19 = mh_wr64(b, 13568 + 152, 0) in
  let e0 = mh_wr64(b, 13760 + 0, b + 15392) in
  let e1 = mh_wr64(b, 13760 + 8, b + 15424) in
  let e2 = mh_wr64(b, 13760 + 16, 0) in
  let pr = sys_pipe2(b + 13312, 0) in
  pr < 0 ? -1 : (
    let rfd = mh_rd32(b, 13312) in
    let wfd = mh_rd32(b, 13316) in
    let pid = sys_fork() in
    pid < 0 ? (let z1 = sys_close(rfd) in let z2 = sys_close(wfd) in -1) : (
      pid == 0 ? (
        let cr = sys_close(rfd) in
        let d1 = sys_dup2(wfd, 1) in
        let d2 = sys_dup2(wfd, 2) in
        let cw = sys_close(wfd) in
        let dn = sys_openat(-100, b + 15440, 0, 0) in
        let d0 = dn >= 0 ? sys_dup2(dn, 0) : 0 in
        let cd = dn >= 0 ? sys_close(dn) : 0 in
        let ex = sys_execve(b + 15040, b + 13568, b + 13760) in
        sys_exit(127 + ((cr + d1 + d2 + cw + d0 + cd + ex) & 0))
      ) : (
        let cw = sys_close(wfd) in
        let nr = sys_read(rfd, b + 5120, 4095) in
        let cr = sys_close(rfd) in
        let n_ok = nr >= 0 ? nr : 0 in
        let zz = mh_sb(b, 5120 + n_ok, 0) in
        let wl = mh_wr64(b, 13376, n_ok) in
        let w4 = sys_wait4(pid, b + 13320, 0, 0) in
        let st = mh_rd32(b, 13320) in
        ((st & 127) != 0 ? 128 : ((st >> 8) & 255)) + ((c0 + c1 + c2 + a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15 + a16 + a17 + a18 + a19 + e0 + e1 + e2 + cw + cr + zz + wl + w4) & 0))));

effect(mmap, openat, read, write, close, proc, exit_group)
fn mh_run_config_json(b:int, jlen:int) -> int =
  let sv = mh_json_get_int(b, 1024, jlen, 14400) in
  sv != 1 ? mh_emit_err(b, 15504, 15536) : (
    let ok_n = mh_json_get_str(b, 1024, jlen, 14432, 9216, 64) in
    (ok_n != 1 || mh_valid_node(b, 9216) != 1) ? mh_emit_err(b, 15504, 15568) : (
      let ok_h = mh_json_get_str(b, 1024, jlen, 14464, 9472, 128) in
      (ok_h != 1 || mh_valid_ip(b, 9472) != 1) ? mh_emit_err(b, 15504, 15600) : (
        let ok_u = mh_json_get_str(b, 1024, jlen, 14496, 9728, 64) in
        (ok_u != 1 || mh_cstr_eq(b, 9728, 14656, 64) != 1) ? mh_emit_err(b, 15504, 15632) : (
          let ok_i = mh_json_get_str(b, 1024, jlen, 14528, 9984, 512) in
          (ok_i != 1 || mh_gb(b, 9984) != 47 || mh_file_exists(b, 9984) != 1) ? mh_emit_err(b, 15504, 15664) : (
            let ok_k = mh_json_get_str(b, 1024, jlen, 14560, 10496, 512) in
            (ok_k != 1 || mh_gb(b, 10496) != 47 || mh_file_exists(b, 10496) != 1) ? mh_emit_err(b, 15504, 15696) : (
              let rc = mh_run_ssh(b) in
              rc != 0 ? mh_emit_err(b, 15728, 15760) : (
                let rlen = mh_rd64(b, 13376) in
                let rsv = mh_json_get_int(b, 5120, rlen, 14400) in
                let rok_n = mh_json_get_str(b, 5120, rlen, 14432, 16384, 64) in
                let rok_hb = mh_json_get_str(b, 5120, rlen, 14592, 11264, 64) in
                let rok_ts = mh_json_get_str(b, 5120, rlen, 14624, 11008, 64) in
                (rsv != 1 || rok_n != 1 || mh_cstr_eq(b, 16384, 9216, 64) != 1 ||
                 rok_hb != 1 || mh_cstr_eq(b, 11264, 14688, 64) != 1 || rok_ts != 1) ?
                  mh_emit_err(b, 15792, 15824) :
                  mh_emit_ok(b, 9216, 9472, 11008))))))));

effect(mmap, write)
fn mh_selftest(b:int) -> int =
  let c1 = mh_valid_node(b, 14336) in
  let c2 = mh_valid_node(b, 14360) in
  let c3 = mh_valid_node(b, 14656) == 0 ? 1 : 0 in
  let c4 = mh_valid_ip(b, 15872) in
  let c5 = mh_valid_ip(b, 14336) == 0 ? 1 : 0 in
  let jlen = mh_cstr_len(b, 15904, 256) in
  let sv = mh_json_get_int(b, 15904, jlen, 14400) in
  let c6 = sv == 1 ? 1 : 0 in
  let ok_n = mh_json_get_str(b, 15904, jlen, 14432, 16384, 64) in
  let c7 = (ok_n == 1 && mh_cstr_eq(b, 16384, 14336, 16) == 1) ? 1 : 0 in
  let ok_hb = mh_json_get_str(b, 15904, jlen, 14592, 16448, 64) in
  let c8 = (ok_hb == 1 && mh_cstr_eq(b, 16448, 14688, 16) == 1) ? 1 : 0 in
  let ok = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 in
  let zw = ok == 8 ? sys_write(1, "MESH_HEARTBEAT_SELFTEST=8/8 PASS
", 33) :
                     sys_write(2, "MESH_HEARTBEAT_SELFTEST=FAIL
", 29) in
  let mask = c1 + c2*2 + c3*4 + c4*8 + c5*16 + c6*32 + c7*64 + c8*128 in
  (ok == 8 ? 0 : mask) + (zw & 0);

effect(mmap) fn mh_p_de(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 100) in
  let z1 = mh_sb(b, o + 1, 101) in
  let z2 = mh_sb(b, o + 2, 0) in
  (z0 + z1 + z2) & 0;
effect(mmap) fn mh_p_fn(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 102) in
  let z1 = mh_sb(b, o + 1, 110) in
  let z2 = mh_sb(b, o + 2, 0) in
  (z0 + z1 + z2) & 0;
effect(mmap) fn mh_p_ru1(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 114) in
  let z1 = mh_sb(b, o + 1, 117) in
  let z2 = mh_sb(b, o + 2, 49) in
  let z3 = mh_sb(b, o + 3, 0) in
  (z0 + z1 + z2 + z3) & 0;
effect(mmap) fn mh_p_ru2(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 114) in
  let z1 = mh_sb(b, o + 1, 117) in
  let z2 = mh_sb(b, o + 2, 50) in
  let z3 = mh_sb(b, o + 3, 0) in
  (z0 + z1 + z2 + z3) & 0;
effect(mmap) fn mh_p_k_sv(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 115) in
  let z1 = mh_sb(b, o + 1, 99) in
  let z2 = mh_sb(b, o + 2, 104) in
  let z3 = mh_sb(b, o + 3, 101) in
  let z4 = mh_sb(b, o + 4, 109) in
  let z5 = mh_sb(b, o + 5, 97) in
  let z6 = mh_sb(b, o + 6, 95) in
  let z7 = mh_sb(b, o + 7, 118) in
  let z8 = mh_sb(b, o + 8, 101) in
  let z9 = mh_sb(b, o + 9, 114) in
  let z10 = mh_sb(b, o + 10, 115) in
  let z11 = mh_sb(b, o + 11, 105) in
  let z12 = mh_sb(b, o + 12, 111) in
  let z13 = mh_sb(b, o + 13, 110) in
  let z14 = mh_sb(b, o + 14, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14) & 0;
effect(mmap) fn mh_p_k_node(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 110) in
  let z1 = mh_sb(b, o + 1, 111) in
  let z2 = mh_sb(b, o + 2, 100) in
  let z3 = mh_sb(b, o + 3, 101) in
  let z4 = mh_sb(b, o + 4, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;
effect(mmap) fn mh_p_k_host(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 119) in
  let z1 = mh_sb(b, o + 1, 105) in
  let z2 = mh_sb(b, o + 2, 116) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 115) in
  let z6 = mh_sb(b, o + 6, 115) in
  let z7 = mh_sb(b, o + 7, 95) in
  let z8 = mh_sb(b, o + 8, 104) in
  let z9 = mh_sb(b, o + 9, 111) in
  let z10 = mh_sb(b, o + 10, 115) in
  let z11 = mh_sb(b, o + 11, 116) in
  let z12 = mh_sb(b, o + 12, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;
effect(mmap) fn mh_p_k_user(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 119) in
  let z1 = mh_sb(b, o + 1, 105) in
  let z2 = mh_sb(b, o + 2, 116) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 115) in
  let z6 = mh_sb(b, o + 6, 115) in
  let z7 = mh_sb(b, o + 7, 95) in
  let z8 = mh_sb(b, o + 8, 117) in
  let z9 = mh_sb(b, o + 9, 115) in
  let z10 = mh_sb(b, o + 10, 101) in
  let z11 = mh_sb(b, o + 11, 114) in
  let z12 = mh_sb(b, o + 12, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;
effect(mmap) fn mh_p_k_id(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 105) in
  let z1 = mh_sb(b, o + 1, 100) in
  let z2 = mh_sb(b, o + 2, 101) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 116) in
  let z5 = mh_sb(b, o + 5, 105) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 121) in
  let z8 = mh_sb(b, o + 8, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;
effect(mmap) fn mh_p_k_kh(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 107) in
  let z1 = mh_sb(b, o + 1, 110) in
  let z2 = mh_sb(b, o + 2, 111) in
  let z3 = mh_sb(b, o + 3, 119) in
  let z4 = mh_sb(b, o + 4, 110) in
  let z5 = mh_sb(b, o + 5, 95) in
  let z6 = mh_sb(b, o + 6, 104) in
  let z7 = mh_sb(b, o + 7, 111) in
  let z8 = mh_sb(b, o + 8, 115) in
  let z9 = mh_sb(b, o + 9, 116) in
  let z10 = mh_sb(b, o + 10, 115) in
  let z11 = mh_sb(b, o + 11, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;
effect(mmap) fn mh_p_k_hb(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 104) in
  let z1 = mh_sb(b, o + 1, 101) in
  let z2 = mh_sb(b, o + 2, 97) in
  let z3 = mh_sb(b, o + 3, 114) in
  let z4 = mh_sb(b, o + 4, 116) in
  let z5 = mh_sb(b, o + 5, 98) in
  let z6 = mh_sb(b, o + 6, 101) in
  let z7 = mh_sb(b, o + 7, 97) in
  let z8 = mh_sb(b, o + 8, 116) in
  let z9 = mh_sb(b, o + 9, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;
effect(mmap) fn mh_p_k_ts(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 115) in
  let z1 = mh_sb(b, o + 1, 101) in
  let z2 = mh_sb(b, o + 2, 101) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 95) in
  let z5 = mh_sb(b, o + 5, 97) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 95) in
  let z8 = mh_sb(b, o + 8, 117) in
  let z9 = mh_sb(b, o + 9, 116) in
  let z10 = mh_sb(b, o + 10, 99) in
  let z11 = mh_sb(b, o + 11, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11) & 0;
effect(mmap) fn mh_p_v_user(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 115) in
  let z1 = mh_sb(b, o + 1, 101) in
  let z2 = mh_sb(b, o + 2, 114) in
  let z3 = mh_sb(b, o + 3, 118) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 114) in
  let z6 = mh_sb(b, o + 6, 103) in
  let z7 = mh_sb(b, o + 7, 117) in
  let z8 = mh_sb(b, o + 8, 97) in
  let z9 = mh_sb(b, o + 9, 114) in
  let z10 = mh_sb(b, o + 10, 100) in
  let z11 = mh_sb(b, o + 11, 45) in
  let z12 = mh_sb(b, o + 12, 119) in
  let z13 = mh_sb(b, o + 13, 105) in
  let z14 = mh_sb(b, o + 14, 116) in
  let z15 = mh_sb(b, o + 15, 110) in
  let z16 = mh_sb(b, o + 16, 101) in
  let z17 = mh_sb(b, o + 17, 115) in
  let z18 = mh_sb(b, o + 18, 115) in
  let z19 = mh_sb(b, o + 19, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;
effect(mmap) fn mh_p_v_acc(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 97) in
  let z1 = mh_sb(b, o + 1, 99) in
  let z2 = mh_sb(b, o + 2, 99) in
  let z3 = mh_sb(b, o + 3, 101) in
  let z4 = mh_sb(b, o + 4, 112) in
  let z5 = mh_sb(b, o + 5, 116) in
  let z6 = mh_sb(b, o + 6, 101) in
  let z7 = mh_sb(b, o + 7, 100) in
  let z8 = mh_sb(b, o + 8, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;
effect(mmap) fn mh_p_flag_st(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 45) in
  let z1 = mh_sb(b, o + 1, 45) in
  let z2 = mh_sb(b, o + 2, 115) in
  let z3 = mh_sb(b, o + 3, 101) in
  let z4 = mh_sb(b, o + 4, 108) in
  let z5 = mh_sb(b, o + 5, 102) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 101) in
  let z8 = mh_sb(b, o + 8, 115) in
  let z9 = mh_sb(b, o + 9, 116) in
  let z10 = mh_sb(b, o + 10, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10) & 0;
effect(mmap) fn mh_p_flag_cfg(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 45) in
  let z1 = mh_sb(b, o + 1, 45) in
  let z2 = mh_sb(b, o + 2, 99) in
  let z3 = mh_sb(b, o + 3, 111) in
  let z4 = mh_sb(b, o + 4, 110) in
  let z5 = mh_sb(b, o + 5, 102) in
  let z6 = mh_sb(b, o + 6, 105) in
  let z7 = mh_sb(b, o + 7, 103) in
  let z8 = mh_sb(b, o + 8, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;
effect(mmap) fn mh_p_jerr0(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 123) in
  let z1 = mh_sb(b, o + 1, 34) in
  let z2 = mh_sb(b, o + 2, 111) in
  let z3 = mh_sb(b, o + 3, 107) in
  let z4 = mh_sb(b, o + 4, 34) in
  let z5 = mh_sb(b, o + 5, 58) in
  let z6 = mh_sb(b, o + 6, 102) in
  let z7 = mh_sb(b, o + 7, 97) in
  let z8 = mh_sb(b, o + 8, 108) in
  let z9 = mh_sb(b, o + 9, 115) in
  let z10 = mh_sb(b, o + 10, 101) in
  let z11 = mh_sb(b, o + 11, 44) in
  let z12 = mh_sb(b, o + 12, 34) in
  let z13 = mh_sb(b, o + 13, 101) in
  let z14 = mh_sb(b, o + 14, 114) in
  let z15 = mh_sb(b, o + 15, 114) in
  let z16 = mh_sb(b, o + 16, 111) in
  let z17 = mh_sb(b, o + 17, 114) in
  let z18 = mh_sb(b, o + 18, 34) in
  let z19 = mh_sb(b, o + 19, 58) in
  let z20 = mh_sb(b, o + 20, 34) in
  let z21 = mh_sb(b, o + 21, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;
effect(mmap) fn mh_p_jerr1(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 34) in
  let z1 = mh_sb(b, o + 1, 44) in
  let z2 = mh_sb(b, o + 2, 34) in
  let z3 = mh_sb(b, o + 3, 109) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 115) in
  let z6 = mh_sb(b, o + 6, 115) in
  let z7 = mh_sb(b, o + 7, 97) in
  let z8 = mh_sb(b, o + 8, 103) in
  let z9 = mh_sb(b, o + 9, 101) in
  let z10 = mh_sb(b, o + 10, 34) in
  let z11 = mh_sb(b, o + 11, 58) in
  let z12 = mh_sb(b, o + 12, 34) in
  let z13 = mh_sb(b, o + 13, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;
effect(mmap) fn mh_p_jend(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 34) in
  let z1 = mh_sb(b, o + 1, 125) in
  let z2 = mh_sb(b, o + 2, 10) in
  let z3 = mh_sb(b, o + 3, 0) in
  (z0 + z1 + z2 + z3) & 0;
effect(mmap) fn mh_p_jok0(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 123) in
  let z1 = mh_sb(b, o + 1, 34) in
  let z2 = mh_sb(b, o + 2, 111) in
  let z3 = mh_sb(b, o + 3, 107) in
  let z4 = mh_sb(b, o + 4, 34) in
  let z5 = mh_sb(b, o + 5, 58) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 114) in
  let z8 = mh_sb(b, o + 8, 117) in
  let z9 = mh_sb(b, o + 9, 101) in
  let z10 = mh_sb(b, o + 10, 44) in
  let z11 = mh_sb(b, o + 11, 34) in
  let z12 = mh_sb(b, o + 12, 110) in
  let z13 = mh_sb(b, o + 13, 111) in
  let z14 = mh_sb(b, o + 14, 100) in
  let z15 = mh_sb(b, o + 15, 101) in
  let z16 = mh_sb(b, o + 16, 34) in
  let z17 = mh_sb(b, o + 17, 58) in
  let z18 = mh_sb(b, o + 18, 34) in
  let z19 = mh_sb(b, o + 19, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;
effect(mmap) fn mh_p_jok1(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 34) in
  let z1 = mh_sb(b, o + 1, 44) in
  let z2 = mh_sb(b, o + 2, 34) in
  let z3 = mh_sb(b, o + 3, 119) in
  let z4 = mh_sb(b, o + 4, 105) in
  let z5 = mh_sb(b, o + 5, 116) in
  let z6 = mh_sb(b, o + 6, 110) in
  let z7 = mh_sb(b, o + 7, 101) in
  let z8 = mh_sb(b, o + 8, 115) in
  let z9 = mh_sb(b, o + 9, 115) in
  let z10 = mh_sb(b, o + 10, 34) in
  let z11 = mh_sb(b, o + 11, 58) in
  let z12 = mh_sb(b, o + 12, 34) in
  let z13 = mh_sb(b, o + 13, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;
effect(mmap) fn mh_p_jok2(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 34) in
  let z1 = mh_sb(b, o + 1, 44) in
  let z2 = mh_sb(b, o + 2, 34) in
  let z3 = mh_sb(b, o + 3, 115) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 101) in
  let z6 = mh_sb(b, o + 6, 110) in
  let z7 = mh_sb(b, o + 7, 95) in
  let z8 = mh_sb(b, o + 8, 97) in
  let z9 = mh_sb(b, o + 9, 116) in
  let z10 = mh_sb(b, o + 10, 95) in
  let z11 = mh_sb(b, o + 11, 117) in
  let z12 = mh_sb(b, o + 12, 116) in
  let z13 = mh_sb(b, o + 13, 99) in
  let z14 = mh_sb(b, o + 14, 34) in
  let z15 = mh_sb(b, o + 15, 58) in
  let z16 = mh_sb(b, o + 16, 34) in
  let z17 = mh_sb(b, o + 17, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17) & 0;
effect(mmap) fn mh_p_ssh(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 47) in
  let z1 = mh_sb(b, o + 1, 117) in
  let z2 = mh_sb(b, o + 2, 115) in
  let z3 = mh_sb(b, o + 3, 114) in
  let z4 = mh_sb(b, o + 4, 47) in
  let z5 = mh_sb(b, o + 5, 98) in
  let z6 = mh_sb(b, o + 6, 105) in
  let z7 = mh_sb(b, o + 7, 110) in
  let z8 = mh_sb(b, o + 8, 47) in
  let z9 = mh_sb(b, o + 9, 115) in
  let z10 = mh_sb(b, o + 10, 115) in
  let z11 = mh_sb(b, o + 11, 104) in
  let z12 = mh_sb(b, o + 12, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;
effect(mmap) fn mh_p_mi(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 45) in
  let z1 = mh_sb(b, o + 1, 105) in
  let z2 = mh_sb(b, o + 2, 0) in
  (z0 + z1 + z2) & 0;
effect(mmap) fn mh_p_mo(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 45) in
  let z1 = mh_sb(b, o + 1, 111) in
  let z2 = mh_sb(b, o + 2, 0) in
  (z0 + z1 + z2) & 0;
effect(mmap) fn mh_p_bm(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 66) in
  let z1 = mh_sb(b, o + 1, 97) in
  let z2 = mh_sb(b, o + 2, 116) in
  let z3 = mh_sb(b, o + 3, 99) in
  let z4 = mh_sb(b, o + 4, 104) in
  let z5 = mh_sb(b, o + 5, 77) in
  let z6 = mh_sb(b, o + 6, 111) in
  let z7 = mh_sb(b, o + 7, 100) in
  let z8 = mh_sb(b, o + 8, 101) in
  let z9 = mh_sb(b, o + 9, 61) in
  let z10 = mh_sb(b, o + 10, 121) in
  let z11 = mh_sb(b, o + 11, 101) in
  let z12 = mh_sb(b, o + 12, 115) in
  let z13 = mh_sb(b, o + 13, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;
effect(mmap) fn mh_p_io(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 73) in
  let z1 = mh_sb(b, o + 1, 100) in
  let z2 = mh_sb(b, o + 2, 101) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 116) in
  let z5 = mh_sb(b, o + 5, 105) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 105) in
  let z8 = mh_sb(b, o + 8, 101) in
  let z9 = mh_sb(b, o + 9, 115) in
  let z10 = mh_sb(b, o + 10, 79) in
  let z11 = mh_sb(b, o + 11, 110) in
  let z12 = mh_sb(b, o + 12, 108) in
  let z13 = mh_sb(b, o + 13, 121) in
  let z14 = mh_sb(b, o + 14, 61) in
  let z15 = mh_sb(b, o + 15, 121) in
  let z16 = mh_sb(b, o + 16, 101) in
  let z17 = mh_sb(b, o + 17, 115) in
  let z18 = mh_sb(b, o + 18, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;
effect(mmap) fn mh_p_shk(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 83) in
  let z1 = mh_sb(b, o + 1, 116) in
  let z2 = mh_sb(b, o + 2, 114) in
  let z3 = mh_sb(b, o + 3, 105) in
  let z4 = mh_sb(b, o + 4, 99) in
  let z5 = mh_sb(b, o + 5, 116) in
  let z6 = mh_sb(b, o + 6, 72) in
  let z7 = mh_sb(b, o + 7, 111) in
  let z8 = mh_sb(b, o + 8, 115) in
  let z9 = mh_sb(b, o + 9, 116) in
  let z10 = mh_sb(b, o + 10, 75) in
  let z11 = mh_sb(b, o + 11, 101) in
  let z12 = mh_sb(b, o + 12, 121) in
  let z13 = mh_sb(b, o + 13, 67) in
  let z14 = mh_sb(b, o + 14, 104) in
  let z15 = mh_sb(b, o + 15, 101) in
  let z16 = mh_sb(b, o + 16, 99) in
  let z17 = mh_sb(b, o + 17, 107) in
  let z18 = mh_sb(b, o + 18, 105) in
  let z19 = mh_sb(b, o + 19, 110) in
  let z20 = mh_sb(b, o + 20, 103) in
  let z21 = mh_sb(b, o + 21, 61) in
  let z22 = mh_sb(b, o + 22, 121) in
  let z23 = mh_sb(b, o + 23, 101) in
  let z24 = mh_sb(b, o + 24, 115) in
  let z25 = mh_sb(b, o + 25, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25) & 0;
effect(mmap) fn mh_p_hka(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 72) in
  let z1 = mh_sb(b, o + 1, 111) in
  let z2 = mh_sb(b, o + 2, 115) in
  let z3 = mh_sb(b, o + 3, 116) in
  let z4 = mh_sb(b, o + 4, 75) in
  let z5 = mh_sb(b, o + 5, 101) in
  let z6 = mh_sb(b, o + 6, 121) in
  let z7 = mh_sb(b, o + 7, 65) in
  let z8 = mh_sb(b, o + 8, 108) in
  let z9 = mh_sb(b, o + 9, 103) in
  let z10 = mh_sb(b, o + 10, 111) in
  let z11 = mh_sb(b, o + 11, 114) in
  let z12 = mh_sb(b, o + 12, 105) in
  let z13 = mh_sb(b, o + 13, 116) in
  let z14 = mh_sb(b, o + 14, 104) in
  let z15 = mh_sb(b, o + 15, 109) in
  let z16 = mh_sb(b, o + 16, 115) in
  let z17 = mh_sb(b, o + 17, 61) in
  let z18 = mh_sb(b, o + 18, 115) in
  let z19 = mh_sb(b, o + 19, 115) in
  let z20 = mh_sb(b, o + 20, 104) in
  let z21 = mh_sb(b, o + 21, 45) in
  let z22 = mh_sb(b, o + 22, 101) in
  let z23 = mh_sb(b, o + 23, 100) in
  let z24 = mh_sb(b, o + 24, 50) in
  let z25 = mh_sb(b, o + 25, 53) in
  let z26 = mh_sb(b, o + 26, 53) in
  let z27 = mh_sb(b, o + 27, 49) in
  let z28 = mh_sb(b, o + 28, 57) in
  let z29 = mh_sb(b, o + 29, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29) & 0;
effect(mmap) fn mh_p_ukh(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 85) in
  let z1 = mh_sb(b, o + 1, 115) in
  let z2 = mh_sb(b, o + 2, 101) in
  let z3 = mh_sb(b, o + 3, 114) in
  let z4 = mh_sb(b, o + 4, 75) in
  let z5 = mh_sb(b, o + 5, 110) in
  let z6 = mh_sb(b, o + 6, 111) in
  let z7 = mh_sb(b, o + 7, 119) in
  let z8 = mh_sb(b, o + 8, 110) in
  let z9 = mh_sb(b, o + 9, 72) in
  let z10 = mh_sb(b, o + 10, 111) in
  let z11 = mh_sb(b, o + 11, 115) in
  let z12 = mh_sb(b, o + 12, 116) in
  let z13 = mh_sb(b, o + 13, 115) in
  let z14 = mh_sb(b, o + 14, 70) in
  let z15 = mh_sb(b, o + 15, 105) in
  let z16 = mh_sb(b, o + 16, 108) in
  let z17 = mh_sb(b, o + 17, 101) in
  let z18 = mh_sb(b, o + 18, 61) in
  let z19 = mh_sb(b, o + 19, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;
effect(mmap) fn mh_p_ct(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 67) in
  let z1 = mh_sb(b, o + 1, 111) in
  let z2 = mh_sb(b, o + 2, 110) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 99) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 84) in
  let z8 = mh_sb(b, o + 8, 105) in
  let z9 = mh_sb(b, o + 9, 109) in
  let z10 = mh_sb(b, o + 10, 101) in
  let z11 = mh_sb(b, o + 11, 111) in
  let z12 = mh_sb(b, o + 12, 117) in
  let z13 = mh_sb(b, o + 13, 116) in
  let z14 = mh_sb(b, o + 14, 61) in
  let z15 = mh_sb(b, o + 15, 49) in
  let z16 = mh_sb(b, o + 16, 50) in
  let z17 = mh_sb(b, o + 17, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17) & 0;
effect(mmap) fn mh_p_ca(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 67) in
  let z1 = mh_sb(b, o + 1, 111) in
  let z2 = mh_sb(b, o + 2, 110) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 99) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 105) in
  let z8 = mh_sb(b, o + 8, 111) in
  let z9 = mh_sb(b, o + 9, 110) in
  let z10 = mh_sb(b, o + 10, 65) in
  let z11 = mh_sb(b, o + 11, 116) in
  let z12 = mh_sb(b, o + 12, 116) in
  let z13 = mh_sb(b, o + 13, 101) in
  let z14 = mh_sb(b, o + 14, 109) in
  let z15 = mh_sb(b, o + 15, 112) in
  let z16 = mh_sb(b, o + 16, 116) in
  let z17 = mh_sb(b, o + 17, 115) in
  let z18 = mh_sb(b, o + 18, 61) in
  let z19 = mh_sb(b, o + 19, 49) in
  let z20 = mh_sb(b, o + 20, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20) & 0;
effect(mmap) fn mh_p_hb(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 104) in
  let z1 = mh_sb(b, o + 1, 101) in
  let z2 = mh_sb(b, o + 2, 97) in
  let z3 = mh_sb(b, o + 3, 114) in
  let z4 = mh_sb(b, o + 4, 116) in
  let z5 = mh_sb(b, o + 5, 98) in
  let z6 = mh_sb(b, o + 6, 101) in
  let z7 = mh_sb(b, o + 7, 97) in
  let z8 = mh_sb(b, o + 8, 116) in
  let z9 = mh_sb(b, o + 9, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;
effect(mmap) fn mh_p_ep(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 80) in
  let z1 = mh_sb(b, o + 1, 65) in
  let z2 = mh_sb(b, o + 2, 84) in
  let z3 = mh_sb(b, o + 3, 72) in
  let z4 = mh_sb(b, o + 4, 61) in
  let z5 = mh_sb(b, o + 5, 47) in
  let z6 = mh_sb(b, o + 6, 117) in
  let z7 = mh_sb(b, o + 7, 115) in
  let z8 = mh_sb(b, o + 8, 114) in
  let z9 = mh_sb(b, o + 9, 47) in
  let z10 = mh_sb(b, o + 10, 98) in
  let z11 = mh_sb(b, o + 11, 105) in
  let z12 = mh_sb(b, o + 12, 110) in
  let z13 = mh_sb(b, o + 13, 58) in
  let z14 = mh_sb(b, o + 14, 47) in
  let z15 = mh_sb(b, o + 15, 98) in
  let z16 = mh_sb(b, o + 16, 105) in
  let z17 = mh_sb(b, o + 17, 110) in
  let z18 = mh_sb(b, o + 18, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;
effect(mmap) fn mh_p_el(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 76) in
  let z1 = mh_sb(b, o + 1, 65) in
  let z2 = mh_sb(b, o + 2, 78) in
  let z3 = mh_sb(b, o + 3, 71) in
  let z4 = mh_sb(b, o + 4, 61) in
  let z5 = mh_sb(b, o + 5, 67) in
  let z6 = mh_sb(b, o + 6, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;
effect(mmap) fn mh_p_dn(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 47) in
  let z1 = mh_sb(b, o + 1, 100) in
  let z2 = mh_sb(b, o + 2, 101) in
  let z3 = mh_sb(b, o + 3, 118) in
  let z4 = mh_sb(b, o + 4, 47) in
  let z5 = mh_sb(b, o + 5, 110) in
  let z6 = mh_sb(b, o + 6, 117) in
  let z7 = mh_sb(b, o + 7, 108) in
  let z8 = mh_sb(b, o + 8, 108) in
  let z9 = mh_sb(b, o + 9, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;
effect(mmap) fn mh_p_e_cfg(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 99) in
  let z1 = mh_sb(b, o + 1, 111) in
  let z2 = mh_sb(b, o + 2, 110) in
  let z3 = mh_sb(b, o + 3, 102) in
  let z4 = mh_sb(b, o + 4, 105) in
  let z5 = mh_sb(b, o + 5, 103) in
  let z6 = mh_sb(b, o + 6, 95) in
  let z7 = mh_sb(b, o + 7, 101) in
  let z8 = mh_sb(b, o + 8, 114) in
  let z9 = mh_sb(b, o + 9, 114) in
  let z10 = mh_sb(b, o + 10, 111) in
  let z11 = mh_sb(b, o + 11, 114) in
  let z12 = mh_sb(b, o + 12, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;
effect(mmap) fn mh_p_m_sv(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 98) in
  let z1 = mh_sb(b, o + 1, 97) in
  let z2 = mh_sb(b, o + 2, 100) in
  let z3 = mh_sb(b, o + 3, 32) in
  let z4 = mh_sb(b, o + 4, 115) in
  let z5 = mh_sb(b, o + 5, 99) in
  let z6 = mh_sb(b, o + 6, 104) in
  let z7 = mh_sb(b, o + 7, 101) in
  let z8 = mh_sb(b, o + 8, 109) in
  let z9 = mh_sb(b, o + 9, 97) in
  let z10 = mh_sb(b, o + 10, 95) in
  let z11 = mh_sb(b, o + 11, 118) in
  let z12 = mh_sb(b, o + 12, 101) in
  let z13 = mh_sb(b, o + 13, 114) in
  let z14 = mh_sb(b, o + 14, 115) in
  let z15 = mh_sb(b, o + 15, 105) in
  let z16 = mh_sb(b, o + 16, 111) in
  let z17 = mh_sb(b, o + 17, 110) in
  let z18 = mh_sb(b, o + 18, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;
effect(mmap) fn mh_p_m_node(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 98) in
  let z1 = mh_sb(b, o + 1, 97) in
  let z2 = mh_sb(b, o + 2, 100) in
  let z3 = mh_sb(b, o + 3, 32) in
  let z4 = mh_sb(b, o + 4, 110) in
  let z5 = mh_sb(b, o + 5, 111) in
  let z6 = mh_sb(b, o + 6, 100) in
  let z7 = mh_sb(b, o + 7, 101) in
  let z8 = mh_sb(b, o + 8, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8) & 0;
effect(mmap) fn mh_p_m_host(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 98) in
  let z1 = mh_sb(b, o + 1, 97) in
  let z2 = mh_sb(b, o + 2, 100) in
  let z3 = mh_sb(b, o + 3, 32) in
  let z4 = mh_sb(b, o + 4, 119) in
  let z5 = mh_sb(b, o + 5, 105) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 110) in
  let z8 = mh_sb(b, o + 8, 101) in
  let z9 = mh_sb(b, o + 9, 115) in
  let z10 = mh_sb(b, o + 10, 115) in
  let z11 = mh_sb(b, o + 11, 95) in
  let z12 = mh_sb(b, o + 12, 104) in
  let z13 = mh_sb(b, o + 13, 111) in
  let z14 = mh_sb(b, o + 14, 115) in
  let z15 = mh_sb(b, o + 15, 116) in
  let z16 = mh_sb(b, o + 16, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16) & 0;
effect(mmap) fn mh_p_m_user(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 98) in
  let z1 = mh_sb(b, o + 1, 97) in
  let z2 = mh_sb(b, o + 2, 100) in
  let z3 = mh_sb(b, o + 3, 32) in
  let z4 = mh_sb(b, o + 4, 119) in
  let z5 = mh_sb(b, o + 5, 105) in
  let z6 = mh_sb(b, o + 6, 116) in
  let z7 = mh_sb(b, o + 7, 110) in
  let z8 = mh_sb(b, o + 8, 101) in
  let z9 = mh_sb(b, o + 9, 115) in
  let z10 = mh_sb(b, o + 10, 115) in
  let z11 = mh_sb(b, o + 11, 95) in
  let z12 = mh_sb(b, o + 12, 117) in
  let z13 = mh_sb(b, o + 13, 115) in
  let z14 = mh_sb(b, o + 14, 101) in
  let z15 = mh_sb(b, o + 15, 114) in
  let z16 = mh_sb(b, o + 16, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16) & 0;
effect(mmap) fn mh_p_m_id(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 109) in
  let z1 = mh_sb(b, o + 1, 105) in
  let z2 = mh_sb(b, o + 2, 115) in
  let z3 = mh_sb(b, o + 3, 115) in
  let z4 = mh_sb(b, o + 4, 105) in
  let z5 = mh_sb(b, o + 5, 110) in
  let z6 = mh_sb(b, o + 6, 103) in
  let z7 = mh_sb(b, o + 7, 32) in
  let z8 = mh_sb(b, o + 8, 105) in
  let z9 = mh_sb(b, o + 9, 100) in
  let z10 = mh_sb(b, o + 10, 101) in
  let z11 = mh_sb(b, o + 11, 110) in
  let z12 = mh_sb(b, o + 12, 116) in
  let z13 = mh_sb(b, o + 13, 105) in
  let z14 = mh_sb(b, o + 14, 116) in
  let z15 = mh_sb(b, o + 15, 121) in
  let z16 = mh_sb(b, o + 16, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16) & 0;
effect(mmap) fn mh_p_m_kh(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 109) in
  let z1 = mh_sb(b, o + 1, 105) in
  let z2 = mh_sb(b, o + 2, 115) in
  let z3 = mh_sb(b, o + 3, 115) in
  let z4 = mh_sb(b, o + 4, 105) in
  let z5 = mh_sb(b, o + 5, 110) in
  let z6 = mh_sb(b, o + 6, 103) in
  let z7 = mh_sb(b, o + 7, 32) in
  let z8 = mh_sb(b, o + 8, 107) in
  let z9 = mh_sb(b, o + 9, 110) in
  let z10 = mh_sb(b, o + 10, 111) in
  let z11 = mh_sb(b, o + 11, 119) in
  let z12 = mh_sb(b, o + 12, 110) in
  let z13 = mh_sb(b, o + 13, 95) in
  let z14 = mh_sb(b, o + 14, 104) in
  let z15 = mh_sb(b, o + 15, 111) in
  let z16 = mh_sb(b, o + 16, 115) in
  let z17 = mh_sb(b, o + 17, 116) in
  let z18 = mh_sb(b, o + 18, 115) in
  let z19 = mh_sb(b, o + 19, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19) & 0;
effect(mmap) fn mh_p_e_ssh(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 115) in
  let z1 = mh_sb(b, o + 1, 115) in
  let z2 = mh_sb(b, o + 2, 104) in
  let z3 = mh_sb(b, o + 3, 95) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 114) in
  let z6 = mh_sb(b, o + 6, 114) in
  let z7 = mh_sb(b, o + 7, 111) in
  let z8 = mh_sb(b, o + 8, 114) in
  let z9 = mh_sb(b, o + 9, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;
effect(mmap) fn mh_p_m_ssh(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 119) in
  let z1 = mh_sb(b, o + 1, 105) in
  let z2 = mh_sb(b, o + 2, 116) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 115) in
  let z6 = mh_sb(b, o + 6, 115) in
  let z7 = mh_sb(b, o + 7, 32) in
  let z8 = mh_sb(b, o + 8, 115) in
  let z9 = mh_sb(b, o + 9, 115) in
  let z10 = mh_sb(b, o + 10, 104) in
  let z11 = mh_sb(b, o + 11, 32) in
  let z12 = mh_sb(b, o + 12, 102) in
  let z13 = mh_sb(b, o + 13, 97) in
  let z14 = mh_sb(b, o + 14, 105) in
  let z15 = mh_sb(b, o + 15, 108) in
  let z16 = mh_sb(b, o + 16, 101) in
  let z17 = mh_sb(b, o + 17, 100) in
  let z18 = mh_sb(b, o + 18, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;
effect(mmap) fn mh_p_e_wit(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 119) in
  let z1 = mh_sb(b, o + 1, 105) in
  let z2 = mh_sb(b, o + 2, 116) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 115) in
  let z6 = mh_sb(b, o + 6, 115) in
  let z7 = mh_sb(b, o + 7, 95) in
  let z8 = mh_sb(b, o + 8, 101) in
  let z9 = mh_sb(b, o + 9, 114) in
  let z10 = mh_sb(b, o + 10, 114) in
  let z11 = mh_sb(b, o + 11, 111) in
  let z12 = mh_sb(b, o + 12, 114) in
  let z13 = mh_sb(b, o + 13, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13) & 0;
effect(mmap) fn mh_p_m_wit(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 105) in
  let z1 = mh_sb(b, o + 1, 110) in
  let z2 = mh_sb(b, o + 2, 118) in
  let z3 = mh_sb(b, o + 3, 97) in
  let z4 = mh_sb(b, o + 4, 108) in
  let z5 = mh_sb(b, o + 5, 105) in
  let z6 = mh_sb(b, o + 6, 100) in
  let z7 = mh_sb(b, o + 7, 32) in
  let z8 = mh_sb(b, o + 8, 119) in
  let z9 = mh_sb(b, o + 9, 105) in
  let z10 = mh_sb(b, o + 10, 116) in
  let z11 = mh_sb(b, o + 11, 110) in
  let z12 = mh_sb(b, o + 12, 101) in
  let z13 = mh_sb(b, o + 13, 115) in
  let z14 = mh_sb(b, o + 14, 115) in
  let z15 = mh_sb(b, o + 15, 32) in
  let z16 = mh_sb(b, o + 16, 114) in
  let z17 = mh_sb(b, o + 17, 101) in
  let z18 = mh_sb(b, o + 18, 112) in
  let z19 = mh_sb(b, o + 19, 108) in
  let z20 = mh_sb(b, o + 20, 121) in
  let z21 = mh_sb(b, o + 21, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21) & 0;
effect(mmap) fn mh_p_st_ip(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 49) in
  let z1 = mh_sb(b, o + 1, 48) in
  let z2 = mh_sb(b, o + 2, 46) in
  let z3 = mh_sb(b, o + 3, 54) in
  let z4 = mh_sb(b, o + 4, 54) in
  let z5 = mh_sb(b, o + 5, 46) in
  let z6 = mh_sb(b, o + 6, 48) in
  let z7 = mh_sb(b, o + 7, 46) in
  let z8 = mh_sb(b, o + 8, 50) in
  let z9 = mh_sb(b, o + 9, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;
effect(mmap) fn mh_p_st_json(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 123) in
  let z1 = mh_sb(b, o + 1, 34) in
  let z2 = mh_sb(b, o + 2, 115) in
  let z3 = mh_sb(b, o + 3, 99) in
  let z4 = mh_sb(b, o + 4, 104) in
  let z5 = mh_sb(b, o + 5, 101) in
  let z6 = mh_sb(b, o + 6, 109) in
  let z7 = mh_sb(b, o + 7, 97) in
  let z8 = mh_sb(b, o + 8, 95) in
  let z9 = mh_sb(b, o + 9, 118) in
  let z10 = mh_sb(b, o + 10, 101) in
  let z11 = mh_sb(b, o + 11, 114) in
  let z12 = mh_sb(b, o + 12, 115) in
  let z13 = mh_sb(b, o + 13, 105) in
  let z14 = mh_sb(b, o + 14, 111) in
  let z15 = mh_sb(b, o + 15, 110) in
  let z16 = mh_sb(b, o + 16, 34) in
  let z17 = mh_sb(b, o + 17, 58) in
  let z18 = mh_sb(b, o + 18, 49) in
  let z19 = mh_sb(b, o + 19, 44) in
  let z20 = mh_sb(b, o + 20, 34) in
  let z21 = mh_sb(b, o + 21, 110) in
  let z22 = mh_sb(b, o + 22, 111) in
  let z23 = mh_sb(b, o + 23, 100) in
  let z24 = mh_sb(b, o + 24, 101) in
  let z25 = mh_sb(b, o + 25, 34) in
  let z26 = mh_sb(b, o + 26, 58) in
  let z27 = mh_sb(b, o + 27, 34) in
  let z28 = mh_sb(b, o + 28, 100) in
  let z29 = mh_sb(b, o + 29, 101) in
  let z30 = mh_sb(b, o + 30, 34) in
  let z31 = mh_sb(b, o + 31, 44) in
  let z32 = mh_sb(b, o + 32, 34) in
  let z33 = mh_sb(b, o + 33, 104) in
  let z34 = mh_sb(b, o + 34, 101) in
  let z35 = mh_sb(b, o + 35, 97) in
  let z36 = mh_sb(b, o + 36, 114) in
  let z37 = mh_sb(b, o + 37, 116) in
  let z38 = mh_sb(b, o + 38, 98) in
  let z39 = mh_sb(b, o + 39, 101) in
  let z40 = mh_sb(b, o + 40, 97) in
  let z41 = mh_sb(b, o + 41, 116) in
  let z42 = mh_sb(b, o + 42, 34) in
  let z43 = mh_sb(b, o + 43, 58) in
  let z44 = mh_sb(b, o + 44, 34) in
  let z45 = mh_sb(b, o + 45, 97) in
  let z46 = mh_sb(b, o + 46, 99) in
  let z47 = mh_sb(b, o + 47, 99) in
  let z48 = mh_sb(b, o + 48, 101) in
  let z49 = mh_sb(b, o + 49, 112) in
  let z50 = mh_sb(b, o + 50, 116) in
  let z51 = mh_sb(b, o + 51, 101) in
  let z52 = mh_sb(b, o + 52, 100) in
  let z53 = mh_sb(b, o + 53, 34) in
  let z54 = mh_sb(b, o + 54, 125) in
  let z55 = mh_sb(b, o + 55, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31 + z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55) & 0;
effect(mmap) fn mh_p_e_arg(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 97) in
  let z1 = mh_sb(b, o + 1, 114) in
  let z2 = mh_sb(b, o + 2, 103) in
  let z3 = mh_sb(b, o + 3, 95) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 114) in
  let z6 = mh_sb(b, o + 6, 114) in
  let z7 = mh_sb(b, o + 7, 111) in
  let z8 = mh_sb(b, o + 8, 114) in
  let z9 = mh_sb(b, o + 9, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0;
effect(mmap) fn mh_p_m_arg(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 117) in
  let z1 = mh_sb(b, o + 1, 115) in
  let z2 = mh_sb(b, o + 2, 97) in
  let z3 = mh_sb(b, o + 3, 103) in
  let z4 = mh_sb(b, o + 4, 101) in
  let z5 = mh_sb(b, o + 5, 58) in
  let z6 = mh_sb(b, o + 6, 32) in
  let z7 = mh_sb(b, o + 7, 45) in
  let z8 = mh_sb(b, o + 8, 45) in
  let z9 = mh_sb(b, o + 9, 99) in
  let z10 = mh_sb(b, o + 10, 111) in
  let z11 = mh_sb(b, o + 11, 110) in
  let z12 = mh_sb(b, o + 12, 102) in
  let z13 = mh_sb(b, o + 13, 105) in
  let z14 = mh_sb(b, o + 14, 103) in
  let z15 = mh_sb(b, o + 15, 32) in
  let z16 = mh_sb(b, o + 16, 60) in
  let z17 = mh_sb(b, o + 17, 112) in
  let z18 = mh_sb(b, o + 18, 97) in
  let z19 = mh_sb(b, o + 19, 116) in
  let z20 = mh_sb(b, o + 20, 104) in
  let z21 = mh_sb(b, o + 21, 62) in
  let z22 = mh_sb(b, o + 22, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22) & 0;
effect(mmap) fn mh_p_m_open(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 99) in
  let z1 = mh_sb(b, o + 1, 97) in
  let z2 = mh_sb(b, o + 2, 110) in
  let z3 = mh_sb(b, o + 3, 110) in
  let z4 = mh_sb(b, o + 4, 111) in
  let z5 = mh_sb(b, o + 5, 116) in
  let z6 = mh_sb(b, o + 6, 32) in
  let z7 = mh_sb(b, o + 7, 114) in
  let z8 = mh_sb(b, o + 8, 101) in
  let z9 = mh_sb(b, o + 9, 97) in
  let z10 = mh_sb(b, o + 10, 100) in
  let z11 = mh_sb(b, o + 11, 32) in
  let z12 = mh_sb(b, o + 12, 99) in
  let z13 = mh_sb(b, o + 13, 111) in
  let z14 = mh_sb(b, o + 14, 110) in
  let z15 = mh_sb(b, o + 15, 102) in
  let z16 = mh_sb(b, o + 16, 105) in
  let z17 = mh_sb(b, o + 17, 103) in
  let z18 = mh_sb(b, o + 18, 0) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18) & 0;
effect(mmap) fn mh_init_pool(b:int) -> int =
  let p0 = mh_p_de(b, 14336) in
  let p1 = mh_p_fn(b, 14344) in
  let p2 = mh_p_ru1(b, 14352) in
  let p3 = mh_p_ru2(b, 14360) in
  let p4 = mh_p_k_sv(b, 14400) in
  let p5 = mh_p_k_node(b, 14432) in
  let p6 = mh_p_k_host(b, 14464) in
  let p7 = mh_p_k_user(b, 14496) in
  let p8 = mh_p_k_id(b, 14528) in
  let p9 = mh_p_k_kh(b, 14560) in
  let p10 = mh_p_k_hb(b, 14592) in
  let p11 = mh_p_k_ts(b, 14624) in
  let p12 = mh_p_v_user(b, 14656) in
  let p13 = mh_p_v_acc(b, 14688) in
  let p14 = mh_p_flag_st(b, 14720) in
  let p15 = mh_p_flag_cfg(b, 14752) in
  let p16 = mh_p_jerr0(b, 14800) in
  let p17 = mh_p_jerr1(b, 14832) in
  let p18 = mh_p_jend(b, 14864) in
  let p19 = mh_p_jok0(b, 14896) in
  let p20 = mh_p_jok1(b, 14928) in
  let p21 = mh_p_jok2(b, 14960) in
  let p22 = mh_p_ssh(b, 15040) in
  let p23 = mh_p_mi(b, 15072) in
  let p24 = mh_p_mo(b, 15080) in
  let p25 = mh_p_bm(b, 15088) in
  let p26 = mh_p_io(b, 15120) in
  let p27 = mh_p_shk(b, 15152) in
  let p28 = mh_p_hka(b, 15200) in
  let p29 = mh_p_ukh(b, 15264) in
  let p30 = mh_p_ct(b, 15296) in
  let p31 = mh_p_ca(b, 15328) in
  let p32 = mh_p_hb(b, 15360) in
  let p33 = mh_p_ep(b, 15392) in
  let p34 = mh_p_el(b, 15424) in
  let p35 = mh_p_dn(b, 15440) in
  let p36 = mh_p_e_cfg(b, 15504) in
  let p37 = mh_p_m_sv(b, 15536) in
  let p38 = mh_p_m_node(b, 15568) in
  let p39 = mh_p_m_host(b, 15600) in
  let p40 = mh_p_m_user(b, 15632) in
  let p41 = mh_p_m_id(b, 15664) in
  let p42 = mh_p_m_kh(b, 15696) in
  let p43 = mh_p_e_ssh(b, 15728) in
  let p44 = mh_p_m_ssh(b, 15760) in
  let p45 = mh_p_e_wit(b, 15792) in
  let p46 = mh_p_m_wit(b, 15824) in
  let p47 = mh_p_st_ip(b, 15872) in
  let p48 = mh_p_st_json(b, 15904) in
  let p49 = mh_p_e_arg(b, 16128) in
  let p50 = mh_p_m_arg(b, 16160) in
  let p51 = mh_p_m_open(b, 16192) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18 + p19 + p20 + p21 + p22 + p23 + p24 + p25 + p26 + p27 + p28 + p29 + p30 + p31 + p32 + p33 + p34 + p35 + p36 + p37 + p38 + p39 + p40 + p41 + p42 + p43 + p44 + p45 + p46 + p47 + p48 + p49 + p50 + p51) & 0;

effect(mmap, openat, read, write, close, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let ip = mh_init_pool(b) in
  let b0 = b + (ip & 0) in
  let argc = cli_argc() in
  argc == 2 ? (
    let a1 = mh_copy_argv(b0, 1, 0, 255) in
    mh_cstr_eq(b0, 0, 14720, 64) == 1 ?
      mh_selftest(b0) + (a1 & 0) :
      mh_emit_err(b0, 16128, 16160) + (a1 & 0)
  ) : (
    argc == 3 ? (
      let a1 = mh_copy_argv(b0, 1, 0, 255) in
      let a2 = mh_copy_argv(b0, 2, 256, 700) in
      mh_cstr_eq(b0, 0, 14752, 64) != 1 ?
        mh_emit_err(b0, 16128, 16160) + ((a1 + a2) & 0) : (
          let jlen = mh_read_file(b0, 256, 1024, 4096) in
          jlen <= 0 ?
            mh_emit_err(b0, 15504, 16192) + ((a1 + a2) & 0) :
            mh_run_config_json(b0, jlen) + ((a1 + a2) & 0)
        )
    ) : mh_emit_err(b0, 16128, 16160)
  );

