import "std/slice.gs"
// Pure-GS zero-libc replacement for /opt/server-guard/linux/mesh_heartbeat.py
// Location: tools/gs-fleet-monitor/mesh_heartbeat.gs (outside std/ moratorium).
// Exact CLI & JSON contract:
//   mesh_heartbeat.elf --selftest
//   mesh_heartbeat.elf --config /etc/server-guard/mesh-heartbeat-<node>.json

import "std/arena.gs"
import "std/codec_json.gs"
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

effect(mmap)
/// [mesh_heartbeat] Bounded C-string length via canonical std/slice.gs bslice_cstr_len.
fn mh_cstr_len(b:int, src:int, max_len:int) -> int =
  max_len <= 0 ? 0 : bslice_cstr_len(b + src, max_len);

effect(mmap)
/// [mesh_heartbeat] Bounded C-string equality via canonical std/slice.gs bslice_cstr_eq.
fn mh_cstr_eq(b:int, a:int, c:int, max_len:int) -> int =
  max_len <= 0 ? 1 : bslice_cstr_eq(b + a, b + c, max_len);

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
    let o = mh_rd64(b, 19040) in
    mh_gb(b, o + i) == 0 ? (let z = mh_wr64(b, 19048, i) in b + 1 + (z & 0)) : acc
  );

/// Computes NUL-terminated string length safely up to max_len.
effect(mmap) fn mbgc_cstr_len(b:int, o:int, max_len:int) -> int =
  let z0 = mh_wr64(b, 19040, o) in
  let z1 = mh_wr64(b, 19048, max_len) in
  let r = iterate(mbgc_cstr_len_step, max_len, b + ((z0 + z1) & 0)) in
  mh_rd64(r & -2, 19048);

/// Writes NUL-terminated string at b+o to fd.
effect(mmap, write) fn mbgc_wstr(fd:int, b:int, o:int) -> int =
  let n = mbgc_cstr_len(b, o, 256) in
  n > 0 ? sys_write(fd, b + o, n) : 0;

/// Writes non-negative integer v as decimal ASCII to fd.
effect(mmap, write) fn mbgc_wdec(fd:int, b:int, v:int) -> int =
  v == 0 ? (let z = mh_sb(b, 28672, 48) in sys_write(fd, b + 28672, 1) + (z & 0)) : (
    let z0 = mh_wr64(b, 28680, v) in
    let z1 = mh_wr64(b, 28688, 0) in
    let r = iterate(mbgc_wdec_step, 20, b + (z0 + z1)) in
    let len = mh_rd64(r, 28688) in
    let z2 = mh_wr64(b, 28696, len) in
    let r2 = iterate(mbgc_wdec_rev, 20, r + (z2 & 0)) in
    sys_write(fd, b + 28736, len) + ((r2 & 0) & 0)
  );

/// One division step for decimal conversion.
effect(mmap) fn mbgc_wdec_step(b:int, i:int) -> int =
  let v = mh_rd64(b, 28680) in
  v == 0 ? b : (
    let q = v / 10 in
    let d = v - q * 10 in
    let len = mh_rd64(b, 28688) in
    let z0 = mh_sb(b, 28704 + len, 48 + d) in
    let z1 = mh_wr64(b, 28680, q) in
    let z2 = mh_wr64(b, 28688, len + 1) in
    b + ((z0 + z1 + z2) & 0)
  );

/// Reverses decimal digits into b+28736.
effect(mmap) fn mbgc_wdec_rev(b:int, i:int) -> int =
  let len = mh_rd64(b, 28696) in
  i >= len ? b : (
    let c = mh_gb(b, 28704 + (len - 1 - i)) in
    let z = mh_sb(b, 28736 + i, c) in
    b + (z & 0)
  );

/// Checks if a1 begins with "--mail-blob-gc" prefix (even with garbage suffix) to fail-closed rc=64.
effect(mmap) fn mbgc_is_mail_prefix(b:int, o:int) -> int =
  mh_gb(b, o + 0) == 45 && mh_gb(b, o + 1) == 45 && mh_gb(b, o + 2) == 109 &&
  mh_gb(b, o + 3) == 97 && mh_gb(b, o + 4) == 105 && mh_gb(b, o + 5) == 108 &&
  mh_gb(b, o + 6) == 45 && mh_gb(b, o + 7) == 98 && mh_gb(b, o + 8) == 108 &&
  mh_gb(b, o + 9) == 111 && mh_gb(b, o + 10) == 98 && mh_gb(b, o + 11) == 45 &&
  mh_gb(b, o + 12) == 103 && mh_gb(b, o + 13) == 99 ? 1 : 0;

/// Executes `/usr/bin/docker exec slteshka-ms-mail-postgres-1 psql -v ON_ERROR_STOP=1 -U mail_app -d mail -Atc <sql_off>`.
/// Captures stdout/stderr into b+20480 (max 4095 B), length in slot 18960.
effect(mmap, openat, read, write, close, proc) fn mbgc_run_psql(b:int, sql_off:int) -> int =
  let a0 = mh_wr64(b, 18688 + 0, b + 16640) in
  let a1 = mh_wr64(b, 18688 + 8, b + 16672) in
  let a2 = mh_wr64(b, 18688 + 16, b + 16704) in
  let a3 = mh_wr64(b, 18688 + 24, b + 16768) in
  let a4 = mh_wr64(b, 18688 + 32, b + 16784) in
  let a5 = mh_wr64(b, 18688 + 40, b + 16800) in
  let a6 = mh_wr64(b, 18688 + 48, b + 16832) in
  let a7 = mh_wr64(b, 18688 + 56, b + 16848) in
  let a8 = mh_wr64(b, 18688 + 64, b + 16864) in
  let a9 = mh_wr64(b, 18688 + 72, b + 16880) in
  let a10 = mh_wr64(b, 18688 + 80, b + 16896) in
  let a11 = mh_wr64(b, 18688 + 88, b + sql_off) in
  let a12 = mh_wr64(b, 18688 + 96, 0) in
  let e0 = mh_wr64(b, 18800, 0) in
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
        let dn = sys_openat(-100, b + 16992, 524288, 0) in
        let d0 = dn >= 0 ? sys_dup2(dn, 0) : 0 in
        let cd = dn >= 0 ? sys_close(dn) : 0 in
        let ex = sys_execve(b + 16640, b + 18688, b + 18800) in
        sys_exit(127 + ((cr + d1 + d2 + cw + d0 + cd + ex) & 0))
      ) : (
        let cw = sys_close(wfd) in
        let nr = sys_read(rfd, b + 20480, 4095) in
        let cr = sys_close(rfd) in
        let n_ok = nr >= 0 ? nr : 0 in
        let zz = mh_sb(b, 20480 + n_ok, 0) in
        let wl = mh_wr64(b, 18960, n_ok) in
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
    let o = mh_rd64(b, 19056) in
    let n = mh_rd64(b, 19064) in
    i >= n ? acc : (
      let c = mh_gb(b, o + i) in
      (c == 10 || c == 13 || c == 32 || c == 9) ? acc : (
        (c >= 48 && c <= 57) ? (
          let cur = mh_rd64(b, 19072) in
          let z0 = mh_wr64(b, 19072, cur * 10 + (c - 48)) in
          let z1 = mh_wr64(b, 19080, mh_rd64(b, 19080) + 1) in
          b + ((z0 + z1) & 0)
        ) : (b + 1)
      )
    )
  );

/// Trims trailing whitespace from buffer length.
effect(mmap) fn mbgc_trim_len(b:int, o:int, n:int) -> int =
  let z0 = mh_wr64(b, 19088, n) in
  let r = iterate(mbgc_trim_step, 32, b + (z0 & 0)) in
  let cur = mh_rd64(r, 19088) in
  cur;

/// Single step trimming trailing CR/LF/space/tab.
effect(mmap) fn mbgc_trim_step(b:int, i:int) -> int =
  let n = mh_rd64(b, 19088) in
  n <= 0 ? b : (
    let o = mh_rd64(b, 19056) in
    let c = mh_gb(b, o + n - 1) in
    (c == 10 || c == 13 || c == 32 || c == 9) ? (let z = mh_wr64(b, 19088, n - 1) in b + (z & 0)) : b
  );

/// Parses strict decimal integer at b+o with length n.
effect(mmap) fn mbgc_parse_dec(b:int, o:int, n:int) -> int =
  let z0 = mh_wr64(b, 19056, o) in
  let tl = mbgc_trim_len(b, o, n) in
  let z1 = mh_wr64(b, 19064, tl) in
  let z2 = mh_wr64(b, 19072, 0) in
  let z3 = mh_wr64(b, 19080, 0) in
  let r = iterate(mbgc_parse_dec_step, 20, b + ((z0 + z1 + z2 + z3) & 0)) in
  let bad = r & 1 in
  let digits = mh_rd64(b, 19080) in
  (bad != 0 || digits == 0 || digits != tl) ? -1 : mh_rd64(b, 19072);

/// Checks that trimmed psql guard output equals exact "t".
effect(mmap) fn mbgc_is_guard_t(b:int, n:int) -> int =
  let z0 = mh_wr64(b, 19056, 20480) in
  let tl = mbgc_trim_len(b, 20480, n) in
  tl == 1 && mh_gb(b, 20480) == 116 ? 1 : 0;

/// One bounded batch step (max 20) calling mail_attachment_blob_gc_batch(500).
effect(mmap, openat, read, write, close, proc) fn mbgc_batch_step(b:int, i:int) -> int =
  let stopped = mh_rd64(b, 18984) in
  stopped != 0 ? b : (
    let lfd = mh_rd64(b, 19000) in
    let rc = mbgc_run_psql(b, 17856) in
    rc != 0 ? (
      let w0 = mbgc_wstr(lfd, b, 20032) in
      let z0 = mh_wr64(b, 18984, 1) in
      let z1 = mh_wr64(b, 19008, 4) in
      b + ((w0 + z0 + z1) & 0)
    ) : (
      let n = mh_rd64(b, 18960) in
      let del = mbgc_parse_dec(b, 20480, n) in
      del < 0 ? (
        let w0 = mbgc_wstr(lfd, b, 19392) in
        let z0 = mh_wr64(b, 18984, 1) in
        let z1 = mh_wr64(b, 19008, 4) in
        b + ((w0 + z0 + z1) & 0)
      ) : (
        let tot = mh_rd64(b, 18968) + del in
        let zt = mh_wr64(b, 18968, tot) in
        let w1 = mbgc_wstr(lfd, b, 19456) in
        let w2 = mbgc_wdec(lfd, b, i + 1) in
        let w3 = mbgc_wstr(lfd, b, 19488) in
        let w4 = mbgc_wdec(lfd, b, del) in
        let w5 = mbgc_wstr(lfd, b, 19520) in
        let w6 = mbgc_wdec(lfd, b, tot) in
        let znl = mh_sb(b, 28768, 10) in
        let w7 = sys_write(lfd, b + 28768, 1) in
        let zs = del == 0 ? mh_wr64(b, 18984, 1) : 0 in
        b + ((zt + w1 + w2 + w3 + w4 + w5 + w6 + znl + w7 + zs) & 0)
      )
    )
  );

/// Finds first space in b+20480..20480+tl, returning offset or -1.
effect(mmap) fn mbgc_find_sp_step(b:int, i:int) -> int =
  let found = mh_rd64(b, 19096) in
  found >= 0 ? b : (
    let tl = mh_rd64(b, 19104) in
    i >= tl ? b : (
      mh_gb(b, 20480 + i) == 32 ? (let z = mh_wr64(b, 19096, i) in b + (z & 0)) : b
    )
  );

