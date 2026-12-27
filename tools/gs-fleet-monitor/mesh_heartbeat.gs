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


// === --gh-archive-tmp-preflight (read-only zero-libc preflight for server-storage-gc-github-workspace-archive-tmp.timer) ===
effect(mmap) fn gap_init_cli(gb:int) -> int =
  let gc00 = mh_sb(gb, 0, 45) in
  let gc01 = mh_sb(gb, 1, 45) in
  let gc02 = mh_sb(gb, 2, 103) in
  let gc03 = mh_sb(gb, 3, 104) in
  let gc04 = mh_sb(gb, 4, 45) in
  let gc05 = mh_sb(gb, 5, 97) in
  let gc06 = mh_sb(gb, 6, 114) in
  let gc07 = mh_sb(gb, 7, 99) in
  let gc08 = mh_sb(gb, 8, 104) in
  let gc09 = mh_sb(gb, 9, 105) in
  let gc010 = mh_sb(gb, 10, 118) in
  let gc011 = mh_sb(gb, 11, 101) in
  let gc012 = mh_sb(gb, 12, 45) in
  let gc013 = mh_sb(gb, 13, 116) in
  let gc014 = mh_sb(gb, 14, 109) in
  let gc015 = mh_sb(gb, 15, 112) in
  let gc016 = mh_sb(gb, 16, 45) in
  let gc017 = mh_sb(gb, 17, 112) in
  let gc018 = mh_sb(gb, 18, 114) in
  let gc019 = mh_sb(gb, 19, 101) in
  let gc020 = mh_sb(gb, 20, 102) in
  let gc021 = mh_sb(gb, 21, 108) in
  let gc022 = mh_sb(gb, 22, 105) in
  let gc023 = mh_sb(gb, 23, 103) in
  let gc024 = mh_sb(gb, 24, 104) in
  let gc025 = mh_sb(gb, 25, 116) in
  let gc026 = mh_sb(gb, 26, 0) in
  let gc0s = (gc00 + gc01 + gc02 + gc03 + gc04 + gc05 + gc06 + gc07 + gc08 + gc09 + gc010 + gc011 + gc012 + gc013 + gc014 + gc015 + gc016 + gc017 + gc018 + gc019 + gc020 + gc021 + gc022 + gc023 + gc024 + gc025 + gc026) & 0 in
  let gc10 = mh_sb(gb, 64, 45) in
  let gc11 = mh_sb(gb, 65, 45) in
  let gc12 = mh_sb(gb, 66, 103) in
  let gc13 = mh_sb(gb, 67, 104) in
  let gc14 = mh_sb(gb, 68, 45) in
  let gc15 = mh_sb(gb, 69, 97) in
  let gc16 = mh_sb(gb, 70, 114) in
  let gc17 = mh_sb(gb, 71, 99) in
  let gc18 = mh_sb(gb, 72, 104) in
  let gc19 = mh_sb(gb, 73, 105) in
  let gc110 = mh_sb(gb, 74, 118) in
  let gc111 = mh_sb(gb, 75, 101) in
  let gc112 = mh_sb(gb, 76, 45) in
  let gc113 = mh_sb(gb, 77, 116) in
  let gc114 = mh_sb(gb, 78, 109) in
  let gc115 = mh_sb(gb, 79, 112) in
  let gc116 = mh_sb(gb, 80, 45) in
  let gc117 = mh_sb(gb, 81, 112) in
  let gc118 = mh_sb(gb, 82, 114) in
  let gc119 = mh_sb(gb, 83, 101) in
  let gc120 = mh_sb(gb, 84, 102) in
  let gc121 = mh_sb(gb, 85, 108) in
  let gc122 = mh_sb(gb, 86, 105) in
  let gc123 = mh_sb(gb, 87, 103) in
  let gc124 = mh_sb(gb, 88, 104) in
  let gc125 = mh_sb(gb, 89, 116) in
  let gc126 = mh_sb(gb, 90, 45) in
  let gc127 = mh_sb(gb, 91, 115) in
  let gc128 = mh_sb(gb, 92, 101) in
  let gc129 = mh_sb(gb, 93, 108) in
  let gc130 = mh_sb(gb, 94, 102) in
  let gc131 = mh_sb(gb, 95, 116) in
  let gc132 = mh_sb(gb, 96, 101) in
  let gc133 = mh_sb(gb, 97, 115) in
  let gc134 = mh_sb(gb, 98, 116) in
  let gc135 = mh_sb(gb, 99, 0) in
  let gc1s = (gc10 + gc11 + gc12 + gc13 + gc14 + gc15 + gc16 + gc17 + gc18 + gc19 + gc110 + gc111 + gc112 + gc113 + gc114 + gc115 + gc116 + gc117 + gc118 + gc119 + gc120 + gc121 + gc122 + gc123 + gc124 + gc125 + gc126 + gc127 + gc128 + gc129 + gc130 + gc131 + gc132 + gc133 + gc134 + gc135) & 0 in
  let gc20 = mh_sb(gb, 128, 45) in
  let gc21 = mh_sb(gb, 129, 45) in
  let gc22 = mh_sb(gb, 130, 100) in
  let gc23 = mh_sb(gb, 131, 114) in
  let gc24 = mh_sb(gb, 132, 121) in
  let gc25 = mh_sb(gb, 133, 45) in
  let gc26 = mh_sb(gb, 134, 114) in
  let gc27 = mh_sb(gb, 135, 117) in
  let gc28 = mh_sb(gb, 136, 110) in
  let gc29 = mh_sb(gb, 137, 0) in
  let gc2s = (gc20 + gc21 + gc22 + gc23 + gc24 + gc25 + gc26 + gc27 + gc28 + gc29) & 0 in
  let gc30 = mh_sb(gb, 192, 45) in
  let gc31 = mh_sb(gb, 193, 45) in
  let gc32 = mh_sb(gb, 194, 99) in
  let gc33 = mh_sb(gb, 195, 104) in
  let gc34 = mh_sb(gb, 196, 101) in
  let gc35 = mh_sb(gb, 197, 99) in
  let gc36 = mh_sb(gb, 198, 107) in
  let gc37 = mh_sb(gb, 199, 45) in
  let gc38 = mh_sb(gb, 200, 114) in
  let gc39 = mh_sb(gb, 201, 111) in
  let gc310 = mh_sb(gb, 202, 111) in
  let gc311 = mh_sb(gb, 203, 116) in
  let gc312 = mh_sb(gb, 204, 0) in
  let gc3s = (gc30 + gc31 + gc32 + gc33 + gc34 + gc35 + gc36 + gc37 + gc38 + gc39 + gc310 + gc311 + gc312) & 0 in
  let gc40 = mh_sb(gb, 256, 103) in
  let gc41 = mh_sb(gb, 257, 104) in
  let gc42 = mh_sb(gb, 258, 45) in
  let gc43 = mh_sb(gb, 259, 97) in
  let gc44 = mh_sb(gb, 260, 114) in
  let gc45 = mh_sb(gb, 261, 99) in
  let gc46 = mh_sb(gb, 262, 104) in
  let gc47 = mh_sb(gb, 263, 105) in
  let gc48 = mh_sb(gb, 264, 118) in
  let gc49 = mh_sb(gb, 265, 101) in
  let gc410 = mh_sb(gb, 266, 45) in
  let gc411 = mh_sb(gb, 267, 116) in
  let gc412 = mh_sb(gb, 268, 109) in
  let gc413 = mh_sb(gb, 269, 112) in
  let gc414 = mh_sb(gb, 270, 45) in
  let gc415 = mh_sb(gb, 271, 112) in
  let gc416 = mh_sb(gb, 272, 114) in
  let gc417 = mh_sb(gb, 273, 101) in
  let gc418 = mh_sb(gb, 274, 102) in
  let gc419 = mh_sb(gb, 275, 108) in
  let gc420 = mh_sb(gb, 276, 105) in
  let gc421 = mh_sb(gb, 277, 103) in
  let gc422 = mh_sb(gb, 278, 104) in
  let gc423 = mh_sb(gb, 279, 116) in
  let gc424 = mh_sb(gb, 280, 58) in
  let gc425 = mh_sb(gb, 281, 32) in
  let gc426 = mh_sb(gb, 282, 105) in
  let gc427 = mh_sb(gb, 283, 110) in
  let gc428 = mh_sb(gb, 284, 118) in
  let gc429 = mh_sb(gb, 285, 97) in
  let gc430 = mh_sb(gb, 286, 108) in
  let gc431 = mh_sb(gb, 287, 105) in
  let gc432 = mh_sb(gb, 288, 100) in
  let gc433 = mh_sb(gb, 289, 32) in
  let gc434 = mh_sb(gb, 290, 97) in
  let gc435 = mh_sb(gb, 291, 114) in
  let gc436 = mh_sb(gb, 292, 103) in
  let gc437 = mh_sb(gb, 293, 115) in
  let gc438 = mh_sb(gb, 294, 32) in
  let gc439 = mh_sb(gb, 295, 40) in
  let gc440 = mh_sb(gb, 296, 114) in
  let gc441 = mh_sb(gb, 297, 99) in
  let gc442 = mh_sb(gb, 298, 61) in
  let gc443 = mh_sb(gb, 299, 54) in
  let gc444 = mh_sb(gb, 300, 52) in
  let gc445 = mh_sb(gb, 301, 41) in
  let gc446 = mh_sb(gb, 302, 10) in
  let gc447 = mh_sb(gb, 303, 0) in
  let gc4s = (gc40 + gc41 + gc42 + gc43 + gc44 + gc45 + gc46 + gc47 + gc48 + gc49 + gc410 + gc411 + gc412 + gc413 + gc414 + gc415 + gc416 + gc417 + gc418 + gc419 + gc420 + gc421 + gc422 + gc423 + gc424 + gc425 + gc426 + gc427 + gc428 + gc429 + gc430 + gc431 + gc432 + gc433 + gc434 + gc435 + gc436 + gc437 + gc438 + gc439 + gc440 + gc441 + gc442 + gc443 + gc444 + gc445 + gc446 + gc447) & 0 in
  let gc50 = mh_sb(gb, 384, 45) in
  let gc51 = mh_sb(gb, 385, 45) in
  let gc52 = mh_sb(gb, 386, 103) in
  let gc53 = mh_sb(gb, 387, 104) in
  let gc54 = mh_sb(gb, 388, 45) in
  let gc55 = mh_sb(gb, 389, 97) in
  let gc56 = mh_sb(gb, 390, 114) in
  let gc57 = mh_sb(gb, 391, 99) in
  let gc58 = mh_sb(gb, 392, 104) in
  let gc59 = mh_sb(gb, 393, 105) in
  let gc510 = mh_sb(gb, 394, 118) in
  let gc511 = mh_sb(gb, 395, 101) in
  let gc512 = mh_sb(gb, 396, 45) in
  let gc513 = mh_sb(gb, 397, 116) in
  let gc514 = mh_sb(gb, 398, 109) in
  let gc515 = mh_sb(gb, 399, 112) in
  let gc516 = mh_sb(gb, 400, 45) in
  let gc517 = mh_sb(gb, 401, 112) in
  let gc518 = mh_sb(gb, 402, 114) in
  let gc519 = mh_sb(gb, 403, 101) in
  let gc520 = mh_sb(gb, 404, 102) in
  let gc521 = mh_sb(gb, 405, 108) in
  let gc522 = mh_sb(gb, 406, 105) in
  let gc523 = mh_sb(gb, 407, 103) in
  let gc524 = mh_sb(gb, 408, 104) in
  let gc525 = mh_sb(gb, 409, 116) in
  let gc526 = mh_sb(gb, 410, 0) in
  let gc5s = (gc50 + gc51 + gc52 + gc53 + gc54 + gc55 + gc56 + gc57 + gc58 + gc59 + gc510 + gc511 + gc512 + gc513 + gc514 + gc515 + gc516 + gc517 + gc518 + gc519 + gc520 + gc521 + gc522 + gc523 + gc524 + gc525 + gc526) & 0 in
  (gc0s + gc1s + gc2s + gc3s + gc4s + gc5s) & 0;

effect(mmap) fn gap_init_data_a(gd:int) -> int =
  let gp00 = mh_sb(gd, 0, 47) in
  let gp01 = mh_sb(gd, 1, 111) in
  let gp02 = mh_sb(gd, 2, 112) in
  let gp03 = mh_sb(gd, 3, 116) in
  let gp04 = mh_sb(gd, 4, 47) in
  let gp05 = mh_sb(gd, 5, 115) in
  let gp06 = mh_sb(gd, 6, 101) in
  let gp07 = mh_sb(gd, 7, 114) in
  let gp08 = mh_sb(gd, 8, 118) in
  let gp09 = mh_sb(gd, 9, 101) in
  let gp010 = mh_sb(gd, 10, 114) in
  let gp011 = mh_sb(gd, 11, 45) in
  let gp012 = mh_sb(gd, 12, 115) in
  let gp013 = mh_sb(gd, 13, 116) in
  let gp014 = mh_sb(gd, 14, 111) in
  let gp015 = mh_sb(gd, 15, 114) in
  let gp016 = mh_sb(gd, 16, 97) in
  let gp017 = mh_sb(gd, 17, 103) in
  let gp018 = mh_sb(gd, 18, 101) in
  let gp019 = mh_sb(gd, 19, 45) in
  let gp020 = mh_sb(gd, 20, 103) in
  let gp021 = mh_sb(gd, 21, 99) in
  let gp022 = mh_sb(gd, 22, 47) in
  let gp023 = mh_sb(gd, 23, 98) in
  let gp024 = mh_sb(gd, 24, 105) in
  let gp025 = mh_sb(gd, 25, 110) in
  let gp026 = mh_sb(gd, 26, 47) in
  let gp027 = mh_sb(gd, 27, 103) in
  let gp028 = mh_sb(gd, 28, 105) in
  let gp029 = mh_sb(gd, 29, 116) in
  let gp030 = mh_sb(gd, 30, 104) in
  let gp031 = mh_sb(gd, 31, 117) in
  let gp032 = mh_sb(gd, 32, 98) in
  let gp033 = mh_sb(gd, 33, 45) in
  let gp034 = mh_sb(gd, 34, 119) in
  let gp035 = mh_sb(gd, 35, 111) in
  let gp036 = mh_sb(gd, 36, 114) in
  let gp037 = mh_sb(gd, 37, 107) in
  let gp038 = mh_sb(gd, 38, 115) in
  let gp039 = mh_sb(gd, 39, 112) in
  let gp040 = mh_sb(gd, 40, 97) in
  let gp041 = mh_sb(gd, 41, 99) in
  let gp042 = mh_sb(gd, 42, 101) in
  let gp043 = mh_sb(gd, 43, 45) in
  let gp044 = mh_sb(gd, 44, 97) in
  let gp045 = mh_sb(gd, 45, 114) in
  let gp046 = mh_sb(gd, 46, 99) in
  let gp047 = mh_sb(gd, 47, 104) in
  let gp048 = mh_sb(gd, 48, 105) in
  let gp049 = mh_sb(gd, 49, 118) in
  let gp050 = mh_sb(gd, 50, 101) in
  let gp051 = mh_sb(gd, 51, 45) in
  let gp052 = mh_sb(gd, 52, 115) in
  let gp053 = mh_sb(gd, 53, 99) in
  let gp054 = mh_sb(gd, 54, 97) in
  let gp055 = mh_sb(gd, 55, 110) in
  let gp056 = mh_sb(gd, 56, 46) in
  let gp057 = mh_sb(gd, 57, 112) in
  let gp058 = mh_sb(gd, 58, 121) in
  let gp059 = mh_sb(gd, 59, 0) in
  let gp0s = (gp00 + gp01 + gp02 + gp03 + gp04 + gp05 + gp06 + gp07 + gp08 + gp09 + gp010 + gp011 + gp012 + gp013 + gp014 + gp015 + gp016 + gp017 + gp018 + gp019 + gp020 + gp021 + gp022 + gp023 + gp024 + gp025 + gp026 + gp027 + gp028 + gp029 + gp030 + gp031 + gp032 + gp033 + gp034 + gp035 + gp036 + gp037 + gp038 + gp039 + gp040 + gp041 + gp042 + gp043 + gp044 + gp045 + gp046 + gp047 + gp048 + gp049 + gp050 + gp051 + gp052 + gp053 + gp054 + gp055 + gp056 + gp057 + gp058 + gp059) & 0 in
  let gp10 = mh_sb(gd, 128, 47) in
  let gp11 = mh_sb(gd, 129, 118) in
  let gp12 = mh_sb(gd, 130, 97) in
  let gp13 = mh_sb(gd, 131, 114) in
  let gp14 = mh_sb(gd, 132, 47) in
  let gp15 = mh_sb(gd, 133, 108) in
  let gp16 = mh_sb(gd, 134, 105) in
  let gp17 = mh_sb(gd, 135, 98) in
  let gp18 = mh_sb(gd, 136, 47) in
  let gp19 = mh_sb(gd, 137, 115) in
  let gp110 = mh_sb(gd, 138, 101) in
  let gp111 = mh_sb(gd, 139, 114) in
  let gp112 = mh_sb(gd, 140, 118) in
  let gp113 = mh_sb(gd, 141, 101) in
  let gp114 = mh_sb(gd, 142, 114) in
  let gp115 = mh_sb(gd, 143, 45) in
  let gp116 = mh_sb(gd, 144, 115) in
  let gp117 = mh_sb(gd, 145, 116) in
  let gp118 = mh_sb(gd, 146, 111) in
  let gp119 = mh_sb(gd, 147, 114) in
  let gp120 = mh_sb(gd, 148, 97) in
  let gp121 = mh_sb(gd, 149, 103) in
  let gp122 = mh_sb(gd, 150, 101) in
  let gp123 = mh_sb(gd, 151, 45) in
  let gp124 = mh_sb(gd, 152, 103) in
  let gp125 = mh_sb(gd, 153, 99) in
  let gp126 = mh_sb(gd, 154, 47) in
  let gp127 = mh_sb(gd, 155, 103) in
  let gp128 = mh_sb(gd, 156, 105) in
  let gp129 = mh_sb(gd, 157, 116) in
  let gp130 = mh_sb(gd, 158, 104) in
  let gp131 = mh_sb(gd, 159, 117) in
  let gp132 = mh_sb(gd, 160, 98) in
  let gp133 = mh_sb(gd, 161, 45) in
  let gp134 = mh_sb(gd, 162, 119) in
  let gp135 = mh_sb(gd, 163, 111) in
  let gp136 = mh_sb(gd, 164, 114) in
  let gp137 = mh_sb(gd, 165, 107) in
  let gp138 = mh_sb(gd, 166, 115) in
  let gp139 = mh_sb(gd, 167, 112) in
  let gp140 = mh_sb(gd, 168, 97) in
  let gp141 = mh_sb(gd, 169, 99) in
  let gp142 = mh_sb(gd, 170, 101) in
  let gp143 = mh_sb(gd, 171, 45) in
  let gp144 = mh_sb(gd, 172, 97) in
  let gp145 = mh_sb(gd, 173, 114) in
  let gp146 = mh_sb(gd, 174, 99) in
  let gp147 = mh_sb(gd, 175, 104) in
  let gp148 = mh_sb(gd, 176, 105) in
  let gp149 = mh_sb(gd, 177, 118) in
  let gp150 = mh_sb(gd, 178, 101) in
  let gp151 = mh_sb(gd, 179, 45) in
  let gp152 = mh_sb(gd, 180, 115) in
  let gp153 = mh_sb(gd, 181, 99) in
  let gp154 = mh_sb(gd, 182, 97) in
  let gp155 = mh_sb(gd, 183, 110) in
  let gp156 = mh_sb(gd, 184, 46) in
  let gp157 = mh_sb(gd, 185, 106) in
  let gp158 = mh_sb(gd, 186, 115) in
  let gp159 = mh_sb(gd, 187, 111) in
  let gp160 = mh_sb(gd, 188, 110) in
  let gp161 = mh_sb(gd, 189, 0) in
  let gp1s = (gp10 + gp11 + gp12 + gp13 + gp14 + gp15 + gp16 + gp17 + gp18 + gp19 + gp110 + gp111 + gp112 + gp113 + gp114 + gp115 + gp116 + gp117 + gp118 + gp119 + gp120 + gp121 + gp122 + gp123 + gp124 + gp125 + gp126 + gp127 + gp128 + gp129 + gp130 + gp131 + gp132 + gp133 + gp134 + gp135 + gp136 + gp137 + gp138 + gp139 + gp140 + gp141 + gp142 + gp143 + gp144 + gp145 + gp146 + gp147 + gp148 + gp149 + gp150 + gp151 + gp152 + gp153 + gp154 + gp155 + gp156 + gp157 + gp158 + gp159 + gp160 + gp161) & 0 in
  let gp20 = mh_sb(gd, 256, 47) in
  let gp21 = mh_sb(gd, 257, 118) in
  let gp22 = mh_sb(gd, 258, 97) in
  let gp23 = mh_sb(gd, 259, 114) in
  let gp24 = mh_sb(gd, 260, 47) in
  let gp25 = mh_sb(gd, 261, 108) in
  let gp26 = mh_sb(gd, 262, 105) in
  let gp27 = mh_sb(gd, 263, 98) in
  let gp28 = mh_sb(gd, 264, 47) in
  let gp29 = mh_sb(gd, 265, 115) in
  let gp210 = mh_sb(gd, 266, 101) in
  let gp211 = mh_sb(gd, 267, 114) in
  let gp212 = mh_sb(gd, 268, 118) in
  let gp213 = mh_sb(gd, 269, 101) in
  let gp214 = mh_sb(gd, 270, 114) in
  let gp215 = mh_sb(gd, 271, 45) in
  let gp216 = mh_sb(gd, 272, 115) in
  let gp217 = mh_sb(gd, 273, 116) in
  let gp218 = mh_sb(gd, 274, 111) in
  let gp219 = mh_sb(gd, 275, 114) in
  let gp220 = mh_sb(gd, 276, 97) in
  let gp221 = mh_sb(gd, 277, 103) in
  let gp222 = mh_sb(gd, 278, 101) in
  let gp223 = mh_sb(gd, 279, 45) in
  let gp224 = mh_sb(gd, 280, 103) in
  let gp225 = mh_sb(gd, 281, 99) in
  let gp226 = mh_sb(gd, 282, 47) in
  let gp227 = mh_sb(gd, 283, 103) in
  let gp228 = mh_sb(gd, 284, 105) in
  let gp229 = mh_sb(gd, 285, 116) in
  let gp230 = mh_sb(gd, 286, 104) in
  let gp231 = mh_sb(gd, 287, 117) in
  let gp232 = mh_sb(gd, 288, 98) in
  let gp233 = mh_sb(gd, 289, 45) in
  let gp234 = mh_sb(gd, 290, 119) in
  let gp235 = mh_sb(gd, 291, 111) in
  let gp236 = mh_sb(gd, 292, 114) in
  let gp237 = mh_sb(gd, 293, 107) in
  let gp238 = mh_sb(gd, 294, 115) in
  let gp239 = mh_sb(gd, 295, 112) in
  let gp240 = mh_sb(gd, 296, 97) in
  let gp241 = mh_sb(gd, 297, 99) in
  let gp242 = mh_sb(gd, 298, 101) in
  let gp243 = mh_sb(gd, 299, 45) in
  let gp244 = mh_sb(gd, 300, 97) in
  let gp245 = mh_sb(gd, 301, 114) in
  let gp246 = mh_sb(gd, 302, 99) in
  let gp247 = mh_sb(gd, 303, 104) in
  let gp248 = mh_sb(gd, 304, 105) in
  let gp249 = mh_sb(gd, 305, 118) in
  let gp250 = mh_sb(gd, 306, 101) in
  let gp251 = mh_sb(gd, 307, 45) in
  let gp252 = mh_sb(gd, 308, 99) in
  let gp253 = mh_sb(gd, 309, 117) in
  let gp254 = mh_sb(gd, 310, 114) in
  let gp255 = mh_sb(gd, 311, 115) in
  let gp256 = mh_sb(gd, 312, 111) in
  let gp257 = mh_sb(gd, 313, 114) in
  let gp258 = mh_sb(gd, 314, 46) in
  let gp259 = mh_sb(gd, 315, 106) in
  let gp260 = mh_sb(gd, 316, 115) in
  let gp261 = mh_sb(gd, 317, 111) in
  let gp262 = mh_sb(gd, 318, 110) in
  let gp263 = mh_sb(gd, 319, 0) in
  let gp2s = (gp20 + gp21 + gp22 + gp23 + gp24 + gp25 + gp26 + gp27 + gp28 + gp29 + gp210 + gp211 + gp212 + gp213 + gp214 + gp215 + gp216 + gp217 + gp218 + gp219 + gp220 + gp221 + gp222 + gp223 + gp224 + gp225 + gp226 + gp227 + gp228 + gp229 + gp230 + gp231 + gp232 + gp233 + gp234 + gp235 + gp236 + gp237 + gp238 + gp239 + gp240 + gp241 + gp242 + gp243 + gp244 + gp245 + gp246 + gp247 + gp248 + gp249 + gp250 + gp251 + gp252 + gp253 + gp254 + gp255 + gp256 + gp257 + gp258 + gp259 + gp260 + gp261 + gp262 + gp263) & 0 in
  let gp30 = mh_sb(gd, 384, 47) in
  let gp31 = mh_sb(gd, 385, 101) in
  let gp32 = mh_sb(gd, 386, 116) in
  let gp33 = mh_sb(gd, 387, 99) in
  let gp34 = mh_sb(gd, 388, 47) in
  let gp35 = mh_sb(gd, 389, 115) in
  let gp36 = mh_sb(gd, 390, 121) in
  let gp37 = mh_sb(gd, 391, 115) in
  let gp38 = mh_sb(gd, 392, 116) in
  let gp39 = mh_sb(gd, 393, 101) in
  let gp310 = mh_sb(gd, 394, 109) in
  let gp311 = mh_sb(gd, 395, 100) in
  let gp312 = mh_sb(gd, 396, 47) in
  let gp313 = mh_sb(gd, 397, 115) in
  let gp314 = mh_sb(gd, 398, 121) in
  let gp315 = mh_sb(gd, 399, 115) in
  let gp316 = mh_sb(gd, 400, 116) in
  let gp317 = mh_sb(gd, 401, 101) in
  let gp318 = mh_sb(gd, 402, 109) in
  let gp319 = mh_sb(gd, 403, 47) in
  let gp320 = mh_sb(gd, 404, 115) in
  let gp321 = mh_sb(gd, 405, 101) in
  let gp322 = mh_sb(gd, 406, 114) in
  let gp323 = mh_sb(gd, 407, 118) in
  let gp324 = mh_sb(gd, 408, 101) in
  let gp325 = mh_sb(gd, 409, 114) in
  let gp326 = mh_sb(gd, 410, 45) in
  let gp327 = mh_sb(gd, 411, 115) in
  let gp328 = mh_sb(gd, 412, 116) in
  let gp329 = mh_sb(gd, 413, 111) in
  let gp330 = mh_sb(gd, 414, 114) in
  let gp331 = mh_sb(gd, 415, 97) in
  let gp332 = mh_sb(gd, 416, 103) in
  let gp333 = mh_sb(gd, 417, 101) in
  let gp334 = mh_sb(gd, 418, 45) in
  let gp335 = mh_sb(gd, 419, 103) in
  let gp336 = mh_sb(gd, 420, 99) in
  let gp337 = mh_sb(gd, 421, 45) in
  let gp338 = mh_sb(gd, 422, 103) in
  let gp339 = mh_sb(gd, 423, 105) in
  let gp340 = mh_sb(gd, 424, 116) in
  let gp341 = mh_sb(gd, 425, 104) in
  let gp342 = mh_sb(gd, 426, 117) in
  let gp343 = mh_sb(gd, 427, 98) in
  let gp344 = mh_sb(gd, 428, 45) in
  let gp345 = mh_sb(gd, 429, 119) in
  let gp346 = mh_sb(gd, 430, 111) in
  let gp347 = mh_sb(gd, 431, 114) in
  let gp348 = mh_sb(gd, 432, 107) in
  let gp349 = mh_sb(gd, 433, 115) in
  let gp350 = mh_sb(gd, 434, 112) in
  let gp351 = mh_sb(gd, 435, 97) in
  let gp352 = mh_sb(gd, 436, 99) in
  let gp353 = mh_sb(gd, 437, 101) in
  let gp354 = mh_sb(gd, 438, 45) in
  let gp355 = mh_sb(gd, 439, 97) in
  let gp356 = mh_sb(gd, 440, 114) in
  let gp357 = mh_sb(gd, 441, 99) in
  let gp358 = mh_sb(gd, 442, 104) in
  let gp359 = mh_sb(gd, 443, 105) in
  let gp360 = mh_sb(gd, 444, 118) in
  let gp361 = mh_sb(gd, 445, 101) in
  let gp362 = mh_sb(gd, 446, 45) in
  let gp363 = mh_sb(gd, 447, 116) in
  let gp364 = mh_sb(gd, 448, 109) in
  let gp365 = mh_sb(gd, 449, 112) in
  let gp366 = mh_sb(gd, 450, 46) in
  let gp367 = mh_sb(gd, 451, 115) in
  let gp368 = mh_sb(gd, 452, 101) in
  let gp369 = mh_sb(gd, 453, 114) in
  let gp370 = mh_sb(gd, 454, 118) in
  let gp371 = mh_sb(gd, 455, 105) in
  let gp372 = mh_sb(gd, 456, 99) in
  let gp373 = mh_sb(gd, 457, 101) in
  let gp374 = mh_sb(gd, 458, 0) in
  let gp3s = (gp30 + gp31 + gp32 + gp33 + gp34 + gp35 + gp36 + gp37 + gp38 + gp39 + gp310 + gp311 + gp312 + gp313 + gp314 + gp315 + gp316 + gp317 + gp318 + gp319 + gp320 + gp321 + gp322 + gp323 + gp324 + gp325 + gp326 + gp327 + gp328 + gp329 + gp330 + gp331 + gp332 + gp333 + gp334 + gp335 + gp336 + gp337 + gp338 + gp339 + gp340 + gp341 + gp342 + gp343 + gp344 + gp345 + gp346 + gp347 + gp348 + gp349 + gp350 + gp351 + gp352 + gp353 + gp354 + gp355 + gp356 + gp357 + gp358 + gp359 + gp360 + gp361 + gp362 + gp363 + gp364 + gp365 + gp366 + gp367 + gp368 + gp369 + gp370 + gp371 + gp372 + gp373 + gp374) & 0 in
  let gp40 = mh_sb(gd, 512, 47) in
  let gp41 = mh_sb(gd, 513, 101) in
  let gp42 = mh_sb(gd, 514, 116) in
  let gp43 = mh_sb(gd, 515, 99) in
  let gp44 = mh_sb(gd, 516, 47) in
  let gp45 = mh_sb(gd, 517, 115) in
  let gp46 = mh_sb(gd, 518, 121) in
  let gp47 = mh_sb(gd, 519, 115) in
  let gp48 = mh_sb(gd, 520, 116) in
  let gp49 = mh_sb(gd, 521, 101) in
  let gp410 = mh_sb(gd, 522, 109) in
  let gp411 = mh_sb(gd, 523, 100) in
  let gp412 = mh_sb(gd, 524, 47) in
  let gp413 = mh_sb(gd, 525, 115) in
  let gp414 = mh_sb(gd, 526, 121) in
  let gp415 = mh_sb(gd, 527, 115) in
  let gp416 = mh_sb(gd, 528, 116) in
  let gp417 = mh_sb(gd, 529, 101) in
  let gp418 = mh_sb(gd, 530, 109) in
  let gp419 = mh_sb(gd, 531, 47) in
  let gp420 = mh_sb(gd, 532, 115) in
  let gp421 = mh_sb(gd, 533, 101) in
  let gp422 = mh_sb(gd, 534, 114) in
  let gp423 = mh_sb(gd, 535, 118) in
  let gp424 = mh_sb(gd, 536, 101) in
  let gp425 = mh_sb(gd, 537, 114) in
  let gp426 = mh_sb(gd, 538, 45) in
  let gp427 = mh_sb(gd, 539, 115) in
  let gp428 = mh_sb(gd, 540, 116) in
  let gp429 = mh_sb(gd, 541, 111) in
  let gp430 = mh_sb(gd, 542, 114) in
  let gp431 = mh_sb(gd, 543, 97) in
  let gp432 = mh_sb(gd, 544, 103) in
  let gp433 = mh_sb(gd, 545, 101) in
  let gp434 = mh_sb(gd, 546, 45) in
  let gp435 = mh_sb(gd, 547, 103) in
  let gp436 = mh_sb(gd, 548, 99) in
  let gp437 = mh_sb(gd, 549, 45) in
  let gp438 = mh_sb(gd, 550, 103) in
  let gp439 = mh_sb(gd, 551, 105) in
  let gp440 = mh_sb(gd, 552, 116) in
  let gp441 = mh_sb(gd, 553, 104) in
  let gp442 = mh_sb(gd, 554, 117) in
  let gp443 = mh_sb(gd, 555, 98) in
  let gp444 = mh_sb(gd, 556, 45) in
  let gp445 = mh_sb(gd, 557, 119) in
  let gp446 = mh_sb(gd, 558, 111) in
  let gp447 = mh_sb(gd, 559, 114) in
  let gp448 = mh_sb(gd, 560, 107) in
  let gp449 = mh_sb(gd, 561, 115) in
  let gp450 = mh_sb(gd, 562, 112) in
  let gp451 = mh_sb(gd, 563, 97) in
  let gp452 = mh_sb(gd, 564, 99) in
  let gp453 = mh_sb(gd, 565, 101) in
  let gp454 = mh_sb(gd, 566, 45) in
  let gp455 = mh_sb(gd, 567, 97) in
  let gp456 = mh_sb(gd, 568, 114) in
  let gp457 = mh_sb(gd, 569, 99) in
  let gp458 = mh_sb(gd, 570, 104) in
  let gp459 = mh_sb(gd, 571, 105) in
  let gp460 = mh_sb(gd, 572, 118) in
  let gp461 = mh_sb(gd, 573, 101) in
  let gp462 = mh_sb(gd, 574, 45) in
  let gp463 = mh_sb(gd, 575, 116) in
  let gp464 = mh_sb(gd, 576, 109) in
  let gp465 = mh_sb(gd, 577, 112) in
  let gp466 = mh_sb(gd, 578, 46) in
  let gp467 = mh_sb(gd, 579, 116) in
  let gp468 = mh_sb(gd, 580, 105) in
  let gp469 = mh_sb(gd, 581, 109) in
  let gp470 = mh_sb(gd, 582, 101) in
  let gp471 = mh_sb(gd, 583, 114) in
  let gp472 = mh_sb(gd, 584, 0) in
  let gp4s = (gp40 + gp41 + gp42 + gp43 + gp44 + gp45 + gp46 + gp47 + gp48 + gp49 + gp410 + gp411 + gp412 + gp413 + gp414 + gp415 + gp416 + gp417 + gp418 + gp419 + gp420 + gp421 + gp422 + gp423 + gp424 + gp425 + gp426 + gp427 + gp428 + gp429 + gp430 + gp431 + gp432 + gp433 + gp434 + gp435 + gp436 + gp437 + gp438 + gp439 + gp440 + gp441 + gp442 + gp443 + gp444 + gp445 + gp446 + gp447 + gp448 + gp449 + gp450 + gp451 + gp452 + gp453 + gp454 + gp455 + gp456 + gp457 + gp458 + gp459 + gp460 + gp461 + gp462 + gp463 + gp464 + gp465 + gp466 + gp467 + gp468 + gp469 + gp470 + gp471 + gp472) & 0 in
  let gk00 = mh_sb(gd, 640, 115) in
  let gk01 = mh_sb(gd, 641, 99) in
  let gk02 = mh_sb(gd, 642, 104) in
  let gk03 = mh_sb(gd, 643, 101) in
  let gk04 = mh_sb(gd, 644, 109) in
  let gk05 = mh_sb(gd, 645, 97) in
  let gk06 = mh_sb(gd, 646, 0) in
  let gk0s = (gk00 + gk01 + gk02 + gk03 + gk04 + gk05 + gk06) & 0 in
  let gk10 = mh_sb(gd, 672, 101) in
  let gk11 = mh_sb(gd, 673, 118) in
  let gk12 = mh_sb(gd, 674, 97) in
  let gk13 = mh_sb(gd, 675, 108) in
  let gk14 = mh_sb(gd, 676, 117) in
  let gk15 = mh_sb(gd, 677, 97) in
  let gk16 = mh_sb(gd, 678, 116) in
  let gk17 = mh_sb(gd, 679, 101) in
  let gk18 = mh_sb(gd, 680, 100) in
  let gk19 = mh_sb(gd, 681, 0) in
  let gk1s = (gk10 + gk11 + gk12 + gk13 + gk14 + gk15 + gk16 + gk17 + gk18 + gk19) & 0 in
  let gk20 = mh_sb(gd, 704, 97) in
  let gk21 = mh_sb(gd, 705, 114) in
  let gk22 = mh_sb(gd, 706, 99) in
  let gk23 = mh_sb(gd, 707, 104) in
  let gk24 = mh_sb(gd, 708, 105) in
  let gk25 = mh_sb(gd, 709, 118) in
  let gk26 = mh_sb(gd, 710, 101) in
  let gk27 = mh_sb(gd, 711, 100) in
  let gk28 = mh_sb(gd, 712, 95) in
  let gk29 = mh_sb(gd, 713, 99) in
  let gk210 = mh_sb(gd, 714, 111) in
  let gk211 = mh_sb(gd, 715, 109) in
  let gk212 = mh_sb(gd, 716, 112) in
  let gk213 = mh_sb(gd, 717, 108) in
  let gk214 = mh_sb(gd, 718, 101) in
  let gk215 = mh_sb(gd, 719, 116) in
  let gk216 = mh_sb(gd, 720, 101) in
  let gk217 = mh_sb(gd, 721, 0) in
  let gk2s = (gk20 + gk21 + gk22 + gk23 + gk24 + gk25 + gk26 + gk27 + gk28 + gk29 + gk210 + gk211 + gk212 + gk213 + gk214 + gk215 + gk216 + gk217) & 0 in
  let gk30 = mh_sb(gd, 736, 116) in
  let gk31 = mh_sb(gd, 737, 109) in
  let gk32 = mh_sb(gd, 738, 112) in
  let gk33 = mh_sb(gd, 739, 95) in
  let gk34 = mh_sb(gd, 740, 99) in
  let gk35 = mh_sb(gd, 741, 97) in
  let gk36 = mh_sb(gd, 742, 110) in
  let gk37 = mh_sb(gd, 743, 100) in
  let gk38 = mh_sb(gd, 744, 105) in
  let gk39 = mh_sb(gd, 745, 100) in
  let gk310 = mh_sb(gd, 746, 97) in
  let gk311 = mh_sb(gd, 747, 116) in
  let gk312 = mh_sb(gd, 748, 101) in
  let gk313 = mh_sb(gd, 749, 115) in
  let gk314 = mh_sb(gd, 750, 0) in
  let gk3s = (gk30 + gk31 + gk32 + gk33 + gk34 + gk35 + gk36 + gk37 + gk38 + gk39 + gk310 + gk311 + gk312 + gk313 + gk314) & 0 in
  let gk40 = mh_sb(gd, 768, 118) in
  let gk41 = mh_sb(gd, 769, 97) in
  let gk42 = mh_sb(gd, 770, 114) in
  let gk43 = mh_sb(gd, 771, 95) in
  let gk44 = mh_sb(gd, 772, 116) in
  let gk45 = mh_sb(gd, 773, 109) in
  let gk46 = mh_sb(gd, 774, 112) in
  let gk47 = mh_sb(gd, 775, 95) in
  let gk48 = mh_sb(gd, 776, 99) in
  let gk49 = mh_sb(gd, 777, 97) in
  let gk410 = mh_sb(gd, 778, 110) in
  let gk411 = mh_sb(gd, 779, 100) in
  let gk412 = mh_sb(gd, 780, 105) in
  let gk413 = mh_sb(gd, 781, 100) in
  let gk414 = mh_sb(gd, 782, 97) in
  let gk415 = mh_sb(gd, 783, 116) in
  let gk416 = mh_sb(gd, 784, 101) in
  let gk417 = mh_sb(gd, 785, 115) in
  let gk418 = mh_sb(gd, 786, 0) in
  let gk4s = (gk40 + gk41 + gk42 + gk43 + gk44 + gk45 + gk46 + gk47 + gk48 + gk49 + gk410 + gk411 + gk412 + gk413 + gk414 + gk415 + gk416 + gk417 + gk418) & 0 in
  let gk50 = mh_sb(gd, 800, 116) in
  let gk51 = mh_sb(gd, 801, 109) in
  let gk52 = mh_sb(gd, 802, 112) in
  let gk53 = mh_sb(gd, 803, 95) in
  let gk54 = mh_sb(gd, 804, 109) in
  let gk55 = mh_sb(gd, 805, 105) in
  let gk56 = mh_sb(gd, 806, 110) in
  let gk57 = mh_sb(gd, 807, 95) in
  let gk58 = mh_sb(gd, 808, 98) in
  let gk59 = mh_sb(gd, 809, 121) in
  let gk510 = mh_sb(gd, 810, 116) in
  let gk511 = mh_sb(gd, 811, 101) in
  let gk512 = mh_sb(gd, 812, 115) in
  let gk513 = mh_sb(gd, 813, 0) in
  let gk5s = (gk50 + gk51 + gk52 + gk53 + gk54 + gk55 + gk56 + gk57 + gk58 + gk59 + gk510 + gk511 + gk512 + gk513) & 0 in
  (gp0s + gp1s + gp2s + gp3s + gp4s + gk0s + gk1s + gk2s + gk3s + gk4s + gk5s) & 0;

