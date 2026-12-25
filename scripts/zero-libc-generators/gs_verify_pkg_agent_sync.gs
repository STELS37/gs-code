fn rd_u16(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256;

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

fn ph_step(acc:int, i:int, buf:int) -> int =
  let phoff = rd_u64(buf, 288) in
  let phent = rd_u16(buf, 310) in
  let pt = rd_u32(buf, 256 + phoff + i * phent) in
  let hl = (acc % 2 == 1 || pt == 1) ? 1 : 0 in
  let hi = (((acc / 2) % 2) == 1 || pt == 3) ? 2 : 0 in
  let hd = (((acc / 4) % 2) == 1 || pt == 2) ? 4 : 0 in
  hl + hi + hd;

fn check_elf_hdr(buf:int, got:int) -> int =
  (got < 64) ? 0 :
  (buf_byte(buf, 256) != 127 || buf_byte(buf, 257) != 69 || buf_byte(buf, 258) != 76 || buf_byte(buf, 259) != 70) ? 0 :
  (buf_byte(buf, 260) != 2 || buf_byte(buf, 261) != 1) ? 0 :
  (rd_u16(buf, 274) != 62) ? 0 :
  let phoff = rd_u64(buf, 288) in
  let phent = rd_u16(buf, 310) in
  let phnum = rd_u16(buf, 312) in
  (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
  let flags = iterate(ph_step, phnum, 0, buf) in
  (flags == 1) ? 1 : 0;

effect(openat, read, close, mmap)
fn check_elf_fd(fd:int, buf:int) -> int =
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, buf) in
  let mode = fst == 0 ? rd_u32(buf, 24) : 0 in
  let sz = fst == 0 ? rd_u64(buf, 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, buf + 256, want) : 0 in
  let cl = sys_close(fd) in
  (is_reg == 0 || got < want || cl != 0) ? 0 :
  check_elf_hdr(buf, got);

effect(openat, read, write, close, mmap, exit_group)
fn do_check_one(path:int, buf:int) -> int =
  let zok = check_elf_fd(sys_openat(0 - 100, path, 0, 0), buf) in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : (w >= 0 ? 1 : 1));

effect(openat, read, close, mmap)
fn read_all_fd(fd:int, b:int, dst:int, cap:int) -> int =
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b) in
  let mode = fst == 0 ? rd_u32(b, 24) : 0 in
  let sz = fst == 0 ? rd_u64(b, 48) : 0 in
  let ok = (fst == 0 && (mode / 4096) % 16 == 8 && sz > 0 && sz <= cap) ? 1 : 0 in
  let got = ok == 1 ? sys_read(fd, b + dst, sz) : 0 in
  let cl = sys_close(fd) in
  (ok == 0 || got != sz || cl != 0) ? (0 - 1) : got;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn ws_step(pos:int, i:int, b:int) -> int =
  let end = rd_u32(b, 4928) in
  (pos < end && is_ws(buf_byte(b, pos)) == 1) ? (pos + 1) : pos;

fn skip_ws(b:int, pos:int, end:int) -> int =
  let u = wr_u32(b, 4928, end) in
  iterate(ws_step, (end > pos ? end - pos : 0) + u * 0, pos, b);

fn str_end_step(acc:int, i:int, b:int) -> int =
  let end = rd_u32(b, 4928) in
  let p = acc % 1048576 in
  let state = acc / 1048576 in
  (state == 2 || p >= end) ? acc :
  let c = buf_byte(b, p) in
  state == 1 ? ((p + 1) + 0 * 1048576) :
  c == 92 ? ((p + 1) + 1 * 1048576) :
  c == 34 ? ((p + 1) + 2 * 1048576) :
  c < 32 ? (p + 3 * 1048576) :
  ((p + 1) + 0 * 1048576);

fn scan_str_end(b:int, pos:int, end:int) -> int =
  (pos >= end || buf_byte(b, pos) != 34) ? (0 - 1) :
  let u = wr_u32(b, 4928, end) in
  let res = iterate(str_end_step, (end - pos) + u * 0, (pos + 1) + 0 * 1048576, b) in
  (res / 1048576 == 2) ? (res % 1048576) : (0 - 1);

