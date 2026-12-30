// Canonical compiler/CLI Project Atlas Enforcement & 4-Step Swarm-Guided Onboarding Engine.
// Pure-GS, zero-libc, single 1 MiB anon mmap arena, strict PT_LOAD=2 RW+RE W^X.
// Salt block: 228740 | Roadmap: GS-COMPILER-ATLAS-ONBOARD-ENFORCE
//
// Commands:
//   gs-atlas-enforce --check-atlas [--json] [project_dir]
//   gs-atlas-enforce --guide [--json] [--leased] [project_dir]
//   gs-atlas-enforce --init-atlas [--json] [project_dir]
//   gs-atlas-enforce --selftest
//   gs-atlas-enforce --help

/// Return O_RDONLY | O_NOFOLLOW open flags for safe non-following reads.
fn ae_o_ronly_nf() -> int = 131072;

/// Return O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW flags for safe atomic creates.
fn ae_o_creat_excl_nf() -> int = 131265;

/// Return default directory mode 0755 in decimal.
fn ae_mode_dir() -> int = 493;

/// Return default file mode 0644 in decimal.
fn ae_mode_file() -> int = 420;

/// Return arena size (1 MiB) for single-mmap operation.
fn ae_arena_sz() -> int = 1048576;

/// Return offset of project root path buffer.
fn ae_o_root() -> int = 0;

/// Return offset of joined file path buffer.
fn ae_o_path() -> int = 4096;

/// Return offset of file read / summary buffer (4 KiB).
fn ae_o_buf() -> int = 8192;

/// Return offset of decimal formatting buffer.
fn ae_o_num() -> int = 16384;

/// Return offset of scratch cfg slot (16 B pointer pair).
fn ae_o_cfg() -> int = 20480;

/// Return offset of selftest scratch buffer.
fn ae_o_test() -> int = 24576;

/// Read an unsigned byte from buffer at offset.
effect(mmap) fn ae_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Write a single unsigned byte to buffer at offset.
effect(mmap) fn ae_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// Return stderr file descriptor for multi-part diagnostic writes.
fn ae_stderr_fd() -> int = 2;
/// Write a byte slice to fd ignoring short-write return value in diagnostics.
effect(write) fn ae_put(fd:int, ptr:int, len:int) -> int =
  len <= 0 ? 0 : (sys_write(fd, ptr, len) & 0);

/// Measure length of a NUL-terminated string up to cap bytes.
effect(mmap) fn ae_strlen_step(acc:int, i:int, ptr:int) -> int =
  let done = acc >> 32 in
  let len = acc & 4294967295 in
  done != 0 ? acc : (
    ae_ub(ptr, i) == 0 ? ((1 << 32) | len) : (len + 1)
  );

/// Return length of NUL-terminated C string at ptr (max 4000 bytes).
effect(mmap) fn ae_strlen(ptr:int) -> int =
  iterate(ae_strlen_step, 4000, 0, ptr) & 4294967295;

/// Copy one byte step from src to dst stored in cfg.
effect(mmap) fn ae_copy_step(acc:int, i:int, cfg:int) -> int =
  let src = buf_u64(cfg, 0) in
  let dst = buf_u64(cfg, 8) in
  acc + ae_sb(dst, i, ae_ub(src, i));

/// Copy n bytes from src to dst using cfg slot.
effect(mmap) fn ae_memcpy(cfg:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (
    let u0 = buf_set_u64(cfg, 0, src) & 0 in
    let u1 = buf_set_u64(cfg, 8, dst) & 0 in
    let u2 = iterate(ae_copy_step, n, 0, cfg) in
    n + ((u0 + u1 + u2) & 0)
  );

/// Step helper comparing two NUL-terminated strings byte by byte.
effect(mmap) fn ae_streq_step(acc:int, i:int, cfg:int) -> int =
  let done = acc >> 16 in
  done != 0 ? acc : (
    let a = buf_u64(cfg, 0) in
    let b = buf_u64(cfg, 8) in
    let ca = ae_ub(a, i) in
    let cb = ae_ub(b, i) in
    ca != cb ? ((1 << 16) | 0) : (ca == 0 ? ((1 << 16) | 1) : 0)
  );

/// Return 1 if NUL-terminated strings a and b are equal, else 0.
effect(mmap) fn ae_streq(cfg:int, a:int, b:int) -> int =
  let u0 = buf_set_u64(cfg, 0, a) & 0 in
  let u1 = buf_set_u64(cfg, 8, b) & 0 in
  iterate(ae_streq_step, 256, 0, cfg + ((u0 + u1) & 0)) & 1;

/// Build `<root>/<rel>` into dst and NUL-terminate, returning total length.
effect(mmap) fn ae_join_path(cfg:int, dst:int, root:int, rlen:int, rel:int, rel_len:int) -> int =
  let rr = (rlen > 1 && ae_ub(root, rlen - 1) == 47) ? (rlen - 1) : rlen in
  let u0 = ae_memcpy(cfg, dst, root, rr) in
  let need_slash = (rr == 0 || (rr == 1 && ae_ub(root, 0) == 47)) ? 0 : 1 in
  let u1 = need_slash != 0 ? ae_sb(dst, rr, 47) : 0 in
  let off = rr + need_slash in
  let u2 = ae_memcpy(cfg, dst + off, rel, rel_len) in
  let u3 = ae_sb(dst, off + rel_len, 0) in
  (off + rel_len) + ((u0 + u1 + u2 + u3) & 0);

/// Format unsigned decimal integer into reverse buffer step.
effect(mmap) fn ae_u64_fmt_step(acc:int, _i:int, dst:int) -> int =
  let v = acc >> 8 in
  let n = acc & 255 in
  (v == 0 && n > 0) ? acc : (
    let d = v % 10 in
    let u = ae_sb(dst, 31 - n, 48 + d) in
    ((v / 10) << 8) | (n + 1 + (u & 0))
  );

/// Write non-negative integer v in decimal to fd using buf at mem+ae_o_num().
effect(mmap, write) fn ae_put_u64(mem:int, fd:int, v:int) -> int =
  let dst = mem + ae_o_num() in
  let r = iterate(ae_u64_fmt_step, 24, (v << 8), dst) in
  let n = r & 255 in
  ae_put(fd, dst + (32 - n), n);

/// Write JSON-safe escaped string (escaping backslash and double-quote) to fd.
effect(mmap, write) fn ae_put_jstr_step(acc:int, i:int, cfg:int) -> int =
  let ptr = buf_u64(cfg, 0) in
  let fd = buf_u64(cfg, 8) in
  let tmp = buf_u64(cfg, 16) in
  let c = ae_ub(ptr, i) in
  (c == 34 || c == 92) ? (
    let u0 = ae_sb(tmp, 0, 92) in
    let u1 = ae_sb(tmp, 1, c) in
    acc + ae_put(fd, tmp + ((u0 + u1) & 0), 2)
  ) : (
    c < 32 ? acc : (
      let u0 = ae_sb(tmp, 0, c) in
      acc + ae_put(fd, tmp + (u0 & 0), 1)
    )
  );

/// Write JSON-safe string slice ptr[0..len-1] to fd.
effect(mmap, write) fn ae_put_jstr(mem:int, fd:int, ptr:int, len:int) -> int =
  len <= 0 ? 0 : (
    let _il = ae_init_lits(mem) in
    let cfg = mem + ae_o_cfg() + (_il & 0) in
    let u0 = buf_set_u64(cfg, 0, ptr) & 0 in
    let u1 = buf_set_u64(cfg, 8, fd) & 0 in
    let u2 = buf_set_u64(cfg, 16, mem + ae_o_num() + 64) & 0 in
    iterate(ae_put_jstr_step, len, 0, cfg + ((u0 + u1 + u2) & 0)) & 0
  );

/// Return 1 if file exists and is non-empty (O_NOFOLLOW).
effect(fs_ro, mmap, read, close) fn ae_file_nonempty(mem:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, ae_o_ronly_nf(), 0) in
  fd < 0 ? 0 : (
    let nr = sys_read(fd, mem + ae_o_buf(), 1) in
    let cl = sys_close(fd) in
    (nr > 0 ? 1 : 0) + (cl & 0)
  );

/// Return 1 if path exists (even if empty, O_NOFOLLOW).
effect(fs_ro, close) fn ae_file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, ae_o_ronly_nf(), 0) in
  fd < 0 ? 0 : (
    let cl = sys_close(fd) in
    1 + (cl & 0)
  );