effect(mmap) fn gap_init_data_b(gd:int) -> int =
  let go00 = mh_sb(gd, 864, 71) in
  let go01 = mh_sb(gd, 865, 72) in
  let go02 = mh_sb(gd, 866, 95) in
  let go03 = mh_sb(gd, 867, 65) in
  let go04 = mh_sb(gd, 868, 82) in
  let go05 = mh_sb(gd, 869, 67) in
  let go06 = mh_sb(gd, 870, 72) in
  let go07 = mh_sb(gd, 871, 73) in
  let go08 = mh_sb(gd, 872, 86) in
  let go09 = mh_sb(gd, 873, 69) in
  let go010 = mh_sb(gd, 874, 95) in
  let go011 = mh_sb(gd, 875, 84) in
  let go012 = mh_sb(gd, 876, 77) in
  let go013 = mh_sb(gd, 877, 80) in
  let go014 = mh_sb(gd, 878, 95) in
  let go015 = mh_sb(gd, 879, 80) in
  let go016 = mh_sb(gd, 880, 82) in
  let go017 = mh_sb(gd, 881, 69) in
  let go018 = mh_sb(gd, 882, 70) in
  let go019 = mh_sb(gd, 883, 76) in
  let go020 = mh_sb(gd, 884, 73) in
  let go021 = mh_sb(gd, 885, 71) in
  let go022 = mh_sb(gd, 886, 72) in
  let go023 = mh_sb(gd, 887, 84) in
  let go024 = mh_sb(gd, 888, 32) in
  let go025 = mh_sb(gd, 889, 111) in
  let go026 = mh_sb(gd, 890, 107) in
  let go027 = mh_sb(gd, 891, 61) in
  let go028 = mh_sb(gd, 892, 0) in
  let go0s = (go00 + go01 + go02 + go03 + go04 + go05 + go06 + go07 + go08 + go09 + go010 + go011 + go012 + go013 + go014 + go015 + go016 + go017 + go018 + go019 + go020 + go021 + go022 + go023 + go024 + go025 + go026 + go027 + go028) & 0 in
  let go10 = mh_sb(gd, 928, 32) in
  let go11 = mh_sb(gd, 929, 112) in
  let go12 = mh_sb(gd, 930, 97) in
  let go13 = mh_sb(gd, 931, 116) in
  let go14 = mh_sb(gd, 932, 104) in
  let go15 = mh_sb(gd, 933, 115) in
  let go16 = mh_sb(gd, 934, 95) in
  let go17 = mh_sb(gd, 935, 111) in
  let go18 = mh_sb(gd, 936, 107) in
  let go19 = mh_sb(gd, 937, 61) in
  let go110 = mh_sb(gd, 938, 0) in
  let go1s = (go10 + go11 + go12 + go13 + go14 + go15 + go16 + go17 + go18 + go19 + go110) & 0 in
  let go20 = mh_sb(gd, 960, 47) in
  let go21 = mh_sb(gd, 961, 53) in
  let go22 = mh_sb(gd, 962, 32) in
  let go23 = mh_sb(gd, 963, 115) in
  let go24 = mh_sb(gd, 964, 99) in
  let go25 = mh_sb(gd, 965, 104) in
  let go26 = mh_sb(gd, 966, 101) in
  let go27 = mh_sb(gd, 967, 109) in
  let go28 = mh_sb(gd, 968, 97) in
  let go29 = mh_sb(gd, 969, 61) in
  let go210 = mh_sb(gd, 970, 0) in
  let go2s = (go20 + go21 + go22 + go23 + go24 + go25 + go26 + go27 + go28 + go29 + go210) & 0 in
  let go30 = mh_sb(gd, 992, 32) in
  let go31 = mh_sb(gd, 993, 99) in
  let go32 = mh_sb(gd, 994, 117) in
  let go33 = mh_sb(gd, 995, 114) in
  let go34 = mh_sb(gd, 996, 115) in
  let go35 = mh_sb(gd, 997, 111) in
  let go36 = mh_sb(gd, 998, 114) in
  let go37 = mh_sb(gd, 999, 95) in
  let go38 = mh_sb(gd, 1000, 115) in
  let go39 = mh_sb(gd, 1001, 99) in
  let go310 = mh_sb(gd, 1002, 104) in
  let go311 = mh_sb(gd, 1003, 101) in
  let go312 = mh_sb(gd, 1004, 109) in
  let go313 = mh_sb(gd, 1005, 97) in
  let go314 = mh_sb(gd, 1006, 61) in
  let go315 = mh_sb(gd, 1007, 0) in
  let go3s = (go30 + go31 + go32 + go33 + go34 + go35 + go36 + go37 + go38 + go39 + go310 + go311 + go312 + go313 + go314 + go315) & 0 in
  let go40 = mh_sb(gd, 1024, 32) in
  let go41 = mh_sb(gd, 1025, 101) in
  let go42 = mh_sb(gd, 1026, 118) in
  let go43 = mh_sb(gd, 1027, 97) in
  let go44 = mh_sb(gd, 1028, 108) in
  let go45 = mh_sb(gd, 1029, 117) in
  let go46 = mh_sb(gd, 1030, 97) in
  let go47 = mh_sb(gd, 1031, 116) in
  let go48 = mh_sb(gd, 1032, 101) in
  let go49 = mh_sb(gd, 1033, 100) in
  let go410 = mh_sb(gd, 1034, 61) in
  let go411 = mh_sb(gd, 1035, 0) in
  let go4s = (go40 + go41 + go42 + go43 + go44 + go45 + go46 + go47 + go48 + go49 + go410 + go411) & 0 in
  let go50 = mh_sb(gd, 1056, 32) in
  let go51 = mh_sb(gd, 1057, 97) in
  let go52 = mh_sb(gd, 1058, 114) in
  let go53 = mh_sb(gd, 1059, 99) in
  let go54 = mh_sb(gd, 1060, 104) in
  let go55 = mh_sb(gd, 1061, 105) in
  let go56 = mh_sb(gd, 1062, 118) in
  let go57 = mh_sb(gd, 1063, 101) in
  let go58 = mh_sb(gd, 1064, 100) in
  let go59 = mh_sb(gd, 1065, 95) in
  let go510 = mh_sb(gd, 1066, 99) in
  let go511 = mh_sb(gd, 1067, 111) in
  let go512 = mh_sb(gd, 1068, 109) in
  let go513 = mh_sb(gd, 1069, 112) in
  let go514 = mh_sb(gd, 1070, 108) in
  let go515 = mh_sb(gd, 1071, 101) in
  let go516 = mh_sb(gd, 1072, 116) in
  let go517 = mh_sb(gd, 1073, 101) in
  let go518 = mh_sb(gd, 1074, 61) in
  let go519 = mh_sb(gd, 1075, 0) in
  let go5s = (go50 + go51 + go52 + go53 + go54 + go55 + go56 + go57 + go58 + go59 + go510 + go511 + go512 + go513 + go514 + go515 + go516 + go517 + go518 + go519) & 0 in
  let go60 = mh_sb(gd, 1088, 32) in
  let go61 = mh_sb(gd, 1089, 116) in
  let go62 = mh_sb(gd, 1090, 109) in
  let go63 = mh_sb(gd, 1091, 112) in
  let go64 = mh_sb(gd, 1092, 95) in
  let go65 = mh_sb(gd, 1093, 99) in
  let go66 = mh_sb(gd, 1094, 97) in
  let go67 = mh_sb(gd, 1095, 110) in
  let go68 = mh_sb(gd, 1096, 100) in
  let go69 = mh_sb(gd, 1097, 105) in
  let go610 = mh_sb(gd, 1098, 100) in
  let go611 = mh_sb(gd, 1099, 97) in
  let go612 = mh_sb(gd, 1100, 116) in
  let go613 = mh_sb(gd, 1101, 101) in
  let go614 = mh_sb(gd, 1102, 115) in
  let go615 = mh_sb(gd, 1103, 61) in
  let go616 = mh_sb(gd, 1104, 0) in
  let go6s = (go60 + go61 + go62 + go63 + go64 + go65 + go66 + go67 + go68 + go69 + go610 + go611 + go612 + go613 + go614 + go615 + go616) & 0 in
  let go70 = mh_sb(gd, 1120, 32) in
  let go71 = mh_sb(gd, 1121, 118) in
  let go72 = mh_sb(gd, 1122, 97) in
  let go73 = mh_sb(gd, 1123, 114) in
  let go74 = mh_sb(gd, 1124, 95) in
  let go75 = mh_sb(gd, 1125, 116) in
  let go76 = mh_sb(gd, 1126, 109) in
  let go77 = mh_sb(gd, 1127, 112) in
  let go78 = mh_sb(gd, 1128, 95) in
  let go79 = mh_sb(gd, 1129, 99) in
  let go710 = mh_sb(gd, 1130, 97) in
  let go711 = mh_sb(gd, 1131, 110) in
  let go712 = mh_sb(gd, 1132, 100) in
  let go713 = mh_sb(gd, 1133, 105) in
  let go714 = mh_sb(gd, 1134, 100) in
  let go715 = mh_sb(gd, 1135, 97) in
  let go716 = mh_sb(gd, 1136, 116) in
  let go717 = mh_sb(gd, 1137, 101) in
  let go718 = mh_sb(gd, 1138, 115) in
  let go719 = mh_sb(gd, 1139, 61) in
  let go720 = mh_sb(gd, 1140, 0) in
  let go7s = (go70 + go71 + go72 + go73 + go74 + go75 + go76 + go77 + go78 + go79 + go710 + go711 + go712 + go713 + go714 + go715 + go716 + go717 + go718 + go719 + go720) & 0 in
  let go80 = mh_sb(gd, 1152, 32) in
  let go81 = mh_sb(gd, 1153, 116) in
  let go82 = mh_sb(gd, 1154, 109) in
  let go83 = mh_sb(gd, 1155, 112) in
  let go84 = mh_sb(gd, 1156, 95) in
  let go85 = mh_sb(gd, 1157, 109) in
  let go86 = mh_sb(gd, 1158, 105) in
  let go87 = mh_sb(gd, 1159, 110) in
  let go88 = mh_sb(gd, 1160, 95) in
  let go89 = mh_sb(gd, 1161, 98) in
  let go810 = mh_sb(gd, 1162, 121) in
  let go811 = mh_sb(gd, 1163, 116) in
  let go812 = mh_sb(gd, 1164, 101) in
  let go813 = mh_sb(gd, 1165, 115) in
  let go814 = mh_sb(gd, 1166, 61) in
  let go815 = mh_sb(gd, 1167, 0) in
  let go8s = (go80 + go81 + go82 + go83 + go84 + go85 + go86 + go87 + go88 + go89 + go810 + go811 + go812 + go813 + go814 + go815) & 0 in
  let go90 = mh_sb(gd, 1184, 32) in
  let go91 = mh_sb(gd, 1185, 115) in
  let go92 = mh_sb(gd, 1186, 99) in
  let go93 = mh_sb(gd, 1187, 97) in
  let go94 = mh_sb(gd, 1188, 110) in
  let go95 = mh_sb(gd, 1189, 95) in
  let go96 = mh_sb(gd, 1190, 98) in
  let go97 = mh_sb(gd, 1191, 121) in
  let go98 = mh_sb(gd, 1192, 116) in
  let go99 = mh_sb(gd, 1193, 101) in
  let go910 = mh_sb(gd, 1194, 115) in
  let go911 = mh_sb(gd, 1195, 61) in
  let go912 = mh_sb(gd, 1196, 0) in
  let go9s = (go90 + go91 + go92 + go93 + go94 + go95 + go96 + go97 + go98 + go99 + go910 + go911 + go912) & 0 in
  let goa0 = mh_sb(gd, 1216, 116) in
  let goa1 = mh_sb(gd, 1217, 114) in
  let goa2 = mh_sb(gd, 1218, 117) in
  let goa3 = mh_sb(gd, 1219, 101) in
  let goa4 = mh_sb(gd, 1220, 0) in
  let goas = (goa0 + goa1 + goa2 + goa3 + goa4) & 0 in
  let gob0 = mh_sb(gd, 1232, 102) in
  let gob1 = mh_sb(gd, 1233, 97) in
  let gob2 = mh_sb(gd, 1234, 108) in
  let gob3 = mh_sb(gd, 1235, 115) in
  let gob4 = mh_sb(gd, 1236, 101) in
  let gob5 = mh_sb(gd, 1237, 0) in
  let gobs = (gob0 + gob1 + gob2 + gob3 + gob4 + gob5) & 0 in
  let goc0 = mh_sb(gd, 1248, 10) in
  let goc1 = mh_sb(gd, 1249, 0) in
  let gocs = (goc0 + goc1) & 0 in
  let gs00 = mh_sb(gd, 1280, 71) in
  let gs01 = mh_sb(gd, 1281, 72) in
  let gs02 = mh_sb(gd, 1282, 95) in
  let gs03 = mh_sb(gd, 1283, 65) in
  let gs04 = mh_sb(gd, 1284, 82) in
  let gs05 = mh_sb(gd, 1285, 67) in
  let gs06 = mh_sb(gd, 1286, 72) in
  let gs07 = mh_sb(gd, 1287, 73) in
  let gs08 = mh_sb(gd, 1288, 86) in
  let gs09 = mh_sb(gd, 1289, 69) in
  let gs010 = mh_sb(gd, 1290, 95) in
  let gs011 = mh_sb(gd, 1291, 84) in
  let gs012 = mh_sb(gd, 1292, 77) in
  let gs013 = mh_sb(gd, 1293, 80) in
  let gs014 = mh_sb(gd, 1294, 95) in
  let gs015 = mh_sb(gd, 1295, 80) in
  let gs016 = mh_sb(gd, 1296, 82) in
  let gs017 = mh_sb(gd, 1297, 69) in
  let gs018 = mh_sb(gd, 1298, 70) in
  let gs019 = mh_sb(gd, 1299, 76) in
  let gs020 = mh_sb(gd, 1300, 73) in
  let gs021 = mh_sb(gd, 1301, 71) in
  let gs022 = mh_sb(gd, 1302, 72) in
  let gs023 = mh_sb(gd, 1303, 84) in
  let gs024 = mh_sb(gd, 1304, 95) in
  let gs025 = mh_sb(gd, 1305, 83) in
  let gs026 = mh_sb(gd, 1306, 69) in
  let gs027 = mh_sb(gd, 1307, 76) in
  let gs028 = mh_sb(gd, 1308, 70) in
  let gs029 = mh_sb(gd, 1309, 84) in
  let gs030 = mh_sb(gd, 1310, 69) in
  let gs031 = mh_sb(gd, 1311, 83) in
  let gs032 = mh_sb(gd, 1312, 84) in
  let gs033 = mh_sb(gd, 1313, 61) in
  let gs034 = mh_sb(gd, 1314, 80) in
  let gs035 = mh_sb(gd, 1315, 65) in
  let gs036 = mh_sb(gd, 1316, 83) in
  let gs037 = mh_sb(gd, 1317, 83) in
  let gs038 = mh_sb(gd, 1318, 32) in
  let gs039 = mh_sb(gd, 1319, 111) in
  let gs040 = mh_sb(gd, 1320, 107) in
  let gs041 = mh_sb(gd, 1321, 61) in
  let gs042 = mh_sb(gd, 1322, 53) in
  let gs043 = mh_sb(gd, 1323, 47) in
  let gs044 = mh_sb(gd, 1324, 53) in
  let gs045 = mh_sb(gd, 1325, 10) in
  let gs046 = mh_sb(gd, 1326, 0) in
  let gs0s = (gs00 + gs01 + gs02 + gs03 + gs04 + gs05 + gs06 + gs07 + gs08 + gs09 + gs010 + gs011 + gs012 + gs013 + gs014 + gs015 + gs016 + gs017 + gs018 + gs019 + gs020 + gs021 + gs022 + gs023 + gs024 + gs025 + gs026 + gs027 + gs028 + gs029 + gs030 + gs031 + gs032 + gs033 + gs034 + gs035 + gs036 + gs037 + gs038 + gs039 + gs040 + gs041 + gs042 + gs043 + gs044 + gs045 + gs046) & 0 in
  let gs10 = mh_sb(gd, 1344, 71) in
  let gs11 = mh_sb(gd, 1345, 72) in
  let gs12 = mh_sb(gd, 1346, 95) in
  let gs13 = mh_sb(gd, 1347, 65) in
  let gs14 = mh_sb(gd, 1348, 82) in
  let gs15 = mh_sb(gd, 1349, 67) in
  let gs16 = mh_sb(gd, 1350, 72) in
  let gs17 = mh_sb(gd, 1351, 73) in
  let gs18 = mh_sb(gd, 1352, 86) in
  let gs19 = mh_sb(gd, 1353, 69) in
  let gs110 = mh_sb(gd, 1354, 95) in
  let gs111 = mh_sb(gd, 1355, 84) in
  let gs112 = mh_sb(gd, 1356, 77) in
  let gs113 = mh_sb(gd, 1357, 80) in
  let gs114 = mh_sb(gd, 1358, 95) in
  let gs115 = mh_sb(gd, 1359, 80) in
  let gs116 = mh_sb(gd, 1360, 82) in
  let gs117 = mh_sb(gd, 1361, 69) in
  let gs118 = mh_sb(gd, 1362, 70) in
  let gs119 = mh_sb(gd, 1363, 76) in
  let gs120 = mh_sb(gd, 1364, 73) in
  let gs121 = mh_sb(gd, 1365, 71) in
  let gs122 = mh_sb(gd, 1366, 72) in
  let gs123 = mh_sb(gd, 1367, 84) in
  let gs124 = mh_sb(gd, 1368, 95) in
  let gs125 = mh_sb(gd, 1369, 83) in
  let gs126 = mh_sb(gd, 1370, 69) in
  let gs127 = mh_sb(gd, 1371, 76) in
  let gs128 = mh_sb(gd, 1372, 70) in
  let gs129 = mh_sb(gd, 1373, 84) in
  let gs130 = mh_sb(gd, 1374, 69) in
  let gs131 = mh_sb(gd, 1375, 83) in
  let gs132 = mh_sb(gd, 1376, 84) in
  let gs133 = mh_sb(gd, 1377, 61) in
  let gs134 = mh_sb(gd, 1378, 70) in
  let gs135 = mh_sb(gd, 1379, 65) in
  let gs136 = mh_sb(gd, 1380, 73) in
  let gs137 = mh_sb(gd, 1381, 76) in
  let gs138 = mh_sb(gd, 1382, 10) in
  let gs139 = mh_sb(gd, 1383, 0) in
  let gs1s = (gs10 + gs11 + gs12 + gs13 + gs14 + gs15 + gs16 + gs17 + gs18 + gs19 + gs110 + gs111 + gs112 + gs113 + gs114 + gs115 + gs116 + gs117 + gs118 + gs119 + gs120 + gs121 + gs122 + gs123 + gs124 + gs125 + gs126 + gs127 + gs128 + gs129 + gs130 + gs131 + gs132 + gs133 + gs134 + gs135 + gs136 + gs137 + gs138 + gs139) & 0 in
  (go0s + go1s + go2s + go3s + go4s + go5s + go6s + go7s + go8s + go9s + goas + gobs + gocs + gs0s + gs1s) & 0;

