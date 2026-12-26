// Pure-GS zero-libc replacement for /opt/server-guard/linux/mesh_heartbeat.py
// Location: tools/gs-fleet-monitor/mesh_heartbeat.gs (outside std/ moratorium).
// Exact CLI & JSON contract:
//   mesh_heartbeat.elf --selftest
//   mesh_heartbeat.elf --config /etc/server-guard/mesh-heartbeat-<node>.json
// Single fixed 64 KiB mmap arena, zero heap, zero libc, strict validation.

effect(mmap) fn mh_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn mh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap) fn mh_sb_u64(b:int, off:int, w:int, n:int) -> int =
  let z0 = mh_sb(b, off, w & 255) in
  let z1 = n > 1 ? mh_sb(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? mh_sb(b, off + 2, (w >> 16) & 255) : z1 in
  let z3 = n > 3 ? mh_sb(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? mh_sb(b, off + 4, (w >> 32) & 255) : z3 in
  let z5 = n > 5 ? mh_sb(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? mh_sb(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? mh_sb(b, off + 7, (w >> 56) & 255) : z6;

effect(mmap) fn mh_rd32(b:int, o:int) -> int =
  mh_gb(b, o) | (mh_gb(b, o + 1) << 8) | (mh_gb(b, o + 2) << 16) | (mh_gb(b, o + 3) << 24);

effect(mmap) fn mh_wr64(b:int, o:int, v:int) -> int =
  let z0 = mh_sb(b, o, v & 255) in
  let z1 = mh_sb(b, o + 1, (v >> 8) & 255) in
  let z2 = mh_sb(b, o + 2, (v >> 16) & 255) in
  let z3 = mh_sb(b, o + 3, (v >> 24) & 255) in
  let z4 = mh_sb(b, o + 4, (v >> 32) & 255) in
  let z5 = mh_sb(b, o + 5, (v >> 40) & 255) in
  let z6 = mh_sb(b, o + 6, (v >> 48) & 255) in
  let z7 = mh_sb(b, o + 7, (v >> 56) & 255) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

effect(mmap) fn mh_rd64(b:int, o:int) -> int =
  mh_gb(b, o) | (mh_gb(b, o + 1) << 8) | (mh_gb(b, o + 2) << 16) | (mh_gb(b, o + 3) << 24)
  | (mh_gb(b, o + 4) << 32) | (mh_gb(b, o + 5) << 40) | (mh_gb(b, o + 6) << 48) | (mh_gb(b, o + 7) << 56);

effect(mmap) fn mh_copy_argv_step(b:int, i:int) -> int =
  let aidx = mh_rd64(b, 13328) in
  let dst = mh_rd64(b, 13336) in
  let cur = mh_rd64(b, 13352) in
  let done = mh_rd64(b, 13432) in
  done != 0 ? b : (
    let c = cli_argv_byte(aidx, cur) & 255 in
    c == 0 ? (let z1 = mh_sb(b, dst + cur, 0) in let z2 = mh_wr64(b, 13432, 1) in b + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(b, dst + cur, c) in let z2 = mh_wr64(b, 13352, cur + 1) in b + ((z1 + z2) & 0)));

effect(mmap) fn mh_copy_argv(b:int, aidx:int, dst:int, max_len:int) -> int =
  let z0 = mh_wr64(b, 13328, aidx) in
  let z1 = mh_wr64(b, 13336, dst) in
  let z2 = mh_wr64(b, 13344, max_len) in
  let z3 = mh_wr64(b, 13352, 0) in
  let z4 = mh_wr64(b, 13432, 0) in
  let z5 = iterate(mh_copy_argv_step, max_len, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  let len = mh_rd64(z5, 13352) in
  let z6 = mh_sb(z5, dst + len, 0) in
  len + (z6 & 0);

effect(mmap) fn mh_cstr_len_step(b:int, i:int) -> int =
  let src = mh_rd64(b, 13368) in
  let cur = mh_rd64(b, 13352) in
  let done = mh_rd64(b, 13432) in
  done != 0 ? b : (
    mh_gb(b, src + cur) == 0 ? (let z1 = mh_wr64(b, 13432, 1) in b + (z1 & 0)) :
                               (let z1 = mh_wr64(b, 13352, cur + 1) in b + (z1 & 0)));

effect(mmap) fn mh_cstr_len(b:int, src:int, max_len:int) -> int =
  let z0 = mh_wr64(b, 13368, src) in
  let z1 = mh_wr64(b, 13352, 0) in
  let z2 = mh_wr64(b, 13432, 0) in
  let z3 = iterate(mh_cstr_len_step, max_len, b + ((z0 + z1 + z2) & 0)) in
  mh_rd64(z3, 13352);

effect(mmap) fn mh_eq_step(b:int, i:int) -> int =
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

effect(mmap) fn mh_cstr_eq(b:int, a:int, c:int, max_len:int) -> int =
  let la = mh_cstr_len(b, a, max_len) in
  let lc = mh_cstr_len(b, c, max_len) in
  la != lc ? 0 : (
    let z0 = mh_wr64(b, 13368, a) in
    let z1 = mh_wr64(b, 13336, c) in
    let z2 = mh_wr64(b, 13360, 1) in
    let z3 = mh_wr64(b, 13352, 0) in
    let z4 = iterate(mh_eq_step, la, b + ((z0 + z1 + z2 + z3) & 0)) in
    mh_rd64(z4, 13360));

effect(mmap) fn mh_copy_step(b:int, i:int) -> int =
  let src = mh_rd64(b, 13368) in
  let dst = mh_rd64(b, 13336) in
  let idx = mh_rd64(b, 13352) in
  let z0 = mh_sb(b, dst + idx, mh_gb(b, src + idx)) in
  let z1 = mh_wr64(b, 13352, idx + 1) in
  b + ((z0 + z1) & 0);

effect(mmap) fn mhb_mh_copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  let z0 = mh_wr64(b, 13368, src) in
  let z1 = mh_wr64(b, 13336, dst) in
  let z2 = mh_wr64(b, 13352, 0) in
  let z3 = iterate(mh_copy_step, n, b + ((z0 + z1 + z2) & 0)) in
  z3 & 0;

effect(mmap) fn mh_out_reset(b:int) -> int = mh_wr64(b, 13376, 0);

effect(mmap) fn mh_out_cstr(b:int, src:int, max_len:int) -> int =
  let n = mh_rd64(b, 13376) in
  let l = mh_cstr_len(b, src, max_len) in
  n + l >= 1000 ? 0 : (let z0 = mhb_mh_copy_bytes(b, src, 12288 + n, l) in let z1 = mh_wr64(b, 13376, n + l) in (z0 + z1) & 0);

effect(mmap, write) fn mh_out_flush(b:int, fd:int) -> int =
  let n = mh_rd64(b, 13376) in
  sys_write(fd, b + 12288, n);

effect(mmap) fn mh_match_at(b:int, pos:int, key_off:int, key_len:int) -> int =
  let z0 = mh_wr64(b, 13368, pos) in
  let z1 = mh_wr64(b, 13336, key_off) in
  let z2 = mh_wr64(b, 13360, 1) in
  let z3 = mh_wr64(b, 13352, 0) in
  let z4 = iterate(mh_eq_step, key_len, b + ((z0 + z1 + z2 + z3) & 0)) in
  mh_rd64(z4, 13360);

effect(mmap) fn mh_find_key_step(b:int, i:int) -> int =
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

effect(mmap) fn mh_skip_ws_colon_step(b:int, i:int) -> int =
  let pos = mh_rd64(b, 13384) in
  let endp = mh_rd64(b, 13392) in
  pos >= endp ? b : (
    let c = mh_gb(b, pos) in
    (c == 32 || c == 9 || c == 10 || c == 13 || c == 58) ?
      (let z0 = mh_wr64(b, 13384, pos + 1) in b + (z0 & 0)) : b);

effect(mmap) fn mh_copy_jstr_step(b:int, i:int) -> int =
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

effect(mmap) fn mh_json_get_str(b:int, joff:int, jlen:int, koff:int, dst:int, max_len:int) -> int =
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

effect(mmap) fn mh_parse_int_step(b:int, i:int) -> int =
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

effect(mmap) fn mh_json_get_int(b:int, joff:int, jlen:int, koff:int) -> int =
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

effect(mmap) fn mh_valid_ip_step(b:int, i:int) -> int =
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

effect(mmap) fn mh_valid_ip(b:int, off:int) -> int =
  let l = mh_cstr_len(b, off, 65) in
  (l == 0 || l > 64) ? 0 : (
    let z0 = mh_wr64(b, 13368, off) in
    let z1 = mh_wr64(b, 13352, 0) in
    let z2 = mh_wr64(b, 13432, 1) in
    let zs = mh_wr64(b, 13424, 0) in
    let z3 = iterate(mh_valid_ip_step, l, b + ((z0 + z1 + z2 + zs) & 0)) in
    (mh_rd64(z3, 13432) == 1 && mh_rd64(z3, 13424) >= 1) ? 1 : 0);

effect(mmap, write) fn mh_emit_err(b:int, err_off:int, msg_off:int) -> int =
  let z0 = mh_out_reset(b) in
  let z1 = mh_out_cstr(b, 14800, 32) in
  let z2 = mh_out_cstr(b, err_off, 64) in
  let z3 = mh_out_cstr(b, 14832, 32) in
  let z4 = mh_out_cstr(b, msg_off, 128) in
  let z5 = mh_out_cstr(b, 14864, 16) in
  let z6 = mh_out_flush(b, 1) in
  1 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

effect(mmap, write) fn mh_emit_ok(b:int, node_off:int, host_off:int, seen_off:int) -> int =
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

effect(mmap) fn mh_valid_node(b:int, off:int) -> int =
  (mh_cstr_eq(b, off, 14336, 16) == 1 ||
   mh_cstr_eq(b, off, 14344, 16) == 1 ||
   mh_cstr_eq(b, off, 14352, 16) == 1 ||
   mh_cstr_eq(b, off, 14360, 16) == 1) ? 1 : 0;

effect(mmap, openat, read, close) fn mh_read_file(b:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let nr = sys_read(fd, b + dst_off, max_len - 1) in
    let zc = sys_close(fd) in
    nr < 0 ? -1 : (let zz = mh_sb(b, dst_off + nr, 0) in nr + ((zc + zz) & 0)));

effect(mmap, openat, close) fn mh_file_exists(b:int, path_off:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? 0 : (let zc = sys_close(fd) in 1 + (zc & 0));

effect(mmap) fn mh_cat2(b:int, a:int, c:int, dst:int) -> int =
  let la = mh_cstr_len(b, a, 256) in
  let lc = mh_cstr_len(b, c, 256) in
  let z0 = mhb_mh_copy_bytes(b, a, dst, la) in
  let z1 = mhb_mh_copy_bytes(b, c, dst + la, lc) in
  let z2 = mh_sb(b, dst + la + lc, 0) in
  la + lc + ((z0 + z1 + z2) & 0);

effect(mmap) fn mh_cat3(b:int, a:int, sep:int, c:int, dst:int) -> int =
  let la = mh_cstr_len(b, a, 128) in
  let lc = mh_cstr_len(b, c, 128) in
  let z0 = mhb_mh_copy_bytes(b, a, dst, la) in
  let z1 = mh_sb(b, dst + la, sep) in
  let z2 = mhb_mh_copy_bytes(b, c, dst + la + 1, lc) in
  let z3 = mh_sb(b, dst + la + 1 + lc, 0) in
  la + 1 + lc + ((z0 + z1 + z2 + z3) & 0);

effect(mmap, openat, read, write, close, proc, exit_group) fn mh_run_ssh(b:int) -> int =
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
        let dn = sys_openat(-100, b + 15440, 131072, 0) in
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

effect(mmap, openat, read, write, close, proc, exit_group) fn mh_run_config_json(b:int, jlen:int) -> int =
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

effect(mmap, write) fn mhb_mh_selftest(b:int) -> int =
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
  let z14_u0 = mh_sb_u64(b, o, 8529643341743678323, 8) in
  let z14 = mh_sb_u64(b, o + 8, 121424789598821, 7) in
  (z14_u0 + z14) & 0;
effect(mmap) fn mh_p_k_node(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 110) in
  let z1 = mh_sb(b, o + 1, 111) in
  let z2 = mh_sb(b, o + 2, 100) in
  let z3 = mh_sb(b, o + 3, 101) in
  let z4 = mh_sb(b, o + 4, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;
effect(mmap) fn mh_p_k_host(b:int, o:int) -> int =
  let z12_u0 = mh_sb_u64(b, o, 6877967935406893431, 8) in
  let z12 = mh_sb_u64(b, o + 8, 1953722216, 5) in
  (z12_u0 + z12) & 0;
effect(mmap) fn mh_p_k_user(b:int, o:int) -> int =
  let z12_u0 = mh_sb_u64(b, o, 6877967935406893431, 8) in
  let z12 = mh_sb_u64(b, o + 8, 1919251317, 5) in
  (z12_u0 + z12) & 0;
effect(mmap) fn mh_p_k_id(b:int, o:int) -> int =
  let z8_u0 = mh_sb_u64(b, o, 8751735924676977769, 8) in
  let z8 = mh_sb_u64(b, o + 8, 0, 1) in
  (z8_u0 + z8) & 0;
effect(mmap) fn mh_p_k_kh(b:int, o:int) -> int =
  let z11_u0 = mh_sb_u64(b, o, 8027771263842741867, 8) in
  let z11 = mh_sb_u64(b, o + 8, 7566451, 4) in
  (z11_u0 + z11) & 0;
effect(mmap) fn mh_p_k_hb(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 7018123846601500008, 8) in
  let z9 = mh_sb_u64(b, o + 8, 116, 2) in
  (z9_u0 + z9) & 0;
effect(mmap) fn mh_p_k_ts(b:int, o:int) -> int =
  let z11_u0 = mh_sb_u64(b, o, 6878229593403516275, 8) in
  let z11 = mh_sb_u64(b, o + 8, 6517877, 4) in
  (z11_u0 + z11) & 0;
effect(mmap) fn mh_p_v_user(b:int, o:int) -> int =
  let z19_u0 = mh_sb_u64(b, o, 8459856205143238003, 8) in
  let z19_u1 = mh_sb_u64(b, o + 8, 7959102402054091361, 8) in
  let z19 = mh_sb_u64(b, o + 16, 7566181, 4) in
  (z19_u0 + z19_u1 + z19) & 0;
effect(mmap) fn mh_p_v_acc(b:int, o:int) -> int =
  let z8_u0 = mh_sb_u64(b, o, 7234316402526741345, 8) in
  let z8 = mh_sb_u64(b, o + 8, 0, 1) in
  (z8_u0 + z8) & 0;
effect(mmap) fn mh_p_flag_st(b:int, o:int) -> int =
  let z10_u0 = mh_sb_u64(b, o, 7310580710873705773, 8) in
  let z10 = mh_sb_u64(b, o + 8, 29811, 3) in
  (z10_u0 + z10) & 0;
effect(mmap) fn mh_p_flag_cfg(b:int, o:int) -> int =
  let z8_u0 = mh_sb_u64(b, o, 7451599682962402605, 8) in
  let z8 = mh_sb_u64(b, o + 8, 0, 1) in
  (z8_u0 + z8) & 0;
effect(mmap) fn mh_p_jerr0(b:int, o:int) -> int =
  let z21_u0 = mh_sb_u64(b, o, 7018360988809241211, 8) in
  let z21_u1 = mh_sb_u64(b, o + 8, 8246765065116939116, 8) in
  let z21 = mh_sb_u64(b, o + 16, 147004224111, 6) in
  (z21_u0 + z21_u1 + z21) & 0;
effect(mmap) fn mh_p_jerr1(b:int, o:int) -> int =
  let z13_u0 = mh_sb_u64(b, o, 7022083123460582434, 8) in
  let z13 = mh_sb_u64(b, o + 8, 147004220775, 6) in
  (z13_u0 + z13) & 0;
effect(mmap) fn mh_p_jend(b:int, o:int) -> int =
  let z0 = mh_sb(b, o + 0, 34) in
  let z1 = mh_sb(b, o + 1, 125) in
  let z2 = mh_sb(b, o + 2, 10) in
  let z3 = mh_sb(b, o + 3, 0) in
  (z0 + z1 + z2 + z3) & 0;
effect(mmap) fn mh_p_jok0(b:int, o:int) -> int =
  let z19_u0 = mh_sb_u64(b, o, 8247280737127965307, 8) in
  let z19_u1 = mh_sb_u64(b, o + 8, 7306087014312207733, 8) in
  let z19 = mh_sb_u64(b, o + 16, 2243106, 4) in
  (z19_u0 + z19_u1 + z19) & 0;
effect(mmap) fn mh_p_jok1(b:int, o:int) -> int =
  let z13_u0 = mh_sb_u64(b, o, 7308907241588010018, 8) in
  let z13 = mh_sb_u64(b, o + 8, 147004224371, 6) in
  (z13_u0 + z13) & 0;
effect(mmap) fn mh_p_jok2(b:int, o:int) -> int =
  let z17_u0 = mh_sb_u64(b, o, 6876545167439047714, 8) in
  let z17_u1 = mh_sb_u64(b, o + 8, 4189019955244528737, 8) in
  let z17 = mh_sb_u64(b, o + 16, 34, 2) in
  (z17_u0 + z17_u1 + z17) & 0;
effect(mmap) fn mh_p_ssh(b:int, o:int) -> int =
  let z12_u0 = mh_sb_u64(b, o, 7955998172649846063, 8) in
  let z12 = mh_sb_u64(b, o + 8, 1752396591, 5) in
  (z12_u0 + z12) & 0;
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
  let z13_u0 = mh_sb_u64(b, o, 7237088236948185410, 8) in
  let z13 = mh_sb_u64(b, o + 8, 495623683429, 6) in
  (z13_u0 + z13) & 0;
effect(mmap) fn mh_p_io(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 7598814420070130761, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 8736272358782759781, 8) in
  let z18 = mh_sb_u64(b, o + 16, 29541, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
effect(mmap) fn mh_p_shk(b:int, o:int) -> int =
  let z25_u0 = mh_sb_u64(b, o, 8018787106852861011, 8) in
  let z25_u1 = mh_sb_u64(b, o + 8, 7307164584078177395, 8) in
  let z25_u2 = mh_sb_u64(b, o + 16, 7311942984456039267, 8) in
  let z25 = mh_sb_u64(b, o + 24, 115, 2) in
  (z25_u0 + z25_u1 + z25_u2 + z25) & 0;
effect(mmap) fn mh_p_hka(b:int, o:int) -> int =
  let z29_u0 = mh_sb_u64(b, o, 4717913459397979976, 8) in
  let z29_u1 = mh_sb_u64(b, o + 8, 7883679143952344940, 8) in
  let z29_u2 = mh_sb_u64(b, o + 16, 7234238303077350771, 8) in
  let z29 = mh_sb_u64(b, o + 24, 245638706482, 6) in
  (z29_u0 + z29_u1 + z29_u2 + z29) & 0;
effect(mmap) fn mh_p_ukh(b:int, o:int) -> int =
  let z19_u0 = mh_sb_u64(b, o, 8606218683249161045, 8) in
  let z19_u1 = mh_sb_u64(b, o + 8, 7585877566342252654, 8) in
  let z19 = mh_sb_u64(b, o + 16, 4023660, 4) in
  (z19_u0 + z19_u1 + z19) & 0;
effect(mmap) fn mh_p_ct(b:int, o:int) -> int =
  let z17_u0 = mh_sb_u64(b, o, 6085598283779960643, 8) in
  let z17_u1 = mh_sb_u64(b, o + 8, 3548120129166732649, 8) in
  let z17 = mh_sb_u64(b, o + 16, 50, 2) in
  (z17_u0 + z17_u1 + z17) & 0;
effect(mmap) fn mh_p_ca(b:int, o:int) -> int =
  let z20_u0 = mh_sb_u64(b, o, 7598807758576447299, 8) in
  let z20_u1 = mh_sb_u64(b, o + 8, 8101242855550447215, 8) in
  let z20 = mh_sb_u64(b, o + 16, 826110836, 5) in
  (z20_u0 + z20_u1 + z20) & 0;
effect(mmap) fn mh_p_hb(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 7018123846601500008, 8) in
  let z9 = mh_sb_u64(b, o + 8, 116, 2) in
  (z9_u0 + z9) & 0;
effect(mmap) fn mh_p_ep(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 8319607826889851216, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 7074937785511194482, 8) in
  let z18 = mh_sb_u64(b, o + 16, 28265, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
effect(mmap) fn mh_p_el(b:int, o:int) -> int =
  let z6 = mh_sb_u64(b, o, 73930468376908, 7) in
  (z6) & 0;
effect(mmap) fn mh_p_dn(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 7815273878500238383, 8) in
  let z9 = mh_sb_u64(b, o + 8, 108, 2) in
  (z9_u0 + z9) & 0;
effect(mmap) fn mh_p_e_cfg(b:int, o:int) -> int =
  let z12_u0 = mh_sb_u64(b, o, 7304670823005974371, 8) in
  let z12 = mh_sb_u64(b, o + 8, 1919906418, 5) in
  (z12_u0 + z12) & 0;
effect(mmap) fn mh_p_m_sv(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 7307199741524468066, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 7598542776407384429, 8) in
  let z18 = mh_sb_u64(b, o + 16, 28271, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
effect(mmap) fn mh_p_m_node(b:int, o:int) -> int =
  let z8_u0 = mh_sb_u64(b, o, 7306087014282322274, 8) in
  let z8 = mh_sb_u64(b, o + 8, 0, 1) in
  (z8_u0 + z8) & 0;
effect(mmap) fn mh_p_m_host(b:int, o:int) -> int =
  let z16_u0 = mh_sb_u64(b, o, 7959102401835983202, 8) in
  let z16_u1 = mh_sb_u64(b, o + 8, 8391173024790049637, 8) in
  let z16 = mh_sb_u64(b, o + 16, 0, 1) in
  (z16_u0 + z16_u1 + z16) & 0;
effect(mmap) fn mh_p_m_user(b:int, o:int) -> int =
  let z16_u0 = mh_sb_u64(b, o, 7959102401835983202, 8) in
  let z16_u1 = mh_sb_u64(b, o + 8, 8243121640921330533, 8) in
  let z16 = mh_sb_u64(b, o + 16, 0, 1) in
  (z16_u0 + z16_u1 + z16) & 0;
effect(mmap) fn mh_p_m_id(b:int, o:int) -> int =
  let z16_u0 = mh_sb_u64(b, o, 2334956331002456429, 8) in
  let z16_u1 = mh_sb_u64(b, o + 8, 8751735924676977769, 8) in
  let z16 = mh_sb_u64(b, o + 16, 0, 1) in
  (z16_u0 + z16_u1 + z16) & 0;
effect(mmap) fn mh_p_m_kh(b:int, o:int) -> int =
  let z19_u0 = mh_sb_u64(b, o, 2334956331002456429, 8) in
  let z19_u1 = mh_sb_u64(b, o + 8, 8027771263842741867, 8) in
  let z19 = mh_sb_u64(b, o + 16, 7566451, 4) in
  (z19_u0 + z19_u1 + z19) & 0;
effect(mmap) fn mh_p_e_ssh(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 8030606865272959859, 8) in
  let z9 = mh_sb_u64(b, o + 8, 114, 2) in
  (z9_u0 + z9) & 0;
effect(mmap) fn mh_p_m_ssh(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 2338339511017433463, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 7811882119909110643, 8) in
  let z18 = mh_sb_u64(b, o + 16, 25701, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
effect(mmap) fn mh_p_e_wit(b:int, o:int) -> int =
  let z13_u0 = mh_sb_u64(b, o, 6877967935406893431, 8) in
  let z13 = mh_sb_u64(b, o + 8, 491496043109, 6) in
  (z13_u0 + z13) & 0;
effect(mmap) fn mh_p_m_wit(b:int, o:int) -> int =
  let z21_u0 = mh_sb_u64(b, o, 2334106421097295465, 8) in
  let z21_u1 = mh_sb_u64(b, o + 8, 2338339511017433463, 8) in
  let z21 = mh_sb_u64(b, o + 16, 521510348146, 6) in
  (z21_u0 + z21_u1 + z21) & 0;
effect(mmap) fn mh_p_st_ip(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 3328210934998904881, 8) in
  let z9 = mh_sb_u64(b, o + 8, 50, 2) in
  (z9_u0 + z9) & 0;
effect(mmap) fn mh_p_st_json(b:int, o:int) -> int =
  let z55_u0 = mh_sb_u64(b, o, 7020378893159965307, 8) in
  let z55_u1 = mh_sb_u64(b, o + 8, 7957695011148363359, 8) in
  let z55_u2 = mh_sb_u64(b, o + 16, 7237124219257043490, 8) in
  let z55_u3 = mh_sb_u64(b, o + 24, 3180215767622361701, 8) in
  let z55_u4 = mh_sb_u64(b, o + 32, 7305529580157495330, 8) in
  let z55_u5 = mh_sb_u64(b, o + 40, 7161674632081339489, 8) in
  let z55 = mh_sb_u64(b, o + 48, 35222186683035749, 8) in
  (z55_u0 + z55_u1 + z55_u2 + z55_u3 + z55_u4 + z55_u5 + z55) & 0;
effect(mmap) fn mh_p_e_arg(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 8030606865272894049, 8) in
  let z9 = mh_sb_u64(b, o + 8, 114, 2) in
  (z9_u0 + z9) & 0;
effect(mmap) fn mh_p_m_arg(b:int, o:int) -> int =
  let z22_u0 = mh_sb_u64(b, o, 3251663138162045813, 8) in
  let z22_u1 = mh_sb_u64(b, o + 8, 2334950820475265837, 8) in
  let z22 = mh_sb_u64(b, o + 16, 68618350063676, 7) in
  (z22_u0 + z22_u1 + z22) & 0;
effect(mmap) fn mh_p_m_open(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 8223700941521445219, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 7380959310842716517, 8) in
  let z18 = mh_sb_u64(b, o + 16, 26473, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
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

effect(mmap, openat, read, write, close, proc, exit_group) fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let ip = mh_init_pool(b) in
  let b0 = b + (ip & 0) in
  let argc = cli_argc() in
  argc == 2 ? (
    let a1 = mh_copy_argv(b0, 1, 0, 255) in
    mh_cstr_eq(b0, 0, 14720, 64) == 1 ?
      mhb_mh_selftest(b0) + (a1 & 0) :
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