fn copy_step(acc:int, i:int, b:int) -> int =
  let src = rd_u32(b, 4932) in
  let w = buf_set_byte(b, 4352 + i, buf_byte(b, src + i)) in
  acc + w * 0;

effect(openat, close, mmap)
fn check_rel_exists(root_fd:int, b:int, s:int, e:int) -> int =
  let len = e - s in
  (len <= 0 || len >= 250) ? 0 :
  let u = wr_u32(b, 4932, s) in
  let c0 = iterate(copy_step, len + u * 0, 0, b) in
  let z0 = buf_set_byte(b, 4352 + len, 0) in
  let fd = sys_openat(root_fd, b + 4352 + (c0 + z0) * 0, 0, 0) in
  fd < 0 ? 0 :
  let cl = sys_close(fd) in
  cl == 0 ? 1 : 0;

fn eq_gs_code(b:int, s:int, e:int) -> int =
  (e - s == 7 && buf_byte(b, s) == 103 && buf_byte(b, s + 1) == 115 && buf_byte(b, s + 2) == 45
    && buf_byte(b, s + 3) == 99 && buf_byte(b, s + 4) == 111 && buf_byte(b, s + 5) == 100
    && buf_byte(b, s + 6) == 101) ? 1 : 0;

fn eq_schema(b:int, s:int, e:int) -> int =
  (e - s == 22 && rd_u64(b, s) == 3415246321998459751 && rd_u64(b, s + 8) == 8459780403130361697
    && buf_byte(b, s + 16) == 105 && buf_byte(b, s + 17) == 100 && buf_byte(b, s + 18) == 101
    && buf_byte(b, s + 19) == 45 && buf_byte(b, s + 20) == 118 && buf_byte(b, s + 21) == 49) ? 1 : 0;

fn eq_str_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = rd_u32(b, 4932) in
  let c = rd_u32(b, 4936) in
  buf_byte(b, a + i) == buf_byte(b, c + i) ? 1 : 0;

fn spans_eq(b:int, s1:int, e1:int, s2:int, e2:int) -> int =
  let l1 = e1 - s1 in
  (l1 <= 0 || l1 != e2 - s2) ? 0 :
  let u1 = wr_u32(b, 4932, s1) in
  let u2 = wr_u32(b, 4936, s2) in
  iterate(eq_str_step, l1 + (u1 + u2) * 0, 1, b);

fn check_empty_obj(b:int, p:int, end:int) -> int =
  (p >= end || buf_byte(b, p) != 123) ? 0 :
  let q = skip_ws(b, p + 1, end) in
  (q < end && buf_byte(b, q) == 125) ? 1 : 0;

effect(openat, close, mmap)
fn bin_pair_step(acc:int, i:int, b:int) -> int =
  let raw_rfd = rd_u32(b, 4940) in
  let root_fd = raw_rfd == 999999 ? (0 - 100) : raw_rfd in
  let end = rd_u32(b, 4944) in
  let p = acc % 1048576 in
  let state = (acc / 1048576) % 16 in
  let cnt = acc / 16777216 in
  (state != 0) ? acc :
  let q = skip_ws(b, p, end) in
  (q >= end) ? (q + 2 * 1048576 + cnt * 16777216) :
  (buf_byte(b, q) == 125) ? (q + 1 + 1 * 1048576 + cnt * 16777216) :
  let ke = scan_str_end(b, q, end) in
  (ke < 0) ? (q + 2 * 1048576 + cnt * 16777216) :
  let qc = skip_ws(b, ke, end) in
  (qc >= end || buf_byte(b, qc) != 58) ? (qc + 2 * 1048576 + cnt * 16777216) :
  let qv = skip_ws(b, qc + 1, end) in
  let ve = scan_str_end(b, qv, end) in
  (ve < 0) ? (qv + 2 * 1048576 + cnt * 16777216) :
  let ex = check_rel_exists(root_fd, b, qv + 1, ve - 1) in
  (ex != 1) ? (ve + 2 * 1048576 + cnt * 16777216) :
  let qa = skip_ws(b, ve, end) in
  (qa >= end) ? (qa + 2 * 1048576 + (cnt + 1) * 16777216) :
  (buf_byte(b, qa) == 44) ? ((qa + 1) + 0 * 1048576 + (cnt + 1) * 16777216) :
  (buf_byte(b, qa) == 125) ? ((qa + 1) + 1 * 1048576 + (cnt + 1) * 16777216) :
  (qa + 2 * 1048576 + cnt * 16777216);