effect(mmap) fn gap_init_data_c(gd:int) -> int =
  let gj00 = mh_sb(gd, 1408, 123) in
  let gj01 = mh_sb(gd, 1409, 34) in
  let gj02 = mh_sb(gd, 1410, 115) in
  let gj03 = mh_sb(gd, 1411, 99) in
  let gj04 = mh_sb(gd, 1412, 104) in
  let gj05 = mh_sb(gd, 1413, 101) in
  let gj06 = mh_sb(gd, 1414, 109) in
  let gj07 = mh_sb(gd, 1415, 97) in
  let gj08 = mh_sb(gd, 1416, 34) in
  let gj09 = mh_sb(gd, 1417, 58) in
  let gj010 = mh_sb(gd, 1418, 53) in
  let gj011 = mh_sb(gd, 1419, 44) in
  let gj012 = mh_sb(gd, 1420, 34) in
  let gj013 = mh_sb(gd, 1421, 101) in
  let gj014 = mh_sb(gd, 1422, 118) in
  let gj015 = mh_sb(gd, 1423, 97) in
  let gj016 = mh_sb(gd, 1424, 108) in
  let gj017 = mh_sb(gd, 1425, 117) in
  let gj018 = mh_sb(gd, 1426, 97) in
  let gj019 = mh_sb(gd, 1427, 116) in
  let gj020 = mh_sb(gd, 1428, 101) in
  let gj021 = mh_sb(gd, 1429, 100) in
  let gj022 = mh_sb(gd, 1430, 34) in
  let gj023 = mh_sb(gd, 1431, 58) in
  let gj024 = mh_sb(gd, 1432, 50) in
  let gj025 = mh_sb(gd, 1433, 44) in
  let gj026 = mh_sb(gd, 1434, 34) in
  let gj027 = mh_sb(gd, 1435, 97) in
  let gj028 = mh_sb(gd, 1436, 114) in
  let gj029 = mh_sb(gd, 1437, 99) in
  let gj030 = mh_sb(gd, 1438, 104) in
  let gj031 = mh_sb(gd, 1439, 105) in
  let gj032 = mh_sb(gd, 1440, 118) in
  let gj033 = mh_sb(gd, 1441, 101) in
  let gj034 = mh_sb(gd, 1442, 100) in
  let gj035 = mh_sb(gd, 1443, 95) in
  let gj036 = mh_sb(gd, 1444, 99) in
  let gj037 = mh_sb(gd, 1445, 111) in
  let gj038 = mh_sb(gd, 1446, 109) in
  let gj039 = mh_sb(gd, 1447, 112) in
  let gj040 = mh_sb(gd, 1448, 108) in
  let gj041 = mh_sb(gd, 1449, 101) in
  let gj042 = mh_sb(gd, 1450, 116) in
  let gj043 = mh_sb(gd, 1451, 101) in
  let gj044 = mh_sb(gd, 1452, 34) in
  let gj045 = mh_sb(gd, 1453, 58) in
  let gj046 = mh_sb(gd, 1454, 49) in
  let gj047 = mh_sb(gd, 1455, 44) in
  let gj048 = mh_sb(gd, 1456, 34) in
  let gj049 = mh_sb(gd, 1457, 116) in
  let gj050 = mh_sb(gd, 1458, 109) in
  let gj051 = mh_sb(gd, 1459, 112) in
  let gj052 = mh_sb(gd, 1460, 95) in
  let gj053 = mh_sb(gd, 1461, 99) in
  let gj054 = mh_sb(gd, 1462, 97) in
  let gj055 = mh_sb(gd, 1463, 110) in
  let gj056 = mh_sb(gd, 1464, 100) in
  let gj057 = mh_sb(gd, 1465, 105) in
  let gj058 = mh_sb(gd, 1466, 100) in
  let gj059 = mh_sb(gd, 1467, 97) in
  let gj060 = mh_sb(gd, 1468, 116) in
  let gj061 = mh_sb(gd, 1469, 101) in
  let gj062 = mh_sb(gd, 1470, 115) in
  let gj063 = mh_sb(gd, 1471, 34) in
  let gj064 = mh_sb(gd, 1472, 58) in
  let gj065 = mh_sb(gd, 1473, 51) in
  let gj066 = mh_sb(gd, 1474, 44) in
  let gj067 = mh_sb(gd, 1475, 34) in
  let gj068 = mh_sb(gd, 1476, 118) in
  let gj069 = mh_sb(gd, 1477, 97) in
  let gj070 = mh_sb(gd, 1478, 114) in
  let gj071 = mh_sb(gd, 1479, 95) in
  let gj072 = mh_sb(gd, 1480, 116) in
  let gj073 = mh_sb(gd, 1481, 109) in
  let gj074 = mh_sb(gd, 1482, 112) in
  let gj075 = mh_sb(gd, 1483, 95) in
  let gj076 = mh_sb(gd, 1484, 99) in
  let gj077 = mh_sb(gd, 1485, 97) in
  let gj078 = mh_sb(gd, 1486, 110) in
  let gj079 = mh_sb(gd, 1487, 100) in
  let gj080 = mh_sb(gd, 1488, 105) in
  let gj081 = mh_sb(gd, 1489, 100) in
  let gj082 = mh_sb(gd, 1490, 97) in
  let gj083 = mh_sb(gd, 1491, 116) in
  let gj084 = mh_sb(gd, 1492, 101) in
  let gj085 = mh_sb(gd, 1493, 115) in
  let gj086 = mh_sb(gd, 1494, 34) in
  let gj087 = mh_sb(gd, 1495, 58) in
  let gj088 = mh_sb(gd, 1496, 48) in
  let gj089 = mh_sb(gd, 1497, 44) in
  let gj090 = mh_sb(gd, 1498, 34) in
  let gj091 = mh_sb(gd, 1499, 116) in
  let gj092 = mh_sb(gd, 1500, 109) in
  let gj093 = mh_sb(gd, 1501, 112) in
  let gj094 = mh_sb(gd, 1502, 95) in
  let gj095 = mh_sb(gd, 1503, 109) in
  let gj096 = mh_sb(gd, 1504, 105) in
  let gj097 = mh_sb(gd, 1505, 110) in
  let gj098 = mh_sb(gd, 1506, 95) in
  let gj099 = mh_sb(gd, 1507, 98) in
  let gj0100 = mh_sb(gd, 1508, 121) in
  let gj0101 = mh_sb(gd, 1509, 116) in
  let gj0102 = mh_sb(gd, 1510, 101) in
  let gj0103 = mh_sb(gd, 1511, 115) in
  let gj0104 = mh_sb(gd, 1512, 34) in
  let gj0105 = mh_sb(gd, 1513, 58) in
  let gj0106 = mh_sb(gd, 1514, 54) in
  let gj0107 = mh_sb(gd, 1515, 55) in
  let gj0108 = mh_sb(gd, 1516, 49) in
  let gj0109 = mh_sb(gd, 1517, 48) in
  let gj0110 = mh_sb(gd, 1518, 56) in
  let gj0111 = mh_sb(gd, 1519, 56) in
  let gj0112 = mh_sb(gd, 1520, 54) in
  let gj0113 = mh_sb(gd, 1521, 52) in
  let gj0114 = mh_sb(gd, 1522, 125) in
  let gj0115 = mh_sb(gd, 1523, 0) in
  let gj0s = (gj00 + gj01 + gj02 + gj03 + gj04 + gj05 + gj06 + gj07 + gj08 + gj09 + gj010 + gj011 + gj012 + gj013 + gj014 + gj015 + gj016 + gj017 + gj018 + gj019 + gj020 + gj021 + gj022 + gj023 + gj024 + gj025 + gj026 + gj027 + gj028 + gj029 + gj030 + gj031 + gj032 + gj033 + gj034 + gj035 + gj036 + gj037 + gj038 + gj039 + gj040 + gj041 + gj042 + gj043 + gj044 + gj045 + gj046 + gj047 + gj048 + gj049 + gj050 + gj051 + gj052 + gj053 + gj054 + gj055 + gj056 + gj057 + gj058 + gj059 + gj060 + gj061 + gj062 + gj063 + gj064 + gj065 + gj066 + gj067 + gj068 + gj069 + gj070 + gj071 + gj072 + gj073 + gj074 + gj075 + gj076 + gj077 + gj078 + gj079 + gj080 + gj081 + gj082 + gj083 + gj084 + gj085 + gj086 + gj087 + gj088 + gj089 + gj090 + gj091 + gj092 + gj093 + gj094 + gj095 + gj096 + gj097 + gj098 + gj099 + gj0100 + gj0101 + gj0102 + gj0103 + gj0104 + gj0105 + gj0106 + gj0107 + gj0108 + gj0109 + gj0110 + gj0111 + gj0112 + gj0113 + gj0114 + gj0115) & 0 in
  let gj10 = mh_sb(gd, 1600, 123) in
  let gj11 = mh_sb(gd, 1601, 34) in
  let gj12 = mh_sb(gd, 1602, 110) in
  let gj13 = mh_sb(gd, 1603, 101) in
  let gj14 = mh_sb(gd, 1604, 115) in
  let gj15 = mh_sb(gd, 1605, 116) in
  let gj16 = mh_sb(gd, 1606, 101) in
  let gj17 = mh_sb(gd, 1607, 100) in
  let gj18 = mh_sb(gd, 1608, 34) in
  let gj19 = mh_sb(gd, 1609, 58) in
  let gj110 = mh_sb(gd, 1610, 123) in
  let gj111 = mh_sb(gd, 1611, 34) in
  let gj112 = mh_sb(gd, 1612, 115) in
  let gj113 = mh_sb(gd, 1613, 99) in
  let gj114 = mh_sb(gd, 1614, 104) in
  let gj115 = mh_sb(gd, 1615, 101) in
  let gj116 = mh_sb(gd, 1616, 109) in
  let gj117 = mh_sb(gd, 1617, 97) in
  let gj118 = mh_sb(gd, 1618, 34) in
  let gj119 = mh_sb(gd, 1619, 58) in
  let gj120 = mh_sb(gd, 1620, 57) in
  let gj121 = mh_sb(gd, 1621, 57) in
  let gj122 = mh_sb(gd, 1622, 125) in
  let gj123 = mh_sb(gd, 1623, 44) in
  let gj124 = mh_sb(gd, 1624, 34) in
  let gj125 = mh_sb(gd, 1625, 115) in
  let gj126 = mh_sb(gd, 1626, 99) in
  let gj127 = mh_sb(gd, 1627, 104) in
  let gj128 = mh_sb(gd, 1628, 101) in
  let gj129 = mh_sb(gd, 1629, 109) in
  let gj130 = mh_sb(gd, 1630, 97) in
  let gj131 = mh_sb(gd, 1631, 34) in
  let gj132 = mh_sb(gd, 1632, 58) in
  let gj133 = mh_sb(gd, 1633, 49) in
  let gj134 = mh_sb(gd, 1634, 125) in
  let gj135 = mh_sb(gd, 1635, 0) in
  let gj1s = (gj10 + gj11 + gj12 + gj13 + gj14 + gj15 + gj16 + gj17 + gj18 + gj19 + gj110 + gj111 + gj112 + gj113 + gj114 + gj115 + gj116 + gj117 + gj118 + gj119 + gj120 + gj121 + gj122 + gj123 + gj124 + gj125 + gj126 + gj127 + gj128 + gj129 + gj130 + gj131 + gj132 + gj133 + gj134 + gj135) & 0 in
  let gt00 = mh_sb(gd, 1664, 46) in
  let gt01 = mh_sb(gd, 1665, 46) in
  let gt02 = mh_sb(gd, 1666, 47) in
  let gt03 = mh_sb(gd, 1667, 98) in
  let gt04 = mh_sb(gd, 1668, 97) in
  let gt05 = mh_sb(gd, 1669, 100) in
  let gt06 = mh_sb(gd, 1670, 0) in
  let gt0s = (gt00 + gt01 + gt02 + gt03 + gt04 + gt05 + gt06) & 0 in
  let gt10 = mh_sb(gd, 1680, 47) in
  let gt11 = mh_sb(gd, 1681, 116) in
  let gt12 = mh_sb(gd, 1682, 109) in
  let gt13 = mh_sb(gd, 1683, 112) in
  let gt14 = mh_sb(gd, 1684, 47) in
  let gt15 = mh_sb(gd, 1685, 103) in
  let gt16 = mh_sb(gd, 1686, 97) in
  let gt17 = mh_sb(gd, 1687, 112) in
  let gt18 = mh_sb(gd, 1688, 45) in
  let gt19 = mh_sb(gd, 1689, 111) in
  let gt110 = mh_sb(gd, 1690, 107) in
  let gt111 = mh_sb(gd, 1691, 0) in
  let gt1s = (gt10 + gt11 + gt12 + gt13 + gt14 + gt15 + gt16 + gt17 + gt18 + gt19 + gt110 + gt111) & 0 in
  let gt20 = mh_sb(gd, 1696, 97) in
  let gt21 = mh_sb(gd, 1697, 46) in
  let gt22 = mh_sb(gd, 1698, 46) in
  let gt23 = mh_sb(gd, 1699, 98) in
  let gt24 = mh_sb(gd, 1700, 0) in
  let gt2s = (gt20 + gt21 + gt22 + gt23 + gt24) & 0 in
  let gt30 = mh_sb(gd, 1712, 47) in
  let gt31 = mh_sb(gd, 1713, 97) in
  let gt32 = mh_sb(gd, 1714, 47) in
  let gt33 = mh_sb(gd, 1715, 46) in
  let gt34 = mh_sb(gd, 1716, 46) in
  let gt35 = mh_sb(gd, 1717, 47) in
  let gt36 = mh_sb(gd, 1718, 98) in
  let gt37 = mh_sb(gd, 1719, 0) in
  let gt3s = (gt30 + gt31 + gt32 + gt33 + gt34 + gt35 + gt36 + gt37) & 0 in
  let gt40 = mh_sb(gd, 1728, 45) in
  let gt41 = mh_sb(gd, 1729, 45) in
  let gt42 = mh_sb(gd, 1730, 103) in
  let gt43 = mh_sb(gd, 1731, 104) in
  let gt44 = mh_sb(gd, 1732, 45) in
  let gt45 = mh_sb(gd, 1733, 97) in
  let gt46 = mh_sb(gd, 1734, 114) in
  let gt47 = mh_sb(gd, 1735, 99) in
  let gt48 = mh_sb(gd, 1736, 104) in
  let gt49 = mh_sb(gd, 1737, 105) in
  let gt410 = mh_sb(gd, 1738, 118) in
  let gt411 = mh_sb(gd, 1739, 101) in
  let gt412 = mh_sb(gd, 1740, 45) in
  let gt413 = mh_sb(gd, 1741, 116) in
  let gt414 = mh_sb(gd, 1742, 109) in
  let gt415 = mh_sb(gd, 1743, 112) in
  let gt416 = mh_sb(gd, 1744, 45) in
  let gt417 = mh_sb(gd, 1745, 112) in
  let gt418 = mh_sb(gd, 1746, 114) in
  let gt419 = mh_sb(gd, 1747, 101) in
  let gt420 = mh_sb(gd, 1748, 102) in
  let gt421 = mh_sb(gd, 1749, 108) in
  let gt422 = mh_sb(gd, 1750, 105) in
  let gt423 = mh_sb(gd, 1751, 103) in
  let gt424 = mh_sb(gd, 1752, 104) in
  let gt425 = mh_sb(gd, 1753, 116) in
  let gt426 = mh_sb(gd, 1754, 45) in
  let gt427 = mh_sb(gd, 1755, 102) in
  let gt428 = mh_sb(gd, 1756, 111) in
  let gt429 = mh_sb(gd, 1757, 111) in
  let gt430 = mh_sb(gd, 1758, 0) in
  let gt4s = (gt40 + gt41 + gt42 + gt43 + gt44 + gt45 + gt46 + gt47 + gt48 + gt49 + gt410 + gt411 + gt412 + gt413 + gt414 + gt415 + gt416 + gt417 + gt418 + gt419 + gt420 + gt421 + gt422 + gt423 + gt424 + gt425 + gt426 + gt427 + gt428 + gt429 + gt430) & 0 in
  let gt50 = mh_sb(gd, 1776, 45) in
  let gt51 = mh_sb(gd, 1777, 45) in
  let gt52 = mh_sb(gd, 1778, 117) in
  let gt53 = mh_sb(gd, 1779, 115) in
  let gt54 = mh_sb(gd, 1780, 97) in
  let gt55 = mh_sb(gd, 1781, 103) in
  let gt56 = mh_sb(gd, 1782, 101) in
  let gt57 = mh_sb(gd, 1783, 45) in
  let gt58 = mh_sb(gd, 1784, 103) in
  let gt59 = mh_sb(gd, 1785, 114) in
  let gt510 = mh_sb(gd, 1786, 97) in
  let gt511 = mh_sb(gd, 1787, 112) in
  let gt512 = mh_sb(gd, 1788, 104) in
  let gt513 = mh_sb(gd, 1789, 45) in
  let gt514 = mh_sb(gd, 1790, 112) in
  let gt515 = mh_sb(gd, 1791, 114) in
  let gt516 = mh_sb(gd, 1792, 101) in
  let gt517 = mh_sb(gd, 1793, 102) in
  let gt518 = mh_sb(gd, 1794, 108) in
  let gt519 = mh_sb(gd, 1795, 105) in
  let gt520 = mh_sb(gd, 1796, 103) in
  let gt521 = mh_sb(gd, 1797, 104) in
  let gt522 = mh_sb(gd, 1798, 116) in
  let gt523 = mh_sb(gd, 1799, 0) in
  let gt5s = (gt50 + gt51 + gt52 + gt53 + gt54 + gt55 + gt56 + gt57 + gt58 + gt59 + gt510 + gt511 + gt512 + gt513 + gt514 + gt515 + gt516 + gt517 + gt518 + gt519 + gt520 + gt521 + gt522 + gt523) & 0 in
  let gt60 = mh_sb(gd, 1824, 109) in
  let gt61 = mh_sb(gd, 1825, 105) in
  let gt62 = mh_sb(gd, 1826, 115) in
  let gt63 = mh_sb(gd, 1827, 115) in
  let gt64 = mh_sb(gd, 1828, 105) in
  let gt65 = mh_sb(gd, 1829, 110) in
  let gt66 = mh_sb(gd, 1830, 103) in
  let gt67 = mh_sb(gd, 1831, 95) in
  let gt68 = mh_sb(gd, 1832, 107) in
  let gt69 = mh_sb(gd, 1833, 101) in
  let gt610 = mh_sb(gd, 1834, 121) in
  let gt611 = mh_sb(gd, 1835, 0) in
  let gt6s = (gt60 + gt61 + gt62 + gt63 + gt64 + gt65 + gt66 + gt67 + gt68 + gt69 + gt610 + gt611) & 0 in
  (gj0s + gj1s + gt0s + gt1s + gt2s + gt3s + gt4s + gt5s + gt6s) & 0;

effect(mmap) fn gap_init_data(gd:int) -> int =
  let a = gap_init_data_a(gd) in
  let b = gap_init_data_b(gd) in
  let c = gap_init_data_c(gd) in
  (a + b + c) & 0;

effect(mmap, write) fn gap_err64(gb:int) -> int =
  let l = mh_cstr_len(gb, 256, 120) in
  let w = sys_write(2, gb + 256, l) in
  64 + (w & 0);

effect(mmap) fn gap_is_prefix_step(gb:int, i:int) -> int =
  let st = mh_rd64(gb, 3584) in
  st != 0 ? gb : (
    let c = mh_gb(gb, 384 + i) in
    c == 0 ? gb + (mh_wr64(gb, 3584, 1) & 0) : (
      let a = mh_gb(gb, 512 + i) in
      a != c ? gb + (mh_wr64(gb, 3584, -1) & 0) : gb
    )
  );

effect(mmap) fn gap_is_prefix(gb:int) -> int =
  let z = mh_wr64(gb, 3584, 0) in
  let r = iterate(gap_is_prefix_step, 28, gb + (z & 0)) in
  let st = mh_rd64(gb, 3584) in
  (st == 1 ? 1 : 0) + (r & 0);

effect(mmap) fn gap_has_dotdot_step(gb:int, i:int) -> int =
  let base = mh_rd64(gb, 3592) in
  let found = mh_rd64(gb, 3600) in
  let done = mh_rd64(gb, 3608) in
  (found != 0 || done != 0) ? gb : (
    let c0 = mh_gb(gb, base + i) in
    c0 == 0 ? gb + (mh_wr64(gb, 3608, 1) & 0) : (
      c0 == 46 ? (
        let c1 = mh_gb(gb, base + i + 1) in
        c1 == 46 ? (
          let prev_ok = i == 0 ? 1 : (mh_gb(gb, base + i - 1) == 47 ? 1 : 0) in
          let c2 = mh_gb(gb, base + i + 2) in
          let next_ok = (c2 == 0 || c2 == 47) ? 1 : 0 in
          (prev_ok == 1 && next_ok == 1) ? gb + (mh_wr64(gb, 3600, 1) & 0) : gb
        ) : gb
      ) : gb
    )
  );

effect(mmap) fn gap_has_dotdot(gb:int, off:int) -> int =
  let z0 = mh_wr64(gb, 3592, off) in
  let z1 = mh_wr64(gb, 3600, 0) in
  let z2 = mh_wr64(gb, 3608, 0) in
  let r = iterate(gap_has_dotdot_step, 240, gb + ((z0 + z1 + z2) & 0)) in
  let found = mh_rd64(gb, 3600) in
  (found == 1 ? 1 : 0) + (r & 0);

effect(mmap, openat, read, close) fn gap_read_nofollow(gd:int, path_off:int, dst_off:int, max_len:int) -> int =
  let fd = sys_openat(-100, gd + path_off, 131072, 0) in
  fd < 0 ? -1 : (
    let n = sys_read(fd, gd + dst_off, max_len - 1) in
    let c = sys_close(fd) in
    n < 0 ? -1 : (
      let z = mh_sb(gd, dst_off + n, 0) in
      n + ((c + z) & 0)
    )
  );

effect(mmap, openat, close) fn gap_open_nofollow_ok(gd:int, path_off:int) -> int =
  let fd = sys_openat(-100, gd + path_off, 131072, 0) in
  fd >= 0 ? (let c = sys_close(fd) in 1 + (c & 0)) : 0;

effect(mmap) fn gap_join_path(gb:int, gd:int, root_off:int, rel_off:int) -> int =
  ugp_join_path(gb, gd, root_off, rel_off);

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
  let z0 = mh_wr64(gd, 4096, 0) in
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
  let out_len = mh_rd64(gd, 4096) in
  let w = sys_write(1, gd + 5120, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + oa + ob + oc + od + oe + of_ + og + oh + oi + oj + ok_nl + w) & 0);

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
effect(mmap) fn dep_init_cli(eb:int) -> int =
  let dc00 = mh_sb(eb, 0, 45) in
  let dc01 = mh_sb(eb, 1, 45) in
  let dc02 = mh_sb(eb, 2, 100) in
  let dc03 = mh_sb(eb, 3, 111) in
  let dc04 = mh_sb(eb, 4, 99) in
  let dc05 = mh_sb(eb, 5, 107) in
  let dc06 = mh_sb(eb, 6, 101) in
  let dc07 = mh_sb(eb, 7, 114) in
  let dc08 = mh_sb(eb, 8, 45) in
  let dc09 = mh_sb(eb, 9, 101) in
  let dc010 = mh_sb(eb, 10, 109) in
  let dc011 = mh_sb(eb, 11, 101) in
  let dc012 = mh_sb(eb, 12, 114) in
  let dc013 = mh_sb(eb, 13, 103) in
  let dc014 = mh_sb(eb, 14, 101) in
  let dc015 = mh_sb(eb, 15, 110) in
  let dc016 = mh_sb(eb, 16, 99) in
  let dc017 = mh_sb(eb, 17, 121) in
  let dc018 = mh_sb(eb, 18, 45) in
  let dc019 = mh_sb(eb, 19, 112) in
  let dc020 = mh_sb(eb, 20, 114) in
  let dc021 = mh_sb(eb, 21, 101) in
  let dc022 = mh_sb(eb, 22, 102) in
  let dc023 = mh_sb(eb, 23, 108) in
  let dc024 = mh_sb(eb, 24, 105) in
  let dc025 = mh_sb(eb, 25, 103) in
  let dc026 = mh_sb(eb, 26, 104) in
  let dc027 = mh_sb(eb, 27, 116) in
  let dc028 = mh_sb(eb, 28, 0) in
  let dc0s = (dc00 + dc01 + dc02 + dc03 + dc04 + dc05 + dc06 + dc07 + dc08 + dc09 + dc010 + dc011 + dc012 + dc013 + dc014 + dc015 + dc016 + dc017 + dc018 + dc019 + dc020 + dc021 + dc022 + dc023 + dc024 + dc025 + dc026 + dc027 + dc028) & 0 in
  let dc10 = mh_sb(eb, 64, 45) in
  let dc11 = mh_sb(eb, 65, 45) in
  let dc12 = mh_sb(eb, 66, 100) in
  let dc13 = mh_sb(eb, 67, 111) in
  let dc14 = mh_sb(eb, 68, 99) in
  let dc15 = mh_sb(eb, 69, 107) in
  let dc16 = mh_sb(eb, 70, 101) in
  let dc17 = mh_sb(eb, 71, 114) in
  let dc18 = mh_sb(eb, 72, 45) in
  let dc19 = mh_sb(eb, 73, 101) in
  let dc110 = mh_sb(eb, 74, 109) in
  let dc111 = mh_sb(eb, 75, 101) in
  let dc112 = mh_sb(eb, 76, 114) in
  let dc113 = mh_sb(eb, 77, 103) in
  let dc114 = mh_sb(eb, 78, 101) in
  let dc115 = mh_sb(eb, 79, 110) in
  let dc116 = mh_sb(eb, 80, 99) in
  let dc117 = mh_sb(eb, 81, 121) in
  let dc118 = mh_sb(eb, 82, 45) in
  let dc119 = mh_sb(eb, 83, 112) in
  let dc120 = mh_sb(eb, 84, 114) in
  let dc121 = mh_sb(eb, 85, 101) in
  let dc122 = mh_sb(eb, 86, 102) in
  let dc123 = mh_sb(eb, 87, 108) in
  let dc124 = mh_sb(eb, 88, 105) in
  let dc125 = mh_sb(eb, 89, 103) in
  let dc126 = mh_sb(eb, 90, 104) in
  let dc127 = mh_sb(eb, 91, 116) in
  let dc128 = mh_sb(eb, 92, 45) in
  let dc129 = mh_sb(eb, 93, 115) in
  let dc130 = mh_sb(eb, 94, 101) in
  let dc131 = mh_sb(eb, 95, 108) in
  let dc132 = mh_sb(eb, 96, 102) in
  let dc133 = mh_sb(eb, 97, 116) in
  let dc134 = mh_sb(eb, 98, 101) in
  let dc135 = mh_sb(eb, 99, 115) in
  let dc136 = mh_sb(eb, 100, 116) in
  let dc137 = mh_sb(eb, 101, 0) in
  let dc1s = (dc10 + dc11 + dc12 + dc13 + dc14 + dc15 + dc16 + dc17 + dc18 + dc19 + dc110 + dc111 + dc112 + dc113 + dc114 + dc115 + dc116 + dc117 + dc118 + dc119 + dc120 + dc121 + dc122 + dc123 + dc124 + dc125 + dc126 + dc127 + dc128 + dc129 + dc130 + dc131 + dc132 + dc133 + dc134 + dc135 + dc136 + dc137) & 0 in
  let dc20 = mh_sb(eb, 128, 45) in
  let dc21 = mh_sb(eb, 129, 45) in
  let dc22 = mh_sb(eb, 130, 100) in
  let dc23 = mh_sb(eb, 131, 114) in
  let dc24 = mh_sb(eb, 132, 121) in
  let dc25 = mh_sb(eb, 133, 45) in
  let dc26 = mh_sb(eb, 134, 114) in
  let dc27 = mh_sb(eb, 135, 117) in
  let dc28 = mh_sb(eb, 136, 110) in
  let dc29 = mh_sb(eb, 137, 0) in
  let dc2s = (dc20 + dc21 + dc22 + dc23 + dc24 + dc25 + dc26 + dc27 + dc28 + dc29) & 0 in
  let dc30 = mh_sb(eb, 192, 45) in
  let dc31 = mh_sb(eb, 193, 45) in
  let dc32 = mh_sb(eb, 194, 99) in
  let dc33 = mh_sb(eb, 195, 104) in
  let dc34 = mh_sb(eb, 196, 101) in
  let dc35 = mh_sb(eb, 197, 99) in
  let dc36 = mh_sb(eb, 198, 107) in
  let dc37 = mh_sb(eb, 199, 45) in
  let dc38 = mh_sb(eb, 200, 114) in
  let dc39 = mh_sb(eb, 201, 111) in
  let dc310 = mh_sb(eb, 202, 111) in
  let dc311 = mh_sb(eb, 203, 116) in
  let dc312 = mh_sb(eb, 204, 0) in
  let dc3s = (dc30 + dc31 + dc32 + dc33 + dc34 + dc35 + dc36 + dc37 + dc38 + dc39 + dc310 + dc311 + dc312) & 0 in
  let dc40 = mh_sb(eb, 256, 100) in
  let dc41 = mh_sb(eb, 257, 111) in
  let dc42 = mh_sb(eb, 258, 99) in
  let dc43 = mh_sb(eb, 259, 107) in
  let dc44 = mh_sb(eb, 260, 101) in
  let dc45 = mh_sb(eb, 261, 114) in
  let dc46 = mh_sb(eb, 262, 45) in
  let dc47 = mh_sb(eb, 263, 101) in
  let dc48 = mh_sb(eb, 264, 109) in
  let dc49 = mh_sb(eb, 265, 101) in
  let dc410 = mh_sb(eb, 266, 114) in
  let dc411 = mh_sb(eb, 267, 103) in
  let dc412 = mh_sb(eb, 268, 101) in
  let dc413 = mh_sb(eb, 269, 110) in
  let dc414 = mh_sb(eb, 270, 99) in
  let dc415 = mh_sb(eb, 271, 121) in
  let dc416 = mh_sb(eb, 272, 45) in
  let dc417 = mh_sb(eb, 273, 112) in
  let dc418 = mh_sb(eb, 274, 114) in
  let dc419 = mh_sb(eb, 275, 101) in
  let dc420 = mh_sb(eb, 276, 102) in
  let dc421 = mh_sb(eb, 277, 108) in
  let dc422 = mh_sb(eb, 278, 105) in
  let dc423 = mh_sb(eb, 279, 103) in
  let dc424 = mh_sb(eb, 280, 104) in
  let dc425 = mh_sb(eb, 281, 116) in
  let dc426 = mh_sb(eb, 282, 58) in
  let dc427 = mh_sb(eb, 283, 32) in
  let dc428 = mh_sb(eb, 284, 105) in
  let dc429 = mh_sb(eb, 285, 110) in
  let dc430 = mh_sb(eb, 286, 118) in
  let dc431 = mh_sb(eb, 287, 97) in
  let dc432 = mh_sb(eb, 288, 108) in
  let dc433 = mh_sb(eb, 289, 105) in
  let dc434 = mh_sb(eb, 290, 100) in
  let dc435 = mh_sb(eb, 291, 32) in
  let dc436 = mh_sb(eb, 292, 97) in
  let dc437 = mh_sb(eb, 293, 114) in
  let dc438 = mh_sb(eb, 294, 103) in
  let dc439 = mh_sb(eb, 295, 115) in
  let dc440 = mh_sb(eb, 296, 32) in
  let dc441 = mh_sb(eb, 297, 40) in
  let dc442 = mh_sb(eb, 298, 114) in
  let dc443 = mh_sb(eb, 299, 99) in
  let dc444 = mh_sb(eb, 300, 61) in
  let dc445 = mh_sb(eb, 301, 54) in
  let dc446 = mh_sb(eb, 302, 52) in
  let dc447 = mh_sb(eb, 303, 41) in
  let dc448 = mh_sb(eb, 304, 10) in
  let dc449 = mh_sb(eb, 305, 0) in
  let dc4s = (dc40 + dc41 + dc42 + dc43 + dc44 + dc45 + dc46 + dc47 + dc48 + dc49 + dc410 + dc411 + dc412 + dc413 + dc414 + dc415 + dc416 + dc417 + dc418 + dc419 + dc420 + dc421 + dc422 + dc423 + dc424 + dc425 + dc426 + dc427 + dc428 + dc429 + dc430 + dc431 + dc432 + dc433 + dc434 + dc435 + dc436 + dc437 + dc438 + dc439 + dc440 + dc441 + dc442 + dc443 + dc444 + dc445 + dc446 + dc447 + dc448 + dc449) & 0 in
  let dc50 = mh_sb(eb, 384, 45) in
  let dc51 = mh_sb(eb, 385, 45) in
  let dc52 = mh_sb(eb, 386, 100) in
  let dc53 = mh_sb(eb, 387, 111) in
  let dc54 = mh_sb(eb, 388, 99) in
  let dc55 = mh_sb(eb, 389, 107) in
  let dc56 = mh_sb(eb, 390, 101) in
  let dc57 = mh_sb(eb, 391, 114) in
  let dc58 = mh_sb(eb, 392, 45) in
  let dc59 = mh_sb(eb, 393, 101) in
  let dc510 = mh_sb(eb, 394, 109) in
  let dc511 = mh_sb(eb, 395, 101) in
  let dc512 = mh_sb(eb, 396, 114) in
  let dc513 = mh_sb(eb, 397, 103) in
  let dc514 = mh_sb(eb, 398, 101) in
  let dc515 = mh_sb(eb, 399, 110) in
  let dc516 = mh_sb(eb, 400, 99) in
  let dc517 = mh_sb(eb, 401, 121) in
  let dc518 = mh_sb(eb, 402, 45) in
  let dc519 = mh_sb(eb, 403, 112) in
  let dc520 = mh_sb(eb, 404, 114) in
  let dc521 = mh_sb(eb, 405, 101) in
  let dc522 = mh_sb(eb, 406, 102) in
  let dc523 = mh_sb(eb, 407, 108) in
  let dc524 = mh_sb(eb, 408, 105) in
  let dc525 = mh_sb(eb, 409, 103) in
  let dc526 = mh_sb(eb, 410, 104) in
  let dc527 = mh_sb(eb, 411, 116) in
  let dc528 = mh_sb(eb, 412, 0) in
  let dc5s = (dc50 + dc51 + dc52 + dc53 + dc54 + dc55 + dc56 + dc57 + dc58 + dc59 + dc510 + dc511 + dc512 + dc513 + dc514 + dc515 + dc516 + dc517 + dc518 + dc519 + dc520 + dc521 + dc522 + dc523 + dc524 + dc525 + dc526 + dc527 + dc528) & 0 in
  (dc0s + dc1s + dc2s + dc3s + dc4s + dc5s) & 0;