/// Read up to 4096 bytes of path into dst (O_NOFOLLOW). Returns bytes read or -1.
effect(fs_ro, mmap, read, close) fn ae_read_small(path:int, dst:int) -> int =
  let fd = sys_openat(0 - 100, path, ae_o_ronly_nf(), 0) in
  fd < 0 ? (0 - 1) : (
    let nr = sys_read(fd, dst, 4096) in
    let cl = sys_close(fd) in
    nr + (cl & 0)
  );

/// Create path with content if it does not already exist. Returns 1=created, 0=skipped, -1=error.
effect(fs_rw, fs_ro, write, close) fn ae_create_if_missing(path:int, content:int, clen:int) -> int =
  ae_file_exists(path) == 1 ? 0 : (
    let fd = sys_openat(0 - 100, path, ae_o_creat_excl_nf(), ae_mode_file()) in
    fd < 0 ? (0 - 1) : (
      let nw = sys_write(fd, content, clen) in
      let cl = sys_close(fd) in
      (nw == clen ? 1 : (0 - 1)) + (cl & 0)
    )
  );

/// Check one required Atlas file relative to root; returns 1 if valid, 0 if missing/empty.
effect(fs_ro, mmap, read, close) fn ae_check_rel(mem:int, root:int, rlen:int, rel:int, rel_len:int) -> int =
  let p = mem + ae_o_path() in
  let pl = ae_join_path(mem + ae_o_cfg(), p, root, rlen, rel, rel_len) in
  ae_file_nonempty(mem, p + (pl & 0));

/// Parse decimal integer starting at buf[pos..blen-1].
effect(mmap) fn ae_parse_uint_step(acc:int, i:int, cfg:int) -> int =
  let done = acc >> 48 in
  done != 0 ? acc : (
    let buf = buf_u64(cfg, 0) in
    let blen = buf_u64(cfg, 8) in
    let pos = buf_u64(cfg, 16) + i in
    pos >= blen ? ((1 << 48) | (acc & 281474976710655)) : (
      let c = ae_ub(buf, pos) in
      (c >= 48 && c <= 57) ? ((acc & 281474976710655) * 10 + (c - 48)) : ((1 << 48) | (acc & 281474976710655))
    )
  );

/// Parse decimal unsigned int from buf[pos..blen-1].
effect(mmap) fn ae_parse_uint(cfg:int, buf:int, blen:int, pos:int) -> int =
  let u0 = buf_set_u64(cfg, 0, buf) & 0 in
  let u1 = buf_set_u64(cfg, 8, blen) & 0 in
  let u2 = buf_set_u64(cfg, 16, pos) & 0 in
  iterate(ae_parse_uint_step, 20, 0, cfg + ((u0 + u1 + u2) & 0)) & 281474976710655;

/// Compare buf[pos..pos+klen-1] with key[0..klen-1].
effect(mmap) fn ae_match_at_step(acc:int, i:int, cfg:int) -> int =
  acc == 0 ? 0 : (
    let buf = buf_u64(cfg, 0) in
    let key = buf_u64(cfg, 8) in
    let pos = buf_u64(cfg, 16) in
    ae_ub(buf, pos + i) == ae_ub(key, i) ? 1 : 0
  );

/// Return 1 if buf[pos..pos+klen-1] equals key[0..klen-1].
effect(mmap) fn ae_match_at(cfg:int, buf:int, blen:int, pos:int, key:int, klen:int) -> int =
  pos + klen > blen ? 0 : (
    let u0 = buf_set_u64(cfg, 0, buf) & 0 in
    let u1 = buf_set_u64(cfg, 8, key) & 0 in
    let u2 = buf_set_u64(cfg, 16, pos) & 0 in
    iterate(ae_match_at_step, klen, 1, cfg + ((u0 + u1 + u2) & 0))
  );

/// Find value for TSV key line `<key>\t<uint>\n` in buf[0..blen-1]. Returns val or -1.
effect(mmap) fn ae_tsv_get_step(acc:int, i:int, cfg:int) -> int =
  let found = acc >> 48 in
  found != 0 ? acc : (
    let buf = buf_u64(cfg, 0) in
    let blen = buf_u64(cfg, 8) in
    let key = buf_u64(cfg, 16) in
    let klen = buf_u64(cfg, 24) in
    let at_sol = (i == 0 || ae_ub(buf, i - 1) == 10) ? 1 : 0 in
    (at_sol == 1 && i + klen + 1 < blen && ae_ub(buf, i + klen) == 9) ? (
      ae_match_at(cfg + 32, buf, blen, i, key, klen) == 1 ? (
        (1 << 48) | ae_parse_uint(cfg + 32, buf, blen, i + klen + 1)
      ) : 0
    ) : 0
  );