/// Runs full --mail-blob-gc workflow (dry_run=1 skips destructive batch calls and writes to stdout).
effect(mmap, openat, read, write, close, proc) fn mbgc_run(b:int, dry_run:int) -> int =
  let lfd = dry_run == 1 ? 1 : sys_openat(-100, b + 16928, 525377, 416) in
  lfd < 0 ? (let z = mbgc_wstr(2, b, 19968) in 2) : (
    let z_lfd = mh_wr64(b, 19000, lfd) in
    let z_tot = mh_wr64(b, 18968, 0) in
    let z_stp = mh_wr64(b, 18984, 0) in
    let z_err = mh_wr64(b, 19008, 0) in
    let ws = dry_run == 0 ? mbgc_wstr(lfd, b, 19200) : 0 in
    let grc = mbgc_run_psql(b, 17664) in
    grc != 0 ? (
      let w = mbgc_wstr(lfd, b, 20032) in
      let cl = dry_run == 0 ? sys_close(lfd) : 0 in
      3 + ((z_lfd + z_tot + z_stp + z_err + ws + w + cl) & 0)
    ) : (
      let gn = mh_rd64(b, 18960) in
      mbgc_is_guard_t(b, gn) != 1 ? (
        let w = mbgc_wstr(lfd, b, 19328) in
        let cl = dry_run == 0 ? sys_close(lfd) : 0 in
        3 + ((z_lfd + z_tot + z_stp + z_err + ws + w + cl) & 0)
      ) : (
        let wd = dry_run == 1 ? mbgc_wstr(lfd, b, 19264) : 0 in
        let br = dry_run == 1 ? b : iterate(mbgc_batch_step, 20, b) in
        let bad = mh_rd64(br, 19008) in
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
            let rn = mh_rd64(b, 18960) in
            let z_o = mh_wr64(b, 19056, 20480) in
            let rtl = mbgc_trim_len(b, 20480, rn) in
            let z_sp0 = mh_wr64(b, 19096, -1) in
            let z_tl0 = mh_wr64(b, 19104, rtl) in
            let fs = iterate(mbgc_find_sp_step, 64, b + ((z_o + z_sp0 + z_tl0) & 0)) in
            let sp = mh_rd64(fs, 19096) in
            sp <= 0 ? (
              let w = mbgc_wstr(lfd, b, 19392) in
              let cl = dry_run == 0 ? sys_close(lfd) : 0 in
              4 + ((z_lfd + z_tot + z_stp + z_err + ws + wd + w + cl) & 0)
            ) : (
              let old_cnt = mbgc_parse_dec(b, 20480, sp) in
              let old_bytes = mbgc_parse_dec(b, 20480 + sp + 1, rtl - sp - 1) in
              let tot = mh_rd64(b, 18968) in
              let w1 = mbgc_wstr(lfd, b, 19552) in
              let w2 = mbgc_wdec(lfd, b, old_cnt >= 0 ? old_cnt : 0) in
              let w3 = mbgc_wstr(lfd, b, 19616) in
              let w4 = mbgc_wdec(lfd, b, old_bytes >= 0 ? old_bytes : 0) in
              let w5 = mbgc_wstr(lfd, b, 19680) in
              let w6 = mbgc_wdec(lfd, b, tot) in
              let znl = mh_sb(b, 28768, 10) in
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
  mh_gb(b, o + 0) == 45 && mh_gb(b, o + 1) == 45 && mh_gb(b, o + 2) == 99 &&
  mh_gb(b, o + 3) == 102 && mh_gb(b, o + 4) == 118 && mh_gb(b, o + 5) == 112 &&
  mh_gb(b, o + 6) == 110 && mh_gb(b, o + 7) == 45 && mh_gb(b, o + 8) == 112 &&
  mh_gb(b, o + 9) == 117 && mh_gb(b, o + 10) == 98 && mh_gb(b, o + 11) == 108 &&
  mh_gb(b, o + 12) == 105 && mh_gb(b, o + 13) == 115 && mh_gb(b, o + 14) == 104 ? 1 : 0;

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
  let znl = mh_sb(b, 28768, 10) in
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
  mh_gb(b, o + 0) == 45 && mh_gb(b, o + 1) == 45 && mh_gb(b, o + 2) == 109 && mh_gb(b, o + 3) == 97 && mh_gb(b, o + 4) == 105 && mh_gb(b, o + 5) == 108 && mh_gb(b, o + 6) == 45 && mh_gb(b, o + 7) == 103 && mh_gb(b, o + 8) == 105 && mh_gb(b, o + 9) == 116 && mh_gb(b, o + 10) == 45 && mh_gb(b, o + 11) == 115 && mh_gb(b, o + 12) == 121 && mh_gb(b, o + 13) == 110 && mh_gb(b, o + 14) == 99 ? 1 : 0;

/// Checks path existence; treats -ELOOP (-40) from kernel-enforced O_NOFOLLOW as symlink-present.
effect(openat, close) fn mgsp_path_exists(b:int, o:int) -> int =
  let fd = sys_openat(-100, b + o, 0, 0) in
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
  let znl = mh_sb(b, 28768, 10) in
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
  mh_gb(b, o + 0) == 45 && mh_gb(b, o + 1) == 45 && mh_gb(b, o + 2) == 115 && mh_gb(b, o + 3) == 116 && mh_gb(b, o + 4) == 111 && mh_gb(b, o + 5) == 114 && mh_gb(b, o + 6) == 97 && mh_gb(b, o + 7) == 103 && mh_gb(b, o + 8) == 101 && mh_gb(b, o + 9) == 45 && mh_gb(b, o + 10) == 103 && mh_gb(b, o + 11) == 99 && mh_gb(b, o + 12) == 45 ? 1 : 0;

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
  let znl = mh_sb(b, 28768, 10) in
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


effect(mmap) fn ict_is_prefix(ib:int, o:int) -> int =
  mh_gb(ib, o + 0) == 45 && mh_gb(ib, o + 1) == 45 && mh_gb(ib, o + 2) == 105 && mh_gb(ib, o + 3) == 111 &&
  mh_gb(ib, o + 4) == 45 && mh_gb(ib, o + 5) == 99 && mh_gb(ib, o + 6) == 97 && mh_gb(ib, o + 7) == 99 &&
  mh_gb(ib, o + 8) == 104 && mh_gb(ib, o + 9) == 101 && mh_gb(ib, o + 10) == 45 ? 1 : 0;

effect(mmap) fn ict_copy_argv_step(ib:int, i:int) -> int =
  let aidx = mh_rd64(ib, 3336) in
  let dst = mh_rd64(ib, 3360) in
  let cur = mh_rd64(ib, 3376) in
  let done = mh_rd64(ib, 3368) in
  done != 0 ? ib : (
    let c = cli_argv_byte(aidx, cur) & 255 in
    c == 0 ? (let z1 = mh_sb(ib, dst + cur, 0) in let z2 = mh_wr64(ib, 3368, 1) in ib + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(ib, dst + cur, c) in let z2 = mh_wr64(ib, 3376, cur + 1) in ib + ((z1 + z2) & 0)));

effect(mmap) fn ict_copy_argv(ib:int, aidx:int, dst:int, max_len:int) -> int =
  let z0 = mh_wr64(ib, 3336, aidx) in
  let z1 = mh_wr64(ib, 3360, dst) in
  let z2 = mh_wr64(ib, 3368, 0) in
  let z3 = mh_wr64(ib, 3376, 0) in
  let z4 = iterate(ict_copy_argv_step, max_len, ib + ((z0 + z1 + z2 + z3) & 0)) in
  let len = mh_rd64(z4, 3376) in
  let z5 = mh_sb(z4, dst + len, 0) in
  len + (z5 & 0);

effect(mmap) fn ict_copy_cstr_step(ib:int, i:int) -> int =
  let src = mh_rd64(ib, 3352) in
  let dst = mh_rd64(ib, 3360) in
  let cur = mh_rd64(ib, 3376) in
  let done = mh_rd64(ib, 3368) in
  done != 0 ? ib : (
    let c = mh_gb(ib, src + cur) in
    c == 0 ? (let z1 = mh_sb(ib, dst + cur, 0) in let z2 = mh_wr64(ib, 3368, 1) in ib + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(ib, dst + cur, c) in let z2 = mh_wr64(ib, 3376, cur + 1) in ib + ((z1 + z2) & 0)));

effect(mmap) fn ict_copy_cstr(ib:int, src:int, dst:int, max_len:int) -> int =
  let z0 = mh_wr64(ib, 3352, src) in
  let z1 = mh_wr64(ib, 3360, dst) in
  let z2 = mh_wr64(ib, 3368, 0) in
  let z3 = mh_wr64(ib, 3376, 0) in
  let z4 = iterate(ict_copy_cstr_step, max_len, ib + ((z0 + z1 + z2 + z3) & 0)) in
  let len = mh_rd64(z4, 3376) in
  let z5 = mh_sb(z4, dst + len, 0) in
  len + (z5 & 0);

effect(mmap) fn ict_cat2(ib:int, a:int, c:int, dst:int) -> int =
  let la = ict_copy_cstr(ib, a, dst, 240) in
  let lc = ict_copy_cstr(ib, c, dst + la, 240) in
  la + lc;

effect(mmap) fn ict_cfg_defaults(ib:int) -> int =
  let z0 = mh_wr64(ib, 3104, 1) in
  let z1 = mh_wr64(ib, 3112, 50) in
  let z2 = mh_wr64(ib, 3120, 100) in
  let z3 = mh_wr64(ib, 3128, 150) in
  let z4 = mh_wr64(ib, 3136, 3500) in
  let z5 = mh_wr64(ib, 3144, 500) in
  let z6 = mh_wr64(ib, 3152, 2000) in
  let z7 = mh_wr64(ib, 3160, 3000) in
  let z8 = mh_wr64(ib, 3168, 750) in
  let z9 = mh_wr64(ib, 3176, 2000) in
  let z10 = mh_wr64(ib, 3184, 200) in
  let z11 = mh_wr64(ib, 3192, 1000) in
  let z12 = mh_wr64(ib, 3200, 2) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

effect(mmap) fn ict_match_step(ib:int, i:int) -> int =
  let ok = mh_rd64(ib, 3408) in
  ok == 0 ? ib : (
    let pos = mh_rd64(ib, 3352) in
    let koff = mh_rd64(ib, 3304) in
    mh_gb(ib, pos + i) == mh_gb(ib, koff + i) ? ib : (let z = mh_wr64(ib, 3408, 0) in ib + (z & 0)));

effect(mmap) fn ict_match_at(ib:int, pos:int, key_off:int, klen:int) -> int =
  let z0 = mh_wr64(ib, 3408, 1) in
  let z1 = mh_wr64(ib, 3304, key_off) in
  let z2 = mh_wr64(ib, 3352, pos) in
  let z3 = iterate(ict_match_step, klen, ib + ((z0 + z1 + z2) & 0)) in
  mh_rd64(z3, 3408);

effect(mmap) fn ict_parse_uint_step(ib:int, i:int) -> int =
  let done = mh_rd64(ib, 3368) in
  done != 0 ? ib : (
    let pos = mh_rd64(ib, 3208) in
    let lim = mh_rd64(ib, 3216) in
    pos >= lim ? (let z = mh_wr64(ib, 3368, 1) in ib + (z & 0)) : (
      let c = mh_gb(ib, pos) in
      c >= 48 && c <= 57 ? (
        let v = mh_rd64(ib, 3232) in
        let z1 = mh_wr64(ib, 3232, v * 10 + (c - 48)) in
        let z2 = mh_wr64(ib, 3208, pos + 1) in
        let z3 = mh_wr64(ib, 3416, 1) in
        ib + ((z1 + z2 + z3) & 0)
      ) : (let z = mh_wr64(ib, 3368, 1) in ib + (z & 0))));

effect(mmap) fn ict_parse_uint(ib:int, pos:int, lim:int) -> int =
  let z0 = mh_wr64(ib, 3208, pos) in
  let z1 = mh_wr64(ib, 3216, lim) in
  let z2 = mh_wr64(ib, 3232, 0) in
  let z3 = mh_wr64(ib, 3416, 0) in
  let z4 = mh_wr64(ib, 3368, 0) in
  let z5 = iterate(ict_parse_uint_step, 18, ib + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  mh_rd64(z5, 3416) == 1 ? mh_rd64(z5, 3232) : -1;

effect(mmap) fn ict_parse_centi(ib:int, pos:int, lim:int) -> int =
  let ipart = ict_parse_uint(ib, pos, lim) in
  ipart < 0 ? -1 : (
    let p1 = mh_rd64(ib, 3208) in
    p1 < lim && mh_gb(ib, p1) == 46 ? (
      let p2 = p1 + 1 in
      let d0 = (p2 < lim && mh_gb(ib, p2) >= 48 && mh_gb(ib, p2) <= 57) ? (mh_gb(ib, p2) - 48) : 0 in
      let d1 = (p2 + 1 < lim && mh_gb(ib, p2) >= 48 && mh_gb(ib, p2) <= 57 && mh_gb(ib, p2 + 1) >= 48 && mh_gb(ib, p2 + 1) <= 57) ? (mh_gb(ib, p2 + 1) - 48) : 0 in
      let d2 = (p2 + 2 < lim && mh_gb(ib, p2) >= 48 && mh_gb(ib, p2) <= 57 && mh_gb(ib, p2 + 1) >= 48 && mh_gb(ib, p2 + 1) <= 57 && mh_gb(ib, p2 + 2) >= 48 && mh_gb(ib, p2 + 2) <= 57) ? (mh_gb(ib, p2 + 2) - 48) : 0 in
      let frac = d0 * 10 + d1 + (d2 >= 5 ? 1 : 0) in
      ipart * 100 + frac
    ) : (ipart * 100));

effect(mmap) fn ict_skip_ws_step(ib:int, i:int) -> int =
  let pos = mh_rd64(ib, 3208) in
  let lim = mh_rd64(ib, 3216) in
  pos >= lim ? ib : (
    let c = mh_gb(ib, pos) in
    c == 32 || c == 9 ? (let z = mh_wr64(ib, 3208, pos + 1) in ib + (z & 0)) : ib);

effect(mmap) fn ict_skip_ws(ib:int, pos:int, lim:int) -> int =
  let z0 = mh_wr64(ib, 3208, pos) in
  let z1 = mh_wr64(ib, 3216, lim) in
  let z2 = iterate(ict_skip_ws_step, 64, ib + ((z0 + z1) & 0)) in
  mh_rd64(z2, 3208);

effect(mmap) fn ict_find_nl_step(ib:int, i:int) -> int =
  let done = mh_rd64(ib, 3368) in
  done != 0 ? ib : (
    let pos = mh_rd64(ib, 3208) in
    let lim = mh_rd64(ib, 3216) in
    pos >= lim ? (let z = mh_wr64(ib, 3368, 1) in ib + (z & 0)) : (
      mh_gb(ib, pos) == 10 ? (let z = mh_wr64(ib, 3368, 1) in ib + (z & 0)) :
                             (let z = mh_wr64(ib, 3208, pos + 1) in ib + (z & 0))));

effect(mmap) fn ict_find_nl(ib:int, pos:int, lim:int) -> int =
  let z0 = mh_wr64(ib, 3208, pos) in
  let z1 = mh_wr64(ib, 3216, lim) in
  let z2 = mh_wr64(ib, 3368, 0) in
  let z3 = iterate(ict_find_nl_step, 512, ib + ((z0 + z1 + z2) & 0)) in
  mh_rd64(z3, 3208);

effect(mmap) fn ict_policy_kv(ib:int, kstart:int, lend:int, key_off:int, slot:int, is_centi:int, is_bool:int) -> int =
  let klen = mh_cstr_len(ib, key_off, 64) in
  kstart + klen + 1 > lend ? 0 : (
    mh_gb(ib, kstart + klen) != 58 ? 0 : (
      ict_match_at(ib, kstart, key_off, klen) == 0 ? 0 : (
        let vpos = ict_skip_ws(ib, kstart + klen + 1, lend) in
        is_bool == 1 ? (
          ict_match_at(ib, vpos, 1344, 5) == 1 ? (let z = mh_wr64(ib, slot, 0) in 1 + (z & 0)) :
          ict_match_at(ib, vpos, 1280, 4) == 1 ? (let z = mh_wr64(ib, slot, 1) in 1 + (z & 0)) : 0
        ) : (
          let v = is_centi == 1 ? ict_parse_centi(ib, vpos, lend) : ict_parse_uint(ib, vpos, lend) in
          v >= 0 ? (let z = mh_wr64(ib, slot, v) in 1 + (z & 0)) : 0
        )
      )
    )
  );

effect(mmap) fn ict_policy_line_step(ib:int, i:int) -> int =
  let pos = mh_rd64(ib, 3392) in
  let lim = mh_rd64(ib, 3384) in
  pos >= lim ? ib : (
    let sec = mh_rd64(ib, 3296) in
    sec == 2 ? ib : (
      let nl = ict_find_nl(ib, pos, lim) in
      let next_pos = nl < lim ? nl + 1 : lim in
      let c0 = mh_gb(ib, pos) in
      let z_next = mh_wr64(ib, 3392, next_pos) in
      sec == 0 ? (
        nl - pos >= 15 && ict_match_at(ib, pos, 896, 15) == 1 ?
          (let z = mh_wr64(ib, 3296, 1) in ib + ((z + z_next) & 0)) :
          ib + (z_next & 0)
      ) : (
        c0 == 10 || c0 == 13 || c0 == 35 ? ib + (z_next & 0) : (
          c0 != 32 && c0 != 9 ? (let z = mh_wr64(ib, 3296, 2) in ib + ((z + z_next) & 0)) : (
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

effect(mmap) fn ict_parse_policy(ib:int, base:int, plen:int) -> int =
  let zd = ict_cfg_defaults(ib) in
  let z0 = mh_wr64(ib, 3392, base) in
  let z1 = mh_wr64(ib, 3384, base + plen) in
  let z2 = mh_wr64(ib, 3296, 0) in
  let z3 = iterate(ict_policy_line_step, 1500, ib + ((zd + z0 + z1 + z2) & 0)) in
  let cache = mh_rd64(z3, 3112) in
  let bal = mh_rd64(z3, 3120) in
  let rec = mh_rd64(z3, 3128) in
  cache >= 10 && cache <= bal && bal <= rec && rec <= 1000 ? 0 : 2;

effect(mmap) fn ict_meminfo_line_step(ib:int, i:int) -> int =
  let pos = mh_rd64(ib, 3392) in
  let lim = mh_rd64(ib, 3384) in
  pos >= lim ? ib : (
    let nl = ict_find_nl(ib, pos, lim) in
    let z_next = mh_wr64(ib, 3392, nl < lim ? nl + 1 : lim) in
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

effect(mmap) fn ict_parse_mem_avail_centi(ib:int, base:int, mlen:int) -> int =
  let z0 = mh_wr64(ib, 3392, base) in
  let z1 = mh_wr64(ib, 3384, base + mlen) in
  let z2 = mh_wr64(ib, 3280, 0) in
  let z3 = mh_wr64(ib, 3288, 0) in
  let z4 = iterate(ict_meminfo_line_step, 256, ib + ((z0 + z1 + z2 + z3) & 0)) in
  let tot = mh_rd64(z4, 3280) in
  let avl = mh_rd64(z4, 3288) in
  tot <= 0 ? 0 : (avl * 10000 + tot / 2) / tot;

effect(mmap) fn ict_psi_find_avg_step(ib:int, i:int) -> int =
  let found = mh_rd64(ib, 3224) in
  found != 0 ? ib : (
    let pos = mh_rd64(ib, 3248) in
    let lim = mh_rd64(ib, 3400) in
    pos + 6 > lim ? ib : (
      ict_match_at(ib, pos, 1984, 6) == 1 ? (
        let v = ict_parse_centi(ib, pos + 6, lim) in
        let z1 = v >= 0 ? mh_wr64(ib, 3232, v) : 0 in
        let z2 = mh_wr64(ib, 3224, 1) in
        ib + ((z1 + z2) & 0)
      ) : (let z = mh_wr64(ib, 3248, pos + 1) in ib + (z & 0))
    )
  );

effect(mmap) fn ict_psi_line_step(ib:int, i:int) -> int =
  let found = mh_rd64(ib, 3224) in
  found != 0 ? ib : (
    let pos = mh_rd64(ib, 3392) in
    let lim = mh_rd64(ib, 3384) in
    pos >= lim ? ib : (
      let nl = ict_find_nl(ib, pos, lim) in
      let koff = mh_rd64(ib, 3424) in
      let z_next = mh_wr64(ib, 3392, nl < lim ? nl + 1 : lim) in
      nl - pos >= 5 && ict_match_at(ib, pos, koff, 5) == 1 ? (
        let z_p = mh_wr64(ib, 3248, pos + 5) in
        let z_l = mh_wr64(ib, 3400, nl) in
        let z_s = iterate(ict_psi_find_avg_step, 128, ib + ((z_p + z_l) & 0)) in
        z_s + (z_next & 0)
      ) : ib + (z_next & 0)
    )
  );

effect(mmap) fn ict_parse_psi_centi(ib:int, base:int, plen:int, line_koff:int) -> int =
  plen <= 0 ? 10000 : (
    let z0 = mh_wr64(ib, 3392, base) in
    let z1 = mh_wr64(ib, 3384, base + plen) in
    let z2 = mh_wr64(ib, 3224, 0) in
    let z3 = mh_wr64(ib, 3232, 10000) in
    let z4 = mh_wr64(ib, 3424, line_koff) in
    let z5 = iterate(ict_psi_line_step, 16, ib + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    mh_rd64(z5, 3232)
  );

effect(mmap) fn ict_json_find_key_step(ib:int, i:int) -> int =
  let found = mh_rd64(ib, 3224) in
  found != 0 ? ib : (
    let pos = mh_rd64(ib, 3248) in
    let lim = mh_rd64(ib, 3400) in
    let klen = mh_rd64(ib, 3312) in
    let koff = mh_rd64(ib, 3424) in
    pos + klen + 1 > lim ? ib : (
      ict_match_at(ib, pos, koff, klen) == 1 ? (
        let p1 = ict_skip_ws(ib, pos + klen, lim) in
        p1 < lim && mh_gb(ib, p1) == 58 ? (
          let p2 = ict_skip_ws(ib, p1 + 1, lim) in
          let v = ict_parse_uint(ib, p2, lim) in
          v >= 0 ? (let z1 = mh_wr64(ib, 3232, v) in let z2 = mh_wr64(ib, 3224, 1) in ib + ((z1 + z2) & 0)) :
                   (let z = mh_wr64(ib, 3248, pos + 1) in ib + (z & 0))
        ) : (let z = mh_wr64(ib, 3248, pos + 1) in ib + (z & 0))
      ) : (let z = mh_wr64(ib, 3248, pos + 1) in ib + (z & 0))
    )
  );

effect(mmap) fn ict_json_get_uint(ib:int, base:int, slen:int, koff:int) -> int =
  slen <= 0 ? -1 : (
    let klen = mh_cstr_len(ib, koff, 64) in
    let z0 = mh_wr64(ib, 3248, base) in
    let z1 = mh_wr64(ib, 3400, base + slen) in
    let z2 = mh_wr64(ib, 3424, koff) in
    let z3 = mh_wr64(ib, 3312, klen) in
    let z4 = mh_wr64(ib, 3224, 0) in
    let z5 = mh_wr64(ib, 3232, -1) in
    let z6 = iterate(ict_json_find_key_step, 1024, ib + ((z0 + z1 + z2 + z3 + z4 + z5) & 0)) in
    mh_rd64(z6, 3224) == 1 ? mh_rd64(z6, 3232) : -1
  );

effect(mmap) fn ict_choose(ib:int, current:int, streak:int, avail_c:int, mem_full_c:int, io_some_c:int) -> int =
  let cache = mh_rd64(ib, 3112) in
  let bal = mh_rd64(ib, 3120) in
  let rec = mh_rd64(ib, 3128) in
  !(cache >= 10 && cache <= bal && bal <= rec && rec <= 1000) ? 2 : (
    let reclaim_now =
      (mem_full_c >= mh_rd64(ib, 3192)) ||
      (avail_c <= mh_rd64(ib, 3176) && mem_full_c >= mh_rd64(ib, 3184)) ? 1 : 0 in
    let cache_cand =
      (avail_c >= mh_rd64(ib, 3136) && mem_full_c <= mh_rd64(ib, 3144) && io_some_c >= mh_rd64(ib, 3152)) ? 1 : 0 in
    let cache_hold =
      (current == cache && avail_c >= mh_rd64(ib, 3160) && mem_full_c <= mh_rd64(ib, 3168)) ? 1 : 0 in
    let need_raw = mh_rd64(ib, 3200) in
    let need = need_raw < 1 ? 1 : need_raw in
    reclaim_now == 1 ? (
      let z0 = mh_wr64(ib, 3256, rec) in
      let z1 = mh_wr64(ib, 3264, 0) in
      let z2 = mh_wr64(ib, 3272, 4) in
      (z0 + z1 + z2) & 0
    ) : (
      cache_cand == 1 ? (
        let ns = streak + 1 in
        ns >= need ? (
          let z0 = mh_wr64(ib, 3256, cache) in
          let z1 = mh_wr64(ib, 3264, ns) in
          let z2 = mh_wr64(ib, 3272, 0) in
          (z0 + z1 + z2) & 0
        ) : (
          let keep = (current == cache || current == bal || current == rec) ? current : bal in
          let z0 = mh_wr64(ib, 3256, keep) in
          let z1 = mh_wr64(ib, 3264, ns) in
          let z2 = mh_wr64(ib, 3272, 1) in
          (z0 + z1 + z2) & 0
        )
      ) : (
        cache_hold == 1 ? (
          let z0 = mh_wr64(ib, 3256, cache) in
          let z1 = mh_wr64(ib, 3264, 0) in
          let z2 = mh_wr64(ib, 3272, 2) in
          (z0 + z1 + z2) & 0
        ) : (
          let z0 = mh_wr64(ib, 3256, bal) in
          let z1 = mh_wr64(ib, 3264, 0) in
          let z2 = mh_wr64(ib, 3272, 3) in
          (z0 + z1 + z2) & 0
        )
      )
    )
  );

effect(mmap) fn ict_out_cstr(ib:int, src:int) -> int =
  let p = mh_rd64(ib, 3240) in
  let n = ict_copy_cstr(ib, src, 102400 + p, 256) in
  mh_wr64(ib, 3240, p + n);

effect(mmap) fn ict_out_ch(ib:int, ch:int) -> int =
  let p = mh_rd64(ib, 3240) in
  let z = mh_sb(ib, 102400 + p, ch) in
  mh_wr64(ib, 3240, p + 1 + (z & 0));

effect(mmap) fn ict_out_uint_step(ib:int, i:int) -> int =
  let d = mh_rd64(ib, 3328) in
  d <= 0 ? ib : (
    let v = mh_rd64(ib, 3232) in
    let dig = v / d in
    let z0 = mh_wr64(ib, 3232, v - dig * d) in
    let z1 = mh_wr64(ib, 3328, d / 10) in
    let started = mh_rd64(ib, 3224) in
    dig > 0 || started == 1 || d == 1 ? (
      let z2 = mh_wr64(ib, 3224, 1) in
      let z3 = ict_out_ch(ib, 48 + dig) in
      ib + ((z0 + z1 + z2 + z3) & 0)
    ) : ib + ((z0 + z1) & 0)
  );

effect(mmap) fn ict_out_uint(ib:int, v:int) -> int =
  let z0 = mh_wr64(ib, 3232, v < 0 ? 0 : v) in
  let z1 = mh_wr64(ib, 3328, 1000000000) in
  let z2 = mh_wr64(ib, 3224, 0) in
  let z3 = iterate(ict_out_uint_step, 10, ib + ((z0 + z1 + z2) & 0)) in
  z3 & 0;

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

effect(mmap) fn ict_build_json(ib:int, changed:int, desired:int, streak:int, reason_id:int, avail_c:int, mem_full_c:int, io_some_c:int) -> int =
  let z_rst = mh_wr64(ib, 3240, 0) in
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
  let z11 = ict_out_uint(ib, mh_rd64(ib, 3120)) in
  let z12 = ict_out_cstr(ib, 5440) in
  let z13 = ict_out_uint(ib, mh_rd64(ib, 3112)) in
  let z14 = ict_out_cstr(ib, 5504) in
  let z15 = ict_out_uint(ib, mh_rd64(ib, 3128)) in
  let z16 = ict_out_cstr(ib, 5568) in
  let z17 = ict_out_cstr(ib, r_off) in
  let z18 = ict_out_cstr(ib, 5632) in
  let z19 = ict_out_uint(ib, desired) in
  let z20 = ict_out_cstr(ib, 5696) in
  mh_rd64(ib, 3240) + ((z_rst + z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20) & 0);

effect(mmap, openat, read, close) fn ict_read_file(ib:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, ib + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let nr = sys_read(fd, ib + dst_off, max_len - 1) in
    let zc = sys_close(fd) in
    nr < 0 ? -1 : (let zz = mh_sb(ib, dst_off + nr, 0) in nr + ((zc + zz) & 0)));

effect(mmap, openat, write, close) fn ict_write_atomic(ib:int, path_off:int, data_off:int, data_len:int) -> int =
  let tl = ict_cat2(ib, path_off, 1664, 106496) in
  let fd = sys_openat(-100, ib + 106496, 577, 420) in
  fd < 0 ? -1 : (
    let nw = sys_write(fd, ib + data_off, data_len) in
    let zc = sys_close(fd) in
    nw != data_len ? -1 : (
      let rr = sys_rename(ib + 106496, ib + path_off) in
      rr < 0 ? -1 : 0 + ((tl + zc) & 0)
    )
  );

effect(mmap, openat, write, close) fn ict_write_vfs(ib:int, path_off:int, val:int) -> int =
  let z_rst = mh_wr64(ib, 3240, 0) in
  let z0 = ict_out_uint(ib, val) in
  let z1 = ict_out_ch(ib, 10) in
  let n = mh_rd64(ib, 3240) in
  let fd = sys_openat(-100, ib + path_off, 577, 420) in
  fd < 0 ? -1 : (
    let nw = sys_write(fd, ib + 102400, n) in
    let zc = sys_close(fd) in
    nw == n ? 0 + ((z_rst + z0 + z1 + zc) & 0) : -1
  );

effect(mmap) fn ict_err64(ib:int) -> int =
  let el = mh_cstr_len(ib, 1408, 64) in
  let w = sys_write(2, ib + 1408, el) in
  64 + (w & 0);

effect(mmap) fn ict_parse_cli_step(ib:int, i:int) -> int =
  let bad = mh_rd64(ib, 3344) in
  bad != 0 ? ib : (
    let aidx = mh_rd64(ib, 3336) in
    let argc = cli_argc() in
    aidx >= argc ? ib : (
      let alen = ict_copy_argv(ib, aidx, 2816, 240) in
      alen <= 0 || alen >= 239 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) : (
        mh_cstr_eq(ib, 2816, 128, 64) == 1 ? (
          mh_rd64(ib, 3072) == 1 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) :
          (let z1 = mh_wr64(ib, 3072, 1) in let z2 = mh_wr64(ib, 3336, aidx + 1) in ib + ((z1 + z2) & 0))
        ) : (
          mh_cstr_eq(ib, 2816, 192, 64) == 1 ? (
            mh_rd64(ib, 3080) == 1 || aidx + 1 >= argc ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) : (
              let vl = ict_copy_argv(ib, aidx + 1, 2048, 240) in
              vl <= 0 || vl >= 239 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) :
              (let z1 = mh_wr64(ib, 3080, 1) in let z2 = mh_wr64(ib, 3336, aidx + 2) in ib + ((z1 + z2) & 0))
            )
          ) : (
            mh_cstr_eq(ib, 2816, 256, 64) == 1 ? (
              mh_rd64(ib, 3088) == 1 || aidx + 1 >= argc ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) : (
                let vl = ict_copy_argv(ib, aidx + 1, 2304, 240) in
                vl <= 0 || vl >= 239 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) :
                (let z1 = mh_wr64(ib, 3088, 1) in let z2 = mh_wr64(ib, 3336, aidx + 2) in ib + ((z1 + z2) & 0))
              )
            ) : (
              mh_cstr_eq(ib, 2816, 320, 64) == 1 ? (
                mh_rd64(ib, 3096) == 1 || aidx + 1 >= argc ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) : (
                  let vl = ict_copy_argv(ib, aidx + 1, 2560, 240) in
                  vl <= 0 || vl >= 239 ? (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0)) :
                  (let z1 = mh_wr64(ib, 3096, 1) in let z2 = mh_wr64(ib, 3336, aidx + 2) in ib + ((z1 + z2) & 0))
                )
              ) : (let z = mh_wr64(ib, 3344, 1) in ib + (z & 0))
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, write, close) fn ict_execute_core(ib:int) -> int =
  let has_cpd = mh_rd64(ib, 3080) in
  let has_pol = mh_rd64(ib, 3088) in
  let has_sout = mh_rd64(ib, 3096) in
  let dry = mh_rd64(ib, 3072) in
  let proc_off = has_cpd == 1 ? 2048 : 576 in
  let pol_off = has_pol == 1 ? 2304 : 384 in
  let stt_off = has_sout == 1 ? 2560 : 448 in
  let plen = ict_read_file(ib, pol_off, 8192, 65536) in
  plen <= 0 ? 2 : (
    let prc = ict_parse_policy(ib, 8192, plen) in
    prc != 0 ? prc : (
      mh_rd64(ib, 3104) == 0 ? 0 : (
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
                let desired = mh_rd64(ib, 3256) in
                let new_streak = mh_rd64(ib, 3264) in
                let reason_id = mh_rd64(ib, 3272) in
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

effect(mmap, openat, read, write, close) fn ict_run(ib:int) -> int =
  let z0 = mh_wr64(ib, 3072, 0) in
  let z1 = mh_wr64(ib, 3080, 0) in
  let z2 = mh_wr64(ib, 3088, 0) in
  let z3 = mh_wr64(ib, 3096, 0) in
  let z4 = mh_wr64(ib, 3336, 2) in
  let z5 = mh_wr64(ib, 3344, 0) in
  let z6 = iterate(ict_parse_cli_step, 16, ib + ((z0 + z1 + z2 + z3 + z4 + z5) & 0)) in
  mh_rd64(z6, 3344) != 0 ? ict_err64(z6) : (
    let ro_mode = (mh_rd64(z6, 3072) == 1 || mh_rd64(z6, 3080) == 1) ? 1 : 0 in
    ro_mode == 1 ? ict_execute_core(z6) : (
      let lfd = sys_openat(-100, z6 + 512, 66, 420) in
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

effect(mmap, write) fn ict_selftest(ib:int) -> int =
  let zd = ict_cfg_defaults(ib) in
  let r1 = ict_choose(ib, 100, 0, 5000, 0, 500) in
  let ok1 = (r1 == 0 && mh_rd64(ib, 3256) == 100 && mh_rd64(ib, 3264) == 0 && mh_rd64(ib, 3272) == 3) ? 1 : 0 in
  let r2 = ict_choose(ib, 100, 0, 5000, 100, 2500) in
  let ok2 = (r2 == 0 && mh_rd64(ib, 3256) == 100 && mh_rd64(ib, 3264) == 1 && mh_rd64(ib, 3272) == 1) ? 1 : 0 in
  let r3 = ict_choose(ib, 100, 1, 5000, 100, 2500) in
  let ok3 = (r3 == 0 && mh_rd64(ib, 3256) == 50 && mh_rd64(ib, 3264) == 2 && mh_rd64(ib, 3272) == 0) ? 1 : 0 in
  let r4 = ict_choose(ib, 50, 0, 3200, 600, 500) in
  let ok4 = (r4 == 0 && mh_rd64(ib, 3256) == 50 && mh_rd64(ib, 3264) == 0 && mh_rd64(ib, 3272) == 2) ? 1 : 0 in
  let r5 = ict_choose(ib, 50, 2, 6000, 1000, 3000) in
  let ok5 = (r5 == 0 && mh_rd64(ib, 3256) == 150 && mh_rd64(ib, 3264) == 0 && mh_rd64(ib, 3272) == 4) ? 1 : 0 in
  let r6 = ict_choose(ib, 100, 0, 1900, 250, 0) in
  let ok6 = (r6 == 0 && mh_rd64(ib, 3256) == 150 && mh_rd64(ib, 3264) == 0 && mh_rd64(ib, 3272) == 4) ? 1 : 0 in
  let zb = mh_wr64(ib, 3112, 200) in
  let r7 = ict_choose(ib, 100, 0, 5000, 0, 0) in
  let ok7 = r7 == 2 ? 1 : 0 in
  let zr = ict_cfg_defaults(ib) in
  let zs0 = mh_sb(ib, 6144, 55) in
  let zs1 = mh_sb(ib, 6145, 46) in
  let zs2 = mh_sb(ib, 6146, 53) in
  let zs3 = mh_sb(ib, 6147, 52) in
  let zs4 = mh_sb(ib, 6148, 54) in
  let zs5 = mh_sb(ib, 6149, 0) in
  let ok8 = ict_parse_centi(ib, 6144, 6149) == 755 ? 1 : 0 in
  let ok = ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 in
  ok == 8 ? (
    let l = mh_cstr_len(ib, 1472, 64) in
    let w = sys_write(1, ib + 1472, l) in
    0 + ((zd + zb + zr + zs0 + zs1 + zs2 + zs3 + zs4 + zs5 + w) & 0)
  ) : (
    let l1 = mh_cstr_len(ib, 1536, 64) in
    let w1 = sys_write(1, ib + 1536, l1) in
    let z_rst = mh_wr64(ib, 3240, 0) in
    let z_u = ict_out_uint(ib, ok) in
    let w2 = sys_write(1, ib + 102400, mh_rd64(ib, 3240)) in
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


effect(mmap) fn mps_is_prefix(ib:int, o:int) -> int =
  mh_gb(ib, o + 0) == 45 && mh_gb(ib, o + 1) == 45 && mh_gb(ib, o + 2) == 109 && mh_gb(ib, o + 3) == 121 &&
  mh_gb(ib, o + 4) == 118 && mh_gb(ib, o + 5) == 112 && mh_gb(ib, o + 6) == 110 && mh_gb(ib, o + 7) == 45 &&
  mh_gb(ib, o + 8) == 112 && mh_gb(ib, o + 9) == 101 && mh_gb(ib, o + 10) == 110 && mh_gb(ib, o + 11) == 100 &&
  mh_gb(ib, o + 12) == 105 && mh_gb(ib, o + 13) == 110 && mh_gb(ib, o + 14) == 103 && mh_gb(ib, o + 15) == 45 ? 1 : 0;

effect(mmap) fn mps_is_dot(ib:int, name_off:int) -> int =
  let c0 = mh_gb(ib, name_off) in
  let c1 = mh_gb(ib, name_off + 1) in
  let c2 = mh_gb(ib, name_off + 2) in
  (c0 == 46 && c1 == 0) || (c0 == 46 && c1 == 46 && c2 == 0) ? 1 : 0;

effect(mmap) fn mps_classify_status(ib:int, s_off:int, slen:int) -> int =
  slen <= 0 ? 0 : (
    let p0 = ict_skip_ws(ib, s_off, s_off + slen) in
    let lim = s_off + slen in
    lim - p0 >= 14 && ict_match_at(ib, p0, 108544, 14) == 1 && (p0 + 14 == lim || mh_gb(ib, p0 + 14) == 10 || mh_gb(ib, p0 + 14) == 13 || mh_gb(ib, p0 + 14) == 32) ? 1 : (
      lim - p0 >= 16 && ict_match_at(ib, p0, 108608, 16) == 1 && (p0 + 16 == lim || mh_gb(ib, p0 + 16) == 10 || mh_gb(ib, p0 + 16) == 13 || mh_gb(ib, p0 + 16) == 32) ? 2 : 0
    )
  );


effect(mmap) fn mps_is_root_path(ib:int, off:int) -> int =
  mh_gb(ib, off) == 47 && mh_gb(ib, off + 1) == 0 ? 1 : 0;

effect(mmap) fn mps_trim_nl_step(ib:int, i:int) -> int =
  let l = mh_rd64(ib, 111312) in
  l <= 0 ? ib : (
    let c = mh_gb(ib, 128640 + l - 1) in
    c == 10 || c == 13 || c == 32 ? (let z1 = mh_sb(ib, 128640 + l - 1, 0) in let z2 = mh_wr64(ib, 111312, l - 1) in ib + ((z1 + z2) & 0)) : ib);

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

effect(mmap) fn vb_match_step(vb:int, i:int) -> int =
  mh_rd64(vb, 10672) == 0 ? vb : (
    let pos = mh_rd64(vb, 10680) in
    let koff = mh_rd64(vb, 10576) in
    mh_gb(vb, pos + i) == mh_gb(vb, koff + i) ? vb : (let z = mh_wr64(vb, 10672, 0) in vb + (z & 0)));

effect(mmap) fn vb_match(vb:int, pos:int, koff:int, klen:int) -> int =
  let z0 = mh_wr64(vb, 10672, 1) in
  let z1 = mh_wr64(vb, 10680, pos) in
  let z2 = mh_wr64(vb, 10576, koff) in
  let z3 = iterate(vb_match_step, klen, vb + ((z0 + z1 + z2) & 0)) in
  mh_rd64(z3, 10672);

effect(mmap) fn vb_skip_ws_step(vb:int, i:int) -> int =
  let p = mh_rd64(vb, 10600) in
  let lim = mh_rd64(vb, 10568) in
  p >= lim ? vb : (
    let c = mh_gb(vb, p) in
    c == 32 || c == 9 || c == 10 || c == 13 ? (let z = mh_wr64(vb, 10600, p + 1) in vb + (z & 0)) : vb);

effect(mmap) fn vb_skip_ws(vb:int, pos:int, lim:int) -> int =
  let z0 = mh_wr64(vb, 10600, pos) in
  let z1 = mh_wr64(vb, 10568, lim) in
  let z2 = iterate(vb_skip_ws_step, 128, vb + ((z0 + z1) & 0)) in
  mh_rd64(z2, 10600);

effect(mmap) fn vb_find_key_step(vb:int, i:int) -> int =
  mh_rd64(vb, 10592) != 0 ? vb : (
    let p = mh_rd64(vb, 10560) in
    let lim = mh_rd64(vb, 10568) in
    let klen = mh_rd64(vb, 10584) in
    let koff = mh_rd64(vb, 10576) in
    p + klen + 1 > lim ? vb : (
      vb_match(vb, p, koff, klen) == 1 ? (
        let p1 = vb_skip_ws(vb, p + klen, lim) in
        p1 < lim && mh_gb(vb, p1) == 58 ? (
          let p2 = vb_skip_ws(vb, p1 + 1, lim) in
          let z1 = mh_wr64(vb, 10600, p2) in
          let z2 = mh_wr64(vb, 10592, 1) in
          vb + ((z1 + z2) & 0)
        ) : (let z = mh_wr64(vb, 10560, p + 1) in vb + (z & 0))
      ) : (let z = mh_wr64(vb, 10560, p + 1) in vb + (z & 0))
    )
  );

effect(mmap) fn vb_find_key(vb:int, start:int, lim:int, koff:int, klen:int) -> int =
  let z0 = mh_wr64(vb, 10560, start) in
  let z1 = mh_wr64(vb, 10568, lim) in
  let z2 = mh_wr64(vb, 10576, koff) in
  let z3 = mh_wr64(vb, 10584, klen) in
  let z4 = mh_wr64(vb, 10592, 0) in
  let z5 = iterate(vb_find_key_step, 4096, vb + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  mh_rd64(z5, 10592) == 1 ? mh_rd64(z5, 10600) : -1;

effect(mmap) fn vb_copy_str_step(vb:int, i:int) -> int =
  mh_rd64(vb, 10624) != 0 ? vb : (
    let p = mh_rd64(vb, 10600) in
    let lim = mh_rd64(vb, 10568) in
    let dst = mh_rd64(vb, 10616) in
    let n = mh_rd64(vb, 10608) in
    p >= lim ? (let z = mh_wr64(vb, 10624, 1) in vb + (z & 0)) : (
      let c = mh_gb(vb, p) in
      c == 34 ? (let z = mh_wr64(vb, 10624, 1) in vb + (z & 0)) : (
        let z1 = mh_sb(vb, dst + n, c) in
        let z2 = mh_wr64(vb, 10608, n + 1) in
        let z3 = mh_wr64(vb, 10600, p + 1) in
        vb + ((z1 + z2 + z3) & 0)
      )
    )
  );

effect(mmap) fn vb_get_str(vb:int, start:int, lim:int, koff:int, klen:int, dst:int) -> int =
  let vp = vb_find_key(vb, start, lim, koff, klen) in
  vp < 0 || vp >= lim || mh_gb(vb, vp) != 34 ? -1 : (
    let z0 = mh_wr64(vb, 10600, vp + 1) in
    let z1 = mh_wr64(vb, 10568, lim) in
    let z2 = mh_wr64(vb, 10616, dst) in
    let z3 = mh_wr64(vb, 10608, 0) in
    let z4 = mh_wr64(vb, 10624, 0) in
    let z5 = iterate(vb_copy_str_step, 480, vb + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    let n = mh_rd64(z5, 10608) in
    let z6 = mh_sb(z5, dst + n, 0) in
    mh_rd64(z5, 10624) == 1 && n > 0 ? n + (z6 & 0) : -1
  );

effect(mmap) fn vb_parse_uint_step(vb:int, i:int) -> int =
  mh_rd64(vb, 10624) != 0 ? vb : (
    let p = mh_rd64(vb, 10600) in
    let lim = mh_rd64(vb, 10568) in
    p >= lim ? (let z = mh_wr64(vb, 10624, 1) in vb + (z & 0)) : (
      let c = mh_gb(vb, p) in
      c >= 48 && c <= 57 ? (
        let z1 = mh_wr64(vb, 10648, mh_rd64(vb, 10648) * 10 + (c - 48)) in
        let z2 = mh_wr64(vb, 10600, p + 1) in
        let z3 = mh_wr64(vb, 10656, 1) in
        vb + ((z1 + z2 + z3) & 0)
      ) : (let z = mh_wr64(vb, 10624, 1) in vb + (z & 0))
    )
  );

effect(mmap) fn vb_get_uint(vb:int, start:int, lim:int, koff:int, klen:int) -> int =
  let vp = vb_find_key(vb, start, lim, koff, klen) in
  vp < 0 || vp >= lim ? -1 : (
    let z0 = mh_wr64(vb, 10600, vp) in
    let z1 = mh_wr64(vb, 10568, lim) in
    let z2 = mh_wr64(vb, 10648, 0) in
    let z3 = mh_wr64(vb, 10656, 0) in
    let z4 = mh_wr64(vb, 10624, 0) in
    let z5 = iterate(vb_parse_uint_step, 20, vb + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    mh_rd64(z5, 10656) == 1 ? mh_rd64(z5, 10648) : -1
  );

effect(mmap) fn vb_find_close_step(vb:int, i:int) -> int =
  mh_rd64(vb, 10592) != 0 ? vb : (
    let p = mh_rd64(vb, 10560) in
    let lim = mh_rd64(vb, 10568) in
    p >= lim ? vb : (
      let c = mh_gb(vb, p) in
      c == 125 ? (
        let z1 = mh_wr64(vb, 10528, p) in
        let z2 = mh_wr64(vb, 10592, 1) in
        vb + ((z1 + z2) & 0)
      ) : (let z = mh_wr64(vb, 10560, p + 1) in vb + (z & 0))
    )
  );

effect(mmap) fn vb_copy_batch_step(vb:int, i:int) -> int =
  mh_rd64(vb, 10624) != 0 ? vb : (
    let src = mh_rd64(vb, 10680) in
    let dst = mh_rd64(vb, 10616) in
    let n = mh_rd64(vb, 10608) in
    let c = mh_gb(vb, src + n) in
    c == 0 ? (let z1 = mh_sb(vb, dst + n, 0) in let z2 = mh_wr64(vb, 10624, 1) in vb + ((z1 + z2) & 0)) :
             (let z1 = mh_sb(vb, dst + n, c) in let z2 = mh_wr64(vb, 10608, n + 1) in vb + ((z1 + z2) & 0)));

effect(mmap) fn vb_copy_from_ib(vb:int, ib:int, ib_off:int, vb_dst:int, max_len:int) -> int =
  let z0 = mh_wr64(vb, 10680, ib + ib_off - vb) in
  let z1 = mh_wr64(vb, 10616, vb_dst) in
  let z2 = mh_wr64(vb, 10608, 0) in
  let z3 = mh_wr64(vb, 10624, 0) in
  let z4 = iterate(vb_copy_batch_step, max_len, vb + ((z0 + z1 + z2 + z3) & 0)) in
  mh_rd64(z4, 10608);

effect(mmap) fn vb_copy_local(vb:int, src:int, dst:int, max_len:int) -> int =
  let z0 = mh_wr64(vb, 10680, src) in
  let z1 = mh_wr64(vb, 10616, dst) in
  let z2 = mh_wr64(vb, 10608, 0) in
  let z3 = mh_wr64(vb, 10624, 0) in
  let z4 = iterate(vb_copy_batch_step, max_len, vb + ((z0 + z1 + z2 + z3) & 0)) in
  mh_rd64(z4, 10608);

effect(mmap, lstat) fn vb_verify_entry(vb:int, obj_s:int, obj_e:int) -> int =
  let slen = vb_get_str(vb, obj_s, obj_e, 8256, 6, 8448) in
  let rlen = vb_get_str(vb, obj_s, obj_e, 8320, 11, 8960) in
  let exp = vb_get_uint(vb, obj_s, obj_e, 8384, 7) in
  slen <= 0 || rlen <= 0 || exp <= 0 ? 0 : (
    let blen = mh_rd64(vb, 10640) in
    let l0 = vb_copy_local(vb, 10752, 9472, 240) in
    let zsl = mh_sb(vb, 9472 + l0, 47) in
    let l1 = vb_copy_local(vb, 8960, 9472 + l0 + 1, 240) in
    let lr1 = sys_lstat(vb + 8448, vb + 9984) in
    let lr2 = sys_lstat(vb + 9472, vb + 10240) in
    lr1 != 0 || lr2 != 0 ? 0 + ((blen + zsl + l1) & 0) : (
      let s_dev = mh_rd64(vb, 9984) in
      let s_ino = mh_rd64(vb, 9992) in
      let s_sz = mh_rd64(vb, 10032) in
      let l_dev = mh_rd64(vb, 10240) in
      let l_ino = mh_rd64(vb, 10248) in
      let l_sz = mh_rd64(vb, 10288) in
      (s_dev == l_dev && s_ino == l_ino && s_sz == l_sz && s_sz == exp) ? 1 + ((blen + zsl + l1) & 0) : 0 + ((blen + zsl + l1) & 0)
    )
  );

effect(mmap, lstat) fn vb_entry_loop_step(vb:int, i:int) -> int =
  mh_rd64(vb, 10536) == 0 ? vb : (
    let p = mh_rd64(vb, 10504) in
    let lim = mh_rd64(vb, 10512) in
    p >= lim ? vb : (
      let p1 = vb_skip_ws(vb, p, lim) in
      p1 >= lim || mh_gb(vb, p1) == 93 ? (let z = mh_wr64(vb, 10504, lim) in vb + (z & 0)) : (
        mh_gb(vb, p1) == 44 ? (let z = mh_wr64(vb, 10504, p1 + 1) in vb + (z & 0)) : (
          mh_gb(vb, p1) != 123 ? (let z = mh_wr64(vb, 10536, 0) in vb + (z & 0)) : (
            let z0 = mh_wr64(vb, 10560, p1 + 1) in
            let z1 = mh_wr64(vb, 10568, lim) in
            let z2 = mh_wr64(vb, 10592, 0) in
            let z3 = iterate(vb_find_close_step, 1024, vb + ((z0 + z1 + z2) & 0)) in
            mh_rd64(z3, 10592) == 0 ? (let z = mh_wr64(z3, 10536, 0) in z3 + (z & 0)) : (
              let obj_e = mh_rd64(z3, 10528) in
              let ok = vb_verify_entry(z3, p1 + 1, obj_e) in
              ok == 0 ? (let z = mh_wr64(z3, 10536, 0) in z3 + (z & 0)) : (
                let zc = mh_wr64(z3, 10544, mh_rd64(z3, 10544) + 1) in
                let zn = mh_wr64(z3, 10504, obj_e + 1) in
                z3 + ((zc + zn) & 0)
              )
            )
          )
        )
      )
    )
  );

effect(mmap, openat, read, close, lstat) fn mps_verify_batch(ib:int, blen:int) -> int =
  let vb = sys_mmap_rw(16384) in
  let k0 = mps_k_entries(vb, 8192) in
  let k1 = mps_k_path(vb, 8256) in
  let k2 = mps_k_brel(vb, 8320) in
  let k3 = mps_k_bytes(vb, 8384) in
  let zbl = vb_copy_from_ib(vb, ib, 128640, 10752, 240) in
  let z_bnul = mh_sb(vb, 10752 + blen, 0) in
  let z_bl = mh_wr64(vb, 10640, blen + (z_bnul & 0)) in
  let fd = sys_openat(-100, ib + 128640, 131072, 0) in
  fd < 0 ? 0 + ((k0 + k1 + k2 + k3 + zbl + z_bl) & 0) : (
    let mlen = sys_read(fd, vb, 8191) in
    let zc = sys_close(fd) in
    mlen <= 0 ? 0 + ((k0 + k1 + k2 + k3 + zbl + z_bl + zc) & 0) : (
      let zn = mh_sb(vb, mlen, 0) in
      let ep = vb_find_key(vb, 0, mlen, 8192, 9) in
      ep < 0 || ep >= mlen || mh_gb(vb, ep) != 91 ? 0 + ((k0 + k1 + k2 + k3 + zbl + z_bl + zc + zn) & 0) : (
        let z0 = mh_wr64(vb, 10504, ep + 1) in
        let z1 = mh_wr64(vb, 10512, mlen) in
        let z2 = mh_wr64(vb, 10536, 1) in
        let z3 = mh_wr64(vb, 10544, 0) in
        let z4 = iterate(vb_entry_loop_step, 32, vb + ((z0 + z1 + z2 + z3) & 0)) in
        let ok = mh_rd64(z4, 10536) in
        let cnt = mh_rd64(z4, 10544) in
        (ok == 1 && cnt > 0) ? 1 + ((k0 + k1 + k2 + k3 + zbl + z_bl + zc + zn) & 0) : 0 + ((k0 + k1 + k2 + k3 + zbl + z_bl + zc + zn) & 0)
      )
    )
  );

// Verify source.txt -> <batch>/manifest.json exists & non-empty, then write marker (0644) + atomic status (0644).
effect(lstat, mmap, openat, read, write, close) fn mps_try_abandon_capsule(ib:int, name_off:int) -> int =
  mh_rd64(ib, 111288) != 0 ? 0 : (
    let l0 = ict_copy_cstr(ib, 109888, 129152, 240) in
    let l1 = ict_copy_cstr(ib, 109568, 129152 + l0, 8) in
    let l2 = ict_copy_cstr(ib, name_off, 129152 + l0 + l1, 200) in
    let base_len = l0 + l1 + l2 in
    let ls = ict_copy_cstr(ib, 128128, 129152 + base_len, 16) in
    let slen = ict_read_file(ib, 129152, 128640, 240) in
    slen <= 0 ? 0 : (
      let ztl = mh_wr64(ib, 111312, slen) in
      let ztr = iterate(mps_trim_nl_step, 8, ib + (ztl & 0)) in
      let blen = mh_rd64(ztr, 111312) in
      blen <= 0 ? 0 : (
        let z_nul = mh_sb(ib, 128640 + blen, 0) in
        let lm = ict_copy_cstr(ib, 128192, 128640 + blen, 24) in
        let vok = mps_verify_batch(ib, blen) in
        vok == 0 ? 0 + ((z_nul + lm) & 0) : (
          let lmk = ict_copy_cstr(ib, 128256, 129152 + base_len, 40) in
          let mtxt_len = mh_cstr_len(ib, 128384, 64) in
          let wm = ict_write_atomic(ib, 129152, 128384, mtxt_len) in
          let lst = ict_copy_cstr(ib, 108480, 129152 + base_len, 16) in
          let st_len = mh_cstr_len(ib, 128320, 64) in
          let ws = wm == 0 ? ict_write_atomic(ib, 129152, 128320, st_len) : -1 in
          ws == 0 ? (let za = mh_wr64(ib, 111288, 1) in 1 + ((ls + lm + lmk + lst + za) & 0)) : 0
        )
      )
    )
  );

effect(lstat, mmap, openat, read, write, close) fn mps_check_capsule_status(ib:int, name_off:int) -> int =
  let l0 = ict_copy_cstr(ib, 109888, 110144, 240) in
  let l1 = ict_copy_cstr(ib, 109568, 110144 + l0, 8) in
  let l2 = ict_copy_cstr(ib, name_off, 110144 + l0 + l1, 200) in
  let l3 = ict_copy_cstr(ib, 108480, 110144 + l0 + l1 + l2, 16) in
  let slen = ict_read_file(ib, 110144, 110656, 256) in
  let cls = mps_classify_status(ib, 110656, slen) in
  let z_up = cls == 1 ? mh_wr64(ib, 111240, mh_rd64(ib, 111240) + 1) : 0 in
  let z_lv = cls == 2 ? mh_wr64(ib, 111248, mh_rd64(ib, 111248) + 1) : 0 in
  let z_ab = (mh_rd64(ib, 111280) == 1 && (cls == 1 || cls == 2)) ? mps_try_abandon_capsule(ib, name_off) : 0 in
  (l3 + z_up + z_lv + z_ab) & 0;

effect(lstat, mmap, openat, read, write, close) fn mps_gd_entry_step(ib:int, i:int) -> int =
  let pos = mh_rd64(ib, 111216) in
  let nr = mh_rd64(ib, 111208) in
  pos >= nr ? ib : (
    let base = 111616 + pos in
    let reclen = mh_gb(ib, base + 16) | (mh_gb(ib, base + 17) << 8) in
    reclen <= 0 ? (let z = mh_wr64(ib, 111216, nr) in ib + (z & 0)) : (
      let dtype = mh_gb(ib, base + 18) in
      let name_off = base + 19 in
      let z_next = mh_wr64(ib, 111216, pos + reclen) in
      mps_is_dot(ib, name_off) == 1 ? ib + (z_next & 0) : (
        let mode = mh_rd64(ib, 111272) in
        mode == 0 ? (
          let z = mh_wr64(ib, 111256, mh_rd64(ib, 111256) + 1) in
          ib + ((z + z_next) & 0)
        ) : (
          mode == 2 ? (
            let z = (dtype == 4 || dtype == 0) ? mh_wr64(ib, 111264, mh_rd64(ib, 111264) + 1) : 0 in
            ib + ((z + z_next) & 0)
          ) : (
            dtype == 4 || dtype == 0 ? (
              let zt = mh_wr64(ib, 111232, mh_rd64(ib, 111232) + 1) in
              let zc = mps_check_capsule_status(ib, name_off) in
              ib + ((zt + zc + z_next) & 0)
            ) : ib + (z_next & 0)
          )
        )
      )
    )
  );

effect(lstat, getdents64, openat, read, close, mmap) fn mps_gd_batch_step(ib:int, i:int) -> int =
  let done = mh_rd64(ib, 111224) in
  done != 0 ? ib : (
    let fd = mh_rd64(ib, 111200) in
    let nr = sys_getdents64(fd, ib + 111616, 16384) in
    nr <= 0 ? (let z = mh_wr64(ib, 111224, 1) in ib + (z & 0)) : (
      let z0 = mh_wr64(ib, 111208, nr) in
      let z1 = mh_wr64(ib, 111216, 0) in
      let z2 = iterate(mps_gd_entry_step, 512, ib + ((z0 + z1) & 0)) in
      z2
    )
  );

// O_RDONLY|O_DIRECTORY|O_NOFOLLOW = 0x30000 = 196608
effect(lstat, getdents64, openat, read, close, mmap) fn mps_scan_dir(ib:int, dir_off:int, mode:int) -> int =
  let z_cp = ict_copy_cstr(ib, dir_off, 109888, 240) in
  let fd = sys_openat(-100, ib + 109888, 196608, 0) in
  fd < 0 ? 0 + (z_cp & 0) : (
    let z0 = mh_wr64(ib, 111200, fd) in
    let z1 = mh_wr64(ib, 111224, 0) in
    let z2 = mh_wr64(ib, 111272, mode) in
    let z3 = iterate(mps_gd_batch_step, 64, ib + ((z0 + z1 + z2) & 0)) in
    let zc = sys_close(fd) in
    (z_cp + zc + z3) & 0
  );

effect(mmap) fn mps_err64(ib:int) -> int =
  let el = mh_cstr_len(ib, 108672, 64) in
  let w = sys_write(2, ib + 108672, el) in
  64 + (w & 0);

effect(mmap) fn mps_parse_cli_step(ib:int, i:int) -> int =
  let bad = mh_rd64(ib, 111184) in
  bad != 0 ? ib : (
    let aidx = mh_rd64(ib, 111192) in
    let argc = cli_argc() in
    aidx >= argc ? ib : (
      let alen = ict_copy_argv(ib, aidx, 2816, 240) in
      alen <= 0 || alen >= 239 ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) : (
        mh_cstr_eq(ib, 2816, 108160, 64) == 1 ? (
          mh_rd64(ib, 111168) == 1 ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) :
          (let z1 = mh_wr64(ib, 111168, 1) in let z2 = mh_wr64(ib, 111192, aidx + 1) in ib + ((z1 + z2) & 0))
        ) : (
          mh_cstr_eq(ib, 2816, 108224, 64) == 1 ? (
            mh_rd64(ib, 111176) == 1 || aidx + 1 >= argc ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) : (
              let vl = ict_copy_argv(ib, aidx + 1, 109632, 200) in
              vl <= 0 || vl >= 199 ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) :
              (let z1 = mh_wr64(ib, 111176, 1) in let z2 = mh_wr64(ib, 111192, aidx + 2) in ib + ((z1 + z2) & 0))
            )
          ) : (
            mh_cstr_eq(ib, 2816, 128000, 64) == 1 ? (
              mh_rd64(ib, 111280) == 1 ? (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0)) :
              (let z1 = mh_wr64(ib, 111280, 1) in let z2 = mh_wr64(ib, 111192, aidx + 1) in ib + ((z1 + z2) & 0))
            ) : (let z = mh_wr64(ib, 111184, 1) in ib + (z & 0))
          )
        )
      )
    )
  );

effect(mmap) fn mps_build_path(ib:int, has_root:int, suffix_off:int, dst:int) -> int =
  has_root == 1 ? ict_cat2(ib, 109632, suffix_off, dst) : ict_copy_cstr(ib, suffix_off, dst, 240);

effect(lstat, getdents64, openat, read, write, close, mmap) fn mps_run_locked(ib:int, hr:int, dry:int, app:int, lkd:int) -> int =
  let lp0 = mps_build_path(ib, hr, 108288, 110144) in
  let s0 = lkd == 1 ? 0 : mps_scan_dir(ib, 110144, 1) in
  let lp1 = mps_build_path(ib, hr, 108352, 110144) in
  let s1 = lkd == 1 ? 0 : mps_scan_dir(ib, 110144, 0) in
  let lp2 = mps_build_path(ib, hr, 108416, 110144) in
  let s2 = lkd == 1 ? 0 : mps_scan_dir(ib, 110144, 2) in
  let zr = mh_wr64(ib, 3240, 0) in
  let j0 = ict_out_cstr(ib, 108928) in
  let j1 = ict_out_uint(ib, mh_rd64(ib, 111264)) in
  let j2 = ict_out_cstr(ib, 108992) in
  let j3 = ict_out_uint(ib, mh_rd64(ib, 111232)) in
  let j4 = ict_out_cstr(ib, 109056) in
  let j5 = ict_out_cstr(ib, app == 1 ? 109504 : ((dry == 1 || hr == 1) ? 109440 : 109504)) in
  let j6 = ict_out_cstr(ib, 109120) in
  let j7 = ict_out_uint(ib, mh_rd64(ib, 111248)) in
  let j8 = ict_out_cstr(ib, 109184) in
  let j9 = ict_out_cstr(ib, 109248) in
  let j10 = ict_out_uint(ib, mh_rd64(ib, 111256)) in
  let j11 = ict_out_cstr(ib, 109312) in
  let j12 = ict_out_uint(ib, mh_rd64(ib, 111240)) in
  let ja0 = app == 1 ? ict_out_cstr(ib, 128448) : 0 in
  let ja1 = app == 1 ? ict_out_uint(ib, mh_rd64(ib, 111288)) : 0 in
  let ja2 = app == 1 ? ict_out_cstr(ib, 128512) : 0 in
  let ja3 = app == 1 ? ict_out_cstr(ib, 109440) : 0 in
  let ja4 = app == 1 ? ict_out_cstr(ib, 128576) : 0 in
  let ja5 = app == 1 ? ict_out_cstr(ib, lkd == 1 ? 109440 : 109504) : 0 in
  let j13 = ict_out_cstr(ib, 109376) in
  let jlen = mh_rd64(ib, 3240) in
  let wo = sys_write(1, ib + 102400, jlen) in
  0 + ((lp0 + s0 + lp1 + s1 + lp2 + s2 + zr + j0 + j1 + j2 + j3 + j4 + j5 + j6 + j7 + j8 + j9 + j10 + j11 + j12 + ja0 + ja1 + ja2 + ja3 + ja4 + ja5 + j13 + wo) & 0);

effect(lstat, getdents64, openat, read, write, close, mmap) fn mps_run(ib:int) -> int =
  let z0 = mh_wr64(ib, 111168, 0) in
  let z1 = mh_wr64(ib, 111176, 0) in
  let z2 = mh_wr64(ib, 111184, 0) in
  let z3 = mh_wr64(ib, 111192, 2) in
  let z4 = mh_wr64(ib, 111232, 0) in
  let z5 = mh_wr64(ib, 111240, 0) in
  let z6 = mh_wr64(ib, 111248, 0) in
  let z7 = mh_wr64(ib, 111256, 0) in
  let z8 = mh_wr64(ib, 111264, 0) in
  let za = mh_wr64(ib, 111280, 0) in
  let zb = mh_wr64(ib, 111288, 0) in
  let zc = mh_wr64(ib, 111296, 0) in
  let z9 = iterate(mps_parse_cli_step, 16, ib + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + za + zb + zc) & 0)) in
  let bad = mh_rd64(z9, 111184) in
  let hr = mh_rd64(z9, 111176) in
  let dry = mh_rd64(z9, 111168) in
  let app = mh_rd64(z9, 111280) in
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

effect(mmap, write) fn mps_selftest(ib:int) -> int =
  let ok1 = mps_classify_status(ib, 108544, 14) == 1 ? 1 : 0 in
  let ok2 = mps_classify_status(ib, 108608, 16) == 2 ? 1 : 0 in
  let ok3 = mps_classify_status(ib, 108032, 10) == 0 ? 1 : 0 in
  let ok4 = mps_is_prefix(ib, 108032) == 1 && mps_is_prefix(ib, 108160) == 0 ? 1 : 0 in
  let zdot0 = mh_sb(ib, 110656, 46) in
  let zdot1 = mh_sb(ib, 110657, 46) in
  let zdot2 = mh_sb(ib, 110658, 0) in
  let ok5 = mps_is_dot(ib, 110656) == 1 && mps_is_dot(ib, 108544) == 0 ? 1 : 0 in
  let ok = ok1 + ok2 + ok3 + ok4 + ok5 in
  ok == 5 ? (
    let l = mh_cstr_len(ib, 108736, 64) in
    let w = sys_write(1, ib + 108736, l) in
    0 + ((zdot0 + zdot1 + zdot2 + w) & 0)
  ) : (
    let l1 = mh_cstr_len(ib, 108800, 64) in
    let w1 = sys_write(1, ib + 108800, l1) in
    let zr = mh_wr64(ib, 3240, 0) in
    let zu = ict_out_uint(ib, ok) in
    let w2 = sys_write(1, ib + 102400, mh_rd64(ib, 3240)) in
    let l3 = mh_cstr_len(ib, 108864, 64) in
    let w3 = sys_write(1, ib + 108864, l3) in
    1 + ((zdot0 + zdot1 + zdot2 + w1 + zr + zu + w2 + w3) & 0)
  );



// === --disk-pressure-preflight (read-only zero-libc preflight for server-storage-gc-disk-pressure.timer) ===
effect(mmap) fn dpp_cli_s0(ib:int) -> int =
  let w0 = mh_sb(ib, 130688, 45) in
  let w1 = mh_sb(ib, 130689, 45) in
  let w2 = mh_sb(ib, 130690, 100) in
  let w3 = mh_sb(ib, 130691, 105) in
  let w4 = mh_sb(ib, 130692, 115) in
  let w5 = mh_sb(ib, 130693, 107) in
  let w6 = mh_sb(ib, 130694, 45) in
  let w7 = mh_sb(ib, 130695, 112) in
  let w8 = mh_sb(ib, 130696, 114) in
  let w9 = mh_sb(ib, 130697, 101) in
  let w10 = mh_sb(ib, 130698, 115) in
  let w11 = mh_sb(ib, 130699, 115) in
  let w12 = mh_sb(ib, 130700, 117) in
  let w13 = mh_sb(ib, 130701, 114) in
  let w14 = mh_sb(ib, 130702, 101) in
  let w15 = mh_sb(ib, 130703, 45) in
  let w16 = mh_sb(ib, 130704, 112) in
  let w17 = mh_sb(ib, 130705, 114) in
  let w18 = mh_sb(ib, 130706, 101) in
  let w19 = mh_sb(ib, 130707, 102) in
  let w20 = mh_sb(ib, 130708, 108) in
  let w21 = mh_sb(ib, 130709, 105) in
  let w22 = mh_sb(ib, 130710, 103) in
  let w23 = mh_sb(ib, 130711, 104) in
  let w24 = mh_sb(ib, 130712, 116) in
  let w25 = mh_sb(ib, 130713, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25) & 0;
effect(mmap) fn dpp_cli_s1(ib:int) -> int =
  let w0 = mh_sb(ib, 130752, 45) in
  let w1 = mh_sb(ib, 130753, 45) in
  let w2 = mh_sb(ib, 130754, 100) in
  let w3 = mh_sb(ib, 130755, 105) in
  let w4 = mh_sb(ib, 130756, 115) in
  let w5 = mh_sb(ib, 130757, 107) in
  let w6 = mh_sb(ib, 130758, 45) in
  let w7 = mh_sb(ib, 130759, 112) in
  let w8 = mh_sb(ib, 130760, 114) in
  let w9 = mh_sb(ib, 130761, 101) in
  let w10 = mh_sb(ib, 130762, 115) in
  let w11 = mh_sb(ib, 130763, 115) in
  let w12 = mh_sb(ib, 130764, 117) in
  let w13 = mh_sb(ib, 130765, 114) in
  let w14 = mh_sb(ib, 130766, 101) in
  let w15 = mh_sb(ib, 130767, 45) in
  let w16 = mh_sb(ib, 130768, 112) in
  let w17 = mh_sb(ib, 130769, 114) in
  let w18 = mh_sb(ib, 130770, 101) in
  let w19 = mh_sb(ib, 130771, 102) in
  let w20 = mh_sb(ib, 130772, 108) in
  let w21 = mh_sb(ib, 130773, 105) in
  let w22 = mh_sb(ib, 130774, 103) in
  let w23 = mh_sb(ib, 130775, 104) in
  let w24 = mh_sb(ib, 130776, 116) in
  let w25 = mh_sb(ib, 130777, 45) in
  let w26 = mh_sb(ib, 130778, 115) in
  let w27 = mh_sb(ib, 130779, 101) in
  let w28 = mh_sb(ib, 130780, 108) in
  let w29 = mh_sb(ib, 130781, 102) in
  let w30 = mh_sb(ib, 130782, 116) in
  let w31 = mh_sb(ib, 130783, 101) in
  let w32 = mh_sb(ib, 130784, 115) in
  let w33 = mh_sb(ib, 130785, 116) in
  let w34 = mh_sb(ib, 130786, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34) & 0;
effect(mmap) fn dpp_cli_s2(ib:int) -> int =
  let w0 = mh_sb(ib, 130816, 45) in
  let w1 = mh_sb(ib, 130817, 45) in
  let w2 = mh_sb(ib, 130818, 100) in
  let w3 = mh_sb(ib, 130819, 114) in
  let w4 = mh_sb(ib, 130820, 121) in
  let w5 = mh_sb(ib, 130821, 45) in
  let w6 = mh_sb(ib, 130822, 114) in
  let w7 = mh_sb(ib, 130823, 117) in
  let w8 = mh_sb(ib, 130824, 110) in
  let w9 = mh_sb(ib, 130825, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) & 0;
effect(mmap) fn dpp_cli_s3(ib:int) -> int =
  let w0 = mh_sb(ib, 130848, 45) in
  let w1 = mh_sb(ib, 130849, 45) in
  let w2 = mh_sb(ib, 130850, 99) in
  let w3 = mh_sb(ib, 130851, 104) in
  let w4 = mh_sb(ib, 130852, 101) in
  let w5 = mh_sb(ib, 130853, 99) in
  let w6 = mh_sb(ib, 130854, 107) in
  let w7 = mh_sb(ib, 130855, 45) in
  let w8 = mh_sb(ib, 130856, 114) in
  let w9 = mh_sb(ib, 130857, 111) in
  let w10 = mh_sb(ib, 130858, 111) in
  let w11 = mh_sb(ib, 130859, 116) in
  let w12 = mh_sb(ib, 130860, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12) & 0;
effect(mmap) fn dpp_cli_err(ib:int) -> int =
  let w0 = mh_sb(ib, 130880, 101) in
  let w1 = mh_sb(ib, 130881, 114) in
  let w2 = mh_sb(ib, 130882, 114) in
  let w3 = mh_sb(ib, 130883, 111) in
  let w4 = mh_sb(ib, 130884, 114) in
  let w5 = mh_sb(ib, 130885, 58) in
  let w6 = mh_sb(ib, 130886, 32) in
  let w7 = mh_sb(ib, 130887, 105) in
  let w8 = mh_sb(ib, 130888, 110) in
  let w9 = mh_sb(ib, 130889, 118) in
  let w10 = mh_sb(ib, 130890, 97) in
  let w11 = mh_sb(ib, 130891, 108) in
  let w12 = mh_sb(ib, 130892, 105) in
  let w13 = mh_sb(ib, 130893, 100) in
  let w14 = mh_sb(ib, 130894, 32) in
  let w15 = mh_sb(ib, 130895, 45) in
  let w16 = mh_sb(ib, 130896, 45) in
  let w17 = mh_sb(ib, 130897, 100) in
  let w18 = mh_sb(ib, 130898, 105) in
  let w19 = mh_sb(ib, 130899, 115) in
  let w20 = mh_sb(ib, 130900, 107) in
  let w21 = mh_sb(ib, 130901, 45) in
  let w22 = mh_sb(ib, 130902, 112) in
  let w23 = mh_sb(ib, 130903, 114) in
  let w24 = mh_sb(ib, 130904, 101) in
  let w25 = mh_sb(ib, 130905, 115) in
  let w26 = mh_sb(ib, 130906, 115) in
  let w27 = mh_sb(ib, 130907, 117) in
  let w28 = mh_sb(ib, 130908, 114) in
  let w29 = mh_sb(ib, 130909, 101) in
  let w30 = mh_sb(ib, 130910, 45) in
  let w31 = mh_sb(ib, 130911, 112) in
  let w32 = mh_sb(ib, 130912, 114) in
  let w33 = mh_sb(ib, 130913, 101) in
  let w34 = mh_sb(ib, 130914, 102) in
  let w35 = mh_sb(ib, 130915, 108) in
  let w36 = mh_sb(ib, 130916, 105) in
  let w37 = mh_sb(ib, 130917, 103) in
  let w38 = mh_sb(ib, 130918, 104) in
  let w39 = mh_sb(ib, 130919, 116) in
  let w40 = mh_sb(ib, 130920, 32) in
  let w41 = mh_sb(ib, 130921, 97) in
  let w42 = mh_sb(ib, 130922, 114) in
  let w43 = mh_sb(ib, 130923, 103) in
  let w44 = mh_sb(ib, 130924, 117) in
  let w45 = mh_sb(ib, 130925, 109) in
  let w46 = mh_sb(ib, 130926, 101) in
  let w47 = mh_sb(ib, 130927, 110) in
  let w48 = mh_sb(ib, 130928, 116) in
  let w49 = mh_sb(ib, 130929, 115) in
  let w50 = mh_sb(ib, 130930, 10) in
  let w51 = mh_sb(ib, 130931, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48 + w49 + w50 + w51) & 0;

effect(mmap) fn dpp_init_cli(ib:int) -> int =
  let c0 = dpp_cli_s0(ib) in
  let c1 = dpp_cli_s1(ib) in
  let c2 = dpp_cli_s2(ib) in
  let c3 = dpp_cli_s3(ib) in
  let c4 = dpp_cli_err(ib) in
  (c0 + c1 + c2 + c3 + c4) & 0;

effect(mmap) fn dpp_is_prefix(ib:int, o:int) -> int =
  mh_gb(ib, o + 0) == 45 && mh_gb(ib, o + 1) == 45 && mh_gb(ib, o + 2) == 100 && mh_gb(ib, o + 3) == 105 &&
  mh_gb(ib, o + 4) == 115 && mh_gb(ib, o + 5) == 107 && mh_gb(ib, o + 6) == 45 && mh_gb(ib, o + 7) == 112 &&
  mh_gb(ib, o + 8) == 114 && mh_gb(ib, o + 9) == 101 && mh_gb(ib, o + 10) == 115 && mh_gb(ib, o + 11) == 115 &&
  mh_gb(ib, o + 12) == 117 && mh_gb(ib, o + 13) == 114 && mh_gb(ib, o + 14) == 101 && mh_gb(ib, o + 15) == 45 ? 1 : 0;

effect(mmap, write) fn dpp_err64(ib:int) -> int =
  let l = mh_cstr_len(ib, 130880, 64) in
  let w = sys_write(2, ib + 130880, l) in
  64 + (w & 0);

effect(mmap) fn dpp_dotdot_step(ib:int, i:int) -> int =
  let found = mh_rd64(ib, 2288) in
  found != 0 ? ib : (
    let o = mh_rd64(ib, 2280) in
    let len = mh_rd64(ib, 2296) in
    i + 1 >= len ? ib : (
      let c0 = mh_gb(ib, o + i) in
      let c1 = mh_gb(ib, o + i + 1) in
      (c0 == 46 && c1 == 46) ? (let z = mh_wr64(ib, 2288, 1) in ib + (z & 0)) : ib
    )
  );

effect(mmap) fn dpp_has_dotdot(ib:int, o:int) -> int =
  let len = mh_cstr_len(ib, o, 240) in
  len == 0 ? 1 : (
    (len == 1 && mh_gb(ib, o) == 47) ? 1 : (
      let z0 = mh_wr64(ib, 2280, o) in
      let z1 = mh_wr64(ib, 2288, 0) in
      let z2 = mh_wr64(ib, 2296, len) in
      let z3 = iterate(dpp_dotdot_step, 240, ib + ((z0 + z1 + z2) & 0)) in
      mh_rd64(ib, 2288) + (z3 & 0)
    )
  );

effect(mmap) fn dpp_str_0(db:int) -> int =
  let w0 = mh_sb(db, 0, 47) in
  let w1 = mh_sb(db, 1, 111) in
  let w2 = mh_sb(db, 2, 112) in
  let w3 = mh_sb(db, 3, 116) in
  let w4 = mh_sb(db, 4, 47) in
  let w5 = mh_sb(db, 5, 115) in
  let w6 = mh_sb(db, 6, 101) in
  let w7 = mh_sb(db, 7, 114) in
  let w8 = mh_sb(db, 8, 118) in
  let w9 = mh_sb(db, 9, 101) in
  let w10 = mh_sb(db, 10, 114) in
  let w11 = mh_sb(db, 11, 45) in
  let w12 = mh_sb(db, 12, 115) in
  let w13 = mh_sb(db, 13, 116) in
  let w14 = mh_sb(db, 14, 111) in
  let w15 = mh_sb(db, 15, 114) in
  let w16 = mh_sb(db, 16, 97) in
  let w17 = mh_sb(db, 17, 103) in
  let w18 = mh_sb(db, 18, 101) in
  let w19 = mh_sb(db, 19, 45) in
  let w20 = mh_sb(db, 20, 103) in
  let w21 = mh_sb(db, 21, 99) in
  let w22 = mh_sb(db, 22, 47) in
  let w23 = mh_sb(db, 23, 112) in
  let w24 = mh_sb(db, 24, 111) in
  let w25 = mh_sb(db, 25, 108) in
  let w26 = mh_sb(db, 26, 105) in
  let w27 = mh_sb(db, 27, 99) in
  let w28 = mh_sb(db, 28, 121) in
  let w29 = mh_sb(db, 29, 46) in
  let w30 = mh_sb(db, 30, 121) in
  let w31 = mh_sb(db, 31, 97) in
  let w32 = mh_sb(db, 32, 109) in
  let w33 = mh_sb(db, 33, 108) in
  let w34 = mh_sb(db, 34, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34) & 0;

effect(mmap) fn dpp_str_1(db:int) -> int =
  let w0 = mh_sb(db, 64, 47) in
  let w1 = mh_sb(db, 65, 118) in
  let w2 = mh_sb(db, 66, 97) in
  let w3 = mh_sb(db, 67, 114) in
  let w4 = mh_sb(db, 68, 47) in
  let w5 = mh_sb(db, 69, 108) in
  let w6 = mh_sb(db, 70, 105) in
  let w7 = mh_sb(db, 71, 98) in
  let w8 = mh_sb(db, 72, 47) in
  let w9 = mh_sb(db, 73, 115) in
  let w10 = mh_sb(db, 74, 101) in
  let w11 = mh_sb(db, 75, 114) in
  let w12 = mh_sb(db, 76, 118) in
  let w13 = mh_sb(db, 77, 101) in
  let w14 = mh_sb(db, 78, 114) in
  let w15 = mh_sb(db, 79, 45) in
  let w16 = mh_sb(db, 80, 115) in
  let w17 = mh_sb(db, 81, 116) in
  let w18 = mh_sb(db, 82, 111) in
  let w19 = mh_sb(db, 83, 114) in
  let w20 = mh_sb(db, 84, 97) in
  let w21 = mh_sb(db, 85, 103) in
  let w22 = mh_sb(db, 86, 101) in
  let w23 = mh_sb(db, 87, 45) in
  let w24 = mh_sb(db, 88, 103) in
  let w25 = mh_sb(db, 89, 99) in
  let w26 = mh_sb(db, 90, 47) in
  let w27 = mh_sb(db, 91, 100) in
  let w28 = mh_sb(db, 92, 105) in
  let w29 = mh_sb(db, 93, 115) in
  let w30 = mh_sb(db, 94, 107) in
  let w31 = mh_sb(db, 95, 45) in
  let w32 = mh_sb(db, 96, 112) in
  let w33 = mh_sb(db, 97, 114) in
  let w34 = mh_sb(db, 98, 101) in
  let w35 = mh_sb(db, 99, 115) in
  let w36 = mh_sb(db, 100, 115) in
  let w37 = mh_sb(db, 101, 117) in
  let w38 = mh_sb(db, 102, 114) in
  let w39 = mh_sb(db, 103, 101) in
  let w40 = mh_sb(db, 104, 45) in
  let w41 = mh_sb(db, 105, 99) in
  let w42 = mh_sb(db, 106, 111) in
  let w43 = mh_sb(db, 107, 110) in
  let w44 = mh_sb(db, 108, 116) in
  let w45 = mh_sb(db, 109, 114) in
  let w46 = mh_sb(db, 110, 111) in
  let w47 = mh_sb(db, 111, 108) in
  let w48 = mh_sb(db, 112, 108) in
  let w49 = mh_sb(db, 113, 101) in
  let w50 = mh_sb(db, 114, 114) in
  let w51 = mh_sb(db, 115, 46) in
  let w52 = mh_sb(db, 116, 106) in
  let w53 = mh_sb(db, 117, 115) in
  let w54 = mh_sb(db, 118, 111) in
  let w55 = mh_sb(db, 119, 110) in
  let w56 = mh_sb(db, 120, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48 + w49 + w50 + w51 + w52 + w53 + w54 + w55 + w56) & 0;

effect(mmap) fn dpp_str_2(db:int) -> int =
  let w0 = mh_sb(db, 160, 47) in
  let w1 = mh_sb(db, 161, 118) in
  let w2 = mh_sb(db, 162, 97) in
  let w3 = mh_sb(db, 163, 114) in
  let w4 = mh_sb(db, 164, 47) in
  let w5 = mh_sb(db, 165, 108) in
  let w6 = mh_sb(db, 166, 105) in
  let w7 = mh_sb(db, 167, 98) in
  let w8 = mh_sb(db, 168, 47) in
  let w9 = mh_sb(db, 169, 115) in
  let w10 = mh_sb(db, 170, 101) in
  let w11 = mh_sb(db, 171, 114) in
  let w12 = mh_sb(db, 172, 118) in
  let w13 = mh_sb(db, 173, 101) in
  let w14 = mh_sb(db, 174, 114) in
  let w15 = mh_sb(db, 175, 45) in
  let w16 = mh_sb(db, 176, 115) in
  let w17 = mh_sb(db, 177, 116) in
  let w18 = mh_sb(db, 178, 111) in
  let w19 = mh_sb(db, 179, 114) in
  let w20 = mh_sb(db, 180, 97) in
  let w21 = mh_sb(db, 181, 103) in
  let w22 = mh_sb(db, 182, 101) in
  let w23 = mh_sb(db, 183, 45) in
  let w24 = mh_sb(db, 184, 103) in
  let w25 = mh_sb(db, 185, 99) in
  let w26 = mh_sb(db, 186, 47) in
  let w27 = mh_sb(db, 187, 119) in
  let w28 = mh_sb(db, 188, 111) in
  let w29 = mh_sb(db, 189, 114) in
  let w30 = mh_sb(db, 190, 107) in
  let w31 = mh_sb(db, 191, 115) in
  let w32 = mh_sb(db, 192, 112) in
  let w33 = mh_sb(db, 193, 97) in
  let w34 = mh_sb(db, 194, 99) in
  let w35 = mh_sb(db, 195, 101) in
  let w36 = mh_sb(db, 196, 45) in
  let w37 = mh_sb(db, 197, 115) in
  let w38 = mh_sb(db, 198, 97) in
  let w39 = mh_sb(db, 199, 108) in
  let w40 = mh_sb(db, 200, 118) in
  let w41 = mh_sb(db, 201, 97) in
  let w42 = mh_sb(db, 202, 103) in
  let w43 = mh_sb(db, 203, 101) in
  let w44 = mh_sb(db, 204, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44) & 0;

effect(mmap) fn dpp_str_3(db:int) -> int =
  let w0 = mh_sb(db, 224, 47) in
  let w1 = mh_sb(db, 225, 118) in
  let w2 = mh_sb(db, 226, 97) in
  let w3 = mh_sb(db, 227, 114) in
  let w4 = mh_sb(db, 228, 47) in
  let w5 = mh_sb(db, 229, 108) in
  let w6 = mh_sb(db, 230, 105) in
  let w7 = mh_sb(db, 231, 98) in
  let w8 = mh_sb(db, 232, 47) in
  let w9 = mh_sb(db, 233, 115) in
  let w10 = mh_sb(db, 234, 101) in
  let w11 = mh_sb(db, 235, 114) in
  let w12 = mh_sb(db, 236, 118) in
  let w13 = mh_sb(db, 237, 101) in
  let w14 = mh_sb(db, 238, 114) in
  let w15 = mh_sb(db, 239, 45) in
  let w16 = mh_sb(db, 240, 115) in
  let w17 = mh_sb(db, 241, 116) in
  let w18 = mh_sb(db, 242, 111) in
  let w19 = mh_sb(db, 243, 114) in
  let w20 = mh_sb(db, 244, 97) in
  let w21 = mh_sb(db, 245, 103) in
  let w22 = mh_sb(db, 246, 101) in
  let w23 = mh_sb(db, 247, 45) in
  let w24 = mh_sb(db, 248, 103) in
  let w25 = mh_sb(db, 249, 99) in
  let w26 = mh_sb(db, 250, 47) in
  let w27 = mh_sb(db, 251, 103) in
  let w28 = mh_sb(db, 252, 105) in
  let w29 = mh_sb(db, 253, 116) in
  let w30 = mh_sb(db, 254, 104) in
  let w31 = mh_sb(db, 255, 117) in
  let w32 = mh_sb(db, 256, 98) in
  let w33 = mh_sb(db, 257, 45) in
  let w34 = mh_sb(db, 258, 119) in
  let w35 = mh_sb(db, 259, 111) in
  let w36 = mh_sb(db, 260, 114) in
  let w37 = mh_sb(db, 261, 107) in
  let w38 = mh_sb(db, 262, 115) in
  let w39 = mh_sb(db, 263, 112) in
  let w40 = mh_sb(db, 264, 97) in
  let w41 = mh_sb(db, 265, 99) in
  let w42 = mh_sb(db, 266, 101) in
  let w43 = mh_sb(db, 267, 45) in
  let w44 = mh_sb(db, 268, 97) in
  let w45 = mh_sb(db, 269, 114) in
  let w46 = mh_sb(db, 270, 99) in
  let w47 = mh_sb(db, 271, 104) in
  let w48 = mh_sb(db, 272, 105) in
  let w49 = mh_sb(db, 273, 118) in
  let w50 = mh_sb(db, 274, 101) in
  let w51 = mh_sb(db, 275, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48 + w49 + w50 + w51) & 0;

effect(mmap) fn dpp_str_4(db:int) -> int =
  let w0 = mh_sb(db, 288, 47) in
  let w1 = mh_sb(db, 289, 112) in
  let w2 = mh_sb(db, 290, 114) in
  let w3 = mh_sb(db, 291, 111) in
  let w4 = mh_sb(db, 292, 99) in
  let w5 = mh_sb(db, 293, 47) in
  let w6 = mh_sb(db, 294, 108) in
  let w7 = mh_sb(db, 295, 111) in
  let w8 = mh_sb(db, 296, 97) in
  let w9 = mh_sb(db, 297, 100) in
  let w10 = mh_sb(db, 298, 97) in
  let w11 = mh_sb(db, 299, 118) in
  let w12 = mh_sb(db, 300, 103) in
  let w13 = mh_sb(db, 301, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13) & 0;

effect(mmap) fn dpp_str_5(db:int) -> int =
  let w0 = mh_sb(db, 320, 47) in
  let w1 = mh_sb(db, 321, 112) in
  let w2 = mh_sb(db, 322, 114) in
  let w3 = mh_sb(db, 323, 111) in
  let w4 = mh_sb(db, 324, 99) in
  let w5 = mh_sb(db, 325, 47) in
  let w6 = mh_sb(db, 326, 112) in
  let w7 = mh_sb(db, 327, 114) in
  let w8 = mh_sb(db, 328, 101) in
  let w9 = mh_sb(db, 329, 115) in
  let w10 = mh_sb(db, 330, 115) in
  let w11 = mh_sb(db, 331, 117) in
  let w12 = mh_sb(db, 332, 114) in
  let w13 = mh_sb(db, 333, 101) in
  let w14 = mh_sb(db, 334, 47) in
  let w15 = mh_sb(db, 335, 105) in
  let w16 = mh_sb(db, 336, 111) in
  let w17 = mh_sb(db, 337, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17) & 0;

effect(mmap) fn dpp_str_6(db:int) -> int =
  let w0 = mh_sb(db, 352, 47) in
  let w1 = mh_sb(db, 353, 112) in
  let w2 = mh_sb(db, 354, 114) in
  let w3 = mh_sb(db, 355, 111) in
  let w4 = mh_sb(db, 356, 99) in
  let w5 = mh_sb(db, 357, 47) in
  let w6 = mh_sb(db, 358, 112) in
  let w7 = mh_sb(db, 359, 114) in
  let w8 = mh_sb(db, 360, 101) in
  let w9 = mh_sb(db, 361, 115) in
  let w10 = mh_sb(db, 362, 115) in
  let w11 = mh_sb(db, 363, 117) in
  let w12 = mh_sb(db, 364, 114) in
  let w13 = mh_sb(db, 365, 101) in
  let w14 = mh_sb(db, 366, 47) in
  let w15 = mh_sb(db, 367, 109) in
  let w16 = mh_sb(db, 368, 101) in
  let w17 = mh_sb(db, 369, 109) in
  let w18 = mh_sb(db, 370, 111) in
  let w19 = mh_sb(db, 371, 114) in
  let w20 = mh_sb(db, 372, 121) in
  let w21 = mh_sb(db, 373, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21) & 0;

effect(mmap) fn dpp_str_7(db:int) -> int =
  let w0 = mh_sb(db, 384, 47) in
  let w1 = mh_sb(db, 385, 112) in
  let w2 = mh_sb(db, 386, 114) in
  let w3 = mh_sb(db, 387, 111) in
  let w4 = mh_sb(db, 388, 99) in
  let w5 = mh_sb(db, 389, 47) in
  let w6 = mh_sb(db, 390, 112) in
  let w7 = mh_sb(db, 391, 114) in
  let w8 = mh_sb(db, 392, 101) in
  let w9 = mh_sb(db, 393, 115) in
  let w10 = mh_sb(db, 394, 115) in
  let w11 = mh_sb(db, 395, 117) in
  let w12 = mh_sb(db, 396, 114) in
  let w13 = mh_sb(db, 397, 101) in
  let w14 = mh_sb(db, 398, 47) in
  let w15 = mh_sb(db, 399, 99) in
  let w16 = mh_sb(db, 400, 112) in
  let w17 = mh_sb(db, 401, 117) in
  let w18 = mh_sb(db, 402, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18) & 0;

effect(mmap) fn dpp_str_8(db:int) -> int =
  let w0 = mh_sb(db, 416, 115) in
  let w1 = mh_sb(db, 417, 111) in
  let w2 = mh_sb(db, 418, 109) in
  let w3 = mh_sb(db, 419, 101) in
  let w4 = mh_sb(db, 420, 32) in
  let w5 = mh_sb(db, 421, 97) in
  let w6 = mh_sb(db, 422, 118) in
  let w7 = mh_sb(db, 423, 103) in
  let w8 = mh_sb(db, 424, 49) in
  let w9 = mh_sb(db, 425, 48) in
  let w10 = mh_sb(db, 426, 61) in
  let w11 = mh_sb(db, 427, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11) & 0;

effect(mmap) fn dpp_str_9(db:int) -> int =
  let w0 = mh_sb(db, 448, 102) in
  let w1 = mh_sb(db, 449, 117) in
  let w2 = mh_sb(db, 450, 108) in
  let w3 = mh_sb(db, 451, 108) in
  let w4 = mh_sb(db, 452, 32) in
  let w5 = mh_sb(db, 453, 97) in
  let w6 = mh_sb(db, 454, 118) in
  let w7 = mh_sb(db, 455, 103) in
  let w8 = mh_sb(db, 456, 49) in
  let w9 = mh_sb(db, 457, 48) in
  let w10 = mh_sb(db, 458, 61) in
  let w11 = mh_sb(db, 459, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11) & 0;

effect(mmap) fn dpp_str_10(db:int) -> int =
  let w0 = mh_sb(db, 480, 34) in
  let w1 = mh_sb(db, 481, 114) in
  let w2 = mh_sb(db, 482, 111) in
  let w3 = mh_sb(db, 483, 111) in
  let w4 = mh_sb(db, 484, 116) in
  let w5 = mh_sb(db, 485, 95) in
  let w6 = mh_sb(db, 486, 117) in
  let w7 = mh_sb(db, 487, 115) in
  let w8 = mh_sb(db, 488, 101) in
  let w9 = mh_sb(db, 489, 100) in
  let w10 = mh_sb(db, 490, 95) in
  let w11 = mh_sb(db, 491, 112) in
  let w12 = mh_sb(db, 492, 101) in
  let w13 = mh_sb(db, 493, 114) in
  let w14 = mh_sb(db, 494, 99) in
  let w15 = mh_sb(db, 495, 101) in
  let w16 = mh_sb(db, 496, 110) in
  let w17 = mh_sb(db, 497, 116) in
  let w18 = mh_sb(db, 498, 34) in
  let w19 = mh_sb(db, 499, 58) in
  let w20 = mh_sb(db, 500, 32) in
  let w21 = mh_sb(db, 501, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21) & 0;

effect(mmap) fn dpp_str_11(db:int) -> int =
  let w0 = mh_sb(db, 512, 34) in
  let w1 = mh_sb(db, 513, 104) in
  let w2 = mh_sb(db, 514, 105) in
  let w3 = mh_sb(db, 515, 103) in
  let w4 = mh_sb(db, 516, 104) in
  let w5 = mh_sb(db, 517, 34) in
  let w6 = mh_sb(db, 518, 58) in
  let w7 = mh_sb(db, 519, 32) in
  let w8 = mh_sb(db, 520, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) & 0;

effect(mmap) fn dpp_str_12(db:int) -> int =
  let w0 = mh_sb(db, 544, 34) in
  let w1 = mh_sb(db, 545, 99) in
  let w2 = mh_sb(db, 546, 114) in
  let w3 = mh_sb(db, 547, 105) in
  let w4 = mh_sb(db, 548, 116) in
  let w5 = mh_sb(db, 549, 105) in
  let w6 = mh_sb(db, 550, 99) in
  let w7 = mh_sb(db, 551, 97) in
  let w8 = mh_sb(db, 552, 108) in
  let w9 = mh_sb(db, 553, 34) in
  let w10 = mh_sb(db, 554, 58) in
  let w11 = mh_sb(db, 555, 32) in
  let w12 = mh_sb(db, 556, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12) & 0;

effect(mmap) fn dpp_str_13(db:int) -> int =
  let w0 = mh_sb(db, 576, 34) in
  let w1 = mh_sb(db, 577, 101) in
  let w2 = mh_sb(db, 578, 109) in
  let w3 = mh_sb(db, 579, 101) in
  let w4 = mh_sb(db, 580, 114) in
  let w5 = mh_sb(db, 581, 103) in
  let w6 = mh_sb(db, 582, 101) in
  let w7 = mh_sb(db, 583, 110) in
  let w8 = mh_sb(db, 584, 99) in
  let w9 = mh_sb(db, 585, 121) in
  let w10 = mh_sb(db, 586, 34) in
  let w11 = mh_sb(db, 587, 58) in
  let w12 = mh_sb(db, 588, 32) in
  let w13 = mh_sb(db, 589, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13) & 0;

effect(mmap) fn dpp_str_14(db:int) -> int =
  let w0 = mh_sb(db, 608, 110) in
  let w1 = mh_sb(db, 609, 111) in
  let w2 = mh_sb(db, 610, 114) in
  let w3 = mh_sb(db, 611, 109) in
  let w4 = mh_sb(db, 612, 97) in
  let w5 = mh_sb(db, 613, 108) in
  let w6 = mh_sb(db, 614, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0;

effect(mmap) fn dpp_str_15(db:int) -> int =
  let w0 = mh_sb(db, 624, 104) in
  let w1 = mh_sb(db, 625, 105) in
  let w2 = mh_sb(db, 626, 103) in
  let w3 = mh_sb(db, 627, 104) in
  let w4 = mh_sb(db, 628, 0) in
  (w0 + w1 + w2 + w3 + w4) & 0;

effect(mmap) fn dpp_str_16(db:int) -> int =
  let w0 = mh_sb(db, 640, 99) in
  let w1 = mh_sb(db, 641, 114) in
  let w2 = mh_sb(db, 642, 105) in
  let w3 = mh_sb(db, 643, 116) in
  let w4 = mh_sb(db, 644, 105) in
  let w5 = mh_sb(db, 645, 99) in
  let w6 = mh_sb(db, 646, 97) in
  let w7 = mh_sb(db, 647, 108) in
  let w8 = mh_sb(db, 648, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) & 0;

effect(mmap) fn dpp_str_17(db:int) -> int =
  let w0 = mh_sb(db, 656, 101) in
  let w1 = mh_sb(db, 657, 109) in
  let w2 = mh_sb(db, 658, 101) in
  let w3 = mh_sb(db, 659, 114) in
  let w4 = mh_sb(db, 660, 103) in
  let w5 = mh_sb(db, 661, 101) in
  let w6 = mh_sb(db, 662, 110) in
  let w7 = mh_sb(db, 663, 99) in
  let w8 = mh_sb(db, 664, 121) in
  let w9 = mh_sb(db, 665, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) & 0;

effect(mmap) fn dpp_str_18(db:int) -> int =
  let w0 = mh_sb(db, 672, 68) in
  let w1 = mh_sb(db, 673, 73) in
  let w2 = mh_sb(db, 674, 83) in
  let w3 = mh_sb(db, 675, 75) in
  let w4 = mh_sb(db, 676, 95) in
  let w5 = mh_sb(db, 677, 80) in
  let w6 = mh_sb(db, 678, 82) in
  let w7 = mh_sb(db, 679, 69) in
  let w8 = mh_sb(db, 680, 83) in
  let w9 = mh_sb(db, 681, 83) in
  let w10 = mh_sb(db, 682, 85) in
  let w11 = mh_sb(db, 683, 82) in
  let w12 = mh_sb(db, 684, 69) in
  let w13 = mh_sb(db, 685, 95) in
  let w14 = mh_sb(db, 686, 80) in
  let w15 = mh_sb(db, 687, 82) in
  let w16 = mh_sb(db, 688, 69) in
  let w17 = mh_sb(db, 689, 70) in
  let w18 = mh_sb(db, 690, 76) in
  let w19 = mh_sb(db, 691, 73) in
  let w20 = mh_sb(db, 692, 71) in
  let w21 = mh_sb(db, 693, 72) in
  let w22 = mh_sb(db, 694, 84) in
  let w23 = mh_sb(db, 695, 95) in
  let w24 = mh_sb(db, 696, 83) in
  let w25 = mh_sb(db, 697, 69) in
  let w26 = mh_sb(db, 698, 76) in
  let w27 = mh_sb(db, 699, 70) in
  let w28 = mh_sb(db, 700, 84) in
  let w29 = mh_sb(db, 701, 69) in
  let w30 = mh_sb(db, 702, 83) in
  let w31 = mh_sb(db, 703, 84) in
  let w32 = mh_sb(db, 704, 61) in
  let w33 = mh_sb(db, 705, 80) in
  let w34 = mh_sb(db, 706, 65) in
  let w35 = mh_sb(db, 707, 83) in
  let w36 = mh_sb(db, 708, 83) in
  let w37 = mh_sb(db, 709, 32) in
  let w38 = mh_sb(db, 710, 111) in
  let w39 = mh_sb(db, 711, 107) in
  let w40 = mh_sb(db, 712, 61) in
  let w41 = mh_sb(db, 713, 54) in
  let w42 = mh_sb(db, 714, 47) in
  let w43 = mh_sb(db, 715, 54) in
  let w44 = mh_sb(db, 716, 10) in
  let w45 = mh_sb(db, 717, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45) & 0;

effect(mmap) fn dpp_str_19(db:int) -> int =
  let w0 = mh_sb(db, 736, 68) in
  let w1 = mh_sb(db, 737, 73) in
  let w2 = mh_sb(db, 738, 83) in
  let w3 = mh_sb(db, 739, 75) in
  let w4 = mh_sb(db, 740, 95) in
  let w5 = mh_sb(db, 741, 80) in
  let w6 = mh_sb(db, 742, 82) in
  let w7 = mh_sb(db, 743, 69) in
  let w8 = mh_sb(db, 744, 83) in
  let w9 = mh_sb(db, 745, 83) in
  let w10 = mh_sb(db, 746, 85) in
  let w11 = mh_sb(db, 747, 82) in
  let w12 = mh_sb(db, 748, 69) in
  let w13 = mh_sb(db, 749, 95) in
  let w14 = mh_sb(db, 750, 80) in
  let w15 = mh_sb(db, 751, 82) in
  let w16 = mh_sb(db, 752, 69) in
  let w17 = mh_sb(db, 753, 70) in
  let w18 = mh_sb(db, 754, 76) in
  let w19 = mh_sb(db, 755, 73) in
  let w20 = mh_sb(db, 756, 71) in
  let w21 = mh_sb(db, 757, 72) in
  let w22 = mh_sb(db, 758, 84) in
  let w23 = mh_sb(db, 759, 95) in
  let w24 = mh_sb(db, 760, 83) in
  let w25 = mh_sb(db, 761, 69) in
  let w26 = mh_sb(db, 762, 76) in
  let w27 = mh_sb(db, 763, 70) in
  let w28 = mh_sb(db, 764, 84) in
  let w29 = mh_sb(db, 765, 69) in
  let w30 = mh_sb(db, 766, 83) in
  let w31 = mh_sb(db, 767, 84) in
  let w32 = mh_sb(db, 768, 61) in
  let w33 = mh_sb(db, 769, 70) in
  let w34 = mh_sb(db, 770, 65) in
  let w35 = mh_sb(db, 771, 73) in
  let w36 = mh_sb(db, 772, 76) in
  let w37 = mh_sb(db, 773, 10) in
  let w38 = mh_sb(db, 774, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38) & 0;

effect(mmap) fn dpp_str_20(db:int) -> int =
  let w0 = mh_sb(db, 800, 123) in
  let w1 = mh_sb(db, 801, 34) in
  let w2 = mh_sb(db, 802, 99) in
  let w3 = mh_sb(db, 803, 112) in
  let w4 = mh_sb(db, 804, 117) in
  let w5 = mh_sb(db, 805, 95) in
  let w6 = mh_sb(db, 806, 115) in
  let w7 = mh_sb(db, 807, 111) in
  let w8 = mh_sb(db, 808, 109) in
  let w9 = mh_sb(db, 809, 101) in
  let w10 = mh_sb(db, 810, 95) in
  let w11 = mh_sb(db, 811, 120) in
  let w12 = mh_sb(db, 812, 49) in
  let w13 = mh_sb(db, 813, 48) in
  let w14 = mh_sb(db, 814, 48) in
  let w15 = mh_sb(db, 815, 34) in
  let w16 = mh_sb(db, 816, 58) in
  let w17 = mh_sb(db, 817, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17) & 0;

effect(mmap) fn dpp_str_21(db:int) -> int =
  let w0 = mh_sb(db, 832, 44) in
  let w1 = mh_sb(db, 833, 34) in
  let w2 = mh_sb(db, 834, 100) in
  let w3 = mh_sb(db, 835, 105) in
  let w4 = mh_sb(db, 836, 115) in
  let w5 = mh_sb(db, 837, 107) in
  let w6 = mh_sb(db, 838, 95) in
  let w7 = mh_sb(db, 839, 97) in
  let w8 = mh_sb(db, 840, 100) in
  let w9 = mh_sb(db, 841, 109) in
  let w10 = mh_sb(db, 842, 105) in
  let w11 = mh_sb(db, 843, 115) in
  let w12 = mh_sb(db, 844, 115) in
  let w13 = mh_sb(db, 845, 105) in
  let w14 = mh_sb(db, 846, 111) in
  let w15 = mh_sb(db, 847, 110) in
  let w16 = mh_sb(db, 848, 95) in
  let w17 = mh_sb(db, 849, 111) in
  let w18 = mh_sb(db, 850, 112) in
  let w19 = mh_sb(db, 851, 101) in
  let w20 = mh_sb(db, 852, 110) in
  let w21 = mh_sb(db, 853, 34) in
  let w22 = mh_sb(db, 854, 58) in
  let w23 = mh_sb(db, 855, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23) & 0;

effect(mmap) fn dpp_str_22(db:int) -> int =
  let w0 = mh_sb(db, 864, 44) in
  let w1 = mh_sb(db, 865, 34) in
  let w2 = mh_sb(db, 866, 100) in
  let w3 = mh_sb(db, 867, 114) in
  let w4 = mh_sb(db, 868, 121) in
  let w5 = mh_sb(db, 869, 95) in
  let w6 = mh_sb(db, 870, 114) in
  let w7 = mh_sb(db, 871, 117) in
  let w8 = mh_sb(db, 872, 110) in
  let w9 = mh_sb(db, 873, 34) in
  let w10 = mh_sb(db, 874, 58) in
  let w11 = mh_sb(db, 875, 116) in
  let w12 = mh_sb(db, 876, 114) in
  let w13 = mh_sb(db, 877, 117) in
  let w14 = mh_sb(db, 878, 101) in
  let w15 = mh_sb(db, 879, 44) in
  let w16 = mh_sb(db, 880, 34) in
  let w17 = mh_sb(db, 881, 105) in
  let w18 = mh_sb(db, 882, 111) in
  let w19 = mh_sb(db, 883, 95) in
  let w20 = mh_sb(db, 884, 102) in
  let w21 = mh_sb(db, 885, 117) in
  let w22 = mh_sb(db, 886, 108) in
  let w23 = mh_sb(db, 887, 108) in
  let w24 = mh_sb(db, 888, 95) in
  let w25 = mh_sb(db, 889, 120) in
  let w26 = mh_sb(db, 890, 49) in
  let w27 = mh_sb(db, 891, 48) in
  let w28 = mh_sb(db, 892, 48) in
  let w29 = mh_sb(db, 893, 34) in
  let w30 = mh_sb(db, 894, 58) in
  let w31 = mh_sb(db, 895, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31) & 0;

effect(mmap) fn dpp_str_23(db:int) -> int =
  let w0 = mh_sb(db, 912, 44) in
  let w1 = mh_sb(db, 913, 34) in
  let w2 = mh_sb(db, 914, 105) in
  let w3 = mh_sb(db, 915, 111) in
  let w4 = mh_sb(db, 916, 95) in
  let w5 = mh_sb(db, 917, 115) in
  let w6 = mh_sb(db, 918, 111) in
  let w7 = mh_sb(db, 919, 109) in
  let w8 = mh_sb(db, 920, 101) in
  let w9 = mh_sb(db, 921, 95) in
  let w10 = mh_sb(db, 922, 120) in
  let w11 = mh_sb(db, 923, 49) in
  let w12 = mh_sb(db, 924, 48) in
  let w13 = mh_sb(db, 925, 48) in
  let w14 = mh_sb(db, 926, 34) in
  let w15 = mh_sb(db, 927, 58) in
  let w16 = mh_sb(db, 928, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16) & 0;

effect(mmap) fn dpp_str_24(db:int) -> int =
  let w0 = mh_sb(db, 944, 44) in
  let w1 = mh_sb(db, 945, 34) in
  let w2 = mh_sb(db, 946, 108) in
  let w3 = mh_sb(db, 947, 111) in
  let w4 = mh_sb(db, 948, 97) in
  let w5 = mh_sb(db, 949, 100) in
  let w6 = mh_sb(db, 950, 49) in
  let w7 = mh_sb(db, 951, 95) in
  let w8 = mh_sb(db, 952, 120) in
  let w9 = mh_sb(db, 953, 49) in
  let w10 = mh_sb(db, 954, 48) in
  let w11 = mh_sb(db, 955, 48) in
  let w12 = mh_sb(db, 956, 34) in
  let w13 = mh_sb(db, 957, 58) in
  let w14 = mh_sb(db, 958, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0;

effect(mmap) fn dpp_str_25(db:int) -> int =
  let w0 = mh_sb(db, 976, 44) in
  let w1 = mh_sb(db, 977, 34) in
  let w2 = mh_sb(db, 978, 109) in
  let w3 = mh_sb(db, 979, 101) in
  let w4 = mh_sb(db, 980, 109) in
  let w5 = mh_sb(db, 981, 95) in
  let w6 = mh_sb(db, 982, 102) in
  let w7 = mh_sb(db, 983, 117) in
  let w8 = mh_sb(db, 984, 108) in
  let w9 = mh_sb(db, 985, 108) in
  let w10 = mh_sb(db, 986, 95) in
  let w11 = mh_sb(db, 987, 120) in
  let w12 = mh_sb(db, 988, 49) in
  let w13 = mh_sb(db, 989, 48) in
  let w14 = mh_sb(db, 990, 48) in
  let w15 = mh_sb(db, 991, 34) in
  let w16 = mh_sb(db, 992, 58) in
  let w17 = mh_sb(db, 993, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17) & 0;

effect(mmap) fn dpp_str_26(db:int) -> int =
  let w0 = mh_sb(db, 1008, 44) in
  let w1 = mh_sb(db, 1009, 34) in
  let w2 = mh_sb(db, 1010, 109) in
  let w3 = mh_sb(db, 1011, 111) in
  let w4 = mh_sb(db, 1012, 100) in
  let w5 = mh_sb(db, 1013, 101) in
  let w6 = mh_sb(db, 1014, 34) in
  let w7 = mh_sb(db, 1015, 58) in
  let w8 = mh_sb(db, 1016, 34) in
  let w9 = mh_sb(db, 1017, 100) in
  let w10 = mh_sb(db, 1018, 105) in
  let w11 = mh_sb(db, 1019, 115) in
  let w12 = mh_sb(db, 1020, 107) in
  let w13 = mh_sb(db, 1021, 45) in
  let w14 = mh_sb(db, 1022, 112) in
  let w15 = mh_sb(db, 1023, 114) in
  let w16 = mh_sb(db, 1024, 101) in
  let w17 = mh_sb(db, 1025, 115) in
  let w18 = mh_sb(db, 1026, 115) in
  let w19 = mh_sb(db, 1027, 117) in
  let w20 = mh_sb(db, 1028, 114) in
  let w21 = mh_sb(db, 1029, 101) in
  let w22 = mh_sb(db, 1030, 45) in
  let w23 = mh_sb(db, 1031, 112) in
  let w24 = mh_sb(db, 1032, 114) in
  let w25 = mh_sb(db, 1033, 101) in
  let w26 = mh_sb(db, 1034, 102) in
  let w27 = mh_sb(db, 1035, 108) in
  let w28 = mh_sb(db, 1036, 105) in
  let w29 = mh_sb(db, 1037, 103) in
  let w30 = mh_sb(db, 1038, 104) in
  let w31 = mh_sb(db, 1039, 116) in
  let w32 = mh_sb(db, 1040, 34) in
  let w33 = mh_sb(db, 1041, 44) in
  let w34 = mh_sb(db, 1042, 34) in
  let w35 = mh_sb(db, 1043, 111) in
  let w36 = mh_sb(db, 1044, 107) in
  let w37 = mh_sb(db, 1045, 34) in
  let w38 = mh_sb(db, 1046, 58) in
  let w39 = mh_sb(db, 1047, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39) & 0;

effect(mmap) fn dpp_str_27(db:int) -> int =
  let w0 = mh_sb(db, 1072, 44) in
  let w1 = mh_sb(db, 1073, 34) in
  let w2 = mh_sb(db, 1074, 112) in
  let w3 = mh_sb(db, 1075, 97) in
  let w4 = mh_sb(db, 1076, 116) in
  let w5 = mh_sb(db, 1077, 104) in
  let w6 = mh_sb(db, 1078, 115) in
  let w7 = mh_sb(db, 1079, 95) in
  let w8 = mh_sb(db, 1080, 111) in
  let w9 = mh_sb(db, 1081, 107) in
  let w10 = mh_sb(db, 1082, 34) in
  let w11 = mh_sb(db, 1083, 58) in
  let w12 = mh_sb(db, 1084, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12) & 0;

effect(mmap) fn dpp_str_28(db:int) -> int =
  let w0 = mh_sb(db, 1104, 44) in
  let w1 = mh_sb(db, 1105, 34) in
  let w2 = mh_sb(db, 1106, 112) in
  let w3 = mh_sb(db, 1107, 97) in
  let w4 = mh_sb(db, 1108, 116) in
  let w5 = mh_sb(db, 1109, 104) in
  let w6 = mh_sb(db, 1110, 115) in
  let w7 = mh_sb(db, 1111, 95) in
  let w8 = mh_sb(db, 1112, 116) in
  let w9 = mh_sb(db, 1113, 111) in
  let w10 = mh_sb(db, 1114, 116) in
  let w11 = mh_sb(db, 1115, 97) in
  let w12 = mh_sb(db, 1116, 108) in
  let w13 = mh_sb(db, 1117, 34) in
  let w14 = mh_sb(db, 1118, 58) in
  let w15 = mh_sb(db, 1119, 56) in
  let w16 = mh_sb(db, 1120, 44) in
  let w17 = mh_sb(db, 1121, 34) in
  let w18 = mh_sb(db, 1122, 114) in
  let w19 = mh_sb(db, 1123, 111) in
  let w20 = mh_sb(db, 1124, 111) in
  let w21 = mh_sb(db, 1125, 116) in
  let w22 = mh_sb(db, 1126, 95) in
  let w23 = mh_sb(db, 1127, 117) in
  let w24 = mh_sb(db, 1128, 115) in
  let w25 = mh_sb(db, 1129, 101) in
  let w26 = mh_sb(db, 1130, 100) in
  let w27 = mh_sb(db, 1131, 95) in
  let w28 = mh_sb(db, 1132, 120) in
  let w29 = mh_sb(db, 1133, 49) in
  let w30 = mh_sb(db, 1134, 48) in
  let w31 = mh_sb(db, 1135, 48) in
  let w32 = mh_sb(db, 1136, 34) in
  let w33 = mh_sb(db, 1137, 58) in
  let w34 = mh_sb(db, 1138, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34) & 0;

effect(mmap) fn dpp_str_29(db:int) -> int =
  let w0 = mh_sb(db, 1152, 44) in
  let w1 = mh_sb(db, 1153, 34) in
  let w2 = mh_sb(db, 1154, 115) in
  let w3 = mh_sb(db, 1155, 101) in
  let w4 = mh_sb(db, 1156, 118) in
  let w5 = mh_sb(db, 1157, 101) in
  let w6 = mh_sb(db, 1158, 114) in
  let w7 = mh_sb(db, 1159, 105) in
  let w8 = mh_sb(db, 1160, 116) in
  let w9 = mh_sb(db, 1161, 121) in
  let w10 = mh_sb(db, 1162, 34) in
  let w11 = mh_sb(db, 1163, 58) in
  let w12 = mh_sb(db, 1164, 34) in
  let w13 = mh_sb(db, 1165, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13) & 0;

effect(mmap) fn dpp_str_30(db:int) -> int =
  let w0 = mh_sb(db, 1184, 34) in
  let w1 = mh_sb(db, 1185, 125) in
  let w2 = mh_sb(db, 1186, 10) in
  let w3 = mh_sb(db, 1187, 0) in
  (w0 + w1 + w2 + w3) & 0;

effect(mmap) fn dpp_str_31(db:int) -> int =
  let w0 = mh_sb(db, 1200, 116) in
  let w1 = mh_sb(db, 1201, 114) in
  let w2 = mh_sb(db, 1202, 117) in
  let w3 = mh_sb(db, 1203, 101) in
  let w4 = mh_sb(db, 1204, 0) in
  (w0 + w1 + w2 + w3 + w4) & 0;

effect(mmap) fn dpp_str_32(db:int) -> int =
  let w0 = mh_sb(db, 1216, 102) in
  let w1 = mh_sb(db, 1217, 97) in
  let w2 = mh_sb(db, 1218, 108) in
  let w3 = mh_sb(db, 1219, 115) in
  let w4 = mh_sb(db, 1220, 101) in
  let w5 = mh_sb(db, 1221, 0) in
  (w0 + w1 + w2 + w3 + w4 + w5) & 0;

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


effect(mmap) fn dpp_out_ch(db:int, ch:int) -> int =
  let n = mh_rd64(db, 4096) in
  n >= 1530 ? 0 : (
    let w = mh_sb(db, 2560 + n, ch) in
    mh_wr64(db, 4096, n + 1) + (w & 0)
  );

effect(mmap) fn dpp_out_cstr_step(db:int, i:int) -> int =
  let done = mh_rd64(db, 4184) in
  done != 0 ? db : (
    let src = mh_rd64(db, 4160) in
    let c = mh_gb(db, src + i) in
    c == 0 ? (let z = mh_wr64(db, 4184, 1) in db + (z & 0)) : (
      let w = dpp_out_ch(db, c) in
      db + (w & 0)
    )
  );

effect(mmap) fn dpp_out_cstr(db:int, src:int) -> int =
  let z0 = mh_wr64(db, 4160, src) in
  let z1 = mh_wr64(db, 4184, 0) in
  let z2 = iterate(dpp_out_cstr_step, 128, db + ((z0 + z1) & 0)) in
  z2 & 0;

effect(mmap) fn dpp_out_uint_step(db:int, i:int) -> int =
  let p = mh_rd64(db, 4128) in
  p == 0 ? db : (
    let x = mh_rd64(db, 4144) in
    let d = (x / p) % 10 in
    let w = dpp_out_ch(db, 48 + d) in
    let z = mh_wr64(db, 4128, p / 10) in
    db + ((w + z) & 0)
  );

effect(mmap) fn dpp_findp_step(db:int, i:int) -> int =
  let x = mh_rd64(db, 4144) in
  let p = mh_rd64(db, 4128) in
  x / p >= 10 ? (let z = mh_wr64(db, 4128, p * 10) in db + (z & 0)) : db;

effect(mmap) fn dpp_out_uint(db:int, v:int) -> int =
  v <= 0 ? dpp_out_ch(db, 48) : (
    let z0 = mh_wr64(db, 4144, v) in
    let z1 = mh_wr64(db, 4128, 1) in
    let z2 = iterate(dpp_findp_step, 20, db + ((z0 + z1) & 0)) in
    let z3 = iterate(dpp_out_uint_step, 20, db + (z2 & 0)) in
    z3 & 0
  );

effect(mmap, openat, close) fn dpp_open_nofollow_ok(db:int, path_off:int) -> int =
  let fd = sys_openat(-100, db + path_off, 131072, 0) in
  fd < 0 ? 0 : (
    let c = sys_close(fd) in
    1 + (c & 0)
  );

effect(mmap, openat, read, close) fn dpp_read_nofollow(db:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, db + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let n = sys_read(fd, db + dst_off, max_len - 1) in
    let c = sys_close(fd) in
    n < 0 ? -1 : (
      let z = mh_sb(db, dst_off + n, 0) in
      n + ((c + z) & 0)
    )
  );

effect(mmap) fn dpp_copy_rel_step(db:int, i:int) -> int =
  let done = mh_rd64(db, 4184) in
  done != 0 ? db : (
    let rel = mh_rd64(db, 4160) in
    let rlen = mh_rd64(db, 4176) in
    let c = mh_gb(db, rel + i) in
    let w = mh_sb(db, 2048 + rlen + i, c) in
    c == 0 ? (let z = mh_wr64(db, 4184, 1) in db + ((w + z) & 0)) : db + (w & 0)
  );

effect(mmap) fn dpp_skip_sp_step(db:int, i:int) -> int =
  let pos = mh_rd64(db, 4104) in
  let lim = mh_rd64(db, 4112) in
  pos >= lim ? db : (
    let c = mh_gb(db, pos) in
    (c == 32 || c == 9) ? (let z = mh_wr64(db, 4104, pos + 1) in db + (z & 0)) : db
  );

effect(mmap) fn dpp_parse_int_step(db:int, i:int) -> int =
  let done = mh_rd64(db, 4184) in
  done != 0 ? db : (
    let pos = mh_rd64(db, 4104) in
    let lim = mh_rd64(db, 4112) in
    pos >= lim ? (let z = mh_wr64(db, 4184, 1) in db + (z & 0)) : (
      let c = mh_gb(db, pos) in
      (c >= 48 && c <= 57) ? (
        let z0 = mh_wr64(db, 4144, mh_rd64(db, 4144) * 10 + (c - 48)) in
        let z1 = mh_wr64(db, 4152, mh_rd64(db, 4152) + 1) in
        let z2 = mh_wr64(db, 4104, pos + 1) in
        db + ((z0 + z1 + z2) & 0)
      ) : (let z = mh_wr64(db, 4184, 1) in db + (z & 0))
    )
  );

effect(mmap) fn dpp_parse_centi(db:int, pos:int, lim:int) -> int =
  let z0 = mh_wr64(db, 4104, pos) in
  let z1 = mh_wr64(db, 4112, lim) in
  let z2 = mh_wr64(db, 4144, 0) in
  let z3 = mh_wr64(db, 4152, 0) in
  let z4 = mh_wr64(db, 4184, 0) in
  let s0 = iterate(dpp_skip_sp_step, 16, db + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  let s1 = iterate(dpp_parse_int_step, 16, db + (s0 & 0)) in
  let cnt = mh_rd64(db, 4152) in
  let acc = mh_rd64(db, 4144) in
  let p = mh_rd64(db, 4104) in
  cnt == 0 ? -1 + (s1 & 0) : (
    (p < lim && mh_gb(db, p) == 46) ? (
      let d1 = (p + 1 < lim) ? mh_gb(db, p + 1) : 0 in
      (d1 >= 48 && d1 <= 57) ? (
        let d2 = (p + 2 < lim) ? mh_gb(db, p + 2) : 0 in
        (d2 >= 48 && d2 <= 57) ?
          acc * 100 + (d1 - 48) * 10 + (d2 - 48) + (s1 & 0) :
          acc * 100 + (d1 - 48) * 10 + (s1 & 0)
      ) : acc * 100 + (s1 & 0)
    ) : acc * 100 + (s1 & 0)
  );

effect(mmap) fn dpp_match_sub_step(db:int, i:int) -> int =
  let ok = mh_rd64(db, 4136) in
  ok == 0 ? db : (
    let klen = mh_rd64(db, 4128) in
    i >= klen ? db : (
      let pos = mh_rd64(db, 4104) in
      let lim = mh_rd64(db, 4112) in
      let key = mh_rd64(db, 4120) in
      pos + i >= lim ? (let z = mh_wr64(db, 4136, 0) in db + (z & 0)) : (
        mh_gb(db, pos + i) == mh_gb(db, key + i) ? db : (let z = mh_wr64(db, 4136, 0) in db + (z & 0))
      )
    )
  );

effect(mmap) fn dpp_find_sub_step(db:int, i:int) -> int =
  let found = mh_rd64(db, 4152) in
  found >= 0 ? db : (
    let pos = mh_rd64(db, 4104) in
    let lim = mh_rd64(db, 4112) in
    let klen = mh_rd64(db, 4128) in
    pos + klen > lim ? db : (
      let z0 = mh_wr64(db, 4136, 1) in
      let s0 = iterate(dpp_match_sub_step, 32, db + (z0 & 0)) in
      mh_rd64(db, 4136) == 1 ?
        (let z1 = mh_wr64(db, 4152, pos + klen) in db + ((s0 + z1) & 0)) :
        (let z2 = mh_wr64(db, 4104, pos + 1) in db + ((s0 + z2) & 0))
    )
  );

effect(mmap) fn dpp_find_sub(db:int, start:int, lim:int, key_off:int) -> int =
  let klen = mh_cstr_len(db, key_off, 32) in
  klen == 0 ? -1 : (
    let z0 = mh_wr64(db, 4104, start) in
    let z1 = mh_wr64(db, 4112, lim) in
    let z2 = mh_wr64(db, 4120, key_off) in
    let z3 = mh_wr64(db, 4128, klen) in
    let z4 = mh_wr64(db, 4152, -1) in
    let s0 = iterate(dpp_find_sub_step, 16384, db + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    mh_rd64(db, 4152) + (s0 & 0)
  );

effect(mmap) fn dpp_parse_psi_avg10(db:int, buf_off:int, len:int, key_off:int) -> int =
  len <= 0 ? 0 : (
    let p = dpp_find_sub(db, buf_off, buf_off + len, key_off) in
    p < 0 ? 0 : (
      let v = dpp_parse_centi(db, p, buf_off + len) in
      v < 0 ? 0 : v
    )
  );

fn dpp_severity(used_bp:int, high_bp:int, crit_bp:int, emerg_bp:int) -> int =
  used_bp >= emerg_bp ? 3 : (
    used_bp >= crit_bp ? 2 : (
      used_bp >= high_bp ? 1 : 0
    )
  );

fn dpp_check_admission(load1_x100:int, cpu_some:int, io_full:int, io_some:int, mem_full:int) -> int =
  (load1_x100 <= 4800 && cpu_some <= 3500 && io_full <= 200 && io_some <= 2000 && mem_full <= 100) ? 1 : 0;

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

effect(mmap) fn dpp_prep_path(db:int, ib:int, root_off:int, rel_off:int) -> int =
  let rlen = root_off < 0 ? 0 : mh_cstr_len(ib, root_off, 240) in
  let z0 = mh_wr64(db, 4160, rel_off) in
  let z1 = mh_wr64(db, 4176, rlen) in
  let z2 = mh_wr64(db, 4184, 0) in
  let s0 = iterate(dpp_copy_rel_step, 128, db + ((z0 + z1 + z2) & 0)) in
  s0 & 0;

effect(mmap) fn dpp_copy_ib_to_db_step(db:int, i:int) -> int =
  let rlen = mh_rd64(db, 4176) in
  i >= rlen ? db : (
    let ib = mh_rd64(db, 4168) in
    let ro = mh_rd64(db, 4160) in
    let w = mh_sb(db, 2048 + i, mh_gb(ib, ro + i)) in
    db + (w & 0)
  );

effect(mmap) fn dpp_join_full(db:int, ib:int, root_off:int, rel_off:int) -> int =
  let rlen = root_off < 0 ? 0 : mh_cstr_len(ib, root_off, 240) in
  let z0 = mh_wr64(db, 4168, ib) in
  let z1 = mh_wr64(db, 4160, root_off) in
  let z2 = mh_wr64(db, 4176, rlen) in
  let s0 = rlen > 0 ? iterate(dpp_copy_ib_to_db_step, 240, db + ((z0 + z1 + z2) & 0)) : db in
  let s1 = dpp_prep_path(db, ib, root_off, rel_off) in
  (s0 + s1) & 0;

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
  let z0 = mh_wr64(db, 4096, 0) in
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
  let out_len = mh_rd64(db, 4096) in
  let w = sys_write(1, db + 2560, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + j5 + j6 + j7 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + o10 + o11 + o12 + o13 + o14 + o15 + o16 + o17 + o18 + o19 + o20 + w) & 0);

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
effect(mmap) fn ugp_init_cli(ub:int) -> int =
  let c00 = mh_sb(ub, 0, 45) in
  let c01 = mh_sb(ub, 1, 45) in
  let c02 = mh_sb(ub, 2, 117) in
  let c03 = mh_sb(ub, 3, 115) in
  let c04 = mh_sb(ub, 4, 97) in
  let c05 = mh_sb(ub, 5, 103) in
  let c06 = mh_sb(ub, 6, 101) in
  let c07 = mh_sb(ub, 7, 45) in
  let c08 = mh_sb(ub, 8, 103) in
  let c09 = mh_sb(ub, 9, 114) in
  let c010 = mh_sb(ub, 10, 97) in
  let c011 = mh_sb(ub, 11, 112) in
  let c012 = mh_sb(ub, 12, 104) in
  let c013 = mh_sb(ub, 13, 45) in
  let c014 = mh_sb(ub, 14, 112) in
  let c015 = mh_sb(ub, 15, 114) in
  let c016 = mh_sb(ub, 16, 101) in
  let c017 = mh_sb(ub, 17, 102) in
  let c018 = mh_sb(ub, 18, 108) in
  let c019 = mh_sb(ub, 19, 105) in
  let c020 = mh_sb(ub, 20, 103) in
  let c021 = mh_sb(ub, 21, 104) in
  let c022 = mh_sb(ub, 22, 116) in
  let c023 = mh_sb(ub, 23, 0) in
  let c0s = (c00 + c01 + c02 + c03 + c04 + c05 + c06 + c07 + c08 + c09 + c010 + c011 + c012 + c013 + c014 + c015 + c016 + c017 + c018 + c019 + c020 + c021 + c022 + c023) & 0 in
  let c10 = mh_sb(ub, 64, 45) in
  let c11 = mh_sb(ub, 65, 45) in
  let c12 = mh_sb(ub, 66, 117) in
  let c13 = mh_sb(ub, 67, 115) in
  let c14 = mh_sb(ub, 68, 97) in
  let c15 = mh_sb(ub, 69, 103) in
  let c16 = mh_sb(ub, 70, 101) in
  let c17 = mh_sb(ub, 71, 45) in
  let c18 = mh_sb(ub, 72, 103) in
  let c19 = mh_sb(ub, 73, 114) in
  let c110 = mh_sb(ub, 74, 97) in
  let c111 = mh_sb(ub, 75, 112) in
  let c112 = mh_sb(ub, 76, 104) in
  let c113 = mh_sb(ub, 77, 45) in
  let c114 = mh_sb(ub, 78, 112) in
  let c115 = mh_sb(ub, 79, 114) in
  let c116 = mh_sb(ub, 80, 101) in
  let c117 = mh_sb(ub, 81, 102) in
  let c118 = mh_sb(ub, 82, 108) in
  let c119 = mh_sb(ub, 83, 105) in
  let c120 = mh_sb(ub, 84, 103) in
  let c121 = mh_sb(ub, 85, 104) in
  let c122 = mh_sb(ub, 86, 116) in
  let c123 = mh_sb(ub, 87, 45) in
  let c124 = mh_sb(ub, 88, 115) in
  let c125 = mh_sb(ub, 89, 101) in
  let c126 = mh_sb(ub, 90, 108) in
  let c127 = mh_sb(ub, 91, 102) in
  let c128 = mh_sb(ub, 92, 116) in
  let c129 = mh_sb(ub, 93, 101) in
  let c130 = mh_sb(ub, 94, 115) in
  let c131 = mh_sb(ub, 95, 116) in
  let c132 = mh_sb(ub, 96, 0) in
  let c1s = (c10 + c11 + c12 + c13 + c14 + c15 + c16 + c17 + c18 + c19 + c110 + c111 + c112 + c113 + c114 + c115 + c116 + c117 + c118 + c119 + c120 + c121 + c122 + c123 + c124 + c125 + c126 + c127 + c128 + c129 + c130 + c131 + c132) & 0 in
  let c20 = mh_sb(ub, 128, 45) in
  let c21 = mh_sb(ub, 129, 45) in
  let c22 = mh_sb(ub, 130, 100) in
  let c23 = mh_sb(ub, 131, 114) in
  let c24 = mh_sb(ub, 132, 121) in
  let c25 = mh_sb(ub, 133, 45) in
  let c26 = mh_sb(ub, 134, 114) in
  let c27 = mh_sb(ub, 135, 117) in
  let c28 = mh_sb(ub, 136, 110) in
  let c29 = mh_sb(ub, 137, 0) in
  let c2s = (c20 + c21 + c22 + c23 + c24 + c25 + c26 + c27 + c28 + c29) & 0 in
  let c30 = mh_sb(ub, 192, 45) in
  let c31 = mh_sb(ub, 193, 45) in
  let c32 = mh_sb(ub, 194, 99) in
  let c33 = mh_sb(ub, 195, 104) in
  let c34 = mh_sb(ub, 196, 101) in
  let c35 = mh_sb(ub, 197, 99) in
  let c36 = mh_sb(ub, 198, 107) in
  let c37 = mh_sb(ub, 199, 45) in
  let c38 = mh_sb(ub, 200, 114) in
  let c39 = mh_sb(ub, 201, 111) in
  let c310 = mh_sb(ub, 202, 111) in
  let c311 = mh_sb(ub, 203, 116) in
  let c312 = mh_sb(ub, 204, 0) in
  let c3s = (c30 + c31 + c32 + c33 + c34 + c35 + c36 + c37 + c38 + c39 + c310 + c311 + c312) & 0 in
  let c40 = mh_sb(ub, 256, 117) in
  let c41 = mh_sb(ub, 257, 115) in
  let c42 = mh_sb(ub, 258, 97) in
  let c43 = mh_sb(ub, 259, 103) in
  let c44 = mh_sb(ub, 260, 101) in
  let c45 = mh_sb(ub, 261, 45) in
  let c46 = mh_sb(ub, 262, 103) in
  let c47 = mh_sb(ub, 263, 114) in
  let c48 = mh_sb(ub, 264, 97) in
  let c49 = mh_sb(ub, 265, 112) in
  let c410 = mh_sb(ub, 266, 104) in
  let c411 = mh_sb(ub, 267, 45) in
  let c412 = mh_sb(ub, 268, 112) in
  let c413 = mh_sb(ub, 269, 114) in
  let c414 = mh_sb(ub, 270, 101) in
  let c415 = mh_sb(ub, 271, 102) in
  let c416 = mh_sb(ub, 272, 108) in
  let c417 = mh_sb(ub, 273, 105) in
  let c418 = mh_sb(ub, 274, 103) in
  let c419 = mh_sb(ub, 275, 104) in
  let c420 = mh_sb(ub, 276, 116) in
  let c421 = mh_sb(ub, 277, 58) in
  let c422 = mh_sb(ub, 278, 32) in
  let c423 = mh_sb(ub, 279, 105) in
  let c424 = mh_sb(ub, 280, 110) in
  let c425 = mh_sb(ub, 281, 118) in
  let c426 = mh_sb(ub, 282, 97) in
  let c427 = mh_sb(ub, 283, 108) in
  let c428 = mh_sb(ub, 284, 105) in
  let c429 = mh_sb(ub, 285, 100) in
  let c430 = mh_sb(ub, 286, 32) in
  let c431 = mh_sb(ub, 287, 97) in
  let c432 = mh_sb(ub, 288, 114) in
  let c433 = mh_sb(ub, 289, 103) in
  let c434 = mh_sb(ub, 290, 115) in
  let c435 = mh_sb(ub, 291, 32) in
  let c436 = mh_sb(ub, 292, 40) in
  let c437 = mh_sb(ub, 293, 114) in
  let c438 = mh_sb(ub, 294, 99) in
  let c439 = mh_sb(ub, 295, 61) in
  let c440 = mh_sb(ub, 296, 54) in
  let c441 = mh_sb(ub, 297, 52) in
  let c442 = mh_sb(ub, 298, 41) in
  let c443 = mh_sb(ub, 299, 10) in
  let c444 = mh_sb(ub, 300, 0) in
  let c4s = (c40 + c41 + c42 + c43 + c44 + c45 + c46 + c47 + c48 + c49 + c410 + c411 + c412 + c413 + c414 + c415 + c416 + c417 + c418 + c419 + c420 + c421 + c422 + c423 + c424 + c425 + c426 + c427 + c428 + c429 + c430 + c431 + c432 + c433 + c434 + c435 + c436 + c437 + c438 + c439 + c440 + c441 + c442 + c443 + c444) & 0 in
  let c50 = mh_sb(ub, 384, 45) in
  let c51 = mh_sb(ub, 385, 45) in
  let c52 = mh_sb(ub, 386, 117) in
  let c53 = mh_sb(ub, 387, 115) in
  let c54 = mh_sb(ub, 388, 97) in
  let c55 = mh_sb(ub, 389, 103) in
  let c56 = mh_sb(ub, 390, 101) in
  let c57 = mh_sb(ub, 391, 45) in
  let c58 = mh_sb(ub, 392, 103) in
  let c59 = mh_sb(ub, 393, 114) in
  let c510 = mh_sb(ub, 394, 97) in
  let c511 = mh_sb(ub, 395, 112) in
  let c512 = mh_sb(ub, 396, 104) in
  let c513 = mh_sb(ub, 397, 45) in
  let c514 = mh_sb(ub, 398, 112) in
  let c515 = mh_sb(ub, 399, 114) in
  let c516 = mh_sb(ub, 400, 101) in
  let c517 = mh_sb(ub, 401, 102) in
  let c518 = mh_sb(ub, 402, 108) in
  let c519 = mh_sb(ub, 403, 105) in
  let c520 = mh_sb(ub, 404, 103) in
  let c521 = mh_sb(ub, 405, 104) in
  let c522 = mh_sb(ub, 406, 116) in
  let c523 = mh_sb(ub, 407, 0) in
  let c5s = (c50 + c51 + c52 + c53 + c54 + c55 + c56 + c57 + c58 + c59 + c510 + c511 + c512 + c513 + c514 + c515 + c516 + c517 + c518 + c519 + c520 + c521 + c522 + c523) & 0 in
  (c0s + c1s + c2s + c3s + c4s + c5s) & 0;

effect(mmap) fn ugp_init_data_a(ud:int) -> int =
  let p00 = mh_sb(ud, 0, 47) in
  let p01 = mh_sb(ud, 1, 111) in
  let p02 = mh_sb(ud, 2, 112) in
  let p03 = mh_sb(ud, 3, 116) in
  let p04 = mh_sb(ud, 4, 47) in
  let p05 = mh_sb(ud, 5, 115) in
  let p06 = mh_sb(ud, 6, 101) in
  let p07 = mh_sb(ud, 7, 114) in
  let p08 = mh_sb(ud, 8, 118) in
  let p09 = mh_sb(ud, 9, 101) in
  let p010 = mh_sb(ud, 10, 114) in
  let p011 = mh_sb(ud, 11, 45) in
  let p012 = mh_sb(ud, 12, 115) in
  let p013 = mh_sb(ud, 13, 116) in
  let p014 = mh_sb(ud, 14, 111) in
  let p015 = mh_sb(ud, 15, 114) in
  let p016 = mh_sb(ud, 16, 97) in
  let p017 = mh_sb(ud, 17, 103) in
  let p018 = mh_sb(ud, 18, 101) in
  let p019 = mh_sb(ud, 19, 45) in
  let p020 = mh_sb(ud, 20, 103) in
  let p021 = mh_sb(ud, 21, 99) in
  let p022 = mh_sb(ud, 22, 47) in
  let p023 = mh_sb(ud, 23, 98) in
  let p024 = mh_sb(ud, 24, 105) in
  let p025 = mh_sb(ud, 25, 110) in
  let p026 = mh_sb(ud, 26, 47) in
  let p027 = mh_sb(ud, 27, 117) in
  let p028 = mh_sb(ud, 28, 115) in
  let p029 = mh_sb(ud, 29, 97) in
  let p030 = mh_sb(ud, 30, 103) in
  let p031 = mh_sb(ud, 31, 101) in
  let p032 = mh_sb(ud, 32, 45) in
  let p033 = mh_sb(ud, 33, 103) in
  let p034 = mh_sb(ud, 34, 114) in
  let p035 = mh_sb(ud, 35, 97) in
  let p036 = mh_sb(ud, 36, 112) in
  let p037 = mh_sb(ud, 37, 104) in
  let p038 = mh_sb(ud, 38, 46) in
  let p039 = mh_sb(ud, 39, 112) in
  let p040 = mh_sb(ud, 40, 121) in
  let p041 = mh_sb(ud, 41, 0) in
  let p0s = (p00 + p01 + p02 + p03 + p04 + p05 + p06 + p07 + p08 + p09 + p010 + p011 + p012 + p013 + p014 + p015 + p016 + p017 + p018 + p019 + p020 + p021 + p022 + p023 + p024 + p025 + p026 + p027 + p028 + p029 + p030 + p031 + p032 + p033 + p034 + p035 + p036 + p037 + p038 + p039 + p040 + p041) & 0 in
  let p10 = mh_sb(ud, 128, 47) in
  let p11 = mh_sb(ud, 129, 118) in
  let p12 = mh_sb(ud, 130, 97) in
  let p13 = mh_sb(ud, 131, 114) in
  let p14 = mh_sb(ud, 132, 47) in
  let p15 = mh_sb(ud, 133, 108) in
  let p16 = mh_sb(ud, 134, 105) in
  let p17 = mh_sb(ud, 135, 98) in
  let p18 = mh_sb(ud, 136, 47) in
  let p19 = mh_sb(ud, 137, 115) in
  let p110 = mh_sb(ud, 138, 101) in
  let p111 = mh_sb(ud, 139, 114) in
  let p112 = mh_sb(ud, 140, 118) in
  let p113 = mh_sb(ud, 141, 101) in
  let p114 = mh_sb(ud, 142, 114) in
  let p115 = mh_sb(ud, 143, 45) in
  let p116 = mh_sb(ud, 144, 115) in
  let p117 = mh_sb(ud, 145, 116) in
  let p118 = mh_sb(ud, 146, 111) in
  let p119 = mh_sb(ud, 147, 114) in
  let p120 = mh_sb(ud, 148, 97) in
  let p121 = mh_sb(ud, 149, 103) in
  let p122 = mh_sb(ud, 150, 101) in
  let p123 = mh_sb(ud, 151, 45) in
  let p124 = mh_sb(ud, 152, 103) in
  let p125 = mh_sb(ud, 153, 99) in
  let p126 = mh_sb(ud, 154, 47) in
  let p127 = mh_sb(ud, 155, 117) in
  let p128 = mh_sb(ud, 156, 115) in
  let p129 = mh_sb(ud, 157, 97) in
  let p130 = mh_sb(ud, 158, 103) in
  let p131 = mh_sb(ud, 159, 101) in
  let p132 = mh_sb(ud, 160, 45) in
  let p133 = mh_sb(ud, 161, 103) in
  let p134 = mh_sb(ud, 162, 114) in
  let p135 = mh_sb(ud, 163, 97) in
  let p136 = mh_sb(ud, 164, 112) in
  let p137 = mh_sb(ud, 165, 104) in
  let p138 = mh_sb(ud, 166, 46) in
  let p139 = mh_sb(ud, 167, 106) in
  let p140 = mh_sb(ud, 168, 115) in
  let p141 = mh_sb(ud, 169, 111) in
  let p142 = mh_sb(ud, 170, 110) in
  let p143 = mh_sb(ud, 171, 0) in
  let p1s = (p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18 + p19 + p110 + p111 + p112 + p113 + p114 + p115 + p116 + p117 + p118 + p119 + p120 + p121 + p122 + p123 + p124 + p125 + p126 + p127 + p128 + p129 + p130 + p131 + p132 + p133 + p134 + p135 + p136 + p137 + p138 + p139 + p140 + p141 + p142 + p143) & 0 in
  let p20 = mh_sb(ud, 256, 47) in
  let p21 = mh_sb(ud, 257, 118) in
  let p22 = mh_sb(ud, 258, 97) in
  let p23 = mh_sb(ud, 259, 114) in
  let p24 = mh_sb(ud, 260, 47) in
  let p25 = mh_sb(ud, 261, 108) in
  let p26 = mh_sb(ud, 262, 111) in
  let p27 = mh_sb(ud, 263, 103) in
  let p28 = mh_sb(ud, 264, 47) in
  let p29 = mh_sb(ud, 265, 111) in
  let p210 = mh_sb(ud, 266, 112) in
  let p211 = mh_sb(ud, 267, 115) in
  let p212 = mh_sb(ud, 268, 47) in
  let p213 = mh_sb(ud, 269, 115) in
  let p214 = mh_sb(ud, 270, 101) in
  let p215 = mh_sb(ud, 271, 114) in
  let p216 = mh_sb(ud, 272, 118) in
  let p217 = mh_sb(ud, 273, 101) in
  let p218 = mh_sb(ud, 274, 114) in
  let p219 = mh_sb(ud, 275, 45) in
  let p220 = mh_sb(ud, 276, 115) in
  let p221 = mh_sb(ud, 277, 116) in
  let p222 = mh_sb(ud, 278, 111) in
  let p223 = mh_sb(ud, 279, 114) in
  let p224 = mh_sb(ud, 280, 97) in
  let p225 = mh_sb(ud, 281, 103) in
  let p226 = mh_sb(ud, 282, 101) in
  let p227 = mh_sb(ud, 283, 45) in
  let p228 = mh_sb(ud, 284, 103) in
  let p229 = mh_sb(ud, 285, 99) in
  let p230 = mh_sb(ud, 286, 47) in
  let p231 = mh_sb(ud, 287, 117) in
  let p232 = mh_sb(ud, 288, 115) in
  let p233 = mh_sb(ud, 289, 97) in
  let p234 = mh_sb(ud, 290, 103) in
  let p235 = mh_sb(ud, 291, 101) in
  let p236 = mh_sb(ud, 292, 45) in
  let p237 = mh_sb(ud, 293, 103) in
  let p238 = mh_sb(ud, 294, 114) in
  let p239 = mh_sb(ud, 295, 97) in
  let p240 = mh_sb(ud, 296, 112) in
  let p241 = mh_sb(ud, 297, 104) in
  let p242 = mh_sb(ud, 298, 46) in
  let p243 = mh_sb(ud, 299, 108) in
  let p244 = mh_sb(ud, 300, 111) in
  let p245 = mh_sb(ud, 301, 103) in
  let p246 = mh_sb(ud, 302, 0) in
  let p2s = (p20 + p21 + p22 + p23 + p24 + p25 + p26 + p27 + p28 + p29 + p210 + p211 + p212 + p213 + p214 + p215 + p216 + p217 + p218 + p219 + p220 + p221 + p222 + p223 + p224 + p225 + p226 + p227 + p228 + p229 + p230 + p231 + p232 + p233 + p234 + p235 + p236 + p237 + p238 + p239 + p240 + p241 + p242 + p243 + p244 + p245 + p246) & 0 in
  let p30 = mh_sb(ud, 384, 47) in
  let p31 = mh_sb(ud, 385, 101) in
  let p32 = mh_sb(ud, 386, 116) in
  let p33 = mh_sb(ud, 387, 99) in
  let p34 = mh_sb(ud, 388, 47) in
  let p35 = mh_sb(ud, 389, 115) in
  let p36 = mh_sb(ud, 390, 121) in
  let p37 = mh_sb(ud, 391, 115) in
  let p38 = mh_sb(ud, 392, 116) in
  let p39 = mh_sb(ud, 393, 101) in
  let p310 = mh_sb(ud, 394, 109) in
  let p311 = mh_sb(ud, 395, 100) in
  let p312 = mh_sb(ud, 396, 47) in
  let p313 = mh_sb(ud, 397, 115) in
  let p314 = mh_sb(ud, 398, 121) in
  let p315 = mh_sb(ud, 399, 115) in
  let p316 = mh_sb(ud, 400, 116) in
  let p317 = mh_sb(ud, 401, 101) in
  let p318 = mh_sb(ud, 402, 109) in
  let p319 = mh_sb(ud, 403, 47) in
  let p320 = mh_sb(ud, 404, 115) in
  let p321 = mh_sb(ud, 405, 101) in
  let p322 = mh_sb(ud, 406, 114) in
  let p323 = mh_sb(ud, 407, 118) in
  let p324 = mh_sb(ud, 408, 101) in
  let p325 = mh_sb(ud, 409, 114) in
  let p326 = mh_sb(ud, 410, 45) in
  let p327 = mh_sb(ud, 411, 115) in
  let p328 = mh_sb(ud, 412, 116) in
  let p329 = mh_sb(ud, 413, 111) in
  let p330 = mh_sb(ud, 414, 114) in
  let p331 = mh_sb(ud, 415, 97) in
  let p332 = mh_sb(ud, 416, 103) in
  let p333 = mh_sb(ud, 417, 101) in
  let p334 = mh_sb(ud, 418, 45) in
  let p335 = mh_sb(ud, 419, 103) in
  let p336 = mh_sb(ud, 420, 99) in
  let p337 = mh_sb(ud, 421, 45) in
  let p338 = mh_sb(ud, 422, 117) in
  let p339 = mh_sb(ud, 423, 115) in
  let p340 = mh_sb(ud, 424, 97) in
  let p341 = mh_sb(ud, 425, 103) in
  let p342 = mh_sb(ud, 426, 101) in
  let p343 = mh_sb(ud, 427, 45) in
  let p344 = mh_sb(ud, 428, 103) in
  let p345 = mh_sb(ud, 429, 114) in
  let p346 = mh_sb(ud, 430, 97) in
  let p347 = mh_sb(ud, 431, 112) in
  let p348 = mh_sb(ud, 432, 104) in
  let p349 = mh_sb(ud, 433, 46) in
  let p350 = mh_sb(ud, 434, 115) in
  let p351 = mh_sb(ud, 435, 101) in
  let p352 = mh_sb(ud, 436, 114) in
  let p353 = mh_sb(ud, 437, 118) in
  let p354 = mh_sb(ud, 438, 105) in
  let p355 = mh_sb(ud, 439, 99) in
  let p356 = mh_sb(ud, 440, 101) in
  let p357 = mh_sb(ud, 441, 0) in
  let p3s = (p30 + p31 + p32 + p33 + p34 + p35 + p36 + p37 + p38 + p39 + p310 + p311 + p312 + p313 + p314 + p315 + p316 + p317 + p318 + p319 + p320 + p321 + p322 + p323 + p324 + p325 + p326 + p327 + p328 + p329 + p330 + p331 + p332 + p333 + p334 + p335 + p336 + p337 + p338 + p339 + p340 + p341 + p342 + p343 + p344 + p345 + p346 + p347 + p348 + p349 + p350 + p351 + p352 + p353 + p354 + p355 + p356 + p357) & 0 in
  let p40 = mh_sb(ud, 512, 47) in
  let p41 = mh_sb(ud, 513, 101) in
  let p42 = mh_sb(ud, 514, 116) in
  let p43 = mh_sb(ud, 515, 99) in
  let p44 = mh_sb(ud, 516, 47) in
  let p45 = mh_sb(ud, 517, 115) in
  let p46 = mh_sb(ud, 518, 121) in
  let p47 = mh_sb(ud, 519, 115) in
  let p48 = mh_sb(ud, 520, 116) in
  let p49 = mh_sb(ud, 521, 101) in
  let p410 = mh_sb(ud, 522, 109) in
  let p411 = mh_sb(ud, 523, 100) in
  let p412 = mh_sb(ud, 524, 47) in
  let p413 = mh_sb(ud, 525, 115) in
  let p414 = mh_sb(ud, 526, 121) in
  let p415 = mh_sb(ud, 527, 115) in
  let p416 = mh_sb(ud, 528, 116) in
  let p417 = mh_sb(ud, 529, 101) in
  let p418 = mh_sb(ud, 530, 109) in
  let p419 = mh_sb(ud, 531, 47) in
  let p420 = mh_sb(ud, 532, 115) in
  let p421 = mh_sb(ud, 533, 101) in
  let p422 = mh_sb(ud, 534, 114) in
  let p423 = mh_sb(ud, 535, 118) in
  let p424 = mh_sb(ud, 536, 101) in
  let p425 = mh_sb(ud, 537, 114) in
  let p426 = mh_sb(ud, 538, 45) in
  let p427 = mh_sb(ud, 539, 115) in
  let p428 = mh_sb(ud, 540, 116) in
  let p429 = mh_sb(ud, 541, 111) in
  let p430 = mh_sb(ud, 542, 114) in
  let p431 = mh_sb(ud, 543, 97) in
  let p432 = mh_sb(ud, 544, 103) in
  let p433 = mh_sb(ud, 545, 101) in
  let p434 = mh_sb(ud, 546, 45) in
  let p435 = mh_sb(ud, 547, 103) in
  let p436 = mh_sb(ud, 548, 99) in
  let p437 = mh_sb(ud, 549, 45) in
  let p438 = mh_sb(ud, 550, 117) in
  let p439 = mh_sb(ud, 551, 115) in
  let p440 = mh_sb(ud, 552, 97) in
  let p441 = mh_sb(ud, 553, 103) in
  let p442 = mh_sb(ud, 554, 101) in
  let p443 = mh_sb(ud, 555, 45) in
  let p444 = mh_sb(ud, 556, 103) in
  let p445 = mh_sb(ud, 557, 114) in
  let p446 = mh_sb(ud, 558, 97) in
  let p447 = mh_sb(ud, 559, 112) in
  let p448 = mh_sb(ud, 560, 104) in
  let p449 = mh_sb(ud, 561, 46) in
  let p450 = mh_sb(ud, 562, 116) in
  let p451 = mh_sb(ud, 563, 105) in
  let p452 = mh_sb(ud, 564, 109) in
  let p453 = mh_sb(ud, 565, 101) in
  let p454 = mh_sb(ud, 566, 114) in
  let p455 = mh_sb(ud, 567, 0) in
  let p4s = (p40 + p41 + p42 + p43 + p44 + p45 + p46 + p47 + p48 + p49 + p410 + p411 + p412 + p413 + p414 + p415 + p416 + p417 + p418 + p419 + p420 + p421 + p422 + p423 + p424 + p425 + p426 + p427 + p428 + p429 + p430 + p431 + p432 + p433 + p434 + p435 + p436 + p437 + p438 + p439 + p440 + p441 + p442 + p443 + p444 + p445 + p446 + p447 + p448 + p449 + p450 + p451 + p452 + p453 + p454 + p455) & 0 in
  let k00 = mh_sb(ud, 640, 115) in
  let k01 = mh_sb(ud, 641, 99) in
  let k02 = mh_sb(ud, 642, 104) in
  let k03 = mh_sb(ud, 643, 101) in
  let k04 = mh_sb(ud, 644, 109) in
  let k05 = mh_sb(ud, 645, 97) in
  let k06 = mh_sb(ud, 646, 0) in
  let k0s = (k00 + k01 + k02 + k03 + k04 + k05 + k06) & 0 in
  let k10 = mh_sb(ud, 672, 110) in
  let k11 = mh_sb(ud, 673, 111) in
  let k12 = mh_sb(ud, 674, 100) in
  let k13 = mh_sb(ud, 675, 101) in
  let k14 = mh_sb(ud, 676, 95) in
  let k15 = mh_sb(ud, 677, 99) in
  let k16 = mh_sb(ud, 678, 111) in
  let k17 = mh_sb(ud, 679, 117) in
  let k18 = mh_sb(ud, 680, 110) in
  let k19 = mh_sb(ud, 681, 116) in
  let k110 = mh_sb(ud, 682, 0) in
  let k1s = (k10 + k11 + k12 + k13 + k14 + k15 + k16 + k17 + k18 + k19 + k110) & 0 in
  let k20 = mh_sb(ud, 704, 104) in
  let k21 = mh_sb(ud, 705, 111) in
  let k22 = mh_sb(ud, 706, 116) in
  let k23 = mh_sb(ud, 707, 95) in
  let k24 = mh_sb(ud, 708, 110) in
  let k25 = mh_sb(ud, 709, 111) in
  let k26 = mh_sb(ud, 710, 100) in
  let k27 = mh_sb(ud, 711, 101) in
  let k28 = mh_sb(ud, 712, 115) in
  let k29 = mh_sb(ud, 713, 0) in
  let k2s = (k20 + k21 + k22 + k23 + k24 + k25 + k26 + k27 + k28 + k29) & 0 in
  let k30 = mh_sb(ud, 736, 119) in
  let k31 = mh_sb(ud, 737, 97) in
  let k32 = mh_sb(ud, 738, 114) in
  let k33 = mh_sb(ud, 739, 109) in
  let k34 = mh_sb(ud, 740, 95) in
  let k35 = mh_sb(ud, 741, 110) in
  let k36 = mh_sb(ud, 742, 111) in
  let k37 = mh_sb(ud, 743, 100) in
  let k38 = mh_sb(ud, 744, 101) in
  let k39 = mh_sb(ud, 745, 115) in
  let k310 = mh_sb(ud, 746, 0) in
  let k3s = (k30 + k31 + k32 + k33 + k34 + k35 + k36 + k37 + k38 + k39 + k310) & 0 in
  (p0s + p1s + p2s + p3s + p4s + k0s + k1s + k2s + k3s) & 0;

effect(mmap) fn ugp_init_data_b(ud:int) -> int =
  let o00 = mh_sb(ud, 768, 85) in
  let o01 = mh_sb(ud, 769, 83) in
  let o02 = mh_sb(ud, 770, 65) in
  let o03 = mh_sb(ud, 771, 71) in
  let o04 = mh_sb(ud, 772, 69) in
  let o05 = mh_sb(ud, 773, 95) in
  let o06 = mh_sb(ud, 774, 71) in
  let o07 = mh_sb(ud, 775, 82) in
  let o08 = mh_sb(ud, 776, 65) in
  let o09 = mh_sb(ud, 777, 80) in
  let o010 = mh_sb(ud, 778, 72) in
  let o011 = mh_sb(ud, 779, 95) in
  let o012 = mh_sb(ud, 780, 80) in
  let o013 = mh_sb(ud, 781, 82) in
  let o014 = mh_sb(ud, 782, 69) in
  let o015 = mh_sb(ud, 783, 70) in
  let o016 = mh_sb(ud, 784, 76) in
  let o017 = mh_sb(ud, 785, 73) in
  let o018 = mh_sb(ud, 786, 71) in
  let o019 = mh_sb(ud, 787, 72) in
  let o020 = mh_sb(ud, 788, 84) in
  let o021 = mh_sb(ud, 789, 32) in
  let o022 = mh_sb(ud, 790, 111) in
  let o023 = mh_sb(ud, 791, 107) in
  let o024 = mh_sb(ud, 792, 61) in
  let o025 = mh_sb(ud, 793, 0) in
  let o0s = (o00 + o01 + o02 + o03 + o04 + o05 + o06 + o07 + o08 + o09 + o010 + o011 + o012 + o013 + o014 + o015 + o016 + o017 + o018 + o019 + o020 + o021 + o022 + o023 + o024 + o025) & 0 in
  let o10 = mh_sb(ud, 832, 32) in
  let o11 = mh_sb(ud, 833, 112) in
  let o12 = mh_sb(ud, 834, 97) in
  let o13 = mh_sb(ud, 835, 116) in
  let o14 = mh_sb(ud, 836, 104) in
  let o15 = mh_sb(ud, 837, 115) in
  let o16 = mh_sb(ud, 838, 95) in
  let o17 = mh_sb(ud, 839, 111) in
  let o18 = mh_sb(ud, 840, 107) in
  let o19 = mh_sb(ud, 841, 61) in
  let o110 = mh_sb(ud, 842, 0) in
  let o1s = (o10 + o11 + o12 + o13 + o14 + o15 + o16 + o17 + o18 + o19 + o110) & 0 in
  let o20 = mh_sb(ud, 864, 47) in
  let o21 = mh_sb(ud, 865, 53) in
  let o22 = mh_sb(ud, 866, 32) in
  let o23 = mh_sb(ud, 867, 115) in
  let o24 = mh_sb(ud, 868, 99) in
  let o25 = mh_sb(ud, 869, 104) in
  let o26 = mh_sb(ud, 870, 101) in
  let o27 = mh_sb(ud, 871, 109) in
  let o28 = mh_sb(ud, 872, 97) in
  let o29 = mh_sb(ud, 873, 61) in
  let o210 = mh_sb(ud, 874, 0) in
  let o2s = (o20 + o21 + o22 + o23 + o24 + o25 + o26 + o27 + o28 + o29 + o210) & 0 in
  let o30 = mh_sb(ud, 896, 32) in
  let o31 = mh_sb(ud, 897, 110) in
  let o32 = mh_sb(ud, 898, 111) in
  let o33 = mh_sb(ud, 899, 100) in
  let o34 = mh_sb(ud, 900, 101) in
  let o35 = mh_sb(ud, 901, 95) in
  let o36 = mh_sb(ud, 902, 99) in
  let o37 = mh_sb(ud, 903, 111) in
  let o38 = mh_sb(ud, 904, 117) in
  let o39 = mh_sb(ud, 905, 110) in
  let o310 = mh_sb(ud, 906, 116) in
  let o311 = mh_sb(ud, 907, 61) in
  let o312 = mh_sb(ud, 908, 0) in
  let o3s = (o30 + o31 + o32 + o33 + o34 + o35 + o36 + o37 + o38 + o39 + o310 + o311 + o312) & 0 in
  let o40 = mh_sb(ud, 928, 32) in
  let o41 = mh_sb(ud, 929, 104) in
  let o42 = mh_sb(ud, 930, 111) in
  let o43 = mh_sb(ud, 931, 116) in
  let o44 = mh_sb(ud, 932, 95) in
  let o45 = mh_sb(ud, 933, 110) in
  let o46 = mh_sb(ud, 934, 111) in
  let o47 = mh_sb(ud, 935, 100) in
  let o48 = mh_sb(ud, 936, 101) in
  let o49 = mh_sb(ud, 937, 115) in
  let o410 = mh_sb(ud, 938, 61) in
  let o411 = mh_sb(ud, 939, 0) in
  let o4s = (o40 + o41 + o42 + o43 + o44 + o45 + o46 + o47 + o48 + o49 + o410 + o411) & 0 in
  let o50 = mh_sb(ud, 960, 32) in
  let o51 = mh_sb(ud, 961, 119) in
  let o52 = mh_sb(ud, 962, 97) in
  let o53 = mh_sb(ud, 963, 114) in
  let o54 = mh_sb(ud, 964, 109) in
  let o55 = mh_sb(ud, 965, 95) in
  let o56 = mh_sb(ud, 966, 110) in
  let o57 = mh_sb(ud, 967, 111) in
  let o58 = mh_sb(ud, 968, 100) in
  let o59 = mh_sb(ud, 969, 101) in
  let o510 = mh_sb(ud, 970, 115) in
  let o511 = mh_sb(ud, 971, 61) in
  let o512 = mh_sb(ud, 972, 0) in
  let o5s = (o50 + o51 + o52 + o53 + o54 + o55 + o56 + o57 + o58 + o59 + o510 + o511 + o512) & 0 in
  let o60 = mh_sb(ud, 992, 32) in
  let o61 = mh_sb(ud, 993, 106) in
  let o62 = mh_sb(ud, 994, 115) in
  let o63 = mh_sb(ud, 995, 111) in
  let o64 = mh_sb(ud, 996, 110) in
  let o65 = mh_sb(ud, 997, 95) in
  let o66 = mh_sb(ud, 998, 98) in
  let o67 = mh_sb(ud, 999, 121) in
  let o68 = mh_sb(ud, 1000, 116) in
  let o69 = mh_sb(ud, 1001, 101) in
  let o610 = mh_sb(ud, 1002, 115) in
  let o611 = mh_sb(ud, 1003, 61) in
  let o612 = mh_sb(ud, 1004, 0) in
  let o6s = (o60 + o61 + o62 + o63 + o64 + o65 + o66 + o67 + o68 + o69 + o610 + o611 + o612) & 0 in
  let o70 = mh_sb(ud, 1024, 116) in
  let o71 = mh_sb(ud, 1025, 114) in
  let o72 = mh_sb(ud, 1026, 117) in
  let o73 = mh_sb(ud, 1027, 101) in
  let o74 = mh_sb(ud, 1028, 0) in
  let o7s = (o70 + o71 + o72 + o73 + o74) & 0 in
  let o80 = mh_sb(ud, 1040, 102) in
  let o81 = mh_sb(ud, 1041, 97) in
  let o82 = mh_sb(ud, 1042, 108) in
  let o83 = mh_sb(ud, 1043, 115) in
  let o84 = mh_sb(ud, 1044, 101) in
  let o85 = mh_sb(ud, 1045, 0) in
  let o8s = (o80 + o81 + o82 + o83 + o84 + o85) & 0 in
  let o90 = mh_sb(ud, 1056, 10) in
  let o91 = mh_sb(ud, 1057, 0) in
  let o9s = (o90 + o91) & 0 in
  let s00 = mh_sb(ud, 1088, 85) in
  let s01 = mh_sb(ud, 1089, 83) in
  let s02 = mh_sb(ud, 1090, 65) in
  let s03 = mh_sb(ud, 1091, 71) in
  let s04 = mh_sb(ud, 1092, 69) in
  let s05 = mh_sb(ud, 1093, 95) in
  let s06 = mh_sb(ud, 1094, 71) in
  let s07 = mh_sb(ud, 1095, 82) in
  let s08 = mh_sb(ud, 1096, 65) in
  let s09 = mh_sb(ud, 1097, 80) in
  let s010 = mh_sb(ud, 1098, 72) in
  let s011 = mh_sb(ud, 1099, 95) in
  let s012 = mh_sb(ud, 1100, 80) in
  let s013 = mh_sb(ud, 1101, 82) in
  let s014 = mh_sb(ud, 1102, 69) in
  let s015 = mh_sb(ud, 1103, 70) in
  let s016 = mh_sb(ud, 1104, 76) in
  let s017 = mh_sb(ud, 1105, 73) in
  let s018 = mh_sb(ud, 1106, 71) in
  let s019 = mh_sb(ud, 1107, 72) in
  let s020 = mh_sb(ud, 1108, 84) in
  let s021 = mh_sb(ud, 1109, 95) in
  let s022 = mh_sb(ud, 1110, 83) in
  let s023 = mh_sb(ud, 1111, 69) in
  let s024 = mh_sb(ud, 1112, 76) in
  let s025 = mh_sb(ud, 1113, 70) in
  let s026 = mh_sb(ud, 1114, 84) in
  let s027 = mh_sb(ud, 1115, 69) in
  let s028 = mh_sb(ud, 1116, 83) in
  let s029 = mh_sb(ud, 1117, 84) in
  let s030 = mh_sb(ud, 1118, 61) in
  let s031 = mh_sb(ud, 1119, 80) in
  let s032 = mh_sb(ud, 1120, 65) in
  let s033 = mh_sb(ud, 1121, 83) in
  let s034 = mh_sb(ud, 1122, 83) in
  let s035 = mh_sb(ud, 1123, 32) in
  let s036 = mh_sb(ud, 1124, 111) in
  let s037 = mh_sb(ud, 1125, 107) in
  let s038 = mh_sb(ud, 1126, 61) in
  let s039 = mh_sb(ud, 1127, 53) in
  let s040 = mh_sb(ud, 1128, 47) in
  let s041 = mh_sb(ud, 1129, 53) in
  let s042 = mh_sb(ud, 1130, 10) in
  let s043 = mh_sb(ud, 1131, 0) in
  let s0s = (s00 + s01 + s02 + s03 + s04 + s05 + s06 + s07 + s08 + s09 + s010 + s011 + s012 + s013 + s014 + s015 + s016 + s017 + s018 + s019 + s020 + s021 + s022 + s023 + s024 + s025 + s026 + s027 + s028 + s029 + s030 + s031 + s032 + s033 + s034 + s035 + s036 + s037 + s038 + s039 + s040 + s041 + s042 + s043) & 0 in
  let s10 = mh_sb(ud, 1152, 85) in
  let s11 = mh_sb(ud, 1153, 83) in
  let s12 = mh_sb(ud, 1154, 65) in
  let s13 = mh_sb(ud, 1155, 71) in
  let s14 = mh_sb(ud, 1156, 69) in
  let s15 = mh_sb(ud, 1157, 95) in
  let s16 = mh_sb(ud, 1158, 71) in
  let s17 = mh_sb(ud, 1159, 82) in
  let s18 = mh_sb(ud, 1160, 65) in
  let s19 = mh_sb(ud, 1161, 80) in
  let s110 = mh_sb(ud, 1162, 72) in
  let s111 = mh_sb(ud, 1163, 95) in
  let s112 = mh_sb(ud, 1164, 80) in
  let s113 = mh_sb(ud, 1165, 82) in
  let s114 = mh_sb(ud, 1166, 69) in
  let s115 = mh_sb(ud, 1167, 70) in
  let s116 = mh_sb(ud, 1168, 76) in
  let s117 = mh_sb(ud, 1169, 73) in
  let s118 = mh_sb(ud, 1170, 71) in
  let s119 = mh_sb(ud, 1171, 72) in
  let s120 = mh_sb(ud, 1172, 84) in
  let s121 = mh_sb(ud, 1173, 95) in
  let s122 = mh_sb(ud, 1174, 83) in
  let s123 = mh_sb(ud, 1175, 69) in
  let s124 = mh_sb(ud, 1176, 76) in
  let s125 = mh_sb(ud, 1177, 70) in
  let s126 = mh_sb(ud, 1178, 84) in
  let s127 = mh_sb(ud, 1179, 69) in
  let s128 = mh_sb(ud, 1180, 83) in
  let s129 = mh_sb(ud, 1181, 84) in
  let s130 = mh_sb(ud, 1182, 61) in
  let s131 = mh_sb(ud, 1183, 70) in
  let s132 = mh_sb(ud, 1184, 65) in
  let s133 = mh_sb(ud, 1185, 73) in
  let s134 = mh_sb(ud, 1186, 76) in
  let s135 = mh_sb(ud, 1187, 10) in
  let s136 = mh_sb(ud, 1188, 0) in
  let s1s = (s10 + s11 + s12 + s13 + s14 + s15 + s16 + s17 + s18 + s19 + s110 + s111 + s112 + s113 + s114 + s115 + s116 + s117 + s118 + s119 + s120 + s121 + s122 + s123 + s124 + s125 + s126 + s127 + s128 + s129 + s130 + s131 + s132 + s133 + s134 + s135 + s136) & 0 in
  (o0s + o1s + o2s + o3s + o4s + o5s + o6s + o7s + o8s + o9s + s0s + s1s) & 0;

effect(mmap) fn ugp_init_data_c(ud:int) -> int =
  let j00 = mh_sb(ud, 1280, 123) in
  let j01 = mh_sb(ud, 1281, 34) in
  let j02 = mh_sb(ud, 1282, 110) in
  let j03 = mh_sb(ud, 1283, 111) in
  let j04 = mh_sb(ud, 1284, 100) in
  let j05 = mh_sb(ud, 1285, 101) in
  let j06 = mh_sb(ud, 1286, 115) in
  let j07 = mh_sb(ud, 1287, 34) in
  let j08 = mh_sb(ud, 1288, 58) in
  let j09 = mh_sb(ud, 1289, 123) in
  let j010 = mh_sb(ud, 1290, 34) in
  let j011 = mh_sb(ud, 1291, 97) in
  let j012 = mh_sb(ud, 1292, 34) in
  let j013 = mh_sb(ud, 1293, 58) in
  let j014 = mh_sb(ud, 1294, 123) in
  let j015 = mh_sb(ud, 1295, 34) in
  let j016 = mh_sb(ud, 1296, 115) in
  let j017 = mh_sb(ud, 1297, 99) in
  let j018 = mh_sb(ud, 1298, 104) in
  let j019 = mh_sb(ud, 1299, 101) in
  let j020 = mh_sb(ud, 1300, 109) in
  let j021 = mh_sb(ud, 1301, 97) in
  let j022 = mh_sb(ud, 1302, 34) in
  let j023 = mh_sb(ud, 1303, 58) in
  let j024 = mh_sb(ud, 1304, 57) in
  let j025 = mh_sb(ud, 1305, 57) in
  let j026 = mh_sb(ud, 1306, 44) in
  let j027 = mh_sb(ud, 1307, 34) in
  let j028 = mh_sb(ud, 1308, 110) in
  let j029 = mh_sb(ud, 1309, 111) in
  let j030 = mh_sb(ud, 1310, 100) in
  let j031 = mh_sb(ud, 1311, 101) in
  let j032 = mh_sb(ud, 1312, 95) in
  let j033 = mh_sb(ud, 1313, 99) in
  let j034 = mh_sb(ud, 1314, 111) in
  let j035 = mh_sb(ud, 1315, 117) in
  let j036 = mh_sb(ud, 1316, 110) in
  let j037 = mh_sb(ud, 1317, 116) in
  let j038 = mh_sb(ud, 1318, 34) in
  let j039 = mh_sb(ud, 1319, 58) in
  let j040 = mh_sb(ud, 1320, 57) in
  let j041 = mh_sb(ud, 1321, 57) in
  let j042 = mh_sb(ud, 1322, 57) in
  let j043 = mh_sb(ud, 1323, 125) in
  let j044 = mh_sb(ud, 1324, 125) in
  let j045 = mh_sb(ud, 1325, 44) in
  let j046 = mh_sb(ud, 1326, 34) in
  let j047 = mh_sb(ud, 1327, 115) in
  let j048 = mh_sb(ud, 1328, 99) in
  let j049 = mh_sb(ud, 1329, 104) in
  let j050 = mh_sb(ud, 1330, 101) in
  let j051 = mh_sb(ud, 1331, 109) in
  let j052 = mh_sb(ud, 1332, 97) in
  let j053 = mh_sb(ud, 1333, 34) in
  let j054 = mh_sb(ud, 1334, 58) in
  let j055 = mh_sb(ud, 1335, 49) in
  let j056 = mh_sb(ud, 1336, 44) in
  let j057 = mh_sb(ud, 1337, 34) in
  let j058 = mh_sb(ud, 1338, 110) in
  let j059 = mh_sb(ud, 1339, 111) in
  let j060 = mh_sb(ud, 1340, 100) in
  let j061 = mh_sb(ud, 1341, 101) in
  let j062 = mh_sb(ud, 1342, 95) in
  let j063 = mh_sb(ud, 1343, 99) in
  let j064 = mh_sb(ud, 1344, 111) in
  let j065 = mh_sb(ud, 1345, 117) in
  let j066 = mh_sb(ud, 1346, 110) in
  let j067 = mh_sb(ud, 1347, 116) in
  let j068 = mh_sb(ud, 1348, 34) in
  let j069 = mh_sb(ud, 1349, 58) in
  let j070 = mh_sb(ud, 1350, 55) in
  let j071 = mh_sb(ud, 1351, 51) in
  let j072 = mh_sb(ud, 1352, 44) in
  let j073 = mh_sb(ud, 1353, 34) in
  let j074 = mh_sb(ud, 1354, 104) in
  let j075 = mh_sb(ud, 1355, 111) in
  let j076 = mh_sb(ud, 1356, 116) in
  let j077 = mh_sb(ud, 1357, 95) in
  let j078 = mh_sb(ud, 1358, 110) in
  let j079 = mh_sb(ud, 1359, 111) in
  let j080 = mh_sb(ud, 1360, 100) in
  let j081 = mh_sb(ud, 1361, 101) in
  let j082 = mh_sb(ud, 1362, 115) in
  let j083 = mh_sb(ud, 1363, 34) in
  let j084 = mh_sb(ud, 1364, 58) in
  let j085 = mh_sb(ud, 1365, 51) in
  let j086 = mh_sb(ud, 1366, 50) in
  let j087 = mh_sb(ud, 1367, 44) in
  let j088 = mh_sb(ud, 1368, 34) in
  let j089 = mh_sb(ud, 1369, 119) in
  let j090 = mh_sb(ud, 1370, 97) in
  let j091 = mh_sb(ud, 1371, 114) in
  let j092 = mh_sb(ud, 1372, 109) in
  let j093 = mh_sb(ud, 1373, 95) in
  let j094 = mh_sb(ud, 1374, 110) in
  let j095 = mh_sb(ud, 1375, 111) in
  let j096 = mh_sb(ud, 1376, 100) in
  let j097 = mh_sb(ud, 1377, 101) in
  let j098 = mh_sb(ud, 1378, 115) in
  let j099 = mh_sb(ud, 1379, 34) in
  let j0100 = mh_sb(ud, 1380, 58) in
  let j0101 = mh_sb(ud, 1381, 52) in
  let j0102 = mh_sb(ud, 1382, 125) in
  let j0103 = mh_sb(ud, 1383, 0) in
  let j0s = (j00 + j01 + j02 + j03 + j04 + j05 + j06 + j07 + j08 + j09 + j010 + j011 + j012 + j013 + j014 + j015 + j016 + j017 + j018 + j019 + j020 + j021 + j022 + j023 + j024 + j025 + j026 + j027 + j028 + j029 + j030 + j031 + j032 + j033 + j034 + j035 + j036 + j037 + j038 + j039 + j040 + j041 + j042 + j043 + j044 + j045 + j046 + j047 + j048 + j049 + j050 + j051 + j052 + j053 + j054 + j055 + j056 + j057 + j058 + j059 + j060 + j061 + j062 + j063 + j064 + j065 + j066 + j067 + j068 + j069 + j070 + j071 + j072 + j073 + j074 + j075 + j076 + j077 + j078 + j079 + j080 + j081 + j082 + j083 + j084 + j085 + j086 + j087 + j088 + j089 + j090 + j091 + j092 + j093 + j094 + j095 + j096 + j097 + j098 + j099 + j0100 + j0101 + j0102 + j0103) & 0 in
  let t00 = mh_sb(ud, 1536, 46) in
  let t01 = mh_sb(ud, 1537, 46) in
  let t02 = mh_sb(ud, 1538, 47) in
  let t03 = mh_sb(ud, 1539, 98) in
  let t04 = mh_sb(ud, 1540, 97) in
  let t05 = mh_sb(ud, 1541, 100) in
  let t06 = mh_sb(ud, 1542, 0) in
  let t0s = (t00 + t01 + t02 + t03 + t04 + t05 + t06) & 0 in
  let t10 = mh_sb(ud, 1552, 47) in
  let t11 = mh_sb(ud, 1553, 116) in
  let t12 = mh_sb(ud, 1554, 109) in
  let t13 = mh_sb(ud, 1555, 112) in
  let t14 = mh_sb(ud, 1556, 47) in
  let t15 = mh_sb(ud, 1557, 117) in
  let t16 = mh_sb(ud, 1558, 103) in
  let t17 = mh_sb(ud, 1559, 112) in
  let t18 = mh_sb(ud, 1560, 45) in
  let t19 = mh_sb(ud, 1561, 111) in
  let t110 = mh_sb(ud, 1562, 107) in
  let t111 = mh_sb(ud, 1563, 0) in
  let t1s = (t10 + t11 + t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t110 + t111) & 0 in
  let t20 = mh_sb(ud, 1568, 97) in
  let t21 = mh_sb(ud, 1569, 46) in
  let t22 = mh_sb(ud, 1570, 46) in
  let t23 = mh_sb(ud, 1571, 98) in
  let t24 = mh_sb(ud, 1572, 0) in
  let t2s = (t20 + t21 + t22 + t23 + t24) & 0 in
  let t30 = mh_sb(ud, 1584, 47) in
  let t31 = mh_sb(ud, 1585, 97) in
  let t32 = mh_sb(ud, 1586, 47) in
  let t33 = mh_sb(ud, 1587, 46) in
  let t34 = mh_sb(ud, 1588, 46) in
  let t35 = mh_sb(ud, 1589, 47) in
  let t36 = mh_sb(ud, 1590, 98) in
  let t37 = mh_sb(ud, 1591, 0) in
  let t3s = (t30 + t31 + t32 + t33 + t34 + t35 + t36 + t37) & 0 in
  let t40 = mh_sb(ud, 1600, 45) in
  let t41 = mh_sb(ud, 1601, 45) in
  let t42 = mh_sb(ud, 1602, 117) in
  let t43 = mh_sb(ud, 1603, 115) in
  let t44 = mh_sb(ud, 1604, 97) in
  let t45 = mh_sb(ud, 1605, 103) in
  let t46 = mh_sb(ud, 1606, 101) in
  let t47 = mh_sb(ud, 1607, 45) in
  let t48 = mh_sb(ud, 1608, 103) in
  let t49 = mh_sb(ud, 1609, 114) in
  let t410 = mh_sb(ud, 1610, 97) in
  let t411 = mh_sb(ud, 1611, 112) in
  let t412 = mh_sb(ud, 1612, 104) in
  let t413 = mh_sb(ud, 1613, 45) in
  let t414 = mh_sb(ud, 1614, 112) in
  let t415 = mh_sb(ud, 1615, 114) in
  let t416 = mh_sb(ud, 1616, 101) in
  let t417 = mh_sb(ud, 1617, 102) in
  let t418 = mh_sb(ud, 1618, 108) in
  let t419 = mh_sb(ud, 1619, 105) in
  let t420 = mh_sb(ud, 1620, 103) in
  let t421 = mh_sb(ud, 1621, 104) in
  let t422 = mh_sb(ud, 1622, 116) in
  let t423 = mh_sb(ud, 1623, 45) in
  let t424 = mh_sb(ud, 1624, 102) in
  let t425 = mh_sb(ud, 1625, 111) in
  let t426 = mh_sb(ud, 1626, 111) in
  let t427 = mh_sb(ud, 1627, 0) in
  let t4s = (t40 + t41 + t42 + t43 + t44 + t45 + t46 + t47 + t48 + t49 + t410 + t411 + t412 + t413 + t414 + t415 + t416 + t417 + t418 + t419 + t420 + t421 + t422 + t423 + t424 + t425 + t426 + t427) & 0 in
  let t50 = mh_sb(ud, 1648, 45) in
  let t51 = mh_sb(ud, 1649, 45) in
  let t52 = mh_sb(ud, 1650, 100) in
  let t53 = mh_sb(ud, 1651, 105) in
  let t54 = mh_sb(ud, 1652, 115) in
  let t55 = mh_sb(ud, 1653, 107) in
  let t56 = mh_sb(ud, 1654, 45) in
  let t57 = mh_sb(ud, 1655, 112) in
  let t58 = mh_sb(ud, 1656, 114) in
  let t59 = mh_sb(ud, 1657, 101) in
  let t510 = mh_sb(ud, 1658, 115) in
  let t511 = mh_sb(ud, 1659, 115) in
  let t512 = mh_sb(ud, 1660, 117) in
  let t513 = mh_sb(ud, 1661, 114) in
  let t514 = mh_sb(ud, 1662, 101) in
  let t515 = mh_sb(ud, 1663, 45) in
  let t516 = mh_sb(ud, 1664, 112) in
  let t517 = mh_sb(ud, 1665, 114) in
  let t518 = mh_sb(ud, 1666, 101) in
  let t519 = mh_sb(ud, 1667, 102) in
  let t520 = mh_sb(ud, 1668, 108) in
  let t521 = mh_sb(ud, 1669, 105) in
  let t522 = mh_sb(ud, 1670, 103) in
  let t523 = mh_sb(ud, 1671, 104) in
  let t524 = mh_sb(ud, 1672, 116) in
  let t525 = mh_sb(ud, 1673, 0) in
  let t5s = (t50 + t51 + t52 + t53 + t54 + t55 + t56 + t57 + t58 + t59 + t510 + t511 + t512 + t513 + t514 + t515 + t516 + t517 + t518 + t519 + t520 + t521 + t522 + t523 + t524 + t525) & 0 in
  let t60 = mh_sb(ud, 1696, 109) in
  let t61 = mh_sb(ud, 1697, 105) in
  let t62 = mh_sb(ud, 1698, 115) in
  let t63 = mh_sb(ud, 1699, 115) in
  let t64 = mh_sb(ud, 1700, 105) in
  let t65 = mh_sb(ud, 1701, 110) in
  let t66 = mh_sb(ud, 1702, 103) in
  let t67 = mh_sb(ud, 1703, 95) in
  let t68 = mh_sb(ud, 1704, 107) in
  let t69 = mh_sb(ud, 1705, 101) in
  let t610 = mh_sb(ud, 1706, 121) in
  let t611 = mh_sb(ud, 1707, 0) in
  let t6s = (t60 + t61 + t62 + t63 + t64 + t65 + t66 + t67 + t68 + t69 + t610 + t611) & 0 in
  (j0s + t0s + t1s + t2s + t3s + t4s + t5s + t6s) & 0;

effect(mmap) fn ugp_init_data(ud:int) -> int =
  let a = ugp_init_data_a(ud) in
  let b = ugp_init_data_b(ud) in
  let c = ugp_init_data_c(ud) in
  (a + b + c) & 0;

effect(mmap, write) fn ugp_err64(ub:int) -> int =
  let l = mh_cstr_len(ub, 256, 120) in
  let w = sys_write(2, ub + 256, l) in
  64 + (w & 0);

effect(mmap) fn ugp_is_prefix_step(ub:int, i:int) -> int =
  let st = mh_rd64(ub, 3584) in
  st != 0 ? ub : (
    let c = mh_gb(ub, 384 + i) in
    c == 0 ? ub + (mh_wr64(ub, 3584, 1) & 0) : (
      let a = mh_gb(ub, 512 + i) in
      a != c ? ub + (mh_wr64(ub, 3584, -1) & 0) : ub
    )
  );

effect(mmap) fn ugp_is_prefix(ub:int) -> int =
  let z = mh_wr64(ub, 3584, 0) in
  let r = iterate(ugp_is_prefix_step, 24, ub + (z & 0)) in
  let st = mh_rd64(ub, 3584) in
  (st == 1 ? 1 : 0) + (r & 0);

effect(mmap) fn ugp_has_dotdot_step(ub:int, i:int) -> int =
  let base = mh_rd64(ub, 3592) in
  let found = mh_rd64(ub, 3600) in
  let done = mh_rd64(ub, 3608) in
  (found != 0 || done != 0) ? ub : (
    let c0 = mh_gb(ub, base + i) in
    c0 == 0 ? ub + (mh_wr64(ub, 3608, 1) & 0) : (
      c0 == 46 ? (
        let c1 = mh_gb(ub, base + i + 1) in
        c1 == 46 ? (
          let prev_ok = i == 0 ? 1 : (mh_gb(ub, base + i - 1) == 47 ? 1 : 0) in
          let c2 = mh_gb(ub, base + i + 2) in
          let next_ok = (c2 == 0 || c2 == 47) ? 1 : 0 in
          (prev_ok == 1 && next_ok == 1) ? ub + (mh_wr64(ub, 3600, 1) & 0) : ub
        ) : ub
      ) : ub
    )
  );

effect(mmap) fn ugp_has_dotdot(ub:int, off:int) -> int =
  let z0 = mh_wr64(ub, 3592, off) in
  let z1 = mh_wr64(ub, 3600, 0) in
  let z2 = mh_wr64(ub, 3608, 0) in
  let r = iterate(ugp_has_dotdot_step, 240, ub + ((z0 + z1 + z2) & 0)) in
  let found = mh_rd64(ub, 3600) in
  (found == 1 ? 1 : 0) + (r & 0);

effect(mmap) fn ugp_copy_root_step(ud:int, i:int) -> int =
  let done = mh_rd64(ud, 4160) in
  done != 0 ? ud : (
    let c = mh_gb(ud, 4864 + i) in
    c == 0 ? ud + (mh_wr64(ud, 4160, 1) & 0) : (
      let pos = mh_rd64(ud, 4152) in
      pos >= 230 ? ud + (mh_wr64(ud, 4160, 1) & 0) : (
        let s = mh_sb(ud, 4608 + pos, c) in
        let p = mh_wr64(ud, 4152, pos + 1) in
        ud + ((s + p) & 0)
      )
    )
  );

effect(mmap) fn ugp_copy_rel_step(ud:int, i:int) -> int =
  let done = mh_rd64(ud, 4160) in
  done != 0 ? ud : (
    let rel_off = mh_rd64(ud, 4168) in
    let c = mh_gb(ud, rel_off + i) in
    c == 0 ? ud + (mh_wr64(ud, 4160, 1) & 0) : (
      let pos = mh_rd64(ud, 4152) in
      pos >= 254 ? ud + (mh_wr64(ud, 4160, 1) & 0) : (
        let s = mh_sb(ud, 4608 + pos, c) in
        let p = mh_wr64(ud, 4152, pos + 1) in
        ud + ((s + p) & 0)
      )
    )
  );

effect(mmap) fn ugp_copy_ub_to_ud_step(ud:int, i:int) -> int =
  let ub = mh_rd64(ud, 4136) in
  let uboff = mh_rd64(ud, 4144) in
  let c = mh_gb(ub, uboff + i) in
  ud + (mh_sb(ud, 4864 + i, c) & 0);

effect(mmap) fn ugp_join_path(ub:int, ud:int, root_off:int, rel_off:int) -> int =
  let z0 = mh_wr64(ud, 4152, 0) in
  let z1 = mh_wr64(ud, 4160, 0) in
  let z2 = mh_wr64(ud, 4168, rel_off) in
  let rc = root_off >= 0 ? (
    let su = mh_wr64(ud, 4136, ub) in
    let so = mh_wr64(ud, 4144, root_off) in
    let cr = iterate(ugp_copy_ub_to_ud_step, 230, ud + ((su + so) & 0)) in
    let tz = mh_sb(ud, 4864 + 230, 0) in
    let rlen0 = mh_cstr_len(ud, 4864, 230) in
    let rlen = (rlen0 > 1 && mh_gb(ud, 4864 + rlen0 - 1) == 47) ? (
      let tr = mh_sb(ud, 4864 + rlen0 - 1, 0) in rlen0 - 1 + (tr & 0)
    ) : (rlen0 == 1 && mh_gb(ud, 4864) == 47 ? (let tr = mh_sb(ud, 4864, 0) in 0 + (tr & 0)) : rlen0) in
    let cp = iterate(ugp_copy_root_step, 230, ud + ((cr + tz + rlen) & 0)) in
    cp & 0
  ) : 0 in
  let z3 = mh_wr64(ud, 4160, 0) in
  let cr2 = iterate(ugp_copy_rel_step, 128, ud + ((z0 + z1 + z2 + rc + z3) & 0)) in
  let pos = mh_rd64(ud, 4152) in
  let nul = mh_sb(ud, 4608 + pos, 0) in
  pos + ((cr2 + nul) & 0);

effect(mmap, openat, close) fn ugp_open_nofollow_ok(ud:int, path_off:int) -> int =
  let fd = sys_openat(-100, ud + path_off, 131072, 0) in
  fd >= 0 ? (let c = sys_close(fd) in 1 + (c & 0)) : 0;

effect(mmap, openat, read, close) fn ugp_read_loop_step(ud:int, i:int) -> int =
  let done = mh_rd64(ud, 4184) in
  done != 0 ? ud : (
    let fd = mh_rd64(ud, 4176) in
    let tot = mh_rd64(ud, 4104) in
    tot >= 2097152 ? ud + (mh_wr64(ud, 4184, 1) & 0) : (
      let rem = 2097152 - tot in
      let chunk = rem > 65536 ? 65536 : rem in
      let n = sys_read(fd, ud + 7680 + tot, chunk) in
      n > 0 ? ud + (mh_wr64(ud, 4104, tot + n) & 0) : ud + (mh_wr64(ud, 4184, 1) & 0)
    )
  );

effect(mmap, openat, read, close) fn ugp_read_json(ud:int, path_off:int) -> int =
  let z0 = mh_wr64(ud, 4104, 0) in
  let z1 = mh_wr64(ud, 4184, 0) in
  let fd = sys_openat(-100, ud + path_off, 131072, 0) in
  fd < 0 ? (-1 + ((z0 + z1) & 0)) : (
    let sfd = mh_wr64(ud, 4176, fd) in
    let rd = iterate(ugp_read_loop_step, 64, ud + ((z0 + z1 + sfd) & 0)) in
    let cl = sys_close(fd) in
    let tot = mh_rd64(ud, 4104) in
    let nul = mh_sb(ud, 7680 + tot, 0) in
    tot + ((rd + cl + nul) & 0)
  );

effect(mmap) fn ugp_key_match_step(ud:int, i:int) -> int =
  let ok = mh_rd64(ud, 4248) in
  ok == 0 ? ud : (
    let klen = mh_rd64(ud, 4128) in
    i >= klen ? ud : (
      let jb = mh_rd64(ud, 4112) in
      let idx = mh_rd64(ud, 4192) in
      let koff = mh_rd64(ud, 4120) in
      let c1 = mh_gb(ud, jb + idx + i) in
      let c2 = mh_gb(ud, koff + i) in
      c1 != c2 ? ud + (mh_wr64(ud, 4248, 0) & 0) : ud
    )
  );

effect(mmap) fn ugp_json_inner_step(ud:int, k:int) -> int =
  let mode = mh_rd64(ud, 4240) in
  mode == 3 ? ud : (
    let idx = mh_rd64(ud, 4192) in
    let jlen = mh_rd64(ud, 4104) in
    idx >= jlen ? ud + (mh_wr64(ud, 4240, 3) & 0) : (
      let jb = mh_rd64(ud, 4112) in
      let c = mh_gb(ud, jb + idx) in
      mode == 2 ? (
        (c == 32 || c == 9 || c == 10 || c == 13 || c == 58) ?
          ud + (mh_wr64(ud, 4192, idx + 1) & 0) :
          (c >= 48 && c <= 57 ? (
            let s1 = mh_wr64(ud, 4232, c - 48) in
            let s2 = mh_wr64(ud, 4224, 1) in
            let s3 = mh_wr64(ud, 4240, 1) in
            let s4 = mh_wr64(ud, 4192, idx + 1) in
            ud + ((s1 + s2 + s3 + s4) & 0)
          ) : (
            ud + (mh_wr64(ud, 4240, 0) & 0)
          ))
      ) : (
        mode == 1 ? (
          (c >= 48 && c <= 57) ? (
            let v = mh_rd64(ud, 4232) in
            let s1 = mh_wr64(ud, 4232, v * 10 + (c - 48)) in
            let s2 = mh_wr64(ud, 4192, idx + 1) in
            ud + ((s1 + s2) & 0)
          ) : (
            ud + (mh_wr64(ud, 4240, 3) & 0)
          )
        ) : (
          let in_str = mh_rd64(ud, 4208) in
          in_str == 1 ? (
            let esc = mh_rd64(ud, 4216) in
            esc == 1 ? (
              let s1 = mh_wr64(ud, 4216, 0) in
              let s2 = mh_wr64(ud, 4192, idx + 1) in
              ud + ((s1 + s2) & 0)
            ) : (
              c == 92 ? (
                let s1 = mh_wr64(ud, 4216, 1) in
                let s2 = mh_wr64(ud, 4192, idx + 1) in
                ud + ((s1 + s2) & 0)
              ) : (
                c == 34 ? (
                  let s1 = mh_wr64(ud, 4208, 0) in
                  let s2 = mh_wr64(ud, 4192, idx + 1) in
                  ud + ((s1 + s2) & 0)
                ) : (
                  ud + (mh_wr64(ud, 4192, idx + 1) & 0)
                )
              )
            )
          ) : (
            let depth = mh_rd64(ud, 4200) in
            c == 123 ? (
              let s1 = mh_wr64(ud, 4200, depth + 1) in
              let s2 = mh_wr64(ud, 4192, idx + 1) in
              ud + ((s1 + s2) & 0)
            ) : (
              c == 125 ? (
                let s1 = mh_wr64(ud, 4200, depth > 0 ? depth - 1 : 0) in
                let s2 = mh_wr64(ud, 4192, idx + 1) in
                ud + ((s1 + s2) & 0)
              ) : (
                c == 34 ? (
                  depth == 1 ? (
                    let klen = mh_rd64(ud, 4128) in
                    let has_room = (idx + 1 + klen < jlen) ? 1 : 0 in
                    has_room == 1 && mh_gb(ud, jb + idx + 1 + klen) == 34 ? (
                      let s0 = mh_wr64(ud, 4248, 1) in
                      let si = mh_wr64(ud, 4192, idx + 1) in
                      let m = iterate(ugp_key_match_step, 32, ud + ((s0 + si) & 0)) in
                      let ok = mh_rd64(ud, 4248) in
                      ok == 1 ? (
                        let sn = mh_wr64(ud, 4192, idx + 1 + klen + 1) in
                        let sm = mh_wr64(ud, 4240, 2) in
                        ud + ((m + sn + sm) & 0)
                      ) : (
                        let sn = mh_wr64(ud, 4192, idx + 1) in
                        let ss = mh_wr64(ud, 4208, 1) in
                        ud + ((m + sn + ss) & 0)
                      )
                    ) : (
                      let s1 = mh_wr64(ud, 4208, 1) in
                      let s2 = mh_wr64(ud, 4192, idx + 1) in
                      ud + ((s1 + s2) & 0)
                    )
                  ) : (
                    let s1 = mh_wr64(ud, 4208, 1) in
                    let s2 = mh_wr64(ud, 4192, idx + 1) in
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

effect(mmap) fn ugp_json_outer_step(ud:int, o:int) -> int =
  let mode = mh_rd64(ud, 4240) in
  mode == 3 ? ud : iterate(ugp_json_inner_step, 8192, ud);

effect(mmap) fn ugp_parse_json_u64(ud:int, json_base:int, json_len:int, key_off:int) -> int =
  let klen = mh_cstr_len(ud, key_off, 32) in
  let z0 = mh_wr64(ud, 4104, json_len) in
  let z1 = mh_wr64(ud, 4112, json_base) in
  let z2 = mh_wr64(ud, 4120, key_off) in
  let z3 = mh_wr64(ud, 4128, klen) in
  let z4 = mh_wr64(ud, 4192, 0) in
  let z5 = mh_wr64(ud, 4200, 0) in
  let z6 = mh_wr64(ud, 4208, 0) in
  let z7 = mh_wr64(ud, 4216, 0) in
  let z8 = mh_wr64(ud, 4224, 0) in
  let z9 = mh_wr64(ud, 4232, 0) in
  let za = mh_wr64(ud, 4240, 0) in
  let r = iterate(ugp_json_outer_step, 260, ud + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + za) & 0)) in
  let found = mh_rd64(ud, 4224) in
  let val = mh_rd64(ud, 4232) in
  (found == 1 ? val : -1) + (r & 0);

effect(mmap) fn ugp_out_byte(ud:int, ch:int) -> int =
  let pos = mh_rd64(ud, 4096) in
  pos >= 2500 ? 0 : (
    let s = mh_sb(ud, 5120 + pos, ch) in
    let p = mh_wr64(ud, 4096, pos + 1) in
    (s + p) & 0
  );

effect(mmap) fn ugp_out_cstr_step(ud:int, i:int) -> int =
  let done = mh_rd64(ud, 4256) in
  done != 0 ? ud : (
    let soff = mh_rd64(ud, 4280) in
    let c = mh_gb(ud, soff + i) in
    c == 0 ? ud + (mh_wr64(ud, 4256, 1) & 0) : ud + (ugp_out_byte(ud, c) & 0)
  );

effect(mmap) fn ugp_out_cstr(ud:int, soff:int) -> int =
  let z = mh_wr64(ud, 4256, 0) in
  let s = mh_wr64(ud, 4280, soff) in
  let r = iterate(ugp_out_cstr_step, 128, ud + ((z + s) & 0)) in
  r & 0;

effect(mmap) fn ugp_out_uint_rev_step(ud:int, i:int) -> int =
  let n = mh_rd64(ud, 4264) in
  let d = mh_rd64(ud, 4272) in
  (n == 0 && d > 0) ? ud : (
    let rem = n % 10 in
    let s = mh_sb(ud, 4288 + d, 48 + rem) in
    let sd = mh_wr64(ud, 4272, d + 1) in
    let sn = mh_wr64(ud, 4264, n / 10) in
    ud + ((s + sd + sn) & 0)
  );

effect(mmap) fn ugp_out_uint_emit_step(ud:int, i:int) -> int =
  let d = mh_rd64(ud, 4272) in
  i >= d ? ud : ud + (ugp_out_byte(ud, mh_gb(ud, 4288 + d - 1 - i)) & 0);

effect(mmap) fn ugp_out_uint(ud:int, v:int) -> int =
  v < 0 ? (let a = ugp_out_byte(ud, 45) in let b = ugp_out_byte(ud, 49) in (a + b) & 0) : (
    let z0 = mh_wr64(ud, 4264, v) in
    let z1 = mh_wr64(ud, 4272, 0) in
    let r1 = iterate(ugp_out_uint_rev_step, 24, ud + ((z0 + z1) & 0)) in
    let r2 = iterate(ugp_out_uint_emit_step, 24, ud + (r1 & 0)) in
    r2 & 0
  );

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
  let z0 = mh_wr64(ud, 4096, 0) in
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
  let out_len = mh_rd64(ud, 4096) in
  let w = sys_write(1, ud + 5120, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + o10 + o11 + o12 + o13 + o14 + w) & 0);

effect(mmap) fn ugp_copy_ud_to_ub_step(ud:int, i:int) -> int =
  let ub = mh_rd64(ud, 4320) in
  let ud_off = mh_rd64(ud, 4328) in
  let ub_off = mh_rd64(ud, 4336) in
  ud + (mh_sb(ub, ub_off + i, mh_gb(ud, ud_off + i)) & 0);

effect(mmap) fn ugp_copy_ud_to_ub(ud:int, ud_off:int, ub:int, ub_off:int, n:int) -> int =
  let s0 = mh_wr64(ud, 4320, ub) in
  let s1 = mh_wr64(ud, 4328, ud_off) in
  let s2 = mh_wr64(ud, 4336, ub_off) in
  iterate(ugp_copy_ud_to_ub_step, n, ud + ((s0 + s1 + s2) & 0)) & 0;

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
  let z0 = mh_wr64(ud, 4096, 0) in
  let fu0 = ugp_out_uint(ud, 0) in
  let fu1 = ugp_out_uint(ud, 73) in
  let t5 = (mh_rd64(ud, 4096) == 3 && mh_gb(ud, 5120) == 48 && mh_gb(ud, 5121) == 55 && mh_gb(ud, 5122) == 51) ? 1 : 0 in
  let ok = (t1 + t2 + t3 + t4 + t5 == 5) ? 1 : 0 in
  let soff = ok == 1 ? 1088 : 1152 in
  let slen = mh_cstr_len(ud, soff, 80) in
  let w = sys_write(1, ud + soff, slen) in
  (ok == 1 ? 0 : 1) + ((init + c0 + c1 + c2 + c3 + c4 + c5 + z0 + fu0 + fu1 + w) & 0);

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

effect(lstat, getdents64, mmap, openat, read, write, close, proc, exit_group) fn main() -> int =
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
  );