effect(mmap) fn dep_init_data_a(ed:int) -> int =
  let dp00 = mh_sb(ed, 0, 47) in
  let dp01 = mh_sb(ed, 1, 111) in
  let dp02 = mh_sb(ed, 2, 112) in
  let dp03 = mh_sb(ed, 3, 116) in
  let dp04 = mh_sb(ed, 4, 47) in
  let dp05 = mh_sb(ed, 5, 115) in
  let dp06 = mh_sb(ed, 6, 101) in
  let dp07 = mh_sb(ed, 7, 114) in
  let dp08 = mh_sb(ed, 8, 118) in
  let dp09 = mh_sb(ed, 9, 101) in
  let dp010 = mh_sb(ed, 10, 114) in
  let dp011 = mh_sb(ed, 11, 45) in
  let dp012 = mh_sb(ed, 12, 115) in
  let dp013 = mh_sb(ed, 13, 116) in
  let dp014 = mh_sb(ed, 14, 111) in
  let dp015 = mh_sb(ed, 15, 114) in
  let dp016 = mh_sb(ed, 16, 97) in
  let dp017 = mh_sb(ed, 17, 103) in
  let dp018 = mh_sb(ed, 18, 101) in
  let dp019 = mh_sb(ed, 19, 45) in
  let dp020 = mh_sb(ed, 20, 103) in
  let dp021 = mh_sb(ed, 21, 99) in
  let dp022 = mh_sb(ed, 22, 47) in
  let dp023 = mh_sb(ed, 23, 98) in
  let dp024 = mh_sb(ed, 24, 105) in
  let dp025 = mh_sb(ed, 25, 110) in
  let dp026 = mh_sb(ed, 26, 47) in
  let dp027 = mh_sb(ed, 27, 100) in
  let dp028 = mh_sb(ed, 28, 111) in
  let dp029 = mh_sb(ed, 29, 99) in
  let dp030 = mh_sb(ed, 30, 107) in
  let dp031 = mh_sb(ed, 31, 101) in
  let dp032 = mh_sb(ed, 32, 114) in
  let dp033 = mh_sb(ed, 33, 45) in
  let dp034 = mh_sb(ed, 34, 103) in
  let dp035 = mh_sb(ed, 35, 99) in
  let dp036 = mh_sb(ed, 36, 46) in
  let dp037 = mh_sb(ed, 37, 112) in
  let dp038 = mh_sb(ed, 38, 121) in
  let dp039 = mh_sb(ed, 39, 0) in
  let dp0s = (dp00 + dp01 + dp02 + dp03 + dp04 + dp05 + dp06 + dp07 + dp08 + dp09 + dp010 + dp011 + dp012 + dp013 + dp014 + dp015 + dp016 + dp017 + dp018 + dp019 + dp020 + dp021 + dp022 + dp023 + dp024 + dp025 + dp026 + dp027 + dp028 + dp029 + dp030 + dp031 + dp032 + dp033 + dp034 + dp035 + dp036 + dp037 + dp038 + dp039) & 0 in
  let dp10 = mh_sb(ed, 128, 47) in
  let dp11 = mh_sb(ed, 129, 111) in
  let dp12 = mh_sb(ed, 130, 112) in
  let dp13 = mh_sb(ed, 131, 116) in
  let dp14 = mh_sb(ed, 132, 47) in
  let dp15 = mh_sb(ed, 133, 115) in
  let dp16 = mh_sb(ed, 134, 101) in
  let dp17 = mh_sb(ed, 135, 114) in
  let dp18 = mh_sb(ed, 136, 118) in
  let dp19 = mh_sb(ed, 137, 101) in
  let dp110 = mh_sb(ed, 138, 114) in
  let dp111 = mh_sb(ed, 139, 45) in
  let dp112 = mh_sb(ed, 140, 115) in
  let dp113 = mh_sb(ed, 141, 116) in
  let dp114 = mh_sb(ed, 142, 111) in
  let dp115 = mh_sb(ed, 143, 114) in
  let dp116 = mh_sb(ed, 144, 97) in
  let dp117 = mh_sb(ed, 145, 103) in
  let dp118 = mh_sb(ed, 146, 101) in
  let dp119 = mh_sb(ed, 147, 45) in
  let dp120 = mh_sb(ed, 148, 103) in
  let dp121 = mh_sb(ed, 149, 99) in
  let dp122 = mh_sb(ed, 150, 47) in
  let dp123 = mh_sb(ed, 151, 112) in
  let dp124 = mh_sb(ed, 152, 111) in
  let dp125 = mh_sb(ed, 153, 108) in
  let dp126 = mh_sb(ed, 154, 105) in
  let dp127 = mh_sb(ed, 155, 99) in
  let dp128 = mh_sb(ed, 156, 121) in
  let dp129 = mh_sb(ed, 157, 46) in
  let dp130 = mh_sb(ed, 158, 121) in
  let dp131 = mh_sb(ed, 159, 97) in
  let dp132 = mh_sb(ed, 160, 109) in
  let dp133 = mh_sb(ed, 161, 108) in
  let dp134 = mh_sb(ed, 162, 0) in
  let dp1s = (dp10 + dp11 + dp12 + dp13 + dp14 + dp15 + dp16 + dp17 + dp18 + dp19 + dp110 + dp111 + dp112 + dp113 + dp114 + dp115 + dp116 + dp117 + dp118 + dp119 + dp120 + dp121 + dp122 + dp123 + dp124 + dp125 + dp126 + dp127 + dp128 + dp129 + dp130 + dp131 + dp132 + dp133 + dp134) & 0 in
  let dp20 = mh_sb(ed, 256, 47) in
  let dp21 = mh_sb(ed, 257, 118) in
  let dp22 = mh_sb(ed, 258, 97) in
  let dp23 = mh_sb(ed, 259, 114) in
  let dp24 = mh_sb(ed, 260, 47) in
  let dp25 = mh_sb(ed, 261, 108) in
  let dp26 = mh_sb(ed, 262, 105) in
  let dp27 = mh_sb(ed, 263, 98) in
  let dp28 = mh_sb(ed, 264, 47) in
  let dp29 = mh_sb(ed, 265, 115) in
  let dp210 = mh_sb(ed, 266, 101) in
  let dp211 = mh_sb(ed, 267, 114) in
  let dp212 = mh_sb(ed, 268, 118) in
  let dp213 = mh_sb(ed, 269, 101) in
  let dp214 = mh_sb(ed, 270, 114) in
  let dp215 = mh_sb(ed, 271, 45) in
  let dp216 = mh_sb(ed, 272, 115) in
  let dp217 = mh_sb(ed, 273, 116) in
  let dp218 = mh_sb(ed, 274, 111) in
  let dp219 = mh_sb(ed, 275, 114) in
  let dp220 = mh_sb(ed, 276, 97) in
  let dp221 = mh_sb(ed, 277, 103) in
  let dp222 = mh_sb(ed, 278, 101) in
  let dp223 = mh_sb(ed, 279, 45) in
  let dp224 = mh_sb(ed, 280, 103) in
  let dp225 = mh_sb(ed, 281, 99) in
  let dp226 = mh_sb(ed, 282, 47) in
  let dp227 = mh_sb(ed, 283, 100) in
  let dp228 = mh_sb(ed, 284, 111) in
  let dp229 = mh_sb(ed, 285, 99) in
  let dp230 = mh_sb(ed, 286, 107) in
  let dp231 = mh_sb(ed, 287, 101) in
  let dp232 = mh_sb(ed, 288, 114) in
  let dp233 = mh_sb(ed, 289, 45) in
  let dp234 = mh_sb(ed, 290, 103) in
  let dp235 = mh_sb(ed, 291, 99) in
  let dp236 = mh_sb(ed, 292, 45) in
  let dp237 = mh_sb(ed, 293, 112) in
  let dp238 = mh_sb(ed, 294, 101) in
  let dp239 = mh_sb(ed, 295, 110) in
  let dp240 = mh_sb(ed, 296, 100) in
  let dp241 = mh_sb(ed, 297, 105) in
  let dp242 = mh_sb(ed, 298, 110) in
  let dp243 = mh_sb(ed, 299, 103) in
  let dp244 = mh_sb(ed, 300, 46) in
  let dp245 = mh_sb(ed, 301, 106) in
  let dp246 = mh_sb(ed, 302, 115) in
  let dp247 = mh_sb(ed, 303, 111) in
  let dp248 = mh_sb(ed, 304, 110) in
  let dp249 = mh_sb(ed, 305, 0) in
  let dp2s = (dp20 + dp21 + dp22 + dp23 + dp24 + dp25 + dp26 + dp27 + dp28 + dp29 + dp210 + dp211 + dp212 + dp213 + dp214 + dp215 + dp216 + dp217 + dp218 + dp219 + dp220 + dp221 + dp222 + dp223 + dp224 + dp225 + dp226 + dp227 + dp228 + dp229 + dp230 + dp231 + dp232 + dp233 + dp234 + dp235 + dp236 + dp237 + dp238 + dp239 + dp240 + dp241 + dp242 + dp243 + dp244 + dp245 + dp246 + dp247 + dp248 + dp249) & 0 in
  let dp30 = mh_sb(ed, 384, 47) in
  let dp31 = mh_sb(ed, 385, 118) in
  let dp32 = mh_sb(ed, 386, 97) in
  let dp33 = mh_sb(ed, 387, 114) in
  let dp34 = mh_sb(ed, 388, 47) in
  let dp35 = mh_sb(ed, 389, 108) in
  let dp36 = mh_sb(ed, 390, 105) in
  let dp37 = mh_sb(ed, 391, 98) in
  let dp38 = mh_sb(ed, 392, 47) in
  let dp39 = mh_sb(ed, 393, 115) in
  let dp310 = mh_sb(ed, 394, 101) in
  let dp311 = mh_sb(ed, 395, 114) in
  let dp312 = mh_sb(ed, 396, 118) in
  let dp313 = mh_sb(ed, 397, 101) in
  let dp314 = mh_sb(ed, 398, 114) in
  let dp315 = mh_sb(ed, 399, 45) in
  let dp316 = mh_sb(ed, 400, 115) in
  let dp317 = mh_sb(ed, 401, 116) in
  let dp318 = mh_sb(ed, 402, 111) in
  let dp319 = mh_sb(ed, 403, 114) in
  let dp320 = mh_sb(ed, 404, 97) in
  let dp321 = mh_sb(ed, 405, 103) in
  let dp322 = mh_sb(ed, 406, 101) in
  let dp323 = mh_sb(ed, 407, 45) in
  let dp324 = mh_sb(ed, 408, 103) in
  let dp325 = mh_sb(ed, 409, 99) in
  let dp326 = mh_sb(ed, 410, 47) in
  let dp327 = mh_sb(ed, 411, 100) in
  let dp328 = mh_sb(ed, 412, 111) in
  let dp329 = mh_sb(ed, 413, 99) in
  let dp330 = mh_sb(ed, 414, 107) in
  let dp331 = mh_sb(ed, 415, 101) in
  let dp332 = mh_sb(ed, 416, 114) in
  let dp333 = mh_sb(ed, 417, 45) in
  let dp334 = mh_sb(ed, 418, 112) in
  let dp335 = mh_sb(ed, 419, 114) in
  let dp336 = mh_sb(ed, 420, 101) in
  let dp337 = mh_sb(ed, 421, 118) in
  let dp338 = mh_sb(ed, 422, 105) in
  let dp339 = mh_sb(ed, 423, 101) in
  let dp340 = mh_sb(ed, 424, 119) in
  let dp341 = mh_sb(ed, 425, 45) in
  let dp342 = mh_sb(ed, 426, 114) in
  let dp343 = mh_sb(ed, 427, 101) in
  let dp344 = mh_sb(ed, 428, 116) in
  let dp345 = mh_sb(ed, 429, 105) in
  let dp346 = mh_sb(ed, 430, 114) in
  let dp347 = mh_sb(ed, 431, 101) in
  let dp348 = mh_sb(ed, 432, 109) in
  let dp349 = mh_sb(ed, 433, 101) in
  let dp350 = mh_sb(ed, 434, 110) in
  let dp351 = mh_sb(ed, 435, 116) in
  let dp352 = mh_sb(ed, 436, 115) in
  let dp353 = mh_sb(ed, 437, 46) in
  let dp354 = mh_sb(ed, 438, 106) in
  let dp355 = mh_sb(ed, 439, 115) in
  let dp356 = mh_sb(ed, 440, 111) in
  let dp357 = mh_sb(ed, 441, 110) in
  let dp358 = mh_sb(ed, 442, 0) in
  let dp3s = (dp30 + dp31 + dp32 + dp33 + dp34 + dp35 + dp36 + dp37 + dp38 + dp39 + dp310 + dp311 + dp312 + dp313 + dp314 + dp315 + dp316 + dp317 + dp318 + dp319 + dp320 + dp321 + dp322 + dp323 + dp324 + dp325 + dp326 + dp327 + dp328 + dp329 + dp330 + dp331 + dp332 + dp333 + dp334 + dp335 + dp336 + dp337 + dp338 + dp339 + dp340 + dp341 + dp342 + dp343 + dp344 + dp345 + dp346 + dp347 + dp348 + dp349 + dp350 + dp351 + dp352 + dp353 + dp354 + dp355 + dp356 + dp357 + dp358) & 0 in
  let dp40 = mh_sb(ed, 512, 47) in
  let dp41 = mh_sb(ed, 513, 101) in
  let dp42 = mh_sb(ed, 514, 116) in
  let dp43 = mh_sb(ed, 515, 99) in
  let dp44 = mh_sb(ed, 516, 47) in
  let dp45 = mh_sb(ed, 517, 115) in
  let dp46 = mh_sb(ed, 518, 121) in
  let dp47 = mh_sb(ed, 519, 115) in
  let dp48 = mh_sb(ed, 520, 116) in
  let dp49 = mh_sb(ed, 521, 101) in
  let dp410 = mh_sb(ed, 522, 109) in
  let dp411 = mh_sb(ed, 523, 100) in
  let dp412 = mh_sb(ed, 524, 47) in
  let dp413 = mh_sb(ed, 525, 115) in
  let dp414 = mh_sb(ed, 526, 121) in
  let dp415 = mh_sb(ed, 527, 115) in
  let dp416 = mh_sb(ed, 528, 116) in
  let dp417 = mh_sb(ed, 529, 101) in
  let dp418 = mh_sb(ed, 530, 109) in
  let dp419 = mh_sb(ed, 531, 47) in
  let dp420 = mh_sb(ed, 532, 115) in
  let dp421 = mh_sb(ed, 533, 101) in
  let dp422 = mh_sb(ed, 534, 114) in
  let dp423 = mh_sb(ed, 535, 118) in
  let dp424 = mh_sb(ed, 536, 101) in
  let dp425 = mh_sb(ed, 537, 114) in
  let dp426 = mh_sb(ed, 538, 45) in
  let dp427 = mh_sb(ed, 539, 115) in
  let dp428 = mh_sb(ed, 540, 116) in
  let dp429 = mh_sb(ed, 541, 111) in
  let dp430 = mh_sb(ed, 542, 114) in
  let dp431 = mh_sb(ed, 543, 97) in
  let dp432 = mh_sb(ed, 544, 103) in
  let dp433 = mh_sb(ed, 545, 101) in
  let dp434 = mh_sb(ed, 546, 45) in
  let dp435 = mh_sb(ed, 547, 103) in
  let dp436 = mh_sb(ed, 548, 99) in
  let dp437 = mh_sb(ed, 549, 45) in
  let dp438 = mh_sb(ed, 550, 100) in
  let dp439 = mh_sb(ed, 551, 111) in
  let dp440 = mh_sb(ed, 552, 99) in
  let dp441 = mh_sb(ed, 553, 107) in
  let dp442 = mh_sb(ed, 554, 101) in
  let dp443 = mh_sb(ed, 555, 114) in
  let dp444 = mh_sb(ed, 556, 45) in
  let dp445 = mh_sb(ed, 557, 101) in
  let dp446 = mh_sb(ed, 558, 109) in
  let dp447 = mh_sb(ed, 559, 101) in
  let dp448 = mh_sb(ed, 560, 114) in
  let dp449 = mh_sb(ed, 561, 103) in
  let dp450 = mh_sb(ed, 562, 101) in
  let dp451 = mh_sb(ed, 563, 110) in
  let dp452 = mh_sb(ed, 564, 99) in
  let dp453 = mh_sb(ed, 565, 121) in
  let dp454 = mh_sb(ed, 566, 46) in
  let dp455 = mh_sb(ed, 567, 115) in
  let dp456 = mh_sb(ed, 568, 101) in
  let dp457 = mh_sb(ed, 569, 114) in
  let dp458 = mh_sb(ed, 570, 118) in
  let dp459 = mh_sb(ed, 571, 105) in
  let dp460 = mh_sb(ed, 572, 99) in
  let dp461 = mh_sb(ed, 573, 101) in
  let dp462 = mh_sb(ed, 574, 0) in
  let dp4s = (dp40 + dp41 + dp42 + dp43 + dp44 + dp45 + dp46 + dp47 + dp48 + dp49 + dp410 + dp411 + dp412 + dp413 + dp414 + dp415 + dp416 + dp417 + dp418 + dp419 + dp420 + dp421 + dp422 + dp423 + dp424 + dp425 + dp426 + dp427 + dp428 + dp429 + dp430 + dp431 + dp432 + dp433 + dp434 + dp435 + dp436 + dp437 + dp438 + dp439 + dp440 + dp441 + dp442 + dp443 + dp444 + dp445 + dp446 + dp447 + dp448 + dp449 + dp450 + dp451 + dp452 + dp453 + dp454 + dp455 + dp456 + dp457 + dp458 + dp459 + dp460 + dp461 + dp462) & 0 in
  let dp50 = mh_sb(ed, 640, 47) in
  let dp51 = mh_sb(ed, 641, 101) in
  let dp52 = mh_sb(ed, 642, 116) in
  let dp53 = mh_sb(ed, 643, 99) in
  let dp54 = mh_sb(ed, 644, 47) in
  let dp55 = mh_sb(ed, 645, 115) in
  let dp56 = mh_sb(ed, 646, 121) in
  let dp57 = mh_sb(ed, 647, 115) in
  let dp58 = mh_sb(ed, 648, 116) in
  let dp59 = mh_sb(ed, 649, 101) in
  let dp510 = mh_sb(ed, 650, 109) in
  let dp511 = mh_sb(ed, 651, 100) in
  let dp512 = mh_sb(ed, 652, 47) in
  let dp513 = mh_sb(ed, 653, 115) in
  let dp514 = mh_sb(ed, 654, 121) in
  let dp515 = mh_sb(ed, 655, 115) in
  let dp516 = mh_sb(ed, 656, 116) in
  let dp517 = mh_sb(ed, 657, 101) in
  let dp518 = mh_sb(ed, 658, 109) in
  let dp519 = mh_sb(ed, 659, 47) in
  let dp520 = mh_sb(ed, 660, 115) in
  let dp521 = mh_sb(ed, 661, 101) in
  let dp522 = mh_sb(ed, 662, 114) in
  let dp523 = mh_sb(ed, 663, 118) in
  let dp524 = mh_sb(ed, 664, 101) in
  let dp525 = mh_sb(ed, 665, 114) in
  let dp526 = mh_sb(ed, 666, 45) in
  let dp527 = mh_sb(ed, 667, 115) in
  let dp528 = mh_sb(ed, 668, 116) in
  let dp529 = mh_sb(ed, 669, 111) in
  let dp530 = mh_sb(ed, 670, 114) in
  let dp531 = mh_sb(ed, 671, 97) in
  let dp532 = mh_sb(ed, 672, 103) in
  let dp533 = mh_sb(ed, 673, 101) in
  let dp534 = mh_sb(ed, 674, 45) in
  let dp535 = mh_sb(ed, 675, 103) in
  let dp536 = mh_sb(ed, 676, 99) in
  let dp537 = mh_sb(ed, 677, 45) in
  let dp538 = mh_sb(ed, 678, 100) in
  let dp539 = mh_sb(ed, 679, 111) in
  let dp540 = mh_sb(ed, 680, 99) in
  let dp541 = mh_sb(ed, 681, 107) in
  let dp542 = mh_sb(ed, 682, 101) in
  let dp543 = mh_sb(ed, 683, 114) in
  let dp544 = mh_sb(ed, 684, 45) in
  let dp545 = mh_sb(ed, 685, 101) in
  let dp546 = mh_sb(ed, 686, 109) in
  let dp547 = mh_sb(ed, 687, 101) in
  let dp548 = mh_sb(ed, 688, 114) in
  let dp549 = mh_sb(ed, 689, 103) in
  let dp550 = mh_sb(ed, 690, 101) in
  let dp551 = mh_sb(ed, 691, 110) in
  let dp552 = mh_sb(ed, 692, 99) in
  let dp553 = mh_sb(ed, 693, 121) in
  let dp554 = mh_sb(ed, 694, 46) in
  let dp555 = mh_sb(ed, 695, 116) in
  let dp556 = mh_sb(ed, 696, 105) in
  let dp557 = mh_sb(ed, 697, 109) in
  let dp558 = mh_sb(ed, 698, 101) in
  let dp559 = mh_sb(ed, 699, 114) in
  let dp560 = mh_sb(ed, 700, 0) in
  let dp5s = (dp50 + dp51 + dp52 + dp53 + dp54 + dp55 + dp56 + dp57 + dp58 + dp59 + dp510 + dp511 + dp512 + dp513 + dp514 + dp515 + dp516 + dp517 + dp518 + dp519 + dp520 + dp521 + dp522 + dp523 + dp524 + dp525 + dp526 + dp527 + dp528 + dp529 + dp530 + dp531 + dp532 + dp533 + dp534 + dp535 + dp536 + dp537 + dp538 + dp539 + dp540 + dp541 + dp542 + dp543 + dp544 + dp545 + dp546 + dp547 + dp548 + dp549 + dp550 + dp551 + dp552 + dp553 + dp554 + dp555 + dp556 + dp557 + dp558 + dp559 + dp560) & 0 in
  let dk00 = mh_sb(ed, 768, 115) in
  let dk01 = mh_sb(ed, 769, 101) in
  let dk02 = mh_sb(ed, 770, 114) in
  let dk03 = mh_sb(ed, 771, 118) in
  let dk04 = mh_sb(ed, 772, 101) in
  let dk05 = mh_sb(ed, 773, 114) in
  let dk06 = mh_sb(ed, 774, 45) in
  let dk07 = mh_sb(ed, 775, 115) in
  let dk08 = mh_sb(ed, 776, 116) in
  let dk09 = mh_sb(ed, 777, 111) in
  let dk010 = mh_sb(ed, 778, 114) in
  let dk011 = mh_sb(ed, 779, 97) in
  let dk012 = mh_sb(ed, 780, 103) in
  let dk013 = mh_sb(ed, 781, 101) in
  let dk014 = mh_sb(ed, 782, 45) in
  let dk015 = mh_sb(ed, 783, 103) in
  let dk016 = mh_sb(ed, 784, 99) in
  let dk017 = mh_sb(ed, 785, 45) in
  let dk018 = mh_sb(ed, 786, 112) in
  let dk019 = mh_sb(ed, 787, 114) in
  let dk020 = mh_sb(ed, 788, 101) in
  let dk021 = mh_sb(ed, 789, 118) in
  let dk022 = mh_sb(ed, 790, 105) in
  let dk023 = mh_sb(ed, 791, 101) in
  let dk024 = mh_sb(ed, 792, 119) in
  let dk025 = mh_sb(ed, 793, 45) in
  let dk026 = mh_sb(ed, 794, 114) in
  let dk027 = mh_sb(ed, 795, 101) in
  let dk028 = mh_sb(ed, 796, 116) in
  let dk029 = mh_sb(ed, 797, 105) in
  let dk030 = mh_sb(ed, 798, 114) in
  let dk031 = mh_sb(ed, 799, 101) in
  let dk032 = mh_sb(ed, 800, 109) in
  let dk033 = mh_sb(ed, 801, 101) in
  let dk034 = mh_sb(ed, 802, 110) in
  let dk035 = mh_sb(ed, 803, 116) in
  let dk036 = mh_sb(ed, 804, 115) in
  let dk037 = mh_sb(ed, 805, 47) in
  let dk038 = mh_sb(ed, 806, 118) in
  let dk039 = mh_sb(ed, 807, 49) in
  let dk040 = mh_sb(ed, 808, 0) in
  let dk0s = (dk00 + dk01 + dk02 + dk03 + dk04 + dk05 + dk06 + dk07 + dk08 + dk09 + dk010 + dk011 + dk012 + dk013 + dk014 + dk015 + dk016 + dk017 + dk018 + dk019 + dk020 + dk021 + dk022 + dk023 + dk024 + dk025 + dk026 + dk027 + dk028 + dk029 + dk030 + dk031 + dk032 + dk033 + dk034 + dk035 + dk036 + dk037 + dk038 + dk039 + dk040) & 0 in
  (dp0s + dp1s + dp2s + dp3s + dp4s + dp5s + dk0s) & 0;

effect(mmap) fn dep_init_data_b(ed:int) -> int =
  let do00 = mh_sb(ed, 832, 68) in
  let do01 = mh_sb(ed, 833, 79) in
  let do02 = mh_sb(ed, 834, 67) in
  let do03 = mh_sb(ed, 835, 75) in
  let do04 = mh_sb(ed, 836, 69) in
  let do05 = mh_sb(ed, 837, 82) in
  let do06 = mh_sb(ed, 838, 95) in
  let do07 = mh_sb(ed, 839, 69) in
  let do08 = mh_sb(ed, 840, 77) in
  let do09 = mh_sb(ed, 841, 69) in
  let do010 = mh_sb(ed, 842, 82) in
  let do011 = mh_sb(ed, 843, 71) in
  let do012 = mh_sb(ed, 844, 69) in
  let do013 = mh_sb(ed, 845, 78) in
  let do014 = mh_sb(ed, 846, 67) in
  let do015 = mh_sb(ed, 847, 89) in
  let do016 = mh_sb(ed, 848, 95) in
  let do017 = mh_sb(ed, 849, 80) in
  let do018 = mh_sb(ed, 850, 82) in
  let do019 = mh_sb(ed, 851, 69) in
  let do020 = mh_sb(ed, 852, 70) in
  let do021 = mh_sb(ed, 853, 76) in
  let do022 = mh_sb(ed, 854, 73) in
  let do023 = mh_sb(ed, 855, 71) in
  let do024 = mh_sb(ed, 856, 72) in
  let do025 = mh_sb(ed, 857, 84) in
  let do026 = mh_sb(ed, 858, 32) in
  let do027 = mh_sb(ed, 859, 111) in
  let do028 = mh_sb(ed, 860, 107) in
  let do029 = mh_sb(ed, 861, 61) in
  let do030 = mh_sb(ed, 862, 0) in
  let do0s = (do00 + do01 + do02 + do03 + do04 + do05 + do06 + do07 + do08 + do09 + do010 + do011 + do012 + do013 + do014 + do015 + do016 + do017 + do018 + do019 + do020 + do021 + do022 + do023 + do024 + do025 + do026 + do027 + do028 + do029 + do030) & 0 in
  let do10 = mh_sb(ed, 896, 32) in
  let do11 = mh_sb(ed, 897, 112) in
  let do12 = mh_sb(ed, 898, 97) in
  let do13 = mh_sb(ed, 899, 116) in
  let do14 = mh_sb(ed, 900, 104) in
  let do15 = mh_sb(ed, 901, 115) in
  let do16 = mh_sb(ed, 902, 95) in
  let do17 = mh_sb(ed, 903, 111) in
  let do18 = mh_sb(ed, 904, 107) in
  let do19 = mh_sb(ed, 905, 61) in
  let do110 = mh_sb(ed, 906, 0) in
  let do1s = (do10 + do11 + do12 + do13 + do14 + do15 + do16 + do17 + do18 + do19 + do110) & 0 in
  let do20 = mh_sb(ed, 928, 47) in
  let do21 = mh_sb(ed, 929, 54) in
  let do22 = mh_sb(ed, 930, 32) in
  let do23 = mh_sb(ed, 931, 112) in
  let do24 = mh_sb(ed, 932, 101) in
  let do25 = mh_sb(ed, 933, 110) in
  let do26 = mh_sb(ed, 934, 100) in
  let do27 = mh_sb(ed, 935, 105) in
  let do28 = mh_sb(ed, 936, 110) in
  let do29 = mh_sb(ed, 937, 103) in
  let do210 = mh_sb(ed, 938, 95) in
  let do211 = mh_sb(ed, 939, 99) in
  let do212 = mh_sb(ed, 940, 111) in
  let do213 = mh_sb(ed, 941, 117) in
  let do214 = mh_sb(ed, 942, 110) in
  let do215 = mh_sb(ed, 943, 116) in
  let do216 = mh_sb(ed, 944, 61) in
  let do217 = mh_sb(ed, 945, 0) in
  let do2s = (do20 + do21 + do22 + do23 + do24 + do25 + do26 + do27 + do28 + do29 + do210 + do211 + do212 + do213 + do214 + do215 + do216 + do217) & 0 in
  let do30 = mh_sb(ed, 960, 32) in
  let do31 = mh_sb(ed, 961, 112) in
  let do32 = mh_sb(ed, 962, 101) in
  let do33 = mh_sb(ed, 963, 110) in
  let do34 = mh_sb(ed, 964, 100) in
  let do35 = mh_sb(ed, 965, 105) in
  let do36 = mh_sb(ed, 966, 110) in
  let do37 = mh_sb(ed, 967, 103) in
  let do38 = mh_sb(ed, 968, 95) in
  let do39 = mh_sb(ed, 969, 98) in
  let do310 = mh_sb(ed, 970, 121) in
  let do311 = mh_sb(ed, 971, 116) in
  let do312 = mh_sb(ed, 972, 101) in
  let do313 = mh_sb(ed, 973, 115) in
  let do314 = mh_sb(ed, 974, 61) in
  let do315 = mh_sb(ed, 975, 0) in
  let do3s = (do30 + do31 + do32 + do33 + do34 + do35 + do36 + do37 + do38 + do39 + do310 + do311 + do312 + do313 + do314 + do315) & 0 in
  let do40 = mh_sb(ed, 992, 32) in
  let do41 = mh_sb(ed, 993, 114) in
  let do42 = mh_sb(ed, 994, 101) in
  let do43 = mh_sb(ed, 995, 116) in
  let do44 = mh_sb(ed, 996, 105) in
  let do45 = mh_sb(ed, 997, 114) in
  let do46 = mh_sb(ed, 998, 101) in
  let do47 = mh_sb(ed, 999, 109) in
  let do48 = mh_sb(ed, 1000, 101) in
  let do49 = mh_sb(ed, 1001, 110) in
  let do410 = mh_sb(ed, 1002, 116) in
  let do411 = mh_sb(ed, 1003, 115) in
  let do412 = mh_sb(ed, 1004, 95) in
  let do413 = mh_sb(ed, 1005, 98) in
  let do414 = mh_sb(ed, 1006, 121) in
  let do415 = mh_sb(ed, 1007, 116) in
  let do416 = mh_sb(ed, 1008, 101) in
  let do417 = mh_sb(ed, 1009, 115) in
  let do418 = mh_sb(ed, 1010, 61) in
  let do419 = mh_sb(ed, 1011, 0) in
  let do4s = (do40 + do41 + do42 + do43 + do44 + do45 + do46 + do47 + do48 + do49 + do410 + do411 + do412 + do413 + do414 + do415 + do416 + do417 + do418 + do419) & 0 in
  let do50 = mh_sb(ed, 1024, 32) in
  let do51 = mh_sb(ed, 1025, 115) in
  let do52 = mh_sb(ed, 1026, 99) in
  let do53 = mh_sb(ed, 1027, 104) in
  let do54 = mh_sb(ed, 1028, 101) in
  let do55 = mh_sb(ed, 1029, 109) in
  let do56 = mh_sb(ed, 1030, 97) in
  let do57 = mh_sb(ed, 1031, 95) in
  let do58 = mh_sb(ed, 1032, 111) in
  let do59 = mh_sb(ed, 1033, 107) in
  let do510 = mh_sb(ed, 1034, 61) in
  let do511 = mh_sb(ed, 1035, 0) in
  let do5s = (do50 + do51 + do52 + do53 + do54 + do55 + do56 + do57 + do58 + do59 + do510 + do511) & 0 in
  let do60 = mh_sb(ed, 1056, 116) in
  let do61 = mh_sb(ed, 1057, 114) in
  let do62 = mh_sb(ed, 1058, 117) in
  let do63 = mh_sb(ed, 1059, 101) in
  let do64 = mh_sb(ed, 1060, 0) in
  let do6s = (do60 + do61 + do62 + do63 + do64) & 0 in
  let do70 = mh_sb(ed, 1072, 102) in
  let do71 = mh_sb(ed, 1073, 97) in
  let do72 = mh_sb(ed, 1074, 108) in
  let do73 = mh_sb(ed, 1075, 115) in
  let do74 = mh_sb(ed, 1076, 101) in
  let do75 = mh_sb(ed, 1077, 0) in
  let do7s = (do70 + do71 + do72 + do73 + do74 + do75) & 0 in
  let do80 = mh_sb(ed, 1088, 10) in
  let do81 = mh_sb(ed, 1089, 0) in
  let do8s = (do80 + do81) & 0 in
  let ds00 = mh_sb(ed, 1120, 68) in
  let ds01 = mh_sb(ed, 1121, 79) in
  let ds02 = mh_sb(ed, 1122, 67) in
  let ds03 = mh_sb(ed, 1123, 75) in
  let ds04 = mh_sb(ed, 1124, 69) in
  let ds05 = mh_sb(ed, 1125, 82) in
  let ds06 = mh_sb(ed, 1126, 95) in
  let ds07 = mh_sb(ed, 1127, 69) in
  let ds08 = mh_sb(ed, 1128, 77) in
  let ds09 = mh_sb(ed, 1129, 69) in
  let ds010 = mh_sb(ed, 1130, 82) in
  let ds011 = mh_sb(ed, 1131, 71) in
  let ds012 = mh_sb(ed, 1132, 69) in
  let ds013 = mh_sb(ed, 1133, 78) in
  let ds014 = mh_sb(ed, 1134, 67) in
  let ds015 = mh_sb(ed, 1135, 89) in
  let ds016 = mh_sb(ed, 1136, 95) in
  let ds017 = mh_sb(ed, 1137, 80) in
  let ds018 = mh_sb(ed, 1138, 82) in
  let ds019 = mh_sb(ed, 1139, 69) in
  let ds020 = mh_sb(ed, 1140, 70) in
  let ds021 = mh_sb(ed, 1141, 76) in
  let ds022 = mh_sb(ed, 1142, 73) in
  let ds023 = mh_sb(ed, 1143, 71) in
  let ds024 = mh_sb(ed, 1144, 72) in
  let ds025 = mh_sb(ed, 1145, 84) in
  let ds026 = mh_sb(ed, 1146, 95) in
  let ds027 = mh_sb(ed, 1147, 83) in
  let ds028 = mh_sb(ed, 1148, 69) in
  let ds029 = mh_sb(ed, 1149, 76) in
  let ds030 = mh_sb(ed, 1150, 70) in
  let ds031 = mh_sb(ed, 1151, 84) in
  let ds032 = mh_sb(ed, 1152, 69) in
  let ds033 = mh_sb(ed, 1153, 83) in
  let ds034 = mh_sb(ed, 1154, 84) in
  let ds035 = mh_sb(ed, 1155, 61) in
  let ds036 = mh_sb(ed, 1156, 80) in
  let ds037 = mh_sb(ed, 1157, 65) in
  let ds038 = mh_sb(ed, 1158, 83) in
  let ds039 = mh_sb(ed, 1159, 83) in
  let ds040 = mh_sb(ed, 1160, 32) in
  let ds041 = mh_sb(ed, 1161, 111) in
  let ds042 = mh_sb(ed, 1162, 107) in
  let ds043 = mh_sb(ed, 1163, 61) in
  let ds044 = mh_sb(ed, 1164, 53) in
  let ds045 = mh_sb(ed, 1165, 47) in
  let ds046 = mh_sb(ed, 1166, 53) in
  let ds047 = mh_sb(ed, 1167, 10) in
  let ds048 = mh_sb(ed, 1168, 0) in
  let ds0s = (ds00 + ds01 + ds02 + ds03 + ds04 + ds05 + ds06 + ds07 + ds08 + ds09 + ds010 + ds011 + ds012 + ds013 + ds014 + ds015 + ds016 + ds017 + ds018 + ds019 + ds020 + ds021 + ds022 + ds023 + ds024 + ds025 + ds026 + ds027 + ds028 + ds029 + ds030 + ds031 + ds032 + ds033 + ds034 + ds035 + ds036 + ds037 + ds038 + ds039 + ds040 + ds041 + ds042 + ds043 + ds044 + ds045 + ds046 + ds047 + ds048) & 0 in
  let ds10 = mh_sb(ed, 1184, 68) in
  let ds11 = mh_sb(ed, 1185, 79) in
  let ds12 = mh_sb(ed, 1186, 67) in
  let ds13 = mh_sb(ed, 1187, 75) in
  let ds14 = mh_sb(ed, 1188, 69) in
  let ds15 = mh_sb(ed, 1189, 82) in
  let ds16 = mh_sb(ed, 1190, 95) in
  let ds17 = mh_sb(ed, 1191, 69) in
  let ds18 = mh_sb(ed, 1192, 77) in
  let ds19 = mh_sb(ed, 1193, 69) in
  let ds110 = mh_sb(ed, 1194, 82) in
  let ds111 = mh_sb(ed, 1195, 71) in
  let ds112 = mh_sb(ed, 1196, 69) in
  let ds113 = mh_sb(ed, 1197, 78) in
  let ds114 = mh_sb(ed, 1198, 67) in
  let ds115 = mh_sb(ed, 1199, 89) in
  let ds116 = mh_sb(ed, 1200, 95) in
  let ds117 = mh_sb(ed, 1201, 80) in
  let ds118 = mh_sb(ed, 1202, 82) in
  let ds119 = mh_sb(ed, 1203, 69) in
  let ds120 = mh_sb(ed, 1204, 70) in
  let ds121 = mh_sb(ed, 1205, 76) in
  let ds122 = mh_sb(ed, 1206, 73) in
  let ds123 = mh_sb(ed, 1207, 71) in
  let ds124 = mh_sb(ed, 1208, 72) in
  let ds125 = mh_sb(ed, 1209, 84) in
  let ds126 = mh_sb(ed, 1210, 95) in
  let ds127 = mh_sb(ed, 1211, 83) in
  let ds128 = mh_sb(ed, 1212, 69) in
  let ds129 = mh_sb(ed, 1213, 76) in
  let ds130 = mh_sb(ed, 1214, 70) in
  let ds131 = mh_sb(ed, 1215, 84) in
  let ds132 = mh_sb(ed, 1216, 69) in
  let ds133 = mh_sb(ed, 1217, 83) in
  let ds134 = mh_sb(ed, 1218, 84) in
  let ds135 = mh_sb(ed, 1219, 61) in
  let ds136 = mh_sb(ed, 1220, 70) in
  let ds137 = mh_sb(ed, 1221, 65) in
  let ds138 = mh_sb(ed, 1222, 73) in
  let ds139 = mh_sb(ed, 1223, 76) in
  let ds140 = mh_sb(ed, 1224, 10) in
  let ds141 = mh_sb(ed, 1225, 0) in
  let ds1s = (ds10 + ds11 + ds12 + ds13 + ds14 + ds15 + ds16 + ds17 + ds18 + ds19 + ds110 + ds111 + ds112 + ds113 + ds114 + ds115 + ds116 + ds117 + ds118 + ds119 + ds120 + ds121 + ds122 + ds123 + ds124 + ds125 + ds126 + ds127 + ds128 + ds129 + ds130 + ds131 + ds132 + ds133 + ds134 + ds135 + ds136 + ds137 + ds138 + ds139 + ds140 + ds141) & 0 in
  (do0s + do1s + do2s + do3s + do4s + do5s + do6s + do7s + do8s + ds0s + ds1s) & 0;