/// Lookup unsigned integer value by key in TSV buffer. Returns -1 if absent.
effect(mmap) fn ae_tsv_get(mem:int, buf:int, blen:int, key:int, klen:int) -> int =
  let cfg = mem + ae_o_cfg() + 64 in
  let u0 = buf_set_u64(cfg, 0, buf) & 0 in
  let u1 = buf_set_u64(cfg, 8, blen) & 0 in
  let u2 = buf_set_u64(cfg, 16, key) & 0 in
  let u3 = buf_set_u64(cfg, 24, klen) & 0 in
  let r = iterate(ae_tsv_get_step, blen, 0, cfg + ((u0 + u1 + u2 + u3) & 0)) in
  (r >> 48) != 0 ? (r & 281474976710655) : (0 - 1);

/// Print missing filename entry with optional leading comma.
effect(write) fn ae_put_missing(mem:int, fd:int, first:int, name:int, nlen:int) -> int =
  let u0 = first == 0 ? (sys_write(fd, ",", 1) & 0) : 0 in
  let u1 = ae_put(fd, name, nlen) in
  0 + ((u0 + u1) & 0);

/// Emit missing list for Step 1 mask (bit0=summary, bit1=symbols, bit2=roadmap, bit3=boot).
effect(write) fn ae_emit_missing(mem:int, fd:int, mask:int) -> int =
  let f0 = 1 in
  let f1 = (mask & 1) == 0 ? ae_put_missing(mem, fd, f0, (mem + 32768), 27) : f0 in
  let f2 = (mask & 2) == 0 ? ae_put_missing(mem, fd, f1, (mem + 32800), 27) : f1 in
  let f3 = (mask & 4) == 0 ? ae_put_missing(mem, fd, f2, (mem + 32832), 27) : f2 in
  let f4 = (mask & 8) == 0 ? ae_put_missing(mem, fd, f3, (mem + 32864), 24) : f3 in
  f4 & 0;

/// Emit Step 1 (ATLAS_INIT) diagnostic in text or JSON mode and return exit code 1.
effect(mmap, write) fn ae_emit_step1(mem:int, json:int, root:int, rlen:int, mask:int) -> int =
  json == 1 ? (
    let u0 = (sys_write(1, "{\"ok\":false,\"step\":1,\"total_steps\":4,\"stage\":\"ATLAS_INIT\",\"project\":\"", 69) & 0) in
    let u1 = ae_put_jstr(mem, 1, root, rlen) in
    let u2 = (sys_write(1, "\",\"missing\":\"", 13) & 0) in
    let u3 = ae_emit_missing(mem, 1, mask) in
    let u4 = (sys_write(1, "\",\"action\":\"Initialize canonical Project Atlas before building or porting\",\"next_cmd\":\"gs-atlas-enforce --init-atlas ", 117) & 0) in
    let u5 = ae_put_jstr(mem, 1, root, rlen) in
    let u6 = (sys_write(1, "\",\"contract\":\"PQC-only|zero-libc|PT_LOAD=2 W^X|DET=2/2|DOC_COV=100%|DUP_FNS=0|DEBT_TAGS=0|WHAT|WHY|FIX\"}\n", 105) & 0) in
    1 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6) & 0)
  ) : (
    let u0 = (sys_write(ae_stderr_fd(), "E_ATLAS_NOT_INITIALIZED\nSTEP:    1/4 (ATLAS_INIT)\nPROJECT: ", 59) & 0) in
    let u1 = ae_put(2, root, rlen) in
    let u2 = (sys_write(ae_stderr_fd(), "\nMISSING: ", 10) & 0) in
    let u3 = ae_emit_missing(mem, 2, mask) in
    let u4 = (sys_write(ae_stderr_fd(), "\nWHAT:    Project Atlas is missing or incomplete (evolution/atlas-{summary,symbols,roadmap}.tsv, atlas-boot.txt).\nWHY:     Canonical GS engineering requires an initialized Project Atlas before building/porting (single-source onboarding contract).\nFIX:     gs-atlas-enforce --init-atlas ", 286) & 0) in
    let u5 = ae_put(2, root, rlen) in
    let u6 = (sys_write(ae_stderr_fd(), "\nNEXT:    After init, run `gs-atlas sync` as you add .gs modules.\nCONTRACT: PQC-only | zero-libc | PT_LOAD=2 W^X | DET=2/2 | DOC_COV=100% | DUP_FNS=0 | DEBT_TAGS=0 | WHAT|WHY|FIX\n", 179) & 0) in
    1 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6) & 0)
  );

/// Emit Step 2 (LEASE_CHECK) diagnostic in text or JSON mode and return exit code 1.
effect(mmap, write) fn ae_emit_step2(mem:int, json:int, root:int, rlen:int) -> int =
  json == 1 ? (
    let u0 = (sys_write(1, "{\"ok\":false,\"step\":2,\"total_steps\":4,\"stage\":\"LEASE_CHECK\",\"project\":\"", 70) & 0) in
    let u1 = ae_put_jstr(mem, 1, root, rlen) in
    let u2 = (sys_write(1, "\",\"action\":\"Acquire an exclusive swarm lease before editing project files\",\"next_cmd\":\"gs-fn-lease acquire --owner <agent-id> --scope ", 134) & 0) in
    let u3 = ae_put_jstr(mem, 1, root, rlen) in
    let u4 = (sys_write(1, " --ttl 1800\",\"then_cmd\":\"gs-atlas-enforce --guide --leased ", 59) & 0) in
    let u5 = ae_put_jstr(mem, 1, root, rlen) in
    let u6 = (sys_write(1, "\"}\n", 3) & 0) in
    1 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6) & 0)
  ) : (
    let u0 = (sys_write(ae_stderr_fd(), "E_LEASE_REQUIRED\nSTEP:    2/4 (LEASE_CHECK)\nPROJECT: ", 53) & 0) in
    let u1 = ae_put(2, root, rlen) in
    let u2 = (sys_write(ae_stderr_fd(), "\nWHAT:    No confirmed swarm lease for this edit scope.\nWHY:     Zero-overlap swarm coordination requires an active gs-fn-lease before modifying sources.\nFIX:     gs-fn-lease acquire --owner <agent-id> --scope ", 210) & 0) in
    let u3 = ae_put(2, root, rlen) in
    let u4 = (sys_write(ae_stderr_fd(), " --ttl 1800\nNEXT:    gs-atlas-enforce --guide --leased ", 55) & 0) in
    let u5 = ae_put(2, root, rlen) in
    let u6 = (sys_write(ae_stderr_fd(), "\n", 1) & 0) in
    1 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6) & 0)
  );