effect(openat, close, mmap)
fn check_bin_obj(root_fd:int, b:int, p:int, end:int) -> int =
  (p >= end || buf_byte(b, p) != 123) ? (0 - 1) :
  let u1 = wr_u32(b, 4940, root_fd < 0 ? 999999 : root_fd) in
  let u2 = wr_u32(b, 4944, end) in
  let res = iterate(bin_pair_step, 32 + (u1 + u2) * 0, (p + 1) + 0 * 1048576 + 0 * 16777216, b) in
  let state = (res / 1048576) % 16 in
  let cnt = res / 16777216 in
  state == 1 ? cnt : (0 - 1);

fn json_bal_step(acc:int, i:int, b:int) -> int =
  let base = rd_u32(b, 4952) in
  let err = acc % 2 in
  let esc = (acc / 2) % 2 in
  let instr = (acc / 4) % 2 in
  let d = acc / 8 in
  (err == 1) ? 1 :
  let c = buf_byte(b, base + i) in
  instr == 1 ? (
    esc == 1 ? (0 + 0 * 2 + 1 * 4 + d * 8) :
    c == 92 ? (0 + 1 * 2 + 1 * 4 + d * 8) :
    c == 34 ? (0 + 0 * 2 + 0 * 4 + d * 8) :
    c < 32 ? 1 :
    (0 + 0 * 2 + 1 * 4 + d * 8)
  ) : (
    c == 34 ? (0 + 0 * 2 + 1 * 4 + d * 8) :
    (c == 123 || c == 91) ? (0 + 0 * 2 + 0 * 4 + (d + 1) * 8) :
    (c == 125 || c == 93) ? (d <= 0 ? 1 : (0 + 0 * 2 + 0 * 4 + (d - 1) * 8)) :
    (0 + 0 * 2 + 0 * 4 + d * 8)
  );

fn json_is_obj(b:int, off:int, len:int) -> int =
  (len < 2) ? 0 :
  let s = skip_ws(b, off, off + len) in
  (s >= off + len || buf_byte(b, s) != 123) ? 0 :
  let u = wr_u32(b, 4952, off) in
  let res = iterate(json_bal_step, len + u * 0, 0, b) in
  res == 0 ? 1 : 0;

fn key_is_name(b:int, s:int, e:int) -> int =
  (e - s == 4 && rd_u32(b, s) == 1701667182) ? 1 : 0;

fn key_is_version(b:int, s:int, e:int) -> int =
  (e - s == 7 && rd_u32(b, s) == 1936876918 && buf_byte(b, s + 4) == 105 && buf_byte(b, s + 5) == 111 && buf_byte(b, s + 6) == 110) ? 1 : 0;

fn key_is_deps(b:int, s:int, e:int) -> int =
  (e - s == 12 && rd_u64(b, s) == 7306085877458232354 && buf_byte(b, s + 8) == 105 && buf_byte(b, s + 9) == 101 && buf_byte(b, s + 10) == 115) ? 1 : 0;

fn key_is_deps_any(b:int, s:int, e:int) -> int =
  let l = e - s in
  (l == 12 && rd_u32(b, s) == 1701864804 && rd_u32(b, s + 4) == 1852138606 && rd_u32(b, s + 8) == 1936025955) ? 1 :
  (l == 15 && rd_u32(b, s) == 1148609892 && rd_u32(b, s + 4) == 1852141669 && rd_u32(b, s + 8) == 1668179300 && buf_byte(b, s + 12) == 105 && buf_byte(b, s + 13) == 101 && buf_byte(b, s + 14) == 115) ? 1 :
  (l == 20 && rd_u32(b, s) == 1769238639 && rd_u32(b, s + 4) == 1818324591 && rd_u32(b, s + 8) == 1701864772 && rd_u32(b, s + 12) == 1852138606 && rd_u32(b, s + 16) == 1936025955) ? 1 : 0;

