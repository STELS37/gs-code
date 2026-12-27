import "std/slice.gs"
// Pure-GS zero-libc replacement for /opt/server-guard/linux/mesh_heartbeat.py
// Location: tools/gs-fleet-monitor/mesh_heartbeat.gs (outside std/ moratorium).
// Exact CLI & JSON contract:
//   mesh_heartbeat.elf --selftest
//   mesh_heartbeat.elf --config /etc/server-guard/mesh-heartbeat-<node>.json

import "std/arena.gs"
import "std/codec_json.gs"
// Single fixed 64 KiB mmap arena, zero heap, zero libc, strict validation.

/// mesh_heartbeat: mh gb [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// mesh_heartbeat: mh sb [effect(mmap)] (b, o, v) -> int.
effect(mmap) fn mh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// mesh_heartbeat: mh sb u64 [effect(mmap)] (b, off, w, n) -> int.
effect(mmap) fn mh_sb_u64(b:int, off:int, w:int, n:int) -> int =
  let z0 = mh_sb(b, off, w & 255) in
  let z1 = n > 1 ? mh_sb(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? mh_sb(b, off + 2, (w >> 16) & 255) : z1 in
  let z3 = n > 3 ? mh_sb(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? mh_sb(b, off + 4, (w >> 32) & 255) : z3 in
  let z5 = n > 5 ? mh_sb(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? mh_sb(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? mh_sb(b, off + 7, (w >> 56) & 255) : z6;

/// mesh_heartbeat: mh rd32 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_rd32(b:int, o:int) -> int =
  buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

/// mesh_heartbeat: mh wr64 [effect(mmap)] (b, o, v) -> int.
effect(mmap) fn mh_wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// mesh_heartbeat: mh rd64 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_rd64(b:int, o:int) -> int = buf_u64(b, o);

/// mesh_heartbeat: mh copy argv step [effect(mmap)] (b, i) -> int.
effect(mmap) fn mh_copy_argv_step(b:int, i:int) -> int =
  let aidx = buf_u64(b, 13328) in
  let dst = buf_u64(b, 13336) in
  let cur = buf_u64(b, 13352) in
  let done = buf_u64(b, 13432) in
  done != 0 ? b : (
    let c = cli_argv_byte(aidx, cur) & 255 in
    c == 0 ? (let z1 = buf_set_byte(b, dst + cur, 0) in let z2 = mh_wr64(b, 13432, 1) in b + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(b, dst + cur, c) in let z2 = buf_set_u64(b, 13352, cur + 1) in b + ((z1 + z2) & 0)));

/// mesh_heartbeat: mh copy argv [effect(mmap)] (b, aidx, dst, max_len) -> int.
effect(mmap) fn mh_copy_argv(b:int, aidx:int, dst:int, max_len:int) -> int =
  let z0 = buf_set_u64(b, 13328, aidx) in
  let z1 = buf_set_u64(b, 13336, dst) in
  let z2 = buf_set_u64(b, 13344, max_len) in
  let z3 = buf_set_u64(b, 13352, 0) in
  let z4 = buf_set_u64(b, 13432, 0) in
  let z5 = iterate(mh_copy_argv_step, max_len, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  let len = buf_u64(z5, 13352) in
  let z6 = buf_set_byte(z5, dst + len, 0) in
  len + (z6 & 0);

effect(mmap)
/// [mesh_heartbeat] Bounded C-string length via canonical std/slice.gs bslice_cstr_len.
fn mh_cstr_len(b:int, src:int, max_len:int) -> int =
  max_len <= 0 ? 0 : bslice_cstr_len(b + src, max_len);

effect(mmap)
/// [mesh_heartbeat] Bounded C-string equality via canonical std/slice.gs bslice_cstr_eq.
fn mh_cstr_eq(b:int, a:int, c:int, max_len:int) -> int =
  max_len <= 0 ? 1 : bslice_cstr_eq(b + a, b + c, max_len);

/// mesh_heartbeat: mh copy step [effect(mmap)] (b, i) -> int.
effect(mmap) fn mh_copy_step(b:int, i:int) -> int =
  let src = buf_u64(b, 13368) in
  let dst = buf_u64(b, 13336) in
  let idx = buf_u64(b, 13352) in
  let z0 = mh_sb(b, dst + idx, buf_byte(b, src + idx)) in
  let z1 = buf_set_u64(b, 13352, idx + 1) in
  b + ((z0 + z1) & 0);

/// mesh_heartbeat: mhb mh copy bytes [effect(mmap)] (b, src, dst, n) -> int.
effect(mmap) fn mhb_mh_copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  let z0 = buf_set_u64(b, 13368, src) in
  let z1 = buf_set_u64(b, 13336, dst) in
  let z2 = buf_set_u64(b, 13352, 0) in
  let z3 = iterate(mh_copy_step, n, b + ((z0 + z1 + z2) & 0)) in
  z3 & 0;

/// mesh_heartbeat: mh out reset [effect(mmap)] (b) -> int.
effect(mmap) fn mh_out_reset(b:int) -> int = mh_wr64(b, 13376, 0);

/// mesh_heartbeat: mh out cstr [effect(mmap)] (b, src, max_len) -> int.
effect(mmap) fn mh_out_cstr(b:int, src:int, max_len:int) -> int =
  let n = buf_u64(b, 13376) in
  let l = mh_cstr_len(b, src, max_len) in
  n + l >= 1000 ? 0 : (let z0 = mhb_mh_copy_bytes(b, src, 12288 + n, l) in let z1 = buf_set_u64(b, 13376, n + l) in (z0 + z1) & 0);

/// mesh_heartbeat: mh out flush [effect(mmap, write)] (b, fd) -> int.
effect(mmap, write) fn mh_out_flush(b:int, fd:int) -> int =
  let n = buf_u64(b, 13376) in
  sys_write(fd, b + 12288, n);

effect(mmap)
/// [mesh_heartbeat] mh has bs step. Params: (hit, i, p). Returns: int (1 if backslash byte found, else 0).
fn mh_has_bs_step(hit:int, i:int, p:int) -> int =
  hit != 0 ? 1 : (buf_byte(p, i) == 92 ? 1 : 0);

effect(mmap)
/// [mesh_heartbeat] mh json get str. Params: (b, joff, jlen, koff, dst, max_len). Returns: int (1 if top-level string extracted and NUL-terminated without backslash, else 0). Delegates parsing to std/codec_json.gs.
fn mh_json_get_str(b:int, joff:int, jlen:int, koff:int, dst:int, max_len:int) -> int =
  (jlen <= 0 || max_len <= 1) ? 0 :
  let _s = slice_make(b + 32768, b + joff, jlen) in
  let n = json_get_str(b + 32768 + (_s & 0), b + koff, b + dst, max_len - 1, b + 32832) in
  (n < 0 || n >= max_len) ? 0 :
  let has_bs = iterate(mh_has_bs_step, n, 0, b + dst) in
  has_bs != 0 ? 0 :
  let _z = buf_set_byte(b, dst + n, 0) in
  1 + (_z & 0);

effect(mmap)
/// [mesh_heartbeat] mh json get int. Params: (b, joff, jlen, koff). Returns: int (non-negative top-level integer value or -1 on error/missing). Delegates parsing to std/codec_json.gs.
fn mh_json_get_int(b:int, joff:int, jlen:int, koff:int) -> int =
  jlen <= 0 ? (0 - 1) :
  let _s = slice_make(b + 32768, b + joff, jlen) in
  let v = json_get_i64(b + 32768 + (_s & 0), b + koff, b + 32832) in
  (k_get_u32_le(b + 32832, 28) == 1 && v >= 0) ? v : (0 - 1);

/// mesh_heartbeat: mh valid ip step [effect(mmap)] (b, i) -> int.
effect(mmap) fn mh_valid_ip_step(b:int, i:int) -> int =
  let ok = buf_u64(b, 13432) in
  ok == 0 ? b : (
    let src = buf_u64(b, 13368) in
    let idx = buf_u64(b, 13352) in
    let c = buf_byte(b, src + idx) in
    let is_d = (c >= 48 && c <= 57) ? 1 : 0 in
    let is_h = ((c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0 in
    let is_s = (c == 46 || c == 58) ? 1 : 0 in
    let z0 = (is_d + is_h + is_s == 0) ? mh_wr64(b, 13432, 0) : 0 in
    let zs = is_s == 1 ? mh_wr64(b, 13424, buf_u64(b, 13424) + 1) : 0 in
    let z1 = buf_set_u64(b, 13352, idx + 1) in
    b + ((z0 + zs + z1) & 0));

/// mesh_heartbeat: mh valid ip [effect(mmap)] (b, off) -> int.
effect(mmap) fn mh_valid_ip(b:int, off:int) -> int =
  let l = mh_cstr_len(b, off, 65) in
  (l == 0 || l > 64) ? 0 : (
    let z0 = buf_set_u64(b, 13368, off) in
    let z1 = buf_set_u64(b, 13352, 0) in
    let z2 = buf_set_u64(b, 13432, 1) in
    let zs = buf_set_u64(b, 13424, 0) in
    let z3 = iterate(mh_valid_ip_step, l, b + ((z0 + z1 + z2 + zs) & 0)) in
    (buf_u64(z3, 13432) == 1 && buf_u64(z3, 13424) >= 1) ? 1 : 0);

/// mesh_heartbeat: mh emit err [effect(mmap, write)] (b, err_off, msg_off) -> int.
effect(mmap, write) fn mh_emit_err(b:int, err_off:int, msg_off:int) -> int =
  let z0 = mh_out_reset(b) in
  let z1 = mh_out_cstr(b, 14800, 32) in
  let z2 = mh_out_cstr(b, err_off, 64) in
  let z3 = mh_out_cstr(b, 14832, 32) in
  let z4 = mh_out_cstr(b, msg_off, 128) in
  let z5 = mh_out_cstr(b, 14864, 16) in
  let z6 = mh_out_flush(b, 1) in
  1 + ((z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0);

/// mesh_heartbeat: mh emit ok [effect(mmap, write)] (b, node_off, host_off, seen_off) -> int.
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

/// mesh_heartbeat: mh valid node [effect(mmap)] (b, off) -> int.
effect(mmap) fn mh_valid_node(b:int, off:int) -> int =
  (mh_cstr_eq(b, off, 14336, 16) == 1 ||
   mh_cstr_eq(b, off, 14344, 16) == 1 ||
   mh_cstr_eq(b, off, 14352, 16) == 1 ||
   mh_cstr_eq(b, off, 14360, 16) == 1) ? 1 : 0;

/// mesh_heartbeat: mh read file [effect(mmap, openat, read, close)] (b, path_off, dst_off, max_len) -> int.
effect(mmap, openat, read, close) fn mh_read_file(b:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let nr = sys_read(fd, b + dst_off, max_len - 1) in
    let zc = sys_close(fd) in
    nr < 0 ? -1 : (let zz = buf_set_byte(b, dst_off + nr, 0) in nr + ((zc + zz) & 0)));

/// mesh_heartbeat: mh file exists [effect(mmap, openat, close)] (b, path_off) -> int.
effect(mmap, openat, close) fn mh_file_exists(b:int, path_off:int) -> int =
  let fd = sys_openat(-100, b + path_off, 131072, 0) in
  fd < 0 ? 0 : (let zc = sys_close(fd) in 1 + (zc & 0));

/// mesh_heartbeat: mh cat2 [effect(mmap)] (b, a, c, dst) -> int.
effect(mmap) fn mh_cat2(b:int, a:int, c:int, dst:int) -> int =
  let la = mh_cstr_len(b, a, 256) in
  let lc = mh_cstr_len(b, c, 256) in
  let z0 = mhb_mh_copy_bytes(b, a, dst, la) in
  let z1 = mhb_mh_copy_bytes(b, c, dst + la, lc) in
  let z2 = buf_set_byte(b, dst + la + lc, 0) in
  la + lc + ((z0 + z1 + z2) & 0);

/// mesh_heartbeat: mh cat3 [effect(mmap)] (b, a, sep, c, dst) -> int.
effect(mmap) fn mh_cat3(b:int, a:int, sep:int, c:int, dst:int) -> int =
  let la = mh_cstr_len(b, a, 128) in
  let lc = mh_cstr_len(b, c, 128) in
  let z0 = mhb_mh_copy_bytes(b, a, dst, la) in
  let z1 = mh_sb(b, dst + la, sep) in
  let z2 = mhb_mh_copy_bytes(b, c, dst + la + 1, lc) in
  let z3 = buf_set_byte(b, dst + la + 1 + lc, 0) in
  la + 1 + lc + ((z0 + z1 + z2 + z3) & 0);

/// mesh_heartbeat: mh run ssh [effect(mmap, openat, read, write, close, proc, exit_group)] (b) -> int.
effect(mmap, openat, read, write, close, proc, exit_group) fn mh_run_ssh(b:int) -> int =
  let c0 = mh_cat3(b, 9728, 64, 9472, 11520) in
  let c1 = mh_cat2(b, 15264, 10496, 11648) in
  let c2 = mh_cat3(b, 15360, 32, 9216, 12032) in
  let a0 = buf_set_u64(b, 13568 + 0, b + 15040) in
  let a1 = buf_set_u64(b, 13568 + 8, b + 15072) in
  let a2 = buf_set_u64(b, 13568 + 16, b + 9984) in
  let a3 = buf_set_u64(b, 13568 + 24, b + 15080) in
  let a4 = buf_set_u64(b, 13568 + 32, b + 15088) in
  let a5 = buf_set_u64(b, 13568 + 40, b + 15080) in
  let a6 = buf_set_u64(b, 13568 + 48, b + 15120) in
  let a7 = buf_set_u64(b, 13568 + 56, b + 15080) in
  let a8 = buf_set_u64(b, 13568 + 64, b + 15152) in
  let a9 = buf_set_u64(b, 13568 + 72, b + 15080) in
  let a10 = buf_set_u64(b, 13568 + 80, b + 15200) in
  let a11 = buf_set_u64(b, 13568 + 88, b + 15080) in
  let a12 = buf_set_u64(b, 13568 + 96, b + 11648) in
  let a13 = buf_set_u64(b, 13568 + 104, b + 15080) in
  let a14 = buf_set_u64(b, 13568 + 112, b + 15296) in
  let a15 = buf_set_u64(b, 13568 + 120, b + 15080) in
  let a16 = buf_set_u64(b, 13568 + 128, b + 15328) in
  let a17 = buf_set_u64(b, 13568 + 136, b + 11520) in
  let a18 = buf_set_u64(b, 13568 + 144, b + 12032) in
  let a19 = buf_set_u64(b, 13568 + 152, 0) in
  let e0 = buf_set_u64(b, 13760 + 0, b + 15392) in
  let e1 = buf_set_u64(b, 13760 + 8, b + 15424) in
  let e2 = buf_set_u64(b, 13760 + 16, 0) in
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
        let zz = buf_set_byte(b, 5120 + n_ok, 0) in
        let wl = buf_set_u64(b, 13376, n_ok) in
        let w4 = sys_wait4(pid, b + 13320, 0, 0) in
        let st = mh_rd32(b, 13320) in
        ((st & 127) != 0 ? 128 : ((st >> 8) & 255)) + ((c0 + c1 + c2 + a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15 + a16 + a17 + a18 + a19 + e0 + e1 + e2 + cw + cr + zz + wl + w4) & 0))));

/// mesh_heartbeat: mh run config json [effect(mmap, openat, read, write, close, proc, exit_group)] (b, jlen) -> int.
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
          (ok_i != 1 || buf_byte(b, 9984) != 47 || mh_file_exists(b, 9984) != 1) ? mh_emit_err(b, 15504, 15664) : (
            let ok_k = mh_json_get_str(b, 1024, jlen, 14560, 10496, 512) in
            (ok_k != 1 || buf_byte(b, 10496) != 47 || mh_file_exists(b, 10496) != 1) ? mh_emit_err(b, 15504, 15696) : (
              let rc = mh_run_ssh(b) in
              rc != 0 ? mh_emit_err(b, 15728, 15760) : (
                let rlen = buf_u64(b, 13376) in
                let rsv = mh_json_get_int(b, 5120, rlen, 14400) in
                let rok_n = mh_json_get_str(b, 5120, rlen, 14432, 16384, 64) in
                let rok_hb = mh_json_get_str(b, 5120, rlen, 14592, 11264, 64) in
                let rok_ts = mh_json_get_str(b, 5120, rlen, 14624, 11008, 64) in
                (rsv != 1 || rok_n != 1 || mh_cstr_eq(b, 16384, 9216, 64) != 1 ||
                 rok_hb != 1 || mh_cstr_eq(b, 11264, 14688, 64) != 1 || rok_ts != 1) ?
                  mh_emit_err(b, 15792, 15824) :
                  mh_emit_ok(b, 9216, 9472, 11008))))))));

/// mesh_heartbeat: mhb mh selftest [effect(mmap, write)] (b) -> int.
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
  let _e0 = mh_sb_u64(b, 33536, 2475891528227168891, 8) in
  let _e1 = mh_sb_u64(b, 33544, 6645661980372004718, 8) in
  let _e2 = mh_sb_u64(b, 33552, 3180142067093430818, 8) in
  let _e3 = mh_sb_u64(b, 33560, 2466321564810833442, 8) in
  let _e4 = mh_sb_u64(b, 33568, 2099406180, 4) in
  let ok_e = mh_json_get_str(b, 33536 + ((_e0 + _e1 + _e2 + _e3 + _e4) & 0), 36, 14432, 33792, 64) in
  let c9 = (ok_e == 1 && mh_cstr_eq(b, 33792, 14336, 16) == 1) ? 1 : 0 in
  let _n0 = mh_sb_u64(b, 33600, 7936040982995346043, 8) in
  let _n1 = mh_sb_u64(b, 33608, 7017208802477171823, 8) in
  let _n2 = mh_sb_u64(b, 33616, 7237124219262018148, 8) in
  let _n3 = mh_sb_u64(b, 33624, 9016880884694524517, 8) in
  let ok_n2 = mh_json_get_str(b, 33600 + ((_n0 + _n1 + _n2 + _n3) & 0), 32, 14432, 33856, 64) in
  let c10 = (ok_n2 == 1 && mh_cstr_eq(b, 33856, 14336, 16) == 1) ? 1 : 0 in
  let ok = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 in
  let zw = ok == 10 ? sys_write(1, "MESH_HEARTBEAT_SELFTEST=10/10 PASS\n", 35) :
                      sys_write(2, "MESH_HEARTBEAT_SELFTEST=FAIL\n", 29) in
  let mask = c1 + c2*2 + c3*4 + c4*8 + c5*16 + c6*32 + c7*64 + c8*128 + c9*256 + c10*512 in
  (ok == 10 ? 0 : mask) + (zw & 0);

/// mesh_heartbeat: mh p de [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_de(b:int, o:int) -> int =
  let z0 = buf_set_byte(b, o + 0, 100) in
  let z1 = buf_set_byte(b, o + 1, 101) in
  let z2 = buf_set_byte(b, o + 2, 0) in
  (z0 + z1 + z2) & 0;
/// mesh_heartbeat: mh p fn [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_fn(b:int, o:int) -> int =
  let z0 = buf_set_byte(b, o + 0, 102) in
  let z1 = buf_set_byte(b, o + 1, 110) in
  let z2 = buf_set_byte(b, o + 2, 0) in
  (z0 + z1 + z2) & 0;
/// mesh_heartbeat: mh p ru1 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_ru1(b:int, o:int) -> int =
  let z0 = buf_set_byte(b, o + 0, 114) in
  let z1 = buf_set_byte(b, o + 1, 117) in
  let z2 = buf_set_byte(b, o + 2, 49) in
  let z3 = buf_set_byte(b, o + 3, 0) in
  (z0 + z1 + z2 + z3) & 0;
/// mesh_heartbeat: mh p ru2 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_ru2(b:int, o:int) -> int =
  let z0 = buf_set_byte(b, o + 0, 114) in
  let z1 = buf_set_byte(b, o + 1, 117) in
  let z2 = buf_set_byte(b, o + 2, 50) in
  let z3 = buf_set_byte(b, o + 3, 0) in
  (z0 + z1 + z2 + z3) & 0;
/// mesh_heartbeat: mh p k sv [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_k_sv(b:int, o:int) -> int =
  let z14_u0 = mh_sb_u64(b, o, 8529643341743678323, 8) in
  let z14 = mh_sb_u64(b, o + 8, 121424789598821, 7) in
  (z14_u0 + z14) & 0;
/// mesh_heartbeat: mh p k node [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_k_node(b:int, o:int) -> int =
  let z0 = buf_set_byte(b, o + 0, 110) in
  let z1 = buf_set_byte(b, o + 1, 111) in
  let z2 = buf_set_byte(b, o + 2, 100) in
  let z3 = buf_set_byte(b, o + 3, 101) in
  let z4 = buf_set_byte(b, o + 4, 0) in
  (z0 + z1 + z2 + z3 + z4) & 0;
/// mesh_heartbeat: mh p k host [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_k_host(b:int, o:int) -> int =
  let z12_u0 = mh_sb_u64(b, o, 6877967935406893431, 8) in
  let z12 = mh_sb_u64(b, o + 8, 1953722216, 5) in
  (z12_u0 + z12) & 0;
/// mesh_heartbeat: mh p k user [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_k_user(b:int, o:int) -> int =
  let z12_u0 = mh_sb_u64(b, o, 6877967935406893431, 8) in
  let z12 = mh_sb_u64(b, o + 8, 1919251317, 5) in
  (z12_u0 + z12) & 0;
/// mesh_heartbeat: mh p k id [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_k_id(b:int, o:int) -> int =
  let z8_u0 = mh_sb_u64(b, o, 8751735924676977769, 8) in
  let z8 = mh_sb_u64(b, o + 8, 0, 1) in
  (z8_u0 + z8) & 0;
/// mesh_heartbeat: mh p k kh [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_k_kh(b:int, o:int) -> int =
  let z11_u0 = mh_sb_u64(b, o, 8027771263842741867, 8) in
  let z11 = mh_sb_u64(b, o + 8, 7566451, 4) in
  (z11_u0 + z11) & 0;
/// mesh_heartbeat: mh p k hb [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_k_hb(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 7018123846601500008, 8) in
  let z9 = mh_sb_u64(b, o + 8, 116, 2) in
  (z9_u0 + z9) & 0;
/// mesh_heartbeat: mh p k ts [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_k_ts(b:int, o:int) -> int =
  let z11_u0 = mh_sb_u64(b, o, 6878229593403516275, 8) in
  let z11 = mh_sb_u64(b, o + 8, 6517877, 4) in
  (z11_u0 + z11) & 0;
/// mesh_heartbeat: mh p v user [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_v_user(b:int, o:int) -> int =
  let z19_u0 = mh_sb_u64(b, o, 8459856205143238003, 8) in
  let z19_u1 = mh_sb_u64(b, o + 8, 7959102402054091361, 8) in
  let z19 = mh_sb_u64(b, o + 16, 7566181, 4) in
  (z19_u0 + z19_u1 + z19) & 0;
/// mesh_heartbeat: mh p v acc [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_v_acc(b:int, o:int) -> int =
  let z8_u0 = mh_sb_u64(b, o, 7234316402526741345, 8) in
  let z8 = mh_sb_u64(b, o + 8, 0, 1) in
  (z8_u0 + z8) & 0;
/// mesh_heartbeat: mh p flag st [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_flag_st(b:int, o:int) -> int =
  let z10_u0 = mh_sb_u64(b, o, 7310580710873705773, 8) in
  let z10 = mh_sb_u64(b, o + 8, 29811, 3) in
  (z10_u0 + z10) & 0;
/// mesh_heartbeat: mh p flag cfg [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_flag_cfg(b:int, o:int) -> int =
  let z8_u0 = mh_sb_u64(b, o, 7451599682962402605, 8) in
  let z8 = mh_sb_u64(b, o + 8, 0, 1) in
  (z8_u0 + z8) & 0;
/// mesh_heartbeat: mh p jerr0 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_jerr0(b:int, o:int) -> int =
  let z21_u0 = mh_sb_u64(b, o, 7018360988809241211, 8) in
  let z21_u1 = mh_sb_u64(b, o + 8, 8246765065116939116, 8) in
  let z21 = mh_sb_u64(b, o + 16, 147004224111, 6) in
  (z21_u0 + z21_u1 + z21) & 0;
/// mesh_heartbeat: mh p jerr1 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_jerr1(b:int, o:int) -> int =
  let z13_u0 = mh_sb_u64(b, o, 7022083123460582434, 8) in
  let z13 = mh_sb_u64(b, o + 8, 147004220775, 6) in
  (z13_u0 + z13) & 0;
/// mesh_heartbeat: mh p jend [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_jend(b:int, o:int) -> int =
  let z0 = buf_set_byte(b, o + 0, 34) in
  let z1 = buf_set_byte(b, o + 1, 125) in
  let z2 = buf_set_byte(b, o + 2, 10) in
  let z3 = buf_set_byte(b, o + 3, 0) in
  (z0 + z1 + z2 + z3) & 0;
/// mesh_heartbeat: mh p jok0 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_jok0(b:int, o:int) -> int =
  let z19_u0 = mh_sb_u64(b, o, 8247280737127965307, 8) in
  let z19_u1 = mh_sb_u64(b, o + 8, 7306087014312207733, 8) in
  let z19 = mh_sb_u64(b, o + 16, 2243106, 4) in
  (z19_u0 + z19_u1 + z19) & 0;
/// mesh_heartbeat: mh p jok1 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_jok1(b:int, o:int) -> int =
  let z13_u0 = mh_sb_u64(b, o, 7308907241588010018, 8) in
  let z13 = mh_sb_u64(b, o + 8, 147004224371, 6) in
  (z13_u0 + z13) & 0;
/// mesh_heartbeat: mh p jok2 [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_jok2(b:int, o:int) -> int =
  let z17_u0 = mh_sb_u64(b, o, 6876545167439047714, 8) in
  let z17_u1 = mh_sb_u64(b, o + 8, 4189019955244528737, 8) in
  let z17 = mh_sb_u64(b, o + 16, 34, 2) in
  (z17_u0 + z17_u1 + z17) & 0;
/// mesh_heartbeat: mh p ssh [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_ssh(b:int, o:int) -> int =
  let z12_u0 = mh_sb_u64(b, o, 7955998172649846063, 8) in
  let z12 = mh_sb_u64(b, o + 8, 1752396591, 5) in
  (z12_u0 + z12) & 0;
/// mesh_heartbeat: mh p mi [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_mi(b:int, o:int) -> int =
  let z0 = buf_set_byte(b, o + 0, 45) in
  let z1 = buf_set_byte(b, o + 1, 105) in
  let z2 = buf_set_byte(b, o + 2, 0) in
  (z0 + z1 + z2) & 0;
/// mesh_heartbeat: mh p mo [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_mo(b:int, o:int) -> int =
  let z0 = buf_set_byte(b, o + 0, 45) in
  let z1 = buf_set_byte(b, o + 1, 111) in
  let z2 = buf_set_byte(b, o + 2, 0) in
  (z0 + z1 + z2) & 0;
/// mesh_heartbeat: mh p bm [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_bm(b:int, o:int) -> int =
  let z13_u0 = mh_sb_u64(b, o, 7237088236948185410, 8) in
  let z13 = mh_sb_u64(b, o + 8, 495623683429, 6) in
  (z13_u0 + z13) & 0;
/// mesh_heartbeat: mh p io [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_io(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 7598814420070130761, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 8736272358782759781, 8) in
  let z18 = mh_sb_u64(b, o + 16, 29541, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
/// mesh_heartbeat: mh p shk [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_shk(b:int, o:int) -> int =
  let z25_u0 = mh_sb_u64(b, o, 8018787106852861011, 8) in
  let z25_u1 = mh_sb_u64(b, o + 8, 7307164584078177395, 8) in
  let z25_u2 = mh_sb_u64(b, o + 16, 7311942984456039267, 8) in
  let z25 = mh_sb_u64(b, o + 24, 115, 2) in
  (z25_u0 + z25_u1 + z25_u2 + z25) & 0;
/// mesh_heartbeat: mh p hka [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_hka(b:int, o:int) -> int =
  let z29_u0 = mh_sb_u64(b, o, 4717913459397979976, 8) in
  let z29_u1 = mh_sb_u64(b, o + 8, 7883679143952344940, 8) in
  let z29_u2 = mh_sb_u64(b, o + 16, 7234238303077350771, 8) in
  let z29 = mh_sb_u64(b, o + 24, 245638706482, 6) in
  (z29_u0 + z29_u1 + z29_u2 + z29) & 0;
/// mesh_heartbeat: mh p ukh [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_ukh(b:int, o:int) -> int =
  let z19_u0 = mh_sb_u64(b, o, 8606218683249161045, 8) in
  let z19_u1 = mh_sb_u64(b, o + 8, 7585877566342252654, 8) in
  let z19 = mh_sb_u64(b, o + 16, 4023660, 4) in
  (z19_u0 + z19_u1 + z19) & 0;
/// mesh_heartbeat: mh p ct [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_ct(b:int, o:int) -> int =
  let z17_u0 = mh_sb_u64(b, o, 6085598283779960643, 8) in
  let z17_u1 = mh_sb_u64(b, o + 8, 3548120129166732649, 8) in
  let z17 = mh_sb_u64(b, o + 16, 50, 2) in
  (z17_u0 + z17_u1 + z17) & 0;
/// mesh_heartbeat: mh p ca [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_ca(b:int, o:int) -> int =
  let z20_u0 = mh_sb_u64(b, o, 7598807758576447299, 8) in
  let z20_u1 = mh_sb_u64(b, o + 8, 8101242855550447215, 8) in
  let z20 = mh_sb_u64(b, o + 16, 826110836, 5) in
  (z20_u0 + z20_u1 + z20) & 0;
/// mesh_heartbeat: mh p hb [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_hb(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 7018123846601500008, 8) in
  let z9 = mh_sb_u64(b, o + 8, 116, 2) in
  (z9_u0 + z9) & 0;
/// mesh_heartbeat: mh p ep [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_ep(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 8319607826889851216, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 7074937785511194482, 8) in
  let z18 = mh_sb_u64(b, o + 16, 28265, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
/// mesh_heartbeat: mh p el [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_el(b:int, o:int) -> int =
  let z6 = mh_sb_u64(b, o, 73930468376908, 7) in
  (z6) & 0;
/// mesh_heartbeat: mh p dn [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_dn(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 7815273878500238383, 8) in
  let z9 = mh_sb_u64(b, o + 8, 108, 2) in
  (z9_u0 + z9) & 0;
/// mesh_heartbeat: mh p e cfg [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_e_cfg(b:int, o:int) -> int =
  let z12_u0 = mh_sb_u64(b, o, 7304670823005974371, 8) in
  let z12 = mh_sb_u64(b, o + 8, 1919906418, 5) in
  (z12_u0 + z12) & 0;
/// mesh_heartbeat: mh p m sv [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_sv(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 7307199741524468066, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 7598542776407384429, 8) in
  let z18 = mh_sb_u64(b, o + 16, 28271, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
/// mesh_heartbeat: mh p m node [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_node(b:int, o:int) -> int =
  let z8_u0 = mh_sb_u64(b, o, 7306087014282322274, 8) in
  let z8 = mh_sb_u64(b, o + 8, 0, 1) in
  (z8_u0 + z8) & 0;
/// mesh_heartbeat: mh p m host [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_host(b:int, o:int) -> int =
  let z16_u0 = mh_sb_u64(b, o, 7959102401835983202, 8) in
  let z16_u1 = mh_sb_u64(b, o + 8, 8391173024790049637, 8) in
  let z16 = mh_sb_u64(b, o + 16, 0, 1) in
  (z16_u0 + z16_u1 + z16) & 0;
/// mesh_heartbeat: mh p m user [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_user(b:int, o:int) -> int =
  let z16_u0 = mh_sb_u64(b, o, 7959102401835983202, 8) in
  let z16_u1 = mh_sb_u64(b, o + 8, 8243121640921330533, 8) in
  let z16 = mh_sb_u64(b, o + 16, 0, 1) in
  (z16_u0 + z16_u1 + z16) & 0;
/// mesh_heartbeat: mh p m id [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_id(b:int, o:int) -> int =
  let z16_u0 = mh_sb_u64(b, o, 2334956331002456429, 8) in
  let z16_u1 = mh_sb_u64(b, o + 8, 8751735924676977769, 8) in
  let z16 = mh_sb_u64(b, o + 16, 0, 1) in
  (z16_u0 + z16_u1 + z16) & 0;
/// mesh_heartbeat: mh p m kh [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_kh(b:int, o:int) -> int =
  let z19_u0 = mh_sb_u64(b, o, 2334956331002456429, 8) in
  let z19_u1 = mh_sb_u64(b, o + 8, 8027771263842741867, 8) in
  let z19 = mh_sb_u64(b, o + 16, 7566451, 4) in
  (z19_u0 + z19_u1 + z19) & 0;
/// mesh_heartbeat: mh p e ssh [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_e_ssh(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 8030606865272959859, 8) in
  let z9 = mh_sb_u64(b, o + 8, 114, 2) in
  (z9_u0 + z9) & 0;
/// mesh_heartbeat: mh p m ssh [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_ssh(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 2338339511017433463, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 7811882119909110643, 8) in
  let z18 = mh_sb_u64(b, o + 16, 25701, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
/// mesh_heartbeat: mh p e wit [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_e_wit(b:int, o:int) -> int =
  let z13_u0 = mh_sb_u64(b, o, 6877967935406893431, 8) in
  let z13 = mh_sb_u64(b, o + 8, 491496043109, 6) in
  (z13_u0 + z13) & 0;
/// mesh_heartbeat: mh p m wit [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_wit(b:int, o:int) -> int =
  let z21_u0 = mh_sb_u64(b, o, 2334106421097295465, 8) in
  let z21_u1 = mh_sb_u64(b, o + 8, 2338339511017433463, 8) in
  let z21 = mh_sb_u64(b, o + 16, 521510348146, 6) in
  (z21_u0 + z21_u1 + z21) & 0;
/// mesh_heartbeat: mh p st ip [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_st_ip(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 3328210934998904881, 8) in
  let z9 = mh_sb_u64(b, o + 8, 50, 2) in
  (z9_u0 + z9) & 0;
/// mesh_heartbeat: mh p st json [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_st_json(b:int, o:int) -> int =
  let z55_u0 = mh_sb_u64(b, o, 7020378893159965307, 8) in
  let z55_u1 = mh_sb_u64(b, o + 8, 7957695011148363359, 8) in
  let z55_u2 = mh_sb_u64(b, o + 16, 7237124219257043490, 8) in
  let z55_u3 = mh_sb_u64(b, o + 24, 3180215767622361701, 8) in
  let z55_u4 = mh_sb_u64(b, o + 32, 7305529580157495330, 8) in
  let z55_u5 = mh_sb_u64(b, o + 40, 7161674632081339489, 8) in
  let z55 = mh_sb_u64(b, o + 48, 35222186683035749, 8) in
  (z55_u0 + z55_u1 + z55_u2 + z55_u3 + z55_u4 + z55_u5 + z55) & 0;
/// mesh_heartbeat: mh p e arg [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_e_arg(b:int, o:int) -> int =
  let z9_u0 = mh_sb_u64(b, o, 8030606865272894049, 8) in
  let z9 = mh_sb_u64(b, o + 8, 114, 2) in
  (z9_u0 + z9) & 0;
/// mesh_heartbeat: mh p m arg [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_arg(b:int, o:int) -> int =
  let z22_u0 = mh_sb_u64(b, o, 3251663138162045813, 8) in
  let z22_u1 = mh_sb_u64(b, o + 8, 2334950820475265837, 8) in
  let z22 = mh_sb_u64(b, o + 16, 68618350063676, 7) in
  (z22_u0 + z22_u1 + z22) & 0;
/// mesh_heartbeat: mh p m open [effect(mmap)] (b, o) -> int.
effect(mmap) fn mh_p_m_open(b:int, o:int) -> int =
  let z18_u0 = mh_sb_u64(b, o, 8223700941521445219, 8) in
  let z18_u1 = mh_sb_u64(b, o + 8, 7380959310842716517, 8) in
  let z18 = mh_sb_u64(b, o + 16, 26473, 3) in
  (z18_u0 + z18_u1 + z18) & 0;
/// mesh_heartbeat: mh init pool [effect(mmap)] (b) -> int.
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


// ===========================================================================
// --mail-blob-gc [--dry-run]: Pure-GS zero-libc replacement for
// /opt/server-storage-gc/bin/mail-attachment-blob-gc.sh
// Strictly fail-closed (rc=64 on invalid CLI, rc=3 missing 1-day guard,
// rc=4 invalid batch count, rc=5 remaining old orphans after 20 batches).
// ===========================================================================
/// Writes NUL-terminated literal for mbgc_p_flag into arena at o.
effect(mmap) fn mbgc_p_flag(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7074429789530828077, 8) in
  let z1 = mh_sb_u64(b, o + 8, 109294794207084, 7) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mbgc_p_dry into arena at o.
effect(mmap) fn mbgc_p_dry(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8462876649416043821, 8) in
  let z1 = mh_sb_u64(b, o + 8, 110, 2) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mbgc_p_docker into arena at o.
effect(mmap) fn mbgc_p_docker(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7955998172649846063, 8) in
  let z1 = mh_sb_u64(b, o + 8, 32199659249165359, 8) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mbgc_p_exec into arena at o.
effect(mmap) fn mbgc_p_exec(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 1667594341, 5) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_cont into arena at o.
effect(mmap) fn mbgc_p_cont(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7019819289019706483, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7811882150192704813, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7310018895026286637, 8) in
  let z3 = mh_sb_u64(b, o + 24, 3222899, 4) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for mbgc_p_psql into arena at o.
effect(mmap) fn mbgc_p_psql(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 1819374448, 5) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_v into arena at o.
effect(mmap) fn mbgc_p_v(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 30253, 3) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_oes into arena at o.
effect(mmap) fn mbgc_p_oes(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 5931049747574902351, 8) in
  let z1 = mh_sb_u64(b, o + 8, 13859688996426591, 8) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mbgc_p_u into arena at o.
effect(mmap) fn mbgc_p_u(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 21805, 3) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_user into arena at o.
effect(mmap) fn mbgc_p_user(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8102082792108155245, 8) in
  let z1 = mh_sb_u64(b, o + 8, 0, 1) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mbgc_p_d into arena at o.
effect(mmap) fn mbgc_p_d(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 25645, 3) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_db into arena at o.
effect(mmap) fn mbgc_p_db(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 1818845549, 5) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_atc into arena at o.
effect(mmap) fn mbgc_p_atc(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 1668563245, 5) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_log into arena at o.
effect(mmap) fn mbgc_p_log(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7453294859359712815, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7593470497291005743, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7521962955435486572, 8) in
  let z3 = mh_sb_u64(b, o + 24, 8028900183061194093, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7453294854813461858, 8) in
  let z5 = mh_sb_u64(b, o + 40, 0, 1) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Writes NUL-terminated literal for mbgc_p_dn into arena at o.
effect(mmap) fn mbgc_p_dn(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7815273878500238383, 8) in
  let z1 = mh_sb_u64(b, o + 8, 108, 2) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mbgc_p_sql_guard into arena at o.
effect(mmap) fn mbgc_p_sql_guard(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8079585701754856819, 8) in
  let z1 = mh_sb_u64(b, o + 8, 2913388507670606703, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7022926449001523495, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7017769514832437356, 8) in
  let z4 = mh_sb_u64(b, o + 32, 2336920843468613497, 8) in
  let z5 = mh_sb_u64(b, o + 40, 7376742693530986352, 8) in
  let z6 = mh_sb_u64(b, o + 48, 7236844149945888373, 8) in
  let z7 = mh_sb_u64(b, o + 56, 2966012233599444581, 8) in
  let z8 = mh_sb_u64(b, o + 64, 2336646318805495870, 8) in
  let z9 = mh_sb_u64(b, o + 72, 2333831569210304368, 8) in
  let z10 = mh_sb_u64(b, o + 80, 8246126537798412407, 8) in
  let z11 = mh_sb_u64(b, o + 88, 7865322780061953647, 8) in
  let z12 = mh_sb_u64(b, o + 96, 7022365680539036001, 8) in
  let z13 = mh_sb_u64(b, o + 104, 7088512356001343587, 8) in
  let z14 = mh_sb_u64(b, o + 112, 7088493634137517932, 8) in
  let z15 = mh_sb_u64(b, o + 120, 65040441111649, 7) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) & 0;

/// Writes NUL-terminated literal for mbgc_p_sql_batch into arena at o.
effect(mmap) fn mbgc_p_sql_batch(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7863412919641073011, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7022365680539036001, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7088512356001343587, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7088493634137517932, 8) in
  let z4 = mh_sb_u64(b, o + 32, 3472333760368964705, 8) in
  let z5 = mh_sb_u64(b, o + 40, 15145, 3) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Writes NUL-terminated literal for mbgc_p_sql_rem into arena at o.
effect(mmap) fn mbgc_p_sql_rem(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7142836979261793651, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8946728487988655471, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8026395833578563452, 8) in
  let z3 = mh_sb_u64(b, o + 24, 8297993791242333281, 8) in
  let z4 = mh_sb_u64(b, o + 32, 6874034999573114229, 8) in
  let z5 = mh_sb_u64(b, o + 40, 3471194988395919714, 8) in
  let z6 = mh_sb_u64(b, o + 48, 7863405274816978985, 8) in
  let z7 = mh_sb_u64(b, o + 56, 7022365680539036001, 8) in
  let z8 = mh_sb_u64(b, o + 64, 7088512356001343587, 8) in
  let z9 = mh_sb_u64(b, o + 72, 8583968781282471788, 8) in
  let z10 = mh_sb_u64(b, o + 80, 7146757549964027240, 8) in
  let z11 = mh_sb_u64(b, o + 88, 7016437131373536626, 8) in
  let z12 = mh_sb_u64(b, o + 96, 2915921802523582580, 8) in
  let z13 = mh_sb_u64(b, o + 104, 8534995794563509545, 8) in
  let z14 = mh_sb_u64(b, o + 112, 7017769514831998049, 8) in
  let z15 = mh_sb_u64(b, o + 120, 7935452968665491321, 8) in
  let z16 = mh_sb_u64(b, o + 128, 8391166496534983791, 8) in
  let z17 = mh_sb_u64(b, o + 136, 8386658447326914675, 8) in
  let z18 = mh_sb_u64(b, o + 144, 2336646318805496096, 8) in
  let z19 = mh_sb_u64(b, o + 152, 8391439068166709613, 8) in
  let z20 = mh_sb_u64(b, o + 160, 8319395793566458721, 8) in
  let z21 = mh_sb_u64(b, o + 168, 7310016644525351200, 8) in
  let z22 = mh_sb_u64(b, o + 176, 6873178492615156000, 8) in
  let z23 = mh_sb_u64(b, o + 184, 2982624501163713641, 8) in
  let z24 = mh_sb_u64(b, o + 192, 59, 2) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_start into arena at o.
effect(mmap) fn mbgc_p_msg_start(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7811882149971049789, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7883660417928814880, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7525640798947536485, 8) in
  let z3 = mh_sb_u64(b, o + 24, 2333550068225633889, 8) in
  let z4 = mh_sb_u64(b, o + 32, 8390876208520250183, 8) in
  let z5 = mh_sb_u64(b, o + 40, 10, 2) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_dry into arena at o.
effect(mmap) fn mbgc_p_msg_dry(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 4417562096772403780, 8) in
  let z1 = mh_sb_u64(b, o + 8, 4423786496891756593, 8) in
  let z2 = mh_sb_u64(b, o + 16, 2676, 3) in
  (z0 + z1 + z2) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_guard_err into arena at o.
effect(mmap) fn mbgc_p_msg_guard_err(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 3539893432305734213, 8) in
  let z1 = mh_sb_u64(b, o + 8, 2324780037454259245, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7596763762231702887, 8) in
  let z3 = mh_sb_u64(b, o + 24, 11439350313843, 7) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_cnt_err into arena at o.
effect(mmap) fn mbgc_p_msg_cnt_err(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7575118698429698629, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7214877007000204910, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7142819395916885093, 8) in
  let z3 = mh_sb_u64(b, o + 24, 44903069039, 6) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_batch into arena at o.
effect(mmap) fn mbgc_p_msg_batch(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 67518554464610, 7) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_del into arena at o.
effect(mmap) fn mbgc_p_msg_del(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7234316355399672864, 8) in
  let z1 = mh_sb_u64(b, o + 8, 61, 2) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_tot into arena at o.
effect(mmap) fn mbgc_p_msg_tot(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 17289139400438816, 8) in
  (z0) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_rem1 into arena at o.
effect(mmap) fn mbgc_p_msg_rem1(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7956011615611872626, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8245914327659274087, 8) in
  let z2 = mh_sb_u64(b, o + 16, 67565982410864, 7) in
  (z0 + z1 + z2) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_rem2 into arena at o.
effect(mmap) fn mbgc_p_msg_rem2(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7597125488588714528, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8025243477885282158, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8746658353992200306, 8) in
  let z3 = mh_sb_u64(b, o + 24, 1030972788, 5) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_rem3 into arena at o.
effect(mmap) fn mbgc_p_msg_rem3(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7234316355399672864, 8) in
  let z1 = mh_sb_u64(b, o + 8, 17289139400438879, 8) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_warn into arena at o.
effect(mmap) fn mbgc_p_msg_warn(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 4199411254299869527, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8102660864507408160, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7093007106838520168, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7955997339207999603, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7070777195041808672, 8) in
  let z5 = mh_sb_u64(b, o + 40, 5125206762587059567, 8) in
  let z6 = mh_sb_u64(b, o + 48, 2627, 3) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_done into arena at o.
effect(mmap) fn mbgc_p_msg_done(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7811882149971049789, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7883660417928814880, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7525640798947536485, 8) in
  let z3 = mh_sb_u64(b, o + 24, 2333550068225633889, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7813865678659666759, 8) in
  let z5 = mh_sb_u64(b, o + 40, 174421093, 5) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_cli_err into arena at o.
effect(mmap) fn mbgc_p_msg_cli_err(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8533873931052012101, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7866993741232958561, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7093007107056494945, 8) in
  let z3 = mh_sb_u64(b, o + 24, 8459856186519545645, 8) in
  let z4 = mh_sb_u64(b, o + 32, 11490990908781, 7) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_log_err into arena at o.
effect(mmap) fn mbgc_p_msg_log_err(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7953747406981583429, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7954887939408031598, 8) in
  let z2 = mh_sb_u64(b, o + 16, 749690373168908064, 8) in
  let z3 = mh_sb_u64(b, o + 24, 0, 1) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for mbgc_p_msg_exec_err into arena at o.
effect(mmap) fn mbgc_p_msg_exec_err(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7165055621749953093, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7162263158134039915, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7018332719435444256, 8) in
  let z3 = mh_sb_u64(b, o + 24, 44634041449, 6) in
  (z0 + z1 + z2 + z3) & 0;


/// Initializes all --mail-blob-gc static strings in arena [16384..20479].
effect(mmap) fn mbgc_init_pool(b:int) -> int =
  let p0 = mbgc_p_flag(b, 16384) in
  let p1 = mbgc_p_dry(b, 16416) in
  let p2 = mbgc_p_docker(b, 16640) in
  let p3 = mbgc_p_exec(b, 16672) in
  let p4 = mbgc_p_cont(b, 16704) in
  let p5 = mbgc_p_psql(b, 16768) in
  let p6 = mbgc_p_v(b, 16784) in
  let p7 = mbgc_p_oes(b, 16800) in
  let p8 = mbgc_p_u(b, 16832) in
  let p9 = mbgc_p_user(b, 16848) in
  let p10 = mbgc_p_d(b, 16864) in
  let p11 = mbgc_p_db(b, 16880) in
  let p12 = mbgc_p_atc(b, 16896) in
  let p13 = mbgc_p_log(b, 16928) in
  let p14 = mbgc_p_dn(b, 16992) in
  let p15 = mbgc_p_sql_guard(b, 17664) in
  let p16 = mbgc_p_sql_batch(b, 17856) in
  let p17 = mbgc_p_sql_rem(b, 17920) in
  let p18 = mbgc_p_msg_start(b, 19200) in
  let p19 = mbgc_p_msg_dry(b, 19264) in
  let p20 = mbgc_p_msg_guard_err(b, 19328) in
  let p21 = mbgc_p_msg_cnt_err(b, 19392) in
  let p22 = mbgc_p_msg_batch(b, 19456) in
  let p23 = mbgc_p_msg_del(b, 19488) in
  let p24 = mbgc_p_msg_tot(b, 19520) in
  let p25 = mbgc_p_msg_rem1(b, 19552) in
  let p26 = mbgc_p_msg_rem2(b, 19616) in
  let p27 = mbgc_p_msg_rem3(b, 19680) in
  let p28 = mbgc_p_msg_warn(b, 19744) in
  let p29 = mbgc_p_msg_done(b, 19840) in
  let p30 = mbgc_p_msg_cli_err(b, 19904) in
  let p31 = mbgc_p_msg_log_err(b, 19968) in
  let p32 = mbgc_p_msg_exec_err(b, 20032) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18 + p19 + p20 + p21 + p22 + p23 + p24 + p25 + p26 + p27 + p28 + p29 + p30 + p31 + p32) & 0;

/// Returns length of NUL-terminated string at b+o bounded by max_len.
effect(mmap) fn mbgc_cstr_len_step(acc:int, i:int) -> int =
  let b = acc & -2 in
  let done = acc & 1 in
  done != 0 ? acc : (
    let o = buf_u64(b, 19040) in
    buf_byte(b, o + i) == 0 ? (let z = buf_set_u64(b, 19048, i) in b + 1 + (z & 0)) : acc
  );

/// Computes NUL-terminated string length safely up to max_len.
effect(mmap) fn mbgc_cstr_len(b:int, o:int, max_len:int) -> int =
  let z0 = buf_set_u64(b, 19040, o) in
  let z1 = buf_set_u64(b, 19048, max_len) in
  let r = iterate(mbgc_cstr_len_step, max_len, b + ((z0 + z1) & 0)) in
  buf_u64(r & -2, 19048);

/// Writes NUL-terminated string at b+o to fd.
effect(mmap, write) fn mbgc_wstr(fd:int, b:int, o:int) -> int =
  let n = mbgc_cstr_len(b, o, 256) in
  n > 0 ? sys_write(fd, b + o, n) : 0;

/// Writes non-negative integer v as decimal ASCII to fd.
effect(mmap, write) fn mbgc_wdec(fd:int, b:int, v:int) -> int =
  v == 0 ? (let z = buf_set_byte(b, 28672, 48) in sys_write(fd, b + 28672, 1) + (z & 0)) : (
    let z0 = mh_wr64(b, 28680, v) in
    let z1 = mh_wr64(b, 28688, 0) in
    let r = iterate(mbgc_wdec_step, 20, b + (z0 + z1)) in
    let len = buf_u64(r, 28688) in
    let z2 = buf_set_u64(b, 28696, len) in
    let r2 = iterate(mbgc_wdec_rev, 20, r + (z2 & 0)) in
    sys_write(fd, b + 28736, len) + ((r2 & 0) & 0)
  );

/// One division step for decimal conversion.
effect(mmap) fn mbgc_wdec_step(b:int, i:int) -> int =
  let v = buf_u64(b, 28680) in
  v == 0 ? b : (
    let q = v / 10 in
    let d = v - q * 10 in
    let len = buf_u64(b, 28688) in
    let z0 = mh_sb(b, 28704 + len, 48 + d) in
    let z1 = buf_set_u64(b, 28680, q) in
    let z2 = buf_set_u64(b, 28688, len + 1) in
    b + ((z0 + z1 + z2) & 0)
  );

/// Reverses decimal digits into b+28736.
effect(mmap) fn mbgc_wdec_rev(b:int, i:int) -> int =
  let len = buf_u64(b, 28696) in
  i >= len ? b : (
    let c = buf_byte(b, 28704 + (len - 1 - i)) in
    let z = mh_sb(b, 28736 + i, c) in
    b + (z & 0)
  );

/// Checks if a1 begins with "--mail-blob-gc" prefix (even with garbage suffix) to fail-closed rc=64.
effect(mmap) fn mbgc_is_mail_prefix(b:int, o:int) -> int =
  buf_byte(b, o + 0) == 45 && buf_byte(b, o + 1) == 45 && buf_byte(b, o + 2) == 109 &&
  buf_byte(b, o + 3) == 97 && buf_byte(b, o + 4) == 105 && buf_byte(b, o + 5) == 108 &&
  buf_byte(b, o + 6) == 45 && buf_byte(b, o + 7) == 98 && buf_byte(b, o + 8) == 108 &&
  buf_byte(b, o + 9) == 111 && buf_byte(b, o + 10) == 98 && buf_byte(b, o + 11) == 45 &&
  buf_byte(b, o + 12) == 103 && buf_byte(b, o + 13) == 99 ? 1 : 0;

/// Executes `/usr/bin/docker exec slteshka-ms-mail-postgres-1 psql -v ON_ERROR_STOP=1 -U mail_app -d mail -Atc <sql_off>`.
/// Captures stdout/stderr into b+20480 (max 4095 B), length in slot 18960.
effect(mmap, openat, read, write, close, proc) fn mbgc_run_psql(b:int, sql_off:int) -> int =
  let a0 = buf_set_u64(b, 18688 + 0, b + 16640) in
  let a1 = buf_set_u64(b, 18688 + 8, b + 16672) in
  let a2 = buf_set_u64(b, 18688 + 16, b + 16704) in
  let a3 = buf_set_u64(b, 18688 + 24, b + 16768) in
  let a4 = buf_set_u64(b, 18688 + 32, b + 16784) in
  let a5 = buf_set_u64(b, 18688 + 40, b + 16800) in
  let a6 = buf_set_u64(b, 18688 + 48, b + 16832) in
  let a7 = buf_set_u64(b, 18688 + 56, b + 16848) in
  let a8 = buf_set_u64(b, 18688 + 64, b + 16864) in
  let a9 = buf_set_u64(b, 18688 + 72, b + 16880) in
  let a10 = buf_set_u64(b, 18688 + 80, b + 16896) in
  let a11 = buf_set_u64(b, 18688 + 88, b + sql_off) in
  let a12 = buf_set_u64(b, 18688 + 96, 0) in
  let e0 = buf_set_u64(b, 18800, 0) in
  let pr = sys_pipe2(b + 18944, 0) in
  pr < 0 ? -1 : (
    let rfd = mh_rd32(b, 18944) in
    let wfd = mh_rd32(b, 18948) in
    let pid = sys_fork() in
    pid < 0 ? (let z1 = sys_close(rfd) in let z2 = sys_close(wfd) in -1) : (
      pid == 0 ? (
        let cr = sys_close(rfd) in
        let d1 = sys_dup2(wfd, 1) in
        let d2 = sys_dup2(wfd, 2) in
        let cw = sys_close(wfd) in
        let dn = sys_openat(-100, b + 16992, 655360, 0) in
        let d0 = dn >= 0 ? sys_dup2(dn, 0) : 0 in
        let cd = dn >= 0 ? sys_close(dn) : 0 in
        let ex = sys_execve(b + 16640, b + 18688, b + 18800) in
        sys_exit(127 + ((cr + d1 + d2 + cw + d0 + cd + ex) & 0))
      ) : (
        let cw = sys_close(wfd) in
        let nr = sys_read(rfd, b + 20480, 4095) in
        let cr = sys_close(rfd) in
        let n_ok = nr >= 0 ? nr : 0 in
        let zz = buf_set_byte(b, 20480 + n_ok, 0) in
        let wl = buf_set_u64(b, 18960, n_ok) in
        let w4 = sys_wait4(pid, b + 18952, 0, 0) in
        let st = mh_rd32(b, 18952) in
        ((st & 127) != 0 ? 128 : ((st >> 8) & 255)) + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + e0 + cw + cr + zz + wl + w4) & 0)
      )
    )
  );

/// Parses a single non-negative decimal line from b+off (trimmed of trailing CR/LF/space).
/// Returns >=0 on valid non-empty digits, -1 on invalid.
effect(mmap) fn mbgc_parse_dec_step(acc:int, i:int) -> int =
  let b = acc & -2 in
  let bad = acc & 1 in
  bad != 0 ? acc : (
    let o = buf_u64(b, 19056) in
    let n = buf_u64(b, 19064) in
    i >= n ? acc : (
      let c = buf_byte(b, o + i) in
      (c == 10 || c == 13 || c == 32 || c == 9) ? acc : (
        (c >= 48 && c <= 57) ? (
          let cur = buf_u64(b, 19072) in
          let z0 = buf_set_u64(b, 19072, cur * 10 + (c - 48)) in
          let z1 = buf_set_u64(b, 19080, buf_u64(b, 19080) + 1) in
          b + ((z0 + z1) & 0)
        ) : (b + 1)
      )
    )
  );

/// Trims trailing whitespace from buffer length.
effect(mmap) fn mbgc_trim_len(b:int, o:int, n:int) -> int =
  let z0 = buf_set_u64(b, 19088, n) in
  let r = iterate(mbgc_trim_step, 32, b + (z0 & 0)) in
  let cur = buf_u64(r, 19088) in
  cur;

/// Single step trimming trailing CR/LF/space/tab.
effect(mmap) fn mbgc_trim_step(b:int, i:int) -> int =
  let n = buf_u64(b, 19088) in
  n <= 0 ? b : (
    let o = buf_u64(b, 19056) in
    let c = buf_byte(b, o + n - 1) in
    (c == 10 || c == 13 || c == 32 || c == 9) ? (let z = buf_set_u64(b, 19088, n - 1) in b + (z & 0)) : b
  );

/// Parses strict decimal integer at b+o with length n.
effect(mmap) fn mbgc_parse_dec(b:int, o:int, n:int) -> int =
  let z0 = buf_set_u64(b, 19056, o) in
  let tl = mbgc_trim_len(b, o, n) in
  let z1 = buf_set_u64(b, 19064, tl) in
  let z2 = buf_set_u64(b, 19072, 0) in
  let z3 = buf_set_u64(b, 19080, 0) in
  let r = iterate(mbgc_parse_dec_step, 20, b + ((z0 + z1 + z2 + z3) & 0)) in
  let bad = r & 1 in
  let digits = buf_u64(b, 19080) in
  (bad != 0 || digits == 0 || digits != tl) ? -1 : buf_u64(b, 19072);

/// Checks that trimmed psql guard output equals exact "t".
effect(mmap) fn mbgc_is_guard_t(b:int, n:int) -> int =
  let z0 = buf_set_u64(b, 19056, 20480) in
  let tl = mbgc_trim_len(b, 20480, n) in
  tl == 1 && buf_byte(b, 20480) == 116 ? 1 : 0;

/// One bounded batch step (max 20) calling mail_attachment_blob_gc_batch(500).
effect(mmap, openat, read, write, close, proc) fn mbgc_batch_step(b:int, i:int) -> int =
  let stopped = buf_u64(b, 18984) in
  stopped != 0 ? b : (
    let lfd = buf_u64(b, 19000) in
    let rc = mbgc_run_psql(b, 17856) in
    rc != 0 ? (
      let w0 = mbgc_wstr(lfd, b, 20032) in
      let z0 = buf_set_u64(b, 18984, 1) in
      let z1 = buf_set_u64(b, 19008, 4) in
      b + ((w0 + z0 + z1) & 0)
    ) : (
      let n = buf_u64(b, 18960) in
      let del = mbgc_parse_dec(b, 20480, n) in
      del < 0 ? (
        let w0 = mbgc_wstr(lfd, b, 19392) in
        let z0 = buf_set_u64(b, 18984, 1) in
        let z1 = buf_set_u64(b, 19008, 4) in
        b + ((w0 + z0 + z1) & 0)
      ) : (
        let tot = buf_u64(b, 18968) + del in
        let zt = buf_set_u64(b, 18968, tot) in
        let w1 = mbgc_wstr(lfd, b, 19456) in
        let w2 = mbgc_wdec(lfd, b, i + 1) in
        let w3 = mbgc_wstr(lfd, b, 19488) in
        let w4 = mbgc_wdec(lfd, b, del) in
        let w5 = mbgc_wstr(lfd, b, 19520) in
        let w6 = mbgc_wdec(lfd, b, tot) in
        let znl = buf_set_byte(b, 28768, 10) in
        let w7 = sys_write(lfd, b + 28768, 1) in
        let zs = del == 0 ? mh_wr64(b, 18984, 1) : 0 in
        b + ((zt + w1 + w2 + w3 + w4 + w5 + w6 + znl + w7 + zs) & 0)
      )
    )
  );

/// Finds first space in b+20480..20480+tl, returning offset or -1.
effect(mmap) fn mbgc_find_sp_step(b:int, i:int) -> int =
  let found = buf_u64(b, 19096) in
  found >= 0 ? b : (
    let tl = buf_u64(b, 19104) in
    i >= tl ? b : (
      buf_byte(b, 20480 + i) == 32 ? (let z = buf_set_u64(b, 19096, i) in b + (z & 0)) : b
    )
  );

/// Runs full --mail-blob-gc workflow (dry_run=1 skips destructive batch calls and writes to stdout).
effect(mmap, openat, read, write, close, proc) fn mbgc_run(b:int, dry_run:int) -> int =
  let lfd = dry_run == 1 ? 1 : sys_openat(-100, b + 16928, 656449, 416) in
  lfd < 0 ? (let z = mbgc_wstr(2, b, 19968) in 2) : (
    let z_lfd = buf_set_u64(b, 19000, lfd) in
    let z_tot = buf_set_u64(b, 18968, 0) in
    let z_stp = buf_set_u64(b, 18984, 0) in
    let z_err = buf_set_u64(b, 19008, 0) in
    let ws = dry_run == 0 ? mbgc_wstr(lfd, b, 19200) : 0 in
    let grc = mbgc_run_psql(b, 17664) in
    grc != 0 ? (
      let w = mbgc_wstr(lfd, b, 20032) in
      let cl = dry_run == 0 ? sys_close(lfd) : 0 in
      3 + ((z_lfd + z_tot + z_stp + z_err + ws + w + cl) & 0)
    ) : (
      let gn = buf_u64(b, 18960) in
      mbgc_is_guard_t(b, gn) != 1 ? (
        let w = mbgc_wstr(lfd, b, 19328) in
        let cl = dry_run == 0 ? sys_close(lfd) : 0 in
        3 + ((z_lfd + z_tot + z_stp + z_err + ws + w + cl) & 0)
      ) : (
        let wd = dry_run == 1 ? mbgc_wstr(lfd, b, 19264) : 0 in
        let br = dry_run == 1 ? b : iterate(mbgc_batch_step, 20, b) in
        let bad = buf_u64(br, 19008) in
        bad != 0 ? (
          let cl = dry_run == 0 ? sys_close(lfd) : 0 in
          bad + ((z_lfd + z_tot + z_stp + z_err + ws + wd + cl) & 0)
        ) : (
          let rrc = mbgc_run_psql(b, 17920) in
          rrc != 0 ? (
            let w = mbgc_wstr(lfd, b, 20032) in
            let cl = dry_run == 0 ? sys_close(lfd) : 0 in
            4 + ((z_lfd + z_tot + z_stp + z_err + ws + wd + w + cl) & 0)
          ) : (
            let rn = buf_u64(b, 18960) in
            let z_o = buf_set_u64(b, 19056, 20480) in
            let rtl = mbgc_trim_len(b, 20480, rn) in
            let z_sp0 = buf_set_u64(b, 19096, -1) in
            let z_tl0 = buf_set_u64(b, 19104, rtl) in
            let fs = iterate(mbgc_find_sp_step, 64, b + ((z_o + z_sp0 + z_tl0) & 0)) in
            let sp = buf_u64(fs, 19096) in
            sp <= 0 ? (
              let w = mbgc_wstr(lfd, b, 19392) in
              let cl = dry_run == 0 ? sys_close(lfd) : 0 in
              4 + ((z_lfd + z_tot + z_stp + z_err + ws + wd + w + cl) & 0)
            ) : (
              let old_cnt = mbgc_parse_dec(b, 20480, sp) in
              let old_bytes = mbgc_parse_dec(b, 20480 + sp + 1, rtl - sp - 1) in
              let tot = buf_u64(b, 18968) in
              let w1 = mbgc_wstr(lfd, b, 19552) in
              let w2 = mbgc_wdec(lfd, b, old_cnt >= 0 ? old_cnt : 0) in
              let w3 = mbgc_wstr(lfd, b, 19616) in
              let w4 = mbgc_wdec(lfd, b, old_bytes >= 0 ? old_bytes : 0) in
              let w5 = mbgc_wstr(lfd, b, 19680) in
              let w6 = mbgc_wdec(lfd, b, tot) in
              let znl = buf_set_byte(b, 28768, 10) in
              let w7 = sys_write(lfd, b + 28768, 1) in
              let final_rc = (dry_run == 0 && old_cnt != 0) ? 5 : 0 in
              let ww = final_rc == 5 ? mbgc_wstr(lfd, b, 19744) : (dry_run == 0 ? mbgc_wstr(lfd, b, 19840) : 0) in
              let cl = dry_run == 0 ? sys_close(lfd) : 0 in
              final_rc + ((z_lfd + z_tot + z_stp + z_err + ws + wd + w1 + w2 + w3 + w4 + w5 + w6 + znl + w7 + ww + cl) & 0)
            )
          )
        )
      )
    )
  );


// ===========================================================================
// --cfvpn-publish-preflight: Read-only zero-secret pure-GS zero-libc
// preflight for /opt/cfvpn/publish-endpoint.sh artifacts & tools.
// Never reads UUID/tokens/env files and never invokes worker deploy.sh.
// Arena zone: [30720..32767].
// ===========================================================================
/// Writes NUL-terminated literal for cfvp_p_flag into arena at o.
effect(mmap) fn cfvp_p_flag(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 3273677632971156781, 8) in
  let z1 = mh_sb_u64(b, o + 8, 3271992025911817584, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7523097616841011824, 8) in
  let z3 = mh_sb_u64(b, o + 24, 116, 2) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for cfvp_p_f0 into arena at o.
effect(mmap) fn cfvp_p_f0(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8531615599568121647, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7954880231061286512, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8371756796467490164, 8) in
  let z3 = mh_sb_u64(b, o + 24, 29816, 3) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for cfvp_p_f1 into arena at o.
effect(mmap) fn cfvp_p_f1(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8531615599568121647, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7308060643405295216, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7956003919315808114, 8) in
  let z3 = mh_sb_u64(b, o + 24, 1954051118, 5) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for cfvp_p_f2 into arena at o.
effect(mmap) fn cfvp_p_f2(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8531615599568121647, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7310012246412717680, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8679613420798569517, 8) in
  let z3 = mh_sb_u64(b, o + 24, 116, 2) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for cfvp_p_f3 into arena at o.
effect(mmap) fn cfvp_p_f3(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8531615599568121647, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8371737013911514736, 8) in
  let z2 = mh_sb_u64(b, o + 16, 29816, 3) in
  (z0 + z1 + z2) & 0;

/// Writes NUL-terminated literal for cfvp_p_f4 into arena at o.
effect(mmap) fn cfvp_p_f4(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8608480258408150575, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8103716722239105071, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7236833111645040494, 8) in
  let z3 = mh_sb_u64(b, o + 24, 8316510739496529776, 8) in
  let z4 = mh_sb_u64(b, o + 32, 28271, 3) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes NUL-terminated literal for cfvp_p_f5 into arena at o.
effect(mmap) fn cfvp_p_f5(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8608480258408150575, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8103716722239105071, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7094703641568948078, 8) in
  let z3 = mh_sb_u64(b, o + 24, 1954051118, 5) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for cfvp_p_f6 into arena at o.
effect(mmap) fn cfvp_p_f6(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7955998172649846063, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7237112452007227695, 8) in
  let z2 = mh_sb_u64(b, o + 16, 101, 2) in
  (z0 + z1 + z2) & 0;

/// Writes NUL-terminated literal for cfvp_p_ok into arena at o.
effect(mmap) fn cfvp_p_ok(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 6147518281320646211, 8) in
  let z1 = mh_sb_u64(b, o + 8, 5931345473486539842, 8) in
  let z2 = mh_sb_u64(b, o + 16, 4419236605366912581, 8) in
  let z3 = mh_sb_u64(b, o + 24, 4425753243449246032, 8) in
  let z4 = mh_sb_u64(b, o + 32, 0, 1) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes NUL-terminated literal for cfvp_p_fail into arena at o.
effect(mmap) fn cfvp_p_fail(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 6147518281320646211, 8) in
  let z1 = mh_sb_u64(b, o + 8, 5931345473486539842, 8) in
  let z2 = mh_sb_u64(b, o + 16, 4419236605366912581, 8) in
  let z3 = mh_sb_u64(b, o + 24, 4425753243331150150, 8) in
  let z4 = mh_sb_u64(b, o + 32, 0, 1) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes NUL-terminated literal for cfvp_p_tot into arena at o.
effect(mmap) fn cfvp_p_tot(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7598543892943746863, 8) in
  let z1 = mh_sb_u64(b, o + 8, 4024174, 4) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for cfvp_p_cli_err into arena at o.
effect(mmap) fn cfvp_p_cli_err(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8533873931052012101, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7146417800853679201, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7094700128420787814, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7310028485503969644, 8) in
  let z4 = mh_sb_u64(b, o + 32, 6998721812694133862, 8) in
  let z5 = mh_sb_u64(b, o + 40, 8319395793567311730, 8) in
  let z6 = mh_sb_u64(b, o + 48, 10, 2) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;


/// Initializes all --cfvpn-publish-preflight static strings in arena [30720..32767].
effect(mmap) fn cfvp_init_pool(b:int) -> int =
  let p0 = cfvp_p_flag(b, 30720) in
  let p1 = cfvp_p_f0(b, 30784) in
  let p2 = cfvp_p_f1(b, 30848) in
  let p3 = cfvp_p_f2(b, 30912) in
  let p4 = cfvp_p_f3(b, 30976) in
  let p5 = cfvp_p_f4(b, 31040) in
  let p6 = cfvp_p_f5(b, 31104) in
  let p7 = cfvp_p_f6(b, 31168) in
  let p8 = cfvp_p_ok(b, 31232) in
  let p9 = cfvp_p_fail(b, 31296) in
  let p10 = cfvp_p_tot(b, 31360) in
  let p11 = cfvp_p_cli_err(b, 31424) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11) & 0;

/// Checks if a1 begins with "--cfvpn-publish-preflight" (even with garbage suffix) to fail-closed rc=64.
effect(mmap) fn cfvp_is_prefix(b:int, o:int) -> int =
  buf_byte(b, o + 0) == 45 && buf_byte(b, o + 1) == 45 && buf_byte(b, o + 2) == 99 &&
  buf_byte(b, o + 3) == 102 && buf_byte(b, o + 4) == 118 && buf_byte(b, o + 5) == 112 &&
  buf_byte(b, o + 6) == 110 && buf_byte(b, o + 7) == 45 && buf_byte(b, o + 8) == 112 &&
  buf_byte(b, o + 9) == 117 && buf_byte(b, o + 10) == 98 && buf_byte(b, o + 11) == 108 &&
  buf_byte(b, o + 12) == 105 && buf_byte(b, o + 13) == 115 && buf_byte(b, o + 14) == 104 ? 1 : 0;

/// Runs read-only existence check across 7 non-secret CFVPN publish paths and tools.
effect(mmap, openat, read, write, close) fn cfvp_run_preflight(b:int) -> int =
  let c0 = mh_file_exists(b, 30784) in
  let c1 = mh_file_exists(b, 30848) in
  let c2 = mh_file_exists(b, 30912) in
  let c3 = mh_file_exists(b, 30976) in
  let c4 = mh_file_exists(b, 31040) in
  let c5 = mh_file_exists(b, 31104) in
  let c6 = mh_file_exists(b, 31168) in
  let ok = c0 + c1 + c2 + c3 + c4 + c5 + c6 in
  let miss = 7 - ok in
  let w0 = miss == 0 ? mbgc_wstr(1, b, 31232) : mbgc_wstr(1, b, 31296) in
  let w1 = mbgc_wdec(1, b, ok) in
  let w2 = mbgc_wstr(1, b, 31360) in
  let w3 = mbgc_wdec(1, b, miss) in
  let znl = buf_set_byte(b, 28768, 10) in
  let w4 = sys_write(1, b + 28768, 1) in
  (miss == 0 ? 0 : 2) + ((w0 + w1 + w2 + w3 + znl + w4) & 0);

// --mail-git-sync-preflight: Read-only zero-secret pure-GS zero-libc
// preflight for /opt/globalsystem-mail-platform/current/bin/git-sync.sh.

/// Writes NUL-terminated literal for mgsp_p_flag into arena at o.
effect(mmap) fn mgsp_p_flag(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7434717759720467757, 8) in
  let z1 = mh_sb_u64(b, o + 8, 3270579222303569001, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7523097616841011824, 8) in
  let z3 = mh_sb_u64(b, o + 24, 116, 2) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for mgsp_p_f0 into arena at o.
effect(mmap) fn mgsp_p_f0(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8030604434708001583, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7811264251617830250, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8391184067367887471, 8) in
  let z3 = mh_sb_u64(b, o + 24, 3273106896355945829, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7886488383309048944, 8) in
  let z5 = mh_sb_u64(b, o + 40, 0, 1) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Writes NUL-terminated literal for mgsp_p_f1 into arena at o.
effect(mmap) fn mgsp_p_f1(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8030604434708001583, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7811264251617830250, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8391184067367887471, 8) in
  let z3 = mh_sb_u64(b, o + 24, 3273106896355945829, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7886488383309048944, 8) in
  let z5 = mh_sb_u64(b, o + 40, 499984576047, 6) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Writes NUL-terminated literal for mgsp_p_f2 into arena at o.
effect(mmap) fn mgsp_p_f2(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7165064483142201903, 8) in
  let z1 = mh_sb_u64(b, o + 8, 107, 2) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mgsp_p_f3 into arena at o.
effect(mmap) fn mgsp_p_f3(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8028905689209401135, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7310595060593877346, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8083236106061819245, 8) in
  let z3 = mh_sb_u64(b, o + 24, 3417513515029913964, 8) in
  let z4 = mh_sb_u64(b, o + 32, 3419479399071905123, 8) in
  let z5 = mh_sb_u64(b, o + 40, 3275358720903506274, 8) in
  let z6 = mh_sb_u64(b, o + 48, 29400040651782515, 8) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Writes NUL-terminated literal for mgsp_p_f4 into arena at o.
effect(mmap) fn mgsp_p_f4(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7955998172649846063, 8) in
  let z1 = mh_sb_u64(b, o + 8, 1953064751, 5) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mgsp_p_f5 into arena at o.
effect(mmap) fn mgsp_p_f5(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7955998172649846063, 8) in
  let z1 = mh_sb_u64(b, o + 8, 118074815309359, 7) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mgsp_p_f6 into arena at o.
effect(mmap) fn mgsp_p_f6(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7955998172649846063, 8) in
  let z1 = mh_sb_u64(b, o + 8, 6842159, 4) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mgsp_p_f7 into arena at o.
effect(mmap) fn mgsp_p_f7(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7955998172649846063, 8) in
  let z1 = mh_sb_u64(b, o + 8, 3706022037793894447, 8) in
  let z2 = mh_sb_u64(b, o + 16, 0, 1) in
  (z0 + z1 + z2) & 0;

/// Writes NUL-terminated literal for mgsp_p_f8 into arena at o.
effect(mmap) fn mgsp_p_f8(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8101259051840665135, 8) in
  let z1 = mh_sb_u64(b, o + 8, 0, 1) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mgsp_p_ok into arena at o.
effect(mmap) fn mgsp_p_ok(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 6073464047113158989, 8) in
  let z1 = mh_sb_u64(b, o + 8, 5931345451928867679, 8) in
  let z2 = mh_sb_u64(b, o + 16, 4419236605366912581, 8) in
  let z3 = mh_sb_u64(b, o + 24, 4425753243449246032, 8) in
  let z4 = mh_sb_u64(b, o + 32, 0, 1) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes NUL-terminated literal for mgsp_p_fail into arena at o.
effect(mmap) fn mgsp_p_fail(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 6073464047113158989, 8) in
  let z1 = mh_sb_u64(b, o + 8, 5931345451928867679, 8) in
  let z2 = mh_sb_u64(b, o + 16, 4419236605366912581, 8) in
  let z3 = mh_sb_u64(b, o + 24, 4425753243331150150, 8) in
  let z4 = mh_sb_u64(b, o + 32, 0, 1) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes NUL-terminated literal for mgsp_p_tot into arena at o.
effect(mmap) fn mgsp_p_tot(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7598543892943747375, 8) in
  let z1 = mh_sb_u64(b, o + 8, 4024174, 4) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for mgsp_p_err into arena at o.
effect(mmap) fn mgsp_p_err(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7811882149972431429, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7960520455417849645, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7596559257364868451, 8) in
  let z3 = mh_sb_u64(b, o + 24, 8533873931054245991, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7454127125003070561, 8) in
  let z5 = mh_sb_u64(b, o + 40, 2675, 3) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Initializes all --mail-git-sync-preflight static strings in arena [32768..34815].
effect(mmap) fn mgsp_init_pool(b:int) -> int =
  let p0 = mgsp_p_flag(b, 32768) in
  let p1 = mgsp_p_f0(b, 32832) in
  let p2 = mgsp_p_f1(b, 32896) in
  let p3 = mgsp_p_f2(b, 32960) in
  let p4 = mgsp_p_f3(b, 33024) in
  let p5 = mgsp_p_f4(b, 33088) in
  let p6 = mgsp_p_f5(b, 33152) in
  let p7 = mgsp_p_f6(b, 33216) in
  let p8 = mgsp_p_f7(b, 33280) in
  let p9 = mgsp_p_f8(b, 33344) in
  let p10 = mgsp_p_ok(b, 33408) in
  let p11 = mgsp_p_fail(b, 33472) in
  let p12 = mgsp_p_tot(b, 33536) in
  let p13 = mgsp_p_err(b, 33600) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13) & 0;

/// Checks if a1 begins with "--mail-git-sync" (even with garbage suffix) to fail-closed rc=64.
effect(mmap) fn mgsp_is_prefix(b:int, o:int) -> int =
  buf_byte(b, o + 0) == 45 && buf_byte(b, o + 1) == 45 && buf_byte(b, o + 2) == 109 && buf_byte(b, o + 3) == 97 && buf_byte(b, o + 4) == 105 && buf_byte(b, o + 5) == 108 && buf_byte(b, o + 6) == 45 && buf_byte(b, o + 7) == 103 && buf_byte(b, o + 8) == 105 && buf_byte(b, o + 9) == 116 && buf_byte(b, o + 10) == 45 && buf_byte(b, o + 11) == 115 && buf_byte(b, o + 12) == 121 && buf_byte(b, o + 13) == 110 && buf_byte(b, o + 14) == 99 ? 1 : 0;

/// Checks path existence; treats -ELOOP (-40) from kernel-enforced O_NOFOLLOW as symlink-present.
effect(openat, close) fn mgsp_path_exists(b:int, o:int) -> int =
  let fd = sys_openat(-100, b + o, 131072, 0) in
  fd >= 0 ? (let cl = sys_close(fd) in 1 + (cl & 0)) : (fd == -40 ? 1 : 0);

/// Runs read-only existence check across 9 non-secret globalsystem-mail git-sync paths and tools.
effect(mmap, openat, read, write, close) fn mgsp_run_preflight(b:int) -> int =
  let c0 = mh_file_exists(b, 32832) in
  let c1 = mh_file_exists(b, 32896) in
  let c2 = mh_file_exists(b, 32960) in
  let c3 = mh_file_exists(b, 33024) in
  let c4 = mh_file_exists(b, 33088) in
  let c5 = mh_file_exists(b, 33152) in
  let c6 = mh_file_exists(b, 33216) in
  let c7 = mgsp_path_exists(b, 33280) in
  let c8 = mh_file_exists(b, 33344) in
  let ok = c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 in
  let miss = 9 - ok in
  let w0 = miss == 0 ? mbgc_wstr(1, b, 33408) : mbgc_wstr(1, b, 33472) in
  let w1 = mbgc_wdec(1, b, ok) in
  let w2 = mbgc_wstr(1, b, 33536) in
  let w3 = mbgc_wdec(1, b, miss) in
  let znl = buf_set_byte(b, 28768, 10) in
  let w4 = sys_write(1, b + 28768, 1) in
  (miss == 0 ? 0 : 2) + ((w0 + w1 + w2 + w3 + znl + w4) & 0);

// --storage-gc-preflight: Read-only zero-secret pure-GS zero-libc preflight for
// io-cache-tuner.timer and myvpn-pending-staging.timer paths on de2-netcup.

/// Writes NUL-terminated literal for sgcp_p_flag into arena at o.
effect(mmap) fn sgcp_p_flag(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7449361081668152621, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7310028485419281765, 8) in
  let z2 = mh_sb_u64(b, o + 16, 127991760383078, 7) in
  (z0 + z1 + z2) & 0;

/// Writes NUL-terminated literal for sgcp_p_f0 into arena at o.
effect(mmap) fn sgcp_p_f0(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8243121340625743663, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8245937480771200374, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8083789150947731297, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7023696192754773103, 8) in
  let z4 = mh_sb_u64(b, o + 32, 27757, 3) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Writes NUL-terminated literal for sgcp_p_f1 into arena at o.
effect(mmap) fn sgcp_p_f1(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8243121340625743663, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8245937480771200374, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7074982834416740193, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7017502600902700649, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7308908387107170403, 8) in
  let z5 = mh_sb_u64(b, o + 40, 2037395058, 5) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Writes NUL-terminated literal for sgcp_p_f2 into arena at o.
effect(mmap) fn sgcp_p_f2(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7091318039309809199, 8) in
  let z1 = mh_sb_u64(b, o + 8, 3274791438451569455, 8) in
  let z2 = mh_sb_u64(b, o + 16, 3271134372583928947, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7017502600902697831, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7308908387107170403, 8) in
  let z5 = mh_sb_u64(b, o + 40, 121424956763762, 7) in
  (z0 + z1 + z2 + z3 + z4 + z5) & 0;

/// Writes NUL-terminated literal for sgcp_p_f3 into arena at o.
effect(mmap) fn sgcp_p_f3(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7165064483208001071, 8) in
  let z1 = mh_sb_u64(b, o + 8, 107, 2) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for sgcp_p_f4 into arena at o.
effect(mmap) fn sgcp_p_f4(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8751390605029044271, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8315463708058201971, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8097302154053772127, 8) in
  let z3 = mh_sb_u64(b, o + 24, 28554821421458802, 8) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for sgcp_p_f5 into arena at o.
effect(mmap) fn sgcp_p_f5(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7308549874410221615, 8) in
  let z1 = mh_sb_u64(b, o + 8, 478459881837, 6) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for sgcp_p_f6 into arena at o.
effect(mmap) fn sgcp_p_f6(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8246143021833416751, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7867618616310723429, 8) in
  let z2 = mh_sb_u64(b, o + 16, 521610947941, 6) in
  (z0 + z1 + z2) & 0;

/// Writes NUL-terminated literal for sgcp_p_f7 into arena at o.
effect(mmap) fn sgcp_p_f7(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8246143021833416751, 8) in
  let z1 = mh_sb_u64(b, o + 8, 7579388240159011685, 8) in
  let z2 = mh_sb_u64(b, o + 16, 111, 2) in
  (z0 + z1 + z2) & 0;

/// Writes NUL-terminated literal for sgcp_p_f8 into arena at o.
effect(mmap) fn sgcp_p_f8(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8243121340625743663, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8245937480771200374, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7074982834416740193, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7957990805458611817, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7453010313414537261, 8) in
  let z5 = mh_sb_u64(b, o + 40, 7453010326082319149, 8) in
  let z6 = mh_sb_u64(b, o + 48, 133522721564461, 7) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Writes NUL-terminated literal for sgcp_p_f9 into arena at o.
effect(mmap) fn sgcp_p_f9(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8243121340625743663, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8245937480771200374, 8) in
  let z2 = mh_sb_u64(b, o + 16, 7074982834416740193, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7162256579380604521, 8) in
  let z4 = mh_sb_u64(b, o + 32, 7593469620882910580, 8) in
  let z5 = mh_sb_u64(b, o + 40, 7598258020009651565, 8) in
  let z6 = mh_sb_u64(b, o + 48, 521573136756, 6) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6) & 0;

/// Writes NUL-terminated literal for sgcp_p_f10 into arena at o.
effect(mmap) fn sgcp_p_f10(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7091318039309809199, 8) in
  let z1 = mh_sb_u64(b, o + 8, 3274791438451569455, 8) in
  let z2 = mh_sb_u64(b, o + 16, 3271134372583928947, 8) in
  let z3 = mh_sb_u64(b, o + 24, 25447, 3) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for sgcp_p_f11 into arena at o.
effect(mmap) fn sgcp_p_f11(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 7453294859359712815, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8243121340608966447, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8245937480771200374, 8) in
  let z3 = mh_sb_u64(b, o + 24, 109294794401633, 7) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for sgcp_p_ok into arena at o.
effect(mmap) fn sgcp_p_ok(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 6864971552875566163, 8) in
  let z1 = mh_sb_u64(b, o + 8, 5496156615090324295, 8) in
  let z2 = mh_sb_u64(b, o + 16, 5999164402971461449, 8) in
  let z3 = mh_sb_u64(b, o + 24, 263795449939, 6) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for sgcp_p_fail into arena at o.
effect(mmap) fn sgcp_p_fail(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 6864971552875566163, 8) in
  let z1 = mh_sb_u64(b, o + 8, 5496156615090324295, 8) in
  let z2 = mh_sb_u64(b, o + 16, 5278577467475904329, 8) in
  let z3 = mh_sb_u64(b, o + 24, 263795449932, 6) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes NUL-terminated literal for sgcp_p_tot into arena at o.
effect(mmap) fn sgcp_p_tot(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8319108854095950127, 8) in
  let z1 = mh_sb_u64(b, o + 8, 1030188649, 5) in
  (z0 + z1) & 0;

/// Writes NUL-terminated literal for sgcp_p_err into arena at o.
effect(mmap) fn sgcp_p_err(b:int, o:int) -> int =
  let z0 = mh_sb_u64(b, o + 0, 8245937480550994501, 8) in
  let z1 = mh_sb_u64(b, o + 8, 8083226200994309985, 8) in
  let z2 = mh_sb_u64(b, o + 16, 8388068008465425778, 8) in
  let z3 = mh_sb_u64(b, o + 24, 7596553832753602618, 8) in
  let z4 = mh_sb_u64(b, o + 32, 2941637904900196, 8) in
  (z0 + z1 + z2 + z3 + z4) & 0;

/// Initializes all --storage-gc-preflight static strings in arena [34816..37887].
effect(mmap) fn sgcp_init_pool(b:int) -> int =
  let p0 = sgcp_p_flag(b, 34816) in
  let p1 = sgcp_p_f0(b, 34880) in
  let p2 = sgcp_p_f1(b, 34944) in
  let p3 = sgcp_p_f2(b, 35008) in
  let p4 = sgcp_p_f3(b, 35072) in
  let p5 = sgcp_p_f4(b, 35136) in
  let p6 = sgcp_p_f5(b, 35200) in
  let p7 = sgcp_p_f6(b, 35264) in
  let p8 = sgcp_p_f7(b, 35328) in
  let p9 = sgcp_p_f8(b, 35392) in
  let p10 = sgcp_p_f9(b, 35456) in
  let p11 = sgcp_p_f10(b, 35520) in
  let p12 = sgcp_p_f11(b, 35584) in
  let p13 = sgcp_p_ok(b, 35648) in
  let p14 = sgcp_p_fail(b, 35712) in
  let p15 = sgcp_p_tot(b, 35776) in
  let p16 = sgcp_p_err(b, 35840) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16) & 0;

/// Checks if a1 begins with "--storage-gc-" (even with garbage suffix) to fail-closed rc=64.
effect(mmap) fn sgcp_is_prefix(b:int, o:int) -> int =
  buf_byte(b, o + 0) == 45 && buf_byte(b, o + 1) == 45 && buf_byte(b, o + 2) == 115 && buf_byte(b, o + 3) == 116 && buf_byte(b, o + 4) == 111 && buf_byte(b, o + 5) == 114 && buf_byte(b, o + 6) == 97 && buf_byte(b, o + 7) == 103 && buf_byte(b, o + 8) == 101 && buf_byte(b, o + 9) == 45 && buf_byte(b, o + 10) == 103 && buf_byte(b, o + 11) == 99 && buf_byte(b, o + 12) == 45 ? 1 : 0;

/// Runs read-only existence check across 12 paths for io-cache-tuner & myvpn-pending-staging.
effect(mmap, openat, read, write, close) fn sgcp_run_preflight(b:int) -> int =
  let c0 = mgsp_path_exists(b, 34880) in
  let c1 = mgsp_path_exists(b, 34944) in
  let c2 = mgsp_path_exists(b, 35008) in
  let c3 = mgsp_path_exists(b, 35072) in
  let c4 = mgsp_path_exists(b, 35136) in
  let c5 = mgsp_path_exists(b, 35200) in
  let c6 = mgsp_path_exists(b, 35264) in
  let c7 = mgsp_path_exists(b, 35328) in
  let c8 = mgsp_path_exists(b, 35392) in
  let c9 = mgsp_path_exists(b, 35456) in
  let c10 = mgsp_path_exists(b, 35520) in
  let c11 = mgsp_path_exists(b, 35584) in
  let ok = c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 in
  let miss = 12 - ok in
  let w0 = miss == 0 ? mbgc_wstr(1, b, 35648) : mbgc_wstr(1, b, 35712) in
  let w1 = mbgc_wdec(1, b, ok) in
  let w2 = mbgc_wstr(1, b, 35776) in
  let w3 = mbgc_wdec(1, b, miss) in
  let znl = buf_set_byte(b, 28768, 10) in
  let w4 = sys_write(1, b + 28768, 1) in
  (miss == 0 ? 0 : 2) + ((w0 + w1 + w2 + w3 + znl + w4) & 0);


// === --io-cache-tuner pure-GS zero-libc port (second arena ib = 131072 B) ===

/// Writes NUL-terminated literal for ict_s_flag into arena at o.
effect(mmap) fn ict_s_flag(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7161113929289641261, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8243116143710922088, 8) in
  let w2 = mh_sb_u64(b, o + 16, 0, 1) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_s_st into arena at o.
effect(mmap) fn ict_s_st(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7161113929289641261, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8243116143710922088, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8315180270263563053, 8) in
  let w3 = mh_sb_u64(b, o + 24, 116, 2) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_s_dry into arena at o.
effect(mmap) fn ict_s_dry(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8462876649416043821, 8) in
  let w1 = mh_sb_u64(b, o + 8, 110, 2) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_cpd into arena at o.
effect(mmap) fn ict_s_cpd(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 3272818841408974125, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8244230738982957680, 8) in
  let w2 = mh_sb_u64(b, o + 16, 0, 1) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_s_polf into arena at o.
effect(mmap) fn ict_s_polf(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8746950815730642221, 8) in
  let w1 = mh_sb_u64(b, o + 8, 0, 1) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_sout into arena at o.
effect(mmap) fn ict_s_sout(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 3271148666268888365, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7632239, 4) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_dpol into arena at o.
effect(mmap) fn ict_s_dpol(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8243121340625743663, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8245937480771200374, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8083789150947731297, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7023696192754773103, 8) in
  let w4 = mh_sb_u64(b, o + 32, 27757, 3) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for ict_s_dstt into arena at o.
effect(mmap) fn ict_s_dstt(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7091318039309809199, 8) in
  let w1 = mh_sb_u64(b, o + 8, 3274791438451569455, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3271134372583928947, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7017502600902697831, 8) in
  let w4 = mh_sb_u64(b, o + 32, 7308908387107170403, 8) in
  let w5 = mh_sb_u64(b, o + 40, 121424956763762, 7) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for ict_s_dlck into arena at o.
effect(mmap) fn ict_s_dlck(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7165064483208001071, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8243124926671957867, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7306916064555987757, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7146490681230583597, 8) in
  let w4 = mh_sb_u64(b, o + 32, 7959395654770910049, 8) in
  let w5 = mh_sb_u64(b, o + 40, 30227152715543141, 8) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for ict_s_dproc into arena at o.
effect(mmap) fn ict_s_dproc(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 427071533103, 6) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_s_minf into arena at o.
effect(mmap) fn ict_s_minf(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8027224784920472879, 8) in
  let w1 = mh_sb_u64(b, o + 8, 0, 1) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_pmem into arena at o.
effect(mmap) fn ict_s_pmem(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8247625232059363375, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8751179541578067813, 8) in
  let w2 = mh_sb_u64(b, o + 16, 0, 1) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_s_pio into arena at o.
effect(mmap) fn ict_s_pio(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8247625232059363375, 8) in
  let w1 = mh_sb_u64(b, o + 8, 1869164389, 5) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_vfs into arena at o.
effect(mmap) fn ict_s_vfs(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 3417517638416954159, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7521962882069915254, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8463235004308152165, 8) in
  let w3 = mh_sb_u64(b, o + 24, 25970, 3) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_s_sec into arena at o.
effect(mmap) fn ict_s_sec(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665338806121, 8) in
  let w1 = mh_sb_u64(b, o + 8, 16451328619672671, 8) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_r0 into arena at o.
effect(mmap) fn ict_s_r0(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665335529321, 8) in
  let w1 = mh_sb_u64(b, o + 8, 0, 1) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_r1 into arena at o.
effect(mmap) fn ict_s_r1(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665335529321, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7017849999419597613, 8) in
  let w2 = mh_sb_u64(b, o + 16, 25972, 3) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_s_r2 into arena at o.
effect(mmap) fn ict_s_r2(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665335529321, 8) in
  let w1 = mh_sb_u64(b, o + 8, 431315970093, 6) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_r3 into arena at o.
effect(mmap) fn ict_s_r3(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7234297702172615010, 8) in
  let w1 = mh_sb_u64(b, o + 8, 0, 1) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_r4 into arena at o.
effect(mmap) fn ict_s_r4(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8227365626678437229, 8) in
  let w1 = mh_sb_u64(b, o + 8, 120299373486949, 7) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_true into arena at o.
effect(mmap) fn ict_s_true(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 1702195828, 5) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_s_false into arena at o.
effect(mmap) fn ict_s_false(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 435728179558, 6) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_s_err into arena at o.
effect(mmap) fn ict_s_err(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8533873931052012101, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7578763365081246817, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3271135480399474031, 8) in
  let w3 = mh_sb_u64(b, o + 24, 8241904468764816756, 8) in
  let w4 = mh_sb_u64(b, o + 32, 684903, 4) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for ict_s_stok into arena at o.
effect(mmap) fn ict_s_stok(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 4992314134522449737, 8) in
  let w1 = mh_sb_u64(b, o + 8, 6007610885555967071, 8) in
  let w2 = mh_sb_u64(b, o + 16, 4419248691589041221, 8) in
  let w3 = mh_sb_u64(b, o + 24, 4425753243449246032, 8) in
  let w4 = mh_sb_u64(b, o + 32, 171454264, 5) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for ict_s_stfail into arena at o.
effect(mmap) fn ict_s_stfail(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 4992314134522449737, 8) in
  let w1 = mh_sb_u64(b, o + 8, 6007610885555967071, 8) in
  let w2 = mh_sb_u64(b, o + 16, 4419248691589041221, 8) in
  let w3 = mh_sb_u64(b, o + 24, 4425753243331150150, 8) in
  let w4 = mh_sb_u64(b, o + 32, 0, 1) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for ict_s_stend into arena at o.
effect(mmap) fn ict_s_stend(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 669743, 4) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_s_tmp into arena at o.
effect(mmap) fn ict_s_tmp(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 1886221358, 5) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_s_mtot into arena at o.
effect(mmap) fn ict_s_mtot(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7809651250343798093, 8) in
  let w1 = mh_sb_u64(b, o + 8, 58, 2) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_mavl into arena at o.
effect(mmap) fn ict_s_mavl(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7811882189182559565, 8) in
  let w1 = mh_sb_u64(b, o + 8, 250809705057, 6) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_s_full into arena at o.
effect(mmap) fn ict_s_full(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 139258000742, 6) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_s_some into arena at o.
effect(mmap) fn ict_s_some(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 139140624243, 6) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_s_avg10 into arena at o.
effect(mmap) fn ict_s_avg10(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 67277196588641, 7) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_k_en into arena at o.
effect(mmap) fn ict_k_en(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 28259013852491365, 8) in
  (w0) & 0;

/// Writes NUL-terminated literal for ict_k_cv into arena at o.
effect(mmap) fn ict_k_cv(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7160568816452202345, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7310028700201280353, 8) in
  let w2 = mh_sb_u64(b, o + 16, 435711996787, 6) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_k_bv into arena at o.
effect(mmap) fn ict_k_bv(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7234297702172615010, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7161114144104937055, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8319104478869415272, 8) in
  let w3 = mh_sb_u64(b, o + 24, 6648437, 4) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_k_rv into arena at o.
effect(mmap) fn ict_k_rv(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 6876268073215812978, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7521962882069915254, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8463235004308152165, 8) in
  let w3 = mh_sb_u64(b, o + 24, 25970, 3) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_k_cma into arena at o.
effect(mmap) fn ict_k_cma(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665338806121, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7022907731433057631, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8097302171216866409, 8) in
  let w3 = mh_sb_u64(b, o + 24, 128017496240741, 7) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_k_cmf into arena at o.
effect(mmap) fn ict_k_cmf(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665338806121, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7882826979590892895, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7812748536129876591, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7455253295577395295, 8) in
  let w4 = mh_sb_u64(b, o + 32, 12337, 3) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for ict_k_cis into arena at o.
effect(mmap) fn ict_k_cis(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665338806121, 8) in
  let w1 = mh_sb_u64(b, o + 8, 6876831014613249375, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7598540551330033523, 8) in
  let w3 = mh_sb_u64(b, o + 24, 52988747342175, 7) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_k_hma into arena at o.
effect(mmap) fn ict_k_hma(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665338806121, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7596833031364503647, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7020101786482597742, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7165901490411105378, 8) in
  let w4 = mh_sb_u64(b, o + 32, 7630437, 4) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for ict_k_hmf into arena at o.
effect(mmap) fn ict_k_hmf(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199665338806121, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7020372279061080159, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8751179541578080120, 8) in
  let w3 = mh_sb_u64(b, o + 24, 8318253431034046047, 8) in
  let w4 = mh_sb_u64(b, o + 32, 13565119319596905, 8) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for ict_k_rba into arena at o.
effect(mmap) fn ict_k_rba(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 6876268073215812978, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8530204135791551842, 8) in
  let w2 = mh_sb_u64(b, o + 16, 6874019576048019809, 8) in
  let w3 = mh_sb_u64(b, o + 24, 32772479037629808, 8) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_k_rla into arena at o.
effect(mmap) fn ict_k_rla(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 6876268073215812978, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7593480607308935020, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7308602659506905452, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7815265288616832877, 8) in
  let w4 = mh_sb_u64(b, o + 32, 8530204075729379180, 8) in
  let w5 = mh_sb_u64(b, o + 40, 3158375, 4) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for ict_k_rmf into arena at o.
effect(mmap) fn ict_k_rmf(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 6876268073215812978, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7376748247058834797, 8) in
  let w2 = mh_sb_u64(b, o + 16, 6875153232632245365, 8) in
  let w3 = mh_sb_u64(b, o + 24, 206987294305, 6) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_k_con into arena at o.
effect(mmap) fn ict_k_con(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8391722768054251363, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7160564430905112169, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7881707676435506017, 8) in
  let w3 = mh_sb_u64(b, o + 24, 1936026736, 5) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_k_strk into arena at o.
effect(mmap) fn ict_k_strk(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7521962882069653794, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7737577177053618021, 8) in
  let w2 = mh_sb_u64(b, o + 16, 34, 2) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_k_bstrk into arena at o.
effect(mmap) fn ict_k_bstrk(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7305804385234280994, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7737577177053618020, 8) in
  let w2 = mh_sb_u64(b, o + 16, 34, 2) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_j_0 into arena at o.
effect(mmap) fn ict_j_0(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7306930285074129531, 8) in
  let w1 = mh_sb_u64(b, o + 8, 3809892, 4) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_j_1 into arena at o.
effect(mmap) fn ict_j_1(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7161114144038003244, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7018141438804190568, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3809899, 4) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_j_2 into arena at o.
effect(mmap) fn ict_j_2(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7598540551497523756, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8530204058448786271, 8) in
  let w2 = mh_sb_u64(b, o + 16, 249681686887, 6) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_j_3 into arena at o.
effect(mmap) fn ict_j_3(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8530204092674155052, 8) in
  let w1 = mh_sb_u64(b, o + 8, 6874019576048019809, 8) in
  let w2 = mh_sb_u64(b, o + 16, 2482730676327179632, 8) in
  let w3 = mh_sb_u64(b, o + 24, 58, 2) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_j_4 into arena at o.
effect(mmap) fn ict_j_4(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8751179541578064428, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7815265288348463199, 8) in
  let w2 = mh_sb_u64(b, o + 16, 2463523316609146732, 8) in
  let w3 = mh_sb_u64(b, o + 24, 58, 2) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for ict_j_5 into arena at o.
effect(mmap) fn ict_j_5(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8746950815730639404, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7020092993276951074, 8) in
  let w2 = mh_sb_u64(b, o + 16, 63919387665262, 7) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for ict_j_6 into arena at o.
effect(mmap) fn ict_j_6(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7161114144038003244, 8) in
  let w1 = mh_sb_u64(b, o + 8, 975332712, 5) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_j_7 into arena at o.
effect(mmap) fn ict_j_7(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7593469620882907692, 8) in
  let w1 = mh_sb_u64(b, o + 8, 3809901, 4) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_j_8 into arena at o.
effect(mmap) fn ict_j_8(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8030869648866159741, 8) in
  let w1 = mh_sb_u64(b, o + 8, 574235246, 5) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for ict_j_9 into arena at o.
effect(mmap) fn ict_j_9(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7882821499124591650, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7383126212337082977, 8) in
  let w2 = mh_sb_u64(b, o + 16, 6874015182295883635, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7310034283893453424, 8) in
  let w4 = mh_sb_u64(b, o + 32, 14882, 3) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for ict_j_10 into arena at o.
effect(mmap) fn ict_j_10(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 2685, 3) in
  (w0) & 0;

/// mesh_heartbeat: ict init pool [effect(mmap)] (ib) -> int.
effect(mmap) fn ict_init_pool(ib:int) -> int =
  let q0 = ict_s_flag(ib, 0) in
  let q1 = ict_s_st(ib, 64) in
  let q2 = ict_s_dry(ib, 128) in
  let q3 = ict_s_cpd(ib, 192) in
  let q4 = ict_s_polf(ib, 256) in
  let q5 = ict_s_sout(ib, 320) in
  let q6 = ict_s_dpol(ib, 384) in
  let q7 = ict_s_dstt(ib, 448) in
  let q8 = ict_s_dlck(ib, 512) in
  let q9 = ict_s_dproc(ib, 576) in
  let q10 = ict_s_minf(ib, 640) in
  let q11 = ict_s_pmem(ib, 704) in
  let q12 = ict_s_pio(ib, 768) in
  let q13 = ict_s_vfs(ib, 832) in
  let q14 = ict_s_sec(ib, 896) in
  let q15 = ict_s_r0(ib, 960) in
  let q16 = ict_s_r1(ib, 1024) in
  let q17 = ict_s_r2(ib, 1088) in
  let q18 = ict_s_r3(ib, 1152) in
  let q19 = ict_s_r4(ib, 1216) in
  let q20 = ict_s_true(ib, 1280) in
  let q21 = ict_s_false(ib, 1344) in
  let q22 = ict_s_err(ib, 1408) in
  let q23 = ict_s_stok(ib, 1472) in
  let q24 = ict_s_stfail(ib, 1536) in
  let q25 = ict_s_stend(ib, 1600) in
  let q26 = ict_s_tmp(ib, 1664) in
  let q27 = ict_s_mtot(ib, 1728) in
  let q28 = ict_s_mavl(ib, 1792) in
  let q29 = ict_s_full(ib, 1856) in
  let q30 = ict_s_some(ib, 1920) in
  let q31 = ict_s_avg10(ib, 1984) in
  let q32 = ict_k_en(ib, 4096) in
  let q33 = ict_k_cv(ib, 4160) in
  let q34 = ict_k_bv(ib, 4224) in
  let q35 = ict_k_rv(ib, 4288) in
  let q36 = ict_k_cma(ib, 4352) in
  let q37 = ict_k_cmf(ib, 4416) in
  let q38 = ict_k_cis(ib, 4480) in
  let q39 = ict_k_hma(ib, 4544) in
  let q40 = ict_k_hmf(ib, 4608) in
  let q41 = ict_k_rba(ib, 4672) in
  let q42 = ict_k_rla(ib, 4736) in
  let q43 = ict_k_rmf(ib, 4800) in
  let q44 = ict_k_con(ib, 4864) in
  let q45 = ict_k_strk(ib, 4928) in
  let q46 = ict_k_bstrk(ib, 4992) in
  let q47 = ict_j_0(ib, 5056) in
  let q48 = ict_j_1(ib, 5120) in
  let q49 = ict_j_2(ib, 5184) in
  let q50 = ict_j_3(ib, 5248) in
  let q51 = ict_j_4(ib, 5312) in
  let q52 = ict_j_5(ib, 5376) in
  let q53 = ict_j_6(ib, 5440) in
  let q54 = ict_j_7(ib, 5504) in
  let q55 = ict_j_8(ib, 5568) in
  let q56 = ict_j_9(ib, 5632) in
  let q57 = ict_j_10(ib, 5696) in
  (q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8 + q9 + q10 + q11 + q12 + q13 + q14 + q15 + q16 + q17 + q18 + q19 + q20 + q21 + q22 + q23 + q24 + q25 + q26 + q27 + q28 + q29 + q30 + q31 + q32 + q33 + q34 + q35 + q36 + q37 + q38 + q39 + q40 + q41 + q42 + q43 + q44 + q45 + q46 + q47 + q48 + q49 + q50 + q51 + q52 + q53 + q54 + q55 + q56 + q57) & 0;


/// mesh_heartbeat: ict is prefix [effect(mmap)] (ib, o) -> int.
effect(mmap) fn ict_is_prefix(ib:int, o:int) -> int =
  buf_byte(ib, o + 0) == 45 && buf_byte(ib, o + 1) == 45 && buf_byte(ib, o + 2) == 105 && buf_byte(ib, o + 3) == 111 &&
  buf_byte(ib, o + 4) == 45 && buf_byte(ib, o + 5) == 99 && buf_byte(ib, o + 6) == 97 && buf_byte(ib, o + 7) == 99 &&
  buf_byte(ib, o + 8) == 104 && buf_byte(ib, o + 9) == 101 && buf_byte(ib, o + 10) == 45 ? 1 : 0;

/// mesh_heartbeat: ict copy argv step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_copy_argv_step(ib:int, i:int) -> int =
  let aidx = buf_u64(ib, 3336) in
  let dst = buf_u64(ib, 3360) in
  let cur = buf_u64(ib, 3376) in
  let done = buf_u64(ib, 3368) in
  done != 0 ? ib : (
    let c = cli_argv_byte(aidx, cur) & 255 in
    c == 0 ? (let z1 = buf_set_byte(ib, dst + cur, 0) in let z2 = mh_wr64(ib, 3368, 1) in ib + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(ib, dst + cur, c) in let z2 = buf_set_u64(ib, 3376, cur + 1) in ib + ((z1 + z2) & 0)));

/// mesh_heartbeat: ict copy argv [effect(mmap)] (ib, aidx, dst, max_len) -> int.
effect(mmap) fn ict_copy_argv(ib:int, aidx:int, dst:int, max_len:int) -> int =
  let z0 = buf_set_u64(ib, 3336, aidx) in
  let z1 = buf_set_u64(ib, 3360, dst) in
  let z2 = buf_set_u64(ib, 3368, 0) in
  let z3 = buf_set_u64(ib, 3376, 0) in
  let z4 = iterate(ict_copy_argv_step, max_len, ib + ((z0 + z1 + z2 + z3) & 0)) in
  let len = buf_u64(z4, 3376) in
  let z5 = buf_set_byte(z4, dst + len, 0) in
  len + (z5 & 0);

/// mesh_heartbeat: ict copy cstr step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_copy_cstr_step(ib:int, i:int) -> int =
  let src = buf_u64(ib, 3352) in
  let dst = buf_u64(ib, 3360) in
  let cur = buf_u64(ib, 3376) in
  let done = buf_u64(ib, 3368) in
  done != 0 ? ib : (
    let c = buf_byte(ib, src + cur) in
    c == 0 ? (let z1 = buf_set_byte(ib, dst + cur, 0) in let z2 = mh_wr64(ib, 3368, 1) in ib + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(ib, dst + cur, c) in let z2 = buf_set_u64(ib, 3376, cur + 1) in ib + ((z1 + z2) & 0)));

/// mesh_heartbeat: ict copy cstr [effect(mmap)] (ib, src, dst, max_len) -> int.
effect(mmap) fn ict_copy_cstr(ib:int, src:int, dst:int, max_len:int) -> int =
  let z0 = buf_set_u64(ib, 3352, src) in
  let z1 = buf_set_u64(ib, 3360, dst) in
  let z2 = buf_set_u64(ib, 3368, 0) in
  let z3 = buf_set_u64(ib, 3376, 0) in
  let z4 = iterate(ict_copy_cstr_step, max_len, ib + ((z0 + z1 + z2 + z3) & 0)) in
  let len = buf_u64(z4, 3376) in
  let z5 = buf_set_byte(z4, dst + len, 0) in
  len + (z5 & 0);

/// mesh_heartbeat: ict cat2 [effect(mmap)] (ib, a, c, dst) -> int.
effect(mmap) fn ict_cat2(ib:int, a:int, c:int, dst:int) -> int =
  let la = ict_copy_cstr(ib, a, dst, 240) in
  let lc = ict_copy_cstr(ib, c, dst + la, 240) in
  la + lc;

/// mesh_heartbeat: ict cfg defaults [effect(mmap)] (ib) -> int.
effect(mmap) fn ict_cfg_defaults(ib:int) -> int =
  let z0 = buf_set_u64(ib, 3104, 1) in
  let z1 = buf_set_u64(ib, 3112, 50) in
  let z2 = buf_set_u64(ib, 3120, 100) in
  let z3 = buf_set_u64(ib, 3128, 150) in
  let z4 = buf_set_u64(ib, 3136, 3500) in
  let z5 = buf_set_u64(ib, 3144, 500) in
  let z6 = buf_set_u64(ib, 3152, 2000) in
  let z7 = buf_set_u64(ib, 3160, 3000) in
  let z8 = buf_set_u64(ib, 3168, 750) in
  let z9 = buf_set_u64(ib, 3176, 2000) in
  let z10 = buf_set_u64(ib, 3184, 200) in
  let z11 = buf_set_u64(ib, 3192, 1000) in
  let z12 = buf_set_u64(ib, 3200, 2) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

/// mesh_heartbeat: ict match step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_match_step(ib:int, i:int) -> int =
  let ok = buf_u64(ib, 3408) in
  ok == 0 ? ib : (
    let pos = buf_u64(ib, 3352) in
    let koff = buf_u64(ib, 3304) in
    buf_byte(ib, pos + i) == buf_byte(ib, koff + i) ? ib : (let z = buf_set_u64(ib, 3408, 0) in ib + (z & 0)));

/// mesh_heartbeat: ict match at [effect(mmap)] (ib, pos, key_off, klen) -> int.
effect(mmap) fn ict_match_at(ib:int, pos:int, key_off:int, klen:int) -> int =
  let z0 = buf_set_u64(ib, 3408, 1) in
  let z1 = buf_set_u64(ib, 3304, key_off) in
  let z2 = buf_set_u64(ib, 3352, pos) in
  let z3 = iterate(ict_match_step, klen, ib + ((z0 + z1 + z2) & 0)) in
  buf_u64(z3, 3408);

/// mesh_heartbeat: ict parse uint step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_parse_uint_step(ib:int, i:int) -> int =
  let done = buf_u64(ib, 3368) in
  done != 0 ? ib : (
    let pos = buf_u64(ib, 3208) in
    let lim = buf_u64(ib, 3216) in
    pos >= lim ? (let z = mh_wr64(ib, 3368, 1) in ib + (z & 0)) : (
      let c = buf_byte(ib, pos) in
      c >= 48 && c <= 57 ? (
        let v = buf_u64(ib, 3232) in
        let z1 = buf_set_u64(ib, 3232, v * 10 + (c - 48)) in
        let z2 = buf_set_u64(ib, 3208, pos + 1) in
        let z3 = buf_set_u64(ib, 3416, 1) in
        ib + ((z1 + z2 + z3) & 0)
      ) : (let z = buf_set_u64(ib, 3368, 1) in ib + (z & 0))));

/// mesh_heartbeat: ict parse uint [effect(mmap)] (ib, pos, lim) -> int.
effect(mmap) fn ict_parse_uint(ib:int, pos:int, lim:int) -> int =
  let z0 = buf_set_u64(ib, 3208, pos) in
  let z1 = buf_set_u64(ib, 3216, lim) in
  let z2 = buf_set_u64(ib, 3232, 0) in
  let z3 = buf_set_u64(ib, 3416, 0) in
  let z4 = buf_set_u64(ib, 3368, 0) in
  let z5 = iterate(ict_parse_uint_step, 18, ib + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  buf_u64(z5, 3416) == 1 ? buf_u64(z5, 3232) : -1;

/// mesh_heartbeat: ict parse centi [effect(mmap)] (ib, pos, lim) -> int.
effect(mmap) fn ict_parse_centi(ib:int, pos:int, lim:int) -> int =
  let ipart = ict_parse_uint(ib, pos, lim) in
  ipart < 0 ? -1 : (
    let p1 = buf_u64(ib, 3208) in
    p1 < lim && buf_byte(ib, p1) == 46 ? (
      let p2 = p1 + 1 in
      let d0 = (p2 < lim && buf_byte(ib, p2) >= 48 && buf_byte(ib, p2) <= 57) ? (buf_byte(ib, p2) - 48) : 0 in
      let d1 = (p2 + 1 < lim && buf_byte(ib, p2) >= 48 && buf_byte(ib, p2) <= 57 && buf_byte(ib, p2 + 1) >= 48 && buf_byte(ib, p2 + 1) <= 57) ? (buf_byte(ib, p2 + 1) - 48) : 0 in
      let d2 = (p2 + 2 < lim && buf_byte(ib, p2) >= 48 && buf_byte(ib, p2) <= 57 && buf_byte(ib, p2 + 1) >= 48 && buf_byte(ib, p2 + 1) <= 57 && buf_byte(ib, p2 + 2) >= 48 && buf_byte(ib, p2 + 2) <= 57) ? (buf_byte(ib, p2 + 2) - 48) : 0 in
      let frac = d0 * 10 + d1 + (d2 >= 5 ? 1 : 0) in
      ipart * 100 + frac
    ) : (ipart * 100));

/// mesh_heartbeat: ict skip ws step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_skip_ws_step(ib:int, i:int) -> int =
  let pos = buf_u64(ib, 3208) in
  let lim = buf_u64(ib, 3216) in
  pos >= lim ? ib : (
    let c = buf_byte(ib, pos) in
    c == 32 || c == 9 ? (let z = buf_set_u64(ib, 3208, pos + 1) in ib + (z & 0)) : ib);

/// mesh_heartbeat: ict skip ws [effect(mmap)] (ib, pos, lim) -> int.
effect(mmap) fn ict_skip_ws(ib:int, pos:int, lim:int) -> int =
  let z0 = buf_set_u64(ib, 3208, pos) in
  let z1 = buf_set_u64(ib, 3216, lim) in
  let z2 = iterate(ict_skip_ws_step, 64, ib + ((z0 + z1) & 0)) in
  buf_u64(z2, 3208);

/// mesh_heartbeat: ict find nl step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_find_nl_step(ib:int, i:int) -> int =
  let done = buf_u64(ib, 3368) in
  done != 0 ? ib : (
    let pos = buf_u64(ib, 3208) in
    let lim = buf_u64(ib, 3216) in
    pos >= lim ? (let z = mh_wr64(ib, 3368, 1) in ib + (z & 0)) : (
      buf_byte(ib, pos) == 10 ? (let z = mh_wr64(ib, 3368, 1) in ib + (z & 0)) :
                             (let z = buf_set_u64(ib, 3208, pos + 1) in ib + (z & 0))));

/// mesh_heartbeat: ict find nl [effect(mmap)] (ib, pos, lim) -> int.
effect(mmap) fn ict_find_nl(ib:int, pos:int, lim:int) -> int =
  let z0 = buf_set_u64(ib, 3208, pos) in
  let z1 = buf_set_u64(ib, 3216, lim) in
  let z2 = buf_set_u64(ib, 3368, 0) in
  let z3 = iterate(ict_find_nl_step, 512, ib + ((z0 + z1 + z2) & 0)) in
  buf_u64(z3, 3208);

/// mesh_heartbeat: ict policy kv [effect(mmap)] (ib, kstart, lend, key_off, slot, is_centi, is_bool) -> int.
effect(mmap) fn ict_policy_kv(ib:int, kstart:int, lend:int, key_off:int, slot:int, is_centi:int, is_bool:int) -> int =
  let klen = mh_cstr_len(ib, key_off, 64) in
  kstart + klen + 1 > lend ? 0 : (
    buf_byte(ib, kstart + klen) != 58 ? 0 : (
      ict_match_at(ib, kstart, key_off, klen) == 0 ? 0 : (
        let vpos = ict_skip_ws(ib, kstart + klen + 1, lend) in
        is_bool == 1 ? (
          ict_match_at(ib, vpos, 1344, 5) == 1 ? (let z = mh_wr64(ib, slot, 0) in 1 + (z & 0)) :
          ict_match_at(ib, vpos, 1280, 4) == 1 ? (let z = mh_wr64(ib, slot, 1) in 1 + (z & 0)) : 0
        ) : (
          let v = is_centi == 1 ? ict_parse_centi(ib, vpos, lend) : ict_parse_uint(ib, vpos, lend) in
          v >= 0 ? (let z = buf_set_u64(ib, slot, v) in 1 + (z & 0)) : 0
        )
      )
    )
  );

/// mesh_heartbeat: ict policy line step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_policy_line_step(ib:int, i:int) -> int =
  let pos = buf_u64(ib, 3392) in
  let lim = buf_u64(ib, 3384) in
  pos >= lim ? ib : (
    let sec = buf_u64(ib, 3296) in
    sec == 2 ? ib : (
      let nl = ict_find_nl(ib, pos, lim) in
      let next_pos = nl < lim ? nl + 1 : lim in
      let c0 = buf_byte(ib, pos) in
      let z_next = buf_set_u64(ib, 3392, next_pos) in
      sec == 0 ? (
        nl - pos >= 15 && ict_match_at(ib, pos, 896, 15) == 1 ?
          (let z = mh_wr64(ib, 3296, 1) in ib + ((z + z_next) & 0)) :
          ib + (z_next & 0)
      ) : (
        c0 == 10 || c0 == 13 || c0 == 35 ? ib + (z_next & 0) : (
          c0 != 32 && c0 != 9 ? (let z = buf_set_u64(ib, 3296, 2) in ib + ((z + z_next) & 0)) : (
            let ks = ict_skip_ws(ib, pos, nl) in
            let r0 = ict_policy_kv(ib, ks, nl, 4096, 3104, 0, 1) in
            let r1 = ict_policy_kv(ib, ks, nl, 4160, 3112, 0, 0) in
            let r2 = ict_policy_kv(ib, ks, nl, 4224, 3120, 0, 0) in
            let r3 = ict_policy_kv(ib, ks, nl, 4288, 3128, 0, 0) in
            let r4 = ict_policy_kv(ib, ks, nl, 4352, 3136, 1, 0) in
            let r5 = ict_policy_kv(ib, ks, nl, 4416, 3144, 1, 0) in
            let r6 = ict_policy_kv(ib, ks, nl, 4480, 3152, 1, 0) in
            let r7 = ict_policy_kv(ib, ks, nl, 4544, 3160, 1, 0) in
            let r8 = ict_policy_kv(ib, ks, nl, 4608, 3168, 1, 0) in
            let r9 = ict_policy_kv(ib, ks, nl, 4672, 3176, 1, 0) in
            let r10 = ict_policy_kv(ib, ks, nl, 4736, 3184, 1, 0) in
            let r11 = ict_policy_kv(ib, ks, nl, 4800, 3192, 1, 0) in
            let r12 = ict_policy_kv(ib, ks, nl, 4864, 3200, 0, 0) in
            ib + ((z_next + r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7 + r8 + r9 + r10 + r11 + r12) & 0)
          )
        )
      )
    )
  );

/// mesh_heartbeat: ict parse policy [effect(mmap)] (ib, base, plen) -> int.
effect(mmap) fn ict_parse_policy(ib:int, base:int, plen:int) -> int =
  let zd = ict_cfg_defaults(ib) in
  let z0 = buf_set_u64(ib, 3392, base) in
  let z1 = buf_set_u64(ib, 3384, base + plen) in
  let z2 = buf_set_u64(ib, 3296, 0) in
  let z3 = iterate(ict_policy_line_step, 1500, ib + ((zd + z0 + z1 + z2) & 0)) in
  let cache = buf_u64(z3, 3112) in
  let bal = buf_u64(z3, 3120) in
  let rec = buf_u64(z3, 3128) in
  cache >= 10 && cache <= bal && bal <= rec && rec <= 1000 ? 0 : 2;

/// mesh_heartbeat: ict meminfo line step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_meminfo_line_step(ib:int, i:int) -> int =
  let pos = buf_u64(ib, 3392) in
  let lim = buf_u64(ib, 3384) in
  pos >= lim ? ib : (
    let nl = ict_find_nl(ib, pos, lim) in
    let z_next = buf_set_u64(ib, 3392, nl < lim ? nl + 1 : lim) in
    nl - pos >= 9 && ict_match_at(ib, pos, 1728, 9) == 1 ? (
      let vp = ict_skip_ws(ib, pos + 9, nl) in
      let v = ict_parse_uint(ib, vp, nl) in
      let z = v > 0 ? mh_wr64(ib, 3280, v) : 0 in
      ib + ((z + z_next) & 0)
    ) : (
      nl - pos >= 13 && ict_match_at(ib, pos, 1792, 13) == 1 ? (
        let vp = ict_skip_ws(ib, pos + 13, nl) in
        let v = ict_parse_uint(ib, vp, nl) in
        let z = v >= 0 ? mh_wr64(ib, 3288, v) : 0 in
        ib + ((z + z_next) & 0)
      ) : ib + (z_next & 0)
    )
  );

/// mesh_heartbeat: ict parse mem avail centi [effect(mmap)] (ib, base, mlen) -> int.
effect(mmap) fn ict_parse_mem_avail_centi(ib:int, base:int, mlen:int) -> int =
  let z0 = buf_set_u64(ib, 3392, base) in
  let z1 = buf_set_u64(ib, 3384, base + mlen) in
  let z2 = buf_set_u64(ib, 3280, 0) in
  let z3 = buf_set_u64(ib, 3288, 0) in
  let z4 = iterate(ict_meminfo_line_step, 256, ib + ((z0 + z1 + z2 + z3) & 0)) in
  let tot = buf_u64(z4, 3280) in
  let avl = buf_u64(z4, 3288) in
  tot <= 0 ? 0 : (avl * 10000 + tot / 2) / tot;

/// mesh_heartbeat: ict psi find avg step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_psi_find_avg_step(ib:int, i:int) -> int =
  let found = buf_u64(ib, 3224) in
  found != 0 ? ib : (
    let pos = buf_u64(ib, 3248) in
    let lim = buf_u64(ib, 3400) in
    pos + 6 > lim ? ib : (
      ict_match_at(ib, pos, 1984, 6) == 1 ? (
        let v = ict_parse_centi(ib, pos + 6, lim) in
        let z1 = v >= 0 ? mh_wr64(ib, 3232, v) : 0 in
        let z2 = buf_set_u64(ib, 3224, 1) in
        ib + ((z1 + z2) & 0)
      ) : (let z = buf_set_u64(ib, 3248, pos + 1) in ib + (z & 0))
    )
  );

/// mesh_heartbeat: ict psi line step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_psi_line_step(ib:int, i:int) -> int =
  let found = buf_u64(ib, 3224) in
  found != 0 ? ib : (
    let pos = buf_u64(ib, 3392) in
    let lim = buf_u64(ib, 3384) in
    pos >= lim ? ib : (
      let nl = ict_find_nl(ib, pos, lim) in
      let koff = buf_u64(ib, 3424) in
      let z_next = buf_set_u64(ib, 3392, nl < lim ? nl + 1 : lim) in
      nl - pos >= 5 && ict_match_at(ib, pos, koff, 5) == 1 ? (
        let z_p = buf_set_u64(ib, 3248, pos + 5) in
        let z_l = buf_set_u64(ib, 3400, nl) in
        let z_s = iterate(ict_psi_find_avg_step, 128, ib + ((z_p + z_l) & 0)) in
        z_s + (z_next & 0)
      ) : ib + (z_next & 0)
    )
  );

/// mesh_heartbeat: ict parse psi centi [effect(mmap)] (ib, base, plen, line_koff) -> int.
effect(mmap) fn ict_parse_psi_centi(ib:int, base:int, plen:int, line_koff:int) -> int =
  plen <= 0 ? 10000 : (
    let z0 = buf_set_u64(ib, 3392, base) in
    let z1 = buf_set_u64(ib, 3384, base + plen) in
    let z2 = buf_set_u64(ib, 3224, 0) in
    let z3 = buf_set_u64(ib, 3232, 10000) in
    let z4 = buf_set_u64(ib, 3424, line_koff) in
    let z5 = iterate(ict_psi_line_step, 16, ib + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    buf_u64(z5, 3232)
  );

/// mesh_heartbeat: ict json find key step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_json_find_key_step(ib:int, i:int) -> int =
  let found = buf_u64(ib, 3224) in
  found != 0 ? ib : (
    let pos = buf_u64(ib, 3248) in
    let lim = buf_u64(ib, 3400) in
    let klen = buf_u64(ib, 3312) in
    let koff = buf_u64(ib, 3424) in
    pos + klen + 1 > lim ? ib : (
      ict_match_at(ib, pos, koff, klen) == 1 ? (
        let p1 = ict_skip_ws(ib, pos + klen, lim) in
        p1 < lim && buf_byte(ib, p1) == 58 ? (
          let p2 = ict_skip_ws(ib, p1 + 1, lim) in
          let v = ict_parse_uint(ib, p2, lim) in
          v >= 0 ? (let z1 = buf_set_u64(ib, 3232, v) in let z2 = buf_set_u64(ib, 3224, 1) in ib + ((z1 + z2) & 0)) :
                   (let z = mh_wr64(ib, 3248, pos + 1) in ib + (z & 0))
        ) : (let z = mh_wr64(ib, 3248, pos + 1) in ib + (z & 0))
      ) : (let z = buf_set_u64(ib, 3248, pos + 1) in ib + (z & 0))
    )
  );

/// mesh_heartbeat: ict json get uint [effect(mmap)] (ib, base, slen, koff) -> int.
effect(mmap) fn ict_json_get_uint(ib:int, base:int, slen:int, koff:int) -> int =
  slen <= 0 ? -1 : (
    let klen = mh_cstr_len(ib, koff, 64) in
    let z0 = buf_set_u64(ib, 3248, base) in
    let z1 = buf_set_u64(ib, 3400, base + slen) in
    let z2 = buf_set_u64(ib, 3424, koff) in
    let z3 = buf_set_u64(ib, 3312, klen) in
    let z4 = buf_set_u64(ib, 3224, 0) in
    let z5 = buf_set_u64(ib, 3232, -1) in
    let z6 = iterate(ict_json_find_key_step, 1024, ib + ((z0 + z1 + z2 + z3 + z4 + z5) & 0)) in
    buf_u64(z6, 3224) == 1 ? buf_u64(z6, 3232) : -1
  );

/// mesh_heartbeat: ict choose [effect(mmap)] (ib, current, streak, avail_c, mem_full_c, io_some_c) -> int.
effect(mmap) fn ict_choose(ib:int, current:int, streak:int, avail_c:int, mem_full_c:int, io_some_c:int) -> int =
  let cache = buf_u64(ib, 3112) in
  let bal = buf_u64(ib, 3120) in
  let rec = buf_u64(ib, 3128) in
  !(cache >= 10 && cache <= bal && bal <= rec && rec <= 1000) ? 2 : (
    let reclaim_now =
      (mem_full_c >= buf_u64(ib, 3192)) ||
      (avail_c <= buf_u64(ib, 3176) && mem_full_c >= buf_u64(ib, 3184)) ? 1 : 0 in
    let cache_cand =
      (avail_c >= buf_u64(ib, 3136) && mem_full_c <= buf_u64(ib, 3144) && io_some_c >= buf_u64(ib, 3152)) ? 1 : 0 in
    let cache_hold =
      (current == cache && avail_c >= buf_u64(ib, 3160) && mem_full_c <= buf_u64(ib, 3168)) ? 1 : 0 in
    let need_raw = buf_u64(ib, 3200) in
    let need = need_raw < 1 ? 1 : need_raw in
    reclaim_now == 1 ? (
      let z0 = buf_set_u64(ib, 3256, rec) in
      let z1 = buf_set_u64(ib, 3264, 0) in
      let z2 = buf_set_u64(ib, 3272, 4) in
      (z0 + z1 + z2) & 0
    ) : (
      cache_cand == 1 ? (
        let ns = streak + 1 in
        ns >= need ? (
          let z0 = buf_set_u64(ib, 3256, cache) in
          let z1 = buf_set_u64(ib, 3264, ns) in
          let z2 = buf_set_u64(ib, 3272, 0) in
          (z0 + z1 + z2) & 0
        ) : (
          let keep = (current == cache || current == bal || current == rec) ? current : bal in
          let z0 = buf_set_u64(ib, 3256, keep) in
          let z1 = buf_set_u64(ib, 3264, ns) in
          let z2 = buf_set_u64(ib, 3272, 1) in
          (z0 + z1 + z2) & 0
        )
      ) : (
        cache_hold == 1 ? (
          let z0 = buf_set_u64(ib, 3256, cache) in
          let z1 = buf_set_u64(ib, 3264, 0) in
          let z2 = buf_set_u64(ib, 3272, 2) in
          (z0 + z1 + z2) & 0
        ) : (
          let z0 = buf_set_u64(ib, 3256, bal) in
          let z1 = buf_set_u64(ib, 3264, 0) in
          let z2 = buf_set_u64(ib, 3272, 3) in
          (z0 + z1 + z2) & 0
        )
      )
    )
  );

/// mesh_heartbeat: ict out cstr [effect(mmap)] (ib, src) -> int.
effect(mmap) fn ict_out_cstr(ib:int, src:int) -> int =
  let p = buf_u64(ib, 3240) in
  let n = ict_copy_cstr(ib, src, 102400 + p, 256) in
  mh_wr64(ib, 3240, p + n);

/// mesh_heartbeat: ict out ch [effect(mmap)] (ib, ch) -> int.
effect(mmap) fn ict_out_ch(ib:int, ch:int) -> int =
  let p = buf_u64(ib, 3240) in
  let z = mh_sb(ib, 102400 + p, ch) in
  mh_wr64(ib, 3240, p + 1 + (z & 0));

/// mesh_heartbeat: ict out uint step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_out_uint_step(ib:int, i:int) -> int =
  let d = buf_u64(ib, 3328) in
  d <= 0 ? ib : (
    let v = buf_u64(ib, 3232) in
    let dig = v / d in
    let z0 = buf_set_u64(ib, 3232, v - dig * d) in
    let z1 = buf_set_u64(ib, 3328, d / 10) in
    let started = buf_u64(ib, 3224) in
    dig > 0 || started == 1 || d == 1 ? (
      let z2 = buf_set_u64(ib, 3224, 1) in
      let z3 = ict_out_ch(ib, 48 + dig) in
      ib + ((z0 + z1 + z2 + z3) & 0)
    ) : ib + ((z0 + z1) & 0)
  );

/// mesh_heartbeat: ict out uint [effect(mmap)] (ib, v) -> int.
effect(mmap) fn ict_out_uint(ib:int, v:int) -> int =
  let z0 = buf_set_u64(ib, 3232, v < 0 ? 0 : v) in
  let z1 = buf_set_u64(ib, 3328, 1000000000) in
  let z2 = buf_set_u64(ib, 3224, 0) in
  let z3 = iterate(ict_out_uint_step, 10, ib + ((z0 + z1 + z2) & 0)) in
  z3 & 0;

/// mesh_heartbeat: ict out centi [effect(mmap)] (ib, c) -> int.
effect(mmap) fn ict_out_centi(ib:int, c:int) -> int =
  let cc = c < 0 ? 0 : c in
  let ip = cc / 100 in
  let fp = cc - ip * 100 in
  let d1 = fp / 10 in
  let d2 = fp - d1 * 10 in
  let z0 = ict_out_uint(ib, ip) in
  let z1 = ict_out_ch(ib, 46) in
  let z2 = ict_out_ch(ib, 48 + d1) in
  let z3 = d2 != 0 ? ict_out_ch(ib, 48 + d2) : 0 in
  (z0 + z1 + z2 + z3) & 0;

/// mesh_heartbeat: ict build json [effect(mmap)] (ib, changed, desired, streak, reason_id, avail_c, mem_full_c, io_some_c) -> int.
effect(mmap) fn ict_build_json(ib:int, changed:int, desired:int, streak:int, reason_id:int, avail_c:int, mem_full_c:int, io_some_c:int) -> int =
  let z_rst = buf_set_u64(ib, 3240, 0) in
  let r_off = reason_id == 0 ? 960 : (reason_id == 1 ? 1024 : (reason_id == 2 ? 1088 : (reason_id == 3 ? 1152 : 1216))) in
  let z0 = ict_out_cstr(ib, 5056) in
  let z1 = ict_out_cstr(ib, changed == 1 ? 1280 : 1344) in
  let z2 = ict_out_cstr(ib, 5120) in
  let z3 = ict_out_uint(ib, streak) in
  let z4 = ict_out_cstr(ib, 5184) in
  let z5 = ict_out_centi(ib, io_some_c) in
  let z6 = ict_out_cstr(ib, 5248) in
  let z7 = ict_out_centi(ib, avail_c) in
  let z8 = ict_out_cstr(ib, 5312) in
  let z9 = ict_out_centi(ib, mem_full_c) in
  let z10 = ict_out_cstr(ib, 5376) in
  let z11 = ict_out_uint(ib, buf_u64(ib, 3120)) in
  let z12 = ict_out_cstr(ib, 5440) in
  let z13 = ict_out_uint(ib, buf_u64(ib, 3112)) in
  let z14 = ict_out_cstr(ib, 5504) in
  let z15 = ict_out_uint(ib, buf_u64(ib, 3128)) in
  let z16 = ict_out_cstr(ib, 5568) in
  let z17 = ict_out_cstr(ib, r_off) in
  let z18 = ict_out_cstr(ib, 5632) in
  let z19 = ict_out_uint(ib, desired) in
  let z20 = ict_out_cstr(ib, 5696) in
  buf_u64(ib, 3240) + ((z_rst + z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20) & 0);

/// mesh_heartbeat: ict read file [effect(mmap, openat, read, close)] (ib, path_off, dst_off, max_len) -> int.
effect(mmap, openat, read, close) fn ict_read_file(ib:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, ib + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let nr = sys_read(fd, ib + dst_off, max_len - 1) in
    let zc = sys_close(fd) in
    nr < 0 ? -1 : (let zz = buf_set_byte(ib, dst_off + nr, 0) in nr + ((zc + zz) & 0)));

/// mesh_heartbeat: ict write atomic [effect(mmap, openat, write, close)] (ib, path_off, data_off, data_len) -> int.
effect(mmap, openat, write, close) fn ict_write_atomic(ib:int, path_off:int, data_off:int, data_len:int) -> int =
  let tl = ict_cat2(ib, path_off, 1664, 106496) in
  let fd = sys_openat(-100, ib + 106496, 131649, 420) in
  fd < 0 ? -1 : (
    let nw = sys_write(fd, ib + data_off, data_len) in
    let zc = sys_close(fd) in
    nw != data_len ? -1 : (
      let rr = sys_rename(ib + 106496, ib + path_off) in
      rr < 0 ? -1 : 0 + ((tl + zc) & 0)
    )
  );

/// mesh_heartbeat: ict write vfs [effect(mmap, openat, write, close)] (ib, path_off, val) -> int.
effect(mmap, openat, write, close) fn ict_write_vfs(ib:int, path_off:int, val:int) -> int =
  let z_rst = buf_set_u64(ib, 3240, 0) in
  let z0 = ict_out_uint(ib, val) in
  let z1 = ict_out_ch(ib, 10) in
  let n = buf_u64(ib, 3240) in
  let fd = sys_openat(-100, ib + path_off, 131649, 420) in
  fd < 0 ? -1 : (
    let nw = sys_write(fd, ib + 102400, n) in
    let zc = sys_close(fd) in
    nw == n ? 0 + ((z_rst + z0 + z1 + zc) & 0) : -1
  );

/// mesh_heartbeat: ict err64 [effect(mmap)] (ib) -> int.
effect(mmap) fn ict_err64(ib:int) -> int =
  let el = mh_cstr_len(ib, 1408, 64) in
  let w = sys_write(2, ib + 1408, el) in
  64 + (w & 0);

/// mesh_heartbeat: ict parse cli step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn ict_parse_cli_step(ib:int, i:int) -> int =
  let bad = buf_u64(ib, 3344) in
  bad != 0 ? ib : (
    let aidx = buf_u64(ib, 3336) in
    let argc = cli_argc() in
    aidx >= argc ? ib : (
      let alen = ict_copy_argv(ib, aidx, 2816, 240) in
      alen <= 0 || alen >= 239 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) : (
        mh_cstr_eq(ib, 2816, 128, 64) == 1 ? (
          buf_u64(ib, 3072) == 1 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) :
          (let z1 = mh_wr64(ib, 3072, 1) in let z2 = mh_wr64(ib, 3336, aidx + 1) in ib + ((z1 + z2) & 0))
        ) : (
          mh_cstr_eq(ib, 2816, 192, 64) == 1 ? (
            buf_u64(ib, 3080) == 1 || aidx + 1 >= argc ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) : (
              let vl = ict_copy_argv(ib, aidx + 1, 2048, 240) in
              vl <= 0 || vl >= 239 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) :
              (let z1 = mh_wr64(ib, 3080, 1) in let z2 = mh_wr64(ib, 3336, aidx + 2) in ib + ((z1 + z2) & 0))
            )
          ) : (
            mh_cstr_eq(ib, 2816, 256, 64) == 1 ? (
              buf_u64(ib, 3088) == 1 || aidx + 1 >= argc ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) : (
                let vl = ict_copy_argv(ib, aidx + 1, 2304, 240) in
                vl <= 0 || vl >= 239 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) :
                (let z1 = mh_wr64(ib, 3088, 1) in let z2 = mh_wr64(ib, 3336, aidx + 2) in ib + ((z1 + z2) & 0))
              )
            ) : (
              mh_cstr_eq(ib, 2816, 320, 64) == 1 ? (
                buf_u64(ib, 3096) == 1 || aidx + 1 >= argc ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) : (
                  let vl = ict_copy_argv(ib, aidx + 1, 2560, 240) in
                  vl <= 0 || vl >= 239 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) :
                  (let z1 = buf_set_u64(ib, 3096, 1) in let z2 = buf_set_u64(ib, 3336, aidx + 2) in ib + ((z1 + z2) & 0))
                )
              ) : (let z = buf_set_u64(ib, 3344, 1) in ib + (z & 0))
            )
          )
        )
      )
    )
  );

/// mesh_heartbeat: ict execute core [effect(mmap, openat, read, write, close)] (ib) -> int.
effect(mmap, openat, read, write, close) fn ict_execute_core(ib:int) -> int =
  let has_cpd = buf_u64(ib, 3080) in
  let has_pol = buf_u64(ib, 3088) in
  let has_sout = buf_u64(ib, 3096) in
  let dry = buf_u64(ib, 3072) in
  let proc_off = has_cpd == 1 ? 2048 : 576 in
  let pol_off = has_pol == 1 ? 2304 : 384 in
  let stt_off = has_sout == 1 ? 2560 : 448 in
  let plen = ict_read_file(ib, pol_off, 8192, 65536) in
  plen <= 0 ? 2 : (
    let prc = ict_parse_policy(ib, 8192, plen) in
    prc != 0 ? prc : (
      buf_u64(ib, 3104) == 0 ? 0 : (
        let z_mp = ict_cat2(ib, proc_off, 640, 3584) in
        let mlen = ict_read_file(ib, 3584, 73728, 16384) in
        mlen <= 0 ? 2 : (
          let avail_c = ict_parse_mem_avail_centi(ib, 73728, mlen) in
          let z_pm = ict_cat2(ib, proc_off, 704, 3584) in
          let pmlen = ict_read_file(ib, 3584, 90112, 4096) in
          let mem_full_c = ict_parse_psi_centi(ib, 90112, pmlen, 1856) in
          let z_pi = ict_cat2(ib, proc_off, 768, 3584) in
          let pilen = ict_read_file(ib, 3584, 94208, 4096) in
          let io_some_c = ict_parse_psi_centi(ib, 94208, pilen, 1920) in
          let z_vp = ict_cat2(ib, proc_off, 832, 3584) in
          let vlen = ict_read_file(ib, 3584, 6144, 1024) in
          vlen <= 0 ? 2 : (
            let cur_p = ict_skip_ws(ib, 6144, 6144 + vlen) in
            let current = ict_parse_uint(ib, cur_p, 6144 + vlen) in
            current < 0 ? 2 : (
              let slen = ict_read_file(ib, stt_off, 98304, 4096) in
              let s1 = ict_json_get_uint(ib, 98304, slen, 4928) in
              let s2 = s1 >= 0 ? s1 : ict_json_get_uint(ib, 98304, slen, 4992) in
              let old_streak = s2 >= 0 ? s2 : 0 in
              let crc = ict_choose(ib, current, old_streak, avail_c, mem_full_c, io_some_c) in
              crc != 0 ? crc : (
                let desired = buf_u64(ib, 3256) in
                let new_streak = buf_u64(ib, 3264) in
                let reason_id = buf_u64(ib, 3272) in
                let ro_mode = (dry == 1 || has_cpd == 1) ? 1 : 0 in
                let changed = desired != current ? 1 : 0 in
                let wvfs = (changed == 1 && ro_mode == 0) ? ict_write_vfs(ib, 3584, desired) : 0 in
                wvfs != 0 ? 2 : (
                  let eff_cur = desired in
                  let jlen = ict_build_json(ib, changed, eff_cur, new_streak, reason_id, avail_c, mem_full_c, io_some_c) in
                  let wst = (has_sout == 1 || ro_mode == 0) ? ict_write_atomic(ib, stt_off, 102400, jlen) : 0 in
                  let wo = sys_write(1, ib + 102400, jlen) in
                  wst != 0 ? 2 : 0 + ((z_mp + z_pm + z_pi + z_vp + wo) & 0)
                )
              )
            )
          )
        )
      )
    )
  );

/// mesh_heartbeat: ict run [effect(mmap, openat, read, write, close)] (ib) -> int.
effect(mmap, openat, read, write, close) fn ict_run(ib:int) -> int =
  let z0 = buf_set_u64(ib, 3072, 0) in
  let z1 = buf_set_u64(ib, 3080, 0) in
  let z2 = buf_set_u64(ib, 3088, 0) in
  let z3 = buf_set_u64(ib, 3096, 0) in
  let z4 = buf_set_u64(ib, 3336, 2) in
  let z5 = buf_set_u64(ib, 3344, 0) in
  let z6 = iterate(ict_parse_cli_step, 16, ib + ((z0 + z1 + z2 + z3 + z4 + z5) & 0)) in
  buf_u64(z6, 3344) != 0 ? ict_err64(z6) : (
    let ro_mode = (buf_u64(z6, 3072) == 1 || buf_u64(z6, 3080) == 1) ? 1 : 0 in
    ro_mode == 1 ? ict_execute_core(z6) : (
      let lfd = sys_openat(-100, z6 + 512, 131138, 420) in
      lfd < 0 ? 2 : (
        let fl = sys_flock(lfd, 6) in
        fl < 0 ? (let zc = sys_close(lfd) in 0 + (zc & 0)) : (
          let rc = ict_execute_core(z6) in
          let ul = sys_flock(lfd, 8) in
          let zc = sys_close(lfd) in
          rc + ((ul + zc) & 0)
        )
      )
    )
  );

/// mesh_heartbeat: ict selftest [effect(mmap, write)] (ib) -> int.
effect(mmap, write) fn ict_selftest(ib:int) -> int =
  let zd = ict_cfg_defaults(ib) in
  let r1 = ict_choose(ib, 100, 0, 5000, 0, 500) in
  let ok1 = (r1 == 0 && buf_u64(ib, 3256) == 100 && buf_u64(ib, 3264) == 0 && buf_u64(ib, 3272) == 3) ? 1 : 0 in
  let r2 = ict_choose(ib, 100, 0, 5000, 100, 2500) in
  let ok2 = (r2 == 0 && buf_u64(ib, 3256) == 100 && buf_u64(ib, 3264) == 1 && buf_u64(ib, 3272) == 1) ? 1 : 0 in
  let r3 = ict_choose(ib, 100, 1, 5000, 100, 2500) in
  let ok3 = (r3 == 0 && buf_u64(ib, 3256) == 50 && buf_u64(ib, 3264) == 2 && buf_u64(ib, 3272) == 0) ? 1 : 0 in
  let r4 = ict_choose(ib, 50, 0, 3200, 600, 500) in
  let ok4 = (r4 == 0 && buf_u64(ib, 3256) == 50 && buf_u64(ib, 3264) == 0 && buf_u64(ib, 3272) == 2) ? 1 : 0 in
  let r5 = ict_choose(ib, 50, 2, 6000, 1000, 3000) in
  let ok5 = (r5 == 0 && buf_u64(ib, 3256) == 150 && buf_u64(ib, 3264) == 0 && buf_u64(ib, 3272) == 4) ? 1 : 0 in
  let r6 = ict_choose(ib, 100, 0, 1900, 250, 0) in
  let ok6 = (r6 == 0 && buf_u64(ib, 3256) == 150 && buf_u64(ib, 3264) == 0 && buf_u64(ib, 3272) == 4) ? 1 : 0 in
  let zb = buf_set_u64(ib, 3112, 200) in
  let r7 = ict_choose(ib, 100, 0, 5000, 0, 0) in
  let ok7 = r7 == 2 ? 1 : 0 in
  let zr = ict_cfg_defaults(ib) in
  let zs0 = buf_set_byte(ib, 6144, 55) in
  let zs1 = buf_set_byte(ib, 6145, 46) in
  let zs2 = buf_set_byte(ib, 6146, 53) in
  let zs3 = buf_set_byte(ib, 6147, 52) in
  let zs4 = buf_set_byte(ib, 6148, 54) in
  let zs5 = buf_set_byte(ib, 6149, 0) in
  let ok8 = ict_parse_centi(ib, 6144, 6149) == 755 ? 1 : 0 in
  let ok = ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 in
  ok == 8 ? (
    let l = mh_cstr_len(ib, 1472, 64) in
    let w = sys_write(1, ib + 1472, l) in
    0 + ((zd + zb + zr + zs0 + zs1 + zs2 + zs3 + zs4 + zs5 + w) & 0)
  ) : (
    let l1 = mh_cstr_len(ib, 1536, 64) in
    let w1 = sys_write(1, ib + 1536, l1) in
    let z_rst = buf_set_u64(ib, 3240, 0) in
    let z_u = ict_out_uint(ib, ok) in
    let w2 = sys_write(1, ib + 102400, buf_u64(ib, 3240)) in
    let l3 = mh_cstr_len(ib, 1600, 64) in
    let w3 = sys_write(1, ib + 1600, l3) in
    1 + ((zd + zb + zr + zs0 + zs1 + zs2 + zs3 + zs4 + zs5 + w1 + z_rst + z_u + w2 + w3) & 0)
  );



// === --myvpn-pending-staging-gc read-only zero-libc port (reuses ib[108032..131071]) ===

/// Writes NUL-terminated literal for mps_s_flag into arena at o.
effect(mmap) fn mps_s_flag(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 3273677633290579245, 8) in
  let w1 = mh_sb_u64(b, o + 8, 3271705053243532656, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3271705053293016179, 8) in
  let w3 = mh_sb_u64(b, o + 24, 25447, 3) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for mps_s_st into arena at o.
effect(mmap) fn mps_s_st(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 3273677633290579245, 8) in
  let w1 = mh_sb_u64(b, o + 8, 3271705053243532656, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3271705053293016179, 8) in
  let w3 = mh_sb_u64(b, o + 24, 8387510539003978599, 8) in
  let w4 = mh_sb_u64(b, o + 32, 7631717, 4) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// Writes NUL-terminated literal for mps_s_dry into arena at o.
effect(mmap) fn mps_s_dry(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8462876649416043821, 8) in
  let w1 = mh_sb_u64(b, o + 8, 110, 2) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for mps_s_croot into arena at o.
effect(mmap) fn mps_s_croot(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 3272818841408974125, 8) in
  let w1 = mh_sb_u64(b, o + 8, 1953460082, 5) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for mps_s_caps into arena at o.
effect(mmap) fn mps_s_caps(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7091318039309809199, 8) in
  let w1 = mh_sb_u64(b, o + 8, 3274791438451569455, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3271134372583928947, 8) in
  let w3 = mh_sb_u64(b, o + 24, 8534149106248934247, 8) in
  let w4 = mh_sb_u64(b, o + 32, 8318255590379450981, 8) in
  let w5 = mh_sb_u64(b, o + 40, 1936026741, 5) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for mps_s_stg into arena at o.
effect(mmap) fn mps_s_stg(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7091318039309809199, 8) in
  let w1 = mh_sb_u64(b, o + 8, 3274791438451569455, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3271134372583928947, 8) in
  let w3 = mh_sb_u64(b, o + 24, 8534149106248934247, 8) in
  let w4 = mh_sb_u64(b, o + 32, 7449363296714060389, 8) in
  let w5 = mh_sb_u64(b, o + 40, 6778473, 4) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for mps_s_bat into arena at o.
effect(mmap) fn mps_s_bat(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8299623340422689327, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8391100500073149029, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7162743645905449583, 8) in
  let w3 = mh_sb_u64(b, o + 24, 8243124913752601133, 8) in
  let w4 = mh_sb_u64(b, o + 32, 7307199746909810041, 8) in
  let w5 = mh_sb_u64(b, o + 40, 115, 2) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for mps_s_stat into arena at o.
effect(mmap) fn mps_s_stat(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 32498765033403183, 8) in
  (w0) & 0;

/// Writes NUL-terminated literal for mps_s_up into arena at o.
effect(mmap) fn mps_s_up(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8083227275843891317, 8) in
  let w1 = mh_sb_u64(b, o + 8, 113723912253029, 7) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for mps_s_lv into arena at o.
effect(mmap) fn mps_s_lv(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 3276769416634920812, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7234304265017255286, 8) in
  let w2 = mh_sb_u64(b, o + 16, 0, 1) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for mps_s_err into arena at o.
effect(mmap) fn mps_s_err(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8533873931052012101, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7866993741232958561, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7954887657248552569, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7022364357823457636, 8) in
  let w4 = mh_sb_u64(b, o + 32, 2333822476614527335, 8) in
  let w5 = mh_sb_u64(b, o + 40, 44885832289, 6) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for mps_s_stok into arena at o.
effect(mmap) fn mps_s_stok(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 4994596776713804109, 8) in
  let w1 = mh_sb_u64(b, o + 8, 6076305082113672270, 8) in
  let w2 = mh_sb_u64(b, o + 16, 4847948283748370241, 8) in
  let w3 = mh_sb_u64(b, o + 24, 6000294739445109599, 8) in
  let w4 = mh_sb_u64(b, o + 32, 8007491754507910484, 8) in
  let w5 = mh_sb_u64(b, o + 40, 11223541562731, 7) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for mps_s_stfail into arena at o.
effect(mmap) fn mps_s_stfail(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 4994596776713804109, 8) in
  let w1 = mh_sb_u64(b, o + 8, 6076305082113672270, 8) in
  let w2 = mh_sb_u64(b, o + 16, 4847948283748370241, 8) in
  let w3 = mh_sb_u64(b, o + 24, 6000294739445109599, 8) in
  let w4 = mh_sb_u64(b, o + 32, 8007484014976187732, 8) in
  let w5 = mh_sb_u64(b, o + 40, 15723, 3) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for mps_s_stend into arena at o.
effect(mmap) fn mps_s_stend(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 668975, 4) in
  (w0) & 0;

/// Writes NUL-terminated literal for mps_s_j0 into arena at o.
effect(mmap) fn mps_s_j0(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7307199746909807227, 8) in
  let w1 = mh_sb_u64(b, o + 8, 2480464647488298867, 8) in
  let w2 = mh_sb_u64(b, o + 16, 58, 2) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for mps_s_j1 into arena at o.
effect(mmap) fn mps_s_j1(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7815279654878781996, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7809651250879755109, 8) in
  let w2 = mh_sb_u64(b, o + 16, 14882, 3) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for mps_s_j2 into arena at o.
effect(mmap) fn mps_s_j2(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8462931624997429804, 8) in
  let w1 = mh_sb_u64(b, o + 8, 3809902, 4) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for mps_s_j3 into arena at o.
effect(mmap) fn mps_s_j3(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7812726533279982124, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7594873761656364921, 8) in
  let w2 = mh_sb_u64(b, o + 16, 975332453, 5) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for mps_s_j4 into arena at o.
effect(mmap) fn mps_s_j4(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8746658396942180908, 8) in
  let w1 = mh_sb_u64(b, o + 8, 4121414033288160628, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3185796674248653108, 8) in
  let w3 = mh_sb_u64(b, o + 24, 2466321564810833186, 8) in
  let w4 = mh_sb_u64(b, o + 32, 7309392147578780013, 8) in
  let w5 = mh_sb_u64(b, o + 40, 8391100452978648174, 8) in
  let w6 = mh_sb_u64(b, o + 48, 7162743654613346145, 8) in
  let w7 = mh_sb_u64(b, o + 56, 34, 2) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0;

/// Writes NUL-terminated literal for mps_s_j5 into arena at o.
effect(mmap) fn mps_s_j5(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7956003884989882924, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7307497714779250535, 8) in
  let w2 = mh_sb_u64(b, o + 16, 3809907, 4) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for mps_s_j6 into arena at o.
effect(mmap) fn mps_s_j6(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7233184988067602988, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7453010313414537311, 8) in
  let w2 = mh_sb_u64(b, o + 16, 14882, 3) in
  (w0 + w1 + w2) & 0;

/// Writes NUL-terminated literal for mps_s_j7 into arena at o.
effect(mmap) fn mps_s_j7(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 2685, 3) in
  (w0) & 0;

/// Writes NUL-terminated literal for mps_s_true into arena at o.
effect(mmap) fn mps_s_true(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 1702195828, 5) in
  (w0) & 0;

/// Writes NUL-terminated literal for mps_s_false into arena at o.
effect(mmap) fn mps_s_false(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 435728179558, 6) in
  (w0) & 0;

/// Writes NUL-terminated literal for mps_s_slash into arena at o.
effect(mmap) fn mps_s_slash(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 47, 2) in
  (w0) & 0;

/// Writes NUL-terminated literal for mps_s_apply into arena at o.
effect(mmap) fn mps_s_apply(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 34177702359543085, 8) in
  (w0) & 0;

/// Writes NUL-terminated literal for mps_s_lck into arena at o.
effect(mmap) fn mps_s_lck(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7165064483208001071, 8) in
  let w1 = mh_sb_u64(b, o + 8, 8243124926671957867, 8) in
  let w2 = mh_sb_u64(b, o + 16, 7306916064555987757, 8) in
  let w3 = mh_sb_u64(b, o + 24, 8103798089319671597, 8) in
  let w4 = mh_sb_u64(b, o + 32, 3343193074437401966, 8) in
  let w5 = mh_sb_u64(b, o + 40, 1801678700, 5) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// Writes NUL-terminated literal for mps_s_src into arena at o.
effect(mmap) fn mps_s_src(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 3343187641640121135, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7633012, 4) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for mps_s_man into arena at o.
effect(mmap) fn mps_s_man(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8315164890018966831, 8) in
  let w1 = mh_sb_u64(b, o + 8, 121424956763764, 7) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for mps_s_mark into arena at o.
effect(mmap) fn mps_s_mark(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7957689491829973295, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7165919078634054757, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8243121572520406373, 8) in
  let w3 = mh_sb_u64(b, o + 24, 32783537688307062, 8) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for mps_s_ab into arena at o.
effect(mmap) fn mps_s_ab(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7308901722408182369, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7305808869231635812, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8534995790118154285, 8) in
  let w3 = mh_sb_u64(b, o + 24, 681061, 4) in
  (w0 + w1 + w2 + w3) & 0;

/// Writes NUL-terminated literal for mps_s_mtxt into arena at o.
effect(mmap) fn mps_s_mtxt(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8083228383996374899, 8) in
  let w1 = mh_sb_u64(b, o + 8, 7234318610140980594, 8) in
  let w2 = mh_sb_u64(b, o + 16, 8011185091964204333, 8) in
  let w3 = mh_sb_u64(b, o + 24, 7165064474618326647, 8) in
  let w4 = mh_sb_u64(b, o + 32, 3273961234287836011, 8) in
  let w5 = mh_sb_u64(b, o + 40, 8102082521373763948, 8) in
  let w6 = mh_sb_u64(b, o + 48, 686444, 4) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0;

/// Writes NUL-terminated literal for mps_s_jab into arena at o.
effect(mmap) fn mps_s_jab(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8026661800422482476, 8) in
  let w1 = mh_sb_u64(b, o + 8, 249685108078, 6) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for mps_s_jap into arena at o.
effect(mmap) fn mps_s_jap(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 2484135899649090092, 8) in
  let w1 = mh_sb_u64(b, o + 8, 58, 2) in
  (w0 + w1) & 0;

/// Writes NUL-terminated literal for mps_s_jlk into arena at o.
effect(mmap) fn mps_s_jlk(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 7234306451255861804, 8) in
  let w1 = mh_sb_u64(b, o + 8, 14882, 3) in
  (w0 + w1) & 0;

/// mesh_heartbeat: mps init pool [effect(mmap)] (ib) -> int.
effect(mmap) fn mps_init_pool(ib:int) -> int =
  let m0 = mps_s_flag(ib, 108032) in
  let m1 = mps_s_st(ib, 108096) in
  let m2 = mps_s_dry(ib, 108160) in
  let m3 = mps_s_croot(ib, 108224) in
  let m4 = mps_s_caps(ib, 108288) in
  let m5 = mps_s_stg(ib, 108352) in
  let m6 = mps_s_bat(ib, 108416) in
  let m7 = mps_s_stat(ib, 108480) in
  let m8 = mps_s_up(ib, 108544) in
  let m9 = mps_s_lv(ib, 108608) in
  let m10 = mps_s_err(ib, 108672) in
  let m11 = mps_s_stok(ib, 108736) in
  let m12 = mps_s_stfail(ib, 108800) in
  let m13 = mps_s_stend(ib, 108864) in
  let m14 = mps_s_j0(ib, 108928) in
  let m15 = mps_s_j1(ib, 108992) in
  let m16 = mps_s_j2(ib, 109056) in
  let m17 = mps_s_j3(ib, 109120) in
  let m18 = mps_s_j4(ib, 109184) in
  let m19 = mps_s_j5(ib, 109248) in
  let m20 = mps_s_j6(ib, 109312) in
  let m21 = mps_s_j7(ib, 109376) in
  let m22 = mps_s_true(ib, 109440) in
  let m23 = mps_s_false(ib, 109504) in
  let m24 = mps_s_slash(ib, 109568) in
  let e0 = mps_s_apply(ib, 128000) in
  let e1 = mps_s_lck(ib, 128064) in
  let e2 = mps_s_src(ib, 128128) in
  let e3 = mps_s_man(ib, 128192) in
  let e4 = mps_s_mark(ib, 128256) in
  let e5 = mps_s_ab(ib, 128320) in
  let e6 = mps_s_mtxt(ib, 128384) in
  let e7 = mps_s_jab(ib, 128448) in
  let e8 = mps_s_jap(ib, 128512) in
  let e9 = mps_s_jlk(ib, 128576) in
  (m0 + m1 + m2 + m3 + m4 + m5 + m6 + m7 + m8 + m9 + m10 + m11 + m12 + m13 + m14 + m15 + m16 + m17 + m18 + m19 + m20 + m21 + m22 + m23 + m24 + e0 + e1 + e2 + e3 + e4 + e5 + e6 + e7 + e8 + e9) & 0;


/// mesh_heartbeat: mps is prefix [effect(mmap)] (ib, o) -> int.
effect(mmap) fn mps_is_prefix(ib:int, o:int) -> int =
  buf_byte(ib, o + 0) == 45 && buf_byte(ib, o + 1) == 45 && buf_byte(ib, o + 2) == 109 && buf_byte(ib, o + 3) == 121 &&
  buf_byte(ib, o + 4) == 118 && buf_byte(ib, o + 5) == 112 && buf_byte(ib, o + 6) == 110 && buf_byte(ib, o + 7) == 45 &&
  buf_byte(ib, o + 8) == 112 && buf_byte(ib, o + 9) == 101 && buf_byte(ib, o + 10) == 110 && buf_byte(ib, o + 11) == 100 &&
  buf_byte(ib, o + 12) == 105 && buf_byte(ib, o + 13) == 110 && buf_byte(ib, o + 14) == 103 && buf_byte(ib, o + 15) == 45 ? 1 : 0;

/// mesh_heartbeat: mps is dot [effect(mmap)] (ib, name_off) -> int.
effect(mmap) fn mps_is_dot(ib:int, name_off:int) -> int =
  let c0 = buf_byte(ib, name_off) in
  let c1 = buf_byte(ib, name_off + 1) in
  let c2 = buf_byte(ib, name_off + 2) in
  (c0 == 46 && c1 == 0) || (c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0;

/// mesh_heartbeat: mps classify status [effect(mmap)] (ib, s_off, slen) -> int.
effect(mmap) fn mps_classify_status(ib:int, s_off:int, slen:int) -> int =
  slen <= 0 ? 0 : (
    let p0 = ict_skip_ws(ib, s_off, s_off + slen) in
    let lim = s_off + slen in
    lim - p0 >= 14 && ict_match_at(ib, p0, 108544, 14) == 1 && (p0 + 14 == lim || buf_byte(ib, p0 + 14) == 10 || buf_byte(ib, p0 + 14) == 13 || buf_byte(ib, p0 + 14) == 32) ? 1 : (
      lim - p0 >= 16 && ict_match_at(ib, p0, 108608, 16) == 1 && (p0 + 16 == lim || buf_byte(ib, p0 + 16) == 10 || buf_byte(ib, p0 + 16) == 13 || buf_byte(ib, p0 + 16) == 32) ? 2 : 0
    )
  );


/// mesh_heartbeat: mps is root path [effect(mmap)] (ib, off) -> int.
effect(mmap) fn mps_is_root_path(ib:int, off:int) -> int =
  buf_byte(ib, off) == 47 && buf_byte(ib, off + 1) == 0 ? 1 : 0;

/// mesh_heartbeat: mps trim nl step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn mps_trim_nl_step(ib:int, i:int) -> int =
  let l = buf_u64(ib, 111312) in
  l <= 0 ? ib : (
    let c = buf_byte(ib, 128640 + l - 1) in
    c == 10 || c == 13 || c == 32 ? (let z1 = buf_set_byte(ib, 128640 + l - 1, 0) in let z2 = buf_set_u64(ib, 111312, l - 1) in ib + ((z1 + z2) & 0)) : ib);

/// Writes NUL-terminated literal for mps_k_entries into arena at o.
effect(mmap) fn mps_k_entries(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8315168227310069026, 8) in
  let w1 = mh_sb_u64(b, o + 8, 34, 2) in
  (w0 + w1) & 0;
/// Writes NUL-terminated literal for mps_k_path into arena at o.
effect(mmap) fn mps_k_path(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 37832024485922, 7) in
  (w0) & 0;
/// Writes NUL-terminated literal for mps_k_brel into arena at o.
effect(mmap) fn mps_k_brel(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 8241420619474887202, 8) in
  let w1 = mh_sb_u64(b, o + 8, 2255973, 4) in
  (w0 + w1) & 0;
/// Writes NUL-terminated literal for mps_k_bytes into arena at o.
effect(mmap) fn mps_k_bytes(b:int, o:int) -> int =
  let w0 = mh_sb_u64(b, o + 0, 9697028791165474, 8) in
  (w0) & 0;

/// mesh_heartbeat: vb match step [effect(mmap)] (vb, i) -> int.
effect(mmap) fn vb_match_step(vb:int, i:int) -> int =
  buf_u64(vb, 10672) == 0 ? vb : (
    let pos = buf_u64(vb, 10680) in
    let koff = buf_u64(vb, 10576) in
    buf_byte(vb, pos + i) == buf_byte(vb, koff + i) ? vb : (let z = buf_set_u64(vb, 10672, 0) in vb + (z & 0)));

/// mesh_heartbeat: vb match [effect(mmap)] (vb, pos, koff, klen) -> int.
effect(mmap) fn vb_match(vb:int, pos:int, koff:int, klen:int) -> int =
  let z0 = buf_set_u64(vb, 10672, 1) in
  let z1 = buf_set_u64(vb, 10680, pos) in
  let z2 = buf_set_u64(vb, 10576, koff) in
  let z3 = iterate(vb_match_step, klen, vb + ((z0 + z1 + z2) & 0)) in
  buf_u64(z3, 10672);

/// mesh_heartbeat: vb skip ws step [effect(mmap)] (vb, i) -> int.
effect(mmap) fn vb_skip_ws_step(vb:int, i:int) -> int =
  let p = buf_u64(vb, 10600) in
  let lim = buf_u64(vb, 10568) in
  p >= lim ? vb : (
    let c = buf_byte(vb, p) in
    c == 32 || c == 9 || c == 10 || c == 13 ? (let z = buf_set_u64(vb, 10600, p + 1) in vb + (z & 0)) : vb);

/// mesh_heartbeat: vb skip ws [effect(mmap)] (vb, pos, lim) -> int.
effect(mmap) fn vb_skip_ws(vb:int, pos:int, lim:int) -> int =
  let z0 = buf_set_u64(vb, 10600, pos) in
  let z1 = buf_set_u64(vb, 10568, lim) in
  let z2 = iterate(vb_skip_ws_step, 128, vb + ((z0 + z1) & 0)) in
  buf_u64(z2, 10600);

/// mesh_heartbeat: vb find key step [effect(mmap)] (vb, i) -> int.
effect(mmap) fn vb_find_key_step(vb:int, i:int) -> int =
  buf_u64(vb, 10592) != 0 ? vb : (
    let p = buf_u64(vb, 10560) in
    let lim = buf_u64(vb, 10568) in
    let klen = buf_u64(vb, 10584) in
    let koff = buf_u64(vb, 10576) in
    p + klen + 1 > lim ? vb : (
      vb_match(vb, p, koff, klen) == 1 ? (
        let p1 = vb_skip_ws(vb, p + klen, lim) in
        p1 < lim && buf_byte(vb, p1) == 58 ? (
          let p2 = vb_skip_ws(vb, p1 + 1, lim) in
          let z1 = buf_set_u64(vb, 10600, p2) in
          let z2 = buf_set_u64(vb, 10592, 1) in
          vb + ((z1 + z2) & 0)
        ) : (let z = mh_wr64(vb, 10560, p + 1) in vb + (z & 0))
      ) : (let z = buf_set_u64(vb, 10560, p + 1) in vb + (z & 0))
    )
  );

/// mesh_heartbeat: vb find key [effect(mmap)] (vb, start, lim, koff, klen) -> int.
effect(mmap) fn vb_find_key(vb:int, start:int, lim:int, koff:int, klen:int) -> int =
  let z0 = buf_set_u64(vb, 10560, start) in
  let z1 = buf_set_u64(vb, 10568, lim) in
  let z2 = buf_set_u64(vb, 10576, koff) in
  let z3 = buf_set_u64(vb, 10584, klen) in
  let z4 = buf_set_u64(vb, 10592, 0) in
  let z5 = iterate(vb_find_key_step, 4096, vb + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  buf_u64(z5, 10592) == 1 ? buf_u64(z5, 10600) : -1;

/// mesh_heartbeat: vb copy str step [effect(mmap)] (vb, i) -> int.
effect(mmap) fn vb_copy_str_step(vb:int, i:int) -> int =
  buf_u64(vb, 10624) != 0 ? vb : (
    let p = buf_u64(vb, 10600) in
    let lim = buf_u64(vb, 10568) in
    let dst = buf_u64(vb, 10616) in
    let n = buf_u64(vb, 10608) in
    p >= lim ? (let z = mh_wr64(vb, 10624, 1) in vb + (z & 0)) : (
      let c = buf_byte(vb, p) in
      c == 34 ? (let z = buf_set_u64(vb, 10624, 1) in vb + (z & 0)) : (
        let z1 = mh_sb(vb, dst + n, c) in
        let z2 = buf_set_u64(vb, 10608, n + 1) in
        let z3 = buf_set_u64(vb, 10600, p + 1) in
        vb + ((z1 + z2 + z3) & 0)
      )
    )
  );

/// mesh_heartbeat: vb get str [effect(mmap)] (vb, start, lim, koff, klen, dst) -> int.
effect(mmap) fn vb_get_str(vb:int, start:int, lim:int, koff:int, klen:int, dst:int) -> int =
  let vp = vb_find_key(vb, start, lim, koff, klen) in
  vp < 0 || vp >= lim || buf_byte(vb, vp) != 34 ? -1 : (
    let z0 = buf_set_u64(vb, 10600, vp + 1) in
    let z1 = buf_set_u64(vb, 10568, lim) in
    let z2 = buf_set_u64(vb, 10616, dst) in
    let z3 = buf_set_u64(vb, 10608, 0) in
    let z4 = buf_set_u64(vb, 10624, 0) in
    let z5 = iterate(vb_copy_str_step, 480, vb + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    let n = buf_u64(z5, 10608) in
    let z6 = buf_set_byte(z5, dst + n, 0) in
    buf_u64(z5, 10624) == 1 && n > 0 ? n + (z6 & 0) : -1
  );

/// mesh_heartbeat: vb parse uint step [effect(mmap)] (vb, i) -> int.
effect(mmap) fn vb_parse_uint_step(vb:int, i:int) -> int =
  buf_u64(vb, 10624) != 0 ? vb : (
    let p = buf_u64(vb, 10600) in
    let lim = buf_u64(vb, 10568) in
    p >= lim ? (let z = mh_wr64(vb, 10624, 1) in vb + (z & 0)) : (
      let c = buf_byte(vb, p) in
      c >= 48 && c <= 57 ? (
        let z1 = buf_set_u64(vb, 10648, buf_u64(vb, 10648) * 10 + (c - 48)) in
        let z2 = buf_set_u64(vb, 10600, p + 1) in
        let z3 = buf_set_u64(vb, 10656, 1) in
        vb + ((z1 + z2 + z3) & 0)
      ) : (let z = buf_set_u64(vb, 10624, 1) in vb + (z & 0))
    )
  );

/// mesh_heartbeat: vb get uint [effect(mmap)] (vb, start, lim, koff, klen) -> int.
effect(mmap) fn vb_get_uint(vb:int, start:int, lim:int, koff:int, klen:int) -> int =
  let vp = vb_find_key(vb, start, lim, koff, klen) in
  vp < 0 || vp >= lim ? -1 : (
    let z0 = buf_set_u64(vb, 10600, vp) in
    let z1 = buf_set_u64(vb, 10568, lim) in
    let z2 = buf_set_u64(vb, 10648, 0) in
    let z3 = buf_set_u64(vb, 10656, 0) in
    let z4 = buf_set_u64(vb, 10624, 0) in
    let z5 = iterate(vb_parse_uint_step, 20, vb + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    buf_u64(z5, 10656) == 1 ? buf_u64(z5, 10648) : -1
  );

/// mesh_heartbeat: vb find close step [effect(mmap)] (vb, i) -> int.
effect(mmap) fn vb_find_close_step(vb:int, i:int) -> int =
  buf_u64(vb, 10592) != 0 ? vb : (
    let p = buf_u64(vb, 10560) in
    let lim = buf_u64(vb, 10568) in
    p >= lim ? vb : (
      let c = buf_byte(vb, p) in
      c == 125 ? (
        let z1 = buf_set_u64(vb, 10528, p) in
        let z2 = buf_set_u64(vb, 10592, 1) in
        vb + ((z1 + z2) & 0)
      ) : (let z = buf_set_u64(vb, 10560, p + 1) in vb + (z & 0))
    )
  );

/// mesh_heartbeat: vb copy batch step [effect(mmap)] (vb, i) -> int.
effect(mmap) fn vb_copy_batch_step(vb:int, i:int) -> int =
  buf_u64(vb, 10624) != 0 ? vb : (
    let src = buf_u64(vb, 10680) in
    let dst = buf_u64(vb, 10616) in
    let n = buf_u64(vb, 10608) in
    let c = buf_byte(vb, src + n) in
    c == 0 ? (let z1 = buf_set_byte(vb, dst + n, 0) in let z2 = mh_wr64(vb, 10624, 1) in vb + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(vb, dst + n, c) in let z2 = buf_set_u64(vb, 10608, n + 1) in vb + ((z1 + z2) & 0)));

/// mesh_heartbeat: vb copy from ib [effect(mmap)] (vb, ib, ib_off, vb_dst, max_len) -> int.
effect(mmap) fn vb_copy_from_ib(vb:int, ib:int, ib_off:int, vb_dst:int, max_len:int) -> int =
  let z0 = buf_set_u64(vb, 10680, ib + ib_off - vb) in
  let z1 = buf_set_u64(vb, 10616, vb_dst) in
  let z2 = buf_set_u64(vb, 10608, 0) in
  let z3 = buf_set_u64(vb, 10624, 0) in
  let z4 = iterate(vb_copy_batch_step, max_len, vb + ((z0 + z1 + z2 + z3) & 0)) in
  buf_u64(z4, 10608);

/// mesh_heartbeat: vb copy local [effect(mmap)] (vb, src, dst, max_len) -> int.
effect(mmap) fn vb_copy_local(vb:int, src:int, dst:int, max_len:int) -> int =
  let z0 = buf_set_u64(vb, 10680, src) in
  let z1 = buf_set_u64(vb, 10616, dst) in
  let z2 = buf_set_u64(vb, 10608, 0) in
  let z3 = buf_set_u64(vb, 10624, 0) in
  let z4 = iterate(vb_copy_batch_step, max_len, vb + ((z0 + z1 + z2 + z3) & 0)) in
  buf_u64(z4, 10608);

/// mesh_heartbeat: vb verify entry [effect(mmap, lstat)] (vb, obj_s, obj_e) -> int.
effect(mmap, lstat) fn vb_verify_entry(vb:int, obj_s:int, obj_e:int) -> int =
  let slen = vb_get_str(vb, obj_s, obj_e, 8256, 6, 8448) in
  let rlen = vb_get_str(vb, obj_s, obj_e, 8320, 11, 8960) in
  let exp = vb_get_uint(vb, obj_s, obj_e, 8384, 7) in
  slen <= 0 || rlen <= 0 || exp <= 0 ? 0 : (
    let blen = buf_u64(vb, 10640) in
    let l0 = vb_copy_local(vb, 10752, 9472, 240) in
    let zsl = buf_set_byte(vb, 9472 + l0, 47) in
    let l1 = vb_copy_local(vb, 8960, 9472 + l0 + 1, 240) in
    let lr1 = sys_lstat(vb + 8448, vb + 9984) in
    let lr2 = sys_lstat(vb + 9472, vb + 10240) in
    lr1 != 0 || lr2 != 0 ? 0 + ((blen + zsl + l1) & 0) : (
      let s_dev = buf_u64(vb, 9984) in
      let s_ino = buf_u64(vb, 9992) in
      let s_sz = buf_u64(vb, 10032) in
      let l_dev = buf_u64(vb, 10240) in
      let l_ino = buf_u64(vb, 10248) in
      let l_sz = buf_u64(vb, 10288) in
      (s_dev == l_dev && s_ino == l_ino && s_sz == l_sz && s_sz == exp) ? 1 + ((blen + zsl + l1) & 0) : 0 + ((blen + zsl + l1) & 0)
    )
  );

/// mesh_heartbeat: vb entry loop step [effect(mmap, lstat)] (vb, i) -> int.
effect(mmap, lstat) fn vb_entry_loop_step(vb:int, i:int) -> int =
  buf_u64(vb, 10536) == 0 ? vb : (
    let p = buf_u64(vb, 10504) in
    let lim = buf_u64(vb, 10512) in
    p >= lim ? vb : (
      let p1 = vb_skip_ws(vb, p, lim) in
      p1 >= lim || buf_byte(vb, p1) == 93 ? (let z = mh_wr64(vb, 10504, lim) in vb + (z & 0)) : (
        buf_byte(vb, p1) == 44 ? (let z = mh_wr64(vb, 10504, p1 + 1) in vb + (z & 0)) : (
          buf_byte(vb, p1) != 123 ? (let z = mh_wr64(vb, 10536, 0) in vb + (z & 0)) : (
            let z0 = buf_set_u64(vb, 10560, p1 + 1) in
            let z1 = buf_set_u64(vb, 10568, lim) in
            let z2 = buf_set_u64(vb, 10592, 0) in
            let z3 = iterate(vb_find_close_step, 1024, vb + ((z0 + z1 + z2) & 0)) in
            buf_u64(z3, 10592) == 0 ? (let z = mh_wr64(z3, 10536, 0) in z3 + (z & 0)) : (
              let obj_e = buf_u64(z3, 10528) in
              let ok = vb_verify_entry(z3, p1 + 1, obj_e) in
              ok == 0 ? (let z = buf_set_u64(z3, 10536, 0) in z3 + (z & 0)) : (
                let zc = buf_set_u64(z3, 10544, buf_u64(z3, 10544) + 1) in
                let zn = buf_set_u64(z3, 10504, obj_e + 1) in
                z3 + ((zc + zn) & 0)
              )
            )
          )
        )
      )
    )
  );

/// mesh_heartbeat: mps verify batch [effect(mmap, openat, read, close, lstat)] (ib, blen) -> int.
effect(mmap, openat, read, close, lstat) fn mps_verify_batch(ib:int, blen:int) -> int =
  let vb = sys_mmap_rw(16384) in
  let k0 = mps_k_entries(vb, 8192) in
  let k1 = mps_k_path(vb, 8256) in
  let k2 = mps_k_brel(vb, 8320) in
  let k3 = mps_k_bytes(vb, 8384) in
  let zbl = vb_copy_from_ib(vb, ib, 128640, 10752, 240) in
  let z_bnul = buf_set_byte(vb, 10752 + blen, 0) in
  let z_bl = buf_set_u64(vb, 10640, blen + (z_bnul & 0)) in
  let fd = sys_openat(-100, ib + 128640, 131072, 0) in
  fd < 0 ? 0 + ((k0 + k1 + k2 + k3 + zbl + z_bl) & 0) : (
    let mlen = sys_read(fd, vb, 8191) in
    let zc = sys_close(fd) in
    mlen <= 0 ? 0 + ((k0 + k1 + k2 + k3 + zbl + z_bl + zc) & 0) : (
      let zn = buf_set_byte(vb, mlen, 0) in
      let ep = vb_find_key(vb, 0, mlen, 8192, 9) in
      ep < 0 || ep >= mlen || buf_byte(vb, ep) != 91 ? 0 + ((k0 + k1 + k2 + k3 + zbl + z_bl + zc + zn) & 0) : (
        let z0 = buf_set_u64(vb, 10504, ep + 1) in
        let z1 = buf_set_u64(vb, 10512, mlen) in
        let z2 = buf_set_u64(vb, 10536, 1) in
        let z3 = buf_set_u64(vb, 10544, 0) in
        let z4 = iterate(vb_entry_loop_step, 32, vb + ((z0 + z1 + z2 + z3) & 0)) in
        let ok = buf_u64(z4, 10536) in
        let cnt = buf_u64(z4, 10544) in
        (ok == 1 && cnt > 0) ? 1 + ((k0 + k1 + k2 + k3 + zbl + z_bl + zc + zn) & 0) : 0 + ((k0 + k1 + k2 + k3 + zbl + z_bl + zc + zn) & 0)
      )
    )
  );

// Verify source.txt -> <batch>/manifest.json exists & non-empty, then write marker (0644) + atomic status (0644).
/// mesh_heartbeat: mps try abandon capsule [effect(lstat, mmap, openat, read, write, close)] (ib, name_off) -> int.
effect(lstat, mmap, openat, read, write, close) fn mps_try_abandon_capsule(ib:int, name_off:int) -> int =
  buf_u64(ib, 111288) != 0 ? 0 : (
    let l0 = ict_copy_cstr(ib, 109888, 129152, 240) in
    let l1 = ict_copy_cstr(ib, 109568, 129152 + l0, 8) in
    let l2 = ict_copy_cstr(ib, name_off, 129152 + l0 + l1, 200) in
    let base_len = l0 + l1 + l2 in
    let ls = ict_copy_cstr(ib, 128128, 129152 + base_len, 16) in
    let slen = ict_read_file(ib, 129152, 128640, 240) in
    slen <= 0 ? 0 : (
      let ztl = buf_set_u64(ib, 111312, slen) in
      let ztr = iterate(mps_trim_nl_step, 8, ib + (ztl & 0)) in
      let blen = buf_u64(ztr, 111312) in
      blen <= 0 ? 0 : (
        let z_nul = buf_set_byte(ib, 128640 + blen, 0) in
        let lm = ict_copy_cstr(ib, 128192, 128640 + blen, 24) in
        let vok = mps_verify_batch(ib, blen) in
        vok == 0 ? 0 + ((z_nul + lm) & 0) : (
          let lmk = ict_copy_cstr(ib, 128256, 129152 + base_len, 40) in
          let mtxt_len = mh_cstr_len(ib, 128384, 64) in
          let wm = ict_write_atomic(ib, 129152, 128384, mtxt_len) in
          let lst = ict_copy_cstr(ib, 108480, 129152 + base_len, 16) in
          let st_len = mh_cstr_len(ib, 128320, 64) in
          let ws = wm == 0 ? ict_write_atomic(ib, 129152, 128320, st_len) : -1 in
          ws == 0 ? (let za = buf_set_u64(ib, 111288, 1) in 1 + ((ls + lm + lmk + lst + za) & 0)) : 0
        )
      )
    )
  );

/// mesh_heartbeat: mps check capsule status [effect(lstat, mmap, openat, read, write, close)] (ib, name_off) -> int.
effect(lstat, mmap, openat, read, write, close) fn mps_check_capsule_status(ib:int, name_off:int) -> int =
  let l0 = ict_copy_cstr(ib, 109888, 110144, 240) in
  let l1 = ict_copy_cstr(ib, 109568, 110144 + l0, 8) in
  let l2 = ict_copy_cstr(ib, name_off, 110144 + l0 + l1, 200) in
  let l3 = ict_copy_cstr(ib, 108480, 110144 + l0 + l1 + l2, 16) in
  let slen = ict_read_file(ib, 110144, 110656, 256) in
  let cls = mps_classify_status(ib, 110656, slen) in
  let z_up = cls == 1 ? mh_wr64(ib, 111240, buf_u64(ib, 111240) + 1) : 0 in
  let z_lv = cls == 2 ? mh_wr64(ib, 111248, buf_u64(ib, 111248) + 1) : 0 in
  let z_ab = (buf_u64(ib, 111280) == 1 && (cls == 1 || cls == 2)) ? mps_try_abandon_capsule(ib, name_off) : 0 in
  (l3 + z_up + z_lv + z_ab) & 0;

/// mesh_heartbeat: mps gd entry step [effect(lstat, mmap, openat, read, write, close)] (ib, i) -> int.
effect(lstat, mmap, openat, read, write, close) fn mps_gd_entry_step(ib:int, i:int) -> int =
  let pos = buf_u64(ib, 111216) in
  let nr = buf_u64(ib, 111208) in
  pos >= nr ? ib : (
    let base = 111616 + pos in
    let reclen = buf_byte(ib, base + 16) | (buf_byte(ib, base + 17) << 8) in
    reclen <= 0 ? (let z = buf_set_u64(ib, 111216, nr) in ib + (z & 0)) : (
      let dtype = buf_byte(ib, base + 18) in
      let name_off = base + 19 in
      let z_next = buf_set_u64(ib, 111216, pos + reclen) in
      mps_is_dot(ib, name_off) == 1 ? ib + (z_next & 0) : (
        let mode = buf_u64(ib, 111272) in
        mode == 0 ? (
          let z = buf_set_u64(ib, 111256, buf_u64(ib, 111256) + 1) in
          ib + ((z + z_next) & 0)
        ) : (
          mode == 2 ? (
            let z = (dtype == 4 || dtype == 0) ? mh_wr64(ib, 111264, buf_u64(ib, 111264) + 1) : 0 in
            ib + ((z + z_next) & 0)
          ) : (
            dtype == 4 || dtype == 0 ? (
              let zt = buf_set_u64(ib, 111232, buf_u64(ib, 111232) + 1) in
              let zc = mps_check_capsule_status(ib, name_off) in
              ib + ((zt + zc + z_next) & 0)
            ) : ib + (z_next & 0)
          )
        )
      )
    )
  );

/// mesh_heartbeat: mps gd batch step [effect(lstat, getdents64, openat, read, close, mmap)] (ib, i) -> int.
effect(lstat, getdents64, openat, read, close, mmap) fn mps_gd_batch_step(ib:int, i:int) -> int =
  let done = buf_u64(ib, 111224) in
  done != 0 ? ib : (
    let fd = buf_u64(ib, 111200) in
    let nr = sys_getdents64(fd, ib + 111616, 16384) in
    nr <= 0 ? (let z = buf_set_u64(ib, 111224, 1) in ib + (z & 0)) : (
      let z0 = buf_set_u64(ib, 111208, nr) in
      let z1 = buf_set_u64(ib, 111216, 0) in
      let z2 = iterate(mps_gd_entry_step, 512, ib + ((z0 + z1) & 0)) in
      z2
    )
  );

// O_RDONLY|O_DIRECTORY|O_NOFOLLOW = 0x30000 = 196608
/// mesh_heartbeat: mps scan dir [effect(lstat, getdents64, openat, read, close, mmap)] (ib, dir_off, mode) -> int.
effect(lstat, getdents64, openat, read, close, mmap) fn mps_scan_dir(ib:int, dir_off:int, mode:int) -> int =
  let z_cp = ict_copy_cstr(ib, dir_off, 109888, 240) in
  let fd = sys_openat(-100, ib + 109888, 196608, 0) in
  fd < 0 ? 0 + (z_cp & 0) : (
    let z0 = buf_set_u64(ib, 111200, fd) in
    let z1 = buf_set_u64(ib, 111224, 0) in
    let z2 = buf_set_u64(ib, 111272, mode) in
    let z3 = iterate(mps_gd_batch_step, 64, ib + ((z0 + z1 + z2) & 0)) in
    let zc = sys_close(fd) in
    (z_cp + zc + z3) & 0
  );

/// mesh_heartbeat: mps err64 [effect(mmap)] (ib) -> int.
effect(mmap) fn mps_err64(ib:int) -> int =
  let el = mh_cstr_len(ib, 108672, 64) in
  let w = sys_write(2, ib + 108672, el) in
  64 + (w & 0);

/// mesh_heartbeat: mps parse cli step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn mps_parse_cli_step(ib:int, i:int) -> int =
  let bad = buf_u64(ib, 111184) in
  bad != 0 ? ib : (
    let aidx = buf_u64(ib, 111192) in
    let argc = cli_argc() in
    aidx >= argc ? ib : (
      let alen = ict_copy_argv(ib, aidx, 2816, 240) in
      alen <= 0 || alen >= 239 ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) : (
        mh_cstr_eq(ib, 2816, 108160, 64) == 1 ? (
          buf_u64(ib, 111168) == 1 ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) :
          (let z1 = mh_wr64(ib, 111168, 1) in let z2 = mh_wr64(ib, 111192, aidx + 1) in ib + ((z1 + z2) & 0))
        ) : (
          mh_cstr_eq(ib, 2816, 108224, 64) == 1 ? (
            buf_u64(ib, 111176) == 1 || aidx + 1 >= argc ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) : (
              let vl = ict_copy_argv(ib, aidx + 1, 109632, 200) in
              vl <= 0 || vl >= 199 ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) :
              (let z1 = mh_wr64(ib, 111176, 1) in let z2 = mh_wr64(ib, 111192, aidx + 2) in ib + ((z1 + z2) & 0))
            )
          ) : (
            mh_cstr_eq(ib, 2816, 128000, 64) == 1 ? (
              buf_u64(ib, 111280) == 1 ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) :
              (let z1 = buf_set_u64(ib, 111280, 1) in let z2 = buf_set_u64(ib, 111192, aidx + 1) in ib + ((z1 + z2) & 0))
            ) : (let z = buf_set_u64(ib, 111184, 1) in ib + (z & 0))
          )
        )
      )
    )
  );

/// mesh_heartbeat: mps build path [effect(mmap)] (ib, has_root, suffix_off, dst) -> int.
effect(mmap) fn mps_build_path(ib:int, has_root:int, suffix_off:int, dst:int) -> int =
  has_root == 1 ? ict_cat2(ib, 109632, suffix_off, dst) : ict_copy_cstr(ib, suffix_off, dst, 240);

/// mesh_heartbeat: mps run locked [effect(lstat, getdents64, openat, read, write, close, mmap)] (ib, hr, dry, app, lkd) -> int.
effect(lstat, getdents64, openat, read, write, close, mmap) fn mps_run_locked(ib:int, hr:int, dry:int, app:int, lkd:int) -> int =
  let lp0 = mps_build_path(ib, hr, 108288, 110144) in
  let s0 = lkd == 1 ? 0 : mps_scan_dir(ib, 110144, 1) in
  let lp1 = mps_build_path(ib, hr, 108352, 110144) in
  let s1 = lkd == 1 ? 0 : mps_scan_dir(ib, 110144, 0) in
  let lp2 = mps_build_path(ib, hr, 108416, 110144) in
  let s2 = lkd == 1 ? 0 : mps_scan_dir(ib, 110144, 2) in
  let zr = buf_set_u64(ib, 3240, 0) in
  let j0 = ict_out_cstr(ib, 108928) in
  let j1 = ict_out_uint(ib, buf_u64(ib, 111264)) in
  let j2 = ict_out_cstr(ib, 108992) in
  let j3 = ict_out_uint(ib, buf_u64(ib, 111232)) in
  let j4 = ict_out_cstr(ib, 109056) in
  let j5 = ict_out_cstr(ib, app == 1 ? 109504 : ((dry == 1 || hr == 1) ? 109440 : 109504)) in
  let j6 = ict_out_cstr(ib, 109120) in
  let j7 = ict_out_uint(ib, buf_u64(ib, 111248)) in
  let j8 = ict_out_cstr(ib, 109184) in
  let j9 = ict_out_cstr(ib, 109248) in
  let j10 = ict_out_uint(ib, buf_u64(ib, 111256)) in
  let j11 = ict_out_cstr(ib, 109312) in
  let j12 = ict_out_uint(ib, buf_u64(ib, 111240)) in
  let ja0 = app == 1 ? ict_out_cstr(ib, 128448) : 0 in
  let ja1 = app == 1 ? ict_out_uint(ib, buf_u64(ib, 111288)) : 0 in
  let ja2 = app == 1 ? ict_out_cstr(ib, 128512) : 0 in
  let ja3 = app == 1 ? ict_out_cstr(ib, 109440) : 0 in
  let ja4 = app == 1 ? ict_out_cstr(ib, 128576) : 0 in
  let ja5 = app == 1 ? ict_out_cstr(ib, lkd == 1 ? 109440 : 109504) : 0 in
  let j13 = ict_out_cstr(ib, 109376) in
  let jlen = buf_u64(ib, 3240) in
  let wo = sys_write(1, ib + 102400, jlen) in
  0 + ((lp0 + s0 + lp1 + s1 + lp2 + s2 + zr + j0 + j1 + j2 + j3 + j4 + j5 + j6 + j7 + j8 + j9 + j10 + j11 + j12 + ja0 + ja1 + ja2 + ja3 + ja4 + ja5 + j13 + wo) & 0);

/// mesh_heartbeat: mps run [effect(lstat, getdents64, openat, read, write, close, mmap)] (ib) -> int.
effect(lstat, getdents64, openat, read, write, close, mmap) fn mps_run(ib:int) -> int =
  let z0 = buf_set_u64(ib, 111168, 0) in
  let z1 = buf_set_u64(ib, 111176, 0) in
  let z2 = buf_set_u64(ib, 111184, 0) in
  let z3 = buf_set_u64(ib, 111192, 2) in
  let z4 = buf_set_u64(ib, 111232, 0) in
  let z5 = buf_set_u64(ib, 111240, 0) in
  let z6 = buf_set_u64(ib, 111248, 0) in
  let z7 = buf_set_u64(ib, 111256, 0) in
  let z8 = buf_set_u64(ib, 111264, 0) in
  let za = buf_set_u64(ib, 111280, 0) in
  let zb = buf_set_u64(ib, 111288, 0) in
  let zc = buf_set_u64(ib, 111296, 0) in
  let z9 = iterate(mps_parse_cli_step, 16, ib + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + za + zb + zc) & 0)) in
  let bad = buf_u64(z9, 111184) in
  let hr = buf_u64(z9, 111176) in
  let dry = buf_u64(z9, 111168) in
  let app = buf_u64(z9, 111280) in
  (bad != 0) || (app == 1 && (hr == 0 || dry == 1 || mps_is_root_path(z9, 109632) == 1)) ? mps_err64(z9) : (
    app == 0 ? mps_run_locked(z9, hr, dry, 0, 0) : (
      let ll = mps_build_path(z9, hr, 128064, 110144) in
      // O_RDWR|O_CREAT|O_NOFOLLOW = 0x20042 = 131138
      let lfd = sys_openat(-100, z9 + 110144, 131138, 420) in
      lfd < 0 ? 2 + (ll & 0) : (
        let fl = sys_flock(lfd, 6) in
        fl < 0 ? (
          let rc = mps_run_locked(z9, hr, dry, 1, 1) in
          let zcl = sys_close(lfd) in
          rc + ((ll + zcl) & 0)
        ) : (
          let rc = mps_run_locked(z9, hr, dry, 1, 0) in
          let ul = sys_flock(lfd, 8) in
          let zcl = sys_close(lfd) in
          rc + ((ll + ul + zcl) & 0)
        )
      )
    )
  );

/// mesh_heartbeat: mps selftest [effect(mmap, write)] (ib) -> int.
effect(mmap, write) fn mps_selftest(ib:int) -> int =
  let ok1 = mps_classify_status(ib, 108544, 14) == 1 ? 1 : 0 in
  let ok2 = mps_classify_status(ib, 108608, 16) == 2 ? 1 : 0 in
  let ok3 = mps_classify_status(ib, 108032, 10) == 0 ? 1 : 0 in
  let ok4 = mps_is_prefix(ib, 108032) == 1 && mps_is_prefix(ib, 108160) == 0 ? 1 : 0 in
  let zdot0 = buf_set_byte(ib, 110656, 46) in
  let zdot1 = buf_set_byte(ib, 110657, 46) in
  let zdot2 = buf_set_byte(ib, 110658, 0) in
  let ok5 = mps_is_dot(ib, 110656) == 1 && mps_is_dot(ib, 108544) == 0 ? 1 : 0 in
  let ok = ok1 + ok2 + ok3 + ok4 + ok5 in
  ok == 5 ? (
    let l = mh_cstr_len(ib, 108736, 64) in
    let w = sys_write(1, ib + 108736, l) in
    0 + ((zdot0 + zdot1 + zdot2 + w) & 0)
  ) : (
    let l1 = mh_cstr_len(ib, 108800, 64) in
    let w1 = sys_write(1, ib + 108800, l1) in
    let zr = buf_set_u64(ib, 3240, 0) in
    let zu = ict_out_uint(ib, ok) in
    let w2 = sys_write(1, ib + 102400, buf_u64(ib, 3240)) in
    let l3 = mh_cstr_len(ib, 108864, 64) in
    let w3 = sys_write(1, ib + 108864, l3) in
    1 + ((zdot0 + zdot1 + zdot2 + w1 + zr + zu + w2 + w3) & 0)
  );



// === --disk-pressure-preflight (read-only zero-libc preflight for server-storage-gc-disk-pressure.timer) ===
/// mesh_heartbeat: dpp cli s0 [effect(mmap)] (ib) -> int.
effect(mmap) fn dpp_cli_s0(ib:int) -> int =
  let w0 = buf_set_u64(ib, 130688, 8083235049633492269) in
  let w8 = buf_set_u64(ib, 130696, 3271146553128215922) in
  let w16 = buf_set_u64(ib, 130704, 7523097616841011824) in
  let w24 = buf_set_byte(ib, 130712, 116) in
  let w25 = buf_set_byte(ib, 130713, 0) in
  (w0 + w8 + w16 + w24 + w25) & 0;
/// mesh_heartbeat: dpp cli s1 [effect(mmap)] (ib) -> int.
effect(mmap) fn dpp_cli_s1(ib:int) -> int =
  let w0 = buf_set_u64(ib, 130752, 8083235049633492269) in
  let w8 = buf_set_u64(ib, 130760, 3271146553128215922) in
  let w16 = buf_set_u64(ib, 130768, 7523097616841011824) in
  let w24 = buf_set_u64(ib, 130776, 7310580710873705844) in
  let w32 = buf_set_byte(ib, 130784, 115) in
  let w33 = buf_set_byte(ib, 130785, 116) in
  let w34 = buf_set_byte(ib, 130786, 0) in
  (w0 + w8 + w16 + w24 + w32 + w33 + w34) & 0;
/// mesh_heartbeat: dpp cli s2 [effect(mmap)] (ib) -> int.
effect(mmap) fn dpp_cli_s2(ib:int) -> int =
  let w0 = buf_set_u64(ib, 130816, 8462876649416043821) in
  let w8 = buf_set_byte(ib, 130824, 110) in
  let w9 = buf_set_byte(ib, 130825, 0) in
  (w0 + w8 + w9) & 0;
/// mesh_heartbeat: dpp cli s3 [effect(mmap)] (ib) -> int.
effect(mmap) fn dpp_cli_s3(ib:int) -> int =
  let w0 = buf_set_u64(ib, 130848, 3272818841408974125) in
  let w8 = buf_set_byte(ib, 130856, 114) in
  let w9 = buf_set_byte(ib, 130857, 111) in
  let w10 = buf_set_byte(ib, 130858, 111) in
  let w11 = buf_set_byte(ib, 130859, 116) in
  let w12 = buf_set_byte(ib, 130860, 0) in
  (w0 + w8 + w9 + w10 + w11 + w12) & 0;
/// mesh_heartbeat: dpp cli err [effect(mmap)] (ib) -> int.
effect(mmap) fn dpp_cli_err(ib:int) -> int =
  let w0 = buf_set_u64(ib, 130880, 7575118836407628389) in
  let w8 = buf_set_u64(ib, 130888, 3251709334914168430) in
  let w16 = buf_set_u64(ib, 130896, 8246140857236415533) in
  let w24 = buf_set_u64(ib, 130904, 8083228448471085925) in
  let w32 = buf_set_u64(ib, 130912, 8388068008465425778) in
  let w40 = buf_set_u64(ib, 130920, 7954884667833999648) in
  let w48 = buf_set_byte(ib, 130928, 116) in
  let w49 = buf_set_byte(ib, 130929, 115) in
  let w50 = buf_set_byte(ib, 130930, 10) in
  let w51 = buf_set_byte(ib, 130931, 0) in
  (w0 + w8 + w16 + w24 + w32 + w40 + w48 + w49 + w50 + w51) & 0;

/// mesh_heartbeat: dpp init cli [effect(mmap)] (ib) -> int.
effect(mmap) fn dpp_init_cli(ib:int) -> int =
  let c0 = dpp_cli_s0(ib) in
  let c1 = dpp_cli_s1(ib) in
  let c2 = dpp_cli_s2(ib) in
  let c3 = dpp_cli_s3(ib) in
  let c4 = dpp_cli_err(ib) in
  (c0 + c1 + c2 + c3 + c4) & 0;

/// mesh_heartbeat: dpp is prefix [effect(mmap)] (ib, o) -> int.
effect(mmap) fn dpp_is_prefix(ib:int, o:int) -> int =
  buf_byte(ib, o + 0) == 45 && buf_byte(ib, o + 1) == 45 && buf_byte(ib, o + 2) == 100 && buf_byte(ib, o + 3) == 105 &&
  buf_byte(ib, o + 4) == 115 && buf_byte(ib, o + 5) == 107 && buf_byte(ib, o + 6) == 45 && buf_byte(ib, o + 7) == 112 &&
  buf_byte(ib, o + 8) == 114 && buf_byte(ib, o + 9) == 101 && buf_byte(ib, o + 10) == 115 && buf_byte(ib, o + 11) == 115 &&
  buf_byte(ib, o + 12) == 117 && buf_byte(ib, o + 13) == 114 && buf_byte(ib, o + 14) == 101 && buf_byte(ib, o + 15) == 45 ? 1 : 0;

/// mesh_heartbeat: dpp err64 [effect(mmap, write)] (ib) -> int.
effect(mmap, write) fn dpp_err64(ib:int) -> int =
  let l = mh_cstr_len(ib, 130880, 64) in
  let w = sys_write(2, ib + 130880, l) in
  64 + (w & 0);

/// mesh_heartbeat: dpp dotdot step [effect(mmap)] (ib, i) -> int.
effect(mmap) fn dpp_dotdot_step(ib:int, i:int) -> int =
  let found = buf_u64(ib, 2288) in
  found != 0 ? ib : (
    let o = buf_u64(ib, 2280) in
    let len = buf_u64(ib, 2296) in
    i + 1 >= len ? ib : (
      let c0 = buf_byte(ib, o + i) in
      let c1 = buf_byte(ib, o + i + 1) in
      (c0 == 46 && c1 == 46) ? (let z = buf_set_u64(ib, 2288, 1) in ib + (z & 0)) : ib
    )
  );

/// mesh_heartbeat: dpp has dotdot [effect(mmap)] (ib, o) -> int.
effect(mmap) fn dpp_has_dotdot(ib:int, o:int) -> int =
  let len = mh_cstr_len(ib, o, 240) in
  len == 0 ? 1 : (
    (len == 1 && buf_byte(ib, o) == 47) ? 1 : (
      let z0 = buf_set_u64(ib, 2280, o) in
      let z1 = buf_set_u64(ib, 2288, 0) in
      let z2 = buf_set_u64(ib, 2296, len) in
      let z3 = iterate(dpp_dotdot_step, 240, ib + ((z0 + z1 + z2) & 0)) in
      buf_u64(ib, 2288) + (z3 & 0)
    )
  );

/// mesh_heartbeat: dpp str 0 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_0(db:int) -> int =
  let w0 = buf_set_u64(db, 0, 8243121340625743663) in
  let w8 = buf_set_u64(db, 8, 8245937480771200374) in
  let w16 = buf_set_u64(db, 16, 8083789150947731297) in
  let w24 = buf_set_u64(db, 24, 7023696192754773103) in
  let w32 = buf_set_byte(db, 32, 109) in
  let w33 = buf_set_byte(db, 33, 108) in
  let w34 = buf_set_byte(db, 34, 0) in
  (w0 + w8 + w16 + w24 + w32 + w33 + w34) & 0;

/// mesh_heartbeat: dpp str 1 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_1(db:int) -> int =
  let w0 = buf_set_u64(db, 64, 7091318039309809199) in
  let w8 = buf_set_u64(db, 72, 3274791438451569455) in
  let w16 = buf_set_u64(db, 80, 3271134372583928947) in
  let w24 = buf_set_u64(db, 88, 3272836450704384871) in
  let w32 = buf_set_u64(db, 96, 7310034283893453424) in
  let w40 = buf_set_u64(db, 104, 7813589722905666349) in
  let w48 = buf_set_u64(db, 112, 7957705966469932396) in
  let w56 = buf_set_byte(db, 120, 0) in
  (w0 + w8 + w16 + w24 + w32 + w40 + w48 + w56) & 0;

/// mesh_heartbeat: dpp str 2 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_2(db:int) -> int =
  let w0 = buf_set_u64(db, 160, 7091318039309809199) in
  let w8 = buf_set_u64(db, 168, 3274791438451569455) in
  let w16 = buf_set_u64(db, 176, 3271134372583928947) in
  let w24 = buf_set_u64(db, 184, 8316866959936283495) in
  let w32 = buf_set_u64(db, 192, 7809649867648885104) in
  let w40 = buf_set_byte(db, 200, 118) in
  let w41 = buf_set_byte(db, 201, 97) in
  let w42 = buf_set_byte(db, 202, 103) in
  let w43 = buf_set_byte(db, 203, 101) in
  let w44 = buf_set_byte(db, 204, 0) in
  (w0 + w8 + w16 + w24 + w32 + w40 + w41 + w42 + w43 + w44) & 0;

/// mesh_heartbeat: dpp str 3 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_3(db:int) -> int =
  let w0 = buf_set_u64(db, 224, 7091318039309809199) in
  let w8 = buf_set_u64(db, 232, 3274791438451569455) in
  let w16 = buf_set_u64(db, 240, 3271134372583928947) in
  let w24 = buf_set_u64(db, 248, 8460139896067023719) in
  let w32 = buf_set_u64(db, 256, 8102938293810179426) in
  let w40 = buf_set_u64(db, 264, 7521981564337873761) in
  let w48 = buf_set_byte(db, 272, 105) in
  let w49 = buf_set_byte(db, 273, 118) in
  let w50 = buf_set_byte(db, 274, 101) in
  let w51 = buf_set_byte(db, 275, 0) in
  (w0 + w8 + w16 + w24 + w32 + w40 + w48 + w49 + w50 + w51) & 0;

/// mesh_heartbeat: dpp str 4 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_4(db:int) -> int =
  let w0 = buf_set_u64(db, 288, 8028844339812790319) in
  let w8 = buf_set_byte(db, 296, 97) in
  let w9 = buf_set_byte(db, 297, 100) in
  let w10 = buf_set_byte(db, 298, 97) in
  let w11 = buf_set_byte(db, 299, 118) in
  let w12 = buf_set_byte(db, 300, 103) in
  let w13 = buf_set_byte(db, 301, 0) in
  (w0 + w8 + w9 + w10 + w11 + w12 + w13) & 0;

/// mesh_heartbeat: dpp str 5 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_5(db:int) -> int =
  let w0 = buf_set_u64(db, 320, 8246143021833416751) in
  let w8 = buf_set_u64(db, 328, 7579388240159011685) in
  let w16 = buf_set_byte(db, 336, 111) in
  let w17 = buf_set_byte(db, 337, 0) in
  (w0 + w8 + w16 + w17) & 0;

/// mesh_heartbeat: dpp str 6 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_6(db:int) -> int =
  let w0 = buf_set_u64(db, 352, 8246143021833416751) in
  let w8 = buf_set_u64(db, 360, 7867618616310723429) in
  let w16 = buf_set_byte(db, 368, 101) in
  let w17 = buf_set_byte(db, 369, 109) in
  let w18 = buf_set_byte(db, 370, 111) in
  let w19 = buf_set_byte(db, 371, 114) in
  let w20 = buf_set_byte(db, 372, 121) in
  let w21 = buf_set_byte(db, 373, 0) in
  (w0 + w8 + w16 + w17 + w18 + w19 + w20 + w21) & 0;

/// mesh_heartbeat: dpp str 7 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_7(db:int) -> int =
  let w0 = buf_set_u64(db, 384, 8246143021833416751) in
  let w8 = buf_set_u64(db, 392, 7147042675931444069) in
  let w16 = buf_set_byte(db, 400, 112) in
  let w17 = buf_set_byte(db, 401, 117) in
  let w18 = buf_set_byte(db, 402, 0) in
  (w0 + w8 + w16 + w17 + w18) & 0;

/// mesh_heartbeat: dpp str 8 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_8(db:int) -> int =
  let w0 = buf_set_u64(db, 416, 7455253024926953331) in
  let w8 = buf_set_byte(db, 424, 49) in
  let w9 = buf_set_byte(db, 425, 48) in
  let w10 = buf_set_byte(db, 426, 61) in
  let w11 = buf_set_byte(db, 427, 0) in
  (w0 + w8 + w9 + w10 + w11) & 0;

/// mesh_heartbeat: dpp str 9 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_9(db:int) -> int =
  let w0 = buf_set_u64(db, 448, 7455253025044329830) in
  let w8 = buf_set_byte(db, 456, 49) in
  let w9 = buf_set_byte(db, 457, 48) in
  let w10 = buf_set_byte(db, 458, 61) in
  let w11 = buf_set_byte(db, 459, 0) in
  (w0 + w8 + w9 + w10 + w11) & 0;

/// mesh_heartbeat: dpp str 10 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_10(db:int) -> int =
  let w0 = buf_set_u64(db, 480, 8319660840327279138) in
  let w8 = buf_set_u64(db, 488, 7305808800527639653) in
  let w16 = buf_set_byte(db, 496, 110) in
  let w17 = buf_set_byte(db, 497, 116) in
  let w18 = buf_set_byte(db, 498, 34) in
  let w19 = buf_set_byte(db, 499, 58) in
  let w20 = buf_set_byte(db, 500, 32) in
  let w21 = buf_set_byte(db, 501, 0) in
  (w0 + w8 + w16 + w17 + w18 + w19 + w20 + w21) & 0;

/// mesh_heartbeat: dpp str 11 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_11(db:int) -> int =
  let w0 = buf_set_u64(db, 512, 2322206389669816354) in
  let w8 = buf_set_byte(db, 520, 0) in
  (w0 + w8) & 0;

/// mesh_heartbeat: dpp str 12 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_12(db:int) -> int =
  let w0 = buf_set_u64(db, 544, 7017568593079591714) in
  let w8 = buf_set_byte(db, 552, 108) in
  let w9 = buf_set_byte(db, 553, 34) in
  let w10 = buf_set_byte(db, 554, 58) in
  let w11 = buf_set_byte(db, 555, 32) in
  let w12 = buf_set_byte(db, 556, 0) in
  (w0 + w8 + w9 + w10 + w11 + w12) & 0;

/// mesh_heartbeat: dpp str 13 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_13(db:int) -> int =
  let w0 = buf_set_u64(db, 576, 7954878057845450018) in
  let w8 = buf_set_byte(db, 584, 99) in
  let w9 = buf_set_byte(db, 585, 121) in
  let w10 = buf_set_byte(db, 586, 34) in
  let w11 = buf_set_byte(db, 587, 58) in
  let w12 = buf_set_byte(db, 588, 32) in
  let w13 = buf_set_byte(db, 589, 0) in
  (w0 + w8 + w9 + w10 + w11 + w12 + w13) & 0;

/// mesh_heartbeat: dpp str 14 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_14(db:int) -> int =
  let w0 = buf_set_byte(db, 608, 110) in
  let w1 = buf_set_byte(db, 609, 111) in
  let w2 = buf_set_byte(db, 610, 114) in
  let w3 = buf_set_byte(db, 611, 109) in
  let w4 = buf_set_byte(db, 612, 97) in
  let w5 = buf_set_byte(db, 613, 108) in
  let w6 = buf_set_byte(db, 614, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0;

/// mesh_heartbeat: dpp str 15 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_15(db:int) -> int =
  let w0 = buf_set_byte(db, 624, 104) in
  let w1 = buf_set_byte(db, 625, 105) in
  let w2 = buf_set_byte(db, 626, 103) in
  let w3 = buf_set_byte(db, 627, 104) in
  let w4 = buf_set_byte(db, 628, 0) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// mesh_heartbeat: dpp str 16 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_16(db:int) -> int =
  let w0 = buf_set_u64(db, 640, 7809632533412934243) in
  let w8 = buf_set_byte(db, 648, 0) in
  (w0 + w8) & 0;

/// mesh_heartbeat: dpp str 17 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_17(db:int) -> int =
  let w0 = buf_set_u64(db, 656, 7164775552168324453) in
  let w8 = buf_set_byte(db, 664, 121) in
  let w9 = buf_set_byte(db, 665, 0) in
  (w0 + w8 + w9) & 0;

/// mesh_heartbeat: dpp str 18 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_18(db:int) -> int =
  let w0 = buf_set_u64(db, 672, 4995143306923166020) in
  let w8 = buf_set_u64(db, 680, 5931345460585648979) in
  let w16 = buf_set_u64(db, 688, 6869194802656462405) in
  let w24 = buf_set_u64(db, 696, 6076276550511904083) in
  let w32 = buf_set_u64(db, 704, 7741441826724335677) in
  let w40 = buf_set_byte(db, 712, 61) in
  let w41 = buf_set_byte(db, 713, 54) in
  let w42 = buf_set_byte(db, 714, 47) in
  let w43 = buf_set_byte(db, 715, 54) in
  let w44 = buf_set_byte(db, 716, 10) in
  let w45 = buf_set_byte(db, 717, 0) in
  (w0 + w8 + w16 + w24 + w32 + w40 + w41 + w42 + w43 + w44 + w45) & 0;

/// mesh_heartbeat: dpp str 19 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_19(db:int) -> int =
  let w0 = buf_set_u64(db, 736, 4995143306923166020) in
  let w8 = buf_set_u64(db, 744, 5931345460585648979) in
  let w16 = buf_set_u64(db, 752, 6869194802656462405) in
  let w24 = buf_set_u64(db, 760, 6076276550511904083) in
  let w32 = buf_set_byte(db, 768, 61) in
  let w33 = buf_set_byte(db, 769, 70) in
  let w34 = buf_set_byte(db, 770, 65) in
  let w35 = buf_set_byte(db, 771, 73) in
  let w36 = buf_set_byte(db, 772, 76) in
  let w37 = buf_set_byte(db, 773, 10) in
  let w38 = buf_set_byte(db, 774, 0) in
  (w0 + w8 + w16 + w24 + w32 + w33 + w34 + w35 + w36 + w37 + w38) & 0;

/// mesh_heartbeat: dpp str 20 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_20(db:int) -> int =
  let w0 = buf_set_u64(db, 800, 8030867518533083771) in
  let w8 = buf_set_u64(db, 808, 2463521985202709869) in
  let w16 = buf_set_byte(db, 816, 58) in
  let w17 = buf_set_byte(db, 817, 0) in
  (w0 + w8 + w16 + w17) & 0;

/// mesh_heartbeat: dpp str 21 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_21(db:int) -> int =
  let w0 = buf_set_u64(db, 832, 7016444887900103212) in
  let w8 = buf_set_u64(db, 840, 7957695011165400420) in
  let w16 = buf_set_u64(db, 848, 16363406192832351) in
  (w0 + w8 + w16) & 0;

/// mesh_heartbeat: dpp str 22 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_22(db:int) -> int =
  let w0 = buf_set_u64(db, 864, 8462931624997429804) in
  let w8 = buf_set_u64(db, 872, 3199092244753293934) in
  let w16 = buf_set_u64(db, 880, 7812748536129218850) in
  let w24 = buf_set_u64(db, 888, 16363139011541087) in
  (w0 + w8 + w16 + w24) & 0;

/// mesh_heartbeat: dpp str 23 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_23(db:int) -> int =
  let w0 = buf_set_u64(db, 912, 7885648326277276204) in
  let w8 = buf_set_u64(db, 920, 4188963586954518373) in
  let w16 = buf_set_byte(db, 928, 0) in
  (w0 + w8 + w16) & 0;

/// mesh_heartbeat: dpp str 24 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_24(db:int) -> int =
  let w0 = buf_set_u64(db, 944, 6859374077105938988) in
  let w8 = buf_set_byte(db, 952, 120) in
  let w9 = buf_set_byte(db, 953, 49) in
  let w10 = buf_set_byte(db, 954, 48) in
  let w11 = buf_set_byte(db, 955, 48) in
  let w12 = buf_set_byte(db, 956, 34) in
  let w13 = buf_set_byte(db, 957, 58) in
  let w14 = buf_set_byte(db, 958, 0) in
  (w0 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0;

/// mesh_heartbeat: dpp str 25 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_25(db:int) -> int =
  let w0 = buf_set_u64(db, 976, 8459553873519780396) in
  let w8 = buf_set_u64(db, 984, 2463521985202711660) in
  let w16 = buf_set_byte(db, 992, 58) in
  let w17 = buf_set_byte(db, 993, 0) in
  (w0 + w8 + w16 + w17) & 0;

/// mesh_heartbeat: dpp str 26 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_26(db:int) -> int =
  let w0 = buf_set_u64(db, 1008, 4189022085448540716) in
  let w8 = buf_set_u64(db, 1016, 8246140857236415522) in
  let w16 = buf_set_u64(db, 1024, 8083228448471085925) in
  let w24 = buf_set_u64(db, 1032, 8388068008465425778) in
  let w32 = buf_set_u64(db, 1040, 16363393470573602) in
  (w0 + w8 + w16 + w24 + w32) & 0;

/// mesh_heartbeat: dpp str 27 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_27(db:int) -> int =
  let w0 = buf_set_u64(db, 1072, 6877955904985113132) in
  let w8 = buf_set_byte(db, 1080, 111) in
  let w9 = buf_set_byte(db, 1081, 107) in
  let w10 = buf_set_byte(db, 1082, 34) in
  let w11 = buf_set_byte(db, 1083, 58) in
  let w12 = buf_set_byte(db, 1084, 0) in
  (w0 + w8 + w9 + w10 + w11 + w12) & 0;

/// mesh_heartbeat: dpp str 28 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_28(db:int) -> int =
  let w0 = buf_set_u64(db, 1104, 6877955904985113132) in
  let w8 = buf_set_u64(db, 1112, 4051588663660015476) in
  let w16 = buf_set_u64(db, 1120, 8457606647185023532) in
  let w24 = buf_set_u64(db, 1128, 3472329705768904051) in
  let w32 = buf_set_byte(db, 1136, 34) in
  let w33 = buf_set_byte(db, 1137, 58) in
  let w34 = buf_set_byte(db, 1138, 0) in
  (w0 + w8 + w16 + w24 + w32 + w33 + w34) & 0;

/// mesh_heartbeat: dpp str 29 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_29(db:int) -> int =
  let w0 = buf_set_u64(db, 1152, 7598247080510038572) in
  let w8 = buf_set_byte(db, 1160, 116) in
  let w9 = buf_set_byte(db, 1161, 121) in
  let w10 = buf_set_byte(db, 1162, 34) in
  let w11 = buf_set_byte(db, 1163, 58) in
  let w12 = buf_set_byte(db, 1164, 34) in
  let w13 = buf_set_byte(db, 1165, 0) in
  (w0 + w8 + w9 + w10 + w11 + w12 + w13) & 0;

/// mesh_heartbeat: dpp str 30 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_30(db:int) -> int =
  let w0 = buf_set_byte(db, 1184, 34) in
  let w1 = buf_set_byte(db, 1185, 125) in
  let w2 = buf_set_byte(db, 1186, 10) in
  let w3 = buf_set_byte(db, 1187, 0) in
  (w0 + w1 + w2 + w3) & 0;

/// mesh_heartbeat: dpp str 31 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_31(db:int) -> int =
  let w0 = buf_set_byte(db, 1200, 116) in
  let w1 = buf_set_byte(db, 1201, 114) in
  let w2 = buf_set_byte(db, 1202, 117) in
  let w3 = buf_set_byte(db, 1203, 101) in
  let w4 = buf_set_byte(db, 1204, 0) in
  (w0 + w1 + w2 + w3 + w4) & 0;

/// mesh_heartbeat: dpp str 32 [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_str_32(db:int) -> int =
  let w0 = buf_set_byte(db, 1216, 102) in
  let w1 = buf_set_byte(db, 1217, 97) in
  let w2 = buf_set_byte(db, 1218, 108) in
  let w3 = buf_set_byte(db, 1219, 115) in
  let w4 = buf_set_byte(db, 1220, 101) in
  let w5 = buf_set_byte(db, 1221, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

/// mesh_heartbeat: dpp init db [effect(mmap)] (db) -> int.
effect(mmap) fn dpp_init_db(db:int) -> int =
  let s0 = dpp_str_0(db) in
  let s1 = dpp_str_1(db) in
  let s2 = dpp_str_2(db) in
  let s3 = dpp_str_3(db) in
  let s4 = dpp_str_4(db) in
  let s5 = dpp_str_5(db) in
  let s6 = dpp_str_6(db) in
  let s7 = dpp_str_7(db) in
  let s8 = dpp_str_8(db) in
  let s9 = dpp_str_9(db) in
  let s10 = dpp_str_10(db) in
  let s11 = dpp_str_11(db) in
  let s12 = dpp_str_12(db) in
  let s13 = dpp_str_13(db) in
  let s14 = dpp_str_14(db) in
  let s15 = dpp_str_15(db) in
  let s16 = dpp_str_16(db) in
  let s17 = dpp_str_17(db) in
  let s18 = dpp_str_18(db) in
  let s19 = dpp_str_19(db) in
  let s20 = dpp_str_20(db) in
  let s21 = dpp_str_21(db) in
  let s22 = dpp_str_22(db) in
  let s23 = dpp_str_23(db) in
  let s24 = dpp_str_24(db) in
  let s25 = dpp_str_25(db) in
  let s26 = dpp_str_26(db) in
  let s27 = dpp_str_27(db) in
  let s28 = dpp_str_28(db) in
  let s29 = dpp_str_29(db) in
  let s30 = dpp_str_30(db) in
  let s31 = dpp_str_31(db) in
  let s32 = dpp_str_32(db) in
  (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8 + s9 + s10 + s11 + s12 + s13 + s14 + s15 + s16 + s17 + s18 + s19 + s20 + s21 + s22 + s23 + s24 + s25 + s26 + s27 + s28 + s29 + s30 + s31 + s32) & 0;


/// mesh_heartbeat: dpp out ch [effect(mmap)] (db, ch) -> int.
effect(mmap) fn dpp_out_ch(db:int, ch:int) -> int =
  let n = buf_u64(db, 4096) in
  n >= 1530 ? 0 : (
    let w = mh_sb(db, 2560 + n, ch) in
    mh_wr64(db, 4096, n + 1) + (w & 0)
  );

/// mesh_heartbeat: dpp out cstr step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_out_cstr_step(db:int, i:int) -> int =
  let done = buf_u64(db, 4184) in
  done != 0 ? db : (
    let src = buf_u64(db, 4160) in
    let c = buf_byte(db, src + i) in
    c == 0 ? (let z = buf_set_u64(db, 4184, 1) in db + (z & 0)) : (
      let w = dpp_out_ch(db, c) in
      db + (w & 0)
    )
  );

/// mesh_heartbeat: dpp out cstr [effect(mmap)] (db, src) -> int.
effect(mmap) fn dpp_out_cstr(db:int, src:int) -> int =
  let z0 = buf_set_u64(db, 4160, src) in
  let z1 = buf_set_u64(db, 4184, 0) in
  let z2 = iterate(dpp_out_cstr_step, 128, db + ((z0 + z1) & 0)) in
  z2 & 0;

/// mesh_heartbeat: dpp out uint step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_out_uint_step(db:int, i:int) -> int =
  let p = buf_u64(db, 4128) in
  p == 0 ? db : (
    let x = buf_u64(db, 4144) in
    let d = (x / p) % 10 in
    let w = dpp_out_ch(db, 48 + d) in
    let z = buf_set_u64(db, 4128, p / 10) in
    db + ((w + z) & 0)
  );

/// mesh_heartbeat: dpp findp step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_findp_step(db:int, i:int) -> int =
  let x = buf_u64(db, 4144) in
  let p = buf_u64(db, 4128) in
  x / p >= 10 ? (let z = buf_set_u64(db, 4128, p * 10) in db + (z & 0)) : db;

/// mesh_heartbeat: dpp out uint [effect(mmap)] (db, v) -> int.
effect(mmap) fn dpp_out_uint(db:int, v:int) -> int =
  v <= 0 ? dpp_out_ch(db, 48) : (
    let z0 = buf_set_u64(db, 4144, v) in
    let z1 = buf_set_u64(db, 4128, 1) in
    let z2 = iterate(dpp_findp_step, 20, db + ((z0 + z1) & 0)) in
    let z3 = iterate(dpp_out_uint_step, 20, db + (z2 & 0)) in
    z3 & 0
  );

/// mesh_heartbeat: dpp open nofollow ok [effect(mmap, openat, close)] (db, path_off) -> int.
effect(mmap, openat, close) fn dpp_open_nofollow_ok(db:int, path_off:int) -> int =
  let fd = sys_openat(-100, db + path_off, 131072, 0) in
  fd < 0 ? 0 : (
    let c = sys_close(fd) in
    1 + (c & 0)
  );

/// mesh_heartbeat: dpp read nofollow [effect(mmap, openat, read, close)] (db, path_off, dst_off, max_len) -> int.
effect(mmap, openat, read, close) fn dpp_read_nofollow(db:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, db + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let n = sys_read(fd, db + dst_off, max_len - 1) in
    let c = sys_close(fd) in
    n < 0 ? -1 : (
      let z = buf_set_byte(db, dst_off + n, 0) in
      n + ((c + z) & 0)
    )
  );

/// mesh_heartbeat: dpp copy rel step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_copy_rel_step(db:int, i:int) -> int =
  let done = buf_u64(db, 4184) in
  done != 0 ? db : (
    let rel = buf_u64(db, 4160) in
    let rlen = buf_u64(db, 4176) in
    let c = buf_byte(db, rel + i) in
    let w = mh_sb(db, 2048 + rlen + i, c) in
    c == 0 ? (let z = buf_set_u64(db, 4184, 1) in db + ((w + z) & 0)) : db + (w & 0)
  );

/// mesh_heartbeat: dpp skip sp step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_skip_sp_step(db:int, i:int) -> int =
  let pos = buf_u64(db, 4104) in
  let lim = buf_u64(db, 4112) in
  pos >= lim ? db : (
    let c = buf_byte(db, pos) in
    (c == 32 || c == 9) ? (let z = buf_set_u64(db, 4104, pos + 1) in db + (z & 0)) : db
  );

/// mesh_heartbeat: dpp parse int step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_parse_int_step(db:int, i:int) -> int =
  let done = buf_u64(db, 4184) in
  done != 0 ? db : (
    let pos = buf_u64(db, 4104) in
    let lim = buf_u64(db, 4112) in
    pos >= lim ? (let z = mh_wr64(db, 4184, 1) in db + (z & 0)) : (
      let c = buf_byte(db, pos) in
      (c >= 48 && c <= 57) ? (
        let z0 = buf_set_u64(db, 4144, buf_u64(db, 4144) * 10 + (c - 48)) in
        let z1 = buf_set_u64(db, 4152, buf_u64(db, 4152) + 1) in
        let z2 = buf_set_u64(db, 4104, pos + 1) in
        db + ((z0 + z1 + z2) & 0)
      ) : (let z = buf_set_u64(db, 4184, 1) in db + (z & 0))
    )
  );

/// mesh_heartbeat: dpp parse centi [effect(mmap)] (db, pos, lim) -> int.
effect(mmap) fn dpp_parse_centi(db:int, pos:int, lim:int) -> int =
  let z0 = buf_set_u64(db, 4104, pos) in
  let z1 = buf_set_u64(db, 4112, lim) in
  let z2 = buf_set_u64(db, 4144, 0) in
  let z3 = buf_set_u64(db, 4152, 0) in
  let z4 = buf_set_u64(db, 4184, 0) in
  let s0 = iterate(dpp_skip_sp_step, 16, db + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  let s1 = iterate(dpp_parse_int_step, 16, db + (s0 & 0)) in
  let cnt = buf_u64(db, 4152) in
  let acc = buf_u64(db, 4144) in
  let p = buf_u64(db, 4104) in
  cnt == 0 ? -1 + (s1 & 0) : (
    (p < lim && buf_byte(db, p) == 46) ? (
      let d1 = (p + 1 < lim) ? buf_byte(db, p + 1) : 0 in
      (d1 >= 48 && d1 <= 57) ? (
        let d2 = (p + 2 < lim) ? buf_byte(db, p + 2) : 0 in
        (d2 >= 48 && d2 <= 57) ?
          acc * 100 + (d1 - 48) * 10 + (d2 - 48) + (s1 & 0) :
          acc * 100 + (d1 - 48) * 10 + (s1 & 0)
      ) : acc * 100 + (s1 & 0)
    ) : acc * 100 + (s1 & 0)
  );

/// mesh_heartbeat: dpp match sub step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_match_sub_step(db:int, i:int) -> int =
  let ok = buf_u64(db, 4136) in
  ok == 0 ? db : (
    let klen = buf_u64(db, 4128) in
    i >= klen ? db : (
      let pos = buf_u64(db, 4104) in
      let lim = buf_u64(db, 4112) in
      let key = buf_u64(db, 4120) in
      pos + i >= lim ? (let z = mh_wr64(db, 4136, 0) in db + (z & 0)) : (
        buf_byte(db, pos + i) == buf_byte(db, key + i) ? db : (let z = buf_set_u64(db, 4136, 0) in db + (z & 0))
      )
    )
  );

/// mesh_heartbeat: dpp find sub step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_find_sub_step(db:int, i:int) -> int =
  let found = buf_u64(db, 4152) in
  found >= 0 ? db : (
    let pos = buf_u64(db, 4104) in
    let lim = buf_u64(db, 4112) in
    let klen = buf_u64(db, 4128) in
    pos + klen > lim ? db : (
      let z0 = buf_set_u64(db, 4136, 1) in
      let s0 = iterate(dpp_match_sub_step, 32, db + (z0 & 0)) in
      buf_u64(db, 4136) == 1 ?
        (let z1 = buf_set_u64(db, 4152, pos + klen) in db + ((s0 + z1) & 0)) :
        (let z2 = buf_set_u64(db, 4104, pos + 1) in db + ((s0 + z2) & 0))
    )
  );

/// mesh_heartbeat: dpp find sub [effect(mmap)] (db, start, lim, key_off) -> int.
effect(mmap) fn dpp_find_sub(db:int, start:int, lim:int, key_off:int) -> int =
  let klen = mh_cstr_len(db, key_off, 32) in
  klen == 0 ? -1 : (
    let z0 = buf_set_u64(db, 4104, start) in
    let z1 = buf_set_u64(db, 4112, lim) in
    let z2 = buf_set_u64(db, 4120, key_off) in
    let z3 = buf_set_u64(db, 4128, klen) in
    let z4 = buf_set_u64(db, 4152, -1) in
    let s0 = iterate(dpp_find_sub_step, 16384, db + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    buf_u64(db, 4152) + (s0 & 0)
  );

/// mesh_heartbeat: dpp parse psi avg10 [effect(mmap)] (db, buf_off, len, key_off) -> int.
effect(mmap) fn dpp_parse_psi_avg10(db:int, buf_off:int, len:int, key_off:int) -> int =
  len <= 0 ? 0 : (
    let p = dpp_find_sub(db, buf_off, buf_off + len, key_off) in
    p < 0 ? 0 : (
      let v = dpp_parse_centi(db, p, buf_off + len) in
      v < 0 ? 0 : v
    )
  );

/// [mesh-heartbeat] dpp severity(used_bp:int, high_bp:int, crit_bp:int, emerg_bp:int) -> int.
fn dpp_severity(used_bp:int, high_bp:int, crit_bp:int, emerg_bp:int) -> int =
  used_bp >= emerg_bp ? 3 : (
    used_bp >= crit_bp ? 2 : (
      used_bp >= high_bp ? 1 : 0
    )
  );

/// [mesh-heartbeat] dpp check admission(load1_x100:int, cpu_some:int, io_full:int, io_some:int, mem_f...) -> int.
fn dpp_check_admission(load1_x100:int, cpu_some:int, io_full:int, io_some:int, mem_full:int) -> int =
  (load1_x100 <= 4800 && cpu_some <= 3500 && io_full <= 200 && io_some <= 2000 && mem_full <= 100) ? 1 : 0;

/// mesh_heartbeat: dpp selftest [effect(mmap, write)] (ib) -> int.
effect(mmap, write) fn dpp_selftest(ib:int) -> int =
  let db = sys_mmap_rw(8192) in
  let init = dpp_init_db(db) in
  let t1 = dpp_severity(5294, 6800, 8400, 9200) == 0 ? 1 : 0 in
  let t2 = dpp_severity(6800, 6800, 8400, 9200) == 1 ? 1 : 0 in
  let t3 = dpp_severity(8400, 6800, 8400, 9200) == 2 ? 1 : 0 in
  let t4 = dpp_severity(9200, 6800, 8400, 9200) == 3 ? 1 : 0 in
  let t5 = dpp_check_admission(1057, 1201, 124, 356, 0) == 1 ? 1 : 0 in
  let t6 = dpp_check_admission(1057, 1201, 250, 356, 0) == 0 ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 in
  let msg = ok == 6 ? 672 : 736 in
  let l = mh_cstr_len(db, msg, 64) in
  let w = sys_write(1, db + msg, l) in
  (ok == 6 ? 0 : 1) + ((init + w) & 0);

/// mesh_heartbeat: dpp prep path [effect(mmap)] (db, ib, root_off, rel_off) -> int.
effect(mmap) fn dpp_prep_path(db:int, ib:int, root_off:int, rel_off:int) -> int =
  let rlen = root_off < 0 ? 0 : mh_cstr_len(ib, root_off, 240) in
  let z0 = buf_set_u64(db, 4160, rel_off) in
  let z1 = buf_set_u64(db, 4176, rlen) in
  let z2 = buf_set_u64(db, 4184, 0) in
  let s0 = iterate(dpp_copy_rel_step, 128, db + ((z0 + z1 + z2) & 0)) in
  s0 & 0;

/// mesh_heartbeat: dpp copy ib to db step [effect(mmap)] (db, i) -> int.
effect(mmap) fn dpp_copy_ib_to_db_step(db:int, i:int) -> int =
  let rlen = buf_u64(db, 4176) in
  i >= rlen ? db : (
    let ib = buf_u64(db, 4168) in
    let ro = buf_u64(db, 4160) in
    let w = mh_sb(db, 2048 + i, buf_byte(ib, ro + i)) in
    db + (w & 0)
  );

/// mesh_heartbeat: dpp join full [effect(mmap)] (db, ib, root_off, rel_off) -> int.
effect(mmap) fn dpp_join_full(db:int, ib:int, root_off:int, rel_off:int) -> int =
  let rlen = root_off < 0 ? 0 : mh_cstr_len(ib, root_off, 240) in
  let z0 = buf_set_u64(db, 4168, ib) in
  let z1 = buf_set_u64(db, 4160, root_off) in
  let z2 = buf_set_u64(db, 4176, rlen) in
  let s0 = rlen > 0 ? iterate(dpp_copy_ib_to_db_step, 240, db + ((z0 + z1 + z2) & 0)) : db in
  let s1 = dpp_prep_path(db, ib, root_off, rel_off) in
  (s0 + s1) & 0;

/// mesh_heartbeat: dpp run [effect(mmap, openat, read, write, close)] (ib, root_off) -> int.
effect(mmap, openat, read, write, close) fn dpp_run(ib:int, root_off:int) -> int =
  let db = sys_mmap_rw(65536) in
  let init = dpp_init_db(db) in
  let j0 = dpp_join_full(db, ib, root_off, 0) in
  let p0 = dpp_open_nofollow_ok(db, 2048) in
  let j1 = dpp_join_full(db, ib, root_off, 64) in
  let p1 = dpp_open_nofollow_ok(db, 2048) in
  let slen = dpp_read_nofollow(db, 2048, 16896, 32768) in
  let j2 = dpp_join_full(db, ib, root_off, 160) in
  let p2 = dpp_open_nofollow_ok(db, 2048) in
  let j3 = dpp_join_full(db, ib, root_off, 224) in
  let p3 = dpp_open_nofollow_ok(db, 2048) in
  let j4 = dpp_join_full(db, ib, root_off, 288) in
  let p4 = dpp_open_nofollow_ok(db, 2048) in
  let llen = dpp_read_nofollow(db, 2048, 4352, 256) in
  let j5 = dpp_join_full(db, ib, root_off, 320) in
  let p5 = dpp_open_nofollow_ok(db, 2048) in
  let iolen = dpp_read_nofollow(db, 2048, 4608, 4096) in
  let j6 = dpp_join_full(db, ib, root_off, 352) in
  let p6 = dpp_open_nofollow_ok(db, 2048) in
  let mmlen = dpp_read_nofollow(db, 2048, 8704, 4096) in
  let j7 = dpp_join_full(db, ib, root_off, 384) in
  let p7 = dpp_open_nofollow_ok(db, 2048) in
  let cplen = dpp_read_nofollow(db, 2048, 12800, 4096) in
  let paths_ok = p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 in
  let lv = llen > 0 ? dpp_parse_centi(db, 4352, 4352 + llen) : 0 in
  let load1 = lv < 0 ? 0 : lv in
  let io_some = dpp_parse_psi_avg10(db, 4608, iolen, 416) in
  let io_full = dpp_parse_psi_avg10(db, 4608, iolen, 448) in
  let mem_full = dpp_parse_psi_avg10(db, 8704, mmlen, 448) in
  let cpu_some = dpp_parse_psi_avg10(db, 12800, cplen, 416) in
  let used_bp = dpp_parse_psi_avg10(db, 16896, slen, 480) in
  let hv = dpp_parse_psi_avg10(db, 16896, slen, 512) in
  let high_bp = hv > 0 ? hv : 6800 in
  let cv = dpp_parse_psi_avg10(db, 16896, slen, 544) in
  let crit_bp = cv > 0 ? cv : 8400 in
  let ev = dpp_parse_psi_avg10(db, 16896, slen, 576) in
  let emerg_bp = ev > 0 ? ev : 9200 in
  let sev = dpp_severity(used_bp, high_bp, crit_bp, emerg_bp) in
  let sev_off = sev == 3 ? 656 : (sev == 2 ? 640 : (sev == 1 ? 624 : 608)) in
  let adm = dpp_check_admission(load1, cpu_some, io_full, io_some, mem_full) in
  let ok = paths_ok == 8 ? 1 : 0 in
  let z0 = buf_set_u64(db, 4096, 0) in
  let o0 = dpp_out_cstr(db, 800) in
  let o1 = dpp_out_uint(db, cpu_some) in
  let o2 = dpp_out_cstr(db, 832) in
  let o3 = dpp_out_cstr(db, adm == 1 ? 1200 : 1216) in
  let o4 = dpp_out_cstr(db, 864) in
  let o5 = dpp_out_uint(db, io_full) in
  let o6 = dpp_out_cstr(db, 912) in
  let o7 = dpp_out_uint(db, io_some) in
  let o8 = dpp_out_cstr(db, 944) in
  let o9 = dpp_out_uint(db, load1) in
  let o10 = dpp_out_cstr(db, 976) in
  let o11 = dpp_out_uint(db, mem_full) in
  let o12 = dpp_out_cstr(db, 1008) in
  let o13 = dpp_out_cstr(db, ok == 1 ? 1200 : 1216) in
  let o14 = dpp_out_cstr(db, 1072) in
  let o15 = dpp_out_uint(db, paths_ok) in
  let o16 = dpp_out_cstr(db, 1104) in
  let o17 = dpp_out_uint(db, used_bp) in
  let o18 = dpp_out_cstr(db, 1152) in
  let o19 = dpp_out_cstr(db, sev_off) in
  let o20 = dpp_out_cstr(db, 1184) in
  let out_len = buf_u64(db, 4096) in
  let w = sys_write(1, db + 2560, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + j5 + j6 + j7 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + o10 + o11 + o12 + o13 + o14 + o15 + o16 + o17 + o18 + o19 + o20 + w) & 0);

/// mesh_heartbeat: dpp dispatch [effect(mmap, openat, read, write, close)] (ib, argc) -> int.
effect(mmap, openat, read, write, close) fn dpp_dispatch(ib:int, argc:int) -> int =
  mh_cstr_eq(ib, 2816, 130752, 64) == 1 ? (
    argc == 2 ? dpp_selftest(ib) : dpp_err64(ib)
  ) : (
    mh_cstr_eq(ib, 2816, 130688, 64) != 1 ? dpp_err64(ib) : (
      argc == 2 ? dpp_run(ib, -1) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(ib, 2, 2560, 240) in
          mh_cstr_eq(ib, 2560, 130816, 64) == 1 ?
            dpp_run(ib, -1) + (a2 & 0) :
            dpp_err64(ib) + (a2 & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(ib, 2, 2560, 240) in
            let a3 = ict_copy_argv(ib, 3, 2304, 240) in
            (mh_cstr_eq(ib, 2560, 130848, 64) == 1 && dpp_has_dotdot(ib, 2304) == 0) ?
              dpp_run(ib, 2304) + ((a2 + a3) & 0) :
              dpp_err64(ib) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(ib, 2, 2560, 240) in
              let a3 = ict_copy_argv(ib, 3, 2304, 240) in
              let a4 = ict_copy_argv(ib, 4, 2048, 240) in
              (mh_cstr_eq(ib, 2560, 130816, 64) == 1 && mh_cstr_eq(ib, 2304, 130848, 64) == 1 && dpp_has_dotdot(ib, 2048) == 0) ?
                dpp_run(ib, 2048) + ((a2 + a3 + a4) & 0) :
                dpp_err64(ib) + ((a2 + a3 + a4) & 0)
            ) : dpp_err64(ib)
          )
        )
      )
    )
  );


// === --usage-graph-preflight (read-only zero-libc preflight for server-storage-gc-usage-graph.timer) ===
/// mesh_heartbeat: ugp init cli [effect(mmap)] (ub) -> int.
effect(mmap) fn ugp_init_cli(ub:int) -> int =
  let w1 = buf_set_u64(ub, 0, 3271134372601081133) in
  let w2 = buf_set_u64(ub, 8, 8246140844300661351) in
  let w3 = buf_set_u64(ub, 16, 32765890658068069) in
  let w4 = buf_set_u64(ub, 64, 3271134372601081133) in
  let w5 = buf_set_u64(ub, 72, 8246140844300661351) in
  let w6 = buf_set_u64(ub, 80, 3275357622364825189) in
  let w7 = buf_set_u64(ub, 88, 8391162081330357619) in
  let s8 = buf_set_byte(ub, 96, 0) in
  let w9 = buf_set_u64(ub, 128, 8462876649416043821) in
  let s10 = buf_set_byte(ub, 136, 110) in
  let s11 = buf_set_byte(ub, 137, 0) in
  let w12 = buf_set_u64(ub, 192, 3272818841408974125) in
  let s13 = buf_set_byte(ub, 200, 114) in
  let s14 = buf_set_byte(ub, 201, 111) in
  let s15 = buf_set_byte(ub, 202, 111) in
  let s16 = buf_set_byte(ub, 203, 116) in
  let s17 = buf_set_byte(ub, 204, 0) in
  let w18 = buf_set_u64(ub, 256, 8243607556474368885) in
  let w19 = buf_set_u64(ub, 264, 7378429390640148577) in
  let w20 = buf_set_u64(ub, 272, 7575118844879399276) in
  let w21 = buf_set_u64(ub, 280, 6998704224886421102) in
  let w22 = buf_set_u64(ub, 288, 4423504775676651378) in
  let s23 = buf_set_byte(ub, 296, 54) in
  let s24 = buf_set_byte(ub, 297, 52) in
  let s25 = buf_set_byte(ub, 298, 41) in
  let s26 = buf_set_byte(ub, 299, 10) in
  let s27 = buf_set_byte(ub, 300, 0) in
  let w28 = buf_set_u64(ub, 384, 3271134372601081133) in
  let w29 = buf_set_u64(ub, 392, 8246140844300661351) in
  let w30 = buf_set_u64(ub, 400, 32765890658068069) in
  let g1 = (w1 + w2 + w3 + w4 + w5 + w6 + w7 + s8 + w9 + s10 + s11 + w12 + s13 + s14 + s15 + s16 + s17 + w18 + w19 + w20 + w21 + w22 + s23 + s24) & 0 in
  let g2 = (s25 + s26 + s27 + w28 + w29 + w30) & 0 in
  (g1 + g2) & 0;

/// mesh_heartbeat: ugp init data a [effect(mmap)] (ud) -> int.
effect(mmap) fn ugp_init_data_a(ud:int) -> int =
  let w1 = buf_set_u64(ud, 0, 8243121340625743663) in
  let w2 = buf_set_u64(ud, 8, 8245937480771200374) in
  let w3 = buf_set_u64(ud, 16, 7074982834416740193) in
  let w4 = buf_set_u64(ud, 24, 7306916068947095145) in
  let w5 = buf_set_u64(ud, 32, 8083513213057132333) in
  let s6 = buf_set_byte(ud, 40, 121) in
  let s7 = buf_set_byte(ud, 41, 0) in
  let w8 = buf_set_u64(ud, 128, 7091318039309809199) in
  let w9 = buf_set_u64(ud, 136, 3274791438451569455) in
  let w10 = buf_set_u64(ud, 144, 3271134372583928947) in
  let w11 = buf_set_u64(ud, 152, 7306916068947092327) in
  let w12 = buf_set_u64(ud, 160, 7651167648829564717) in
  let s13 = buf_set_byte(ud, 168, 115) in
  let s14 = buf_set_byte(ud, 169, 111) in
  let s15 = buf_set_byte(ud, 170, 110) in
  let s16 = buf_set_byte(ud, 171, 0) in
  let w17 = buf_set_u64(ud, 256, 7453294859359712815) in
  let w18 = buf_set_u64(ud, 264, 8243121340608966447) in
  let w19 = buf_set_u64(ud, 272, 8245937480771200374) in
  let w20 = buf_set_u64(ud, 280, 8444077121137370977) in
  let w21 = buf_set_u64(ud, 288, 7021788213696487795) in
  let s22 = buf_set_byte(ud, 296, 112) in
  let s23 = buf_set_byte(ud, 297, 104) in
  let s24 = buf_set_byte(ud, 298, 46) in
  let s25 = buf_set_byte(ud, 299, 108) in
  let s26 = buf_set_byte(ud, 300, 111) in
  let s27 = buf_set_byte(ud, 301, 103) in
  let s28 = buf_set_byte(ud, 302, 0) in
  let w29 = buf_set_u64(ud, 384, 8320808433912931631) in
  let w30 = buf_set_u64(ud, 392, 8320808433929250164) in
  let w31 = buf_set_u64(ud, 400, 8534995789211854196) in
  let w32 = buf_set_u64(ud, 408, 7021797314963272293) in
  let w33 = buf_set_u64(ud, 416, 8319605791592899943) in
  let w34 = buf_set_u64(ud, 424, 8097879392457680737) in
  let w35 = buf_set_u64(ud, 432, 7163386916009881192) in
  let s36 = buf_set_byte(ud, 440, 101) in
  let s37 = buf_set_byte(ud, 441, 0) in
  let w38 = buf_set_u64(ud, 512, 8320808433912931631) in
  let w39 = buf_set_u64(ud, 520, 8320808433929250164) in
  let w40 = buf_set_u64(ud, 528, 8534995789211854196) in
  let w41 = buf_set_u64(ud, 536, 7021797314963272293) in
  let w42 = buf_set_u64(ud, 544, 8319605791592899943) in
  let w43 = buf_set_u64(ud, 552, 8097879392457680737) in
  let w44 = buf_set_u64(ud, 560, 32199667940077160) in
  let s45 = buf_set_byte(ud, 640, 115) in
  let s46 = buf_set_byte(ud, 641, 99) in
  let s47 = buf_set_byte(ud, 642, 104) in
  let s48 = buf_set_byte(ud, 643, 101) in
  let s49 = buf_set_byte(ud, 644, 109) in
  let s50 = buf_set_byte(ud, 645, 97) in
  let s51 = buf_set_byte(ud, 646, 0) in
  let w52 = buf_set_u64(ud, 672, 8462091486226575214) in
  let s53 = buf_set_byte(ud, 680, 110) in
  let s54 = buf_set_byte(ud, 681, 116) in
  let s55 = buf_set_byte(ud, 682, 0) in
  let w56 = buf_set_u64(ud, 704, 7306087015340339048) in
  let s57 = buf_set_byte(ud, 712, 115) in
  let s58 = buf_set_byte(ud, 713, 0) in
  let w59 = buf_set_u64(ud, 736, 7237124482344837495) in
  let s60 = buf_set_byte(ud, 744, 101) in
  let s61 = buf_set_byte(ud, 745, 115) in
  let s62 = buf_set_byte(ud, 746, 0) in
  let g1 = (w1 + w2 + w3 + w4 + w5 + s6 + s7 + w8 + w9 + w10 + w11 + w12 + s13 + s14 + s15 + s16 + w17 + w18 + w19 + w20 + w21 + s22 + s23 + s24) & 0 in
  let g2 = (s25 + s26 + s27 + s28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + s36 + s37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + s45 + s46 + s47 + s48) & 0 in
  let g3 = (s49 + s50 + s51 + w52 + s53 + s54 + s55 + w56 + s57 + s58 + w59 + s60 + s61 + s62) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: ugp init data b [effect(mmap)] (ud) -> int.
effect(mmap) fn ugp_init_data_b(ud:int) -> int =
  let w1 = buf_set_u64(ud, 768, 5928812185609392981) in
  let w2 = buf_set_u64(ud, 776, 5063543861197426753) in
  let w3 = buf_set_u64(ud, 784, 7741441830835145036) in
  let s4 = buf_set_byte(ud, 792, 61) in
  let s5 = buf_set_byte(ud, 793, 0) in
  let w6 = buf_set_u64(ud, 832, 8025259953463848992) in
  let s7 = buf_set_byte(ud, 840, 107) in
  let s8 = buf_set_byte(ud, 841, 61) in
  let s9 = buf_set_byte(ud, 842, 0) in
  let w10 = buf_set_u64(ud, 864, 7882821499124462895) in
  let s11 = buf_set_byte(ud, 872, 97) in
  let s12 = buf_set_byte(ud, 873, 61) in
  let s13 = buf_set_byte(ud, 874, 0) in
  let w14 = buf_set_u64(ud, 896, 8026363849985715744) in
  let s15 = buf_set_byte(ud, 904, 117) in
  let s16 = buf_set_byte(ud, 905, 110) in
  let s17 = buf_set_byte(ud, 906, 116) in
  let s18 = buf_set_byte(ud, 907, 61) in
  let s19 = buf_set_byte(ud, 908, 0) in
  let w20 = buf_set_u64(ud, 928, 7237124482462083104) in
  let s21 = buf_set_byte(ud, 936, 101) in
  let s22 = buf_set_byte(ud, 937, 115) in
  let s23 = buf_set_byte(ud, 938, 61) in
  let s24 = buf_set_byte(ud, 939, 0) in
  let w25 = buf_set_u64(ud, 960, 8029460109323237152) in
  let s26 = buf_set_byte(ud, 968, 100) in
  let s27 = buf_set_byte(ud, 969, 101) in
  let s28 = buf_set_byte(ud, 970, 115) in
  let s29 = buf_set_byte(ud, 971, 61) in
  let s30 = buf_set_byte(ud, 972, 0) in
  let w31 = buf_set_u64(ud, 992, 8746658354227800608) in
  let s32 = buf_set_byte(ud, 1000, 116) in
  let s33 = buf_set_byte(ud, 1001, 101) in
  let s34 = buf_set_byte(ud, 1002, 115) in
  let s35 = buf_set_byte(ud, 1003, 61) in
  let s36 = buf_set_byte(ud, 1004, 0) in
  let s37 = buf_set_byte(ud, 1024, 116) in
  let s38 = buf_set_byte(ud, 1025, 114) in
  let s39 = buf_set_byte(ud, 1026, 117) in
  let s40 = buf_set_byte(ud, 1027, 101) in
  let s41 = buf_set_byte(ud, 1028, 0) in
  let s42 = buf_set_byte(ud, 1040, 102) in
  let s43 = buf_set_byte(ud, 1041, 97) in
  let s44 = buf_set_byte(ud, 1042, 108) in
  let s45 = buf_set_byte(ud, 1043, 115) in
  let s46 = buf_set_byte(ud, 1044, 101) in
  let s47 = buf_set_byte(ud, 1045, 0) in
  let s48 = buf_set_byte(ud, 1056, 10) in
  let s49 = buf_set_byte(ud, 1057, 0) in
  let w50 = buf_set_u64(ud, 1088, 5928812185609392981) in
  let w51 = buf_set_u64(ud, 1096, 5063543861197426753) in
  let w52 = buf_set_u64(ud, 1104, 4995441227278534988) in
  let w53 = buf_set_u64(ud, 1112, 5781870213235754572) in
  let w54 = buf_set_u64(ud, 1120, 3836340582617404225) in
  let s55 = buf_set_byte(ud, 1128, 47) in
  let s56 = buf_set_byte(ud, 1129, 53) in
  let s57 = buf_set_byte(ud, 1130, 10) in
  let s58 = buf_set_byte(ud, 1131, 0) in
  let w59 = buf_set_u64(ud, 1152, 5928812185609392981) in
  let w60 = buf_set_u64(ud, 1160, 5063543861197426753) in
  let w61 = buf_set_u64(ud, 1168, 4995441227278534988) in
  let w62 = buf_set_u64(ud, 1176, 5061294272856475212) in
  let s63 = buf_set_byte(ud, 1184, 65) in
  let s64 = buf_set_byte(ud, 1185, 73) in
  let s65 = buf_set_byte(ud, 1186, 76) in
  let s66 = buf_set_byte(ud, 1187, 10) in
  let s67 = buf_set_byte(ud, 1188, 0) in
  let g1 = (w1 + w2 + w3 + s4 + s5 + w6 + s7 + s8 + s9 + w10 + s11 + s12 + s13 + w14 + s15 + s16 + s17 + s18 + s19 + w20 + s21 + s22 + s23 + s24) & 0 in
  let g2 = (w25 + s26 + s27 + s28 + s29 + s30 + w31 + s32 + s33 + s34 + s35 + s36 + s37 + s38 + s39 + s40 + s41 + s42 + s43 + s44 + s45 + s46 + s47 + s48) & 0 in
  let g3 = (s49 + w50 + w51 + w52 + w53 + w54 + s55 + s56 + s57 + s58 + w59 + w60 + w61 + w62 + s63 + s64 + s65 + s66 + s67) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: ugp init data c [effect(mmap)] (ud) -> int.
effect(mmap) fn ugp_init_data_c(ud:int) -> int =
  let w1 = buf_set_u64(ud, 1280, 2482439301651899003) in
  let w2 = buf_set_u64(ud, 1288, 2484643538757909306) in
  let w3 = buf_set_u64(ud, 1296, 4189017725888652147) in
  let w4 = buf_set_u64(ud, 1304, 7306087014312196409) in
  let w5 = buf_set_u64(ud, 1312, 4189038621173441375) in
  let w6 = buf_set_u64(ud, 1320, 8296242381053311289) in
  let w7 = buf_set_u64(ud, 1328, 3547185458350221411) in
  let w8 = buf_set_u64(ud, 1336, 7160553414583001644) in
  let w9 = buf_set_u64(ud, 1344, 3690482339310105967) in
  let w10 = buf_set_u64(ud, 1352, 8029460139338113580) in
  let w11 = buf_set_u64(ud, 1360, 3184664211283469668) in
  let w12 = buf_set_u64(ud, 1368, 8029460109323237154) in
  let w13 = buf_set_u64(ud, 1376, 35241796379567460) in
  let s14 = buf_set_byte(ud, 1536, 46) in
  let s15 = buf_set_byte(ud, 1537, 46) in
  let s16 = buf_set_byte(ud, 1538, 47) in
  let s17 = buf_set_byte(ud, 1539, 98) in
  let s18 = buf_set_byte(ud, 1540, 97) in
  let s19 = buf_set_byte(ud, 1541, 100) in
  let s20 = buf_set_byte(ud, 1542, 0) in
  let w21 = buf_set_u64(ud, 1552, 8099571301459260463) in
  let s22 = buf_set_byte(ud, 1560, 45) in
  let s23 = buf_set_byte(ud, 1561, 111) in
  let s24 = buf_set_byte(ud, 1562, 107) in
  let s25 = buf_set_byte(ud, 1563, 0) in
  let s26 = buf_set_byte(ud, 1568, 97) in
  let s27 = buf_set_byte(ud, 1569, 46) in
  let s28 = buf_set_byte(ud, 1570, 46) in
  let s29 = buf_set_byte(ud, 1571, 98) in
  let s30 = buf_set_byte(ud, 1572, 0) in
  let w31 = buf_set_u64(ud, 1584, 27636423107502383) in
  let w32 = buf_set_u64(ud, 1600, 3271134372601081133) in
  let w33 = buf_set_u64(ud, 1608, 8246140844300661351) in
  let w34 = buf_set_u64(ud, 1616, 3275357622364825189) in
  let s35 = buf_set_byte(ud, 1624, 102) in
  let s36 = buf_set_byte(ud, 1625, 111) in
  let s37 = buf_set_byte(ud, 1626, 111) in
  let s38 = buf_set_byte(ud, 1627, 0) in
  let w39 = buf_set_u64(ud, 1648, 8083235049633492269) in
  let w40 = buf_set_u64(ud, 1656, 3271146553128215922) in
  let w41 = buf_set_u64(ud, 1664, 7523097616841011824) in
  let s42 = buf_set_byte(ud, 1672, 116) in
  let s43 = buf_set_byte(ud, 1673, 0) in
  let w44 = buf_set_u64(ud, 1696, 6874584755391916397) in
  let s45 = buf_set_byte(ud, 1704, 107) in
  let s46 = buf_set_byte(ud, 1705, 101) in
  let s47 = buf_set_byte(ud, 1706, 121) in
  let s48 = buf_set_byte(ud, 1707, 0) in
  let g1 = (w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + s14 + s15 + s16 + s17 + s18 + s19 + s20 + w21 + s22 + s23 + s24) & 0 in
  let g2 = (s25 + s26 + s27 + s28 + s29 + s30 + w31 + w32 + w33 + w34 + s35 + s36 + s37 + s38 + w39 + w40 + w41 + s42 + s43 + w44 + s45 + s46 + s47 + s48) & 0 in
  (g1 + g2) & 0;

/// mesh_heartbeat: ugp init data [effect(mmap)] (ud) -> int.
effect(mmap) fn ugp_init_data(ud:int) -> int =
  let a = ugp_init_data_a(ud) in
  let b = ugp_init_data_b(ud) in
  let c = ugp_init_data_c(ud) in
  (a + b + c) & 0;

/// mesh_heartbeat: ugp err64 [effect(mmap, write)] (ub) -> int.
effect(mmap, write) fn ugp_err64(ub:int) -> int =
  let l = mh_cstr_len(ub, 256, 120) in
  let w = sys_write(2, ub + 256, l) in
  64 + (w & 0);

/// mesh_heartbeat: ugp is prefix step [effect(mmap)] (ub, i) -> int.
effect(mmap) fn ugp_is_prefix_step(ub:int, i:int) -> int =
  let st = buf_u64(ub, 3584) in
  st != 0 ? ub : (
    let c = buf_byte(ub, 384 + i) in
    c == 0 ? ub + (mh_wr64(ub, 3584, 1) & 0) : (
      let a = buf_byte(ub, 512 + i) in
      a != c ? ub + (mh_wr64(ub, 3584, -1) & 0) : ub
    )
  );

/// mesh_heartbeat: ugp is prefix [effect(mmap)] (ub) -> int.
effect(mmap) fn ugp_is_prefix(ub:int) -> int =
  let z = buf_set_u64(ub, 3584, 0) in
  let r = iterate(ugp_is_prefix_step, 24, ub + (z & 0)) in
  let st = buf_u64(ub, 3584) in
  (st == 1 ? 1 : 0) + (r & 0);

/// mesh_heartbeat: ugp has dotdot step [effect(mmap)] (ub, i) -> int.
effect(mmap) fn ugp_has_dotdot_step(ub:int, i:int) -> int =
  let base = buf_u64(ub, 3592) in
  let found = buf_u64(ub, 3600) in
  let done = buf_u64(ub, 3608) in
  (found != 0 || done != 0) ? ub : (
    let c0 = buf_byte(ub, base + i) in
    c0 == 0 ? ub + (mh_wr64(ub, 3608, 1) & 0) : (
      c0 == 46 ? (
        let c1 = buf_byte(ub, base + i + 1) in
        c1 == 46 ? (
          let prev_ok = i == 0 ? 1 : (buf_byte(ub, base + i - 1) == 47 ? 1 : 0) in
          let c2 = buf_byte(ub, base + i + 2) in
          let next_ok = (c2 == 0 || c2 == 47) ? 1 : 0 in
          (prev_ok == 1 && next_ok == 1) ? ub + (mh_wr64(ub, 3600, 1) & 0) : ub
        ) : ub
      ) : ub
    )
  );

/// mesh_heartbeat: ugp has dotdot [effect(mmap)] (ub, off) -> int.
effect(mmap) fn ugp_has_dotdot(ub:int, off:int) -> int =
  let z0 = buf_set_u64(ub, 3592, off) in
  let z1 = buf_set_u64(ub, 3600, 0) in
  let z2 = buf_set_u64(ub, 3608, 0) in
  let r = iterate(ugp_has_dotdot_step, 240, ub + ((z0 + z1 + z2) & 0)) in
  let found = buf_u64(ub, 3600) in
  (found == 1 ? 1 : 0) + (r & 0);

/// mesh_heartbeat: ugp copy root step [effect(mmap)] (ud, i) -> int.
effect(mmap) fn ugp_copy_root_step(ud:int, i:int) -> int =
  let done = buf_u64(ud, 4160) in
  done != 0 ? ud : (
    let c = buf_byte(ud, 4864 + i) in
    c == 0 ? ud + (mh_wr64(ud, 4160, 1) & 0) : (
      let pos = buf_u64(ud, 4152) in
      pos >= 230 ? ud + (mh_wr64(ud, 4160, 1) & 0) : (
        let s = mh_sb(ud, 4608 + pos, c) in
        let p = buf_set_u64(ud, 4152, pos + 1) in
        ud + ((s + p) & 0)
      )
    )
  );

/// mesh_heartbeat: ugp copy rel step [effect(mmap)] (ud, i) -> int.
effect(mmap) fn ugp_copy_rel_step(ud:int, i:int) -> int =
  let done = buf_u64(ud, 4160) in
  done != 0 ? ud : (
    let rel_off = buf_u64(ud, 4168) in
    let c = buf_byte(ud, rel_off + i) in
    c == 0 ? ud + (mh_wr64(ud, 4160, 1) & 0) : (
      let pos = buf_u64(ud, 4152) in
      pos >= 254 ? ud + (mh_wr64(ud, 4160, 1) & 0) : (
        let s = mh_sb(ud, 4608 + pos, c) in
        let p = buf_set_u64(ud, 4152, pos + 1) in
        ud + ((s + p) & 0)
      )
    )
  );

/// mesh_heartbeat: ugp copy ub to ud step [effect(mmap)] (ud, i) -> int.
effect(mmap) fn ugp_copy_ub_to_ud_step(ud:int, i:int) -> int =
  let ub = buf_u64(ud, 4136) in
  let uboff = buf_u64(ud, 4144) in
  let c = buf_byte(ub, uboff + i) in
  ud + (mh_sb(ud, 4864 + i, c) & 0);

/// mesh_heartbeat: ugp join path [effect(mmap)] (ub, ud, root_off, rel_off) -> int.
effect(mmap) fn ugp_join_path(ub:int, ud:int, root_off:int, rel_off:int) -> int =
  let z0 = buf_set_u64(ud, 4152, 0) in
  let z1 = buf_set_u64(ud, 4160, 0) in
  let z2 = buf_set_u64(ud, 4168, rel_off) in
  let rc = root_off >= 0 ? (
    let su = buf_set_u64(ud, 4136, ub) in
    let so = buf_set_u64(ud, 4144, root_off) in
    let cr = iterate(ugp_copy_ub_to_ud_step, 230, ud + ((su + so) & 0)) in
    let tz = buf_set_byte(ud, 4864 + 230, 0) in
    let rlen0 = mh_cstr_len(ud, 4864, 230) in
    let rlen = (rlen0 > 1 && buf_byte(ud, 4864 + rlen0 - 1) == 47) ? (
      let tr = buf_set_byte(ud, 4864 + rlen0 - 1, 0) in rlen0 - 1 + (tr & 0)
    ) : (rlen0 == 1 && buf_byte(ud, 4864) == 47 ? (let tr = buf_set_byte(ud, 4864, 0) in 0 + (tr & 0)) : rlen0) in
    let cp = iterate(ugp_copy_root_step, 230, ud + ((cr + tz + rlen) & 0)) in
    cp & 0
  ) : 0 in
  let z3 = buf_set_u64(ud, 4160, 0) in
  let cr2 = iterate(ugp_copy_rel_step, 128, ud + ((z0 + z1 + z2 + rc + z3) & 0)) in
  let pos = buf_u64(ud, 4152) in
  let nul = buf_set_byte(ud, 4608 + pos, 0) in
  pos + ((cr2 + nul) & 0);

/// mesh_heartbeat: ugp open nofollow ok [effect(mmap, openat, close)] (ud, path_off) -> int.
effect(mmap, openat, close) fn ugp_open_nofollow_ok(ud:int, path_off:int) -> int =
  let fd = sys_openat(-100, ud + path_off, 131072, 0) in
  fd >= 0 ? (let c = sys_close(fd) in 1 + (c & 0)) : 0;

/// mesh_heartbeat: ugp read loop step [effect(mmap, openat, read, close)] (ud, i) -> int.
effect(mmap, openat, read, close) fn ugp_read_loop_step(ud:int, i:int) -> int =
  let done = buf_u64(ud, 4184) in
  done != 0 ? ud : (
    let fd = buf_u64(ud, 4176) in
    let tot = buf_u64(ud, 4104) in
    tot >= 2097152 ? ud + (mh_wr64(ud, 4184, 1) & 0) : (
      let rem = 2097152 - tot in
      let chunk = rem > 65536 ? 65536 : rem in
      let n = sys_read(fd, ud + 7680 + tot, chunk) in
      n > 0 ? ud + (mh_wr64(ud, 4104, tot + n) & 0) : ud + (mh_wr64(ud, 4184, 1) & 0)
    )
  );

/// mesh_heartbeat: ugp read json [effect(mmap, openat, read, close)] (ud, path_off) -> int.
effect(mmap, openat, read, close) fn ugp_read_json(ud:int, path_off:int) -> int =
  let z0 = buf_set_u64(ud, 4104, 0) in
  let z1 = buf_set_u64(ud, 4184, 0) in
  let fd = sys_openat(-100, ud + path_off, 131072, 0) in
  fd < 0 ? (-1 + ((z0 + z1) & 0)) : (
    let sfd = buf_set_u64(ud, 4176, fd) in
    let rd = iterate(ugp_read_loop_step, 64, ud + ((z0 + z1 + sfd) & 0)) in
    let cl = sys_close(fd) in
    let tot = buf_u64(ud, 4104) in
    let nul = buf_set_byte(ud, 7680 + tot, 0) in
    tot + ((rd + cl + nul) & 0)
  );

/// mesh_heartbeat: ugp key match step [effect(mmap)] (ud, i) -> int.
effect(mmap) fn ugp_key_match_step(ud:int, i:int) -> int =
  let ok = buf_u64(ud, 4248) in
  ok == 0 ? ud : (
    let klen = buf_u64(ud, 4128) in
    i >= klen ? ud : (
      let jb = buf_u64(ud, 4112) in
      let idx = buf_u64(ud, 4192) in
      let koff = buf_u64(ud, 4120) in
      let c1 = buf_byte(ud, jb + idx + i) in
      let c2 = buf_byte(ud, koff + i) in
      c1 != c2 ? ud + (mh_wr64(ud, 4248, 0) & 0) : ud
    )
  );

/// mesh_heartbeat: ugp json inner step [effect(mmap)] (ud, k) -> int.
effect(mmap) fn ugp_json_inner_step(ud:int, k:int) -> int =
  let mode = buf_u64(ud, 4240) in
  mode == 3 ? ud : (
    let idx = buf_u64(ud, 4192) in
    let jlen = buf_u64(ud, 4104) in
    idx >= jlen ? ud + (mh_wr64(ud, 4240, 3) & 0) : (
      let jb = buf_u64(ud, 4112) in
      let c = buf_byte(ud, jb + idx) in
      mode == 2 ? (
        (c == 32 || c == 9 || c == 10 || c == 13 || c == 58) ?
          ud + (mh_wr64(ud, 4192, idx + 1) & 0) :
          (c >= 48 && c <= 57 ? (
            let s1 = buf_set_u64(ud, 4232, c - 48) in
            let s2 = buf_set_u64(ud, 4224, 1) in
            let s3 = buf_set_u64(ud, 4240, 1) in
            let s4 = buf_set_u64(ud, 4192, idx + 1) in
            ud + ((s1 + s2 + s3 + s4) & 0)
          ) : (
            ud + (mh_wr64(ud, 4240, 0) & 0)
          ))
      ) : (
        mode == 1 ? (
          (c >= 48 && c <= 57) ? (
            let v = buf_u64(ud, 4232) in
            let s1 = buf_set_u64(ud, 4232, v * 10 + (c - 48)) in
            let s2 = buf_set_u64(ud, 4192, idx + 1) in
            ud + ((s1 + s2) & 0)
          ) : (
            ud + (mh_wr64(ud, 4240, 3) & 0)
          )
        ) : (
          let in_str = buf_u64(ud, 4208) in
          in_str == 1 ? (
            let esc = buf_u64(ud, 4216) in
            esc == 1 ? (
              let s1 = buf_set_u64(ud, 4216, 0) in
              let s2 = buf_set_u64(ud, 4192, idx + 1) in
              ud + ((s1 + s2) & 0)
            ) : (
              c == 92 ? (
                let s1 = buf_set_u64(ud, 4216, 1) in
                let s2 = buf_set_u64(ud, 4192, idx + 1) in
                ud + ((s1 + s2) & 0)
              ) : (
                c == 34 ? (
                  let s1 = buf_set_u64(ud, 4208, 0) in
                  let s2 = buf_set_u64(ud, 4192, idx + 1) in
                  ud + ((s1 + s2) & 0)
                ) : (
                  ud + (mh_wr64(ud, 4192, idx + 1) & 0)
                )
              )
            )
          ) : (
            let depth = buf_u64(ud, 4200) in
            c == 123 ? (
              let s1 = buf_set_u64(ud, 4200, depth + 1) in
              let s2 = buf_set_u64(ud, 4192, idx + 1) in
              ud + ((s1 + s2) & 0)
            ) : (
              c == 125 ? (
                let s1 = buf_set_u64(ud, 4200, depth > 0 ? depth - 1 : 0) in
                let s2 = buf_set_u64(ud, 4192, idx + 1) in
                ud + ((s1 + s2) & 0)
              ) : (
                c == 34 ? (
                  depth == 1 ? (
                    let klen = buf_u64(ud, 4128) in
                    let has_room = (idx + 1 + klen < jlen) ? 1 : 0 in
                    has_room == 1 && buf_byte(ud, jb + idx + 1 + klen) == 34 ? (
                      let s0 = buf_set_u64(ud, 4248, 1) in
                      let si = buf_set_u64(ud, 4192, idx + 1) in
                      let m = iterate(ugp_key_match_step, 32, ud + ((s0 + si) & 0)) in
                      let ok = buf_u64(ud, 4248) in
                      ok == 1 ? (
                        let sn = buf_set_u64(ud, 4192, idx + 1 + klen + 1) in
                        let sm = buf_set_u64(ud, 4240, 2) in
                        ud + ((m + sn + sm) & 0)
                      ) : (
                        let sn = buf_set_u64(ud, 4192, idx + 1) in
                        let ss = buf_set_u64(ud, 4208, 1) in
                        ud + ((m + sn + ss) & 0)
                      )
                    ) : (
                      let s1 = buf_set_u64(ud, 4208, 1) in
                      let s2 = buf_set_u64(ud, 4192, idx + 1) in
                      ud + ((s1 + s2) & 0)
                    )
                  ) : (
                    let s1 = buf_set_u64(ud, 4208, 1) in
                    let s2 = buf_set_u64(ud, 4192, idx + 1) in
                    ud + ((s1 + s2) & 0)
                  )
                ) : (
                  ud + (mh_wr64(ud, 4192, idx + 1) & 0)
                )
              )
            )
          )
        )
      )
    )
  );

/// mesh_heartbeat: ugp json outer step [effect(mmap)] (ud, o) -> int.
effect(mmap) fn ugp_json_outer_step(ud:int, o:int) -> int =
  let mode = buf_u64(ud, 4240) in
  mode == 3 ? ud : iterate(ugp_json_inner_step, 8192, ud);

/// mesh_heartbeat: ugp parse json u64 [effect(mmap)] (ud, json_base, json_len, key_off) -> int.
effect(mmap) fn ugp_parse_json_u64(ud:int, json_base:int, json_len:int, key_off:int) -> int =
  let klen = mh_cstr_len(ud, key_off, 32) in
  let z0 = buf_set_u64(ud, 4104, json_len) in
  let z1 = buf_set_u64(ud, 4112, json_base) in
  let z2 = buf_set_u64(ud, 4120, key_off) in
  let z3 = buf_set_u64(ud, 4128, klen) in
  let z4 = buf_set_u64(ud, 4192, 0) in
  let z5 = buf_set_u64(ud, 4200, 0) in
  let z6 = buf_set_u64(ud, 4208, 0) in
  let z7 = buf_set_u64(ud, 4216, 0) in
  let z8 = buf_set_u64(ud, 4224, 0) in
  let z9 = buf_set_u64(ud, 4232, 0) in
  let za = buf_set_u64(ud, 4240, 0) in
  let r = iterate(ugp_json_outer_step, 260, ud + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + za) & 0)) in
  let found = buf_u64(ud, 4224) in
  let val = buf_u64(ud, 4232) in
  (found == 1 ? val : -1) + (r & 0);

/// mesh_heartbeat: ugp out byte [effect(mmap)] (ud, ch) -> int.
effect(mmap) fn ugp_out_byte(ud:int, ch:int) -> int =
  let pos = buf_u64(ud, 4096) in
  pos >= 2500 ? 0 : (
    let s = mh_sb(ud, 5120 + pos, ch) in
    let p = buf_set_u64(ud, 4096, pos + 1) in
    (s + p) & 0
  );

/// mesh_heartbeat: ugp out cstr step [effect(mmap)] (ud, i) -> int.
effect(mmap) fn ugp_out_cstr_step(ud:int, i:int) -> int =
  let done = buf_u64(ud, 4256) in
  done != 0 ? ud : (
    let soff = buf_u64(ud, 4280) in
    let c = buf_byte(ud, soff + i) in
    c == 0 ? ud + (mh_wr64(ud, 4256, 1) & 0) : ud + (ugp_out_byte(ud, c) & 0)
  );

/// mesh_heartbeat: ugp out cstr [effect(mmap)] (ud, soff) -> int.
effect(mmap) fn ugp_out_cstr(ud:int, soff:int) -> int =
  let z = buf_set_u64(ud, 4256, 0) in
  let s = buf_set_u64(ud, 4280, soff) in
  let r = iterate(ugp_out_cstr_step, 128, ud + ((z + s) & 0)) in
  r & 0;

/// mesh_heartbeat: ugp out uint rev step [effect(mmap)] (ud, i) -> int.
effect(mmap) fn ugp_out_uint_rev_step(ud:int, i:int) -> int =
  let n = buf_u64(ud, 4264) in
  let d = buf_u64(ud, 4272) in
  (n == 0 && d > 0) ? ud : (
    let rem = n % 10 in
    let s = mh_sb(ud, 4288 + d, 48 + rem) in
    let sd = buf_set_u64(ud, 4272, d + 1) in
    let sn = buf_set_u64(ud, 4264, n / 10) in
    ud + ((s + sd + sn) & 0)
  );

/// mesh_heartbeat: ugp out uint emit step [effect(mmap)] (ud, i) -> int.
effect(mmap) fn ugp_out_uint_emit_step(ud:int, i:int) -> int =
  let d = buf_u64(ud, 4272) in
  i >= d ? ud : ud + (ugp_out_byte(ud, buf_byte(ud, 4288 + d - 1 - i)) & 0);

/// mesh_heartbeat: ugp out uint [effect(mmap)] (ud, v) -> int.
effect(mmap) fn ugp_out_uint(ud:int, v:int) -> int =
  v < 0 ? (let a = ugp_out_byte(ud, 45) in let b = ugp_out_byte(ud, 49) in (a + b) & 0) : (
    let z0 = buf_set_u64(ud, 4264, v) in
    let z1 = buf_set_u64(ud, 4272, 0) in
    let r1 = iterate(ugp_out_uint_rev_step, 24, ud + ((z0 + z1) & 0)) in
    let r2 = iterate(ugp_out_uint_emit_step, 24, ud + (r1 & 0)) in
    r2 & 0
  );

/// mesh_heartbeat: ugp run [effect(mmap, openat, read, write, close)] (ub, root_off) -> int.
effect(mmap, openat, read, write, close) fn ugp_run(ub:int, root_off:int) -> int =
  let ud = sys_mmap_rw(2105344) in
  let init = ugp_init_data(ud) in
  let j0 = ugp_join_path(ub, ud, root_off, 0) in
  let p0 = ugp_open_nofollow_ok(ud, 4608) in
  let j1 = ugp_join_path(ub, ud, root_off, 128) in
  let p1 = ugp_open_nofollow_ok(ud, 4608) in
  let jlen = p1 == 1 ? ugp_read_json(ud, 4608) : 0 in
  let j2 = ugp_join_path(ub, ud, root_off, 256) in
  let p2 = ugp_open_nofollow_ok(ud, 4608) in
  let j3 = ugp_join_path(ub, ud, root_off, 384) in
  let p3 = ugp_open_nofollow_ok(ud, 4608) in
  let j4 = ugp_join_path(ub, ud, root_off, 512) in
  let p4 = ugp_open_nofollow_ok(ud, 4608) in
  let paths_ok = p0 + p1 + p2 + p3 + p4 in
  let schema = jlen > 0 ? ugp_parse_json_u64(ud, 7680, jlen, 640) : -1 in
  let node_count = jlen > 0 ? ugp_parse_json_u64(ud, 7680, jlen, 672) : -1 in
  let hot_nodes = jlen > 0 ? ugp_parse_json_u64(ud, 7680, jlen, 704) : -1 in
  let warm_nodes = jlen > 0 ? ugp_parse_json_u64(ud, 7680, jlen, 736) : -1 in
  let ok = (paths_ok == 5 && jlen > 0 && schema == 1 && node_count >= 0 && hot_nodes >= 0 && warm_nodes >= 0) ? 1 : 0 in
  let z0 = buf_set_u64(ud, 4096, 0) in
  let o0 = ugp_out_cstr(ud, 768) in
  let o1 = ugp_out_cstr(ud, ok == 1 ? 1024 : 1040) in
  let o2 = ugp_out_cstr(ud, 832) in
  let o3 = ugp_out_uint(ud, paths_ok) in
  let o4 = ugp_out_cstr(ud, 864) in
  let o5 = ugp_out_uint(ud, schema) in
  let o6 = ugp_out_cstr(ud, 896) in
  let o7 = ugp_out_uint(ud, node_count) in
  let o8 = ugp_out_cstr(ud, 928) in
  let o9 = ugp_out_uint(ud, hot_nodes) in
  let o10 = ugp_out_cstr(ud, 960) in
  let o11 = ugp_out_uint(ud, warm_nodes) in
  let o12 = ugp_out_cstr(ud, 992) in
  let o13 = ugp_out_uint(ud, jlen > 0 ? jlen : 0) in
  let o14 = ugp_out_cstr(ud, 1056) in
  let out_len = buf_u64(ud, 4096) in
  let w = sys_write(1, ud + 5120, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + o10 + o11 + o12 + o13 + o14 + w) & 0);

/// mesh_heartbeat: ugp copy ud to ub step [effect(mmap)] (ud, i) -> int.
effect(mmap) fn ugp_copy_ud_to_ub_step(ud:int, i:int) -> int =
  let ub = buf_u64(ud, 4320) in
  let ud_off = buf_u64(ud, 4328) in
  let ub_off = buf_u64(ud, 4336) in
  ud + (mh_sb(ub, ub_off + i, buf_byte(ud, ud_off + i)) & 0);

/// mesh_heartbeat: ugp copy ud to ub [effect(mmap)] (ud, ud_off, ub, ub_off, n) -> int.
effect(mmap) fn ugp_copy_ud_to_ub(ud:int, ud_off:int, ub:int, ub_off:int, n:int) -> int =
  let s0 = buf_set_u64(ud, 4320, ub) in
  let s1 = buf_set_u64(ud, 4328, ud_off) in
  let s2 = buf_set_u64(ud, 4336, ub_off) in
  iterate(ugp_copy_ud_to_ub_step, n, ud + ((s0 + s1 + s2) & 0)) & 0;

/// mesh_heartbeat: ugp selftest [effect(mmap, write)] (ub) -> int.
effect(mmap, write) fn ugp_selftest(ub:int) -> int =
  let ud = sys_mmap_rw(2105344) in
  let init = ugp_init_data(ud) in
  let c0 = ugp_copy_ud_to_ub(ud, 1536, ub, 1536, 16) in
  let c1 = ugp_copy_ud_to_ub(ud, 1552, ub, 1600, 16) in
  let c2 = ugp_copy_ud_to_ub(ud, 1568, ub, 1664, 16) in
  let c3 = ugp_copy_ud_to_ub(ud, 1584, ub, 1728, 16) in
  let t1 = (ugp_has_dotdot(ub, 1536) == 1 && ugp_has_dotdot(ub, 1600) == 0 && ugp_has_dotdot(ub, 1664) == 0 && ugp_has_dotdot(ub, 1728) == 1) ? 1 : 0 in
  let c4 = ugp_copy_ud_to_ub(ud, 1600, ub, 512, 48) in
  let p_yes = ugp_is_prefix(ub) in
  let c5 = ugp_copy_ud_to_ub(ud, 1648, ub, 512, 48) in
  let p_no = ugp_is_prefix(ub) in
  let t2 = (p_yes == 1 && p_no == 0) ? 1 : 0 in
  let jlen = mh_cstr_len(ud, 1280, 200) in
  let s_v = ugp_parse_json_u64(ud, 1280, jlen, 640) in
  let n_v = ugp_parse_json_u64(ud, 1280, jlen, 672) in
  let h_v = ugp_parse_json_u64(ud, 1280, jlen, 704) in
  let w_v = ugp_parse_json_u64(ud, 1280, jlen, 736) in
  let t3 = (s_v == 1 && n_v == 73 && h_v == 32 && w_v == 4) ? 1 : 0 in
  let m_v = ugp_parse_json_u64(ud, 1280, jlen, 1696) in
  let t4 = m_v == -1 ? 1 : 0 in
  let z0 = buf_set_u64(ud, 4096, 0) in
  let fu0 = ugp_out_uint(ud, 0) in
  let fu1 = ugp_out_uint(ud, 73) in
  let t5 = (buf_u64(ud, 4096) == 3 && buf_byte(ud, 5120) == 48 && buf_byte(ud, 5121) == 55 && buf_byte(ud, 5122) == 51) ? 1 : 0 in
  let ok = (t1 + t2 + t3 + t4 + t5 == 5) ? 1 : 0 in
  let soff = ok == 1 ? 1088 : 1152 in
  let slen = mh_cstr_len(ud, soff, 80) in
  let w = sys_write(1, ud + soff, slen) in
  (ok == 1 ? 0 : 1) + ((init + c0 + c1 + c2 + c3 + c4 + c5 + z0 + fu0 + fu1 + w) & 0);

/// mesh_heartbeat: ugp dispatch [effect(mmap, openat, read, write, close)] (ub, argc) -> int.
effect(mmap, openat, read, write, close) fn ugp_dispatch(ub:int, argc:int) -> int =
  mh_cstr_eq(ub, 512, 64, 64) == 1 ? (
    argc == 2 ? ugp_selftest(ub) : ugp_err64(ub)
  ) : (
    mh_cstr_eq(ub, 512, 0, 64) != 1 ? ugp_err64(ub) : (
      argc == 2 ? ugp_run(ub, -1) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(ub, 2, 768, 240) in
          mh_cstr_eq(ub, 768, 128, 64) == 1 ?
            ugp_run(ub, -1) + (a2 & 0) :
            ugp_err64(ub) + (a2 & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(ub, 2, 768, 240) in
            let a3 = ict_copy_argv(ub, 3, 1024, 240) in
            (mh_cstr_eq(ub, 768, 192, 64) == 1 && ugp_has_dotdot(ub, 1024) == 0) ?
              ugp_run(ub, 1024) + ((a2 + a3) & 0) :
              ugp_err64(ub) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(ub, 2, 768, 240) in
              let a3 = ict_copy_argv(ub, 3, 1024, 240) in
              let a4 = ict_copy_argv(ub, 4, 1280, 240) in
              (mh_cstr_eq(ub, 768, 128, 64) == 1 && mh_cstr_eq(ub, 1024, 192, 64) == 1 && ugp_has_dotdot(ub, 1280) == 0) ?
                ugp_run(ub, 1280) + ((a2 + a3 + a4) & 0) :
                ugp_err64(ub) + ((a2 + a3 + a4) & 0)
            ) : ugp_err64(ub)
          )
        )
      )
    )
  );


// === --gh-archive-tmp-preflight (read-only zero-libc preflight for server-storage-gc-github-workspace-archive-tmp.timer) ===
/// mesh_heartbeat: gap init cli [effect(mmap)] (gb) -> int.
effect(mmap) fn gap_init_cli(gb:int) -> int =
  let w1 = buf_set_u64(gb, 0, 7165896804752895277) in
  let w2 = buf_set_u64(gb, 8, 8101259043033999720) in
  let w3 = buf_set_u64(gb, 16, 7451606245505658925) in
  let s4 = buf_set_byte(gb, 24, 104) in
  let s5 = buf_set_byte(gb, 25, 116) in
  let s6 = buf_set_byte(gb, 26, 0) in
  let w7 = buf_set_u64(gb, 64, 7165896804752895277) in
  let w8 = buf_set_u64(gb, 72, 8101259043033999720) in
  let w9 = buf_set_u64(gb, 80, 7451606245505658925) in
  let w10 = buf_set_u64(gb, 88, 8387510539003982952) in
  let s11 = buf_set_byte(gb, 96, 101) in
  let s12 = buf_set_byte(gb, 97, 115) in
  let s13 = buf_set_byte(gb, 98, 116) in
  let s14 = buf_set_byte(gb, 99, 0) in
  let w15 = buf_set_u64(gb, 128, 8462876649416043821) in
  let s16 = buf_set_byte(gb, 136, 110) in
  let s17 = buf_set_byte(gb, 137, 0) in
  let w18 = buf_set_u64(gb, 192, 3272818841408974125) in
  let s19 = buf_set_byte(gb, 200, 114) in
  let s20 = buf_set_byte(gb, 201, 111) in
  let s21 = buf_set_byte(gb, 202, 111) in
  let s22 = buf_set_byte(gb, 203, 116) in
  let s23 = buf_set_byte(gb, 204, 0) in
  let w24 = buf_set_u64(gb, 256, 7595430114468128871) in
  let w25 = buf_set_u64(gb, 264, 8083240521602786678) in
  let w26 = buf_set_u64(gb, 272, 8388068008465425778) in
  let w27 = buf_set_u64(gb, 280, 7596553832753602618) in
  let w28 = buf_set_u64(gb, 288, 2891437848909652068) in
  let w29 = buf_set_u64(gb, 296, 2860053992137586) in
  let w30 = buf_set_u64(gb, 384, 7165896804752895277) in
  let w31 = buf_set_u64(gb, 392, 8101259043033999720) in
  let w32 = buf_set_u64(gb, 400, 7451606245505658925) in
  let s33 = buf_set_byte(gb, 408, 104) in
  let s34 = buf_set_byte(gb, 409, 116) in
  let s35 = buf_set_byte(gb, 410, 0) in
  let g1 = (w1 + w2 + w3 + s4 + s5 + s6 + w7 + w8 + w9 + w10 + s11 + s12 + s13 + s14 + w15 + s16 + s17 + w18 + s19 + s20 + s21 + s22 + s23 + w24) & 0 in
  let g2 = (w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + s33 + s34 + s35) & 0 in
  (g1 + g2) & 0;

/// mesh_heartbeat: gap init data a [effect(mmap)] (gd) -> int.
effect(mmap) fn gap_init_data_a(gd:int) -> int =
  let w1 = buf_set_u64(gd, 0, 8243121340625743663) in
  let w2 = buf_set_u64(gd, 8, 8245937480771200374) in
  let w3 = buf_set_u64(gd, 16, 7074982834416740193) in
  let w4 = buf_set_u64(gd, 24, 8460139896067026537) in
  let w5 = buf_set_u64(gd, 32, 8102938293810179426) in
  let w6 = buf_set_u64(gd, 40, 7521981564337873761) in
  let w7 = buf_set_u64(gd, 48, 7953747763247019625) in
  let s8 = buf_set_byte(gd, 56, 46) in
  let s9 = buf_set_byte(gd, 57, 112) in
  let s10 = buf_set_byte(gd, 58, 121) in
  let s11 = buf_set_byte(gd, 59, 0) in
  let w12 = buf_set_u64(gd, 128, 7091318039309809199) in
  let w13 = buf_set_u64(gd, 136, 3274791438451569455) in
  let w14 = buf_set_u64(gd, 144, 3271134372583928947) in
  let w15 = buf_set_u64(gd, 152, 8460139896067023719) in
  let w16 = buf_set_u64(gd, 160, 8102938293810179426) in
  let w17 = buf_set_u64(gd, 168, 7521981564337873761) in
  let w18 = buf_set_u64(gd, 176, 7953747763247019625) in
  let s19 = buf_set_byte(gd, 184, 46) in
  let s20 = buf_set_byte(gd, 185, 106) in
  let s21 = buf_set_byte(gd, 186, 115) in
  let s22 = buf_set_byte(gd, 187, 111) in
  let s23 = buf_set_byte(gd, 188, 110) in
  let s24 = buf_set_byte(gd, 189, 0) in
  let w25 = buf_set_u64(gd, 256, 7091318039309809199) in
  let w26 = buf_set_u64(gd, 264, 3274791438451569455) in
  let w27 = buf_set_u64(gd, 272, 3271134372583928947) in
  let w28 = buf_set_u64(gd, 280, 8460139896067023719) in
  let w29 = buf_set_u64(gd, 288, 8102938293810179426) in
  let w30 = buf_set_u64(gd, 296, 7521981564337873761) in
  let w31 = buf_set_u64(gd, 304, 8318840530530563689) in
  let w32 = buf_set_u64(gd, 312, 31084788931523183) in
  let w33 = buf_set_u64(gd, 384, 8320808433912931631) in
  let w34 = buf_set_u64(gd, 392, 8320808433929250164) in
  let w35 = buf_set_u64(gd, 400, 8534995789211854196) in
  let w36 = buf_set_u64(gd, 408, 7021797314963272293) in
  let w37 = buf_set_u64(gd, 416, 7595089201539671399) in
  let w38 = buf_set_u64(gd, 424, 8245940479547762804) in
  let w39 = buf_set_u64(gd, 432, 7002364473141916523) in
  let w40 = buf_set_u64(gd, 440, 8371458841600615282) in
  let w41 = buf_set_u64(gd, 448, 7599387201283977325) in
  let s42 = buf_set_byte(gd, 456, 99) in
  let s43 = buf_set_byte(gd, 457, 101) in
  let s44 = buf_set_byte(gd, 458, 0) in
  let w45 = buf_set_u64(gd, 512, 8320808433912931631) in
  let w46 = buf_set_u64(gd, 520, 8320808433929250164) in
  let w47 = buf_set_u64(gd, 528, 8534995789211854196) in
  let w48 = buf_set_u64(gd, 536, 7021797314963272293) in
  let w49 = buf_set_u64(gd, 544, 7595089201539671399) in
  let w50 = buf_set_u64(gd, 552, 8245940479547762804) in
  let w51 = buf_set_u64(gd, 560, 7002364473141916523) in
  let w52 = buf_set_u64(gd, 568, 8371458841600615282) in
  let w53 = buf_set_u64(gd, 576, 8243114992659755117) in
  let s54 = buf_set_byte(gd, 584, 0) in
  let s55 = buf_set_byte(gd, 640, 115) in
  let s56 = buf_set_byte(gd, 641, 99) in
  let s57 = buf_set_byte(gd, 642, 104) in
  let s58 = buf_set_byte(gd, 643, 101) in
  let s59 = buf_set_byte(gd, 644, 109) in
  let s60 = buf_set_byte(gd, 645, 97) in
  let s61 = buf_set_byte(gd, 646, 0) in
  let w62 = buf_set_u64(gd, 672, 7310575252086552165) in
  let s63 = buf_set_byte(gd, 680, 100) in
  let s64 = buf_set_byte(gd, 681, 0) in
  let w65 = buf_set_u64(gd, 704, 7234318571535561313) in
  let w66 = buf_set_u64(gd, 712, 8387229111175570271) in
  let s67 = buf_set_byte(gd, 720, 101) in
  let s68 = buf_set_byte(gd, 721, 0) in
  let w69 = buf_set_u64(gd, 736, 7236828730661825908) in
  let s70 = buf_set_byte(gd, 744, 105) in
  let s71 = buf_set_byte(gd, 745, 100) in
  let s72 = buf_set_byte(gd, 746, 97) in
  let s73 = buf_set_byte(gd, 747, 116) in
  let s74 = buf_set_byte(gd, 748, 101) in
  let s75 = buf_set_byte(gd, 749, 115) in
  let s76 = buf_set_byte(gd, 750, 0) in
  let w77 = buf_set_u64(gd, 768, 6877116977579712886) in
  let w78 = buf_set_u64(gd, 776, 8386094384959873379) in
  let s79 = buf_set_byte(gd, 784, 101) in
  let s80 = buf_set_byte(gd, 785, 115) in
  let s81 = buf_set_byte(gd, 786, 0) in
  let w82 = buf_set_u64(gd, 800, 6876549599514881396) in
  let s83 = buf_set_byte(gd, 808, 98) in
  let s84 = buf_set_byte(gd, 809, 121) in
  let s85 = buf_set_byte(gd, 810, 116) in
  let s86 = buf_set_byte(gd, 811, 101) in
  let s87 = buf_set_byte(gd, 812, 115) in
  let s88 = buf_set_byte(gd, 813, 0) in
  let g1 = (w1 + w2 + w3 + w4 + w5 + w6 + w7 + s8 + s9 + s10 + s11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + s19 + s20 + s21 + s22 + s23 + s24) & 0 in
  let g2 = (w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + s42 + s43 + s44 + w45 + w46 + w47 + w48) & 0 in
  let g3 = (w49 + w50 + w51 + w52 + w53 + s54 + s55 + s56 + s57 + s58 + s59 + s60 + s61 + w62 + s63 + s64 + w65 + w66 + s67 + s68 + w69 + s70 + s71 + s72) & 0 in
  let g4 = (s73 + s74 + s75 + s76 + w77 + w78 + s79 + s80 + s81 + w82 + s83 + s84 + s85 + s86 + s87 + s88) & 0 in
  (g1 + g2 + g3 + g4) & 0;

/// mesh_heartbeat: gap init data b [effect(mmap)] (gd) -> int.
effect(mmap) fn gap_init_data_b(gd:int) -> int =
  let w1 = buf_set_u64(gd, 864, 5280544583655049287) in
  let w2 = buf_set_u64(gd, 872, 5791435938879980886) in
  let w3 = buf_set_u64(gd, 880, 6073182477646972242) in
  let s4 = buf_set_byte(gd, 888, 32) in
  let s5 = buf_set_byte(gd, 889, 111) in
  let s6 = buf_set_byte(gd, 890, 107) in
  let s7 = buf_set_byte(gd, 891, 61) in
  let s8 = buf_set_byte(gd, 892, 0) in
  let w9 = buf_set_u64(gd, 928, 8025259953463848992) in
  let s10 = buf_set_byte(gd, 936, 107) in
  let s11 = buf_set_byte(gd, 937, 61) in
  let s12 = buf_set_byte(gd, 938, 0) in
  let w13 = buf_set_u64(gd, 960, 7882821499124462895) in
  let s14 = buf_set_byte(gd, 968, 97) in
  let s15 = buf_set_byte(gd, 969, 61) in
  let s16 = buf_set_byte(gd, 970, 0) in
  let w17 = buf_set_u64(gd, 992, 6877682122580386592) in
  let w18 = buf_set_u64(gd, 1000, 17277096060019571) in
  let w19 = buf_set_u64(gd, 1024, 8386113089492641056) in
  let s20 = buf_set_byte(gd, 1032, 101) in
  let s21 = buf_set_byte(gd, 1033, 100) in
  let s22 = buf_set_byte(gd, 1034, 61) in
  let s23 = buf_set_byte(gd, 1035, 0) in
  let w24 = buf_set_u64(gd, 1056, 7311146942148534560) in
  let w25 = buf_set_u64(gd, 1064, 7308339910638002020) in
  let s26 = buf_set_byte(gd, 1072, 116) in
  let s27 = buf_set_byte(gd, 1073, 101) in
  let s28 = buf_set_byte(gd, 1074, 61) in
  let s29 = buf_set_byte(gd, 1075, 0) in
  let w30 = buf_set_u64(gd, 1088, 7953747678472270880) in
  let w31 = buf_set_u64(gd, 1096, 4427994409159911780) in
  let s32 = buf_set_byte(gd, 1104, 0) in
  let w33 = buf_set_u64(gd, 1120, 8101259257999095328) in
  let w34 = buf_set_u64(gd, 1128, 7017849999419597663) in
  let s35 = buf_set_byte(gd, 1136, 116) in
  let s36 = buf_set_byte(gd, 1137, 101) in
  let s37 = buf_set_byte(gd, 1138, 115) in
  let s38 = buf_set_byte(gd, 1139, 61) in
  let s39 = buf_set_byte(gd, 1140, 0) in
  let w40 = buf_set_u64(gd, 1152, 7956010473402233888) in
  let w41 = buf_set_u64(gd, 1160, 17296853162353247) in
  let w42 = buf_set_u64(gd, 1184, 8746658353991873312) in
  let s43 = buf_set_byte(gd, 1192, 116) in
  let s44 = buf_set_byte(gd, 1193, 101) in
  let s45 = buf_set_byte(gd, 1194, 115) in
  let s46 = buf_set_byte(gd, 1195, 61) in
  let s47 = buf_set_byte(gd, 1196, 0) in
  let s48 = buf_set_byte(gd, 1216, 116) in
  let s49 = buf_set_byte(gd, 1217, 114) in
  let s50 = buf_set_byte(gd, 1218, 117) in
  let s51 = buf_set_byte(gd, 1219, 101) in
  let s52 = buf_set_byte(gd, 1220, 0) in
  let s53 = buf_set_byte(gd, 1232, 102) in
  let s54 = buf_set_byte(gd, 1233, 97) in
  let s55 = buf_set_byte(gd, 1234, 108) in
  let s56 = buf_set_byte(gd, 1235, 115) in
  let s57 = buf_set_byte(gd, 1236, 101) in
  let s58 = buf_set_byte(gd, 1237, 0) in
  let s59 = buf_set_byte(gd, 1248, 10) in
  let s60 = buf_set_byte(gd, 1249, 0) in
  let w61 = buf_set_u64(gd, 1280, 5280544583655049287) in
  let w62 = buf_set_u64(gd, 1288, 5791435938879980886) in
  let w63 = buf_set_u64(gd, 1296, 6073182477646972242) in
  let w64 = buf_set_u64(gd, 1304, 6000294739445109599) in
  let w65 = buf_set_u64(gd, 1312, 8007491754507910484) in
  let s66 = buf_set_byte(gd, 1320, 107) in
  let s67 = buf_set_byte(gd, 1321, 61) in
  let s68 = buf_set_byte(gd, 1322, 53) in
  let s69 = buf_set_byte(gd, 1323, 47) in
  let s70 = buf_set_byte(gd, 1324, 53) in
  let s71 = buf_set_byte(gd, 1325, 10) in
  let s72 = buf_set_byte(gd, 1326, 0) in
  let w73 = buf_set_u64(gd, 1344, 5280544583655049287) in
  let w74 = buf_set_u64(gd, 1352, 5791435938879980886) in
  let w75 = buf_set_u64(gd, 1360, 6073182477646972242) in
  let w76 = buf_set_u64(gd, 1368, 6000294739445109599) in
  let w77 = buf_set_u64(gd, 1376, 2898627278552404) in
  let g1 = (w1 + w2 + w3 + s4 + s5 + s6 + s7 + s8 + w9 + s10 + s11 + s12 + w13 + s14 + s15 + s16 + w17 + w18 + w19 + s20 + s21 + s22 + s23 + w24) & 0 in
  let g2 = (w25 + s26 + s27 + s28 + s29 + w30 + w31 + s32 + w33 + w34 + s35 + s36 + s37 + s38 + s39 + w40 + w41 + w42 + s43 + s44 + s45 + s46 + s47 + s48) & 0 in
  let g3 = (s49 + s50 + s51 + s52 + s53 + s54 + s55 + s56 + s57 + s58 + s59 + s60 + w61 + w62 + w63 + w64 + w65 + s66 + s67 + s68 + s69 + s70 + s71 + s72) & 0 in
  let g4 = (w73 + w74 + w75 + w76 + w77) & 0 in
  (g1 + g2 + g3 + g4) & 0;

/// mesh_heartbeat: gap init data c [effect(mmap)] (gd) -> int.
effect(mmap) fn gap_init_data_c(gd:int) -> int =
  let w1 = buf_set_u64(gd, 1408, 7020378893159965307) in
  let w2 = buf_set_u64(gd, 1416, 7022911866375846434) in
  let w3 = buf_set_u64(gd, 1424, 4189020990315001196) in
  let w4 = buf_set_u64(gd, 1432, 7595430114467392562) in
  let w5 = buf_set_u64(gd, 1440, 8101253777302250870) in
  let w6 = buf_set_u64(gd, 1448, 3184390330933077356) in
  let w7 = buf_set_u64(gd, 1456, 7953747678472270882) in
  let w8 = buf_set_u64(gd, 1464, 2482439370135857508) in
  let w9 = buf_set_u64(gd, 1472, 6877666740955525946) in
  let w10 = buf_set_u64(gd, 1480, 7236828730661825908) in
  let w11 = buf_set_u64(gd, 1488, 4189037482989413481) in
  let w12 = buf_set_u64(gd, 1496, 7881141488323800112) in
  let w13 = buf_set_u64(gd, 1504, 8315180351699775081) in
  let w14 = buf_set_u64(gd, 1512, 4051040852757592610) in
  let s15 = buf_set_byte(gd, 1520, 54) in
  let s16 = buf_set_byte(gd, 1521, 52) in
  let s17 = buf_set_byte(gd, 1522, 125) in
  let s18 = buf_set_byte(gd, 1523, 0) in
  let w19 = buf_set_u64(gd, 1600, 7234316415412347515) in
  let w20 = buf_set_u64(gd, 1608, 7307199741559519778) in
  let w21 = buf_set_u64(gd, 1616, 3205781427708911981) in
  let w22 = buf_set_u64(gd, 1624, 2477381552340955938) in
  let s23 = buf_set_byte(gd, 1632, 58) in
  let s24 = buf_set_byte(gd, 1633, 49) in
  let s25 = buf_set_byte(gd, 1634, 125) in
  let s26 = buf_set_byte(gd, 1635, 0) in
  let s27 = buf_set_byte(gd, 1664, 46) in
  let s28 = buf_set_byte(gd, 1665, 46) in
  let s29 = buf_set_byte(gd, 1666, 47) in
  let s30 = buf_set_byte(gd, 1667, 98) in
  let s31 = buf_set_byte(gd, 1668, 97) in
  let s32 = buf_set_byte(gd, 1669, 100) in
  let s33 = buf_set_byte(gd, 1670, 0) in
  let w34 = buf_set_u64(gd, 1680, 8097867058436207663) in
  let s35 = buf_set_byte(gd, 1688, 45) in
  let s36 = buf_set_byte(gd, 1689, 111) in
  let s37 = buf_set_byte(gd, 1690, 107) in
  let s38 = buf_set_byte(gd, 1691, 0) in
  let s39 = buf_set_byte(gd, 1696, 97) in
  let s40 = buf_set_byte(gd, 1697, 46) in
  let s41 = buf_set_byte(gd, 1698, 46) in
  let s42 = buf_set_byte(gd, 1699, 98) in
  let s43 = buf_set_byte(gd, 1700, 0) in
  let w44 = buf_set_u64(gd, 1712, 27636423107502383) in
  let w45 = buf_set_u64(gd, 1728, 7165896804752895277) in
  let w46 = buf_set_u64(gd, 1736, 8101259043033999720) in
  let w47 = buf_set_u64(gd, 1744, 7451606245505658925) in
  let s48 = buf_set_byte(gd, 1752, 104) in
  let s49 = buf_set_byte(gd, 1753, 116) in
  let s50 = buf_set_byte(gd, 1754, 45) in
  let s51 = buf_set_byte(gd, 1755, 102) in
  let s52 = buf_set_byte(gd, 1756, 111) in
  let s53 = buf_set_byte(gd, 1757, 111) in
  let s54 = buf_set_byte(gd, 1758, 0) in
  let w55 = buf_set_u64(gd, 1776, 3271134372601081133) in
  let w56 = buf_set_u64(gd, 1784, 8246140844300661351) in
  let w57 = buf_set_u64(gd, 1792, 32765890658068069) in
  let w58 = buf_set_u64(gd, 1824, 6874584755391916397) in
  let s59 = buf_set_byte(gd, 1832, 107) in
  let s60 = buf_set_byte(gd, 1833, 101) in
  let s61 = buf_set_byte(gd, 1834, 121) in
  let s62 = buf_set_byte(gd, 1835, 0) in
  let g1 = (w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + s15 + s16 + s17 + s18 + w19 + w20 + w21 + w22 + s23 + s24) & 0 in
  let g2 = (s25 + s26 + s27 + s28 + s29 + s30 + s31 + s32 + s33 + w34 + s35 + s36 + s37 + s38 + s39 + s40 + s41 + s42 + s43 + w44 + w45 + w46 + w47 + s48) & 0 in
  let g3 = (s49 + s50 + s51 + s52 + s53 + s54 + w55 + w56 + w57 + w58 + s59 + s60 + s61 + s62) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: gap init data [effect(mmap)] (gd) -> int.
effect(mmap) fn gap_init_data(gd:int) -> int =
  let a = gap_init_data_a(gd) in
  let b = gap_init_data_b(gd) in
  let c = gap_init_data_c(gd) in
  (a + b + c) & 0;

/// mesh_heartbeat: gap err64 [effect(mmap, write)] (gb) -> int.
effect(mmap, write) fn gap_err64(gb:int) -> int =
  let l = mh_cstr_len(gb, 256, 120) in
  let w = sys_write(2, gb + 256, l) in
  64 + (w & 0);

/// mesh_heartbeat: gap is prefix step [effect(mmap)] (gb, i) -> int.
effect(mmap) fn gap_is_prefix_step(gb:int, i:int) -> int =
  let st = buf_u64(gb, 3584) in
  st != 0 ? gb : (
    let c = buf_byte(gb, 384 + i) in
    c == 0 ? gb + (mh_wr64(gb, 3584, 1) & 0) : (
      let a = buf_byte(gb, 512 + i) in
      a != c ? gb + (mh_wr64(gb, 3584, -1) & 0) : gb
    )
  );

/// mesh_heartbeat: gap is prefix [effect(mmap)] (gb) -> int.
effect(mmap) fn gap_is_prefix(gb:int) -> int =
  let z = buf_set_u64(gb, 3584, 0) in
  let r = iterate(gap_is_prefix_step, 28, gb + (z & 0)) in
  let st = buf_u64(gb, 3584) in
  (st == 1 ? 1 : 0) + (r & 0);

/// mesh_heartbeat: gap has dotdot step [effect(mmap)] (gb, i) -> int.
effect(mmap) fn gap_has_dotdot_step(gb:int, i:int) -> int =
  let base = buf_u64(gb, 3592) in
  let found = buf_u64(gb, 3600) in
  let done = buf_u64(gb, 3608) in
  (found != 0 || done != 0) ? gb : (
    let c0 = buf_byte(gb, base + i) in
    c0 == 0 ? gb + (mh_wr64(gb, 3608, 1) & 0) : (
      c0 == 46 ? (
        let c1 = buf_byte(gb, base + i + 1) in
        c1 == 46 ? (
          let prev_ok = i == 0 ? 1 : (buf_byte(gb, base + i - 1) == 47 ? 1 : 0) in
          let c2 = buf_byte(gb, base + i + 2) in
          let next_ok = (c2 == 0 || c2 == 47) ? 1 : 0 in
          (prev_ok == 1 && next_ok == 1) ? gb + (mh_wr64(gb, 3600, 1) & 0) : gb
        ) : gb
      ) : gb
    )
  );

/// mesh_heartbeat: gap has dotdot [effect(mmap)] (gb, off) -> int.
effect(mmap) fn gap_has_dotdot(gb:int, off:int) -> int =
  let z0 = buf_set_u64(gb, 3592, off) in
  let z1 = buf_set_u64(gb, 3600, 0) in
  let z2 = buf_set_u64(gb, 3608, 0) in
  let r = iterate(gap_has_dotdot_step, 240, gb + ((z0 + z1 + z2) & 0)) in
  let found = buf_u64(gb, 3600) in
  (found == 1 ? 1 : 0) + (r & 0);

/// mesh_heartbeat: gap read nofollow [effect(mmap, openat, read, close)] (gd, path_off, dst_off, max_len) -> int.
effect(mmap, openat, read, close) fn gap_read_nofollow(gd:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, gd + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let n = sys_read(fd, gd + dst_off, max_len - 1) in
    let c = sys_close(fd) in
    n < 0 ? -1 : (
      let z = buf_set_byte(gd, dst_off + n, 0) in
      n + ((c + z) & 0)
    )
  );

/// mesh_heartbeat: gap open nofollow ok [effect(mmap, openat, close)] (gd, path_off) -> int.
effect(mmap, openat, close) fn gap_open_nofollow_ok(gd:int, path_off:int) -> int =
  let fd = sys_openat(-100, gd + path_off, 131072, 0) in
  fd >= 0 ? (let c = sys_close(fd) in 1 + (c & 0)) : 0;

/// mesh_heartbeat: gap join path [effect(mmap)] (gb, gd, root_off, rel_off) -> int.
effect(mmap) fn gap_join_path(gb:int, gd:int, root_off:int, rel_off:int) -> int =
  ugp_join_path(gb, gd, root_off, rel_off);

/// mesh_heartbeat: gap run [effect(mmap, openat, read, write, close)] (gb, root_off) -> int.
effect(mmap, openat, read, write, close) fn gap_run(gb:int, root_off:int) -> int =
  let gd = sys_mmap_rw(65536) in
  let init = gap_init_data(gd) in
  let j0 = gap_join_path(gb, gd, root_off, 0) in
  let p0 = gap_open_nofollow_ok(gd, 4608) in
  let j1 = gap_join_path(gb, gd, root_off, 128) in
  let p1 = gap_open_nofollow_ok(gd, 4608) in
  let scan_len = p1 == 1 ? gap_read_nofollow(gd, 4608, 8192, 16384) : 0 in
  let j2 = gap_join_path(gb, gd, root_off, 256) in
  let p2 = gap_open_nofollow_ok(gd, 4608) in
  let cur_len = p2 == 1 ? gap_read_nofollow(gd, 4608, 24576, 4096) : 0 in
  let j3 = gap_join_path(gb, gd, root_off, 384) in
  let p3 = gap_open_nofollow_ok(gd, 4608) in
  let j4 = gap_join_path(gb, gd, root_off, 512) in
  let p4 = gap_open_nofollow_ok(gd, 4608) in
  let paths_ok = p0 + p1 + p2 + p3 + p4 in
  let schema = scan_len > 0 ? ugp_parse_json_u64(gd, 8192, scan_len, 640) : -1 in
  let cschema = cur_len > 0 ? ugp_parse_json_u64(gd, 24576, cur_len, 640) : -1 in
  let eval_v = scan_len > 0 ? ugp_parse_json_u64(gd, 8192, scan_len, 672) : -1 in
  let arch_v = scan_len > 0 ? ugp_parse_json_u64(gd, 8192, scan_len, 704) : -1 in
  let tmp_c = scan_len > 0 ? ugp_parse_json_u64(gd, 8192, scan_len, 736) : -1 in
  let vtmp_c = scan_len > 0 ? ugp_parse_json_u64(gd, 8192, scan_len, 768) : -1 in
  let tmin_b = scan_len > 0 ? ugp_parse_json_u64(gd, 8192, scan_len, 800) : -1 in
  let ok = (paths_ok == 5 && scan_len > 0 && cur_len > 0 && schema == 5 && cschema == 1 && eval_v >= 0 && arch_v >= 0 && tmp_c >= 0 && vtmp_c >= 0 && tmin_b >= 0) ? 1 : 0 in
  let z0 = buf_set_u64(gd, 4096, 0) in
  let o0 = ugp_out_cstr(gd, 864) in
  let o1 = ugp_out_cstr(gd, ok == 1 ? 1216 : 1232) in
  let o2 = ugp_out_cstr(gd, 928) in
  let o3 = ugp_out_uint(gd, paths_ok) in
  let o4 = ugp_out_cstr(gd, 960) in
  let o5 = ugp_out_uint(gd, schema) in
  let o6 = ugp_out_cstr(gd, 992) in
  let o7 = ugp_out_uint(gd, cschema) in
  let o8 = ugp_out_cstr(gd, 1024) in
  let o9 = ugp_out_uint(gd, eval_v) in
  let oa = ugp_out_cstr(gd, 1056) in
  let ob = ugp_out_uint(gd, arch_v) in
  let oc = ugp_out_cstr(gd, 1088) in
  let od = ugp_out_uint(gd, tmp_c) in
  let oe = ugp_out_cstr(gd, 1120) in
  let of_ = ugp_out_uint(gd, vtmp_c) in
  let og = ugp_out_cstr(gd, 1152) in
  let oh = ugp_out_uint(gd, tmin_b) in
  let oi = ugp_out_cstr(gd, 1184) in
  let oj = ugp_out_uint(gd, scan_len > 0 ? scan_len : 0) in
  let ok_nl = ugp_out_cstr(gd, 1248) in
  let out_len = buf_u64(gd, 4096) in
  let w = sys_write(1, gd + 5120, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + oa + ob + oc + od + oe + of_ + og + oh + oi + oj + ok_nl + w) & 0);

/// mesh_heartbeat: gap selftest [effect(mmap, write)] (gb) -> int.
effect(mmap, write) fn gap_selftest(gb:int) -> int =
  let gd = sys_mmap_rw(65536) in
  let init = gap_init_data(gd) in
  let c0 = ugp_copy_ud_to_ub(gd, 1664, gb, 1536, 16) in
  let c1 = ugp_copy_ud_to_ub(gd, 1680, gb, 1600, 16) in
  let c2 = ugp_copy_ud_to_ub(gd, 1696, gb, 1664, 16) in
  let c3 = ugp_copy_ud_to_ub(gd, 1712, gb, 1728, 16) in
  let t1 = (gap_has_dotdot(gb, 1536) == 1 && gap_has_dotdot(gb, 1600) == 0 && gap_has_dotdot(gb, 1664) == 0 && gap_has_dotdot(gb, 1728) == 1) ? 1 : 0 in
  let c4 = ugp_copy_ud_to_ub(gd, 1728, gb, 512, 48) in
  let p_yes = gap_is_prefix(gb) in
  let c5 = ugp_copy_ud_to_ub(gd, 1776, gb, 512, 48) in
  let p_no = gap_is_prefix(gb) in
  let t2 = (p_yes == 1 && p_no == 0) ? 1 : 0 in
  let jlen0 = mh_cstr_len(gd, 1408, 180) in
  let s_v = ugp_parse_json_u64(gd, 1408, jlen0, 640) in
  let e_v = ugp_parse_json_u64(gd, 1408, jlen0, 672) in
  let a_v = ugp_parse_json_u64(gd, 1408, jlen0, 704) in
  let tc_v = ugp_parse_json_u64(gd, 1408, jlen0, 736) in
  let mb_v = ugp_parse_json_u64(gd, 1408, jlen0, 800) in
  let t3 = (s_v == 5 && e_v == 2 && a_v == 1 && tc_v == 3 && mb_v == 67108864) ? 1 : 0 in
  let jlen1 = mh_cstr_len(gd, 1600, 60) in
  let cs_v = ugp_parse_json_u64(gd, 1600, jlen1, 640) in
  let t4 = cs_v == 1 ? 1 : 0 in
  let m_v = ugp_parse_json_u64(gd, 1408, jlen0, 1824) in
  let t5 = m_v == -1 ? 1 : 0 in
  let ok = (t1 + t2 + t3 + t4 + t5 == 5) ? 1 : 0 in
  let soff = ok == 1 ? 1280 : 1344 in
  let slen = mh_cstr_len(gd, soff, 80) in
  let w = sys_write(1, gd + soff, slen) in
  (ok == 1 ? 0 : 1) + ((init + c0 + c1 + c2 + c3 + c4 + c5 + w) & 0);

/// mesh_heartbeat: gap dispatch [effect(mmap, openat, read, write, close)] (gb, argc) -> int.
effect(mmap, openat, read, write, close) fn gap_dispatch(gb:int, argc:int) -> int =
  mh_cstr_eq(gb, 512, 64, 64) == 1 ? (
    argc == 2 ? gap_selftest(gb) : gap_err64(gb)
  ) : (
    mh_cstr_eq(gb, 512, 0, 64) != 1 ? gap_err64(gb) : (
      argc == 2 ? gap_run(gb, -1) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(gb, 2, 768, 240) in
          mh_cstr_eq(gb, 768, 128, 64) == 1 ?
            gap_run(gb, -1) + (a2 & 0) :
            gap_err64(gb) + (a2 & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(gb, 2, 768, 240) in
            let a3 = ict_copy_argv(gb, 3, 1024, 240) in
            (mh_cstr_eq(gb, 768, 192, 64) == 1 && gap_has_dotdot(gb, 1024) == 0) ?
              gap_run(gb, 1024) + ((a2 + a3) & 0) :
              gap_err64(gb) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(gb, 2, 768, 240) in
              let a3 = ict_copy_argv(gb, 3, 1024, 240) in
              let a4 = ict_copy_argv(gb, 4, 1280, 240) in
              (mh_cstr_eq(gb, 768, 128, 64) == 1 && mh_cstr_eq(gb, 1024, 192, 64) == 1 && gap_has_dotdot(gb, 1280) == 0) ?
                gap_run(gb, 1280) + ((a2 + a3 + a4) & 0) :
                gap_err64(gb) + ((a2 + a3 + a4) & 0)
            ) : gap_err64(gb)
          )
        )
      )
    )
  );


// === --docker-emergency-preflight (read-only zero-libc preflight for server-storage-gc-docker-emergency.timer) ===
/// mesh_heartbeat: dep init cli [effect(mmap)] (eb) -> int.
effect(mmap) fn dep_init_cli(eb:int) -> int =
  let w1 = buf_set_u64(eb, 0, 8243112767786331437) in
  let w2 = buf_set_u64(eb, 8, 7954878057845450029) in
  let w3 = buf_set_u64(eb, 16, 7811042145903409507) in
  let s4 = buf_set_byte(eb, 24, 105) in
  let s5 = buf_set_byte(eb, 25, 103) in
  let s6 = buf_set_byte(eb, 26, 104) in
  let s7 = buf_set_byte(eb, 27, 116) in
  let s8 = buf_set_byte(eb, 28, 0) in
  let w9 = buf_set_u64(eb, 64, 8243112767786331437) in
  let w10 = buf_set_u64(eb, 72, 7954878057845450029) in
  let w11 = buf_set_u64(eb, 80, 7811042145903409507) in
  let w12 = buf_set_u64(eb, 88, 7810775767807715177) in
  let s13 = buf_set_byte(eb, 96, 102) in
  let s14 = buf_set_byte(eb, 97, 116) in
  let s15 = buf_set_byte(eb, 98, 101) in
  let s16 = buf_set_byte(eb, 99, 115) in
  let s17 = buf_set_byte(eb, 100, 116) in
  let s18 = buf_set_byte(eb, 101, 0) in
  let w19 = buf_set_u64(eb, 128, 8462876649416043821) in
  let s20 = buf_set_byte(eb, 136, 110) in
  let s21 = buf_set_byte(eb, 137, 0) in
  let w22 = buf_set_u64(eb, 192, 3272818841408974125) in
  let s23 = buf_set_byte(eb, 200, 114) in
  let s24 = buf_set_byte(eb, 201, 111) in
  let s25 = buf_set_byte(eb, 202, 111) in
  let s26 = buf_set_byte(eb, 203, 116) in
  let s27 = buf_set_byte(eb, 204, 0) in
  let w28 = buf_set_u64(eb, 256, 7290609151701643108) in
  let w29 = buf_set_u64(eb, 264, 8746956283089937773) in
  let w30 = buf_set_u64(eb, 272, 7451606245505658925) in
  let w31 = buf_set_u64(eb, 280, 7022922066722190440) in
  let w32 = buf_set_u64(eb, 288, 8315740998443755884) in
  let w33 = buf_set_u64(eb, 296, 2969057691633330208) in
  let s34 = buf_set_byte(eb, 304, 10) in
  let s35 = buf_set_byte(eb, 305, 0) in
  let w36 = buf_set_u64(eb, 384, 8243112767786331437) in
  let w37 = buf_set_u64(eb, 392, 7954878057845450029) in
  let w38 = buf_set_u64(eb, 400, 7811042145903409507) in
  let s39 = buf_set_byte(eb, 408, 105) in
  let s40 = buf_set_byte(eb, 409, 103) in
  let s41 = buf_set_byte(eb, 410, 104) in
  let s42 = buf_set_byte(eb, 411, 116) in
  let s43 = buf_set_byte(eb, 412, 0) in
  let g1 = (w1 + w2 + w3 + s4 + s5 + s6 + s7 + s8 + w9 + w10 + w11 + w12 + s13 + s14 + s15 + s16 + s17 + s18 + w19 + s20 + s21 + w22 + s23 + s24) & 0 in
  let g2 = (s25 + s26 + s27 + w28 + w29 + w30 + w31 + w32 + w33 + s34 + s35 + w36 + w37 + w38 + s39 + s40 + s41 + s42 + s43) & 0 in
  (g1 + g2) & 0;

/// mesh_heartbeat: dep init data a [effect(mmap)] (ed) -> int.
effect(mmap) fn dep_init_data_a(ed:int) -> int =
  let w1 = buf_set_u64(ed, 0, 8243121340625743663) in
  let w2 = buf_set_u64(ed, 8, 8245937480771200374) in
  let w3 = buf_set_u64(ed, 16, 7074982834416740193) in
  let w4 = buf_set_u64(ed, 24, 7308044150412111465) in
  let w5 = buf_set_u64(ed, 32, 34181816720502130) in
  let w6 = buf_set_u64(ed, 128, 8243121340625743663) in
  let w7 = buf_set_u64(ed, 136, 8245937480771200374) in
  let w8 = buf_set_u64(ed, 144, 8083789150947731297) in
  let w9 = buf_set_u64(ed, 152, 7023696192754773103) in
  let s10 = buf_set_byte(ed, 160, 109) in
  let s11 = buf_set_byte(ed, 161, 108) in
  let s12 = buf_set_byte(ed, 162, 0) in
  let w13 = buf_set_u64(ed, 256, 7091318039309809199) in
  let w14 = buf_set_u64(ed, 264, 3274791438451569455) in
  let w15 = buf_set_u64(ed, 272, 3271134372583928947) in
  let w16 = buf_set_u64(ed, 280, 7308044150412108647) in
  let w17 = buf_set_u64(ed, 288, 7954887657063394674) in
  let w18 = buf_set_u64(ed, 296, 8030879308068055396) in
  let s19 = buf_set_byte(ed, 304, 110) in
  let s20 = buf_set_byte(ed, 305, 0) in
  let w21 = buf_set_u64(ed, 384, 7091318039309809199) in
  let w22 = buf_set_u64(ed, 392, 3274791438451569455) in
  let w23 = buf_set_u64(ed, 400, 3271134372583928947) in
  let w24 = buf_set_u64(ed, 408, 7308044150412108647) in
  let w25 = buf_set_u64(ed, 416, 7307502048469069170) in
  let w26 = buf_set_u64(ed, 424, 7310021093814840695) in
  let w27 = buf_set_u64(ed, 432, 8316510735302550893) in
  let s28 = buf_set_byte(ed, 440, 111) in
  let s29 = buf_set_byte(ed, 441, 110) in
  let s30 = buf_set_byte(ed, 442, 0) in
  let w31 = buf_set_u64(ed, 512, 8320808433912931631) in
  let w32 = buf_set_u64(ed, 520, 8320808433929250164) in
  let w33 = buf_set_u64(ed, 528, 8534995789211854196) in
  let w34 = buf_set_u64(ed, 536, 7021797314963272293) in
  let w35 = buf_set_u64(ed, 544, 8026590340837107047) in
  let w36 = buf_set_u64(ed, 552, 7308609016159365987) in
  let w37 = buf_set_u64(ed, 560, 8299704631251265394) in
  let s38 = buf_set_byte(ed, 568, 101) in
  let s39 = buf_set_byte(ed, 569, 114) in
  let s40 = buf_set_byte(ed, 570, 118) in
  let s41 = buf_set_byte(ed, 571, 105) in
  let s42 = buf_set_byte(ed, 572, 99) in
  let s43 = buf_set_byte(ed, 573, 101) in
  let s44 = buf_set_byte(ed, 574, 0) in
  let w45 = buf_set_u64(ed, 640, 8320808433912931631) in
  let w46 = buf_set_u64(ed, 648, 8320808433929250164) in
  let w47 = buf_set_u64(ed, 656, 8534995789211854196) in
  let w48 = buf_set_u64(ed, 664, 7021797314963272293) in
  let w49 = buf_set_u64(ed, 672, 8026590340837107047) in
  let w50 = buf_set_u64(ed, 680, 7308609016159365987) in
  let w51 = buf_set_u64(ed, 688, 8371762225289193330) in
  let s52 = buf_set_byte(ed, 696, 105) in
  let s53 = buf_set_byte(ed, 697, 109) in
  let s54 = buf_set_byte(ed, 698, 101) in
  let s55 = buf_set_byte(ed, 699, 114) in
  let s56 = buf_set_byte(ed, 700, 0) in
  let w57 = buf_set_u64(ed, 768, 8299415468418164083) in
  let w58 = buf_set_u64(ed, 776, 7434710054549483380) in
  let w59 = buf_set_u64(ed, 784, 7307502048469069155) in
  let w60 = buf_set_u64(ed, 792, 7310021093814840695) in
  let w61 = buf_set_u64(ed, 800, 3564088328031462765) in
  let s62 = buf_set_byte(ed, 808, 0) in
  let g1 = (w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + s10 + s11 + s12 + w13 + w14 + w15 + w16 + w17 + w18 + s19 + s20 + w21 + w22 + w23 + w24) & 0 in
  let g2 = (w25 + w26 + w27 + s28 + s29 + s30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + s38 + s39 + s40 + s41 + s42 + s43 + s44 + w45 + w46 + w47 + w48) & 0 in
  let g3 = (w49 + w50 + w51 + s52 + s53 + s54 + s55 + s56 + w57 + w58 + w59 + w60 + w61 + s62) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: dep init data b [effect(mmap)] (ed) -> int.
effect(mmap) fn dep_init_data_b(ed:int) -> int =
  let w1 = buf_set_u64(ed, 832, 4998804568973463364) in
  let w2 = buf_set_u64(ed, 840, 6432070752271484237) in
  let w3 = buf_set_u64(ed, 848, 5136720714687205471) in
  let s4 = buf_set_byte(ed, 856, 72) in
  let s5 = buf_set_byte(ed, 857, 84) in
  let s6 = buf_set_byte(ed, 858, 32) in
  let s7 = buf_set_byte(ed, 859, 111) in
  let s8 = buf_set_byte(ed, 860, 107) in
  let s9 = buf_set_byte(ed, 861, 61) in
  let s10 = buf_set_byte(ed, 862, 0) in
  let w11 = buf_set_u64(ed, 896, 8025259953463848992) in
  let s12 = buf_set_byte(ed, 904, 107) in
  let s13 = buf_set_byte(ed, 905, 61) in
  let s14 = buf_set_byte(ed, 906, 0) in
  let w15 = buf_set_u64(ed, 928, 7594316253605410351) in
  let w16 = buf_set_u64(ed, 936, 8389772277106829166) in
  let s17 = buf_set_byte(ed, 944, 61) in
  let s18 = buf_set_byte(ed, 945, 0) in
  let w19 = buf_set_u64(ed, 960, 7453010313414537248) in
  let w20 = buf_set_u64(ed, 968, 17296853162353247) in
  let w21 = buf_set_u64(ed, 992, 7882832520031859232) in
  let w22 = buf_set_u64(ed, 1000, 8392847542680055397) in
  let s23 = buf_set_byte(ed, 1008, 101) in
  let s24 = buf_set_byte(ed, 1009, 115) in
  let s25 = buf_set_byte(ed, 1010, 61) in
  let s26 = buf_set_byte(ed, 1011, 0) in
  let w27 = buf_set_u64(ed, 1024, 6872894788654560032) in
  let s28 = buf_set_byte(ed, 1032, 111) in
  let s29 = buf_set_byte(ed, 1033, 107) in
  let s30 = buf_set_byte(ed, 1034, 61) in
  let s31 = buf_set_byte(ed, 1035, 0) in
  let s32 = buf_set_byte(ed, 1056, 116) in
  let s33 = buf_set_byte(ed, 1057, 114) in
  let s34 = buf_set_byte(ed, 1058, 117) in
  let s35 = buf_set_byte(ed, 1059, 101) in
  let s36 = buf_set_byte(ed, 1060, 0) in
  let s37 = buf_set_byte(ed, 1072, 102) in
  let s38 = buf_set_byte(ed, 1073, 97) in
  let s39 = buf_set_byte(ed, 1074, 108) in
  let s40 = buf_set_byte(ed, 1075, 115) in
  let s41 = buf_set_byte(ed, 1076, 101) in
  let s42 = buf_set_byte(ed, 1077, 0) in
  let s43 = buf_set_byte(ed, 1088, 10) in
  let s44 = buf_set_byte(ed, 1089, 0) in
  let w45 = buf_set_u64(ed, 1120, 4998804568973463364) in
  let w46 = buf_set_u64(ed, 1128, 6432070752271484237) in
  let w47 = buf_set_u64(ed, 1136, 5136720714687205471) in
  let w48 = buf_set_u64(ed, 1144, 6072625008190903368) in
  let w49 = buf_set_u64(ed, 1152, 6004214541097128773) in
  let w50 = buf_set_u64(ed, 1160, 735546019855167264) in
  let s51 = buf_set_byte(ed, 1168, 0) in
  let w52 = buf_set_u64(ed, 1184, 4998804568973463364) in
  let w53 = buf_set_u64(ed, 1192, 6432070752271484237) in
  let w54 = buf_set_u64(ed, 1200, 5136720714687205471) in
  let w55 = buf_set_u64(ed, 1208, 6072625008190903368) in
  let w56 = buf_set_u64(ed, 1216, 5496996590114853701) in
  let s57 = buf_set_byte(ed, 1224, 10) in
  let s58 = buf_set_byte(ed, 1225, 0) in
  let g1 = (w1 + w2 + w3 + s4 + s5 + s6 + s7 + s8 + s9 + s10 + w11 + s12 + s13 + s14 + w15 + w16 + s17 + s18 + w19 + w20 + w21 + w22 + s23 + s24) & 0 in
  let g2 = (s25 + s26 + w27 + s28 + s29 + s30 + s31 + s32 + s33 + s34 + s35 + s36 + s37 + s38 + s39 + s40 + s41 + s42 + s43 + s44 + w45 + w46 + w47 + w48) & 0 in
  let g3 = (w49 + w50 + s51 + w52 + w53 + w54 + w55 + w56 + s57 + s58) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: dep init data c [effect(mmap)] (ed) -> int.
effect(mmap) fn dep_init_data_c(ed:int) -> int =
  let s1 = buf_set_byte(ed, 1280, 91) in
  let s2 = buf_set_byte(ed, 1281, 93) in
  let s3 = buf_set_byte(ed, 1282, 0) in
  let w4 = buf_set_u64(ed, 1296, 2477580317957890651) in
  let s5 = buf_set_byte(ed, 1304, 93) in
  let s6 = buf_set_byte(ed, 1305, 0) in
  let w7 = buf_set_u64(ed, 1328, 7020378893159965307) in
  let w8 = buf_set_u64(ed, 1336, 7311156825131465250) in
  let w9 = buf_set_u64(ed, 1344, 7449361081668152690) in
  let w10 = buf_set_u64(ed, 1352, 7310028485419281765) in
  let w11 = buf_set_u64(ed, 1360, 8387235420649646454) in
  let w12 = buf_set_u64(ed, 1368, 8319395793566265961) in
  let w13 = buf_set_u64(ed, 1376, 8026296533851928111) in
  let w14 = buf_set_u64(ed, 1384, 8318822986595529838) in
  let s15 = buf_set_byte(ed, 1392, 34) in
  let s16 = buf_set_byte(ed, 1393, 58) in
  let s17 = buf_set_byte(ed, 1394, 123) in
  let s18 = buf_set_byte(ed, 1395, 125) in
  let s19 = buf_set_byte(ed, 1396, 125) in
  let s20 = buf_set_byte(ed, 1397, 0) in
  let w21 = buf_set_u64(ed, 1424, 7020378893159965307) in
  let w22 = buf_set_u64(ed, 1432, 8243109542261570082) in
  let s23 = buf_set_byte(ed, 1440, 47) in
  let s24 = buf_set_byte(ed, 1441, 118) in
  let s25 = buf_set_byte(ed, 1442, 48) in
  let s26 = buf_set_byte(ed, 1443, 34) in
  let s27 = buf_set_byte(ed, 1444, 125) in
  let s28 = buf_set_byte(ed, 1445, 0) in
  let s29 = buf_set_byte(ed, 1472, 46) in
  let s30 = buf_set_byte(ed, 1473, 46) in
  let s31 = buf_set_byte(ed, 1474, 47) in
  let s32 = buf_set_byte(ed, 1475, 98) in
  let s33 = buf_set_byte(ed, 1476, 97) in
  let s34 = buf_set_byte(ed, 1477, 100) in
  let s35 = buf_set_byte(ed, 1478, 0) in
  let w36 = buf_set_u64(ed, 1488, 8098989659808166959) in
  let s37 = buf_set_byte(ed, 1496, 45) in
  let s38 = buf_set_byte(ed, 1497, 111) in
  let s39 = buf_set_byte(ed, 1498, 107) in
  let s40 = buf_set_byte(ed, 1499, 0) in
  let s41 = buf_set_byte(ed, 1504, 97) in
  let s42 = buf_set_byte(ed, 1505, 46) in
  let s43 = buf_set_byte(ed, 1506, 46) in
  let s44 = buf_set_byte(ed, 1507, 98) in
  let s45 = buf_set_byte(ed, 1508, 0) in
  let w46 = buf_set_u64(ed, 1520, 27636423107502383) in
  let w47 = buf_set_u64(ed, 1536, 8243112767786331437) in
  let w48 = buf_set_u64(ed, 1544, 7954878057845450029) in
  let w49 = buf_set_u64(ed, 1552, 7811042145903409507) in
  let w50 = buf_set_u64(ed, 1560, 8029749006037444457) in
  let s51 = buf_set_byte(ed, 1568, 0) in
  let w52 = buf_set_u64(ed, 1584, 7165896804752895277) in
  let w53 = buf_set_u64(ed, 1592, 8101259043033999720) in
  let w54 = buf_set_u64(ed, 1600, 7451606245505658925) in
  let s55 = buf_set_byte(ed, 1608, 104) in
  let s56 = buf_set_byte(ed, 1609, 116) in
  let s57 = buf_set_byte(ed, 1610, 0) in
  let g1 = (s1 + s2 + s3 + w4 + s5 + s6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + s15 + s16 + s17 + s18 + s19 + s20 + w21 + w22 + s23 + s24) & 0 in
  let g2 = (s25 + s26 + s27 + s28 + s29 + s30 + s31 + s32 + s33 + s34 + s35 + w36 + s37 + s38 + s39 + s40 + s41 + s42 + s43 + s44 + s45 + w46 + w47 + w48) & 0 in
  let g3 = (w49 + w50 + s51 + w52 + w53 + w54 + s55 + s56 + s57) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: dep init data [effect(mmap)] (ed) -> int.
effect(mmap) fn dep_init_data(ed:int) -> int =
  let a = dep_init_data_a(ed) in
  let b = dep_init_data_b(ed) in
  let c = dep_init_data_c(ed) in
  (a + b + c) & 0;

/// mesh_heartbeat: dep err64 [effect(mmap, write)] (eb) -> int.
effect(mmap, write) fn dep_err64(eb:int) -> int =
  let l = mh_cstr_len(eb, 256, 120) in
  let w = sys_write(2, eb + 256, l) in
  64 + (w & 0);

/// mesh_heartbeat: dep is prefix step [effect(mmap)] (eb, i) -> int.
effect(mmap) fn dep_is_prefix_step(eb:int, i:int) -> int =
  let st = buf_u64(eb, 3584) in
  st != 0 ? eb : (
    let c = buf_byte(eb, 384 + i) in
    c == 0 ? eb + (mh_wr64(eb, 3584, 1) & 0) : (
      let a = buf_byte(eb, 512 + i) in
      a != c ? eb + (mh_wr64(eb, 3584, -1) & 0) : eb
    )
  );

/// mesh_heartbeat: dep is prefix [effect(mmap)] (eb) -> int.
effect(mmap) fn dep_is_prefix(eb:int) -> int =
  let z = buf_set_u64(eb, 3584, 0) in
  let r = iterate(dep_is_prefix_step, 30, eb + (z & 0)) in
  let st = buf_u64(eb, 3584) in
  (st == 1 ? 1 : 0) + (r & 0);

/// mesh_heartbeat: dep has dotdot step [effect(mmap)] (eb, i) -> int.
effect(mmap) fn dep_has_dotdot_step(eb:int, i:int) -> int =
  let base = buf_u64(eb, 3592) in
  let found = buf_u64(eb, 3600) in
  let done = buf_u64(eb, 3608) in
  (found != 0 || done != 0) ? eb : (
    let c0 = buf_byte(eb, base + i) in
    c0 == 0 ? eb + (mh_wr64(eb, 3608, 1) & 0) : (
      c0 == 46 ? (
        let c1 = buf_byte(eb, base + i + 1) in
        c1 == 46 ? (
          let prev_ok = i == 0 ? 1 : (buf_byte(eb, base + i - 1) == 47 ? 1 : 0) in
          let c2 = buf_byte(eb, base + i + 2) in
          let next_ok = (c2 == 0 || c2 == 47) ? 1 : 0 in
          (prev_ok == 1 && next_ok == 1) ? eb + (mh_wr64(eb, 3600, 1) & 0) : eb
        ) : eb
      ) : eb
    )
  );

/// mesh_heartbeat: dep has dotdot [effect(mmap)] (eb, off) -> int.
effect(mmap) fn dep_has_dotdot(eb:int, off:int) -> int =
  let z0 = buf_set_u64(eb, 3592, off) in
  let z1 = buf_set_u64(eb, 3600, 0) in
  let z2 = buf_set_u64(eb, 3608, 0) in
  let r = iterate(dep_has_dotdot_step, 240, eb + ((z0 + z1 + z2) & 0)) in
  let found = buf_u64(eb, 3600) in
  (found == 1 ? 1 : 0) + (r & 0);

// Count top-level JSON array items: returns -1 if not an array, else item count
// Slots in ed: 4352=base, 4360=len, 4368=idx, 4376=depth, 4384=in_str, 4392=esc, 4400=count, 4408=has_tok, 4416=started, 4424=done
/// mesh_heartbeat: dep arr step [effect(mmap)] (ed, k) -> int.
effect(mmap) fn dep_arr_step(ed:int, k:int) -> int =
  let done = buf_u64(ed, 4424) in
  done != 0 ? ed : (
    let idx = buf_u64(ed, 4368) in
    let alen = buf_u64(ed, 4360) in
    idx >= alen ? ed + (mh_wr64(ed, 4424, 1) & 0) : (
      let ab = buf_u64(ed, 4352) in
      let c = buf_byte(ed, ab + idx) in
      let started = buf_u64(ed, 4416) in
      started == 0 ? (
        (c == 32 || c == 9 || c == 10 || c == 13) ?
          ed + (mh_wr64(ed, 4368, idx + 1) & 0) : (
            c == 91 ? (
              let s1 = buf_set_u64(ed, 4416, 1) in
              let s2 = buf_set_u64(ed, 4376, 1) in
              let s3 = buf_set_u64(ed, 4368, idx + 1) in
              ed + ((s1 + s2 + s3) & 0)
            ) : (
              let s1 = buf_set_u64(ed, 4400, -1) in
              let s2 = buf_set_u64(ed, 4424, 1) in
              ed + ((s1 + s2) & 0)
            )
          )
      ) : (
        let in_str = buf_u64(ed, 4384) in
        in_str == 1 ? (
          let esc = buf_u64(ed, 4392) in
          esc == 1 ? ed + ((mh_wr64(ed, 4392, 0) + mh_wr64(ed, 4368, idx + 1)) & 0) : (
            c == 92 ? ed + ((mh_wr64(ed, 4392, 1) + mh_wr64(ed, 4368, idx + 1)) & 0) : (
              c == 34 ? ed + ((mh_wr64(ed, 4384, 0) + mh_wr64(ed, 4368, idx + 1)) & 0) :
                ed + (mh_wr64(ed, 4368, idx + 1) & 0)
            )
          )
        ) : (
          let depth = buf_u64(ed, 4376) in
          c == 34 ? (
            let s0 = depth == 1 ? mh_wr64(ed, 4408, 1) : 0 in
            ed + ((s0 + mh_wr64(ed, 4384, 1) + mh_wr64(ed, 4368, idx + 1)) & 0)
          ) : (
            (c == 91 || c == 123) ? (
              let s0 = depth == 1 ? mh_wr64(ed, 4408, 1) : 0 in
              ed + ((s0 + mh_wr64(ed, 4376, depth + 1) + mh_wr64(ed, 4368, idx + 1)) & 0)
            ) : (
              c == 125 ? ed + ((mh_wr64(ed, 4376, depth > 0 ? depth - 1 : 0) + mh_wr64(ed, 4368, idx + 1)) & 0) : (
                c == 93 ? (
                  depth == 1 ? (
                    let cnt = buf_u64(ed, 4400) in
                    let ht = buf_u64(ed, 4408) in
                    let sc = ht == 1 ? mh_wr64(ed, 4400, cnt + 1) : 0 in
                    ed + ((sc + mh_wr64(ed, 4424, 1)) & 0)
                  ) : ed + ((mh_wr64(ed, 4376, depth > 0 ? depth - 1 : 0) + mh_wr64(ed, 4368, idx + 1)) & 0)
                ) : (
                  c == 44 ? (
                    depth == 1 ? (
                      let cnt = buf_u64(ed, 4400) in
                      let s1 = mh_wr64(ed, 4400, cnt + 1) in
                      let s2 = mh_wr64(ed, 4408, 0) in
                      ed + ((s1 + s2 + mh_wr64(ed, 4368, idx + 1)) & 0)
                    ) : ed + (mh_wr64(ed, 4368, idx + 1) & 0)
                  ) : (
                    (c == 32 || c == 9 || c == 10 || c == 13) ?
                      ed + (mh_wr64(ed, 4368, idx + 1) & 0) : (
                        let s0 = depth == 1 ? mh_wr64(ed, 4408, 1) : 0 in
                        ed + ((s0 + mh_wr64(ed, 4368, idx + 1)) & 0)
                      )
                  )
                )
              )
            )
          )
        )
      )
    )
  );

/// mesh_heartbeat: dep count json array [effect(mmap)] (ed, base, alen) -> int.
effect(mmap) fn dep_count_json_array(ed:int, base:int, alen:int) -> int =
  let z0 = buf_set_u64(ed, 4352, base) in
  let z1 = buf_set_u64(ed, 4360, alen) in
  let z2 = buf_set_u64(ed, 4368, 0) in
  let z3 = buf_set_u64(ed, 4376, 0) in
  let z4 = buf_set_u64(ed, 4384, 0) in
  let z5 = buf_set_u64(ed, 4392, 0) in
  let z6 = buf_set_u64(ed, 4400, 0) in
  let z7 = buf_set_u64(ed, 4408, 0) in
  let z8 = buf_set_u64(ed, 4416, 0) in
  let z9 = buf_set_u64(ed, 4424, 0) in
  let r = iterate(dep_arr_step, 4096, ed + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0)) in
  buf_u64(ed, 4416) == 1 ? buf_u64(ed, 4400) + (r & 0) : -1 + (r & 0);

// Substring match for schema string in buffer
// Slots: 4440=base, 4448=len, 4456=needle_off, 4464=nlen, 4472=found, 4480=match_ok, 4488=cur_pos
/// mesh_heartbeat: dep sub cmp step [effect(mmap)] (ed, j) -> int.
effect(mmap) fn dep_sub_cmp_step(ed:int, j:int) -> int =
  let ok = buf_u64(ed, 4480) in
  ok == 0 ? ed : (
    let nl = buf_u64(ed, 4464) in
    j >= nl ? ed : (
      let pos = buf_u64(ed, 4488) in
      let b = buf_u64(ed, 4440) in
      let noff = buf_u64(ed, 4456) in
      buf_byte(ed, b + pos + j) != buf_byte(ed, noff + j) ? ed + (mh_wr64(ed, 4480, 0) & 0) : ed
    )
  );

/// mesh_heartbeat: dep sub scan step [effect(mmap)] (ed, i) -> int.
effect(mmap) fn dep_sub_scan_step(ed:int, i:int) -> int =
  let found = buf_u64(ed, 4472) in
  found != 0 ? ed : (
    let blen = buf_u64(ed, 4448) in
    let nl = buf_u64(ed, 4464) in
    i + nl > blen ? ed : (
      let s0 = buf_set_u64(ed, 4480, 1) in
      let s1 = buf_set_u64(ed, 4488, i) in
      let m = iterate(dep_sub_cmp_step, 64, ed + ((s0 + s1) & 0)) in
      buf_u64(ed, 4480) == 1 ? ed + ((m + mh_wr64(ed, 4472, 1)) & 0) : ed + (m & 0)
    )
  );

/// mesh_heartbeat: dep contains [effect(mmap)] (ed, base, blen, needle_off) -> int.
effect(mmap) fn dep_contains(ed:int, base:int, blen:int, needle_off:int) -> int =
  let nl = mh_cstr_len(ed, needle_off, 64) in
  let z0 = buf_set_u64(ed, 4440, base) in
  let z1 = buf_set_u64(ed, 4448, blen) in
  let z2 = buf_set_u64(ed, 4456, needle_off) in
  let z3 = buf_set_u64(ed, 4464, nl) in
  let z4 = buf_set_u64(ed, 4472, 0) in
  let r = iterate(dep_sub_scan_step, 4096, ed + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  buf_u64(ed, 4472) + (r & 0);

/// mesh_heartbeat: dep run [effect(mmap, openat, read, write, close)] (eb, root_off) -> int.
effect(mmap, openat, read, write, close) fn dep_run(eb:int, root_off:int) -> int =
  let ed = sys_mmap_rw(65536) in
  let init = dep_init_data(ed) in
  let j0 = ugp_join_path(eb, ed, root_off, 0) in
  let p0 = gap_open_nofollow_ok(ed, 4608) in
  let j1 = ugp_join_path(eb, ed, root_off, 128) in
  let p1 = gap_open_nofollow_ok(ed, 4608) in
  let j2 = ugp_join_path(eb, ed, root_off, 256) in
  let p2 = gap_open_nofollow_ok(ed, 4608) in
  let pend_len = p2 == 1 ? gap_read_nofollow(ed, 4608, 8192, 16384) : 0 in
  let j3 = ugp_join_path(eb, ed, root_off, 384) in
  let p3 = gap_open_nofollow_ok(ed, 4608) in
  let ret_len = p3 == 1 ? gap_read_nofollow(ed, 4608, 24576, 16384) : 0 in
  let j4 = ugp_join_path(eb, ed, root_off, 512) in
  let p4 = gap_open_nofollow_ok(ed, 4608) in
  let j5 = ugp_join_path(eb, ed, root_off, 640) in
  let p5 = gap_open_nofollow_ok(ed, 4608) in
  let paths_ok = p0 + p1 + p2 + p3 + p4 + p5 in
  let pend_cnt = pend_len > 0 ? dep_count_json_array(ed, 8192, pend_len) : -1 in
  let schema_ok = ret_len > 0 ? dep_contains(ed, 24576, ret_len, 768) : 0 in
  let ok = (paths_ok == 6 && pend_len > 0 && pend_cnt >= 0 && ret_len > 0 && schema_ok == 1) ? 1 : 0 in
  let z0 = buf_set_u64(ed, 4096, 0) in
  let o0 = ugp_out_cstr(ed, 832) in
  let o1 = ugp_out_cstr(ed, ok == 1 ? 1056 : 1072) in
  let o2 = ugp_out_cstr(ed, 896) in
  let o3 = ugp_out_uint(ed, paths_ok) in
  let o4 = ugp_out_cstr(ed, 928) in
  let o5 = ugp_out_uint(ed, pend_cnt) in
  let o6 = ugp_out_cstr(ed, 960) in
  let o7 = ugp_out_uint(ed, pend_len > 0 ? pend_len : 0) in
  let o8 = ugp_out_cstr(ed, 992) in
  let o9 = ugp_out_uint(ed, ret_len > 0 ? ret_len : 0) in
  let oa = ugp_out_cstr(ed, 1024) in
  let ob = ugp_out_uint(ed, schema_ok) in
  let oc = ugp_out_cstr(ed, 1088) in
  let out_len = buf_u64(ed, 4096) in
  let w = sys_write(1, ed + 5120, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + j5 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + oa + ob + oc + w) & 0);

/// mesh_heartbeat: dep selftest [effect(mmap, write)] (eb) -> int.
effect(mmap, write) fn dep_selftest(eb:int) -> int =
  let ed = sys_mmap_rw(65536) in
  let init = dep_init_data(ed) in
  let c0 = ugp_copy_ud_to_ub(ed, 1472, eb, 1536, 16) in
  let c1 = ugp_copy_ud_to_ub(ed, 1488, eb, 1600, 16) in
  let c2 = ugp_copy_ud_to_ub(ed, 1504, eb, 1664, 16) in
  let c3 = ugp_copy_ud_to_ub(ed, 1520, eb, 1728, 16) in
  let t1 = (dep_has_dotdot(eb, 1536) == 1 && dep_has_dotdot(eb, 1600) == 0 && dep_has_dotdot(eb, 1664) == 0 && dep_has_dotdot(eb, 1728) == 1) ? 1 : 0 in
  let c4 = ugp_copy_ud_to_ub(ed, 1536, eb, 512, 48) in
  let p_yes = dep_is_prefix(eb) in
  let c5 = ugp_copy_ud_to_ub(ed, 1584, eb, 512, 48) in
  let p_no = dep_is_prefix(eb) in
  let t2 = (p_yes == 1 && p_no == 0) ? 1 : 0 in
  let t3 = dep_count_json_array(ed, 1280, mh_cstr_len(ed, 1280, 16)) == 0 ? 1 : 0 in
  let t4 = dep_count_json_array(ed, 1296, mh_cstr_len(ed, 1296, 32)) == 2 ? 1 : 0 in
  let t5 = (dep_contains(ed, 1328, mh_cstr_len(ed, 1328, 96), 768) == 1 && dep_contains(ed, 1424, mh_cstr_len(ed, 1424, 48), 768) == 0) ? 1 : 0 in
  let ok = (t1 + t2 + t3 + t4 + t5 == 5) ? 1 : 0 in
  let soff = ok == 1 ? 1120 : 1184 in
  let slen = mh_cstr_len(ed, soff, 80) in
  let w = sys_write(1, ed + soff, slen) in
  (ok == 1 ? 0 : 1) + ((init + c0 + c1 + c2 + c3 + c4 + c5 + w) & 0);

/// mesh_heartbeat: dep dispatch [effect(mmap, openat, read, write, close)] (eb, argc) -> int.
effect(mmap, openat, read, write, close) fn dep_dispatch(eb:int, argc:int) -> int =
  mh_cstr_eq(eb, 512, 64, 64) == 1 ? (
    argc == 2 ? dep_selftest(eb) : dep_err64(eb)
  ) : (
    mh_cstr_eq(eb, 512, 0, 64) != 1 ? dep_err64(eb) : (
      argc == 2 ? dep_run(eb, -1) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(eb, 2, 768, 240) in
          mh_cstr_eq(eb, 768, 128, 64) == 1 ?
            dep_run(eb, -1) + (a2 & 0) :
            dep_err64(eb) + (a2 & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(eb, 2, 768, 240) in
            let a3 = ict_copy_argv(eb, 3, 1024, 240) in
            (mh_cstr_eq(eb, 768, 192, 64) == 1 && dep_has_dotdot(eb, 1024) == 0) ?
              dep_run(eb, 1024) + ((a2 + a3) & 0) :
              dep_err64(eb) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(eb, 2, 768, 240) in
              let a3 = ict_copy_argv(eb, 3, 1024, 240) in
              let a4 = ict_copy_argv(eb, 4, 1280, 240) in
              (mh_cstr_eq(eb, 768, 128, 64) == 1 && mh_cstr_eq(eb, 1024, 192, 64) == 1 && dep_has_dotdot(eb, 1280) == 0) ?
                dep_run(eb, 1280) + ((a2 + a3 + a4) & 0) :
                dep_err64(eb) + ((a2 + a3 + a4) & 0)
            ) : dep_err64(eb)
          )
        )
      )
    )
  );


// === --tmp-artifact-preflight (read-only zero-libc preflight for server-storage-gc-tmp-artifact.timer) ===
/// mesh_heartbeat: tap init cli [effect(mmap)] (tb) -> int.
effect(mmap) fn tap_init_cli(tb:int) -> int =
  let w1 = buf_set_u64(tb, 0, 8241918753960635693) in
  let w2 = buf_set_u64(tb, 8, 8083244876384594292) in
  let w3 = buf_set_u64(tb, 16, 8388068008465425778) in
  let s4 = buf_set_byte(tb, 24, 0) in
  let w5 = buf_set_u64(tb, 64, 8241918753960635693) in
  let w6 = buf_set_u64(tb, 72, 8083244876384594292) in
  let w7 = buf_set_u64(tb, 80, 8388068008465425778) in
  let w8 = buf_set_u64(tb, 88, 8315180270263563053) in
  let s9 = buf_set_byte(tb, 96, 116) in
  let s10 = buf_set_byte(tb, 97, 0) in
  let w11 = buf_set_u64(tb, 128, 8462876649416043821) in
  let s12 = buf_set_byte(tb, 136, 110) in
  let s13 = buf_set_byte(tb, 137, 0) in
  let w14 = buf_set_u64(tb, 192, 3272818841408974125) in
  let s15 = buf_set_byte(tb, 200, 114) in
  let s16 = buf_set_byte(tb, 201, 111) in
  let s17 = buf_set_byte(tb, 202, 111) in
  let s18 = buf_set_byte(tb, 203, 116) in
  let s19 = buf_set_byte(tb, 204, 0) in
  let w20 = buf_set_u64(tb, 256, 7598824232980606324) in
  let w21 = buf_set_u64(tb, 264, 7310028485704245606) in
  let w22 = buf_set_u64(tb, 272, 2322296549623295078) in
  let w23 = buf_set_u64(tb, 280, 2334106421097295465) in
  let w24 = buf_set_u64(tb, 288, 7165834076940104289) in
  let s25 = buf_set_byte(tb, 296, 61) in
  let s26 = buf_set_byte(tb, 297, 54) in
  let s27 = buf_set_byte(tb, 298, 52) in
  let s28 = buf_set_byte(tb, 299, 41) in
  let s29 = buf_set_byte(tb, 300, 10) in
  let s30 = buf_set_byte(tb, 301, 0) in
  let w31 = buf_set_u64(tb, 384, 8241918753960635693) in
  let w32 = buf_set_u64(tb, 392, 8083244876384594292) in
  let w33 = buf_set_u64(tb, 400, 8388068008465425778) in
  let s34 = buf_set_byte(tb, 408, 0) in
  let g1 = (w1 + w2 + w3 + s4 + w5 + w6 + w7 + w8 + s9 + s10 + w11 + s12 + s13 + w14 + s15 + s16 + s17 + s18 + s19 + w20 + w21 + w22 + w23 + w24) & 0 in
  let g2 = (s25 + s26 + s27 + s28 + s29 + s30 + w31 + w32 + w33 + s34) & 0 in
  (g1 + g2) & 0;

/// mesh_heartbeat: tap init data a [effect(mmap)] (td) -> int.
effect(mmap) fn tap_init_data_a(td:int) -> int =
  let w1 = buf_set_u64(td, 0, 8243121340625743663) in
  let w2 = buf_set_u64(td, 8, 8245937480771200374) in
  let w3 = buf_set_u64(td, 16, 7074982834416740193) in
  let w4 = buf_set_u64(td, 24, 7002376611034001001) in
  let w5 = buf_set_u64(td, 32, 3275352098986357874) in
  let s6 = buf_set_byte(td, 40, 103) in
  let s7 = buf_set_byte(td, 41, 99) in
  let s8 = buf_set_byte(td, 42, 46) in
  let s9 = buf_set_byte(td, 43, 112) in
  let s10 = buf_set_byte(td, 44, 121) in
  let s11 = buf_set_byte(td, 45, 0) in
  let w12 = buf_set_u64(td, 128, 8243121340625743663) in
  let w13 = buf_set_u64(td, 136, 8245937480771200374) in
  let w14 = buf_set_u64(td, 144, 8083789150947731297) in
  let w15 = buf_set_u64(td, 152, 7023696192754773103) in
  let s16 = buf_set_byte(td, 160, 109) in
  let s17 = buf_set_byte(td, 161, 108) in
  let s18 = buf_set_byte(td, 162, 0) in
  let w19 = buf_set_u64(td, 256, 7091318039309809199) in
  let w20 = buf_set_u64(td, 264, 3274791438451569455) in
  let w21 = buf_set_u64(td, 272, 3271134372583928947) in
  let w22 = buf_set_u64(td, 280, 7002376611033998183) in
  let w23 = buf_set_u64(td, 288, 3275352098986357874) in
  let w24 = buf_set_u64(td, 296, 7651178596800947564) in
  let s25 = buf_set_byte(td, 304, 115) in
  let s26 = buf_set_byte(td, 305, 111) in
  let s27 = buf_set_byte(td, 306, 110) in
  let s28 = buf_set_byte(td, 307, 0) in
  let w29 = buf_set_u64(td, 384, 8320808433912931631) in
  let w30 = buf_set_u64(td, 392, 8320808433929250164) in
  let w31 = buf_set_u64(td, 400, 8534995789211854196) in
  let w32 = buf_set_u64(td, 408, 7021797314963272293) in
  let w33 = buf_set_u64(td, 416, 7886978752388621671) in
  let w34 = buf_set_u64(td, 424, 7018413018159590768) in
  let w35 = buf_set_u64(td, 432, 7599387201283978339) in
  let s36 = buf_set_byte(td, 440, 99) in
  let s37 = buf_set_byte(td, 441, 101) in
  let s38 = buf_set_byte(td, 442, 0) in
  let w39 = buf_set_u64(td, 512, 8320808433912931631) in
  let w40 = buf_set_u64(td, 520, 8320808433929250164) in
  let w41 = buf_set_u64(td, 528, 8534995789211854196) in
  let w42 = buf_set_u64(td, 536, 7021797314963272293) in
  let w43 = buf_set_u64(td, 544, 7886978752388621671) in
  let w44 = buf_set_u64(td, 552, 7018413018159590768) in
  let w45 = buf_set_u64(td, 560, 8243114992659756131) in
  let s46 = buf_set_byte(td, 568, 0) in
  let s47 = buf_set_byte(td, 640, 115) in
  let s48 = buf_set_byte(td, 641, 99) in
  let s49 = buf_set_byte(td, 642, 104) in
  let s50 = buf_set_byte(td, 643, 101) in
  let s51 = buf_set_byte(td, 644, 109) in
  let s52 = buf_set_byte(td, 645, 97) in
  let s53 = buf_set_byte(td, 646, 0) in
  let s54 = buf_set_byte(td, 672, 34) in
  let s55 = buf_set_byte(td, 673, 114) in
  let s56 = buf_set_byte(td, 674, 111) in
  let s57 = buf_set_byte(td, 675, 119) in
  let s58 = buf_set_byte(td, 676, 115) in
  let s59 = buf_set_byte(td, 677, 34) in
  let s60 = buf_set_byte(td, 678, 0) in
  let w61 = buf_set_u64(td, 704, 8751164148550038306) in
  let s62 = buf_set_byte(td, 712, 34) in
  let s63 = buf_set_byte(td, 713, 0) in
  let g1 = (w1 + w2 + w3 + w4 + w5 + s6 + s7 + s8 + s9 + s10 + s11 + w12 + w13 + w14 + w15 + s16 + s17 + s18 + w19 + w20 + w21 + w22 + w23 + w24) & 0 in
  let g2 = (s25 + s26 + s27 + s28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + s36 + s37 + s38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + s46 + s47 + s48) & 0 in
  let g3 = (s49 + s50 + s51 + s52 + s53 + s54 + s55 + s56 + s57 + s58 + s59 + s60 + w61 + s62 + s63) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: tap init data b [effect(mmap)] (td) -> int.
effect(mmap) fn tap_init_data_b(td:int) -> int =
  let w1 = buf_set_u64(td, 768, 5283938703537884500) in
  let w2 = buf_set_u64(td, 776, 4995143307073110342) in
  let w3 = buf_set_u64(td, 784, 8007492806875106374) in
  let s4 = buf_set_byte(td, 792, 107) in
  let s5 = buf_set_byte(td, 793, 61) in
  let s6 = buf_set_byte(td, 794, 0) in
  let w7 = buf_set_u64(td, 832, 8025259953463848992) in
  let s8 = buf_set_byte(td, 840, 107) in
  let s9 = buf_set_byte(td, 841, 61) in
  let s10 = buf_set_byte(td, 842, 0) in
  let w11 = buf_set_u64(td, 864, 7882821499124462895) in
  let s12 = buf_set_byte(td, 872, 97) in
  let s13 = buf_set_byte(td, 873, 61) in
  let s14 = buf_set_byte(td, 874, 0) in
  let w15 = buf_set_u64(td, 896, 8606223167211530272) in
  let s16 = buf_set_byte(td, 904, 115) in
  let s17 = buf_set_byte(td, 905, 61) in
  let s18 = buf_set_byte(td, 906, 0) in
  let w19 = buf_set_u64(td, 928, 7887337176204142624) in
  let s20 = buf_set_byte(td, 936, 109) in
  let s21 = buf_set_byte(td, 937, 97) in
  let s22 = buf_set_byte(td, 938, 114) in
  let s23 = buf_set_byte(td, 939, 121) in
  let s24 = buf_set_byte(td, 940, 61) in
  let s25 = buf_set_byte(td, 941, 0) in
  let w26 = buf_set_u64(td, 960, 6877671075688573984) in
  let s27 = buf_set_byte(td, 968, 98) in
  let s28 = buf_set_byte(td, 969, 121) in
  let s29 = buf_set_byte(td, 970, 116) in
  let s30 = buf_set_byte(td, 971, 101) in
  let s31 = buf_set_byte(td, 972, 115) in
  let s32 = buf_set_byte(td, 973, 61) in
  let s33 = buf_set_byte(td, 974, 0) in
  let s34 = buf_set_byte(td, 992, 116) in
  let s35 = buf_set_byte(td, 993, 114) in
  let s36 = buf_set_byte(td, 994, 117) in
  let s37 = buf_set_byte(td, 995, 101) in
  let s38 = buf_set_byte(td, 996, 0) in
  let s39 = buf_set_byte(td, 1008, 102) in
  let s40 = buf_set_byte(td, 1009, 97) in
  let s41 = buf_set_byte(td, 1010, 108) in
  let s42 = buf_set_byte(td, 1011, 115) in
  let s43 = buf_set_byte(td, 1012, 101) in
  let s44 = buf_set_byte(td, 1013, 0) in
  let s45 = buf_set_byte(td, 1024, 10) in
  let s46 = buf_set_byte(td, 1025, 0) in
  let w47 = buf_set_u64(td, 1056, 5283938703537884500) in
  let w48 = buf_set_u64(td, 1064, 4995143307073110342) in
  let w49 = buf_set_u64(td, 1072, 6007613097345895494) in
  let w50 = buf_set_u64(td, 1080, 4419248691589041221) in
  let w51 = buf_set_u64(td, 1088, 4425753243449246032) in
  let s52 = buf_set_byte(td, 1096, 53) in
  let s53 = buf_set_byte(td, 1097, 47) in
  let s54 = buf_set_byte(td, 1098, 53) in
  let s55 = buf_set_byte(td, 1099, 10) in
  let s56 = buf_set_byte(td, 1100, 0) in
  let w57 = buf_set_u64(td, 1120, 5283938703537884500) in
  let w58 = buf_set_u64(td, 1128, 4995143307073110342) in
  let w59 = buf_set_u64(td, 1136, 6007613097345895494) in
  let w60 = buf_set_u64(td, 1144, 4419248691589041221) in
  let s61 = buf_set_byte(td, 1152, 70) in
  let s62 = buf_set_byte(td, 1153, 65) in
  let s63 = buf_set_byte(td, 1154, 73) in
  let s64 = buf_set_byte(td, 1155, 76) in
  let s65 = buf_set_byte(td, 1156, 10) in
  let s66 = buf_set_byte(td, 1157, 0) in
  let g1 = (w1 + w2 + w3 + s4 + s5 + s6 + w7 + s8 + s9 + s10 + w11 + s12 + s13 + s14 + w15 + s16 + s17 + s18 + w19 + s20 + s21 + s22 + s23 + s24) & 0 in
  let g2 = (s25 + w26 + s27 + s28 + s29 + s30 + s31 + s32 + s33 + s34 + s35 + s36 + s37 + s38 + s39 + s40 + s41 + s42 + s43 + s44 + s45 + s46 + w47 + w48) & 0 in
  let g3 = (w49 + w50 + w51 + s52 + s53 + s54 + s55 + s56 + w57 + w58 + w59 + w60 + s61 + s62 + s63 + s64 + s65 + s66) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: tap init data c [effect(mmap)] (td) -> int.
effect(mmap) fn tap_init_data_c(td:int) -> int =
  let w1 = buf_set_u64(td, 1216, 7020378893159965307) in
  let w2 = buf_set_u64(td, 1224, 8606222904024185378) in
  let w3 = buf_set_u64(td, 1232, 8296242243043992179) in
  let w4 = buf_set_u64(td, 1240, 4189044135575776629) in
  let w5 = buf_set_u64(td, 1248, 2462396122507846267) in
  let w6 = buf_set_u64(td, 1256, 2477861793166926434) in
  let s7 = buf_set_byte(td, 1264, 58) in
  let s8 = buf_set_byte(td, 1265, 48) in
  let s9 = buf_set_byte(td, 1266, 125) in
  let s10 = buf_set_byte(td, 1267, 125) in
  let s11 = buf_set_byte(td, 1268, 0) in
  let w12 = buf_set_u64(td, 1312, 7020378893159965307) in
  let w13 = buf_set_u64(td, 1320, 8606222904024250914) in
  let s14 = buf_set_byte(td, 1328, 115) in
  let s15 = buf_set_byte(td, 1329, 34) in
  let s16 = buf_set_byte(td, 1330, 58) in
  let s17 = buf_set_byte(td, 1331, 91) in
  let s18 = buf_set_byte(td, 1332, 93) in
  let s19 = buf_set_byte(td, 1333, 125) in
  let s20 = buf_set_byte(td, 1334, 0) in
  let s21 = buf_set_byte(td, 1376, 46) in
  let s22 = buf_set_byte(td, 1377, 46) in
  let s23 = buf_set_byte(td, 1378, 47) in
  let s24 = buf_set_byte(td, 1379, 98) in
  let s25 = buf_set_byte(td, 1380, 97) in
  let s26 = buf_set_byte(td, 1381, 100) in
  let s27 = buf_set_byte(td, 1382, 0) in
  let w28 = buf_set_u64(td, 1392, 8097881352087368751) in
  let s29 = buf_set_byte(td, 1400, 45) in
  let s30 = buf_set_byte(td, 1401, 111) in
  let s31 = buf_set_byte(td, 1402, 107) in
  let s32 = buf_set_byte(td, 1403, 0) in
  let s33 = buf_set_byte(td, 1408, 97) in
  let s34 = buf_set_byte(td, 1409, 46) in
  let s35 = buf_set_byte(td, 1410, 46) in
  let s36 = buf_set_byte(td, 1411, 98) in
  let s37 = buf_set_byte(td, 1412, 0) in
  let w38 = buf_set_u64(td, 1424, 27636423107502383) in
  let w39 = buf_set_u64(td, 1440, 8241918753960635693) in
  let w40 = buf_set_u64(td, 1448, 8083244876384594292) in
  let w41 = buf_set_u64(td, 1456, 8388068008465425778) in
  let s42 = buf_set_byte(td, 1464, 45) in
  let s43 = buf_set_byte(td, 1465, 102) in
  let s44 = buf_set_byte(td, 1466, 111) in
  let s45 = buf_set_byte(td, 1467, 111) in
  let s46 = buf_set_byte(td, 1468, 0) in
  let w47 = buf_set_u64(td, 1488, 8243112767786331437) in
  let w48 = buf_set_u64(td, 1496, 7954878057845450029) in
  let w49 = buf_set_u64(td, 1504, 7811042145903409507) in
  let s50 = buf_set_byte(td, 1512, 105) in
  let s51 = buf_set_byte(td, 1513, 103) in
  let s52 = buf_set_byte(td, 1514, 104) in
  let s53 = buf_set_byte(td, 1515, 116) in
  let s54 = buf_set_byte(td, 1516, 0) in
  let g1 = (w1 + w2 + w3 + w4 + w5 + w6 + s7 + s8 + s9 + s10 + s11 + w12 + w13 + s14 + s15 + s16 + s17 + s18 + s19 + s20 + s21 + s22 + s23 + s24) & 0 in
  let g2 = (s25 + s26 + s27 + w28 + s29 + s30 + s31 + s32 + s33 + s34 + s35 + s36 + s37 + w38 + w39 + w40 + w41 + s42 + s43 + s44 + s45 + s46 + w47 + w48) & 0 in
  let g3 = (w49 + s50 + s51 + s52 + s53 + s54) & 0 in
  (g1 + g2 + g3) & 0;

/// mesh_heartbeat: tap init data [effect(mmap)] (td) -> int.
effect(mmap) fn tap_init_data(td:int) -> int =
  let a = tap_init_data_a(td) in
  let b = tap_init_data_b(td) in
  let c = tap_init_data_c(td) in
  (a + b + c) & 0;

/// mesh_heartbeat: tap err64 [effect(mmap, write)] (tb) -> int.
effect(mmap, write) fn tap_err64(tb:int) -> int =
  let l = mh_cstr_len(tb, 256, 120) in
  let w = sys_write(2, tb + 256, l) in
  64 + (w & 0);

/// mesh_heartbeat: tap is prefix step [effect(mmap)] (tb, i) -> int.
effect(mmap) fn tap_is_prefix_step(tb:int, i:int) -> int =
  let st = buf_u64(tb, 3584) in
  st != 0 ? tb : (
    let c = buf_byte(tb, 384 + i) in
    c == 0 ? tb + (mh_wr64(tb, 3584, 1) & 0) : (
      let a = buf_byte(tb, 512 + i) in
      a != c ? tb + (mh_wr64(tb, 3584, -1) & 0) : tb
    )
  );

/// mesh_heartbeat: tap is prefix [effect(mmap)] (tb) -> int.
effect(mmap) fn tap_is_prefix(tb:int) -> int =
  let z = buf_set_u64(tb, 3584, 0) in
  let r = iterate(tap_is_prefix_step, 26, tb + (z & 0)) in
  let st = buf_u64(tb, 3584) in
  (st == 1 ? 1 : 0) + (r & 0);

/// mesh_heartbeat: tap has dotdot step [effect(mmap)] (tb, i) -> int.
effect(mmap) fn tap_has_dotdot_step(tb:int, i:int) -> int =
  let base = buf_u64(tb, 3592) in
  let found = buf_u64(tb, 3600) in
  let done = buf_u64(tb, 3608) in
  (found != 0 || done != 0) ? tb : (
    let c0 = buf_byte(tb, base + i) in
    c0 == 0 ? tb + (mh_wr64(tb, 3608, 1) & 0) : (
      c0 == 46 ? (
        let c1 = buf_byte(tb, base + i + 1) in
        c1 == 46 ? (
          let prev_ok = i == 0 ? 1 : (buf_byte(tb, base + i - 1) == 47 ? 1 : 0) in
          let c2 = buf_byte(tb, base + i + 2) in
          let next_ok = (c2 == 0 || c2 == 47) ? 1 : 0 in
          (prev_ok == 1 && next_ok == 1) ? tb + (mh_wr64(tb, 3600, 1) & 0) : tb
        ) : tb
      ) : tb
    )
  );

/// mesh_heartbeat: tap has dotdot [effect(mmap)] (tb, off) -> int.
effect(mmap) fn tap_has_dotdot(tb:int, off:int) -> int =
  let z0 = buf_set_u64(tb, 3592, off) in
  let z1 = buf_set_u64(tb, 3600, 0) in
  let z2 = buf_set_u64(tb, 3608, 0) in
  let r = iterate(tap_has_dotdot_step, 240, tb + ((z0 + z1 + z2) & 0)) in
  let found = buf_u64(tb, 3600) in
  (found == 1 ? 1 : 0) + (r & 0);

/// mesh_heartbeat: tap run [effect(mmap, openat, read, write, close)] (tb, root_off) -> int.
effect(mmap, openat, read, write, close) fn tap_run(tb:int, root_off:int) -> int =
  let td = sys_mmap_rw(65536) in
  let init = tap_init_data(td) in
  let j0 = ugp_join_path(tb, td, root_off, 0) in
  let p0 = gap_open_nofollow_ok(td, 4608) in
  let j1 = ugp_join_path(tb, td, root_off, 128) in
  let p1 = gap_open_nofollow_ok(td, 4608) in
  let j2 = ugp_join_path(tb, td, root_off, 256) in
  let p2 = gap_open_nofollow_ok(td, 4608) in
  let led_len = p2 == 1 ? gap_read_nofollow(td, 4608, 8192, 16384) : 0 in
  let j3 = ugp_join_path(tb, td, root_off, 384) in
  let p3 = gap_open_nofollow_ok(td, 4608) in
  let j4 = ugp_join_path(tb, td, root_off, 512) in
  let p4 = gap_open_nofollow_ok(td, 4608) in
  let paths_ok = p0 + p1 + p2 + p3 + p4 in
  let schema = led_len > 0 ? ugp_parse_json_u64(td, 8192, led_len, 640) : -1 in
  let has_rows = led_len > 0 ? dep_contains(td, 8192, led_len, 672) : 0 in
  let has_summary = led_len > 0 ? dep_contains(td, 8192, led_len, 704) : 0 in
  let ok = (paths_ok == 5 && led_len > 0 && schema == 1 && has_rows == 1 && has_summary == 1) ? 1 : 0 in
  let z0 = buf_set_u64(td, 4096, 0) in
  let o0 = ugp_out_cstr(td, 768) in
  let o1 = ugp_out_cstr(td, ok == 1 ? 992 : 1008) in
  let o2 = ugp_out_cstr(td, 832) in
  let o3 = ugp_out_uint(td, paths_ok) in
  let o4 = ugp_out_cstr(td, 864) in
  let o5 = ugp_out_uint(td, schema) in
  let o6 = ugp_out_cstr(td, 896) in
  let o7 = ugp_out_uint(td, has_rows) in
  let o8 = ugp_out_cstr(td, 928) in
  let o9 = ugp_out_uint(td, has_summary) in
  let oa = ugp_out_cstr(td, 960) in
  let ob = ugp_out_uint(td, led_len > 0 ? led_len : 0) in
  let oc = ugp_out_cstr(td, 1024) in
  let out_len = buf_u64(td, 4096) in
  let w = sys_write(1, td + 5120, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + oa + ob + oc + w) & 0);

/// mesh_heartbeat: tap selftest [effect(mmap, write)] (tb) -> int.
effect(mmap, write) fn tap_selftest(tb:int) -> int =
  let td = sys_mmap_rw(65536) in
  let init = tap_init_data(td) in
  let c0 = ugp_copy_ud_to_ub(td, 1376, tb, 1536, 16) in
  let c1 = ugp_copy_ud_to_ub(td, 1392, tb, 1600, 16) in
  let c2 = ugp_copy_ud_to_ub(td, 1408, tb, 1664, 16) in
  let c3 = ugp_copy_ud_to_ub(td, 1424, tb, 1728, 16) in
  let t1 = (tap_has_dotdot(tb, 1536) == 1 && tap_has_dotdot(tb, 1600) == 0 && tap_has_dotdot(tb, 1664) == 0 && tap_has_dotdot(tb, 1728) == 1) ? 1 : 0 in
  let c4 = ugp_copy_ud_to_ub(td, 1440, tb, 512, 48) in
  let p_yes = tap_is_prefix(tb) in
  let c5 = ugp_copy_ud_to_ub(td, 1488, tb, 512, 48) in
  let p_no = tap_is_prefix(tb) in
  let t2 = (p_yes == 1 && p_no == 0) ? 1 : 0 in
  let l0 = mh_cstr_len(td, 1216, 90) in
  let t3 = ugp_parse_json_u64(td, 1216, l0, 640) == 1 ? 1 : 0 in
  let t4 = (dep_contains(td, 1216, l0, 672) == 1 && dep_contains(td, 1216, l0, 704) == 1) ? 1 : 0 in
  let l1 = mh_cstr_len(td, 1312, 40) in
  let t5 = (ugp_parse_json_u64(td, 1312, l1, 640) == 2 && dep_contains(td, 1312, l1, 704) == 0) ? 1 : 0 in
  let ok = (t1 + t2 + t3 + t4 + t5 == 5) ? 1 : 0 in
  let soff = ok == 1 ? 1056 : 1120 in
  let slen = mh_cstr_len(td, soff, 80) in
  let w = sys_write(1, td + soff, slen) in
  (ok == 1 ? 0 : 1) + ((init + c0 + c1 + c2 + c3 + c4 + c5 + w) & 0);

/// mesh_heartbeat: tap dispatch [effect(mmap, openat, read, write, close)] (tb, argc) -> int.
effect(mmap, openat, read, write, close) fn tap_dispatch(tb:int, argc:int) -> int =
  mh_cstr_eq(tb, 512, 64, 64) == 1 ? (
    argc == 2 ? tap_selftest(tb) : tap_err64(tb)
  ) : (
    mh_cstr_eq(tb, 512, 0, 64) != 1 ? tap_err64(tb) : (
      argc == 2 ? tap_run(tb, -1) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(tb, 2, 768, 240) in
          mh_cstr_eq(tb, 768, 128, 64) == 1 ?
            tap_run(tb, -1) + (a2 & 0) :
            tap_err64(tb) + (a2 & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(tb, 2, 768, 240) in
            let a3 = ict_copy_argv(tb, 3, 1024, 240) in
            (mh_cstr_eq(tb, 768, 192, 64) == 1 && tap_has_dotdot(tb, 1024) == 0) ?
              tap_run(tb, 1024) + ((a2 + a3) & 0) :
              tap_err64(tb) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(tb, 2, 768, 240) in
              let a3 = ict_copy_argv(tb, 3, 1024, 240) in
              let a4 = ict_copy_argv(tb, 4, 1280, 240) in
              (mh_cstr_eq(tb, 768, 128, 64) == 1 && mh_cstr_eq(tb, 1024, 192, 64) == 1 && tap_has_dotdot(tb, 1280) == 0) ?
                tap_run(tb, 1280) + ((a2 + a3 + a4) & 0) :
                tap_err64(tb) + ((a2 + a3 + a4) & 0)
            ) : tap_err64(tb)
          )
        )
      )
    )
  );

effect(lstat, getdents64, mmap, openat, read, write, close, proc, exit_group) 
// ==== BEGIN --var-tmp-preflight (zero-libc, O_NOFOLLOW) ====
/// mesh_heartbeat: vtp s cli1 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_cli1(b:int) -> int =
  mh_wr64(b,0,7886978816717237549) + mh_wr64(b,8,7596559257364868464) + buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 104) + buf_set_byte(b, 18, 116) + buf_set_byte(b, 19, 0);
/// mesh_heartbeat: vtp s cli2 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_cli2(b:int) -> int =
  mh_wr64(b,64,7886978816717237549) + mh_wr64(b,72,7596559257364868464) + mh_wr64(b,80,7380385434711648359) + buf_set_byte(b, 88, 116) + buf_set_byte(b, 89, 101) + buf_set_byte(b, 90, 115) + buf_set_byte(b, 91, 116) + buf_set_byte(b, 92, 0);
/// mesh_heartbeat: vtp s cli3 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_cli3(b:int) -> int =
  mh_wr64(b,128,8462876649416043821) + buf_set_byte(b, 136, 110) + buf_set_byte(b, 137, 0);
/// mesh_heartbeat: vtp s cli4 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_cli4(b:int) -> int =
  mh_wr64(b,192,3272818841408974125) + buf_set_byte(b, 200, 114) + buf_set_byte(b, 201, 111) + buf_set_byte(b, 202, 111) + buf_set_byte(b, 203, 116) + buf_set_byte(b, 204, 0);
/// mesh_heartbeat: vtp s err [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_err(b:int) -> int =
  mh_wr64(b,1280,8533873931052012101) + mh_wr64(b,1288,8515512087574309985) + mh_wr64(b,1296,8083240521602789985) + mh_wr64(b,1304,8388068008465425778) + mh_wr64(b,1312,7954884667833999648) + buf_set_byte(b, 1320, 116) + buf_set_byte(b, 1321, 115) + buf_set_byte(b, 1322, 10) + buf_set_byte(b, 1323, 0);
/// mesh_heartbeat: vtp s lbl1 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_lbl1(b:int) -> int =
  mh_wr64(b,1536,6868074456511824214) + mh_wr64(b,1544,5208212086022558288) + buf_set_byte(b, 1552, 84) + buf_set_byte(b, 1553, 32) + buf_set_byte(b, 1554, 111) + buf_set_byte(b, 1555, 107) + buf_set_byte(b, 1556, 61) + buf_set_byte(b, 1557, 0);
/// mesh_heartbeat: vtp s true [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_true(b:int) -> int =
  buf_set_byte(b, 1600, 116) + buf_set_byte(b, 1601, 114) + buf_set_byte(b, 1602, 117) + buf_set_byte(b, 1603, 101) + buf_set_byte(b, 1604, 0);
/// mesh_heartbeat: vtp s false [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_false(b:int) -> int =
  buf_set_byte(b, 1616, 102) + buf_set_byte(b, 1617, 97) + buf_set_byte(b, 1618, 108) + buf_set_byte(b, 1619, 115) + buf_set_byte(b, 1620, 101) + buf_set_byte(b, 1621, 0);
/// mesh_heartbeat: vtp s lbl2 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_lbl2(b:int) -> int =
  mh_wr64(b,1632,8025259953463848992) + buf_set_byte(b, 1640, 107) + buf_set_byte(b, 1641, 61) + buf_set_byte(b, 1642, 0);
/// mesh_heartbeat: vtp s lbl3 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_lbl3(b:int) -> int =
  buf_set_byte(b, 1664, 47) + buf_set_byte(b, 1665, 56) + buf_set_byte(b, 1666, 0);
/// mesh_heartbeat: vtp s lbl4 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_lbl4(b:int) -> int =
  mh_wr64(b,1680,6879639210227101728) + buf_set_byte(b, 1688, 98) + buf_set_byte(b, 1689, 121) + buf_set_byte(b, 1690, 116) + buf_set_byte(b, 1691, 101) + buf_set_byte(b, 1692, 115) + buf_set_byte(b, 1693, 61) + buf_set_byte(b, 1694, 0);
/// mesh_heartbeat: vtp s lbl5 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_lbl5(b:int) -> int =
  mh_wr64(b,1712,8241998945394452512) + buf_set_byte(b, 1720, 95) + buf_set_byte(b, 1721, 116) + buf_set_byte(b, 1722, 109) + buf_set_byte(b, 1723, 112) + buf_set_byte(b, 1724, 61) + buf_set_byte(b, 1725, 0);
/// mesh_heartbeat: vtp s nl [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_nl(b:int) -> int =
  buf_set_byte(b, 1744, 10) + buf_set_byte(b, 1745, 0);
/// mesh_heartbeat: vtp s st ok [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_st_ok(b:int) -> int =
  mh_wr64(b,1800,6868074456511824214) + mh_wr64(b,1808,5208212086022558288) + mh_wr64(b,1816,4995695180055273300) + mh_wr64(b,1824,2329296972264854611) + mh_wr64(b,1832,2873226640059247);
/// mesh_heartbeat: vtp s st fail [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_st_fail(b:int) -> int =
  mh_wr64(b,1856,6868074456511824214) + mh_wr64(b,1864,5208212086022558288) + mh_wr64(b,1872,4995695180055273300) + mh_wr64(b,1880,742048583309415507) + buf_set_byte(b, 1888, 0);
/// mesh_heartbeat: vtp s p0 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_p0(b:int) -> int =
  mh_wr64(b,2048,8243121340625743663) + mh_wr64(b,2056,8245937480771200374) + mh_wr64(b,2064,7074982834416740193) + mh_wr64(b,2072,8371473045271834217) + mh_wr64(b,2080,8750545080448544877) + buf_set_byte(b, 2088, 0);
/// mesh_heartbeat: vtp s p1 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_p1(b:int) -> int =
  mh_wr64(b,2176,8243121340625743663) + mh_wr64(b,2184,8245937480771200374) + mh_wr64(b,2192,7074982834416740193) + mh_wr64(b,2200,8316866959936286313) + mh_wr64(b,2208,6873451115718074736) + mh_wr64(b,2216,7235440043180321893) + buf_set_byte(b, 2224, 103) + buf_set_byte(b, 2225, 101) + buf_set_byte(b, 2226, 46) + buf_set_byte(b, 2227, 112) + buf_set_byte(b, 2228, 121) + buf_set_byte(b, 2229, 0);
/// mesh_heartbeat: vtp s p2 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_p2(b:int) -> int =
  mh_wr64(b,2304,8243121340625743663) + mh_wr64(b,2312,8245937480771200374) + mh_wr64(b,2320,8083789150947731297) + mh_wr64(b,2328,7023696192754773103) + buf_set_byte(b, 2336, 109) + buf_set_byte(b, 2337, 108) + buf_set_byte(b, 2338, 0);
/// mesh_heartbeat: vtp s p3 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_p3(b:int) -> int =
  mh_wr64(b,2432,8101259051840665135) + buf_set_byte(b, 2440, 0);
/// mesh_heartbeat: vtp s p4 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_p4(b:int) -> int =
  mh_wr64(b,2560,7165064483208001071) + mh_wr64(b,2568,8243124926671957867) + mh_wr64(b,2576,7306916064555987757) + mh_wr64(b,2584,3274787039247296301) + mh_wr64(b,2592,7738151095178915188) + buf_set_byte(b, 2600, 0);
/// mesh_heartbeat: vtp s p5 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_p5(b:int) -> int =
  mh_wr64(b,2688,7453294859359712815) + mh_wr64(b,2696,8243121340608966447) + mh_wr64(b,2704,8245937480771200374) + mh_wr64(b,2712,7002925240378812257) + mh_wr64(b,2720,8030879308285830261) + buf_set_byte(b, 2728, 110) + buf_set_byte(b, 2729, 108) + buf_set_byte(b, 2730, 0);
/// mesh_heartbeat: vtp s p6 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_p6(b:int) -> int =
  mh_wr64(b,2816,7453294859359712815) + mh_wr64(b,2824,8243121340608966447) + mh_wr64(b,2832,8245937480771200374) + mh_wr64(b,2840,8516134715175298913) + mh_wr64(b,2848,7434722175261438561) + buf_set_byte(b, 2856, 99) + buf_set_byte(b, 2857, 46) + buf_set_byte(b, 2858, 108) + buf_set_byte(b, 2859, 111) + buf_set_byte(b, 2860, 103) + buf_set_byte(b, 2861, 0);
/// mesh_heartbeat: vtp s p7 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_p7(b:int) -> int =
  mh_wr64(b,2944,7091318039309809199) + mh_wr64(b,2952,3274791438451569455) + mh_wr64(b,2960,3271134372583928947) + mh_wr64(b,2968,8534149106248934247) + mh_wr64(b,2976,8318255590345896549) + mh_wr64(b,2984,8241998739236285557) + buf_set_byte(b, 2992, 45) + buf_set_byte(b, 2993, 116) + buf_set_byte(b, 2994, 109) + buf_set_byte(b, 2995, 112) + buf_set_byte(b, 2996, 0);
/// mesh_heartbeat: vtp s fx1 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_fx1(b:int) -> int =
  mh_wr64(b,3200,8241998737840087072) + buf_set_byte(b, 3208, 47) + buf_set_byte(b, 3209, 116) + buf_set_byte(b, 3210, 109) + buf_set_byte(b, 3211, 112) + buf_set_byte(b, 3212, 10) + buf_set_byte(b, 3213, 0);
/// mesh_heartbeat: vtp s fx2 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_fx2(b:int) -> int =
  mh_wr64(b,3264,7310575213315518069) + mh_wr64(b,3272,749134047462046308) + buf_set_byte(b, 3280, 0);
/// mesh_heartbeat: vtp s fx3 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_fx3(b:int) -> int =
  mh_wr64(b,3328,33889351140996143);
/// mesh_heartbeat: vtp s fx4 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_fx4(b:int) -> int =
  mh_wr64(b,3392,7521984940216380975) + mh_wr64(b,3400,8316298228843968047) + mh_wr64(b,3408,3978993137953433971) + buf_set_byte(b, 3416, 54) + buf_set_byte(b, 3417, 53) + buf_set_byte(b, 3418, 52) + buf_set_byte(b, 3419, 51) + buf_set_byte(b, 3420, 50) + buf_set_byte(b, 3421, 49) + buf_set_byte(b, 3422, 0);
/// mesh_heartbeat: vtp s fx5 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_fx5(b:int) -> int =
  mh_wr64(b,3456,7886978816717237549) + mh_wr64(b,3464,7596559257364868464) + mh_wr64(b,3472,8247349193571854439) + buf_set_byte(b, 3480, 97) + buf_set_byte(b, 3481, 0);
/// mesh_heartbeat: vtp s fx6 [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_s_fx6(b:int) -> int =
  mh_wr64(b,3520,3420596270923609135) + mh_wr64(b,3528,8534995789212315759) + mh_wr64(b,3536,7021797314963272293) + mh_wr64(b,3544,7593684025679373671) + mh_wr64(b,3552,7886978816717238126) + mh_wr64(b,3560,34181816720502128);

/// mesh_heartbeat: vtp init cli [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_init_cli(b:int) -> int =
  vtp_s_cli1(b) + vtp_s_cli2(b) + vtp_s_cli3(b) + vtp_s_cli4(b) + vtp_s_err(b);

/// mesh_heartbeat: vtp init all [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_init_all(b:int) -> int =
  vtp_s_lbl1(b) + vtp_s_true(b) + vtp_s_false(b) + vtp_s_lbl2(b) +
  vtp_s_lbl3(b) + vtp_s_lbl4(b) + vtp_s_lbl5(b) + vtp_s_nl(b) +
  vtp_s_st_ok(b) + vtp_s_st_fail(b) +
  vtp_s_p0(b) + vtp_s_p1(b) + vtp_s_p2(b) + vtp_s_p3(b) +
  vtp_s_p4(b) + vtp_s_p5(b) + vtp_s_p6(b) + vtp_s_p7(b);

/// mesh_heartbeat: vtp err64 [effect(io, mmap)] (b) -> int.
effect(io, mmap) fn vtp_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 1280) in 64 + (w & 0);

/// mesh_heartbeat: vtp is prefix [effect(mmap)] (b) -> int.
effect(mmap) fn vtp_is_prefix(b:int) -> int =
  buf_byte(b, 512) == 45 && buf_byte(b, 513) == 45 && buf_byte(b, 514) == 118 &&
  buf_byte(b, 515) == 97 && buf_byte(b, 516) == 114 && buf_byte(b, 517) == 45 &&
  buf_byte(b, 518) == 116 && buf_byte(b, 519) == 109 && buf_byte(b, 520) == 112 &&
  buf_byte(b, 521) == 45 && buf_byte(b, 522) == 112 && buf_byte(b, 523) == 114 &&
  buf_byte(b, 524) == 101 && buf_byte(b, 525) == 102 && buf_byte(b, 526) == 108 &&
  buf_byte(b, 527) == 105 && buf_byte(b, 528) == 103 && buf_byte(b, 529) == 104 &&
  buf_byte(b, 530) == 116 ? 1 : 0;

/// mesh_heartbeat: vtp cp step [effect(mmap)] (b, i) -> int.
effect(mmap) fn vtp_cp_step(b:int, i:int) -> int =
  let src = buf_u64(b, 3000) in
  let dst = buf_u64(b, 3008) in
  let pos = buf_u64(b, 3016) in
  let done = buf_u64(b, 3024) in
  let r = done != 0 ? 0 : (
    let c = buf_byte(b, src + i) in
    c == 0 || pos >= 240 ? mh_wr64(b, 3024, 1) : (
      let s1 = mh_sb(b, dst + pos, c) in
      let s2 = buf_set_u64(b, 3016, pos + 1) in
      (s1 + s2) & 0
    )
  ) in
  b + (r & 0);

/// mesh_heartbeat: vtp join path [effect(mmap)] (b, root_off, rel_off, dst_off) -> int.
effect(mmap) fn vtp_join_path(b:int, root_off:int, rel_off:int, dst_off:int) -> int =
  let r0 = buf_byte(b, root_off) in
  let p0 = buf_set_u64(b, 3000, root_off) + mh_wr64(b, 3008, dst_off) + mh_wr64(b, 3016, 0) + mh_wr64(b, 3024, r0 == 0 ? 1 : 0) in
  let c1 = r0 == 0 ? 0 : iterate(vtp_cp_step, 120, b) in
  let p1 = buf_set_u64(b, 3000, rel_off) + mh_wr64(b, 3024, 0) in
  let c2 = iterate(vtp_cp_step, 120, b) in
  let end_pos = buf_u64(b, 3016) in
  let z = buf_set_byte(b, dst_off + end_pos, 0) in
  end_pos + ((p0 + c1 + p1 + c2 + z) & 0);

/// mesh_heartbeat: vtp scan step [effect(mmap)] (b, i) -> int.
effect(mmap) fn vtp_scan_step(b:int, i:int) -> int =
  let n = buf_u64(b, 3032) in
  let found = buf_u64(b, 3040) in
  let r = found != 0 || i + 7 > n ? 0 : (
    let o = 32768 + i in
    let c0 = buf_byte(b, o) in
    let c1 = buf_byte(b, o + 1) in
    let c2 = buf_byte(b, o + 2) in
    let c3 = buf_byte(b, o + 3) in
    let c4 = buf_byte(b, o + 4) in
    let c5 = buf_byte(b, o + 5) in
    let c6 = buf_byte(b, o + 6) in
    (c0 == 118 && c1 == 97 && c2 == 114 && (c3 == 95 || c3 == 45 || c3 == 47) && c4 == 116 && c5 == 109 && c6 == 112) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// mesh_heartbeat: vtp has var tmp [effect(mmap)] (b, off, len) -> int.
effect(mmap) fn vtp_has_var_tmp(b:int, off:int, len:int) -> int =
  let q = buf_set_u64(b, 3032, len) + mh_wr64(b, 3040, 0) in
  let st = off == 32768 ? 0 : (
    mh_wr64(b, 3000, off) + mh_wr64(b, 3008, 32768) + mh_wr64(b, 3016, 0) + mh_wr64(b, 3024, 0) +
    iterate(vtp_cp_step, 120, b)
  ) in
  let r = iterate(vtp_scan_step, 65536, b) in
  buf_u64(b, 3040) + ((q + st + r) & 0);

/// mesh_heartbeat: vtp check one [effect(io, mmap)] (b, root_off, idx) -> int.
effect(io, mmap) fn vtp_check_one(b:int, root_off:int, idx:int) -> int =
  let rel_off = 2048 + idx * 128 in
  let jl = vtp_join_path(b, root_off, rel_off, 4096) in
  let fd = sys_openat(-100, b + 4096, 131072, 0) in
  fd < 0 ? ((jl & 0) + 0) : (
    let cl = sys_close(fd) in
    1 + ((jl + cl) & 0)
  );

/// mesh_heartbeat: vtp read policy [effect(io, mmap)] (b, root_off) -> int.
effect(io, mmap) fn vtp_read_policy(b:int, root_off:int) -> int =
  let jl = vtp_join_path(b, root_off, 2048 + 2 * 128, 4096) in
  let fd = sys_openat(-100, b + 4096, 131072, 0) in
  fd < 0 ? ((jl & 0) + 0) : (
    let n = sys_read(fd, b + 32768, 65536) in
    let cl = sys_close(fd) in
    (n > 0 ? n : 0) + ((jl + cl) & 0)
  );

/// mesh_heartbeat: vtp dig step [effect(mmap)] (b, i) -> int.
effect(mmap) fn vtp_dig_step(b:int, i:int) -> int =
  let v = buf_u64(b, 3056) in
  let r = v <= 0 ? 0 : (
    let d = v % 10 in
    let s1 = mh_sb(b, 3600 + i, 48 + d) in
    let s2 = buf_set_u64(b, 3056, v / 10) in
    let s3 = buf_set_u64(b, 3048, i + 1) in
    (s1 + s2 + s3) & 0
  ) in
  b + (r & 0);

/// mesh_heartbeat: vtp rev step [effect(mmap)] (b, i) -> int.
effect(mmap) fn vtp_rev_step(b:int, i:int) -> int =
  let n = buf_u64(b, 3064) in
  let j = n - 1 - i in
  let r = i >= j ? 0 : (
    let a = buf_byte(b, 3600 + i) in
    let c = buf_byte(b, 3600 + j) in
    (mh_sb(b, 3600 + i, c) + mh_sb(b, 3600 + j, a)) & 0
  ) in
  b + (r & 0);

/// mesh_heartbeat: vtp wint [effect(io, mmap)] (b, val) -> int.
effect(io, mmap) fn vtp_wint(b:int, val:int) -> int =
  let q = val <= 0 ? (buf_set_byte(b, 3600, 48) + buf_set_byte(b, 3601, 0) + mh_wr64(b, 3048, 1)) : (
    let s1 = buf_set_u64(b, 3056, val) + mh_wr64(b, 3048, 0) in
    let r = iterate(vtp_dig_step, 20, b) in
    let n = buf_u64(b, 3048) in
    let z = buf_set_byte(b, 3600 + n, 0) in
    (s1 + r + z) & 0
  ) in
  let n2 = buf_u64(b, 3048) in
  let rev = n2 <= 1 ? 0 : (
    mh_wr64(b, 3064, n2) + iterate(vtp_rev_step, 20, b)
  ) in
  let w = sys_write(1, b + 3600, n2) in
  (q + rev + w) & 0;

/// mesh_heartbeat: vtp run [effect(io, mmap)] (b, root_off) -> int.
effect(io, mmap) fn vtp_run(b:int, root_off:int) -> int =
  let init = vtp_init_all(b) in
  let ok0 = vtp_check_one(b, root_off, 0) in
  let ok1 = vtp_check_one(b, root_off, 1) in
  let ok2 = vtp_check_one(b, root_off, 2) in
  let ok3 = vtp_check_one(b, root_off, 3) in
  let ok4 = vtp_check_one(b, root_off, 4) in
  let ok5 = vtp_check_one(b, root_off, 5) in
  let ok6 = vtp_check_one(b, root_off, 6) in
  let ok7 = vtp_check_one(b, root_off, 7) in
  let paths_ok = ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 in
  let pbytes = vtp_read_policy(b, root_off) in
  let has_vt = pbytes > 0 ? vtp_has_var_tmp(b, 32768, pbytes) : 0 in
  let all_ok = (paths_ok == 8 && pbytes > 0 && has_vt == 1) ? 1 : 0 in
  let w1 = mbgc_wstr(1, b, 1536) in
  let w2 = mbgc_wstr(1, b, all_ok == 1 ? 1600 : 1616) in
  let w3 = mbgc_wstr(1, b, 1632) in
  let w4 = vtp_wint(b, paths_ok) in
  let w5 = mbgc_wstr(1, b, 1664) in
  let w6 = mbgc_wstr(1, b, 1680) in
  let w7 = vtp_wint(b, pbytes) in
  let w8 = mbgc_wstr(1, b, 1712) in
  let w9 = vtp_wint(b, has_vt) in
  let w10 = mbgc_wstr(1, b, 1744) in
  (all_ok == 1 ? 0 : 2) + ((init + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10) & 0);

/// mesh_heartbeat: vtp selftest [effect(io, mmap)] (b) -> int.
effect(io, mmap) fn vtp_selftest(b:int) -> int =
  let init = vtp_init_all(b) + vtp_s_fx1(b) + vtp_s_fx2(b) + vtp_s_fx3(b) + vtp_s_fx4(b) + vtp_s_fx5(b) + vtp_s_fx6(b) in
  let t1 = (mh_cstr_eq(b, 0, 0, 64) == 1 && mh_cstr_eq(b, 3456, 0, 64) == 0) ? 1 : 0 in
  let cp1 = vtp_join_path(b, 3456, 3328, 512) in
  let z1 = buf_set_byte(b, 512 + 25, 0) in
  let t2a = vtp_is_prefix(b) in
  let z2 = buf_set_byte(b, 512, 65) in
  let t2b = vtp_is_prefix(b) in
  let t2 = (t2a == 1 && t2b == 0) ? 1 : 0 in
  let t3a = vtp_has_var_tmp(b, 3200, 13) in
  let t3b = vtp_has_var_tmp(b, 3264, 16) in
  let t3 = (t3a == 1 && t3b == 0) ? 1 : 0 in
  let jl = vtp_join_path(b, 3328, 2048, 4096) in
  let t4 = mh_cstr_eq(b, 4096, 3520, 64) == 1 ? 1 : 0 in
  let fd = sys_openat(-100, b + 3392, 131072, 0) in
  let t5 = fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0) + 0) in
  let ok = t1 + t2 + t3 + t4 + t5 in
  let w = mbgc_wstr(1, b, ok == 5 ? 1800 : 1856) in
  (ok == 5 ? 0 : 1) + ((init + cp1 + z1 + z2 + jl + w) & 0);

/// mesh_heartbeat: vtp dispatch [effect(io, mmap)] (b, argc) -> int.
effect(io, mmap) fn vtp_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? vtp_selftest(b) : vtp_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? vtp_err64(b) : (
      let empty = buf_set_byte(b, 3700, 0) in
      argc == 2 ? vtp_run(b, 3700) + (empty & 0) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(b, 2, 768, 240) in
          mh_cstr_eq(b, 768, 128, 64) == 1 ?
            vtp_run(b, 3700) + ((empty + a2) & 0) :
            vtp_err64(b) + ((empty + a2) & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(b, 2, 768, 240) in
            let a3 = ict_copy_argv(b, 3, 1024, 240) in
            mh_cstr_eq(b, 768, 192, 64) == 1 && buf_byte(b, 1024) != 0 ?
              vtp_run(b, 1024) + ((a2 + a3) & 0) :
              vtp_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && buf_byte(b, 3712) != 0 ?
                vtp_run(b, 3712) + ((a2 + a3 + a4) & 0) :
                vtp_err64(b) + ((a2 + a3 + a4) & 0)
            ) : vtp_err64(b)
          )
        )
      )
    )
  );
// ==== END --var-tmp-preflight ====


// ==== BEGIN --tmp-git-preflight (zero-libc, O_NOFOLLOW) ====
/// mesh_heartbeat: tgp s cli1 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_cli1(b:int) -> int =
  mh_wr64(b,0,7595089257479548205) + mh_wr64(b,8,7596559257364868468) + buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 104) + buf_set_byte(b, 18, 116) + buf_set_byte(b, 19, 0);
/// mesh_heartbeat: tgp s cli2 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_cli2(b:int) -> int =
  mh_wr64(b,64,7595089257479548205) + mh_wr64(b,72,7596559257364868468) + mh_wr64(b,80,7380385434711648359) + buf_set_byte(b, 88, 116) + buf_set_byte(b, 89, 101) + buf_set_byte(b, 90, 115) + buf_set_byte(b, 91, 116) + buf_set_byte(b, 92, 0);
/// mesh_heartbeat: tgp s err [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_err(b:int) -> int =
  mh_wr64(b,1280,8533873931052012101) + mh_wr64(b,1288,8371396899498454113) + mh_wr64(b,1296,8083244902251327597) + mh_wr64(b,1304,8388068008465425778) + mh_wr64(b,1312,7954884667833999648) + buf_set_byte(b, 1320, 116) + buf_set_byte(b, 1321, 115) + buf_set_byte(b, 1322, 10) + buf_set_byte(b, 1323, 0);
/// mesh_heartbeat: tgp s lbl1 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_lbl1(b:int) -> int =
  mh_wr64(b,1536,6869195902537452884) + mh_wr64(b,1544,5208212086022558288) + buf_set_byte(b, 1552, 84) + buf_set_byte(b, 1553, 32) + buf_set_byte(b, 1554, 111) + buf_set_byte(b, 1555, 107) + buf_set_byte(b, 1556, 61) + buf_set_byte(b, 1557, 0);
/// mesh_heartbeat: tgp s lbl2 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_lbl2(b:int) -> int =
  mh_wr64(b,1632,8025259953463848992) + buf_set_byte(b, 1640, 107) + buf_set_byte(b, 1641, 61) + buf_set_byte(b, 1642, 0);
/// mesh_heartbeat: tgp s lbl3 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_lbl3(b:int) -> int =
  buf_set_byte(b, 1664, 47) + buf_set_byte(b, 1665, 56) + buf_set_byte(b, 1666, 0);
/// mesh_heartbeat: tgp s lbl4 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_lbl4(b:int) -> int =
  mh_wr64(b,1680,6879639210227101728) + buf_set_byte(b, 1688, 98) + buf_set_byte(b, 1689, 121) + buf_set_byte(b, 1690, 116) + buf_set_byte(b, 1691, 101) + buf_set_byte(b, 1692, 115) + buf_set_byte(b, 1693, 61) + buf_set_byte(b, 1694, 0);
/// mesh_heartbeat: tgp s lbl5 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_lbl5(b:int) -> int =
  mh_wr64(b,1712,8101259258015868960) + mh_wr64(b,1720,4423492918680577887) + buf_set_byte(b, 1728, 0);
/// mesh_heartbeat: tgp s st ok [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_st_ok(b:int) -> int =
  mh_wr64(b,1800,6869195902537452884) + mh_wr64(b,1808,5208212086022558288) + mh_wr64(b,1816,4995695180055273300) + mh_wr64(b,1824,2329296972264854611) + mh_wr64(b,1832,2873226640059247);
/// mesh_heartbeat: tgp s st fail [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_st_fail(b:int) -> int =
  mh_wr64(b,1856,6869195902537452884) + mh_wr64(b,1864,5208212086022558288) + mh_wr64(b,1872,4995695180055273300) + mh_wr64(b,1880,742048583309415507) + buf_set_byte(b, 1888, 0);
/// mesh_heartbeat: tgp s p0 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_p0(b:int) -> int =
  mh_wr64(b,2048,8243121340625743663) + mh_wr64(b,2056,8245937480771200374) + mh_wr64(b,2064,7074982834416740193) + mh_wr64(b,2072,7434722175261568617) + mh_wr64(b,2080,8750545080448545897) + buf_set_byte(b, 2088, 0);
/// mesh_heartbeat: tgp s p1 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_p1(b:int) -> int =
  mh_wr64(b,2176,8243121340625743663) + mh_wr64(b,2184,8245937480771200374) + mh_wr64(b,2192,7074982834416740193) + mh_wr64(b,2200,7434722175261568617) + buf_set_byte(b, 2208, 99) + buf_set_byte(b, 2209, 46) + buf_set_byte(b, 2210, 112) + buf_set_byte(b, 2211, 121) + buf_set_byte(b, 2212, 0);
/// mesh_heartbeat: tgp s p2 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_p2(b:int) -> int =
  mh_wr64(b,2304,8243121340625743663) + mh_wr64(b,2312,8245937480771200374) + mh_wr64(b,2320,7074982834416740193) + mh_wr64(b,2328,3272836450704387689) + mh_wr64(b,2336,8028074750291829857) + buf_set_byte(b, 2344, 110) + buf_set_byte(b, 2345, 46) + buf_set_byte(b, 2346, 112) + buf_set_byte(b, 2347, 121) + buf_set_byte(b, 2348, 0);
/// mesh_heartbeat: tgp s p3 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_p3(b:int) -> int =
  mh_wr64(b,2432,8243121340625743663) + mh_wr64(b,2440,8245937480771200374) + mh_wr64(b,2448,8083789150947731297) + mh_wr64(b,2456,7023696192754773103) + buf_set_byte(b, 2464, 109) + buf_set_byte(b, 2465, 108) + buf_set_byte(b, 2466, 0);
/// mesh_heartbeat: tgp s p4 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_p4(b:int) -> int =
  buf_set_byte(b, 2560, 47) + buf_set_byte(b, 2561, 116) + buf_set_byte(b, 2562, 109) + buf_set_byte(b, 2563, 112) + buf_set_byte(b, 2564, 0);
/// mesh_heartbeat: tgp s p5 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_p5(b:int) -> int =
  mh_wr64(b,2688,8030604434708001583) + buf_set_byte(b, 2696, 106) + buf_set_byte(b, 2697, 101) + buf_set_byte(b, 2698, 99) + buf_set_byte(b, 2699, 116) + buf_set_byte(b, 2700, 115) + buf_set_byte(b, 2701, 0);
/// mesh_heartbeat: tgp s p6 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_p6(b:int) -> int =
  mh_wr64(b,2816,7165064483208001071) + mh_wr64(b,2824,8243124926671957867) + mh_wr64(b,2832,7306916064555987757) + mh_wr64(b,2840,3274237274843473709) + mh_wr64(b,2848,7738151095179176295) + buf_set_byte(b, 2856, 0);
/// mesh_heartbeat: tgp s p7 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_p7(b:int) -> int =
  mh_wr64(b,2944,7453294859359712815) + mh_wr64(b,2952,8243121340608966447) + mh_wr64(b,2960,8245937480771200374) + mh_wr64(b,2968,8372019527099443041) + mh_wr64(b,2976,7434726555909976173) + buf_set_byte(b, 2984, 99) + buf_set_byte(b, 2985, 46) + buf_set_byte(b, 2986, 108) + buf_set_byte(b, 2987, 111) + buf_set_byte(b, 2988, 103) + buf_set_byte(b, 2989, 0);
/// mesh_heartbeat: tgp s fx1 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_fx1(b:int) -> int =
  mh_wr64(b,3200,6878238423605341556) + buf_set_byte(b, 3208, 103) + buf_set_byte(b, 3209, 99) + buf_set_byte(b, 3210, 58) + buf_set_byte(b, 3211, 10) + buf_set_byte(b, 3212, 0);
/// mesh_heartbeat: tgp s fx2 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_fx2(b:int) -> int =
  mh_wr64(b,3264,7310575213315518069) + mh_wr64(b,3272,749134047462046308) + buf_set_byte(b, 3280, 0);
/// mesh_heartbeat: tgp s fx3 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_fx3(b:int) -> int =
  mh_wr64(b,3328,33889351140996143);
/// mesh_heartbeat: tgp s fx4 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_fx4(b:int) -> int =
  mh_wr64(b,3392,7521984940216380975) + mh_wr64(b,3400,8316298228843115567) + mh_wr64(b,3408,3978993137953433971) + buf_set_byte(b, 3416, 54) + buf_set_byte(b, 3417, 53) + buf_set_byte(b, 3418, 52) + buf_set_byte(b, 3419, 51) + buf_set_byte(b, 3420, 50) + buf_set_byte(b, 3421, 49) + buf_set_byte(b, 3422, 0);
/// mesh_heartbeat: tgp s fx5 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_fx5(b:int) -> int =
  mh_wr64(b,3456,7595089257479548205) + mh_wr64(b,3464,7596559257364868468) + mh_wr64(b,3472,8247349193571854439) + buf_set_byte(b, 3480, 97) + buf_set_byte(b, 3481, 0);
/// mesh_heartbeat: tgp s fx6 [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_s_fx6(b:int) -> int =
  mh_wr64(b,3520,3420596270923609135) + mh_wr64(b,3528,8534995789212315759) + mh_wr64(b,3536,7021797314963272293) + mh_wr64(b,3544,7593684025679373671) + mh_wr64(b,3552,7595089257479548782) + mh_wr64(b,3560,34181816720502132);

/// mesh_heartbeat: tgp init cli [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_init_cli(b:int) -> int =
  tgp_s_cli1(b) + tgp_s_cli2(b) + vtp_s_cli3(b) + vtp_s_cli4(b) + tgp_s_err(b);

/// mesh_heartbeat: tgp init all [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_init_all(b:int) -> int =
  tgp_s_lbl1(b) + vtp_s_true(b) + vtp_s_false(b) + tgp_s_lbl2(b) +
  tgp_s_lbl3(b) + tgp_s_lbl4(b) + tgp_s_lbl5(b) + vtp_s_nl(b) +
  tgp_s_st_ok(b) + tgp_s_st_fail(b) +
  tgp_s_p0(b) + tgp_s_p1(b) + tgp_s_p2(b) + tgp_s_p3(b) +
  tgp_s_p4(b) + tgp_s_p5(b) + tgp_s_p6(b) + tgp_s_p7(b);

/// mesh_heartbeat: tgp err64 [effect(io, mmap)] (b) -> int.
effect(io, mmap) fn tgp_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 1280) in 64 + (w & 0);

/// mesh_heartbeat: tgp is prefix [effect(mmap)] (b) -> int.
effect(mmap) fn tgp_is_prefix(b:int) -> int =
  buf_byte(b, 512) == 45 && buf_byte(b, 513) == 45 && buf_byte(b, 514) == 116 &&
  buf_byte(b, 515) == 109 && buf_byte(b, 516) == 112 && buf_byte(b, 517) == 45 &&
  buf_byte(b, 518) == 103 && buf_byte(b, 519) == 105 && buf_byte(b, 520) == 116 &&
  buf_byte(b, 521) == 45 && buf_byte(b, 522) == 112 && buf_byte(b, 523) == 114 &&
  buf_byte(b, 524) == 101 && buf_byte(b, 525) == 102 && buf_byte(b, 526) == 108 &&
  buf_byte(b, 527) == 105 && buf_byte(b, 528) == 103 && buf_byte(b, 529) == 104 &&
  buf_byte(b, 530) == 116 ? 1 : 0;



/// mesh_heartbeat: tgp scan step [effect(mmap)] (b, i) -> int.
effect(mmap) fn tgp_scan_step(b:int, i:int) -> int =
  let n = buf_u64(b, 3032) in
  let found = buf_u64(b, 3040) in
  let r = found != 0 || i + 10 > n ? 0 : (
    let o = 32768 + i in
    (buf_byte(b, o) == 116 && buf_byte(b, o + 1) == 109 && buf_byte(b, o + 2) == 112 &&
     buf_byte(b, o + 3) == 95 && buf_byte(b, o + 4) == 103 && buf_byte(b, o + 5) == 105 &&
     buf_byte(b, o + 6) == 116 && buf_byte(b, o + 7) == 95 && buf_byte(b, o + 8) == 103 &&
     buf_byte(b, o + 9) == 99) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// mesh_heartbeat: tgp has key [effect(mmap)] (b, off, len) -> int.
effect(mmap) fn tgp_has_key(b:int, off:int, len:int) -> int =
  let q = buf_set_u64(b, 3032, len) + mh_wr64(b, 3040, 0) in
  let st = off == 32768 ? 0 : (
    mh_wr64(b, 3000, off) + mh_wr64(b, 3008, 32768) + mh_wr64(b, 3016, 0) + mh_wr64(b, 3024, 0) +
    iterate(vtp_cp_step, 120, b)
  ) in
  let r = iterate(tgp_scan_step, 65536, b) in
  buf_u64(b, 3040) + ((q + st + r) & 0);






/// mesh_heartbeat: tgp read policy [effect(io, mmap)] (b, root_off) -> int.
effect(io, mmap) fn tgp_read_policy(b:int, root_off:int) -> int =
  let jl = vtp_join_path(b, root_off, 2048 + 3 * 128, 4096) in
  let fd = sys_openat(-100, b + 4096, 131072, 0) in
  fd < 0 ? ((jl & 0) + 0) : (
    let n = sys_read(fd, b + 32768, 65536) in
    let cl = sys_close(fd) in
    (n > 0 ? n : 0) + ((jl + cl) & 0)
  );

/// mesh_heartbeat: tgp run [effect(io, mmap)] (b, root_off) -> int.
effect(io, mmap) fn tgp_run(b:int, root_off:int) -> int =
  let init = tgp_init_all(b) in
  let ok0 = vtp_check_one(b, root_off, 0) in
  let ok1 = vtp_check_one(b, root_off, 1) in
  let ok2 = vtp_check_one(b, root_off, 2) in
  let ok3 = vtp_check_one(b, root_off, 3) in
  let ok4 = vtp_check_one(b, root_off, 4) in
  let ok5 = vtp_check_one(b, root_off, 5) in
  let ok6 = vtp_check_one(b, root_off, 6) in
  let ok7 = vtp_check_one(b, root_off, 7) in
  let paths_ok = ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 in
  let pbytes = tgp_read_policy(b, root_off) in
  let has_k = pbytes > 0 ? tgp_has_key(b, 32768, pbytes) : 0 in
  let all_ok = (paths_ok == 8 && pbytes > 0 && has_k == 1) ? 1 : 0 in
  let w1 = mbgc_wstr(1, b, 1536) in
  let w2 = mbgc_wstr(1, b, all_ok == 1 ? 1600 : 1616) in
  let w3 = mbgc_wstr(1, b, 1632) in
  let w4 = vtp_wint(b, paths_ok) in
  let w5 = mbgc_wstr(1, b, 1664) in
  let w6 = mbgc_wstr(1, b, 1680) in
  let w7 = vtp_wint(b, pbytes) in
  let w8 = mbgc_wstr(1, b, 1712) in
  let w9 = vtp_wint(b, has_k) in
  let w10 = mbgc_wstr(1, b, 1744) in
  (all_ok == 1 ? 0 : 2) + ((init + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10) & 0);

/// mesh_heartbeat: tgp selftest [effect(io, mmap)] (b) -> int.
effect(io, mmap) fn tgp_selftest(b:int) -> int =
  let init = tgp_init_all(b) + tgp_s_fx1(b) + tgp_s_fx2(b) + tgp_s_fx3(b) + tgp_s_fx4(b) + tgp_s_fx5(b) + tgp_s_fx6(b) in
  let t1 = (mh_cstr_eq(b, 0, 0, 64) == 1 && mh_cstr_eq(b, 3456, 0, 64) == 0) ? 1 : 0 in
  let cp1 = vtp_join_path(b, 3456, 3328, 512) in
  let z1 = buf_set_byte(b, 512 + 25, 0) in
  let t2a = tgp_is_prefix(b) in
  let z2 = buf_set_byte(b, 512, 65) in
  let t2b = tgp_is_prefix(b) in
  let t2 = (t2a == 1 && t2b == 0) ? 1 : 0 in
  let t3a = tgp_has_key(b, 3200, 12) in
  let t3b = tgp_has_key(b, 3264, 16) in
  let t3 = (t3a == 1 && t3b == 0) ? 1 : 0 in
  let jl = vtp_join_path(b, 3328, 2048, 4096) in
  let t4 = mh_cstr_eq(b, 4096, 3520, 64) == 1 ? 1 : 0 in
  let fd = sys_openat(-100, b + 3392, 131072, 0) in
  let t5 = fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0) + 0) in
  let ok = t1 + t2 + t3 + t4 + t5 in
  let w = mbgc_wstr(1, b, ok == 5 ? 1800 : 1856) in
  (ok == 5 ? 0 : 1) + ((init + cp1 + z1 + z2 + jl + w) & 0);

/// mesh_heartbeat: tgp dispatch [effect(io, mmap)] (b, argc) -> int.
effect(io, mmap) fn tgp_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? tgp_selftest(b) : tgp_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? tgp_err64(b) : (
      let empty = buf_set_byte(b, 3700, 0) in
      argc == 2 ? tgp_run(b, 3700) + (empty & 0) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(b, 2, 768, 240) in
          mh_cstr_eq(b, 768, 128, 64) == 1 ?
            tgp_run(b, 3700) + ((empty + a2) & 0) :
            tgp_err64(b) + ((empty + a2) & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(b, 2, 768, 240) in
            let a3 = ict_copy_argv(b, 3, 1024, 240) in
            mh_cstr_eq(b, 768, 192, 64) == 1 && buf_byte(b, 1024) != 0 ?
              tgp_run(b, 1024) + ((a2 + a3) & 0) :
              tgp_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && buf_byte(b, 3712) != 0 ?
                tgp_run(b, 3712) + ((a2 + a3 + a4) & 0) :
                tgp_err64(b) + ((a2 + a3 + a4) & 0)
            ) : tgp_err64(b)
          )
        )
      )
    )
  );
// ==== END --tmp-git-preflight ====

// ==== BEGIN --host-cache-preflight ====
/// mesh_heartbeat: hcp init cli [effect(mmap)] (b) -> int.
effect(mmap) fn hcp_init_cli(b:int) -> int =
  let c0 = mh_wr64(b,0,7146496222846004525) + mh_wr64(b,8,7310028485452915553) + mh_wr64(b,16,127991760383078) in
  let c1 = mh_wr64(b,64,7146496222846004525) + mh_wr64(b,72,7310028485452915553) + mh_wr64(b,80,8299417680074075238) + mh_wr64(b,88,32777976880196709) in
  let c2 = vtp_s_cli3(b) in
  let c3 = vtp_s_cli4(b) in
  let c4 = mh_wr64(b,1280,8533873931052012101) + mh_wr64(b,1288,7506705771043318881) + mh_wr64(b,1296,7521962881231123311) + mh_wr64(b,1304,7596559257364868453) + mh_wr64(b,1312,8459856186520660071) + mh_wr64(b,1320,11490990908781) in
  c0 + c1 + c2 + c3 + c4;

/// mesh_heartbeat: hcp err64 [effect(io, mmap)] (b) -> int.
effect(io, mmap) fn hcp_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 1280) in 64 + (w & 0);

/// mesh_heartbeat: hcp init all [effect(mmap)] (b) -> int.
effect(mmap) fn hcp_init_all(b:int) -> int =
  let l0 = vtp_s_true(b) + vtp_s_false(b) + vtp_s_nl(b) in
  let l1 = mh_wr64(b,1536,4846228750743064392) + mh_wr64(b,1544,5496156615090324808) + mh_wr64(b,1552,4425753243465303881) + mh_wr64(b,1560,0) in
  let l2 = mh_wr64(b,1632,8025259953463848992) + mh_wr64(b,1640,15723) in
  let l3 = mh_wr64(b,1664,14383) in
  let l4 = mh_wr64(b,1680,6879639210227101728) + mh_wr64(b,1688,67565832665442) in
  let l5 = mh_wr64(b,1712,8317981795943540768) + mh_wr64(b,1720,4424056985006333812) + mh_wr64(b,1728,0) in
  let l6 = mh_wr64(b,1800,4846228750743064392) + mh_wr64(b,1808,5496156615090324808) + mh_wr64(b,1816,5495890589176579913) + mh_wr64(b,1824,8391086077267760198) + mh_wr64(b,1832,5999164403494515809) + mh_wr64(b,1840,4428010897607499859) + mh_wr64(b,1848,171257653) in
  let l7 = mh_wr64(b,1856,4846228750743064392) + mh_wr64(b,1864,5496156615090324808) + mh_wr64(b,1872,5495890589176579913) + mh_wr64(b,1880,8391086077267760198) + mh_wr64(b,1888,5278577467998958689) + mh_wr64(b,1896,2636) in
  let p0 = mh_wr64(b,2048,8243121340625743663) + mh_wr64(b,2056,8245937480771200374) + mh_wr64(b,2064,7074982834416740193) + mh_wr64(b,2072,3275369751331696233) + mh_wr64(b,2080,7162743645922353507) + mh_wr64(b,2088,7958574) in
  let p1 = mh_wr64(b,2176,8243121340625743663) + mh_wr64(b,2184,8245937480771200374) + mh_wr64(b,2192,7074982834416740193) + mh_wr64(b,2200,8752290014008667753) + mh_wr64(b,2208,8462876589035580461) + mh_wr64(b,2216,2037395054) in
  let p2 = mh_wr64(b,2304,8243121340625743663) + mh_wr64(b,2312,8245937480771200374) + mh_wr64(b,2320,8083789150947731297) + mh_wr64(b,2328,7023696192754773103) + mh_wr64(b,2336,27757) in
  let p3 = mh_wr64(b,2432,7453294859359712815) + mh_wr64(b,2440,8243121340608966447) + mh_wr64(b,2448,8245937480771200374) + mh_wr64(b,2456,7002925240378812257) + mh_wr64(b,2464,8030879308285830261) + mh_wr64(b,2472,27758) in
  let p4 = mh_wr64(b,2560,7453294859359712815) + mh_wr64(b,2568,8243121340608966447) + mh_wr64(b,2576,8245937480771200374) + mh_wr64(b,2584,7507328398644307809) + mh_wr64(b,2592,7521962881231123311) + mh_wr64(b,2600,7453294854813461861) + mh_wr64(b,2608,0) in
  let p5 = mh_wr64(b,2688,7165064483208001071) + mh_wr64(b,2696,8243124926671957867) + mh_wr64(b,2704,7306916064555987757) + mh_wr64(b,2712,8391173023950137133) + mh_wr64(b,2720,7795279504043238189) + mh_wr64(b,2728,7037807) in
  let p6 = mh_wr64(b,2816,7146701835815842351) + mh_wr64(b,2824,1701340001) in
  let p7 = mh_wr64(b,2944,8101259051840665135) + mh_wr64(b,2952,0) in
  l0 + l1 + l2 + l3 + l4 + l5 + l6 + l7 + p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7;

/// mesh_heartbeat: hcp is prefix [effect(mmap)] (b) -> int.
effect(mmap) fn hcp_is_prefix(b:int) -> int =
  buf_byte(b, 512) == 45 && buf_byte(b, 513) == 45 && buf_byte(b, 514) == 104 && buf_byte(b, 515) == 111 && buf_byte(b, 516) == 115 && buf_byte(b, 517) == 116 && buf_byte(b, 518) == 45 && buf_byte(b, 519) == 99 && buf_byte(b, 520) == 97 && buf_byte(b, 521) == 99 && buf_byte(b, 522) == 104 && buf_byte(b, 523) == 101 && buf_byte(b, 524) == 45 && buf_byte(b, 525) == 112 && buf_byte(b, 526) == 114 && buf_byte(b, 527) == 101 && buf_byte(b, 528) == 102 && buf_byte(b, 529) == 108 && buf_byte(b, 530) == 105 && buf_byte(b, 531) == 103 && buf_byte(b, 532) == 104 && buf_byte(b, 533) == 116 ? 1 : 0;

/// mesh_heartbeat: hcp scan step [effect(mmap)] (b, i) -> int.
effect(mmap) fn hcp_scan_step(b:int, i:int) -> int =
  let found = buf_u64(b, 3040) in
  let off = buf_u64(b, 3032) in
  let lim = buf_u64(b, 3072) in
  let r = (found != 0 || i >= lim) ? 0 : (
    let p = off + i in
    (buf_byte(b, p + 0) == 104 && buf_byte(b, p + 1) == 111 && buf_byte(b, p + 2) == 115 && buf_byte(b, p + 3) == 116 && buf_byte(b, p + 4) == 95 && buf_byte(b, p + 5) == 99 && buf_byte(b, p + 6) == 97 && buf_byte(b, p + 7) == 99 && buf_byte(b, p + 8) == 104 && buf_byte(b, p + 9) == 101 && buf_byte(b, p + 10) == 95 && buf_byte(b, p + 11) == 99 && buf_byte(b, p + 12) == 111 && buf_byte(b, p + 13) == 111 && buf_byte(b, p + 14) == 108 && buf_byte(b, p + 15) == 100 && buf_byte(b, p + 16) == 111 && buf_byte(b, p + 17) == 119 && buf_byte(b, p + 18) == 110 && buf_byte(b, p + 19) == 95 && buf_byte(b, p + 20) == 115 && buf_byte(b, p + 21) == 101 && buf_byte(b, p + 22) == 99 && buf_byte(b, p + 23) == 111 && buf_byte(b, p + 24) == 110 && buf_byte(b, p + 25) == 100 && buf_byte(b, p + 26) == 115) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// mesh_heartbeat: hcp has key [effect(mmap)] (b, off, len) -> int.
effect(mmap) fn hcp_has_key(b:int, off:int, len:int) -> int =
  let lim = len - 27 in
  lim < 0 ? 0 : (
    let q = buf_set_u64(b, 3032, off) + mh_wr64(b, 3040, 0) + mh_wr64(b, 3072, lim + 1) in
    let r = iterate(hcp_scan_step, 32768, b) in
    buf_u64(b, 3040) + ((q + r) & 0)
  );

/// mesh_heartbeat: hcp run [effect(io, mmap)] (b, root_off) -> int.
effect(io, mmap) fn hcp_run(b:int, root_off:int) -> int =
  let init = hcp_init_all(b) in
  let ok0 = vtp_check_one(b, root_off, 0) in
  let ok1 = vtp_check_one(b, root_off, 1) in
  let ok2 = vtp_check_one(b, root_off, 2) in
  let ok3 = vtp_check_one(b, root_off, 3) in
  let ok4 = vtp_check_one(b, root_off, 4) in
  let ok5 = vtp_check_one(b, root_off, 5) in
  let ok6 = vtp_check_one(b, root_off, 6) in
  let ok7 = vtp_check_one(b, root_off, 7) in
  let paths_ok = ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 in
  let pbytes = vtp_read_policy(b, root_off) in
  let has_k = pbytes > 0 ? hcp_has_key(b, 32768, pbytes) : 0 in
  let all_ok = (paths_ok == 8 && pbytes > 0 && has_k == 1) ? 1 : 0 in
  let w1 = mbgc_wstr(1, b, 1536) in
  let w2 = mbgc_wstr(1, b, all_ok == 1 ? 1600 : 1616) in
  let w3 = mbgc_wstr(1, b, 1632) in
  let w4 = vtp_wint(b, paths_ok) in
  let w5 = mbgc_wstr(1, b, 1664) in
  let w6 = mbgc_wstr(1, b, 1680) in
  let w7 = vtp_wint(b, pbytes) in
  let w8 = mbgc_wstr(1, b, 1712) in
  let w9 = vtp_wint(b, has_k) in
  let w10 = mbgc_wstr(1, b, 1744) in
  (all_ok == 1 ? 0 : 2) + ((init + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10) & 0);

/// mesh_heartbeat: hcp selftest [effect(io, mmap)] (b) -> int.
effect(io, mmap) fn hcp_selftest(b:int) -> int =
  let init0 = hcp_init_all(b) in
  let f1 = mh_wr64(b,3200,7161114144122564456) + mh_wr64(b,3208,7236281225476793704) + mh_wr64(b,3216,8026370507101075311) + mh_wr64(b,3224,3472338123285029998) + mh_wr64(b,3232,10) in
  let f2 = mh_wr64(b,3264,7310575213315518069) + mh_wr64(b,3272,749134047462046308) + mh_wr64(b,3280,0) in
  let f3 = mh_wr64(b,3328,33889351140996143) in
  let f4 = mh_wr64(b,3392,7521984940216380975) + mh_wr64(b,3400,8316298228842850351) + mh_wr64(b,3408,3978993137953433971) + mh_wr64(b,3416,54091677185334) in
  let f5 = mh_wr64(b,3456,7146496222846004525) + mh_wr64(b,3464,7310028485452915553) + mh_wr64(b,3472,7290611363543084134) + mh_wr64(b,3480,1634890872) in
  let f6 = mh_wr64(b,3520,3420596270923609135) + mh_wr64(b,3528,8534995789212315759) + mh_wr64(b,3536,7021797314963272293) + mh_wr64(b,3544,7593684025679373671) + mh_wr64(b,3552,7146496222846005102) + mh_wr64(b,3560,3342628793111569249) + mh_wr64(b,3568,31088) in
  let init = init0 + f1 + f2 + f3 + f4 + f5 + f6 in
  let t1 = (mh_cstr_eq(b, 0, 0, 64) == 1 && mh_cstr_eq(b, 3456, 0, 64) == 0) ? 1 : 0 in
  let cp1 = vtp_join_path(b, 3456, 3328, 512) in
  let z1 = buf_set_byte(b, 512 + 28, 0) in
  let t2a = hcp_is_prefix(b) in
  let z2 = buf_set_byte(b, 512, 65) in
  let t2b = hcp_is_prefix(b) in
  let t2 = (t2a == 1 && t2b == 0) ? 1 : 0 in
  let t3a = hcp_has_key(b, 3200, 33) in
  let t3b = hcp_has_key(b, 3264, 16) in
  let t3 = (t3a == 1 && t3b == 0) ? 1 : 0 in
  let jl = vtp_join_path(b, 3328, 2048, 4096) in
  let t4 = mh_cstr_eq(b, 4096, 3520, 64) == 1 ? 1 : 0 in
  let fd = sys_openat(-100, b + 3392, 131072, 0) in
  let t5 = fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0) + 0) in
  let ok = t1 + t2 + t3 + t4 + t5 in
  let w = mbgc_wstr(1, b, ok == 5 ? 1800 : 1856) in
  (ok == 5 ? 0 : 1) + ((init + cp1 + z1 + z2 + jl + w) & 0);

/// mesh_heartbeat: hcp dispatch [effect(io, mmap)] (b, argc) -> int.
effect(io, mmap) fn hcp_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? hcp_selftest(b) : hcp_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? hcp_err64(b) : (
      let empty = buf_set_byte(b, 3700, 0) in
      argc == 2 ? hcp_run(b, 3700) + (empty & 0) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(b, 2, 768, 240) in
          mh_cstr_eq(b, 768, 128, 64) == 1 ?
            hcp_run(b, 3700) + ((empty + a2) & 0) :
            hcp_err64(b) + ((empty + a2) & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(b, 2, 768, 240) in
            let a3 = ict_copy_argv(b, 3, 1024, 240) in
            mh_cstr_eq(b, 768, 192, 64) == 1 && buf_byte(b, 1024) != 0 ?
              hcp_run(b, 1024) + ((a2 + a3) & 0) :
              hcp_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && buf_byte(b, 3712) != 0 ?
                hcp_run(b, 3712) + ((a2 + a3 + a4) & 0) :
                hcp_err64(b) + ((a2 + a3 + a4) & 0)
            ) : hcp_err64(b)
          )
        )
      )
    )
  );
// ==== END --host-cache-preflight ====

// ==== BEGIN --mail-storage-monitor-preflight ====
/// Initializes CLI flags and error text for --mail-storage-monitor-preflight using mh_wr64 packing.
effect(mmap) fn msm_init_cli(b:int) -> int =
  let c0 = mh_wr64(b,0,8299408888175602989) + mh_wr64(b,8,7867055618777050996) + mh_wr64(b,16,8083242729219911279) + mh_wr64(b,24,8388068008465425778) + mh_wr64(b,32,0) in
  let c1 = mh_wr64(b,64,8299408888175602989) + mh_wr64(b,72,7867055618777050996) + mh_wr64(b,80,8083242729219911279) + mh_wr64(b,88,8388068008465425778) + mh_wr64(b,96,8315180270263563053) + mh_wr64(b,104,116) in
  let c2 = vtp_s_cli3(b) in
  let c3 = vtp_s_cli4(b) in
  let c4 = mh_wr64(b,1280,8533873931052012101) + mh_wr64(b,1288,7866993741232958561) + mh_wr64(b,1296,8245937480770808161) + mh_wr64(b,1304,7597132136124344161) + mh_wr64(b,1312,7378429390640803700) + mh_wr64(b,1320,8241904477404621164) + mh_wr64(b,1328,753073580197901671) + mh_wr64(b,1336,0) in
  c0 + c1 + c2 + c3 + c4;

/// Writes the fixed invalid-arguments diagnostic to stderr and returns exit code 64.
effect(io, mmap) fn msm_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 1280) in 64 + (w & 0);

/// Populates output labels and the 5 non-secret contract paths (slot 2 = policy.yaml).
effect(mmap) fn msm_init_all(b:int) -> int =
  let l0 = vtp_s_true(b) + vtp_s_false(b) + vtp_s_nl(b) in
  let l1 = mh_wr64(b,1536,5716285495806869837) + mh_wr64(b,1544,5642813929698050386) + mh_wr64(b,1552,4995143307040347209) + mh_wr64(b,1560,8007492806875106374) + mh_wr64(b,1568,15723) in
  let l2 = mh_wr64(b,1632,8025259953463848992) + mh_wr64(b,1640,15723) in
  let l3 = mh_wr64(b,1664,13615) in
  let l4 = mh_wr64(b,1680,6879639210227101728) + mh_wr64(b,1688,67565832665442) in
  let l5 = mh_wr64(b,1712,7593470703448451104) + mh_wr64(b,1720,264013570668) in
  let l6 = mh_wr64(b,1800,5716285495806869837) + mh_wr64(b,1808,5642813929698050386) + mh_wr64(b,1816,4995143307040347209) + mh_wr64(b,1824,6007613097345895494) + mh_wr64(b,1832,2329578464489131077) + mh_wr64(b,1840,5781904444914496627) + mh_wr64(b,1848,8391162080154309441) + mh_wr64(b,1856,11223541562739) in
  let l7 = mh_wr64(b,1920,5716285495806869837) + mh_wr64(b,1928,5642813929698050386) + mh_wr64(b,1936,4995143307040347209) + mh_wr64(b,1944,6007613097345895494) + mh_wr64(b,1952,2329578464489131077) + mh_wr64(b,1960,5061328504535217267) + mh_wr64(b,1968,172771649) in
  let p0 = mh_wr64(b,2048,8243121340625743663) + mh_wr64(b,2056,8245937480771200374) + mh_wr64(b,2064,7074982834416740193) + mh_wr64(b,2072,3273106896356077161) + mh_wr64(b,2080,3271134372583928947) + mh_wr64(b,2088,3346860018865434477) + mh_wr64(b,2096,31088) in
  let p1 = mh_wr64(b,2176,7091318039309809199) + mh_wr64(b,2184,3274791438451569455) + mh_wr64(b,2192,3271134372583928947) + mh_wr64(b,2200,3273106896356074343) + mh_wr64(b,2208,3271134372583928947) + mh_wr64(b,2216,3346860018865434477) + mh_wr64(b,2224,1852797802) in
  let p2 = mh_wr64(b,2304,8243121340625743663) + mh_wr64(b,2312,8245937480771200374) + mh_wr64(b,2320,8083789150947731297) + mh_wr64(b,2328,7023696192754773103) + mh_wr64(b,2336,27757) in
  let p3 = mh_wr64(b,2432,7091318039309809199) + mh_wr64(b,2440,3274791438451569455) + mh_wr64(b,2448,3271134372583928947) + mh_wr64(b,2456,8315180248701297511) + mh_wr64(b,2464,8246140861363088687) + mh_wr64(b,2472,8227357874077660783) + mh_wr64(b,2480,7957695015376221285) + mh_wr64(b,2488,7651186288986780205) + mh_wr64(b,2496,7237491) in
  let p4 = mh_wr64(b,2560,7091318039309809199) + mh_wr64(b,2568,3274791438451569455) + mh_wr64(b,2576,3271134372583928947) + mh_wr64(b,2584,7598814411292107623) + mh_wr64(b,2592,7526756769107566947) + mh_wr64(b,2600,25205) in
  l0 + l1 + l2 + l3 + l4 + l5 + l6 + l7 + p0 + p1 + p2 + p3 + p4;

/// Checks whether argv[1] starts with --mail-storage-monitor-preflight.
effect(mmap) fn msm_is_prefix(b:int) -> int =
  buf_byte(b, 512) == 45 && buf_byte(b, 513) == 45 && buf_byte(b, 514) == 109 && buf_byte(b, 515) == 97 && buf_byte(b, 516) == 105 && buf_byte(b, 517) == 108 && buf_byte(b, 518) == 45 && buf_byte(b, 519) == 115 && buf_byte(b, 520) == 116 && buf_byte(b, 521) == 111 && buf_byte(b, 522) == 114 && buf_byte(b, 523) == 97 && buf_byte(b, 524) == 103 && buf_byte(b, 525) == 101 && buf_byte(b, 526) == 45 && buf_byte(b, 527) == 109 && buf_byte(b, 528) == 111 && buf_byte(b, 529) == 110 && buf_byte(b, 530) == 105 && buf_byte(b, 531) == 116 && buf_byte(b, 532) == 111 && buf_byte(b, 533) == 114 && buf_byte(b, 534) == 45 && buf_byte(b, 535) == 112 && buf_byte(b, 536) == 114 && buf_byte(b, 537) == 101 && buf_byte(b, 538) == 102 && buf_byte(b, 539) == 108 && buf_byte(b, 540) == 105 && buf_byte(b, 541) == 103 && buf_byte(b, 542) == 104 && buf_byte(b, 543) == 116 ? 1 : 0;

/// Single iterate step scanning policy bytes for mailbox_external_recovery_required.
effect(mmap) fn msm_scan_step(b:int, i:int) -> int =
  let found = buf_u64(b, 3040) in
  let off = buf_u64(b, 3032) in
  let lim = buf_u64(b, 3072) in
  let r = (found != 0 || i >= lim) ? 0 : (
    let p = off + i in
    (buf_byte(b, p + 0) == 109 && buf_byte(b, p + 1) == 97 && buf_byte(b, p + 2) == 105 && buf_byte(b, p + 3) == 108 && buf_byte(b, p + 4) == 98 && buf_byte(b, p + 5) == 111 && buf_byte(b, p + 6) == 120 && buf_byte(b, p + 7) == 95 && buf_byte(b, p + 8) == 101 && buf_byte(b, p + 9) == 120 && buf_byte(b, p + 10) == 116 && buf_byte(b, p + 11) == 101 && buf_byte(b, p + 12) == 114 && buf_byte(b, p + 13) == 110 && buf_byte(b, p + 14) == 97 && buf_byte(b, p + 15) == 108 && buf_byte(b, p + 16) == 95 && buf_byte(b, p + 17) == 114 && buf_byte(b, p + 18) == 101 && buf_byte(b, p + 19) == 99 && buf_byte(b, p + 20) == 111 && buf_byte(b, p + 21) == 118 && buf_byte(b, p + 22) == 101 && buf_byte(b, p + 23) == 114 && buf_byte(b, p + 24) == 121 && buf_byte(b, p + 25) == 95 && buf_byte(b, p + 26) == 114 && buf_byte(b, p + 27) == 101 && buf_byte(b, p + 28) == 113 && buf_byte(b, p + 29) == 117 && buf_byte(b, p + 30) == 105 && buf_byte(b, p + 31) == 114 && buf_byte(b, p + 32) == 101 && buf_byte(b, p + 33) == 100) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// Returns 1 when policy buffer [off, off+len) contains mailbox_external_recovery_required.
effect(mmap) fn msm_has_key(b:int, off:int, len:int) -> int =
  let lim = len - 34 in
  lim < 0 ? 0 : (
    let q = buf_set_u64(b, 3032, off) + mh_wr64(b, 3040, 0) + mh_wr64(b, 3072, lim + 1) in
    let r = iterate(msm_scan_step, 32768, b) in
    buf_u64(b, 3040) + ((q + r) & 0)
  );

/// Runs read-only O_NOFOLLOW verification of the 5 mail-storage-monitor contract paths and policy.yaml.
effect(io, mmap) fn msm_run(b:int, root_off:int) -> int =
  let init = msm_init_all(b) in
  let ok0 = vtp_check_one(b, root_off, 0) in
  let ok1 = vtp_check_one(b, root_off, 1) in
  let ok2 = vtp_check_one(b, root_off, 2) in
  let ok3 = vtp_check_one(b, root_off, 3) in
  let ok4 = vtp_check_one(b, root_off, 4) in
  let paths_ok = ok0 + ok1 + ok2 + ok3 + ok4 in
  let pbytes = vtp_read_policy(b, root_off) in
  let has_k = pbytes > 0 ? msm_has_key(b, 32768, pbytes) : 0 in
  let all_ok = (paths_ok == 5 && pbytes > 0 && has_k == 1) ? 1 : 0 in
  let w1 = mbgc_wstr(1, b, 1536) in
  let w2 = mbgc_wstr(1, b, all_ok == 1 ? 1600 : 1616) in
  let w3 = mbgc_wstr(1, b, 1632) in
  let w4 = vtp_wint(b, paths_ok) in
  let w5 = mbgc_wstr(1, b, 1664) in
  let w6 = mbgc_wstr(1, b, 1680) in
  let w7 = vtp_wint(b, pbytes) in
  let w8 = mbgc_wstr(1, b, 1712) in
  let w9 = vtp_wint(b, has_k) in
  let w10 = mbgc_wstr(1, b, 1744) in
  (all_ok == 1 ? 0 : 2) + ((init + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10) & 0);

/// Executes the 5/5 in-memory and O_NOFOLLOW selftest suite for --mail-storage-monitor-preflight.
effect(io, mmap) fn msm_selftest(b:int) -> int =
  let init0 = msm_init_all(b) in
  let f1 = mh_wr64(b,3200,6879370899324756333) + mh_wr64(b,3208,7809644666444609637) + mh_wr64(b,3216,8243124913752601183) + mh_wr64(b,3224,8244249722772152185) + mh_wr64(b,3232,7310875413188338789) + mh_wr64(b,3240,10) in
  let f2 = mh_wr64(b,3264,7310575213315518069) + mh_wr64(b,3272,749134047462046308) + mh_wr64(b,3280,0) in
  let f3 = mh_wr64(b,3328,33889351140996143) in
  let f4 = mh_wr64(b,3392,7521984940216380975) + mh_wr64(b,3400,8316298228793568559) + mh_wr64(b,3408,3978993137953433971) + mh_wr64(b,3416,54091677185334) in
  let f5 = mh_wr64(b,3456,8299408888175602989) + mh_wr64(b,3464,7867055618777050996) + mh_wr64(b,3472,8083242729219911279) + mh_wr64(b,3480,8388068008465425778) + mh_wr64(b,3488,107144208213293) in
  let f6 = mh_wr64(b,3520,3420596270923609135) + mh_wr64(b,3528,8534995789212315759) + mh_wr64(b,3536,7021797314963272293) + mh_wr64(b,3544,7593684025679373671) + mh_wr64(b,3552,8299408888175603566) + mh_wr64(b,3560,7867055618777050996) + mh_wr64(b,3568,8083524204196621935) + mh_wr64(b,3576,121) in
  let init = init0 + f1 + f2 + f3 + f4 + f5 + f6 in
  let t1 = (mh_cstr_eq(b, 0, 0, 64) == 1 && mh_cstr_eq(b, 3456, 0, 64) == 0) ? 1 : 0 in
  let cp1 = vtp_join_path(b, 3456, 3328, 512) in
  let z1 = buf_set_byte(b, 512 + 38, 0) in
  let t2a = msm_is_prefix(b) in
  let z2 = buf_set_byte(b, 512, 65) in
  let t2b = msm_is_prefix(b) in
  let t2 = (t2a == 1 && t2b == 0) ? 1 : 0 in
  let t3a = msm_has_key(b, 3200, 41) in
  let t3b = msm_has_key(b, 3264, 16) in
  let t3 = (t3a == 1 && t3b == 0) ? 1 : 0 in
  let jl = vtp_join_path(b, 3328, 2048, 4096) in
  let t4 = mh_cstr_eq(b, 4096, 3520, 64) == 1 ? 1 : 0 in
  let fd = sys_openat(-100, b + 3392, 131072, 0) in
  let t5 = fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0) + 0) in
  let ok = t1 + t2 + t3 + t4 + t5 in
  let w = mbgc_wstr(1, b, ok == 5 ? 1800 : 1920) in
  (ok == 5 ? 0 : 1) + ((init + cp1 + z1 + z2 + jl + w) & 0);

/// Strict NUL-terminated CLI dispatcher for --mail-storage-monitor-preflight modes.
effect(io, mmap) fn msm_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? msm_selftest(b) : msm_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? msm_err64(b) : (
      let empty = buf_set_byte(b, 3700, 0) in
      argc == 2 ? msm_run(b, 3700) + (empty & 0) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(b, 2, 768, 240) in
          mh_cstr_eq(b, 768, 128, 64) == 1 ?
            msm_run(b, 3700) + ((empty + a2) & 0) :
            msm_err64(b) + ((empty + a2) & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(b, 2, 768, 240) in
            let a3 = ict_copy_argv(b, 3, 1024, 240) in
            mh_cstr_eq(b, 768, 192, 64) == 1 && buf_byte(b, 1024) != 0 ?
              msm_run(b, 1024) + ((a2 + a3) & 0) :
              msm_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && buf_byte(b, 3712) != 0 ?
                msm_run(b, 3712) + ((a2 + a3 + a4) & 0) :
                msm_err64(b) + ((a2 + a3 + a4) & 0)
            ) : msm_err64(b)
          )
        )
      )
    )
  );
// ==== END --mail-storage-monitor-preflight ====

// ==== BEGIN --mexc-browser-park-preflight (zero-libc, O_NOFOLLOW) ====
/// Initializes CLI flag strings for --mexc-browser-park-preflight using mh_wr64 packing.
effect(mmap) fn mbp_init_cli(b:int) -> int =
  let c0 = mh_wr64(b,0,7074419958417796397) + mh_wr64(b,8,8083242686254378866) + mh_wr64(b,16,7378429390640345697) + mh_wr64(b,24,499967813996) in
  let c1 = mh_wr64(b,64,7074419958417796397) + mh_wr64(b,72,8083242686254378866) + mh_wr64(b,80,7378429390640345697) + mh_wr64(b,88,7310236598143510892) + mh_wr64(b,96,128038972188268) in
  let c2 = mh_wr64(b,128,8462876649416043821) + mh_wr64(b,136,110) in
  let c3 = mh_wr64(b,192,3272818841408974125) + mh_wr64(b,200,1953460082) in
  let ce = mh_wr64(b,2688,7167590326328250949) + mh_wr64(b,2696,8243121649779630637) + mh_wr64(b,2704,8246140857219117101) + mh_wr64(b,2712,4212106344857888357) + mh_wr64(b,2720,7235433442201987360) + mh_wr64(b,2728,11490773066016) in
  c0 + c1 + c2 + c3 + ce;

/// Writes the invalid-arguments diagnostic for --mexc-browser-park-preflight and returns exit code 64.
effect(io, mmap) fn mbp_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 2688) in
  64 + (w & 0);

/// Initializes output banners and 5 non-secret contract paths for mexc-browser-idle-park.service.
effect(mmap) fn mbp_init_all(b:int) -> int =
  let l0 = mh_wr64(b,1536,5715703854005765453) + mh_wr64(b,1544,5927106954928673623) + mh_wr64(b,1552,5281673726546435915) + mh_wr64(b,1560,17288098607286343) in
  let l1 = mh_wr64(b,1600,1702195828) in
  let l2 = mh_wr64(b,1616,435728179558) in
  let l3 = mh_wr64(b,1632,8025259953463848992) + mh_wr64(b,1640,15723) in
  let l4 = mh_wr64(b,1664,13615) in
  let l5 = mh_wr64(b,1680,6878246129094587168) + mh_wr64(b,1688,67565832665442) in
  let l6 = mh_wr64(b,1712,8098707291527800864) + mh_wr64(b,1720,61) in
  let l7 = mh_wr64(b,1744,10) in
  let lp = mh_wr64(b,1800,5715703854005765453) + mh_wr64(b,1808,5927106954928673623) + mh_wr64(b,1816,5281673726546435915) + mh_wr64(b,1824,5065499905268926535) + mh_wr64(b,1832,7022364301668336980) + mh_wr64(b,1840,6004214541099169140) + mh_wr64(b,1848,3836349401578959904) + mh_wr64(b,1856,668975) in
  let lf = mh_wr64(b,1920,5715703854005765453) + mh_wr64(b,1928,5927106954928673623) + mh_wr64(b,1936,5281673726546435915) + mh_wr64(b,1944,5065499905268926535) + mh_wr64(b,1952,7022364301668336980) + mh_wr64(b,1960,5496996590116894068) + mh_wr64(b,1968,3836067926602249248) + mh_wr64(b,1976,668975) in
  let p0 = mh_wr64(b,2048,8030604434708001583) + mh_wr64(b,2056,7308549943212598634) + mh_wr64(b,2064,25464) in
  let p1 = mh_wr64(b,2176,8030604434708001583) + mh_wr64(b,2184,7308549943212598634) + mh_wr64(b,2192,8317145136327779192) + mh_wr64(b,2200,0) in
  let p2 = mh_wr64(b,2304,8030604434708001583) + mh_wr64(b,2312,7308549943212598634) + mh_wr64(b,2320,8317145136327779192) + mh_wr64(b,2328,8243121649779630639) + mh_wr64(b,2336,7021216708285458783) + mh_wr64(b,2344,521573133170) in
  let p3 = mh_wr64(b,2432,8320808433912931631) + mh_wr64(b,2440,8320808433929250164) + mh_wr64(b,2448,7167590326581683572) + mh_wr64(b,2456,8243121649779630637) + mh_wr64(b,2464,7305798977971385134) + mh_wr64(b,2472,0) in
  let p4 = mh_wr64(b,2560,8320808433912931631) + mh_wr64(b,2568,8320808433929250164) + mh_wr64(b,2576,7167590326581683572) + mh_wr64(b,2584,8243121649779630637) + mh_wr64(b,2592,7021161732704069933) + mh_wr64(b,2600,7599387201283976050) + mh_wr64(b,2608,25955) in
  l0 + l1 + l2 + l3 + l4 + l5 + l6 + l7 + lp + lf + p0 + p1 + p2 + p3 + p4;

/// Checks whether argv[1] starts with --mexc-browser-park-preflight.
effect(mmap) fn mbp_is_prefix(b:int) -> int =
  buf_byte(b, 512) == 45 && buf_byte(b, 513) == 45 && buf_byte(b, 514) == 109 && buf_byte(b, 515) == 101 && buf_byte(b, 516) == 120 && buf_byte(b, 517) == 99 && buf_byte(b, 518) == 45 && buf_byte(b, 519) == 98 && buf_byte(b, 520) == 114 && buf_byte(b, 521) == 111 && buf_byte(b, 522) == 119 && buf_byte(b, 523) == 115 && buf_byte(b, 524) == 101 && buf_byte(b, 525) == 114 && buf_byte(b, 526) == 45 && buf_byte(b, 527) == 112 && buf_byte(b, 528) == 97 && buf_byte(b, 529) == 114 && buf_byte(b, 530) == 107 && buf_byte(b, 531) == 45 && buf_byte(b, 532) == 112 && buf_byte(b, 533) == 114 && buf_byte(b, 534) == 101 && buf_byte(b, 535) == 102 && buf_byte(b, 536) == 108 && buf_byte(b, 537) == 105 && buf_byte(b, 538) == 103 && buf_byte(b, 539) == 104 && buf_byte(b, 540) == 116 ? 1 : 0;

/// Single iterate step scanning browser_idle_park.py bytes for DEFAULT_CDP_URL.
effect(mmap) fn mbp_scan_step(b:int, i:int) -> int =
  let found = buf_u64(b, 3040) in
  let off = buf_u64(b, 3032) in
  let lim = buf_u64(b, 3072) in
  let r = (found != 0 || i >= lim) ? 0 : (
    let p = off + i in
    (buf_byte(b, p + 0) == 68 && buf_byte(b, p + 1) == 69 && buf_byte(b, p + 2) == 70 && buf_byte(b, p + 3) == 65 && buf_byte(b, p + 4) == 85 && buf_byte(b, p + 5) == 76 && buf_byte(b, p + 6) == 84 && buf_byte(b, p + 7) == 95 && buf_byte(b, p + 8) == 67 && buf_byte(b, p + 9) == 68 && buf_byte(b, p + 10) == 80 && buf_byte(b, p + 11) == 95 && buf_byte(b, p + 12) == 85 && buf_byte(b, p + 13) == 82 && buf_byte(b, p + 14) == 76) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// Returns 1 when script buffer [off, off+len) contains DEFAULT_CDP_URL.
effect(mmap) fn mbp_has_key(b:int, off:int, len:int) -> int =
  let lim = len - 15 in
  lim < 0 ? 0 : (
    let q = buf_set_u64(b, 3032, off) + mh_wr64(b, 3040, 0) + mh_wr64(b, 3072, lim + 1) in
    let r = iterate(mbp_scan_step, 32768, b) in
    buf_u64(b, 3040) + ((q + r) & 0)
  );

/// Runs read-only O_NOFOLLOW verification of the 5 mexc-browser-idle-park contract paths and script key.
effect(io, mmap) fn mbp_run(b:int, root_off:int) -> int =
  let init = mbp_init_all(b) in
  let ok0 = vtp_check_one(b, root_off, 0) in
  let ok1 = vtp_check_one(b, root_off, 1) in
  let ok2 = vtp_check_one(b, root_off, 2) in
  let ok3 = vtp_check_one(b, root_off, 3) in
  let ok4 = vtp_check_one(b, root_off, 4) in
  let paths_ok = ok0 + ok1 + ok2 + ok3 + ok4 in
  let pbytes = vtp_read_policy(b, root_off) in
  let has_k = pbytes > 0 ? mbp_has_key(b, 32768, pbytes) : 0 in
  let all_ok = (paths_ok == 5 && pbytes > 0 && has_k == 1) ? 1 : 0 in
  let w1 = mbgc_wstr(1, b, 1536) in
  let w2 = mbgc_wstr(1, b, all_ok == 1 ? 1600 : 1616) in
  let w3 = mbgc_wstr(1, b, 1632) in
  let w4 = vtp_wint(b, paths_ok) in
  let w5 = mbgc_wstr(1, b, 1664) in
  let w6 = mbgc_wstr(1, b, 1680) in
  let w7 = vtp_wint(b, pbytes) in
  let w8 = mbgc_wstr(1, b, 1712) in
  let w9 = vtp_wint(b, has_k) in
  let w10 = mbgc_wstr(1, b, 1744) in
  (all_ok == 1 ? 0 : 2) + ((init + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10) & 0);

/// Executes the 5/5 in-memory and O_NOFOLLOW selftest suite for --mexc-browser-park-preflight.
effect(io, mmap) fn mbp_selftest(b:int) -> int =
  let init0 = mbp_init_all(b) in
  let f1 = mh_wr64(b,3200,6869199260697904452) + mh_wr64(b,3208,2327325634068497475) + mh_wr64(b,3216,4210993694903509053) + mh_wr64(b,3224,3328210939226959663) + mh_wr64(b,3232,3617016334324411952) + mh_wr64(b,3240,664116) in
  let f2 = mh_wr64(b,3264,5207098233618124622) + mh_wr64(b,3272,5928224058859932511) + mh_wr64(b,3280,2629) in
  let f3 = mh_wr64(b,3328,132145145017391) in
  let f4 = mh_wr64(b,3392,6876836306046776367) + mh_wr64(b,3400,8098155336506242419) + mh_wr64(b,3408,4123431823049582175) + mh_wr64(b,3416,57) in
  let f5 = mh_wr64(b,3456,7074419958417796397) + mh_wr64(b,3464,8083242686254378866) + mh_wr64(b,3472,7378429390640345697) + mh_wr64(b,3480,8026027463918709100) + mh_wr64(b,3488,7566695) in
  let f6 = mh_wr64(b,3520,8299984783412130863) + mh_wr64(b,3528,7307775882661164658) + mh_wr64(b,3536,7167590326582080611) + mh_wr64(b,3544,0) in
  let init = init0 + f1 + f2 + f3 + f4 + f5 + f6 in
  let t1 = (mh_cstr_eq(b, 0, 0, 64) == 1 && mh_cstr_eq(b, 3456, 0, 64) == 0) ? 1 : 0 in
  let cp1 = vtp_join_path(b, 3456, 3328, 512) in
  let z1 = buf_set_byte(b, 512 + 29, 0) in
  let t2a = mbp_is_prefix(b) in
  let z2 = buf_set_byte(b, 512, 65) in
  let t2b = mbp_is_prefix(b) in
  let t2 = (t2a == 1 && t2b == 0) ? 1 : 0 in
  let t3a = mbp_has_key(b, 3200, 43) in
  let t3b = mbp_has_key(b, 3264, 18) in
  let t3 = (t3a == 1 && t3b == 0) ? 1 : 0 in
  let jl = vtp_join_path(b, 3328, 2048, 4096) in
  let t4 = mh_cstr_eq(b, 4096, 3520, 64) == 1 ? 1 : 0 in
  let fd = sys_openat(-100, b + 3392, 131072, 0) in
  let t5 = fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0) + 0) in
  let ok = t1 + t2 + t3 + t4 + t5 in
  let w = mbgc_wstr(1, b, ok == 5 ? 1800 : 1920) in
  (ok == 5 ? 0 : 1) + ((init + cp1 + z1 + z2 + jl + w) & 0);

/// Strict NUL-terminated CLI dispatcher for --mexc-browser-park-preflight modes.
effect(io, mmap) fn mbp_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? mbp_selftest(b) : mbp_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? mbp_err64(b) : (
      let empty = buf_set_byte(b, 3700, 0) in
      argc == 2 ? mbp_run(b, 3700) + (empty & 0) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(b, 2, 768, 240) in
          mh_cstr_eq(b, 768, 128, 64) == 1 ?
            mbp_run(b, 3700) + ((empty + a2) & 0) :
            mbp_err64(b) + ((empty + a2) & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(b, 2, 768, 240) in
            let a3 = ict_copy_argv(b, 3, 1024, 240) in
            mh_cstr_eq(b, 768, 192, 64) == 1 && buf_byte(b, 1024) != 0 ?
              mbp_run(b, 1024) + ((a2 + a3) & 0) :
              mbp_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && buf_byte(b, 3712) != 0 ?
                mbp_run(b, 3712) + ((a2 + a3 + a4) & 0) :
                mbp_err64(b) + ((a2 + a3 + a4) & 0)
            ) : mbp_err64(b)
          )
        )
      )
    )
  );
// ==== END --mexc-browser-park-preflight ====

// ==== BEGIN --mexc-bot-preflight (zero-libc, O_NOFOLLOW) ====
/// Initializes CLI flag strings for --mexc-bot-preflight using mh_wr64 packing.
effect(mmap) fn mxb_init_cli(b:int) -> int =
  let c0 = mh_wr64(b,0,7074419958417796397) + mh_wr64(b,8,7811042145903408239) + mh_wr64(b,16,1952999273) in
  let c1 = mh_wr64(b,64,7074419958417796397) + mh_wr64(b,72,7811042145903408239) + mh_wr64(b,80,7810775767807715177) + mh_wr64(b,88,500152235110) in
  let c2 = mh_wr64(b,128,8462876649416043821) + mh_wr64(b,136,110) in
  let c3 = mh_wr64(b,192,3272818841408974125) + mh_wr64(b,200,1953460082) in
  let ce = mh_wr64(b,2688,7167590326328250949) + mh_wr64(b,2696,7310028485705032237) + mh_wr64(b,2704,2322296549623295078) + mh_wr64(b,2712,2334106421097295465) + mh_wr64(b,2720,44885832289) in
  c0 + c1 + c2 + c3 + ce;

/// Writes the invalid-arguments diagnostic for --mexc-bot-preflight and returns exit code 64.
effect(io, mmap) fn mxb_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 2688) in
  64 + (w & 0);

/// Initializes output banners and 5 non-secret contract paths for mexc-bot.service.
effect(mmap) fn mxb_init_all(b:int) -> int =
  let l0 = mh_wr64(b,1536,6075147399265273165) + mh_wr64(b,1544,5136720714687205471) + mh_wr64(b,1552,67531635184712) in
  let l1 = mh_wr64(b,1600,1702195828) in
  let l2 = mh_wr64(b,1616,435728179558) in
  let l3 = mh_wr64(b,1632,8025259953463848992) + mh_wr64(b,1640,15723) in
  let l4 = mh_wr64(b,1664,13615) in
  let l5 = mh_wr64(b,1680,6878246129094587168) + mh_wr64(b,1688,67565832665442) in
  let l6 = mh_wr64(b,1712,7165064689383204896) + mh_wr64(b,1720,15723) in
  let l7 = mh_wr64(b,1744,10) in
  let lp = mh_wr64(b,1800,6075147399265273165) + mh_wr64(b,1808,5136720714687205471) + mh_wr64(b,1816,6072625008190903368) + mh_wr64(b,1824,8386112018953032517) + mh_wr64(b,1832,2329296972264862581) + mh_wr64(b,1840,3401692659632530804) + mh_wr64(b,1848,2613) in
  let lf = mh_wr64(b,1920,6075147399265273165) + mh_wr64(b,1928,5136720714687205471) + mh_wr64(b,1936,6072625008190903368) + mh_wr64(b,1944,8386112018953032517) + mh_wr64(b,1952,2327315652143838069) + mh_wr64(b,1960,3401691560120903028) + mh_wr64(b,1968,2613) in
  let p0 = mh_wr64(b,2048,8030604434708001583) + mh_wr64(b,2056,7308549943212598634) + mh_wr64(b,2064,25464) in
  let p1 = mh_wr64(b,2176,8030604434708001583) + mh_wr64(b,2184,7308549943212598634) + mh_wr64(b,2192,8317145136327779192) + mh_wr64(b,2200,0) in
  let p2 = mh_wr64(b,2304,8030604434708001583) + mh_wr64(b,2312,7308549943212598634) + mh_wr64(b,2320,7088505789210387320) + mh_wr64(b,2328,448609023087) in
  let p3 = mh_wr64(b,2432,8320808433912931631) + mh_wr64(b,2440,8320808433929250164) + mh_wr64(b,2448,7167590326581683572) + mh_wr64(b,2456,8243121336330707501) + mh_wr64(b,2464,1701013878) in
  let p4 = mh_wr64(b,2560,8320808433912931631) + mh_wr64(b,2568,8320808433929250164) + mh_wr64(b,2576,7167590326581683572) + mh_wr64(b,2584,8243121336330707501) + mh_wr64(b,2592,3616219176234084726) + mh_wr64(b,2600,7598748453700840752) + mh_wr64(b,2608,8459780403248457069) + mh_wr64(b,2616,7380959311077601889) + mh_wr64(b,2624,0) in
  l0 + l1 + l2 + l3 + l4 + l5 + l6 + l7 + lp + lf + p0 + p1 + p2 + p3 + p4;

/// Checks whether argv[1] starts with --mexc-bot-preflight.
effect(mmap) fn mxb_is_prefix(b:int) -> int =
  buf_byte(b, 512) == 45 && buf_byte(b, 513) == 45 && buf_byte(b, 514) == 109 && buf_byte(b, 515) == 101 && buf_byte(b, 516) == 120 && buf_byte(b, 517) == 99 && buf_byte(b, 518) == 45 && buf_byte(b, 519) == 98 && buf_byte(b, 520) == 111 && buf_byte(b, 521) == 116 && buf_byte(b, 522) == 45 && buf_byte(b, 523) == 112 && buf_byte(b, 524) == 114 && buf_byte(b, 525) == 101 && buf_byte(b, 526) == 102 && buf_byte(b, 527) == 108 && buf_byte(b, 528) == 105 && buf_byte(b, 529) == 103 && buf_byte(b, 530) == 104 && buf_byte(b, 531) == 116 ? 1 : 0;

/// Single iterate step scanning run_bot.sh bytes for MEXC_GLOBAL_LOCK_HELD.
effect(mmap) fn mxb_scan_step(b:int, i:int) -> int =
  let found = buf_u64(b, 3040) in
  let off = buf_u64(b, 3032) in
  let lim = buf_u64(b, 3072) in
  let r = (found != 0 || i >= lim) ? 0 : (
    let p = off + i in
    (buf_byte(b, p + 0) == 77 && buf_byte(b, p + 1) == 69 && buf_byte(b, p + 2) == 88 && buf_byte(b, p + 3) == 67 && buf_byte(b, p + 4) == 95 && buf_byte(b, p + 5) == 71 && buf_byte(b, p + 6) == 76 && buf_byte(b, p + 7) == 79 && buf_byte(b, p + 8) == 66 && buf_byte(b, p + 9) == 65 && buf_byte(b, p + 10) == 76 && buf_byte(b, p + 11) == 95 && buf_byte(b, p + 12) == 76 && buf_byte(b, p + 13) == 79 && buf_byte(b, p + 14) == 67 && buf_byte(b, p + 15) == 75 && buf_byte(b, p + 16) == 95 && buf_byte(b, p + 17) == 72 && buf_byte(b, p + 18) == 69 && buf_byte(b, p + 19) == 76 && buf_byte(b, p + 20) == 68) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// Returns 1 when script buffer [off, off+len) contains MEXC_GLOBAL_LOCK_HELD.
effect(mmap) fn mxb_has_key(b:int, off:int, len:int) -> int =
  let lim = len - 21 in
  lim < 0 ? 0 : (
    let q = buf_set_u64(b, 3032, off) + mh_wr64(b, 3040, 0) + mh_wr64(b, 3072, lim + 1) in
    let r = iterate(mxb_scan_step, 32768, b) in
    buf_u64(b, 3040) + ((q + r) & 0)
  );

/// Runs read-only O_NOFOLLOW verification of the 5 non-secret mexc-bot contract paths and lock guard token.
effect(io, mmap) fn mxb_run(b:int, root_off:int) -> int =
  let init = mxb_init_all(b) in
  let ok0 = vtp_check_one(b, root_off, 0) in
  let ok1 = vtp_check_one(b, root_off, 1) in
  let ok2 = vtp_check_one(b, root_off, 2) in
  let ok3 = vtp_check_one(b, root_off, 3) in
  let ok4 = vtp_check_one(b, root_off, 4) in
  let paths_ok = ok0 + ok1 + ok2 + ok3 + ok4 in
  let pbytes = vtp_read_policy(b, root_off) in
  let has_k = pbytes > 0 ? mxb_has_key(b, 32768, pbytes) : 0 in
  let all_ok = (paths_ok == 5 && pbytes > 0 && has_k == 1) ? 1 : 0 in
  let w1 = mbgc_wstr(1, b, 1536) in
  let w2 = mbgc_wstr(1, b, all_ok == 1 ? 1600 : 1616) in
  let w3 = mbgc_wstr(1, b, 1632) in
  let w4 = vtp_wint(b, paths_ok) in
  let w5 = mbgc_wstr(1, b, 1664) in
  let w6 = mbgc_wstr(1, b, 1680) in
  let w7 = vtp_wint(b, pbytes) in
  let w8 = mbgc_wstr(1, b, 1712) in
  let w9 = vtp_wint(b, has_k) in
  let w10 = mbgc_wstr(1, b, 1744) in
  (all_ok == 1 ? 0 : 2) + ((init + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10) & 0);

/// Executes the 5/5 in-memory and O_NOFOLLOW selftest suite for --mexc-bot-preflight.
effect(io, mmap) fn mxb_selftest(b:int) -> int =
  let init0 = mxb_init_all(b) in
  let f1 = mh_wr64(b,3200,5557569975019927653) + mh_wr64(b,3208,4778121599088023621) + mh_wr64(b,3216,6866656064719244353) + mh_wr64(b,3224,2868888975721800) in
  let f2 = mh_wr64(b,3264,6866656064719245134) + mh_wr64(b,3272,4992344976714846036) + mh_wr64(b,3280,673106) in
  let f3 = mh_wr64(b,3328,132145145017391) in
  let f4 = mh_wr64(b,3392,6876836306046776367) + mh_wr64(b,3400,7095541469462885747) + mh_wr64(b,3408,4123431823049582175) + mh_wr64(b,3416,57) in
  let f5 = mh_wr64(b,3456,7074419958417796397) + mh_wr64(b,3464,7811042145903408239) + mh_wr64(b,3472,7453283855687509865) + mh_wr64(b,3480,29557) in
  let f6 = mh_wr64(b,3520,8299984783412130863) + mh_wr64(b,3528,7307775882661164658) + mh_wr64(b,3536,7167590326582080611) + mh_wr64(b,3544,0) in
  let init = init0 + f1 + f2 + f3 + f4 + f5 + f6 in
  let t1 = (mh_cstr_eq(b, 0, 0, 64) == 1 && mh_cstr_eq(b, 3456, 0, 64) == 0) ? 1 : 0 in
  let cp1 = vtp_join_path(b, 3456, 3328, 512) in
  let z1 = buf_set_byte(b, 512 + 20, 0) in
  let t2a = mxb_is_prefix(b) in
  let z2 = buf_set_byte(b, 512, 65) in
  let t2b = mxb_is_prefix(b) in
  let t2 = (t2a == 1 && t2b == 0) ? 1 : 0 in
  let t3a = mxb_has_key(b, 3200, 31) in
  let t3b = mxb_has_key(b, 3264, 19) in
  let t3 = (t3a == 1 && t3b == 0) ? 1 : 0 in
  let jl = vtp_join_path(b, 3328, 2048, 4096) in
  let t4 = mh_cstr_eq(b, 4096, 3520, 64) == 1 ? 1 : 0 in
  let fd = sys_openat(-100, b + 3392, 131072, 0) in
  let t5 = fd < 0 ? 1 : (let cl = sys_close(fd) in (cl & 0) + 0) in
  let ok = t1 + t2 + t3 + t4 + t5 in
  let w = mbgc_wstr(1, b, ok == 5 ? 1800 : 1920) in
  (ok == 5 ? 0 : 1) + ((init + cp1 + z1 + z2 + jl + w) & 0);

/// Strict NUL-terminated CLI dispatcher for --mexc-bot-preflight modes.
effect(io, mmap) fn mxb_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? mxb_selftest(b) : mxb_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? mxb_err64(b) : (
      let empty = buf_set_byte(b, 3700, 0) in
      argc == 2 ? mxb_run(b, 3700) + (empty & 0) : (
        argc == 3 ? (
          let a2 = ict_copy_argv(b, 2, 768, 240) in
          mh_cstr_eq(b, 768, 128, 64) == 1 ?
            mxb_run(b, 3700) + ((empty + a2) & 0) :
            mxb_err64(b) + ((empty + a2) & 0)
        ) : (
          argc == 4 ? (
            let a2 = ict_copy_argv(b, 2, 768, 240) in
            let a3 = ict_copy_argv(b, 3, 1024, 240) in
            mh_cstr_eq(b, 768, 192, 64) == 1 && buf_byte(b, 1024) != 0 ?
              mxb_run(b, 1024) + ((a2 + a3) & 0) :
              mxb_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && buf_byte(b, 3712) != 0 ?
                mxb_run(b, 3712) + ((a2 + a3 + a4) & 0) :
                mxb_err64(b) + ((a2 + a3 + a4) & 0)
            ) : mxb_err64(b)
          )
        )
      )
    )
  );
// ==== END --mexc-bot-preflight ====





/// [mesh-heartbeat] main() -> int.
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let ip = mh_init_pool(b) in
  let mp = mbgc_init_pool(b) in
  let cp = cfvp_init_pool(b) in
  let gp = mgsp_init_pool(b) in
  let sp = sgcp_init_pool(b) in
  let b0 = b + ((ip + mp + cp + gp + sp) & 0) in
  let argc = cli_argc() in
  let ib = sys_mmap_rw(131072) in
  let iq = ict_init_pool(ib) in
  let mq = mps_init_pool(ib) in
  let dq = dpp_init_cli(ib) in
  let ib0 = ib + ((iq + mq + dq) & 0) in
  let tb = sys_mmap_rw(4096) in
  let tq = tap_init_cli(tb) in
  let tb0 = tb + (tq & 0) in
  let a1_tap = argc >= 2 ? ict_copy_argv(tb0, 1, 512, 240) : 0 in
  let is_tap = (argc >= 2 && (mh_cstr_eq(tb0, 512, 0, 64) == 1 || mh_cstr_eq(tb0, 512, 64, 64) == 1 || tap_is_prefix(tb0) == 1)) ? 1 : 0 in
  is_tap == 1 ? tap_dispatch(tb0, argc) + (a1_tap & 0) : (
  let eb = sys_mmap_rw(4096) in
  let eq = dep_init_cli(eb) in
  let eb0 = eb + (eq & 0) in
  let a1_dep = argc >= 2 ? ict_copy_argv(eb0, 1, 512, 240) : 0 in
  let is_dep = (argc >= 2 && (mh_cstr_eq(eb0, 512, 0, 64) == 1 || mh_cstr_eq(eb0, 512, 64, 64) == 1 || dep_is_prefix(eb0) == 1)) ? 1 : 0 in
  is_dep == 1 ? dep_dispatch(eb0, argc) + (a1_dep & 0) : (
  let gb = sys_mmap_rw(4096) in
  let gq = gap_init_cli(gb) in
  let gb0 = gb + (gq & 0) in
  let a1_gap = argc >= 2 ? ict_copy_argv(gb0, 1, 512, 240) : 0 in
  let is_gap = (argc >= 2 && (mh_cstr_eq(gb0, 512, 0, 64) == 1 || mh_cstr_eq(gb0, 512, 64, 64) == 1 || gap_is_prefix(gb0) == 1)) ? 1 : 0 in
  is_gap == 1 ? gap_dispatch(gb0, argc) + (a1_gap & 0) : (
  let mb = sys_mmap_rw(131072) in
  let mq = msm_init_cli(mb) in
  let mb0 = mb + (mq & 0) in
  let a1_msm = argc >= 2 ? ict_copy_argv(mb0, 1, 512, 240) : 0 in
  let is_msm = (argc >= 2 && (mh_cstr_eq(mb0, 512, 0, 64) == 1 || mh_cstr_eq(mb0, 512, 64, 64) == 1 || msm_is_prefix(mb0) == 1)) ? 1 : 0 in
  is_msm == 1 ? msm_dispatch(mb0, argc) + (a1_msm & 0) : (
  let xb = sys_mmap_rw(131072) in
  let xq = mbp_init_cli(xb) in
  let xb0 = xb + (xq & 0) in
  let a1_mbp = argc >= 2 ? ict_copy_argv(xb0, 1, 512, 240) : 0 in
  let is_mbp = (argc >= 2 && (mh_cstr_eq(xb0, 512, 0, 64) == 1 || mh_cstr_eq(xb0, 512, 64, 64) == 1 || mbp_is_prefix(xb0) == 1)) ? 1 : 0 in
  is_mbp == 1 ? mbp_dispatch(xb0, argc) + (a1_mbp & 0) : (
  let yb = sys_mmap_rw(131072) in
  let yq = mxb_init_cli(yb) in
  let yb0 = yb + (yq & 0) in
  let a1_mxb = argc >= 2 ? ict_copy_argv(yb0, 1, 512, 240) : 0 in
  let is_mxb = (argc >= 2 && (mh_cstr_eq(yb0, 512, 0, 64) == 1 || mh_cstr_eq(yb0, 512, 64, 64) == 1 || mxb_is_prefix(yb0) == 1)) ? 1 : 0 in
  is_mxb == 1 ? mxb_dispatch(yb0, argc) + (a1_mxb & 0) : (
  let hb = sys_mmap_rw(131072) in
  let hq = hcp_init_cli(hb) in
  let hb0 = hb + (hq & 0) in
  let a1_hcp = argc >= 2 ? ict_copy_argv(hb0, 1, 512, 240) : 0 in
  let is_hcp = (argc >= 2 && (mh_cstr_eq(hb0, 512, 0, 64) == 1 || mh_cstr_eq(hb0, 512, 64, 64) == 1 || hcp_is_prefix(hb0) == 1)) ? 1 : 0 in
  is_hcp == 1 ? hcp_dispatch(hb0, argc) + (a1_hcp & 0) : (
  let tb = sys_mmap_rw(131072) in
  let tq = tgp_init_cli(tb) in
  let tb0 = tb + (tq & 0) in
  let a1_tgp = argc >= 2 ? ict_copy_argv(tb0, 1, 512, 240) : 0 in
  let is_tgp = (argc >= 2 && (mh_cstr_eq(tb0, 512, 0, 64) == 1 || mh_cstr_eq(tb0, 512, 64, 64) == 1 || tgp_is_prefix(tb0) == 1)) ? 1 : 0 in
  is_tgp == 1 ? tgp_dispatch(tb0, argc) + (a1_tgp & 0) : (
  let vb = sys_mmap_rw(131072) in
  let vq = vtp_init_cli(vb) in
  let vb0 = vb + (vq & 0) in
  let a1_vtp = argc >= 2 ? ict_copy_argv(vb0, 1, 512, 240) : 0 in
  let is_vtp = (argc >= 2 && (mh_cstr_eq(vb0, 512, 0, 64) == 1 || mh_cstr_eq(vb0, 512, 64, 64) == 1 || vtp_is_prefix(vb0) == 1)) ? 1 : 0 in
  is_vtp == 1 ? vtp_dispatch(vb0, argc) + (a1_vtp & 0) : (
  let ub = sys_mmap_rw(4096) in
  let uq = ugp_init_cli(ub) in
  let ub0 = ub + (uq & 0) in
  let a1_ugp = argc >= 2 ? ict_copy_argv(ub0, 1, 512, 240) : 0 in
  let is_ugp = (argc >= 2 && (mh_cstr_eq(ub0, 512, 0, 64) == 1 || mh_cstr_eq(ub0, 512, 64, 64) == 1 || ugp_is_prefix(ub0) == 1)) ? 1 : 0 in
  is_ugp == 1 ? ugp_dispatch(ub0, argc) + (a1_ugp & 0) : (
  let a1_pre = argc >= 2 ? ict_copy_argv(ib0, 1, 2816, 240) : 0 in
  let is_dpp = (argc >= 2 && (mh_cstr_eq(ib0, 2816, 130688, 64) == 1 || mh_cstr_eq(ib0, 2816, 130752, 64) == 1 || dpp_is_prefix(ib0, 2816) == 1)) ? 1 : 0 in
  is_dpp == 1 ? dpp_dispatch(ib0, argc) + (a1_pre & 0) : (
  let is_mps = (argc >= 2 && (mh_cstr_eq(ib0, 2816, 108032, 64) == 1 || mh_cstr_eq(ib0, 2816, 108096, 64) == 1 || mps_is_prefix(ib0, 2816) == 1)) ? 1 : 0 in
  is_mps == 1 ? (
    mh_cstr_eq(ib0, 2816, 108096, 64) == 1 ? (
      argc == 2 ? mps_selftest(ib0) + (a1_pre & 0) : mps_err64(ib0) + (a1_pre & 0)
    ) : (
      mh_cstr_eq(ib0, 2816, 108032, 64) == 1 ?
        mps_run(ib0) + (a1_pre & 0) :
        mps_err64(ib0) + (a1_pre & 0)
    )
  ) : (
  let is_ict = (argc >= 2 && (mh_cstr_eq(ib0, 2816, 0, 64) == 1 || mh_cstr_eq(ib0, 2816, 64, 64) == 1 || ict_is_prefix(ib0, 2816) == 1)) ? 1 : 0 in
  is_ict == 1 ? (
    mh_cstr_eq(ib0, 2816, 64, 64) == 1 ? (
      argc == 2 ? ict_selftest(ib0) + (a1_pre & 0) : ict_err64(ib0) + (a1_pre & 0)
    ) : (
      mh_cstr_eq(ib0, 2816, 0, 64) == 1 ?
        ict_run(ib0) + (a1_pre & 0) :
        ict_err64(ib0) + (a1_pre & 0)
    )
  ) : (
  argc == 2 ? (
    let a1 = mh_copy_argv(b0, 1, 0, 255) in
    mh_cstr_eq(b0, 0, 14720, 64) == 1 ?
      mhb_mh_selftest(b0) + (a1 & 0) : (
        mh_cstr_eq(b0, 0, 16384, 64) == 1 ?
          mbgc_run(b0, 0) + (a1 & 0) : (
            mh_cstr_eq(b0, 0, 30720, 64) == 1 ?
              cfvp_run_preflight(b0) + (a1 & 0) : (
                mh_cstr_eq(b0, 0, 32768, 64) == 1 ?
                  mgsp_run_preflight(b0) + (a1 & 0) : (
                    mh_cstr_eq(b0, 0, 34816, 64) == 1 ?
                      sgcp_run_preflight(b0) + (a1 & 0) : (
                        mbgc_is_mail_prefix(b0, 0) == 1 ?
                          (let w = mbgc_wstr(2, b0, 19904) in 64 + ((w + a1) & 0)) : (
                            cfvp_is_prefix(b0, 0) == 1 ?
                              (let w = mbgc_wstr(2, b0, 31424) in 64 + ((w + a1) & 0)) : (
                                mgsp_is_prefix(b0, 0) == 1 ?
                                  (let w = mbgc_wstr(2, b0, 33600) in 64 + ((w + a1) & 0)) : (
                                    sgcp_is_prefix(b0, 0) == 1 ?
                                      (let w = mbgc_wstr(2, b0, 35840) in 64 + ((w + a1) & 0)) :
                                      mh_emit_err(b0, 16128, 16160) + (a1 & 0)
                                  )
                              )
                          )
                      )
                  )
              )
          )
      )
  ) : (
    argc == 3 ? (
      let a1 = mh_copy_argv(b0, 1, 0, 255) in
      let a2 = mh_copy_argv(b0, 2, 256, 700) in
      mh_cstr_eq(b0, 0, 16384, 64) == 1 ? (
        mh_cstr_eq(b0, 256, 16416, 64) == 1 ?
          mbgc_run(b0, 1) + ((a1 + a2) & 0) :
          (let w = mbgc_wstr(2, b0, 19904) in 64 + ((w + a1 + a2) & 0))
      ) : (
        mh_cstr_eq(b0, 0, 34816, 64) == 1 ? (
          mh_cstr_eq(b0, 256, 16416, 64) == 1 ?
            sgcp_run_preflight(b0) + ((a1 + a2) & 0) :
            (let w = mbgc_wstr(2, b0, 35840) in 64 + ((w + a1 + a2) & 0))
        ) : (
          mbgc_is_mail_prefix(b0, 0) == 1 ?
            (let w = mbgc_wstr(2, b0, 19904) in 64 + ((w + a1 + a2) & 0)) : (
              cfvp_is_prefix(b0, 0) == 1 ?
                (let w = mbgc_wstr(2, b0, 31424) in 64 + ((w + a1 + a2) & 0)) : (
                  mgsp_is_prefix(b0, 0) == 1 ?
                    (let w = mbgc_wstr(2, b0, 33600) in 64 + ((w + a1 + a2) & 0)) : (
                      sgcp_is_prefix(b0, 0) == 1 ?
                        (let w = mbgc_wstr(2, b0, 35840) in 64 + ((w + a1 + a2) & 0)) : (
                          mh_cstr_eq(b0, 0, 14752, 64) != 1 ?
                            mh_emit_err(b0, 16128, 16160) + ((a1 + a2) & 0) : (
                              let jlen = mh_read_file(b0, 256, 1024, 4096) in
                              jlen <= 0 ?
                                mh_emit_err(b0, 15504, 16192) + ((a1 + a2) & 0) :
                                mh_run_config_json(b0, jlen) + ((a1 + a2) & 0)
                            )
                        )
                    )
                )
            )
        )
      )
    ) : (
      argc > 3 ? (
        let a1 = mh_copy_argv(b0, 1, 0, 255) in
        mbgc_is_mail_prefix(b0, 0) == 1 ?
          (let w = mbgc_wstr(2, b0, 19904) in 64 + ((w + a1) & 0)) : (
            cfvp_is_prefix(b0, 0) == 1 ?
              (let w = mbgc_wstr(2, b0, 31424) in 64 + ((w + a1) & 0)) : (
                mgsp_is_prefix(b0, 0) == 1 ?
                  (let w = mbgc_wstr(2, b0, 33600) in 64 + ((w + a1) & 0)) : (
                    sgcp_is_prefix(b0, 0) == 1 ?
                      (let w = mbgc_wstr(2, b0, 35840) in 64 + ((w + a1) & 0)) :
                      mh_emit_err(b0, 16128, 16160) + (a1 & 0)
                  )
              )
          )
      ) : mh_emit_err(b0, 16128, 16160)
    )
  )
  )
  )
  )
  )
  )
  )
  )
  )
   )
   )
  )
  )
  );
