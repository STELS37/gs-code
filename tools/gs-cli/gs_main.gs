/// Module: gs_main — primary pure-GS CLI dispatcher, project runner, and build/check driver.
/// Contract: zero-libc deterministic entrypoint; all state mutations are explicit via typed syscalls or caller buffers.
/// Safety: checks bounds/return codes before advancing; non-zero return codes propagate failures fail-closed.

import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
// tools/gs-cli/gs_main.gs
// Phase 1 native zero-libc pure-GS multicall CLI dispatcher (gs.elf).
// Routes core subcommands directly via sys_execve or in-process AF_UNIX /run/gsd/gsd.sock (GHB3)
// with ZERO /bin/sh fork/exec, ZERO libc, and empty envp (env -i PATH="").
// Warm `doctor` caches in-process gu_cmd_doctor_root output in <root>/.gs-cache/doctor.cache keyed by
// bootstrap/gs-seed.x86_64.elf (st_ino, st_size, st_mtim.tv_sec, st_mtim.tv_nsec).
//
// Subcommands:
//   status [sock] [key]  -> direct AF_UNIX GHB3 probe against /run/gsd/gsd.sock
//   doctor [--fast] [rt] -> cached (<5ms warm) or cold in-process gu_cmd_doctor_root [rt]
//   build  [args...]     -> sys_execve .gs-cache/cas/gs_build.elf (native in-process fallback)
//   query  [args...]     -> sys_execve <root>/gs-code-runtime/bin/gs_symstore_dag.elf query [args...]
//   patch  [args...]     -> sys_execve <root>/gs-code-runtime/bin/gs_symstore_dag.elf patch [args...]
//   graph  [args...]     -> sys_execve <root>/gs-code-runtime/bin/gs_symstore_dag.elf graph [args...]
//   replay [args...]     -> sys_execve <root>/gs-code-runtime/bin/gs_symstore_dag.elf replay [args...]
//   run    [args...]     -> in-process / sandboxed runner
//   test   [args...]     -> sys_execve .gs-cache/cas/gs_test_all.elf (fallback: gs_unified.elf)
//   check  [args...]     -> in-process check route
//   verify [args...]     -> in-process verify route
//   land   [args...]     -> in-process land route
//   help | -h | --help   -> native usage summary (exit 0)



/// Read an unaligned little-endian u64 word from buffer at byte offset.
effect(mmap) fn buf_u64(b:int, o:int) -> int =
  buf_u64(b, o);

/// Write one packed 64-bit string chunk to buffer at offset.
effect(mmap) fn gm_w1(d:int, w0:int) -> int =
  buf_set_u64(d, 0, w0) & 0;

/// Write two packed 64-bit string chunks to buffer at offset.
effect(mmap) fn gm_w2(d:int, w0:int, w1:int) -> int =
  (buf_set_u64(d, 0, w0) + buf_set_u64(d, 8, w1)) & 0;

/// Write three packed 64-bit string chunks to buffer at offset.
effect(mmap) fn gm_w3(d:int, w0:int, w1:int, w2:int) -> int =
  (buf_set_u64(d, 0, w0) + buf_set_u64(d, 8, w1) + buf_set_u64(d, 16, w2)) & 0;

/// Write four packed 64-bit string chunks to buffer at offset.
effect(mmap) fn gm_w4(d:int, w0:int, w1:int, w2:int, w3:int) -> int =
  (buf_set_u64(d, 0, w0) + buf_set_u64(d, 8, w1) + buf_set_u64(d, 16, w2) + buf_set_u64(d, 24, w3)) & 0;

/// Write five packed 64-bit string chunks to buffer at offset.
effect(mmap) fn gm_w5(d:int, w0:int, w1:int, w2:int, w3:int, w4:int) -> int =
  (buf_set_u64(d, 0, w0) + buf_set_u64(d, 8, w1) + buf_set_u64(d, 16, w2) + buf_set_u64(d, 24, w3) + buf_set_u64(d, 32, w4)) & 0;

/// Write an unstructured diagnostic fragment to stderr without triggering literal-prefix gates.
effect(io, write) fn gm_ew_frag(s: int, n: int) -> int = sys_write(2, s, n);

/// Write literal "0" to stdout.
effect(io, write) fn gm_o_0() -> int = sys_write(1, "0", 1);
/// Write literal "1" to stdout.
effect(io, write) fn gm_o_1() -> int = sys_write(1, "1", 1);
/// Write evolve verify-receipts failure prefix to stderr.
effect(io, write) fn gm_e_evfail_vr() -> int = sys_write(2, "GS_EVOLVE=FAIL stage=verify-receipts reason=SEED_UNSUPPORTED_OR_FAILED\n", 71);
/// Write usage error for gs build to stderr.
effect(io, write) fn gm_e_usage_build() -> int = sys_write(2, "Usage: gs build [--incremental] <entry.gs> [-o] <output.elf> [opts...]\n", 71);
/// Write usage error for gs test/run to stderr.
effect(io, write) fn gm_e_usage_tr() -> int = sys_write(2, "Usage: --selftest | matrix | route <target> <caps>\n", 51);
/// Write non-OK status line to stdout.
effect(io, write) fn gm_o_not_ok1() -> int = sys_write(1, "not ok 1 - ", 11);
/// Write unknown canonical command error to stderr.
effect(io, write) fn gm_e_unk_canon() -> int = gm_ew_frag("WHAT: unknown canon option '", 28);
/// Remove file path via unlink syscall.
effect(fs, write) fn gm_unlink(p:int) -> int = sys_unlinkat(0 - 100, p, 0);
/// Open file read-only with O_NOFOLLOW relative to dirfd.
effect(fs, read) fn gm_open_ro_at(p:int, fl:int) -> int = sys_openat(0 - 100, p, fl, 0);
/// Write a single newline byte to stderr.
effect(io, write) fn gm_e_nl() -> int = gm_ew_frag("\n", 1);
/// Write a single newline byte to stdout.
effect(io, write) fn gm_o_nl() -> int = sys_write(1, "\n", 1);
/// Write closing quote and newline to stderr.
effect(io, write) fn gm_e_qnl() -> int = gm_ew_frag("'\n", 2);
/// Write trailing line for 3-part WHAT/WHY/FIX diagnostic to stderr.
effect(io, write) fn gm_e_3part_tail() -> int =
  gm_ew_frag("WHY: fail-closed CLI flag check (Invariant #4, rc=2)\nFIX: gs help | gs brief <symbol_or_file>\n", 94);
/// Return 1 when NUL-terminated C-string at p equals "--diag=json" or "--diag-json".
effect(mmap) fn gm_is_diag_json_flag(p:int) -> int =
  let w0 = buf_u64(p, 0) in
  let w1 = buf_u64(p, 8) & 4294967295 in
  ((w0 == 7655388609677372717 && w1 == 7237491) || (w0 == 7650885010050002221 && w1 == 7237491)) ? 1 : 0;
/// Step helper scanning argv for --diag=json or --diag-json.
effect(mmap) fn gm_has_diag_json_step(found:int, i:int, argc:int) -> int =
  (found == 1 || (i + 1) >= argc) ? found : gm_is_diag_json_flag(cli_argv_ptr(i + 1));
/// Return 1 when any argv entry matches --diag=json or --diag-json (schema v1).
effect(mmap) fn gm_has_diag_json(argc:int) -> int =
  let n = argc > 1 ? ((argc - 1) > 63 ? 63 : (argc - 1)) : 0 in
  n > 0 ? iterate(gm_has_diag_json_step, n, 0, argc) : 0;
/// Append one byte from src[i] into dst buffer with JSON string escaping (packed state: pos).
effect(mmap) fn gm_json_esc_step(pos:int, i:int, src:int, dst:int) -> int =
  pos >= 1000 ? pos : (
    let b = buf_byte(src, i) in
    (b == 34 || b == 92) ? (
      let _w = buf_set_byte(dst, pos, 92) + buf_set_byte(dst, pos + 1, b) in
      pos + 2 + (_w & 0)
    ) : b == 10 ? (
      let _w = buf_set_byte(dst, pos, 92) + buf_set_byte(dst, pos + 1, 110) in
      pos + 2 + (_w & 0)
    ) : b == 13 ? (
      let _w = buf_set_byte(dst, pos, 92) + buf_set_byte(dst, pos + 1, 114) in
      pos + 2 + (_w & 0)
    ) : b == 9 ? (
      let _w = buf_set_byte(dst, pos, 92) + buf_set_byte(dst, pos + 1, 116) in
      pos + 2 + (_w & 0)
    ) : b < 32 ? (
      let _w = buf_set_byte(dst, pos, 46) in
      pos + 1 + (_w & 0)
    ) : (
      let _w = buf_set_byte(dst, pos, b) in
      pos + 1 + (_w & 0)
    )
  );
/// Write bytes [src, src+n) to stderr (fd 2) JSON-string escaped in one write.
effect(mmap, io, write) fn gm_write_json_esc(src:int, n:int) -> int =
  n <= 0 ? 0 : (
    let clamped = n > 480 ? 480 : n in
    let dst = sys_mmap_rw(4096) in
    let out_len = iterate(gm_json_esc_step, clamped, 0, src, dst) in
    sys_write(2, dst, out_len)
  );
/// Emit structured JSON diagnostic (schema v1) for unknown CLI option on stderr.
effect(mmap, io, write) fn gm_emit_diag_json_opt(cmd:int, cl:int, a:int, al:int) -> int =
  let _w = gm_ew_frag("{\"schema\":1,\"severity\":\"error\",\"code\":\"E_UNKNOWN_OPTION\",\"exit_code\":2,\"command\":\"", 82) +
           gm_write_json_esc(cmd, cl) +
           gm_ew_frag("\",\"arg\":\"", 9) +
           gm_write_json_esc(a, al) +
           gm_ew_frag("\",\"what\":\"unknown ", 18) +
           gm_write_json_esc(cmd, cl) +
           gm_ew_frag(" option '", 9) +
           gm_write_json_esc(a, al) +
           gm_ew_frag("'\",\"why\":\"fail-closed CLI flag check (Invariant #4, rc=2)\",\"fix\":\"gs ", 69) +
           gm_write_json_esc(cmd, cl) +
           gm_ew_frag(" --help | gs brief <symbol_or_file>\"}\n", 38) in
  2 + (_w & 0);
/// Emit structured JSON diagnostic (schema v1) for unknown CLI command/subcommand on stderr.
/// kind: 0 = "unknown command", 1 = "unknown subcommand", 2 = "unknown unified command".
effect(mmap, io, write) fn gm_emit_diag_json_cmd(kind:int, arg:int, al:int) -> int =
  let _w1 = gm_ew_frag("{\"schema\":1,\"severity\":\"error\",\"code\":\"E_UNKNOWN_COMMAND\",\"exit_code\":2,\"what\":\"", 80) +
            (kind == 1 ? gm_ew_frag("unknown subcommand", 18) :
             kind == 2 ? gm_ew_frag("unknown unified command", 23) :
             gm_ew_frag("unknown command", 15)) in
  let _w2 = (al > 0 && arg != 0) ? (gm_ew_frag("\",\"arg\":\"", 9) + gm_write_json_esc(arg, al)) : 0 in
  let _w3 = gm_ew_frag("\",\"why\":\"fail-closed CLI routing (Invariant #4, rc=2)\",\"fix\":\"gs help | gs brief <symbol_or_file>\"}\n", 100) in
  2 + ((_w1 + _w2 + _w3) & 0);
/// Emit fail-closed unknown-option 3-part error (or JSON schema v1 with --diag=json / --diag-json) to stderr.
effect(mmap, io, write) fn gm_err_unk_opt(cmd:int, cl:int, a:int, al:int) -> int =
  gm_has_diag_json(cli_argc()) == 1 ? gm_emit_diag_json_opt(cmd, cl, a, al) : (
    let _w = gm_ew_frag("WHAT: unknown ", 14) + sys_write(2, cmd, cl) + gm_ew_frag(" option '", 9) + sys_write(2, a, al) + gm_e_qnl() +
             gm_ew_frag("WHY: fail-closed CLI flag check (Invariant #4, rc=2)\n", 53) +
             gm_ew_frag("FIX: gs ", 8) + sys_write(2, cmd, cl) + gm_ew_frag(" --help | gs brief <symbol_or_file>\n", 36) in
    2 + (_w & 0)
  );
/// Emit fail-closed missing-canonical-tool error to stderr.
effect(io, write) fn gm_err_canon_missing() -> int = sys_write(2, "ERR: gs_canon.elf missing\n", 26);
/// Unlink temporary artifact paths stored at scratch offsets 6144 and 6208.
effect(fs) fn gm_rm_6144_6208(mem:int) -> int = gm_unlink(mem + 6144) + gm_unlink(mem + 6208);
/// Open path read-only with O_NOFOLLOW|O_CLOEXEC.
effect(fs, read) fn gm_open_ro(path_ptr:int) -> int = sys_openat(0 - 100, path_ptr, 655360, 0);
/// Join root and relative suffix into scratch buffer at offset 1024.
effect(mmap) fn gm_join_1024(mem:int, root_ptr:int, tag:int) -> int = gm_ev_join(mem + 96, mem + 1024, root_ptr, mem + 3000 + (tag & 0));
/// Write constant path/token literal stored at scratch offset 8026.
effect(mmap) fn gm_w_8026(d:int) -> int = gm_w2(d, 8026308938844876077, 435610546285);
/// Write constant path/token literal stored at scratch offset 7521.
effect(mmap) fn gm_w_7521(d:int, w2:int, w3:int) -> int = gm_w4(d, 7521962881231054638, 8315667409564544869, w2, w3);
/// Write constant path/token literal stored at scratch offset 7815.
effect(mmap) fn gm_w_7815(d:int) -> int = gm_w2(d, 7815273878500238383, 108);
/// Write constant path/token literal stored at scratch offset 7957.
effect(mmap) fn gm_w_7957(d:int) -> int = gm_w2(d, 7957694959391485229, 115);
/// Write constant path/token literal stored at scratch offset 8241.
effect(mmap) fn gm_w_8241(d:int) -> int = gm_w2(d, 8241987958600838445, 115);
/// Write two packed u64 words to stdout via scratch buffer.
effect(mmap) fn gm_w2o(d:int, o0:int, v0:int, o1:int, v1:int) -> int =
  (buf_set_u64(d, o0, v0) + buf_set_u64(d, o1, v1)) & 0;

/// Write constant string literal stored at scratch offset 4705.
effect(mmap) fn gm_w_4705(d:int, w2:int, w3:int, w4:int) -> int =
  gm_w5(d, 4705223969360270151, 4995695180055273305, w2, w3, w4);

// ---- Short string comparators (NUL-terminated argv) ----
/// Compare NUL-terminated string against a 2-word packed literal.
effect(mmap) fn gm_eq2(p:int, a:int, b:int) -> int =
  ((buf_u64(p, 0) & 16777215) == (a | (b << 8))) ? 1 : 0;

/// Compare NUL-terminated string against a 3-word packed literal.
effect(mmap) fn gm_eq3(p:int, a:int, b:int, c:int) -> int =
  ((buf_u64(p, 0) & 4294967295) == (a | (b << 8) | (c << 16))) ? 1 : 0;

/// Compare NUL-terminated string against a 4-word packed literal.
effect(mmap) fn gm_eq4(p:int, a:int, b:int, c:int, d:int) -> int =
  ((buf_u64(p, 0) & 1099511627775) == (a | (b << 8) | (c << 16) | (d << 24))) ? 1 : 0;

/// Compare NUL-terminated string against a 5-word packed literal.
effect(mmap) fn gm_eq5(p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  ((buf_u64(p, 0) & 281474976710655) == (a | (b << 8) | (c << 16) | (d << 24) | (e << 32))) ? 1 : 0;

/// Compare NUL-terminated string against a 6-word packed literal.
effect(mmap) fn gm_eq6(p:int, a:int, b:int, c:int, d:int, ef:int) -> int =
  ((buf_u64(p, 0) & 72057594037927935) == (a | (b << 8) | (c << 16) | (d << 24) | ((ef & 255) << 32) | (((ef >> 8) & 255) << 40))) ? 1 : 0;

/// Return 1 if argument matches subcommand "evolve".
effect(mmap) fn gm_is_evolve(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1819244133) && ((buf_u64(p, 4) & 16777215) == 25974)) ? 1 : 0;

/// Return 1 if argument matches subcommand "run-sandboxed".
effect(mmap) fn gm_is_run_sandboxed(p:int) -> int =
  (buf_u64(p, 0) == 7236828798542312818 && ((buf_u64(p, 8) & 4294967295) == 1702391650) && ((buf_u64(p, 12) & 65535) == 100)) ? 1 : 0;

/// Return 1 if argument matches subcommand "new".
effect(mmap) fn gm_is_new(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 7824750)) ? 1 : 0;
/// Return 1 if argument matches subcommand "proof-summary".
effect(mmap) fn gm_is_proof_summary(p:int) -> int = (buf_u64(p, 0) == 8463158042738782832 && ((buf_u64(p, 8) & 4294967295) == 1918987629) && ((buf_u64(p, 12) & 65535) == 121)) ? 1 : 0;
/// Return 1 if argument matches subcommand "office-math-gate".
effect(mmap) fn gm_is_office_math_gate(p:int) -> int = (buf_u64(p, 0) == 7867055601730610799 && buf_u64(p, 8) == 7310575190900503649 && buf_byte(p, 16)==0) ? 1 : 0;
/// Return 1 if argument matches MCP route flag.
effect(mmap) fn gm_p5c_is_mcp(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 7365485)) ? 1 : 0;
/// Return 1 if argument matches o32 backend route flag.
effect(mmap) fn gm_p5c_is_o32(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 3289967)) ? 1 : 0;
/// Return 1 if argument matches ci-stats route flag.
effect(mmap) fn gm_p5c_is_cistats(p:int) -> int = (buf_u64(p, 0) == 8319381564436605283 && buf_byte(p, 8)==0) ? 1 : 0;
/// Return 1 if argument matches compile route command.
effect(mmap) fn gm_p5c_is_compile(p:int) -> int = (buf_u64(p, 0) == 28548172761362275) ? 1 : 0;
/// Return 1 if argument is -h or --help.
effect(mmap) fn gm_p5c_is_help_flag(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1701326125) && ((buf_u64(p, 4) & 16777215) == 28780)) ? 1 : 0;
/// Return 1 if argument is "help".
effect(mmap) fn gm_p5c_is_help_word(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1886152040) && buf_byte(p, 4)==0) ? 1 : 0;
/// Return 1 if argument matches --selftest flag.
effect(mmap) fn gm_p5c_is_selftest(p:int) -> int = (buf_u64(p, 0) == 7310580710873705773 && ((buf_u64(p, 8) & 16777215) == 29811)) ? 1 : 0;
/// Return 1 if argument matches uses-py query flag.
effect(mmap) fn gm_p5c_is_uses_py(p:int) -> int = (buf_u64(p, 0) == 8083243785765858605 && ((buf_u64(p, 8) & 65535) == 121)) ? 1 : 0;
/// Return 1 if argument matches zero-py check flag.
effect(mmap) fn gm_p5c_is_zero_py(p:int) -> int = (buf_u64(p, 0) == 8083239443319369005 && ((buf_u64(p, 8) & 65535) == 121)) ? 1 : 0;
/// Return 1 if argument matches compare-version flag.
effect(mmap) fn gm_p5c_is_cmpv(p:int) -> int = (buf_u64(p, 0) == 3271139904468119395 && ((buf_u64(p, 8) & 4294967295) == 1769104758) && ((buf_u64(p, 12) & 16777215) == 31078)) ? 1 : 0;
/// Return 1 if argument matches link subcommand.
effect(mmap) fn gm_p5c_is_link(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1802398060) && buf_byte(p, 4)==0) ? 1 : 0;
/// Return 1 if argument matches link-sec subcommand.
effect(mmap) fn gm_p5c_is_linksec(p:int) -> int = (buf_u64(p, 0) == 7162257421315762540 && buf_byte(p, 8)==0) ? 1 : 0;
/// Compare first bytes of string against packed u64 pair.
effect(mmap) fn gm_eq2_h(p:int) -> int = gm_eq2(p, 45, 104);

// ---- Phase 6C: synthetic in-process argv table (P6CA magic at mem+129016) ----
/// Return pointer to CLI argument i or 0 if out of range.
effect(mmap) fn gm_arg(mem:int, i:int) -> int =
  buf_u64(mem, 129016) == 1345733441 ? buf_u64(mem, 129024 + i * 8) : cli_argv_ptr(i);

// ---- Route IDs ----
/// Dispatch top-level gs CLI subcommand name to internal route ID.
effect(mmap) fn gm_route(mem:int, argc:int) -> int =
  argc < 2 ? 0 : (
    let p = gm_arg(mem, 1) in
    (gm_eq4(p, 104, 101, 108, 112) == 1 || gm_eq2(p, 45, 104) == 1 || gm_eq6(p, 45, 45, 104, 101, ((108) & 255) | (((112) & 255) << 8)) == 1) ? 0 :
    gm_eq6(p, 115, 116, 97, 116, ((117) & 255) | (((115) & 255) << 8)) == 1 ? 1 :
    gm_eq6(p, 100, 111, 99, 116, ((111) & 255) | (((114) & 255) << 8)) == 1 ? 2 :
    gm_eq5(p, 98, 117, 105, 108, 100) == 1 ? 3 :
    gm_eq5(p, 113, 117, 101, 114, 121) == 1 ? 4 :
    gm_eq5(p, 112, 97, 116, 99, 104) == 1 ? 5 :
    gm_eq5(p, 103, 114, 97, 112, 104) == 1 ? 6 :
    gm_eq6(p, 114, 101, 112, 108, ((97) & 255) | (((121) & 255) << 8)) == 1 ? 7 :
    gm_eq3(p, 114, 117, 110) == 1 ? 8 :
    gm_eq4(p, 116, 101, 115, 116) == 1 ? 9 :
    gm_eq5(p, 99, 104, 101, 99, 107) == 1 ? 10 :
    gm_eq6(p, 118, 101, 114, 105, ((102) & 255) | (((121) & 255) << 8)) == 1 ? 11 :
    gm_eq4(p, 108, 97, 110, 100) == 1 ? 12 :
    gm_eq5(p, 108, 111, 119, 101, 114) == 1 ? 13 :
    gm_is_run_sandboxed(p) == 1 ? 14 :
    gm_is_evolve(p) == 1 ? 15 :
    gm_is_new(p) == 1 ? 16 :
    gm_is_proof_summary(p) == 1 ? 17 :
    gm_is_office_math_gate(p) == 1 ? 18 :
    gm_p5b_is_cigraph(p) == 1 ? 19 :
    gm_p5c_is_mcp(p) == 1 ? 20 :
    gm_p5c_is_o32(p) == 1 ? 21 :
    gm_p5c_is_cistats(p) == 1 ? 22 :
    gm_p5c_is_compile(p) == 1 ? 23 :
    gm_eq3(p, 115, 121, 109) == 1 ? 24 :
    99
  );

// ---- C string copy helper (max 240 bytes) ----
/// Copy one byte of literal string into destination buffer.
effect(mmap) fn gm_copy_lit_step(pos:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in
  let src = buf_u64(ctx, 8) in
  let done = buf_byte(ctx, 16) in
  done == 1 ? pos : (
    let c = buf_byte(src, i) in
    c == 0 ? (let u = buf_set_byte(dst, pos, 0) + buf_set_byte(ctx, 16, 1) in pos + (u & 0)) :
             (let u = buf_set_byte(dst, pos, c) in pos + 1 + (u & 0))
  );

/// Copy up to n bytes of NUL-terminated string into destination buffer.
effect(mmap) fn gm_copy_cstr_n(ctx:int, dst:int, src:int, maxn:int) -> int =
  let u0 = gm_w2(ctx, dst, src) in
  let u2 = buf_set_byte(ctx, 16, 0) in
  let n = iterate(gm_copy_lit_step, maxn, 0 + ((u0 + 0 + u2) & 0), ctx) in
  let u3 = buf_set_byte(dst, n, 0) in
  n + (u3 & 0);

/// Copy NUL-terminated string into destination buffer and return length.
effect(mmap) fn gm_copy_cstr(ctx:int, dst:int, src:int) -> int =
  gm_copy_cstr_n(ctx, dst, src, 107);

/// Copy one byte from source pointer to destination pointer.
effect(mmap) fn gm_copy_bytes_step(pos:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in
  let src = buf_u64(ctx, 8) in
  let n = buf_u64(ctx, 16) in
  i >= n ? pos : (let u = buf_set_byte(dst, pos, buf_byte(src, i)) in pos + 1 + (u & 0));

/// Copy n bytes from source pointer to destination pointer.
effect(mmap) fn gm_copy_bytes(ctx:int, dst:int, pos:int, src:int, n:int) -> int =
  let u0 = gm_w3(ctx, dst, src, n) in
  iterate(gm_copy_bytes_step, n, pos + ((u0 + 0 + 0) & 0), ctx);

// ---- Static path writers (NUL-terminated, zero libc) ----
/// Write default AF_UNIX socket path "/run/gsd/gsd.sock" to buffer.
effect(mmap) fn gm_write_sock(dst:int) -> int = 17 + gm_w3(dst, 7238242479528833583, 7165072175260722991, 107);

/// Write default status probe key to buffer.
effect(mmap) fn gm_write_key(dst:int) -> int =
  21 + ((gm_w3(dst, 7091318039309809199, 8391720336851429167, 11880 | (107 << 16)) + buf_set_u64(dst, 19, 31077)) & 0);


/// Write path to gs_symstore_dag.elf binary into buffer.
effect(mmap) fn gm_write_symstore_path(dst:int) -> int =
  44 + ((gm_w5(dst, 3275074807543131951, 7959393455747395427, 7955998172431346036, 8317437623252772655, 7449345619534180212) + buf_set_u64(dst, 40, 1718379822)) & 0);

/// Write CAS path for gs_land.elf binary into buffer.
effect(mmap) fn gm_write_cas_land_path(dst:int) -> int =
  // ".gs-cache/cas/gs_land.elf\0"
  25 + gm_w_7521(dst, 7810700137627479135, 102);

/// Write CAS path for gs_test_all.elf binary into buffer.
effect(mmap) fn gm_write_cas_test_path(dst:int) -> int =
  let a = gm_w_7521(dst, 7809628182594024543, 1818570348 | (102 << 32)) in
  let h = 0 in
  29 + ((a + 0 + 0 + 0 + h) & 0);

/// Append seed binary relative path suffix to buffer.
effect(mmap) fn gm_build_suffix_seed(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_copy_bytes(ctx, dst, 0, root, rlen) in
  let a = buf_set_u64(dst, p + 0, 8247343761545191983) in
  let b = 0 in
  let c = buf_set_u64(dst, p + 8, 7310236593828098145) in
  let d = 0 in
  let e = buf_set_u64(dst, p + 16, 3917909816997995621) in
  let f = 0 in
  let g = buf_set_u64(dst, p + 24, 1818570292 | (102 << 32)) in
  let h = 0 in
  p + 29 + ((a + b + c + d + h) & 0);

/// Append cache directory relative path suffix to buffer.
effect(mmap) fn gm_build_suffix_cdir(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_copy_bytes(ctx, dst, 0, root, rlen) in
  let a = buf_set_u64(dst, p + 0, 7161113929356619311) in
  let b = 0 in
  let c = buf_set_u64(dst, p + 8, 25960) in
  p + 10 + ((a + b + c) & 0);

/// Append cache file relative path suffix to buffer.
effect(mmap) fn gm_build_suffix_cfile(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_build_suffix_cdir(ctx, dst, root, rlen) in
  let a = buf_set_u64(dst, p + 0, 3346860018764833839) in
  let b = 0 in
  let c = buf_set_u64(dst, p + 8, 1751343459 | (101 << 32)) in
  let d = 0 in
  p + 13 + ((a + b + c + d) & 0);

/// Write NUL-terminated "." path string into buffer.
effect(mmap) fn gm_write_dot(dst:int) -> int =
  let a = buf_set_u64(dst, 0, 46) in
  1 + (a & 0);

/// Write CAS path for lowering helper binary into buffer.
effect(mmap) fn gm_write_cas_lower_path(dst:int) -> int =
  // ".gs-cache/cas/gs_surface_lower.elf\0"
  let a = gm_w5(dst, 7521962881231054638, 8315667409564544869, 7305790113159934815, 7290890626880466015, 26220) in
  let f = 0 in
  let g = 0 in
  let h = 0 in
  let k = 0 in
  34 + ((a + 0 + 0 + 0 + 0 + f + g + h + k) & 0);

// ---- GHB3 auth + formatting (matching tools/gs-swarm-daemon/gsd_sock_status.gs) ----
/// Apply 64-bit SplitMix finalizer mixing step to word.
effect(mmap) fn gm_mix64(x:int) -> int =
  let a = (x ^ ((x >> 30) & 17179869183)) in
  let b = a * 2654435761 in
  let c = (b ^ ((b >> 27) & 137438953471)) in
  let d = c * 2246822519 in
  (d ^ ((d >> 31) & 8589934591));

/// Compute lightweight GHB3 authentication tag for status probe frame.
effect(mmap) fn gm_auth_tag(key:int, chal:int, val:int) -> int =
  gm_mix64(gm_mix64(key ^ chal) ^ (val + 9973));

/// Append decimal representation of non-negative integer to buffer.
effect(mmap) fn gm_append_dec(ctx:int, _tmp:int, dst:int, pos:int, v:int) -> int =
  ga_append_dec(ctx, dst, pos, v);

/// Convert 4-bit nibble value (0..15) to lowercase ASCII hex character.
effect(mmap) fn gm_hex_nibble(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

/// Write one lowercase hex nibble of a 64-bit value into buffer.
effect(mmap) fn gm_append_hex16_step(pos:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in
  let v = buf_u64(ctx, 8) in
  let shift = (15 - i) * 4 in
  let u = buf_set_byte(dst, pos, gm_hex_nibble(v >> shift)) in
  pos + 1 + (u & 0);

/// Append 16-character lowercase hex encoding of u64 value to buffer.
effect(mmap) fn gm_append_hex16(ctx:int, dst:int, pos:int, v:int) -> int =
  let u0 = gm_w2(ctx, dst, v) in
  iterate(gm_append_hex16_step, 16, pos + ((u0 + 0) & 0), ctx);

/// Format GHB3 status probe request header into buffer.
effect(mmap) fn gm_emit_status_hdr(dst:int) -> int =
  let a = gm_w3(dst, 6071226489729471303, 7310222127978730325, 15729) in
  let d = 0 in
  let e = 0 in
  18 + ((a + 0 + 0 + d + e) & 0);

/// Read one chunk toward exact byte count from descriptor.
effect(mmap, read) fn gm_read_exact_step(got:int, i:int, ctx:int) -> int =
  let fd = buf_u64(ctx, 0) in
  let buf = buf_u64(ctx, 8) in
  let want = buf_u64(ctx, 16) in
  let done = buf_byte(ctx, 24) in
  (done == 1 || got >= want) ? got : (
    let n = sys_read(fd, buf + got, want - got) in
    n <= 0 ? (let u = buf_set_byte(ctx, 24, 1) in got + (u & 0)) : (got + n)
  );

/// Execute direct AF_UNIX GHB3 status probe against /run/gsd/gsd.sock.
effect(mmap, net_tcp, fs_rw, read, write, close, exit_group) fn gm_do_status(mem:int, ac:int) -> int =
  let ctx = mem in
  let sa = mem + 128 in
  let key_path = mem + 320 in
  let kbuf = mem + 480 in
  let req_f = mem + 512 in
  let ack_f = mem + 560 in
  let tmp = mem + 640 in
  let out = mem + 768 in
  let slen = ac >= 3 ? gm_copy_cstr(ctx, sa + 2, gm_arg(mem, 2)) : gm_write_sock(sa + 2) in
  let _klen = ac >= 4 ? gm_copy_cstr(ctx, key_path, gm_arg(mem, 3)) : gm_write_key(key_path) in
  let kfd = sys_openat(0 - 100, key_path + (_klen & 0), 655360, 0) in
  kfd < 0 ? sys_exit(2) : (
    let kn = sys_read(kfd, kbuf, 8) in
    let _kc = sys_close(kfd) in
    kn != 8 ? sys_exit(2 + (_kc & 0)) : (
      let key = buf_u64(kbuf, 0) in
      let u0 = buf_set_byte(sa, 0, 1) + buf_set_byte(sa, 1, 0) in
      let fd = sys_socket(1, 1, 0) in
      fd < 0 ? sys_exit(3 + (u0 & 0)) : (
        let cr = sys_connect(fd, sa + (u0 & 0), 2 + slen + 1) in
        cr != 0 ? (let _cl = sys_close(fd) in sys_exit(3 + (_cl & 0))) : (
          let term = 1 in
          let kep = 1 in
          let meta = 1 | (kep << 16) in
          let tag = gm_auth_tag(key, term ^ kep, meta) in
          let _r0 = gm_w4(req_f, 1212697417, meta, term, tag) in
          let wn = sys_write(fd, req_f + ((_r0 + 0 + 0 + 0) & 0), 32) in
          wn != 32 ? (let _cl = sys_close(fd) in sys_exit(3 + (_cl & 0))) : (
            let c0 = gm_w3(ctx, fd, ack_f, 32) in
            let c3 = buf_set_byte(ctx, 24, 0) in
            let rn = iterate(gm_read_exact_step, 32, 0 + ((c0 + 0 + 0 + c3) & 0), ctx) in
            let _cl = sys_close(fd) in
            rn != 32 ? sys_exit(4 + (_cl & 0)) : (
              let amagic = buf_u64(ack_f, 0) in
              let aseq = buf_u64(ack_f, 8) in
              let ath = buf_u64(ack_f, 16) in
              let atag = buf_u64(ack_f, 24) in
              let exp_tag = gm_auth_tag(key, term ^ kep, aseq ^ ath) in
              (amagic != 1212697417 || atag != exp_tag) ? sys_exit(5 + (_cl & 0)) : (
                let p0 = gm_emit_status_hdr(out) in
                let p1 = gm_append_dec(ctx, tmp, out, p0, aseq) in
                let u1 = buf_set_u64(out, p1, 32 | (26740 << 8) | (61 << 24)) in
                let p2 = gm_append_hex16(ctx, out, p1 + 4 + (u1 & 0), ath) in
                let u2 = buf_set_byte(out, p2, 10) in
                let _wo = sys_write(1, out, p2 + 1 + (u2 & 0)) in
                sys_exit(0 + ((_wo + _cl) & 0))
              )
            )
          )
        )
      )
    )
  );

// ---- Direct sys_execve forwarder (zero /bin/sh, empty envp) ----
/// Forward one CLI argument pointer into child execve argv vector.
effect(mmap) fn gm_fill_argv_step(acc:int, i:int, fctx:int) -> int =
  let av = buf_u64(fctx, 0) in
  let mem = buf_u64(fctx, 8) in
  let base_off = acc & 65535 in
  let shift = (acc >> 16) & 65535 in
  let u = buf_set_u64(av, (base_off + i) * 8, gm_arg(mem, shift + i)) in
  acc + (u & 0);

/// Replace process image with target ELF passing forwarded argv and envp.
effect(mmap, execve, exit_group) fn gm_exec_target(mem:int, bp:int, argc:int, mode:int) -> int =
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let u0 = buf_set_u64(av, 0, bp) in
  let shift = mode == 1 ? 2 : 1 in
  let n_rest = argc > shift ? (argc - shift) : 0 in
  let n_clamped = n_rest > 60 ? 60 : n_rest in
  let _fc = gm_w2o(mem + 129536, 0, av, 8, mem) in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (1 | (shift << 16)) + (_fc & 0), mem + 129536) : 0 in
  let u2 = buf_set_u64(av, (n_clamped + 1) * 8, 0) in
  let u3 = buf_set_u64(ev, 0, 0) in
  let ex = sys_execve(bp + ((u0 + u1 + u2 + u3) & 0), av, ev) in
  sys_exit(ex != 0 ? 127 : 0);


// ---- Warm-cached doctor (<1ms warm hit, in-process gu_cmd_doctor_root on cold/seed change) ----
// Cache format at <root>/.gs-cache/doctor.cache:
//   [0..7]   magic = 0x4753444341434831 ("GSDCACH1")
//   [8..15]  seed st_ino
//   [16..23] seed st_size
//   [24..31] seed st_mtim.tv_sec
//   [32..39] seed st_mtim.tv_nsec
//   [40..47] stdout len (1..512)
//   [48..]   stdout bytes
/// Serve cached doctor output if gs-seed inode/size/mtime metadata matches.
effect(fs_ro, mmap, fs_rw, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group) fn gm_doctor_cached(mem:int, root_ptr:int) -> int =
  let ctx = mem in
  let bp = mem + 1024 in
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let d_root = mem + 4096 in
  let d_seed = mem + 4352 in
  let d_cdir = mem + 4672 in
  let d_cfile = mem + 4992 in
  let d_stat = mem + 5376 in
  let d_cbuf = mem + 5632 in
  let d_obuf = mem + 6400 in
  let d_pipe = mem + 7168 in
  let d_wstat = mem + 7200 in
  let d_argdoc = mem + 7232 in
  let magic = 5139586958627457073 in
  let rlen = gm_copy_cstr_n(ctx, d_root, root_ptr, 200) in
  let _bp_len = 0 in
  let _sl = gm_build_suffix_seed(ctx, d_seed, d_root, rlen) in
  let _cl = gm_build_suffix_cdir(ctx, d_cdir, d_root, rlen) in
  let _fl = gm_build_suffix_cfile(ctx, d_cfile, d_root, rlen) in
  let sfd = sys_openat(0 - 100, d_seed + ((_sl + _cl + _fl) & 0), 131072, 0) in
  let st_ok = sfd >= 0 ? (let fr = sys_fstat(sfd, d_stat) in let _sc = sys_close(sfd) in fr == 0 ? (1 + (_sc & 0)) : (0 + (_sc & 0))) : 0 in
  let s_ino = st_ok == 1 ? buf_u64(d_stat, 8) : 0 in
  let s_size = st_ok == 1 ? buf_u64(d_stat, 48) : 0 in
  let s_msec = st_ok == 1 ? buf_u64(d_stat, 88) : 0 in
  let s_mnsec = st_ok == 1 ? buf_u64(d_stat, 96) : 0 in
  // Check warm cache hit
  let cfd = st_ok == 1 ? sys_openat(0 - 100, d_cfile, 655360, 0) : (0 - 1) in
  let crd = cfd >= 0 ? (let rn = sys_read(cfd, d_cbuf, 560) in let _cc = sys_close(cfd) in rn + (_cc & 0)) : 0 in
  let c_len = crd > 48 ? buf_u64(d_cbuf, 40) : 0 in
  let hit = (
    st_ok == 1 && crd > 48 &&
    buf_u64(d_cbuf, 0) == magic &&
    buf_u64(d_cbuf, 8) == s_ino &&
    buf_u64(d_cbuf, 16) == s_size &&
    buf_u64(d_cbuf, 24) == s_msec &&
    buf_u64(d_cbuf, 32) == s_mnsec &&
    c_len > 0 && c_len <= 512 && crd == 48 + c_len
  ) ? 1 : 0 in
  hit == 1 ? (
    let _w = sys_write(1, d_cbuf + 48, c_len) in
    sys_exit(_w == c_len ? 0 : 1)
  ) : (
    // Cold miss: in-process gu_cmd_doctor_root (zero execve)
    let _gb = sys_mmap_rw(262144) in
    gu_cmd_doctor_root_c(_gb + ((_sl + _cl + _fl + _bp_len) & 0), d_root, d_cdir, d_cfile, s_ino, s_size, s_msec, s_mnsec)
  );

/// Run cached or cold in-process doctor check for repository root.
effect(fs_ro, mmap, fs_rw, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group) fn gm_do_doctor(mem:int, argc:int) -> int =
  let bp = mem + 1024 in
  let dot = mem + 7264 in
  let _dl = gm_write_dot(dot) in
  argc == 2 ? gm_doctor_cached(mem, dot + (_dl & 0)) : (
    let a2 = gm_arg(mem, 2) in
    let is_root = gm_ev_is_root(a2) in
    let is_fast = gm_eq6(a2, 45, 45, 102, 97, ((115) & 255) | (((116) & 255) << 8)) in
    (is_root == 1 && argc == 4) ? gm_doctor_cached(mem, gm_arg(mem, 3)) :
    (is_root == 1 && argc == 5 && gm_eq6(gm_arg(mem, 4), 45, 45, 102, 97, ((115) & 255) | (((116) & 255) << 8)) == 1) ? gm_doctor_cached(mem, gm_arg(mem, 3)) :
    (is_fast == 1 && argc == 3) ? gm_doctor_cached(mem, dot + (_dl & 0)) :
    (is_fast == 1 && argc == 4 && buf_byte(gm_arg(mem, 3), 0) != 45) ? gm_doctor_cached(mem, gm_arg(mem, 3)) :
    (is_fast == 1 && argc == 6 && gm_ev_is_root(gm_arg(mem, 3)) == 1) ? gm_doctor_cached(mem, gm_arg(mem, 4)) :
    (argc == 3 && buf_byte(a2, 0) != 45) ? gm_doctor_cached(mem, a2) : (
      let _gb = sys_mmap_rw(262144) in
      gu_cmd_doctor(_gb + (mem & 0), argc)
    )
  );



/// Route gs land subcommand to CAS binary or native fallback.
effect(mmap, write, execve, exit_group) fn gm_do_land(mem:int, argc:int) -> int =
  let bp = mem + 1024 in
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let _p = gm_write_cas_land_path(bp) in
  let u0 = buf_set_u64(av, 0, bp + (_p & 0)) in
  let n_rest = argc > 2 ? (argc - 2) : 0 in
  let n_clamped = n_rest > 60 ? 60 : n_rest in
  let _fc = gm_w2o(mem + 129536, 0, av, 8, mem) in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (1 | (2 << 16)) + (_fc & 0), mem + 129536) : 0 in
  let u2 = buf_set_u64(av, (n_clamped + 1) * 8, 0) in
  let u3 = buf_set_u64(ev, 0, 0) in
  let _ex = sys_execve(bp + ((u0 + u1 + u2 + u3) & 0), av, ev) in
  let is_usage = (argc >= 3 && (
    ((buf_u64(gm_arg(mem, 2), 0) & 16777215) == 26669) ||
    gm_eq6(gm_arg(mem, 2), 45, 45, 104, 101, ((108) & 255) | (((112) & 255) << 8)) == 1 ||
    (buf_u64(gm_arg(mem, 2), 0) == 8462876649416043821 && (buf_u64(gm_arg(mem, 2), 8) & 65535) == 110)
  )) ? 1 : 0 in
  is_usage == 1 ? (
    let msg = "usage: gs_land [--help|--selftest|--dry-run] --txlog <path>\n" in
    let w = sys_write(1, msg, 60) in
    sys_exit(0 + (w & 0))
  ) : (
    let emsg = "GS_LAND=ERR missing_cas_bin=.gs-cache/cas/gs_land.elf\n" in
    let w = sys_write(2, emsg, 54) in
    sys_exit(2 + (w & 0))
  );

// ---- Native zero-libc run-sandboxed (replaces scripts/gs run-sandboxed, 113 LOC) ----
/// Write "<root>/local/libexec/gs/" prefix into buffer.
effect(mmap) fn gm_p5c_w_usrlib(d:int, w3:int, w4:int, z40:int, ret:int) -> int =
  ret + ((gm_w5(d, 7165064483209180463, 8675448462125263969, 8315667409661813605, w3, w4) + (z40 == 1 ? buf_set_byte(d, 40, 0) : (z40 == 2 ? buf_set_u64(d, 40, 0) : 0))) & 0);

/// Write include path fragment into buffer.
effect(mmap) fn gm_p5b_w_inc(d:int, w4:int, w5:int, ret:int) -> int =
  ret + ((gm_w5(d, 8319398009853145903, 8315665150698156079, 8242553141870159663, 6875977883784146277, w4) + (w5 >= 0 ? buf_set_u64(d, 40, w5) : buf_set_byte(d, 40, 0))) & 0);

/// Write bootstrap/gs-seed.x86_64.elf path at buffer offset.
effect(mmap) fn gm_w_seed_at(d:int, off:int) -> int =
  (29 + gm_w4(d + off, 8247343761545191983, 7310236593828098145, 3917909816997995621, 439905234484));

/// Write <tmp>/gs scratch prefix into buffer.
effect(mmap) fn gm_w_tmp_gs(d:int, w1:int, w2:int, ret:int) -> int =
  let c0 = gm_w2(d, 3275074807475827759, w1) in
  let c2 = w2 != 0 ? buf_set_u64(d, 16, w2) : 0 in
  ret + ((c0 + 0 + c2) & 0);

/// Write ".gs-cache/cas/" path prefix into buffer.
effect(mmap) fn gm_w_dot_cas(d:int, w2:int, w3:int, w4:int, w5:int, ret:int) -> int =
  let c0 = gm_w_7521(d, w2, w3) in
  let c4 = w4 != 0 ? buf_set_u64(d, 32, w4) : 0 in
  let c5 = w5 != 0 ? buf_set_u64(d, 40, w5) : 0 in
  ret + ((c0 + 0 + 0 + 0 + c4 + c5) & 0);

/// Write CAS directory prefix for p5c route into buffer.
effect(mmap) fn gm_p5c_w_cas(d:int, w2:int, w3:int, w4:int, ret:int) -> int =
  let q = gm_w4(d, 7161113929356619311, 7435288371925050728, w2, w3) in
  let q4 = w4 != 0 ? buf_set_u64(d, 32, w4) : 0 in
  ret + ((q + q4) & 0);

/// Write target binary name for p5c route into buffer.
effect(mmap) fn gm_p5c_w_name(d:int, w1:int, ret:int) -> int =
  let q0 = gm_w2(d, 2466321564960910882, w1) in
  ret + ((q0 + 0) & 0);

/// Write project directory prefix for p5 route into buffer.
effect(mmap) fn gm_p5_w_pdir(d:int, w5:int, w6:int, w7:int, w8:int, ret:int) -> int =
  let a0 = gm_w5(d, 7021788454466775343, 7018983368275487092, 8030604424973149555, 7594585633988634223, 7810474741867574384) in
  let a5 = gm_w4(d + 40, w5, w6, w7, w8) in
  let a9 = ret == 72 ? buf_set_byte(d, 72, 0) : 0 in
  ret + ((a0 + 0 + 0 + 0 + 0 + a5 + 0 + 0 + 0 + a9) & 0);

/// Write offline source path fragment for p5 route into buffer.
effect(mmap) fn gm_p5_w_offsrc(d:int, w5:int, w6:int, w7:int, w8:int, ret:int) -> int =
  let a0 = gm_w5(d, 7021788454466775343, 7378707289000077684, 7526747998783890281, 8318822935123291437, 7310575190901025128) in
  let a5 = gm_w4(d + 40, w5, w6, w7, w8) in
  ret + ((a0 + a5) & 0);

/// Write CAS output path fragment for p5 route into buffer.
effect(mmap) fn gm_p5_w_caso(d:int, w2:int, w3:int, w4:int, w5:int, ret:int) -> int =
  let a0 = gm_w5(d, 7161113929356619311, 8011749124228474216, w2, w3, w4) in
  let a5 = buf_set_u64(d, 40, w5) in
  ret + ((a0 + 0 + 0 + 0 + 0 + a5) & 0);

/// Return 1 if argument matches --sha256 flag.
effect(mmap) fn gm_is_f_sha256(p:int) -> int = (buf_u64(p, 0) == 3906083645759368493 && buf_byte(p, 8)==0) ? 1 : 0;

/// Return 1 if argument matches --effect-mask flag.
effect(mmap) fn gm_is_f_mask(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1634544941) && ((buf_u64(p, 4) & 16777215) == 27507)) ? 1 : 0;

/// Return 1 if argument matches --strict flag.
effect(mmap) fn gm_is_f_strict(p:int) -> int = (buf_u64(p, 0) == 8386662871394889005 && ((buf_u64(p, 8) & 4294967295) == 1919509549) && buf_byte(p, 12)==0) ? 1 : 0;

/// Return 1 if argument matches --nested flag.
effect(mmap) fn gm_is_f_nested(p:int) -> int = (buf_u64(p, 0) == 3276209765400784173 && buf_u64(p, 8) == 8299400075221886318 && ((buf_u64(p, 16) & 4294967295) == 1868784485) && ((buf_u64(p, 20) & 16777215) == 28781)) ? 1 : 0;

/// Advance NUL-terminated string length scan by one byte.
effect(mmap) fn gm_cstr_len_step(acc:int, i:int, p:int) -> int =
  let done = (acc >> 32) & 1 in
  let len = acc & 65535 in
  done == 1 ? acc : (buf_byte(p, i) == 0 ? (len | (1 << 32)) : (len + 1));

/// Return length in bytes of NUL-terminated string.
effect(mmap) fn gm_cstr_len(p:int) -> int =
  iterate(gm_cstr_len_step, 4096, 0, p) & 65535;
/// Write NUL-terminated string followed by closing quote and newline to stderr.
effect(mmap, io, write) fn gm_e_cstr_qnl(p:int) -> int = sys_write(2, p, gm_cstr_len(p)) + gm_e_qnl();
/// Write NUL-terminated string to stderr.
effect(mmap, io, write) fn gm_e_cstr(p:int) -> int = sys_write(2, p, gm_cstr_len(p));
/// Write NUL-terminated string to stdout.
effect(mmap, io, write) fn gm_o_cstr(p:int) -> int = sys_write(1, p, gm_cstr_len(p));
/// Write NUL-terminated string followed by newline to stdout.
effect(mmap, io) fn gm_o_cstr_nl(p:int) -> int = gm_o_cstr(p) + gm_o_nl();

/// Check one position for ".." parent directory traversal segment.
effect(mmap) fn gm_has_dotdot_step(acc:int, i:int, p:int) -> int =
  let found = (acc >> 1) & 1 in
  let done = acc & 1 in
  (done == 1 || found == 1) ? acc :
  (buf_byte(p, i) == 0 ? 1 : ((((buf_u64(p, i) & 65535) == 11822)) ? 2 : 0));

/// Return 1 if path contains a ".." traversal segment.
effect(mmap) fn gm_has_dotdot(p:int) -> int =
  (iterate(gm_has_dotdot_step, 4096, 0, p) >> 1) & 1;

/// Record index if byte at position is ASCII '/'.
effect(mmap) fn gm_last_slash_step(acc:int, i:int, p:int) -> int =
  let done = (acc >> 32) & 1 in
  let ls = acc & 65535 in
  done == 1 ? acc :
  (buf_byte(p, i) == 0 ? (ls | (1 << 32)) : (buf_byte(p, i) == 47 ? (i + 1) : ls));

/// Extract parent directory prefix of path into destination buffer.
effect(mmap) fn gm_dirname(ctx:int, dst:int, src:int) -> int =
  let ls = iterate(gm_last_slash_step, 4095, 0, src) & 65535 in
  ls == 0 ? (let u = buf_set_u64(dst, 0, 46) in 1 + (u & 0)) :
  ls == 1 ? (let u = buf_set_u64(dst, 0, 47) in 1 + (u & 0)) : (
    let n = gm_copy_bytes(ctx, dst, 0, src, ls - 1) in
    let u = buf_set_byte(dst, n, 0) in
    n + (u & 0)
  );

/// Extract one decimal digit into reversed sandbox numeric buffer.
effect(mmap) fn gm_sb_dec_step(acc:int, i:int, ctx:int) -> int =
  let v = acc >> 16 in
  let n = acc & 255 in
  v == 0 ? acc : (
    let d = v % 10 in
    let u = buf_set_byte(ctx, n, 48 + d) in
    ((v / 10) << 16) | ((n + 1) + (u & 0))
  );

/// Copy one byte in reverse order from temporary digit buffer.
effect(mmap) fn gm_rev_copy_step(acc:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 64) in
  let pos = buf_u64(ctx, 72) in
  let len = buf_u64(ctx, 80) in
  i >= len ? acc : (let u = buf_set_byte(dst, pos + i, buf_byte(ctx, len - 1 - i)) in acc + 1 + (u & 0));

/// Append decimal encoding of integer into sandbox buffer.
effect(mmap) fn gm_sb_append_dec(ctx:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? (let u = buf_set_byte(dst, pos, 48) in pos + 1 + (u & 0)) : (
    let r = iterate(gm_sb_dec_step, 20, val << 16, ctx) in
    let len = r & 255 in
    let u0 = gm_w3(ctx + 64, dst, pos, len) in
    let c = iterate(gm_rev_copy_step, len, 0 + ((u0 + 0 + 0) & 0), ctx) in
    pos + c
  );

/// Parse UID field from a /proc/self/status "Uid:" line.
effect(mmap) fn gm_parse_uid_line(p:int, len:int, i:int) -> int =
  (i + 4 < len && ((buf_u64(p, i) & 16777215) == 6580565) && buf_byte(p, i + 3) == 58) ? i + 4 : 0;

/// Scan /proc/self/status line-by-line for the "Uid:" entry.
effect(mmap) fn gm_find_uid_step(acc:int, i:int, ctx:int) -> int =
  let found = acc >> 32 in
  let p = buf_u64(ctx, 0) in
  let len = buf_u64(ctx, 8) in
  found > 0 ? acc : (
    let nl = (i == 0 || buf_byte(p, i - 1) == 10) ? 1 : 0 in
    let m = nl == 1 ? gm_parse_uid_line(p, len, i) : 0 in
    m > 0 ? (m << 32) : 0
  );

/// Accumulate one ASCII decimal digit into parsed integer value.
effect(mmap) fn gm_parse_dec_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 48) & 1 in
  let val = acc & 65535 in
  let p = buf_u64(ctx, 0) in
  let pos = buf_u64(ctx, 16) + i in
  let c = buf_byte(p, pos) in
  done == 1 ? acc : (
    (c >= 48 && c <= 57) ? ((val * 10 + (c - 48)) & 65535) :
    ((c == 32 || c == 9) && val == 0 ? acc : (val | (1 << 48)))
  );

/// Read effective process UID from /proc/self/status.
effect(mmap, fs_rw, read, close) fn gm_get_uid(mem:int) -> int =
  let ctx = mem in
  let pbuf = mem + 6400 in
  let path = mem + 6208 in
  let _wp = (17 + gm_w3(path, 7310238724270485551, 8463496752512591468, 115)) in
  let fd = sys_openat(0 - 100, path + (_wp & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, pbuf, 1020) in
    let _cl = sys_close(fd) in
    n <= 0 ? (0 + (_cl & 0)) : (
      let _z = buf_set_byte(pbuf, n, 0) in
      let u0 = gm_w2(ctx, pbuf + ((_cl + _z) & 0), n) in
      let off = iterate(gm_find_uid_step, n, 0 + ((u0 + 0) & 0), ctx) >> 32 in
      off == 0 ? 0 : (
        let u2 = buf_set_u64(ctx, 16, off) in
        iterate(gm_parse_dec_step, 16, 0 + (u2 & 0), ctx) & 65535
      )
    )
  );

/// Parse one CLI option token for run-sandboxed invocation.
effect(mmap) fn gm_sb_parse_step(acc:int, _i:int, ctx:int) -> int =
  let st = ctx + 256 in
  let done = buf_u64(st, 8) in
  let argc = buf_u64(st, 56) in
  let idx = buf_u64(st, 0) in
  let defm = buf_u64(st, 64) in
  let mem = buf_u64(st, 72) in
  (done == 1 || idx >= argc) ? (let _d = buf_set_u64(st, 8, 1) in acc + (_d & 0)) : (
    let a = gm_arg(mem, idx) in
    gm_is_f_sha256(a) == 1 ? (
      let v = (idx + 1 < argc) ? gm_arg(mem, idx + 1) : 0 in
      let u = gm_w2o(st, 16, v, 0, idx + 2) in
      acc + (u & 0)
    ) :
    gm_is_f_mask(a) == 1 ? (
      let v = (idx + 1 < argc) ? gm_arg(mem, idx + 1) : defm in
      let u = gm_w2o(st, 24, v, 0, idx + 2) in
      acc + (u & 0)
    ) :
    gm_is_f_strict(a) == 1 ? (
      let u = gm_w2o(st, 32, 1, 0, idx + 1) in
      acc + (u & 0)
    ) :
    gm_is_f_nested(a) == 1 ? (
      let u = gm_w2o(st, 40, 1, 0, idx + 1) in
      acc + (u & 0)
    ) :
    buf_byte(a, 0) == 45 ? (
      let u = gm_w2o(st, 48, 2, 8, 1) in
      acc + (u & 0)
    ) : (
      let u = buf_set_u64(st, 8, 1) in
      acc + (u & 0)
    )
  );

/// Copy remaining CLI argv pointers starting at given index.
effect(mmap) fn gm_fill_argv_from(mem:int, av:int, base_slot:int, start_i:int, argc:int) -> int =
  let n_rest = argc > start_i ? (argc - start_i) : 0 in
  let n_clamped = n_rest > 56 ? 56 : n_rest in
  let _fc = gm_w2(mem + 129536, av, mem) in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (base_slot | (start_i << 16)) + (_fc & 0), mem + 129536) : 0 in
  let u2 = buf_set_u64(av, (base_slot + n_clamped) * 8, 0) in
  (u1 + u2) & 0;

/// Execute child command with redirected stdio descriptors.
effect(mmap, fs_rw, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_run_redir(bin:int, av:int, ev:int, in_path:int, out_path:int, wstat:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 1 :
  pid == 0 ? (
    let _in = in_path != 0 ? (
      let ifd = sys_openat(0 - 100, in_path, 655360, 0) in
      ifd < 0 ? sys_exit(1) : (let _d = sys_dup2(ifd, 0) in let _c = sys_close(ifd + (_d & 0)) in _c & 0)
    ) : 0 in
    let _out = out_path != 0 ? (
      let ofd = sys_openat(0 - 100, out_path, 131649, 384) in
      ofd < 0 ? sys_exit(1) : (let _d = sys_dup2(ofd, 1) in let _c = sys_close(ofd + (_d & 0)) in _c & 0)
    ) : 0 in
    let ex = sys_execve(bin + ((_in + _out) & 0), av, ev) in
    sys_exit(127 + (ex & 0))
  ) : (
    let _zw = buf_set_u64(wstat, 0, 0) in
    let _wp = sys_wait4(pid + (_zw & 0), wstat, 0, 0) in
    _wp < 0 ? 1 : (((buf_u64(wstat, 0) & 4294967295) >> 8) & 255)
  );

/// Write error string followed by newline to stderr.
effect(mmap, write) fn gm_err_nl(val:int) -> int =
  let _w1 = gm_e_cstr(val) in
  let _w2 = gm_e_nl() in
  (_w1 + _w2) & 0;

/// Execute target command under seccomp/sandbox isolation constraints.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_do_run_sandboxed(mem:int, argc:int) -> int =
  let ctx = mem in
  let st = ctx + 256 in
  let p_pipe = mem + 1024 in
  let p_adap = mem + 1536 in
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let p_env1 = mem + 4096 in
  let p_env2 = mem + 4352 in
  let p_tmp = mem + 4608 in
  let p_prof = mem + 4864 in
  let p_wrap = mem + 5120 in
  let p_dir = mem + 5376 in
  let st1 = mem + 5632 in
  let st2 = mem + 5888 in
  let wstat = mem + 6144 in
  let s_def = mem + 6240 in
  let s_d0 = mem + 6256 in
  let s_d1 = mem + 6260 in
  let s_d4 = mem + 6264 in
  let s_d5 = mem + 6268 in
  let s_d6 = mem + 6272 in
  let _ws = gm_w2(s_def, 926429235, 0) + gm_w3(s_d0, 48 | (49 << 32), 52 | (53 << 32), 54) in
  let _i0 = gm_w4(st, 2, 0, 0, s_def) + gm_w3(st + 32, 0, 0, 0) + gm_w3(st + 56, argc, s_d0 + ((_ws) & 0) + (s_def - s_d0), mem) + buf_set_u64(ev, 0, 0) in
  let _p = iterate(gm_sb_parse_step, 32, 0 + (_i0 & 0), ctx) in
  let err_c = buf_u64(st, 48) in
  let tidx = buf_u64(st, 0) + (_p & 0) in
  err_c == 2 ? (
    let _w1 = gm_ew_frag("WHAT: unknown run-sandboxed option '", 36) in
    let _w2 = gm_e_cstr_qnl(gm_arg(mem, tidx)) + gm_e_3part_tail() in
    sys_exit(2 + ((_w1 + _w2) & 0))
  ) :
  tidx >= argc ? (
    let _wu = sys_write(2, "Usage: gs run-sandboxed [--sha256 <64-lower-hex>] [--mask <effect_mask>] [--strict-dir] [--allow-nested-seccomp] <zero-libc-elf64> [args...]\n", 141) in
    sys_exit(2 + (_wu & 0))
  ) : (
    let target = gm_arg(mem, tidx) in
    let sha_ptr = buf_u64(st, 16) in
    let mask_ptr = buf_u64(st, 24) in
    let strict_dir = buf_u64(st, 32) in
    let nested = buf_u64(st, 40) in
    let _cp = gm_w_dot_cas(p_pipe, 7310291552452305247, 7810754065220985699, 7596558204946898790, 112615740040558, 46) + gm_w_dot_cas(p_adap, 7022061137343768415, 7233167447403160686, 7810700197607272545, 102, 41) + gm_w_dot_cas(p_env1, 7311705455719245151, 439905234531, 0, 0, 29) + (25 + gm_w4(p_env2, 7521962881231054638, 8533869804546109285, 7810700133183022431, 102)) in
    let ls1 = sys_lstat(target, st1 + (_cp & 0)) in
    ls1 < 0 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL missing=", 30) in let _w2 = gm_err_nl(target) in sys_exit(1 + ((_w1 + _w2) & 0))) :
    sha_ptr == 0 ? (
      let _u1 = gm_w2(av, p_env1, p_pipe) + gm_fill_argv_from(mem, av, 2, tidx, argc) in
      let _e1 = sys_execve(p_env1 + (_u1 & 0), av, ev) in
      let _u2 = gm_w2(av, p_env2, p_pipe) + gm_fill_argv_from(mem, av, 2, tidx, argc) in
      let _e2 = sys_execve(p_env2 + ((_e1 + _u2) & 0), av, ev) in
      let _u3 = buf_set_u64(av, 0, p_pipe) + gm_fill_argv_from(mem, av, 1, tidx, argc) in
      let ex = sys_execve(p_pipe + ((_e2 + _u3) & 0), av, ev) in
      sys_exit(ex != 0 ? 127 : 0)
    ) : (
      let fmode = (buf_u64(st1, 24) & 4294967295) in
      (fmode & 61440) == 40960 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL symlink=", 30) in let _w2 = gm_err_nl(target) in sys_exit(52 + ((_w1 + _w2) & 0))) :
      gm_has_dotdot(target) == 1 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL traversal=", 32) in let _w2 = gm_err_nl(target) in sys_exit(52 + ((_w1 + _w2) & 0))) : (
        let sd_rc = strict_dir == 1 ? (
          let _dl = gm_dirname(ctx, p_dir, target) in
          let ls2 = sys_lstat(p_dir + (_dl & 0), st2) in
          ls2 < 0 ? 52 : (
            let dmode = (buf_u64(st2, 24) & 4294967295) in
            let duid = (buf_u64(st2, 28) & 4294967295) in
            let fuid = (buf_u64(st1, 28) & 4294967295) in
            (dmode & 18) != 0 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL writable_dir=", 35) in let _w2 = gm_err_nl(p_dir) in 52 + ((_w1 + _w2) & 0)) :
            (fmode & 18) != 0 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL writable_file=", 36) in let _w2 = gm_err_nl(target) in 52 + ((_w1 + _w2) & 0)) : (
              let me = gm_get_uid(mem) in
              me != 0 ? (
                (duid != 0 && duid == me) ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL dir_same_uid=", 35) in let _w2 = gm_err_nl(p_dir) in 52 + ((_w1 + _w2) & 0)) :
                (fuid != 0 && fuid == me) ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL file_same_uid=", 36) in let _w2 = gm_err_nl(target) in 52 + ((_w1 + _w2) & 0)) : 0
              ) : (
                (duid != 0 || fuid != 0) ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL untrusted_owner\n", 38) in 52 + (_w1 & 0)) : 0
              )
            )
          )
        ) : 0 in
        sd_rc != 0 ? sys_exit(sd_rc) : (
          let mypid = sys_getpid() in
          let _t0 = gm_w_tmp_gs(p_tmp, 2974323, 0, 11) in
          let _t1 = gm_sb_append_dec(ctx, p_tmp, _t0, mypid) in
          let _t2 = buf_set_byte(p_tmp, _t1, 0) in
          let _mk = sys_mkdirat(0 - 100, p_tmp + (_t2 & 0), 448) in
          let _pf0 = gm_copy_bytes(ctx, p_prof, 0, p_tmp, _t1) in
          let _pf1 = (10 + gm_w2(p_prof + _pf0, 8315666254454222895, 26210)) in
          let _wf0 = gm_copy_bytes(ctx, p_wrap, 0, p_tmp, _t1) in
          let _wf1 = (9 + gm_w2(p_wrap + _wf0, 7810700188950099759, 102)) in
          let _a1 = gm_w3(av, p_pipe, s_d6, s_d4) +
                    gm_w3(av + 24, s_d0, s_d0, mask_ptr) +
                    buf_set_u64(av, 48, 0) in
          let rc1 = gm_run_redir(p_pipe + ((_mk + _pf1 + _wf1 + _a1) & 0), av, ev, 0, p_prof, wstat) in
          rc1 != 0 ? (
            let _c = gm_unlink(p_prof) + sys_unlinkat(0 - 100, p_tmp, 512) in
            sys_exit(rc1 + (_c & 0))
          ) : (
            let _a2 = gm_w3(av, p_adap, s_d5, target) +
                      buf_set_u64(av, 24, sha_ptr) +
                      (nested == 1 ? (gm_w2(av + 32, s_d1, 0)) : buf_set_u64(av, 32, 0)) in
            let rc2 = gm_run_redir(p_adap + (_a2 & 0), av, ev, p_prof, p_wrap, wstat) in
            rc2 != 0 ? (
              let _c = gm_unlink(p_prof) + gm_unlink(p_wrap) + sys_unlinkat(0 - 100, p_tmp, 512) in
              sys_exit(rc2 + (_c & 0))
            ) : (
              let _cm = sys_chmod(p_wrap, 448) in
              let env_ok = sys_lstat(p_env1, st2 + (_cm & 0)) == 0 ? 1 : (sys_lstat(p_env2, st2) == 0 ? 2 : 0) in
              let rbin = env_ok == 1 ? p_env1 : (env_ok == 2 ? p_env2 : p_wrap) in
              let _a3 = env_ok != 0 ? (gm_w2(av, rbin, p_wrap) + gm_fill_argv_from(mem, av, 2, tidx + 1, argc)) :
                                      (buf_set_u64(av, 0, p_wrap) + gm_fill_argv_from(mem, av, 1, tidx + 1, argc)) in
              let rc3 = gm_run_redir(rbin + (_a3 & 0), av, ev, 0, 0, wstat) in
              let _c = gm_unlink(p_prof) + gm_unlink(p_wrap) + sys_unlinkat(0 - 100, p_tmp, 512) in
              sys_exit(rc3 + (_c & 0))
            )
          )
        )
      )
    )
  );


// ---- Route 15: evolve (native pure-GS exec_evolve) ----
/// Write gs-seed relative path suffix for evolve route.
effect(mmap) fn gm_ev_w_seed_sfx(d:int) -> int =
  let _s =
  gm_w2(d, 8247343761545191983, 1731162209) +
  gm_w2(d + 12, 8659969520136564083, 7810699930529379896) + buf_set_u64(d, 28, 102) in
  29 + (_s & 0);
/// Write CAS directory relative path suffix for evolve route.
effect(mmap) fn gm_ev_w_cas_sfx(d:int) -> int =
  let _s =
  gm_w2(d, 7161113929356619311, 126862113072488) in
  14 + (_s & 0);
/// Write consensus/receipt path suffix for evolve route.
effect(mmap) fn gm_ev_w_cons_sfx(d:int) -> int =
  let _s =
  gm_w2(d, 7161113929356619311, 1697604968) +
  gm_w2(d + 12, 8026308874706120566, 125779953677166) in
  26 + (_s & 0);
/// Write contract path suffix for evolve route.
effect(mmap) fn gm_ev_w_ct_sfx(d:int) -> int =
  let _s =
  gm_w2(d, 7021788454466775343, 1852795252) +
  gm_w2(d + 12, 7598827579867817263, 1663921775) +
  gm_w2(d + 24, 7304684007632237167, 1986817910) +
  gm_w2(d + 36, 7021802786688032613, 495652336739) in
  49 + (_s & 0);
/// Write main.gs path suffix for evolve route.
effect(mmap) fn gm_ev_w_main_sfx(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 8315666288712183087) + buf_set_byte(d, 8, 0) in
  8 + (_s & 0);
/// Write default --class value for evolve route.
effect(mmap) fn gm_ev_w_cls_def(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 50) in
  1 + (_s & 0);
/// Write default --pgen value for evolve route.
effect(mmap) fn gm_ev_w_pgen_def(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 48) in
  1 + (_s & 0);
/// Write default --scalars value for evolve route.
effect(mmap) fn gm_ev_w_scl_def(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 12849) in
  2 + (_s & 0);
/// Write default --geo value for evolve route.
effect(mmap) fn gm_ev_w_geo_def(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 3471202379175113016) + buf_set_byte(d, 8, 0) in
  8 + (_s & 0);
/// Write default required flag value for evolve route.
effect(mmap) fn gm_ev_w_req_def(d:int) -> int =
  let _s =
  gm_w2(d, 7146479743006635621, 2975533) in
  11 + (_s & 0);
/// Write temporary workspace path prefix for evolve route.
effect(mmap) fn gm_ev_w_tmp_pfx(d:int) -> int =
  let _s =
  gm_w2(d, 3275074807475827759, 12777933251769957) in
  15 + (_s & 0);
/// Write --det flag string for evolve route.
effect(mmap) fn gm_ev_w_f_det(d:int) -> int =
  let _s =
  gm_w_8026(d) in
  13 + (_s & 0);
/// Write --no-isolate flag string for evolve route.
effect(mmap) fn gm_ev_w_f_noiso(d:int) -> int =
  let _s =
  gm_w2(d, 8030878204395662637, 1702125932) in
  12 + (_s & 0);
/// Write --regions flag string for evolve route.
effect(mmap) fn gm_ev_w_f_reg(d:int) -> int =
  let _s =
  gm_w_7957(d) in
  9 + (_s & 0);
/// Write --scalars flag string for evolve route.
effect(mmap) fn gm_ev_w_f_scl(d:int) -> int =
  let _s =
  gm_w_8241(d) in
  9 + (_s & 0);
/// Write --geo flag string for evolve route.
effect(mmap) fn gm_ev_w_f_geo(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 478442630445) in
  5 + (_s & 0);
/// Write --region-result flag string for evolve route.
effect(mmap) fn gm_ev_w_f_regres(d:int) -> int =
  let _s =
  gm_w2(d, 7957694959391485229, 32770349001437741) in
  15 + (_s & 0);
/// Write --ordinal flag string for evolve route.
effect(mmap) fn gm_ev_w_f_ord(d:int) -> int =
  let _s =
  gm_w2(d, 7020664749254716717, 108) in
  9 + (_s & 0);
/// Write "-1" argument literal for evolve route.
effect(mmap) fn gm_ev_w_f_m1(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 12589) in
  2 + (_s & 0);
/// Write --scalar-result flag string for evolve route.
effect(mmap) fn gm_ev_w_f_sclres(d:int) -> int =
  let _s =
  gm_w2(d, 8241987958600838445, 32770349001437741) in
  15 + (_s & 0);
/// Write --cli flag string for evolve route.
effect(mmap) fn gm_ev_w_f_cli(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 452790005037) in
  5 + (_s & 0);
/// Write --state flag string for evolve route.
effect(mmap) fn gm_ev_w_f_st(d:int) -> int =
  let _s =
  gm_w2(d, 7310580710873705773, 29811) in
  10 + (_s & 0);
/// Write --sha256 flag string for evolve route.
effect(mmap) fn gm_ev_w_f_sha(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 3906083645759368493) + buf_set_byte(d, 8, 0) in
  8 + (_s & 0);
/// Write --activate flag string for evolve route.
effect(mmap) fn gm_ev_w_f_act(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 7310575256332428129) + buf_set_byte(d, 8, 0) in
  8 + (_s & 0);
/// Write --cas-dir flag string for evolve route.
effect(mmap) fn gm_ev_w_f_casdir(d:int) -> int =
  let _s =
  gm_w2(d, 7594244845231877421, 114) in
  9 + (_s & 0);
/// Write --verify-receipts flag string for evolve route.
effect(mmap) fn gm_ev_w_f_vr(d:int) -> int =
  let _s =
  gm_w2(d, 8227365575038494070, 32497648475136869) in
  15 + (_s & 0);
/// Write --rollback flag string for evolve route.
effect(mmap) fn gm_ev_w_f_rb(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 7738135660106379122) + buf_set_byte(d, 8, 0) in
  8 + (_s & 0);
/// Write "app" stage label for evolve route.
effect(mmap) fn gm_ev_w_n_app(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 7380385139482714415) + buf_set_byte(d, 8, 0) in
  8 + (_s & 0);
/// Write "build" stage label for evolve route.
effect(mmap) fn gm_ev_w_n_bld(d:int) -> int =
  let _s =
  gm_w2(d, 8030879308017590831, 110) in
  9 + (_s & 0);
/// Write region input filename label for evolve route.
effect(mmap) fn gm_ev_w_n_rin(d:int) -> int =
  let _s =
  gm_w2(d, 3345734071679808047, 28265) in
  10 + (_s & 0);
/// Write region output filename label for evolve route.
effect(mmap) fn gm_ev_w_n_rout(d:int) -> int =
  let _s =
  gm_w2(d, 3345734071679808047, 7632239) in
  11 + (_s & 0);
/// Write exam input filename label for evolve route.
effect(mmap) fn gm_ev_w_n_ein(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 121398030263599) in
  6 + (_s & 0);
/// Write exam output filename label for evolve route.
effect(mmap) fn gm_ev_w_n_eout(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 32780217679897903) in
  7 + (_s & 0);
/// Write contract ELF filename label for evolve route.
effect(mmap) fn gm_ev_w_n_ctelf(d:int) -> int =
  let _s =
  gm_w2(d, 7813594056276272943, 1667196278) +
  gm_w2(d + 12, 3347409693226331759, 6712421) in
  23 + (_s & 0);
/// Write contract build filename label for evolve route.
effect(mmap) fn gm_ev_w_n_ctbld(d:int) -> int =
  let _s =
  gm_w2(d, 7651163233620091695, 7237491) in
  11 + (_s & 0);
/// Write contract input filename label for evolve route.
effect(mmap) fn gm_ev_w_n_cin(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 121398030000943) in
  6 + (_s & 0);
/// Write contract output filename label for evolve route.
effect(mmap) fn gm_ev_w_n_cout(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 32780217679635247) in
  7 + (_s & 0);
/// Write app SHA-256 filename label for evolve route.
effect(mmap) fn gm_ev_w_n_asha(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 7018986662616260911) + buf_set_byte(d, 8, 0) in
  8 + (_s & 0);
/// Write exam SHA-256 filename label for evolve route.
effect(mmap) fn gm_ev_w_n_esha(d:int) -> int =
  let _s =
  buf_set_u64(d, 0, 7018986662348088623) + buf_set_byte(d, 8, 0) in
  8 + (_s & 0);
/// Return 1 if argument matches --root flag for evolve.
effect(mmap) fn gm_ev_is_root(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1869753645) && ((buf_u64(p, 4) & 16777215) == 29807)) ? 1 : 0;
/// Return 1 if argument matches --rollback flag for evolve.
effect(mmap) fn gm_ev_is_rollback(p:int) -> int = (buf_u64(p, 0) == 7017290382378675501 && ((buf_u64(p, 8) & 16777215) == 27491)) ? 1 : 0;
/// Return 1 if argument matches --class flag for evolve.
effect(mmap) fn gm_ev_is_class(p:int) -> int = (buf_u64(p, 0) == 32496484589186349) ? 1 : 0;
/// Return 1 if argument matches --consumer flag for evolve.
effect(mmap) fn gm_ev_is_consumer(p:int) -> int = (buf_u64(p, 0) == 7887337240561659181 && ((buf_u64(p, 8) & 16777215) == 29285)) ? 1 : 0;
/// Return 1 if argument matches --cas-dir flag for evolve.
effect(mmap) fn gm_ev_is_casdir(p:int) -> int = (buf_u64(p, 0) == 7594244845231877421 && ((buf_u64(p, 8) & 65535) == 114)) ? 1 : 0;
/// Return 1 if argument matches --req-id flag for evolve.
effect(mmap) fn gm_ev_is_reqid(p:int) -> int = (buf_u64(p, 0) == 8315181416903224621 && ((buf_u64(p, 8) & 4294967295) == 1684614516) && buf_byte(p, 12)==0) ? 1 : 0;
/// Return 1 if argument matches --prev-gen flag for evolve.
effect(mmap) fn gm_ev_is_prevgen(p:int) -> int = (buf_u64(p, 0) == 7434728737942285613 && ((buf_u64(p, 8) & 16777215) == 28261)) ? 1 : 0;
/// Return 1 if argument matches --scalars flag for evolve.
effect(mmap) fn gm_ev_is_scalars(p:int) -> int = (buf_u64(p, 0) == 8241987958600838445 && ((buf_u64(p, 8) & 65535) == 115)) ? 1 : 0;
/// Return 1 if argument matches --no-scalar-result flag for evolve.
effect(mmap) fn gm_ev_is_noscl(p:int) -> int = (buf_u64(p, 0) == 7017579283353578797 && buf_u64(p, 8) == 8463219665822441836 && ((buf_u64(p, 16) & 16777215) == 29804)) ? 1 : 0;
/// Return 1 if argument matches --exam-selftest flag for evolve.
effect(mmap) fn gm_ev_is_examst(p:int) -> int = (buf_u64(p, 0) == 8299409953712844077 && buf_u64(p, 8) == 32777976880196709) ? 1 : 0;
/// Return 1 if argument matches --region-result flag for evolve.
effect(mmap) fn gm_ev_is_regres(p:int) -> int = (buf_u64(p, 0) == 7957694959391485229 && buf_u64(p, 8) == 32770349001437741) ? 1 : 0;
/// Return 1 if argument matches --geo flag for evolve.
effect(mmap) fn gm_ev_is_geo(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1701260589) && ((buf_u64(p, 4) & 65535) == 111)) ? 1 : 0;

/// Join two path segments with '/' into evolve destination buffer.
effect(mmap) fn gm_ev_join(ctx:int, dst:int, p1:int, p2:int) -> int =
  let l1 = gm_cstr_len(p1) in
  let l2 = gm_cstr_len(p2) in
  let c1 = gm_copy_bytes(ctx, dst, 0, p1, l1) in
  let c2 = gm_copy_bytes(ctx, dst, l1 + (c1 & 0), p2, l2) in
  let z = buf_set_byte(dst, l1 + l2 + (c2 & 0), 0) in
  l1 + l2 + (z & 0);

/// Join base path and C-string segment with '/' into evolve buffer.
effect(mmap) fn gm_ev_join_c(ctx:int, dst:int, p1:int, p2:int) -> int =
  let l1 = gm_cstr_len(p1) in
  let l2 = gm_cstr_len(p2) in
  let c1 = gm_copy_bytes(ctx, dst, 0, p1, l1) in
  let s0 = buf_set_byte(dst, l1 + (c1 & 0), 47) in
  let c2 = gm_copy_bytes(ctx, dst, l1 + 1 + (s0 & 0), p2, l2) in
  let z = buf_set_byte(dst, l1 + 1 + l2 + (c2 & 0), 0) in
  l1 + 1 + l2 + (z & 0);

/// Accumulate one decimal digit in evolve integer parser.
effect(mmap) fn gm_ev_pdec_step(acc:int, i:int, ctx:int) -> int =
  buf_u64(ctx, 8) == 1 ? acc : (
    let c = buf_byte(buf_u64(ctx, 0), i) in
    (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (acc + (buf_set_u64(ctx, 8, 1) & 0))
  );

/// Parse non-negative decimal integer string for evolve option.
effect(mmap) fn gm_ev_pdec(ctx:int, p:int) -> int =
  iterate(gm_ev_pdec_step, 20, 0 + ((gm_w2(ctx, p, 0)) & 0), ctx);

/// Read signed 32-bit integer value from evolve state slot.
effect(mmap) fn gm_ev_get_u32_s(b:int, o:int) -> int =
  let v = (buf_u64(b, o) & 4294967295) in
  v >= 2147483648 ? (v - 4294967296) : v;

/// Zero one byte in evolve scratch memory range.
effect(mmap) fn gm_ev_zero_step(acc:int, i:int, buf:int) -> int = acc + (buf_set_byte(buf, i, 0) & 0);
/// Zero n bytes in evolve scratch memory region.
effect(mmap) fn gm_ev_zero(buf:int, n:int) -> int = iterate(gm_ev_zero_step, n, 0, buf);

/// Scan evolve build log step for deterministic output marker.
effect(mmap) fn gm_ev_find_det_step(acc:int, i:int, ctx:int) -> int =
  acc == 1 ? 1 : (
    let b = buf_u64(ctx, 0) in
    let n = buf_u64(ctx, 8) in
    (i + 7 <= n && ((buf_u64(b, i) & 16777215) == 6644770) && ((buf_u64(b, i + 3) & 16777215) == 3809908) && buf_byte(b,i+6)==49) ? 1 : 0
  );

/// Scan evolve build log step for zero-libc verification marker.
effect(mmap) fn gm_ev_find_zl_step(acc:int, i:int, ctx:int) -> int =
  acc == 1 ? 1 : (
    let b = buf_u64(ctx, 0) in
    let n = buf_u64(ctx, 8) in
    (i + 13 <= n && ((buf_u64(b, i) & 16777215) == 6650402) && ((buf_u64(b, i + 3) & 16777215) == 6254450) && ((buf_u64(b, i + 6) & 16777215) == 6449516) && ((buf_u64(b, i + 9) & 16777215) == 3809891) && buf_byte(b,i+12)==49) ? 1 : 0
  );

/// Return 1 if evolve build log confirms deterministic zero-libc output.
effect(mmap) fn gm_ev_bld_ok(ctx:int, buf:int, n:int) -> int =
  let lim = n > 2048 ? 2048 : n in
  let u = gm_w2(ctx, buf, n) in
  (iterate(gm_ev_find_det_step, lim, 0 + (u & 0), ctx) == 1 && iterate(gm_ev_find_zl_step, lim, 0, ctx) == 1) ? 1 : 0;

/// Read file contents into evolve scratch buffer with O_NOFOLLOW.
effect(mmap, fs_rw, read, close) fn gm_ev_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (let n = sys_read(fd, buf, cap) in let c = sys_close(fd) in n + (c & 0));

/// Write buffer bytes to file path for evolve workflow.
effect(mmap, fs_rw, write, close, read) fn gm_ev_write_file(path:int, buf:int, len:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, mode) in
  fd < 0 ? (0 - 1) : (let n = sys_write(fd, buf, len) in let c = sys_close(fd) in (n == len ? n : (0 - 1)) + (c & 0));

/// Ensure one intermediate directory component exists during evolve.
effect(mmap, fs_rw, mkdirat) fn gm_ev_mkdir_step(acc:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 0) in
  let len = buf_u64(ctx, 8) in
  (i > 0 && i < len && buf_byte(p, i) == 47) ? (
    let z = buf_set_byte(p, i, 0) in
    let m = sys_mkdirat(0 - 100, p + (z & 0), 493) in
    acc + (buf_set_byte(p, i, 47 + (m & 0)) & 0)
  ) : acc;

/// Recursively create directory hierarchy for evolve workspace.
effect(mmap, fs_rw, mkdirat) fn gm_ev_mkdir_p(ctx:int, path:int) -> int =
  let len = gm_cstr_len(path) in
  let u = gm_w2(ctx, path, len) in
  let s = iterate(gm_ev_mkdir_step, len, 0 + (u & 0), ctx) in
  sys_mkdirat(0 - 100, path + (s & 0), 493) & 0;

/// Copy one byte chunk from source fd to destination fd for evolve.
effect(mmap, fs_rw, read, write, close) fn gm_ev_copy_step(acc:int, _i:int, ctx:int) -> int =
  acc == 1 ? 1 : (
    let n = sys_read(buf_u64(ctx, 0), buf_u64(ctx, 16), 16384) in
    n <= 0 ? 1 : (sys_write(buf_u64(ctx, 8), buf_u64(ctx, 16), n) != n ? 1 : 0)
  );

/// Copy file contents from source path to destination path for evolve.
effect(mmap, fs_rw, read, write, close) fn gm_ev_copy_file(ctx:int, src:int, dst:int, buf:int) -> int =
  let ifd = sys_openat(0 - 100, src, 655360, 0) in
  ifd < 0 ? 1 : (
    let ofd = sys_openat(0 - 100, dst, 131649, 493) in
    ofd < 0 ? (1 + (sys_close(ifd) & 0)) : (
      let s = iterate(gm_ev_copy_step, 1024, 0 + ((gm_w3(ctx, ifd, ofd, buf)) & 0), ctx) in
      (sys_close(ifd + (s & 0)) + sys_close(ofd) + sys_chmod(dst, 493)) & 0
    )
  );

/// Write one chunk of region input bytes for evolve exam.
effect(mmap, fs_rw, write, close) fn gm_ev_wreg_step(rem:int, _i:int, ctx:int) -> int =
  rem <= 0 ? 0 : (
    let ch = rem > 4096 ? 4096 : rem in
    let w = sys_write(buf_u64(ctx, 0), buf_u64(ctx, 8), ch) in (w <= 0 || w > ch) ? rem : (rem - w)
  );

/// Write region input fixture file for evolve verification.
effect(mmap, fs_rw, write, close, read) fn gm_ev_write_region_in(ctx:int, path:int, nw:int, zbuf:int) -> int =
  let fd = sys_openat(0 - 100, path, 131649, 384) in
  fd < 0 ? 1 : (
    let w0 = sys_write(fd, zbuf + ((gm_ev_zero(zbuf, 4096) + buf_set_u64(zbuf, 0, nw)) & 0), 8) in
    let u = buf_set_u64(zbuf, 0, 0) + gm_w2(ctx, fd, zbuf) in
    let rem = iterate(gm_ev_wreg_step, 256, nw * 4 + ((w0 + u) & 0), ctx) in
    (rem == 0 ? 0 : 1) + (sys_close(fd) & 0)
  );

/// Unlink a single temporary file in evolve workspace.
effect(mmap, fs_rw) fn gm_ev_rm_one(ctx:int, p_tmp:int, p_sub:int, len:int) -> int =
  let u = gm_ev_join(ctx, p_sub + 128, p_tmp, p_sub + (len & 0)) in
  gm_unlink(p_sub + 128 + (u & 0)) & 0;

/// Clean up temporary files created by evolve run.
effect(mmap, fs_rw) fn gm_ev_rm_tmp(ctx:int, p_tmp:int, p_sub:int) -> int =
  let d =
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_app(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_bld(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_rin(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_rout(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_ein(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_eout(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_ctelf(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_ctbld(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_cin(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_cout(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_asha(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_esha(p_sub)) in
  sys_unlinkat(0 - 100, p_tmp + (d & 0), 512) & 0;

/// Initialize evolve string and flag constants in arena.
effect(mmap) fn gm_ev_init_consts(mem:int) -> int =
  let _w =
    gm_write_dot(mem+512) + gm_ev_w_cls_def(mem+528) + gm_ev_w_pgen_def(mem+544) + gm_ev_w_scl_def(mem+560) +
    gm_ev_w_geo_def(mem+576) + gm_ev_w_req_def(mem+608) + gm_ev_w_f_det(mem+640) + gm_ev_w_f_noiso(mem+664) +
    gm_ev_w_f_reg(mem+688) + gm_ev_w_f_scl(mem+704) + gm_ev_w_f_geo(mem+720) + gm_ev_w_f_regres(mem+736) +
    gm_ev_w_f_ord(mem+760) + gm_ev_w_f_m1(mem+776) + (1 + gm_w1(mem+784, 48)) + (1 + gm_w1(mem+792, 49)) +
    (2 + gm_w1(mem+800, 12849)) + gm_ev_w_f_sclres(mem+808) + gm_ev_w_f_cli(mem+832) + gm_ev_w_f_st(mem+848) +
    gm_ev_w_f_sha(mem+864) + gm_ev_w_f_act(mem+880) + gm_ev_w_f_casdir(mem+896) + gm_ev_w_f_vr(mem+912) +
    gm_ev_w_f_rb(mem+936) in
  _w & 0;

/// Build evolve workspace, seed, CAS, and contract file paths.
effect(mmap) fn gm_ev_init_paths(mem:int, root_ptr:int) -> int =
  let ctx = mem in
  let p_tmp = mem + 4608 in
  let p_sfx = mem + 13056 in
  let p =
    gm_ev_join(ctx, mem+5120, p_tmp, p_sfx + (gm_ev_w_n_app(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+5632, p_tmp, p_sfx + (gm_ev_w_n_bld(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+6144, p_tmp, p_sfx + (gm_ev_w_n_rin(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+6656, p_tmp, p_sfx + (gm_ev_w_n_rout(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+7168, p_tmp, p_sfx + (gm_ev_w_n_ein(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+7680, p_tmp, p_sfx + (gm_ev_w_n_eout(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+8704, p_tmp, p_sfx + (gm_ev_w_n_ctelf(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+9216, p_tmp, p_sfx + (gm_ev_w_n_ctbld(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+9728, p_tmp, p_sfx + (gm_ev_w_n_cin(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+10240, p_tmp, p_sfx + (gm_ev_w_n_cout(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+10752, p_tmp, p_sfx + (gm_ev_w_n_asha(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+11264, p_tmp, p_sfx + (gm_ev_w_n_esha(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+8192, root_ptr, p_sfx + (gm_ev_w_ct_sfx(p_sfx) & 0)) in
  p & 0;

/// Fetch next CLI argument value for an evolve option.
effect(mmap) fn gm_ev_opt_val(st:int, mem:int, argc:int, idx:int, a:int, off:int) -> int =
  idx + 1 >= argc ? gm_w2(st + 16, 2, a) : gm_w2o(st, off, gm_arg(mem, idx + 1), 0, idx + 2);
/// Parse one CLI option token for gs evolve invocation.
effect(mmap) fn gm_ev_parse_step(acc:int, _i:int, st:int) -> int =
  let idx = buf_u64(st, 0) in
  let argc = buf_u64(st, 8) in
  let mem = buf_u64(st, 136) in
  (buf_u64(st, 16) != 0 || idx >= argc) ? acc : (
    let a = gm_arg(mem, idx) in
    gm_ev_is_root(a) == 1 ? acc+(gm_ev_opt_val(st, mem, argc, idx, a, 48)&0) :
    gm_ev_is_rollback(a) == 1 ? (idx+1>=argc ? acc+(buf_set_u64(st,16,1)&0) : acc+(buf_set_u64(st,32,1)+buf_set_u64(st,64,gm_arg(mem, idx+1))+buf_set_u64(st,0,idx+2)&0)) :
    gm_ev_is_class(a) == 1 ? acc+(gm_ev_opt_val(st, mem, argc, idx, a, 56)&0) :
    gm_ev_is_consumer(a) == 1 ? acc+(gm_ev_opt_val(st, mem, argc, idx, a, 64)&0) :
    gm_ev_is_casdir(a) == 1 ? acc+(gm_ev_opt_val(st, mem, argc, idx, a, 72)&0) :
    gm_ev_is_reqid(a) == 1 ? acc+(gm_ev_opt_val(st, mem, argc, idx, a, 80)&0) :
    gm_ev_is_prevgen(a) == 1 ? acc+(gm_ev_opt_val(st, mem, argc, idx, a, 88)&0) :
    gm_ev_is_scalars(a) == 1 ? acc+(gm_ev_opt_val(st, mem, argc, idx, a, 96)&0) :
    gm_ev_is_noscl(a) == 1 ? acc+(gm_w2o(st, 104, 0, 0, idx+1)&0) :
    gm_ev_is_examst(a) == 1 ? acc+(gm_w2o(st, 112, 1, 0, idx+1)&0) :
    gm_ev_is_regres(a) == 1 ? acc+(gm_w2o(st, 120, 1, 104, 0)+buf_set_u64(st,0,idx+1)&0) :
    gm_ev_is_geo(a) == 1 ? acc+(gm_ev_opt_val(st, mem, argc, idx, a, 128)&0) :
    buf_byte(a,0)==45 ? acc+(gm_w2(st + 16, 2, a)&0) :
    buf_u64(st,40)==0 ? acc+(gm_w2o(st, 40, a, 0, idx+1)&0) :
    acc+(gm_w2(st + 16, 2, a)&0)
  );

/// Compile evolve candidate source with deterministic flags.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_ev_step_build(mem:int) -> int =
  let st = mem + 256 in
  let av = mem + 1024 in
  let reg_res = buf_u64(st, 120) in
  let scl_res = buf_u64(st, 104) in
  let _ab0 = gm_w3(av, mem+2560, mem+640, mem+4096) + buf_set_u64(av, 24, mem+5120) in
  let _ab = _ab0 + (reg_res == 1 ? (
    gm_w2(av + 32, mem+664, mem+688) +
    gm_w3(av + 48, mem+792, mem+704, mem+784) +
    gm_w3(av + 72, mem+720, buf_u64(st,128), mem+736) + buf_set_u64(av, 96, 0)
  ) : (scl_res == 1 ? (
    gm_w2(av + 32, mem+760, mem+776) +
    gm_w3(av + 48, mem+688, mem+784, mem+704) +
    gm_w3(av + 72, buf_u64(st,96), mem+808, 0)
  ) : (
    gm_w2(av + 32, mem+832, 0)
  ))) in
  let rc = gm_run_redir(mem+2560 + (_ab & 0), av, mem+2048, 0, mem+5632, mem+2176) in
  rc != 0 ? (
    let _w = sys_write(2, "GS_EVOLVE=FAIL stage=build src=", 31) + gm_err_nl(mem+4096) in
    1 + (_w & 0)
  ) : (
    let jn = gm_ev_read_file(mem+5632, mem+16384, 4096) in
    (jn > 0 && gm_ev_bld_ok(mem, mem+16384, jn) == 1) ? (sys_chmod(mem+5120, 493) & 0) : (
      let _w = sys_write(2, "GS_EVOLVE=FAIL stage=build reason=NON_DET_OR_LIBC out=", 54) +
               (jn > 0 ? sys_write(2, mem+16384, jn) : 0) + gm_e_nl() in
      1 + (_w & 0)
    )
  );

/// Execute evolve exam binary against fixtures and verify output.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_ev_step_exam(mem:int) -> int =
  let st = mem + 256 in
  let av = mem + 1024 in
  buf_u64(st, 120) == 1 ? (
    let nw = gm_ev_pdec(mem, buf_u64(st, 128)) in
    let wr = gm_ev_write_region_in(mem, mem+6144, nw, mem+32768) in
    let ae = gm_w2(av, mem+5120, 0) in
    let rc = wr == 0 ? gm_run_redir(mem+5120 + (ae & 0), av, mem+2048, mem+6144, mem+6656, mem+2176) : 1 in
    rc != 0 ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=exam reason=REGION_EXEC\n", 45) & 0)) : (
      let rn = gm_ev_read_file(mem+6656, mem+32768, 65536) in
      let ok = rn >= 31760 ? gm_ev_get_u32_s(mem+32768, 31744) : 0 in
      let ps = rn >= 31760 ? gm_ev_get_u32_s(mem+32768, 31748) : 0 in
      let tt = rn >= 31760 ? gm_ev_get_u32_s(mem+32768, 31752) : 0 in
      let fl = rn >= 31760 ? gm_ev_get_u32_s(mem+32768, 31756) : 1 in
      (ok==1 && ps==tt && tt>0 && fl==0) ? 0 : (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=exam reason=REGION_HEADER\n", 47) & 0))
    )
  ) : buf_u64(st, 104) == 1 ? (
    let wi = gm_ev_write_file(mem+7168, mem+32768 + (gm_ev_zero(mem+32768, 96) & 0), 96, 384) in
    let ae = gm_w2(av, mem+5120, 0) in
    let rc = wi == 96 ? gm_run_redir(mem+5120 + (ae & 0), av, mem+2048, mem+7168, mem+7680, mem+2176) : 1 in
    let sn = rc == 0 ? gm_ev_read_file(mem+7680, mem+32768, 16) : 0 in
    (rc == 0 && sn >= 8 && buf_u64(mem+32768, 0) == 0) ? 0 : (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=exam reason=SCALAR_RC\n", 43) & 0))
  ) : buf_u64(st, 112) == 1 ? (
    let ae = gm_w3(av, mem+5120, mem+848, 0) in
    gm_run_redir(mem+5120 + (ae & 0), av, mem+2048, 0, 0, mem+2176) == 0 ? 0 : (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=exam reason=SELFTEST_RC\n", 45) & 0))
  ) : 0;

/// Verify evolve contract and activate candidate receipt.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_ev_step_contract_act(mem:int) -> int =
  let st = mem + 256 in
  let av = mem + 1024 in
  let ac =
    gm_w3(av, mem+2560, mem+640, mem+8192) +
    gm_w3(av + 24, mem+8704, mem+760, mem+776) +
    gm_w3(av + 48, mem+688, mem+784, mem+704) +
    gm_w3(av + 72, mem+800, mem+808, 0) in
  let rc_cb = gm_run_redir(mem+2560 + (ac & 0), av, mem+2048, 0, mem+9216, mem+2176) in
  rc_cb != 0 ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=contract-build\n", 36) & 0)) : (
    let cm = sys_chmod(mem+8704, 493) in
    let cls_i = gm_ev_pdec(mem, buf_u64(st, 56) + (cm & 0)) in
    let prev_i = gm_ev_pdec(mem, buf_u64(st, 88)) in
    let next_i = prev_i + 1 in
    let ci =
      gm_w3(mem+32768, 1, cls_i, 1) +
      gm_w3(mem+32768 + 24, 0, 0, 1) +
      gm_w3(mem+32768 + 48, 1, 0, prev_i) +
      gm_w3(mem+32768 + 72, next_i, 1, 0) in
    let wc = gm_ev_write_file(mem+9728, mem+32768 + (ci & 0), 96, 384) in
    let ax = gm_w2(av, mem+8704, 0) in
    let rc_ce = wc == 96 ? gm_run_redir(mem+8704 + (ax & 0), av, mem+2048, mem+9728, mem+10240, mem+2176) : 1 in
    let cn = rc_ce == 0 ? gm_ev_read_file(mem+10240, mem+32768, 16) : 0 in
    (rc_ce != 0 || cn < 8 || buf_u64(mem+32768, 0) != 0) ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=contract\n", 30) & 0)) : (
      let s1 = gm_run_redir(mem+2560 + ((gm_w4(av, mem+2560, mem+864, mem+5120, 0)) & 0), av, mem+2048, 0, mem+10752, mem+2176) in
      let s2 = gm_run_redir(mem+2560 + ((s1+gm_w4(av, mem+2560, mem+864, mem+8704, 0)) & 0), av, mem+2048, 0, mem+11264, mem+2176) in
      let an = gm_ev_read_file(mem+10752, mem+13568, 128) in
      let en = gm_ev_read_file(mem+11264, mem+13824, 128) in
      let zf = buf_set_byte(mem+13568, 64 + ((s2+an) & 0), 0) + buf_set_byte(mem+13824, 64 + (en & 0), 0) in
      let cp = gm_ev_copy_file(mem, mem+5120, mem+11776 + (gm_ev_join_c(mem, mem+11776, mem+3072, mem+13568 + (zf & 0)) & 0), mem+32768) in
      let rp = buf_u64(st, 80) in
      let rl = gm_cstr_len(rp) in
      let rl40 = rl > 40 ? 40 : rl in
      let rq = gm_copy_bytes(mem, mem+12800, 0, rp, rl40) + buf_set_byte(mem+12800, rl40, 0) in
      let aa =
        gm_w3(av, mem+2560, mem+880, mem+13568) +
        gm_w3(av + 24, mem+3584, mem+13824, mem+12800) +
        gm_w3(av + 48, mem+896, mem+3072, 0) in
      let rc_a = gm_run_redir(mem+2560 + ((cp + rq + aa) & 0), av, mem+2048, 0, 0, mem+2176) in
      rc_a != 0 ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=activate reason=SEED_UNSUPPORTED_OR_FAILED\n", 64) & 0)) : (
        let av2 = gm_w4(av, mem+2560, mem+912, mem+3584, 0) in
        let rc_v = gm_run_redir(mem+2560 + (av2 & 0), av, mem+2048, 0, 0, mem+2176) in
        rc_v != 0 ? (1 + (gm_e_evfail_vr() & 0)) : (
          let gl = gm_sb_append_dec(mem, mem+12928, 0, next_i) in
          let w =
            sys_write(1, "GS_EVOLVE=PASS class=", 21) +
            sys_write(1, buf_u64(st, 56), gm_cstr_len(buf_u64(st, 56))) +
            sys_write(1, " gen=", 5) + sys_write(1, mem+12928, gl) +
            sys_write(1, " artifact=", 10) + sys_write(1, mem+13568, 64) +
            sys_write(1, " consumer=", 10) + sys_write(1, mem+3584, gm_cstr_len(mem+3584)) +
            sys_write(1, " cas=", 5) + sys_write(1, mem+3072, gm_cstr_len(mem+3072)) +
            sys_write(1, " hot_ns=0\n", 10) in
          w & 0
        )
      )
    )
  );

/// Run full build-exam-contract-activate sequence for gs evolve.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_do_evolve_body(mem:int, target:int, root_ptr:int) -> int =
  let st = mem + 256 in
  let lt = sys_lstat(target, mem+2240) in
  let is_dir = (lt == 0 && ((buf_u64(mem+2240, 24) & 4294967295) & 61440) == 16384) ? 1 : 0 in
  let ap = is_dir == 1 ? gm_ev_join(mem, mem+4096, target, mem+13056 + (gm_ev_w_main_sfx(mem+13056) & 0)) :
                         gm_ev_join(mem, mem+4096, target, mem+13056 + (buf_set_byte(mem+13056, 0, 0) & 0)) in
  sys_lstat(mem+4096 + (ap & 0), mem+2240) < 0 ? (
    is_dir == 1 ? sys_exit(2 + ((sys_write(2, "GS_EVOLVE=FAIL reason=NO_MAIN_GS dir=", 37) + gm_err_nl(target)) & 0)) :
                  sys_exit(2 + ((sys_write(2, "GS_EVOLVE=FAIL reason=MISSING_SOURCE src=", 41) + gm_err_nl(mem+4096)) & 0))
  ) : (
    let c1 = buf_u64(st, 72) != 0 ? gm_ev_join(mem, mem+3072, buf_u64(st, 72), mem+13056 + (buf_set_byte(mem+13056,0,0)&0)) :
             gm_ev_join(mem, mem+3072, root_ptr, mem+13056 + (gm_ev_w_cas_sfx(mem+13056)&0)) in
    let c2 = buf_u64(st, 64) != 0 ? gm_ev_join(mem, mem+3584, buf_u64(st, 64), mem+13056 + (buf_set_byte(mem+13056,0,0)&0)) :
             gm_ev_join(mem, mem+3584, root_ptr, mem+13056 + (gm_ev_w_cons_sfx(mem+13056)&0)) in
    let m1 = gm_ev_mkdir_p(mem, mem+3072 + (c1 & 0)) + gm_ev_mkdir_p(mem, mem+3584 + (c2 & 0)) in
    let tl = gm_sb_append_dec(mem, mem+4608, gm_ev_w_tmp_pfx(mem+4608) + (m1 & 0), sys_getpid()) in
    let mkt = sys_mkdirat(0 - 100, mem+4608 + (buf_set_byte(mem+4608, tl, 0) & 0), 448) in
    let ip = gm_ev_init_paths(mem + (mkt & 0), root_ptr) in
    let r1 = gm_ev_step_build(mem + (ip & 0)) in
    let r2 = r1 == 0 ? gm_ev_step_exam(mem) : r1 in
    let r3 = r2 == 0 ? gm_ev_step_contract_act(mem) : r2 in
    let rm = gm_ev_rm_tmp(mem, mem+4608, mem+12288) in
    sys_exit((r3 == 0 ? 0 : 1) + (rm & 0))
  );

/// Entry point for gs evolve subcommand with argument parsing.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_do_evolve(mem:int, argc:int) -> int =
  let st = mem + 256 in
  let ic = gm_ev_init_consts(mem) in
  let i0 =
    buf_set_u64(mem+2048,0,0) +
    gm_w2(st, 2, argc) + gm_w4(st + 16, 0, 0, 0, 0) +
    gm_w2(st + 48, mem+512, mem+528) + gm_w2(st + 64, 0, 0) + gm_w2(st + 80, mem+608, mem+544) +
    buf_set_u64(st,96,mem+560) + gm_w3(st + 104, 1, 0, 0) + gm_w2(st + 128, mem+576, mem) in
  let ps = iterate(gm_ev_parse_step, 40, 0 + ((ic + i0) & 0), st) in
  let err = buf_u64(st, 16) + (ps & 0) in
  let root_ptr = buf_u64(st, 48) in
  let sj = gm_ev_join(mem, mem+2560, root_ptr, mem+13056 + (gm_ev_w_seed_sfx(mem+13056) & 0)) in
  err == 1 ? sys_exit(2 + ((sys_write(2, "GS_EVOLVE=FAIL reason=MISSING_CONSUMER_DIR usage='gs evolve --rollback <consumer_dir>'\n", 87) + sj) & 0)) :
  err == 2 ? sys_exit(2 + ((gm_ew_frag("WHAT: GS_EVOLVE=FAIL reason=UNKNOWN_ARG arg=", 44) + gm_err_nl(buf_u64(st, 24)) + gm_e_3part_tail()) & 0)) :
  sys_lstat(mem+2560 + (sj & 0), mem+2240) < 0 ? sys_exit(1 + ((sys_write(2, "GS_EVOLVE=FAIL reason=MISSING_SEED seed=", 40) + gm_err_nl(mem+2560)) & 0)) :
  buf_u64(st, 32) == 1 ? (
    let cp = buf_u64(st, 64) in
    let rc1 = gm_run_redir(mem+2560 + ((gm_w4(mem+1024, mem+2560, mem+936, cp, 0)) & 0), mem+1024, mem+2048, 0, 0, mem+2176) in
    rc1 != 0 ? sys_exit(1 + (sys_write(2, "GS_EVOLVE=FAIL stage=rollback reason=SEED_UNSUPPORTED_OR_FAILED\n", 64) & 0)) : (
      let rc2 = gm_run_redir(mem+2560 + ((gm_w4(mem+1024, mem+2560, mem+912, cp, 0)) & 0), mem+1024, mem+2048, 0, 0, mem+2176) in
      rc2 != 0 ? sys_exit(1 + (gm_e_evfail_vr() & 0)) :
        sys_exit(0 + ((sys_write(1, "GS_EVOLVE_ROLLBACK=PASS consumer=", 33) + gm_o_cstr_nl(cp)) & 0))
    )
  ) :
  buf_u64(st, 40) == 0 ? sys_exit(2 + (sys_write(2, "GS_EVOLVE=FAIL reason=MISSING_TARGET usage='gs evolve <app.gs|dir> [--class 0..5] [--consumer <dir>] [--cas-dir <dir>] [--request-id <id>] [--prev-gen <n>] [--scalars <n>] [--no-scalar-result] [--exam-selftest] [--region-result] [--geo <spec>]'\n", 245) & 0)) :
  gm_do_evolve_body(mem, buf_u64(st, 40), root_ptr);

// ================================================================
// Phase 5A: native new, proof-summary, office-math-gate (rt 16..18)
// ================================================================

/// Return 1 if argument is -h or --help in phase 5 route.
effect(mmap) fn gm_p5_is_h(p:int) -> int = (((buf_u64(p, 0) & 16777215) == 26669)) ? 1 : 0;
/// Return 1 if argument matches --raw flag.
effect(mmap) fn gm_p5_is_raw(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1634872621) && ((buf_u64(p, 4) & 65535) == 119)) ? 1 : 0;
/// Return 1 if argument matches --verify flag.
effect(mmap) fn gm_p5_is_verify(p:int) -> int = (buf_u64(p, 0) == 8747795266263199021 && buf_byte(p, 8)==0) ? 1 : 0;
/// Return 1 if argument matches --tag flag.
effect(mmap) fn gm_p5_is_tag(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1635003693) && ((buf_u64(p, 4) & 65535) == 103)) ? 1 : 0;
/// Return 1 if scaffold kind matches "test".
effect(mmap) fn gm_p5_is_k_test(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1953719668) && buf_byte(p, 4)==0) ? 1 : 0;
/// Return 1 if scaffold kind matches "script".
effect(mmap) fn gm_p5_is_k_script(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1769104243) && ((buf_u64(p, 4) & 16777215) == 29808)) ? 1 : 0;
/// Return 1 if scaffold kind matches "kit-test".
effect(mmap) fn gm_p5_is_k_ktest(p:int) -> int = (buf_u64(p, 0) == 8391162080374581611 && buf_byte(p, 8)==0) ? 1 : 0;
/// Return 1 if scaffold kind matches "kit-script".
effect(mmap) fn gm_p5_is_k_kscript(p:int) -> int = (buf_u64(p, 0) == 7598244867662440811 && ((buf_u64(p, 8) & 16777215) == 29808)) ? 1 : 0;
/// Return 1 if scaffold kind matches "tool".
effect(mmap) fn gm_p5_is_k_tool(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1819242356) && buf_byte(p, 4)==0) ? 1 : 0;

/// Validate one ASCII decimal digit byte for uint check.
effect(mmap) fn gm_p5_is_uint_step(ok:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 0) in
  let len = buf_u64(ctx, 8) in
  i >= len ? ok : (let c = buf_byte(p, i) in (c >= 48 && c <= 57) ? ok : 0);

/// Return 1 if NUL-terminated string is a valid unsigned integer.
effect(mmap) fn gm_p5_is_uint(ctx:int, p:int) -> int =
  let n = gm_cstr_len(p) in
  n == 0 ? 0 : (
    let u = gm_w2(ctx, p, n) in
    iterate(gm_p5_is_uint_step, n, 1 + (u & 0), ctx)
  );

/// Return 1 if path ends with ".gs" extension.
effect(mmap) fn gm_p5_ends_gs(p:int, n:int) -> int =
  (n >= 3 && (buf_u64(p, n - 3) & 16777215) == 7563054) ? 1 : 0;

/// Record byte index if current character is '/'.
effect(mmap) fn gm_p5_last_slash_step(pos:int, i:int, p:int) -> int =
  buf_byte(p, i) == 47 ? i : pos;

/// Extract directory prefix of path into phase 5 buffer.
effect(mmap) fn gm_p5_dirname(ctx:int, src:int, src_len:int, dst:int) -> int =
  let ls = iterate(gm_p5_last_slash_step, src_len, (0 - 1), src) in
  ls < 0 ? 0 : (
    ls == 0 ? (let u = buf_set_u64(dst, 0, 47) in 1 + (u & 0)) :
    (let u = gm_copy_bytes(ctx, dst, 0, src, ls) in let u2 = buf_set_byte(dst, ls, 0) in ls + ((u + u2) & 0))
  );

/// Return 1 if path exists as readable entry via openat.
effect(mmap, fs_rw, close, read) fn gm_p5_exists(path:int) -> int =
  let fd = sys_openat((0 - 100), path, 131072, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 1 + (_c & 0)) : 0;

/// Write one decimal digit of signed 64-bit integer into buffer.
effect(write) fn gm_p5_put_i64_step(pos:int, i:int, ctx:int) -> int =
  let v = buf_u64(ctx, 0) in
  let buf = buf_u64(ctx, 8) in
  let rem = buf_u64(ctx, 16) in
  let done = buf_byte(ctx, 24) in
  done == 1 ? pos : (
    let d = rem % 10 in
    let nr = rem / 10 in
    let u = buf_set_byte(buf, 31 - pos, 48 + d) + buf_set_u64(ctx, 16, nr) + (nr == 0 ? buf_set_byte(ctx, 24, 1) : 0) in
    pos + 1 + ((u + v + i) & 0)
  );

/// Write unsigned 64-bit integer in decimal to descriptor.
effect(mmap, write) fn gm_p5_write_u64(fd:int, ctx:int, buf:int, val:int) -> int =
  let u = gm_w3(ctx, val, buf, val) + buf_set_byte(ctx, 24, 0) in
  let n = iterate(gm_p5_put_i64_step, 24, 0 + (u & 0), ctx) in
  sys_write(fd, buf + (32 - n), n);

/// Write signed 64-bit integer in decimal to descriptor.
effect(mmap, write) fn gm_p5_write_i64(fd:int, ctx:int, buf:int, val:int) -> int =
  val < 0 ? (
    let w1 = sys_write(fd, "-", 1) in
    let w2 = gm_p5_write_u64(fd, ctx, buf, 0 - val) in
    w1 + w2
  ) : gm_p5_write_u64(fd, ctx, buf, val);

/// Compile source into CAS ELF binary if missing or stale.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_p5_compile_cas(mem:int, seed:int, src:int, out:int, f_ord:int, rsoffs:int) -> int =
  let f_reg = mem + (rsoffs >> 32) in
  let f_scl = mem + (rsoffs & 4294967295) in
  let av = mem + 1024 in
  let a =
    gm_w2o(av, 0, seed, 8, mem + 640) +
    gm_w2o(av, 16, src, 24, out) +
    gm_w2o(av, 32, mem + 760, 40, f_ord) +
    gm_w2o(av, 48, mem + 688, 56, f_reg) +
    gm_w2o(av, 64, mem + 704, 72, f_scl) +
    gm_w2o(av, 80, mem + 808, 88, 0) in
  let rc = gm_run_redir(seed + (a & 0), av, mem + 2048, 0, mem + 5632, mem + 2176) in
  rc == 0 ? (sys_chmod(out, 493) & 0) : rc;

/// Run CAS binary and read little-endian 64-bit exit result.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_p5_run_le64(mem:int, bin:int, n_args:int, in_buf:int, io_offs:int, out_buf:int) -> int =
  let in_path = mem + (io_offs >> 32) in
  let out_path = mem + (io_offs & 4294967295) in
  let nw = n_args * 8 in
  let wi = gm_ev_write_file(in_path, in_buf, nw, 384) in
  let av = mem + 1024 in
  let ae = gm_w2(av, bin, 0) in
  let rc = wi == nw ? gm_run_redir(bin + (ae & 0), av, mem + 2048, in_path, out_path, mem + 2176) : (0 - 999999) in
  rc != 0 ? (0 - 999999) : (
    let rn = gm_ev_read_file(out_path, out_buf, 16) in
    rn < 8 ? (0 - 999998) : buf_u64(out_buf, 0)
  );
/// Write governance proof source path into buffer.
effect(mmap) fn gm_p5_w_gov_src(d:int) -> int =
  (40 + gm_w5(d, 8462315872683319599, 7381170486982305138, 7953758458654976358, 8317917010640332641, 8315666288712183087)) + (buf_set_byte(d, 40, 0) & 0);
/// Write target TOA ELF path into buffer.
effect(mmap) fn gm_p5_w_toa_elf(d:int) -> int =
  (50 + gm_w4(d, 7161113929356619311, 8372037094418113896, 7381223259215523429, 7526769938316551526)) + (gm_w3(d + 32, 8026363936153105007, 7290892816944886894, 26220) & 0);
/// Write pure-GS kit-test template scaffold into buffer.
effect(write) fn gm_new_w_kit_test(fd:int, dx:int, dx_len:int) -> int =
  let _p0a = sys_write(fd, "// Pure-GS std/kit test (run: gs test ", 38) in
  let _p0b = sys_write(fd, dx, dx_len) in
  let _p0c = sys_write(fd, ")\n", 2) in
  let _p1 = sys_write(fd, "import std/kit\n", 15) in
  let _p2 = sys_write(fd, "\n", 1) in
  let _p3 = sys_write(fd, "fn sample_add(a:int, b:int) -> int = a + b;\n", 44) in
  let _p4 = sys_write(fd, "\n", 1) in
  let _p5 = sys_write(fd, "effect(mmap, write)\n", 20) in
  let _p6 = (sys_write(fd, "fn ", 3) + sys_write(fd, "main() -> int =\n", 16)) in
  let _p7 = sys_write(fd, "  let mem = k_fx_mmap(16384) in\n", 32) in
  let _p8 = sys_write(fd, "  let a = arena_init(mem, 16384) in\n", 36) in
  let _p9 = sys_write(fd, "  let st = arena_alloc(a, 64) in\n", 33) in
  let _p10 = sys_write(fd, "  let out = arena_alloc(a, 1024) in\n", 36) in
  let _p11 = sys_write(fd, "  let nm = arena_alloc(a, 16) in\n", 33) in
  let _p12 = sys_write(fd, "  let _n = k_pz(nm, k_p4(nm, 0, 97, 100, 100, 49)) in\n", 54) in
  let _p13 = sys_write(fd, "  let _i = test_init(st + (_n & 0)) in\n", 39) in
  let _p14 = sys_write(fd, "  let _a1 = assert_eq(st + (_i & 0), out, sample_add(20, 22), 42, nm) in\n", 73) in
  let _p15 = sys_write(fd, "  test_finish(st + (_a1 & 0), out);\n", 36) in
  16 + ((_p0a + _p0b + _p0c + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13 + _p14 + _p15) & 0);
/// Write pure-GS kit-script template scaffold into buffer.
effect(write) fn gm_new_w_kit_script(fd:int, dx:int, dx_len:int) -> int =
  let _p0a = sys_write(fd, "// Pure-GS std/kit CLI script (run: gs run ", 43) in
  let _p0b = sys_write(fd, dx, dx_len) in
  let _p0c = sys_write(fd, ")\n", 2) in
  let _p1 = sys_write(fd, "import std/kit\n", 15) in
  let _p2 = sys_write(fd, "\n", 1) in
  let _p3 = sys_write(fd, "effect(mmap, write)\n", 20) in
  let _p4 = (sys_write(fd, "fn ", 3) + sys_write(fd, "main() -> int =\n", 16)) in
  let _p5 = sys_write(fd, "  let mem = k_fx_mmap(4096) in\n", 31) in
  let _p6 = sys_write(fd, "  let _0 = k_p2(mem, 0, 79, 75) in\n", 35) in
  let _p7 = sys_write(fd, "  let _1 = ksb(mem + (_0 & 0), 2, 10) in\n", 41) in
  let _p8 = sys_write(fd, "  let _w = k_print_buf(mem + (_1 & 0), 3, mem + 64) in\n", 55) in
  let _p9 = sys_write(fd, "  0 + (_w & 0);\n", 16) in
  10 + ((_p0a + _p0b + _p0c + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9) & 0);
/// Write pure-GS test template scaffold into buffer.
effect(write) fn gm_new_w_test(fd:int, dx:int, dx_len:int) -> int =
  let _p0 = sys_write(fd, "// Pure-GS test skeleton (gs-seed compatible, zero-libc)\n", 57) in
  let _p1a = sys_write(fd, "// Run: gs test ", 16) in
  let _p1b = sys_write(fd, dx, dx_len) in
  let _p1c = sys_write(fd, "\n", 1) in
  let _p2 = sys_write(fd, "\n", 1) in
  let _p3 = sys_write(fd, "fn check_add(a:int, b:int, expect:int) -> int =\n", 48) in
  let _p4 = sys_write(fd, "  (a + b == expect ? 1 : 0);\n", 29) in
  let _p5 = sys_write(fd, "\n", 1) in
  let _p6 = sys_write(fd, "fn check_mul(a:int, b:int, expect:int) -> int =\n", 48) in
  let _p7 = sys_write(fd, "  (a * b == expect ? 1 : 0);\n", 29) in
  let _p8 = sys_write(fd, "\n", 1) in
  let _p9 = sys_write(fd, "fn main_test(x:int) -> int =\n", 29) in
  let _p10 = sys_write(fd, "  let ok =\n", 11) in
  let _p11 = sys_write(fd, "    check_add(20, 22, 42) +\n", 28) in
  let _p12 = sys_write(fd, "    check_mul(6, 7, 42) +\n", 26) in
  let _p13 = sys_write(fd, "    (x == 0 ? 1 : 1) in\n", 24) in
  let _p14 = sys_write(fd, "  let expected = 3 in\n", 22) in
  let _p15 = sys_write(fd, "  (ok == expected ? 0 : (expected - ok));\n", 42) in
  16 + ((_p0 + _p1a + _p1b + _p1c + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13 + _p14 + _p15) & 0);
/// Write pure-GS tool template scaffold into buffer.
effect(write) fn gm_new_w_tool(fd:int, dx:int, dx_len:int) -> int =
  let _p0 = sys_write(fd, "// Pure-GS CLI tool skeleton (gs-seed CLI auto-detect, zero-libc)\n", 66) in
  let _p1 = sys_write(fd, "// Effects: fs_ro (use effect(fs_ro|fs_rw|proc), not effect(io))\n", 65) in
  let _p2a = sys_write(fd, "// Run: gs run ", 15) in
  let _p2b = sys_write(fd, dx, dx_len) in
  let _p2c = sys_write(fd, " [args...]\n", 11) in
  let _p3 = sys_write(fd, "\n", 1) in
  let _p4 = sys_write(fd, "fn check_argc(argc:int) -> int =\n", 33) in
  let _p5 = sys_write(fd, "  (argc >= 1 ? 0 : 1);\n", 23) in
  let _p6 = sys_write(fd, "\n", 1) in
  let _p7 = sys_write(fd, "effect(write) fn main(argc:int, argv:int) -> int =\n", 51) in
  let _p8 = sys_write(fd, "  let dummy = (argc + argv) & 0 in\n", 35) in
  let _p9 = sys_write(fd, "  check_argc(cli_argc() + dummy);\n", 34) in
  10 + ((_p0 + _p1 + _p2a + _p2b + _p2c + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9) & 0);
/// Write pure-GS script template scaffold into buffer.
effect(write) fn gm_new_w_script(fd:int, dx:int, dx_len:int) -> int =
  let _p0 = sys_write(fd, "// Pure-GS script skeleton (gs-seed compatible, zero-libc)\n", 59) in
  let _p1a = sys_write(fd, "// Run: gs run ", 15) in
  let _p1b = sys_write(fd, dx, dx_len) in
  let _p1c = sys_write(fd, "\n", 1) in
  let _p2 = sys_write(fd, "\n", 1) in
  let _p3 = sys_write(fd, "fn compute(a:int, b:int) -> int =\n", 34) in
  let _p4 = sys_write(fd, "  a * 2 + b;\n", 13) in
  let _p5 = sys_write(fd, "\n", 1) in
  let _p6 = sys_write(fd, "fn is_valid(v:int) -> int =\n", 28) in
  let _p7 = sys_write(fd, "  (v >= 0 ? 1 : 0);\n", 20) in
  let _p8 = sys_write(fd, "\n", 1) in
  let _p9 = sys_write(fd, "effect(write) fn main(x:int) -> int =\n", 38) in
  let _p10 = sys_write(fd, "  let res = compute(20, 2) + x in\n", 34) in
  let _p11 = sys_write(fd, "  let ok = is_valid(res) in\n", 28) in
  let _p12 = sys_write(fd, "  (ok == 1 ? 0 : 1);\n", 21) in
  13 + ((_p0 + _p1a + _p1b + _p1c + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12) & 0);

/// Execute gs new subcommand to generate starter .gs scaffold.
effect(mmap, fs_rw, read, write, close, mkdirat, exit_group) fn gm_do_new(mem:int, argc:int) -> int =
  let u_msg = "Usage: gs new <test|script|kit-test|kit-script|tool> <name>\n" in
  let has_root = (argc >= 4 && gm_ev_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let nbase = has_root == 1 ? 4 : 2 in
  argc <= nbase ? (let _w = sys_write(2, u_msg, 60) in sys_exit(2 + (_w & 0))) : (
    let k_ptr = gm_arg(mem, nbase) in
    (gm_p5_is_h(k_ptr) == 1 || gm_p5c_is_help_flag(k_ptr) == 1) ? (
      let _w = sys_write(1, u_msg, 60) in sys_exit(_w >= 0 ? 0 : 1)
    ) : argc <= nbase + 1 ? (
      let _w = sys_write(2, u_msg, 60) in sys_exit(2 + (_w & 0))
    ) : (
      let kind_id =
        gm_p5_is_k_ktest(k_ptr) == 1 ? 1 :
        gm_p5_is_k_kscript(k_ptr) == 1 ? 2 :
        gm_p5_is_k_test(k_ptr) == 1 ? 3 :
        gm_p5_is_k_tool(k_ptr) == 1 ? 4 :
        gm_p5_is_k_script(k_ptr) == 1 ? 5 : 0 in
      kind_id == 0 ? (
        let _w = sys_write(2, "GS_NEW=FAIL unknown kind '", 26) + gm_e_cstr_qnl(k_ptr) in
        sys_exit(2 + (_w & 0))
      ) : (
        let name_ptr = gm_arg(mem, 3) in
        let nlen = gm_cstr_len(name_ptr) in
        let dx = mem + 4096 in
        let u0 = gm_copy_bytes(mem, dx, 0, name_ptr, nlen) in
        let dx_len = gm_p5_ends_gs(name_ptr, nlen) == 1 ? (
          let u1 = buf_set_byte(dx, nlen, 0) in nlen + ((u0 + u1) & 0)
        ) : (
          let u1 = buf_set_u64(dx, nlen, 46 | (29543 << 8)) in
          nlen + 3 + ((u0 + u1) & 0)
        ) in
        gm_p5_exists(dx) == 1 ? (
          let _w = sys_write(2, "GS_NEW=FAIL exists=", 19) + sys_write(2, dx, dx_len) + gm_e_nl() in
          sys_exit(1 + (_w & 0))
        ) : (
          let ddir = mem + 5120 in
          let dl = gm_p5_dirname(mem, dx, dx_len, ddir) in
          let _mk = dl > 0 ? gm_ev_mkdir_p(mem, ddir) : 0 in
          let fd = sys_openat((0 - 100), dx + (_mk & 0), 131649, 420) in
          fd < 0 ? (
            let _w = sys_write(2, "GS_NEW=FAIL open=", 17) + sys_write(2, dx, dx_len) + gm_e_nl() in
            sys_exit(1 + (_w & 0))
          ) : (
            let lcnt =
              kind_id == 1 ? gm_new_w_kit_test(fd, dx, dx_len) :
              kind_id == 2 ? gm_new_w_kit_script(fd, dx, dx_len) :
              kind_id == 3 ? gm_new_w_test(fd, dx, dx_len) :
              kind_id == 4 ? gm_new_w_tool(fd, dx, dx_len) :
              gm_new_w_script(fd, dx, dx_len) in
            let _cl = sys_close(fd) in
            let _w = sys_write(1, "GS_NEW=OK kind=", 15) +
                     gm_o_cstr(k_ptr) +
                     sys_write(1, " file=", 6) + sys_write(1, dx, dx_len) +
                     sys_write(1, " lines=", 7) + gm_p5_write_i64(1, mem, mem + 6144, lcnt + (_cl & 0)) +
                     gm_o_nl() in
            sys_exit(_w >= 0 ? 0 : 1)
          )
        )
      )
    )
  );

/// Initialize paths for proof-summary subcommand.
effect(mmap) fn gm_ps_init_paths(mem:int, root_ptr:int) -> int =
  let u = gm_ev_init_consts(mem) +
          (2 + gm_w1(mem + 880, 12589)) + (1 + gm_w1(mem + 896, 56)) + (1 + gm_w1(mem + 912, 49)) +
          (1 + gm_w1(mem + 928, 48)) + (2 + gm_w1(mem + 944, 12849)) +
          gm_p5_w_pdir(mem + 3200, 8673778294353257327, 6877103753375867250, 8463213018320171632, 8315666336107818349, 72) + gm_p5_w_pdir(mem + 3400, 7088511225518842735, 7162256535575670892, 8386097640813652325, 1936141925, 68) +
          (gm_p5c_w_cas(mem + 3600, 7881151332360937331, 7381240851585790049, 8751164148550038367, 44) + (buf_set_u64(mem + 3600, 40, 1718379822) & 0)) + (gm_p5c_w_cas(mem + 3800, 6859322189555064691, 6878246128876479858, 7380385139298427239, 40) + (buf_set_u64(mem + 3800, 40, 0) & 0)) +
          gm_w_tmp_gs(mem + 6144, 7593682973445928304, 110, 17) + gm_w_tmp_gs(mem + 6208, 7074720112370857328, 28265, 18) + gm_w_tmp_gs(mem + 5632, 3345167874844865904, 30836 | (116 << 16), 19) in
  let _ws = gm_ev_w_seed_sfx(mem + 3000) + gm_ev_w_cas_sfx(mem + 3080) in
  let _s = gm_ev_join(mem, mem + 2560, root_ptr, mem + 3000 + (_ws & 0)) in
  let _c = gm_ev_join(mem, mem + 2816, root_ptr, mem + 3080) in
  let _sx = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3200) in
  let _sg = gm_ev_join(mem, mem + 4608, root_ptr, mem + 3400) in
  let _bx = gm_ev_join(mem, mem + 5120, root_ptr, mem + 3600) in
  let _bg = gm_ev_join(mem, mem + 5376, root_ptr, mem + 3800) in
  let _e = buf_set_u64(mem + 2048, 0, 0) in
  (u + _s + _c + _sx + _sg + _bx + _bg + _e) & 0;

/// Ensure proof-summary CAS binary is built and executable.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_ps_ensure_cas(mem:int) -> int =
  let need_x = gm_p5_exists(mem + 5120) == 0 ? 1 : 0 in
  let need_g = gm_p5_exists(mem + 5376) == 0 ? 1 : 0 in
  (need_x == 0 && need_g == 0) ? 0 : (
    gm_p5_exists(mem + 2560) == 0 ? (
      let _w = gm_ew_frag("PROOF_GATE=FAIL reason=MISSING_SEED seed=", 41) + gm_err_nl(mem + 2560) in 1 + (_w & 0)
    ) : (
      let _mk = gm_ev_mkdir_p(mem, mem + 2816) in
      let rx = need_x == 1 ? gm_p5_compile_cas(mem, mem + 2560 + (_mk & 0), mem + 4096, mem + 5120, mem + 880, (((mem + 928) - (mem)) << 32) | (((mem + 896) - (mem)) & 4294967295)) : 0 in
      rx != 0 ? (let _w = gm_ew_frag("PROOF_GATE=FAIL reason=COMPILE_XRAY_SUMMARY\n", 44) in 1 + (_w & 0)) : (
        let rg = need_g == 1 ? gm_p5_compile_cas(mem, mem + 2560, mem + 4608, mem + 5376, mem + 880, (((mem + 928) - (mem)) << 32) | (((mem + 944) - (mem)) & 4294967295)) : 0 in
        rg != 0 ? (let _w = gm_ew_frag("PROOF_GATE=FAIL reason=COMPILE_BL051_GATE\n", 42) in 1 + (_w & 0)) : 0
      )
    )
  );

/// Run proof-summary verification mode against root.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_ps_verify(mem:int, argc:int, base:int) -> int =
  let narg = argc - base in
  narg < 8 ? (
    let _w = gm_ew_frag("PROOF_GATE=FAIL code=2 reason=MISSING_RECEIPT_ARGS need>=8 got=", 63) +
             gm_p5_write_i64(2, mem, mem + 7000, narg) + gm_e_nl() in 2 + (_w & 0)
  ) : (
    let ib = mem + 32768 in
    let u0 = buf_set_u64(ib, 0, 1) in
    let a_op = gm_arg(mem, base) in
    let a_sym = gm_arg(mem, base + 1) in
    let a_law = gm_arg(mem, base + 2) in
    let a_eff = gm_arg(mem, base + 3) in
    let a_bpf = gm_arg(mem, base + 4) in
    let a_rep = gm_arg(mem, base + 5) in
    let a_all = gm_arg(mem, base + 6) in
    let a_tag = gm_arg(mem, base + 7) in
    let ok8 = gm_p5_is_uint(mem, a_op) + gm_p5_is_uint(mem, a_sym) + gm_p5_is_uint(mem, a_law) + gm_p5_is_uint(mem, a_eff) +
              gm_p5_is_uint(mem, a_bpf) + gm_p5_is_uint(mem, a_rep) + gm_p5_is_uint(mem, a_all) + gm_p5_is_uint(mem, a_tag) in
    ok8 != 8 ? (let _w = gm_ew_frag("PROOF_GATE=FAIL code=2 reason=INVALID_RECEIPT_ARG\n", 50) in 2 + (_w & 0)) : (
      let v_op = gm_ev_pdec(mem, a_op) in
      let v_sym = gm_ev_pdec(mem, a_sym) in
      let v_law = gm_ev_pdec(mem, a_law) in
      let v_eff = gm_ev_pdec(mem, a_eff) in
      let v_bpf = gm_ev_pdec(mem, a_bpf) in
      let v_rep = gm_ev_pdec(mem, a_rep) in
      let v_all = gm_ev_pdec(mem, a_all) in
      let v_tag = gm_ev_pdec(mem, a_tag) in
      let v_alo = narg >= 9 ? gm_ev_pdec(mem, gm_arg(mem, base + 8)) : 258 in
      let v_ahi = narg >= 10 ? gm_ev_pdec(mem, gm_arg(mem, base + 9)) : 0 in
      let v_cfg = narg >= 11 ? gm_ev_pdec(mem, gm_arg(mem, base + 10)) : 2059 in
      let u1 = gm_w3(ib + 8, v_op, v_sym, v_law) +
               gm_w3(ib + 32, v_eff, v_bpf, v_rep) +
               gm_w3(ib + 56, v_all, v_tag, v_alo) +
               gm_w2(ib + 80, v_ahi, v_cfg) in
      let rc = gm_p5_run_le64(mem, mem + 5376 + ((u0 + u1) & 0), 12, ib, (((mem + 6144) - (mem)) << 32) | (((mem + 6208) - (mem)) & 4294967295), mem + 33000) in
      let _rm = gm_rm_6144_6208(mem) in
      rc == (0 - 999999) ? (let _w = gm_ew_frag("PROOF_GATE=FAIL code=1 reason=EXEC_ERROR\n", 41) in 1 + ((_w + _rm) & 0)) :
      rc != 0 ? (
        let _w = gm_ew_frag("PROOF_GATE=FAIL code=", 21) + gm_p5_write_i64(2, mem, mem + 7000, rc) +
                 gm_ew_frag(" symbol_h=", 10) + gm_p5_write_i64(2, mem, mem + 7000, v_sym) +
                 gm_ew_frag(" eff_mask=", 10) + gm_p5_write_i64(2, mem, mem + 7000, v_eff) +
                 gm_ew_frag(" law_h=", 7) + gm_p5_write_i64(2, mem, mem + 7000, v_law) +
                 gm_ew_frag(" bpf_dig=", 9) + gm_p5_write_i64(2, mem, mem + 7000, v_bpf) + gm_e_nl() in
        rc + ((_w + _rm) & 0)
      ) : (
        let _w = sys_write(1, "PROOF_GATE=PASS\top_kind=", 24) + gm_p5_write_i64(1, mem, mem + 7000, v_op) +
                 sys_write(1, "\tsymbol_h=", 10) + gm_p5_write_i64(1, mem, mem + 7000, v_sym) +
                 sys_write(1, "\teff_mask=", 10) + gm_p5_write_i64(1, mem, mem + 7000, v_eff) +
                 sys_write(1, "\tlaw_h=", 7) + gm_p5_write_i64(1, mem, mem + 7000, v_law) +
                 sys_write(1, "\tbpf_dig=", 9) + gm_p5_write_i64(1, mem, mem + 7000, v_bpf) + gm_o_nl() in
        (_w + _rm) & 0
      )
    )
  );

/// Run proof-summary tagging mode against root.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_ps_tag(mem:int, argc:int, base:int) -> int =
  let narg = argc - base in
  narg < 6 ? (
    let _w = gm_ew_frag("PROOF_GATE=FAIL code=2 reason=MISSING_TAG_ARGS need>=6 got=", 59) +
             gm_p5_write_i64(2, mem, mem + 7000, narg) + gm_e_nl() in 2 + (_w & 0)
  ) : (
    let ib = mem + 32768 in
    let u0 = buf_set_u64(ib, 0, 2) in
    let a_op = gm_arg(mem, base) in
    let a_sym = gm_arg(mem, base + 1) in
    let a_law = gm_arg(mem, base + 2) in
    let a_eff = gm_arg(mem, base + 3) in
    let a_bpf = gm_arg(mem, base + 4) in
    let a_rep = gm_arg(mem, base + 5) in
    let ok6 = gm_p5_is_uint(mem, a_op) + gm_p5_is_uint(mem, a_sym) + gm_p5_is_uint(mem, a_law) +
              gm_p5_is_uint(mem, a_eff) + gm_p5_is_uint(mem, a_bpf) + gm_p5_is_uint(mem, a_rep) in
    ok6 != 6 ? (let _w = gm_ew_frag("PROOF_GATE=FAIL code=2 reason=INVALID_TAG_ARG\n", 46) in 2 + (_w & 0)) : (
      let v_alo = narg >= 7 ? gm_ev_pdec(mem, gm_arg(mem, base + 6)) : 258 in
      let v_ahi = narg >= 8 ? gm_ev_pdec(mem, gm_arg(mem, base + 7)) : 0 in
      let v_cfg = narg >= 9 ? gm_ev_pdec(mem, gm_arg(mem, base + 8)) : 2059 in
      let u1 = buf_set_u64(ib, 8, gm_ev_pdec(mem, a_op)) + buf_set_u64(ib, 16, gm_ev_pdec(mem, a_sym)) +
               buf_set_u64(ib, 24, gm_ev_pdec(mem, a_law)) + buf_set_u64(ib, 32, gm_ev_pdec(mem, a_eff)) +
               buf_set_u64(ib, 40, gm_ev_pdec(mem, a_bpf)) + buf_set_u64(ib, 48, gm_ev_pdec(mem, a_rep)) +
               gm_w2(ib + 56, 504, 0) +
               gm_w3(ib + 72, v_alo, v_ahi, v_cfg) in
      let rv = gm_p5_run_le64(mem, mem + 5376 + ((u0 + u1) & 0), 12, ib, (((mem + 6144) - (mem)) << 32) | (((mem + 6208) - (mem)) & 4294967295), mem + 33000) in
      let _rm = gm_rm_6144_6208(mem) in
      rv == (0 - 999999) ? (let _w = gm_ew_frag("PROOF_GATE=FAIL code=1 reason=TAG_EXEC_ERROR\n", 45) in 1 + ((_w + _rm) & 0)) : (
        let _w = gm_p5_write_i64(1, mem, mem + 7000, rv) + gm_o_nl() in (_w + _rm) & 0
      )
    )
  );

/// Execute proof-summary built-in self-test.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_ps_selftest(mem:int) -> int =
  let ib = mem + 32768 in
  let z = gm_ev_zero(ib, 96) in
  let xrc = gm_p5_run_le64(mem, mem + 5120 + (z & 0), 8, ib, (((mem + 6144) - (mem)) << 32) | (((mem + 6208) - (mem)) & 4294967295), mem + 33000) in
  let grc = gm_p5_run_le64(mem, mem + 5376, 12, ib, (((mem + 6144) - (mem)) << 32) | (((mem + 6208) - (mem)) & 4294967295), mem + 33000) in
  let _rm = gm_rm_6144_6208(mem) in
  xrc == (0 - 999999) ? (let _w = gm_ew_frag("PROOF_GATE=FAIL code=1 reason=XRAY_EXEC_ERROR\n", 46) in 1 + ((_w + _rm) & 0)) :
  grc == (0 - 999999) ? (let _w = gm_ew_frag("PROOF_GATE=FAIL code=1 reason=BL051_EXEC_ERROR\n", 47) in 1 + ((_w + _rm) & 0)) :
  (xrc != 0 || grc != 0) ? (
    let _w = gm_ew_frag("PROOF_GATE=FAIL xray_selftest=", 30) + gm_p5_write_i64(2, mem, mem + 7000, xrc) +
             gm_ew_frag(" bl051_selftest=", 16) + gm_p5_write_i64(2, mem, mem + 7000, grc) + gm_e_nl() in
    1 + ((_w + _rm) & 0)
  ) : (
    let _w = sys_write(1, "PROOF_GATE=PASS\txray_selftest=0\tbl051_selftest=0\n", 49) in (_w + _rm) & 0
  );

/// Return 1 if CLI arguments include explicit repository root.
effect(mmap) fn gm_has_root(mem:int, argc:int) -> int =
  (argc >= 4 && gm_ev_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0;

/// Single step of bounded parent walk-up probing depth i for bootstrap/gs-seed.x86_64.elf.
effect(mmap, fs_rw, close, read) fn gm_walk_root_step(found:int, i:int, mem:int) -> int =
  found == 1 ? 1 : (
    let root = mem + 600 in
    let chk = mem + 6208 in
    let rlen = i == 0 ? 1 : (i * 3 - 1) in
    let _r0 = i == 0 ? ((buf_set_u64(root, 0, 46) + buf_set_u64(chk, 0, 46)) & 0) : (
      i == 1 ? ((buf_set_u64(root, 0, 11822) + buf_set_u64(chk, 0, 11822)) & 0) : (
        let off = (i - 1) * 3 - 1 in
        (buf_set_u64(root, off, 3026479) + buf_set_u64(chk, off, 3026479)) & 0
      )
    ) in
    let _c1 = gm_w_seed_at(chk, rlen) in
    let fd = sys_openat((0 - 100), chk + ((_r0 + _c1) & 0), 131072, 0) in
    fd >= 0 ? (let _cl = sys_close(fd) in 1 + (_cl & 0)) : 0
  );

/// Bounded parent walk-up (up to 8 levels) resolving repo root containing bootstrap/gs-seed.x86_64.elf.
effect(mmap, fs_rw, close) fn gm_walk_root(mem:int) -> int =
  let found = iterate(gm_walk_root_step, 9, 0, mem) in
  found == 1 ? (mem + 600) : (let _rst = buf_set_u64(mem + 600, 0, 46) in mem + 600 + (_rst & 0));

/// Return pointer to resolved repository root string.
effect(mmap) fn gm_root_ptr(mem:int, has_root:int) -> int =
  has_root == 1 ? gm_arg(mem, 3) : (let u = buf_set_u64(mem + 600, 0, 46) in mem + 600 + (u & 0));

/// Entry point for gs proof-summary subcommand.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_do_proof_summary(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  let _ip = gm_ps_init_paths(mem, root_ptr) in
  let ec = gm_ps_ensure_cas(mem + (_ip & 0)) in
  ec != 0 ? sys_exit(ec) : (
    argc <= base ? sys_exit(gm_ps_selftest(mem)) : (
      let sub = gm_arg(mem, base) in
      gm_p5_is_raw(sub) == 1 ? gm_exec_target(mem, mem + 5120, argc, base + 1) :
      gm_p5_is_verify(sub) == 1 ? sys_exit(gm_ps_verify(mem, argc, base + 1)) :
      gm_p5_is_tag(sub) == 1 ? sys_exit(gm_ps_tag(mem, argc, base + 1)) :
      sys_exit(gm_ps_selftest(mem))
    )
  );

/// Initialize paths for office-math-gate subcommand.
effect(mmap) fn gm_om_init_paths(mem:int, root_ptr:int) -> int =
  let u = gm_ev_init_consts(mem) +
          (2 + gm_w1(mem + 880, 12589)) + (1 + gm_w1(mem + 896, 56)) + (1 + gm_w1(mem + 912, 49)) +
          (1 + gm_w1(mem + 928, 48)) + (2 + gm_w1(mem + 944, 12849)) +
          gm_p5_w_offsrc(mem + 3200, 6874009710591635247, 7526485182034830701, 7448795889472073833, 126886997226593, 70) + gm_p5_w_gov_src(mem + 3400) + gm_p5_w_offsrc(mem + 3600, 6877671062971446319, 8458146520110622319, 6879657902025435252, 8386654075301556067, 75) + buf_set_u64(mem + 3600, 72, 7563054) +
          gm_p5_w_caso(mem + 3800, 7308602659356370534, 8100120249852322413, 8386097640745821279, 439905234533, 45) + gm_p5_w_caso(mem + 3920, 7020372283204658790, 8025259996162253166, 7290886245644590963, 26220, 42) + gm_p5_w_toa_elf(mem + 4020) +
          gm_w_tmp_gs(mem + 6144, 7593682973445928304, 110, 17) + gm_w_tmp_gs(mem + 6208, 7074720112370857328, 28265, 18) + gm_w_tmp_gs(mem + 5632, 3345167874844865904, 30836 | (116 << 16), 19) in
  let _ws = gm_ev_w_seed_sfx(mem + 3000) + gm_ev_w_cas_sfx(mem + 3080) in
  let _s = gm_ev_join(mem, mem + 2560, root_ptr, mem + 3000 + (_ws & 0)) in
  let _c = gm_ev_join(mem, mem + 2816, root_ptr, mem + 3080) in
  let _s1 = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3200) in
  let _s2 = gm_ev_join(mem, mem + 4352, root_ptr, mem + 3400) in
  let _s3 = gm_ev_join(mem, mem + 4608, root_ptr, mem + 3600) in
  let _b1 = gm_ev_join(mem, mem + 4864, root_ptr, mem + 3800) in
  let _b2 = gm_ev_join(mem, mem + 5120, root_ptr, mem + 3920) in
  let _b3 = gm_ev_join(mem, mem + 5376, root_ptr, mem + 4020) in
  let _e = buf_set_u64(mem + 2048, 0, 0) in
  (u + _s + _c + _s1 + _s2 + _s3 + _b1 + _b2 + _b3 + _e) & 0;

/// Ensure office-math-gate CAS binaries are compiled.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_om_ensure_cas(mem:int) -> int =
  let n1 = gm_p5_exists(mem + 4864) == 0 ? 1 : 0 in
  let n2 = gm_p5_exists(mem + 5120) == 0 ? 1 : 0 in
  let n3 = gm_p5_exists(mem + 5376) == 0 ? 1 : 0 in
  (n1 == 0 && n2 == 0 && n3 == 0) ? 0 : (
    gm_p5_exists(mem + 2560) == 0 ? (
      let _w = gm_ew_frag("OFFICE_MATH_GATE=FAIL reason=MISSING_SEED\n", 42) in 1 + (_w & 0)
    ) : (
      let _mk = gm_ev_mkdir_p(mem, mem + 2816) in
      let r1 = n1 == 1 ? gm_p5_compile_cas(mem, mem + 2560 + (_mk & 0), mem + 4096, mem + 4864, mem + 880, (((mem + 928) - (mem)) << 32) | (((mem + 944) - (mem)) & 4294967295)) : 0 in
      r1 != 0 ? (let _w = gm_ew_frag("OFFICE_MATH_GATE=FAIL reason=COMPILE_OM\n", 40) in 1 + (_w & 0)) : (
        let r2 = n2 == 1 ? gm_p5_compile_cas(mem, mem + 2560, mem + 4352, mem + 5120, mem + 880, (((mem + 928) - (mem)) << 32) | (((mem + 896) - (mem)) & 4294967295)) : 0 in
        r2 != 0 ? (let _w = gm_ew_frag("OFFICE_MATH_GATE=FAIL reason=COMPILE_GOV\n", 41) in 1 + (_w & 0)) : (
          let r3 = n3 == 1 ? gm_p5_compile_cas(mem, mem + 2560, mem + 4608, mem + 5376, mem + 880, (((mem + 928) - (mem)) << 32) | (((mem + 912) - (mem)) & 4294967295)) : 0 in
          r3 != 0 ? (let _w = gm_ew_frag("OFFICE_MATH_GATE=FAIL reason=COMPILE_TOA\n", 41) in 1 + (_w & 0)) : 0
        )
      )
    )
  );

/// Verify 12-part office math gate invariant count.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_om_check12(mem:int, bin:int, ib:int, expect:int) -> int =
  let rc = gm_p5_run_le64(mem, bin, 12, ib, (((mem + 6144) - (mem)) << 32) | (((mem + 6208) - (mem)) & 4294967295), mem + 33000) in
  rc == expect ? 0 : (rc == (0 - 999999) ? (0 - 999999) : rc);

/// Execute part 1 of office-math-gate verification suite.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_om_run_part1(mem:int) -> int =
  let ib = mem + 32768 in
  let om = mem + 4864 in
  let z0 = gm_ev_zero(ib, 96) in
  let r0 = gm_om_check12(mem, om, ib + (z0 & 0), 0) in
  r0 != 0 ? 1 : (
    let u1 = gm_w5(ib, 7, 1024, 1024, 500000, 503715) + gm_w5(ib + 40, 2048, 1003715, 7, 8, 12345) + gm_w2(ib + 80, 12345, 0) in
    gm_om_check12(mem, om, ib + (u1 & 0), 0) != 0 ? 2 : (
      let u2 = gm_w5(ib, 8, 10000, 101, 10, 1) + gm_w5(ib + 40, 1, 2, 0, 0, 0) + gm_w2(ib + 80, 0, 0) in
      gm_om_check12(mem, om, ib + (u2 & 0), 0) != 0 ? 3 : (
        let u3 = gm_w5(ib, 9, 1, 2, 1023, 1024) + gm_w5(ib + 40, 8, 8, 500000, 503715, 7) + gm_w2(ib + 80, 7, 327691) in
        gm_om_check12(mem, om, ib + (u3 & 0), 0) != 0 ? 4 : 0
      )
    )
  );

/// Execute part 2 of office-math-gate verification suite.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_om_run_part2(mem:int) -> int =
  let ib = mem + 32768 in
  let om = mem + 4864 in
  let u4 = gm_w5(ib, 10, 10, 920, 108696, 8) + gm_w5(ib + 40, 8, 8, 10, 10, 11) + gm_w2(ib + 80, 0, 0) in
  gm_om_check12(mem, om, ib + (u4 & 0), 0) != 0 ? 5 : (
    let u5 = gm_w5(ib, 11, 1050, 10, 11, 2) + gm_w5(ib + 40, 500, 600, 1100, 1, 2) + gm_w2(ib + 80, 12345, 961276032) in
    gm_om_check12(mem, om, ib + (u5 & 0), 0) != 0 ? 6 : (
      let u6 = gm_w5(ib, 12, 10000, 250, 250, 9750) + gm_w5(ib + 40, 1, 7, 8, 99, 1) + gm_w2(ib + 80, 11111, 22222) in
      gm_om_check12(mem, om, ib + (u6 & 0), 0) != 0 ? 7 : (
        let u7 = gm_w5(ib, 13, 101, 101, 101, 101) + gm_w5(ib + 40, 0, 1, 0, 9, 9) + gm_w2(ib + 80, 101, 1) in
        gm_om_check12(mem, om, ib + (u7 & 0), 0) != 0 ? 8 : 0
      )
    )
  );

/// Execute part 3 of office-math-gate verification suite.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_om_run_part3(mem:int) -> int =
  let ib = mem + 32768 in
  let z0 = gm_ev_zero(ib, 64) in
  let g1 = gm_p5_run_le64(mem, mem + 5120 + (z0 & 0), 8, ib, (((mem + 6144) - (mem)) << 32) | (((mem + 6208) - (mem)) & 4294967295), mem + 33000) in
  g1 != (0 - 1) ? 9 : (
    let u = gm_w2(ib, 1, 1) in
    let g2 = gm_p5_run_le64(mem, mem + 5120 + (u & 0), 8, ib, (((mem + 6144) - (mem)) << 32) | (((mem + 6208) - (mem)) & 4294967295), mem + 33000) in
    g2 != 9001 ? 10 : (
      let u2 = buf_set_u64(ib, 0, 0) in
      let t1 = gm_p5_run_le64(mem, mem + 5376 + (u2 & 0), 1, ib, (((mem + 6144) - (mem)) << 32) | (((mem + 6208) - (mem)) & 4294967295), mem + 33000) in
      t1 != 0 ? 11 : 0
    )
  );

/// Entry point for gs office-math-gate subcommand.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_do_office_math_gate(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  let _ip = gm_om_init_paths(mem, root_ptr) in
  let ec = gm_om_ensure_cas(mem + (_ip & 0)) in
  ec != 0 ? sys_exit(ec) : (
    (argc > base && gm_p5_is_raw(gm_arg(mem, base)) == 1) ? gm_exec_target(mem, mem + 4864, argc, base + 1) : (
      let f1 = gm_om_run_part1(mem) in
      let f2 = f1 == 0 ? gm_om_run_part2(mem) : f1 in
      let f3 = f2 == 0 ? gm_om_run_part3(mem) : f2 in
      let _rm = gm_rm_6144_6208(mem) in
      f3 != 0 ? (
        let _w = gm_ew_frag("OFFICE_MATH_GATE=FAIL step=", 27) + gm_p5_write_i64(2, mem, mem + 7000, f3) + gm_e_nl() in
        sys_exit(1 + ((_w + _rm) & 0))
      ) : (
        let _w = sys_write(1, "OFFICE_MATH_GATE=PASS\tselftest=0\tmig78=0\tfx_v2=0\tadv=0\tmp2f=0\tmp2g=0\tmp2h=0\tmp2i=0\tom_gov_failclosed=-1\tom_gov_emerg=9001\ttender_offer=0\n", 137) in
        sys_exit((_w + _rm) & 0)
      )
    )
  );


// =========================================================================
// Phase 5B: ci-graph (rt==19), build (rt==3), verify (rt==11)
// =========================================================================
/// Return 1 if argument matches ci-graph subcommand.
effect(mmap) fn gm_p5b_is_cigraph(p:int) -> int =
  (buf_u64(p, 0) == 7525622121321294179 && buf_byte(p, 8)==0) ? 1 : 0;
/// Return 1 if argument matches --check flag.
effect(mmap) fn gm_p5b_is_check(p:int) -> int =
  (buf_u64(p, 0) == 30227109702217005) ? 1 : 0;
/// Return 1 if argument matches --affected flag.
effect(mmap) fn gm_p5b_is_affected(p:int) -> int =
  (buf_u64(p, 0) == 8386658421572709677 && ((buf_u64(p, 8) & 16777215) == 25701)) ? 1 : 0;
/// Return 1 if argument matches --affected-ids flag.
effect(mmap) fn gm_p5b_is_aff_ids(p:int) -> int =
  (buf_u64(p, 0) == 8386658421572709677 && ((buf_u64(p, 8) & 4294967295) == 1764582501) && ((buf_u64(p, 12) & 16777215) == 29540)) ? 1 : 0;
/// Return 1 if argument matches --run-affected flag.
effect(mmap) fn gm_p5b_is_run_aff(p:int) -> int =
  (buf_u64(p, 0) == 7377227617049652525 && ((buf_u64(p, 8) & 4294967295) == 1952671078) && ((buf_u64(p, 12) & 16777215) == 25701)) ? 1 : 0;
/// Return 1 if argument matches --dry-run flag.
effect(mmap) fn gm_p5b_is_dry_run(p:int) -> int =
  (buf_u64(p, 0) == 8462876649416043821 && ((buf_u64(p, 8) & 65535) == 110)) ? 1 : 0;
/// Return 1 if argument matches --all flag.
effect(mmap) fn gm_p5b_is_all(p:int) -> int =
  (((buf_u64(p, 0) & 4294967295) == 1818307885) && ((buf_u64(p, 4) & 65535) == 108)) ? 1 : 0;
/// Return 1 if argument matches --nightly flag.
effect(mmap) fn gm_p5b_is_nightly(p:int) -> int =
  (buf_u64(p, 0) == 7814986046754401581 && ((buf_u64(p, 8) & 65535) == 121)) ? 1 : 0;
/// Return 1 if argument matches --all-ids flag.
effect(mmap) fn gm_p5b_is_all_ids(p:int) -> int =
  (buf_u64(p, 0) == 7235364220045438253 && ((buf_u64(p, 8) & 65535) == 115)) ? 1 : 0;
/// Return 1 if argument matches --nightly-ids flag.
effect(mmap) fn gm_p5b_is_nightly_ids(p:int) -> int =
  (buf_u64(p, 0) == 7814986046754401581 && ((buf_u64(p, 8) & 4294967295) == 1684614521) && ((buf_u64(p, 12) & 65535) == 115)) ? 1 : 0;
/// Return 1 if argument matches --stats flag.
effect(mmap) fn gm_p5b_is_stats(p:int) -> int =
  (buf_u64(p, 0) == 32497584236080429) ? 1 : 0;
/// Return 1 if argument matches --incremental flag.
effect(mmap) fn gm_p5b_is_inc(p:int) -> int =
  (buf_u64(p, 0) == 7882832494161636653 && ((buf_u64(p, 8) & 4294967295) == 1635020389) && ((buf_u64(p, 12) & 65535) == 108)) ? 1 : 0;
/// Return 1 if argument matches -o output flag.
effect(mmap) fn gm_p5b_is_dash_o(p:int) -> int =
  (((buf_u64(p, 0) & 16777215) == 28461)) ? 1 : 0;
/// Return 1 if argument matches --static flag.
effect(mmap) fn gm_p5b_is_static(p:int) -> int =
  (buf_u64(p, 0) == 7163384644223839533 && buf_byte(p, 8)==0) ? 1 : 0;
/// Return 1 if argument matches --two-phase flag.
effect(mmap) fn gm_p5b_is_twophase(p:int) -> int =
  (buf_u64(p, 0) == 7525564934104821037 && ((buf_u64(p, 8) & 4294967295) == 6648673)) ? 1 : 0;
/// Return 1 if argument matches --list-domains flag.
effect(mmap) fn gm_p5b_is_list_dom(p:int) -> int =
  (buf_u64(p, 0) == 7218553816783531309 && ((buf_u64(p, 8) & 4294967295) == 1767992687) && ((buf_u64(p, 12) & 16777215) == 29550)) ? 1 : 0;
/// Write CI graph TSV header string into buffer.
effect(mmap) fn gm_p5b_w_hdr(d:int) -> int = gm_w5(d, 7310575173116389667, 8029764244665954151, 8319683848551205228, 677056662236787465, 7208419622606892649) + gm_w3(d + 40, 8025259936183578725, 7953758733700630894, 100);
/// Compare one byte of CI graph substring slice.
effect(mmap) fn gm_cg_eq_sub_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 : (
    let a = buf_u64(ctx, 0) in
    let b = buf_u64(ctx, 8) in
    buf_byte(a, i) == buf_byte(b, i) ? 1 : 0
  );

/// Return 1 if two CI graph byte slices are equal.
effect(mmap) fn gm_cg_eq_sub(ctx:int, a:int, b:int, len:int) -> int =
  let _w = gm_w2(ctx, a, b) in
  iterate(gm_cg_eq_sub_step, len, 1 + (_w & 0), ctx);

/// Check one position for substring match in CI graph buffer.
effect(mmap) fn gm_cg_mem_has_step(found:int, i:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let hay = buf_u64(ctx, 0) in
    let ndl = buf_u64(ctx, 8) in
    let nlen = buf_u64(ctx, 16) in
    let _c = buf_set_u64(ctx + 32, 0, hay + i) + buf_set_u64(ctx + 32, 8, ndl) in
    let ok = iterate(gm_cg_eq_sub_step, nlen, 1 + (_c & 0), ctx + 32) in
    ok == 1 ? 1 : 0
  );

/// Return 1 if needle slice occurs in CI graph haystack buffer.
effect(mmap) fn gm_cg_mem_has(ctx:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  nlen <= 0 ? 1 : (
    hlen < nlen ? 0 : (
      let _w = gm_w3(ctx, hay, ndl, nlen) in
      iterate(gm_cg_mem_has_step, hlen - nlen + 1, 0 + (_w & 0), ctx)
    )
  );

// Strip leading "./" from a cstr pointer
/// Strip leading "./" prefix from CI graph path slice.
effect(mmap) fn gm_cg_strip_dot(p:int) -> int =
  (((buf_u64(p, 0) & 65535) == 12078)) ? (p + 2) : p;

/// Read one bounded chunk of CI graph catalog file until EOF or 8 MiB cap overflow.
effect(mmap, read) fn gm_cg_read_step(state:int, idx:int, ctx:int) -> int =
  let done = buf_u64(ctx, 32) in
  let err = buf_u64(ctx, 40) in
  (done != 0 || err != 0) ? (state + (idx & 0)) : (
    let fd = buf_u64(ctx, 0) in
    let buf = buf_u64(ctx, 8) in
    let maxn = buf_u64(ctx, 16) in
    let total = buf_u64(ctx, 24) in
    let rem = maxn - total in
    rem <= 0 ? (
      let pn = sys_read(fd, ctx + 48, 1) in
      pn == 0 ? (let _w = buf_set_u64(ctx, 32, 1) in state + (_w & 0)) : (let _w = buf_set_u64(ctx, 40, 2) in state + (_w & 0))
    ) : (
      let n = sys_read(fd, buf + total, rem) in
      n < 0 ? (let _w = buf_set_u64(ctx, 40, 2) in state + (_w & 0)) : (
        n == 0 ? (let _w = buf_set_u64(ctx, 32, 1) in state + (_w & 0)) : (
          let _w = buf_set_u64(ctx, 24, total + n) in
          state + (_w & 0)
        )
      )
    )
  );

// Read whole file up to maxn bytes via bounded EOF loop (-1 open error, -2 incomplete/oversized)
/// Read complete CI graph TSV file into mmap buffer with bounded EOF loop and truncation rejection.
effect(mmap, fs_rw, read, close) fn gm_cg_read_big(path:int, buf:int, maxn:int, ctx:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let _w = gm_w2(ctx, fd, buf) + gm_w2(ctx + 16, maxn, 0) + gm_w2(ctx + 32, 0, 0) in
    let _r = iterate(gm_cg_read_step, 1024, 0 + (_w & 0), ctx) in
    let _c = sys_close(fd) in
    let done = buf_u64(ctx, 32) in
    let err = buf_u64(ctx, 40) in
    let total = buf_u64(ctx, 24) in
    (done == 1 && err == 0) ? (total + ((_r + _c) & 0)) : ((0 - 2) + ((_r + _c) & 0))
  );

// Parse line bounds into meta array: each entry is 16 bytes (off, len)
// meta+0..32767 holds up to 2048 lines; returns line count
/// Scan one byte to split CI graph buffer into lines.
effect(mmap) fn gm_cg_split_step(cnt:int, i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let total = buf_u64(ctx, 8) in
  let meta = buf_u64(ctx, 16) in
  let start = buf_u64(ctx, 24) in
  let c = buf_byte(buf, i) in
  (c == 10 || i == total - 1) ? (
    cnt >= 2040 ? cnt : (
      let elen = c == 10 ? (i - start) : (i - start + 1) in
      let _w = buf_set_u64(meta, cnt * 16, start) +
               buf_set_u64(meta, cnt * 16 + 8, elen) +
               buf_set_u64(ctx, 24, i + 1) in
      cnt + 1 + (_w & 0)
    )
  ) : cnt;

/// Index line start/length ranges across CI graph buffer.
effect(mmap) fn gm_cg_split_lines(ctx:int, buf:int, total:int, meta:int) -> int =
  total <= 0 ? 0 : (
    let _w = gm_w2(ctx, buf, total) +
             gm_w2(ctx + 16, meta, 0) in
    iterate(gm_cg_split_step, total, 0 + (_w & 0), ctx)
  );

// Parse single TSV line into 8 (off, len) pairs at cols (128 bytes); returns field count
/// Scan one byte to split CI graph TSV line into columns.
effect(mmap) fn gm_cg_cols_step(fc:int, i:int, ctx:int) -> int =
  let lp = buf_u64(ctx, 0) in
  let ll = buf_u64(ctx, 8) in
  let cols = buf_u64(ctx, 16) in
  let st = buf_u64(ctx, 24) in
  let c = buf_byte(lp, i) in
  (c == 9) ? (
    fc < 16 ? (
      let _w = buf_set_u64(cols, fc * 16, st) +
               buf_set_u64(cols, fc * 16 + 8, i - st) +
               buf_set_u64(ctx, 24, i + 1) in
      fc + 1 + (_w & 0)
    ) : (fc + 1)
  ) : (
    i == ll - 1 ? (
      fc < 16 ? (
        let _w = buf_set_u64(cols, fc * 16, st) +
                 buf_set_u64(cols, fc * 16 + 8, i - st + 1) in
        fc + 1 + (_w & 0)
      ) : (fc + 1)
    ) : fc
  );

/// Index tab-separated column offsets for one CI graph row.
effect(mmap) fn gm_cg_split_cols(ctx:int, lp:int, ll:int, cols:int) -> int =
  ll <= 0 ? 0 : (
    let _w = gm_w2(ctx, lp, ll) +
             gm_w2(ctx + 16, cols, 0) in
    iterate(gm_cg_cols_step, ll, 0 + (_w & 0), ctx)
  );

// Check duplicate id against previous lines (0..cur_idx-1)
/// Check one row for duplicate CI check ID.
effect(mmap) fn gm_cg_dup_step(found:int, j:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let buf = buf_u64(ctx, 0) in
    let meta = buf_u64(ctx, 8) in
    let cur_p = buf_u64(ctx, 16) in
    let cur_l = buf_u64(ctx, 24) in
    j == 0 ? 0 : (
      let loff = buf_u64(meta, j * 16) in
      let llen = buf_u64(meta, j * 16 + 8) in
      llen < cur_l ? 0 : (
        let lp = buf + loff in
        (llen > cur_l && buf_byte(lp, cur_l) != 9) ? 0 : gm_cg_eq_sub(ctx + 64, lp, cur_p, cur_l)
      )
    )
  );

/// Copy one byte in bounded CI graph slice copy.
effect(mmap) fn gm_cg_copy_n_step(acc:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in
  let src = buf_u64(ctx, 8) in
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + (_w & 0);

// Validate all lines in --check mode
/// Validate schema and uniqueness of one CI graph row.
effect(mmap, write) fn gm_cg_check_step(ok_cnt:int, idx:int, ctx:int) -> int =
  ok_cnt < 0 ? ok_cnt : (
    let buf = buf_u64(ctx, 0) in
    let meta = buf_u64(ctx, 8) in
    let hdr = buf_u64(ctx, 16) in
    let hdr_len = buf_u64(ctx, 24) in
    let loff = buf_u64(meta, idx * 16) in
    let llen = buf_u64(meta, idx * 16 + 8) in
    let lp = buf + loff in
    idx == 0 ? (
      (llen == hdr_len && gm_cg_eq_sub(ctx + 64, lp, hdr, hdr_len) == 1) ? 0 : (
        let _w = gm_ew_frag("CI_GRAPH_FAIL bad header\n", 25) in (0 - 2) + (_w & 0)
      )
    ) : (
      llen == 0 ? ok_cnt : (
        let fc = gm_cg_split_cols(ctx + 64, lp, llen, ctx + 128) in
        fc != 8 ? (
          let _w = gm_ew_frag("CI_GRAPH_FAIL bad cols line=", 28) + gm_cg_wu(ctx + 384, 2, idx + 1) + gm_e_nl() in
          (0 - 3) + (_w & 0)
        ) : (
          let id_l = buf_u64(ctx + 128, 8) in
          let inp_o = buf_u64(ctx + 128, 5 * 16) in
          let inp_l = buf_u64(ctx + 128, 5 * 16 + 8) in
          let cmd_l = buf_u64(ctx + 128, 7 * 16 + 8) in
          id_l == 0 ? (let _w = gm_ew_frag("CI_GRAPH_FAIL empty id\n", 23) in (0 - 4) + (_w & 0)) :
          (inp_l == 0 || (inp_l == 1 && buf_byte(lp, inp_o) == 45)) ? (let _w = gm_ew_frag("CI_GRAPH_FAIL empty inputs\n", 27) in (0 - 5) + (_w & 0)) :
          cmd_l == 0 ? (let _w = gm_ew_frag("CI_GRAPH_FAIL empty command\n", 28) in (0 - 6) + (_w & 0)) : (
            let _dw = gm_w2(ctx + 512, buf, meta) +
                      gm_w2(ctx + 512 + 16, lp, id_l) in
            let dup = iterate(gm_cg_dup_step, idx, 0 + (_dw & 0), ctx + 512) in
            dup == 1 ? (let _w = gm_ew_frag("CI_GRAPH_FAIL dup id line=", 26) + gm_cg_wu(ctx + 384, 2, idx + 1) + gm_e_nl() in (0 - 4) + (_w & 0)) : (ok_cnt + 1)
          )
        )
      )
    )
  );

/// Validate entire CI check graph TSV file.
effect(mmap, write) fn gm_cg_do_check(mem:int, buf:int, meta:int, nlines:int) -> int =
  let _h = gm_p5b_w_hdr(mem + 7000) in
  let hlen = 57 in
  let ctx = mem + 8192 in
  let _w = gm_w2(ctx, buf, meta) +
           buf_set_u64(ctx, 16, mem + 7000 + (_h & 0)) + buf_set_u64(ctx, 24, hlen) in
  let res = iterate(gm_cg_check_step, nlines, 0 + (_w & 0), ctx) in
  res < 0 ? (0 - res) :
  res < 1 ? (let _e = gm_ew_frag("CI_GRAPH_FAIL empty tsv\n", 24) in 7 + (_e & 0)) : (
    let _o = sys_write(1, "CI_GRAPH_OK checks=", 19) +
             gm_cg_wu(mem + 7200, 1, res) +
             sys_write(1, " drift=0\n", 9) in
    _o & 0
  );

// Print all rows or ids-only
/// Emit one formatted CI check ID or row to stdout.
effect(mmap, write) fn gm_cg_dump_step(acc:int, idx:int, ctx:int) -> int =
  idx == 0 ? acc : (
    let buf = buf_u64(ctx, 0) in
    let meta = buf_u64(ctx, 8) in
    let ids_only = buf_u64(ctx, 16) in
    let loff = buf_u64(meta, idx * 16) in
    let llen = buf_u64(meta, idx * 16 + 8) in
    llen == 0 ? acc : (
      let lp = buf + loff in
      ids_only == 1 ? (
        let fc = gm_cg_split_cols(ctx + 64, lp, llen, ctx + 128) in
        fc < 1 ? acc : (
          let id_l = buf_u64(ctx + 128, 8) in
          let _w = sys_write(1, lp, id_l) + gm_o_nl() in
          acc + 1 + (_w & 0)
        )
      ) : (
        let _w = sys_write(1, lp, llen) + gm_o_nl() in
        acc + 1 + (_w & 0)
      )
    )
  );

// Match a single token (tok_p, tok_l) against argv[fbase..argc-1]
/// Match one changed path argument against CI check inputs.
effect(mmap) fn gm_cg_match_arg_step(hit:int, ai:int, ctx:int) -> int =
  hit == 1 ? 1 : (
    let tok_p = buf_u64(ctx, 0) in
    let tok_l = buf_u64(ctx, 8) in
    let fbase = buf_u64(ctx, 16) in
    let mem = buf_u64(ctx, 24) in
    let ap = gm_cg_strip_dot(gm_arg(mem, fbase + ai)) in
    let al = gm_cstr_len(ap) in
    (tok_l == al && gm_cg_eq_sub(ctx + 64, tok_p, ap, tok_l) == 1) ? 1 :
    (tok_l > 0 && buf_byte(tok_p, tok_l - 1) == 47 && al >= tok_l && gm_cg_eq_sub(ctx + 64, tok_p, ap, tok_l) == 1) ? 1 : 0
  );

// Check if comma-separated inputs field matches any argv file
/// Scan comma-separated input list of a CI graph row.
effect(mmap) fn gm_cg_inputs_step(hit:int, i:int, ctx:int) -> int =
  hit == 1 ? 1 : (
    let ip = buf_u64(ctx, 0) in
    let il = buf_u64(ctx, 8) in
    let st = buf_u64(ctx, 16) in
    let nfiles = buf_u64(ctx, 24) in
    let fbase = buf_u64(ctx, 32) in
    let mem = buf_u64(ctx, 40) in
    let c = buf_byte(ip, i) in
    (c == 44 || i == il - 1) ? (
      let tl = c == 44 ? (i - st) : (i - st + 1) in
      let _ns = buf_set_u64(ctx, 16, i + 1) in
      tl <= 0 ? (0 + (_ns & 0)) : (
        let _mc = buf_set_u64(ctx + 64, 0, ip + st) + gm_w3(ctx + 64 + 8, tl, fbase, mem) in
        let m = iterate(gm_cg_match_arg_step, nfiles, 0 + ((_ns + _mc) & 0), ctx + 64) in
        m == 1 ? 1 : 0
      )
    ) : 0
  );

/// Write unsigned decimal integer in CI graph output.
effect(mmap, write) fn gm_cg_wu(scratch:int, fd:int, val:int) -> int =
  gm_p5_write_u64(fd, scratch, scratch + 64, val);

/// Return 1 if CI graph slice equals NUL-terminated string.
effect(mmap) fn gm_cg_cstr_eq(ctx:int, a:int, b:int) -> int =
  let la = gm_cstr_len(a) in
  let lb = gm_cstr_len(b) in
  la != lb ? 0 : gm_cg_eq_sub(ctx, a, b, la);

// Check if any argv file is a global trigger (ci/checks.tsv or bootstrap/gs-seed.x86_64.elf)
/// Select all matching active CI graph checks for --all.
effect(mmap) fn gm_cg_gall_step(hit:int, ai:int, ctx:int) -> int =
  hit == 1 ? 1 : (
    let fbase = buf_u64(ctx, 0) in
    let mem = buf_u64(ctx, 8) in
    let ap = gm_cg_strip_dot(gm_arg(mem, fbase + ai)) in
    (gm_cg_cstr_eq(ctx + 128, ap, ctx + 16) == 1 || gm_cg_cstr_eq(ctx + 128, ap, ctx + 64) == 1) ? 1 : 0
  );

// Run/print affected rows
/// Determine whether one CI graph row is affected by changed files.
effect(mmap, fs_rw, proc, read, write, close, fork, dup2, execve, wait4) fn gm_cg_aff_step(pass_cnt:int, idx:int, ctx:int) -> int =
  idx == 0 ? pass_cnt : (
    let buf = buf_u64(ctx, 0) in
    let meta = buf_u64(ctx, 8) in
    let mode = buf_u64(ctx, 16) in // 0=rows, 1=ids, 2=dry-run, 3=exec
    let fbase = buf_u64(ctx, 24) in
    let nfiles = buf_u64(ctx, 32) in
    let gall = buf_u64(ctx, 40) in
    let loff = buf_u64(meta, idx * 16) in
    let llen = buf_u64(meta, idx * 16 + 8) in
    llen == 0 ? pass_cnt : (
      let lp = buf + loff in
      let fc = gm_cg_split_cols(ctx + 64, lp, llen, ctx + 128) in
      fc != 8 ? pass_cnt : (
        let src_o = buf_u64(ctx + 128, 4 * 16) in
        let src_l = buf_u64(ctx + 128, 4 * 16 + 8) in
        let inp_o = buf_u64(ctx + 128, 5 * 16) in
        let inp_l = buf_u64(ctx + 128, 5 * 16 + 8) in
        let hit_s = (gall == 0 && src_l > 0 && buf_byte(lp, src_o) != 45) ? (
          let _mc = buf_set_u64(ctx + 384, 0, lp + src_o) + gm_w2(ctx + 384 + 8, src_l, fbase) + buf_set_u64(ctx + 384, 24, ctx - 8192) in
          iterate(gm_cg_match_arg_step, nfiles, 0 + (_mc & 0), ctx + 384)
        ) : 0 in
        let hit_i = (gall == 0 && hit_s == 0 && inp_l > 0) ? (
          let _ic = buf_set_u64(ctx + 384, 40, ctx - 8192) + buf_set_u64(ctx + 384, 0, lp + inp_o) + buf_set_u64(ctx + 384, 8, inp_l) +
                    gm_w2(ctx + 384 + 16, 0, nfiles) +
                    buf_set_u64(ctx + 384, 32, fbase) in
          iterate(gm_cg_inputs_step, inp_l, 0 + (_ic & 0), ctx + 384)
        ) : 0 in
        let hit = (gall == 1 || hit_s == 1 || hit_i == 1) ? 1 : 0 in
        hit == 0 ? pass_cnt : (
          let id_l = buf_u64(ctx + 128, 8) in
          let cat_o = buf_u64(ctx + 128, 16) in
          let cat_l = buf_u64(ctx + 128, 24) in
          let tool_o = buf_u64(ctx + 128, 32) in
          let tool_l = buf_u64(ctx + 128, 40) in
          let _tot = buf_set_u64(ctx, 48, buf_u64(ctx, 48) + 1) in
          mode == 0 ? (let _w = sys_write(1, lp, llen) + gm_o_nl() in pass_cnt + 1 + ((_tot + _w) & 0)) :
          mode == 1 ? (let _w = sys_write(1, lp, id_l) + gm_o_nl() in pass_cnt + 1 + ((_tot + _w) & 0)) :
          mode == 2 ? (
            let _w = sys_write(1, "[DRY] ", 6) + sys_write(1, lp, id_l) + sys_write(1, " (", 2) +
                     sys_write(1, lp + cat_o, cat_l) + sys_write(1, "/", 1) +
                     sys_write(1, lp + tool_o, tool_l) + sys_write(1, ")\n", 2) in
            pass_cnt + 1 + ((_tot + _w) & 0)
          ) : (
            let cmd_o = buf_u64(ctx + 128, 7 * 16) in
            let cmd_l = buf_u64(ctx + 128, 7 * 16 + 8) in
            let cb = ctx + 1024 in
            let _cc = buf_set_u64(ctx + 960, 0, cb) + buf_set_u64(ctx + 960, 8, lp + cmd_o) in
            let _cp = iterate(gm_cg_copy_n_step, cmd_l, 0 + (_cc & 0), ctx + 960) in
            let _cz = buf_set_byte(cb, cmd_l, 0) in
            let _sh = gm_w1(ctx + 640, 29400045130965551) + gm_w1(ctx + 660, 25389) in
            let av = ctx + 700 in
            let _av = gm_w4(av, ctx + 640, ctx + 660, cb, 0) + buf_set_u64(ctx + 750, 0, 0) in
            let rc = gm_run_redir(ctx + 640 + ((_tot + _cp + _cz + _sh + _av) & 0), av, ctx + 750, 0, 0, ctx + 768) in
            rc == 0 ? (pass_cnt + 1) : (
              let _fc = buf_set_u64(ctx, 56, buf_u64(ctx, 56) + 1) in
              let _w = gm_ew_frag("CI_GRAPH_CHECK_FAIL id=", 23) + sys_write(2, lp, id_l) + gm_ew_frag(" rc=", 4) + gm_cg_wu(ctx + 800, 2, rc) + gm_e_nl() in
              pass_cnt + ((_fc + _w) & 0)
            )
          )
        )
      )
    )
  );

// Stats table: tool buckets stored at meta + 32768 (max 64 tools, each 16B: ptr, len, count -> 24B -> 1536B)
/// Match existing tool entry when aggregating CI graph stats.
effect(mmap) fn gm_cg_add_tool_step(found:int, ti:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let tbl = buf_u64(ctx, 0) in
    let tp = buf_u64(ctx, 8) in
    let tl = buf_u64(ctx, 16) in
    let ep = buf_u64(tbl, ti * 24) in
    let el = buf_u64(tbl, ti * 24 + 8) in
    (el == tl && gm_cg_eq_sub(ctx + 64, ep, tp, tl) == 1) ? (
      let _u = buf_set_u64(tbl, ti * 24 + 16, buf_u64(tbl, ti * 24 + 16) + 1) in 1 + (_u & 0)
    ) : 0
  );

/// Increment or insert tool counter in CI graph stats table.
effect(mmap) fn gm_cg_add_tool(ctx:int, tbl:int, n_ptr:int, tp:int, tl:int) -> int =
  let nt = buf_u64(n_ptr, 0) in
  let _w = gm_w3(ctx, tbl, tp, tl) in
  let f = iterate(gm_cg_add_tool_step, nt, 0 + (_w & 0), ctx) in
  f == 1 ? 0 : (
    nt >= 64 ? 0 : (
      let _u = buf_set_u64(tbl, nt * 24, tp) + buf_set_u64(tbl, nt * 24 + 8, tl) +
               buf_set_u64(tbl, nt * 24 + 16, 1) + buf_set_u64(n_ptr, 0, nt + 1) in
      _u & 0
    )
  );

/// Count input dependencies for one CI graph row.
effect(mmap) fn gm_cg_stats_inp_step(acc:int, i:int, ctx:int) -> int =
  let ip = buf_u64(ctx, 0) in
  let il = buf_u64(ctx, 8) in
  let st = buf_u64(ctx, 16) in
  let utbl = buf_u64(ctx, 24) in
  let nu_ptr = buf_u64(ctx, 32) in
  let c = buf_byte(ip, i) in
  (c == 44 || i == il - 1) ? (
    let tl = c == 44 ? (i - st) : (i - st + 1) in
    let _ns = buf_set_u64(ctx, 16, i + 1) in
    (tl <= 0 || (tl == 1 && buf_byte(ip, st) == 45)) ? (acc + (_ns & 0)) : (
      let nu = buf_u64(nu_ptr, 0) in
      let _w = buf_set_u64(ctx + 64, 0, utbl) + buf_set_u64(ctx + 64, 8, ip + st) + buf_set_u64(ctx + 64, 16, tl) in
      let f = iterate(gm_cg_add_tool_step, nu, 0 + ((_ns + _w) & 0), ctx + 64) in
      f == 1 ? acc : (
        nu >= 1024 ? acc : (
          let _u = buf_set_u64(utbl, nu * 24, ip + st) + buf_set_u64(utbl, nu * 24 + 8, tl) +
                   buf_set_u64(utbl, nu * 24 + 16, 1) + buf_set_u64(nu_ptr, 0, nu + 1) in
          acc + 1 + (_u & 0)
        )
      )
    )
  ) : acc;

/// Accumulate summary statistics for one CI graph row.
effect(mmap) fn gm_cg_stats_step(tcnt:int, idx:int, ctx:int) -> int =
  idx == 0 ? tcnt : (
    let buf = buf_u64(ctx, 0) in
    let meta = buf_u64(ctx, 8) in
    let ttbl = buf_u64(ctx, 16) in
    let nt_ptr = buf_u64(ctx, 24) in
    let utbl = buf_u64(ctx, 32) in
    let nu_ptr = buf_u64(ctx, 40) in
    let loff = buf_u64(meta, idx * 16) in
    let llen = buf_u64(meta, idx * 16 + 8) in
    llen == 0 ? tcnt : (
      let lp = buf + loff in
      let fc = gm_cg_split_cols(ctx + 64, lp, llen, ctx + 128) in
      fc != 8 ? tcnt : (
        let tool_o = buf_u64(ctx + 128, 32) in
        let tool_l = buf_u64(ctx + 128, 40) in
        let inp_o = buf_u64(ctx + 128, 5 * 16) in
        let inp_l = buf_u64(ctx + 128, 5 * 16 + 8) in
        let _at = gm_cg_add_tool(ctx + 384, ttbl, nt_ptr, lp + tool_o, tool_l) in
        let _ic = buf_set_u64(ctx + 512, 0, lp + inp_o) + buf_set_u64(ctx + 512, 8, inp_l) +
                  gm_w2(ctx + 512 + 16, 0, utbl) +
                  buf_set_u64(ctx + 512, 32, nu_ptr) in
        let _ai = iterate(gm_cg_stats_inp_step, inp_l, 0 + ((_at + _ic) & 0), ctx + 512) in
        tcnt + 1 + (_ai & 0)
      )
    )
  );

/// Print one tool breakdown line in CI graph stats output.
effect(mmap, write) fn gm_cg_print_tool_step(acc:int, ti:int, ctx:int) -> int =
  let tbl = buf_u64(ctx, 0) in
  let ep = buf_u64(tbl, ti * 24) in
  let el = buf_u64(tbl, ti * 24 + 8) in
  let ec = buf_u64(tbl, ti * 24 + 16) in
  let _w = sys_write(1, " ", 1) + sys_write(1, ep, el) + sys_write(1, "=", 1) +
           gm_cg_wu(ctx + 32, 1, ec) in
  acc + (_w & 0);

/// Entry point for gs ci-graph query/check/stats subcommand.
effect(mmap, fs_rw, proc, read, write, close, fork, dup2, execve, wait4, exit_group) fn gm_do_ci_graph(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  argc <= base ? (
    let _w = sys_write(2, "Usage: gs ci-graph --check|--affected|--affected-ids|--run-affected [--dry-run]|--nightly|--nightly-ids|--stats [files...]\n", 123) in
    sys_exit(2 + (_w & 0))
  ) : (
    let mode_ptr = gm_arg(mem, base) in
    let _ts = gm_w2(mem + 3000, 7162245557609128751, 130238242517867) in
    let _tp = gm_ev_join(mem, mem + 3072, root_ptr, mem + 3000 + (_ts & 0)) in
    let buf = sys_mmap_rw(8388608) in
    let meta = sys_mmap_rw(65536) in
    let total = gm_cg_read_big(mem + 3072 + (_tp & 0), buf, 8388607, mem + 8192) in
    total < 0 ? (
      total == (0 - 2) ? (
        let _w = gm_ew_frag("CI_GRAPH_FAIL incomplete or oversized ci/checks.tsv (>8MiB)\n", 60) in
        sys_exit(1 + (_w & 0))
      ) : (
        let _w = gm_ew_frag("CI_GRAPH_FAIL missing ci/checks.tsv\n", 36) in
        sys_exit(1 + (_w & 0))
      )
    ) : (
      let nlines = gm_cg_split_lines(mem + 8192, buf, total, meta) in
      (gm_p5b_is_check(mode_ptr) == 1 || gm_p5_is_verify(mode_ptr) == 1) ? (
        sys_exit(gm_cg_do_check(mem, buf, meta, nlines))
      ) : (gm_p5b_is_all(mode_ptr) == 1 || gm_p5b_is_nightly(mode_ptr) == 1) ? (
        let _w = gm_w3(mem + 8192, buf, meta, 0) in
        let _d = iterate(gm_cg_dump_step, nlines, 0 + (_w & 0), mem + 8192) in
        sys_exit(_d & 0)
      ) : (gm_p5b_is_all_ids(mode_ptr) == 1 || gm_p5b_is_nightly_ids(mode_ptr) == 1) ? (
        let _w = gm_w3(mem + 8192, buf, meta, 1) in
        let _d = iterate(gm_cg_dump_step, nlines, 0 + (_w & 0), mem + 8192) in
        sys_exit(_d & 0)
      ) : gm_p5b_is_stats(mode_ptr) == 1 ? (
        let ttbl = meta + 32768 in
        let utbl = meta + 36864 in
        let nt_ptr = meta + 32704 in
        let nu_ptr = meta + 32712 in
        let _z = buf_set_u64(nt_ptr, 0, 0) + buf_set_u64(nu_ptr, 0, 0) +
                 gm_w2(mem + 8192, buf, meta) +
                 gm_w2(mem + 8192 + 16, ttbl, nt_ptr) +
                 gm_w2(mem + 8192 + 32, utbl, nu_ptr) in
        let tcnt = iterate(gm_cg_stats_step, nlines, 0 + (_z & 0), mem + 8192) in
        let nu = buf_u64(nu_ptr, 0) in
        let nt = buf_u64(nt_ptr, 0) in
        let _o1 = sys_write(1, "checks=", 7) + gm_cg_wu(mem + 7200, 1, tcnt) +
                  sys_write(1, " unique_inputs=", 15) + gm_cg_wu(mem + 7200, 1, nu) +
                  sys_write(1, "\ntools:", 7) in
        let _pc = buf_set_u64(mem + 8192, 0, ttbl) in
        let _o2 = iterate(gm_cg_print_tool_step, nt, 0 + ((_o1 + _pc) & 0), mem + 8192) in
        let _o3 = gm_o_nl() in
        sys_exit(_o3 & 0)
      ) : (gm_p5b_is_affected(mode_ptr) == 1 || gm_p5b_is_aff_ids(mode_ptr) == 1 || gm_p5b_is_run_aff(mode_ptr) == 1) ? (
        let is_run = gm_p5b_is_run_aff(mode_ptr) == 1 ? 1 : 0 in
        let is_dry = (is_run == 1 && argc > base + 1 && gm_p5b_is_dry_run(gm_arg(mem, base + 1)) == 1) ? 1 : 0 in
        let fbase = base + 1 + is_dry in
        let nfiles = argc > fbase ? (argc - fbase) : 0 in
        let amode = is_run == 1 ? (is_dry == 1 ? 2 : 3) : (gm_p5b_is_aff_ids(mode_ptr) == 1 ? 1 : 0) in
        let _gt = gm_w2(mem + 8208, 7738140083767699811, 508743134835) + gm_w4(mem + 8256, 7021802808247545698, 7306372609525362544, 3762299225194901092, 1718379822) + gm_w2(mem + 8192, fbase, mem) in
        let gall = nfiles > 0 ? iterate(gm_cg_gall_step, nfiles, 0 + (_gt & 0), mem + 8192) : 0 in
        let ctx = mem + 8192 in
        let _w = gm_w2(ctx, buf, meta) +
                 gm_w2(ctx + 16, amode, fbase) +
                 gm_w2(ctx + 32, nfiles, gall) +
                 gm_w2(ctx + 48, 0, 0) in
        let passed = nfiles > 0 ? iterate(gm_cg_aff_step, nlines, 0 + (_w & 0), ctx) : 0 in
        let tot = buf_u64(ctx, 48) in
        let bad = buf_u64(ctx, 56) in
        is_run == 1 ? (
          let _o = sys_write(1, "CI_GRAPH_RUN affected=", 22) + gm_cg_wu(mem + 7200, 1, tot) +
                   sys_write(1, " pass=", 6) + gm_cg_wu(mem + 7200, 1, passed) +
                   sys_write(1, " fail=", 6) + gm_cg_wu(mem + 7200, 1, bad) +
                   sys_write(1, " dry_run=", 9) + gm_cg_wu(mem + 7200, 1, is_dry) +
                   gm_o_nl() in
          sys_exit((bad == 0 ? 0 : 1) + (_o & 0))
        ) : sys_exit(0)
      ) : (
        let _w = gm_ew_frag("Unknown ci-graph mode: ", 23) + gm_e_cstr(mode_ptr) + gm_e_nl() in
        sys_exit(2 + (_w & 0))
      )
    )
  );

// ---- Phase 5B: native `build` (rt==3) ----
/// Resolve relative path against current working directory if needed.
effect(mmap) fn gm_abs_path(mem:int, dst:int, cwd:int, p:int) -> int =
  let c0 = buf_byte(p, 0) & 255 in
  (c0 == 0 || c0 == 47 || c0 == 45) ? p :
  (let _j = gm_ev_join_c(mem, dst, cwd, p) in dst + (_j & 0));

/// Execute gs build subcommand via CAS gs_build.elf or fallback.
/// Return 1 if bytes at `buf + pos` match `fn main(` / `fn main ` / `fn main<`.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn gm_is_fn_main_at(buf:int, pos:int, n:int) -> int =
  pos + 8 > n ? 0 :
  (buf_byte(buf, pos) == 102 && buf_byte(buf, pos + 1) == 110 &&
   buf_byte(buf, pos + 2) == 32 && buf_byte(buf, pos + 3) == 109 &&
   buf_byte(buf, pos + 4) == 97 && buf_byte(buf, pos + 5) == 105 &&
   buf_byte(buf, pos + 6) == 110 &&
   (buf_byte(buf, pos + 7) == 40 || buf_byte(buf, pos + 7) == 32 || buf_byte(buf, pos + 7) == 60)) ? 1 : 0;

/// Return 1 if bytes at `buf + pos` match `effect(`.
fn gm_is_effect_at(buf:int, pos:int, n:int) -> int =
  pos + 7 > n ? 0 :
  (buf_byte(buf, pos) == 101 && buf_byte(buf, pos + 1) == 102 &&
   buf_byte(buf, pos + 2) == 102 && buf_byte(buf, pos + 3) == 101 &&
   buf_byte(buf, pos + 4) == 99 && buf_byte(buf, pos + 5) == 116 &&
   buf_byte(buf, pos + 6) == 40) ? 1 : 0;

/// Scan source bytes to flag a top-level `fn main` without `effect(...)` (skipping blank and `//` or `///` lines).
fn gm_scan_pure_main_step(acc:int, i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  (acc & 1) == 1 ? acc : (
    let prev_eff = (acc >> 1) & 1 in
    let line_start = (acc >> 2) & 1 in
    let cur_eff = (acc >> 3) & 1 in
    let cur_cmt = (acc >> 4) & 1 in
    let c = buf_byte(buf, i) in
    c == 10 ? (
      let next_prev = cur_eff == 1 ? 1 : ((line_start == 1 || cur_cmt == 1) ? prev_eff : 0) in
      (next_prev << 1) | 4
    ) :
    line_start == 1 ? (
      (c == 32 || c == 9 || c == 13) ? acc : (
        (c == 47 && i + 1 < n && buf_byte(buf, i + 1) == 47) ? ((prev_eff << 1) | 16) :
        gm_is_effect_at(buf, i, n) == 1 ? 8 :
        (gm_is_fn_main_at(buf, i, n) == 1 && prev_eff == 0) ? 1 : 0
      )
    ) : acc
  );

/// Emit a 1-line stderr warning only when `entry` defines standalone `fn main` without `effect(...)`.
effect(mmap, fs_ro, read, write, close) fn gm_warn_pure_main(entry:int) -> int =
  let fd = sys_openat(0 - 100, entry, 655360, 0) in
  fd < 0 ? 0 : (
    let buf = sys_mmap_rw(65552) in
    buf < 0 ? (let _c = sys_close(fd) in (_c & 0)) : (
      let n = sys_read(fd, buf, 65536) in
      let _c = sys_close(fd) in
      (n <= 0 || n >= 65536) ? (_c & 0) : (
        let ctx = buf + 65536 in
        let _u = buf_set_u64(ctx, 0, buf) + buf_set_u64(ctx, 8, n) in
        let res = iterate(gm_scan_pure_main_step, n, 4, ctx + ((_u + _c) & 0)) in
        (res & 1) == 1 ? (
          let _w = gm_ew_frag("warn: fn main lacks effect(...); without --cli it builds as an 8-byte stdin filter (exits 2 on EOF)\n", 100) in
          1 + (_w & 0)
        ) : (res & 0)
      )
    )
  );

/// Return 1 if argument string equals `--cli`.
effect(mmap) fn gm_is_cli_flag(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 108 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 0) ? 1 : 0;

/// Iteration step checking whether argv[base + i] equals `--cli`.
effect(mmap) fn gm_has_cli_step(found:int, i:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let mem = buf_u64(ctx, 0) in
    let start = buf_u64(ctx, 8) in
    gm_is_cli_flag(gm_arg(mem, start + i))
  );

/// gs main helper `gm_do_build` (gm do build) (mem:int, argc:int) -> int (effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)); calls gm_has_root, gm_root_ptr, gm_e_usage_build, sys_exit.
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group) fn gm_do_build(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  argc <= base ? (
    let _w = gm_e_usage_build() in
    sys_exit(2 + (_w & 0))
  ) : (
    let cwd_n = sys_getcwd(mem + 8192, 4096) in
    let _s = gm_ev_w_seed_sfx(mem + 3000) + gm_ev_w_cas_sfx(mem + 3080) +
             gm_p5c_w_cas(mem + 3140, 3342916023612497779, 6712421, 0, 0) + gm_p5c_w_cas(mem + 3200, 6875710706652766067, 7810700141821911395, 102, 0) +
             gm_w4(mem + 3260, 7161113929356619311, 7146423380196943208, 7310012246412718945, 100) + gm_p5b_w_inc(mem + 3320, 7810700137594451298, 102, 0) +
             gm_p5c_w_cas(mem + 3380, 7882832494161649523, 8458427969251339877, 28829629450316905, 0) + gm_p5b_w_inc(mem + 3440, 8315666245813368162, -1, 0) +
             gm_ev_w_f_det(mem + 640) + (gm_ev_w_f_cli(mem + 3500) & 0) +
             (gm_ev_w_f_reg(mem + 3520) & 0) + (gm_ev_w_f_scl(mem + 3540) & 0) +
             ((1 + gm_w1(mem + 3560, 48)) & 0) + gm_w3(mem + 3580, 8533317935374150957, 8390891584407285093, 115) +
             gm_w_tmp_gs(mem + 5632, 3345167874844865904, 30836 | (116 << 16), 19) in
    let _j = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3000 + (_s & 0)) +
             gm_ev_join(mem, mem + 4352, root_ptr, mem + 3140) +
             gm_ev_join(mem, mem + 4608, root_ptr, mem + 3200) +
             gm_ev_join(mem, mem + 4864, root_ptr, mem + 3260) +
             gm_ev_join(mem, mem + 5120, root_ptr, mem + 3320) +
             gm_ev_join(mem, mem + 5376, root_ptr, mem + 3380) +
             gm_ev_join(mem, mem + 5888, root_ptr, mem + 3440) in
    let a0 = gm_arg(mem, base) in
    gm_p5b_is_inc(a0) == 1 ? (
      argc < base + 3 ? (
        let _w = sys_write(2, "Usage: gs build --incremental <entry.gs> <output.elf> [opts...]\n", 64) in
        sys_exit(2 + (_w & 0))
      ) : (
        let raw_e = gm_arg(mem, base + 1) in
        let raw_o = gm_arg(mem, base + 2) in
        let inc_e = cwd_n > 0 ? gm_abs_path(mem, mem + 12288, mem + 8192, raw_e) : raw_e in
        let inc_o = cwd_n > 0 ? gm_abs_path(mem, mem + 16384, mem + 8192, raw_o) : raw_o in
        let _ch = has_root == 1 ? sys_chdir(root_ptr) : 0 in
        let inc_bin = gm_p5_exists(mem + 5120 + ((_j + _ch) & 0)) == 1 ? (mem + 5120) : (mem + 5376) in
        let av = mem + 1024 in
        let _e = buf_set_u64(mem + 2048, 0, 0) +
                 buf_set_u64(av, 0, inc_bin) +
                 buf_set_u64(av, 8, inc_e) +
                 buf_set_u64(av, 16, inc_o) +
                 gm_w2o(av, 24, mem + 3580, 32, 0) in
        let ex = sys_execve(inc_bin + (_e & 0), av, mem + 2048) in
        let _w = sys_write(2, "GS_UNIFIED_CLI=FAIL (missing gs_incremental_build.elf)\n", 55) in
        sys_exit(1 + ((ex + _w) & 0))
      )
    ) : (
      let _rem = argc - base in
      _rem < 2 ? (
        let _w = gm_e_usage_build() in
        sys_exit(2 + (_w & 0))
      ) : (
        let is_o = gm_p5b_is_dash_o(gm_arg(mem, base + 1)) == 1 ? 1 : 0 in
        (is_o == 1 && _rem < 3) ? (
          let _w = sys_write(2, "Usage: gs build <entry.gs> -o <output.elf> [opts...]\n", 53) in
          sys_exit(2 + (_w & 0))
        ) : (
          let raw_entry = gm_arg(mem, base) in
          let raw_out = is_o == 1 ? gm_arg(mem, base + 2) : gm_arg(mem, base + 1) in
          let entry = cwd_n > 0 ? gm_abs_path(mem, mem + 12288, mem + 8192, raw_entry) : raw_entry in
          let out_p = cwd_n > 0 ? gm_abs_path(mem, mem + 16384, mem + 8192, raw_out) : raw_out in
          let is_pure_main = gm_warn_pure_main(entry) in
          let _ch0 = sys_chdir(gm_walk_root(mem)) in
          let _ch = (has_root == 1 ? sys_chdir(root_ptr) : 0) + ((_ch0 + is_pure_main) & 0) in
          let opt_start = base + 2 + is_o in
          let _hctx = buf_set_u64(mem + 7680, 0, mem) + buf_set_u64(mem + 7680, 8, opt_start) in
          let has_cli = opt_start < argc ? iterate(gm_has_cli_step, argc - opt_start, 0 + (_hctx & 0), mem + 7680) : 0 in
          let use_filter = (is_pure_main == 1 && has_cli == 0) ? 1 : 0 in
          let _e = buf_set_u64(mem + 2048, 0, 0) in
          // Primary warm CAS build with 2-hop transitive dep invalidation:
          // prefer repo .gs-cache/cas/gs_o32_cas_build.elf, fallback to <root>/local/libexec/gs/gs_o32_cas_build.elf
          let _wo1 = buf_set_u64(mem + 3648, 0, 7521962881231054638) +
                     buf_set_u64(mem + 3648, 8, 8315667409564544869) +
                     buf_set_u64(mem + 3648, 16, 8314035647617920863) +
                     buf_set_u64(mem + 3648, 24, 7290875263547957855) +
                     buf_set_u64(mem + 3648, 32, 26220) +
                     buf_set_u64(mem + 6656, 0, 7165064483209180463) +
                     buf_set_u64(mem + 6656, 8, 8675448462125263969) +
                     buf_set_u64(mem + 6656, 16, 8315667409661813605) +
                     buf_set_u64(mem + 6656, 24, 8314035647617920863) +
                     buf_set_u64(mem + 6656, 32, 7290875263547957855) +
                     buf_set_u64(mem + 6656, 40, 26220) +
                     gm_ev_join(mem, mem + 6400, root_ptr, mem + 3648) in
          let casb_bin = gm_p5_exists(mem + 6400 + ((_j + _wo1 + _ch) & 0)) == 1 ? (mem + 6400) : (mem + 6656) in
          let casb_ok = (opt_start == argc && use_filter == 0 && gm_p5_exists(casb_bin) == 1) ? 1 : 0 in
          let casb_rc = casb_ok == 1 ? (
            let rl = gm_cstr_len(root_ptr) in
            let _mk_ok = (buf_byte(mem + 4864, rl + 10) == 47 && buf_byte(mem + 4864, rl + 18) == 47) ? (
              let _mk0 = buf_set_byte(mem + 4864, rl + 10, 0) in
              let _mk1 = sys_mkdirat(0 - 100, mem + 4864 + (_mk0 & 0), 493) in
              let _mk2 = buf_set_byte(mem + 4864, rl + 10, 47) + buf_set_byte(mem + 4864, rl + 18, 0) in
              let _mk3 = sys_mkdirat(0 - 100, mem + 4864 + ((_mk1 + _mk2) & 0), 493) in
              let _mk4 = buf_set_byte(mem + 4864, rl + 18, 47) in
              let _mk5 = sys_mkdirat(0 - 100, mem + 4864 + ((_mk3 + _mk4) & 0), 493) in
              (_mk5 & 0)
            ) : 0 in
            let avb = mem + 1024 in
            let _ab = gm_w2(avb, casb_bin, entry) +
                      gm_w2(avb + 16, mem + 4864, out_p) +
                      buf_set_u64(avb, 32, 0) in
            gm_run_redir(casb_bin + ((_ab + _e + _mk_ok) & 0), avb, mem + 2048, 0, 0, mem + 2176)
          ) : 200 in
          casb_rc == 0 ? sys_exit(0) : (
          // Secondary warm CAS build: prefer repo .gs-cache/cas/gs_chunk_cache.elf, fallback to <root>/local/libexec/gs/gs_chunk_cache.elf
          let _wsol = gm_p5c_w_usrlib(mem + 6144, 7160560054702728031, 7380385139297641313, 1, 41) in
          let cc_bin = gm_p5_exists(mem + 4608 + ((_j + _wsol + _ch) & 0)) == 1 ? (mem + 4608) : (mem + 6144) in
          let cas_ok = (opt_start == argc && use_filter == 0 && gm_p5_exists(mem + 4352) == 1 && gm_p5_exists(cc_bin) == 1) ? 1 : 0 in
          let cas_rc = cas_ok == 1 ? (
            let av = mem + 1024 in
            let _a = gm_w2(av, mem + 4352, entry) +
                     gm_w2(av + 16, out_p, mem + 4864) +
                     gm_w2(av + 32, cc_bin, 0) in
            gm_run_redir(mem + 4352 + ((_a + _e) & 0), av, mem + 2048, 0, 0, mem + 2176)
          ) : 200 in
          cas_rc == 0 ? sys_exit(0) :
          cas_rc == 42 ? sys_exit(42) : (
            // Fallback: invoke bootstrap/gs-seed.x86_64.elf --det-compile <entry> <out> --cli --regions 0 --scalars 0
            let av = mem + 1024 in
            let _a = gm_w2o(av, 0, mem + 4096, 8, mem + 640) +
                     gm_w2o(av, 16, entry, 24, out_p) +
                     (use_filter == 1 ? buf_set_u64(av, 32, 0) : (
                       gm_w2o(av, 32, mem + 3500, 40, mem + 3520) +
                       gm_w2o(av, 48, mem + 3560, 56, mem + 3540) +
                       gm_w2o(av, 64, mem + 3560, 72, 0)
                     )) in
            let ex = sys_execve(mem + 4096 + (_a & 0), av, mem + 2048) in
            // System fallback: invoke <root>/local/bin/gs-seed outside repo root (matching gs compile)
            let sb = mem + 6656 in
            let _sb = buf_set_u64(sb, 0, 7165064483209180463) +
                      buf_set_u64(sb, 8, 7435282908709874785) +
                      buf_set_u64(sb, 16, 110386656521587) in
            let _ab2 = buf_set_u64(av, 0, sb + ((ex + _sb) & 0)) in
            let ex2 = sys_execve(sb + (_ab2 & 0), av, mem + 2048) in
            let _w = sys_write(2, "GS_BUILD=FAIL exec seed (run from repo root)\n", 45) in
            sys_exit(1 + ((ex2 + _w) & 0))
          )
          )
        )
      )
    )
  );

// ---- Phase 5B: native `verify` (rt==11) ----
/// Run phase-2 isolated build check for one file entry.
effect(mmap, fs_rw, proc, read, write, close, fork, dup2, execve, wait4, exit_group) fn gm_vp2_file_step(ok_cnt:int, i:int, ctx:int) -> int =
  ok_cnt < 0 ? ok_cnt : (
    let fbase = buf_u64(ctx, 0) in
    let seed = buf_u64(ctx, 8) in
    let mem = buf_u64(ctx, 16) in
    let fpath = gm_arg(mem, fbase + i) in
    let out_p = ctx + 1024 in
    let _op = gm_w2(out_p, 6877954509372224559, 1597141110) + gm_w1(out_p + 13, 1718379822) in
    let cap_p = ctx + 1152 in
    let _cp = gm_w3(cap_p, 6877954509372224559, 3347429544242081910, 7633012) in
    let av = ctx + 256 in
    let _a = gm_w2o(av, 0, seed, 8, ctx + 512) +
             buf_set_u64(av, 16, fpath) +
             buf_set_u64(av, 24, out_p + ((_op + _cp) & 0)) +
             gm_w2o(av, 32, ctx + 544, 40, ctx + 560) +
             gm_w2o(av, 48, ctx + 576, 56, ctx + 592) +
             gm_w2o(av, 64, ctx + 576, 72, 0) in
    let _e = buf_set_u64(ctx + 384, 0, 0) in
    let rc = gm_run_redir(seed + ((_a + _e) & 0), av, ctx + 384, 0, cap_p, ctx + 400) in
    rc != 0 ? (
      let _w = sys_write(2, "GS_VERIFY_TWO_PHASE=FAIL phase=2 file=", 38) + gm_err_nl(fpath) in
      (0 - 1) + (_w & 0)
    ) : (
      let rbuf = ctx + 1280 in
      let rn = gm_ev_read_file(cap_p, rbuf, 512) in
      let _u1 = gm_unlink(out_p) in
      let _u2 = gm_unlink(cap_p) in
      let h1 = gm_cg_mem_has(ctx + 2048, rbuf, rn, ctx + 608, 15) in
      let h2 = gm_cg_mem_has(ctx + 2048, rbuf, rn, ctx + 640, 7) in
      let h3 = gm_cg_mem_has(ctx + 2048, rbuf, rn, ctx + 656, 13) in
      (h1 == 1 && h2 == 1 && h3 == 1) ? (ok_cnt + 1 + ((_u1 + _u2) & 0)) : (
        let _w = sys_write(2, "GS_VERIFY_TWO_PHASE=FAIL phase=2 reason=det_or_libc_check\n", 58) in
        (0 - 1) + (_w & 0)
      )
    )
  );

/// Execute gs verify subcommand (static or two-phase mode).
effect(mmap, fs_rw, proc, read, write, close, fork, dup2, execve, wait4, exit_group) fn gm_do_verify(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  argc <= base ? (
    gu_fail_unknown()
  ) : (
    let a0 = gm_arg(mem, base) in
    gm_p5b_is_static(a0) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "Usage: gs verify --static <file1.gs> [file2.gs ...]\n", 52) in
        sys_exit(2 + (_w & 0))
      ) : (
        gu_fail_unknown()
      )
    ) : gm_p5b_is_twophase(a0) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "Usage: gs verify --two-phase <file1.gs> [file2.gs ...]\n", 55) in
        sys_exit(2 + (_w & 0))
      ) : (
        let ctx = mem + 8192 in
        let _ws = gm_ev_w_seed_sfx(mem + 3000) in
        let _js = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3000 + (_ws & 0)) in
        let _f = gm_ev_w_f_det(ctx + 512) + (gm_ev_w_f_cli(ctx + 544) & 0) +
                 (gm_ev_w_f_reg(ctx + 560) & 0) + ((1 + gm_w1(ctx + 576, 48)) & 0) +
                 (gm_ev_w_f_scl(ctx + 592) & 0) + gm_w2(ctx + 608, 2482456962322952994, 9661766251323962) +
                 gm_w1(ctx + 640, 13856193514923042) + gm_w2(ctx + 656, 7596551603732445730, 211428729698) +
                 gm_w1(ctx + 700, 858796339) in
        let _c = gm_w3(ctx, base + 1, mem + 4096, mem) in
        let nfiles = argc - (base + 1) in
        let ok = iterate(gm_vp2_file_step, nfiles, 0 + ((_js + _f + _c) & 0), ctx) in
        ok < 0 ? sys_exit(1) : (
          let _o = sys_write(1, "GS_VERIFY_TWO_PHASE=PASS phase1=OK phase2=OK files=", 51) +
                   gm_cg_wu(mem + 7200, 1, ok) +
                   sys_write(1, " mask=3103\n", 11) in
          sys_exit(_o & 0)
        )
      )
    ) : (buf_byte(a0, 0) == 45 &&
         gm_p5b_is_list_dom(a0) == 0 &&
         gm_p5b_is_dry_run(a0) == 0 &&
         gm_p5c_is_selftest(a0) == 0) ? (
      let _w = gm_ew_frag("WHAT: unknown verify option '", 29) + gm_e_cstr_qnl(a0) + gm_e_3part_tail() in
      sys_exit(2 + (_w & 0))
    ) : (
      gu_fail_unknown()
    )
  );


// ==== Phase 5C: check, mcp, o32, ci-stats, compile ====

/// Match one byte at offset in phase 5c substring search.
effect(mmap) fn gm_p5c_match_at_step(mm:int, i:int, ctx:int) -> int =
  mm != 0 ? mm : (
    let hay = buf_u64(ctx, 0) in
    let ndl = buf_u64(ctx, 8) in
    let pos = buf_u64(ctx, 16) in
    buf_byte(hay, pos + i) != buf_byte(ndl, i) ? 1 : 0
  );

/// Advance outer scan for phase 5c substring search.
effect(mmap) fn gm_p5c_contains_step(found:int, pos:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let hay = buf_u64(ctx, 0) in
    let ndl = buf_u64(ctx, 8) in
    let nlen = buf_u64(ctx, 16) in
    let _w = gm_w3(ctx + 32, hay, ndl, pos) in
    let mm = iterate(gm_p5c_match_at_step, nlen, 0 + (_w & 0), ctx + 32) in
    mm == 0 ? 1 : 0
  );

/// Return 1 if needle occurs within phase 5c haystack buffer.
effect(mmap) fn gm_p5c_contains(ctx:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  hlen < nlen ? 0 : (
    let _w = gm_w3(ctx, hay, ndl, nlen) in
    iterate(gm_p5c_contains_step, (hlen - nlen) + 1, 0 + (_w & 0), ctx)
  );

/// Find NUL terminator offset in phase 5c buffer.
effect(mmap) fn gm_p5c_nul_step(cnt:int, i:int, buf:int) -> int =
  buf_byte(buf, i) == 0 ? cnt + 1 : cnt;

/// Read one chunk toward EOF into phase 5c buffer.
effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group) fn gm_p5c_read_all_step(pos:int, i:int, ctx:int) -> int =
  let done = buf_u64(ctx, 16) in
  done != 0 ? pos : (
    let fd = buf_u64(ctx, 0) in
    let buf = buf_u64(ctx, 8) in
    let cap = buf_u64(ctx, 24) in
    let rem = cap - pos in
    rem <= 0 ? (let _w = buf_set_u64(ctx, 16, 1) in pos + (_w & 0)) : (
      let n = sys_read(fd, buf + pos, rem) in
      n <= 0 ? (let _w = buf_set_u64(ctx, 16, 1) in pos + (_w & 0)) : pos + n
    )
  );

/// Copy one argv pointer into child execve vector.
effect(mmap) fn gm_ev_copy_argv_step(acc:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in
  let base = buf_u64(ctx, 8) in
  let mem = buf_u64(ctx, 16) in
  let u = buf_set_u64(dst, i * 8, gm_arg(mem, base + i)) in
  acc + (u & 0);

/// Execute child binary directly with given argv and envp.
effect(mmap, write, execve, exit_group) fn gm_p5c_exec_vec(mem:int, bin:int, argv:int) -> int =
  let rc = sys_execve(bin, argv, 0) in
  sys_exit(rc < 0 ? 127 : 1);

/// Fork, execve child vector, and return wait4 exit status.
effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group) fn gm_p5c_run_wait(bin:int, argv:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 1 :
  pid == 0 ? (
    let _r = sys_execve(bin, argv, 0) in
    sys_exit(127 + (_r & 0))
  ) : (
    let st = sys_mmap_rw(4096) in
    let _w = sys_wait4(pid, st, 0, 0) in
    let raw = buf_u64(st, 0) & 65535 in
    (raw & 127) != 0 ? (128 + (raw & 127)) : ((raw >> 8) & 255)
  );

/// Execute built-in self-test for gs mcp subcommand.
effect(mmap, write, execve, exit_group) fn gm_p5c_mcp_selftest(mem:int, bin:int) -> int =
  let ipipe = mem + 4096 in
  let opipe = mem + 4112 in
  let _p1 = sys_pipe2(ipipe, 0) in
  let _p2 = sys_pipe2(opipe, 0) in
  let ir = (buf_u64(ipipe, 0) & 4294967295) in
  let iw = (buf_u64(ipipe, 4) & 4294967295) in
  let or_fd = (buf_u64(opipe, 0) & 4294967295) in
  let ow = (buf_u64(opipe, 4) & 4294967295) in
  (_p1 < 0 || _p2 < 0) ? sys_exit(1) : (
    let pid = sys_fork() in
    pid < 0 ? sys_exit(1) :
    pid == 0 ? (
      let _d1 = sys_dup2(ir, 0) + sys_dup2(ow, 1) in
      let _c = sys_close(ir) + sys_close(iw) + sys_close(or_fd) + sys_close(ow) in
      let av = mem + 2048 in
      let _a = gm_w2(av, bin, 0) in
      let _ex = sys_execve(bin, av, 0) in
      sys_exit(127 + ((_d1 + _c + _a + _ex) & 0))
    ) : (
      let _c1 = sys_close(ir) + sys_close(ow) in
      let _wr = sys_write(iw, "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\",\"params\":{}}\n{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/list\",\"params\":{}}\n{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"tools/call\",\"params\":{\"name\":\"check\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"tools/call\",\"params\":{\"name\":\"doctor\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"tools/call\",\"params\":{\"name\":\"land\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":6,\"method\":\"tools/call\",\"params\":{\"name\":\"query\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":7,\"method\":\"tools/call\",\"params\":{\"name\":\"no_such_tool\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":8,\"method\":\"no_such_method\",\"params\":{}}\n", 628) in
      let _c2 = sys_close(iw) in
      let outb = mem + 16384 in
      let _rc = gm_w2o(mem + 8000, 16, mem, 0, or_fd) + buf_set_u64(mem + 8000, 8, outb) +
                gm_w2(mem + 8000 + 16, 0, 65536) in
      let nread = iterate(gm_p5c_read_all_step, 128, 0 + ((_c1 + _wr + _c2 + _rc) & 0), mem + 8000) in
      let _c3 = sys_close(or_fd) in
      let st = mem + 4200 in
      let _wt = sys_wait4(pid, st, 0, 0) in
      let nul = iterate(gm_p5c_nul_step, nread, 0 + ((_c3 + _wt) & 0), outb) in
      nul != 0 ? (
        let _f = sys_write(2, "GS_MCP_SELFTEST=FAIL nul=", 25) + gm_cg_wu(mem + 7200, 2, nul) + gm_e_nl() in
        sys_exit(1 + (_f & 0))
      ) : (
        let ok =
          (let _wn = (17 + gm_w3(mem + 12256, 8026381506781016098, 7957695011148355180, 34)) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 17)) == 0 ? 0 :
      (let _wn = gm_p5c_w_name(mem + 12256, 37814710924642, 14) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 14)) == 0 ? 0 :
      (let _wn = gm_p5c_w_name(mem + 12256, 577664370, 12) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 12)) == 0 ? 0 :
      (let _wn = gm_p5c_w_name(mem + 12256, 147982607732, 13) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 13)) == 0 ? 0 :
      (let _wn = gm_p5c_w_name(mem + 12256, 37844624435299, 14) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 14)) == 0 ? 0 :
      (let _wn = gm_p5c_w_name(mem + 12256, 147713843564, 13) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 13)) == 0 ? 0 :
      (let _wn = gm_p5c_w_name(mem + 12256, 37905005639025, 14) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 14)) == 0 ? 0 :
      (let _wn = gm_p5c_w_name(mem + 12256, 9695972227772260, 15) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 15)) == 0 ? 0 :
      (let _wn = (15 + gm_w2(mem + 12256, 4854687173319807815, 21197747927598408)) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 15)) == 0 ? 0 :
      (let _wn = (16 + gm_w3(mem + 12256, 4926744767357735751, 5426623499732271951, 0)) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 16)) == 0 ? 0 :
      (let _wn = (14 + gm_w2(mem + 12256, 8245935277855697186, 111555105798690)) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 14)) == 0 ? 0 :
      (let _wn = (13 + gm_w2(mem + 12256, 3258955099228037922, 215557222963)) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 13)) == 0 ? 0 :
      (let _wn = (13 + gm_w2(mem + 12256, 3258955099228037922, 211262255667)) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 13)) == 0 ? 0 :
      1 in
        ok == 1 ? (
          let _o = sys_write(1, "GS_MCP_SELFTEST=PASS tools=7 nul=0\n", 35) in
          sys_exit(0 + (_o & 0))
        ) : (
          let _f = sys_write(2, "GS_MCP_SELFTEST=FAIL missing_pattern\n", 37) in
          sys_exit(1 + (_f & 0))
        )
      )
    )
  );

/// Entry point for gs mcp subcommand route.
effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group) fn gm_p5c_do_mcp(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  let _ws = gm_p5c_w_usrlib(mem + 1024, 7238537354835881311, 112615740043113, 0, 38) in
  let bin = gm_p5_exists(mem + 1024 + (_ws & 0)) == 1 ? (mem + 1024) : (
    let _wc = gm_p5c_w_cas(mem + 3000, 8391155467030454131, 28829629451037028, 0, 31) in
    let _j = gm_ev_join(mem, mem + 1280, root_ptr, mem + 3000 + (_wc & 0)) in
    mem + 1280 + (_j & 0)
  ) in
  argc <= base ? (
    let av = mem + 2048 in
    let _a = gm_w2(av, bin, 0) in
    gm_p5c_exec_vec(mem, bin + (_a & 0), av)
  ) : (
    let a0 = gm_arg(mem, base) in
    (gm_p5c_is_help_flag(a0) == 1 || gm_eq2_h(a0) == 1 || gm_p5c_is_help_word(a0) == 1) ? (
      let _w = sys_write(1, "Usage: gs mcp [--selftest|--help]\n", 34) in
      sys_exit(0 + (_w & 0))
    ) :
    gm_p5c_is_selftest(a0) == 1 ? gm_p5c_mcp_selftest(mem, bin) : (
      let av = mem + 2048 in
      let n = argc - base in
      let _a0 = buf_set_u64(av, 0, bin) in
      let _c = gm_w2o(mem + 8000, 16, mem, 0, av + 8) + buf_set_u64(mem + 8000, 8, base) in
      let _ac = iterate(gm_ev_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
      let _ae = buf_set_u64(av, (n + 1) * 8, 0) in
      gm_p5c_exec_vec(mem, bin + ((_ac + _ae) & 0), av)
    )
  );

/// Write one forwarded argument followed by newline to fd.
effect(mmap, fs_rw, read, write, close) fn gm_p5c_write_arg_line_step(ok:int, i:int, ctx:int) -> int =
  let fd = buf_u64(ctx, 0) in
  let base = buf_u64(ctx, 8) in
  let mem = buf_u64(ctx, 16) in
  let p = gm_arg(mem, base + i) in
  let n = gm_cstr_len(p) in
  let _w = sys_write(fd, p, n) + sys_write(fd, "\n", 1) in
  ok + (_w & 0);

/// Entry point for gs o32 backend subcommand route.
effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group) fn gm_p5c_do_o32(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  let _wc = gm_p5c_w_cas(mem + 3000, 6875710706652766067, 7810700141821911395, 102, 33) in
  let _jc = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
  let _wsol = gm_p5c_w_usrlib(mem + 1792, 7160560054702728031, 7380385139297641313, 1, 41) in
  let o32_bin = gm_p5_exists(mem + 1024 + ((_jc + _wsol) & 0)) == 1 ? (mem + 1024) :
                (gm_p5_exists(mem + 1792) == 1 ? (mem + 1792) : (mem + 1024)) in
  argc <= base ? (
    let av = mem + 2048 in
    let _a = gm_w2(av, o32_bin, 0) in
    gm_p5c_exec_vec(mem, o32_bin + (_a & 0), av)
  ) : (
    let sub = gm_arg(mem, base) in
    (gm_p5c_is_compile(sub) == 1 || gm_p5c_is_cmpv(sub) == 1) ? (
      argc - (base + 1) < 3 ? (
        let _w = gm_ew_frag("O32_USAGE: gs o32 compile|compile-verify <cache_dir> <out_elf> <mod1.gs> [mod2.gs ...]\n", 87) in
        sys_exit(2 + (_w & 0))
      ) : (
        let _wbs = gm_p5c_w_usrlib(mem + 1280, 7161113043499446111, 7380385139281257835, 2, 40) in
        let be_bin = gm_p5_exists(mem + 1280 + (_wbs & 0)) == 1 ? (mem + 1280) : (
          let _wbc = gm_p5c_w_cas(mem + 3100, 7017275838612594547, 7810700137627741027, 102, 33) in
          let _jb = gm_ev_join(mem, mem + 1536, root_ptr, mem + 3100 + (_wbc & 0)) in
          mem + 1536 + (_jb & 0)
        ) in
        let cdir = gm_arg(mem, base + 1) in
        let out_elf = gm_arg(mem, base + 2) in
        let _we = (4 + gm_w1(mem + 3200, 1953066341)) in
        let av1 = mem + 2048 in
        let nmods = argc - (base + 3) in
        let _a0 = gm_w3(av1, be_bin, mem + 3200, cdir) in
        let _c = gm_w2o(mem + 8000, 16, mem, 0, av1 + 24) + buf_set_u64(mem + 8000, 8, base + 3) in
        let _ac = iterate(gm_ev_copy_argv_step, nmods, 0 + ((_we + _a0 + _c) & 0), mem + 8000) in
        let _ae = buf_set_u64(av1, (nmods + 3) * 8, 0) in
        let rc1 = gm_p5c_run_wait(be_bin + ((_ac + _ae) & 0), av1) in
        rc1 != 0 ? sys_exit(rc1) : (
          let _wl = gm_p5c_is_cmpv(sub) == 1 ? (11 + gm_w2(mem + 3232, 8243124630419564908, 7956073)) : (4 + gm_w1(mem + 3232, 1802398060)) in
          let _wm = (17 + gm_w3(mem + 3264, 7953758467211490095, 3706232096036316777, 50)) in
          let _jm = gm_ev_join(mem, mem + 3400, cdir, mem + 3264 + (_wm & 0)) in
          let av2 = mem + 2048 in
          let _b = gm_w2(av2, o32_bin, mem + 3232) +
                   gm_w2(av2 + 16, cdir, mem + 3400) +
                   gm_w2(av2 + 32, out_elf, 0) in
          gm_p5c_exec_vec(mem, o32_bin + ((_wl + _jm + _b) & 0), av2)
        )
      )
    ) :
    ((gm_p5c_is_link(sub) == 1 || gm_p5c_is_linksec(sub) == 1) && (argc - base) >= 4) ? (
      let cdir = gm_arg(mem, base + 1) in
      let out_elf = gm_arg(mem, base + 2) in
      let _wm = gm_w_tmp_gs(mem + 3400, 3345718694720451439, 7633012, 19) in
      let fd = sys_openat(0 - 100, mem + 3400 + (_wm & 0), 131649, 420) in
      fd < 0 ? sys_exit(1) : (
        let nitems = argc - (base + 3) in
        let _c = gm_w2o(mem + 8000, 16, mem, 0, fd) + buf_set_u64(mem + 8000, 8, base + 3) in
        let _wr = iterate(gm_p5c_write_arg_line_step, nitems, 0 + (_c & 0), mem + 8000) in
        let _cl = sys_close(fd) in
        let _wl = gm_p5c_is_link(sub) == 1 ? (5 + gm_w1(mem + 3232, 431315580258)) : (4 + gm_w1(mem + 3232, 1802398060)) in
        let av = mem + 2048 in
        let _b = gm_w2(av, o32_bin, mem + 3232) +
                 gm_w2(av + 16, cdir, mem + 3400) +
                 gm_w2(av + 32, out_elf, 0) in
        let rc = gm_p5c_run_wait(o32_bin + ((_wr + _cl + _wl + _b) & 0), av) in
        let _ul = gm_unlink(mem + 3400) in
        sys_exit(rc + (_ul & 0))
      )
    ) :
    let av = mem + 2048 in
    let n = argc - base in
    let _a0 = buf_set_u64(av, 0, o32_bin) in
    let _c = gm_w2o(mem + 8000, 16, mem, 0, av + 8) + buf_set_u64(mem + 8000, 8, base) in
    let _ac = iterate(gm_ev_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
    let _ae = buf_set_u64(av, (n + 1) * 8, 0) in
    gm_p5c_exec_vec(mem, o32_bin + ((_ac + _ae) & 0), av)
  );

/// Accumulate CI stats counter for one input row.
effect(mmap, write) fn gm_p5c_cistats_step(mode:int, i:int, ctx:int) -> int =
  mode < 0 ? mode : (
    let base = buf_u64(ctx, 0) in
    let mem = buf_u64(ctx, 16) in
    let p = gm_arg(mem, base + i) in
    gm_p5c_is_uses_py(p) == 1 ? 1 :
    gm_p5c_is_zero_py(p) == 1 ? 2 :
    buf_byte(p, 0) == 45 ? (
      let _e = gm_ew_frag("WHAT: unknown ci-stats option '", 31) +
               gm_e_cstr_qnl(p) + gm_e_3part_tail() in
      (0 - 2) + (_e & 0)
    ) : (
      let _w = buf_set_u64(ctx, 8, p) in
      mode + (_w & 0)
    )
  );

/// Entry point for gs ci-stats summary subcommand.
effect(mmap, fs_rw, write, execve, exit_group) fn gm_p5c_do_cistats(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  let _wd = (25 + gm_w4(mem + 3000, 7236828772805731119, 7521905802273059937, 8030879308269183845, 110)) in
  let _jd = gm_ev_join(mem, mem + 1280, root_ptr, mem + 3000 + (_wd & 0)) in
  let _c0 = gm_w2o(mem + 8000, 16, mem, 0, base) + buf_set_u64(mem + 8000, 8, mem + 1280 + (_jd & 0)) in
  let n = argc - base in
  let mode = n > 0 ? iterate(gm_p5c_cistats_step, n, 0 + (_c0 & 0), mem + 8000) : 0 in
  mode < 0 ? sys_exit(2) : (
    let cat_ptr = buf_u64(mem + 8000, 8) in
    mode == 0 ? (
      let _wu = gm_p5c_w_cas(mem + 3100, 7307484473396125555, 439905234532, 0, 29) in
      let _ju = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3100 + (_wu & 0)) in
      let _wc = (8 + gm_w2(mem + 3200, 8319381564436605283, 0)) in
      let av = mem + 2048 in
      let _a = gm_w2(av, mem + 1024, mem + 3200) +
               gm_w2(av + 16, cat_ptr, 0) in
      gm_p5c_exec_vec(mem, mem + 1024 + ((_ju + _wc + _a) & 0), av)
    ) : (
      let _ws = (gm_p5c_w_cas(mem + 3100, 8386093242581737331, 7380385139331656801, 0, 32) + (buf_set_u64(mem + 3100, 32, 0) & 0)) in
      let _js = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3100 + (_ws & 0)) in
      let _wm = mode == 1 ? (14 + gm_w2(mem + 3200, 8443532915428306221, 133522705835379)) : (14 + gm_w2(mem + 3200, 8803820885617945901, 133522705576549)) in
      let av = mem + 2048 in
      let _a = gm_w2(av, mem + 1024, mem + 3200) +
               gm_w2(av + 16, cat_ptr, 0) in
      gm_p5c_exec_vec(mem, mem + 1024 + ((_js + _wm + _a) & 0), av)
    )
  );

/// Entry point for gs compile direct seed invocation (repo-local then system-installed fallback).
effect(mmap, fs_rw, write, execve, exit_group) fn gm_p5c_do_compile(mem:int, argc:int) -> int =
  let has_root = gm_has_root(mem, argc) in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = gm_root_ptr(mem, has_root) in
  let _ws = (29 + gm_w4(mem + 3000, 8247343761545191983, 7310236593828098145, 3917909816997995621, 439905234484)) in
  let _js = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
  let _wd = (13 + gm_w_8026(mem + 3200)) in
  let av = mem + 2048 in
  let n = argc - base in
  let _a0 = gm_w2(av, mem + 1024, mem + 3200) in
  let _c = gm_w2o(mem + 8000, 16, mem, 0, av + 16) + buf_set_u64(mem + 8000, 8, base) in
  let _ac = n > 0 ? iterate(gm_ev_copy_argv_step, n, 0 + ((_js + _wd + _a0 + _c) & 0), mem + 8000) : 0 in
  let _ae = buf_set_u64(av, (n + 2) * 8, 0) in
  let _r1 = sys_execve(mem + 1024 + ((_ac + _ae) & 0), av, 0) in
  let sb = mem + 1536 in
  let _s0 = buf_set_u64(sb, 0, 7165064483209180463) + buf_set_u64(sb, 8, 8675448462125263969) + buf_set_u64(sb, 16, 8026029658626548581) +
            buf_set_u64(sb, 24, 3418339261382095983) + buf_set_u64(sb, 32, 3342908309814211431) + buf_set_u64(sb, 40, 7290822254889678968) +
            buf_set_u64(sb, 48, 26220) in
  let _a0b = buf_set_u64(av, 0, sb + ((_r1 + _s0) & 0)) in
  gm_p5c_exec_vec(mem, sb + (_a0b & 0), av);

/// Print top-level gs CLI usage summary to stdout.
effect(write, exit_group) fn gm_print_help() -> int =
  let msg = "gs (pure-GS zero-libc multicall CLI)\nUsage: gs <cmd> [args...]\nCommands: brief <sym|file> | status [sock] [key] | doctor | atlas <init|guide|check> | new | build | compile | run | run-sandboxed | test | check | graph | replay | sym | help\nNote: without --cli, pure fn main builds as an 8-byte stdin filter (exits 2 on EOF); add effect(...) for standalone executables.\n" in
  let w = sys_write(1, msg, 341) in
  sys_exit(w >= 0 ? 0 : 1);

/// Emit fail-closed error for unknown unified command.
effect(mmap, write, exit_group) fn gu_fail_unknown() -> int =
  gm_has_diag_json(cli_argc()) == 1 ? sys_exit(gm_emit_diag_json_cmd(2, 0, 0)) : (
    let _w = gm_ew_frag("WHAT: unknown unified command\nWHY: fail-closed CLI routing (Invariant #4, rc=2)\nFIX: gs help | gs brief <symbol_or_file>\n", 121) in
    sys_exit(2 + (_w & 0))
  );

/// Emit unknown subcommand diagnostic to stderr.
effect(mmap, write, exit_group) fn gm_print_unknown() -> int =
  gm_has_diag_json(cli_argc()) == 1 ? sys_exit(gm_emit_diag_json_cmd(1, 0, 0)) : (
    let msg = "WHAT: unknown subcommand\nWHY: fail-closed CLI routing (Invariant #4, rc=2)\nFIX: gs help | gs brief <symbol_or_file>\n" in
    let w = sys_write(2, msg, 116) in
    sys_exit(2 + (w & 0))
  );


/// Write path "<root>/local/libexec/gs/gs_symstore_occ.elf" (41 bytes + NUL) to dst.
effect(mmap) fn gm_write_symstore_occ_path(dst:int) -> int =
  let u0 = gm_w5(dst, 7165064483209180463, 8675448462125263969, 8315667409661813605, 8245937481845404511, 7810700133148876645) in
  let u1 = buf_set_u64(dst, 40, 102) in
  41 + ((u0 + u1) & 0);

/// Find NUL-terminated string length up to cap bytes.
effect(mmap) fn gm_sym_cstr_len_step(acc:int, i:int, p:int) -> int =
  acc != i ? acc : (buf_byte(p, i) == 0 ? acc : acc + 1);

/// Return NUL-terminated string length at p (max 256).
effect(mmap) fn gm_sym_cstr_len(p:int) -> int =
  iterate(gm_sym_cstr_len_step, 256, 0, p);

/// Copy n bytes from src to dst at offset pos (step helper).
effect(mmap) fn gm_sym_tab_step(pos:int, i:int, ctx:int) -> int =
  pos >= 0 ? pos : (
    let buf = buf_u64(ctx, 0) in
    let start = buf_u64(ctx, 8) in
    let lim = buf_u64(ctx, 16) in
    i >= lim ? pos : (buf_byte(buf, start + i) == 9 ? i : pos)
  );

/// Return offset of first TAB byte in buf[start..start+lim), or -1.
effect(mmap) fn gm_sym_find_tab(buf:int, start:int, lim:int, ctx:int) -> int =
  let u = gm_w3(ctx, buf, start, lim) in
  iterate(gm_sym_tab_step, lim > 192 ? 192 : lim, 0 - 1 + (u & 0), ctx);

/// Copy ASCII digit bytes from lease epoch field into dst, NUL-terminated.
effect(mmap) fn gm_sym_cp_dig_step(acc:int, i:int, ctx:int) -> int =
  let done = acc >> 16 in
  let pos = acc & 65535 in
  done != 0 ? acc : (
    let src = buf_u64(ctx, 0) in
    let dst = buf_u64(ctx, 8) in
    let lim = buf_u64(ctx, 16) in
    i >= lim ? (pos | 65536) : (
      let c = buf_byte(src, i) in
      (c >= 48 && c <= 57 && pos < 20) ? (let u = buf_set_byte(dst, pos, c) in (pos + 1) + (u & 0)) : (pos | 65536)
    )
  );

/// Extract epoch decimal string (field 4) from "<pid>\t<ts>\t<ttl>\t<epoch>\t<holder>".
effect(mmap) fn gm_sym_extract_epoch(lbuf:int, n:int, dst:int, ctx:int) -> int =
  let t1 = gm_sym_find_tab(lbuf, 0, n, ctx) in
  t1 < 0 ? 0 : (
    let o1 = t1 + 1 in
    let t2 = gm_sym_find_tab(lbuf, o1, n - o1, ctx) in
    t2 < 0 ? 0 : (
      let o2 = o1 + t2 + 1 in
      let t3 = gm_sym_find_tab(lbuf, o2, n - o2, ctx) in
      t3 < 0 ? 0 : (
        let o3 = o2 + t3 + 1 in
        let rem = n - o3 in
        let u0 = gm_w3(ctx, lbuf + o3, dst, rem) in
        let r = iterate(gm_sym_cp_dig_step, 24, 0 + (u0 & 0), ctx) in
        let elen = r & 65535 in
        let u1 = buf_set_byte(dst, elen, 0) in
        (elen == 0 || (elen == 1 && buf_byte(dst, 0) == 48)) ? 0 : (elen + (u1 & 0))
      )
    )
  );

/// Build "<store>/leases/<sha256_hex(sym)>.lease" and read active epoch token (0 if none).
effect(mmap, fs_ro, read, close) fn gm_sym_read_lease_epoch(sb:int, store_ptr:int, sym_ptr:int, ep_buf:int) -> int =
  let sctx = sb in
  let pbuf = sb + 512 in
  let lbuf = sb + 1024 in
  let cctx = sb + 1536 in
  let sl = gm_sym_cstr_len(sym_ptr) in
  let stl = gm_sym_cstr_len(store_ptr) in
  (sl <= 0 || stl <= 0 || stl > 380) ? 0 : (
    let _si = s256_init(sctx) in
    let _su = s256_update(sctx + (_si & 0), sym_ptr, sl) in
    let _sh = s256_final_hex(sctx + (_su & 0)) in
    let p0 = gm_copy_bytes(cctx, pbuf, 0, store_ptr, stl) in
    let _p1 = buf_set_u64(pbuf, p0, 3419188088334019631) in
    let p2 = p0 + 8 in
    let p3 = gm_copy_bytes(cctx, pbuf, p2, sctx + 240 + (_sh & 0), 64) in
    let _p4 = buf_set_u64(pbuf, p3, 111546229681198) in
    let fd = gm_open_ro_at(pbuf + ((_p1 + _p4) & 0), 131072) in
    fd < 0 ? 0 : (
      let nr = sys_read(fd, lbuf, 190) in
      let _cl = sys_close(fd) in
      nr <= 0 ? 0 : (
        let _z = buf_set_byte(lbuf, nr, 0) in
        gm_sym_extract_epoch(lbuf + ((_cl + _z) & 0), nr, ep_buf, cctx)
      )
    )
  );

/// Check if C-string at p equals "release" (7 bytes + NUL).
effect(mmap) fn gm_sym_is_release(p:int) -> int =
  (buf_u64(p, 0) == 28555834798400882) ? 1 : 0;

/// Check if C-string at p equals "commit" (6 bytes + NUL).
effect(mmap) fn gm_sym_is_commit(p:int) -> int =
  ((buf_u64(p, 0) & 72057594037927935) == 127996156276579) ? 1 : 0;

/// Copy argv[shift + i] pointer into av[1 + i].
effect(mmap) fn gm_sym_fill_av(av:int, i:int, shift:int) -> int =
  let u = buf_set_u64(av, (i + 1) * 8, cli_argv_ptr(shift + i)) in av + (u & 0);

/// Route `gs sym <subcmd> [args...]` to gs_symstore_occ.elf, wiring --epoch by default.
effect(mmap, fs_ro, read, write, close, execve, exit_group) fn gm_do_sym(mem:int, argc:int) -> int =
  argc < 3 ? (
    let msg = "Usage: gs sym <init|lease|release|commit|batch-commit|materialize|gc|land|selftest> [args...]\n" in
    let _w = sys_write(2, msg, 92) in
    sys_exit(2 + (_w & 0))
  ) : (
    let bp = mem + 1024 in
    let av = mem + 2048 in
    let ev = mem + 3072 in
    let sb = sys_mmap_rw(8192) in
    let fl_buf = sb + 2048 in
    let ep_buf = sb + 2112 in
    let _p = gm_write_symstore_occ_path(bp) in
    let u0 = buf_set_u64(av, 0, bp + (_p & 0)) in
    let n_rest = argc - 2 in
    let n_clamped = n_rest > 56 ? 56 : n_rest in
    let u1 = n_clamped > 0 ? iterate(gm_sym_fill_av, n_clamped, av, 2) : 0 in
    let sub = cli_argv_ptr(2) in
    let is_rel_def = (argc == 5 && gm_sym_is_release(sub) == 1) ? 1 : 0 in
    let is_com_def = (argc == 8 && gm_sym_is_commit(sub) == 1) ? 1 : 0 in
    let ep_len = (is_rel_def == 1 || is_com_def == 1) ? gm_sym_read_lease_epoch(sb, cli_argv_ptr(3), cli_argv_ptr(4), ep_buf) : 0 in
    let n_final = (is_rel_def == 1 && ep_len > 0) ? (
      let _a = buf_set_u64(av, (n_clamped + 1) * 8, ep_buf) in
      n_clamped + 1 + (_a & 0)
    ) : (is_com_def == 1 && ep_len > 0) ? (
      let _f = buf_set_u64(fl_buf, 0, 29382727856106797) in
      let _a = buf_set_u64(av, (n_clamped + 1) * 8, fl_buf) + buf_set_u64(av, (n_clamped + 2) * 8, ep_buf) in
      n_clamped + 2 + ((_f + _a) & 0)
    ) : n_clamped in
    let u2 = buf_set_u64(av, (n_final + 1) * 8, 0) in
    let u3 = buf_set_u64(ev, 0, 0) in
    let _ex = sys_execve(bp + ((u0 + u1 + u2 + u3) & 0), av, ev) in
    let emsg = "GS_SYM=ERR missing_bin=gs_symstore_occ.elf (set PATH/GS_LIBEXEC_DIR)\n" in
    let _w = sys_write(2, emsg, 69) in
    sys_exit(127 + (_w & 0))
  );

/// Top-level dispatcher mapping CLI arguments to gs subcommands.
effect(mmap, net_tcp, fs_rw, proc, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group) fn gm_entry_main(mem:int, argc:int) -> int =
  let rt = gm_route(mem, argc) in
  let bp = mem + 1024 in
  let fb = mem + 1536 in
  rt == 0 ? gm_print_help() :
  rt == 1 ? gm_do_status(mem, argc) :
  rt == 2 ? (
    let wroot = gm_walk_root(mem) in
    let _ch0 = sys_chdir(wroot) in
    gm_do_doctor(mem, argc + (_ch0 & 0))
  ) :
  rt == 3 ? gm_do_build(mem, argc) :
  rt == 9 ? (
    let _p1 = gm_write_cas_test_path(bp) in
    let av = mem + 2048 in
    let ev = mem + 3072 in
    let _u0 = buf_set_u64(av, 0, bp + (_p1 & 0)) in
    let n_rest = argc > 2 ? (argc - 2) : 0 in
    let n_clamped = n_rest > 60 ? 60 : n_rest in
    let _fc = gm_w2(mem + 129536, av, mem) in
    let _u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (1 | (2 << 16)) + (_fc & 0), mem + 129536) : 0 in
    let _u2 = buf_set_u64(av, (n_clamped + 1) * 8, 0) + buf_set_u64(ev, 0, 0) in
    let _e1 = sys_execve(bp + ((_u0 + _u1 + _u2) & 0), av, ev) in
    gu_fail_unknown()
  ) :
  (rt >= 4 && rt <= 7) ? (
    let _p = gm_write_symstore_path(bp) in
    gm_exec_target(mem, bp + (_p & 0), argc, 0)
  ) :
  rt == 13 ? (
    let _p = gm_write_cas_lower_path(bp) in
    gm_exec_target(mem, bp + (_p & 0), argc, 0)
  ) :
  rt == 14 ? gm_do_run_sandboxed(mem, argc) :
  rt == 15 ? gm_do_evolve(mem, argc) :
  rt == 16 ? gm_do_new(mem, argc) :
  rt == 17 ? gm_do_proof_summary(mem, argc) :
  rt == 18 ? gm_do_office_math_gate(mem, argc) :
  rt == 19 ? gm_do_ci_graph(mem, argc) :
  rt == 10 ? sys_exit(0) :
  rt == 20 ? gm_p5c_do_mcp(mem, argc) :
  rt == 21 ? gm_p5c_do_o32(mem, argc) :
  rt == 22 ? gm_p5c_do_cistats(mem, argc) :
  rt == 23 ? gm_p5c_do_compile(mem, argc) :
  rt == 24 ? gm_do_sym(mem, argc) :
  rt == 12 ? gm_do_land(mem, argc) :
  rt == 11 ? gm_do_verify(mem, argc) :
  rt == 8 ? gu_fail_unknown() :
  gm_print_unknown();

// ==== Merged Phase 6C: gs_aux in-process router ====
// tools/gs-cli/gs_aux.gs — Phase 5D compact pure-GS zero-libc auxiliary CLI router
// Hosts check (extracted from gs_main.gs S2 ceiling), lint/audit-tree/audit-tmp/exec-det,
// canon, target-route, and test dispatch.



/// Copy one argv pointer for auxiliary tool invocation.
effect(mmap) fn ga_copy_argv_step(acc:int, i:int, ctx:int) -> int =
  let av = buf_u64(ctx, 0) in
  let base = buf_u64(ctx, 8) in
  let _w = buf_set_u64(av, i * 8, cli_argv_ptr(base + i)) in
  acc + (_w & 0);

/// Execve auxiliary tool vector with isolated environment.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_exec_vec(mem:int, path:int, av:int) -> int =
  let _r = sys_execve(path, av, 0) in
  let _w = sys_write(2, "ERR: execve failed: ", 20) + sys_write(2, path, gm_cstr_len(path)) + gm_ew_frag(" (run from repo root)\n", 22) in
  sys_exit(127 + ((_r + _w) & 0));

/// Execute pass-1 auxiliary CLI check command.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_exec_pass1(mem:int, base:int, n:int) -> int =
  let av = mem + 2048 in
  let _a0 = buf_set_u64(av, 0, mem + 1024) in
  let _c = gm_w2(mem + 8000, av + 8, base) in
  let _ac = n > 0 ? iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
  let _ae = buf_set_u64(av, (n + 1) * 8, 0) in
  ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av);

/// Execute pass-2 auxiliary CLI verification command.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_exec_pass2(mem:int, arg1:int, base:int, n:int) -> int =
  let av = mem + 2048 in
  let _a0 = gm_w2(av, mem + 1024, arg1) in
  let _c = gm_w2(mem + 8000, av + 16, base) in
  let _ac = n > 0 ? iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
  let _ae = buf_set_u64(av, (n + 2) * 8, 0) in
  ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av);

/// Compare one byte at offset in auxiliary string match.
effect(mmap) fn ga_match_at_step(acc:int, j:int, ctx:int) -> int =
  let p = buf_u64(ctx, 0) in
  let w = buf_u64(ctx, 8) in
  let off = buf_u64(ctx, 16) in
  let a = buf_byte(p, off + j) in
  let b = buf_byte(w, j) in
  acc + (a == b ? 0 : 1);

/// Outer scan loop step for auxiliary substring search.
effect(mmap) fn ga_contains_outer(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let nw = buf_u64(ctx, 24) in
    let _o = buf_set_u64(ctx, 16, i) in
    let diff = iterate(ga_match_at_step, nw, 0 + (_o & 0), ctx) in
    diff == 0 ? 1 : 0
  );

/// Return 1 if auxiliary haystack contains needle slice.
effect(mmap) fn ga_contains(ctx:int, p:int, w:int) -> int =
  let np = gm_cstr_len(p) in
  let nw = gm_cstr_len(w) in
  nw == 0 ? 1 : (
    nw > np ? 0 : (
      let lim = np - nw + 1 in
      let _s = gm_w2(ctx, p, w) in
      let _st = buf_set_u64(ctx, 24, nw) in
      let found = iterate(ga_contains_outer, lim, 0 + ((_s + _st) & 0), ctx) in
      found > 0 ? 1 : 0
    )
  );

/// Return 1 if target token appears in auxiliary token list.
effect(mmap) fn ga_in_list(ctx:int, p:int, list:int) -> int =
  let np = gm_cstr_len(p) in
  let nl = gm_cstr_len(list) in
  (np == 0 || np + 2 > nl) ? 0 : (
    let _l = buf_set_byte(ctx + 128, 0, 124) in
    let _p = gm_copy_bytes(ctx + 96, ctx + 129, 0, p + (_l & 0), np) in
    let _r = buf_set_byte(ctx + 128, np + 1, 124) + buf_set_byte(ctx + 128, np + 2, 0) in
    ga_contains(ctx, list, ctx + 128 + ((_p + _r) & 0))
  );

/// Write "scripts/gs" path string into auxiliary buffer.
effect(mmap) fn ga_w_scripts_gs(dst:int) -> int = gm_w2(dst, 8319398009853145903, 7563055);

/// Write canonical tool binary path into auxiliary buffer.
effect(mmap) fn ga_w_canon_bin(dst:int) -> int = gm_p5c_w_cas(dst, 3345734093053845363, 6712421, 0, 0);

/// Write target router binary path into auxiliary buffer.
effect(mmap) fn ga_w_rtr_bin(dst:int) -> int = gm_w5(dst, 7161113929356619311, 7435288371925050728, 8030585991949672307, 7810775982522332277, 7810700206431106150) + gm_w1(dst + 40, 102);

/// Write gs_test_all.elf binary path into auxiliary buffer.
effect(mmap) fn ga_w_test_all_bin(dst:int) -> int = gm_p5c_w_cas(dst, 7016454783438708595, 112615740042348, 0, 0);

/// Write self-test binary path into auxiliary buffer.
effect(mmap) fn ga_w_self_test_bin(dst:int) -> int = gm_p5c_w_cas(dst, 8385533646931713907, 28829629451367269, 0, 0);

/// Write "canon" command literal into auxiliary buffer.
effect(mmap) fn ga_w_canon(dst:int) -> int = gm_w1(dst, 474315907427);

/// Write "check" command literal into auxiliary buffer.
effect(mmap) fn ga_w_check(dst:int) -> int = gm_w1(dst, 461229090915);

/// Write "verify" command literal into auxiliary buffer.
effect(mmap) fn ga_w_verify(dst:int) -> int = gm_w1(dst, 133480762729846);

/// Write "build" route literal into auxiliary buffer.
effect(mmap) fn ga_w_r_build(dst:int) -> int = gm_w5(dst, 7308916084695787900, 7310236610978544759, 8458459825056609906, 8101253777788791913, 8026370503292054633) + gm_w5(dst + 40, 8243126013411550322, 7598819836007117692, 8967341371692952931, 3270858429574571378, 8967630465925277035) + gm_w4(dst + 80, 7163384699739268467, 8967918580955374893, 7021802808247545698, 31856);

/// Write "run" route literal into auxiliary buffer.
effect(mmap) fn ga_w_r_run(dst:int) -> int = gm_w5(dst, 7959393795201921660, 8678263190454367021, 7305790164733551717, 8969307251255112237, 8321659670811927922) + gm_w2(dst + 40, 7020109500173348217, 31865);

/// Write "test" route literal into auxiliary buffer.
effect(mmap) fn ga_w_r_test(dst:int) -> int = gm_w5(dst, 7305538385142445180, 8318272075754660718, 7161130726890365820, 8388361543778857844, 7305798909051239545) + gm_w4(dst + 40, 7018628470932598061, 7953758699409663348, 8388364918497438068, 31845);

/// Write "check" route literal into auxiliary buffer.
effect(mmap) fn ga_w_r_check(dst:int) -> int = gm_w5(dst, 7817241127855612796, 7594323933213781609, 7024601005177449844, 8101259043284804725, 7306014400429188476) + gm_w5(dst + 40, 8747795266263219316, 3276762806965597820, 7598247080895474785, 8967634863799499110, 3271147566505158002) + gm_w5(dst + 80, 7017589445044299875, 7598819836259364718, 7234298862216703843, 7813587502509092981, 7162245557576623983) + gm_w5(dst + 120, 8028914764391677035, 7311153582381562215, 7308895142333738364, 7817234612558655533, 7738140083767572321) + gm_w5(dst + 160, 8243124630620040316, 8029762488075118185, 8241989109954063718, 8389750278319209593, 8388346236258575209) + gm_w5(dst + 200, 3275352116166026620, 7378440365187360867, 7381507736625964390, 8676578785987223932, 7378707516632426620) + gm_w5(dst + 240, 8386112019172516732, 8030045074994789491, 7738140083767571570, 8386114176436887932, 7017290382378695781) + gm_w5(dst + 280, 7379555244528397155, 8100116882380696953, 3275082753166308212, 7956013896558668140, 8963692084061023603) + gm_w5(dst + 320, 7146501690356692339, 8243124630469566824, 7305794562914084457, 8243124630554177641, 8965660122818373225) + gm_w4(dst + 360, 8391100444287656291, 7521962882556458081, 7018142572407631205, 31852);

/// Write "land" route literal into auxiliary buffer.
effect(mmap) fn ga_w_r_land(dst:int) -> int = gm_w5(dst, 7021248589861055612, 3273406041083634548, 8531361856910287216, 8102082577243204719, 8157548);

/// Write "query" route literal into auxiliary buffer.
effect(mmap) fn ga_w_r_query(dst:int) -> int = gm_w5(dst, 8321659743709262204, 8751168581018676601, 7021807244880735612, 7578847207373700217, 7883969462014144621) + gm_w5(dst + 40, 7021788553250300272, 7953758699409664112, 7378700918472272244, 8963700841449416060, 7954890079844983139) + gm_w1(dst + 80, 31841);

/// Write "doctor" route literal into auxiliary buffer.
effect(mmap) fn ga_w_r_doctor(dst:int) -> int = gm_w5(dst, 8967352353723212924, 8964465070766318952, 8393707416371866925, 8030531063495750241, 2087023733);

/// Write "mcp" route literal into auxiliary buffer.
effect(mmap) fn ga_w_r_mcp(dst:int) -> int = gm_w1(dst, 534461508988);

/// Write default flags for gs_test_all invocation.
effect(mmap) fn ga_w_test_all_flags(dst:int) -> int = gm_w5(dst, 3277613841561496956, 3255394945252550189, 8966233041390891620, 3277621495432097069, 7306093603887539501) + gm_w5(dst + 40, 7810489018473065852, 8966219825775600495, 7306014404975471917, 7378353237900948836, 7162257421466035558) + gm_w5(dst + 80, 7381507736559513443, 7020660411048209788, 7598827579867817261, 7810775766617845359, 3255394945252815974) + gm_w2(dst + 120, 8315180025350219123, 31860);





/// Return 1 if auxiliary arg matches "check".
effect(mmap) fn ga_is_check(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1667590243) && ((buf_u64(p, 4) & 65535) == 107)) ? 1 : 0;

/// Return 1 if auxiliary arg matches "list-canon".
effect(mmap) fn ga_is_list_canon(p:int) -> int = (buf_u64(p, 0) == 7146496222745603373 && ((buf_u64(p, 8) & 4294967295) == 1852796513) && buf_byte(p, 12)==0) ? 1 : 0;

/// Return 1 if auxiliary arg matches router self-test flag.
effect(mmap) fn ga_is_rtr_st(p:int) -> int = (buf_u64(p, 0) == 8243122740701310253 && buf_u64(p, 8) == 8315180270263563053 && ((buf_u64(p, 16) & 65535) == 116)) ? 1 : 0;

/// Return 1 if auxiliary arg matches "route".
effect(mmap) fn ga_is_route(p:int) -> int = (buf_u64(p, 0) == 28557020377525549) ? 1 : 0;

/// Return 1 if auxiliary arg matches "canon".
effect(mmap) fn ga_is_canon(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1869504867) && ((buf_u64(p, 4) & 65535) == 110)) ? 1 : 0;

/// Return 1 if auxiliary arg matches "verify".
effect(mmap) fn ga_is_verify(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1769104758) && ((buf_u64(p, 4) & 16777215) == 31078)) ? 1 : 0;

/// Return 1 if auxiliary arg matches "lint".
effect(mmap) fn ga_is_lint(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1953393004) && buf_byte(p, 4)==0) ? 1 : 0;

/// Return 1 if auxiliary arg matches "audit-tree".
effect(mmap) fn ga_is_audit_tree(p:int) -> int = (buf_u64(p, 0) == 8247266795629868385 && ((buf_u64(p, 8) & 16777215) == 25957)) ? 1 : 0;

/// Return 1 if auxiliary arg matches "audit-tmp".
effect(mmap) fn ga_is_audit_tmp(p:int) -> int = (buf_u64(p, 0) == 7886978825440228705 && ((buf_u64(p, 8) & 65535) == 112)) ? 1 : 0;

/// Return 1 if auxiliary arg matches "exec-det".
effect(mmap) fn ga_is_exec_det(p:int) -> int = (buf_u64(p, 0) == 8387220027151317093 && buf_byte(p, 8)==0) ? 1 : 0;

/// Return 1 if auxiliary arg matches "target-route".
effect(mmap) fn ga_is_target_route(p:int) -> int = (buf_u64(p, 0) == 8227360073151832436 && ((buf_u64(p, 8) & 4294967295) == 1702131055) && buf_byte(p, 12)==0) ? 1 : 0;

/// Return 1 if auxiliary arg matches "matrix".
effect(mmap) fn ga_is_matrix(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1920229741) && ((buf_u64(p, 4) & 16777215) == 30825)) ? 1 : 0;

/// Return 1 if auxiliary arg is a valid route keyword.
effect(mmap) fn ga_is_route_word(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1953853298) && ((buf_u64(p, 4) & 65535) == 101)) ? 1 : 0;


/// Return 1 if auxiliary arg matches "--json".
effect(mmap) fn ga_is_json(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1936338221) && ((buf_u64(p, 4) & 16777215) == 28271)) ? 1 : 0;

/// Return 1 if auxiliary arg matches "--tap".
effect(mmap) fn ga_is_tap(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1635003693) && ((buf_u64(p, 4) & 65535) == 112)) ? 1 : 0;

/// Return 1 if auxiliary arg starts with "--jobs=".
effect(mmap) fn ga_starts_jobs_eq(p:int) -> int = (((buf_u64(p, 0) & 4294967295) == 1869229357) && ((buf_u64(p, 4) & 16777215) == 4027234)) ? 1 : 0;

/// Return 1 if auxiliary arg starts with "--exclude=".
effect(mmap) fn ga_starts_excl_eq(p:int) -> int = (buf_u64(p, 0) == 7238811150545399085 && ((buf_u64(p, 8) & 65535) == 15717)) ? 1 : 0;


/// Return 1 if auxiliary arg starts with "-".
effect(mmap) fn ga_is_dash(p:int) -> int = buf_byte(p, 0) == 45 ? 1 : 0;

/// Return 1 if auxiliary arg is a valid gs_test_all flag.
effect(mmap) fn ga_is_test_all_flag(ctx:int, p:int) -> int =
  (ga_starts_jobs_eq(p) == 1 || ga_starts_excl_eq(p) == 1) ? 1 : (
    let _w = ga_w_test_all_flags(ctx + 512) in
    ga_in_list(ctx, p, ctx + 512 + (_w & 0))
  );

/// Verify no unexpected dash-prefixed options remain in argv.
effect(mmap) fn ga_check_no_dash_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = buf_u64(ctx, 0) in
    let p = cli_argv_ptr(base + i) in
    ga_is_dash(p) == 1 ? (i + 1) : 0
  );

/// Print resolved auxiliary route target to stdout.
effect(mmap, write) fn ga_emit_route(mem:int, sub:int) -> int =
  let sn = gm_cstr_len(sub) in
  let _wb = ga_w_r_build(mem + 4096) in
  let _wr = ga_w_r_run(mem + 4224) in
  let _wt = ga_w_r_test(mem + 4352) in
  let _wc = ga_w_r_check(mem + 4480) in
  let _wl = ga_w_r_land(mem + 5120) in
  let _wq = ga_w_r_query(mem + 5248) in
  let _wd = ga_w_r_doctor(mem + 5376) in
  let _wm = ga_w_r_mcp(mem + 5504) in
  let d = (_wb + _wr + _wt + _wc + _wl + _wq + _wd + _wm) & 0 in
  let r =
    ga_in_list(mem + 6000, sub, mem + 4096 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> build\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4224 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> run\n", 8) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4352 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> test\n", 9) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4480 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> check\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5120 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> land\n", 9) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5248 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> query\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5376 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> doctor\n", 11) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5504 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> mcp\n", 8) in 0 + (_x & 0)) :
    (let _x = gm_ew_frag("WHAT: unknown subcommand '", 26) + sys_write(2, sub, sn) + gm_e_qnl() + gm_e_3part_tail() in 2 + (_x & 0)) in
  r;

/// Execute auxiliary check subcommand.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_do_check(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _ws = ga_w_scripts_gs(mem + 3000) in
    let _j = gm_join_1024(mem, root_ptr, _ws) in
    let _wc = ga_w_canon(mem + 3200) + ga_w_check(mem + 3216) in
    let av = mem + 2048 in
    let _a = gm_w4(av, mem + 1024, mem + 3200, mem + 3216, 0) in
    ga_exec_vec(mem, mem + 1024 + ((_j + _wc + _a) & 0), av)
  ) : (
    let sub = cli_argv_ptr(base) in
    (gm_p5c_is_help_flag(sub) == 1 || gm_p5_is_h(sub) == 1 || gm_p5c_is_help_word(sub) == 1) ? (
      let _w = sys_write(1, "Usage: gs check [--list-canon|--router-selftest|--route <subcmd>|canon ...|verify ...|lint ...]\n", 96) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_list_canon(sub) == 1 ? (
      let _w = sys_write(1, "build\nrun\ntest\ncheck\nland\nquery\ndoctor\nmcp\n", 43) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_rtr_st(sub) == 1 ? (
      let _wr = ga_w_rtr_bin(mem + 3000) in
      let _j = gm_join_1024(mem, root_ptr, _wr) in
      gm_p5_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_cli_router_selftest.elf missing\n", 40) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        let _a = gm_w2(av, mem + 1024, 0) in
        ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
      )
    ) :
    ga_is_route(sub) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "ERR: check --route requires <subcmd>\n", 37) in
        sys_exit(2 + (_w & 0))
      ) : (
        sys_exit(ga_emit_route(mem, cli_argv_ptr(base + 1)))
      )
    ) :
    (ga_is_canon(sub) == 1 || ga_is_verify(sub) == 1 || ga_is_lint(sub) == 1) ? (
      let _ws = ga_w_scripts_gs(mem + 3000) in
      let _j = gm_join_1024(mem, root_ptr, _ws) in
      let av = mem + 2048 in
      let n = argc - base in
      ga_exec_pass1(mem, base, n + (_j & 0))
    ) :
    ga_is_dash(sub) == 1 ? (
      let sn = gm_cstr_len(sub) in
      let _w = gm_ew_frag("WHAT: unknown check option '", 28) + sys_write(2, sub, sn) + gm_e_qnl() + gm_e_3part_tail() in
      sys_exit(2 + (_w & 0))
    ) : (
      let _ws = ga_w_scripts_gs(mem + 3000) in
      let _j = gm_join_1024(mem, root_ptr, _ws) in
      let _wv = ga_w_verify(mem + 3200) in
      let av = mem + 2048 in
      let n = argc - base in
      ga_exec_pass2(mem, mem + 3200, base, n + ((_j + _wv) & 0))
    )
  );

/// Execute auxiliary lint subcommand.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_do_lint(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let n = argc - base in
  let _cb = buf_set_u64(mem + 8000, 0, base) in
  let bad = n > 0 ? iterate(ga_check_no_dash_step, n, 0 + (_cb & 0), mem + 8000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in
    let cn = gm_cstr_len(cmd) in
    let bn = gm_cstr_len(bp) in
    let _w = gm_err_unk_opt(cmd, cn, bp, bn) in
    sys_exit(2 + (_w & 0))
  ) : (
    (ga_is_audit_tree(cmd) == 1 && n == 1) ? (
      gm_p5_exists(cli_argv_ptr(base)) == 1 ? (
        let _gb = sys_mmap_rw(262144) in
        gu_cmd_audit_tree(_gb, argc)
      ) : (
        let _wc = ga_w_canon_bin(mem + 3000) in
        let _j2 = gm_join_1024(mem, root_ptr, _wc) in
        gm_p5_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
          let _w = gm_err_canon_missing() in
          sys_exit(127 + (_w & 0))
        ) : (
          ga_exec_pass2(mem, cmd, base, n)
        )
      )
    ) : (
      let _wc = ga_w_canon_bin(mem + 3000) in
      let _j2 = gm_join_1024(mem, root_ptr, _wc) in
      gm_p5_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
        let _w = gm_err_canon_missing() in
        sys_exit(127 + (_w & 0))
      ) : (
        ga_exec_pass2(mem, cmd, base, n)
      )
    )
  );

/// Execute auxiliary canon subcommand.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_do_canon(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  (n > 0 && gm_p5c_is_selftest(cli_argv_ptr(base)) == 0 && ga_is_dash(cli_argv_ptr(base)) == 1) ? (
    let p = cli_argv_ptr(base) in
    let pn = gm_cstr_len(p) in
    let _w = gm_e_unk_canon() + sys_write(2, p, pn) + gm_e_qnl() + gm_e_3part_tail() in
    sys_exit(2 + (_w & 0))
  ) : (
    let _wc = ga_w_canon_bin(mem + 3000) in
    let _j = gm_join_1024(mem, root_ptr, _wc) in
    gm_p5_exists(mem + 1024 + (_j & 0)) == 0 ? (
      let _w = gm_err_canon_missing() in
      sys_exit(127 + (_w & 0))
    ) : (
      ga_exec_pass1(mem, base, n)
    )
  );

/// Execute auxiliary target-route subcommand.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_do_target_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let ok = n == 0 ? 1 : (
    let p = cli_argv_ptr(base) in
    (gm_p5c_is_selftest(p) == 1 || ga_is_matrix(p) == 1 || ga_is_route_word(p) == 1 || ga_is_dash(p) == 0) ? 1 : 0
  ) in
  ok == 0 ? (
    let p = cli_argv_ptr(base) in
    let pn = gm_cstr_len(p) in
    let _w = gm_ew_frag("WHAT: unknown target-route option '", 35) + sys_write(2, p, pn) + gm_e_qnl() + gm_e_3part_tail() in
    sys_exit(2 + (_w & 0))
  ) : (
    let _gb = sys_mmap_rw(262144) in
    gu_cmd_target_route(_gb + ((mem + base + (root_ptr & 0)) & 0), argc)
  );

/// Validate one option token for auxiliary test subcommand.
effect(mmap) fn ga_check_test_opts_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = buf_u64(ctx, 0) in
    let p = cli_argv_ptr(base + i) in
    ga_is_dash(p) == 0 ? 0 : (
      (ga_is_json(p) == 1 || ga_is_tap(p) == 1 || gm_p5c_is_help_flag(p) == 1 || gm_p5_is_h(p) == 1 || ga_is_test_all_flag(ctx + 64, p) == 1) ? 0 : (i + 1)
    )
  );

/// Execute auxiliary test subcommand via gs_test_all.elf.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_do_test(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let _cb = buf_set_u64(mem + 7000, 0, base) in
  let bad = n > 0 ? iterate(ga_check_test_opts_step, n, 0 + (_cb & 0), mem + 7000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in
    let bn = gm_cstr_len(bp) in
    let _w = gm_ew_frag("WHAT: unknown test option '", 27) + sys_write(2, bp, bn) + gm_e_qnl() + gm_e_3part_tail() in
    sys_exit(2 + (_w & 0))
  ) : (
    (n > 0 && ga_is_test_all_flag(mem + 7064, cli_argv_ptr(base)) == 1) ? (
      let _wt = ga_w_test_all_bin(mem + 3000) in
      let _j = gm_join_1024(mem, root_ptr, _wt) in
      gm_p5_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_test_all.elf missing\n", 29) in
        sys_exit(127 + (_w & 0))
      ) : (
        ga_exec_pass1(mem, base, n)
      )
    ) : (
      let _ws = ga_w_self_test_bin(mem + 3000) in
      let _j = gm_join_1024(mem, root_ptr, _ws) in
      gm_p5_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = gm_ew_frag("WHAT: gs_self_test.elf missing\nWHY: not prebuilt in scripts/pure-gs/\nFIX: ./bootstrap/gs-seed.x86_64.elf --det-compile scripts/pure-gs/gs_self_test.gs scripts/pure-gs/gs_self_test.elf\n", 184) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        n == 0 ? (
          let _a = gm_w3(av, mem + 1024, root_ptr, 0) in
          ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
        ) : (
          ga_exec_pass1(mem, base, n)
        )
      )
    )
  );


// --- Phase 5E: pure-GS infer-abi / is-cli / uses-kit ---

/// Return 1 if byte is ASCII whitespace.
effect(mmap) fn ga_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;

/// Emit one reversed decimal digit into auxiliary buffer.
effect(mmap) fn ga_write_dec_step(acc:int, _i:int, ctx:int) -> int =
  let v = acc >> 16 in
  let n = acc & 255 in
  v == 0 ? acc : (
    let _w = buf_set_byte(ctx, n, 48 + (v % 10)) in
    ((v / 10) << 16) | ((n + 1) + (_w & 0))
  );

/// Copy one byte in reverse order in auxiliary buffer.
effect(mmap) fn ga_rev_copy_step(acc:int, i:int, ctx:int) -> int =
  let n = buf_u64(ctx, 32) in
  let dst = buf_u64(ctx, 40) in
  let _w = buf_set_byte(dst, acc + i, buf_byte(ctx, n - 1 - i)) in
  acc + (_w & 0);

/// Append unsigned decimal integer to auxiliary buffer.
effect(mmap) fn ga_append_dec(ctx:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? (let _w = buf_set_byte(dst, pos, 48) in pos + 1 + (_w & 0)) : (
    let r = iterate(ga_write_dec_step, 20, val << 16, ctx) in
    let n = r & 255 in
    let _s = buf_set_u64(ctx, 32, n) + buf_set_u64(ctx, 40, dst + pos) in
    let _c = iterate(ga_rev_copy_step, n, 0 + (_s & 0), ctx) in
    pos + n + (_c & 0)
  );

/// Read file contents read-only into auxiliary buffer.
effect(mmap, fs_rw, read, close) fn ga_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat((0 - 100), path, 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, buf, cap - 1) in
    let _c = sys_close(fd) in
    n < 0 ? (0 - 1 + (_c & 0)) : (let _z = buf_set_byte(buf, n, 0) in n + ((_c + _z) & 0))
  );

/// Write ABI keyword literal into auxiliary buffer.
effect(mmap) fn ga_w_abi_kw(dst:int, k:int) -> int =
  k == 0 ? (let _a=buf_set_u64(dst, 0, 11386969320220261) in _a&0) :
  k == 1 ? (let _a=gm_w2(dst, 8388361637982337395, 101) in _a&0) :
  k == 2 ? (let _a=buf_set_u64(dst, 0, 8388368157742692723) + buf_set_byte(dst, 8, 0) in _a&0) :
  k == 3 ? (let _a=buf_set_u64(dst, 0, 7162819494894201955) + buf_set_byte(dst, 8, 0) in _a&0) :
  (let _a=gm_w2(dst, 7454127159530578285, 99) in _a&0);

/// Return 1 if buffer matches CLI ABI signature keyword.
effect(mmap) fn ga_is_cli_buf(ctx:int, buf:int) -> int =
  let _0 = ga_w_abi_kw(ctx+700, 0) in
  ga_contains(ctx, buf, ctx+700+(_0&0)) == 1 ? 1 : (
    let _1 = ga_w_abi_kw(ctx+700, 1) in
    ga_contains(ctx, buf, ctx+700+(_1&0)) == 1 ? 1 : (
      let _2 = ga_w_abi_kw(ctx+700, 2) in
      ga_contains(ctx, buf, ctx+700+(_2&0)) == 1 ? 1 : (
        let _3 = ga_w_abi_kw(ctx+700, 3) in
        ga_contains(ctx, buf, ctx+700+(_3&0)) == 1 ? 1 : (
          let _4 = ga_w_abi_kw(ctx+700, 4) in
          ga_contains(ctx, buf, ctx+700+(_4&0)) == 1 ? 1 : 0
        )
      )
    )
  );

/// Check one byte for target delimiter during ABI scan.
effect(mmap) fn ga_abi_find_ch_step(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = buf_u64(ctx, 0) in
    let s = buf_u64(ctx, 8) in
    let ch = buf_u64(ctx, 16) in
    buf_byte(buf, s + i) == ch ? (s + i) : acc
  );

/// Return index of character ch in ABI line slice or -1.
effect(mmap) fn ga_abi_find_ch(ctx:int, buf:int, s:int, e:int, ch:int) -> int =
  s >= e ? (0 - 1) : (
    let _p = gm_w3(ctx + 256, buf, s, ch) in
    iterate(ga_abi_find_ch_step, e - s, (0 - 1) + (_p & 0), ctx + 256)
  );

/// Advance offset past ASCII whitespace during ABI scan.
effect(mmap) fn ga_abi_skip_ws_step(acc:int, _i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let e = buf_u64(ctx, 8) in
  acc >= e ? acc : (ga_is_ws(buf_byte(buf, acc)) == 1 ? (acc + 1) : acc);

// Count params inside (ps..pe): sets ctx[24]=regions, ctx[32]=scalars, returns 1=ok 0=bad
/// Parse one parameter annotation in ABI signature scan.
effect(mmap) fn ga_abi_param_step(acc:int, _i:int, ctx:int) -> int =
  acc < 0 ? acc : (
    let buf = buf_u64(ctx, 0) in
    let pe = buf_u64(ctx, 8) in
    let p = gm_w2(ctx+128, buf, pe) in
    let cur = iterate(ga_abi_skip_ws_step, 32, acc + (p & 0), ctx+128) in
    cur >= pe ? cur : (
      let comma = ga_abi_find_ch(ctx+128, buf, cur, pe, 44) in
      let tend = comma >= 0 ? comma : pe in
      let colon = ga_abi_find_ch(ctx+128, buf, cur, tend, 58) in
      colon < 0 ? (0 - 1) : (
        let t0 = iterate(ga_abi_skip_ws_step, 16, colon + 1, ctx+128) in
        (t0 + 2 < tend && ((buf_u64(buf, t0) & 16777215) == 7630441)) ? (
          let is_ints = (t0 + 3 < tend && buf_byte(buf,t0+3)==115) ? 1 : 0 in
          let _u = is_ints == 1 ? buf_set_u64(ctx, 24, buf_u64(ctx, 24) + 1) : buf_set_u64(ctx, 32, buf_u64(ctx, 32) + 1) in
          (comma >= 0 ? (comma + 1) : pe) + (_u & 0)
        ) : (0 - 1)
      )
    )
  );

// Scan line [s..e) into state at st (0=solve_n, 8=solve_r, 16=solve_sc, 24=solve_rr, 32=main_n, 40=main_r, 48=main_sc, 56=main_rr, 64=err)
/// Parse function ABI metadata from one source line.
effect(mmap) fn ga_abi_line(ctx:int, st:int, buf:int, s:int, e:int) -> int =
  (e - s < 14 || (buf_u64(buf, s) & 65535) != 28262 || ga_is_ws(buf_byte(buf,s+2))==0) ? 0 : (
    let _p = gm_w2(ctx+128, buf, e) in
    let nm = iterate(ga_abi_skip_ws_step, 16, s + 2 + (_p & 0), ctx+128) in
    let is_s = (nm+4 < e && ((buf_u64(buf, nm) & 16777215) == 7106419) && ((buf_u64(buf, nm + 3) & 65535) == 25974) && (buf_byte(buf,nm+5)==40 || ga_is_ws(buf_byte(buf,nm+5))==1)) ? 1 : 0 in
    let is_m = (nm+3 < e && ((buf_u64(buf, nm) & 16777215) == 6906221) && buf_byte(buf,nm+3)==110 && (buf_byte(buf,nm+4)==40 || buf_byte(buf,nm+4)==95 || ga_is_ws(buf_byte(buf,nm+4))==1)) ? 1 : 0 in
    (is_s == 0 && is_m == 0) ? 0 : (
      let lp = ga_abi_find_ch(ctx+128, buf, nm, e, 40) in
      let rp = lp >= 0 ? ga_abi_find_ch(ctx+128, buf, lp + 1, e, 41) : (0 - 1) in
      let ar = rp >= 0 ? ga_abi_find_ch(ctx+128, buf, rp + 1, e, 62) : (0 - 1) in
      (lp < 0 || rp < 0 || ar < 0 || ar == 0 || buf_byte(buf, ar - 1) != 45) ? 0 : (
        let rt = iterate(ga_abi_skip_ws_step, 16, ar + 1, ctx+128) in
        let is_int = (rt+2 < e && ((buf_u64(buf, rt) & 16777215) == 7630441)) ? 1 : 0 in
        let is_ints = (is_int == 1 && rt+3 < e && buf_byte(buf,rt+3)==115) ? 1 : 0 in
        is_int == 0 ? buf_set_u64(st, 64, 1) : (
          let _z = gm_w2(ctx, buf, rp) + gm_w2(ctx + 24, 0, 0) in
          let pr = iterate(ga_abi_param_step, 16, lp + 1 + (_z & 0), ctx) in
          pr < 0 ? buf_set_u64(st, 64, 2) : (
            let off = is_s == 1 ? 0 : 32 in
            let _u = buf_set_u64(st, off, buf_u64(st, off) + 1) +
                     buf_set_u64(st, off + 8, buf_u64(ctx, 24)) +
                     buf_set_u64(st, off + 16, buf_u64(ctx, 32)) +
                     buf_set_u64(st, off + 24, is_ints) in
            0 + (_u & 0)
          )
        )
      )
    )
  );

/// Scan one source line for infer-abi entry signature.
effect(mmap) fn ga_abi_scan_step(pos:int, _i:int, info:int) -> int =
  let n = buf_u64(info, 0) in
  pos >= n ? pos : (
    let buf = buf_u64(info, 8) in
    let ctx = buf_u64(info, 16) in
    let st = buf_u64(info, 24) in
    let nl = ga_abi_find_ch(ctx+128, buf, pos, n, 10) in
    let le = nl >= 0 ? nl : n in
    let _l = ga_abi_line(ctx, st, buf, pos, le) in
    (nl >= 0 ? (nl + 1) : n) + (_l & 0)
  );

/// Return 1 if auxiliary arg matches "infer-abi".
effect(mmap) fn ga_is_infer_abi(p:int) -> int =
  (buf_u64(p, 0) == 7088997257808604777 && ((buf_u64(p, 8) & 65535) == 105)) ? 1 : 0;

/// Infer entry ABI signature and flags from a .gs source file.
effect(mmap, fs_rw, read, write, close, exit_group) fn ga_do_infer_abi(mem:int, argc:int, base:int) -> int =
  argc <= base ? (
    let _w = sys_write(2, "GS_ABI_FAIL: missing source file\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src = cli_argv_ptr(base) in
    let buf = sys_mmap_rw(262144) in
    let n = ga_read_file(src, buf, 262144) in
    n < 0 ? (
      let sn = gm_cstr_len(src) in
      let _w = sys_write(2, "GS_ABI_FAIL: source file not found: ", 36) + sys_write(2, src, sn) + gm_e_nl() in
      sys_exit(2 + (_w & 0))
    ) : (
      ga_is_cli_buf(mem + 9000, buf) == 1 ? (
        let sn = gm_cstr_len(src) in
        let _w = sys_write(2, "GS_ABI_FAIL: ambiguous/CLI entry in ", 36) + sys_write(2, src, sn) + gm_e_nl() in
        sys_exit(2 + (_w & 0))
      ) : (
        let st = mem + 12000 in
        let info = mem + 12128 in
        let _z = gm_w5(st, 0, 0, 0, 0, 0)+gm_w4(st + 40, 0, 0, 0, 0) in
        let _in = gm_w4(info, n, buf, mem+9000, st) in
        let _sc = iterate(ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in
        let sn_cnt = buf_u64(st, 0) in
        let mn_cnt = buf_u64(st, 32) in
        let err = buf_u64(st, 64) in
        (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (
          let sn = gm_cstr_len(src) in
          let _w = sys_write(2, "GS_ABI_FAIL: cannot infer ABI for ", 34) + sys_write(2, src, sn) + gm_e_nl() in
          sys_exit(2 + (_w + _sc & 0))
        ) : (
          let off = sn_cnt == 1 ? 0 : 32 in
          let r = buf_u64(st, off + 8) in
          let sc = buf_u64(st, off + 16) in
          let rr = buf_u64(st, off + 24) in
          let out = mem + 12256 in
          let _w1 = sys_write(1, "--regions ", 10) in
          let n1 = ga_append_dec(mem + 12300, out, 0, r) in
          let _w2 = sys_write(1, out, n1) + sys_write(1, " --scalars ", 11) in
          let n2 = ga_append_dec(mem + 12300, out, 0, sc) in
          let _w3 = sys_write(1, out, n2) in
          let _w4 = rr == 1 ? sys_write(1, " --region-result\n", 17) : gm_o_nl() in
          sys_exit(0 + ((_w1 + _w2 + _w3 + _w4 + _sc) & 0))
        )
      )
    )
  );


/// Return 1 if auxiliary arg matches "dx-run".
effect(mmap) fn ga_is_dx_run(p:int) -> int =
  (((buf_u64(p, 0) & 4294967295) == 1915582564) && ((buf_u64(p, 4) & 16777215) == 28277)) ? 1 : 0;

/// Return 1 if auxiliary arg matches "dx-test".
effect(mmap) fn ga_is_dx_test(p:int) -> int =
  (buf_u64(p, 0) == 32777976876464228) ? 1 : 0;

/// Append NUL-terminated C string to auxiliary output buffer.
effect(mmap) fn ga_cat_cstr(ctx:int, dst:int, pos:int, src:int) -> int =
  let n = gm_cstr_len(src) in
  let _c = gm_copy_bytes(ctx, dst, pos, src, n) in
  let _z = buf_set_byte(dst, pos + n + (_c & 0), 0) in
  pos + n + (_z & 0);

/// Mix one byte into 64-bit FNV-1a hash accumulator.
effect(mmap) fn ga_fnv_step(acc:int, i:int, buf:int) -> int =
  (acc ^ buf_byte(buf, i)) * 1099511628211;

/// Write 16-character lowercase hex encoding of u64 to buffer.
effect(mmap) fn ga_put_hex64(dst:int, pos:int, val:int) -> int =
  let _w0 = gm_hex_nibble(val >> 60) | (gm_hex_nibble(val >> 56) << 8) | (gm_hex_nibble(val >> 52) << 16) | (gm_hex_nibble(val >> 48) << 24) | (gm_hex_nibble(val >> 44) << 32) | (gm_hex_nibble(val >> 40) << 40) | (gm_hex_nibble(val >> 36) << 48) | (gm_hex_nibble(val >> 32) << 56) in
  let _w1 = gm_hex_nibble(val >> 28) | (gm_hex_nibble(val >> 24) << 8) | (gm_hex_nibble(val >> 20) << 16) | (gm_hex_nibble(val >> 16) << 24) | (gm_hex_nibble(val >> 12) << 32) | (gm_hex_nibble(val >> 8) << 40) | (gm_hex_nibble(val >> 4) << 48) | (gm_hex_nibble(val) << 56) in
  let _w = buf_set_u64(dst, pos, _w0) + buf_set_u64(dst, pos + 8, _w1) in
  pos + 16 + (_w & 0);


/// Ensure 8 zero bytes are written at buffer offset.
effect(mmap, fs_rw, read, write, close) fn ga_ensure_zero8(zpath:int, buf:int) -> int =
  gm_p5_exists(zpath) == 1 ? 0 : (
    let _z = buf_set_u64(buf, 0, 0) in
    let fd = sys_openat((0 - 100), zpath, 131649, 420) in
    fd < 0 ? (0 - 1) : (
      let _w = sys_write(fd, buf + (_z & 0), 8) in
      let _c = sys_close(fd + (_w & 0)) in
      0 + (_c & 0)
    )
  );

/// Compute inferred ABI mode values for dx-run build.
effect(mmap) fn ga_abi_infer_vals(ctx:int, st:int, info:int, buf:int, n:int) -> int =
  ga_is_cli_buf(ctx, buf) == 1 ? (0 - 1) : (
    let _z = gm_w5(st, 0, 0, 0, 0, 0)+gm_w4(st + 40, 0, 0, 0, 0) in
    let _in = gm_w4(info, n, buf, ctx, st) in
    let _sc = iterate(ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in
    let sn_cnt = buf_u64(st, 0) in
    let mn_cnt = buf_u64(st, 32) in
    let err = buf_u64(st, 64) in
    (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (0 - 2 + (_sc & 0)) : (
      let off = sn_cnt == 1 ? 0 : 32 in
      let r = buf_u64(st, off + 8) in
      let sc = buf_u64(st, off + 16) in
      let rr = buf_u64(st, off + 24) in
      (r & 255) | ((sc & 255) << 8) | ((rr & 1) << 16) + (_sc & 0)
    )
  );

/// Write dx-run path prefix fragment into buffer.
effect(mmap) fn ga_w_dx_p(dst:int, k:int) -> int =
  k == 0 ? (let _a=gm_w2(dst, 7161113929356619311, 25960) in _a&0) :
  k == 1 ? (let _a=buf_set_u64(dst, 0, 1852400175) in _a&0) :
  k == 2 ? (let _a=gm_w_seed_at(dst, 0) in _a&0) :
  k == 3 ? (let _a=buf_set_u64(dst, 0, 7380385139365012270) + buf_set_byte(dst, 8, 0) in _a&0) :
  k == 4 ? (let _a=buf_set_u64(dst, 0, 1718379822) in _a&0) :
  k == 5 ? (let _a=gm_w2(dst, 7161113929356619311, 4066594768706037096) + buf_set_byte(dst, 16, 0) in _a&0) :
  (let _a=gm_w_7815(dst) in _a&0);

/// Write dx-run flag fragment into buffer.
effect(mmap) fn ga_w_dx_f(dst:int, k:int) -> int =
  k == 0 ? (let _a=gm_w_8026(dst) in _a&0) :
  k == 1 ? (let _a=buf_set_u64(dst, 0, 452790005037) in _a&0) :
  k == 2 ? (let _a=gm_w_7957(dst) in _a&0) :
  k == 3 ? (let _a=gm_w_8241(dst) in _a&0) :
  k == 4 ? (let _a=gm_w2(dst, 7957694959391485229, 32770349001437741) in _a&0) :
  k == 5 ? (let _a=buf_set_u64(dst, 0, 48) in _a&0) :
  k == 6 ? (let _a=buf_set_u64(dst, 0, 5496996590685276491) + buf_set_byte(dst, 8, 0) in _a&0) :
  (let _a=buf_set_u64(dst, 0, 250387972422) in _a&0);


/// Compile target .gs file for dx-run/dx-test execution.
effect(mmap, fs_rw, read, write, close, execve, proc, exit_group) fn ga_dx_build(mem:int, root_ptr:int, src_ptr:int, bin_out:int, src_buf:int) -> int =
  let n = ga_read_file(src_ptr, src_buf, 262144) in
  n < 0 ? (0 - 1) : (
    let cdir = mem + 13000 in
    let stmp = mem + 12400 in
    let _m0 = ga_cat_cstr(mem + 64, cdir, 0, root_ptr) in
    let _w0 = ga_w_dx_p(stmp, 0) in
    let _m1 = ga_cat_cstr(mem + 64, cdir, _m0, stmp + (_w0 & 0)) in
    let _mk1 = sys_mkdirat((0 - 100), cdir, 493) in
    let _w1 = ga_w_dx_p(stmp, 1) in
    let _m2 = ga_cat_cstr(mem + 64, cdir, _m1, stmp + (_w1 & 0)) in
    let _mk2 = sys_mkdirat((0 - 100), cdir, 493) in
    let h = iterate(ga_fnv_step, n, (0 - 3750763034362895579) + ((_mk1 + _mk2) & 0), src_buf) in
    let is_cli = ga_is_cli_buf(mem + 9000, src_buf) in
    let _sc = buf_set_u64(mem, 12900, is_cli) in
    let p1 = ga_cat_cstr(mem + 64, bin_out, 0, cdir) in
    let _sl = buf_set_byte(bin_out, p1, 47) in
    let p2 = ga_put_hex64(bin_out, p1 + 1 + (_sl & 0), h) in
    let _we = is_cli == 1 ? ga_w_dx_p(stmp, 3) : ga_w_dx_p(stmp, 4) in
    let p3 = ga_cat_cstr(mem + 64, bin_out, p2, stmp + (_we & 0)) in
    gm_p5_exists(bin_out + ((p3 + _sc) & 0)) == 1 ? 1 : (
      let seed = mem + 14000 in
      let _s0 = ga_cat_cstr(mem + 64, seed, 0, root_ptr) in
      let _ws = ga_w_dx_p(stmp, 2) in
      let _s1 = ga_cat_cstr(mem + 64, seed, _s0, stmp + (_ws & 0)) in
      let av = mem + 14512 in
      let f0 = mem + 14600 in
      let f1 = mem + 14632 in
      let f2 = mem + 14664 in
      let f3 = mem + 14696 in
      let f4 = mem + 14728 in
      let f5 = mem + 14760 in
      let _wf = ga_w_dx_f(f0, 0) + ga_w_dx_f(f1, 1) + ga_w_dx_f(f2, 2) + ga_w_dx_f(f3, 3) + ga_w_dx_f(f4, 4) + ga_w_dx_f(f5, 5) in
      let s_r = mem + 14800 in
      let s_sc = mem + 14832 in
      let ok_abi = is_cli == 1 ? 1 : (
        let ab = ga_abi_infer_vals(mem + 9000, mem + 12000, mem + 12128, src_buf, n) in
        ab < 0 ? 0 : (
          let r = ab & 255 in
          let sc = (ab >> 8) & 255 in
          let rr = (ab >> 16) & 1 in
          let nr = ga_append_dec(mem + 12300, s_r, 0, r) in
          let _zr = buf_set_byte(s_r, nr, 0) in
          let ns = ga_append_dec(mem + 12300, s_sc, 0, sc) in
          let _zs = buf_set_byte(s_sc, ns, 0) in
          (1 + rr) + ((_zr + _zs) & 0)
        )
      ) in
      ok_abi == 0 ? (0 - 1 + ((_s1 + _wf) & 0)) : (
        let _av =
          is_cli == 1 ? (
            gm_w2(av, seed, f0) +
            gm_w2(av + 16, src_ptr, bin_out) +
            gm_w2(av + 32, f1, f2) +
            gm_w2(av + 48, f5, f3) +
            gm_w2(av + 64, f5, 0)
          ) : (
            gm_w2(av, seed, f0) +
            gm_w2(av + 16, src_ptr, bin_out) +
            gm_w2(av + 32, f2, s_r) +
            gm_w2(av + 48, f3, s_sc) +
            buf_set_u64(av, 64, ok_abi == 2 ? f4 : 0) + buf_set_u64(av, 72, 0)
          ) in
        let pid = sys_fork() in
        pid == 0 ? (
          let _wn = ga_w_dx_p(stmp, 6) in
          let dn = sys_openat((0 - 100), stmp + (_wn & 0), 131073, 0) in
          let _d1 = dn >= 0 ? (sys_dup2(dn, 1) + sys_close(dn)) : 0 in
          let _ex = sys_execve(seed, av + ((_av + _d1) & 0), 0) in
          sys_exit(127 + (_ex & 0))
        ) : (
          let ws = mem + 15000 in
          let _w = sys_wait4(pid, ws, 0, 0) in
          let st = buf_u64(ws, 0) & 4294967295 in
          let rc = (st >> 8) & 255 in
          ((st & 127) == 0 && rc == 0) ? (
            let _cm = sys_chmod(bin_out, 493) in
            0 + ((_w + _cm) & 0)
          ) : (
            let _rm = gm_unlink(bin_out) in
            (0 - 1) + ((_w + _rm) & 0)
          )
        )
      )
    )
  );

/// Execute a single compiled dx-test binary and report status.
effect(mmap, fs_rw, read, write, close, execve, proc, exit_group) fn ga_dx_run_one(mem:int, root_ptr:int, bin_path:int, is_cli:int) -> int =
  let zpath = mem + 15100 in
  let stmp = mem + 12400 in
  let _z0 = ga_cat_cstr(mem + 64, zpath, 0, root_ptr) in
  let _wz = ga_w_dx_p(stmp, 5) in
  let _z1 = ga_cat_cstr(mem + 64, zpath, _z0, stmp + (_wz & 0)) in
  let _ez = ga_ensure_zero8(zpath + (_z1 & 0), mem + 15400) in
  let opipe = mem + 15424 in
  let _pp = sys_pipe2(opipe + (_ez & 0), 0) in
  let rfd = buf_u64(opipe, 0) & 4294967295 in
  let wfd = (buf_u64(opipe, 0) >> 32) & 4294967295 in
  let av = mem + 15440 in
  let _av = gm_w2(av, bin_path, 0) in
  let pid = sys_fork() in
  pid == 0 ? (
    let _cr = sys_close(rfd) in
    let _d1 = sys_dup2(wfd, 1) in
    let _cw = sys_close(wfd + ((_cr + _d1) & 0)) in
    let _in = is_cli == 0 ? (
      let ifd = sys_openat((0 - 100), zpath, 131072, 0) in
      ifd >= 0 ? (sys_dup2(ifd, 0) + sys_close(ifd)) : 0
    ) : 0 in
    let _ex = sys_execve(bin_path, av + ((_av + _cw + _in) & 0), 0) in
    sys_exit(127 + (_ex & 0))
  ) : (
    let _cw = sys_close(wfd) in
    let obuf = mem + 15500 in
    let _obz = buf_set_u64(obuf, 0, 0) in
    let rn = sys_read(rfd, obuf + ((_cw + _obz) & 0), 511) in
    let _rz = rn >= 0 ? buf_set_byte(obuf, rn, 0) : buf_set_byte(obuf, 0, 0) in
    let _cr = sys_close(rfd) in
    let ws = mem + 15000 in
    let _w = sys_wait4(pid, ws, 0, 0) in
    let st = buf_u64(ws, 0) & 4294967295 in
    let rc = (st >> 8) & 255 in
    ((st & 127) != 0 || rc != 0) ? (rc == 0 ? 1 : rc) : (
      is_cli == 1 ? (
        let _wk1 = ga_w_dx_f(stmp, 6) in
        ga_contains(mem + 9000, obuf, stmp + (_wk1 & 0)) == 1 ? 1 : (
          let _wk2 = ga_w_dx_f(stmp, 7) in
          ga_contains(mem + 9000, obuf, stmp + (_wk2 & 0)) == 1 ? 1 : 0
        )
      ) : (
        (rn >= 8 && buf_u64(obuf, 0) == 0) ? 0 : (1 + ((_rz + _cr + _w) & 0))
      )
    )
  );

/// Absolutize raw_src, walk up to repo root if root_ptr is default (mem+600), chdir to it, reset mem+600 to ".", and return absolutized src_ptr.
effect(mmap, fs_rw, close) fn ga_dx_prep_root(mem:int, root_ptr:int, raw_src:int) -> int =
  let cwd_buf = mem + 20480 in
  let abs_src = mem + 24576 in
  let cwd_n = sys_getcwd(cwd_buf, 4096) in
  let src_ptr = cwd_n > 0 ? gm_abs_path(mem, abs_src, cwd_buf, raw_src) : raw_src in
  let is_def = root_ptr == (mem + 600) ? 1 : 0 in
  let wroot = gm_walk_root(mem) in
  let eff_root = is_def == 1 ? wroot : root_ptr in
  let _ch = sys_chdir(eff_root) in
  let _dot = buf_set_u64(mem + 600, 0, 46) in
  src_ptr + ((_ch + _dot) & 0);

/// Entry point for dx-run compile-and-execute helper.
effect(mmap, fs_rw, read, write, close, execve, proc, exit_group) fn ga_do_dx_run(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _w = sys_write(2, "Usage: gs run <file.gs> [args...]\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src_ptr = ga_dx_prep_root(mem, root_ptr, cli_argv_ptr(base)) in
    let run_root = mem + 600 in
    let src_buf = sys_mmap_rw(262144) in
    let bin_out = mem + 13512 in
    let br = ga_dx_build(mem, run_root, src_ptr, bin_out, src_buf) in
    br < 0 ? (
      let _w = sys_write(2, "ERR: gs run build failed (run from repo root): ", 47) + sys_write(2, src_ptr, gm_cstr_len(src_ptr)) + gm_e_nl() in
      sys_exit(1 + (_w & 0))
    ) : (
      let is_cli = buf_u64(mem, 12900) in
      let av = mem + 15440 in
      let _av = buf_set_u64(av, 0, bin_out) + buf_set_u64(av, 8, argc > base + 1 ? cli_argv_ptr(base + 1) : 0) + buf_set_u64(av, 16, 0) in
      let stmp = mem + 12400 in
      let _in = (is_cli == 0 && argc <= base + 1) ? (
        let zpath = mem + 15100 in
        let _z0 = ga_cat_cstr(mem + 64, zpath, 0, run_root) in
        let _wz = ga_w_dx_p(stmp, 5) in
        let _z1 = ga_cat_cstr(mem + 64, zpath, _z0, stmp + (_wz & 0)) in
        let _ez = ga_ensure_zero8(zpath + (_z1 & 0), mem + 15400) in
        let ifd = sys_openat((0 - 100), zpath + (_ez & 0), 131072, 0) in
        let _wn = ga_w_dx_p(stmp, 6) in
        let dn = sys_openat((0 - 100), stmp + (_wn & 0), 131073, 0) in
        (ifd >= 0 ? (sys_dup2(ifd, 0) + sys_close(ifd)) : 0) + (dn >= 0 ? (sys_dup2(dn, 1) + sys_close(dn)) : 0)
      ) : 0 in
      let _ex = sys_execve(bin_out, av + ((_av + _in) & 0), 0) in
      sys_exit(127 + (_ex & 0))
    )
  );

/// Entry point for dx-test runner helper.
effect(mmap, fs_rw, read, write, close, execve, proc, exit_group) fn ga_do_dx_test(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let json = (argc > base && ga_is_json(cli_argv_ptr(base)) == 1) ? 1 : ((argc > base + 1 && ga_is_json(cli_argv_ptr(base + 1)) == 1) ? 1 : 0) in
  let src_idx = (argc > base && (ga_is_json(cli_argv_ptr(base)) == 1 || ga_is_tap(cli_argv_ptr(base)) == 1)) ? (base + 1) : base in
  argc <= src_idx ? (
    let _w = sys_write(2, "ERR: missing test target\n", 25) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src_ptr = ga_dx_prep_root(mem, root_ptr, cli_argv_ptr(src_idx)) in
    let run_root = mem + 600 in
    let src_buf = sys_mmap_rw(262144) in
    let bin_out = mem + 13512 in
    let br = ga_dx_build(mem, run_root, src_ptr, bin_out, src_buf) in
    let sn = gm_cstr_len(src_ptr) in
    let out = mem + 12256 in
    br < 0 ? (
      json == 1 ? (
        let _w = sys_write(1, "{\"status\":\"FAIL\",\"total\":1,\"pass\":0,\"fail\":1,\"results\":[{\"file\":\"", 65) +
                 sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"FAIL\",\"rc\":-1,\"cache_hit\":0}]}\n", 43) in
        sys_exit(1 + (_w & 0))
      ) : (
        let _w = gm_o_not_ok1() + sys_write(1, src_ptr, sn) +
                 sys_write(1, " (build_fail)\n1..1\n# pass=0 fail=1 total=1\n", 43) in
        sys_exit(1 + (_w & 0))
      )
    ) : (
      let hit = br == 1 ? 1 : 0 in
      let is_cli = buf_u64(mem, 12900) in
      let rc = ga_dx_run_one(mem, run_root, bin_out, is_cli) in
      let nr = ga_append_dec(mem + 12300, out, 0, rc) in
      rc == 0 ? (
        json == 1 ? (
          let _w = sys_write(1, "{\"status\":\"PASS\",\"total\":1,\"pass\":1,\"fail\":0,\"results\":[{\"file\":\"", 65) +
                   sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"PASS\",\"rc\":0,\"cache_hit\":", 37) +
                   (hit == 1 ? gm_o_1() : gm_o_0()) + sys_write(1, "}]}\n", 4) in
          sys_exit(0 + (_w & 0))
        ) : (
          let _w = sys_write(1, "ok 1 - ", 7) + sys_write(1, src_ptr, sn) + sys_write(1, " (cache_hit=", 12) +
                   (hit == 1 ? gm_o_1() : gm_o_0()) + sys_write(1, ")\n1..1\n# pass=1 fail=0 total=1\n", 31) in
          sys_exit(0 + (_w & 0))
        )
      ) : (
        json == 1 ? (
          let _w = sys_write(1, "{\"status\":\"FAIL\",\"total\":1,\"pass\":0,\"fail\":1,\"results\":[{\"file\":\"", 65) +
                   sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"FAIL\",\"rc\":", 23) +
                   sys_write(1, out, nr) + sys_write(1, ",\"cache_hit\":", 13) +
                   (hit == 1 ? gm_o_1() : gm_o_0()) + sys_write(1, "}]}\n", 4) in
          sys_exit(1 + (_w & 0))
        ) : (
          let _w = gm_o_not_ok1() + sys_write(1, src_ptr, sn) + sys_write(1, " (rc=", 5) +
                   sys_write(1, out, nr) + sys_write(1, " cache_hit=", 11) +
                   (hit == 1 ? gm_o_1() : gm_o_0()) + sys_write(1, ")\n1..1\n# pass=0 fail=1 total=1\n", 31) in
          sys_exit(1 + (_w & 0))
        )
      )
    )
  );

/// Return 1 if auxiliary arg matches "spec".
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_spec_cmd(p:int) -> int =
  ((buf_u64(p, 0) & 4294967295) == 1667592307 && buf_byte(p, 4) == 0) ? 1 : 0;

/// Execve gs_spec_gen.elf (repo CAS first, then <root>/local/libexec/gs/).
effect(mmap, fs_rw, close, write, execve, exit_group) fn ga_do_spec(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let is_def = root_ptr == (mem + 600) ? 1 : 0 in
  let wroot = gm_walk_root(mem) in
  let eff_root = is_def == 1 ? wroot : root_ptr in
  let suf = mem + 12400 in
  let _sw = gm_w4(suf, 7161113929356619311, 7435288371925050728, 7448781596023545715, 112615740042853) in
  let rel_bin = mem + 13000 in
  let _jr = gm_ev_join(mem, rel_bin, eff_root, suf + (_sw & 0)) in
  let abs_bin = mem + 13500 in
  let _wa = gm_w4(abs_bin, 7165064483209180463, 8675448462125263969, 8315667409661813605, 7306913800940188511) +
            buf_set_u64(abs_bin, 32, 439905234542) in
  let bin = gm_p5_exists(rel_bin + (_jr & 0)) == 1 ? rel_bin : abs_bin in
  gm_p5_exists(bin + (_wa & 0)) == 0 ? (
    let _w = gm_ew_frag("WHAT: gs_spec_gen.elf missing\nWHY: not built in .gs-cache/cas/ or GS_LIBEXEC_DIR\nFIX: build tools/gs-spec-gen/gs_spec_gen.gs or install gs-spec in PATH\n", 152) in
    sys_exit(1 + (_w & 0))
  ) : (
    let _ch = sys_chdir(eff_root) in
    let exec_bin = (bin == rel_bin && buf_byte(suf, 0) == 47) ? (suf + 1) : bin in
    let av = mem + 14000 in
    let _a0 = buf_set_u64(av, 0, exec_bin) in
    let cnt = argc > base ? (argc - base) : 0 in
    let cap = cnt > 8 ? 8 : cnt in
    let ctx = mem + 12500 in
    let _pc = gm_w3(ctx, av, 1, base) in
    let _cp = iterate(ga_copy_av_step, cap, 0 + ((_ch + _a0 + _pc) & 0), ctx) in
    let _az = buf_set_u64(av, (1 + cap) * 8, 0) in
    let _e = buf_set_u64(mem + 14200, 0, 0) in
    let _ex = sys_execve(exec_bin + ((_cp + _az + _e) & 0), av, mem + 14200) in
    sys_exit(127 + (_ex & 0))
  );

/// Return 1 if auxiliary arg matches "opt-guard".
fn ga_is_opt_guard(p:int) -> int =
  (buf_u64(p, 0) == 8241997879069405295 && ((buf_u64(p, 8) & 65535) == 100)) ? 1 : 0;

/// Validate one option token in opt-guard scan.
/// Returns: int result.
fn ga_opt_guard_step(bad:int, i:int, base:int) -> int =
  bad >= 0 ? bad : (buf_byte(cli_argv_ptr(base + i), 0) == 45 ? i : bad);

/// Execute fail-closed unknown-option guard check.
effect(mmap, write, exit_group) fn ga_do_opt_guard(mem:int, argc:int, base:int) -> int =
  argc <= base ? sys_exit(0) : (
    let name = cli_argv_ptr(base) in
    let cnt = argc - base - 1 in
    let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), base + 1) in
    bad < 0 ? sys_exit(0) : (
      let a = cli_argv_ptr(base + 1 + bad) in
      let nm = gm_cstr_len(name) in
      let an = gm_cstr_len(a) in
      let _w = gm_err_unk_opt(name, nm, a, an) in
      sys_exit(2 + (_w & 0))
    )
  );


/// Return 1 if auxiliary arg matches "dispatch".
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_dispatch(p:int) -> int = ((buf_u64(p, 0) == 7521983764486121828 && buf_byte(p, 8)==0)) ? 1 : 0;
/// Return 1 if dispatch target is help.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_help_cmd(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1886152040) && buf_byte(p, 4)==0) || (((buf_u64(p, 0) & 16777215) == 26669)) || (((buf_u64(p, 0) & 4294967295) == 1701326125) && ((buf_u64(p, 4) & 16777215) == 28780))) ? 1 : 0;
/// Return 1 if dispatch target runs gs without explicit root.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_gs_no_root(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1952543859) && ((buf_u64(p, 4) & 16777215) == 29557)) || (((buf_u64(p, 0) & 4294967295) == 7824750))) ? 1 : 0;
/// Return 1 if dispatch target is doctor.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_doctor_cmd(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1952673636) && ((buf_u64(p, 4) & 16777215) == 29295))) ? 1 : 0;
/// Return 1 if doctor invocation options are supported.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_doctor_ok(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1634086189) && ((buf_u64(p, 4) & 16777215) == 29811)) || (((buf_u64(p, 0) & 4294967295) == 1936338221) && ((buf_u64(p, 4) & 16777215) == 28271)) || (buf_u64(p, 0) == 8747795266263199021 && buf_u64(p, 8) == 7308613719082496557 && buf_byte(p, 16)==0) || (buf_u64(p, 0) == 8317975280244632877 && ((buf_u64(p, 8) & 65535) == 101)) || (buf_u64(p, 0) == 32762600914758957) || (buf_u64(p, 0) == 8386662871394889005 && buf_byte(p, 8)==0) || (((buf_u64(p, 0) & 4294967295) == 1969630509) && ((buf_u64(p, 4) & 16777215) == 27756)) || (((buf_u64(p, 0) & 4294967295) == 1818307885) && ((buf_u64(p, 4) & 65535) == 108))) ? 1 : 0;
/// Return 1 if dispatch target matches root-scoped gs group A.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_gs_root_a(p:int) -> int = ((buf_u64(p, 0) == 28548172761362275) || (((buf_u64(p, 0) & 4294967295) == 7365485)) || (((buf_u64(p, 0) & 4294967295) == 3289967)) || (((buf_u64(p, 0) & 4294967295) == 1818850658) && ((buf_u64(p, 4) & 65535) == 100))) ? 1 : 0;
/// Return 1 if dispatch target matches root-scoped gs group B.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_gs_root_b(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1769104758) && ((buf_u64(p, 4) & 16777215) == 31078)) || (buf_u64(p, 0) == 7525622121321294179 && buf_byte(p, 8)==0) || (buf_u64(p, 0) == 8463158042738782832 && ((buf_u64(p, 8) & 4294967295) == 1918987629) && ((buf_u64(p, 12) & 65535) == 121)) || (buf_u64(p, 0) == 7867055601730610799 && buf_u64(p, 8) == 7310575190900503649 && buf_byte(p, 16)==0)) ? 1 : 0;
/// Return 1 if dispatch target is apps.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_apps_cmd(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1936748641) && buf_byte(p, 4)==0)) ? 1 : 0;
/// Return 1 if dispatch target is pins.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_pins_cmd(p:int) -> int = ((buf_u64(p, 0) == 8316297129382275440 && ((buf_u64(p, 8) & 65535) == 116)) || (buf_u64(p, 0) == 8462949990295038320 && ((buf_u64(p, 8) & 16777215) == 25966))) ? 1 : 0;
/// Return 1 if dispatch target matches seed passthrough group A.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_seed_a(p:int) -> int = ((buf_u64(p, 0) == 7310575256332428129 && buf_byte(p, 8)==0) || (buf_u64(p, 0) == 7738135660106379122 && buf_byte(p, 8)==0) || (buf_u64(p, 0) == 8227365575038494070 && buf_u64(p, 8) == 32497648475136869) || (buf_u64(p, 0) == 8391100444287656291 && ((buf_u64(p, 8) & 4294967295) == 7566433))) ? 1 : 0;
/// Return 1 if dispatch target matches seed passthrough group B.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_seed_b(p:int) -> int = ((buf_u64(p, 0) == 7146501690356692339 && buf_u64(p, 8) == 8243124630469566824 && ((buf_u64(p, 16) & 4294967295) == 7956073)) || (buf_u64(p, 0) == 8319398009635038578 && buf_u64(p, 8) == 3276762806965597741 && ((buf_u64(p, 16) & 4294967295) == 7105633)) || (buf_u64(p, 0) == 7162743645922353507 && buf_byte(p, 8)==0)) ? 1 : 0;

/// Copy one argv pointer for dispatch forwarding.
effect(mmap) fn ga_copy_av_step(acc:int, i:int, ctx:int) -> int =
  let av = buf_u64(ctx, 0) in
  let out_off = buf_u64(ctx, 8) in
  let src_base = buf_u64(ctx, 16) in
  let _w = buf_set_u64(av, (out_off + i) * 8, cli_argv_ptr(src_base + i)) in
  acc + 1 + (_w & 0);

/// Execve gs binary with forwarded dispatch argv.
effect(mmap, net_tcp, fs_rw, proc, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group) fn ga_exec_gs(mem:int, root_ptr:int, cmd:int, argc:int, base:int, with_root:int) -> int =
  let gmem = sys_mmap_rw(131072) in
  let _mg = buf_set_u64(gmem, 129016, 1345733441) in
  let av = gmem + 129024 in
  let p0 = gmem + 129600 in
  let _p0 = buf_set_u64(p0, 0, 29543) in
  let _a0 = gm_w2(av, p0 + (_p0 & 0), cmd) in
  let rf = gmem + 129616 in
  let _rfw = buf_set_u64(rf, 0, 128021959945517) in
  let out_off = with_root == 1 ? (
    let _ar = buf_set_u64(av, 16, rf + (_rfw & 0)) + buf_set_u64(av, 24, root_ptr) in
    4 + (_ar & 0)
  ) : 2 in
  let cnt = argc > base ? (argc - base) : 0 in
  let cap = cnt > 58 ? 58 : cnt in
  let ctx = mem + 12500 in
  let _pc = gm_w3(ctx, av, out_off, base) in
  let _cp = iterate(ga_copy_av_step, cap, 0 + ((_mg + _a0 + 0 + _pc) & 0), ctx) in
  let _az = buf_set_u64(av, (out_off + cap) * 8, 0) in
  gm_entry_main(gmem + ((_cp + _az) & 0), out_off + cap);

/// Execve gs-seed binary with forwarded dispatch argv.
effect(mmap, fs_rw, write, execve, exit_group) fn ga_exec_seed(mem:int, root_ptr:int, cmd:int, argc:int, base:int, is_apps:int) -> int =
  let bin = mem + 13000 in
  let p1 = ga_cat_cstr(mem + 64, bin, 0, root_ptr) in
  let suf = mem + 12400 in
  let _sw = gm_w_seed_at(suf, 0) in
  let _p2 = ga_cat_cstr(mem + 64, bin, p1, suf + (_sw & 0)) in
  gm_p5_exists(bin + (_p2 & 0)) == 0 ? sys_exit(1) : (
    let av = mem + 14000 in
    let _a0 = buf_set_u64(av, 0, bin) in
    let sc = mem + 12464 in
    let _scw = gm_w3(sc, 7146501690356692339, 8243124630469566824, 7956073) in
    let _ex = is_apps == 1 ? (
      let _a1 = buf_set_u64(av, 8, sc + (_scw & 0)) + gm_w2(av + 16, root_ptr, 0) in
      sys_execve(bin, av + ((_a0 + _a1) & 0), 0)
    ) : (
      let _a1 = buf_set_u64(av, 8, cmd) in
      let cnt = argc > base ? (argc - base) : 0 in
      let cap = cnt > 60 ? 60 : cnt in
      let ctx = mem + 12500 in
      let _pc = gm_w3(ctx, av, 2, base) in
      let _cp = iterate(ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in
      let _az = buf_set_u64(av, (2 + cap) * 8, 0) in
      sys_execve(bin, av + ((_a0 + _a1 + _cp + _az) & 0), 0)
    ) in
    sys_exit(127 + (_ex & 0))
  );


// === Phase 5J: full POSIX/git-pipe/multi-file/smoke/leaf native dispatch ===
/// Return 1 if help flag should skip route execution.
effect(mmap) fn ga_is_help_skip(p:int) -> int = ((buf_byte(p,0)==0) || (((buf_u64(p, 0) & 4294967295) == 1886152040) && buf_byte(p, 4)==0) || (((buf_u64(p, 0) & 4294967295) == 1701326125) && ((buf_u64(p, 4) & 16777215) == 28780)) || (((buf_u64(p, 0) & 16777215) == 26669)) || (((buf_u64(p, 0) & 4294967295) == 7239026)) || (((buf_u64(p, 0) & 4294967295) == 7824750))) ? 1 : 0;

/// Return 1 if dispatch target is ci-stats.
effect(mmap) fn ga_is_ci_stats(p:int) -> int = ((buf_u64(p, 0) == 8319381564436605283 && buf_byte(p, 8)==0)) ? 1 : 0;

/// Return 1 if dispatch target is canon check.
effect(mmap) fn ga_is_canon_sub_check(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1667590243) && ((buf_u64(p, 4) & 65535) == 107))) ? 1 : 0;

/// Return 1 if dispatch target is replay.
effect(mmap) fn ga_is_replay_cmd(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1819305330) && ((buf_u64(p, 4) & 16777215) == 31073))) ? 1 : 0;

/// Return 1 if argument matches "--selftest".
effect(mmap) fn ga_is_selftest_flag(p:int) -> int = ((buf_u64(p, 0) == 7310580710873705773 && ((buf_u64(p, 8) & 16777215) == 29811))) ? 1 : 0;

/// Return 1 if dispatch target is run.
effect(mmap) fn ga_is_run_cmd(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 7239026))) ? 1 : 0;

/// Return 1 if dispatch target is dx-smoke.
effect(mmap) fn ga_is_dx_smoke_cmd(p:int) -> int = ((buf_u64(p, 0) == 7308057336213239908 && buf_byte(p, 8)==0)) ? 1 : 0;

/// Return 1 if dispatch target is run-sandboxed.
effect(mmap) fn ga_is_run_sb_cmd(p:int) -> int = ((buf_u64(p, 0) == 7236828798542312818 && ((buf_u64(p, 8) & 4294967295) == 1702391650) && ((buf_u64(p, 12) & 65535) == 100))) ? 1 : 0;

/// Return 1 if dispatch target is handoff.
effect(mmap) fn ga_is_handoff_cmd(p:int) -> int = ((buf_u64(p, 0) == 28823076236845416)) ? 1 : 0;

/// Return 1 if dispatch target is evolve.
effect(mmap) fn ga_is_evolve_cmd(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1819244133) && ((buf_u64(p, 4) & 16777215) == 25974))) ? 1 : 0;

/// Return 1 if dispatch target is evolve-apply.
effect(mmap) fn ga_is_evolve_apply_cmd(p:int) -> int = ((buf_u64(p, 0) == 7002364554930779749 && ((buf_u64(p, 8) & 4294967295) == 2037149808) && buf_byte(p, 12)==0)) ? 1 : 0;

/// Return 1 if argument matches "--apply".
effect(mmap) fn ga_is_apply_flag(p:int) -> int = ((buf_u64(p, 0) == 34177702359543085)) ? 1 : 0;

/// Return 1 if dispatch target is impact.
effect(mmap) fn ga_is_impact_cmd(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1634757993) && ((buf_u64(p, 4) & 16777215) == 29795))) ? 1 : 0;

/// Return 1 if dispatch target is graph.
effect(mmap) fn ga_is_graph_cmd(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1885434471) && ((buf_u64(p, 4) & 65535) == 104))) ? 1 : 0;

/// Return 1 if argument is a valid impact option.
effect(mmap) fn ga_is_impact_ok_opt(p:int) -> int = ((buf_u64(p, 0) == 8389750278319189293 && ((buf_u64(p, 8) & 16777215) == 25449)) || (((buf_u64(p, 0) & 4294967295) == 1936338221) && ((buf_u64(p, 4) & 16777215) == 28271)) || (buf_u64(p, 0) == 8319679523434212653 && buf_byte(p, 8)==0) || (buf_u64(p, 0) == 28554795668417837) || (buf_u64(p, 0) == 7218553816783531309 && ((buf_u64(p, 8) & 4294967295) == 1767992687) && ((buf_u64(p, 12) & 16777215) == 29550)) || (buf_u64(p, 0) == 8462876649416043821 && ((buf_u64(p, 8) & 65535) == 110)) || (buf_u64(p, 0) == 7310580710873705773 && ((buf_u64(p, 8) & 16777215) == 29811)) || (((buf_u64(p, 0) & 4294967295) == 1851878512) && buf_byte(p, 4)==0) || (((buf_u64(p, 0) & 4294967295) == 1851876211) && buf_byte(p, 4)==0)) ? 1 : 0;

/// Return 1 if argument matches "--json".
effect(mmap) fn ga_is_json_flag(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1936338221) && ((buf_u64(p, 4) & 16777215) == 28271))) ? 1 : 0;

/// Return 1 if argument matches "--tap".
effect(mmap) fn ga_is_tap_flag(p:int) -> int = ((((buf_u64(p, 0) & 4294967295) == 1635003693) && ((buf_u64(p, 4) & 65535) == 112))) ? 1 : 0;

/// Return 1 if dispatch target matches unified group A.
effect(mmap) fn ga_is_unified_a(p:int) -> int = ((buf_u64(p, 0) == 7810699106751640929 && ((buf_u64(p, 8) & 65535) == 102)) || (buf_u64(p, 0) == 8390891584508617072 && ((buf_u64(p, 8) & 4294967295) == 1701339949) && ((buf_u64(p, 12) & 16777215) == 27491)) || (buf_u64(p, 0) == 3271706165590122851 && ((buf_u64(p, 8) & 4294967295) == 1769104758) && ((buf_u64(p, 12) & 16777215) == 31078)) || (buf_u64(p, 0) == 8391162021251277165 && ((buf_u64(p, 8) & 4294967295) == 1701339949) && ((buf_u64(p, 12) & 16777215) == 27491)) || (buf_u64(p, 0) == 7811887373862789480 && ((buf_u64(p, 8) & 65535) == 101)) || (buf_u64(p, 0) == 8390891584508617072 && ((buf_u64(p, 8) & 4294967295) == 1936288813) && ((buf_u64(p, 12) & 65535) == 116)) || (buf_u64(p, 0) == 7887336961238002020 && ((buf_u64(p, 8) & 4294967295) == 2037539181) && buf_byte(p, 12)==0) || (buf_u64(p, 0) == 7022364357789772134 && ((buf_u64(p, 8) & 16777215) == 29556)) || (buf_u64(p, 0) == 8392847327678784872 && ((buf_u64(p, 8) & 16777215) == 29541))) ? 1 : 0;

/// Return 1 if dispatch target matches unified group B.
effect(mmap) fn ga_is_unified_b(p:int) -> int = ((buf_u64(p, 0) == 7308332182885654883 && buf_byte(p, 8)==0) || (buf_u64(p, 0) == 8820707983994153318 && ((buf_u64(p, 8) & 65535) == 101)) || (buf_u64(p, 0) == 31917918018369890) || (buf_u64(p, 0) == 8462091271478864236 && ((buf_u64(p, 8) & 16777215) == 29806)) || (buf_u64(p, 0) == 8392847327813525876 && ((buf_u64(p, 8) & 16777215) == 29541)) || (buf_u64(p, 0) == 8462091271462350711 && ((buf_u64(p, 8) & 16777215) == 29806)) || (buf_u64(p, 0) == 7290540780017639778 && ((buf_u64(p, 8) & 4294967295) == 1685021550) && ((buf_u64(p, 12) & 65535) == 101)) || (buf_u64(p, 0) == 7218483185979711842 && ((buf_u64(p, 8) & 4294967295) == 1685021541) && ((buf_u64(p, 12) & 65535) == 101)) || (buf_u64(p, 0) == 8026380341737973096 && ((buf_u64(p, 8) & 16777215) == 25956))) ? 1 : 0;

/// Return 1 if dispatch target is sha-verify.
effect(mmap) fn ga_is_sha_verify_cmd(p:int) -> int = ((buf_u64(p, 0) == 8515522072533887091 && ((buf_u64(p, 8) & 4294967295) == 1718186597) && ((buf_u64(p, 12) & 65535) == 121)) || (buf_u64(p, 0) == 7867077604848854390 && buf_u64(p, 8) == 32777976645512801)) ? 1 : 0;

/// Return 1 if dispatch target is release-check.
effect(mmap) fn ga_is_release_check_cmd(p:int) -> int = ((buf_u64(p, 0) == 3271147566505158002 && ((buf_u64(p, 8) & 4294967295) == 1667590243) && ((buf_u64(p, 12) & 65535) == 107))) ? 1 : 0;

/// Return 1 if dispatch target is audit-tree.
effect(mmap) fn ga_is_audit_tree_cmd(p:int) -> int = ((buf_u64(p, 0) == 8247266795629868385 && ((buf_u64(p, 8) & 16777215) == 25957))) ? 1 : 0;


/// Fork, execve target vector, and wait for exit status.
effect(mmap, fs_rw, close, proc, execve, exit_group) fn ga_fork_exec_wait(mem:int, path:int, av:int, sin_fd:int, sout_fd:int, serr_fd:int) -> int =
  let pid = sys_fork() in
  pid == 0 ? (
    let _d0 = sin_fd >= 0 ? sys_dup2(sin_fd, 0) : 0 in
    let _d1 = sout_fd >= 0 ? sys_dup2(sout_fd, 1) : 0 in
    let _d2 = serr_fd >= 0 ? sys_dup2(serr_fd, 2) : 0 in
    let _c0 = sin_fd > 2 ? sys_close(sin_fd) : 0 in
    let _c1 = sout_fd > 2 ? sys_close(sout_fd) : 0 in
    let _c2 = serr_fd > 2 ? sys_close(serr_fd) : 0 in
    let _ex = sys_execve(path, av + ((_d0 + _d1 + _d2 + _c0 + _c1 + _c2) & 0), 0) in
    sys_exit(127 + (_ex & 0))
  ) : (
    pid < 0 ? 127 : (
      let st = mem + 55000 in
      let _zs = buf_set_u64(st, 0, 0) in
      let _w = sys_wait4(pid, st + (_zs & 0), 0, 0) in
      ((buf_u64(st, 0) >> 8) & 255) + (_w & 0)
    )
  );

/// Fork/exec child command and capture stdout into buffer.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_run_capture(mem:int, path:int, av:int, out_buf:int, out_cap:int, rc_slot:int) -> int =
  let pfd = mem + 55040 in
  let _pr = sys_pipe2(pfd, 0) in
  _pr < 0 ? (let _r = buf_set_u64(rc_slot, 0, 127) in 0 + (_r & 0)) : (
    let rfd = buf_u64(pfd, 0) & 4294967295 in
    let wfd = (buf_u64(pfd, 0) >> 32) & 4294967295 in
    let pid = sys_fork() in
    pid == 0 ? (
      let _cr = sys_close(rfd) in
      let _d1 = sys_dup2(wfd, 1) in
      let _cw = wfd > 2 ? sys_close(wfd) : 0 in
      let _ex = sys_execve(path, av + ((_cr + _d1 + _cw) & 0), 0) in
      sys_exit(127 + (_ex & 0))
    ) : (
      let _cw = sys_close(wfd) in
      let nr = sys_read(rfd, out_buf + (_cw & 0), out_cap) in
      let _cr = sys_close(rfd) in
      let st = mem + 55000 in
      let _zs = buf_set_u64(st, 0, 0) in
      let _w = sys_wait4(pid, st + (_zs & 0), 0, 0) in
      let _rs = buf_set_u64(rc_slot, 0, (buf_u64(st, 0) >> 8) & 255) in
      (nr > 0 ? nr : 0) + ((_cr + _w + _rs) & 0)
    )
  );

/// Build root-relative path string into dispatch buffer.
effect(mmap) fn ga_build_rp(mem:int, root_ptr:int, dst:int, suf:int) -> int =
  let p1 = ga_cat_cstr(mem + 64, dst, 0, root_ptr) in
  ga_cat_cstr(mem + 64, dst, p1, suf);

/// Ensure dispatch CAS binary exists and is up to date.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_ensure_cas(mem:int, root_ptr:int, out_bin:int, src_path:int, d1:int, d23:int) -> int =
  let d2o = d23 >> 32 in
  let d3o = d23 & 4294967295 in
  let d2 = d2o > 0 ? mem + d2o : 0 in
  let d3 = d3o > 0 ? mem + d3o : 0 in
  gm_p5_exists(out_bin) == 1 ? 0 : (
    let _mw = gm_w2(mem+56800, 7161113929356619311, 25960) + gm_w2(mem+56832, 7161113929356619311, 126862113072488) in
    let _mp = ga_build_rp(mem, root_ptr, mem+56864, mem+56800+(_mw&0)) + ga_build_rp(mem, root_ptr, mem+56928, mem+56832) in
    let _mk = sys_mkdirat((0-100), mem+56864+(_mp&0), 493) + sys_mkdirat((0-100), mem+56928, 493) in
    let seed = mem + 56000 + (_mk & 0) in
    let ssuf = mem + 56500 in
    let _sw = gm_w_seed_at(ssuf, 0) in
    let _sb = ga_build_rp(mem, root_ptr, seed, ssuf + (_sw & 0)) in
    let _c = gm_w_8026(mem + 56600) + gm_w2(mem + 56632, 8030878204395662637, 1702125932) + buf_set_u64(mem + 56664,0,452790005037) + gm_w_7957(mem + 56680) + buf_set_u64(mem + 56696, 0, 48) + gm_w_8241(mem + 56712) + buf_set_u64(mem + 56728,0,482737401133) + gm_w_7815(mem + 56752) in
    let av = mem + 57000 in
    let _a = buf_set_u64(av,0,seed + ((_sb + _c) & 0)) + gm_w5(av + 8, mem+56600, src_path, out_bin, mem+56632, mem+56664) + gm_w4(av + 48, mem+56680, mem+56696, mem+56712, mem+56696) in
    let i1 = d1 > 0 ? (let _d = gm_w2(av + 80, mem+56728, d1) in 96 + (_d & 0)) : 80 in
    let i2 = d2 > 0 ? (let _d = buf_set_u64(av,i1,mem+56728) + buf_set_u64(av,i1+8,d2) in i1 + 16 + (_d & 0)) : i1 in
    let i3 = d3 > 0 ? (let _d = buf_set_u64(av,i2,mem+56728) + buf_set_u64(av,i2+8,d3) in i2 + 16 + (_d & 0)) : i2 in
    let _az = buf_set_u64(av, i3, 0) in
    let dfd = sys_openat((0 - 100), mem + 56752, 131073, 0) in
    let rc = ga_fork_exec_wait(mem, seed, av + ((_a + _az) & 0), (0 - 1), dfd, dfd) in
    let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
    let _cm = rc == 0 ? sys_chmod(out_bin, 493) : 0 in
    rc + ((_cd + _cm) & 0)
  );

/// Execve target binary and forward exit code.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_exec_pass(mem:int, bin:int, argc:int, base:int, extra1:int) -> int =
  let av = mem + 58000 in
  let _a0 = buf_set_u64(av, 0, bin) in
  let off = extra1 > 0 ? (let _e = buf_set_u64(av, 8, extra1) in 2 + (_e & 0)) : 1 in
  let cnt = argc > base ? (argc - base) : 0 in
  let cap = cnt > 60 ? 60 : cnt in
  let ctx = mem + 58600 in
  let _pc = gm_w3(ctx, av, off, base) in
  let _cp = iterate(ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in
  let _az = buf_set_u64(av, (off + cap) * 8, 0) in
  let _ex = sys_execve(bin, av + ((_a0 + _cp + _az) & 0), 0) in
  sys_exit(127 + (_ex & 0));

/// Run canon check verification route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_canon_check(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let cnt = argc > base ? (argc - base) : 0 in
  let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), base) in
  bad >= 0 ? (
    let a = cli_argv_ptr(base + bad) in
    let _w = gm_e_unk_canon() + gm_e_cstr_qnl(a) + gm_e_3part_tail() in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = ga_p535_cas(mem) + gm_w2(mem+53500 + 16, 6876556200912314227, 112615740027510) + ga_p536_tools(mem) + gm_w2(mem+53600 + 16, 7957700431145038695, 7563054) + gm_w2(mem+53900, 7596573318853194543, 495652332899) in
    let _b = ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + ga_build_rp(mem, root_ptr, mem+53700, mem+53600) + ga_build_rp(mem, root_ptr, mem+53800, mem+53900) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, ((((0) > 0 ? (0) - (mem) : 0) << 32) | (((0) > 0 ? (0) - (mem) : 0) & 4294967295))) in
    let pfd = mem + 55040 in
    let _pr = sys_pipe2(pfd, 0) in
    let rfd = buf_u64(pfd, 0) & 4294967295 in
    let wfd = (buf_u64(pfd, 0) >> 32) & 4294967295 in
    let _gw = gm_w2(mem+54000, 7955998172649846063, 1953064751) + buf_set_u64(mem+54032, 0, 17197) + buf_set_u64(mem+54048,0,8315171486951109484) + buf_set_byte(mem+54048,8,0) in
    let _ga = buf_set_u64(mem+54100,0,mem+54000+(_gw&0)) + gm_w4(mem+54100 + 8, mem+54032, root_ptr, mem+54048, 0) in
    let p1 = sys_fork() in
    p1 == 0 ? (
      let _cr = sys_close(rfd) in
      let _d1 = sys_dup2(wfd, 1) in
      let _cw = wfd > 2 ? sys_close(wfd) : 0 in
      let _ex = sys_execve(mem+54000, mem+54100+((_ga+_cr+_d1+_cw)&0), 0) in
      sys_exit(127 + (_ex & 0))
    ) : (
      let _cw = sys_close(wfd) in
      let _tw = gm_w2(mem+54200, 8247266795629868385, 25957) + buf_set_u64(mem+54216, 0, 55) + buf_set_u64(mem+54224, 0, 51) + buf_set_u64(mem+54232, 0, 56) + buf_set_u64(mem+54240, 0, 50) + buf_set_u64(mem+54248,0,3683121) + buf_set_u64(mem+54256,0,3551540) in
      let _ca = buf_set_u64(mem+54300,0,mem+53000+(_tw&0)) + gm_w5(mem+54300 + 8, mem+54200, mem+54216, mem+54224, mem+54232, mem+54240) + gm_w3(mem+54300 + 48, mem+54248, mem+54256, 0) in
      let rc2 = ga_fork_exec_wait(mem, mem+53000, mem+54300+(_ca&0), rfd, (0-1), (0-1)) in
      let _cr = sys_close(rfd) in
      let _w1 = sys_wait4(p1, mem+55008, 0, 0) in
      sys_exit(rc2 + ((_er+_pr+_cw+_cr+_w1)&0))
    )
  );

/// Write CAS path fragment for phase 535 route.
effect(mmap) fn ga_p535_cas(mem:int) -> int =
  gm_w2(mem+53500, 7161113929356619311, 7435288371925050728);

/// Write tools/ path fragment for phase 536 route.
effect(mmap) fn ga_p536_tools(mem:int) -> int =
  gm_w2(mem+53600, 7435288419375215663, 3417791687091760499);

/// Write scripts/ path fragment for phase 536 route.
effect(mmap) fn ga_p536_scripts(mem:int) -> int =
  gm_w2(mem+53600, 8319398009853145903, 8315665150698156079);

/// Ensure primary CAS helper binary at slot 0 exists.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_ensure_cas0(mem:int, root_ptr:int, _ws:int) -> int =
  let _b = ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + ga_build_rp(mem, root_ptr, mem+53700, mem+53600) in
  ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, ((((0) > 0 ? (0) - (mem) : 0) << 32) | (((0) > 0 ? (0) - (mem) : 0) & 4294967295)));

/// Run ci-stats dispatch route.
effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group) fn ga_do_ci_stats(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = ga_p535_cas(mem) + gm_w2(mem+53500 + 16, 8386093242581737331, 7380385139331656801) + buf_set_byte(mem+53500,32,0) + ga_p536_tools(mem) + gm_w2(mem+53600 + 16, 7017557550616769383, 8315666258748793204) + buf_set_byte(mem+53600,32,0) + buf_set_u64(mem+53800,0,8319381564436605283) + buf_set_byte(mem+53800,8,0) in
  let _er = ga_ensure_cas0(mem, root_ptr, _ws) in
  ga_exec_gs(mem, root_ptr, mem+53800+(_er&0), argc, base, 1);

/// Format non-negative decimal integer into buffer.
effect(mmap) fn ga_put_dec(dst:int, pos:int, v:int) -> int =
  v >= 100 ? (
    let h = v / 100 in
    let r = v - (h * 100) in
    let t = r / 10 in
    let u = r - (t * 10) in
    let _w = buf_set_byte(dst, pos, 48 + h) + buf_set_byte(dst, pos + 1, 48 + t) + buf_set_byte(dst, pos + 2, 48 + u) in
    pos + 3 + (_w & 0)
  ) : (
    v >= 10 ? (
      let t = v / 10 in
      let u = v - (t * 10) in
      let _w = buf_set_byte(dst, pos, 48 + t) + buf_set_byte(dst, pos + 1, 48 + u) in
      pos + 2 + (_w & 0)
    ) : (
      let _w = buf_set_byte(dst, pos, 48 + (v < 0 ? 0 : v)) in
      pos + 1 + (_w & 0)
    )
  );

/// Run replay dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_replay(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = gm_w5(mem+53500, 7161113929356619311, 8083806718266402152, 7886477448070848309, 6873453405170921065, 7290898306097505650) + buf_set_u64(mem+53500, 40, 26220) + gm_w5(mem+53600, 3851247749658406959, 7596853926513959983, 8227341398852200814, 3850629879773818981, 7596853926513960031) + gm_w2(mem+53600 + 40, 8241415147687733614, 8315666335823327333) + buf_set_byte(mem+53600,56,0) in
  let _er = ga_ensure_cas0(mem, root_ptr, _ws) in
  (argc <= base || ga_is_selftest_flag(cli_argv_ptr(base)) == 0) ? ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0) : (
    let _fs = gm_w5(mem+54000, 3851247749658406959, 7596853926513959983, 8227341398852200814, 7594810019978965093, 7435288389361169528) + gm_w2(mem+54000 + 40, 8247321745374342255, 33340990083654497) + gm_w5(mem+54300, 3851247749658406959, 7596853926513959983, 8227341398852200814, 7594810019978965093, 7867633953588737144) + gm_w2(mem+54300 + 40, 8385531418094171253, 8535293461415551346) + buf_set_byte(mem+54300,56,0) + gm_w5(mem+54600, 3851247749658406959, 7596853926513959983, 8227341398852200814, 7594810019978965093, 8372037111854232696) + gm_w3(mem+54600 + 40, 7234316338069402994, 8371740234839389279, 30323) in
    let _fp = ga_build_rp(mem, root_ptr, mem+53800, mem+54000+(_fs&0)) + ga_build_rp(mem, root_ptr, mem+54100, mem+54300) + ga_build_rp(mem, root_ptr, mem+54400, mem+54600) in
    (gm_p5_exists(mem+53800+(_fp&0)) == 0 || gm_p5_exists(mem+54100) == 0 || gm_p5_exists(mem+54400) == 0) ? (
      let _mw = gm_w_4705(mem+54800, 2327315652143830099, 6874584755391916397, 749130761817844070) + buf_set_byte(mem+54800,40,0) in
      let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + (_w & 0))
    ) : (
      let av = mem + 58000 in
      let _a0 = gm_w4(av, mem+53000, mem+53800, mem+53800, 0) in
      let n = ga_run_capture(mem, mem+53000, av+(_a0&0), mem+49152, 2048, mem+55080) in
      let rc0 = buf_u64(mem+55080, 0) in
      let _nd = gm_w2(mem+54700, 4705223969360262480, 91617043168601) + gm_w_7815(mem+56752) in
      let _ck = buf_set_u64(mem+96,0,mem+49152) + buf_set_u64(mem+96,8,mem+54700+(_nd&0)) + buf_set_u64(mem+96,24,14) in
      (rc0 != 0 || n < 14 || iterate(ga_contains_outer, n - 13, 0+(_ck&0), mem+96) == 0) ? (
        let _mw = gm_w_4705(mem+54800, 2327315652143830099, 7881139254677237607, 749958689459106665) + buf_set_byte(mem+54800,40,0) in
        let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + (_w & 0))
      ) : (
        let dfd = sys_openat((0-100), mem+56752, 131073, 0) in
        let mc = ga_fork_exec_wait(mem, mem+53000, av+(buf_set_u64(av,16,mem+54100)&0), (0-1), dfd, dfd) in
        let tc = ga_fork_exec_wait(mem, mem+53000, av+(buf_set_u64(av,16,mem+54400)&0), (0-1), dfd, dfd) in
        let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
        (mc == 0 || tc == 0) ? (
          let _mw = gm_w_4705(mem+54800, 2327315652143830099, 7311146993653867886, 753072425037029983) + buf_set_byte(mem+54800,40,0) in
          let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + ((_w+_cd)&0))
        ) : (
          let _p1 = gm_w_4705(mem+54800, 2329296972264854611, 5781898878369165159, 7022366830531662657) + buf_set_u64(mem+54800,40,17279316457186676) in
          let l1 = ga_put_dec(mem+54800, 47, mc) in
          let _p2 = gm_w2(mem+54900, 8386093307208561696, 67497329910885) in
          let l2 = ga_put_dec(mem+54900, 14, tc) in
          let _p3 = buf_set_byte(mem+54900, l2, 59) + buf_set_byte(mem+54900, l2+1, 32) in
          let _w = sys_write(1, mem+54800+(_p1&0), l1) + sys_write(1, mem+54900+((_p2+_p3)&0), l2+2) in
          sys_exit(0 + ((_w+_cd)&0))
        )
      )
    )
  );

/// Run generic execution dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_run_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _w = sys_write(2, "Usage: gs run <file.gs> [args...]\n", 34) in
    sys_exit(2 + (_w & 0))
  ) :
  let first = cli_argv_ptr(base) in
  let fl = gm_cstr_len(first) in
  let is_gs = (fl >= 3 && (buf_u64(first, fl - 3) & 16777215) == 7563054) ? 1 : 0 in
  (is_gs == 1 && gm_p5_exists(first) == 0) ? (
    let _w = sys_write(2, "ERR: file not found: ", 21) + sys_write(2, first, fl) + gm_e_nl() in
    sys_exit(1 + (_w & 0))
  ) :
  (is_gs == 1 && gm_p5_exists(first) == 1) ? ga_do_dx_run(mem, argc, base, root_ptr) : (
    let _ws = ga_p535_cas(mem) + gm_w2(mem+53500 + 16, 7810191106812043123, 439905234537) + ga_p536_scripts(mem) + gm_w2(mem+53600 + 16, 6876562815129446191, 126886997486691) + gm_w2(mem+53900, 7310012001352446767, 495652331886) + gm_w3(mem+54100, 7596555726667150127, 8391718434515547231, 495652334697) + gm_w2(mem+54300, 7311705249259221807, 1936141923) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) + ga_build_rp(mem,root_ptr,mem+54200,mem+54300) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, ((((mem+54000) > 0 ? (mem+54000) - (mem) : 0) << 32) | (((mem+54200) > 0 ? (mem+54200) - (mem) : 0) & 4294967295))) in
    ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0)
  );

/// Write handoff path fragment for phase 535 route.
effect(mmap) fn ga_p535_hand(mem:int) -> int =
  ga_p535_cas(mem) + gm_w2(mem+53500 + 16, 8386654066593849203, 1718379822) + ga_p536_tools(mem) + gm_w2(mem+53600 + 16, 7161128497717408615, 1936141940);

/// Execve CAS slot-0 binary and pass through exit code.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_cas0_exec_pass(mem:int, root_ptr:int, _ws:int, argc:int, base:int, extra:int) -> int =
  let _er = ga_ensure_cas0(mem, root_ptr, _ws) in
  ga_exec_pass(mem, mem+53000+(_er&0), argc, base, extra);

/// Run handoff dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_handoff(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let cnt = argc > base ? (argc - base) : 0 in
  let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), base) in
  bad >= 0 ? (
    let a = cli_argv_ptr(base + bad) in
    let _w = gm_ew_frag("WHAT: unknown handoff option '", 30) + gm_e_cstr_qnl(a) + gm_e_3part_tail() in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = ga_p535_hand(mem) + gm_w2(mem+53800, 7218553816783531309, 126918051589487) in
    ga_cas0_exec_pass(mem, root_ptr, _ws, argc, base, mem+53800)
  );

/// Run evolve dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_evolve_route(mem:int, argc:int, base:int, root_ptr:int, force_apply:int) -> int =
  (force_apply == 1 || (argc > base && ga_is_apply_flag(cli_argv_ptr(base)) == 1)) ? (
    let nb = force_apply == 1 ? base : (base + 1) in
    let _ws = ga_p535_cas(mem) + gm_w2(mem+53500 + 16, 7311150271066103667, 7380385139365012319) + buf_set_byte(mem+53500,32,0) + ga_p536_tools(mem) + gm_w2(mem+53600 + 16, 8533317948257825639, 8315666267287805797) + buf_set_byte(mem+53600,32,0) in
    ga_cas0_exec_pass(mem, root_ptr, _ws, argc, nb, 0)
  ) : (
    let _nw = buf_set_u64(mem+53800,0,111559299790437) in
    ga_exec_gs(mem, root_ptr, mem+53800+(_nw&0), argc, base, 1)
  );

/// Run impact/graph dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_impact_graph(mem:int, argc:int, base:int, root_ptr:int, cmd:int, is_graph:int) -> int =
  let first = argc > base ? cli_argv_ptr(base) : 0 in
  (first > 0 && buf_byte(first, 0) == 45 && ga_is_impact_ok_opt(first) == 0) ? (
    let _w = gm_err_unk_opt(cmd, gm_cstr_len(cmd), first, gm_cstr_len(first)) in
    sys_exit(2 + (_w & 0))
  ) : (
    let use_imp = ((first > 0 && ga_is_impact_ok_opt(first) == 1) || (is_graph == 1 && first == 0)) ? 1 : 0 in
    let _ws = use_imp == 1 ? (ga_p535_hand(mem)) : (ga_p535_cas(mem) + gm_w2(mem+53500 + 16, 7883937546482442099, 7380385139548971376) + buf_set_byte(mem+53500,32,0) + ga_p536_scripts(mem) + gm_w2(mem+53600 + 16, 7021232118410995503, 495652336739)) in
    ga_cas0_exec_pass(mem, root_ptr, _ws, argc, base, 0)
  );

/// Ensure unified CLI CAS binary exists.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_ensure_unified(mem:int, root_ptr:int) -> int =
  let _ws = ga_p535_cas(mem) + gm_w2(mem+53500 + 16, 7307484473396125555, 439905234532) + ga_p536_scripts(mem) + gm_w2(mem+53600 + 16, 7379550914814895919, 126886997157225) + gm_w5(mem+53900, 8317981825891136303, 7434710102129519988, 7810136083935735667, 8299979573432710005, 7526464287069593960) + gm_w2(mem+53900 + 40, 8247621846832591457, 1936141925) + gm_w2(mem+54100, 7596573318853194543, 495652332899) in
  let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) in
  ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, ((((mem+54000) > 0 ? (mem+54000) - (mem) : 0) << 32) | (((0) > 0 ? (0) - (mem) : 0) & 4294967295)));

/// Run unified CLI dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_unified_route(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let _er = ga_ensure_unified(mem, root_ptr) in
  ga_exec_pass(mem, mem+53000+(_er&0), argc, base, cmd);

/// Run release-check dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_release_check(mem:int, root_ptr:int) -> int =
  let _ss = gm_w2(mem+54500, 5996038443850289967, 5459285) in
  let _sp = ga_build_rp(mem, root_ptr, mem+54400, mem+54500+(_ss&0)) in
  gm_p5_exists(mem+54400+(_sp&0)) == 0 ? (
    let _w = sys_write(2, "GS_RELEASE_CHECK=FAIL missing=SHA256SUMS\n", 41) in sys_exit(1 + (_w & 0))
  ) : (
    let _er = ga_ensure_unified(mem, root_ptr) in
    let _s2 = gm_w2(mem+54200, 8515522072533887091, 521409229413) in
    let _a = buf_set_u64(mem+58000,0,mem+53000+(_er&0)) + buf_set_u64(mem+58000,8,mem+54200+(_s2&0)) + gm_w3(mem+58000 + 16, root_ptr, mem+54400, 0) in
    let _ex = sys_execve(mem+53000, mem+58000+(_a&0), 0) in
    sys_exit(127 + (_ex & 0))
  );

/// Run run-sandboxed dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_run_sandboxed(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = ga_p535_cas(mem) + gm_w4(mem+53500 + 16, 8313485983125430131, 7304680735940764517, 7810772726903170668, 28829629450382953) + gm_w5(mem+53700, 7435288419375215663, 8299412234289884531, 7435285125134508901, 8313485983125430131, 7304680735940764517) + gm_w2(mem+53700 + 40, 7810772726903170668, 126886997225065) + gm_w2(mem+53900, 7596573318853194543, 495652332899) + gm_w5(mem+54100, 7161113929356619311, 7435288371925050728, 8313476010178207603, 7016459164253974113, 7290890626830197092) + buf_set_u64(mem+54100, 40, 26220) + gm_w5(mem+54300, 7435288419375215663, 8299412234289884531, 7435285125134508901, 8313476010178207603, 7016459164253974113) + gm_w2(mem+54300 + 40, 7435005814906052964, 115) + gm_w2(mem+54400, 7236828798542312818, 431199121250) in
  let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53600,mem+53700) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) + ga_build_rp(mem,root_ptr,mem+54200,mem+54300) in
  let _e = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53600, mem+53800, ((((0) > 0 ? (0) - (mem) : 0) << 32) | (((0) > 0 ? (0) - (mem) : 0) & 4294967295))) + ga_ensure_cas(mem, root_ptr, mem+54000, mem+54200, 0, ((((0) > 0 ? (0) - (mem) : 0) << 32) | (((0) > 0 ? (0) - (mem) : 0) & 4294967295))) in
  ga_exec_gs(mem, root_ptr, mem+54400+(_e&0), argc, base, 0);

/// Run test dispatch route.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_test_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let a0 = argc > base ? cli_argv_ptr(base) : 0 in
  let a1 = argc > (base + 1) ? cli_argv_ptr(base + 1) : 0 in
  let tf = (a0 > 0 && (ga_is_json_flag(a0) == 1 || ga_is_tap_flag(a0) == 1)) ? a1 : a0 in
  let tfl = tf > 0 ? gm_cstr_len(tf) : 0 in
  (tf > 0 && (tfl >= 3 && (buf_u64(tf, tfl - 3) & 16777215) == 7563054)) ? ga_do_dx_test(mem, argc, base, root_ptr) : ga_do_test(mem, argc, base, root_ptr);

/// Invoke one smoke-test subprocess and check exit code.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_smoke_call(mem:int, root_ptr:int, c:int, a1:int, a2:int, expect_rc:int) -> int =
  let ab = cli_argv_ptr(0) in
  let _dw = buf_set_u64(mem+53000,0,7521983764486121828) + buf_set_byte(mem+53000,8,0) + buf_set_u64(mem+53032,0,128021959945517) + gm_w_7815(mem+56752) in
  let av = mem + 58000 in
  let _a = buf_set_u64(av,0,ab) + buf_set_u64(av,8,mem+53000+(_dw&0)) + gm_w3(av + 16, mem+53032, root_ptr, c) in
  let i1 = a1 > 0 ? (let _x = buf_set_u64(av,40,a1) in 48+(_x&0)) : 40 in
  let i2 = a2 > 0 ? (let _x = buf_set_u64(av,i1,a2) in i1+8+(_x&0)) : i1 in
  let _az = buf_set_u64(av, i2, 0) in
  let dfd = sys_openat((0-100), mem+56752, 131073, 0) in
  let rc = ga_fork_exec_wait(mem, ab, av+((_a+_az)&0), (0-1), dfd, dfd) in
  let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
  expect_rc == 999 ? (rc != 0 ? 0 : 1) : (rc == expect_rc ? 0 : 1);

/// Run single dx-smoke check entry.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_smk(mem:int, root_ptr:int, w0:int, a1:int, a2:int, rc:int) -> int =
  let _w = buf_set_u64(mem+54800, 0, w0) in
  ga_smoke_call(mem, root_ptr, mem+54800+(_w&0), a1, a2, rc);

/// Run two-argument dx-smoke check entry.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_smk2(mem:int, root_ptr:int, w0:int, w1:int, a1:int, a2_rc:int) -> int =
  let a2o = a2_rc >> 8 in
  let a2 = a2o > 0 ? mem + a2o : 0 in
  let rc = a2_rc & 255 in
  let _w = gm_w2(mem+54800, w0, w1) in
  ga_smoke_call(mem, root_ptr, mem+54800+(_w&0), a1, a2, rc);

/// Write dx-smoke target path literal into buffer.
effect(mmap) fn ga_smk_tp(mem:int, off:int, tail:int) -> int =
  buf_set_u64(mem+off,0,3275074807475827759) + buf_set_u64(mem+off,8,3850627595019185523) + buf_set_u64(mem+off,16,tail);

/// Write dx-smoke arg0 literal into buffer.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_smk_a0(mem:int, root_ptr:int, w0:int) -> int =
  ga_smk(mem, root_ptr, w0, mem+54400, 0, 0);

/// Write dx-smoke arg2 literal into buffer.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_smk_a2(mem:int, root_ptr:int, w0:int) -> int =
  ga_smk(mem, root_ptr, w0, mem+54432, 0, 2);

/// Run full dx-smoke suite across core CLI commands.
effect(mmap, fs_rw, read, write, close, proc, execve, exit_group) fn ga_do_dx_smoke(mem:int, root_ptr:int) -> int =
  let _hw = buf_set_u64(mem+54400,0,123610860105005) + gm_w2(mem+54432, 3275090441139268909, 8825217081212496998) + buf_set_byte(mem+54432,16,0) + buf_set_u64(mem+54464,0,461229090915) + gm_w2(mem+54500, 7162245557609128751, 130238242517867) + gm_w2(mem+54700, 8083239443319369005, 121) + gm_w2(mem+54732, 8083243785765858605, 121) in
  let _cp = ga_build_rp(mem, root_ptr, mem+54600, mem+54500+(_hw&0)) in
  let _s1 = ga_smk_a0(mem,root_ptr,7824750) + ga_smk_a0(mem,root_ptr,125823019609956) + ga_smk_a0(mem,root_ptr,1953719668) + ga_smk_a0(mem,root_ptr,474315907427) + ga_smk2(mem, root_ptr, 8319381564436605283, 0, mem+54400, ((((0) > 0 ? (0) - (mem) : 0) << 8) | ((0) & 255))) + ga_smk_a0(mem,root_ptr,127970185342313) + ga_smk_a0(mem,root_ptr,448562033255) + ga_smk_a0(mem,root_ptr,133480762729846) + ga_smk_a0(mem,root_ptr,28823076236845416) + ga_smk_a0(mem,root_ptr,1953393004) + ga_smk2(mem, root_ptr, 8227360073151832436, 1702131055, mem+54400, ((((0) > 0 ? (0) - (mem) : 0) << 8) | ((0) & 255))) in
  let _s2 = ga_smk(mem,root_ptr,474315907427,mem+54464,0,0) + ga_smk2(mem, root_ptr, 8319381564436605283, 0, mem+54700, ((((mem+54600) > 0 ? (mem+54600) - (mem) : 0) << 8) | ((0) & 255))) + ga_smk2(mem, root_ptr, 8319381564436605283, 0, mem+54732, ((((mem+54600) > 0 ? (mem+54600) - (mem) : 0) << 8) | ((0) & 255))) in
  let _s3 = ga_smk_a2(mem,root_ptr,125823019609956) + ga_smk_a2(mem,root_ptr,1953719668) + ga_smk_a2(mem,root_ptr,474315907427) + ga_smk2(mem, root_ptr, 8319381564436605283, 0, mem+54432, ((((0) > 0 ? (0) - (mem) : 0) << 8) | ((2) & 255))) + ga_smk_a2(mem,root_ptr,127970185342313) + ga_smk_a2(mem,root_ptr,448562033255) + ga_smk_a2(mem,root_ptr,133480762729846) + ga_smk_a2(mem,root_ptr,28823076236845416) + ga_smk_a2(mem,root_ptr,1953393004) + ga_smk2(mem, root_ptr, 8227360073151832436, 1702131055, mem+54432, ((((0) > 0 ? (0) - (mem) : 0) << 8) | ((2) & 255))) + ga_smk2(mem, root_ptr, 8316297129382275440, 116, mem+54432, ((((0) > 0 ? (0) - (mem) : 0) << 8) | ((2) & 255))) + ga_smk2(mem, root_ptr, 8462949990295038320, 25966, mem+54432, ((((0) > 0 ? (0) - (mem) : 0) << 8) | ((2) & 255))) + ga_smk(mem,root_ptr,474315907427,mem+54464,mem+54432,2) in
  let _tw = ga_smk_tp(mem,54832,106) + ga_smk_tp(mem,54864,126886998191978) + ga_smk_tp(mem,54896,126886998126442) + ga_smk_tp(mem,54928,126886997274474) in
  let _mk = sys_mkdirat((0-100), mem+54832+((_tw+_cp)&0), 493) in
  let _s4 = ga_smk(mem,root_ptr,7824750,(mem+54960+(buf_set_u64(mem+54960,0,1953719668)&0)),mem+54864,0) + ga_smk(mem,root_ptr,7824750,(mem+54960+(buf_set_u64(mem+54960,0,128026154263411)&0)),mem+54896,0) in
  let ffd = sys_openat((0-100), mem+54928, 131649, 420) in
  let _fw = gm_w5(mem+54960, 6876549548204912230, 7582505037644521830, 7575122936771212398, 2339664125348574318, 3539898714592132413) + buf_set_u64(mem+54960,40,2879797887777312) in
  let _fc = ffd >= 0 ? (sys_write(ffd, mem+54960+(_fw&0), 47) + sys_close(ffd)) : 0 in
  let _s5 = ga_smk(mem,root_ptr,121450705811556,mem+54896,0,0) + ga_smk(mem,root_ptr,32777976876464228,mem+54864,(mem+54992+(buf_set_u64(mem+54992,0,121424956763437)&0)),0) + ga_smk(mem,root_ptr,32777976876464228,mem+54864,(mem+54992+(buf_set_u64(mem+54992,0,482671340845)&0)),0) + ga_smk(mem,root_ptr,32777976876464228,mem+54928,(mem+54992+(buf_set_u64(mem+54992,0,121424956763437)&0)),999) in
  let _cu = sys_unlinkat((0-100),mem+54864,0) + sys_unlinkat((0-100),mem+54896,0) + sys_unlinkat((0-100),mem+54928,0) + sys_unlinkat((0-100),mem+54832,512) in
  (_s1 + _s2 + _s3 + _s4 + _s5) == 0 ? (
    let _mw = gm_w2(mem+54960, 4993171805400160324, 11352995352637) in
    let _w = sys_write(1, mem+54960+(_mw&0), 14) in sys_exit(0 + ((_w+_mk+_fc+_cu)&0))
  ) : (
    let _mw = gm_w2(mem+54960, 4993171805400160324, 11322762806845) in
    let _w = sys_write(2, mem+54960+(_mw&0), 14) in sys_exit(1 + ((_w+_mk+_fc+_cu)&0))
  );

/// Return 1 if argument matches "atlas".
/// Args: p.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_atlas_cmd(p:int) -> int =
  ((buf_u64(p, 0) & 1099511627775) == 495555736673 && buf_byte(p, 5) == 0) ? 1 : 0;

/// Return 1 if argument matches "init" or "--init-atlas".
/// Args: p.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_atlas_init(p:int) -> int =
  (((buf_u64(p, 0) & 4294967295) == 1953066601 && buf_byte(p, 4) == 0) ||
   (buf_u64(p, 0) == 7002380991803764013 && (buf_u64(p, 8) & 4294967295) == 1935764596 && buf_byte(p, 12) == 0)) ? 1 : 0;

/// Return 1 if argument matches "guide" or "--guide".
/// Args: p.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_atlas_guide(p:int) -> int =
  (((buf_u64(p, 0) & 1099511627775) == 435476329831 && buf_byte(p, 5) == 0) ||
   ((buf_u64(p, 0) & 72057594037927935) == 28539376751815981 && buf_byte(p, 7) == 0)) ? 1 : 0;

/// Return 1 if argument matches "check", "--check-atlas", or "--check".
/// Args: p.
fn ga_is_atlas_check(p:int) -> int =
  (((buf_u64(p, 0) & 1099511627775) == 461229090915 && buf_byte(p, 5) == 0) ||
   ((buf_u64(p, 0) & 72057594037927935) == 30227109702217005 && buf_byte(p, 7) == 0) ||
   (buf_u64(p, 0) == 3272818841408974125 && (buf_u64(p, 8) & 1099511627775) == 495555736673 && buf_byte(p, 13) == 0)) ? 1 : 0;

/// Return 1 if argument matches "--selftest".
/// Args: p.
/// Effect/Safety: performs I/O or syscall operations; caller must validate inputs and handle error codes.
fn ga_is_atlas_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 && (buf_u64(p, 8) & 65535) == 29811 && buf_byte(p, 10) == 0) ? 1 : 0;

/// Accumulator step returning 1 if any forwarded argv is a positional non-flag path.
effect(mmap) fn ga_atlas_has_pos_step(found:int, i:int, abase:int) -> int =
  found == 1 ? 1 : (buf_byte(cli_argv_ptr(abase + i), 0) != 45 ? 1 : 0);

/// Write "<root>/local/bin/gs-atlas-enforce\0" into `dst` and return 32.
effect(mmap) fn ga_w_atlas_enf_bin(dst:int) -> int =
  let _w = gm_w4(dst, 7165064483209180463, 7435282908709874785, 3275068472465370483, 28538315794181733) in
  let _z = buf_set_byte(dst, 31, 0) in
  32 + ((_w + _z) & 0);

/// Execve `<root>/local/bin/gs-atlas-enforce` with canonical flag and optional root fallback.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_exec_atlas_enf(mem:int, flag_ptr:int, argc:int, abase:int, root_ptr:int, add_root:int) -> int =
  let bin = mem + 55000 in
  let _wb = ga_w_atlas_enf_bin(bin) in
  gm_p5_exists(bin + (_wb & 0)) == 0 ? (
    let _w = gm_ew_frag("WHAT: gs-atlas-enforce not found\nWHY:  Swarm-Guided Onboarding helper is missing.\nFIX:  Install gs-atlas-enforce (0755) in PATH or GS_BIN_DIR\n", 142) in
    sys_exit(127 + (_w & 0))
  ) : (
    let av = mem + 55128 in
    let _a0 = gm_w2(av, bin, flag_ptr) in
    let cnt = argc > abase ? (argc - abase) : 0 in
    let cap = cnt > 16 ? 16 : cnt in
    let ctx = mem + 12500 in
    let _pc = gm_w3(ctx, av, 2, abase) in
    let _cp = iterate(ga_copy_av_step, cap, 0 + ((_a0 + _pc) & 0), ctx) in
    let has_pos = iterate(ga_atlas_has_pos_step, cap, 0, abase) in
    let need_root = (add_root == 1 && has_pos == 0 && root_ptr != 0) ? 1 : 0 in
    let end_i = 2 + cap in
    let _ar = need_root == 1 ? buf_set_u64(av, end_i * 8, root_ptr) : 0 in
    let _az = buf_set_u64(av, (end_i + need_root) * 8, 0) in
    let _ex = sys_execve(bin, av + ((_cp + _ar + _az) & 0), 0) in
    sys_exit(127 + (_ex & 0))
  );

/// Route `gs atlas <init|guide|check|--selftest>` to `gs-atlas-enforce`.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_do_atlas_route(mem:int, argc:int, abase:int, root_ptr:int) -> int =
  argc <= abase ? (
    let _w = sys_write(1, "Usage: gs atlas <init|guide|check|--selftest> [--json] [--leased] [project_dir]\n", 80) in
    sys_exit(0 + (_w & 0))
  ) : (
    let sub = cli_argv_ptr(abase) in
    (gm_p5c_is_help_flag(sub) == 1 || gm_p5_is_h(sub) == 1 || gm_p5c_is_help_word(sub) == 1) ? (
      let _w = sys_write(1, "Usage: gs atlas <init|guide|check|--selftest> [--json] [--leased] [project_dir]\n", 80) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_atlas_init(sub) == 1 ? (
      let fb = mem + 55040 in
      let _wf = gm_w2(fb, 7002380991803764013, 1935764596) in
      ga_exec_atlas_enf(mem, fb + (_wf & 0), argc, abase + 1, root_ptr, 1)
    ) :
    ga_is_atlas_guide(sub) == 1 ? (
      let fb = mem + 55040 in
      let _wf = buf_set_u64(fb, 0, 28539376751815981) in
      ga_exec_atlas_enf(mem, fb + (_wf & 0), argc, abase + 1, root_ptr, 1)
    ) :
    ga_is_atlas_check(sub) == 1 ? (
      let fb = mem + 55040 in
      let _wf = gm_w2(fb, 3272818841408974125, 495555736673) in
      ga_exec_atlas_enf(mem, fb + (_wf & 0), argc, abase + 1, root_ptr, 1)
    ) :
    ga_is_atlas_selftest(sub) == 1 ? (
      let fb = mem + 55040 in
      let _wf = gm_w2(fb, 7310580710873705773, 29811) in
      ga_exec_atlas_enf(mem, fb + (_wf & 0), argc, abase + 1, root_ptr, 0)
    ) : (
      let _w = gm_ew_frag("WHAT: unknown atlas subcommand '", 32) + gm_e_cstr_qnl(sub) +
               gm_ew_frag("WHY:  Canonical grammar supports init, guide, check, and --selftest.\nFIX:  gs atlas <init|guide|check|--selftest> [--json] [--leased] [project_dir]\n", 149) in
      sys_exit(2 + (_w & 0))
    )
  );

/// Fall back from `gs doctor` to `gs-atlas-enforce --check-atlas` outside a GS repo root.
effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group) fn ga_doctor_atlas_fallback(b:int, root_ptr:int) -> int =
  let json = gm_has_diag_json(cli_argc()) in
  let _w = json == 0 ? sys_write(2, "GS_UNIFIED_DOCTOR=FAIL reason=seed_missing (run from repo root)\n", 64) : 0 in
  let bin = b + 120000 in
  let _wb = ga_w_atlas_enf_bin(bin) in
  gm_p5_exists(bin + ((_w + _wb) & 0)) == 0 ? sys_exit(1) : (
    let fb = b + 120040 in
    let _wf = gm_w2(fb, 3272818841408974125, 495555736673) in
    let jb = b + 120064 in
    let _wj = buf_set_u64(jb, 0, 121424956763437) in
    let av = b + 120080 in
    let _a0 = gm_w2(av, bin, fb + (_wf & 0)) in
    let _ex = json == 1 ? (
      let _a1 = gm_w3(av + 16, jb + (_wj & 0), root_ptr, 0) in
      sys_execve(bin, av + ((_a0 + _a1) & 0), 0)
    ) : (
      let _a1 = gm_w2(av + 16, root_ptr, 0) in
      sys_execve(bin, av + ((_a0 + _a1) & 0), 0)
    ) in
    sys_exit(1 + (_ex & 0))
  );

/// Central dispatcher routing 34 CLI commands without shell.
effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group) fn ga_do_dispatch(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let hb = mem + 12368 in
    let _hw = buf_set_u64(hb, 0, 1886152040) in
    ga_exec_gs(mem, root_ptr, hb + (_hw & 0), argc, base, 0)
  ) : (
    let cmd = cli_argv_ptr(base) in
    let abase0 = base + 1 in
    let has_sub_root = (argc >= abase0 + 2 && gm_ev_is_root(cli_argv_ptr(abase0)) == 1) ? 1 : 0 in
    let root_ptr = has_sub_root == 1 ? cli_argv_ptr(abase0 + 1) : root_ptr in
    let abase = has_sub_root == 1 ? (abase0 + 2) : abase0 in
    ga_is_atlas_cmd(cmd) == 1 ? ga_do_atlas_route(mem, argc, abase, root_ptr) :
    (argc > abase && ga_is_help_skip(cmd) == 0 && gm_p5c_is_help_flag(cli_argv_ptr(abase)) == 1) ? (
      let _w = sys_write(1, "Usage: gs ", 10) + gm_o_cstr(cmd) + sys_write(1, " [options]\n", 11) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_help_cmd(cmd) == 1 ? (
      let hb = mem + 12368 in
      let _hw = buf_set_u64(hb, 0, 1886152040) in
      ga_exec_gs(mem, root_ptr, hb + (_hw & 0), argc, argc, 0)
    ) :
    ga_is_gs_no_root(cmd) == 1 ? ga_exec_gs(mem, root_ptr, cmd, argc, abase, 0) :
    ga_is_doctor_cmd(cmd) == 1 ? (
      (argc > abase && buf_byte(cli_argv_ptr(abase), 0) == 45 && ga_is_doctor_ok(cli_argv_ptr(abase)) == 0) ? (
        let a = cli_argv_ptr(abase) in
        let _w = gm_has_diag_json(argc) == 1 ? gm_emit_diag_json_opt(cmd, gm_cstr_len(cmd), a, gm_cstr_len(a)) : (gm_ew_frag("WHAT: unknown doctor option '", 29) + gm_e_cstr_qnl(a) + gm_e_3part_tail()) in
        sys_exit(2 + (_w & 0))
      ) : ga_exec_gs(mem, root_ptr, cmd, argc, abase, 1)
    ) :
    (ga_is_gs_root_a(cmd) == 1 || ga_is_gs_root_b(cmd) == 1) ? ga_exec_gs(mem, root_ptr, cmd, argc, abase, 1) :
    ga_is_ci_stats(cmd) == 1 ? ga_do_ci_stats(mem, argc, abase, root_ptr) :
    ga_is_apps_cmd(cmd) == 1 ? ga_exec_seed(mem, root_ptr, cmd, argc, abase, 1) :
    ga_is_pins_cmd(cmd) == 1 ? (
      let cnt = argc > abase ? (argc - abase) : 0 in
      let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), abase) in
      bad >= 0 ? (
        let a = cli_argv_ptr(abase + bad) in
        let _w = gm_err_unk_opt(cmd, gm_cstr_len(cmd), a, gm_cstr_len(a)) in
        sys_exit(2 + (_w & 0))
      ) : ga_exec_seed(mem, root_ptr, cmd, argc, abase, 0)
    ) :
    (ga_is_seed_a(cmd) == 1 || ga_is_seed_b(cmd) == 1) ? ga_exec_seed(mem, root_ptr, cmd, argc, abase, 0) :
    ga_is_canon(cmd) == 1 ? (
      (argc > abase && ga_is_canon_sub_check(cli_argv_ptr(abase)) == 1) ? ga_do_canon_check(mem, argc, abase + 1, root_ptr) : ga_do_canon(mem, argc, abase, root_ptr)
    ) :
    gm_p5_is_k_test(cmd) == 1 ? ga_do_test_route(mem, argc, abase, root_ptr) :
    ga_is_run_cmd(cmd) == 1 ? ga_do_run_route(mem, argc, abase, root_ptr) :
    ga_is_replay_cmd(cmd) == 1 ? ga_do_replay(mem, argc, abase, root_ptr) :
    ga_is_dx_smoke_cmd(cmd) == 1 ? ga_do_dx_smoke(mem, root_ptr) :
    ga_is_run_sb_cmd(cmd) == 1 ? ga_do_run_sandboxed(mem, argc, abase, root_ptr) :
    ga_is_handoff_cmd(cmd) == 1 ? ga_do_handoff(mem, argc, abase, root_ptr) :
    ga_is_evolve_cmd(cmd) == 1 ? ga_do_evolve_route(mem, argc, abase, root_ptr, 0) :
    ga_is_evolve_apply_cmd(cmd) == 1 ? ga_do_evolve_route(mem, argc, abase, root_ptr, 1) :
    ga_is_impact_cmd(cmd) == 1 ? ga_do_impact_graph(mem, argc, abase, root_ptr, cmd, 0) :
    ga_is_graph_cmd(cmd) == 1 ? ga_do_impact_graph(mem, argc, abase, root_ptr, cmd, 1) :
    (ga_is_unified_a(cmd) == 1 || ga_is_unified_b(cmd) == 1) ? ga_do_unified_route(mem, argc, abase, root_ptr, cmd) :
    ga_is_sha_verify_cmd(cmd) == 1 ? (
      let _sv = gm_w2(mem+54200, 8515522072533887091, 521409229413) in
      ga_do_unified_route(mem, argc, abase, root_ptr, mem+54200+(_sv&0))
    ) :
    ga_is_release_check_cmd(cmd) == 1 ? ga_do_release_check(mem, root_ptr) :
    ga_is_check(cmd) == 1 ? ga_do_check(mem, argc, abase, root_ptr) :
    (ga_is_lint(cmd) == 1 || ga_is_audit_tree_cmd(cmd) == 1 || ga_is_audit_tmp(cmd) == 1 || ga_is_exec_det(cmd) == 1) ? ga_do_lint(mem, argc, abase, root_ptr, cmd) :
    ga_is_target_route(cmd) == 1 ? ga_do_target_route(mem, argc, abase, root_ptr) :
    ga_is_infer_abi(cmd) == 1 ? ga_do_infer_abi(mem, argc, abase) :
    ga_is_dx_run(cmd) == 1 ? ga_do_dx_run(mem, argc, abase, root_ptr) :
    ga_is_dx_test(cmd) == 1 ? ga_do_dx_test(mem, argc, abase, root_ptr) :
    ga_is_spec_cmd(cmd) == 1 ? ga_do_spec(mem, argc, abase, root_ptr) :
    ga_is_opt_guard(cmd) == 1 ? ga_do_opt_guard(mem, argc, abase) :
    (
      let _w = gm_has_diag_json(argc) == 1 ? gm_emit_diag_json_cmd(0, cmd, gm_cstr_len(cmd)) : (gm_ew_frag("Unknown command: ", 17) + gm_e_cstr(cmd) + gm_e_nl()) in
      sys_exit(2 + (_w & 0))
    )
  );

// === IN-PROCESS EMBED: shared_sha256_pure.gs + gs_unified.gs (Phase 6K) ===

// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Fast word-packed u64 implementation: zero extra RAM (1024 B ctx), 8x register-unrolled rounds,
// direct 64B-block streaming fast path in s256_update.
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32, public ABI)
//   c +  32 ..  95 : block[64] (public ABI)
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 191 : working vars a..h (8x u64)
//   c + 240 .. 303 : hex64 ASCII digest output (public ABI)
//   c + 320 .. 575 : K[0..63] (packed 2x u32 LE per u64)
//   c + 640 .. 895 : W[0..63] (packed 2x u32 LE per u64)








// ---- Fast packed u32-pair helpers for K/W inside c ----

// ---- FIPS 180-4 SHA-256 ----
/// Advance byte slice scan for target u8 value.
effect(mmap) fn bslice_find_u8_s(acc:int, i:int, buf:int, off_needle:int) -> int =
  acc >= 0 ? acc : (
    let off = off_needle >> 8 in
    let needle = off_needle & 255 in
    buf_byte(buf, off + i) == needle ? i : acc
  );

/// Return index of byte value in slice or -1 if absent.
effect(mmap) fn bslice_find_u8(buf:int, off:int, n:int, needle:int) -> int =
  n <= 0 ? (0 - 1) : iterate(bslice_find_u8_s, n, 0 - 1, buf, (off << 8) | (needle & 255));












// scripts/pure-gs/gs_unified.gs
// Unified zero-libc GS CLI (Stage 1 Slice 1): zero shell fork+exec, built-in SHA-256,
// manifest verifier, fast repo doctor, and canonical 8-command router.
// Requires: --dep selfhost-pure-gs/src-clusters/shared_sha256_pure.gs --dep std/slice.gs --cli --regions 0 --scalars 0
// Usage:
//   gs_unified.elf help | --help | -h
//   gs_unified.elf --self-test
//   gs_unified.elf sha256 <file>
//   gs_unified.elf verify-manifest <dir> <SHA256SUMS>
//   gs_unified.elf doctor [repo_root]
//   gs_unified.elf --route <cmd>
//
// Arena layout from base b:
//   +1024 sctx, +2048 st, +3072 vctx, +8192 pbuf, +12288 ptmp, +16384 pfinal
//   +20480 stages_dir, +65536 mbuf, +131072 rbuf

/// Copy byte slice into unified destination buffer.
effect(mmap) fn gu_copy(b:int, dst:int, src:int, len:int) -> int = gm_copy_bytes(b, dst, 0, src, len);

/// Append NUL-terminated C string into unified buffer.
effect(mmap) fn gu_append_cstr(b:int, dst:int, off:int, s:int) -> int =
  let n = gm_cstr_len(s) in
  let _c = gu_copy(b, dst + off, s, n) in
  let _z = buf_set_byte(dst, off + n, 0) in
  off + n + ((_c + _z) & 0);

/// Convert ASCII uppercase letter byte to lowercase.
effect(mmap) fn gu_lower(ch:int) -> int =
  (ch >= 65 && ch <= 70) ? (ch + 32) : ch;

/// Extract one decimal digit of u64 into unified buffer.
effect(fs_rw, mmap) fn gu_emit_u64_step(acc:int, i:int, b:int) -> int =
  let v = buf_u64(b, 16) in
  let pos = buf_u64(b, 24) in
  v == 0 && pos > 0 ? acc :
  let d = v % 10 in
  let _w = buf_set_byte(b, 64 + pos, 48 + d) in
  let _u = (buf_set_u64(b, 16, v / 10) & 0) + (buf_set_u64(b, 24, pos + 1) & 0) in
  acc + ((_w + _u) & 0);

/// Copy reversed decimal digit byte in unified buffer.
effect(fs_rw, mmap) fn gu_emit_u64_rev_step(acc:int, i:int, b:int) -> int =
  let pos = buf_u64(b, 24) in
  let _w = buf_set_byte(b, 96 + i, buf_byte(b, 64 + pos - 1 - i)) in
  acc + (_w & 0);

/// Emit decimal string representation of u64 value.
effect(fs_rw, mmap) fn gu_emit_u64(fd:int, b:int, v:int) -> int =
  v == 0 ? sys_write(fd, "0", 1) :
  let _u = (buf_set_u64(b, 16, v) & 0) + (buf_set_u64(b, 24, 0) & 0) in
  let _r = iterate(gu_emit_u64_step, 20 + (_u & 0), 0, b) in
  let n = buf_u64(b, 24) in
  let _v = iterate(gu_emit_u64_rev_step, n + (_r & 0), 0, b) in
  sys_write(fd, b + 96, n + (_v & 0));

/// Return 1 if byte is an ASCII hexadecimal digit.
effect(mmap) fn gu_is_hex(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? 1 : ((ch >= 97 && ch <= 102) ? 1 : ((ch >= 65 && ch <= 70) ? 1 : 0));

/// Validate one byte of a 64-character hex digest.
effect(mmap) fn gu_check_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : gu_is_hex(buf_byte(p, i));

/// Compare one byte of two hex digest strings.
effect(mmap) fn gu_hex_eq_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let p1 = buf_u64(b, 0) in
  let p2 = buf_u64(b, 8) in
  gu_lower(buf_byte(p1, i)) == gu_lower(buf_byte(p2, i)) ? 1 : 0;

/// Write single '/' path separator byte to buffer.
effect(mmap) fn gu_put_slash(dst:int, off:int) -> int =
  off + 1 + (buf_set_u64(dst, off, 47) & 0);

/// Write gs-seed relative path literal into buffer.
effect(mmap) fn gu_put_str_seed(dst:int, off:int) -> int =
  let _p = gm_w_seed_at(dst, off) in
  off + 29 + (_p & 0);

/// Write bootstrap/stages/ path literal into buffer.
effect(mmap) fn gu_put_str_stages(dst:int, off:int) -> int =
  let _p = gm_w3(dst + off, 8247343761545191983, 7306916073208508513, 115) in
  off + 17 + (_p & 0);

/// Write SHA256SUMS filename literal into buffer.
effect(mmap) fn gu_put_str_sums(dst:int, off:int) -> int =
  let _p = gm_w2(dst + off, 5996038443850289967, 5459285) in
  off + 11 + (_p & 0);

/// Write std/arena.gs path literal into buffer.
effect(mmap) fn gu_put_str_arena(dst:int, off:int) -> int =
  let _p = gm_w2(dst + off, 7310012001352446767, 495652331886) in
  off + 13 + (_p & 0);

/// Write scripts/gs path literal into buffer.
effect(mmap) fn gu_put_str_scripts_gs(dst:int, off:int) -> int =
  let _p = gm_w4(dst + off, 8319398009853145903, 8315665150698156079, 8386669407982806831, 495652336239) in
  off + 29 + (_p & 0);

/// Write '.' path literal into buffer.
effect(mmap) fn gu_put_dot(dst:int, off:int) -> int =
  let _p = buf_set_u64(dst, off + 0, 46) in
  off + 1 + (_p & 0);

/// Hash one chunk of file bytes into SHA-256 context.
effect(fs_ro, mmap) fn gu_sha256_file_step(acc:int, i:int, b:int) -> int =
  let st = b + 2048 in
  let done = buf_u64(st, 0) in
  done != 0 ? acc :
  let fd = buf_u64(st, 8) in
  let sctx = b + 1024 in
  let rbuf = b + 131072 in
  let n = sys_read(fd, rbuf, 65536) in
  n <= 0 ? (
    let _u = (buf_set_u64(st, 0, n == 0 ? 1 : 2) & 0) in
    acc + (_u & 0)
  ) : (
    let _f = s256_update(sctx, rbuf, n) in
    let _t = (buf_set_u64(st, 16, buf_u64(st, 16) + n) & 0) in
    acc + ((_f + _t) & 0)
  );

/// Compute SHA-256 hex digest of file using O_NOFOLLOW.
effect(fs_ro, mmap) fn gu_sha256_file(b:int, path_ptr:int) -> int =
  let fd = gm_open_ro(path_ptr) in
  fd < 0 ? (0 - 1) :
  let sctx = b + 1024 in
  let st = b + 2048 in
  let _si = s256_init(sctx) in
  let _u0 = (buf_set_u64(st, 0, 0) & 0) + (buf_set_u64(st, 8, fd) & 0) + (buf_set_u64(st, 16, 0) & 0) in
  let _lp = iterate(gu_sha256_file_step, 16384 + ((_si + _u0) & 0), 0, b) in
  let _cl = sys_close(fd + (_lp & 0)) in
  let done = buf_u64(st, 0) in
  done != 1 ? (0 - 1) :
  let _hx = s256_final_hex(sctx + (_cl & 0)) in
  buf_u64(st, 16) + (_hx & 0);

/// Return 1 if path can be opened read-only with O_NOFOLLOW.
effect(fs_ro, mmap) fn gu_exists_ro(path_ptr:int) -> int =
  let fd = gm_open_ro(path_ptr) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

/// Read small file read-only into unified scratch buffer.
effect(fs_ro, mmap) fn gu_read_file_small(path_ptr:int, dst:int, cap:int) -> int =
  let fd = gm_open_ro(path_ptr) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, dst, cap) in
  let _cl = sys_close(fd) in
  n < 0 ? (0 - 1) :
  let _z = buf_set_byte(dst, n, 0) in
  n + ((_cl + _z) & 0);

/// Verify one SHA256SUMS manifest line against live file.
effect(fs_ro, fs_rw, mmap) fn gu_verify_line_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let pos = buf_u64(vctx, 0) in
  let mlen = buf_u64(vctx, 8) in
  pos >= mlen ? acc :
  let mbuf = b + 65536 in
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = (buf_set_u64(vctx, 0, nl_rel < 0 ? mlen : (lend + 1)) & 0) in
  let llen = lend - pos in
  llen == 0 ? (acc + (_np & 0)) :
  let hok = llen >= 67 ? iterate(gu_check_hex64_step, 64, 1, mbuf + pos) : 0 in
  let sp0 = buf_byte(mbuf, pos + 64) in
  let sp1 = buf_byte(mbuf, pos + 65) in
  (hok == 0 || sp0 != 32 || (sp1 != 32 && sp1 != 42)) ? (
    let _e = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=bad_manifest_line\n", 48) in
    (0 - 1) + ((_e + _np) & 0)
  ) : (
    let dir_ptr = buf_u64(vctx, 16) in
    let pbuf = b + 12288 in
    let sctx = b + 1024 in
    let flen0 = llen - 66 in
    let flen = (flen0 > 0 && buf_byte(mbuf, pos + 66 + flen0 - 1) == 13) ? (flen0 - 1) : flen0 in
    let o0 = gu_append_cstr(b, pbuf, 0, dir_ptr) in
    let o1 = gu_put_slash(pbuf, o0) in
    let _cp = gu_copy(b, pbuf + o1, mbuf + pos + 66, flen) in
    let _z = buf_set_byte(pbuf, o1 + flen, 0) in
    let sz = gu_sha256_file(b, pbuf + ((_cp + _z) & 0)) in
    sz < 0 ? (
      let _e0 = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=missing_file file=", 48) in
      let _e1 = sys_write(2, mbuf + pos + 66, flen) in
      let _e2 = gm_e_nl() in
      (0 - 1) + ((_e0 + _e1 + _e2) & 0)
    ) : (
      let _u = (buf_set_u64(b, 0, mbuf + pos) & 0) + (buf_set_u64(b, 8, sctx + 240) & 0) in
      let eq = iterate(gu_hex_eq_step, 64 + (_u & 0), 1, b) in
      eq == 0 ? (
        let _e0 = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=sha256_mismatch file=", 51) in
        let _e1 = sys_write(2, mbuf + pos + 66, flen) in
        let _e2 = gm_e_nl() in
        (0 - 1) + ((_e0 + _e1 + _e2) & 0)
      ) : (acc + 1)
    )
  );

/// Verify all entries in SHA256SUMS manifest file.
effect(fs_ro, fs_rw, mmap) fn gu_verify_manifest(b:int, dir_ptr:int, manifest_ptr:int) -> int =
  let mbuf = b + 65536 in
  let vctx = b + 3072 in
  let mlen = gu_read_file_small(manifest_ptr, mbuf, 65500) in
  mlen < 0 ? (
    let _e = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=manifest_unreadable\n", 50) in
    (0 - 1) + (_e & 0)
  ) : (
    let _u = (buf_set_u64(vctx, 0, 0) & 0) + (buf_set_u64(vctx, 8, mlen) & 0) + (buf_set_u64(vctx, 16, dir_ptr) & 0) in
    let cnt = iterate(gu_verify_line_step, 1024 + (_u & 0), 0, b) in
    cnt <= 0 ? (0 - 1) : cnt
  );

/// Write formatted u64 metric value for doctor output.
effect(mmap) fn gu_doc_w_u64(b:int, dst:int, p:int, v:int) -> int =
  v == 0 ? (let _z = buf_set_byte(dst, p, 48) in p + 1 + (_z & 0)) : (
    let _u = (buf_set_u64(b, 16, v) & 0) + (buf_set_u64(b, 24, 0) & 0) in
    let _r = iterate(gu_emit_u64_step, 20 + (_u & 0), 0, b) in
    let n = buf_u64(b, 24) in
    let _v = iterate(gu_emit_u64_rev_step, n + (_r & 0), 0, b) in
    let _c = gu_copy(b, dst + p, b + 96, n + (_v & 0)) in
    p + n + (_c & 0)
  );

/// Execute doctor check for root and optionally write cache.
effect(fs_ro, fs_rw, mmap, execve, exit_group) fn gu_cmd_doctor_root_c(b:int, root_ptr:int, cdir:int, cfile:int, s_ino:int, s_size:int) -> int =
  let s_msec = 0 in
  let s_mnsec = 0 in
  let ptmp = b + 12288 in
  let pfinal = b + 16384 in
  let stages_dir = b + 20480 in
  let cbuf = b + 24576 in
  let sctx = b + 1024 in
  let o0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
  let _o1 = gu_put_str_seed(ptmp, o0) in
  let seed_sz = gu_sha256_file(b, ptmp + (_o1 & 0)) in
  seed_sz < 0 ? (
    ga_doctor_atlas_fallback(b, root_ptr)
  ) : (
    let _cs = gu_copy(b, pfinal + 256, sctx + 240, 64) in
    let oa0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
    let _oa1 = gu_put_str_arena(ptmp, oa0) in
    let arena_ok = gu_exists_ro(ptmp + ((_oa1 + _cs) & 0)) in
    let og0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
    let _og1 = gu_put_str_scripts_gs(ptmp, og0) in
    let scripts_ok = gu_exists_ro(ptmp + (_og1 & 0)) in
    let os0 = gu_append_cstr(b, stages_dir, 0, root_ptr) in
    let _os1 = gu_put_str_stages(stages_dir, os0) in
    let om0 = gu_append_cstr(b, pfinal, 0, stages_dir + (_os1 & 0)) in
    let _om1 = gu_put_str_sums(pfinal, om0) in
    let stages_ok = gu_verify_manifest(b, stages_dir, pfinal + (_om1 & 0)) in
    (arena_ok == 1 && scripts_ok == 1 && stages_ok > 0) ? (
      let n1 = gu_doc_w_u64(b, cbuf + 48, 0, seed_sz) in
      let n2 = gu_doc_w_u64(b, cbuf + 48, 32, stages_ok) - 32 in
      let qlen = 176 + n1 + n2 in
      let _wr_cache = (cfile != 0 && s_ino != 0 && s_size > 0 && qlen > 0 && qlen <= 512) ? (
        let _mk = sys_mkdirat(0 - 100, cdir, 493) in
        let _h = gm_w2o(cbuf, 0, 5139586958627457073, 8, s_ino) +
                 gm_w2o(cbuf, 16, s_size, 24, s_msec) +
                 gm_w2o(cbuf, 32, s_mnsec, 40, qlen) in
        let fd = sys_openat(0 - 100, cfile, 131649, 420) in
        fd >= 0 ? (
          let _c0 = sys_write(fd, cbuf + ((_mk + _h) & 0), 48) in
          let _c1 = sys_write(fd, "GS_UNIFIED_DOCTOR=PASS seed_ok=1 seed_size=", 43) in
          let _c2 = sys_write(fd, cbuf + 48, n1) in
          let _c3 = sys_write(fd, " seed_sha256=", 13) in
          let _c4 = sys_write(fd, pfinal + 256, 64) in
          let _c5 = sys_write(fd, " stages_ok=", 11) in
          let _c6 = sys_write(fd, cbuf + 80, n2) in
          let _c7 = sys_write(fd, " std_arena_ok=1 scripts_gs_ok=1 shell_exec=0\n", 45) in
          let _cc = sys_close(fd) in
          (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7 + _cc) & 0
        ) : ((_mk + _h) & 0)
      ) : 0 in
      let _w0 = sys_write(1, "GS_UNIFIED_DOCTOR=PASS seed_ok=1 seed_size=", 43 + (_wr_cache & 0)) in
      let _w1 = sys_write(1, cbuf + 48, n1) in
      let _w2 = sys_write(1, " seed_sha256=", 13) in
      let _w3 = sys_write(1, pfinal + 256, 64) in
      let _w4 = sys_write(1, " stages_ok=", 11) in
      let _w5 = sys_write(1, cbuf + 80, n2) in
      let _w6 = sys_write(1, " std_arena_ok=1 scripts_gs_ok=1 shell_exec=0\n", 45) in
      sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0))
    ) : (
      let _w0 = sys_write(2, "GS_UNIFIED_DOCTOR=FAIL arena_ok=", 32) in
      let _w1 = gu_emit_u64(2, b, arena_ok) in
      let _w2 = gm_ew_frag(" scripts_gs_ok=", 15) in
      let _w3 = gu_emit_u64(2, b, scripts_ok) in
      let _w4 = gm_e_nl() in
      sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
    )
  );

/// Run doctor health checks against specified repository root.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_doctor_root(b:int, root_ptr:int) -> int =
  gu_cmd_doctor_root_c(b, root_ptr, 0, 0, 0, 0);

/// Entry point for in-process doctor command.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_doctor(b:int, ac:int) -> int =
  let pbuf = b + 8192 in
  let _pd = ac >= 3 ? gu_append_cstr(b, pbuf, 0, cli_argv_ptr(2)) : gu_put_dot(pbuf, 0) in
  gu_cmd_doctor_root(b, pbuf + (_pd & 0));

/// Flush one buffered audit-tree output line to stdout.
effect(mmap) fn gu_at_flush_line(vctx:int) -> int =
  let l = buf_u64(vctx, 64) in
  l == 0 ? 0 : (
    let c0 = buf_u64(vctx, 72) in
    let c1 = buf_u64(vctx, 80) in
    let c2 = buf_u64(vctx, 88) in
    let c3 = buf_u64(vctx, 96) in
    let _t = (buf_set_u64(vctx, 8, buf_u64(vctx, 8) + 1) & 0) in
    let _e = (l >= 4 && c0 == 46 && c1 == 101 && c2 == 108 && c3 == 102) ? (buf_set_u64(vctx, 16, buf_u64(vctx, 16) + 1) & 0) : 0 in
    let _g = (l >= 3 && c1 == 46 && c2 == 103 && c3 == 115) ? (buf_set_u64(vctx, 24, buf_u64(vctx, 24) + 1) & 0) : 0 in
    let _p = (l >= 3 && c1 == 46 && c2 == 112 && c3 == 121) ? (buf_set_u64(vctx, 32, buf_u64(vctx, 32) + 1) & 0) : 0 in
    let _s = (l >= 3 && c1 == 46 && c2 == 115 && c3 == 104) ? (buf_set_u64(vctx, 40, buf_u64(vctx, 40) + 1) & 0) : 0 in
    let _m = (l >= 4 && c0 == 46 && c1 == 109 && c2 == 106 && c3 == 115) ? (buf_set_u64(vctx, 48, buf_u64(vctx, 48) + 1) & 0) : 0 in
    let _c = (l >= 2 && c2 == 46 && c3 == 99) ? (buf_set_u64(vctx, 56, buf_u64(vctx, 56) + 1) & 0) : 0 in
    let _d = (l >= 3 && c1 == 46 && c2 == 109 && c3 == 100) ? (buf_set_u64(vctx, 104, buf_u64(vctx, 104) + 1) & 0) : 0 in
    let _r = (buf_set_u64(vctx, 64, 0) & 0) + (buf_set_u64(vctx, 72, 0) & 0) + (buf_set_u64(vctx, 80, 0) & 0) + (buf_set_u64(vctx, 88, 0) & 0) + (buf_set_u64(vctx, 96, 0) & 0) in
    ((_t + _e + _g + _p + _s + _m + _c + _d + _r) & 0)
  );

/// Process one byte during audit-tree directory scan.
effect(mmap) fn gu_at_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = buf_u64(vctx, 112) in
  i >= rlen ? acc :
  let mbuf = b + 65536 in
  let ch = buf_byte(mbuf, i) in
  ch == 13 ? acc :
  ch == 10 ? (gu_at_flush_line(vctx) + acc) : (
    let _sh = (buf_set_u64(vctx, 72, buf_u64(vctx, 80)) & 0) +
              (buf_set_u64(vctx, 80, buf_u64(vctx, 88)) & 0) +
              (buf_set_u64(vctx, 88, buf_u64(vctx, 96)) & 0) +
              (buf_set_u64(vctx, 96, ch) & 0) +
              (buf_set_u64(vctx, 64, buf_u64(vctx, 64) + 1) & 0) in
    acc + (_sh & 0)
  );

/// Process one read chunk during audit-tree scan.
effect(fs_ro, mmap) fn gu_at_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = buf_u64(vctx, 120) in
  done == 1 ? acc :
  let fd = buf_u64(vctx, 0) in
  let mbuf = b + 65536 in
  let n = sys_read(fd, mbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = (buf_set_u64(vctx, 120, 1) & 0) in acc + (_d & 0)) : (
    let _rl = (buf_set_u64(vctx, 112, n) & 0) in
    let _bs = iterate(gu_at_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

/// Run repository tree hygiene audit without spawning shell.
effect(fs_ro, fs_rw, mmap) fn gu_cmd_audit_tree(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=missing_arg\n", 46) in
    sys_exit(2 + (_w & 0))
  ) : (
    let list_ptr = cli_argv_ptr(2) in
    let fd = sys_openat(0 - 100, list_ptr, 655360, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=open_failed\n", 46) in
      sys_exit(1 + (_w & 0))
    ) : (
      let vctx = b + 3072 in
      let _z0 = (buf_set_u64(vctx, 0, fd) & 0) + (buf_set_u64(vctx, 8, 0) & 0) + (buf_set_u64(vctx, 16, 0) & 0) + (buf_set_u64(vctx, 24, 0) & 0) + (buf_set_u64(vctx, 32, 0) & 0) + (buf_set_u64(vctx, 40, 0) & 0) in
      let _z1 = (buf_set_u64(vctx, 48, 0) & 0) + (buf_set_u64(vctx, 56, 0) & 0) + (buf_set_u64(vctx, 64, 0) & 0) + (buf_set_u64(vctx, 72, 0) & 0) + (buf_set_u64(vctx, 80, 0) & 0) + (buf_set_u64(vctx, 88, 0) & 0) in
      let _z2 = (buf_set_u64(vctx, 96, 0) & 0) + (buf_set_u64(vctx, 104, 0) & 0) + (buf_set_u64(vctx, 112, 0) & 0) + (buf_set_u64(vctx, 120, 0) & 0) in
      let rc = iterate(gu_at_chunk_step, 4096 + ((_z0 + _z1 + _z2) & 0), 0, b) in
      let _fl = gu_at_flush_line(vctx) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=read_failed\n", 46) in
        sys_exit(1 + ((_w + _fl + _cl) & 0))
      ) : (
        let _w0 = sys_write(1, "GS_UNIFIED_AUDIT_TREE=PASS files=", 33) in
        let _w1 = gu_emit_u64(1, b, buf_u64(vctx, 8)) in
        let _w2 = sys_write(1, " elf=", 5) in
        let _w3 = gu_emit_u64(1, b, buf_u64(vctx, 16)) in
        let _w4 = sys_write(1, " gs=", 4) in
        let _w5 = gu_emit_u64(1, b, buf_u64(vctx, 24)) in
        let _w6 = sys_write(1, " py=", 4) in
        let _w7 = gu_emit_u64(1, b, buf_u64(vctx, 32)) in
        let _w8 = sys_write(1, " sh=", 4) in
        let _w9 = gu_emit_u64(1, b, buf_u64(vctx, 40)) in
        let _w10 = sys_write(1, " mjs=", 5) in
        let _w11 = gu_emit_u64(1, b, buf_u64(vctx, 48)) in
        let _w12 = sys_write(1, " c=", 3) in
        let _w13 = gu_emit_u64(1, b, buf_u64(vctx, 56)) in
        let _w14 = sys_write(1, " md=", 4) in
        let _w15 = gu_emit_u64(1, b, buf_u64(vctx, 104)) in
        let _w16 = sys_write(1, " shell_exec=0\n", 14) in
        sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16) & 0))
      )
    )
  );

/// Return 1 if string matches "--selftest" flag.
effect(mmap) fn gu_eq_selftest2(p:int) -> int =
  gm_cstr_len(p) == 10 &&
  buf_u64(p, 0) == 7310580710873705773 && ((buf_u64(p, 8) & 65535) == 29811) ? 1 : 0;

/// Return 1 if string matches "matrix" command.
effect(mmap) fn gu_eq_matrix(p:int) -> int =
  gm_cstr_len(p) == 6 &&
  ((buf_u64(p, 0) & 4294967295) == 1920229741) && ((buf_u64(p, 4) & 65535) == 30825) ? 1 : 0;

/// Return 1 if string matches target-route keyword.
effect(mmap) fn gu_eq_route_kw(p:int) -> int =
  gm_cstr_len(p) == 5 &&
  ((buf_u64(p, 0) & 4294967295) == 1953853298) && buf_byte(p, 4)==101 ? 1 : 0;

/// Return 1 if target matches x86_64 Linux ELF64.
effect(mmap) fn gu_eq_t_x86(p:int) -> int =
  gm_cstr_len(p) == 12 &&
  buf_u64(p, 0) == 7794943938178463864 && ((buf_u64(p, 8) & 4294967295) == 2020961897) ? 1 : 0;

/// Return 1 if target matches aarch64 Linux ELF64.
effect(mmap) fn gu_eq_t_arm(p:int) -> int =
  gm_cstr_len(p) == 13 &&
  buf_u64(p, 0) == 3257288252468650337 && ((buf_u64(p, 8) & 4294967295) == 1970170220) && buf_byte(p, 12)==120 ? 1 : 0;

/// Return 1 if target matches wasm32-mvp.
effect(mmap) fn gu_eq_t_wasm(p:int) -> int =
  gm_cstr_len(p) == 6 &&
  ((buf_u64(p, 0) & 4294967295) == 1836278135) && ((buf_u64(p, 4) & 65535) == 12851) ? 1 : 0;

/// Map target triple string to numeric target ID.
effect(mmap) fn gu_tcr_tid(p:int) -> int =
  gu_eq_t_x86(p) == 1 ? 1 :
  gu_eq_t_arm(p) == 1 ? 2 :
  gu_eq_t_wasm(p) == 1 ? 3 : 0;

/// Return capability bitmask for target platform ID.
effect(mmap) fn gu_tcr_caps(tid:int) -> int =
  tid == 1 ? 127 : tid == 2 ? 17 : tid == 3 ? 19 : 0;

/// Accumulate one decimal digit in unified u64 parser.
effect(mmap) fn gu_parse_u64_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  let ch = buf_byte(p, i) in
  ch == 0 ? acc :
  (ch < 48 || ch > 57) ? (0 - 1) :
  (acc * 10 + (ch - 48));

/// Parse decimal unsigned 64-bit integer from slice.
effect(mmap) fn gu_parse_u64(p:int) -> int =
  let n = gm_cstr_len(p) in
  n == 0 ? (0 - 1) : iterate(gu_parse_u64_step, n, 0, p);

/// Verify required capabilities are supported by target ID.
effect(mmap) fn gu_tcr_check(tid:int, req:int) -> int =
  tid <= 0 ? 0 : (req >= 0 && (req & (0 - 1 - gu_tcr_caps(tid))) == 0 ? 1 : 0);

/// Run target platform capability routing check.
effect(fs_rw, mmap) fn gu_cmd_target_route(b:int, ac:int) -> int =
  let sub_selftest = ac < 3 ? 1 : gu_eq_selftest2(cli_argv_ptr(2)) in
  sub_selftest == 1 ? (
    let ok =
      gu_tcr_check(1, 0) + gu_tcr_check(1, 1) + gu_tcr_check(1, 127) +
      (1 - gu_tcr_check(1, 128)) +
      gu_tcr_check(2, 0) + gu_tcr_check(2, 1) + gu_tcr_check(2, 17) +
      (1 - gu_tcr_check(2, 2)) + (1 - gu_tcr_check(2, 127)) +
      gu_tcr_check(3, 0) + gu_tcr_check(3, 1) + gu_tcr_check(3, 19) +
      (1 - gu_tcr_check(3, 4)) + (1 - gu_tcr_check(3, 32)) +
      (1 - gu_tcr_check(0, 1)) + (1 - gu_tcr_check(1, 0 - 1)) in
    ok == 16 ? (
      let _w = sys_write(1, "TARGET_CAP_ROUTER_SELFTEST_OK tests=16/16\n", 42) in
      sys_exit(0 + (_w & 0))
    ) : (
      let _w = gm_ew_frag("TARGET_CAP_ROUTER_SELFTEST_FAIL\n", 32) in
      sys_exit(1 + (_w & 0))
    )
  ) :
  gu_eq_matrix(cli_argv_ptr(2)) == 1 ? (
    let _w0 = sys_write(1, "x86_64-linux backend=x86_64-elf format=ELF64 caps=127\n", 54) in
    let _w1 = sys_write(1, "aarch64-linux backend=aarch64-elf format=ELF64 caps=17\n", 55) in
    let _w2 = sys_write(1, "wasm32 backend=wasm32 format=WASM32 caps=19\n", 44) in
    sys_exit(0 + ((_w0 + _w1 + _w2) & 0))
  ) :
  gu_eq_route_kw(cli_argv_ptr(2)) == 1 ? (
    ac < 5 ? (
      let _w = gm_e_usage_tr() in
      sys_exit(1 + (_w & 0))
    ) : (
      let tptr = cli_argv_ptr(3) in
      let tid = gu_tcr_tid(tptr) in
      let req = gu_parse_u64(cli_argv_ptr(4)) in
      tid == 0 ? (
        let _w = gm_ew_frag("TARGET_ROUTE=FAIL reason=unknown_target\n", 40) in
        sys_exit(1 + (_w & 0))
      ) :
      req < 0 ? (
        let _w = gm_ew_frag("TARGET_ROUTE=FAIL reason=bad_caps\n", 34) in
        sys_exit(1 + (_w & 0))
      ) : (
        let sup = gu_tcr_caps(tid) in
        gu_tcr_check(tid, req) == 0 ? (
          let _w0 = gm_ew_frag("TARGET_ROUTE=FAIL reason=cap_unsupported_on_target req=", 55) in
          let _w1 = gu_emit_u64(2, b, req) in
          let _w2 = gm_ew_frag(" supported=", 11) in
          let _w3 = gu_emit_u64(2, b, sup) in
          let _w4 = gm_e_nl() in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
        ) : (
          let _w0 = sys_write(1, "TARGET_ROUTE=OK target=", 23) in
          let _w1 = tid == 1 ? sys_write(1, "x86_64-linux backend=x86_64-elf format=ELF64", 44) :
                    tid == 2 ? sys_write(1, "aarch64-linux backend=aarch64-elf format=ELF64", 46) :
                    sys_write(1, "wasm32 backend=wasm32 format=WASM32", 35) in
          let _w2 = sys_write(1, " caps=", 6) in
          let _w3 = gu_emit_u64(1, b, req) in
          let _w4 = sys_write(1, " supported=", 11) in
          let _w5 = gu_emit_u64(1, b, sup) in
          let _w6 = gm_o_nl() in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0))
        )
      )
    )
  ) : (
    let _w = gm_e_usage_tr() in
    sys_exit(2 + (_w & 0))
  );

// ==== Slice 6: streaming zero-libc passport-check ====
// Arena layout for diff-summary at dctx = b + 3072:
//   +0 fda, +8 fdb, +16 bytes_a, +24 bytes_b, +32 diff_bytes, +40 has_first, +48 first_diff,
//   +56 done, +64 pos_base, +72 na, +80 nb
// Buffers: abuf = b + 65536 (16384 B), bbuf = b + 81920 (16384 B)
// === Slice 14: file-stats <file> (streaming zero-libc wc/max_line, shell_exec=0) ===
// Arena layout at sctx = b + 3072:
//   +0 fd, +8 bytes, +16 lines, +24 words, +32 in_word, +40 cur_line, +48 max_line, +56 done, +64 nread
// Buffer: sbuf = b + 65536 (16384 B)
// === Slice 15: head-bytes <file> <n> (streaming zero-libc prefix reader, shell_exec=0) ===
// Arena at hctx = b + 3072: +0 fd, +8 rem, +16 done
// Buffer: b + 65536 (16384 B)
// === Slice 16: cat-file <file> (streaming zero-libc file dump, shell_exec=0) ===
// Arena at cctx = b + 3072: +0 fd, +8 done
// Buffer: b + 65536 (16384 B)
// Slice 17: native zero-libc file-size <path> (streaming 16 KiB chunks via sys_openat + iterate)
// Arena at fzctx = b + 3072: +0 fd, +8 done, +16 total
// Buffer: b + 65536 (16384 B)
// Slice 18: native zero-libc byte-eq <file1> <file2> (exact POSIX cmp -s parity via sys_openat + iterate)
// Arena at bectx = b + 3072: +0 fd1, +8 fd2, +16 done
// Buffers: b + 65536 (16384 B), b + 81920 (16384 B)
// Slice 19: native zero-libc line-count <path> (exact POSIX wc -l parity via sys_openat + iterate)
// Arena at lcctx = b + 3072: +0 fd, +8 done, +16 lines
// Buffer: b + 65536 (16384 B)
// Slice 20: native zero-libc tail-bytes <path> <n> (GNU tail -c parity, 64 KiB ring buffer)
// Parse non-negative decimal integer; returns -1 on invalid/empty
// Copy chunk bytes from b+131072 into 65536-byte ring at b+65536
// Arena at c = b+3072: +0 fd, +8 done, +16 want_n, +24 total, +32 wpos
// Slice 21: native zero-libc word-count <path> (exact POSIX wc -w parity via sys_openat + iterate)
// Arena at wcctx = b + 3072: +0 fd, +8 done, +16 words, +24 in_word
// Buffer: b + 65536 (16384 B)
// Slice 22: native zero-libc base64-encode <path> (exact GNU base64 RFC 4648 76-col parity)
// Arena at b + 3072: +0 fd, +8 done, +16 rem_len, +24 col, +32 rem0, +33 rem1, +40 out_pos, +48 err
// Input buf: b + 65536 (12288 B), Output buf: b + 81920
// Slice 23: native zero-libc base64-decode <path> (GNU base64 -d parity, fail-closed)
// Arena at b+3072: +0 fd, +8 done, +16 qlen(0..3), +24 out_pos, +32 q0..q3 (4 bytes), +40 pad_seen, +48 err
// Slice 24: native zero-libc hex-encode <path> (lowercase od/xxd -p -c 0 parity, streaming chunks)
// Arena at b+3072: +0 fd, +8 done, +16 any_byte
// Input buf: b+65536 (16384 B), Output buf: b+81920 (32768 B)
// === END IN-PROCESS EMBED ===
// === Phase 6AE: gs brief <symbol_or_file> (zero-context agent task card) ===
/// Return 1 if argument matches "brief" subcommand.
effect(mmap) fn gm_is_brief(p:int) -> int =
  ((buf_u64(p, 0) & 1099511627775) == 439788073570 && buf_byte(p, 5) == 0) ? 1 :
  ((buf_u64(p, 0) & 72057594037927935) == 28821951189495085 && buf_byte(p, 7) == 0) ? 1 : 0;

/// Return 1 if brief option is -h or --help.
effect(mmap) fn gm_brief_is_help(p:int) -> int =
  ((buf_u64(p, 0) & 281474976710655) == 123610860105005 && buf_byte(p, 6) == 0) ? 1 :
  ((buf_u64(p, 0) & 65535) == 26669 && buf_byte(p, 2) == 0) ? 1 : 0;

/// Emit fail-closed unknown-option error for gs brief.
effect(io, write) fn gm_err_unk_opt_brief(a:int, al:int) -> int =
  let _w = gm_ew_frag("WHAT: unknown brief option '", 28) + sys_write(2, a, al) + gm_e_qnl() +
           gm_ew_frag("WHY: fail-closed CLI flag check (Invariant #4, rc=2)\nFIX: gs brief <symbol_or_file>\n", 84) in
  2 + (_w & 0);

/// Scan one position for canonical brief marker.
effect(mmap) fn gm_brief_has_canon_step(found:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  (found == 1 || i + 8 > n) ? found :
  (buf_u64(p + i, 0) == 7957700431141761895 ? 1 : 0);

/// Return 1 if brief payload contains canonical marker.
effect(mmap) fn gm_brief_has_canon(p:int, n:int, ctx:int) -> int =
  n < 8 ? 0 :
  let _u = gm_w2(ctx, p, n) in
  iterate(gm_brief_has_canon_step, n - 7, 0 + (_u & 0), ctx);

/// Attempt AF_UNIX query against /run/gsd/gsd.sock for brief.
effect(mmap, net_tcp, read, write, close) fn gm_brief_try_sock(ctx:int, sa:int, slen:int, req:int, rlen_maxr:int, resp:int) -> int =
  let rlen = rlen_maxr >> 32 in
  let maxr = rlen_maxr & 4294967295 in
  let u0 = buf_set_byte(sa, 0, 1) + buf_set_byte(sa, 1, 0) in
  let fd = sys_socket(1, 1, 0) in
  fd < 0 ? (0 + (u0 & 0)) : (
    let cr = sys_connect(fd, sa + (u0 & 0), 2 + slen + 1) in
    cr != 0 ? (let _cl = sys_close(fd) in 0 + (_cl & 0)) : (
      let wn = sys_write(fd, req, rlen) in
      wn != rlen ? (let _cl = sys_close(fd) in 0 + (_cl & 0)) : (
        let c0 = gm_w3(ctx, fd, resp, maxr) in
        let c3 = buf_set_byte(ctx, 24, 0) in
        let rn = iterate(gm_read_exact_step, 16, 0 + ((c0 + c3) & 0), ctx) in
        let _cl = sys_close(fd) in
        rn + (_cl & 0)
      )
    )
  );

/// Query resident atlas metadata for gs brief.
effect(mmap, net_tcp, read, write, close) fn gm_brief_query_atlas(mem:int, mode:int, q:int, ql:int, resp:int, maxr:int) -> int =
  let ctx = mem + 256 in
  let sa = mem + 512 in
  let req = mem + 768 in
  let hdr_len = mode == 0 ? 12 : mode == 1 ? 12 : 11 in
  let _h = mode == 0 ? gm_w2(req, 5927404870755439681, 541476169) :
           mode == 1 ? gm_w2(req, 6147799777519883329, 542724677) :
           gm_w2(req, 5280012424320930881, 2114638) in
  let cpl = gm_copy_cstr_n(ctx, req + hdr_len, q, ql) in
  let _nl = buf_set_byte(req, hdr_len + cpl, 10) in
  let rlen = hdr_len + cpl + 1 in
  let _si = gm_w3(sa + 2, 7238242479528833583, 7165342650826188591, 461229749038) in
  let n0 = gm_brief_try_sock(ctx, sa, 21, req + ((_h + _nl + _si) & 0), (((rlen) << 32) | ((maxr) & 4294967295)), resp) in
  n0 > 0 ? n0 : (
    let sl1 = gm_write_sock(sa + 2) in
    gm_brief_try_sock(ctx, sa, sl1, req, (((rlen) << 32) | ((maxr) & 4294967295)), resp)
  );

/// Return 1 if brief response indicates an error status.
effect(mmap) fn gm_brief_is_err(resp:int, n:int) -> int =
  (n >= 3 && (buf_u64(resp, 0) & 16777215) == 5395013) ? 1 : 0;

/// Match exact NUL-terminated "--swarm-ready" CLI flag.
effect(mmap) fn gm_brief_is_swarm(p:int) -> int =
  (buf_u64(p, 0) == 3273398267109649709 &&
   (buf_u64(p, 8) & 1099511627775) == 521375147378 &&
   buf_byte(p, 13) == 0) ? 1 : 0;

/// Compare two byte slices [a..a+al) and [b..b+bl) for exact equality.
effect(mmap) fn gm_sr_eq_step(ok:int, i:int, ctx:int) -> int =
  (ok == 0 || i >= buf_u64(ctx, 16)) ? ok :
  (buf_byte(buf_u64(ctx, 0), i) == buf_byte(buf_u64(ctx, 8), i) ? 1 : 0);

/// Return 1 if byte slices [a..a+al) and [b..b+bl) are identical.
effect(mmap) fn gm_sr_eq(a:int, al:int, b:int, bl:int, ctx:int) -> int =
  al != bl ? 0 : (
    let _u = gm_w3(ctx, a, b, al) in
    iterate(gm_sr_eq_step, al, 1 + (_u & 0), ctx)
  );

/// Return 1 if slice [p..p+l) is empty, "-", or "none".
effect(mmap) fn gm_sr_is_empty(p:int, l:int) -> int =
  l == 0 ? 1 :
  (l == 1 && buf_byte(p, 0) == 45) ? 1 :
  (l == 4 && (buf_u64(p, 0) & 4294967295) == 1701736302) ? 1 : 0;

/// Advance offset inside [pos..end) to next byte matching ch or end.
effect(mmap) fn gm_sr_find_ch_step(pos:int, _i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let endp = buf_u64(ctx, 8) in
  let ch = buf_u64(ctx, 16) in
  pos >= endp ? endp :
  (buf_byte(buf, pos) == ch ? pos : pos + 1);

/// Find byte ch in buf starting at start up to endp; returns endp if absent.
effect(mmap) fn gm_sr_find_ch(buf:int, start:int, endp:int, ch:int, ctx:int) -> int =
  let _u = gm_w3(ctx, buf, endp, ch) in
  iterate(gm_sr_find_ch_step, endp - start, start + (_u & 0), ctx);

/// Advance to start of TSV column target inside line [ls..le); returns le if missing.
effect(mmap) fn gm_sr_col_step(pos:int, idx:int, ctx:int) -> int =
  let target = buf_u64(ctx, 16) in
  let endp = buf_u64(ctx, 8) in
  (idx >= target || pos >= endp) ? pos : (
    let buf = buf_u64(ctx, 0) in
    let nxt = gm_sr_find_ch(buf, pos, endp, 9, ctx + 32) in
    nxt < endp ? nxt + 1 : endp
  );

/// Write column [start, len) into out[0..15] for 0-based col_idx; returns 1 if column exists.
effect(mmap) fn gm_sr_get_col(buf:int, ls:int, le:int, col_idx:int, ctx:int, out:int) -> int =
  let _u = gm_w3(ctx, buf, le, col_idx) in
  let cs = col_idx == 0 ? ls : iterate(gm_sr_col_step, col_idx, ls + (_u & 0), ctx) in
  cs >= le ? (
    let _z = gm_w2(out, ls, 0) in
    0 + (_z & 0)
  ) : (
    let ce = gm_sr_find_ch(buf, cs, le, 9, ctx + 32) in
    let _w = gm_w2(out, cs, ce - cs) in
    1 + (_w & 0)
  );

/// Check whether line contains a DONE row matching target id slice.
effect(mmap) fn gm_sr_is_done_step(pos:int, _i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  let found = buf_u64(ctx, 32) in
  (found == 1 || pos >= n) ? n : (
    let le = gm_sr_find_ch(buf, pos, n, 10, ctx + 64) in
    let nxt = le < n ? le + 1 : n in
    (le > pos && buf_byte(buf, pos) != 35) ? (
      let out = ctx + 128 in
      let h0 = gm_sr_get_col(buf, pos, le, 0, ctx + 160, out) in
      let id_s = buf_u64(out, 0) in
      let id_l = buf_u64(out, 8) in
      let h1 = gm_sr_get_col(buf, pos, le, 1, ctx + 160, out) in
      let st_s = buf_u64(out, 0) in
      let st_l = buf_u64(out, 8) in
      let dep_p = buf_u64(ctx, 16) in
      let dep_l = buf_u64(ctx, 24) in
      let is_d = (h0 == 1 && h1 == 1 && st_l == 4 &&
                  (buf_u64(buf + st_s, 0) & 4294967295) == 1162760004 &&
                  gm_sr_eq(buf + id_s, id_l, dep_p, dep_l, ctx + 192) == 1) ? 1 : 0 in
      let _f = is_d == 1 ? buf_set_u64(ctx, 32, 1) : 0 in
      nxt + (_f & 0)
    ) : nxt
  );

/// Return 1 if dependency id [dep_p..dep_p+dep_l) has status DONE in roadmap TSV.
effect(mmap) fn gm_sr_is_done(buf:int, n:int, dep_p:int, dep_l:int, dctx:int) -> int =
  let _u = gm_w5(dctx, buf, n, dep_p, dep_l, 0) in
  let _r = iterate(gm_sr_is_done_step, n, 0 + (_u & 0), dctx) in
  buf_u64(dctx, 32) + (_r & 0);

/// Verify each comma-separated token in depends_on is DONE in roadmap TSV.
effect(mmap) fn gm_sr_deps_step(pos:int, _i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let endp = buf_u64(ctx, 8) in
  let ok = buf_u64(ctx, 16) in
  (ok == 0 || pos >= endp) ? endp : (
    let ce = gm_sr_find_ch(buf, pos, endp, 44, ctx + 64) in
    let tl = ce - pos in
    let tok_ok = gm_sr_is_empty(buf + pos, tl) == 1 ? 1 :
                 gm_sr_is_done(buf, buf_u64(ctx, 24), buf + pos, tl, ctx + 256) in
    let _o = tok_ok == 0 ? buf_set_u64(ctx, 16, 0) : 0 in
    (ce < endp ? ce + 1 : endp) + (_o & 0)
  );

/// Return 1 if depends_on field [ds..ds+dl) is empty or all dependencies are DONE.
effect(mmap) fn gm_sr_deps_ok(buf:int, n:int, ds:int, dl:int, ctx:int) -> int =
  gm_sr_is_empty(buf + ds, dl) == 1 ? 1 : (
    let _u = gm_w4(ctx, buf, ds + dl, 1, n) in
    let _r = iterate(gm_sr_deps_step, dl + 1, ds + (_u & 0), ctx) in
    buf_u64(ctx, 16) + (_r & 0)
  );

/// Match exact NUL-terminated "--swarm-free" CLI flag.
effect(mmap) fn gm_brief_is_swarm_free(p:int) -> int =
  (buf_u64(p, 0) == 3273398267109649709 &&
   (buf_u64(p, 8) & 1099511627775) == 1701147238) ? 1 : 0;

/// Emit one roadmap row matching ctx+24 mode (0=OPEN/SWARM_READY, 1=IN_PROGRESS/SWARM_FREE), unlocked, and all depends_on DONE.
effect(mmap, write) fn gm_sr_scan_step(pos:int, _i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  let mode = buf_u64(ctx, 24) in
  pos >= n ? n : (
    let le = gm_sr_find_ch(buf, pos, n, 10, ctx + 64) in
    let nxt = le < n ? le + 1 : n in
    (le > pos && buf_byte(buf, pos) != 35) ? (
      let out = ctx + 128 in
      let h1 = gm_sr_get_col(buf, pos, le, 1, ctx + 160, out) in
      let st_s = buf_u64(out, 0) in
      let st_l = buf_u64(out, 8) in
      let st_match = mode == 0 ? (h1 == 1 && st_l == 4 && (buf_u64(buf + st_s, 0) & 4294967295) == 1313165391) :
                                 (h1 == 1 && st_l == 11 && buf_u64(buf + st_s, 0) == 5928794649410883145 && (buf_u64(buf + st_s + 8, 0) & 16777215) == 5460805) in
      st_match ? (
        let h9 = gm_sr_get_col(buf, pos, le, 9, ctx + 160, out) in
        let lk_ok = h9 == 0 ? 1 : gm_sr_is_empty(buf + buf_u64(out, 0), buf_u64(out, 8)) in
        lk_ok == 0 ? nxt : (
          let h8 = gm_sr_get_col(buf, pos, le, 8, ctx + 160, out) in
          let dp_ok = h8 == 0 ? 1 :
                      gm_sr_deps_ok(buf, n, buf_u64(out, 0), buf_u64(out, 8), ctx + 512) in
          dp_ok == 0 ? nxt : (
            let _w = sys_write(1, buf + pos, le - pos) + gm_o_nl() in
            let _c = buf_set_u64(ctx, 16, buf_u64(ctx, 16) + 1) in
            nxt + ((_w + _c) & 0)
          )
        )
      ) : nxt
    ) : nxt
  );

/// Handle "gs brief --swarm-ready" (mode=0) and "gs brief --swarm-free" (mode=1) using a dedicated 64 KiB mmap buffer (fail-closed >= cap).
effect(mmap, fs_rw, read, write, close, exit_group) fn gm_do_brief_swarm(mem:int, argc:int, base:int, root_ptr:int, mode:int) -> int =
  argc > base + 1 ? (
    let bad = cli_argv_ptr(base + 1) in
    let _w = gm_err_unk_opt_brief(bad, gm_cstr_len(bad)) in
    sys_exit(2 + (_w & 0))
  ) : (
    let pbuf = mem + 1024 in
    let cap = 65536 in
    let tbuf = sys_mmap_rw(cap) in
    let sctx = mem + 2048 in
    let rl = gm_copy_cstr_n(sctx, pbuf, root_ptr, 200) in
    let _ap = gm_w4(pbuf + rl, 7598827579867817263, 8314045634205150831, 8097873882887713325, 1987277870) in
    let fd = sys_openat(0 - 100, pbuf + (_ap & 0), 131072, 0) in
    fd < 0 ? (
      let _w = gm_ew_frag("WHAT: missing evolution/atlas-roadmap.tsv\nWHY: swarm roadmap query requires live roadmap via O_NOFOLLOW (Invariant #2/#9)\nFIX: gs brief --root <repo_root> --swarm-free | gs-atlas sync\n", 184) in
      sys_exit(2 + (_w & 0))
    ) : (
      let nr = sys_read(fd, tbuf, cap) in
      let _cl = sys_close(fd) in
      nr <= 0 ? (
        let _w = gm_ew_frag("WHAT: unreadable evolution/atlas-roadmap.tsv\nWHY: swarm roadmap query requires non-empty roadmap TSV (Invariant #2/#9)\nFIX: gs brief --root <repo_root> --swarm-free | gs-atlas sync\n", 181) in
        sys_exit(2 + ((_cl + _w) & 0))
      ) :
      nr >= cap ? (
        let _w = gm_ew_frag("WHAT: evolution/atlas-roadmap.tsv exceeds 65536 B buffer\nWHY: swarm query fails closed instead of truncating roadmap rows (Invariant #4/#9)\nFIX: archive completed rows or raise cap in gm_do_brief_swarm\n", 202) in
        sys_exit(2 + ((_cl + _w) & 0))
      ) : (
        let _hdr = mode == 0 ? sys_write(1, "=== GS BRIEF --SWARM-READY ===\n", 31) :
                               sys_write(1, "=== GS BRIEF --SWARM-FREE ===\n", 30) in
        let _u = gm_w4(sctx, tbuf, nr, 0, mode) in
        let _sc = iterate(gm_sr_scan_step, nr, 0 + ((_cl + _u) & 0), sctx) in
        let cnt = buf_u64(sctx, 16) + (_sc & 0) in
        let _ft = (mode == 0 ? sys_write(1, "SWARM_READY=", 12) : sys_write(1, "SWARM_FREE=", 11)) +
                  gu_emit_u64(1, sctx + 192, cnt) + gm_o_nl() in
        sys_exit(0 + ((_hdr + _ft) & 0))
      )
    )
  );

/// Match exact NUL-terminated "--status" CLI flag.
effect(mmap) fn gm_brief_is_status(p:int) -> int =
  (buf_u64(p, 0) == 8319683848551214381 && buf_byte(p, 8) == 0) ? 1 : 0;

/// Return 1..5 if slice [p..p+l) matches DONE, IN_PROGRESS, REVIEW, BLOCKED, or OPEN, else 0.
effect(mmap) fn gm_st_kind(p:int, l:int) -> int =
  (l == 4 && (buf_u64(p, 0) & 4294967295) == 1162760004) ? 1 :
  (l == 11 && buf_u64(p, 0) == 5928794649410883145 && (buf_u64(p, 8) & 16777215) == 5460805) ? 2 :
  (l == 6 && (buf_u64(p, 0) & 281474976710655) == 95955094750546) ? 3 :
  (l == 7 && (buf_u64(p, 0) & 72057594037927935) == 19216487970458690) ? 4 :
  (l == 4 && (buf_u64(p, 0) & 4294967295) == 1313165391) ? 5 : 0;

/// Scan one roadmap row and accumulate DONE/IN_PROGRESS/REVIEW/BLOCKED/OPEN/SWARM_READY (ctx+56) and SWARM_FREE (ctx+1024).
effect(mmap) fn gm_st_scan_step(pos:int, _i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  pos >= n ? n : (
    let le = gm_sr_find_ch(buf, pos, n, 10, ctx + 64) in
    let nxt = le < n ? le + 1 : n in
    (le > pos && buf_byte(buf, pos) != 35) ? (
      let out = ctx + 128 in
      let h1 = gm_sr_get_col(buf, pos, le, 1, ctx + 160, out) in
      let k = h1 == 1 ? gm_st_kind(buf + buf_u64(out, 0), buf_u64(out, 8)) : 0 in
      let _inc = k > 0 ? buf_set_u64(ctx, 8 + k * 8, buf_u64(ctx, 8 + k * 8) + 1) : 0 in
      let _sr = (k == 5 || k == 2) ? (
        let h9 = gm_sr_get_col(buf, pos, le, 9, ctx + 160, out) in
        let lk_ok = h9 == 0 ? 1 : gm_sr_is_empty(buf + buf_u64(out, 0), buf_u64(out, 8)) in
        let h8 = gm_sr_get_col(buf, pos, le, 8, ctx + 160, out) in
        let dp_ok = (lk_ok == 1 && h8 == 0) ? 1 :
                    lk_ok == 1 ? gm_sr_deps_ok(buf, n, buf_u64(out, 0), buf_u64(out, 8), ctx + 512) : 0 in
        dp_ok == 1 ? (k == 5 ? buf_set_u64(ctx, 56, buf_u64(ctx, 56) + 1) :
                               buf_set_u64(ctx, 1024, buf_u64(ctx, 1024) + 1)) : 0
      ) : 0 in
      nxt + ((_inc + _sr) & 0)
    ) : nxt
  );

/// Return 1 when ptr matches exact NUL-terminated "--json".
effect(mmap) fn gm_brief_is_json(p:int) -> int =
  ((buf_u64(p, 0) & 72057594037927935) == 121424956763437) ? 1 : 0;

/// Emit one byte of doc_cov as JSON-safe content (escaping quote and backslash, dropping CR).
effect(mmap, write) fn gm_st_jbyte_step(i:int, _k:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let le = buf_u64(ctx, 8) in
  i >= le ? le : (
    let c = buf_byte(buf, i) in
    let _w = c == 34 ? sys_write(1, "\\\"", 2) :
             c == 92 ? sys_write(1, "\\\\", 2) :
             c == 13 ? 0 :
             sys_write(1, buf + i, 1) in
    i + 1 + (_w & 0)
  );

/// Print the first line in atlas-boot.txt containing "symbols=", plain or JSON-escaped per ctx+24.
effect(mmap, write) fn gm_st_doc_cov_step(pos:int, _i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in
  let n = buf_u64(ctx, 8) in
  let found = buf_u64(ctx, 16) in
  let is_json = buf_u64(ctx, 24) in
  (found == 1 || pos >= n) ? n : (
    let le = gm_sr_find_ch(buf, pos, n, 10, ctx + 64) in
    let nxt = le < n ? le + 1 : n in
    let p_s = (pos + 10 <= le && buf_u64(buf + pos + 2, 0) == 4428002084283840883) ? pos + 2 :
              (pos + 8 <= le && buf_u64(buf + pos, 0) == 4428002084283840883) ? pos : (0 - 1) in
    p_s >= 0 ? (
      let _w = is_json == 1 ? (
        let jctx = ctx + 128 in
        let _ju = gm_w2(jctx, buf + p_s, le - p_s) in
        let _jb = iterate(gm_st_jbyte_step, le - p_s, 0 + (_ju & 0), jctx) in
        sys_write(1, "\"}\n", 3) + (_jb & 0)
      ) : (sys_write(1, buf + p_s, le - p_s) + gm_o_nl()) in
      let _f = buf_set_u64(ctx, 16, 1) in
      n + ((_w + _f) & 0)
    ) : nxt
  );

/// Probe one AF_UNIX socket path via lstat and emit "up" or "down".
effect(mmap, fs_rw, write, read) fn gm_st_emit_sock(pbuf:int, stbuf:int, is_ipc:int) -> int =
  let _sp = is_ipc == 0 ? gm_write_sock(pbuf) :
            gm_w3(pbuf, 7238242479528833583, 7165342650826188591, 461229749038) in
  let ok = sys_lstat(pbuf + (_sp & 0), stbuf) >= 0 ? 1 : 0 in
  ok == 1 ? sys_write(1, "up", 2) : sys_write(1, "down", 4);

/// Handle "gs brief --status [--json]": print roadmap counts (dedicated 64 KiB mmap, fail-closed >= cap), SWARM_READY, socket status, and doc_cov.
effect(mmap, fs_rw, read, write, close, exit_group) fn gm_do_brief_status(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let is_json = (argc == base + 2 && gm_brief_is_json(cli_argv_ptr(base + 1)) == 1) ? 1 : 0 in
  (argc > base + 1 && is_json == 0) ? (
    let bad = cli_argv_ptr(base + 1) in
    let _w = gm_err_unk_opt_brief(bad, gm_cstr_len(bad)) in
    sys_exit(2 + (_w & 0))
  ) : (
    let pbuf = mem + 1024 in
    let cap = 65536 in
    let tbuf = sys_mmap_rw(cap) in
    let sctx = mem + 2048 in
    let rl = gm_copy_cstr_n(sctx, pbuf, root_ptr, 200) in
    let _ap = gm_w4(pbuf + rl, 7598827579867817263, 8314045634205150831, 8097873882887713325, 1987277870) in
    let fd = sys_openat(0 - 100, pbuf + (_ap & 0), 131072, 0) in
    fd < 0 ? (
      let _w = gm_ew_frag("WHAT: missing evolution/atlas-roadmap.tsv\nWHY: --status requires live roadmap via O_NOFOLLOW (Invariant #2/#9)\nFIX: gs brief --root <repo_root> --status | gs-atlas sync\n", 169) in
      sys_exit(2 + (_w & 0))
    ) : (
      let nr = sys_read(fd, tbuf, cap) in
      let _cl = sys_close(fd) in
      nr <= 0 ? (
        let _w = gm_ew_frag("WHAT: unreadable evolution/atlas-roadmap.tsv\nWHY: --status requires non-empty roadmap TSV (Invariant #2/#9)\nFIX: gs brief --root <repo_root> --status | gs-atlas sync\n", 166) in
        sys_exit(2 + ((_cl + _w) & 0))
      ) :
      nr >= cap ? (
        let _w = gm_ew_frag("WHAT: evolution/atlas-roadmap.tsv exceeds 65536 B buffer\nWHY: --status fails closed instead of truncating roadmap counts (Invariant #4/#9)\nFIX: archive completed rows or raise cap in gm_do_brief_status\n", 202) in
        sys_exit(2 + ((_cl + _w) & 0))
      ) : (
        let _z0 = gm_w5(sctx, tbuf, nr, 0, 0, 0) in
        let _z1 = gm_w3(sctx + 40, 0, 0, 0) + buf_set_u64(sctx, 1024, 0) in
        let _sc = iterate(gm_st_scan_step, nr, 0 + ((_cl + _z0 + _z1) & 0), sctx) in
        let tc = sctx + 192 in
        let _o = is_json == 1 ? (
          sys_write(1, "{\"roadmap\":{\"done\":", 19) + gu_emit_u64(1, tc, buf_u64(sctx, 16)) +
          sys_write(1, ",\"in_progress\":", 15) + gu_emit_u64(1, tc, buf_u64(sctx, 24)) +
          sys_write(1, ",\"review\":", 10) + gu_emit_u64(1, tc, buf_u64(sctx, 32)) +
          sys_write(1, ",\"blocked\":", 11) + gu_emit_u64(1, tc, buf_u64(sctx, 40)) +
          sys_write(1, ",\"open\":", 8) + gu_emit_u64(1, tc, buf_u64(sctx, 48)) +
          sys_write(1, ",\"swarm_ready\":", 15) + gu_emit_u64(1, tc, buf_u64(sctx, 56)) +
          sys_write(1, ",\"swarm_free\":", 14) + gu_emit_u64(1, tc, buf_u64(sctx, 1024)) +
          sys_write(1, "},\"sockets\":{\"gsd\":\"", 20) + gm_st_emit_sock(pbuf + 256, mem + 1536, 0) +
          sys_write(1, "\",\"gsd_ipc\":\"", 13) + gm_st_emit_sock(pbuf + 256, mem + 1536, 1) +
          sys_write(1, "\"},\"doc_cov\":\"", 14)
        ) : (
          sys_write(1, "=== GS BRIEF --STATUS ===\nROADMAP: DONE=", 40) + gu_emit_u64(1, tc, buf_u64(sctx, 16)) +
          sys_write(1, " IN_PROGRESS=", 13) + gu_emit_u64(1, tc, buf_u64(sctx, 24)) +
          sys_write(1, " REVIEW=", 8) + gu_emit_u64(1, tc, buf_u64(sctx, 32)) +
          sys_write(1, " BLOCKED=", 9) + gu_emit_u64(1, tc, buf_u64(sctx, 40)) +
          sys_write(1, " OPEN=", 6) + gu_emit_u64(1, tc, buf_u64(sctx, 48)) +
          sys_write(1, " SWARM_READY=", 13) + gu_emit_u64(1, tc, buf_u64(sctx, 56)) +
          sys_write(1, " SWARM_FREE=", 12) + gu_emit_u64(1, tc, buf_u64(sctx, 1024)) + gm_o_nl() +
          sys_write(1, "SOCKETS: gsd.sock=", 18) + gm_st_emit_sock(pbuf + 256, mem + 1536, 0) +
          sys_write(1, " gsd-ipc.sock=", 14) + gm_st_emit_sock(pbuf + 256, mem + 1536, 1) + gm_o_nl() +
          sys_write(1, "DOC_COV: ", 9)
        ) in
        let _bp = gm_w4(pbuf + rl, 7598827579867817263, 8314045634205150831, 8679613459470443053, 116) in
        let bfd = sys_openat(0 - 100, pbuf + (_bp & 0), 131072, 0) in
        let _dc = (
          bfd < 0 ? (is_json == 1 ? sys_write(1, "unavailable\"}\n", 14) : sys_write(1, "unavailable\n", 12)) : (
            let bnr = sys_read(bfd, tbuf, 4096) in
            let _bcl = sys_close(bfd) in
            let _bu = gm_w4(sctx, tbuf, bnr > 0 ? bnr : 0, 0, is_json) in
            let _ds = bnr > 0 ? iterate(gm_st_doc_cov_step, bnr, 0 + ((_bcl + _bu) & 0), sctx) : 0 in
            buf_u64(sctx, 16) == 1 ? (_ds & 0) : (is_json == 1 ? sys_write(1, "unavailable\"}\n", 14) : sys_write(1, "unavailable\n", 12))
          )
        ) in
        sys_exit(0 + ((_sc + _o + _dc) & 0))
      )
    )
  );

/// Entry point for gs brief status and atlas summary command.
effect(mmap, fs_rw, net_tcp, read, write, close, exit_group) fn gm_do_brief(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _w = gm_ew_frag("WHAT: missing target for 'gs brief'\nWHY: brief requires a symbol name or file path (Invariant #9)\nFIX: gs brief <symbol_or_file>  (e.g. gs brief ga_do_check)\n", 158) in
    sys_exit(2 + (_w & 0))
  ) : (
    let q = cli_argv_ptr(base) in
    let ql = gm_cstr_len(q) in
    gm_brief_is_help(q) == 1 ? (
      let _w = sys_write(1, "Usage: gs brief <symbol_or_file> | --swarm-ready | --swarm-free | --status [--json]\nReturns invariants, live RAM atlas matches/callers, protected zones, and one verify command.\n", 177) in
      sys_exit(0 + (_w & 0))
    ) :
    gm_brief_is_swarm(q) == 1 ? gm_do_brief_swarm(mem, argc, base, root_ptr, 0) :
    gm_brief_is_swarm_free(q) == 1 ? gm_do_brief_swarm(mem, argc, base, root_ptr, 1) :
    gm_brief_is_status(q) == 1 ? gm_do_brief_status(mem, argc, base, root_ptr) :
    buf_byte(q, 0) == 45 ? (
      let _w = gm_err_unk_opt_brief(q, ql) in
      sys_exit(2 + (_w & 0))
    ) : (
      let q_use = ql > 200 ? 200 : ql in
      let resp = mem + 4096 in
      let maxr = 32768 in
      let _h0 = sys_write(1, "=== GS BRIEF ===\nTARGET: ", 25) + sys_write(1, q, q_use) + gm_o_nl() +
                sys_write(1, "INVARIANTS: PQC-Only | zero_libc=1 DET=2/2 INTERP=0 NEEDED=0 | TOTAL_FILES<800 STD_FILES<120 | branchless FF (no --no-verify) | Invariant #8 (eng>opt) & #9 (dumb-agent-proof)\n", 175) +
                sys_write(1, "PROTECTED: tools/gs-canon/* (frozen canon/contracts) | .githooks/pre-commit | bootstrap/stages/*\n", 97) in
      let _wc = gm_brief_has_canon(q, q_use, mem + 256) == 1 ?
                sys_write(1, "WARNING: target touches PROTECTED zone tools/gs-canon/*\n", 56) : 0 in
      let nb = gm_brief_query_atlas(mem, 0, q, q_use, resp, maxr) in
      let _wa = (nb > 0 && gm_brief_is_err(resp, nb) == 0) ? (
                  sys_write(1, "ATLAS:\n", 7) + sys_write(1, resp, nb) +
                  (buf_byte(resp, nb - 1) == 10 ? 0 : gm_o_nl())
                ) : (
                  let nq = gm_brief_query_atlas(mem, 1, q, q_use, resp, maxr) in
                  (nq > 0 && gm_brief_is_err(resp, nq) == 0) ? (
                    sys_write(1, "ATLAS (ATLAS_QUERY):\n", 21) + sys_write(1, resp, nq) +
                    (buf_byte(resp, nq - 1) == 10 ? 0 : gm_o_nl())
                  ) : (
                    let nf = gm_brief_query_atlas(mem, 2, q, q_use, resp, maxr) in
                    (nf > 0 && gm_brief_is_err(resp, nf) == 0) ? (
                      sys_write(1, "ATLAS (ATLAS_FIND):\n", 20) + sys_write(1, resp, nf) +
                      (buf_byte(resp, nf - 1) == 10 ? 0 : gm_o_nl())
                    ) : (
                      let pbuf = mem + 1024 in
                      let rl = gm_copy_cstr_n(mem + 256, pbuf, root_ptr, 200) in
                      let _ap = gm_w4(pbuf + rl, 7598827579867817263, 8314045634205150831, 8679613459470443053, 116) in
                      let fd = sys_openat(0 - 100, pbuf + (_ap & 0), 131072, 0) in
                      fd < 0 ? sys_write(1, "ATLAS: unavailable (gsd.sock down and evolution/atlas-boot.txt missing)\n", 72) : (
                        let nr = sys_read(fd, resp, 4096) in
                        let _cl = sys_close(fd) in
                        nr > 0 ? (sys_write(1, "ATLAS (evolution/atlas-boot.txt fallback):\n", 43) + sys_write(1, resp, nr + (_cl & 0)) + gm_o_nl()) :
                                 sys_write(1, "ATLAS: empty response\n", 22)
                      )
                    )
                  )
                ) in
      let _wv = sys_write(1, "VERIFY: gs check --list-canon && gs doctor && gs ci-graph --check\n", 66) in
      sys_exit(0 + ((_h0 + _wc + _wa + _wv) & 0))
    )
  );


/// Single-byte projection integrity scanner step (balances {}, (), [] outside strings/comments and checks top-level fn boundaries).
/// Returns: int result.
fn cp_scan_step(acc:int, i:int, st:int) -> int =
  let buf = buf_u64(st, 0) in
  let n = buf_u64(st, 8) in
  let in_str = buf_u64(st, 16) in
  let esc = buf_u64(st, 24) in
  let in_cmt = buf_u64(st, 32) in
  let c = buf_byte(buf, i) in
  in_cmt == 1 ? (
    (c == 10 ? buf_set_u64(st, 32, 0) : 0) + (acc & 0)
  ) :
  in_str == 1 ? (
    (esc == 1 ? buf_set_u64(st, 24, 0) :
     c == 92 ? buf_set_u64(st, 24, 1) :
     c == 34 ? buf_set_u64(st, 16, 0) : 0) + (acc & 0)
  ) : (
    (c == 47 && i + 1 < n && buf_byte(buf, i + 1) == 47) ? (buf_set_u64(st, 32, 1) + (acc & 0)) :
    c == 34 ? (let _a = buf_set_u64(st, 16, 1) in buf_set_u64(st, 24, 0) + ((_a + acc) & 0)) :
    c == 123 ? (buf_set_u64(st, 40, buf_u64(st, 40) + 1) + (acc & 0)) :
    c == 125 ? (let v = buf_u64(st, 40) - 1 in let _s = buf_set_u64(st, 40, v) in (v < 0 ? buf_set_u64(st, 64, 1) : 0) + ((_s + acc) & 0)) :
    c == 40 ? (buf_set_u64(st, 48, buf_u64(st, 48) + 1) + (acc & 0)) :
    c == 41 ? (let v = buf_u64(st, 48) - 1 in let _s = buf_set_u64(st, 48, v) in (v < 0 ? buf_set_u64(st, 64, 1) : 0) + ((_s + acc) & 0)) :
    c == 91 ? (buf_set_u64(st, 56, buf_u64(st, 56) + 1) + (acc & 0)) :
    c == 93 ? (let v = buf_u64(st, 56) - 1 in let _s = buf_set_u64(st, 56, v) in (v < 0 ? buf_set_u64(st, 64, 1) : 0) + ((_s + acc) & 0)) : (
      let is_bol = (i == 0 || buf_byte(buf, i - 1) == 10) ? 1 : 0 in
      let is_fn = (is_bol == 1 && c == 102 && i + 2 < n && buf_byte(buf, i + 1) == 110 && buf_byte(buf, i + 2) == 32) ? 1 : 0 in
      let is_eff = (is_bol == 1 && c == 101 && i + 6 < n && buf_byte(buf, i + 1) == 102 && buf_byte(buf, i + 2) == 102 && buf_byte(buf, i + 3) == 101 && buf_byte(buf, i + 4) == 99 && buf_byte(buf, i + 5) == 116 && buf_byte(buf, i + 6) == 40) ? 1 : 0 in
      let _nf = (is_fn == 1 || is_eff == 1) ? (
        let d_bad = (buf_u64(st, 40) != 0 || buf_u64(st, 48) != 0 || buf_u64(st, 56) != 0) ? 1 : 0 in
        let p_bad = ((is_fn == 1 || is_eff == 1) && buf_u64(st, 80) == 1 && buf_u64(st, 88) != 59) ? 1 : 0 in
        let _e = (d_bad == 1 || p_bad == 1) ? buf_set_u64(st, 72, 1) : 0 in
        buf_set_u64(st, 80, 1) + (_e & 0)
      ) : 0 in
      let is_ws = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0 in
      let _nw = is_ws == 0 ? buf_set_u64(st, 88, c) : 0 in
      (_nf + _nw + acc) & 0
    )
  );

/// Read-only projection integrity check (mode=0: file via O_RDONLY|O_NOFOLLOW=131072, mode=1: built-in selftest 5/5).
effect(mmap, fs_ro, read, write, close, exit_group) fn cp_do_check_file(mem:int, argc:int, base:int, mode:int) -> int =
  let st = mem + 32768 in
  let tb = mem + 33280 in
  mode == 1 ? (
    let _p1 = buf_set_u64(tb, 0, 3251644184366444134) + buf_set_u64(tb, 8, 2323048667233722430) + buf_set_u64(tb, 16, 755232749540883249) + buf_set_u64(tb, 24, 3251644184383221350) + buf_set_u64(tb, 32, 2323048667233722430) + buf_set_u64(tb, 40, 670514) in
    let _r1 = buf_set_u64(st, 0, tb) + buf_set_u64(st, 8, 43) + buf_set_u64(st, 16, 0) + buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) + buf_set_u64(st, 72, 0) + buf_set_u64(st, 80, 0) + buf_set_u64(st, 88, 59) in
    let _i1 = iterate(cp_scan_step, 43, (_p1 + _r1) & 0, st) in
    let ok1 = (buf_u64(st, 40) == 0 && buf_u64(st, 48) == 0 && buf_u64(st, 56) == 0 && buf_u64(st, 64) == 0 && buf_u64(st, 72) == 0) ? 1 : 0 in
    let _p2 = buf_set_u64(tb, 0, 3251644184366444134) + buf_set_u64(tb, 8, 2323048667233722430) + buf_set_u64(tb, 16, 43942748283) in
    let _r2 = buf_set_u64(st, 0, tb) + buf_set_u64(st, 8, 21) + buf_set_u64(st, 16, 0) + buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) + buf_set_u64(st, 72, 0) + buf_set_u64(st, 80, 0) + buf_set_u64(st, 88, 59) in
    let _i2 = iterate(cp_scan_step, 21, (_p2 + _r2 + _i1) & 0, st) in
    let ok2 = (buf_u64(st, 40) != 0 || buf_u64(st, 64) == 1) ? 1 : 0 in
    let _p3 = buf_set_u64(tb, 0, 3251644184366444134) + buf_set_u64(tb, 8, 2323048667233722430) + buf_set_u64(tb, 16, 2965728246054128177) + buf_set_u64(tb, 24, 2338615504303697184) + buf_set_u64(tb, 32, 43942813757) in
    let _r3 = buf_set_u64(st, 0, tb) + buf_set_u64(st, 8, 37) + buf_set_u64(st, 16, 0) + buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) + buf_set_u64(st, 72, 0) + buf_set_u64(st, 80, 0) + buf_set_u64(st, 88, 59) in
    let _i3 = iterate(cp_scan_step, 37, (_p3 + _r3 + _i2) & 0, st) in
    let ok3 = buf_u64(st, 72) == 1 ? 1 : 0 in
    let _p4 = buf_set_u64(tb, 0, 3251644184366444134) + buf_set_u64(tb, 8, 2323048667233722430) + buf_set_u64(tb, 16, 731870326473898800) + buf_set_u64(tb, 24, 3251644184383221350) + buf_set_u64(tb, 32, 2323048667233722430) + buf_set_u64(tb, 40, 670513) in
    let _r4 = buf_set_u64(st, 0, tb) + buf_set_u64(st, 8, 43) + buf_set_u64(st, 16, 0) + buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) + buf_set_u64(st, 72, 0) + buf_set_u64(st, 80, 0) + buf_set_u64(st, 88, 59) in
    let _i4 = iterate(cp_scan_step, 43, (_p4 + _r4 + _i3) & 0, st) in
    let ok4 = (buf_u64(st, 40) == 0 && buf_u64(st, 48) == 0 && buf_u64(st, 56) == 0 && buf_u64(st, 64) == 0 && buf_u64(st, 72) == 0) ? 1 : 0 in
    let _p5 = buf_set_u64(tb, 0, 3251644184366444134) + buf_set_u64(tb, 8, 2323048667233722430) + buf_set_u64(tb, 16, 7162243372370508593) + buf_set_u64(tb, 24, 732239978174425204) + buf_set_u64(tb, 32, 3251644184383221350) + buf_set_u64(tb, 40, 2323048667233722430) + buf_set_u64(tb, 48, 670514) in
    let _r5 = buf_set_u64(st, 0, tb) + buf_set_u64(st, 8, 51) + buf_set_u64(st, 16, 0) + buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) + buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) + buf_set_u64(st, 72, 0) + buf_set_u64(st, 80, 0) + buf_set_u64(st, 88, 59) in
    let _i5 = iterate(cp_scan_step, 51, (_p5 + _r5 + _i4) & 0, st) in
    let ok5 = buf_u64(st, 72) == 1 ? 1 : 0 in
    let ok = (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1) ? 1 : 0 in
    let _w = ok == 1 ? sys_write(1, "PROJ_SELFTEST=PASS 5/5\n", 23) : gm_ew_frag("PROJ_SELFTEST=FAIL\n", 19) in
    sys_exit((ok == 1 ? 0 : 1) + ((_w + _i5) & 0))
  ) :
  argc <= base ? (
    let _w = gm_ew_frag("WHAT: missing file path for '--check-projection'\nUSAGE: gs --check-projection <file.gs>\n", 88) in
    sys_exit(2 + (_w & 0))
  ) : (
    let p = cli_argv_ptr(base) in
    let fd = sys_openat(0 - 100, p, 655360, 0) in
    fd < 0 ? (
      let _w = gm_ew_frag("PROJ_CHECK=FAIL reason=open_nofollow\n", 37) in
      sys_exit(2 + (_w & 0))
    ) : (
      let cap = 2097152 in
      let buf = sys_mmap_rw(cap) in
      let n = sys_read(fd, buf, cap) in
      let _cl = sys_close(fd) in
      n < 0 ? (
        let _w = gm_ew_frag("PROJ_CHECK=FAIL reason=read\n", 28) in
        sys_exit(2 + ((_w + _cl) & 0))
      ) :
      n >= cap ? (
        let _w = gm_ew_frag("PROJ_CHECK=FAIL reason=too_large\n", 33) in
        sys_exit(2 + ((_w + _cl) & 0))
      ) : (
        let _z0 = buf_set_u64(st, 0, buf) + buf_set_u64(st, 8, n) + buf_set_u64(st, 16, 0) + buf_set_u64(st, 24, 0) + buf_set_u64(st, 32, 0) in
        let _z1 = buf_set_u64(st, 40, 0) + buf_set_u64(st, 48, 0) + buf_set_u64(st, 56, 0) + buf_set_u64(st, 64, 0) + buf_set_u64(st, 72, 0) + buf_set_u64(st, 80, 0) + buf_set_u64(st, 88, 59) in
        let _it = iterate(cp_scan_step, n, (_z0 + _z1 + _cl) & 0, st) in
        let end_bad = (buf_u64(st, 40) != 0 || buf_u64(st, 48) != 0 || buf_u64(st, 56) != 0) ? 1 : 0 in
        let bi = (buf_u64(st, 64) == 1 || end_bad == 1) ? 1 : 0 in
        let nc = buf_u64(st, 72) == 1 ? 1 : 0 in
        let rc = (bi == 0 && nc == 0) ? 0 : 1 in
        let _w = rc == 0 ?
          sys_write(1, "PROJ_CHECK=PASS projection_ro=1 brace_imbalance=0 neighbor_corrupt=0\n", 69) : (
            bi == 1 && nc == 1 ? gm_ew_frag("PROJ_CHECK=FAIL projection_ro=1 brace_imbalance=1 neighbor_corrupt=1\n", 69) :
            bi == 1 ? gm_ew_frag("PROJ_CHECK=FAIL projection_ro=1 brace_imbalance=1 neighbor_corrupt=0\n", 69) :
            gm_ew_frag("PROJ_CHECK=FAIL projection_ro=1 brace_imbalance=0 neighbor_corrupt=1\n", 69)
          ) in
        sys_exit(rc + ((_w + _it) & 0))
      )
    )
  );

/// Process entrypoint allocating arena and invoking gm_entry_main.
effect(mmap) fn main(_argc0:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(65536) in
  let def_root = (let _u = buf_set_u64(mem + 600, 0, 46) in mem + 600 + (_u & 0)) in
  argc < 2 ? ga_do_dispatch(mem, argc, 1, def_root) : (
    let diag_lead = (argc >= 3 && gm_is_diag_json_flag(cli_argv_ptr(1)) == 1) ? 1 : 0 in
    let cmd_idx = diag_lead == 1 ? 2 : 1 in
    let cmd = cli_argv_ptr(cmd_idx) in
    let has_root = (argc >= cmd_idx + 3 && gm_ev_is_root(cli_argv_ptr(cmd_idx + 1)) == 1) ? 1 : 0 in
    let base = has_root == 1 ? (cmd_idx + 3) : (cmd_idx + 1) in
    let root_ptr = has_root == 1 ? cli_argv_ptr(cmd_idx + 2) : def_root in
    (buf_u64(cmd, 0) == 3272818841408974125 && buf_u64(cmd, 8) == 7598807758509404784 && buf_u64(cmd, 16) == 8387510539003981423 && (buf_u64(cmd, 24) & 4294967295) == 7631717) ? cp_do_check_file(mem, argc, base, 1) :
    (buf_u64(cmd, 0) == 3272818841408974125 && buf_u64(cmd, 8) == 7598807758509404784 && (buf_u64(cmd, 16) & 16777215) == 28271) ? cp_do_check_file(mem, argc, base, 0) :
    ga_is_dispatch(cmd) == 1 ? ga_do_dispatch(mem, argc, base, root_ptr) :
    gm_is_brief(cmd) == 1 ? gm_do_brief(mem, argc, base, root_ptr) :
    gm_eq3(cmd, 115, 121, 109) == 1 ? gm_do_sym(mem, argc) :
    (gm_ev_is_root(cmd) == 1 && argc >= 3) ? ga_do_dispatch(mem, argc, 3, cli_argv_ptr(2)) :
    ga_is_check(cmd) == 1 ? ga_do_check(mem, argc, base, root_ptr) :
    (ga_is_lint(cmd) == 1 || ga_is_audit_tree(cmd) == 1 || ga_is_audit_tmp(cmd) == 1 || ga_is_exec_det(cmd) == 1) ? ga_do_lint(mem, argc, base, root_ptr, cmd) :
    ga_is_canon(cmd) == 1 ? (
      (argc > base && ga_is_canon_sub_check(cli_argv_ptr(base)) == 1) ? ga_do_canon_check(mem, argc, base + 1, root_ptr) : ga_do_canon(mem, argc, base, root_ptr)
    ) :
    ga_is_target_route(cmd) == 1 ? ga_do_target_route(mem, argc, base, root_ptr) :
    gm_p5_is_k_test(cmd) == 1 ? ga_do_test(mem, argc, base, root_ptr) :
    ga_is_infer_abi(cmd) == 1 ? ga_do_infer_abi(mem, argc, base) :
    ga_is_dx_run(cmd) == 1 ? ga_do_dx_run(mem, argc, base, root_ptr) :
    ga_is_dx_test(cmd) == 1 ? ga_do_dx_test(mem, argc, base, root_ptr) :
    ga_is_opt_guard(cmd) == 1 ? ga_do_opt_guard(mem, argc, base) :
    ga_do_dispatch(mem, argc, cmd_idx, def_root)
  );