fn key_is_bin(b:int, s:int, e:int) -> int =
  (e - s == 3 && buf_byte(b, s) == 98 && buf_byte(b, s + 1) == 105 && buf_byte(b, s + 2) == 110) ? 1 : 0;

fn key_is_schema(b:int, s:int, e:int) -> int =
  (e - s == 6 && rd_u32(b, s) == 1701340019 && buf_byte(b, s + 4) == 109 && buf_byte(b, s + 5) == 97) ? 1 : 0;

fn key_is_vision(b:int, s:int, e:int) -> int =
  (e - s == 6 && rd_u32(b, s) == 1769171318 && buf_byte(b, s + 4) == 111 && buf_byte(b, s + 5) == 110) ? 1 : 0;

fn key_is_doc(b:int, s:int, e:int) -> int =
  (e - s == 13 && rd_u32(b, s) == 1969450852 && rd_u32(b, s + 4) == 1953391981 && rd_u32(b, s + 8) == 1869182049 && buf_byte(b, s + 12) == 110) ? 1 : 0;

fn key_is_source(b:int, s:int, e:int) -> int =
  (e - s == 6 && rd_u32(b, s) == 1920298867 && buf_byte(b, s + 4) == 99 && buf_byte(b, s + 5) == 101) ? 1 : 0;

effect(openat, close, mmap)
fn pkg_scan_step(acc:int, i:int, b:int) -> int =
  let base = rd_u32(b, 4952) in
  let end = rd_u32(b, 4956) in
  let raw_rfd = rd_u32(b, 4940) in
  let root_fd = raw_rfd == 999999 ? (0 - 100) : raw_rfd in
  let p = base + i in
  let instr = acc % 2 in
  let esc = (acc / 2) % 2 in
  let d = acc / 4 in
  let c = buf_byte(b, p) in
  instr == 1 ? (
    esc == 1 ? (1 + 0 * 2 + d * 4) :
    c == 92 ? (1 + 1 * 2 + d * 4) :
    c == 34 ? (0 + 0 * 2 + d * 4) :
    acc
  ) : (
    c == 123 || c == 91 ? (0 + 0 * 2 + (d + 1) * 4) :
    c == 125 || c == 93 ? (0 + 0 * 2 + (d - 1) * 4) :
    c != 34 ? acc :
    d != 1 ? (1 + 0 * 2 + d * 4) :
    let ke = scan_str_end(b, p, end) in
    let qc = ke > p ? skip_ws(b, ke, end) : 0 in
    (ke <= p || qc >= end || buf_byte(b, qc) != 58) ? (1 + 0 * 2 + d * 4) :
    let qv = skip_ws(b, qc + 1, end) in
    let u0 = key_is_name(b, p + 1, ke - 1) == 1 ? (
      let ve = scan_str_end(b, qv, end) in
      wr_u32(b, 4864, (ve > qv && eq_gs_code(b, qv + 1, ve - 1) == 1) ? 1 : 0)
    ) : 0 in
    let u1 = key_is_version(b, p + 1, ke - 1) == 1 ? (
      let ve = scan_str_end(b, qv, end) in
      ve > qv + 2 ? (wr_u32(b, 4868, qv + 1) + wr_u32(b, 4872, ve - 1)) : 0
    ) : 0 in
    let u2 = key_is_deps_any(b, p + 1, ke - 1) == 1 ? (
      check_empty_obj(b, qv, end) == 0 ? wr_u32(b, 4876, 1) : 0
    ) : 0 in
    let u3 = key_is_bin(b, p + 1, ke - 1) == 1 ? (
      let bc = check_bin_obj(root_fd, b, qv, end) in
      bc < 0 ? wr_u32(b, 4880, 1) : wr_u32(b, 4884, bc)
    ) : 0 in
    (1 + 0 * 2 + d * 4 + (u0 + u1 + u2 + u3) * 0)
  );