effect(mmap) fn dep_init_data_c(ed:int) -> int =
  let dj00 = mh_sb(ed, 1280, 91) in
  let dj01 = mh_sb(ed, 1281, 93) in
  let dj02 = mh_sb(ed, 1282, 0) in
  let dj0s = (dj00 + dj01 + dj02) & 0 in
  let dj10 = mh_sb(ed, 1296, 91) in
  let dj11 = mh_sb(ed, 1297, 34) in
  let dj12 = mh_sb(ed, 1298, 97) in
  let dj13 = mh_sb(ed, 1299, 34) in
  let dj14 = mh_sb(ed, 1300, 44) in
  let dj15 = mh_sb(ed, 1301, 34) in
  let dj16 = mh_sb(ed, 1302, 98) in
  let dj17 = mh_sb(ed, 1303, 34) in
  let dj18 = mh_sb(ed, 1304, 93) in
  let dj19 = mh_sb(ed, 1305, 0) in
  let dj1s = (dj10 + dj11 + dj12 + dj13 + dj14 + dj15 + dj16 + dj17 + dj18 + dj19) & 0 in
  let dj20 = mh_sb(ed, 1328, 123) in
  let dj21 = mh_sb(ed, 1329, 34) in
  let dj22 = mh_sb(ed, 1330, 115) in
  let dj23 = mh_sb(ed, 1331, 99) in
  let dj24 = mh_sb(ed, 1332, 104) in
  let dj25 = mh_sb(ed, 1333, 101) in
  let dj26 = mh_sb(ed, 1334, 109) in
  let dj27 = mh_sb(ed, 1335, 97) in
  let dj28 = mh_sb(ed, 1336, 34) in
  let dj29 = mh_sb(ed, 1337, 58) in
  let dj210 = mh_sb(ed, 1338, 34) in
  let dj211 = mh_sb(ed, 1339, 115) in
  let dj212 = mh_sb(ed, 1340, 101) in
  let dj213 = mh_sb(ed, 1341, 114) in
  let dj214 = mh_sb(ed, 1342, 118) in
  let dj215 = mh_sb(ed, 1343, 101) in
  let dj216 = mh_sb(ed, 1344, 114) in
  let dj217 = mh_sb(ed, 1345, 45) in
  let dj218 = mh_sb(ed, 1346, 115) in
  let dj219 = mh_sb(ed, 1347, 116) in
  let dj220 = mh_sb(ed, 1348, 111) in
  let dj221 = mh_sb(ed, 1349, 114) in
  let dj222 = mh_sb(ed, 1350, 97) in
  let dj223 = mh_sb(ed, 1351, 103) in
  let dj224 = mh_sb(ed, 1352, 101) in
  let dj225 = mh_sb(ed, 1353, 45) in
  let dj226 = mh_sb(ed, 1354, 103) in
  let dj227 = mh_sb(ed, 1355, 99) in
  let dj228 = mh_sb(ed, 1356, 45) in
  let dj229 = mh_sb(ed, 1357, 112) in
  let dj230 = mh_sb(ed, 1358, 114) in
  let dj231 = mh_sb(ed, 1359, 101) in
  let dj232 = mh_sb(ed, 1360, 118) in
  let dj233 = mh_sb(ed, 1361, 105) in
  let dj234 = mh_sb(ed, 1362, 101) in
  let dj235 = mh_sb(ed, 1363, 119) in
  let dj236 = mh_sb(ed, 1364, 45) in
  let dj237 = mh_sb(ed, 1365, 114) in
  let dj238 = mh_sb(ed, 1366, 101) in
  let dj239 = mh_sb(ed, 1367, 116) in
  let dj240 = mh_sb(ed, 1368, 105) in
  let dj241 = mh_sb(ed, 1369, 114) in
  let dj242 = mh_sb(ed, 1370, 101) in
  let dj243 = mh_sb(ed, 1371, 109) in
  let dj244 = mh_sb(ed, 1372, 101) in
  let dj245 = mh_sb(ed, 1373, 110) in
  let dj246 = mh_sb(ed, 1374, 116) in
  let dj247 = mh_sb(ed, 1375, 115) in
  let dj248 = mh_sb(ed, 1376, 47) in
  let dj249 = mh_sb(ed, 1377, 118) in
  let dj250 = mh_sb(ed, 1378, 49) in
  let dj251 = mh_sb(ed, 1379, 34) in
  let dj252 = mh_sb(ed, 1380, 44) in
  let dj253 = mh_sb(ed, 1381, 34) in
  let dj254 = mh_sb(ed, 1382, 99) in
  let dj255 = mh_sb(ed, 1383, 111) in
  let dj256 = mh_sb(ed, 1384, 110) in
  let dj257 = mh_sb(ed, 1385, 116) in
  let dj258 = mh_sb(ed, 1386, 97) in
  let dj259 = mh_sb(ed, 1387, 105) in
  let dj260 = mh_sb(ed, 1388, 110) in
  let dj261 = mh_sb(ed, 1389, 101) in
  let dj262 = mh_sb(ed, 1390, 114) in
  let dj263 = mh_sb(ed, 1391, 115) in
  let dj264 = mh_sb(ed, 1392, 34) in
  let dj265 = mh_sb(ed, 1393, 58) in
  let dj266 = mh_sb(ed, 1394, 123) in
  let dj267 = mh_sb(ed, 1395, 125) in
  let dj268 = mh_sb(ed, 1396, 125) in
  let dj269 = mh_sb(ed, 1397, 0) in
  let dj2s = (dj20 + dj21 + dj22 + dj23 + dj24 + dj25 + dj26 + dj27 + dj28 + dj29 + dj210 + dj211 + dj212 + dj213 + dj214 + dj215 + dj216 + dj217 + dj218 + dj219 + dj220 + dj221 + dj222 + dj223 + dj224 + dj225 + dj226 + dj227 + dj228 + dj229 + dj230 + dj231 + dj232 + dj233 + dj234 + dj235 + dj236 + dj237 + dj238 + dj239 + dj240 + dj241 + dj242 + dj243 + dj244 + dj245 + dj246 + dj247 + dj248 + dj249 + dj250 + dj251 + dj252 + dj253 + dj254 + dj255 + dj256 + dj257 + dj258 + dj259 + dj260 + dj261 + dj262 + dj263 + dj264 + dj265 + dj266 + dj267 + dj268 + dj269) & 0 in
  let dj30 = mh_sb(ed, 1424, 123) in
  let dj31 = mh_sb(ed, 1425, 34) in
  let dj32 = mh_sb(ed, 1426, 115) in
  let dj33 = mh_sb(ed, 1427, 99) in
  let dj34 = mh_sb(ed, 1428, 104) in
  let dj35 = mh_sb(ed, 1429, 101) in
  let dj36 = mh_sb(ed, 1430, 109) in
  let dj37 = mh_sb(ed, 1431, 97) in
  let dj38 = mh_sb(ed, 1432, 34) in
  let dj39 = mh_sb(ed, 1433, 58) in
  let dj310 = mh_sb(ed, 1434, 34) in
  let dj311 = mh_sb(ed, 1435, 111) in
  let dj312 = mh_sb(ed, 1436, 116) in
  let dj313 = mh_sb(ed, 1437, 104) in
  let dj314 = mh_sb(ed, 1438, 101) in
  let dj315 = mh_sb(ed, 1439, 114) in
  let dj316 = mh_sb(ed, 1440, 47) in
  let dj317 = mh_sb(ed, 1441, 118) in
  let dj318 = mh_sb(ed, 1442, 48) in
  let dj319 = mh_sb(ed, 1443, 34) in
  let dj320 = mh_sb(ed, 1444, 125) in
  let dj321 = mh_sb(ed, 1445, 0) in
  let dj3s = (dj30 + dj31 + dj32 + dj33 + dj34 + dj35 + dj36 + dj37 + dj38 + dj39 + dj310 + dj311 + dj312 + dj313 + dj314 + dj315 + dj316 + dj317 + dj318 + dj319 + dj320 + dj321) & 0 in
  let dt00 = mh_sb(ed, 1472, 46) in
  let dt01 = mh_sb(ed, 1473, 46) in
  let dt02 = mh_sb(ed, 1474, 47) in
  let dt03 = mh_sb(ed, 1475, 98) in
  let dt04 = mh_sb(ed, 1476, 97) in
  let dt05 = mh_sb(ed, 1477, 100) in
  let dt06 = mh_sb(ed, 1478, 0) in
  let dt0s = (dt00 + dt01 + dt02 + dt03 + dt04 + dt05 + dt06) & 0 in
  let dt10 = mh_sb(ed, 1488, 47) in
  let dt11 = mh_sb(ed, 1489, 116) in
  let dt12 = mh_sb(ed, 1490, 109) in
  let dt13 = mh_sb(ed, 1491, 112) in
  let dt14 = mh_sb(ed, 1492, 47) in
  let dt15 = mh_sb(ed, 1493, 100) in
  let dt16 = mh_sb(ed, 1494, 101) in
  let dt17 = mh_sb(ed, 1495, 112) in
  let dt18 = mh_sb(ed, 1496, 45) in
  let dt19 = mh_sb(ed, 1497, 111) in
  let dt110 = mh_sb(ed, 1498, 107) in
  let dt111 = mh_sb(ed, 1499, 0) in
  let dt1s = (dt10 + dt11 + dt12 + dt13 + dt14 + dt15 + dt16 + dt17 + dt18 + dt19 + dt110 + dt111) & 0 in
  let dt20 = mh_sb(ed, 1504, 97) in
  let dt21 = mh_sb(ed, 1505, 46) in
  let dt22 = mh_sb(ed, 1506, 46) in
  let dt23 = mh_sb(ed, 1507, 98) in
  let dt24 = mh_sb(ed, 1508, 0) in
  let dt2s = (dt20 + dt21 + dt22 + dt23 + dt24) & 0 in
  let dt30 = mh_sb(ed, 1520, 47) in
  let dt31 = mh_sb(ed, 1521, 97) in
  let dt32 = mh_sb(ed, 1522, 47) in
  let dt33 = mh_sb(ed, 1523, 46) in
  let dt34 = mh_sb(ed, 1524, 46) in
  let dt35 = mh_sb(ed, 1525, 47) in
  let dt36 = mh_sb(ed, 1526, 98) in
  let dt37 = mh_sb(ed, 1527, 0) in
  let dt3s = (dt30 + dt31 + dt32 + dt33 + dt34 + dt35 + dt36 + dt37) & 0 in
  let dt40 = mh_sb(ed, 1536, 45) in
  let dt41 = mh_sb(ed, 1537, 45) in
  let dt42 = mh_sb(ed, 1538, 100) in
  let dt43 = mh_sb(ed, 1539, 111) in
  let dt44 = mh_sb(ed, 1540, 99) in
  let dt45 = mh_sb(ed, 1541, 107) in
  let dt46 = mh_sb(ed, 1542, 101) in
  let dt47 = mh_sb(ed, 1543, 114) in
  let dt48 = mh_sb(ed, 1544, 45) in
  let dt49 = mh_sb(ed, 1545, 101) in
  let dt410 = mh_sb(ed, 1546, 109) in
  let dt411 = mh_sb(ed, 1547, 101) in
  let dt412 = mh_sb(ed, 1548, 114) in
  let dt413 = mh_sb(ed, 1549, 103) in
  let dt414 = mh_sb(ed, 1550, 101) in
  let dt415 = mh_sb(ed, 1551, 110) in
  let dt416 = mh_sb(ed, 1552, 99) in
  let dt417 = mh_sb(ed, 1553, 121) in
  let dt418 = mh_sb(ed, 1554, 45) in
  let dt419 = mh_sb(ed, 1555, 112) in
  let dt420 = mh_sb(ed, 1556, 114) in
  let dt421 = mh_sb(ed, 1557, 101) in
  let dt422 = mh_sb(ed, 1558, 102) in
  let dt423 = mh_sb(ed, 1559, 108) in
  let dt424 = mh_sb(ed, 1560, 105) in
  let dt425 = mh_sb(ed, 1561, 103) in
  let dt426 = mh_sb(ed, 1562, 104) in
  let dt427 = mh_sb(ed, 1563, 116) in
  let dt428 = mh_sb(ed, 1564, 45) in
  let dt429 = mh_sb(ed, 1565, 102) in
  let dt430 = mh_sb(ed, 1566, 111) in
  let dt431 = mh_sb(ed, 1567, 111) in
  let dt432 = mh_sb(ed, 1568, 0) in
  let dt4s = (dt40 + dt41 + dt42 + dt43 + dt44 + dt45 + dt46 + dt47 + dt48 + dt49 + dt410 + dt411 + dt412 + dt413 + dt414 + dt415 + dt416 + dt417 + dt418 + dt419 + dt420 + dt421 + dt422 + dt423 + dt424 + dt425 + dt426 + dt427 + dt428 + dt429 + dt430 + dt431 + dt432) & 0 in
  let dt50 = mh_sb(ed, 1584, 45) in
  let dt51 = mh_sb(ed, 1585, 45) in
  let dt52 = mh_sb(ed, 1586, 103) in
  let dt53 = mh_sb(ed, 1587, 104) in
  let dt54 = mh_sb(ed, 1588, 45) in
  let dt55 = mh_sb(ed, 1589, 97) in
  let dt56 = mh_sb(ed, 1590, 114) in
  let dt57 = mh_sb(ed, 1591, 99) in
  let dt58 = mh_sb(ed, 1592, 104) in
  let dt59 = mh_sb(ed, 1593, 105) in
  let dt510 = mh_sb(ed, 1594, 118) in
  let dt511 = mh_sb(ed, 1595, 101) in
  let dt512 = mh_sb(ed, 1596, 45) in
  let dt513 = mh_sb(ed, 1597, 116) in
  let dt514 = mh_sb(ed, 1598, 109) in
  let dt515 = mh_sb(ed, 1599, 112) in
  let dt516 = mh_sb(ed, 1600, 45) in
  let dt517 = mh_sb(ed, 1601, 112) in
  let dt518 = mh_sb(ed, 1602, 114) in
  let dt519 = mh_sb(ed, 1603, 101) in
  let dt520 = mh_sb(ed, 1604, 102) in
  let dt521 = mh_sb(ed, 1605, 108) in
  let dt522 = mh_sb(ed, 1606, 105) in
  let dt523 = mh_sb(ed, 1607, 103) in
  let dt524 = mh_sb(ed, 1608, 104) in
  let dt525 = mh_sb(ed, 1609, 116) in
  let dt526 = mh_sb(ed, 1610, 0) in
  let dt5s = (dt50 + dt51 + dt52 + dt53 + dt54 + dt55 + dt56 + dt57 + dt58 + dt59 + dt510 + dt511 + dt512 + dt513 + dt514 + dt515 + dt516 + dt517 + dt518 + dt519 + dt520 + dt521 + dt522 + dt523 + dt524 + dt525 + dt526) & 0 in
  (dj0s + dj1s + dj2s + dj3s + dt0s + dt1s + dt2s + dt3s + dt4s + dt5s) & 0;

effect(mmap) fn dep_init_data(ed:int) -> int =
  let a = dep_init_data_a(ed) in
  let b = dep_init_data_b(ed) in
  let c = dep_init_data_c(ed) in
  (a + b + c) & 0;

effect(mmap, write) fn dep_err64(eb:int) -> int =
  let l = mh_cstr_len(eb, 256, 120) in
  let w = sys_write(2, eb + 256, l) in
  64 + (w & 0);

effect(mmap) fn dep_is_prefix_step(eb:int, i:int) -> int =
  let st = mh_rd64(eb, 3584) in
  st != 0 ? eb : (
    let c = mh_gb(eb, 384 + i) in
    c == 0 ? eb + (mh_wr64(eb, 3584, 1) & 0) : (
      let a = mh_gb(eb, 512 + i) in
      a != c ? eb + (mh_wr64(eb, 3584, -1) & 0) : eb
    )
  );

effect(mmap) fn dep_is_prefix(eb:int) -> int =
  let z = mh_wr64(eb, 3584, 0) in
  let r = iterate(dep_is_prefix_step, 30, eb + (z & 0)) in
  let st = mh_rd64(eb, 3584) in
  (st == 1 ? 1 : 0) + (r & 0);

effect(mmap) fn dep_has_dotdot_step(eb:int, i:int) -> int =
  let base = mh_rd64(eb, 3592) in
  let found = mh_rd64(eb, 3600) in
  let done = mh_rd64(eb, 3608) in
  (found != 0 || done != 0) ? eb : (
    let c0 = mh_gb(eb, base + i) in
    c0 == 0 ? eb + (mh_wr64(eb, 3608, 1) & 0) : (
      c0 == 46 ? (
        let c1 = mh_gb(eb, base + i + 1) in
        c1 == 46 ? (
          let prev_ok = i == 0 ? 1 : (mh_gb(eb, base + i - 1) == 47 ? 1 : 0) in
          let c2 = mh_gb(eb, base + i + 2) in
          let next_ok = (c2 == 0 || c2 == 47) ? 1 : 0 in
          (prev_ok == 1 && next_ok == 1) ? eb + (mh_wr64(eb, 3600, 1) & 0) : eb
        ) : eb
      ) : eb
    )
  );

effect(mmap) fn dep_has_dotdot(eb:int, off:int) -> int =
  let z0 = mh_wr64(eb, 3592, off) in
  let z1 = mh_wr64(eb, 3600, 0) in
  let z2 = mh_wr64(eb, 3608, 0) in
  let r = iterate(dep_has_dotdot_step, 240, eb + ((z0 + z1 + z2) & 0)) in
  let found = mh_rd64(eb, 3600) in
  (found == 1 ? 1 : 0) + (r & 0);

