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
  let ib0 = ib + ((iq + mq) & 0) in
  let a1_pre = argc >= 2 ? ict_copy_argv(ib0, 1, 2816, 240) : 0 in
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
  );