effect(openat, close, mmap)
fn agent_scan_step(acc:int, i:int, b:int) -> int =
  let base = rd_u32(b, 4952) in
  let end = rd_u32(b, 4956) in
  let raw_rfd = rd_u32(b, 4940) in
  let root_fd = raw_rfd == 999999 ? (0 - 100) : raw_rfd in
  let p = base + i in
  let instr = acc % 2 in
  let esc = (acc / 2) % 2 in
  let d = acc / 4 in
  let c = buf_byte(b, p) in
  instr == 1 ? (
    esc == 1 ? (1 + 0 * 2 + d * 4) :
    c == 92 ? (1 + 1 * 2 + d * 4) :
    c == 34 ? (0 + 0 * 2 + d * 4) :
    acc
  ) : (
    c == 123 || c == 91 ? (0 + 0 * 2 + (d + 1) * 4) :
    c == 125 || c == 93 ? (0 + 0 * 2 + (d - 1) * 4) :
    c != 34 ? acc :
    (d != 1 && d != 2) ? (1 + 0 * 2 + d * 4) :
    let ke = scan_str_end(b, p, end) in
    let qc = ke > p ? skip_ws(b, ke, end) : 0 in
    (ke <= p || qc >= end || buf_byte(b, qc) != 58) ? (1 + 0 * 2 + d * 4) :
    let qv = skip_ws(b, qc + 1, end) in
    let u0 = (d == 1 && key_is_schema(b, p + 1, ke - 1) == 1) ? (
      let ve = scan_str_end(b, qv, end) in
      wr_u32(b, 4888, (ve > qv && eq_schema(b, qv + 1, ve - 1) == 1) ? 1 : 0)
    ) : 0 in
    let u1 = (d == 1 && key_is_version(b, p + 1, ke - 1) == 1) ? (
      let ve = scan_str_end(b, qv, end) in
      ve > qv + 2 ? (wr_u32(b, 4892, qv + 1) + wr_u32(b, 4896, ve - 1)) : 0
    ) : 0 in
    let u2 = (d == 1 && key_is_vision(b, p + 1, ke - 1) == 1) ? (
      wr_u32(b, 4900, 1)
    ) : 0 in
    let u3 = (d == 2 && rd_u32(b, 4900) == 1 && key_is_doc(b, p + 1, ke - 1) == 1) ? (
      let ve = scan_str_end(b, qv, end) in
      (ve > qv && check_rel_exists(root_fd, b, qv + 1, ve - 1) == 1) ? wr_u32(b, 4904, 1) : 0
    ) : 0 in
    let u4 = (d == 2 && rd_u32(b, 4900) == 1 && key_is_source(b, p + 1, ke - 1) == 1) ? (
      let ve = scan_str_end(b, qv, end) in
      (ve > qv && check_rel_exists(root_fd, b, qv + 1, ve - 1) == 1) ? wr_u32(b, 4908, 1) : 0
    ) : 0 in
    (1 + 0 * 2 + d * 4 + (u0 + u1 + u2 + u3 + u4) * 0)
  );