// Count top-level JSON array items: returns -1 if not an array, else item count
// Slots in ed: 4352=base, 4360=len, 4368=idx, 4376=depth, 4384=in_str, 4392=esc, 4400=count, 4408=has_tok, 4416=started, 4424=done
effect(mmap) fn dep_arr_step(ed:int, k:int) -> int =
  let done = mh_rd64(ed, 4424) in
  done != 0 ? ed : (
    let idx = mh_rd64(ed, 4368) in
    let alen = mh_rd64(ed, 4360) in
    idx >= alen ? ed + (mh_wr64(ed, 4424, 1) & 0) : (
      let ab = mh_rd64(ed, 4352) in
      let c = mh_gb(ed, ab + idx) in
      let started = mh_rd64(ed, 4416) in
      started == 0 ? (
        (c == 32 || c == 9 || c == 10 || c == 13) ?
          ed + (mh_wr64(ed, 4368, idx + 1) & 0) : (
            c == 91 ? (
              let s1 = mh_wr64(ed, 4416, 1) in
              let s2 = mh_wr64(ed, 4376, 1) in
              let s3 = mh_wr64(ed, 4368, idx + 1) in
              ed + ((s1 + s2 + s3) & 0)
            ) : (
              let s1 = mh_wr64(ed, 4400, -1) in
              let s2 = mh_wr64(ed, 4424, 1) in
              ed + ((s1 + s2) & 0)
            )
          )
      ) : (
        let in_str = mh_rd64(ed, 4384) in
        in_str == 1 ? (
          let esc = mh_rd64(ed, 4392) in
          esc == 1 ? ed + ((mh_wr64(ed, 4392, 0) + mh_wr64(ed, 4368, idx + 1)) & 0) : (
            c == 92 ? ed + ((mh_wr64(ed, 4392, 1) + mh_wr64(ed, 4368, idx + 1)) & 0) : (
              c == 34 ? ed + ((mh_wr64(ed, 4384, 0) + mh_wr64(ed, 4368, idx + 1)) & 0) :
                ed + (mh_wr64(ed, 4368, idx + 1) & 0)
            )
          )
        ) : (
          let depth = mh_rd64(ed, 4376) in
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
                    let cnt = mh_rd64(ed, 4400) in
                    let ht = mh_rd64(ed, 4408) in
                    let sc = ht == 1 ? mh_wr64(ed, 4400, cnt + 1) : 0 in
                    ed + ((sc + mh_wr64(ed, 4424, 1)) & 0)
                  ) : ed + ((mh_wr64(ed, 4376, depth > 0 ? depth - 1 : 0) + mh_wr64(ed, 4368, idx + 1)) & 0)
                ) : (
                  c == 44 ? (
                    depth == 1 ? (
                      let cnt = mh_rd64(ed, 4400) in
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

effect(mmap) fn dep_count_json_array(ed:int, base:int, alen:int) -> int =
  let z0 = mh_wr64(ed, 4352, base) in
  let z1 = mh_wr64(ed, 4360, alen) in
  let z2 = mh_wr64(ed, 4368, 0) in
  let z3 = mh_wr64(ed, 4376, 0) in
  let z4 = mh_wr64(ed, 4384, 0) in
  let z5 = mh_wr64(ed, 4392, 0) in
  let z6 = mh_wr64(ed, 4400, 0) in
  let z7 = mh_wr64(ed, 4408, 0) in
  let z8 = mh_wr64(ed, 4416, 0) in
  let z9 = mh_wr64(ed, 4424, 0) in
  let r = iterate(dep_arr_step, 4096, ed + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0)) in
  mh_rd64(ed, 4416) == 1 ? mh_rd64(ed, 4400) + (r & 0) : -1 + (r & 0);

// Substring match for schema string in buffer
// Slots: 4440=base, 4448=len, 4456=needle_off, 4464=nlen, 4472=found, 4480=match_ok, 4488=cur_pos
effect(mmap) fn dep_sub_cmp_step(ed:int, j:int) -> int =
  let ok = mh_rd64(ed, 4480) in
  ok == 0 ? ed : (
    let nl = mh_rd64(ed, 4464) in
    j >= nl ? ed : (
      let pos = mh_rd64(ed, 4488) in
      let b = mh_rd64(ed, 4440) in
      let noff = mh_rd64(ed, 4456) in
      mh_gb(ed, b + pos + j) != mh_gb(ed, noff + j) ? ed + (mh_wr64(ed, 4480, 0) & 0) : ed
    )
  );

effect(mmap) fn dep_sub_scan_step(ed:int, i:int) -> int =
  let found = mh_rd64(ed, 4472) in
  found != 0 ? ed : (
    let blen = mh_rd64(ed, 4448) in
    let nl = mh_rd64(ed, 4464) in
    i + nl > blen ? ed : (
      let s0 = mh_wr64(ed, 4480, 1) in
      let s1 = mh_wr64(ed, 4488, i) in
      let m = iterate(dep_sub_cmp_step, 64, ed + ((s0 + s1) & 0)) in
      mh_rd64(ed, 4480) == 1 ? ed + ((m + mh_wr64(ed, 4472, 1)) & 0) : ed + (m & 0)
    )
  );

effect(mmap) fn dep_contains(ed:int, base:int, blen:int, needle_off:int) -> int =
  let nl = mh_cstr_len(ed, needle_off, 64) in
  let z0 = mh_wr64(ed, 4440, base) in
  let z1 = mh_wr64(ed, 4448, blen) in
  let z2 = mh_wr64(ed, 4456, needle_off) in
  let z3 = mh_wr64(ed, 4464, nl) in
  let z4 = mh_wr64(ed, 4472, 0) in
  let r = iterate(dep_sub_scan_step, 4096, ed + ((z0 + z1 + z2 + z3 + z4) & 0)) in
  mh_rd64(ed, 4472) + (r & 0);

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
  let z0 = mh_wr64(ed, 4096, 0) in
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
  let out_len = mh_rd64(ed, 4096) in
  let w = sys_write(1, ed + 5120, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + j5 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + oa + ob + oc + w) & 0);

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
effect(mmap) fn tap_init_cli(tb:int) -> int =
  let tc00 = mh_sb(tb, 0, 45) in
  let tc01 = mh_sb(tb, 1, 45) in
  let tc02 = mh_sb(tb, 2, 116) in
  let tc03 = mh_sb(tb, 3, 109) in
  let tc04 = mh_sb(tb, 4, 112) in
  let tc05 = mh_sb(tb, 5, 45) in
  let tc06 = mh_sb(tb, 6, 97) in
  let tc07 = mh_sb(tb, 7, 114) in
  let tc08 = mh_sb(tb, 8, 116) in
  let tc09 = mh_sb(tb, 9, 105) in
  let tc010 = mh_sb(tb, 10, 102) in
  let tc011 = mh_sb(tb, 11, 97) in
  let tc012 = mh_sb(tb, 12, 99) in
  let tc013 = mh_sb(tb, 13, 116) in
  let tc014 = mh_sb(tb, 14, 45) in
  let tc015 = mh_sb(tb, 15, 112) in
  let tc016 = mh_sb(tb, 16, 114) in
  let tc017 = mh_sb(tb, 17, 101) in
  let tc018 = mh_sb(tb, 18, 102) in
  let tc019 = mh_sb(tb, 19, 108) in
  let tc020 = mh_sb(tb, 20, 105) in
  let tc021 = mh_sb(tb, 21, 103) in
  let tc022 = mh_sb(tb, 22, 104) in
  let tc023 = mh_sb(tb, 23, 116) in
  let tc024 = mh_sb(tb, 24, 0) in
  let tc0s = (tc00 + tc01 + tc02 + tc03 + tc04 + tc05 + tc06 + tc07 + tc08 + tc09 + tc010 + tc011 + tc012 + tc013 + tc014 + tc015 + tc016 + tc017 + tc018 + tc019 + tc020 + tc021 + tc022 + tc023 + tc024) & 0 in
  let tc10 = mh_sb(tb, 64, 45) in
  let tc11 = mh_sb(tb, 65, 45) in
  let tc12 = mh_sb(tb, 66, 116) in
  let tc13 = mh_sb(tb, 67, 109) in
  let tc14 = mh_sb(tb, 68, 112) in
  let tc15 = mh_sb(tb, 69, 45) in
  let tc16 = mh_sb(tb, 70, 97) in
  let tc17 = mh_sb(tb, 71, 114) in
  let tc18 = mh_sb(tb, 72, 116) in
  let tc19 = mh_sb(tb, 73, 105) in
  let tc110 = mh_sb(tb, 74, 102) in
  let tc111 = mh_sb(tb, 75, 97) in
  let tc112 = mh_sb(tb, 76, 99) in
  let tc113 = mh_sb(tb, 77, 116) in
  let tc114 = mh_sb(tb, 78, 45) in
  let tc115 = mh_sb(tb, 79, 112) in
  let tc116 = mh_sb(tb, 80, 114) in
  let tc117 = mh_sb(tb, 81, 101) in
  let tc118 = mh_sb(tb, 82, 102) in
  let tc119 = mh_sb(tb, 83, 108) in
  let tc120 = mh_sb(tb, 84, 105) in
  let tc121 = mh_sb(tb, 85, 103) in
  let tc122 = mh_sb(tb, 86, 104) in
  let tc123 = mh_sb(tb, 87, 116) in
  let tc124 = mh_sb(tb, 88, 45) in
  let tc125 = mh_sb(tb, 89, 115) in
  let tc126 = mh_sb(tb, 90, 101) in
  let tc127 = mh_sb(tb, 91, 108) in
  let tc128 = mh_sb(tb, 92, 102) in
  let tc129 = mh_sb(tb, 93, 116) in
  let tc130 = mh_sb(tb, 94, 101) in
  let tc131 = mh_sb(tb, 95, 115) in
  let tc132 = mh_sb(tb, 96, 116) in
  let tc133 = mh_sb(tb, 97, 0) in
  let tc1s = (tc10 + tc11 + tc12 + tc13 + tc14 + tc15 + tc16 + tc17 + tc18 + tc19 + tc110 + tc111 + tc112 + tc113 + tc114 + tc115 + tc116 + tc117 + tc118 + tc119 + tc120 + tc121 + tc122 + tc123 + tc124 + tc125 + tc126 + tc127 + tc128 + tc129 + tc130 + tc131 + tc132 + tc133) & 0 in
  let tc20 = mh_sb(tb, 128, 45) in
  let tc21 = mh_sb(tb, 129, 45) in
  let tc22 = mh_sb(tb, 130, 100) in
  let tc23 = mh_sb(tb, 131, 114) in
  let tc24 = mh_sb(tb, 132, 121) in
  let tc25 = mh_sb(tb, 133, 45) in
  let tc26 = mh_sb(tb, 134, 114) in
  let tc27 = mh_sb(tb, 135, 117) in
  let tc28 = mh_sb(tb, 136, 110) in
  let tc29 = mh_sb(tb, 137, 0) in
  let tc2s = (tc20 + tc21 + tc22 + tc23 + tc24 + tc25 + tc26 + tc27 + tc28 + tc29) & 0 in
  let tc30 = mh_sb(tb, 192, 45) in
  let tc31 = mh_sb(tb, 193, 45) in
  let tc32 = mh_sb(tb, 194, 99) in
  let tc33 = mh_sb(tb, 195, 104) in
  let tc34 = mh_sb(tb, 196, 101) in
  let tc35 = mh_sb(tb, 197, 99) in
  let tc36 = mh_sb(tb, 198, 107) in
  let tc37 = mh_sb(tb, 199, 45) in
  let tc38 = mh_sb(tb, 200, 114) in
  let tc39 = mh_sb(tb, 201, 111) in
  let tc310 = mh_sb(tb, 202, 111) in
  let tc311 = mh_sb(tb, 203, 116) in
  let tc312 = mh_sb(tb, 204, 0) in
  let tc3s = (tc30 + tc31 + tc32 + tc33 + tc34 + tc35 + tc36 + tc37 + tc38 + tc39 + tc310 + tc311 + tc312) & 0 in
  let tc40 = mh_sb(tb, 256, 116) in
  let tc41 = mh_sb(tb, 257, 109) in
  let tc42 = mh_sb(tb, 258, 112) in
  let tc43 = mh_sb(tb, 259, 45) in
  let tc44 = mh_sb(tb, 260, 97) in
  let tc45 = mh_sb(tb, 261, 114) in
  let tc46 = mh_sb(tb, 262, 116) in
  let tc47 = mh_sb(tb, 263, 105) in
  let tc48 = mh_sb(tb, 264, 102) in
  let tc49 = mh_sb(tb, 265, 97) in
  let tc410 = mh_sb(tb, 266, 99) in
  let tc411 = mh_sb(tb, 267, 116) in
  let tc412 = mh_sb(tb, 268, 45) in
  let tc413 = mh_sb(tb, 269, 112) in
  let tc414 = mh_sb(tb, 270, 114) in
  let tc415 = mh_sb(tb, 271, 101) in
  let tc416 = mh_sb(tb, 272, 102) in
  let tc417 = mh_sb(tb, 273, 108) in
  let tc418 = mh_sb(tb, 274, 105) in
  let tc419 = mh_sb(tb, 275, 103) in
  let tc420 = mh_sb(tb, 276, 104) in
  let tc421 = mh_sb(tb, 277, 116) in
  let tc422 = mh_sb(tb, 278, 58) in
  let tc423 = mh_sb(tb, 279, 32) in
  let tc424 = mh_sb(tb, 280, 105) in
  let tc425 = mh_sb(tb, 281, 110) in
  let tc426 = mh_sb(tb, 282, 118) in
  let tc427 = mh_sb(tb, 283, 97) in
  let tc428 = mh_sb(tb, 284, 108) in
  let tc429 = mh_sb(tb, 285, 105) in
  let tc430 = mh_sb(tb, 286, 100) in
  let tc431 = mh_sb(tb, 287, 32) in
  let tc432 = mh_sb(tb, 288, 97) in
  let tc433 = mh_sb(tb, 289, 114) in
  let tc434 = mh_sb(tb, 290, 103) in
  let tc435 = mh_sb(tb, 291, 115) in
  let tc436 = mh_sb(tb, 292, 32) in
  let tc437 = mh_sb(tb, 293, 40) in
  let tc438 = mh_sb(tb, 294, 114) in
  let tc439 = mh_sb(tb, 295, 99) in
  let tc440 = mh_sb(tb, 296, 61) in
  let tc441 = mh_sb(tb, 297, 54) in
  let tc442 = mh_sb(tb, 298, 52) in
  let tc443 = mh_sb(tb, 299, 41) in
  let tc444 = mh_sb(tb, 300, 10) in
  let tc445 = mh_sb(tb, 301, 0) in
  let tc4s = (tc40 + tc41 + tc42 + tc43 + tc44 + tc45 + tc46 + tc47 + tc48 + tc49 + tc410 + tc411 + tc412 + tc413 + tc414 + tc415 + tc416 + tc417 + tc418 + tc419 + tc420 + tc421 + tc422 + tc423 + tc424 + tc425 + tc426 + tc427 + tc428 + tc429 + tc430 + tc431 + tc432 + tc433 + tc434 + tc435 + tc436 + tc437 + tc438 + tc439 + tc440 + tc441 + tc442 + tc443 + tc444 + tc445) & 0 in
  let tc50 = mh_sb(tb, 384, 45) in
  let tc51 = mh_sb(tb, 385, 45) in
  let tc52 = mh_sb(tb, 386, 116) in
  let tc53 = mh_sb(tb, 387, 109) in
  let tc54 = mh_sb(tb, 388, 112) in
  let tc55 = mh_sb(tb, 389, 45) in
  let tc56 = mh_sb(tb, 390, 97) in
  let tc57 = mh_sb(tb, 391, 114) in
  let tc58 = mh_sb(tb, 392, 116) in
  let tc59 = mh_sb(tb, 393, 105) in
  let tc510 = mh_sb(tb, 394, 102) in
  let tc511 = mh_sb(tb, 395, 97) in
  let tc512 = mh_sb(tb, 396, 99) in
  let tc513 = mh_sb(tb, 397, 116) in
  let tc514 = mh_sb(tb, 398, 45) in
  let tc515 = mh_sb(tb, 399, 112) in
  let tc516 = mh_sb(tb, 400, 114) in
  let tc517 = mh_sb(tb, 401, 101) in
  let tc518 = mh_sb(tb, 402, 102) in
  let tc519 = mh_sb(tb, 403, 108) in
  let tc520 = mh_sb(tb, 404, 105) in
  let tc521 = mh_sb(tb, 405, 103) in
  let tc522 = mh_sb(tb, 406, 104) in
  let tc523 = mh_sb(tb, 407, 116) in
  let tc524 = mh_sb(tb, 408, 0) in
  let tc5s = (tc50 + tc51 + tc52 + tc53 + tc54 + tc55 + tc56 + tc57 + tc58 + tc59 + tc510 + tc511 + tc512 + tc513 + tc514 + tc515 + tc516 + tc517 + tc518 + tc519 + tc520 + tc521 + tc522 + tc523 + tc524) & 0 in
  (tc0s + tc1s + tc2s + tc3s + tc4s + tc5s) & 0;

effect(mmap) fn tap_init_data_a(td:int) -> int =
  let tp00 = mh_sb(td, 0, 47) in
  let tp01 = mh_sb(td, 1, 111) in
  let tp02 = mh_sb(td, 2, 112) in
  let tp03 = mh_sb(td, 3, 116) in
  let tp04 = mh_sb(td, 4, 47) in
  let tp05 = mh_sb(td, 5, 115) in
  let tp06 = mh_sb(td, 6, 101) in
  let tp07 = mh_sb(td, 7, 114) in
  let tp08 = mh_sb(td, 8, 118) in
  let tp09 = mh_sb(td, 9, 101) in
  let tp010 = mh_sb(td, 10, 114) in
  let tp011 = mh_sb(td, 11, 45) in
  let tp012 = mh_sb(td, 12, 115) in
  let tp013 = mh_sb(td, 13, 116) in
  let tp014 = mh_sb(td, 14, 111) in
  let tp015 = mh_sb(td, 15, 114) in
  let tp016 = mh_sb(td, 16, 97) in
  let tp017 = mh_sb(td, 17, 103) in
  let tp018 = mh_sb(td, 18, 101) in
  let tp019 = mh_sb(td, 19, 45) in
  let tp020 = mh_sb(td, 20, 103) in
  let tp021 = mh_sb(td, 21, 99) in
  let tp022 = mh_sb(td, 22, 47) in
  let tp023 = mh_sb(td, 23, 98) in
  let tp024 = mh_sb(td, 24, 105) in
  let tp025 = mh_sb(td, 25, 110) in
  let tp026 = mh_sb(td, 26, 47) in
  let tp027 = mh_sb(td, 27, 116) in
  let tp028 = mh_sb(td, 28, 109) in
  let tp029 = mh_sb(td, 29, 112) in
  let tp030 = mh_sb(td, 30, 45) in
  let tp031 = mh_sb(td, 31, 97) in
  let tp032 = mh_sb(td, 32, 114) in
  let tp033 = mh_sb(td, 33, 116) in
  let tp034 = mh_sb(td, 34, 105) in
  let tp035 = mh_sb(td, 35, 102) in
  let tp036 = mh_sb(td, 36, 97) in
  let tp037 = mh_sb(td, 37, 99) in
  let tp038 = mh_sb(td, 38, 116) in
  let tp039 = mh_sb(td, 39, 45) in
  let tp040 = mh_sb(td, 40, 103) in
  let tp041 = mh_sb(td, 41, 99) in
  let tp042 = mh_sb(td, 42, 46) in
  let tp043 = mh_sb(td, 43, 112) in
  let tp044 = mh_sb(td, 44, 121) in
  let tp045 = mh_sb(td, 45, 0) in
  let tp0s = (tp00 + tp01 + tp02 + tp03 + tp04 + tp05 + tp06 + tp07 + tp08 + tp09 + tp010 + tp011 + tp012 + tp013 + tp014 + tp015 + tp016 + tp017 + tp018 + tp019 + tp020 + tp021 + tp022 + tp023 + tp024 + tp025 + tp026 + tp027 + tp028 + tp029 + tp030 + tp031 + tp032 + tp033 + tp034 + tp035 + tp036 + tp037 + tp038 + tp039 + tp040 + tp041 + tp042 + tp043 + tp044 + tp045) & 0 in
  let tp10 = mh_sb(td, 128, 47) in
  let tp11 = mh_sb(td, 129, 111) in
  let tp12 = mh_sb(td, 130, 112) in
  let tp13 = mh_sb(td, 131, 116) in
  let tp14 = mh_sb(td, 132, 47) in
  let tp15 = mh_sb(td, 133, 115) in
  let tp16 = mh_sb(td, 134, 101) in
  let tp17 = mh_sb(td, 135, 114) in
  let tp18 = mh_sb(td, 136, 118) in
  let tp19 = mh_sb(td, 137, 101) in
  let tp110 = mh_sb(td, 138, 114) in
  let tp111 = mh_sb(td, 139, 45) in
  let tp112 = mh_sb(td, 140, 115) in
  let tp113 = mh_sb(td, 141, 116) in
  let tp114 = mh_sb(td, 142, 111) in
  let tp115 = mh_sb(td, 143, 114) in
  let tp116 = mh_sb(td, 144, 97) in
  let tp117 = mh_sb(td, 145, 103) in
  let tp118 = mh_sb(td, 146, 101) in
  let tp119 = mh_sb(td, 147, 45) in
  let tp120 = mh_sb(td, 148, 103) in
  let tp121 = mh_sb(td, 149, 99) in
  let tp122 = mh_sb(td, 150, 47) in
  let tp123 = mh_sb(td, 151, 112) in
  let tp124 = mh_sb(td, 152, 111) in
  let tp125 = mh_sb(td, 153, 108) in
  let tp126 = mh_sb(td, 154, 105) in
  let tp127 = mh_sb(td, 155, 99) in
  let tp128 = mh_sb(td, 156, 121) in
  let tp129 = mh_sb(td, 157, 46) in
  let tp130 = mh_sb(td, 158, 121) in
  let tp131 = mh_sb(td, 159, 97) in
  let tp132 = mh_sb(td, 160, 109) in
  let tp133 = mh_sb(td, 161, 108) in
  let tp134 = mh_sb(td, 162, 0) in
  let tp1s = (tp10 + tp11 + tp12 + tp13 + tp14 + tp15 + tp16 + tp17 + tp18 + tp19 + tp110 + tp111 + tp112 + tp113 + tp114 + tp115 + tp116 + tp117 + tp118 + tp119 + tp120 + tp121 + tp122 + tp123 + tp124 + tp125 + tp126 + tp127 + tp128 + tp129 + tp130 + tp131 + tp132 + tp133 + tp134) & 0 in
  let tp20 = mh_sb(td, 256, 47) in
  let tp21 = mh_sb(td, 257, 118) in
  let tp22 = mh_sb(td, 258, 97) in
  let tp23 = mh_sb(td, 259, 114) in
  let tp24 = mh_sb(td, 260, 47) in
  let tp25 = mh_sb(td, 261, 108) in
  let tp26 = mh_sb(td, 262, 105) in
  let tp27 = mh_sb(td, 263, 98) in
  let tp28 = mh_sb(td, 264, 47) in
  let tp29 = mh_sb(td, 265, 115) in
  let tp210 = mh_sb(td, 266, 101) in
  let tp211 = mh_sb(td, 267, 114) in
  let tp212 = mh_sb(td, 268, 118) in
  let tp213 = mh_sb(td, 269, 101) in
  let tp214 = mh_sb(td, 270, 114) in
  let tp215 = mh_sb(td, 271, 45) in
  let tp216 = mh_sb(td, 272, 115) in
  let tp217 = mh_sb(td, 273, 116) in
  let tp218 = mh_sb(td, 274, 111) in
  let tp219 = mh_sb(td, 275, 114) in
  let tp220 = mh_sb(td, 276, 97) in
  let tp221 = mh_sb(td, 277, 103) in
  let tp222 = mh_sb(td, 278, 101) in
  let tp223 = mh_sb(td, 279, 45) in
  let tp224 = mh_sb(td, 280, 103) in
  let tp225 = mh_sb(td, 281, 99) in
  let tp226 = mh_sb(td, 282, 47) in
  let tp227 = mh_sb(td, 283, 116) in
  let tp228 = mh_sb(td, 284, 109) in
  let tp229 = mh_sb(td, 285, 112) in
  let tp230 = mh_sb(td, 286, 45) in
  let tp231 = mh_sb(td, 287, 97) in
  let tp232 = mh_sb(td, 288, 114) in
  let tp233 = mh_sb(td, 289, 116) in
  let tp234 = mh_sb(td, 290, 105) in
  let tp235 = mh_sb(td, 291, 102) in
  let tp236 = mh_sb(td, 292, 97) in
  let tp237 = mh_sb(td, 293, 99) in
  let tp238 = mh_sb(td, 294, 116) in
  let tp239 = mh_sb(td, 295, 45) in
  let tp240 = mh_sb(td, 296, 108) in
  let tp241 = mh_sb(td, 297, 101) in
  let tp242 = mh_sb(td, 298, 100) in
  let tp243 = mh_sb(td, 299, 103) in
  let tp244 = mh_sb(td, 300, 101) in
  let tp245 = mh_sb(td, 301, 114) in
  let tp246 = mh_sb(td, 302, 46) in
  let tp247 = mh_sb(td, 303, 106) in
  let tp248 = mh_sb(td, 304, 115) in
  let tp249 = mh_sb(td, 305, 111) in
  let tp250 = mh_sb(td, 306, 110) in
  let tp251 = mh_sb(td, 307, 0) in
  let tp2s = (tp20 + tp21 + tp22 + tp23 + tp24 + tp25 + tp26 + tp27 + tp28 + tp29 + tp210 + tp211 + tp212 + tp213 + tp214 + tp215 + tp216 + tp217 + tp218 + tp219 + tp220 + tp221 + tp222 + tp223 + tp224 + tp225 + tp226 + tp227 + tp228 + tp229 + tp230 + tp231 + tp232 + tp233 + tp234 + tp235 + tp236 + tp237 + tp238 + tp239 + tp240 + tp241 + tp242 + tp243 + tp244 + tp245 + tp246 + tp247 + tp248 + tp249 + tp250 + tp251) & 0 in
  let tp30 = mh_sb(td, 384, 47) in
  let tp31 = mh_sb(td, 385, 101) in
  let tp32 = mh_sb(td, 386, 116) in
  let tp33 = mh_sb(td, 387, 99) in
  let tp34 = mh_sb(td, 388, 47) in
  let tp35 = mh_sb(td, 389, 115) in
  let tp36 = mh_sb(td, 390, 121) in
  let tp37 = mh_sb(td, 391, 115) in
  let tp38 = mh_sb(td, 392, 116) in
  let tp39 = mh_sb(td, 393, 101) in
  let tp310 = mh_sb(td, 394, 109) in
  let tp311 = mh_sb(td, 395, 100) in
  let tp312 = mh_sb(td, 396, 47) in
  let tp313 = mh_sb(td, 397, 115) in
  let tp314 = mh_sb(td, 398, 121) in
  let tp315 = mh_sb(td, 399, 115) in
  let tp316 = mh_sb(td, 400, 116) in
  let tp317 = mh_sb(td, 401, 101) in
  let tp318 = mh_sb(td, 402, 109) in
  let tp319 = mh_sb(td, 403, 47) in
  let tp320 = mh_sb(td, 404, 115) in
  let tp321 = mh_sb(td, 405, 101) in
  let tp322 = mh_sb(td, 406, 114) in
  let tp323 = mh_sb(td, 407, 118) in
  let tp324 = mh_sb(td, 408, 101) in
  let tp325 = mh_sb(td, 409, 114) in
  let tp326 = mh_sb(td, 410, 45) in
  let tp327 = mh_sb(td, 411, 115) in
  let tp328 = mh_sb(td, 412, 116) in
  let tp329 = mh_sb(td, 413, 111) in
  let tp330 = mh_sb(td, 414, 114) in
  let tp331 = mh_sb(td, 415, 97) in
  let tp332 = mh_sb(td, 416, 103) in
  let tp333 = mh_sb(td, 417, 101) in
  let tp334 = mh_sb(td, 418, 45) in
  let tp335 = mh_sb(td, 419, 103) in
  let tp336 = mh_sb(td, 420, 99) in
  let tp337 = mh_sb(td, 421, 45) in
  let tp338 = mh_sb(td, 422, 116) in
  let tp339 = mh_sb(td, 423, 109) in
  let tp340 = mh_sb(td, 424, 112) in
  let tp341 = mh_sb(td, 425, 45) in
  let tp342 = mh_sb(td, 426, 97) in
  let tp343 = mh_sb(td, 427, 114) in
  let tp344 = mh_sb(td, 428, 116) in
  let tp345 = mh_sb(td, 429, 105) in
  let tp346 = mh_sb(td, 430, 102) in
  let tp347 = mh_sb(td, 431, 97) in
  let tp348 = mh_sb(td, 432, 99) in
  let tp349 = mh_sb(td, 433, 116) in
  let tp350 = mh_sb(td, 434, 46) in
  let tp351 = mh_sb(td, 435, 115) in
  let tp352 = mh_sb(td, 436, 101) in
  let tp353 = mh_sb(td, 437, 114) in
  let tp354 = mh_sb(td, 438, 118) in
  let tp355 = mh_sb(td, 439, 105) in
  let tp356 = mh_sb(td, 440, 99) in
  let tp357 = mh_sb(td, 441, 101) in
  let tp358 = mh_sb(td, 442, 0) in
  let tp3s = (tp30 + tp31 + tp32 + tp33 + tp34 + tp35 + tp36 + tp37 + tp38 + tp39 + tp310 + tp311 + tp312 + tp313 + tp314 + tp315 + tp316 + tp317 + tp318 + tp319 + tp320 + tp321 + tp322 + tp323 + tp324 + tp325 + tp326 + tp327 + tp328 + tp329 + tp330 + tp331 + tp332 + tp333 + tp334 + tp335 + tp336 + tp337 + tp338 + tp339 + tp340 + tp341 + tp342 + tp343 + tp344 + tp345 + tp346 + tp347 + tp348 + tp349 + tp350 + tp351 + tp352 + tp353 + tp354 + tp355 + tp356 + tp357 + tp358) & 0 in
  let tp40 = mh_sb(td, 512, 47) in
  let tp41 = mh_sb(td, 513, 101) in
  let tp42 = mh_sb(td, 514, 116) in
  let tp43 = mh_sb(td, 515, 99) in
  let tp44 = mh_sb(td, 516, 47) in
  let tp45 = mh_sb(td, 517, 115) in
  let tp46 = mh_sb(td, 518, 121) in
  let tp47 = mh_sb(td, 519, 115) in
  let tp48 = mh_sb(td, 520, 116) in
  let tp49 = mh_sb(td, 521, 101) in
  let tp410 = mh_sb(td, 522, 109) in
  let tp411 = mh_sb(td, 523, 100) in
  let tp412 = mh_sb(td, 524, 47) in
  let tp413 = mh_sb(td, 525, 115) in
  let tp414 = mh_sb(td, 526, 121) in
  let tp415 = mh_sb(td, 527, 115) in
  let tp416 = mh_sb(td, 528, 116) in
  let tp417 = mh_sb(td, 529, 101) in
  let tp418 = mh_sb(td, 530, 109) in
  let tp419 = mh_sb(td, 531, 47) in
  let tp420 = mh_sb(td, 532, 115) in
  let tp421 = mh_sb(td, 533, 101) in
  let tp422 = mh_sb(td, 534, 114) in
  let tp423 = mh_sb(td, 535, 118) in
  let tp424 = mh_sb(td, 536, 101) in
  let tp425 = mh_sb(td, 537, 114) in
  let tp426 = mh_sb(td, 538, 45) in
  let tp427 = mh_sb(td, 539, 115) in
  let tp428 = mh_sb(td, 540, 116) in
  let tp429 = mh_sb(td, 541, 111) in
  let tp430 = mh_sb(td, 542, 114) in
  let tp431 = mh_sb(td, 543, 97) in
  let tp432 = mh_sb(td, 544, 103) in
  let tp433 = mh_sb(td, 545, 101) in
  let tp434 = mh_sb(td, 546, 45) in
  let tp435 = mh_sb(td, 547, 103) in
  let tp436 = mh_sb(td, 548, 99) in
  let tp437 = mh_sb(td, 549, 45) in
  let tp438 = mh_sb(td, 550, 116) in
  let tp439 = mh_sb(td, 551, 109) in
  let tp440 = mh_sb(td, 552, 112) in
  let tp441 = mh_sb(td, 553, 45) in
  let tp442 = mh_sb(td, 554, 97) in
  let tp443 = mh_sb(td, 555, 114) in
  let tp444 = mh_sb(td, 556, 116) in
  let tp445 = mh_sb(td, 557, 105) in
  let tp446 = mh_sb(td, 558, 102) in
  let tp447 = mh_sb(td, 559, 97) in
  let tp448 = mh_sb(td, 560, 99) in
  let tp449 = mh_sb(td, 561, 116) in
  let tp450 = mh_sb(td, 562, 46) in
  let tp451 = mh_sb(td, 563, 116) in
  let tp452 = mh_sb(td, 564, 105) in
  let tp453 = mh_sb(td, 565, 109) in
  let tp454 = mh_sb(td, 566, 101) in
  let tp455 = mh_sb(td, 567, 114) in
  let tp456 = mh_sb(td, 568, 0) in
  let tp4s = (tp40 + tp41 + tp42 + tp43 + tp44 + tp45 + tp46 + tp47 + tp48 + tp49 + tp410 + tp411 + tp412 + tp413 + tp414 + tp415 + tp416 + tp417 + tp418 + tp419 + tp420 + tp421 + tp422 + tp423 + tp424 + tp425 + tp426 + tp427 + tp428 + tp429 + tp430 + tp431 + tp432 + tp433 + tp434 + tp435 + tp436 + tp437 + tp438 + tp439 + tp440 + tp441 + tp442 + tp443 + tp444 + tp445 + tp446 + tp447 + tp448 + tp449 + tp450 + tp451 + tp452 + tp453 + tp454 + tp455 + tp456) & 0 in
  let tk00 = mh_sb(td, 640, 115) in
  let tk01 = mh_sb(td, 641, 99) in
  let tk02 = mh_sb(td, 642, 104) in
  let tk03 = mh_sb(td, 643, 101) in
  let tk04 = mh_sb(td, 644, 109) in
  let tk05 = mh_sb(td, 645, 97) in
  let tk06 = mh_sb(td, 646, 0) in
  let tk0s = (tk00 + tk01 + tk02 + tk03 + tk04 + tk05 + tk06) & 0 in
  let tk10 = mh_sb(td, 672, 34) in
  let tk11 = mh_sb(td, 673, 114) in
  let tk12 = mh_sb(td, 674, 111) in
  let tk13 = mh_sb(td, 675, 119) in
  let tk14 = mh_sb(td, 676, 115) in
  let tk15 = mh_sb(td, 677, 34) in
  let tk16 = mh_sb(td, 678, 0) in
  let tk1s = (tk10 + tk11 + tk12 + tk13 + tk14 + tk15 + tk16) & 0 in
  let tk20 = mh_sb(td, 704, 34) in
  let tk21 = mh_sb(td, 705, 115) in
  let tk22 = mh_sb(td, 706, 117) in
  let tk23 = mh_sb(td, 707, 109) in
  let tk24 = mh_sb(td, 708, 109) in
  let tk25 = mh_sb(td, 709, 97) in
  let tk26 = mh_sb(td, 710, 114) in
  let tk27 = mh_sb(td, 711, 121) in
  let tk28 = mh_sb(td, 712, 34) in
  let tk29 = mh_sb(td, 713, 0) in
  let tk2s = (tk20 + tk21 + tk22 + tk23 + tk24 + tk25 + tk26 + tk27 + tk28 + tk29) & 0 in
  (tp0s + tp1s + tp2s + tp3s + tp4s + tk0s + tk1s + tk2s) & 0;

effect(mmap) fn tap_init_data_b(td:int) -> int =
  let to00 = mh_sb(td, 768, 84) in
  let to01 = mh_sb(td, 769, 77) in
  let to02 = mh_sb(td, 770, 80) in
  let to03 = mh_sb(td, 771, 95) in
  let to04 = mh_sb(td, 772, 65) in
  let to05 = mh_sb(td, 773, 82) in
  let to06 = mh_sb(td, 774, 84) in
  let to07 = mh_sb(td, 775, 73) in
  let to08 = mh_sb(td, 776, 70) in
  let to09 = mh_sb(td, 777, 65) in
  let to010 = mh_sb(td, 778, 67) in
  let to011 = mh_sb(td, 779, 84) in
  let to012 = mh_sb(td, 780, 95) in
  let to013 = mh_sb(td, 781, 80) in
  let to014 = mh_sb(td, 782, 82) in
  let to015 = mh_sb(td, 783, 69) in
  let to016 = mh_sb(td, 784, 70) in
  let to017 = mh_sb(td, 785, 76) in
  let to018 = mh_sb(td, 786, 73) in
  let to019 = mh_sb(td, 787, 71) in
  let to020 = mh_sb(td, 788, 72) in
  let to021 = mh_sb(td, 789, 84) in
  let to022 = mh_sb(td, 790, 32) in
  let to023 = mh_sb(td, 791, 111) in
  let to024 = mh_sb(td, 792, 107) in
  let to025 = mh_sb(td, 793, 61) in
  let to026 = mh_sb(td, 794, 0) in
  let to0s = (to00 + to01 + to02 + to03 + to04 + to05 + to06 + to07 + to08 + to09 + to010 + to011 + to012 + to013 + to014 + to015 + to016 + to017 + to018 + to019 + to020 + to021 + to022 + to023 + to024 + to025 + to026) & 0 in
  let to10 = mh_sb(td, 832, 32) in
  let to11 = mh_sb(td, 833, 112) in
  let to12 = mh_sb(td, 834, 97) in
  let to13 = mh_sb(td, 835, 116) in
  let to14 = mh_sb(td, 836, 104) in
  let to15 = mh_sb(td, 837, 115) in
  let to16 = mh_sb(td, 838, 95) in
  let to17 = mh_sb(td, 839, 111) in
  let to18 = mh_sb(td, 840, 107) in
  let to19 = mh_sb(td, 841, 61) in
  let to110 = mh_sb(td, 842, 0) in
  let to1s = (to10 + to11 + to12 + to13 + to14 + to15 + to16 + to17 + to18 + to19 + to110) & 0 in
  let to20 = mh_sb(td, 864, 47) in
  let to21 = mh_sb(td, 865, 53) in
  let to22 = mh_sb(td, 866, 32) in
  let to23 = mh_sb(td, 867, 115) in
  let to24 = mh_sb(td, 868, 99) in
  let to25 = mh_sb(td, 869, 104) in
  let to26 = mh_sb(td, 870, 101) in
  let to27 = mh_sb(td, 871, 109) in
  let to28 = mh_sb(td, 872, 97) in
  let to29 = mh_sb(td, 873, 61) in
  let to210 = mh_sb(td, 874, 0) in
  let to2s = (to20 + to21 + to22 + to23 + to24 + to25 + to26 + to27 + to28 + to29 + to210) & 0 in
  let to30 = mh_sb(td, 896, 32) in
  let to31 = mh_sb(td, 897, 104) in
  let to32 = mh_sb(td, 898, 97) in
  let to33 = mh_sb(td, 899, 115) in
  let to34 = mh_sb(td, 900, 95) in
  let to35 = mh_sb(td, 901, 114) in
  let to36 = mh_sb(td, 902, 111) in
  let to37 = mh_sb(td, 903, 119) in
  let to38 = mh_sb(td, 904, 115) in
  let to39 = mh_sb(td, 905, 61) in
  let to310 = mh_sb(td, 906, 0) in
  let to3s = (to30 + to31 + to32 + to33 + to34 + to35 + to36 + to37 + to38 + to39 + to310) & 0 in
  let to40 = mh_sb(td, 928, 32) in
  let to41 = mh_sb(td, 929, 104) in
  let to42 = mh_sb(td, 930, 97) in
  let to43 = mh_sb(td, 931, 115) in
  let to44 = mh_sb(td, 932, 95) in
  let to45 = mh_sb(td, 933, 115) in
  let to46 = mh_sb(td, 934, 117) in
  let to47 = mh_sb(td, 935, 109) in
  let to48 = mh_sb(td, 936, 109) in
  let to49 = mh_sb(td, 937, 97) in
  let to410 = mh_sb(td, 938, 114) in
  let to411 = mh_sb(td, 939, 121) in
  let to412 = mh_sb(td, 940, 61) in
  let to413 = mh_sb(td, 941, 0) in
  let to4s = (to40 + to41 + to42 + to43 + to44 + to45 + to46 + to47 + to48 + to49 + to410 + to411 + to412 + to413) & 0 in
  let to50 = mh_sb(td, 960, 32) in
  let to51 = mh_sb(td, 961, 108) in
  let to52 = mh_sb(td, 962, 101) in
  let to53 = mh_sb(td, 963, 100) in
  let to54 = mh_sb(td, 964, 103) in
  let to55 = mh_sb(td, 965, 101) in
  let to56 = mh_sb(td, 966, 114) in
  let to57 = mh_sb(td, 967, 95) in
  let to58 = mh_sb(td, 968, 98) in
  let to59 = mh_sb(td, 969, 121) in
  let to510 = mh_sb(td, 970, 116) in
  let to511 = mh_sb(td, 971, 101) in
  let to512 = mh_sb(td, 972, 115) in
  let to513 = mh_sb(td, 973, 61) in
  let to514 = mh_sb(td, 974, 0) in
  let to5s = (to50 + to51 + to52 + to53 + to54 + to55 + to56 + to57 + to58 + to59 + to510 + to511 + to512 + to513 + to514) & 0 in
  let to60 = mh_sb(td, 992, 116) in
  let to61 = mh_sb(td, 993, 114) in
  let to62 = mh_sb(td, 994, 117) in
  let to63 = mh_sb(td, 995, 101) in
  let to64 = mh_sb(td, 996, 0) in
  let to6s = (to60 + to61 + to62 + to63 + to64) & 0 in
  let to70 = mh_sb(td, 1008, 102) in
  let to71 = mh_sb(td, 1009, 97) in
  let to72 = mh_sb(td, 1010, 108) in
  let to73 = mh_sb(td, 1011, 115) in
  let to74 = mh_sb(td, 1012, 101) in
  let to75 = mh_sb(td, 1013, 0) in
  let to7s = (to70 + to71 + to72 + to73 + to74 + to75) & 0 in
  let to80 = mh_sb(td, 1024, 10) in
  let to81 = mh_sb(td, 1025, 0) in
  let to8s = (to80 + to81) & 0 in
  let ts00 = mh_sb(td, 1056, 84) in
  let ts01 = mh_sb(td, 1057, 77) in
  let ts02 = mh_sb(td, 1058, 80) in
  let ts03 = mh_sb(td, 1059, 95) in
  let ts04 = mh_sb(td, 1060, 65) in
  let ts05 = mh_sb(td, 1061, 82) in
  let ts06 = mh_sb(td, 1062, 84) in
  let ts07 = mh_sb(td, 1063, 73) in
  let ts08 = mh_sb(td, 1064, 70) in
  let ts09 = mh_sb(td, 1065, 65) in
  let ts010 = mh_sb(td, 1066, 67) in
  let ts011 = mh_sb(td, 1067, 84) in
  let ts012 = mh_sb(td, 1068, 95) in
  let ts013 = mh_sb(td, 1069, 80) in
  let ts014 = mh_sb(td, 1070, 82) in
  let ts015 = mh_sb(td, 1071, 69) in
  let ts016 = mh_sb(td, 1072, 70) in
  let ts017 = mh_sb(td, 1073, 76) in
  let ts018 = mh_sb(td, 1074, 73) in
  let ts019 = mh_sb(td, 1075, 71) in
  let ts020 = mh_sb(td, 1076, 72) in
  let ts021 = mh_sb(td, 1077, 84) in
  let ts022 = mh_sb(td, 1078, 95) in
  let ts023 = mh_sb(td, 1079, 83) in
  let ts024 = mh_sb(td, 1080, 69) in
  let ts025 = mh_sb(td, 1081, 76) in
  let ts026 = mh_sb(td, 1082, 70) in
  let ts027 = mh_sb(td, 1083, 84) in
  let ts028 = mh_sb(td, 1084, 69) in
  let ts029 = mh_sb(td, 1085, 83) in
  let ts030 = mh_sb(td, 1086, 84) in
  let ts031 = mh_sb(td, 1087, 61) in
  let ts032 = mh_sb(td, 1088, 80) in
  let ts033 = mh_sb(td, 1089, 65) in
  let ts034 = mh_sb(td, 1090, 83) in
  let ts035 = mh_sb(td, 1091, 83) in
  let ts036 = mh_sb(td, 1092, 32) in
  let ts037 = mh_sb(td, 1093, 111) in
  let ts038 = mh_sb(td, 1094, 107) in
  let ts039 = mh_sb(td, 1095, 61) in
  let ts040 = mh_sb(td, 1096, 53) in
  let ts041 = mh_sb(td, 1097, 47) in
  let ts042 = mh_sb(td, 1098, 53) in
  let ts043 = mh_sb(td, 1099, 10) in
  let ts044 = mh_sb(td, 1100, 0) in
  let ts0s = (ts00 + ts01 + ts02 + ts03 + ts04 + ts05 + ts06 + ts07 + ts08 + ts09 + ts010 + ts011 + ts012 + ts013 + ts014 + ts015 + ts016 + ts017 + ts018 + ts019 + ts020 + ts021 + ts022 + ts023 + ts024 + ts025 + ts026 + ts027 + ts028 + ts029 + ts030 + ts031 + ts032 + ts033 + ts034 + ts035 + ts036 + ts037 + ts038 + ts039 + ts040 + ts041 + ts042 + ts043 + ts044) & 0 in
  let ts10 = mh_sb(td, 1120, 84) in
  let ts11 = mh_sb(td, 1121, 77) in
  let ts12 = mh_sb(td, 1122, 80) in
  let ts13 = mh_sb(td, 1123, 95) in
  let ts14 = mh_sb(td, 1124, 65) in
  let ts15 = mh_sb(td, 1125, 82) in
  let ts16 = mh_sb(td, 1126, 84) in
  let ts17 = mh_sb(td, 1127, 73) in
  let ts18 = mh_sb(td, 1128, 70) in
  let ts19 = mh_sb(td, 1129, 65) in
  let ts110 = mh_sb(td, 1130, 67) in
  let ts111 = mh_sb(td, 1131, 84) in
  let ts112 = mh_sb(td, 1132, 95) in
  let ts113 = mh_sb(td, 1133, 80) in
  let ts114 = mh_sb(td, 1134, 82) in
  let ts115 = mh_sb(td, 1135, 69) in
  let ts116 = mh_sb(td, 1136, 70) in
  let ts117 = mh_sb(td, 1137, 76) in
  let ts118 = mh_sb(td, 1138, 73) in
  let ts119 = mh_sb(td, 1139, 71) in
  let ts120 = mh_sb(td, 1140, 72) in
  let ts121 = mh_sb(td, 1141, 84) in
  let ts122 = mh_sb(td, 1142, 95) in
  let ts123 = mh_sb(td, 1143, 83) in
  let ts124 = mh_sb(td, 1144, 69) in
  let ts125 = mh_sb(td, 1145, 76) in
  let ts126 = mh_sb(td, 1146, 70) in
  let ts127 = mh_sb(td, 1147, 84) in
  let ts128 = mh_sb(td, 1148, 69) in
  let ts129 = mh_sb(td, 1149, 83) in
  let ts130 = mh_sb(td, 1150, 84) in
  let ts131 = mh_sb(td, 1151, 61) in
  let ts132 = mh_sb(td, 1152, 70) in
  let ts133 = mh_sb(td, 1153, 65) in
  let ts134 = mh_sb(td, 1154, 73) in
  let ts135 = mh_sb(td, 1155, 76) in
  let ts136 = mh_sb(td, 1156, 10) in
  let ts137 = mh_sb(td, 1157, 0) in
  let ts1s = (ts10 + ts11 + ts12 + ts13 + ts14 + ts15 + ts16 + ts17 + ts18 + ts19 + ts110 + ts111 + ts112 + ts113 + ts114 + ts115 + ts116 + ts117 + ts118 + ts119 + ts120 + ts121 + ts122 + ts123 + ts124 + ts125 + ts126 + ts127 + ts128 + ts129 + ts130 + ts131 + ts132 + ts133 + ts134 + ts135 + ts136 + ts137) & 0 in
  (to0s + to1s + to2s + to3s + to4s + to5s + to6s + to7s + to8s + ts0s + ts1s) & 0;

effect(mmap) fn tap_init_data_c(td:int) -> int =
  let tj00 = mh_sb(td, 1216, 123) in
  let tj01 = mh_sb(td, 1217, 34) in
  let tj02 = mh_sb(td, 1218, 115) in
  let tj03 = mh_sb(td, 1219, 99) in
  let tj04 = mh_sb(td, 1220, 104) in
  let tj05 = mh_sb(td, 1221, 101) in
  let tj06 = mh_sb(td, 1222, 109) in
  let tj07 = mh_sb(td, 1223, 97) in
  let tj08 = mh_sb(td, 1224, 34) in
  let tj09 = mh_sb(td, 1225, 58) in
  let tj010 = mh_sb(td, 1226, 49) in
  let tj011 = mh_sb(td, 1227, 44) in
  let tj012 = mh_sb(td, 1228, 34) in
  let tj013 = mh_sb(td, 1229, 114) in
  let tj014 = mh_sb(td, 1230, 111) in
  let tj015 = mh_sb(td, 1231, 119) in
  let tj016 = mh_sb(td, 1232, 115) in
  let tj017 = mh_sb(td, 1233, 34) in
  let tj018 = mh_sb(td, 1234, 58) in
  let tj019 = mh_sb(td, 1235, 91) in
  let tj020 = mh_sb(td, 1236, 93) in
  let tj021 = mh_sb(td, 1237, 44) in
  let tj022 = mh_sb(td, 1238, 34) in
  let tj023 = mh_sb(td, 1239, 115) in
  let tj024 = mh_sb(td, 1240, 117) in
  let tj025 = mh_sb(td, 1241, 109) in
  let tj026 = mh_sb(td, 1242, 109) in
  let tj027 = mh_sb(td, 1243, 97) in
  let tj028 = mh_sb(td, 1244, 114) in
  let tj029 = mh_sb(td, 1245, 121) in
  let tj030 = mh_sb(td, 1246, 34) in
  let tj031 = mh_sb(td, 1247, 58) in
  let tj032 = mh_sb(td, 1248, 123) in
  let tj033 = mh_sb(td, 1249, 34) in
  let tj034 = mh_sb(td, 1250, 97) in
  let tj035 = mh_sb(td, 1251, 34) in
  let tj036 = mh_sb(td, 1252, 58) in
  let tj037 = mh_sb(td, 1253, 48) in
  let tj038 = mh_sb(td, 1254, 44) in
  let tj039 = mh_sb(td, 1255, 34) in
  let tj040 = mh_sb(td, 1256, 98) in
  let tj041 = mh_sb(td, 1257, 34) in
  let tj042 = mh_sb(td, 1258, 58) in
  let tj043 = mh_sb(td, 1259, 48) in
  let tj044 = mh_sb(td, 1260, 44) in
  let tj045 = mh_sb(td, 1261, 34) in
  let tj046 = mh_sb(td, 1262, 99) in
  let tj047 = mh_sb(td, 1263, 34) in
  let tj048 = mh_sb(td, 1264, 58) in
  let tj049 = mh_sb(td, 1265, 48) in
  let tj050 = mh_sb(td, 1266, 125) in
  let tj051 = mh_sb(td, 1267, 125) in
  let tj052 = mh_sb(td, 1268, 0) in
  let tj0s = (tj00 + tj01 + tj02 + tj03 + tj04 + tj05 + tj06 + tj07 + tj08 + tj09 + tj010 + tj011 + tj012 + tj013 + tj014 + tj015 + tj016 + tj017 + tj018 + tj019 + tj020 + tj021 + tj022 + tj023 + tj024 + tj025 + tj026 + tj027 + tj028 + tj029 + tj030 + tj031 + tj032 + tj033 + tj034 + tj035 + tj036 + tj037 + tj038 + tj039 + tj040 + tj041 + tj042 + tj043 + tj044 + tj045 + tj046 + tj047 + tj048 + tj049 + tj050 + tj051 + tj052) & 0 in
  let tj10 = mh_sb(td, 1312, 123) in
  let tj11 = mh_sb(td, 1313, 34) in
  let tj12 = mh_sb(td, 1314, 115) in
  let tj13 = mh_sb(td, 1315, 99) in
  let tj14 = mh_sb(td, 1316, 104) in
  let tj15 = mh_sb(td, 1317, 101) in
  let tj16 = mh_sb(td, 1318, 109) in
  let tj17 = mh_sb(td, 1319, 97) in
  let tj18 = mh_sb(td, 1320, 34) in
  let tj19 = mh_sb(td, 1321, 58) in
  let tj110 = mh_sb(td, 1322, 50) in
  let tj111 = mh_sb(td, 1323, 44) in
  let tj112 = mh_sb(td, 1324, 34) in
  let tj113 = mh_sb(td, 1325, 114) in
  let tj114 = mh_sb(td, 1326, 111) in
  let tj115 = mh_sb(td, 1327, 119) in
  let tj116 = mh_sb(td, 1328, 115) in
  let tj117 = mh_sb(td, 1329, 34) in
  let tj118 = mh_sb(td, 1330, 58) in
  let tj119 = mh_sb(td, 1331, 91) in
  let tj120 = mh_sb(td, 1332, 93) in
  let tj121 = mh_sb(td, 1333, 125) in
  let tj122 = mh_sb(td, 1334, 0) in
  let tj1s = (tj10 + tj11 + tj12 + tj13 + tj14 + tj15 + tj16 + tj17 + tj18 + tj19 + tj110 + tj111 + tj112 + tj113 + tj114 + tj115 + tj116 + tj117 + tj118 + tj119 + tj120 + tj121 + tj122) & 0 in
  let tt00 = mh_sb(td, 1376, 46) in
  let tt01 = mh_sb(td, 1377, 46) in
  let tt02 = mh_sb(td, 1378, 47) in
  let tt03 = mh_sb(td, 1379, 98) in
  let tt04 = mh_sb(td, 1380, 97) in
  let tt05 = mh_sb(td, 1381, 100) in
  let tt06 = mh_sb(td, 1382, 0) in
  let tt0s = (tt00 + tt01 + tt02 + tt03 + tt04 + tt05 + tt06) & 0 in
  let tt10 = mh_sb(td, 1392, 47) in
  let tt11 = mh_sb(td, 1393, 116) in
  let tt12 = mh_sb(td, 1394, 109) in
  let tt13 = mh_sb(td, 1395, 112) in
  let tt14 = mh_sb(td, 1396, 47) in
  let tt15 = mh_sb(td, 1397, 116) in
  let tt16 = mh_sb(td, 1398, 97) in
  let tt17 = mh_sb(td, 1399, 112) in
  let tt18 = mh_sb(td, 1400, 45) in
  let tt19 = mh_sb(td, 1401, 111) in
  let tt110 = mh_sb(td, 1402, 107) in
  let tt111 = mh_sb(td, 1403, 0) in
  let tt1s = (tt10 + tt11 + tt12 + tt13 + tt14 + tt15 + tt16 + tt17 + tt18 + tt19 + tt110 + tt111) & 0 in
  let tt20 = mh_sb(td, 1408, 97) in
  let tt21 = mh_sb(td, 1409, 46) in
  let tt22 = mh_sb(td, 1410, 46) in
  let tt23 = mh_sb(td, 1411, 98) in
  let tt24 = mh_sb(td, 1412, 0) in
  let tt2s = (tt20 + tt21 + tt22 + tt23 + tt24) & 0 in
  let tt30 = mh_sb(td, 1424, 47) in
  let tt31 = mh_sb(td, 1425, 97) in
  let tt32 = mh_sb(td, 1426, 47) in
  let tt33 = mh_sb(td, 1427, 46) in
  let tt34 = mh_sb(td, 1428, 46) in
  let tt35 = mh_sb(td, 1429, 47) in
  let tt36 = mh_sb(td, 1430, 98) in
  let tt37 = mh_sb(td, 1431, 0) in
  let tt3s = (tt30 + tt31 + tt32 + tt33 + tt34 + tt35 + tt36 + tt37) & 0 in
  let tt40 = mh_sb(td, 1440, 45) in
  let tt41 = mh_sb(td, 1441, 45) in
  let tt42 = mh_sb(td, 1442, 116) in
  let tt43 = mh_sb(td, 1443, 109) in
  let tt44 = mh_sb(td, 1444, 112) in
  let tt45 = mh_sb(td, 1445, 45) in
  let tt46 = mh_sb(td, 1446, 97) in
  let tt47 = mh_sb(td, 1447, 114) in
  let tt48 = mh_sb(td, 1448, 116) in
  let tt49 = mh_sb(td, 1449, 105) in
  let tt410 = mh_sb(td, 1450, 102) in
  let tt411 = mh_sb(td, 1451, 97) in
  let tt412 = mh_sb(td, 1452, 99) in
  let tt413 = mh_sb(td, 1453, 116) in
  let tt414 = mh_sb(td, 1454, 45) in
  let tt415 = mh_sb(td, 1455, 112) in
  let tt416 = mh_sb(td, 1456, 114) in
  let tt417 = mh_sb(td, 1457, 101) in
  let tt418 = mh_sb(td, 1458, 102) in
  let tt419 = mh_sb(td, 1459, 108) in
  let tt420 = mh_sb(td, 1460, 105) in
  let tt421 = mh_sb(td, 1461, 103) in
  let tt422 = mh_sb(td, 1462, 104) in
  let tt423 = mh_sb(td, 1463, 116) in
  let tt424 = mh_sb(td, 1464, 45) in
  let tt425 = mh_sb(td, 1465, 102) in
  let tt426 = mh_sb(td, 1466, 111) in
  let tt427 = mh_sb(td, 1467, 111) in
  let tt428 = mh_sb(td, 1468, 0) in
  let tt4s = (tt40 + tt41 + tt42 + tt43 + tt44 + tt45 + tt46 + tt47 + tt48 + tt49 + tt410 + tt411 + tt412 + tt413 + tt414 + tt415 + tt416 + tt417 + tt418 + tt419 + tt420 + tt421 + tt422 + tt423 + tt424 + tt425 + tt426 + tt427 + tt428) & 0 in
  let tt50 = mh_sb(td, 1488, 45) in
  let tt51 = mh_sb(td, 1489, 45) in
  let tt52 = mh_sb(td, 1490, 100) in
  let tt53 = mh_sb(td, 1491, 111) in
  let tt54 = mh_sb(td, 1492, 99) in
  let tt55 = mh_sb(td, 1493, 107) in
  let tt56 = mh_sb(td, 1494, 101) in
  let tt57 = mh_sb(td, 1495, 114) in
  let tt58 = mh_sb(td, 1496, 45) in
  let tt59 = mh_sb(td, 1497, 101) in
  let tt510 = mh_sb(td, 1498, 109) in
  let tt511 = mh_sb(td, 1499, 101) in
  let tt512 = mh_sb(td, 1500, 114) in
  let tt513 = mh_sb(td, 1501, 103) in
  let tt514 = mh_sb(td, 1502, 101) in
  let tt515 = mh_sb(td, 1503, 110) in
  let tt516 = mh_sb(td, 1504, 99) in
  let tt517 = mh_sb(td, 1505, 121) in
  let tt518 = mh_sb(td, 1506, 45) in
  let tt519 = mh_sb(td, 1507, 112) in
  let tt520 = mh_sb(td, 1508, 114) in
  let tt521 = mh_sb(td, 1509, 101) in
  let tt522 = mh_sb(td, 1510, 102) in
  let tt523 = mh_sb(td, 1511, 108) in
  let tt524 = mh_sb(td, 1512, 105) in
  let tt525 = mh_sb(td, 1513, 103) in
  let tt526 = mh_sb(td, 1514, 104) in
  let tt527 = mh_sb(td, 1515, 116) in
  let tt528 = mh_sb(td, 1516, 0) in
  let tt5s = (tt50 + tt51 + tt52 + tt53 + tt54 + tt55 + tt56 + tt57 + tt58 + tt59 + tt510 + tt511 + tt512 + tt513 + tt514 + tt515 + tt516 + tt517 + tt518 + tt519 + tt520 + tt521 + tt522 + tt523 + tt524 + tt525 + tt526 + tt527 + tt528) & 0 in
  (tj0s + tj1s + tt0s + tt1s + tt2s + tt3s + tt4s + tt5s) & 0;

effect(mmap) fn tap_init_data(td:int) -> int =
  let a = tap_init_data_a(td) in
  let b = tap_init_data_b(td) in
  let c = tap_init_data_c(td) in
  (a + b + c) & 0;

effect(mmap, write) fn tap_err64(tb:int) -> int =
  let l = mh_cstr_len(tb, 256, 120) in
  let w = sys_write(2, tb + 256, l) in
  64 + (w & 0);

effect(mmap) fn tap_is_prefix_step(tb:int, i:int) -> int =
  let st = mh_rd64(tb, 3584) in
  st != 0 ? tb : (
    let c = mh_gb(tb, 384 + i) in
    c == 0 ? tb + (mh_wr64(tb, 3584, 1) & 0) : (
      let a = mh_gb(tb, 512 + i) in
      a != c ? tb + (mh_wr64(tb, 3584, -1) & 0) : tb
    )
  );

effect(mmap) fn tap_is_prefix(tb:int) -> int =
  let z = mh_wr64(tb, 3584, 0) in
  let r = iterate(tap_is_prefix_step, 26, tb + (z & 0)) in
  let st = mh_rd64(tb, 3584) in
  (st == 1 ? 1 : 0) + (r & 0);

effect(mmap) fn tap_has_dotdot_step(tb:int, i:int) -> int =
  let base = mh_rd64(tb, 3592) in
  let found = mh_rd64(tb, 3600) in
  let done = mh_rd64(tb, 3608) in
  (found != 0 || done != 0) ? tb : (
    let c0 = mh_gb(tb, base + i) in
    c0 == 0 ? tb + (mh_wr64(tb, 3608, 1) & 0) : (
      c0 == 46 ? (
        let c1 = mh_gb(tb, base + i + 1) in
        c1 == 46 ? (
          let prev_ok = i == 0 ? 1 : (mh_gb(tb, base + i - 1) == 47 ? 1 : 0) in
          let c2 = mh_gb(tb, base + i + 2) in
          let next_ok = (c2 == 0 || c2 == 47) ? 1 : 0 in
          (prev_ok == 1 && next_ok == 1) ? tb + (mh_wr64(tb, 3600, 1) & 0) : tb
        ) : tb
      ) : tb
    )
  );

effect(mmap) fn tap_has_dotdot(tb:int, off:int) -> int =
  let z0 = mh_wr64(tb, 3592, off) in
  let z1 = mh_wr64(tb, 3600, 0) in
  let z2 = mh_wr64(tb, 3608, 0) in
  let r = iterate(tap_has_dotdot_step, 240, tb + ((z0 + z1 + z2) & 0)) in
  let found = mh_rd64(tb, 3600) in
  (found == 1 ? 1 : 0) + (r & 0);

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
  let z0 = mh_wr64(td, 4096, 0) in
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
  let out_len = mh_rd64(td, 4096) in
  let w = sys_write(1, td + 5120, out_len) in
  (ok == 1 ? 0 : 2) + ((init + j0 + j1 + j2 + j3 + j4 + z0 + o0 + o1 + o2 + o3 + o4 + o5 + o6 + o7 + o8 + o9 + oa + ob + oc + w) & 0);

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
effect(mmap) fn vtp_s_cli1(b:int) -> int =
  mh_wr64(b,0,7886978816717237549) + mh_wr64(b,8,7596559257364868464) + mh_sb(b,16,103) + mh_sb(b,17,104) + mh_sb(b,18,116) + mh_sb(b,19,0);
effect(mmap) fn vtp_s_cli2(b:int) -> int =
  mh_wr64(b,64,7886978816717237549) + mh_wr64(b,72,7596559257364868464) + mh_wr64(b,80,7380385434711648359) + mh_sb(b,88,116) + mh_sb(b,89,101) + mh_sb(b,90,115) + mh_sb(b,91,116) + mh_sb(b,92,0);
effect(mmap) fn vtp_s_cli3(b:int) -> int =
  mh_wr64(b,128,8462876649416043821) + mh_sb(b,136,110) + mh_sb(b,137,0);
effect(mmap) fn vtp_s_cli4(b:int) -> int =
  mh_wr64(b,192,3272818841408974125) + mh_sb(b,200,114) + mh_sb(b,201,111) + mh_sb(b,202,111) + mh_sb(b,203,116) + mh_sb(b,204,0);
effect(mmap) fn vtp_s_err(b:int) -> int =
  mh_wr64(b,1280,8533873931052012101) + mh_wr64(b,1288,8515512087574309985) + mh_wr64(b,1296,8083240521602789985) + mh_wr64(b,1304,8388068008465425778) + mh_wr64(b,1312,7954884667833999648) + mh_sb(b,1320,116) + mh_sb(b,1321,115) + mh_sb(b,1322,10) + mh_sb(b,1323,0);
effect(mmap) fn vtp_s_lbl1(b:int) -> int =
  mh_wr64(b,1536,6868074456511824214) + mh_wr64(b,1544,5208212086022558288) + mh_sb(b,1552,84) + mh_sb(b,1553,32) + mh_sb(b,1554,111) + mh_sb(b,1555,107) + mh_sb(b,1556,61) + mh_sb(b,1557,0);
effect(mmap) fn vtp_s_true(b:int) -> int =
  mh_sb(b,1600,116) + mh_sb(b,1601,114) + mh_sb(b,1602,117) + mh_sb(b,1603,101) + mh_sb(b,1604,0);
effect(mmap) fn vtp_s_false(b:int) -> int =
  mh_sb(b,1616,102) + mh_sb(b,1617,97) + mh_sb(b,1618,108) + mh_sb(b,1619,115) + mh_sb(b,1620,101) + mh_sb(b,1621,0);
effect(mmap) fn vtp_s_lbl2(b:int) -> int =
  mh_wr64(b,1632,8025259953463848992) + mh_sb(b,1640,107) + mh_sb(b,1641,61) + mh_sb(b,1642,0);
effect(mmap) fn vtp_s_lbl3(b:int) -> int =
  mh_sb(b,1664,47) + mh_sb(b,1665,56) + mh_sb(b,1666,0);
effect(mmap) fn vtp_s_lbl4(b:int) -> int =
  mh_wr64(b,1680,6879639210227101728) + mh_sb(b,1688,98) + mh_sb(b,1689,121) + mh_sb(b,1690,116) + mh_sb(b,1691,101) + mh_sb(b,1692,115) + mh_sb(b,1693,61) + mh_sb(b,1694,0);
effect(mmap) fn vtp_s_lbl5(b:int) -> int =
  mh_wr64(b,1712,8241998945394452512) + mh_sb(b,1720,95) + mh_sb(b,1721,116) + mh_sb(b,1722,109) + mh_sb(b,1723,112) + mh_sb(b,1724,61) + mh_sb(b,1725,0);
effect(mmap) fn vtp_s_nl(b:int) -> int =
  mh_sb(b,1744,10) + mh_sb(b,1745,0);
effect(mmap) fn vtp_s_st_ok(b:int) -> int =
  mh_wr64(b,1800,6868074456511824214) + mh_wr64(b,1808,5208212086022558288) + mh_wr64(b,1816,4995695180055273300) + mh_wr64(b,1824,2329296972264854611) + mh_wr64(b,1832,2873226640059247);
effect(mmap) fn vtp_s_st_fail(b:int) -> int =
  mh_wr64(b,1856,6868074456511824214) + mh_wr64(b,1864,5208212086022558288) + mh_wr64(b,1872,4995695180055273300) + mh_wr64(b,1880,742048583309415507) + mh_sb(b,1888,0);
effect(mmap) fn vtp_s_p0(b:int) -> int =
  mh_wr64(b,2048,8243121340625743663) + mh_wr64(b,2056,8245937480771200374) + mh_wr64(b,2064,7074982834416740193) + mh_wr64(b,2072,8371473045271834217) + mh_wr64(b,2080,8750545080448544877) + mh_sb(b,2088,0);
effect(mmap) fn vtp_s_p1(b:int) -> int =
  mh_wr64(b,2176,8243121340625743663) + mh_wr64(b,2184,8245937480771200374) + mh_wr64(b,2192,7074982834416740193) + mh_wr64(b,2200,8316866959936286313) + mh_wr64(b,2208,6873451115718074736) + mh_wr64(b,2216,7235440043180321893) + mh_sb(b,2224,103) + mh_sb(b,2225,101) + mh_sb(b,2226,46) + mh_sb(b,2227,112) + mh_sb(b,2228,121) + mh_sb(b,2229,0);
effect(mmap) fn vtp_s_p2(b:int) -> int =
  mh_wr64(b,2304,8243121340625743663) + mh_wr64(b,2312,8245937480771200374) + mh_wr64(b,2320,8083789150947731297) + mh_wr64(b,2328,7023696192754773103) + mh_sb(b,2336,109) + mh_sb(b,2337,108) + mh_sb(b,2338,0);
effect(mmap) fn vtp_s_p3(b:int) -> int =
  mh_wr64(b,2432,8101259051840665135) + mh_sb(b,2440,0);
effect(mmap) fn vtp_s_p4(b:int) -> int =
  mh_wr64(b,2560,7165064483208001071) + mh_wr64(b,2568,8243124926671957867) + mh_wr64(b,2576,7306916064555987757) + mh_wr64(b,2584,3274787039247296301) + mh_wr64(b,2592,7738151095178915188) + mh_sb(b,2600,0);
effect(mmap) fn vtp_s_p5(b:int) -> int =
  mh_wr64(b,2688,7453294859359712815) + mh_wr64(b,2696,8243121340608966447) + mh_wr64(b,2704,8245937480771200374) + mh_wr64(b,2712,7002925240378812257) + mh_wr64(b,2720,8030879308285830261) + mh_sb(b,2728,110) + mh_sb(b,2729,108) + mh_sb(b,2730,0);
effect(mmap) fn vtp_s_p6(b:int) -> int =
  mh_wr64(b,2816,7453294859359712815) + mh_wr64(b,2824,8243121340608966447) + mh_wr64(b,2832,8245937480771200374) + mh_wr64(b,2840,8516134715175298913) + mh_wr64(b,2848,7434722175261438561) + mh_sb(b,2856,99) + mh_sb(b,2857,46) + mh_sb(b,2858,108) + mh_sb(b,2859,111) + mh_sb(b,2860,103) + mh_sb(b,2861,0);
effect(mmap) fn vtp_s_p7(b:int) -> int =
  mh_wr64(b,2944,7091318039309809199) + mh_wr64(b,2952,3274791438451569455) + mh_wr64(b,2960,3271134372583928947) + mh_wr64(b,2968,8534149106248934247) + mh_wr64(b,2976,8318255590345896549) + mh_wr64(b,2984,8241998739236285557) + mh_sb(b,2992,45) + mh_sb(b,2993,116) + mh_sb(b,2994,109) + mh_sb(b,2995,112) + mh_sb(b,2996,0);
effect(mmap) fn vtp_s_fx1(b:int) -> int =
  mh_wr64(b,3200,8241998737840087072) + mh_sb(b,3208,47) + mh_sb(b,3209,116) + mh_sb(b,3210,109) + mh_sb(b,3211,112) + mh_sb(b,3212,10) + mh_sb(b,3213,0);
effect(mmap) fn vtp_s_fx2(b:int) -> int =
  mh_wr64(b,3264,7310575213315518069) + mh_wr64(b,3272,749134047462046308) + mh_sb(b,3280,0);
effect(mmap) fn vtp_s_fx3(b:int) -> int =
  mh_wr64(b,3328,33889351140996143);
effect(mmap) fn vtp_s_fx4(b:int) -> int =
  mh_wr64(b,3392,7521984940216380975) + mh_wr64(b,3400,8316298228843968047) + mh_wr64(b,3408,3978993137953433971) + mh_sb(b,3416,54) + mh_sb(b,3417,53) + mh_sb(b,3418,52) + mh_sb(b,3419,51) + mh_sb(b,3420,50) + mh_sb(b,3421,49) + mh_sb(b,3422,0);
effect(mmap) fn vtp_s_fx5(b:int) -> int =
  mh_wr64(b,3456,7886978816717237549) + mh_wr64(b,3464,7596559257364868464) + mh_wr64(b,3472,8247349193571854439) + mh_sb(b,3480,97) + mh_sb(b,3481,0);
effect(mmap) fn vtp_s_fx6(b:int) -> int =
  mh_wr64(b,3520,3420596270923609135) + mh_wr64(b,3528,8534995789212315759) + mh_wr64(b,3536,7021797314963272293) + mh_wr64(b,3544,7593684025679373671) + mh_wr64(b,3552,7886978816717238126) + mh_wr64(b,3560,34181816720502128);

effect(mmap) fn vtp_init_cli(b:int) -> int =
  vtp_s_cli1(b) + vtp_s_cli2(b) + vtp_s_cli3(b) + vtp_s_cli4(b) + vtp_s_err(b);

effect(mmap) fn vtp_init_all(b:int) -> int =
  vtp_s_lbl1(b) + vtp_s_true(b) + vtp_s_false(b) + vtp_s_lbl2(b) +
  vtp_s_lbl3(b) + vtp_s_lbl4(b) + vtp_s_lbl5(b) + vtp_s_nl(b) +
  vtp_s_st_ok(b) + vtp_s_st_fail(b) +
  vtp_s_p0(b) + vtp_s_p1(b) + vtp_s_p2(b) + vtp_s_p3(b) +
  vtp_s_p4(b) + vtp_s_p5(b) + vtp_s_p6(b) + vtp_s_p7(b);

effect(io, mmap) fn vtp_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 1280) in 64 + (w & 0);

effect(mmap) fn vtp_is_prefix(b:int) -> int =
  mh_gb(b, 512) == 45 && mh_gb(b, 513) == 45 && mh_gb(b, 514) == 118 &&
  mh_gb(b, 515) == 97 && mh_gb(b, 516) == 114 && mh_gb(b, 517) == 45 &&
  mh_gb(b, 518) == 116 && mh_gb(b, 519) == 109 && mh_gb(b, 520) == 112 &&
  mh_gb(b, 521) == 45 && mh_gb(b, 522) == 112 && mh_gb(b, 523) == 114 &&
  mh_gb(b, 524) == 101 && mh_gb(b, 525) == 102 && mh_gb(b, 526) == 108 &&
  mh_gb(b, 527) == 105 && mh_gb(b, 528) == 103 && mh_gb(b, 529) == 104 &&
  mh_gb(b, 530) == 116 ? 1 : 0;

effect(mmap) fn vtp_cp_step(b:int, i:int) -> int =
  let src = mh_rd64(b, 3000) in
  let dst = mh_rd64(b, 3008) in
  let pos = mh_rd64(b, 3016) in
  let done = mh_rd64(b, 3024) in
  let r = done != 0 ? 0 : (
    let c = mh_gb(b, src + i) in
    c == 0 || pos >= 240 ? mh_wr64(b, 3024, 1) : (
      let s1 = mh_sb(b, dst + pos, c) in
      let s2 = mh_wr64(b, 3016, pos + 1) in
      (s1 + s2) & 0
    )
  ) in
  b + (r & 0);

effect(mmap) fn vtp_join_path(b:int, root_off:int, rel_off:int, dst_off:int) -> int =
  let r0 = mh_gb(b, root_off) in
  let p0 = mh_wr64(b, 3000, root_off) + mh_wr64(b, 3008, dst_off) + mh_wr64(b, 3016, 0) + mh_wr64(b, 3024, r0 == 0 ? 1 : 0) in
  let c1 = r0 == 0 ? 0 : iterate(vtp_cp_step, 120, b) in
  let p1 = mh_wr64(b, 3000, rel_off) + mh_wr64(b, 3024, 0) in
  let c2 = iterate(vtp_cp_step, 120, b) in
  let end_pos = mh_rd64(b, 3016) in
  let z = mh_sb(b, dst_off + end_pos, 0) in
  end_pos + ((p0 + c1 + p1 + c2 + z) & 0);

effect(mmap) fn vtp_scan_step(b:int, i:int) -> int =
  let n = mh_rd64(b, 3032) in
  let found = mh_rd64(b, 3040) in
  let r = found != 0 || i + 7 > n ? 0 : (
    let o = 32768 + i in
    let c0 = mh_gb(b, o) in
    let c1 = mh_gb(b, o + 1) in
    let c2 = mh_gb(b, o + 2) in
    let c3 = mh_gb(b, o + 3) in
    let c4 = mh_gb(b, o + 4) in
    let c5 = mh_gb(b, o + 5) in
    let c6 = mh_gb(b, o + 6) in
    (c0 == 118 && c1 == 97 && c2 == 114 && (c3 == 95 || c3 == 45 || c3 == 47) && c4 == 116 && c5 == 109 && c6 == 112) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

effect(mmap) fn vtp_has_var_tmp(b:int, off:int, len:int) -> int =
  let q = mh_wr64(b, 3032, len) + mh_wr64(b, 3040, 0) in
  let st = off == 32768 ? 0 : (
    mh_wr64(b, 3000, off) + mh_wr64(b, 3008, 32768) + mh_wr64(b, 3016, 0) + mh_wr64(b, 3024, 0) +
    iterate(vtp_cp_step, 120, b)
  ) in
  let r = iterate(vtp_scan_step, 65536, b) in
  mh_rd64(b, 3040) + ((q + st + r) & 0);

effect(io, mmap) fn vtp_check_one(b:int, root_off:int, idx:int) -> int =
  let rel_off = 2048 + idx * 128 in
  let jl = vtp_join_path(b, root_off, rel_off, 4096) in
  let fd = sys_openat(-100, b + 4096, 131072, 0) in
  fd < 0 ? ((jl & 0) + 0) : (
    let cl = sys_close(fd) in
    1 + ((jl + cl) & 0)
  );

effect(io, mmap) fn vtp_read_policy(b:int, root_off:int) -> int =
  let jl = vtp_join_path(b, root_off, 2048 + 2 * 128, 4096) in
  let fd = sys_openat(-100, b + 4096, 131072, 0) in
  fd < 0 ? ((jl & 0) + 0) : (
    let n = sys_read(fd, b + 32768, 65536) in
    let cl = sys_close(fd) in
    (n > 0 ? n : 0) + ((jl + cl) & 0)
  );

effect(mmap) fn vtp_dig_step(b:int, i:int) -> int =
  let v = mh_rd64(b, 3056) in
  let r = v <= 0 ? 0 : (
    let d = v % 10 in
    let s1 = mh_sb(b, 3600 + i, 48 + d) in
    let s2 = mh_wr64(b, 3056, v / 10) in
    let s3 = mh_wr64(b, 3048, i + 1) in
    (s1 + s2 + s3) & 0
  ) in
  b + (r & 0);

effect(mmap) fn vtp_rev_step(b:int, i:int) -> int =
  let n = mh_rd64(b, 3064) in
  let j = n - 1 - i in
  let r = i >= j ? 0 : (
    let a = mh_gb(b, 3600 + i) in
    let c = mh_gb(b, 3600 + j) in
    (mh_sb(b, 3600 + i, c) + mh_sb(b, 3600 + j, a)) & 0
  ) in
  b + (r & 0);

effect(io, mmap) fn vtp_wint(b:int, val:int) -> int =
  let q = val <= 0 ? (mh_sb(b, 3600, 48) + mh_sb(b, 3601, 0) + mh_wr64(b, 3048, 1)) : (
    let s1 = mh_wr64(b, 3056, val) + mh_wr64(b, 3048, 0) in
    let r = iterate(vtp_dig_step, 20, b) in
    let n = mh_rd64(b, 3048) in
    let z = mh_sb(b, 3600 + n, 0) in
    (s1 + r + z) & 0
  ) in
  let n2 = mh_rd64(b, 3048) in
  let rev = n2 <= 1 ? 0 : (
    mh_wr64(b, 3064, n2) + iterate(vtp_rev_step, 20, b)
  ) in
  let w = sys_write(1, b + 3600, n2) in
  (q + rev + w) & 0;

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

effect(io, mmap) fn vtp_selftest(b:int) -> int =
  let init = vtp_init_all(b) + vtp_s_fx1(b) + vtp_s_fx2(b) + vtp_s_fx3(b) + vtp_s_fx4(b) + vtp_s_fx5(b) + vtp_s_fx6(b) in
  let t1 = (mh_cstr_eq(b, 0, 0, 64) == 1 && mh_cstr_eq(b, 3456, 0, 64) == 0) ? 1 : 0 in
  let cp1 = vtp_join_path(b, 3456, 3328, 512) in
  let z1 = mh_sb(b, 512 + 25, 0) in
  let t2a = vtp_is_prefix(b) in
  let z2 = mh_sb(b, 512, 65) in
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

effect(io, mmap) fn vtp_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? vtp_selftest(b) : vtp_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? vtp_err64(b) : (
      let empty = mh_sb(b, 3700, 0) in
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
            mh_cstr_eq(b, 768, 192, 64) == 1 && mh_gb(b, 1024) != 0 ?
              vtp_run(b, 1024) + ((a2 + a3) & 0) :
              vtp_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && mh_gb(b, 3712) != 0 ?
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
effect(mmap) fn tgp_s_cli1(b:int) -> int =
  mh_wr64(b,0,7595089257479548205) + mh_wr64(b,8,7596559257364868468) + mh_sb(b,16,103) + mh_sb(b,17,104) + mh_sb(b,18,116) + mh_sb(b,19,0);
effect(mmap) fn tgp_s_cli2(b:int) -> int =
  mh_wr64(b,64,7595089257479548205) + mh_wr64(b,72,7596559257364868468) + mh_wr64(b,80,7380385434711648359) + mh_sb(b,88,116) + mh_sb(b,89,101) + mh_sb(b,90,115) + mh_sb(b,91,116) + mh_sb(b,92,0);
effect(mmap) fn tgp_s_err(b:int) -> int =
  mh_wr64(b,1280,8533873931052012101) + mh_wr64(b,1288,8371396899498454113) + mh_wr64(b,1296,8083244902251327597) + mh_wr64(b,1304,8388068008465425778) + mh_wr64(b,1312,7954884667833999648) + mh_sb(b,1320,116) + mh_sb(b,1321,115) + mh_sb(b,1322,10) + mh_sb(b,1323,0);
effect(mmap) fn tgp_s_lbl1(b:int) -> int =
  mh_wr64(b,1536,6869195902537452884) + mh_wr64(b,1544,5208212086022558288) + mh_sb(b,1552,84) + mh_sb(b,1553,32) + mh_sb(b,1554,111) + mh_sb(b,1555,107) + mh_sb(b,1556,61) + mh_sb(b,1557,0);
effect(mmap) fn tgp_s_lbl2(b:int) -> int =
  mh_wr64(b,1632,8025259953463848992) + mh_sb(b,1640,107) + mh_sb(b,1641,61) + mh_sb(b,1642,0);
effect(mmap) fn tgp_s_lbl3(b:int) -> int =
  mh_sb(b,1664,47) + mh_sb(b,1665,56) + mh_sb(b,1666,0);
effect(mmap) fn tgp_s_lbl4(b:int) -> int =
  mh_wr64(b,1680,6879639210227101728) + mh_sb(b,1688,98) + mh_sb(b,1689,121) + mh_sb(b,1690,116) + mh_sb(b,1691,101) + mh_sb(b,1692,115) + mh_sb(b,1693,61) + mh_sb(b,1694,0);
effect(mmap) fn tgp_s_lbl5(b:int) -> int =
  mh_wr64(b,1712,8101259258015868960) + mh_wr64(b,1720,4423492918680577887) + mh_sb(b,1728,0);
effect(mmap) fn tgp_s_st_ok(b:int) -> int =
  mh_wr64(b,1800,6869195902537452884) + mh_wr64(b,1808,5208212086022558288) + mh_wr64(b,1816,4995695180055273300) + mh_wr64(b,1824,2329296972264854611) + mh_wr64(b,1832,2873226640059247);
effect(mmap) fn tgp_s_st_fail(b:int) -> int =
  mh_wr64(b,1856,6869195902537452884) + mh_wr64(b,1864,5208212086022558288) + mh_wr64(b,1872,4995695180055273300) + mh_wr64(b,1880,742048583309415507) + mh_sb(b,1888,0);
effect(mmap) fn tgp_s_p0(b:int) -> int =
  mh_wr64(b,2048,8243121340625743663) + mh_wr64(b,2056,8245937480771200374) + mh_wr64(b,2064,7074982834416740193) + mh_wr64(b,2072,7434722175261568617) + mh_wr64(b,2080,8750545080448545897) + mh_sb(b,2088,0);
effect(mmap) fn tgp_s_p1(b:int) -> int =
  mh_wr64(b,2176,8243121340625743663) + mh_wr64(b,2184,8245937480771200374) + mh_wr64(b,2192,7074982834416740193) + mh_wr64(b,2200,7434722175261568617) + mh_sb(b,2208,99) + mh_sb(b,2209,46) + mh_sb(b,2210,112) + mh_sb(b,2211,121) + mh_sb(b,2212,0);
effect(mmap) fn tgp_s_p2(b:int) -> int =
  mh_wr64(b,2304,8243121340625743663) + mh_wr64(b,2312,8245937480771200374) + mh_wr64(b,2320,7074982834416740193) + mh_wr64(b,2328,3272836450704387689) + mh_wr64(b,2336,8028074750291829857) + mh_sb(b,2344,110) + mh_sb(b,2345,46) + mh_sb(b,2346,112) + mh_sb(b,2347,121) + mh_sb(b,2348,0);
effect(mmap) fn tgp_s_p3(b:int) -> int =
  mh_wr64(b,2432,8243121340625743663) + mh_wr64(b,2440,8245937480771200374) + mh_wr64(b,2448,8083789150947731297) + mh_wr64(b,2456,7023696192754773103) + mh_sb(b,2464,109) + mh_sb(b,2465,108) + mh_sb(b,2466,0);
effect(mmap) fn tgp_s_p4(b:int) -> int =
  mh_sb(b,2560,47) + mh_sb(b,2561,116) + mh_sb(b,2562,109) + mh_sb(b,2563,112) + mh_sb(b,2564,0);
effect(mmap) fn tgp_s_p5(b:int) -> int =
  mh_wr64(b,2688,8030604434708001583) + mh_sb(b,2696,106) + mh_sb(b,2697,101) + mh_sb(b,2698,99) + mh_sb(b,2699,116) + mh_sb(b,2700,115) + mh_sb(b,2701,0);
effect(mmap) fn tgp_s_p6(b:int) -> int =
  mh_wr64(b,2816,7165064483208001071) + mh_wr64(b,2824,8243124926671957867) + mh_wr64(b,2832,7306916064555987757) + mh_wr64(b,2840,3274237274843473709) + mh_wr64(b,2848,7738151095179176295) + mh_sb(b,2856,0);
effect(mmap) fn tgp_s_p7(b:int) -> int =
  mh_wr64(b,2944,7453294859359712815) + mh_wr64(b,2952,8243121340608966447) + mh_wr64(b,2960,8245937480771200374) + mh_wr64(b,2968,8372019527099443041) + mh_wr64(b,2976,7434726555909976173) + mh_sb(b,2984,99) + mh_sb(b,2985,46) + mh_sb(b,2986,108) + mh_sb(b,2987,111) + mh_sb(b,2988,103) + mh_sb(b,2989,0);
effect(mmap) fn tgp_s_fx1(b:int) -> int =
  mh_wr64(b,3200,6878238423605341556) + mh_sb(b,3208,103) + mh_sb(b,3209,99) + mh_sb(b,3210,58) + mh_sb(b,3211,10) + mh_sb(b,3212,0);
effect(mmap) fn tgp_s_fx2(b:int) -> int =
  mh_wr64(b,3264,7310575213315518069) + mh_wr64(b,3272,749134047462046308) + mh_sb(b,3280,0);
effect(mmap) fn tgp_s_fx3(b:int) -> int =
  mh_wr64(b,3328,33889351140996143);
effect(mmap) fn tgp_s_fx4(b:int) -> int =
  mh_wr64(b,3392,7521984940216380975) + mh_wr64(b,3400,8316298228843115567) + mh_wr64(b,3408,3978993137953433971) + mh_sb(b,3416,54) + mh_sb(b,3417,53) + mh_sb(b,3418,52) + mh_sb(b,3419,51) + mh_sb(b,3420,50) + mh_sb(b,3421,49) + mh_sb(b,3422,0);
effect(mmap) fn tgp_s_fx5(b:int) -> int =
  mh_wr64(b,3456,7595089257479548205) + mh_wr64(b,3464,7596559257364868468) + mh_wr64(b,3472,8247349193571854439) + mh_sb(b,3480,97) + mh_sb(b,3481,0);
effect(mmap) fn tgp_s_fx6(b:int) -> int =
  mh_wr64(b,3520,3420596270923609135) + mh_wr64(b,3528,8534995789212315759) + mh_wr64(b,3536,7021797314963272293) + mh_wr64(b,3544,7593684025679373671) + mh_wr64(b,3552,7595089257479548782) + mh_wr64(b,3560,34181816720502132);

effect(mmap) fn tgp_init_cli(b:int) -> int =
  tgp_s_cli1(b) + tgp_s_cli2(b) + vtp_s_cli3(b) + vtp_s_cli4(b) + tgp_s_err(b);

effect(mmap) fn tgp_init_all(b:int) -> int =
  tgp_s_lbl1(b) + vtp_s_true(b) + vtp_s_false(b) + tgp_s_lbl2(b) +
  tgp_s_lbl3(b) + tgp_s_lbl4(b) + tgp_s_lbl5(b) + vtp_s_nl(b) +
  tgp_s_st_ok(b) + tgp_s_st_fail(b) +
  tgp_s_p0(b) + tgp_s_p1(b) + tgp_s_p2(b) + tgp_s_p3(b) +
  tgp_s_p4(b) + tgp_s_p5(b) + tgp_s_p6(b) + tgp_s_p7(b);

effect(io, mmap) fn tgp_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 1280) in 64 + (w & 0);

effect(mmap) fn tgp_is_prefix(b:int) -> int =
  mh_gb(b, 512) == 45 && mh_gb(b, 513) == 45 && mh_gb(b, 514) == 116 &&
  mh_gb(b, 515) == 109 && mh_gb(b, 516) == 112 && mh_gb(b, 517) == 45 &&
  mh_gb(b, 518) == 103 && mh_gb(b, 519) == 105 && mh_gb(b, 520) == 116 &&
  mh_gb(b, 521) == 45 && mh_gb(b, 522) == 112 && mh_gb(b, 523) == 114 &&
  mh_gb(b, 524) == 101 && mh_gb(b, 525) == 102 && mh_gb(b, 526) == 108 &&
  mh_gb(b, 527) == 105 && mh_gb(b, 528) == 103 && mh_gb(b, 529) == 104 &&
  mh_gb(b, 530) == 116 ? 1 : 0;



effect(mmap) fn tgp_scan_step(b:int, i:int) -> int =
  let n = mh_rd64(b, 3032) in
  let found = mh_rd64(b, 3040) in
  let r = found != 0 || i + 10 > n ? 0 : (
    let o = 32768 + i in
    (mh_gb(b, o) == 116 && mh_gb(b, o + 1) == 109 && mh_gb(b, o + 2) == 112 &&
     mh_gb(b, o + 3) == 95 && mh_gb(b, o + 4) == 103 && mh_gb(b, o + 5) == 105 &&
     mh_gb(b, o + 6) == 116 && mh_gb(b, o + 7) == 95 && mh_gb(b, o + 8) == 103 &&
     mh_gb(b, o + 9) == 99) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

effect(mmap) fn tgp_has_key(b:int, off:int, len:int) -> int =
  let q = mh_wr64(b, 3032, len) + mh_wr64(b, 3040, 0) in
  let st = off == 32768 ? 0 : (
    mh_wr64(b, 3000, off) + mh_wr64(b, 3008, 32768) + mh_wr64(b, 3016, 0) + mh_wr64(b, 3024, 0) +
    iterate(vtp_cp_step, 120, b)
  ) in
  let r = iterate(tgp_scan_step, 65536, b) in
  mh_rd64(b, 3040) + ((q + st + r) & 0);






effect(io, mmap) fn tgp_read_policy(b:int, root_off:int) -> int =
  let jl = vtp_join_path(b, root_off, 2048 + 3 * 128, 4096) in
  let fd = sys_openat(-100, b + 4096, 131072, 0) in
  fd < 0 ? ((jl & 0) + 0) : (
    let n = sys_read(fd, b + 32768, 65536) in
    let cl = sys_close(fd) in
    (n > 0 ? n : 0) + ((jl + cl) & 0)
  );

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

effect(io, mmap) fn tgp_selftest(b:int) -> int =
  let init = tgp_init_all(b) + tgp_s_fx1(b) + tgp_s_fx2(b) + tgp_s_fx3(b) + tgp_s_fx4(b) + tgp_s_fx5(b) + tgp_s_fx6(b) in
  let t1 = (mh_cstr_eq(b, 0, 0, 64) == 1 && mh_cstr_eq(b, 3456, 0, 64) == 0) ? 1 : 0 in
  let cp1 = vtp_join_path(b, 3456, 3328, 512) in
  let z1 = mh_sb(b, 512 + 25, 0) in
  let t2a = tgp_is_prefix(b) in
  let z2 = mh_sb(b, 512, 65) in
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

effect(io, mmap) fn tgp_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? tgp_selftest(b) : tgp_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? tgp_err64(b) : (
      let empty = mh_sb(b, 3700, 0) in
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
            mh_cstr_eq(b, 768, 192, 64) == 1 && mh_gb(b, 1024) != 0 ?
              tgp_run(b, 1024) + ((a2 + a3) & 0) :
              tgp_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && mh_gb(b, 3712) != 0 ?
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
effect(mmap) fn hcp_init_cli(b:int) -> int =
  let c0 = mh_wr64(b,0,7146496222846004525) + mh_wr64(b,8,7310028485452915553) + mh_wr64(b,16,127991760383078) in
  let c1 = mh_wr64(b,64,7146496222846004525) + mh_wr64(b,72,7310028485452915553) + mh_wr64(b,80,8299417680074075238) + mh_wr64(b,88,32777976880196709) in
  let c2 = vtp_s_cli3(b) in
  let c3 = vtp_s_cli4(b) in
  let c4 = mh_wr64(b,1280,8533873931052012101) + mh_wr64(b,1288,7506705771043318881) + mh_wr64(b,1296,7521962881231123311) + mh_wr64(b,1304,7596559257364868453) + mh_wr64(b,1312,8459856186520660071) + mh_wr64(b,1320,11490990908781) in
  c0 + c1 + c2 + c3 + c4;

effect(io, mmap) fn hcp_err64(b:int) -> int =
  let w = mbgc_wstr(2, b, 1280) in 64 + (w & 0);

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

effect(mmap) fn hcp_is_prefix(b:int) -> int =
  mh_gb(b, 512) == 45 && mh_gb(b, 513) == 45 && mh_gb(b, 514) == 104 && mh_gb(b, 515) == 111 && mh_gb(b, 516) == 115 && mh_gb(b, 517) == 116 && mh_gb(b, 518) == 45 && mh_gb(b, 519) == 99 && mh_gb(b, 520) == 97 && mh_gb(b, 521) == 99 && mh_gb(b, 522) == 104 && mh_gb(b, 523) == 101 && mh_gb(b, 524) == 45 && mh_gb(b, 525) == 112 && mh_gb(b, 526) == 114 && mh_gb(b, 527) == 101 && mh_gb(b, 528) == 102 && mh_gb(b, 529) == 108 && mh_gb(b, 530) == 105 && mh_gb(b, 531) == 103 && mh_gb(b, 532) == 104 && mh_gb(b, 533) == 116 ? 1 : 0;

effect(mmap) fn hcp_scan_step(b:int, i:int) -> int =
  let found = mh_rd64(b, 3040) in
  let off = mh_rd64(b, 3032) in
  let lim = mh_rd64(b, 3072) in
  let r = (found != 0 || i >= lim) ? 0 : (
    let p = off + i in
    (mh_gb(b, p + 0) == 104 && mh_gb(b, p + 1) == 111 && mh_gb(b, p + 2) == 115 && mh_gb(b, p + 3) == 116 && mh_gb(b, p + 4) == 95 && mh_gb(b, p + 5) == 99 && mh_gb(b, p + 6) == 97 && mh_gb(b, p + 7) == 99 && mh_gb(b, p + 8) == 104 && mh_gb(b, p + 9) == 101 && mh_gb(b, p + 10) == 95 && mh_gb(b, p + 11) == 99 && mh_gb(b, p + 12) == 111 && mh_gb(b, p + 13) == 111 && mh_gb(b, p + 14) == 108 && mh_gb(b, p + 15) == 100 && mh_gb(b, p + 16) == 111 && mh_gb(b, p + 17) == 119 && mh_gb(b, p + 18) == 110 && mh_gb(b, p + 19) == 95 && mh_gb(b, p + 20) == 115 && mh_gb(b, p + 21) == 101 && mh_gb(b, p + 22) == 99 && mh_gb(b, p + 23) == 111 && mh_gb(b, p + 24) == 110 && mh_gb(b, p + 25) == 100 && mh_gb(b, p + 26) == 115) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

effect(mmap) fn hcp_has_key(b:int, off:int, len:int) -> int =
  let lim = len - 27 in
  lim < 0 ? 0 : (
    let q = mh_wr64(b, 3032, off) + mh_wr64(b, 3040, 0) + mh_wr64(b, 3072, lim + 1) in
    let r = iterate(hcp_scan_step, 32768, b) in
    mh_rd64(b, 3040) + ((q + r) & 0)
  );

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
  let z1 = mh_sb(b, 512 + 28, 0) in
  let t2a = hcp_is_prefix(b) in
  let z2 = mh_sb(b, 512, 65) in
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

effect(io, mmap) fn hcp_dispatch(b:int, argc:int) -> int =
  mh_cstr_eq(b, 512, 64, 64) == 1 ? (
    argc == 2 ? hcp_selftest(b) : hcp_err64(b)
  ) : (
    mh_cstr_eq(b, 512, 0, 64) != 1 ? hcp_err64(b) : (
      let empty = mh_sb(b, 3700, 0) in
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
            mh_cstr_eq(b, 768, 192, 64) == 1 && mh_gb(b, 1024) != 0 ?
              hcp_run(b, 1024) + ((a2 + a3) & 0) :
              hcp_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && mh_gb(b, 3712) != 0 ?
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
  mh_gb(b, 512) == 45 && mh_gb(b, 513) == 45 && mh_gb(b, 514) == 109 && mh_gb(b, 515) == 97 && mh_gb(b, 516) == 105 && mh_gb(b, 517) == 108 && mh_gb(b, 518) == 45 && mh_gb(b, 519) == 115 && mh_gb(b, 520) == 116 && mh_gb(b, 521) == 111 && mh_gb(b, 522) == 114 && mh_gb(b, 523) == 97 && mh_gb(b, 524) == 103 && mh_gb(b, 525) == 101 && mh_gb(b, 526) == 45 && mh_gb(b, 527) == 109 && mh_gb(b, 528) == 111 && mh_gb(b, 529) == 110 && mh_gb(b, 530) == 105 && mh_gb(b, 531) == 116 && mh_gb(b, 532) == 111 && mh_gb(b, 533) == 114 && mh_gb(b, 534) == 45 && mh_gb(b, 535) == 112 && mh_gb(b, 536) == 114 && mh_gb(b, 537) == 101 && mh_gb(b, 538) == 102 && mh_gb(b, 539) == 108 && mh_gb(b, 540) == 105 && mh_gb(b, 541) == 103 && mh_gb(b, 542) == 104 && mh_gb(b, 543) == 116 ? 1 : 0;

/// Single iterate step scanning policy bytes for mailbox_external_recovery_required.
effect(mmap) fn msm_scan_step(b:int, i:int) -> int =
  let found = mh_rd64(b, 3040) in
  let off = mh_rd64(b, 3032) in
  let lim = mh_rd64(b, 3072) in
  let r = (found != 0 || i >= lim) ? 0 : (
    let p = off + i in
    (mh_gb(b, p + 0) == 109 && mh_gb(b, p + 1) == 97 && mh_gb(b, p + 2) == 105 && mh_gb(b, p + 3) == 108 && mh_gb(b, p + 4) == 98 && mh_gb(b, p + 5) == 111 && mh_gb(b, p + 6) == 120 && mh_gb(b, p + 7) == 95 && mh_gb(b, p + 8) == 101 && mh_gb(b, p + 9) == 120 && mh_gb(b, p + 10) == 116 && mh_gb(b, p + 11) == 101 && mh_gb(b, p + 12) == 114 && mh_gb(b, p + 13) == 110 && mh_gb(b, p + 14) == 97 && mh_gb(b, p + 15) == 108 && mh_gb(b, p + 16) == 95 && mh_gb(b, p + 17) == 114 && mh_gb(b, p + 18) == 101 && mh_gb(b, p + 19) == 99 && mh_gb(b, p + 20) == 111 && mh_gb(b, p + 21) == 118 && mh_gb(b, p + 22) == 101 && mh_gb(b, p + 23) == 114 && mh_gb(b, p + 24) == 121 && mh_gb(b, p + 25) == 95 && mh_gb(b, p + 26) == 114 && mh_gb(b, p + 27) == 101 && mh_gb(b, p + 28) == 113 && mh_gb(b, p + 29) == 117 && mh_gb(b, p + 30) == 105 && mh_gb(b, p + 31) == 114 && mh_gb(b, p + 32) == 101 && mh_gb(b, p + 33) == 100) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// Returns 1 when policy buffer [off, off+len) contains mailbox_external_recovery_required.
effect(mmap) fn msm_has_key(b:int, off:int, len:int) -> int =
  let lim = len - 34 in
  lim < 0 ? 0 : (
    let q = mh_wr64(b, 3032, off) + mh_wr64(b, 3040, 0) + mh_wr64(b, 3072, lim + 1) in
    let r = iterate(msm_scan_step, 32768, b) in
    mh_rd64(b, 3040) + ((q + r) & 0)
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
  let z1 = mh_sb(b, 512 + 38, 0) in
  let t2a = msm_is_prefix(b) in
  let z2 = mh_sb(b, 512, 65) in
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
      let empty = mh_sb(b, 3700, 0) in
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
            mh_cstr_eq(b, 768, 192, 64) == 1 && mh_gb(b, 1024) != 0 ?
              msm_run(b, 1024) + ((a2 + a3) & 0) :
              msm_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && mh_gb(b, 3712) != 0 ?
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
  mh_gb(b, 512) == 45 && mh_gb(b, 513) == 45 && mh_gb(b, 514) == 109 && mh_gb(b, 515) == 101 && mh_gb(b, 516) == 120 && mh_gb(b, 517) == 99 && mh_gb(b, 518) == 45 && mh_gb(b, 519) == 98 && mh_gb(b, 520) == 114 && mh_gb(b, 521) == 111 && mh_gb(b, 522) == 119 && mh_gb(b, 523) == 115 && mh_gb(b, 524) == 101 && mh_gb(b, 525) == 114 && mh_gb(b, 526) == 45 && mh_gb(b, 527) == 112 && mh_gb(b, 528) == 97 && mh_gb(b, 529) == 114 && mh_gb(b, 530) == 107 && mh_gb(b, 531) == 45 && mh_gb(b, 532) == 112 && mh_gb(b, 533) == 114 && mh_gb(b, 534) == 101 && mh_gb(b, 535) == 102 && mh_gb(b, 536) == 108 && mh_gb(b, 537) == 105 && mh_gb(b, 538) == 103 && mh_gb(b, 539) == 104 && mh_gb(b, 540) == 116 ? 1 : 0;

/// Single iterate step scanning browser_idle_park.py bytes for DEFAULT_CDP_URL.
effect(mmap) fn mbp_scan_step(b:int, i:int) -> int =
  let found = mh_rd64(b, 3040) in
  let off = mh_rd64(b, 3032) in
  let lim = mh_rd64(b, 3072) in
  let r = (found != 0 || i >= lim) ? 0 : (
    let p = off + i in
    (mh_gb(b, p + 0) == 68 && mh_gb(b, p + 1) == 69 && mh_gb(b, p + 2) == 70 && mh_gb(b, p + 3) == 65 && mh_gb(b, p + 4) == 85 && mh_gb(b, p + 5) == 76 && mh_gb(b, p + 6) == 84 && mh_gb(b, p + 7) == 95 && mh_gb(b, p + 8) == 67 && mh_gb(b, p + 9) == 68 && mh_gb(b, p + 10) == 80 && mh_gb(b, p + 11) == 95 && mh_gb(b, p + 12) == 85 && mh_gb(b, p + 13) == 82 && mh_gb(b, p + 14) == 76) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// Returns 1 when script buffer [off, off+len) contains DEFAULT_CDP_URL.
effect(mmap) fn mbp_has_key(b:int, off:int, len:int) -> int =
  let lim = len - 15 in
  lim < 0 ? 0 : (
    let q = mh_wr64(b, 3032, off) + mh_wr64(b, 3040, 0) + mh_wr64(b, 3072, lim + 1) in
    let r = iterate(mbp_scan_step, 32768, b) in
    mh_rd64(b, 3040) + ((q + r) & 0)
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
  let z1 = mh_sb(b, 512 + 29, 0) in
  let t2a = mbp_is_prefix(b) in
  let z2 = mh_sb(b, 512, 65) in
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
      let empty = mh_sb(b, 3700, 0) in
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
            mh_cstr_eq(b, 768, 192, 64) == 1 && mh_gb(b, 1024) != 0 ?
              mbp_run(b, 1024) + ((a2 + a3) & 0) :
              mbp_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && mh_gb(b, 3712) != 0 ?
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
  mh_gb(b, 512) == 45 && mh_gb(b, 513) == 45 && mh_gb(b, 514) == 109 && mh_gb(b, 515) == 101 && mh_gb(b, 516) == 120 && mh_gb(b, 517) == 99 && mh_gb(b, 518) == 45 && mh_gb(b, 519) == 98 && mh_gb(b, 520) == 111 && mh_gb(b, 521) == 116 && mh_gb(b, 522) == 45 && mh_gb(b, 523) == 112 && mh_gb(b, 524) == 114 && mh_gb(b, 525) == 101 && mh_gb(b, 526) == 102 && mh_gb(b, 527) == 108 && mh_gb(b, 528) == 105 && mh_gb(b, 529) == 103 && mh_gb(b, 530) == 104 && mh_gb(b, 531) == 116 ? 1 : 0;

/// Single iterate step scanning run_bot.sh bytes for MEXC_GLOBAL_LOCK_HELD.
effect(mmap) fn mxb_scan_step(b:int, i:int) -> int =
  let found = mh_rd64(b, 3040) in
  let off = mh_rd64(b, 3032) in
  let lim = mh_rd64(b, 3072) in
  let r = (found != 0 || i >= lim) ? 0 : (
    let p = off + i in
    (mh_gb(b, p + 0) == 77 && mh_gb(b, p + 1) == 69 && mh_gb(b, p + 2) == 88 && mh_gb(b, p + 3) == 67 && mh_gb(b, p + 4) == 95 && mh_gb(b, p + 5) == 71 && mh_gb(b, p + 6) == 76 && mh_gb(b, p + 7) == 79 && mh_gb(b, p + 8) == 66 && mh_gb(b, p + 9) == 65 && mh_gb(b, p + 10) == 76 && mh_gb(b, p + 11) == 95 && mh_gb(b, p + 12) == 76 && mh_gb(b, p + 13) == 79 && mh_gb(b, p + 14) == 67 && mh_gb(b, p + 15) == 75 && mh_gb(b, p + 16) == 95 && mh_gb(b, p + 17) == 72 && mh_gb(b, p + 18) == 69 && mh_gb(b, p + 19) == 76 && mh_gb(b, p + 20) == 68) ?
      mh_wr64(b, 3040, 1) : 0
  ) in
  b + (r & 0);

/// Returns 1 when script buffer [off, off+len) contains MEXC_GLOBAL_LOCK_HELD.
effect(mmap) fn mxb_has_key(b:int, off:int, len:int) -> int =
  let lim = len - 21 in
  lim < 0 ? 0 : (
    let q = mh_wr64(b, 3032, off) + mh_wr64(b, 3040, 0) + mh_wr64(b, 3072, lim + 1) in
    let r = iterate(mxb_scan_step, 32768, b) in
    mh_rd64(b, 3040) + ((q + r) & 0)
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
  let z1 = mh_sb(b, 512 + 20, 0) in
  let t2a = mxb_is_prefix(b) in
  let z2 = mh_sb(b, 512, 65) in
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
      let empty = mh_sb(b, 3700, 0) in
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
            mh_cstr_eq(b, 768, 192, 64) == 1 && mh_gb(b, 1024) != 0 ?
              mxb_run(b, 1024) + ((a2 + a3) & 0) :
              mxb_err64(b) + ((a2 + a3) & 0)
          ) : (
            argc == 5 ? (
              let a2 = ict_copy_argv(b, 2, 768, 240) in
              let a3 = ict_copy_argv(b, 3, 1024, 240) in
              let a4 = ict_copy_argv(b, 4, 3712, 240) in
              mh_cstr_eq(b, 768, 128, 64) == 1 && mh_cstr_eq(b, 1024, 192, 64) == 1 && mh_gb(b, 3712) != 0 ?
                mxb_run(b, 3712) + ((a2 + a3 + a4) & 0) :
                mxb_err64(b) + ((a2 + a3 + a4) & 0)
            ) : mxb_err64(b)
          )
        )
      )
    )
  );
// ==== END --mexc-bot-preflight ====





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