/// Emit Step 3 (HYGIENE_DOCS) diagnostic in text or JSON mode and return exit code 1.
effect(mmap, write) fn ae_emit_step3(mem:int, root:int, rlen:int, undoc:int, debt:int, dang:int) -> int =
  let json = ae_ub(mem + ae_o_cfg(), 24) in
  json == 1 ? (
    let u0 = (sys_write(1, "{\"ok\":false,\"step\":3,\"total_steps\":4,\"stage\":\"HYGIENE_DOCS\",\"project\":\"", 71) & 0) in
    let u1 = ae_put_jstr(mem, 1, root, rlen) in
    let u2 = (sys_write(1, "\",\"undocumented_symbols\":", 25) & 0) in
    let u3 = ae_put_u64(mem, 1, undoc) in
    let u4 = (sys_write(1, ",\"code_debt_tags\":", 18) & 0) in
    let u5 = ae_put_u64(mem, 1, debt) in
    let u6 = (sys_write(1, ",\"dangling_roadmap_refs\":", 25) & 0) in
    let u7 = ae_put_u64(mem, 1, dang) in
    let u8 = (sys_write(1, ",\"action\":\"Fix missing /// docstrings, debt tags, or dangling roadmap refs\",\"next_cmd\":\"gs-atlas check\"}\n", 105) & 0) in
    1 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0)
  ) : (
    let u0 = (sys_write(ae_stderr_fd(), "E_ATLAS_HYGIENE_FAIL\nSTEP:    3/4 (HYGIENE_DOCS)\nPROJECT: ", 58) & 0) in
    let u1 = ae_put(2, root, rlen) in
    let u2 = (sys_write(ae_stderr_fd(), "\nDEFECTS: undocumented_symbols=", 31) & 0) in
    let u3 = ae_put_u64(mem, 2, undoc) in
    let u4 = (sys_write(ae_stderr_fd(), " code_debt_tags=", 16) & 0) in
    let u5 = ae_put_u64(mem, 2, debt) in
    let u6 = (sys_write(ae_stderr_fd(), " dangling_roadmap_refs=", 23) & 0) in
    let u7 = ae_put_u64(mem, 2, dang) in
    let u8 = (sys_write(ae_stderr_fd(), "\nWHAT:    Atlas hygiene gates failed (DOC_COV<100%, DEBT_TAGS>0, or dangling refs).\nWHY:     Every canonical GS module must keep 100% /// doc coverage and zero debt tags.\nFIX:     Run `gs-atlas debt` and `gs-atlas check`, fix flagged symbols/tags, then re-run `gs-atlas sync`.\n", 277) & 0) in
    1 + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0)
  );

/// Emit Step 4 (VERIFY_PROMOTE) success diagnostic in text or JSON mode and return 0.
effect(mmap, write) fn ae_emit_step4(mem:int, json:int, root:int, rlen:int, syms:int, docs:int) -> int =
  json == 1 ? (
    let u0 = (sys_write(1, "{\"ok\":true,\"step\":4,\"total_steps\":4,\"stage\":\"VERIFY_PROMOTE\",\"project\":\"", 72) & 0) in
    let u1 = ae_put_jstr(mem, 1, root, rlen) in
    let u2 = (sys_write(1, "\",\"files\":\"4/4\",\"symbols\":", 26) & 0) in
    let u3 = ae_put_u64(mem, 1, syms) in
    let u4 = (sys_write(1, ",\"documented_symbols\":", 22) & 0) in
    let u5 = ae_put_u64(mem, 1, docs) in
    let u6 = (sys_write(1, ",\"debt_tags\":0,\"action\":\"Ready to build DET=2/2 W^X, verify, promote, and release lease\",\"next_cmd\":\"gs-atlas-enforce --selftest && gs-o32-emit <cache> <mod.gs>\"}\n", 163) & 0) in
    (u0 + u1 + u2 + u3 + u4 + u5 + u6) & 0
  ) : (
    let u0 = (sys_write(1, "ATLAS_ENFORCE=PASS step=4/4 stage=VERIFY_PROMOTE project=", 57) & 0) in
    let u1 = ae_put(1, root, rlen) in
    let u2 = (sys_write(1, " files=4/4 symbols=", 19) & 0) in
    let u3 = ae_put_u64(mem, 1, syms) in
    let u4 = (sys_write(1, " doc=", 5) & 0) in
    let u5 = ae_put_u64(mem, 1, docs) in
    let u6 = (sys_write(1, " debt=0\nNEXT:    1) Build DET=2/2 PT_LOAD=2 W^X via gs-o32-emit + gs-o32-link link\n         2) Verify --selftest, strace BRKS=0 FD_DELTA=0, SOAK64 BAD=0/64\n         3) Promote 0755 atomically, export 0600 receipts, release gs-fn-lease\n", 235) & 0) in
    (u0 + u1 + u2 + u3 + u4 + u5 + u6) & 0
  );

/// Run 4-step Swarm-Guided check on root[0..rlen-1]. guide=1 enforces Step 2 lease check.
effect(fs_ro, mmap, read, write, close) fn ae_cmd_check(mem:int, root:int, rlen:int, json:int, guide:int, leased:int) -> int =
  let ok_sum = ae_check_rel(mem, root, rlen, (mem + 32768), 27) in
  let ok_sym = ae_check_rel(mem, root, rlen, (mem + 32800), 27) in
  let ok_rm  = ae_check_rel(mem, root, rlen, (mem + 32832), 27) in
  let ok_bt  = ae_check_rel(mem, root, rlen, (mem + 32864), 24) in
  let mask = ok_sum + (ok_sym << 1) + (ok_rm << 2) + (ok_bt << 3) in
  mask != 15 ? ae_emit_step1(mem, json, root, rlen, mask) : (
    (guide == 1 && leased == 0) ? ae_emit_step2(mem, json, root, rlen) : (
      let p = mem + ae_o_path() in
      let pl = ae_join_path(mem + ae_o_cfg(), p, root, rlen, (mem + 32768), 27) in
      let sbuf = mem + ae_o_buf() in
      let nr = ae_read_small(p + (pl & 0), sbuf) in
      let syms = nr > 0 ? ae_tsv_get(mem, sbuf, nr, (mem + 32896), 7) : 0 in
      let docs = nr > 0 ? ae_tsv_get(mem, sbuf, nr, (mem + 32904), 18) : 0 in
      let debt = nr > 0 ? ae_tsv_get(mem, sbuf, nr, (mem + 32928), 14) : 0 in
      let dang = nr > 0 ? ae_tsv_get(mem, sbuf, nr, (mem + 32944), 21) : 0 in
      let s_v = syms < 0 ? 0 : syms in
      let d_v = docs < 0 ? 0 : docs in
      let b_v = debt < 0 ? 0 : debt in
      let r_v = dang < 0 ? 0 : dang in
      let undoc = s_v > d_v ? (s_v - d_v) : 0 in
      (undoc > 0 || b_v > 0 || r_v > 0) ? (let _uj = ae_sb(mem + ae_o_cfg(), 24, json) in ae_emit_step3(mem + (_uj & 0), root, rlen, undoc, b_v, r_v)) :
        ae_emit_step4(mem, json, root, rlen, s_v, d_v)
    )
  );