effect(openat, read, write, close, mmap, exit_group)
fn emit_result(b:int, ok:int, pvs:int, pve:int, vm:int, de:int, bc:int, vd:int, fail:int) -> int =
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true,\"version\":\"", 16) : sys_write(1, "false,\"version\":\"", 17) in
  let w2 = pve > pvs ? sys_write(1, b + pvs, pve - pvs) : 0 in
  let w3 = vm == 1 ? sys_write(1, "\",\"versionMatch\":true,\"depsEmpty\":", 34) : sys_write(1, "\",\"versionMatch\":false,\"depsEmpty\":", 35) in
  let w4 = de == 1 ? sys_write(1, "true,\"binsChecked\":", 19) : sys_write(1, "false,\"binsChecked\":", 20) in
  let w5 = sys_write_i64(1, bc) in
  let w6 = vd == 1 ? sys_write(1, ",\"visionDocsOk\":true,\"failed\":", 30) : sys_write(1, ",\"visionDocsOk\":false,\"failed\":", 31) in
  let w7 = sys_write_i64(1, fail) in
  let w8 = sys_write(1, "}\n", 2) in
  let wok = (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) > 0 ? 1 : 0 in
  sys_exit((ok == 1 && wok == 1) ? 0 : (wok >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(root_fd:int, b:int) -> int =
  let p_len = read_all_fd(sys_openat(root_fd, "package.json\0", 0, 0), b, 8192, 65536) in
  let a_len = read_all_fd(sys_openat(root_fd, "gs-agent.json\0", 0, 0), b, 73728, 131072) in
  let p_ok = p_len > 0 ? json_is_obj(b, 8192, p_len) : 0 in
  let a_ok = a_len > 0 ? json_is_obj(b, 73728, a_len) : 0 in
  let u0 = wr_u32(b, 4940, root_fd < 0 ? 999999 : root_fd) in
  let u1 = p_ok == 1 ? (wr_u32(b, 4952, 8192) + wr_u32(b, 4956, 8192 + p_len)) : 0 in
  let ps = p_ok == 1 ? iterate(pkg_scan_step, p_len + (u0 + u1) * 0, 0, b) : 0 in
  let u2 = a_ok == 1 ? (wr_u32(b, 4952, 73728) + wr_u32(b, 4956, 73728 + a_len)) : 0 in
  let as_ = a_ok == 1 ? iterate(agent_scan_step, (a_len < 16384 ? a_len : 16384) + (u2 + ps) * 0, 0, b) : 0 in
  let cl = root_fd >= 0 ? sys_close(root_fd) : 0 in
  let name_ok = rd_u32(b, 4864) in
  let pvs = rd_u32(b, 4868) in
  let pve = rd_u32(b, 4872) in
  let dep_bad = rd_u32(b, 4876) in
  let bin_bad = rd_u32(b, 4880) in
  let bins_checked = rd_u32(b, 4884) in
  let schema_ok = rd_u32(b, 4888) in
  let avs = rd_u32(b, 4892) in
  let ave = rd_u32(b, 4896) in
  let vis_ok = (rd_u32(b, 4904) == 1 && rd_u32(b, 4908) == 1) ? 1 : 0 in
  let deps_empty = (p_ok == 1 && dep_bad == 0) ? 1 : 0 in
  let ver_match = (pve > pvs && ave > avs && spans_eq(b, pvs, pve, avs, ave) == 1) ? 1 : 0 in
  let pf = p_ok == 0 ? 1 : ((name_ok == 0 ? 1 : 0) + (pve <= pvs ? 1 : 0) + (dep_bad == 1 ? 1 : 0) + (bin_bad == 1 ? 1 : 0)) in
  let af = a_ok == 0 ? 1 : ((schema_ok == 0 ? 1 : 0) + (ave <= avs ? 1 : 0) + (vis_ok == 0 ? 1 : 0)) in
  let vf = (pve > pvs && ave > avs && ver_match == 0) ? 1 : 0 in
  let fail = pf + af + vf + (cl == 0 ? 0 : 1) + as_ * 0 in
  let ok = (fail == 0 && ver_match == 1 && deps_empty == 1 && vis_ok == 1) ? 1 : 0 in
  emit_result(b, ok, pvs, pve, ver_match, deps_empty, bins_checked, vis_ok, fail);

effect(openat, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit(w >= 0 ? 2 : 2);

effect(openat, read, write, close, mmap, exit_group)
fn dispatch_cli(ac:int, b:int) -> int =
  ac == 1 ? run_verify_dir(0 - 100, b) :
  ac != 3 ? bad_args(0) :
  let fd = sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0) in
  fd == 0 - 20 ? do_check_one(cli_argv_ptr(2), b) :
  run_verify_dir(fd, b);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(262144) in
  b <= 0 ? sys_exit(1) :
  dispatch_cli(cli_argc(), b);
