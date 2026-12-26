fn run_compile_batch(st:int, comp:int, src:int, out_p:int, geo_s:int) -> int =
  let a0 = wr_u64_le(st, 65536, comp) in
  let a1 = wr_u64_le(st, 65544, s_flag_det(st)) in
  let a2 = wr_u64_le(st, 65552, src) in
  let a3 = wr_u64_le(st, 65560, out_p) in
  let a4 = wr_u64_le(st, 65568, s_flag_ord(st)) in
  let a5 = wr_u64_le(st, 65576, s_m1(st)) in
  let a6 = wr_u64_le(st, 65584, s_flag_reg(st)) in
  let a7 = wr_u64_le(st, 65592, s_1(st)) in
  let a8 = wr_u64_le(st, 65600, s_flag_sca(st)) in
  let a9 = wr_u64_le(st, 65608, s_0(st)) in
  let a10 = wr_u64_le(st, 65616, s_flag_geo(st)) in
  let a11 = wr_u64_le(st, 65624, geo_s) in
  let a12 = wr_u64_le(st, 65632, s_flag_rr(st)) in
  let a13 = wr_u64_le(st, 65640, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + e0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) :
  pid == 0 ? (
    let r = sys_execve(comp + z, st + 65536, st + 66560) in
    sys_exit(127 + (r & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let status = rd_u32_le(st, 112512) in
    w < 0 ? (0 - 1) : ((status & 127) != 0 ? (0 - 2) : ((status >> 8) & 255))
  );

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn run_elf_io(st:int, elf_p:int, in_buf:int, in_len:int, out_len:int) -> int =
  let mypid = sys_getpid() in
  let fin_p = s_tmp_io(st, mypid, 0) in
  let fout_p = s_tmp_io(st, mypid, 1) in
  let wfd = sys_openat(0 - 100, fin_p, 577, 384) in
  wfd < 0 ? (0 - 1) :
  let wr = write_all(wfd, in_buf, in_len) in
  let c0 = sys_close(wfd + (wr & 0)) in
  wr < 0 ? (let u = sys_unlink(fin_p + (c0 & 0)) in (0 - 2) + (u & 0)) :
  let a0 = wr_u64_le(st, 65536, elf_p) in
  let a1 = wr_u64_le(st, 65544, 0) in
  let e0 = wr_u64_le(st, 66560, 0) in
  let z = (a0 + a1 + e0 + c0) & 0 in
  let pid = sys_fork() in
  pid < 0 ? (let u = sys_unlink(fin_p) in (0 - 3) + (u & 0)) :
  pid == 0 ? (
    let ifd = sys_openat(0 - 100, fin_p, 0, 0) in
    let ofd = sys_openat(0 - 100, fout_p, 577, 384) in
    let d1 = ifd >= 0 ? sys_dup2(ifd, 0) : 0 in
    let d2 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
    let c1 = ifd >= 0 ? sys_close(ifd + (d1 & 0)) : 0 in
    let c2 = ofd >= 0 ? sys_close(ofd + (d2 & 0)) : 0 in
    let ex = sys_execve(elf_p + ((c1 + c2 + d1 + d2 + z) & 0), st + 65536, st + 66560) in
    sys_exit(127 + (ex & 0))
  ) : (
    let w = sys_wait4(pid, st + 112512, 0, 0) in
    let st_w = rd_u32_le(st + (w & 0), 112512) in
    let rfd = sys_openat(0 - 100, fout_p + (st_w & 0), 0, 0) in
    let rn = rfd >= 0 ? read_all(rfd, st + 112000, out_len, 0) : (0 - 1) in
    let c3 = rfd >= 0 ? sys_close(rfd + (rn & 0)) : 0 in
    let u1 = sys_unlink(fin_p + (c3 & 0)) in
    let u2 = sys_unlink(fout_p + (u1 & 0)) in
    (w < 0 || (st_w & 127) != 0 || ((st_w >> 8) & 255) != 0 || rn < out_len) ? (0 - 5) + (u2 & 0) : 0 + (u2 & 0)
  );

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn call_scalar(st:int, elf_p:int, op:int, a:int, b:int, c:int, d:int, e:int) -> int =
  let w0 = wr_u64_le(st, 112520, op) in
  let w1 = wr_u64_le(st, 112528, a) in
  let w2 = wr_u64_le(st, 112536, b) in
  let w3 = wr_u64_le(st, 112544, c) in
  let w4 = wr_u64_le(st, 112552, d) in
  let w5 = wr_u64_le(st, 112560, e) in
  let z = (w0 + w1 + w2 + w3 + w4 + w5) & 0 in
  let rc = run_elf_io(st + z, elf_p, st + 112520, 48, 8) in
  rc != 0 ? (0 - 999999) : rd_u64_le(st + (rc & 0), 112000);

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn call_frame(st:int, elf_p:int, geo:int) -> int =
  run_elf_io(st, elf_p, st + 70000, 8 + geo * 4, 80);

// --- Shared Frame-ABI & mix64 helpers ---
fn mix64(x:int) -> int =
  let a = (x ^ (x >> 17)) * 1315423911 in
  let b = (a ^ (a >> 13)) * 2654435761 in
  (b ^ (b >> 16)) & mask31();

effect(mmap)
fn fw_set(st:int, idx:int, val:int) -> int = wr_u32_le(st + 70008, idx * 4, val);
effect(mmap)
fn out_get(st:int, idx:int) -> int = rd_i32_le(st + 112000, idx * 4);
effect(mmap)
fn zero_frame_it(acc:int, i:int, st:int) -> int =
  let w = fw_set(st, i, 0) in
  acc + (w & 0);

// Compile twice and verify DET=2/2 + zero-libc ELF64. Returns elf_len or -code.
effect(fork, execve, wait4, getpid, exit_group, openat, read, close, mmap)
fn compile_det_pair(st:int, tag:int, is_batch:int, src_p:int, ord_or_geo:int) -> int =
  let pid = sys_getpid() in
  let comp = s_compiler(st) in
  let e1 = s_tmp_elf(st, pid, tag, 1) in
  let e2 = s_tmp_elf(st, pid, tag, 2) in
  let rc1 = is_batch == 0 ? run_compile_scalar(st, comp, src_p, e1, ord_or_geo) : run_compile_batch(st, comp, src_p, e1, ord_or_geo) in
  rc1 != 0 ? (0 - 1) :
  let rc2 = is_batch == 0 ? run_compile_scalar(st, comp, src_p, e2, ord_or_geo) : run_compile_batch(st, comp, src_p, e2, ord_or_geo) in
  rc2 != 0 ? (0 - 2) :
  let n1 = read_file_buf(e1, st + 400000, 780000) in
  let n2 = read_file_buf(e2, st + 1200000, 780000) in
  (n1 <= 64 || n1 != n2) ? (0 - 3) :
  (buf_eq(st, st + 400000, st + 1200000, n1) != 1) ? (0 - 4) :
  (check_zero_libc_elf(st, st + 400000, n1) != 1) ? (0 - 5) :
  n1;

// --- Gate 2: slteshka_e2e (256 events, geo=1296, salt=919, ord=9) ---
effect(mmap)
fn slt_build_it(acc:int, idx:int, st:int) -> int =
  let i = idx + 1 in
  let stype = ((i * 3 + 2) % 4) + 1 in
  let sensor = ((i * 5 + 1) % 4) + 1 in
  let sev = (i * 79 + 23) % 1001 in
  let cred = (i % 17 == 0) ? 1 : 0 in
  let anom = (i % 13 == 0) ? 1 : 0 in
  let flags = cred | (anom << 1) in
  let base = 8 + idx * 5 in
  let w = fw_set(st, base, i) + fw_set(st, base + 1, sev) + fw_set(st, base + 2, stype) + fw_set(st, base + 3, flags) + fw_set(st, base + 4, sensor) in
  acc + (w & 0);

effect(mmap)
fn slt_build(st:int, magic:int, ver:int, thr:int, base_days:int) -> int =
  let h = wr_u64_le(st, 70000, 1296) in
  let z = iterate(zero_frame_it, 1296, 0, st + (h & 0)) in
  let w0 = fw_set(st, 0, magic) + fw_set(st, 1, 1) + fw_set(st, 2, 1) + fw_set(st, 3, 256) +
           fw_set(st, 4, ver) + fw_set(st, 5, thr) + fw_set(st, 6, base_days) + fw_set(st, 7, 919) in
  let r = iterate(slt_build_it, 256, 0, st + ((z + w0) & 0)) in
  r & 0;

effect(mmap)
fn slt_ref_it(acc:int, idx:int, st:int) -> int =
  let base = 8 + idx * 5 in
  let eid = rd_i32_le(st + 70008, base * 4) in
  let s = rd_i32_le(st + 70008, (base + 1) * 4) in
  let stype = rd_i32_le(st + 70008, (base + 2) * 4) in
  let flags = rd_i32_le(st + 70008, (base + 3) * 4) in
  let sensor = rd_i32_le(st + 70008, (base + 4) * 4) in
  let cred = flags & 1 in
  let anom = (flags >> 1) & 1 in
  let esc_thr = rd_i32_le(st + 70008, 5 * 4) in
  let base_days = rd_i32_le(st + 70008, 6 * 4) in
  let quar_thr = esc_thr > 200 ? esc_thr - 200 : 0 in
  let blk_thr = esc_thr + 150 > 1000 ? 1000 : esc_thr + 150 in
  let dec = ((anom == 1 && s >= blk_thr) || (cred == 1 && stype == 1)) ? 0 :
            ((cred == 1 || s >= esc_thr) ? 1 :
            ((anom == 1 || s >= quar_thr) ? 2 : 3)) in
  let ret = dec == 1 ? base_days * 4 : (dec == 2 ? base_days * 2 : (dec == 0 ? (base_days < 14 ? 14 : base_days) : base_days)) in
  let h1 = mix64(eid * 1031 + stype * 47 + sensor * 13 + 919) in
  let h2 = mix64(h1 ^ (s * 269 + dec * 107)) & mask31() in
  let sf = mix64(eid * 149 + stype * 37 + sensor * 997) & mask31() in
  let tsev = rd_u64_le(st, 112264) + s in
  let tret = rd_u64_le(st, 112272) + ret in
  let mfp = (rd_u64_le(st, 112280) ^ h2) & mask31() in
  let sfp = (rd_u64_le(st, 112288) ^ sf) & mask31() in
  let c0 = rd_u64_le(st, 112296 + dec * 8) + 1 in
  let w = wr_u64_le(st, 112264, tsev) + wr_u64_le(st, 112272, tret) +
          wr_u64_le(st, 112280, mfp) + wr_u64_le(st, 112288, sfp) +
          wr_u64_le(st, 112296 + dec * 8, c0) in
  acc + (w & 0);

effect(mmap)
fn slt_ref_eval(st:int, ver:int) -> int =
  let z = wr_u64_le(st, 112264, 0) + wr_u64_le(st, 112272, 0) + wr_u64_le(st, 112280, 0) + wr_u64_le(st, 112288, 0) +
          wr_u64_le(st, 112296, 0) + wr_u64_le(st, 112304, 0) + wr_u64_le(st, 112312, 0) + wr_u64_le(st, 112320, 0) in
  let r = iterate(slt_ref_it, 256, 0, st + (z & 0)) in
  let tsev = rd_u64_le(st + (r & 0), 112264) in
  let tret = rd_u64_le(st, 112272) in
  let mfp = rd_u64_le(st, 112280) in
  let sfp = rd_u64_le(st, 112288) in
  let c0 = rd_u64_le(st, 112296) in
  let c1 = rd_u64_le(st, 112304) in
  let c2 = rd_u64_le(st, 112312) in
  let c3 = rd_u64_le(st, 112320) in
  let r0 = mix64(ver * 109 + 256 * 53 + tsev) in
  let r1 = mix64(r0 ^ (tret * 83 + mfp)) in
  let rcpt = mix64(r1 ^ (sfp * 29 + c0 * 5 + c1 * 7 + c2 * 11 + c3 * 13)) & mask31() in
  let w = wr_u64_le(st, 112256, rcpt) in
  rcpt + (w & 0);

effect(mmap)
fn slt_check_out(st:int, ver:int, thr:int, days:int) -> int =
  (out_get(st, 0) == magic_gsf1() && out_get(st, 1) == 0 && out_get(st, 2) == 14 &&
   out_get(st, 3) == rd_u64_le(st, 112256) &&
   out_get(st, 4) == 256 &&
   out_get(st, 5) == rd_u64_le(st, 112264) &&
   out_get(st, 6) == rd_u64_le(st, 112272) &&
   out_get(st, 7) == rd_u64_le(st, 112280) &&
   out_get(st, 8) == rd_u64_le(st, 112288) &&
   out_get(st, 9) == rd_u64_le(st, 112296) &&
   out_get(st, 10) == rd_u64_le(st, 112304) &&
   out_get(st, 11) == rd_u64_le(st, 112312) &&
   out_get(st, 12) == rd_u64_le(st, 112320) &&
   out_get(st, 13) == ver && out_get(st, 14) == thr && out_get(st, 15) == days &&
   out_get(st, 16) == 919 && out_get(st, 17) == rd_u64_le(st, 112256)) ? 1 : 0;

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn run_slteshka_e2e(st:int) -> int =
  let rst = pool_reset(st) in
  let pid = sys_getpid() in
  let src = s_c_slt(st + (rst & 0)) in
  let ns = compile_det_pair(st, 1, 0, src, s_9(st)) in
  ns <= 0 ? fail(st, 20) :
  let nb = compile_det_pair(st, 2, 1, src, s_geo_1296(st)) in
  nb <= 0 ? fail(st, 21) :
  let es = s_tmp_elf(st, pid, 1, 1) in
  let eb = s_tmp_elf(st, pid, 2, 1) in
  // Scalar smoke
  (call_scalar(st, es, 0, 0, 0, 0, 0, 0) != 1 ||
   call_scalar(st, es, 1, 0, 0, 0, 0, 0) != 256 ||
   call_scalar(st, es, 2, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 3, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 4, 0, 5, 0, 0, 0) != 14 ||
   call_scalar(st, es, 5, 830, 2, 680, 0, 1) != 0 ||
   call_scalar(st, es, 10, 2, 2, 100, 100, 1) != 6) ? fail(st, 22) :
  // Batch v1
  let b1 = slt_build(st, magic_gsf1(), 1, 680, 30) in
  let r1 = slt_ref_eval(st + b1, 1) in
  let cf1 = call_frame(st + (r1 & 0), eb, 1296) in
  (cf1 != 0 || slt_check_out(st, 1, 680, 30) != 1) ? fail(st, 23) :
  let v1_rcpt = out_get(st, 3) in
  let v1_ret = out_get(st, 6) in
  let v1_mfp = out_get(st, 7) in
  let v1_sfp = out_get(st, 8) in
  let sv1 = wr_u64_le(st, 112328, v1_rcpt) + wr_u64_le(st, 112336, v1_ret) + wr_u64_le(st, 112344, v1_mfp) + wr_u64_le(st, 112352, v1_sfp) in
  // Check op=8 OK
  call_scalar(st + (sv1 & 0), es, 8, 1, v1_mfp, v1_mfp, v1_sfp, v1_sfp) != 0 ? fail(st, 24) :
  // Neg 1: identical-severity event swap
  let s0 = rd_i32_le(st + 70008, 9 * 4) in
  let s1 = rd_i32_le(st + 70008, 14 * 4) in
  let sw = fw_set(st, 9, s0 + 1) + fw_set(st, 14, s1 - 1) in
  let cfs = call_frame(st + (sw & 0), eb, 1296) in
  let mut_mfp = out_get(st, 7) in
  (cfs != 0 || out_get(st, 4) != 256 || mut_mfp == v1_mfp) ? fail(st, 25) :
  call_scalar(st, es, 8, 1, mut_mfp, v1_mfp, v1_sfp, v1_sfp) != 4 ? fail(st, 26) :
  // Neg 2: source/sensor tamper
  let rst1 = fw_set(st, 9, s0) + fw_set(st, 14, s1) in
  let orig_sns = rd_i32_le(st + 70008, (8 + 7 * 5 + 4) * 4) in
  let ts = fw_set(st + (rst1 & 0), 8 + 7 * 5 + 4, (orig_sns % 4) + 1) in
  let cft = call_frame(st + (ts & 0), eb, 1296) in
  let mut_sfp = out_get(st, 8) in
  (cft != 0 || mut_sfp == v1_sfp) ? fail(st, 27) :
  call_scalar(st, es, 8, 1, v1_mfp, v1_mfp, mut_sfp, v1_sfp) != 5 ? fail(st, 28) :
  // Neg 3: bad source_type (rc=2)
  let r2 = fw_set(st, 8 + 7 * 5 + 4, orig_sns) in
  let orig_st = rd_i32_le(st + 70008, (8 + 3 * 5 + 2) * 4) in
  let bs = fw_set(st + (r2 & 0), 8 + 3 * 5 + 2, 99) in
  let cfbs = call_frame(st + (bs & 0), eb, 1296) in
  (cfbs != 0 || out_get(st, 1) != 2) ? fail(st, 29) :
  // Neg 4: bad event severity (rc=3)
  let rb4 = slt_build(st + (cfbs & 0), magic_gsf1(), 1, 680, 30) in
  let bev = fw_set(st + (rb4 & 0), 8 + 5 * 5 + 1, 9999) in
  let cfbe = call_frame(st + (bev & 0), eb, 1296) in
  (cfbe != 0 || out_get(st + (cfbe & 0), 1) != 3) ? fail(st, 30) :
  // Neg 5: bad magic (rc=1)
  let rb5 = slt_build(st + (cfbe & 0), 305419896, 1, 680, 30) in
  let cfbm = call_frame(st + (rb5 & 0), eb, 1296) in
  (cfbm != 0 || out_get(st + (cfbm & 0), 1) != 1) ? fail(st, 31) :
  // Batch v2
  let b2 = slt_build(st, magic_gsf1(), 2, 480, 45) in
  let r2e = slt_ref_eval(st + b2, 2) in
  let cf2 = call_frame(st + (r2e & 0), eb, 1296) in
  (cf2 != 0 || slt_check_out(st, 2, 480, 45) != 1) ? fail(st, 32) :
  let v2_rcpt = out_get(st, 3) in
  (v2_rcpt == rd_u64_le(st, 112328) || out_get(st, 7) == rd_u64_le(st, 112344) ||
   out_get(st, 8) != rd_u64_le(st, 112352) || out_get(st, 6) <= rd_u64_le(st, 112336)) ? fail(st, 33) :
  // History gates
  (call_scalar(st, es, 10, 1, 2, 1111, 1111, 1) != 0 ||
   call_scalar(st, es, 11, 1, 2, 1111, 1111, 1) != 7 ||
   call_scalar(st, es, 10, 1, 2, 1111, 2222, 1) != 8 ||
   call_scalar(st, es, 10, 2, 1, 1111, 1111, 1) != 6) ? fail(st, 34) :
  let cl = sys_unlink(es) + sys_unlink(eb) + sys_unlink(s_tmp_elf(st, pid, 1, 2)) + sys_unlink(s_tmp_elf(st, pid, 2, 2)) in
  let p = print_str(s_slt_ok(st + (cl & 0))) + print_str(s_kv_v1(st)) + print_int(st, rd_u64_le(st, 112328)) +
          print_str(s_kv_v2(st)) + print_int(st, v2_rcpt) + print_str(s_nl(st)) in
  p & 0;

// --- Gate 3: greenchat_e2e (256 msgs, geo=1296, salt=777, ord=8) ---
effect(mmap)
fn gc_build_it(acc:int, idx:int, st:int) -> int =
  let i = idx + 1 in
  let ch = ((i * 3 + 1) % 4) + 1 in
  let src = ((i * 5 + 2) % 4) + 1 in
  let risk = (i * 73 + 19) % 1001 in
  let pii = (i % 19 == 0) ? 1 : 0 in
  let spam = (i % 11 == 0) ? 1 : 0 in
  let flags = pii | (spam << 1) in
  let base = 8 + idx * 5 in
  let w = fw_set(st, base, i) + fw_set(st, base + 1, risk) + fw_set(st, base + 2, ch) + fw_set(st, base + 3, flags) + fw_set(st, base + 4, src) in
  acc + (w & 0);

effect(mmap)
fn gc_build(st:int, magic:int, ver:int, thr:int, base_days:int) -> int =
  let h = wr_u64_le(st, 70000, 1296) in
  let z = iterate(zero_frame_it, 1296, 0, st + (h & 0)) in
  let w0 = fw_set(st, 0, magic) + fw_set(st, 1, 1) + fw_set(st, 2, 1) + fw_set(st, 3, 256) +
           fw_set(st, 4, ver) + fw_set(st, 5, thr) + fw_set(st, 6, base_days) + fw_set(st, 7, 777) in
  let r = iterate(gc_build_it, 256, 0, st + ((z + w0) & 0)) in
  r & 0;

effect(mmap)
fn gc_ref_it(acc:int, idx:int, st:int) -> int =
  let base = 8 + idx * 5 in
  let mid = rd_i32_le(st + 70008, base * 4) in
  let r = rd_i32_le(st + 70008, (base + 1) * 4) in
  let ch = rd_i32_le(st + 70008, (base + 2) * 4) in
  let flags = rd_i32_le(st + 70008, (base + 3) * 4) in
  let src = rd_i32_le(st + 70008, (base + 4) * 4) in
  let pii = flags & 1 in
  let spam = (flags >> 1) & 1 in
  let esc_thr = rd_i32_le(st + 70008, 5 * 4) in
  let base_days = rd_i32_le(st + 70008, 6 * 4) in
  let quar_thr = esc_thr > 200 ? esc_thr - 200 : 0 in
  let blk_thr = esc_thr + 150 > 1000 ? 1000 : esc_thr + 150 in
  let dec = ((spam == 1 && r >= blk_thr) || (pii == 1 && ch == 1)) ? 0 :
            ((pii == 1 || r >= esc_thr) ? 1 :
            ((spam == 1 || r >= quar_thr) ? 2 : 3)) in
  let ret = dec == 1 ? base_days * 4 : (dec == 2 ? base_days * 2 : (dec == 0 ? (base_days < 7 ? 7 : base_days) : base_days)) in
  let h1 = mix64(mid * 1013 + ch * 41 + src * 11 + 777) in
  let h2 = mix64(h1 ^ (r * 263 + dec * 101)) & mask31() in
  let sf = mix64(mid * 137 + src * 983) & mask31() in
  let trisk = rd_u64_le(st, 112264) + r in
  let tret = rd_u64_le(st, 112272) + ret in
  let mfp = (rd_u64_le(st, 112280) ^ h2) & mask31() in
  let sfp = (rd_u64_le(st, 112288) ^ sf) & mask31() in
  let c0 = rd_u64_le(st, 112296 + dec * 8) + 1 in
  let w = wr_u64_le(st, 112264, trisk) + wr_u64_le(st, 112272, tret) +
          wr_u64_le(st, 112280, mfp) + wr_u64_le(st, 112288, sfp) +
          wr_u64_le(st, 112296 + dec * 8, c0) in
  acc + (w & 0);

effect(mmap)
fn gc_ref_eval(st:int, ver:int) -> int =
  let z = wr_u64_le(st, 112264, 0) + wr_u64_le(st, 112272, 0) + wr_u64_le(st, 112280, 0) + wr_u64_le(st, 112288, 0) +
          wr_u64_le(st, 112296, 0) + wr_u64_le(st, 112304, 0) + wr_u64_le(st, 112312, 0) + wr_u64_le(st, 112320, 0) in
  let r = iterate(gc_ref_it, 256, 0, st + (z & 0)) in
  let trisk = rd_u64_le(st + (r & 0), 112264) in
  let tret = rd_u64_le(st, 112272) in
  let mfp = rd_u64_le(st, 112280) in
  let sfp = rd_u64_le(st, 112288) in
  let c0 = rd_u64_le(st, 112296) in
  let c1 = rd_u64_le(st, 112304) in
  let c2 = rd_u64_le(st, 112312) in
  let c3 = rd_u64_le(st, 112320) in
  let r0 = mix64(ver * 103 + 256 * 43 + trisk) in
  let r1 = mix64(r0 ^ (tret * 79 + mfp)) in
  let rcpt = mix64(r1 ^ (sfp * 23 + c0 * 5 + c1 * 7 + c2 * 11 + c3 * 13)) & mask31() in
  let w = wr_u64_le(st, 112256, rcpt) in
  rcpt + (w & 0);

effect(mmap)
fn gc_check_out(st:int, ver:int, thr:int, days:int) -> int =
  (out_get(st, 0) == magic_gsf1() && out_get(st, 1) == 0 && out_get(st, 2) == 14 &&
   out_get(st, 3) == rd_u64_le(st, 112256) &&
   out_get(st, 4) == 256 &&
   out_get(st, 5) == rd_u64_le(st, 112264) &&
   out_get(st, 6) == rd_u64_le(st, 112272) &&
   out_get(st, 7) == rd_u64_le(st, 112280) &&
   out_get(st, 8) == rd_u64_le(st, 112288) &&
   out_get(st, 9) == rd_u64_le(st, 112296) &&
   out_get(st, 10) == rd_u64_le(st, 112304) &&
   out_get(st, 11) == rd_u64_le(st, 112312) &&
   out_get(st, 12) == rd_u64_le(st, 112320) &&
   out_get(st, 13) == ver && out_get(st, 14) == thr && out_get(st, 15) == days &&
   out_get(st, 16) == 777 && out_get(st, 17) == rd_u64_le(st, 112256)) ? 1 : 0;

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn run_greenchat_e2e(st:int) -> int =
  let rst = pool_reset(st) in
  let pid = sys_getpid() in
  let src = s_c_gc(st + (rst & 0)) in
  let ns = compile_det_pair(st, 3, 0, src, s_8(st)) in
  ns <= 0 ? fail(st, 40) :
  let nb = compile_det_pair(st, 4, 1, src, s_geo_1296(st)) in
  nb <= 0 ? fail(st, 41) :
  let es = s_tmp_elf(st, pid, 3, 1) in
  let eb = s_tmp_elf(st, pid, 4, 1) in
  (call_scalar(st, es, 0, 0, 0, 0, 0, 0) != 1 ||
   call_scalar(st, es, 1, 0, 0, 0, 0, 0) != 256 ||
   call_scalar(st, es, 2, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 3, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 4, 0, 3, 0, 0, 0) != 7 ||
   call_scalar(st, es, 5, 850, 2, 700, 0, 1) != 0 ||
   call_scalar(st, es, 10, 2, 2, 100, 100, 1) != 6) ? fail(st, 42) :
  let b1 = gc_build(st, magic_gsf1(), 1, 700, 30) in
  let r1 = gc_ref_eval(st + b1, 1) in
  let cf1 = call_frame(st + (r1 & 0), eb, 1296) in
  (cf1 != 0 || gc_check_out(st, 1, 700, 30) != 1) ? fail(st, 43) :
  let v1_rcpt = out_get(st, 3) in
  let v1_ret = out_get(st, 6) in
  let v1_mfp = out_get(st, 7) in
  let v1_sfp = out_get(st, 8) in
  let sv1 = wr_u64_le(st, 112328, v1_rcpt) + wr_u64_le(st, 112336, v1_ret) + wr_u64_le(st, 112344, v1_mfp) + wr_u64_le(st, 112352, v1_sfp) in
  call_scalar(st + (sv1 & 0), es, 8, 1, v1_mfp, v1_mfp, v1_sfp, v1_sfp) != 0 ? fail(st, 44) :
  // Neg 1: risk swap
  let s0 = rd_i32_le(st + 70008, 9 * 4) in
  let s1 = rd_i32_le(st + 70008, 14 * 4) in
  let sw = fw_set(st, 9, s0 + 1) + fw_set(st, 14, s1 - 1) in
  let cfs = call_frame(st + (sw & 0), eb, 1296) in
  let mut_mfp = out_get(st, 7) in
  (cfs != 0 || out_get(st, 4) != 256 || mut_mfp == v1_mfp) ? fail(st, 45) :
  call_scalar(st, es, 8, 1, mut_mfp, v1_mfp, v1_sfp, v1_sfp) != 4 ? fail(st, 46) :
  // Neg 2: source tamper
  let rst1 = fw_set(st, 9, s0) + fw_set(st, 14, s1) in
  let orig_src = rd_i32_le(st + 70008, (8 + 7 * 5 + 4) * 4) in
  let ts = fw_set(st + (rst1 & 0), 8 + 7 * 5 + 4, (orig_src % 4) + 1) in
  let cft = call_frame(st + (ts & 0), eb, 1296) in
  let mut_sfp = out_get(st, 8) in
  (cft != 0 || mut_sfp == v1_sfp) ? fail(st, 47) :
  call_scalar(st, es, 8, 1, v1_mfp, v1_mfp, mut_sfp, v1_sfp) != 5 ? fail(st, 48) :
  // Neg 3: bad channel (rc=2)
  let r2 = fw_set(st, 8 + 7 * 5 + 4, orig_src) in
  let orig_ch = rd_i32_le(st + 70008, (8 + 3 * 5 + 2) * 4) in
  let bc = fw_set(st + (r2 & 0), 8 + 3 * 5 + 2, 99) in
  let cfbc = call_frame(st + (bc & 0), eb, 1296) in
  (cfbc != 0 || out_get(st, 1) != 2) ? fail(st, 49) :
  // Neg 4: bad magic (rc=1)
  let rbg = gc_build(st + (cfbc & 0), 305419896, 1, 700, 30) in
  let cfbm = call_frame(st + (rbg & 0), eb, 1296) in
  (cfbm != 0 || out_get(st + (cfbm & 0), 1) != 1) ? fail(st, 50) :
  // Batch v2
  let b2 = gc_build(st, magic_gsf1(), 2, 500, 45) in
  let r2e = gc_ref_eval(st + b2, 2) in
  let cf2 = call_frame(st + (r2e & 0), eb, 1296) in
  (cf2 != 0 || gc_check_out(st, 2, 500, 45) != 1) ? fail(st, 51) :
  let v2_rcpt = out_get(st, 3) in
  (v2_rcpt == rd_u64_le(st, 112328) || out_get(st, 7) == rd_u64_le(st, 112344) ||
   out_get(st, 8) != rd_u64_le(st, 112352) || out_get(st, 6) <= rd_u64_le(st, 112336)) ? fail(st, 52) :
  (call_scalar(st, es, 10, 1, 2, 1111, 1111, 1) != 0 ||
   call_scalar(st, es, 11, 1, 2, 1111, 1111, 1) != 7 ||
   call_scalar(st, es, 10, 1, 2, 1111, 2222, 1) != 8 ||
   call_scalar(st, es, 10, 2, 1, 1111, 1111, 1) != 6) ? fail(st, 53) :
  let cl = sys_unlink(es) + sys_unlink(eb) + sys_unlink(s_tmp_elf(st, pid, 3, 2)) + sys_unlink(s_tmp_elf(st, pid, 4, 2)) in
  let p = print_str(s_gc_ok(st + (cl & 0))) + print_str(s_kv_v1(st)) + print_int(st, rd_u64_le(st, 112328)) +
          print_str(s_kv_v2(st)) + print_int(st, v2_rcpt) + print_str(s_nl(st)) in
  p & 0;

// --- Gate 4: office_2048_e2e (2048 rows, geo=10256, salt=2048, ord=8) ---
fn o2048_curr(idx:int) -> int =
  idx == 0 ? 643 : (idx == 1 ? 840 : (idx == 2 ? 978 : 156));

effect(mmap)
fn o2048_build_it(acc:int, idx:int, st:int) -> int =
  let i = idx + 1 in
  let curr = o2048_curr((i * 7 + 3) % 4) in
  let src_id = ((i * 5 + 1) % 4) + 1 in
  let amt = 100000 + ((i * 28339) % 58000000) in
  let kyc_ok = (i % 41 == 0) ? 0 : 1 in
  let sanc = (i % 97 == 0) ? 0 : 1 in
  let flags = kyc_ok | (sanc << 1) in
  let base = 8 + idx * 5 in
  let w = fw_set(st, base, i) + fw_set(st, base + 1, amt) + fw_set(st, base + 2, curr) + fw_set(st, base + 3, flags) + fw_set(st, base + 4, src_id) in
  acc + (w & 0);

effect(mmap)
fn o2048_build(st:int, magic:int, ver:int, limit_minor:int, vat_bps:int) -> int =
  let h = wr_u64_le(st, 70000, 10256) in
  let z = iterate(zero_frame_it, 10256, 0, st + (h & 0)) in
  let w0 = fw_set(st, 0, magic) + fw_set(st, 1, 1) + fw_set(st, 2, 1) + fw_set(st, 3, 2048) +
           fw_set(st, 4, ver) + fw_set(st, 5, limit_minor) + fw_set(st, 6, vat_bps) + fw_set(st, 7, 2048) in
  let r = iterate(o2048_build_it, 2048, 0, st + ((z + w0) & 0)) in
  r & 0;

effect(mmap)
fn o2048_ref_it(acc:int, idx:int, st:int) -> int =
  let base = 8 + idx * 5 in
  let rid = rd_i32_le(st + 70008, base * 4) in
  let amt = rd_i32_le(st + 70008, (base + 1) * 4) in
  let curr = rd_i32_le(st + 70008, (base + 2) * 4) in
  let flags = rd_i32_le(st + 70008, (base + 3) * 4) in
  let src_id = rd_i32_le(st + 70008, (base + 4) * 4) in
  let kyc_ok = flags & 1 in
  let sanc = (flags >> 1) & 1 in
  let limit_minor = rd_i32_le(st + 70008, 5 * 4) in
  let vat_bps = rd_i32_le(st + 70008, 6 * 4) in
  let cat = sanc == 0 ? 0 : (kyc_ok == 0 ? 1 : (amt > limit_minor ? 2 : 3)) in
  let tax = (amt * vat_bps) / 10000 in
  let h1 = mix64(rid * 1009 + curr * 31 + src_id * 7 + 2048) in
  let dig = mix64(h1 ^ (amt * 257 + cat * 97)) & mask31() in
  let sf = mix64(rid * 131 + src_id * 977) & mask31() in
  let gt = rd_u64_le(st, 112264) + amt in
  let gx = rd_u64_le(st, 112272) + tax in
  let mfp = (rd_u64_le(st, 112280) ^ dig) & mask31() in
  let sfp = (rd_u64_le(st, 112288) ^ sf) & mask31() in
  let c0 = rd_u64_le(st, 112296 + cat * 8) + 1 in
  let w = wr_u64_le(st, 112264, gt) + wr_u64_le(st, 112272, gx) +
          wr_u64_le(st, 112280, mfp) + wr_u64_le(st, 112288, sfp) +
          wr_u64_le(st, 112296 + cat * 8, c0) in
  acc + (w & 0);

effect(mmap)
fn o2048_ref_eval(st:int, ver:int) -> int =
  let z = wr_u64_le(st, 112264, 0) + wr_u64_le(st, 112272, 0) + wr_u64_le(st, 112280, 0) + wr_u64_le(st, 112288, 0) +
          wr_u64_le(st, 112296, 0) + wr_u64_le(st, 112304, 0) + wr_u64_le(st, 112312, 0) + wr_u64_le(st, 112320, 0) in
  let r = iterate(o2048_ref_it, 2048, 0, st + (z & 0)) in
  let gt = rd_u64_le(st + (r & 0), 112264) in
  let gx = rd_u64_le(st, 112272) in
  let mfp = rd_u64_le(st, 112280) in
  let sfp = rd_u64_le(st, 112288) in
  let tot_lo = gt & mask30() in
  let tot_hi = gt >> 30 in
  let tax_lo = gx & mask30() in
  let tax_hi = gx >> 30 in
  let r0 = mix64(ver * 101 + 2048 * 37 + tot_lo) in
  let r1 = mix64(r0 ^ (tot_hi * 73 + tax_lo)) in
  let rcpt = mix64(r1 ^ ((tax_hi * 19 + mfp) ^ sfp)) & mask31() in
  let w = wr_u64_le(st, 112256, rcpt) in
  rcpt + (w & 0);

effect(mmap)
fn o2048_check_out(st:int, ver:int, limit_minor:int, vat_bps:int) -> int =
  let gt = rd_u64_le(st, 112264) in
  let gx = rd_u64_le(st, 112272) in
  (out_get(st, 0) == magic_gsf1() && out_get(st, 1) == 0 && out_get(st, 2) == 16 &&
   out_get(st, 3) == rd_u64_le(st, 112256) &&
   out_get(st, 4) == 2048 &&
   ((out_get(st, 6) << 30) | out_get(st, 5)) == gt &&
   ((out_get(st, 8) << 30) | out_get(st, 7)) == gx &&
   out_get(st, 9) == rd_u64_le(st, 112280) &&
   out_get(st, 10) == rd_u64_le(st, 112288) &&
   out_get(st, 11) == rd_u64_le(st, 112296) &&
   out_get(st, 12) == rd_u64_le(st, 112304) &&
   out_get(st, 13) == rd_u64_le(st, 112312) &&
   out_get(st, 14) == rd_u64_le(st, 112320) &&
   out_get(st, 15) == ver && out_get(st, 16) == 2048 && out_get(st, 17) == vat_bps &&
   out_get(st, 18) == limit_minor && out_get(st, 19) == rd_u64_le(st, 112256)) ? 1 : 0;

effect(openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group, mmap)
fn run_office_2048_e2e(st:int) -> int =
  let rst = pool_reset(st) in
  let pid = sys_getpid() in
  let src = s_c_o2048(st + (rst & 0)) in
  let ns = compile_det_pair(st, 5, 0, src, s_8(st)) in
  ns <= 0 ? fail(st, 60) :
  let nb = compile_det_pair(st, 6, 1, src, s_geo_10256(st)) in
  nb <= 0 ? fail(st, 61) :
  let es = s_tmp_elf(st, pid, 5, 1) in
  let eb = s_tmp_elf(st, pid, 6, 1) in
  (call_scalar(st, es, 0, 0, 0, 0, 0, 0) != 1 ||
   call_scalar(st, es, 1, 0, 0, 0, 0, 0) != 2048 ||
   call_scalar(st, es, 2, 643, 0, 0, 0, 0) != 1 ||
   call_scalar(st, es, 2, 999, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 3, 5, 0, 0, 0, 0) != 0 ||
   call_scalar(st, es, 4, 100000, 2000, 0, 0, 0) != 20000 ||
   call_scalar(st, es, 10, 2, 2, 100, 100, 1) != 6) ? fail(st, 62) :
  let b1 = o2048_build(st, magic_gsf1(), 1, 50000000, 2000) in
  let r1 = o2048_ref_eval(st + b1, 1) in
  let cf1 = call_frame(st + (r1 & 0), eb, 10256) in
  (cf1 != 0 || o2048_check_out(st, 1, 50000000, 2000) != 1) ? fail(st, 63) :
  let v1_rcpt = out_get(st, 3) in
  let v1_mfp = out_get(st, 9) in
  let v1_sfp = out_get(st, 10) in
  let v1_gt = rd_u64_le(st, 112264) in
  let sv1 = wr_u64_le(st, 112328, v1_rcpt) + wr_u64_le(st, 112336, v1_gt) + wr_u64_le(st, 112344, v1_mfp) + wr_u64_le(st, 112352, v1_sfp) in
  call_scalar(st + (sv1 & 0), es, 8, 1, v1_mfp, v1_mfp, v1_sfp, v1_sfp) != 0 ? fail(st, 64) :
  // Neg 1: identical-sum row swap
  let a0 = rd_i32_le(st + 70008, 9 * 4) in
  let a1 = rd_i32_le(st + 70008, 14 * 4) in
  let sw = fw_set(st, 9, a0 + 100) + fw_set(st, 14, a1 - 100) in
  let cfs = call_frame(st + (sw & 0), eb, 10256) in
  let mut_mfp = out_get(st, 9) in
  (cfs != 0 || ((out_get(st, 6) << 30) | out_get(st, 5)) != v1_gt || mut_mfp == v1_mfp) ? fail(st, 65) :
  call_scalar(st, es, 8, 1, mut_mfp, v1_mfp, v1_sfp, v1_sfp) != 4 ? fail(st, 66) :
  // Neg 2: source identity tamper
  let rst1 = fw_set(st, 9, a0) + fw_set(st, 14, a1) in
  let orig_src = rd_i32_le(st + 70008, (8 + 7 * 5 + 4) * 4) in
  let ts = fw_set(st + (rst1 & 0), 8 + 7 * 5 + 4, (orig_src % 4) + 1) in
  let cft = call_frame(st + (ts & 0), eb, 10256) in
  let mut_sfp = out_get(st, 10) in
  (cft != 0 || mut_sfp == v1_sfp) ? fail(st, 67) :
  call_scalar(st, es, 8, 1, v1_mfp, v1_mfp, mut_sfp, v1_sfp) != 5 ? fail(st, 68) :
  // Neg 3: invalid currency (rc=2)
  let r2 = fw_set(st, 8 + 7 * 5 + 4, orig_src) in
  let orig_c = rd_i32_le(st + 70008, (8 + 3 * 5 + 2) * 4) in
  let bc = fw_set(st + (r2 & 0), 8 + 3 * 5 + 2, 999) in
  let cfbc = call_frame(st + (bc & 0), eb, 10256) in
  (cfbc != 0 || out_get(st, 1) != 2) ? fail(st, 69) :
  // Neg 4: bad magic (rc=1)
  let rbo = o2048_build(st + (cfbc & 0), 305419896, 1, 50000000, 2000) in
  let cfbm = call_frame(st + (rbo & 0), eb, 10256) in
  (cfbm != 0 || out_get(st + (cfbm & 0), 1) != 1) ? fail(st, 70) :
  // Batch v2
  let b2 = o2048_build(st, magic_gsf1(), 2, 35000000, 2200) in
  let r2e = o2048_ref_eval(st + b2, 2) in
  let cf2 = call_frame(st + (r2e & 0), eb, 10256) in
  (cf2 != 0 || o2048_check_out(st, 2, 35000000, 2200) != 1) ? fail(st, 71) :
  let v2_rcpt = out_get(st, 3) in
  (v2_rcpt == rd_u64_le(st, 112328) || out_get(st, 9) == rd_u64_le(st, 112344) ||
   out_get(st, 10) != rd_u64_le(st, 112352)) ? fail(st, 72) :
  (call_scalar(st, es, 10, 1, 2, 1111, 1111, 1) != 0 ||
   call_scalar(st, es, 11, 1, 2, 1111, 1111, 1) != 7 ||
   call_scalar(st, es, 10, 1, 2, 1111, 2222, 1) != 8 ||
   call_scalar(st, es, 10, 2, 1, 1111, 1111, 1) != 6) ? fail(st, 73) :
  let cl = sys_unlink(es) + sys_unlink(eb) + sys_unlink(s_tmp_elf(st, pid, 5, 2)) + sys_unlink(s_tmp_elf(st, pid, 6, 2)) in
  let p = print_str(s_o2048_ok(st + (cl & 0))) + print_str(s_kv_v1(st)) + print_int(st, rd_u64_le(st, 112328)) +
          print_str(s_kv_v2(st)) + print_int(st, v2_rcpt) + print_str(s_nl(st)) in
  p & 0;

// --- CLI mode dispatch ---
effect(mmap)
fn parse_mode() -> int =
  cli_argc() < 2 ? 0 :
  let a1 = cli_argv_ptr(1) in
  let c0 = ub(a1, 0) in
  c0 == 115 ? (ub(a1, 1) == 101 ? 1 : 2) : // "sec-guard" -> 1, "slteshka" -> 2
  (c0 == 103 ? 3 :                          // "greenchat" -> 3
  (c0 == 111 ? 4 : 0));                     // "office-2048" -> 4, default/all -> 0

effect(mmap, openat, read, write, close, unlink, fork, dup2, execve, wait4, getpid, exit_group)
fn main(argc_dummy:int) -> int =
  let st = sys_mmap_rw(2097152) in
  st <= 0 ? 1 :
  let mode = parse_mode() in
  let r1 = (mode == 0 || mode == 1) ? run_sec_guard(st) : 0 in
  r1 != 0 ? r1 :
  let r2 = (mode == 0 || mode == 2) ? run_slteshka_e2e(st) : 0 in
  r2 != 0 ? r2 :
  let r3 = (mode == 0 || mode == 3) ? run_greenchat_e2e(st) : 0 in
  r3 != 0 ? r3 :
  let r4 = (mode == 0 || mode == 4) ? run_office_2048_e2e(st) : 0 in
  r4 != 0 ? r4 :
  (mode == 0 ? (print_str(s_all_ok(st)) & 0) : 0);