/// Create one Atlas bootstrap file if missing; returns 1=created, 0=skipped, -1=error.
effect(fs_rw, fs_ro, mmap, write, close) fn ae_init_one(mem:int, rel:int, rel_len:int, body:int, blen:int) -> int =
  let p = mem + ae_o_path() in
  let root = buf_u64(mem + ae_o_cfg(), 32) in
  let rlen = buf_u64(mem + ae_o_cfg(), 40) in
  let pl = ae_join_path(mem + ae_o_cfg(), p, root, rlen, rel, rel_len) in
  ae_create_if_missing(p + (pl & 0), body, blen);

/// Initialize canonical Project Atlas under `<root>/evolution/` (idempotent, never overwrites).
effect(fs_rw, fs_ro, mmap, write, close) fn ae_cmd_init(mem:int, root:int, rlen:int, json:int) -> int =
  let p = mem + ae_o_path() in
  let pl = ae_join_path(mem + ae_o_cfg(), p, root, rlen, (mem + 32968), 9) in
  let mk = sys_mkdirat(0 - 100, p + (pl & 0), ae_mode_dir()) in
  (mk < 0 && mk != (0 - 17)) ? (
    let u0 = (sys_write(ae_stderr_fd(), "E_ATLAS_INIT_MKDIR\nPROJECT: ", 28) & 0) in
    let u1 = ae_put(2, root, rlen) in
    let u2 = (sys_write(ae_stderr_fd(), "\nWHAT: Failed to create evolution/ directory.\nWHY:  Target directory is missing or not writable.\nFIX:  Ensure the project directory exists and is writable, then retry.\n", 168) & 0) in
    1 + ((u0 + u1 + u2) & 0)
  ) : (
    let _ur = buf_set_u64(mem + ae_o_cfg(), 32, root) in
    let _ul = buf_set_u64(mem + ae_o_cfg(), 40, rlen) in
    let r0 = ae_init_one(mem + ((_ur + _ul) & 0), (mem + 32768), 27, (mem + 32984), 193) in
    let r1 = ae_init_one(mem, (mem + 32800), 27, (mem + 33184), 35) in
    let r2 = ae_init_one(mem, (mem + 32832), 27, (mem + 33224), 197) in
    let r3 = ae_init_one(mem, (mem + 32864), 24, (mem + 33424), 407) in
    let r4 = ae_init_one(mem, (mem + 33832), 24, (mem + 33864), 21) in
    let r5 = ae_init_one(mem, (mem + 33888), 26, (mem + 33920), 14) in
    let r6 = ae_init_one(mem, (mem + 33936), 27, (mem + 33968), 26) in
    let bad = (r0 < 0 ? 1 : 0) + (r1 < 0 ? 1 : 0) + (r2 < 0 ? 1 : 0) + (r3 < 0 ? 1 : 0) + (r4 < 0 ? 1 : 0) + (r5 < 0 ? 1 : 0) + (r6 < 0 ? 1 : 0) in
    let cre = (r0 == 1 ? 1 : 0) + (r1 == 1 ? 1 : 0) + (r2 == 1 ? 1 : 0) + (r3 == 1 ? 1 : 0) + (r4 == 1 ? 1 : 0) + (r5 == 1 ? 1 : 0) + (r6 == 1 ? 1 : 0) in
    let skp = (r0 == 0 ? 1 : 0) + (r1 == 0 ? 1 : 0) + (r2 == 0 ? 1 : 0) + (r3 == 0 ? 1 : 0) + (r4 == 0 ? 1 : 0) + (r5 == 0 ? 1 : 0) + (r6 == 0 ? 1 : 0) in
    bad > 0 ? (
      let u0 = (sys_write(ae_stderr_fd(), "E_ATLAS_INIT_WRITE\nWHAT: Failed to write one or more evolution/atlas-* files.\n", 78) & 0) in
      1 + (u0 & 0)
    ) : (
      json == 1 ? (
        let u0 = (sys_write(1, "{\"ok\":true,\"step\":1,\"total_steps\":4,\"stage\":\"ATLAS_INIT_DONE\",\"project\":\"", 73) & 0) in
        let u1 = ae_put_jstr(mem, 1, root, rlen) in
        let u2 = (sys_write(1, "\",\"created\":", 12) & 0) in
        let u3 = ae_put_u64(mem, 1, cre) in
        let u4 = (sys_write(1, ",\"skipped\":", 11) & 0) in
        let u5 = ae_put_u64(mem, 1, skp) in
        let u6 = (sys_write(1, ",\"next_cmd\":\"gs-atlas-enforce --guide ", 38) & 0) in
        let u7 = ae_put_jstr(mem, 1, root, rlen) in
        let u8 = (sys_write(1, "\"}\n", 3) & 0) in
        (u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0
      ) : (
        let u0 = (sys_write(1, "ATLAS_INIT=PASS project=", 24) & 0) in
        let u1 = ae_put(1, root, rlen) in
        let u2 = (sys_write(1, " created=", 9) & 0) in
        let u3 = ae_put_u64(mem, 1, cre) in
        let u4 = (sys_write(1, " skipped=", 9) & 0) in
        let u5 = ae_put_u64(mem, 1, skp) in
        let u6 = (sys_write(1, "\nNEXT:    gs-atlas-enforce --guide ", 35) & 0) in
        let u7 = ae_put(1, root, rlen) in
        let u8 = (sys_write(1, "\n", 1) & 0) in
        (u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + u8) & 0
      )
    )
  );

/// Run 16 pure in-memory deterministic self-tests for gs-atlas-enforce.
effect(mmap, write) fn ae_cmd_selftest(mem:int) -> int =
  let cfg = mem + ae_o_cfg() in
  let out = mem + ae_o_path() in
  let tbuf = mem + ae_o_test() in
  let u_t = ae_memcpy(cfg, tbuf, (cfg + 13520), 62) in
  let b0 = ae_streq(cfg, (cfg + 13584), (cfg + 13584)) == 1 ? 0 : 1 in
  let b1 = ae_streq(cfg, (cfg + 13600), (cfg + 13608)) == 0 ? 0 : 1 in
  let b2 = ae_strlen((mem + 32864)) == 24 ? 0 : 1 in
  let l3 = ae_join_path(cfg, out, (cfg + 13624), 10, (cfg + 12288), 27) in
  let b3 = (l3 == 38 && ae_streq(cfg, out, (cfg + 13640)) == 1) ? 0 : 1 in
  let l4 = ae_join_path(cfg, out, (cfg + 13680), 11, (cfg + 12488), 9) in
  let b4 = (l4 == 20 && ae_streq(cfg, out, (cfg + 13696)) == 1) ? 0 : 1 in
  let l5 = ae_join_path(cfg, out, (cfg + 13720), 1, (cfg + 12488), 9) in
  let b5 = (l5 == 10 && ae_streq(cfg, out, (cfg + 13728)) == 1) ? 0 : 1 in
  let b6 = ae_o_ronly_nf() == 131072 ? 0 : 1 in
  let b7 = ae_o_creat_excl_nf() == 131265 ? 0 : 1 in
  let b8 = ae_mode_dir() == 493 ? 0 : 1 in
  let b9 = ae_mode_file() == 420 ? 0 : 1 in
  let b10 = ae_tsv_get(mem, tbuf + (u_t & 0), 62, (mem + 32896), 7) == 12 ? 0 : 1 in
  let b11 = ae_tsv_get(mem, tbuf + (u_t & 0), 62, (mem + 32904), 18) == 10 ? 0 : 1 in
  let b12 = ae_tsv_get(mem, tbuf + (u_t & 0), 62, (mem + 32928), 14) == 3 ? 0 : 1 in
  let b13 = ae_tsv_get(mem, tbuf + (u_t & 0), 62, (mem + 34224), 11) == (0 - 1) ? 0 : 1 in
  let b14 = ae_parse_uint(cfg, (cfg + 13760), 4, 0) == 420 ? 0 : 1 in
  let b15 = ae_match_at(cfg, (cfg + 13768), 9, 0, (cfg + 12416), 7) == 1 ? 0 : 1 in
  let bad = b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7 + b8 + b9 + b10 + b11 + b12 + b13 + b14 + b15 in
  let u0 = ae_put(1, bad == 0 ? (mem + 34264) : (mem + 34304), bad == 0 ? 35 : 17) in
  (bad == 0 ? 0 : 1) + (u0 & 0);

/// Print CLI usage text to stdout or stderr and return exit code rc.
effect(write) fn ae_usage(fd:int, rc:int) -> int =
  let u = (sys_write(fd, "usage: gs-atlas-enforce [--check-atlas|--check|--guide|--init-atlas|--selftest|--help] [--json] [--leased] [project_dir]\n", 121) & 0) in
  rc + (u & 0);

/// Parse argv[i] step into packed state: bit0=init, bit1=guide, bit2=json, bit3=leased, bit4=selftest, bit5=help, bit6=err, bits32..47=dir_idx.
effect(mmap) fn ae_parse_step(acc:int, idx:int, cfg:int) -> int =
  let i = idx + 1 in
  let argc = buf_u64(cfg, 0) in
  i >= argc ? acc : (
    let a = cli_argv_ptr(i) in
    ae_streq(cfg + 16, a, (cfg + 13608)) == 1 ? (acc | 1) : (
      ae_streq(cfg + 16, a, (cfg + 13600)) == 1 ? (acc | 2) : (
        ae_streq(cfg + 16, a, (cfg + 13848)) == 1 ? (acc | 4) : (
          ae_streq(cfg + 16, a, (cfg + 13856)) == 1 ? (acc | 8) : (
            ae_streq(cfg + 16, a, (cfg + 13872)) == 1 ? (acc | 16) : (
              (ae_streq(cfg + 16, a, (cfg + 13888)) == 1 || ae_streq(cfg + 16, a, (cfg + 13896)) == 1) ? (acc | 32) : (
                (ae_streq(cfg + 16, a, (cfg + 13584)) == 1 || ae_streq(cfg + 16, a, (cfg + 13904)) == 1) ? acc : (
                  ae_ub(a, 0) == 45 ? (acc | 64) : ((acc & 4294967295) | (i << 32))
                )
              )
            )
          )
        )
      )
    )
  );

/// Copy project directory into mem+ae_o_root() and dispatch selected mode.
effect(fs_rw, fs_ro, mmap, read, write, close) fn ae_dispatch(mem:int, flags:int, dir_ptr:int) -> int =
  let rbuf = mem + ae_o_root() in
  let dl = ae_strlen(dir_ptr) in
  let u = ae_memcpy(mem + ae_o_cfg(), rbuf, dir_ptr, dl) in
  let z = ae_sb(rbuf, dl, 0) in
  let p = rbuf + ((u + z) & 0) in
  let json = (flags & 4) != 0 ? 1 : 0 in
  let guide = (flags & 2) != 0 ? 1 : 0 in
  let leased = (flags & 8) != 0 ? 1 : 0 in
  (flags & 1) != 0 ? ae_cmd_init(mem, p, dl, json) : ae_cmd_check(mem, p, dl, json, guide, leased);

/// Main CLI entrypoint for gs-atlas-enforce.
/// Initialize packed literal table in mmap arena.
/// Write literal table chunk 0 into arena.
effect(mmap) fn ae_init_lits_0(mem:int) -> int =
  (buf_set_u64(mem, 32768, 8028075858443859557) +
  buf_set_u64(mem, 32776, 3275068472465370990) +
  buf_set_u64(mem, 32784, 3348833560699958643) +
  buf_set_u64(mem, 32792, 7762804) +
  buf_set_u64(mem, 32800, 8028075858443859557) +
  buf_set_u64(mem, 32808, 3275068472465370990) +
  buf_set_u64(mem, 32816, 3347138173714921843) +
  buf_set_u64(mem, 32824, 7762804) +
  buf_set_u64(mem, 32832, 8028075858443859557) +
  buf_set_u64(mem, 32840, 3275068472465370990) +
  buf_set_u64(mem, 32848, 3346281645599715186) +
  buf_set_u64(mem, 32856, 7762804) +
  buf_set_u64(mem, 32864, 8028075858443859557) +
  buf_set_u64(mem, 32872, 3275068472465370990) +
  buf_set_u64(mem, 32880, 8392585648475696994) +
  buf_set_u64(mem, 32896, 32488847970236787) +
  buf_set_u64(mem, 32904, 8389754676633104228) +
  buf_set_u64(mem, 32912, 8026097854321747045) +
  buf_set_u64(mem, 32920, 29548) +
  buf_set_u64(mem, 32928, 7090183549250465635) +
  buf_set_u64(mem, 32936, 126887853842292) +
  buf_set_u64(mem, 32944, 7453010347657421156) +
  buf_set_u64(mem, 32952, 8097873882887713375) +
  buf_set_u64(mem, 32960, 495639163487) +
  buf_set_u64(mem, 32968, 8028075858443859557) +
  buf_set_u64(mem, 32976, 110) +
  buf_set_u64(mem, 32984, 7022811085928079395) +
  buf_set_u64(mem, 32992, 7376741601049408876) +
  buf_set_u64(mem, 33000, 8289490881277684841) +
  buf_set_u64(mem, 33008, 7815263158110479476) +
  buf_set_u64(mem, 33016, 8241991982122627941) +
  buf_set_u64(mem, 33024, 681013765644186484) +
  buf_set_u64(mem, 33032, 7451598600630831664) +
  buf_set_u64(mem, 33040, 680999484962266990) +
  buf_set_u64(mem, 33048, 7813572100839639600) +
  buf_set_u64(mem, 33056, 8458727000590256499) +
  buf_set_u64(mem, 33064, 8313473824057091437) +
  buf_set_u64(mem, 33072, 3461424698173320569) +
  buf_set_u64(mem, 33080, 7306069384583144202) +
  buf_set_u64(mem, 33088, 681001636924978274) +
  buf_set_u64(mem, 33096, 7020377763784821296) +
  buf_set_u64(mem, 33104, 3461409313600593776) +
  buf_set_u64(mem, 33112, 8097873882887713290) +
  buf_set_u64(mem, 33120, 734378583991021407) +
  buf_set_u64(mem, 33128, 7453010347657421156) +
  buf_set_u64(mem, 33136, 8097873882887713375) +
  buf_set_u64(mem, 33144, 734097130505204319) +
  buf_set_u64(mem, 33152, 681013748599382371) +
  buf_set_u64(mem, 33160, 7234315324642101808) +
  buf_set_u64(mem, 33168, 3461424668058674783) +
  buf_set_u64(mem, 33176, 10)) & 0;
/// Write literal table chunk 1 into arena.
effect(mmap) fn ae_init_lits_1(mem:int) -> int =
  (buf_set_u64(mem, 33184, 7798657221044609059) +
  buf_set_u64(mem, 33192, 7092458523164241513) +
  buf_set_u64(mem, 33200, 7280463975220341871) +
  buf_set_u64(mem, 33208, 7208419622304179814) +
  buf_set_u64(mem, 33216, 680815) +
  buf_set_u64(mem, 33224, 7022364203153956899) +
  buf_set_u64(mem, 33232, 7454127484254254452) +
  buf_set_u64(mem, 33240, 677919705765213285) +
  buf_set_u64(mem, 33248, 8388363364659913063) +
  buf_set_u64(mem, 33256, 7598263500297299308) +
  buf_set_u64(mem, 33264, 8387223622006366051) +
  buf_set_u64(mem, 33272, 7164775539133539593) +
  buf_set_u64(mem, 33280, 7311041359051448165) +
  buf_set_u64(mem, 33288, 7378429318900640114) +
  buf_set_u64(mem, 33296, 8314892193989223433) +
  buf_set_u64(mem, 33304, 7308910564052201311) +
  buf_set_u64(mem, 33312, 5263137189351153522) +
  buf_set_u64(mem, 33320, 4705228349605431630) +
  buf_set_u64(mem, 33328, 5911342045507553619) +
  buf_set_u64(mem, 33336, 7236491051438195013) +
  buf_set_u64(mem, 33344, 7020113879886948105) +
  buf_set_u64(mem, 33352, 7165912442829352307) +
  buf_set_u64(mem, 33360, 7162245557571625061) +
  buf_set_u64(mem, 33368, 680995087099964779) +
  buf_set_u64(mem, 33376, 7021802808247545666) +
  buf_set_u64(mem, 33384, 7162247809294409840) +
  buf_set_u64(mem, 33392, 680995087097864308) +
  buf_set_u64(mem, 33400, 4428849756158259044) +
  buf_set_u64(mem, 33408, 3245174523799023665) +
  buf_set_u64(mem, 33416, 43705249033) +
  buf_set_u64(mem, 33424, 5773706287237643581) +
  buf_set_u64(mem, 33432, 4692843459622096722) +
  buf_set_u64(mem, 33440, 4702646555205782612) +
  buf_set_u64(mem, 33448, 2327306864692186958) +
  buf_set_u64(mem, 33456, 5782977202652925762) +
  buf_set_u64(mem, 33464, 4412718571521332563) +
  buf_set_u64(mem, 33472, 3539952888158816829) +
  buf_set_u64(mem, 33480, 7814978101232214074) +
  buf_set_u64(mem, 33488, 8245922067068580705) +
  buf_set_u64(mem, 33496, 7597125264172148067) +
  buf_set_u64(mem, 33504, 2338319749972307316) +
  buf_set_u64(mem, 33512, 7217053855440790588) +
  buf_set_u64(mem, 33520, 7310559398238449263) +
  buf_set_u64(mem, 33528, 3275074742141460592) +
  buf_set_u64(mem, 33536, 7310293708386954854) +
  buf_set_u64(mem, 33544, 7310021098310164768) +
  buf_set_u64(mem, 33552, 8243116152216956192) +
  buf_set_u64(mem, 33560, 3255293558003416096) +
  buf_set_u64(mem, 33568, 7222683522445566835) +
  buf_set_u64(mem, 33576, 8391381677535818345) +
  buf_set_u64(mem, 33584, 5983648038574432364) +
  buf_set_u64(mem, 33592, 7431003376423298420)) & 0;
/// Write literal table chunk 2 into arena.
effect(mmap) fn ae_init_lits_2(mem:int) -> int =
  (buf_set_u64(mem, 33600, 3275068472465370483) +
  buf_set_u64(mem, 33608, 2334381325007875685) +
  buf_set_u64(mem, 33616, 2334382385965509933) +
  buf_set_u64(mem, 33624, 7234315238591180077) +
  buf_set_u64(mem, 33632, 2891379621887228960) +
  buf_set_u64(mem, 33640, 3399988058797387825) +
  buf_set_u64(mem, 33648, 3467820587176387616) +
  buf_set_u64(mem, 33656, 5983640634758882336) +
  buf_set_u64(mem, 33664, 7431003380718265716) +
  buf_set_u64(mem, 33672, 7882756416416460147) +
  buf_set_u64(mem, 33680, 3275074741888644201) +
  buf_set_u64(mem, 33688, 7741240722832110447) +
  buf_set_u64(mem, 33696, 4911211039433518112) +
  buf_set_u64(mem, 33704, 5773669900576707653) +
  buf_set_u64(mem, 33712, 3620124722769715028) +
  buf_set_u64(mem, 33720, 7946894190164465440) +
  buf_set_u64(mem, 33728, 8319395776320135542) +
  buf_set_u64(mem, 33736, 7957628833737220154) +
  buf_set_u64(mem, 33744, 8243128972911606124) +
  buf_set_u64(mem, 33752, 8944258134284447087) +
  buf_set_u64(mem, 33760, 4909060072197216032) +
  buf_set_u64(mem, 33768, 8944204038245536837) +
  buf_set_u64(mem, 33776, 6219263686852166688) +
  buf_set_u64(mem, 33784, 2340781250420158781) +
  buf_set_u64(mem, 33792, 4418961723534366020) +
  buf_set_u64(mem, 33800, 6071491406553948208) +
  buf_set_u64(mem, 33808, 2319421235982849119) +
  buf_set_u64(mem, 33816, 6304006217775128700) +
  buf_set_u64(mem, 33824, 2911821505517896) +
  buf_set_u64(mem, 33832, 8028075858443859557) +
  buf_set_u64(mem, 33840, 3275068472465370990) +
  buf_set_u64(mem, 33848, 8535293461667145060) +
  buf_set_u64(mem, 33864, 7798657221044609059) +
  buf_set_u64(mem, 33872, 677617419944291945) +
  buf_set_u64(mem, 33880, 44903720308) +
  buf_set_u64(mem, 33888, 8028075858443859557) +
  buf_set_u64(mem, 33896, 3275068472465370990) +
  buf_set_u64(mem, 33904, 8371739144219881077) +
  buf_set_u64(mem, 33912, 30323) +
  buf_set_u64(mem, 33920, 8217210511413354531) +
  buf_set_u64(mem, 33928, 11469432512869) +
  buf_set_u64(mem, 33936, 8028075858443859557) +
  buf_set_u64(mem, 33944, 3275068472465370990) +
  buf_set_u64(mem, 33952, 3347144728002716003) +
  buf_set_u64(mem, 33960, 7762804) +
  buf_set_u64(mem, 33968, 8243113905717714979) +
  buf_set_u64(mem, 33976, 677058835338322697) +
  buf_set_u64(mem, 33984, 7956009214792198502) +
  buf_set_u64(mem, 33992, 2661) +
  buf_set_u64(mem, 34000, 7022811085928079395) +
  buf_set_u64(mem, 34008, 7092458523181020524)) & 0;
/// Write literal table chunk 3 into arena.
effect(mmap) fn ae_init_lits_3(mem:int) -> int =
  (buf_set_u64(mem, 34016, 7208629339753245807) +
  buf_set_u64(mem, 34024, 7310589477036319599) +
  buf_set_u64(mem, 34032, 7813572100839661412) +
  buf_set_u64(mem, 34040, 7237112021617019251) +
  buf_set_u64(mem, 34048, 8385548997143846757) +
  buf_set_u64(mem, 34056, 11214318167905) +
  buf_set_u64(mem, 34064, 3272818841408974125) +
  buf_set_u64(mem, 34072, 495555736673) +
  buf_set_u64(mem, 34080, 28539376751815981) +
  buf_set_u64(mem, 34088, 7002380991803764013) +
  buf_set_u64(mem, 34096, 1935764596) +
  buf_set_u64(mem, 34104, 8536974619174597679) +
  buf_set_u64(mem, 34112, 28272) +
  buf_set_u64(mem, 34120, 8536974619174597679) +
  buf_set_u64(mem, 34128, 8461260354216750704) +
  buf_set_u64(mem, 34136, 7814978109738805620) +
  buf_set_u64(mem, 34144, 7020387745351431009) +
  buf_set_u64(mem, 34152, 130238242519410) +
  buf_set_u64(mem, 34160, 8536974619174597679) +
  buf_set_u64(mem, 34168, 3108464) +
  buf_set_u64(mem, 34176, 8536974619174597679) +
  buf_set_u64(mem, 34184, 8461260354216750704) +
  buf_set_u64(mem, 34192, 1852795252) +
  buf_set_u64(mem, 34200, 47) +
  buf_set_u64(mem, 34208, 7598827579867817263) +
  buf_set_u64(mem, 34216, 28271) +
  buf_set_u64(mem, 34224, 6874584755391916397) +
  buf_set_u64(mem, 34232, 7955819) +
  buf_set_u64(mem, 34240, 170930740) +
  buf_set_u64(mem, 34248, 681007194311588211) +
  buf_set_u64(mem, 34256, 49) +
  buf_set_u64(mem, 34264, 6072625008190899521) +
  buf_set_u64(mem, 34272, 6004214541097128773) +
  buf_set_u64(mem, 34280, 3548119025427248160) +
  buf_set_u64(mem, 34288, 7233170367021395766) +
  buf_set_u64(mem, 34296, 667709) +
  buf_set_u64(mem, 34304, 6072625008190899521) +
  buf_set_u64(mem, 34312, 5496996590114853701) +
  buf_set_u64(mem, 34320, 10) +
  buf_set_u64(mem, 34328, 121424956763437) +
  buf_set_u64(mem, 34336, 7234315238591180077) +
  buf_set_u64(mem, 34352, 7310580710873705773) +
  buf_set_u64(mem, 34360, 29811) +
  buf_set_u64(mem, 34368, 123610860105005) +
  buf_set_u64(mem, 34376, 26669) +
  buf_set_u64(mem, 34384, 30227109702217005) +
  buf_set_u64(mem, 34392, 46)) & 0;
/// Populate all packed literals in arena.
effect(mmap) fn ae_init_lits(mem:int) -> int = (ae_init_lits_0(mem) + ae_init_lits_1(mem) + ae_init_lits_2(mem) + ae_init_lits_3(mem)) & 0;

/// Allocate arena, parse CLI flags, and dispatch gs-atlas-enforce.
effect(mmap, fs_ro, fs_rw, read, write, close, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(ae_arena_sz()) in
  mem < 0 ? 12 : (
    let _il = ae_init_lits(mem) in
    let cfg = mem + ae_o_cfg() + (_il & 0) in
    let argc = cli_argc() in
    let u0 = buf_set_u64(cfg, 0, argc) & 0 in
    let st = argc <= 1 ? 0 : iterate(ae_parse_step, 16, 0, cfg + (u0 & 0)) in
    let rc = (st & 64) != 0 ? ae_usage(2, 2) : (
      (st & 32) != 0 ? ae_usage(1, 0) : (
        (st & 16) != 0 ? ae_cmd_selftest(mem) : (
          let di = st >> 32 in
          di > 0 ? ae_dispatch(mem, st & 65535, cli_argv_ptr(di)) : ae_dispatch(mem, st & 65535, (mem + 34392))
        )
      )
    ) in
    let um = sys_munmap(mem, ae_arena_sz()) in
    rc + (um & 0)
  );
